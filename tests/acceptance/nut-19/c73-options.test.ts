import { describe, expect, it } from "vitest";
import {
  DATA_COLLECTION,
  HEADER,
  INTEGRATIONS,
  INIT_PATH,
  expectClean,
  expectRuleOn,
  file,
  initSource,
  problemsOf,
  repo,
  repoWithInit,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73: architecture v1.0.17 section 8 rules T5 (S3 block, spotlight and
// debug false in every init) and T6 (beforeSend). Black box: only `sentryContractProblems` is called.

describe("C73-T5: the S3 block, spotlight false and debug false in every init", () => {
  const flipped: Array<[string, string, string]> = [
    ["userInfo", "userInfo: false", "userInfo: true"],
    ["cookies", "cookies: false", "cookies: true"],
    ["httpHeaders", "httpHeaders: false", "httpHeaders: true"],
    ["httpBodies", "httpBodies: []", 'httpBodies: ["request"]'],
    ["urlQueryParams", "urlQueryParams: false", "urlQueryParams: true"],
    ["graphQL.document", "document: false", "document: true"],
    ["graphQL.variables", "variables: false", "variables: true"],
    ["genAI.inputs", "genAI: { inputs: false", "genAI: { inputs: true"],
    ["genAI.outputs", "outputs: false },\n    mcp", "outputs: true },\n    mcp"],
    ["mcp.inputs", "mcp: { inputs: false", "mcp: { inputs: true"],
    ["databaseQueryData", "databaseQueryData: false", "databaseQueryData: true"],
    ["queues", "queues: false", "queues: true"],
    ["stackFrameVariables", "stackFrameVariables: false", "stackFrameVariables: true"],
  ];

  it.each(flipped)("fails when %s is turned on", (_name, from, to) => {
    expect(DATA_COLLECTION).toContain(from);
    expectRuleOn(
      repoWithInit(initSource({ dataCollection: DATA_COLLECTION.replace(from, to) })),
      "T5",
      INIT_PATH,
    );
  });

  it.each(["userInfo: false,", "queues: false,", "stackFrameVariables: false,", "httpBodies: [],"])(
    "fails when the entry %s is missing",
    (entry) => {
      expectRuleOn(
        repoWithInit(initSource({ dataCollection: DATA_COLLECTION.replace(entry, "") })),
        "T5",
        INIT_PATH,
      );
    },
  );

  it("fails an unknown extra entry in the block", () => {
    const block = DATA_COLLECTION.replace(
      "queues: false,",
      "queues: false,\n    newCategory: true,",
    );
    expectRuleOn(repoWithInit(initSource({ dataCollection: block })), "T5", INIT_PATH);
  });

  it("fails a block without satisfies ExhaustiveDataCollection", () => {
    const block = DATA_COLLECTION.replace(" satisfies ExhaustiveDataCollection", "");
    expectRuleOn(repoWithInit(initSource({ dataCollection: block })), "T5", INIT_PATH);
  });

  it("fails satisfies against a look-alike type imported from elsewhere", () => {
    const source = initSource({
      header: HEADER.replace("type ExhaustiveDataCollection", "type Other").concat(
        '\nimport type { ExhaustiveDataCollection } from "./types";',
      ),
    });
    expectRuleOn(repoWithInit(source), "T5", INIT_PATH);
  });

  it.each([
    ["a spread of options", "...extra"],
    ["a spread of an object literal", "...{ sendDefaultPii: false }"],
  ])("fails %s in the init argument", (_title, entries) => {
    expectRuleOn(repoWithInit(initSource({ entries })), "T5", INIT_PATH);
  });

  it("fails a cast in the init argument (the SEC-01 bypass)", () => {
    expectRuleOn(
      repoWithInit(initSource({ entries: "extra: ({ a: 1 } as object)" })),
      "T5",
      INIT_PATH,
    );
  });

  it("fails a computed key in the init argument", () => {
    expectRuleOn(
      repoWithInit(initSource({ entries: '["spot" + "light"]: true' })),
      "T5",
      INIT_PATH,
    );
  });

  it.each([
    ["missing", ""],
    ["true", "spotlight: true"],
    ["a sidecar URL", 'spotlight: "http://127.0.0.1:8969/stream"'],
    ["a variable", "spotlight: flag"],
    ["not-one", "spotlight: !1"],
    ["shorthand", "spotlight"],
    ["a method", "spotlight() { return false; }"],
    ["a duplicate", "spotlight: false,\n  spotlight: false"],
    ["false then true", "spotlight: false,\n  spotlight: true"],
    ["a string 'false'", 'spotlight: "false"'],
    ["undefined", "spotlight: undefined"],
    ["null", "spotlight: null"],
    ["zero", "spotlight: 0"],
  ])("fails spotlight when it is %s", (_title, spotlight) => {
    expectRuleOn(repoWithInit(initSource({ spotlight })), "T5", INIT_PATH);
  });

  it.each([
    ["missing", ""],
    ["true", "debug: true"],
    ["a variable", "debug: flag"],
    ["shorthand", "debug"],
    ["a duplicate", "debug: false,\n  debug: false"],
    ["a string 'false'", 'debug: "false"'],
    ["undefined", "debug: undefined"],
    ["only nested in another option", "transportOptions: { debug: false }"],
  ])("fails debug when it is %s", (_title, debug) => {
    expectRuleOn(repoWithInit(initSource({ debug })), "T5", INIT_PATH);
  });

  it("fails spotlight false that sits only in a comment", () => {
    expectRuleOn(repoWithInit(initSource({ spotlight: "// spotlight: false" })), "T5", INIT_PATH);
  });

  it.each([
    ["no argument", "init();"],
    ["a variable argument", "init(options);"],
    ["a call as argument", "init(makeOptions());"],
    ["an array", "init([]);"],
  ])("fails an init with %s", (_title, call) => {
    const source = `${HEADER}\n${call}\n`;
    expectRuleOn(repoWithInit(source), "T4", INIT_PATH);
  });

  it("fails a second init that is bare, in the same file, even next to a compliant one", () => {
    expect(
      problemsOf(repoWithInit(initSource({ after: "init({ dsn: 'x' });" }))).length,
    ).toBeGreaterThan(0);
  });

  // v1.0.20 (SEC-04): a quoted key is refused. This replaces the old "quoted keys are accepted" case.
  it("fails quoted keys for the S6 flags", () => {
    const source = [
      HEADER,
      "init(({",
      '  "debug": false,',
      '  "spotlight": false,',
      "  beforeSend: scrubSentryEvent,",
      `  ${DATA_COLLECTION},`,
      "  dsn: process.env.SENTRY_DSN,",
      "}));",
    ].join("\n");
    expectRuleOn(repoWithInit(source), "T5", INIT_PATH);
  });

  it("accepts key order changes, the optional environment and release, and a parenthesised literal", () => {
    const source = [
      HEADER,
      "init(({",
      "  debug: false,",
      "  spotlight: false,",
      "  environment: process.env.APP_ENV,",
      "  release: process.env.VERCEL_GIT_COMMIT_SHA,",
      "  beforeSend: scrubSentryEvent,",
      `  ${DATA_COLLECTION.replace("frameContextLines: 5", "frameContextLines: 0")},`,
      "  dsn: process.env.SENTRY_DSN,",
      `  ${INTEGRATIONS},`,
      "}));",
    ].join("\n");
    expectClean(repoWithInit(source));
  });

  it("accepts any number for frameContextLines and rejects a non-number", () => {
    for (const lines of ["0", "5", "20"]) {
      const block = DATA_COLLECTION.replace("frameContextLines: 5", `frameContextLines: ${lines}`);
      expectClean(repoWithInit(initSource({ dataCollection: block })));
    }
    const text = DATA_COLLECTION.replace("frameContextLines: 5", 'frameContextLines: "5"');
    expectRuleOn(repoWithInit(initSource({ dataCollection: text })), "T5", INIT_PATH);
  });
});

describe("C73-T6: beforeSend is scrubSentryEvent from the allow-list module", () => {
  const imp = (line: string) => HEADER.replace(/import \{ scrubSentryEvent \}.*/, line);

  it.each([
    ["missing", { beforeSend: "" }],
    ["an inline function", { beforeSend: "beforeSend: (event) => event" }],
    [
      "a delete-only function",
      { beforeSend: "beforeSend: (e) => { delete e.request; return e; }" },
    ],
    ["a wrapped scrubber", { beforeSend: "beforeSend: wrap(scrubSentryEvent)" }],
    ["a cast scrubber", { beforeSend: "beforeSend: scrubSentryEvent as never" }],
    ["another identifier", { beforeSend: "beforeSend: scrubOther" }],
    ["a duplicate", { beforeSend: "beforeSend: scrubSentryEvent,\n  beforeSend: undefined" }],
    ["a method", { beforeSend: "beforeSend() { return null; }" }],
    ["only in a comment", { beforeSend: "// beforeSend: scrubSentryEvent" }],
  ])("fails beforeSend that is %s", (_title, parts) => {
    expectRuleOn(repoWithInit(initSource(parts)), "T6", INIT_PATH);
  });

  it.each([
    ["not imported at all", HEADER.replace(/import \{ scrubSentryEvent \}.*\n?/, "")],
    ["imported from another module", imp('import { scrubSentryEvent } from "@/server/log/other";')],
    [
      "imported under another name",
      imp('import { other as scrubSentryEvent } from "@/server/log/sentry-scrub";'),
    ],
    [
      "a type-only import",
      imp('import type { scrubSentryEvent } from "@/server/log/sentry-scrub";'),
    ],
    [
      "an inline type import",
      imp('import { type scrubSentryEvent } from "@/server/log/sentry-scrub";'),
    ],
    ["a default import", imp('import scrubSentryEvent from "@/server/log/sentry-scrub";')],
    ["a namespace import", imp('import * as scrubSentryEvent from "@/server/log/sentry-scrub";')],
    [
      "a look-alike module path",
      imp('import { scrubSentryEvent } from "@/server/log/sentry-scrub-extra";'),
    ],
    [
      "a relative look-alike module path",
      imp('import { scrubSentryEvent } from "./server/log/sentry-scrub-extra";'),
    ],
    [
      "a relative look-alike in a sibling folder",
      imp('import { scrubSentryEvent } from "./server/logs/sentry-scrub";'),
    ],
  ])("fails when the scrubber is %s", (_title, header) => {
    expectRuleOn(repoWithInit(initSource({ header })), "T6", INIT_PATH);
  });

  it.each([
    "./server/log/sentry-scrub",
    "./server/log/sentry-scrub.ts",
    "./server/log/sentry-scrub.js",
    "@/server/log/sentry-scrub",
  ])("accepts the scrubber imported from %s", (specifier) => {
    const header = imp(`import { scrubSentryEvent } from "${specifier}";`);
    expectClean(repoWithInit(initSource({ header })));
  });

  it("checks every init on its own: a compliant init does not cover a bare one in another file", () => {
    const bare = file(
      "sentry.server.config.ts",
      'import * as Sentry from "@sentry/nextjs";\nSentry.init({ dsn: "x" });\n',
    );
    expectRuleOn(repo([bare]), "T5", "sentry.server.config.ts");
    expectRuleOn(repo([bare]), "T6", "sentry.server.config.ts");
  });
});
