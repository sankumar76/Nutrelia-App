import { describe, expect, it } from "vitest";
import {
  activationReasons,
  sentryContractProblems,
  type Repository,
} from "../support/sentry-contract";
import type { SourceFile } from "../support/sentry-source";

// The detector behind the C54 (a) tripwire (architecture section 8 "Sentry contract", rules T1 to
// T8), shown on fixtures: one compliant repository that stays green (QA probe P3) and, for every
// rule, repositories that must fail. The repository itself is checked in
// tests/config/age-gate-redaction.test.ts. No fixture holds a real DSN, key or personal data.

const SERVER_CONFIG = "src/sentry.server.config.ts";
const IMPORTS = [
  'import { init, type ExhaustiveDataCollection } from "@sentry/nextjs";',
  'import { scrubSentryEvent } from "@/server/log/sentry-scrub";',
].join("\n");
const DATA_COLLECTION = `dataCollection: {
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
const BEFORE_SEND = "beforeSend: scrubSentryEvent,";
const PROOF =
  'import { registerAction } from "@/actions/auth";\nconst transport = stubTransport();';

function initFile(body: string, imports = IMPORTS, path = SERVER_CONFIG): SourceFile {
  return { path, source: `${imports}\n\ninit({ dsn: env.sentryDsn, ${body} });\n` };
}

const COMPLIANT = initFile(`${DATA_COLLECTION}\n  ${BEFORE_SEND}`);

function repository(overrides: Partial<Repository> = {}): Repository {
  return {
    manifest: { dependencies: { "@sentry/nextjs": "11.27.0" } },
    lock: { packages: { "node_modules/@sentry/nextjs": { version: "11.27.0" } } },
    files: [COMPLIANT],
    runtimeProof: PROOF,
    ...overrides,
  };
}

/** The repository with these files in place of the compliant init file. */
function withFiles(...files: SourceFile[]): Repository {
  return repository({ files });
}

/** The repository with these files added beside the compliant init file. */
function plus(...files: SourceFile[]): Repository {
  return repository({ files: [COMPLIANT, ...files] });
}

function source(path: string, text: string): SourceFile {
  return { path, source: text };
}

const RUNTIME_PROOF_PATH = "tests/integration/sentry-envelope.test.ts";
const RULES_ON_FIXTURE_FILE = new Set(["T3", "T4", "T5", "T6", "T7"]);

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/** Asserts that `rule` reports a problem in `file`: failing for some other reason is not enough. */
function expectProblem(fixture: Repository, rule: string, file: string): void {
  const pattern = new RegExp(`^${rule} \\(.*\\) ${escapeRegExp(file)}(:\\d+)?: `);
  expect(sentryContractProblems(fixture)).toContainEqual(expect.stringMatching(pattern));
}

/** A fixture, the rule it must trip, and the file the problem must name (default: the last fixture file). */
type Case = [title: string, fixture: Repository, rule: string, file?: string];

function expectEveryCaseToFail(cases: Case[]): void {
  it.each(cases)("%s", (_title, fixture, rule, file) => {
    const named =
      file ?? (RULES_ON_FIXTURE_FILE.has(rule) ? fixture.files.at(-1)?.path : undefined);
    if (named === undefined) throw new Error(`case for ${rule} needs the expected file`);
    expectProblem(fixture, rule, named);
  });
}

describe("T1 activation: dormant without Sentry, active with any trace of it", () => {
  const nothing = repository({ manifest: {}, lock: undefined, files: [], runtimeProof: undefined });

  it("is dormant on a repository with no Sentry", () => {
    expect(sentryContractProblems(nothing)).toEqual([]);
  });

  it("is dormant on look-alikes, comments and strings that only mention Sentry", () => {
    const quiet = repository({
      manifest: { dependencies: { "@sentryfoo/x": "1", sentry: "1" } },
      lock: { packages: { "node_modules/@sentryfoo/x": { version: "1.0.0" } } },
      files: [
        source("src/a.ts", "// Sentry (@sentry/nextjs) arrives in STORY-01.08\nexport {};"),
        source("next.config.ts", 'export const glob = "@sentry/*";'),
      ],
      runtimeProof: undefined,
    });
    expect(sentryContractProblems(quiet)).toEqual([]);
  });

  it("stays green on the compliant repository (probe P3)", () => {
    expect(sentryContractProblems(repository())).toEqual([]);
  });

  it.each(["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"])(
    "activates on a Sentry key in %s",
    (section) => {
      const fixture = { ...nothing, manifest: { [section]: { "@sentry/cli": "2.0.0" } } };
      expect(activationReasons(fixture)).toHaveLength(1);
    },
  );

  it.each([
    ["overrides", { overrides: { "@sentry/core": "11.27.0" } }],
    ["nested overrides", { overrides: { next: { "@sentry-internal/x": "1.0.0" } } }],
    ["an npm: alias value (probe P5)", { dependencies: { errs: "npm:@sentry/nextjs@^11.0.0" } }],
    ["an npm: alias in overrides", { overrides: { y: "npm:@sentry-internal/x@1" } }],
  ])("activates on %s", (_title, manifest) => {
    expect(activationReasons({ ...nothing, manifest })).toHaveLength(1);
  });

  it.each(["node_modules/@sentry/core", "node_modules/foo/node_modules/@sentry-internal/x"])(
    "activates on the lock file key %s",
    (key) => {
      expect(activationReasons({ ...nothing, lock: { packages: { [key]: {} } } })).toHaveLength(1);
    },
  );

  it.each([
    'import { init } from "@sentry/nextjs";',
    'import "@sentry-internal/tracing";',
    'import type { Event } from "@sentry/core";',
    'const sentry = require("@sentry/node");',
    'const sentry = await import("@sentry/nextjs");',
    'export * from "@sentry/nextjs";',
  ])("activates on the import %s", (line) => {
    const fixture = { ...nothing, files: [source("src/a.ts", line)] };
    expect(activationReasons(fixture)).toHaveLength(1);
  });
});

describe("T2 version (S1): major 11, exact pin, only @sentry/nextjs", () => {
  const dependency = (spec: string): Repository =>
    repository({ manifest: { dependencies: { "@sentry/nextjs": spec } } });

  it.each(["^11.27.0", "~11.27.0", "*", "11.x", ">=11", "npm:@sentry/nextjs@11.27.0"])(
    "fails the spec %s",
    (spec) => {
      expectProblem(dependency(spec), "T2", "package.json");
    },
  );

  expectEveryCaseToFail([
    [
      "another direct @sentry package",
      repository({
        manifest: {
          dependencies: { "@sentry/nextjs": "11.27.0" },
          devDependencies: { "@sentry/cli": "2.0.0" },
        },
      }),
      "T2",
      "package.json",
    ],
    [
      "an alias of @sentry/nextjs under another name (probe P5)",
      repository({ manifest: { dependencies: { errs: "npm:@sentry/nextjs@11.27.0" } } }),
      "T2",
      "package.json",
    ],
    [
      "no @sentry/nextjs dependency at all",
      repository({ manifest: {}, lock: undefined }),
      "T2",
      "package.json",
    ],
    [
      "a v10 lock entry",
      repository({ lock: { packages: { "node_modules/@sentry/nextjs": { version: "10.78.1" } } } }),
      "T2",
      "package-lock.json",
    ],
    [
      "a v12 lock entry",
      repository({ lock: { packages: { "node_modules/@sentry/nextjs": { version: "12.0.0" } } } }),
      "T2",
      "package-lock.json",
    ],
    [
      "v10 in package.json when there is no lock entry",
      { ...dependency("10.78.1"), lock: undefined },
      "T2",
      "package.json",
    ],
    [
      "an import of a Sentry package other than @sentry/nextjs",
      plus(source("src/a.ts", 'import { init } from "@sentry/core";')),
      "T2",
      "src/a.ts",
    ],
  ]);

  it("passes an exact v11 spec when there is no lock entry", () => {
    expect(sentryContractProblems({ ...dependency("11.27.0"), lock: undefined })).toEqual([]);
  });
});

describe("T3 client ban (S2): no client or Edge init, no Sentry in browser code", () => {
  const browser = (path: string, text: string): Repository => plus(source(path, text));
  const IMPORT_SENTRY =
    'import { captureException } from "@sentry/nextjs";\nexport const f = captureException;';

  expectEveryCaseToFail([
    [
      "instrumentation-client.ts in the root",
      browser("instrumentation-client.ts", "export {};"),
      "T3",
    ],
    [
      "instrumentation-client.ts in src",
      browser("src/instrumentation-client.ts", "export {};"),
      "T3",
    ],
    ["sentry.client.config.js", browser("sentry.client.config.js", "export {};"), "T3"],
    ["sentry.edge.config.ts", browser("sentry.edge.config.ts", "export {};"), "T3"],
    [
      "a use client file that imports Sentry",
      browser("src/app/x.tsx", `"use client";\n${IMPORT_SENTRY}`),
      "T3",
    ],
    [
      "global-error.tsx that imports Sentry",
      browser("src/app/global-error.tsx", IMPORT_SENTRY),
      "T3",
    ],
    ["a component that imports Sentry", browser("src/components/a.tsx", IMPORT_SENTRY), "T3"],
  ]);

  it("allows a server file to import captureException and flush", () => {
    expect(sentryContractProblems(browser("src/server/x.ts", IMPORT_SENTRY))).toEqual([]);
  });
});

describe("T4 per init: every init call is checked on its own", () => {
  const bareInit = "init({ dsn: env.sentryDsn });";

  expectEveryCaseToFail([
    [
      "a compliant init plus a bare second init in one file (QLT-01, P7)",
      withFiles(source(SERVER_CONFIG, `${COMPLIANT.source}\n${bareInit}`)),
      "T5",
    ],
    [
      "a compliant init file plus a bare init in another file (P8)",
      plus(
        source(
          "sentry.server.config.ts",
          `import * as Sentry from "@sentry/nextjs";\nSentry.init({ dsn: env.sentryDsn });`,
        ),
      ),
      "T5",
    ],
    [
      "an aliased init",
      plus(source("src/a.ts", `import { init as start } from "@sentry/nextjs";\nstart({});`)),
      "T5",
    ],
    [
      "a bracket-access init",
      plus(source("src/a.ts", `import * as S from "@sentry/nextjs";\nS["init"]({});`)),
      "T5",
    ],
    [
      "the compliant block only in a comment",
      withFiles(
        source(SERVER_CONFIG, `${IMPORTS}\n// ${BEFORE_SEND}\ninit({ dsn: env.sentryDsn });`),
      ),
      "T6",
    ],
    [
      "an init argument that is not a literal",
      withFiles(source(SERVER_CONFIG, `${IMPORTS}\ninit(options);`)),
      "T4",
    ],
  ]);

  it("is not fooled by a comment opener inside a string (QLT-03, probe P5 of NUT-19)", () => {
    const trick =
      'const open = "/*";\nexport const o = { tracesSampleRate: 1 };\nconst close = "*/";';
    expectProblem(plus(source("src/lib/x.ts", trick)), "T7", "src/lib/x.ts");
  });

  it("is not fooled by // inside a URL string on the same line", () => {
    const url = 'const u = "https://example.invalid"; export const o = { enableLogs: true };';
    expectProblem(plus(source("src/lib/x.ts", url)), "T7", "src/lib/x.ts");
  });
});

