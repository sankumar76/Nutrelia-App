import { posix } from "node:path";
import { isDeepStrictEqual } from "node:util";
import ts from "typescript";
import {
  SENTRY_MODULE,
  descendants,
  hasUseClientDirective,
  initCalls,
  lineOf,
  literalValue,
  nameHits,
  namespaceUses,
  parseSource,
  propertiesNamed,
  sentryImports,
  sentryReferences,
  unwrap,
  type SentryImports,
  type SentryReference,
  type SourceFile,
} from "./sentry-source";

// The C54 (a) tripwire: architecture section 8 "Sentry contract", rules T1 to T8. A pure function
// over a snapshot of the repository, so every rule can be shown to fail on a fixture. It is a
// source-level check; the C54 (b) runtime test (tests/integration/sentry-envelope.test.ts) proves
// what actually leaves the process. Test-only code: it adds no dependency (typescript is a
// devDependency already).

export interface Repository {
  /** Parsed `package.json`. */
  readonly manifest: Readonly<Record<string, unknown>>;
  /** Parsed `package-lock.json`, or undefined when there is none. */
  readonly lock: Readonly<Record<string, unknown>> | undefined;
  /** Source files under `src/` and in the repository root; test files are left out. */
  readonly files: ReadonlyArray<SourceFile>;
  /** Text of `tests/integration/sentry-envelope.test.ts`, or undefined when it does not exist. */
  readonly runtimeProof: string | undefined;
}

const CONTRACT = 'architecture section 8 "Sentry contract"';
const RULE = {
  version: "T2 (S1 version)",
  client: "T3 (S2 client and Edge ban)",
  init: "T4 (per init)",
  dataCollection: "T5 (S3 dataCollection)",
  beforeSend: "T6 (S4 beforeSend)",
  names: "T7 (S3 and S5 names, imports)",
  proof: "T8 (C54 (c) runtime proof)",
} as const;

const NEXTJS = "@sentry/nextjs";
const MANIFEST_PATH = "package.json";
const LOCK_ENTRY = "node_modules/@sentry/nextjs";
const REQUIRED_MAJOR = 11;
const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const ALIAS_PREFIX = /^npm:@sentry(-internal)?\//;
const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;
const CLIENT_OR_EDGE_FILE =
  /^(instrumentation-client|sentry\.client\.config|sentry\.edge\.config)\.[\w.]+$/;
const GLOBAL_ERROR_PATH = "src/app/global-error.tsx";
const COMPONENTS_PREFIX = "src/components/";
const RUNTIME_PROOF_PATH = "tests/integration/sentry-envelope.test.ts";

const SCRUBBER = "scrubSentryEvent";
const SCRUBBER_ALIAS_MODULE = "@/server/log/sentry-scrub";
const SCRUBBER_FILE = /^src\/server\/log\/sentry-scrub(\.(ts|js))?$/;
const EXHAUSTIVE_TYPE = "ExhaustiveDataCollection";

/** The S3 block, entry for entry. `frameContextLines` is checked apart: any number is allowed. */
const DATA_COLLECTION: Readonly<Record<string, unknown>> = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};
const FRAME_CONTEXT_LINES = "frameContextLines";

const S3_NAMES = ["sendDefaultPii", "includeLocalVariables", "localVariablesIntegration"];
const S5_NAMES = [
  "tracesSampleRate",
  "tracesSampler",
  "traceLifecycle",
  "enableLogs",
  "consoleLoggingIntegration",
  "pinoIntegration",
  "winstonIntegration",
];
const FORBIDDEN_NAMES: ReadonlySet<string> = new Set([...S3_NAMES, ...S5_NAMES]);
const ALLOWED_MEMBERS: ReadonlySet<string> = new Set([
  "init",
  "captureRequestError",
  "captureException",
  "flush",
  "ErrorEvent",
  "EventHint",
  EXHAUSTIVE_TYPE,
]);
/** Files that cannot matter to the tripwire are not parsed: cheap text test first. */
const WORTH_PARSING = new RegExp(["@sentry", ...FORBIDDEN_NAMES].join("|"));

