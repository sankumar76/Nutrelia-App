import { expect } from "vitest";
import { sentryContractProblems, type Repository } from "../../support/sentry-contract";
import type { SourceFile } from "../../support/sentry-source";

// QA fixtures for the NUT-19 C73 acceptance tests (GitHub #101, architecture v1.0.17 section 8).
// Written from the architecture text, not from the developer's fixtures, so a shared mistake
// cannot hide in both. Everything is synthetic: no DSN, key or personal data.

export const INIT_PATH = "src/sentry.server.config.ts";
export const INSTRUMENTATION_PATH = "src/instrumentation.ts";
export const PROOF_PATH = "tests/integration/sentry-envelope.test.ts";

export const HEADER = [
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
  } satisfies ExhaustiveDataCollection`;

/** S3 (v1.0.27, #140): the required `integrations` key that removes release-health sessions, verbatim. */
export const INTEGRATIONS = `integrations: (defaults) => [
    ...defaults.filter(
      (integration) => integration.name !== "ProcessSession" && integration.name !== "Http",
    ),
    httpIntegration({ disableIncomingRequestSpans: true, sessions: false }),
  ]`;

export interface InitParts {
  readonly header: string;
  /** Entries of the init argument, each without a trailing comma; an empty string drops it. */
  readonly dataCollection: string;
  readonly beforeSend: string;
  readonly spotlight: string;
  readonly debug: string;
  readonly integrations: string;
  /** Extra entries and statements: `entries` go inside the argument, `after` follows the call. */
  readonly entries: string;
  readonly after: string;
}

const COMPLIANT_PARTS: InitParts = {
  header: HEADER,
  dataCollection: DATA_COLLECTION,
  beforeSend: "beforeSend: scrubSentryEvent",
  spotlight: "spotlight: false",
  debug: "debug: false",
  integrations: INTEGRATIONS,
  entries: "",
  after: "",
};

/** `src/sentry.server.config.ts` as the contract has it, with any part replaced. */
export function initSource(parts: Partial<InitParts> = {}): string {
  const all = { ...COMPLIANT_PARTS, ...parts };
  const entries = [
    "dsn: process.env.SENTRY_DSN",
    all.dataCollection,
    all.beforeSend,
    all.spotlight,
    all.debug,
    all.integrations,
    all.entries,
  ].filter((entry) => entry !== "");
  return `${all.header}\n\ninit({\n  ${entries.join(",\n  ")},\n});\n${all.after}\n`;
}

export function file(path: string, source: string): SourceFile {
  return { path, source };
}

export const COMPLIANT_INIT = file(INIT_PATH, initSource());
/** `getEnv` bound as architecture section 8 T4 (v1.0.21) requires: a named import from the env module. */
export const GET_ENV_IMPORT = 'import { getEnv } from "@/server/config/env";';

export const INSTRUMENTATION = file(
  INSTRUMENTATION_PATH,
  [
    GET_ENV_IMPORT,
    "export async function register() {",
    '  if (process.env.NEXT_RUNTIME === "nodejs") {',
    "    getEnv();",
    '    await import("./sentry.server.config");',
    "  }",
    "}",
    "",
  ].join("\n"),
);

export const PROOF_SOURCE = [
  'import { registerAction } from "@/actions/auth";',
  "const stubTransport = () => ({});",
  "const env = { SENTRY_TRACES_SAMPLE_RATE: '1', SENTRY_SPOTLIGHT: 'http://127.0.0.1:1' };",
].join("\n");

/** A Sentry-bearing repository that follows the contract; `files` come after the compliant pair. */
export function repo(extra: ReadonlyArray<SourceFile> = [], over: Partial<Repository> = {}) {
  return {
    manifest: { dependencies: { "@sentry/nextjs": "11.27.0" } },
    lock: { packages: { "node_modules/@sentry/nextjs": { version: "11.27.0" } } },
    files: [COMPLIANT_INIT, INSTRUMENTATION, ...extra],
    paths: [],
    runtimeProof: PROOF_SOURCE,
    ...over,
  } satisfies Repository;
}

/** The repository with the init file replaced by `source`. */
export function repoWithInit(source: string, extra: ReadonlyArray<SourceFile> = []): Repository {
  return repo(extra, { files: [file(INIT_PATH, source), INSTRUMENTATION, ...extra] });
}

export function problemsOf(repository: Repository): string[] {
  return sentryContractProblems(repository);
}

/** Asserts that the rule (e.g. "T4") reports a problem that names `path`. */
export function expectRuleOn(repository: Repository, rule: string, path: string): void {
  const escaped = path.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  expect(problemsOf(repository)).toContainEqual(
    expect.stringMatching(new RegExp(`^${rule} \\(.*\\) ${escaped}(:\\d+)?: `)),
  );
}

export function expectClean(repository: Repository): void {
  expect(problemsOf(repository)).toEqual([]);
}

/** Asserts that something in the tripwire names `path`, whatever the rule (fail closed). */
export function expectAnyProblemOn(repository: Repository, path: string): void {
  const escaped = path.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  expect(problemsOf(repository)).toContainEqual(
    expect.stringMatching(new RegExp(`^T\\d \\(.*\\) ${escaped}(:\\d+)?: `)),
  );
}