describe("T5 dataCollection (S3): the contract's block, no spread, no cast", () => {
  const block = (from: string, to: string): Repository => {
    expect(DATA_COLLECTION).toContain(from);
    return withFiles(initFile(`${DATA_COLLECTION.replace(from, to)}\n  ${BEFORE_SEND}`));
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
  const body = (extra: string): Repository =>
    withFiles(initFile(`${extra}\n  ${DATA_COLLECTION}\n  ${BEFORE_SEND}`));

  it("fails the SEC-01 spread with a cast, and reports the spread and the cast", () => {
    const problems = sentryContractProblems(body("...({ sendDefaultPii: false } as object),"));
    const t5 = problems.filter((problem) => problem.startsWith("T5")).join("\n");
    expect(t5).toContain("a spread (...)");
    expect(t5).toContain("an `as` cast");
    expectProblem(body("...({ sendDefaultPii: false } as object),"), "T7", SERVER_CONFIG);
  });

  expectEveryCaseToFail([
    ["a cast on another option", body("dsn: env.sentryDsn as string,"), "T5"],
    ["a computed key", body('["tracesSampleRate"]: 1,'), "T5"],
    ["a second dataCollection block", body(DATA_COLLECTION), "T5"],
    [
      "a dataCollection taken from a variable",
      withFiles(initFile(`dataCollection: collect,\n  ${BEFORE_SEND}`)),
      "T5",
    ],
    ["no dataCollection at all", withFiles(initFile(BEFORE_SEND)), "T5"],
    [
      "a block without satisfies",
      withFiles(
        initFile(
          `${DATA_COLLECTION.replace(" satisfies ExhaustiveDataCollection", "")}\n  ${BEFORE_SEND}`,
        ),
      ),
      "T5",
    ],
    [
      "a block that satisfies another type",
      withFiles(
        initFile(
          `${DATA_COLLECTION.replace("ExhaustiveDataCollection", "Other")}\n  ${BEFORE_SEND}`,
        ),
      ),
      "T5",
    ],
    [
      "satisfies a type that is not imported from the SDK",
      withFiles(
        initFile(
          `${DATA_COLLECTION}\n  ${BEFORE_SEND}`,
          IMPORTS.replace(", type ExhaustiveDataCollection", ""),
        ),
      ),
      "T5",
    ],
  ]);
});

describe("T6 beforeSend (S4): scrubSentryEvent, from the allow-list module", () => {
  const hook = (beforeSend: string, imports = IMPORTS, path = SERVER_CONFIG): Repository =>
    withFiles(initFile(`${DATA_COLLECTION}\n  ${beforeSend}`, imports, path));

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
  ]);

  it("accepts the relative path to the allow-list module", () => {
    const relative = IMPORTS.replace("@/server/log/sentry-scrub", "./server/log/sentry-scrub");
    expect(sentryContractProblems(hook(BEFORE_SEND, relative))).toEqual([]);
  });
});