function problem(rule: string, path: string, detail: string, line?: number): string {
  const where = line === undefined ? path : `${path}:${String(line)}`;
  return `${rule} ${where}: ${detail}. See ${CONTRACT}.`;
}

function recordOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : undefined;
}

interface ScannedFile {
  readonly file: SourceFile;
  readonly tree: ts.SourceFile;
  readonly references: ReadonlyArray<SentryReference>;
  readonly imports: SentryImports;
}

function scanSources(files: ReadonlyArray<SourceFile>): ScannedFile[] {
  return files
    .filter((file) => WORTH_PARSING.test(file.source))
    .map((file) => {
      const tree = parseSource(file);
      return { file, tree, references: sentryReferences(tree), imports: sentryImports(tree) };
    });
}

interface SentryEntry {
  readonly section: string;
  readonly name: string;
  readonly spec: string;
}

/** Keys that name a Sentry package, and values that alias one (`npm:@sentry/...`), at any depth. */
function sentryEntries(section: string, value: unknown): SentryEntry[] {
  const record = recordOf(value);
  if (record === undefined) return [];
  return Object.entries(record).flatMap(([name, spec]) => {
    const named = SENTRY_MODULE.test(name);
    if (typeof spec === "string") {
      return named || ALIAS_PREFIX.test(spec) ? [{ section, name, spec }] : [];
    }
    return [...(named ? [{ section, name, spec: "" }] : []), ...sentryEntries(section, spec)];
  });
}

function manifestEntries(
  manifest: Readonly<Record<string, unknown>>,
  sections: ReadonlyArray<string>,
): SentryEntry[] {
  return sections.flatMap((section) => sentryEntries(section, manifest[section]));
}

function lockedSentryKeys(lock: Repository["lock"]): string[] {
  const packages = recordOf(lock?.["packages"]);
  return Object.keys(packages ?? {}).filter(
    (key) =>
      key.includes("node_modules/@sentry/") || key.includes("node_modules/@sentry-internal/"),
  );
}

/** T1. Why the tripwire is active; an empty list means it is dormant and checks nothing else. */
export function activationReasons(
  repository: Repository,
  scanned: ReadonlyArray<ScannedFile> = scanSources(repository.files),
): string[] {
  const sections = [...DEPENDENCY_SECTIONS, "overrides"];
  return [
    ...manifestEntries(repository.manifest, sections).map(
      (entry) => `${MANIFEST_PATH} ${entry.section}: ${entry.name}`,
    ),
    ...lockedSentryKeys(repository.lock).map((key) => `package-lock.json: ${key}`),
    ...scanned
      .filter((entry) => entry.references.length > 0)
      .map((entry) => `${entry.file.path}: imports a Sentry package`),
  ];
}

function majorOf(version: string): number | undefined {
  const major = /^(\d+)\./.exec(version)?.[1];
  return major === undefined ? undefined : Number(major);
}

function dependencyProblems(entries: ReadonlyArray<SentryEntry>): string[] {
  const problems = entries.flatMap((entry) => {
    if (entry.name !== NEXTJS) {
      return [
        problem(
          RULE.version,
          MANIFEST_PATH,
          `${entry.section} has "${entry.name}": "${entry.spec}"; ${NEXTJS} is the only direct Sentry dependency`,
        ),
      ];
    }
    return EXACT_VERSION.test(entry.spec)
      ? []
      : [
          problem(
            RULE.version,
            MANIFEST_PATH,
            `${entry.section} pins ${NEXTJS} as "${entry.spec}"; use an exact version (no ^, ~, *, range or npm: alias)`,
          ),
        ];
  });
  if (!entries.some((entry) => entry.name === NEXTJS)) {
    problems.push(problem(RULE.version, MANIFEST_PATH, `${NEXTJS} is not a direct dependency`));
  }
  return problems;
}

