import { posix } from "node:path";
import { isDeepStrictEqual } from "node:util";
import ts from "typescript";
import {
  INIT_FILE,
  INSTRUMENTATION_FILE,
  NEXTJS,
  RULE,
  formatProblem,
  recordOf,
  type ScannedFile,
} from "./sentry-contract-core";
import { indirectInitUses, initCalls, referenceLinesTo } from "./sentry-init";
import { descendants, lineOf, literalValue, propertiesNamed, unwrap } from "./sentry-source";

// Rules T4, T5 and T6 of the Sentry contract tripwire: where `init` is, how it is called and what
// its argument contains (architecture section 8 "Sentry contract", S2 to S4 and S6). Test-only code.

const SCRUBBER = "scrubSentryEvent";
const SCRUBBER_ALIAS_MODULE = "@/server/log/sentry-scrub";
const SCRUBBER_FILE = /^src\/server\/log\/sentry-scrub(\.(ts|js))?$/;
const EXHAUSTIVE_TYPE = "ExhaustiveDataCollection";
const SOURCE_ROOT = "src/";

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

/** S6: options that an explicit `false` keeps from falling back to the environment variable. */
const EXPLICIT_FALSE: Readonly<Record<string, string>> = {
  spotlight: "SENTRY_SPOTLIGHT",
  debug: "SENTRY_DEBUG",
};

/** T4 (S2, amended v1.0.17): one init, in one file, imported by one file, only ever called. */
export function oneInitProblems(scanned: ReadonlyArray<ScannedFile>): string[] {
  const calls = scanned.flatMap((entry) =>
    initCalls(entry.tree, entry.imports).map((call) => ({
      path: entry.file.path,
      line: lineOf(entry.tree, call),
    })),
  );
  const inInitFile = calls.filter((call) => call.path === INIT_FILE);
  const misplaced = calls
    .filter((call) => call.path !== INIT_FILE)
    .map((call) =>
      formatProblem(
        RULE.init,
        call.path,
        `init is called outside ${INIT_FILE}; the one init call lives there`,
        call.line,
      ),
    );
  const surplus = inInitFile
    .slice(1)
    .map((call) =>
      formatProblem(RULE.init, call.path, "a second init call; exactly one is allowed", call.line),
    );
  const missing =
    inInitFile.length === 0
      ? [formatProblem(RULE.init, INIT_FILE, "Sentry is present but there is no init call here")]
      : [];
  return [...misplaced, ...surplus, ...missing, ...indirectProblems(scanned)];
}

function indirectProblems(scanned: ReadonlyArray<ScannedFile>): string[] {
  const indirect = scanned.flatMap((entry) =>
    indirectInitUses(entry.tree, entry.imports).map((line) =>
      formatProblem(
        RULE.init,
        entry.file.path,
        "init is used without being called directly (an alias, .call, .apply, (0, init), a property holder, a re-export or an argument)",
        line,
      ),
    ),
  );
  const outsideSource = scanned
    .filter((entry) => !entry.file.path.startsWith(SOURCE_ROOT))
    .flatMap((entry) =>
      entry.references.map((reference) =>
        formatProblem(
          RULE.init,
          entry.file.path,
          `a Sentry package is imported outside ${SOURCE_ROOT}`,
          lineOf(entry.tree, reference.node),
        ),
      ),
    );
  const importers = scanned
    .filter((entry) => entry.file.path !== INSTRUMENTATION_FILE)
    .flatMap((entry) =>
      referenceLinesTo(entry.file.path, entry.tree, entry.modules, INIT_FILE).map((line) =>
        formatProblem(
          RULE.init,
          entry.file.path,
          `${INIT_FILE} may be imported only by ${INSTRUMENTATION_FILE}`,
          line,
        ),
      ),
    );
  return [...indirect, ...outsideSource, ...importers];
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
      formatProblem(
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
        formatProblem(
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

function isExhaustiveType(type: ts.TypeNode, entry: ScannedFile): boolean {
  if (!ts.isTypeReferenceNode(type) || !ts.isIdentifier(type.typeName)) return false;
  const typeName = type.typeName.text;
  return entry.imports.named.some(
    (name) => name.imported === EXHAUSTIVE_TYPE && name.local === typeName,
  );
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
      formatProblem(
        RULE.dataCollection,
        path,
        "every init needs exactly one dataCollection block",
        line,
      ),
    ];
  }
  const initializer = unwrap(property.initializer);
  const satisfies = ts.isSatisfiesExpression(initializer);
  const problems: string[] = [];
  if (!satisfies || !isExhaustiveType(initializer.type, entry)) {
    problems.push(
      formatProblem(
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
      formatProblem(
        RULE.dataCollection,
        path,
        `the block differs from S3 at: ${differences.join(", ")}`,
        line,
      ),
    );
  }
  return problems;
}

/** T5 (S6): `spotlight: false` and `debug: false`, because an explicit false beats the environment. */
function explicitFalseProblems(
  entry: ScannedFile,
  options: ts.ObjectLiteralExpression,
  line: number,
): string[] {
  return Object.entries(EXPLICIT_FALSE).flatMap(([name, variable]) => {
    const [property, ...others] = propertiesNamed(options, name);
    const isFalse =
      others.length === 0 &&
      property !== undefined &&
      ts.isPropertyAssignment(property) &&
      literalValue(property.initializer) === false;
    return isFalse
      ? []
      : [
          formatProblem(
            RULE.dataCollection,
            entry.file.path,
            `every init needs exactly one "${name}: false", or ${variable} can switch it on (S6)`,
            line,
          ),
        ];
  });
}

/** T5 (S3): no spread, no `as` cast and no computed key in the init argument (the SEC-01 bypass). */
function bypassProblems(entry: ScannedFile, options: ts.ObjectLiteralExpression): string[] {
  const found: string[] = [];
  const report = (node: ts.Node, what: string): void => {
    found.push(
      formatProblem(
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

/** T5 and T6: each `init(` call's argument is checked on its own, from its own file's syntax tree. */
export function initArgumentProblems(entry: ScannedFile): string[] {
  return initCalls(entry.tree, entry.imports).flatMap((call) => {
    const line = lineOf(entry.tree, call);
    const [argument] = call.arguments;
    const options = argument === undefined ? undefined : unwrap(argument);
    if (options === undefined || !ts.isObjectLiteralExpression(options)) {
      return [
        formatProblem(
          RULE.init,
          entry.file.path,
          "the init argument must be an object literal",
          line,
        ),
      ];
    }
    return [
      ...bypassProblems(entry, options),
      ...dataCollectionProblems(entry, options, line),
      ...explicitFalseProblems(entry, options, line),
      ...beforeSendProblems(entry, options, line),
    ];
  });
}
