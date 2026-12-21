import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import { expectEveryCaseToFail, expectProblem } from "../support/sentry-assertions";
import {
  BEFORE_SEND,
  DATA_COLLECTION,
  IMPORTS,
  INTEGRATIONS,
  SAFE_FLAGS,
  SERVER_CONFIG,
  addFiles,
  makeFile,
  makeInitFile,
  repositoryWith,
} from "../support/sentry-fixtures";

// Rules T5 and T6 of the C54 (a) tripwire (architecture section 8 "Sentry contract", S3, S4 and S6):
// what the `init` argument contains. Each case must fail with the rule and the file it is about.

describe("T5 dataCollection (S3): the contract's block, no spread, no cast", () => {
  const block = (from: string, to: string) => {
    expect(DATA_COLLECTION).toContain(from);
    return repositoryWith(
      makeInitFile(`${DATA_COLLECTION.replace(from, to)}\n  ${BEFORE_SEND}\n  ${INTEGRATIONS}`),
    );
  };
  const differing: Array<[string, string, string]> = [
    ["userInfo: false", "userInfo: true", "userInfo"],
    ["cookies: false", "cookies: true", "cookies"],
    ["httpHeaders: false", "httpHeaders: true", "httpHeaders"],
    ["httpBodies: []", 'httpBodies: ["json"]', "httpBodies"],
    ["urlQueryParams: false", "urlQueryParams: true", "urlQueryParams"],
    ["document: false", "document: true", "graphQL"],
    ["genAI: { inputs: false", "genAI: { inputs: true", "genAI"],
    ["mcp: { inputs: false", "mcp: { inputs: true", "mcp"],
    ["databaseQueryData: false", "databaseQueryData: true", "databaseQueryData"],
    ["queues: false", "queues: true", "queues"],
    ["stackFrameVariables: false", "stackFrameVariables: true", "stackFrameVariables"],
    ["userInfo: false,", "", "userInfo"],
    ["frameContextLines: 5", 'frameContextLines: "5"', "frameContextLines"],
    ["frameContextLines: 5,", "", "frameContextLines"],
    ["queues: false,", "queues: false, requestBodies: true,", "requestBodies"],
  ];

  it.each(differing)("fails when %s becomes %s, and names %s", (from, to, key) => {
    const fixture = block(from, to);
    expectProblem(fixture, "T5", SERVER_CONFIG);
    expect(sentryContractProblems(fixture)).toContainEqual(expect.stringContaining(key));
  });

  it.each(["0", "20"])("allows any number for frameContextLines (%s)", (lines) => {
    expect(
      sentryContractProblems(block("frameContextLines: 5", `frameContextLines: ${lines}`)),
    ).toEqual([]);
  });
});

describe("T5 bypasses of the block", () => {
  const body = (extra: string) =>
    repositoryWith(makeInitFile(`${extra}\n  ${DATA_COLLECTION}\n  ${BEFORE_SEND}`));
  const SEC_01 = "...({ sendDefaultPii: false } as object),";

  it("fails the SEC-01 spread with a cast, and reports the spread", () => {
    const t5 = sentryContractProblems(body(SEC_01)).filter((problem) => problem.startsWith("T5"));
    expect(t5.join("\n")).toContain("a spread (...)");
  });

  it("fails the SEC-01 spread with a cast, and reports the cast", () => {
    const t5 = sentryContractProblems(body(SEC_01)).filter((problem) => problem.startsWith("T5"));
    expect(t5.join("\n")).toContain("an `as` cast");
  });

  it("fails the SEC-01 spread with a cast on the forbidden name too (T7)", () => {
    expectProblem(body(SEC_01), "T7", SERVER_CONFIG);
  });

  expectEveryCaseToFail([
    ["a cast on another option", () => body("dsn: env.sentryDsn as string,"), "T5"],
    ["a computed key", () => body('["tracesSampleRate"]: 1,'), "T5"],
    ["a second dataCollection block", () => body(DATA_COLLECTION), "T5"],
    [
      "a dataCollection taken from a variable",
      () => repositoryWith(makeInitFile(`dataCollection: collect,\n  ${BEFORE_SEND}`)),
      "T5",
    ],
    ["no dataCollection at all", () => repositoryWith(makeInitFile(BEFORE_SEND)), "T5"],
    [
      "a block without satisfies",
      () =>
        repositoryWith(
          makeInitFile(
            `${DATA_COLLECTION.replace(" satisfies ExhaustiveDataCollection", "")}\n  ${BEFORE_SEND}`,
          ),
        ),
      "T5",
    ],
    [
      "a block that satisfies another type",
      () =>
        repositoryWith(
          makeInitFile(
            `${DATA_COLLECTION.replace("ExhaustiveDataCollection", "Other")}\n  ${BEFORE_SEND}`,
          ),
        ),
      "T5",
    ],
    [
      "satisfies a type that is not imported from the SDK",
      () =>
        repositoryWith(
          makeInitFile(`${DATA_COLLECTION}\n  ${BEFORE_SEND}`, {
            imports: IMPORTS.replace(", type ExhaustiveDataCollection", ""),
          }),
        ),
      "T5",
    ],
  ]);
});