describe("T7 names and imports (S3, S5): forbidden names, imports limited to the allow-list", () => {
  const names = [
    "sendDefaultPii",
    "includeLocalVariables",
    "localVariablesIntegration",
    "tracesSampleRate",
    "tracesSampler",
    "traceLifecycle",
    "enableLogs",
    "consoleLoggingIntegration",
    "pinoIntegration",
    "winstonIntegration",
  ];
  const elsewhere = (text: string): Repository => plus(source("src/lib/x.ts", text));

  it.each(names)("fails %s in any file under src", (name) => {
    expectProblem(elsewhere(`export const options = { ${name}: 1 };`), "T7", "src/lib/x.ts");
  });

  it.each(names)("fails %s written as a quoted key", (name) => {
    expectProblem(elsewhere(`export const options = { "${name}": 1 };`), "T7", "src/lib/x.ts");
  });

  it("does not count a forbidden name that only appears in a comment", () => {
    expect(
      sentryContractProblems(elsewhere("// tracesSampleRate: 1\n/* sendDefaultPii */\nexport {};")),
    ).toEqual([]);
  });

  it.each([
    "setUser",
    "setContext",
    "setExtra",
    "addBreadcrumb",
    "logger",
    "metrics",
    "startSpan",
    "withScope",
  ])("fails the named import of %s", (name) => {
    const fixture = elsewhere(`import { ${name} } from "@sentry/nextjs";\nexport {};`);
    expectProblem(fixture, "T7", "src/lib/x.ts");
  });
});