function installedVersion(repository: Repository, entries: ReadonlyArray<SentryEntry>) {
  const locked = recordOf(recordOf(repository.lock?.["packages"])?.[LOCK_ENTRY])?.["version"];
  if (typeof locked === "string") return { source: "package-lock.json", version: locked };
  const spec = entries.find((entry) => entry.name === NEXTJS && EXACT_VERSION.test(entry.spec));
  return spec === undefined ? undefined : { source: MANIFEST_PATH, version: spec.spec };
}

/** T2 (S1): major 11 installed, exact pin, @sentry/nextjs the only Sentry package. */
function versionProblems(repository: Repository, scanned: ReadonlyArray<ScannedFile>): string[] {
  const entries = manifestEntries(repository.manifest, DEPENDENCY_SECTIONS);
  const problems = dependencyProblems(entries);
  const installed = installedVersion(repository, entries);
  if (installed !== undefined && majorOf(installed.version) !== REQUIRED_MAJOR) {
    problems.push(
      problem(
        RULE.version,
        installed.source,
        `${NEXTJS} ${installed.version} is installed; S1 requires major ${String(REQUIRED_MAJOR)}`,
      ),
    );
  }
  for (const entry of scanned) {
    for (const reference of entry.references.filter((item) => item.module !== NEXTJS)) {
      problems.push(
        problem(
          RULE.version,
          entry.file.path,
          `imports "${reference.module}"; only ${NEXTJS} may be imported`,
          lineOf(entry.tree, reference.node),
        ),
      );
    }
  }
  return problems;
}

/** T3 (S2): no client or Edge init, and no Sentry import in browser code. */
function clientProblems(
  files: ReadonlyArray<SourceFile>,
  scanned: ReadonlyArray<ScannedFile>,
): string[] {
  const named = files
    .filter((file) => CLIENT_OR_EDGE_FILE.test(posix.basename(file.path)))
    .map((file) =>
      problem(RULE.client, file.path, "this file must not exist (no client or Edge init)"),
    );
  const browser = scanned.flatMap((entry) => {
    const [first] = entry.references;
    const runsInBrowser =
      hasUseClientDirective(entry.tree) ||
      entry.file.path === GLOBAL_ERROR_PATH ||
      entry.file.path.startsWith(COMPONENTS_PREFIX);
    return first !== undefined && runsInBrowser
      ? [
          problem(
            RULE.client,
            entry.file.path,
            "browser code must not import a Sentry package",
            lineOf(entry.tree, first.node),
          ),
        ]
      : [];
  });
  return [...named, ...browser];
}

function isScrubberModule(importerPath: string, specifier: string): boolean {
  if (specifier === SCRUBBER_ALIAS_MODULE) return true;
  return (
    specifier.startsWith(".") &&
    SCRUBBER_FILE.test(posix.join(posix.dirname(importerPath), specifier))
  );
}

function importsScrubber(entry: ScannedFile): boolean {
  return entry.tree.statements.some(
    (statement) =>
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      isScrubberModule(entry.file.path, statement.moduleSpecifier.text) &&
      statement.importClause?.phaseModifier === undefined &&
      statement.importClause?.namedBindings !== undefined &&
      ts.isNamedImports(statement.importClause.namedBindings) &&
      statement.importClause.namedBindings.elements.some(
        (element) =>
          !element.isTypeOnly &&
          element.name.text === SCRUBBER &&
          (element.propertyName ?? element.name).text === SCRUBBER,
      ),
  );
}

