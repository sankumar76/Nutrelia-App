import type { Repository } from "./sentry-contract";
import type { SourceFile } from "./sentry-source";

// Fixture builders for the Sentry contract tripwire tests (tests/config/sentry-contract*.test.ts).
// No fixture holds a real DSN, key or personal data.

export const SERVER_CONFIG = "src/sentry.server.config.ts";
export const INSTRUMENTATION_PATH = "src/instrumentation.ts";
export const IMPORTS = [
  'import { httpIntegration, init, type ExhaustiveDataCollection } from "@sentry/nextjs";',
  'import { scrubSentryEvent } from "@/server/log/sentry-scrub";',
].join("\n");
export const DATA_COLLECTION = `dataCollection: {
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
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,`;
export const BEFORE_SEND = "beforeSend: scrubSentryEvent,";
/** S3 (v1.0.27): the `integrations` key, verbatim, that drops release-health sessions. */
export const INTEGRATIONS = `integrations: (defaults) => [
    ...defaults.filter(
      (integration) => integration.name !== "ProcessSession" && integration.name !== "Http",
    ),
    httpIntegration({ disableIncomingRequestSpans: true, sessions: false }),
  ],`;
/** S6: the two options that an explicit `false` keeps from falling back to the environment. */
export const SAFE_FLAGS = "spotlight: false,\n  debug: false,";
/** The runtime proof T8 asks for: `registerAction`, a stub transport and the two S6 variables. */
export const PROOF = [
  'import { registerAction } from "@/actions/auth";',
  "const transport = stubTransport();",
  'const hostile = { SENTRY_TRACES_SAMPLE_RATE: "1", SENTRY_SPOTLIGHT: "http://127.0.0.1:1" };',
].join("\n");

export function makeFile(path: string, source: string): SourceFile {
  return { path, source };
}

interface InitFileOptions {
  readonly imports?: string;
  readonly path?: string;
  /** What follows `body` in the `init` argument; the S6 flags unless a test removes them. */
  readonly tail?: string;
}

/** A file that calls `init({ dsn, <body> <tail> })`. */
export function makeInitFile(body: string, options: InitFileOptions = {}): SourceFile {
  const { imports = IMPORTS, path = SERVER_CONFIG, tail = SAFE_FLAGS } = options;
  return makeFile(path, `${imports}\n\ninit({ dsn: env.sentryDsn, ${body}\n  ${tail} });\n`);
}

/** The compliant `init` argument body (S3 block, S4 hook, S3 integrations); the S6 flags follow it in `makeInitFile`. */
export const COMPLIANT_BODY = `${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  ${INTEGRATIONS}`;

/** The contract's `init`: the one call that every other fixture departs from. */
export const COMPLIANT = makeInitFile(COMPLIANT_BODY);

/** The contract's `init(...)` statement alone, without its imports: a second copy of it is a second init. */
export const COMPLIANT_CALL = COMPLIANT.source.slice(COMPLIANT.source.indexOf("init({"));

/** `getEnv` as architecture section 8 T4 (v1.0.21) binds it: a static named import from the env module. */
export const GET_ENV_IMPORT = 'import { getEnv } from "@/server/config/env";';

/** The one dynamic import that reaches the init file (T4 boot-order fixtures). */
export const INIT_IMPORT = 'await import("./sentry.server.config");';

/** The early-return runtime guard, in the spelling of the real `src/instrumentation.ts` (shape (b)). */
export const EARLY_RETURN_GUARD = 'if (process.env["NEXT_RUNTIME"] !== "nodejs") return;';

/** `src/instrumentation.ts` with `header`, then `register()` whose body is `body` (one statement per entry). */
export function registerFixture(header: string, body: ReadonlyArray<string>): Repository {
  return addFiles(
    makeFile(
      INSTRUMENTATION_PATH,
      `${header}\nexport async function register() {\n  ${body.join("\n  ")}\n}\n`,
    ),
  );
}

/** The 1-based line of the first line of `path` in `fixture` that contains `needle` (0 when none does). */
export function lineOfText(fixture: Repository, path: string, needle: string): number {
  const source = fixture.files.find((entry) => entry.path === path)?.source ?? "";
  return source.split("\n").findIndex((line) => line.includes(needle)) + 1;
}

/** A boot module source with `getEnv` bound the way the contract requires (v1.0.21, QLT-R2-02). */
export function withGetEnv(source: string): string {
  return `${GET_ENV_IMPORT}\n${source}`;
}

/** The boot function as the contract has it: guard, environment check, then a dynamic import. */
export const BOOT_BODY = [
  GET_ENV_IMPORT,
  "export async function register() {",
  '  if (process.env.NEXT_RUNTIME === "nodejs") {',
  "    getEnv();",
  '    await import("./sentry.server.config");',
  "  }",
  "}",
  "",
].join("\n");

/** `src/instrumentation.ts` as the contract has it: the one importer of the init file. */
export const INSTRUMENTATION_SOURCE = makeFile(INSTRUMENTATION_PATH, BOOT_BODY);

export function makeRepository(overrides: Partial<Repository> = {}): Repository {
  return {
    manifest: { dependencies: { "@sentry/nextjs": "11.27.0" } },
    lock: { packages: { "node_modules/@sentry/nextjs": { version: "11.27.0" } } },
    files: [COMPLIANT],
    paths: [],
    runtimeProof: PROOF,
    ...overrides,
  };
}

/** The repository with these files in place of the compliant init file. */
export function repositoryWith(...files: SourceFile[]): Repository {
  return makeRepository({ files });
}

/** The repository with these files added beside the compliant init file. */
export function addFiles(...files: SourceFile[]): Repository {
  return makeRepository({ files: [COMPLIANT, ...files] });
}