describe("T7 namespace members and other ways in", () => {
  const namespace = (use: string): Repository =>
    plus(source("src/a.ts", `import * as Sentry from "@sentry/nextjs";\n${use}`));

  expectEveryCaseToFail([
    ["Sentry.setUser", namespace("Sentry.setUser({ id: 1 });"), "T7"],
    ["Sentry.logger.info", namespace('Sentry.logger.info("x");'), "T7"],
    ['Sentry["metrics"]', namespace('Sentry["metrics"].count("x", 1);'), "T7"],
    ["the namespace used as a value", namespace("export const s = Sentry;"), "T7"],
    ["a destructured namespace", namespace("export const { setUser } = Sentry;"), "T7"],
    [
      "a re-export of init",
      plus(source("src/a.ts", 'export { init } from "@sentry/nextjs";')),
      "T7",
    ],
    ["an export *", plus(source("src/a.ts", 'export * from "@sentry/nextjs";')), "T7"],
    ["a require", plus(source("src/a.ts", 'export const s = require("@sentry/nextjs");')), "T7"],
    [
      "a dynamic import",
      plus(source("src/a.ts", 'export const s = import("@sentry/nextjs");')),
      "T7",
    ],
  ]);

  it("accepts the allowed values and types, by name and through a namespace", () => {
    const allowed = [
      'import { captureRequestError, captureException, flush, type ErrorEvent, type EventHint } from "@sentry/nextjs";',
      'import * as Sentry from "@sentry/nextjs";',
      "export const onRequestError = Sentry.captureRequestError;",
      "export const all = [captureRequestError, captureException, flush, Sentry.flush];",
      "export type Hooks = [ErrorEvent, EventHint, Sentry.ErrorEvent];",
    ].join("\n");
    expect(sentryContractProblems(plus(source("src/instrumentation.ts", allowed)))).toEqual([]);
  });
});