describe("T5 spotlight and debug (S6, v1.0.17): an explicit false beats the environment", () => {
  const WITH = `${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  ${INTEGRATIONS}`;
  const flags = (tail: string) => () => repositoryWith(makeInitFile(WITH, { tail }));

  expectEveryCaseToFail([
    ["no spotlight option", flags("debug: false,"), "T5"],
    ["no debug option", flags("spotlight: false,"), "T5"],
    ["neither option", flags(""), "T5"],
    ["spotlight: true", flags("spotlight: true, debug: false,"), "T5"],
    [
      "spotlight set to a sidecar URL",
      flags('spotlight: "http://127.0.0.1:8969", debug: false,'),
      "T5",
    ],
    ["spotlight taken from a variable", flags("spotlight: enabled, debug: false,"), "T5"],
    ["spotlight as a shorthand property", flags("spotlight, debug: false,"), "T5"],
    [
      "spotlight written twice, the last one true",
      flags("spotlight: false, spotlight: true, debug: false,"),
      "T5",
    ],
    ["debug: true", flags("spotlight: false, debug: true,"), "T5"],
    [
      "debug read from the environment",
      flags("spotlight: false, debug: process.env.DEBUG === '1',"),
      "T5",
    ],
    ["debug as a method", flags("spotlight: false, debug() { return false; },"), "T5"],
    ["spotlight: false only in a comment", flags("// spotlight: false\n  debug: false,"), "T5"],
  ]);

  it("names the option and the variable it guards against", () => {
    const problems = sentryContractProblems(flags("debug: false,")());
    expect(problems.join("\n")).toMatch(/"spotlight: false".*SENTRY_SPOTLIGHT/);
  });

  it("names debug and SENTRY_DEBUG when debug is missing", () => {
    const problems = sentryContractProblems(flags("spotlight: false,")());
    expect(problems.join("\n")).toMatch(/"debug: false".*SENTRY_DEBUG/);
  });

  it.each([
    ["the two options", SAFE_FLAGS],
    ["the options in the other order", "debug: false,\n  spotlight: false,"],
  ])("accepts %s", (_title, tail) => {
    expect(sentryContractProblems(flags(tail)())).toEqual([]);
  });

  it("checks each init's options on its own file", () => {
    const bare = makeInitFile(WITH, { path: "src/lib/other.ts", tail: "" });
    expectProblem(addFiles(bare), "T5", "src/lib/other.ts");
  });
});

