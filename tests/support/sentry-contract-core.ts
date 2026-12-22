import type ts from "typescript";
import {
  moduleReferences,
  parseSource,
  sentryImports,
  sentryReferences,
  type ModuleReference,
  type SentryImports,
  type SourceFile,
} from "./sentry-source";

// What the rule modules of the Sentry contract tripwire share: the repository snapshot, the rule
// labels and the message format. Test-only code (see sentry-contract.ts for the whole tripwire).

export interface Repository {
  /** Parsed `package.json`. */
  readonly manifest: Readonly<Record<string, unknown>>;
  /** Parsed `package-lock.json`, or undefined when there is none. */
  readonly lock: Readonly<Record<string, unknown>> | undefined;
  /** The T4 scan scope: source files of the whole repository, minus the exclusions (sentry-snapshot.ts). */
  readonly files: ReadonlyArray<SourceFile>;
  /** Every file path of the repository (any extension, tests included) for the T3 file-name check. */
  readonly paths: ReadonlyArray<string>;
  /** Text of `tests/integration/sentry-envelope.test.ts`, or undefined when it does not exist. */
  readonly runtimeProof: string | undefined;
}

export const CONTRACT = 'architecture section 8 "Sentry contract"';
/** Where the boot-order rules are written; the messages of the v1.0.21 rules name it (NUT-211 AC-10). */
export const T4_V1021 = "architecture section 8 T4 (v1.0.21)";
/** The rules added in v1.0.23 (C83): the exactly-`const` destructuring and the `process` binding rule. */
export const T4_V1023 = "architecture section 8 T4 (v1.0.23)";

/**
 * Why a T4 boot-order check failed. Every such message starts its detail with one of these labels, so a
 * test asserts the reason a case fails for and not only that it fails (C83 (3), NUT-214 AC-3).
 * PROCESS, GUARD, MISSING and UNBOUND are the labels of architecture section 8 T4 (v1.0.23); the rest name
 * the older boot-reference checks (v1.0.20).
 */
export const REASON = {
  process: "PROCESS",
  guard: "GUARD",
  missing: "MISSING",
  unbound: "UNBOUND",
  static: "STATIC",
  placement: "PLACEMENT",
  notBoot: "NOT_BOOT",
} as const;
export type Reason = (typeof REASON)[keyof typeof REASON];

/** `detail` with its reason label in front. */
export function withReason(reason: Reason, detail: string): string {
  return `${reason}: ${detail}`;
}

export const RULE = {
  version: "T2 (S1 version)",
  client: "T3 (S2 client and Edge ban)",
  init: "T4 (S2 one init, called directly)",
  dataCollection: "T5 (S3 dataCollection, S6 options)",
  beforeSend: "T6 (S4 beforeSend)",
  names: "T7 (S2, S3, S5, S6 names and imports)",
  proof: "T8 (C54 (c) runtime proof)",
} as const;

export const NEXTJS = "@sentry/nextjs";
export const INIT_FILE = "src/sentry.server.config.ts";
export const INSTRUMENTATION_FILE = "src/instrumentation.ts";
/**
 * The module that may reach the init file: the one that exports `register`. `src/instrumentation-node.ts`
 * joins this list only in the PR that creates it with its own checks (v1.0.21, SEC-R2-02); until then
 * it is a non-boot module and any reference from it to the init file fails closed.
 */
export const BOOT_MODULES: ReadonlyArray<string> = [INSTRUMENTATION_FILE];
export const NODE_BOOT_CANDIDATE = "src/instrumentation-node.ts";
export const RUNTIME_PROOF_PATH = "tests/integration/sentry-envelope.test.ts";

/**
 * Files that cannot matter to the tripwire are not parsed: a cheap text test comes first. A
 * backslash always makes a file worth parsing, because an escape (`"\u0040sentry/nextjs"`, a line
 * continuation) can spell a module name that the raw text does not show (QLT-02).
 */
export function worthParsing(names: ReadonlyArray<string>): RegExp {
  return new RegExp(
    ["@sentry", String.raw`sentry\.server\.config`, String.raw`\\`, ...names].join("|"),
  );
}

/** One message per problem: the rule, the file (and line), the detail, and where the contract is. */
export function formatProblem(rule: string, path: string, detail: string, line?: number): string {
  const where = line === undefined ? path : `${path}:${String(line)}`;
  return `${rule} ${where}: ${detail}. See ${CONTRACT}.`;
}

export function recordOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : undefined;
}

/** A parsed source file with its module references and Sentry bindings. */
export interface ScannedFile {
  readonly file: SourceFile;
  readonly tree: ts.SourceFile;
  /** Every import, re-export, `require` and dynamic import with a literal specifier. */
  readonly modules: ReadonlyArray<ModuleReference>;
  /** The subset of `modules` that names a Sentry package. */
  readonly references: ReadonlyArray<ModuleReference>;
  readonly imports: SentryImports;
}

export function scanSources(
  files: ReadonlyArray<SourceFile>,
  worth: RegExp,
): ReadonlyArray<ScannedFile> {
  return files
    .filter((file) => worth.test(file.source))
    .map((file) => {
      const tree = parseSource(file);
      const modules = moduleReferences(tree);
      return {
        file,
        tree,
        modules,
        references: sentryReferences(modules),
        imports: sentryImports(tree),
      };
    });
}
