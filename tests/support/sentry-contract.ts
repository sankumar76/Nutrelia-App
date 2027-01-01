import { posix } from "node:path";
import ts from "typescript";
import {
  NEXTJS,
  RULE,
  RUNTIME_PROOF_PATH,
  formatProblem,
  recordOf,
  scanSources,
  worthParsing,
  type Repository,
  type ScannedFile,
  NODE_BOOT_FILE,
} from "./sentry-contract-core";
import { initArgumentProblems, oneInitProblems } from "./sentry-contract-init";
import { FORBIDDEN_NAMES, importProblems, nameProblems } from "./sentry-contract-names";
import {
  SENTRY_MODULE,
  descendants,
  hasUseClientDirective,
  lineOf,
  parseSource,
} from "./sentry-source";

// The C54 (a) tripwire: architecture section 8 "Sentry contract", rules T1 to T8. A pure function
// over a snapshot of the repository, so every rule can be shown to fail on a fixture. It is a
// source-level check; the C54 (b) runtime test (tests/integration/sentry-envelope.test.ts) proves
// what actually leaves the process. Test-only code: it adds no dependency (typescript is a
// devDependency already). The rules live in three modules (T1 to T3 and T8 here, T4 to T6 in
// sentry-contract-init.ts, T7 in sentry-contract-names.ts) so that each stays under the 400-line limit.

export { RUNTIME_PROOF_PATH, type Repository };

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
const OVERRIDES_SECTION = "overrides";
const SENTRY_LOCK_KEYS = ["node_modules/@sentry/", "node_modules/@sentry-internal/"];
const CLIENT_OR_EDGE_FILE =
  /^(instrumentation-client|sentry\.client\.config|sentry\.edge\.config)\.[\w.]+$/;
const GLOBAL_ERROR_PATH = "src/app/global-error.tsx";
const COMPONENTS_PREFIX = "src/components/";

/** T8 (v1.0.17): the proof must set both variables that S6 says the environment could abuse. */
const PROOF_ENV_NAMES = ["SENTRY_TRACES_SAMPLE_RATE", "SENTRY_SPOTLIGHT"];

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
  return Object.keys(packages ?? {}).filter((key) =>
    SENTRY_LOCK_KEYS.some((prefix) => key.includes(prefix)),
  );
}

/** T1. Why the tripwire is active; an empty list means it is dormant and checks nothing else. */
export function activationReasons(
  repository: Repository,
  scanned: ReadonlyArray<ScannedFile> = scanSources(repository.files, worthParsing([])),
): string[] {
  const sections = [...DEPENDENCY_SECTIONS, OVERRIDES_SECTION];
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
        formatProblem(
          RULE.version,
          MANIFEST_PATH,
          `${entry.section} has "${entry.name}": "${entry.spec}"; ${NEXTJS} is the only direct Sentry dependency`,
        ),
      ];
    }
    return EXACT_VERSION.test(entry.spec)
      ? []
      : [
          formatProblem(
            RULE.version,
            MANIFEST_PATH,
            `${entry.section} pins ${NEXTJS} as "${entry.spec}"; use an exact version (no ^, ~, *, range or npm: alias)`,
          ),
        ];
  });
  if (!entries.some((entry) => entry.name === NEXTJS)) {
    problems.push(
      formatProblem(RULE.version, MANIFEST_PATH, `${NEXTJS} is not a direct dependency`),
    );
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
      formatProblem(
        RULE.version,
        installed.source,
        `${NEXTJS} ${installed.version} is installed; S1 requires major ${String(REQUIRED_MAJOR)}`,
      ),
    );
  }
  for (const entry of scanned) {
    for (const reference of entry.references.filter((item) => item.module !== NEXTJS)) {
      problems.push(
        formatProblem(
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

/** T3 (S2): no client or Edge init anywhere in the repository, no Sentry import in browser code. */
function clientProblems(repository: Repository, scanned: ReadonlyArray<ScannedFile>): string[] {
  const allPaths = new Set([...repository.paths, ...repository.files.map((file) => file.path)]);
  const named = [...allPaths]
    .filter((path) => CLIENT_OR_EDGE_FILE.test(posix.basename(path)))
    .map((path) =>
      formatProblem(RULE.client, path, "this file must not exist (no client or Edge init)"),
    );
  const browser = scanned.flatMap((entry) => {
    const [first] = entry.references;
    const runsInBrowser =
      hasUseClientDirective(entry.tree) ||
      entry.file.path === GLOBAL_ERROR_PATH ||
      entry.file.path.startsWith(COMPONENTS_PREFIX);
    return first !== undefined && runsInBrowser
      ? [
          formatProblem(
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

interface ProofNames {
  /** Identifiers: `registerAction`, `stubTransport`, `process.env.SENTRY_SPOTLIGHT`, … */
  readonly identifiers: ReadonlySet<string>;
  /** Identifiers and string literals: an environment variable is written as either. */
  readonly any: ReadonlySet<string>;
}

/** The names a file uses, comments left out (a comment that mentions them proves nothing). */
function namesIn(source: string): ProofNames {
  const identifiers = new Set<string>();
  const any = new Set<string>();
  for (const node of descendants(parseSource({ path: RUNTIME_PROOF_PATH, source }))) {
    if (ts.isIdentifier(node)) identifiers.add(node.text);
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) any.add(node.text);
  }
  return { identifiers, any };
}

/** T8 (C54 (c)): the proof file exists, drives `registerAction` through a stub transport, sets the S6 variables. */
function proofProblems(repository: Repository): string[] {
  if (repository.runtimeProof === undefined) {
    return [
      formatProblem(
        RULE.proof,
        RUNTIME_PROOF_PATH,
        "the file does not exist; the C54 (b) runtime proof must land with Sentry",
      ),
    ];
  }
  const names = namesIn(repository.runtimeProof);
  const hasTransport = [...names.identifiers].some((name) => /transport/i.test(name));
  const missing = [
    ...(names.identifiers.has("registerAction") && hasTransport
      ? []
      : ["registerAction and a stub transport"]),
    ...PROOF_ENV_NAMES.filter((name) => !names.any.has(name)),
  ];
  return missing.length === 0
    ? []
    : [
        formatProblem(
          RULE.proof,
          RUNTIME_PROOF_PATH,
          `the file must reference ${missing.join(", ")}`,
        ),
      ];
}

/**
 * The whole tripwire. Returns what is wrong, one message per problem; an empty list means the
 * repository is dormant (no Sentry anywhere, T1) or follows the contract. Each message starts with
 * its rule, names the file, and points to architecture section 8.
 */
export function sentryContractProblems(repository: Repository): string[] {
  // "instrumentation-node": register() may reach the boot module while naming nothing else.
  const scanned = scanSources(
    repository.files,
    worthParsing([...FORBIDDEN_NAMES, "instrumentation-node"]),
  );
  const hasNodeBoot = repository.files.some((file) => file.path === NODE_BOOT_FILE);
  if (activationReasons(repository, scanned).length === 0) return [];
  return [
    ...versionProblems(repository, scanned),
    ...clientProblems(repository, scanned),
    ...oneInitProblems(scanned, hasNodeBoot),
    ...scanned.flatMap(initArgumentProblems),
    ...scanned.flatMap(nameProblems),
    ...scanned.flatMap(importProblems),
    ...proofProblems(repository),
  ];
}
