import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../../support/sentry-contract";
import {
  HEADER,
  INIT_PATH,
  PROOF_PATH,
  PROOF_SOURCE,
  expectAnyProblemOn,
  expectClean,
  expectRuleOn,
  file,
  initSource,
  problemsOf,
  repo,
  repoWithInit,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73, GitHub #101 F3 (T7 for init files outside src/), architecture
// v1.0.17 section 8 rules T7, T8 (S6 variables) and the failure messages.

describe("C73-T7: forbidden names, import allow-list (S2, S3, S5, S6)", () => {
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

  it.each(names)("fails %s in any src file", (name) => {
    expectRuleOn(
      repo([file("src/lib/a.ts", `export const o = { ${name}: 1 };`)]),
      "T7",
      "src/lib/a.ts",
    );
  });

  it.each(names)("fails %s as a quoted key, a member and an element access", (name) => {
    for (const text of [
      `export const o = { "${name}": 1 };`,
      `export const p = o.${name};`,
      `export const q = o["${name}"];`,
    ]) {
      expectRuleOn(repo([file("src/lib/a.ts", text)]), "T7", "src/lib/a.ts");
    }
  });

  it.each(names)("fails %s in the init argument itself", (name) => {
    expectRuleOn(repoWithInit(initSource({ entries: `${name}: 1` })), "T7", INIT_PATH);
  });

  // QLT-03 / SEC-05 regressions (NUT-19 round 1): the two tests that guarded the comment reader
  // were dropped in the C73 refactor (QA finding T-1, test report), so QA keeps them here, with two more shapes.
  it.each([
    [
      "a comment opener inside a string",
      'const open = "/*";\nexport const o = { tracesSampleRate: 1 };\nconst close = "*/";',
    ],
    [
      "// inside a URL string on the same line",
      'const u = "https://example.invalid"; export const o = { enableLogs: true };',
    ],
    [
      "// inside a template string",
      "const t = `a // b`;\nexport const o = { sendDefaultPii: true };",
    ],
    [
      "a comment opener inside a regular expression",
      "const r = /\\/*/;\nexport const o = { traceLifecycle: 'static' };\nconst s = '*/';",
    ],
  ])("is not fooled by %s", (_title, source) => {
    expectRuleOn(repo([file("src/lib/x.ts", source)]), "T7", "src/lib/x.ts");
  });

  it("ignores forbidden names that only appear in comments", () => {
    expectClean(
      repo([
        file("src/lib/a.ts", "// tracesSampleRate\n/* sendDefaultPii enableLogs */\nexport {};"),
      ]),
    );
  });

  it.each([
    "setUser",
    "setContext",
    "setExtra",
    "setTag",
    "addBreadcrumb",
    "logger",
    "metrics",
    "startSpan",
    "withScope",
    "withSentryConfig",
    "spotlightIntegration",
    "captureMessage",
    "getClient",
    "Scope",
  ])("fails the named import of %s", (name) => {
    expectRuleOn(
      repo([
        file("src/lib/a.ts", `import { ${name} } from "@sentry/nextjs";\nexport { ${name} };`),
      ]),
      "T7",
      "src/lib/a.ts",
    );
  });

  it.each([
    "setUser",
    "withSentryConfig",
    "spotlightIntegration",
    "logger",
    "metrics",
    "startSpan",
    "consoleLoggingIntegration",
  ])("fails the namespace member %s, read or called", (member) => {
    const source = `import * as Sentry from "@sentry/nextjs";\nexport const x = Sentry.${member};\n`;
    expectRuleOn(repo([file("src/lib/a.ts", source)]), "T7", "src/lib/a.ts");
    const bracket = `import * as Sentry from "@sentry/nextjs";\nexport const x = Sentry["${member}"];\n`;
    expectRuleOn(repo([file("src/lib/a.ts", bracket)]), "T7", "src/lib/a.ts");
  });

  it.each([
    [
      "a named import in next.config.ts",
      "next.config.ts",
      'import { withSentryConfig } from "@sentry/nextjs";\nexport default withSentryConfig({});',
    ],
    [
      "a namespace member in next.config.ts",
      "next.config.ts",
      'import * as Sentry from "@sentry/nextjs";\nexport default Sentry.withSentryConfig({});',
    ],
    [
      "a default import called as a function",
      "next.config.ts",
      'import withSentryConfig from "@sentry/nextjs";\nexport default withSentryConfig({});',
    ],
    [
      "a require in next.config.js",
      "next.config.js",
      'const { withSentryConfig } = require("@sentry/nextjs");\nmodule.exports = withSentryConfig({});',
    ],
    [
      "a named import in next.config.mjs",
      "next.config.mjs",
      'import { withSentryConfig } from "@sentry/nextjs";\nexport default withSentryConfig({});',
    ],
    [
      "spotlightIntegration in integrations",
      INIT_PATH,
      'import { spotlightIntegration } from "@sentry/nextjs";\nexport const s = [spotlightIntegration()];',
    ],
    [
      "a namespace spotlightIntegration",
      "src/lib/a.ts",
      'import * as Sentry from "@sentry/nextjs";\nexport const s = [Sentry.spotlightIntegration()];',
    ],
    [
      "a re-export of withSentryConfig",
      "src/lib/a.ts",
      'export { withSentryConfig } from "@sentry/nextjs";',
    ],
  ])("refuses %s", (_title, path, source) => {
    const fixture =
      path === INIT_PATH ? repoWithInit(`${initSource()}\n${source}`) : repo([file(path, source)]);
    expectAnyProblemOn(fixture, path);
  });

  it("refuses spotlightIntegration listed inside the init integrations option", () => {
    const source = initSource({
      header: HEADER.replace("init,", "init, spotlightIntegration,"),
      entries: "integrations: [spotlightIntegration()]",
    });
    expectRuleOn(repoWithInit(source), "T7", INIT_PATH);
  });

  it("accepts the allowed values and types, by name and through a namespace", () => {
    const named = file(
      "src/server/log/a.ts",
      'import { captureRequestError, captureException, flush, type ErrorEvent, type EventHint, type ExhaustiveDataCollection } from "@sentry/nextjs";\nexport { captureRequestError, captureException, flush };\nexport type T = [ErrorEvent, EventHint, ExhaustiveDataCollection];',
    );
    const spaced = file(
      "src/server/log/b.ts",
      'import * as Sentry from "@sentry/nextjs";\nexport const a = [Sentry.captureRequestError, Sentry.captureException, Sentry.flush];\nexport type T = [Sentry.ErrorEvent, Sentry.EventHint, Sentry.ExhaustiveDataCollection];',
    );
    expectClean(repo([named, spaced]));
  });

  // F3 (QLT-R2-02): the init-file branch of T7, and the negative side.
  it.each([
    "sentry.server.config.ts",
    "scripts/worker.ts",
    "lib/boot.ts",
    "packages/x/src/boot.ts",
  ])("F3: fails a forbidden name in an init file outside src/ (%s)", (path) => {
    const source = `import * as Sentry from "@sentry/nextjs";\nSentry.init({ tracesSampleRate: 1 });\n`;
    expectRuleOn(repo([file(path, source)]), "T7", path);
  });

  it("F3: does not flag a forbidden name outside src/ in a file that has no init call", () => {
    for (const path of ["scripts/tune.ts", "e2e/x.ts", "config/sample.ts", "next.config.ts"]) {
      const fixture = repo([
        file(path, "export const sample = { tracesSampleRate: 1, enableLogs: true };"),
      ]);
      expect(problemsOf(fixture).filter((line) => line.startsWith("T7"))).toEqual([]);
    }
  });

  it("F3: still fails the same name inside src/ without any init call", () => {
    expectRuleOn(
      repo([file("src/lib/tune.ts", "export const sample = { tracesSampleRate: 1 };")]),
      "T7",
      "src/lib/tune.ts",
    );
  });
});

describe("C73-T8: the runtime proof (C54 (c)) and the S6 variables", () => {
  const withProof = (runtimeProof: string | undefined) => repo([], { runtimeProof });

  it("passes the proof that references registerAction, a stub transport and both S6 variables", () => {
    expectClean(withProof(PROOF_SOURCE));
  });

  it("fails when the proof file does not exist", () => {
    expectRuleOn(withProof(undefined), "T8", PROOF_PATH);
  });

  it("fails an empty proof", () => {
    expectRuleOn(withProof(""), "T8", PROOF_PATH);
  });

  it.each([
    ["no registerAction", PROOF_SOURCE.replace("registerAction", "other")],
    ["no transport", PROOF_SOURCE.replaceAll("stubTransport", "stub")],
    [
      "no SENTRY_TRACES_SAMPLE_RATE",
      PROOF_SOURCE.replace("SENTRY_TRACES_SAMPLE_RATE", "OTHER_RATE"),
    ],
    ["no SENTRY_SPOTLIGHT", PROOF_SOURCE.replace("SENTRY_SPOTLIGHT", "OTHER_SPOT")],
    [
      "SENTRY_SPOTLIGHT only as a prefix of another name",
      PROOF_SOURCE.replace("SENTRY_SPOTLIGHT", "SENTRY_SPOTLIGHT_X"),
    ],
    [
      "both S6 variables only in a comment",
      `${PROOF_SOURCE.replace("SENTRY_TRACES_SAMPLE_RATE", "A").replace("SENTRY_SPOTLIGHT", "B")}\n// SENTRY_TRACES_SAMPLE_RATE SENTRY_SPOTLIGHT`,
    ],
    [
      "registerAction only in a comment",
      `${PROOF_SOURCE.replace("registerAction", "x")}\n// registerAction`,
    ],
    [
      "registerAction only as a string",
      `${PROOF_SOURCE.replace("registerAction", "x")}\nconst n = "registerAction";`,
    ],
    [
      "a transport only in a comment",
      `${PROOF_SOURCE.replaceAll("stubTransport", "stub")}\n// transport`,
    ],
    [
      "a transport only as a string",
      `${PROOF_SOURCE.replaceAll("stubTransport", "stub")}\nconst n = "stubTransport";`,
    ],
  ])("fails a proof with %s", (_title, source) => {
    expectRuleOn(withProof(source), "T8", PROOF_PATH);
  });

  it.each([
    ["the variables as string literals", PROOF_SOURCE],
    [
      "the variables as property reads",
      PROOF_SOURCE.replace(
        /const env = .*/,
        "process.env.SENTRY_TRACES_SAMPLE_RATE = '1';\nprocess.env.SENTRY_SPOTLIGHT = 'x';",
      ),
    ],
    [
      "the variables as quoted keys and an element access",
      PROOF_SOURCE.replace(
        /const env = .*/,
        "const env = { 'SENTRY_TRACES_SAMPLE_RATE': '1' };\nprocess.env['SENTRY_SPOTLIGHT'] = 'x';",
      ),
    ],
    ["a differently named transport", PROOF_SOURCE.replaceAll("stubTransport", "makeTransport")],
  ])("accepts a proof with %s", (_title, source) => {
    expectClean(withProof(source));
  });

  it("does not need the proof while the tripwire is dormant", () => {
    expect(
      sentryContractProblems({
        manifest: {},
        lock: undefined,
        files: [],
        paths: [],
        runtimeProof: undefined,
      }),
    ).toEqual([]);
  });
});

describe("C73: failure messages", () => {
  const broken = repo(
    [
      file("src/lib/a.ts", "export const o = { tracesSampleRate: 1 };"),
      file(
        "scripts/boot.ts",
        'import * as S from "@sentry/nextjs";\nS.init({});\nconst k = S.init;',
      ),
    ],
    { runtimeProof: undefined, paths: ["sentry.client.config.ts"] },
  );

  it("starts each message with its rule, names a file, and points to section 8", () => {
    const messages = problemsOf(broken);
    expect(messages.length).toBeGreaterThan(5);
    for (const message of messages) {
      expect(message).toMatch(/^T[1-8] \(.+\) \S+?(:\d+)?: /);
      expect(message).toContain('See architecture section 8 "Sentry contract".');
    }
  });

  it("never tells the developer to set sendDefaultPii", () => {
    for (const message of problemsOf(broken)) expect(message).not.toMatch(/sendDefaultPii/);
  });

  it("covers the five rules this change touched with named rules", () => {
    const rules = new Set(problemsOf(broken).map((message) => /^(T\d)/.exec(message)?.[1]));
    for (const rule of ["T3", "T4", "T7", "T8"]) expect(rules.has(rule)).toBe(true);
  });

  it("names the line of an indirect init use", () => {
    const fixture = repoWithInit(initSource({ after: "\n\nconst run = init;" }));
    expect(
      problemsOf(fixture).some((m) => /^T4 \(.*\) src\/sentry\.server\.config\.ts:\d+: /.test(m)),
    ).toBe(true);
  });
});