describe("T6 beforeSend (S4): scrubSentryEvent, from the allow-list module", () => {
  const hook =
    (beforeSend: string, imports = IMPORTS, path = SERVER_CONFIG) =>
    () =>
      repositoryWith(
        makeInitFile(`${DATA_COLLECTION}\n  ${beforeSend}\n  ${INTEGRATIONS}`, { imports, path }),
      );

  expectEveryCaseToFail([
    ["no beforeSend", hook(""), "T6"],
    [
      "a v10 style beforeSend that deletes event.request",
      hook("beforeSend(event) { delete event.request; return event; },"),
      "T6",
    ],
    [
      "a partial delete with optional chaining (probe P9)",
      hook("beforeSend(event) { delete event.request?.data; return event; },"),
      "T6",
    ],
    ["a beforeSend that returns the event", hook("beforeSend: (event) => event,"), "T6"],
    [
      "scrubSentryEvent that is not imported",
      hook(BEFORE_SEND, IMPORTS.split("\n")[0] ?? ""),
      "T6",
    ],
    [
      "scrubSentryEvent from another module",
      hook(BEFORE_SEND, IMPORTS.replace("log/sentry-scrub", "log/other")),
      "T6",
    ],
    [
      "scrubSentryEvent as a type-only import",
      hook(BEFORE_SEND, IMPORTS.replace("{ scrubSentryEvent }", "type { scrubSentryEvent }")),
      "T6",
    ],
    [
      "scrubSentryEvent under another local name",
      hook(
        "beforeSend: scrub,",
        IMPORTS.replace("{ scrubSentryEvent }", "{ scrubSentryEvent as scrub }"),
      ),
      "T6",
    ],
    ["two beforeSend entries", hook(`${BEFORE_SEND}\n  beforeSend: (event) => event,`), "T6"],
    [
      "the compliant block only in a comment",
      () =>
        repositoryWith(
          makeFile(SERVER_CONFIG, `${IMPORTS}\n// ${BEFORE_SEND}\ninit({ dsn: env.sentryDsn });`),
        ),
      "T6",
    ],
  ]);

  it("accepts the relative path to the allow-list module", () => {
    const relative = IMPORTS.replace("@/server/log/sentry-scrub", "./server/log/sentry-scrub");
    expect(sentryContractProblems(hook(BEFORE_SEND, relative)())).toEqual([]);
  });
});

describe("T5 top-level keys (S3, SEC-04): an allow-list", () => {
  const WITH = `${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  ${INTEGRATIONS}`;
  const extra = (text: string) => () => repositoryWith(makeInitFile(`${WITH}\n  ${text}`));

  expectEveryCaseToFail([
    ["a custom transport", extra("transport: makeTransport,"), "T5"],
    ["a tunnel", extra('tunnel: "https://example.invalid/t",'), "T5"],
    ["a second integrations key", extra("integrations: [],"), "T5"],
    ["defaultIntegrations", extra("defaultIntegrations: false,"), "T5"],
    ["beforeSendTransaction", extra("beforeSendTransaction: keep,"), "T5"],
    ["beforeBreadcrumb", extra("beforeBreadcrumb: keep,"), "T5"],
    ["a key that a later SDK might add", extra("newSdkOption: true,"), "T5"],
    ["a quoted key for an allowed name", extra('"environment": "x",'), "T5"],
    ["a numeric key", extra("1: true,"), "T5"],
    ["environment given twice", extra('environment: "a", environment: "b",'), "T5"],
    ["a getter for a refused key", extra("get transport() { return makeTransport; },"), "T5"],
  ]);

  it("names the refused key and the allowed ones", () => {
    const problems = sentryContractProblems(extra("transport: makeTransport,")());
    expect(problems.join("\n")).toMatch(
      /"transport" is not an allowed init option \(allowed: dsn, dataCollection/,
    );
  });

  it.each([
    ["environment", "environment: process.env.APP_ENV,"],
    ["release", "release: process.env.VERCEL_GIT_COMMIT_SHA,"],
    ["both", "environment: process.env.APP_ENV,\n  release: process.env.VERCEL_GIT_COMMIT_SHA,"],
  ])("accepts %s", (_title, text) => {
    expect(sentryContractProblems(extra(text)())).toEqual([]);
  });
});
