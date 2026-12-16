import { RULE, formatProblem, type ScannedFile } from "./sentry-contract-core";
import { initCalls } from "./sentry-init";
import { lineOf, nameHits, namespaceUses, strayModuleNames } from "./sentry-source";

// Rule T7 of the Sentry contract tripwire: forbidden option names and the import allow-list
// (architecture section 8 "Sentry contract", S2, S3, S5 and S6). Test-only code.

const SOURCE_ROOT = "src/";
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
export const FORBIDDEN_NAMES: ReadonlySet<string> = new Set([...S3_NAMES, ...S5_NAMES]);

/**
 * The only names that may be imported from Sentry, or read from a namespace. Everything else is
 * refused, which keeps out `setUser`, `setContext`, `setExtra`, `addBreadcrumb`, `withSentryConfig`
 * (S2: no wrapper of next.config in v1.0) and `spotlightIntegration` (S6).
 */
const ALLOWED_MEMBERS: ReadonlySet<string> = new Set([
  "init",
  "captureRequestError",
  "captureException",
  "flush",
  "ErrorEvent",
  "EventHint",
  "ExhaustiveDataCollection",
]);

/** T7: forbidden option names, anywhere in `src/` and in every file that calls `init`. */
export function nameProblems(entry: ScannedFile): string[] {
  const inScope =
    entry.file.path.startsWith(SOURCE_ROOT) || initCalls(entry.tree, entry.imports).length > 0;
  if (!inScope) return [];
  return nameHits(entry.tree, FORBIDDEN_NAMES).map((hit) =>
    formatProblem(
      RULE.names,
      entry.file.path,
      `"${hit.name}" is not allowed (${S3_NAMES.includes(hit.name) ? "S3" : "S5"})`,
      hit.line,
    ),
  );
}

/** T7: imports from Sentry are limited to the allow-list, and a namespace may read only those. */
export function importProblems(entry: ScannedFile): string[] {
  const { file, tree, references, imports } = entry;
  const found: string[] = [];
  for (const reference of references.filter((item) => item.kind !== "import")) {
    found.push(
      formatProblem(
        RULE.names,
        file.path,
        `a ${reference.kind} of "${reference.module}" is not allowed; use a static named import`,
        lineOf(tree, reference.node),
      ),
    );
  }
  for (const stray of strayModuleNames(tree)) {
    found.push(
      formatProblem(
        RULE.names,
        file.path,
        `"${stray.name}" may be named only in a static import, not in a call, a concatenation or a template`,
        stray.line,
      ),
    );
  }
  const [first] = references;
  for (const name of imports.named.filter((item) => !ALLOWED_MEMBERS.has(item.imported))) {
    const line = first === undefined ? 1 : lineOf(tree, first.node);
    found.push(
      formatProblem(RULE.names, file.path, `importing "${name.imported}" is not allowed`, line),
    );
  }
  for (const use of namespaceUses(tree, imports.namespaces)) {
    if (use.member === undefined || !ALLOWED_MEMBERS.has(use.member)) {
      const what =
        use.member === undefined ? "using the namespace as a value" : `reading "${use.member}"`;
      found.push(formatProblem(RULE.names, file.path, `${what} is not allowed`, use.line));
    }
  }
  return found;
}