/** T6 (S4): `beforeSend: scrubSentryEvent`, imported from the allow-list module. */
function beforeSendProblems(
  entry: ScannedFile,
  options: ts.ObjectLiteralExpression,
  line: number,
): string[] {
  const [property, ...others] = propertiesNamed(options, "beforeSend");
  const value =
    property !== undefined && ts.isPropertyAssignment(property)
      ? unwrap(property.initializer)
      : undefined;
  const wired =
    others.length === 0 && value !== undefined && ts.isIdentifier(value) && value.text === SCRUBBER;
  if (!wired) {
    return [
      problem(
        RULE.beforeSend,
        entry.file.path,
        `every init needs exactly one "beforeSend: ${SCRUBBER}" (not a function, not a delete)`,
        line,
      ),
    ];
  }
  return importsScrubber(entry)
    ? []
    : [
        problem(
          RULE.beforeSend,
          entry.file.path,
          `${SCRUBBER} must be imported from ${SCRUBBER_ALIAS_MODULE} (or its relative path)`,
          line,
        ),
      ];
}

function dataCollectionDifferences(value: unknown): string[] {
  const record = recordOf(value);
  if (record === undefined) return ["the block is not a plain literal"];
  const keys = new Set([
    ...Object.keys(DATA_COLLECTION),
    ...Object.keys(record),
    FRAME_CONTEXT_LINES,
  ]);
  return [...keys].filter((key) =>
    key === FRAME_CONTEXT_LINES
      ? typeof record[key] !== "number"
      : !isDeepStrictEqual(record[key], DATA_COLLECTION[key]),
  );
}

function isExhaustiveType(type: ts.TypeNode, imports: SentryImports): boolean {
  if (!ts.isTypeReferenceNode(type) || !ts.isIdentifier(type.typeName)) return false;
  const typeName = type.typeName.text;
  return imports.named.some((name) => name.imported === EXHAUSTIVE_TYPE && name.local === typeName);
}

/** T5 (S3): the dataCollection block is the contract's literal, followed by `satisfies`. */
function dataCollectionProblems(
  entry: ScannedFile,
  options: ts.ObjectLiteralExpression,
  line: number,
): string[] {
  const path = entry.file.path;
  const [property, ...others] = propertiesNamed(options, "dataCollection");
  if (property === undefined || others.length > 0 || !ts.isPropertyAssignment(property)) {
    return [
      problem(RULE.dataCollection, path, "every init needs exactly one dataCollection block", line),
    ];
  }
  const initializer = unwrap(property.initializer);
  const satisfies = ts.isSatisfiesExpression(initializer);
  const problems: string[] = [];
  if (!satisfies || !isExhaustiveType(initializer.type, entry.imports)) {
    problems.push(
      problem(
        RULE.dataCollection,
        path,
        `the block must end with "satisfies ${EXHAUSTIVE_TYPE}", imported from ${NEXTJS}`,
        line,
      ),
    );
  }
  const differences = dataCollectionDifferences(
    literalValue(satisfies ? initializer.expression : initializer),
  );
  if (differences.length > 0) {
    problems.push(
      problem(
        RULE.dataCollection,
        path,
        `the block differs from S3 at: ${differences.join(", ")}`,
        line,
      ),
    );
  }
  return problems;
}

/** T5 (S3): no spread, no `as` cast and no computed key in the init argument (the SEC-01 bypass). */
function bypassProblems(entry: ScannedFile, options: ts.ObjectLiteralExpression): string[] {
  const found: string[] = [];
  const report = (node: ts.Node, what: string): void => {
    found.push(
      problem(
        RULE.dataCollection,
        entry.file.path,
        `${what} is not allowed in the init argument`,
        lineOf(entry.tree, node),
      ),
    );
  };
  for (const node of descendants(options)) {
    if (ts.isSpreadAssignment(node) || ts.isSpreadElement(node)) report(node, "a spread (...)");
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) report(node, "an `as` cast");
  }
  for (const property of options.properties) {
    if (property.name !== undefined && ts.isComputedPropertyName(property.name)) {
      report(property, "a computed key");
    }
  }
  return found;
}

