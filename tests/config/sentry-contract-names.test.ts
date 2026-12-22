import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import { expectEveryCaseToFail, expectProblem } from "../support/sentry-assertions";
import {
  BEFORE_SEND,
  DATA_COLLECTION,
  INSTRUMENTATION_SOURCE,
  SERVER_CONFIG,
  addFiles,
  makeFile,
  makeInitFile,
  repositoryWith,
} from "../support/sentry-fixtures";

// Rule T7 of the C54 (a) tripwire (architecture section 8 "Sentry contract", S2, S3, S5, S6):
// forbidden names in src/ and in every init file, and imports limited to the allow-list.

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
  const elsewhere = (text: string) => addFiles(makeFile("src/lib/x.ts", text));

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
    "withSentryConfig",
    "spotlightIntegration",
  ])("fails the named import of %s", (name) => {
    const fixture = elsewhere(`import { ${name} } from "@sentry/nextjs";\nexport {};`);
    expectProblem(fixture, "T7", "src/lib/x.ts");
  });
});

describe("T7 init files outside src/ (#101 F3, QLT-R2-02)", () => {
  const rootInit = (extra: string, path = "sentry.server.config.ts") =>
    makeInitFile(`${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  ${extra}`, { path });

  expectEveryCaseToFail([
    [
      "a forbidden name in a root init file",
      () => addFiles(rootInit("tracesSampleRate: 1,")),
      "T7",
      "sentry.server.config.ts",
    ],
    [
      "a forbidden name in an init file in scripts/",
      () => addFiles(rootInit("enableLogs: true,", "scripts/worker.ts")),
      "T7",
      "scripts/worker.ts",
    ],
    [
      "a quoted forbidden name in a root init file",
      () => addFiles(rootInit('"sendDefaultPii": true,')),
      "T7",
      "sentry.server.config.ts",
    ],
  ]);

  it("leaves a file outside src/ that has no init alone", () => {
    const config = makeFile("next.config.ts", "export const options = { tracesSampleRate: 1 };");
    expect(sentryContractProblems(addFiles(config))).toEqual([]);
  });

  it("leaves a script outside src/ that names a forbidden option and imports nothing alone", () => {
    const script = makeFile(
      "scripts/probe.ts",
      "export const o = { enableLogs: true, sendDefaultPii: 1 };",
    );
    expect(sentryContractProblems(addFiles(script))).toEqual([]);
  });
});

describe("T7 namespace members and other ways in", () => {
  const namespace = (use: string) =>
    addFiles(makeFile("src/a.ts", `import * as Sentry from "@sentry/nextjs";\n${use}`));

  expectEveryCaseToFail([
    ["Sentry.setUser", () => namespace("Sentry.setUser({ id: 1 });"), "T7"],
    ["Sentry.logger.info", () => namespace('Sentry.logger.info("x");'), "T7"],
    ['Sentry["metrics"]', () => namespace('Sentry["metrics"].count("x", 1);'), "T7"],
    [
      "Sentry.withSentryConfig (S2)",
      () => namespace("export default Sentry.withSentryConfig({});"),
      "T7",
    ],
    [
      "Sentry.spotlightIntegration (S6)",
      () => namespace("export const i = Sentry.spotlightIntegration();"),
      "T7",
    ],
    ["the namespace used as a value", () => namespace("export const s = Sentry;"), "T7"],
    ["a destructured namespace", () => namespace("export const { setUser } = Sentry;"), "T7"],
    [
      "a re-export of init",
      () => addFiles(makeFile("src/a.ts", 'export { init } from "@sentry/nextjs";')),
      "T7",
    ],
    ["an export *", () => addFiles(makeFile("src/a.ts", 'export * from "@sentry/nextjs";')), "T7"],
    [
      "a require",
      () => addFiles(makeFile("src/a.ts", 'export const s = require("@sentry/nextjs");')),
      "T7",
    ],
    [
      "a dynamic import",
      () => addFiles(makeFile("src/a.ts", 'export const s = import("@sentry/nextjs");')),
      "T7",
    ],
    [
      "withSentryConfig around next.config.ts (S2: not in v1.0)",
      () =>
        addFiles(
          makeFile(
            "next.config.ts",
            'import { withSentryConfig } from "@sentry/nextjs";\nexport default withSentryConfig({});',
          ),
        ),
      "T7",
      "next.config.ts",
    ],
    [
      "spotlightIntegration in the init file's integrations (S6)",
      () =>
        repositoryWith(
          makeInitFile(
            `${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  integrations: [spotlightIntegration()],`,
            {
              imports:
                'import { init, spotlightIntegration, type ExhaustiveDataCollection } from "@sentry/nextjs";\nimport { scrubSentryEvent } from "@/server/log/sentry-scrub";',
            },
          ),
        ),
      "T7",
      SERVER_CONFIG,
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
    const instrumentation = makeFile(INSTRUMENTATION_SOURCE.path, allowed);
    expect(sentryContractProblems(addFiles(instrumentation))).toEqual([]);
  });
});

describe("T7 Sentry module names outside a static import (SEC-01)", () => {
  const withSource = (text: string) => () => addFiles(makeFile("src/lib/loader.ts", text));

  expectEveryCaseToFail([
    [
      "createRequire(import.meta.url)(name)",
      withSource(
        'const load = createRequire(import.meta.url);\nexport const s = load("@sentry/nextjs");',
      ),
      "T7",
    ],
    ["module.require", withSource('export const s = module.require("@sentry/nextjs");'), "T7"],
    ["require.call", withSource('export const s = require.call(null, "@sentry/nextjs");'), "T7"],
    ["a concatenated name", withSource('export const s = require("@sentry/" + "nextjs");'), "T7"],
    [
      "a template with a substitution",
      withSource("export const s = load(`@sentry/${pkg}`);"),
      "T7",
    ],
    [
      "a template without a substitution",
      withSource("export const s = load(`@sentry/nextjs`);"),
      "T7",
    ],
    [
      "a name kept in a variable",
      withSource('const name = "@sentry/nextjs";\nexport const s = load(name);'),
      "T7",
    ],
    [
      "an @sentry-internal name",
      withSource('export const s = load("@sentry-internal/tracing");'),
      "T7",
    ],
    [
      "a name in an array handed to a loader",
      withSource('export const s = ["@sentry/nextjs"].map(load);'),
      "T7",
    ],
    [
      "a name with a deep path",
      withSource('export const s = load("@sentry/nextjs/server");'),
      "T7",
    ],
    [
      "an escaped name in a call",
      withSource('export const s = load("\\u0040sentry/nextjs");'),
      "T7",
    ],
  ]);

  it.each([
    ["prose that mentions the package", 'export const m = "@sentry/nextjs is not installed";'],
    ["a look-alike scope", 'export const m = "@sentryfoo/x";'],
    ["a comment", '// load("@sentry/nextjs")\nexport {};'],
    [
      "a static type import",
      'import type { ErrorEvent } from "@sentry/nextjs";\nexport type E = ErrorEvent;',
    ],
    [
      "a static import of an allowed value",
      'import { flush } from "@sentry/nextjs";\nexport const f = flush;',
    ],
  ])("leaves %s alone", (_title, text) => {
    expect(sentryContractProblems(withSource(text)())).toEqual([]);
  });

  it("names the string and the line", () => {
    const problems = sentryContractProblems(
      withSource('\nexport const s = load("@sentry/nextjs");')(),
    );
    expect(problems).toContainEqual(
      expect.stringMatching(
        /^T7 .*src\/lib\/loader\.ts:2: "@sentry\/nextjs" may be named only in a static import/,
      ),
    );
  });
});