describe("T8 runtime proof present (C54 (c), SEC-04)", () => {
  const proof = (runtimeProof: string | undefined): Repository => repository({ runtimeProof });

  expectEveryCaseToFail([
    ["no tests/integration/sentry-envelope.test.ts", proof(undefined), "T8", RUNTIME_PROOF_PATH],
    [
      "a proof that never mentions registerAction",
      proof("const transport = stubTransport();"),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof with no transport",
      proof('import { registerAction } from "@/actions/auth";'),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof that only talks about both in a comment",
      proof("// registerAction through a stub transport"),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
  ]);

  it("accepts a proof that references registerAction and a stub transport", () => {
    expect(sentryContractProblems(proof(PROOF))).toEqual([]);
  });
});

describe("failure messages", () => {
  const problems = sentryContractProblems(
    withFiles(
      initFile(
        "...({ sendDefaultPii: false } as object),\n  beforeSend(event) { delete event.request; return event; },",
      ),
    ),
  );

  it("start with the rule, name the file and point to architecture section 8", () => {
    expect(problems.length).toBeGreaterThan(0);
    for (const message of problems) {
      expect(message).toMatch(/^T[1-8] \(/);
      expect(message).toContain(SERVER_CONFIG);
      expect(message).toContain('architecture section 8 "Sentry contract"');
    }
  });

  it("never tell the developer to set sendDefaultPii", () => {
    for (const message of problems) {
      expect(message).not.toMatch(/(set|use|add)\s+sendDefaultPii|sendDefaultPii\s*:\s*false/i);
    }
  });
});