/** T4 to T6: each `init(` call is checked on its own, from its own file's syntax tree. */
function initProblems(entry: ScannedFile): string[] {
  return initCalls(entry.tree, entry.imports).flatMap((call) => {
    const line = lineOf(entry.tree, call);
    const [argument] = call.arguments;
    const options = argument === undefined ? undefined : unwrap(argument);
    if (options === undefined || !ts.isObjectLiteralExpression(options)) {
      return [
        problem(RULE.init, entry.file.path, "the init argument must be an object literal", line),
      ];
    }
    return [
      ...bypassProblems(entry, options),
      ...dataCollectionProblems(entry, options, line),
      ...beforeSendProblems(entry, options, line),
    ];
  });
}

/** T7: forbidden option names, anywhere in `src/` and in every file that calls `init`. */
function nameProblems(entry: ScannedFile): string[] {
  const inScope =
    entry.file.path.startsWith("src/") || initCalls(entry.tree, entry.imports).length > 0;
  if (!inScope) return [];
  return nameHits(entry.tree, FORBIDDEN_NAMES).map((hit) =>
    problem(
      RULE.names,
      entry.file.path,
      `"${hit.name}" is not allowed (${S3_NAMES.includes(hit.name) ? "S3" : "S5"})`,
      hit.line,
    ),
  );
}

/** T7: imports from Sentry are limited to the allow-list, and a namespace may read only those. */
function importProblems(entry: ScannedFile): string[] {
  const { file, tree, references, imports } = entry;
  const found: string[] = [];
  for (const reference of references) {
    const line = lineOf(tree, reference.node);
    if (reference.kind !== "import") {
      found.push(
        problem(
          RULE.names,
          file.path,
          `a ${reference.kind} of "${reference.module}" is not allowed; use a static named import`,
          line,
        ),
      );
    }
  }
  const [first] = references;
  for (const name of imports.named.filter((item) => !ALLOWED_MEMBERS.has(item.imported))) {
    const line = first === undefined ? 1 : lineOf(tree, first.node);
    found.push(problem(RULE.names, file.path, `importing "${name.imported}" is not allowed`, line));
  }
  for (const use of namespaceUses(tree, imports.namespaces)) {
    if (use.member === undefined || !ALLOWED_MEMBERS.has(use.member)) {
      const what =
        use.member === undefined ? "using the namespace as a value" : `reading "${use.member}"`;
      found.push(problem(RULE.names, file.path, `${what} is not allowed`, use.line));
    }
  }
  return found;
}

/** T8 (C54 (c)): the runtime proof file exists and drives `registerAction` through a stub transport. */
function proofProblems(repository: Repository): string[] {
  if (repository.runtimeProof === undefined) {
    return [
      problem(
        RULE.proof,
        RUNTIME_PROOF_PATH,
        "the file does not exist; the C54 (b) runtime proof must land with Sentry",
      ),
    ];
  }
  const names = new Set<string>();
  const tree = parseSource({ path: RUNTIME_PROOF_PATH, source: repository.runtimeProof });
  for (const node of descendants(tree)) {
    if (ts.isIdentifier(node)) names.add(node.text);
  }
  const hasAction = names.has("registerAction");
  const hasTransport = [...names].some((name) => /transport/i.test(name));
  return hasAction && hasTransport
    ? []
    : [
        problem(
          RULE.proof,
          RUNTIME_PROOF_PATH,
          "the file must reference registerAction and a stub transport",
        ),
      ];
}

/**
 * The whole tripwire. Returns what is wrong, one message per problem; an empty list means the
 * repository is dormant (no Sentry anywhere, T1) or follows the contract. Each message starts with
 * its rule, names the file, and points to architecture section 8.
 */
export function sentryContractProblems(repository: Repository): string[] {
  const scanned = scanSources(repository.files);
  if (activationReasons(repository, scanned).length === 0) return [];
  return [
    ...versionProblems(repository, scanned),
    ...clientProblems(repository.files, scanned),
    ...scanned.flatMap(initProblems),
    ...scanned.flatMap(nameProblems),
    ...scanned.filter((entry) => entry.references.length > 0).flatMap(importProblems),
    ...proofProblems(repository),
  ];
}
