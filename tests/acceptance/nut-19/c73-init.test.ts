import { describe, it } from "vitest";
import {
  COMPLIANT_INIT,
  GET_ENV_IMPORT,
  HEADER,
  INIT_PATH,
  INSTRUMENTATION,
  INSTRUMENTATION_PATH,
  expectAnyProblemOn,
  expectClean,
  expectRuleOn,
  file,
  initSource,
  repo,
  repoWithInit,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73, GitHub #101 F1 (indirect init) and architecture v1.0.17
// section 8 rule T4 (one init, in one file, imported by one file, called directly). Black box.

const OTHER = "src/lib/boot.ts";

describe("C73-F1 / T4: init only as the direct callee of the one call", () => {
  // Each shape is appended to the compliant init file, so the single direct call stays valid and
  // only the extra way of holding or calling `init` can fail the tripwire.
  const indirect: Array<[string, string]> = [
    ["alias const", "const run = init;"],
    ["alias of namespace member", 'import * as S from "@sentry/nextjs";\nconst run = S.init;'],
    ["alias of bracket member", 'import * as S from "@sentry/nextjs";\nconst run = S["init"];'],
    ["alias of default-import member", 'import D from "@sentry/nextjs";\nconst run = D.init;'],
    [
      "renamed import used as a value",
      'import { init as go } from "@sentry/nextjs";\nconst run = go;',
    ],
    ["reassignment", "let run: unknown;\nrun = init;"],
    ["bare reference statement", "init;"],
    ["void reference", "void init;"],
    ["typeof reference", "export const kind = typeof init;"],
    [".call", "init.call(null, {});"],
    [".apply", "init.apply(null, [{}]);"],
    [".bind", "init.bind(null)({});"],
    ["Reflect.apply", "Reflect.apply(init, null, [{}]);"],
    ["comma callee", "(0, init)({});"],
    ["comma callee on namespace", 'import * as S from "@sentry/nextjs";\n(0, S.init)({});'],
    ["cast callee", "(init as unknown as (o: object) => void)({});"],
    ["satisfies callee", "(init satisfies Function)({});"],
    ["conditional callee", "(Math.random() > 1 ? init : init)({});"],
    ["logical or callee", "(init || init)({});"],
    ["nullish callee", "(init ?? init)({});"],
    ["awaited callee", "(await Promise.resolve(init))({});"],
    ["array holder", "[init][0]({});"],
    [
      "array of namespace member",
      'import * as S from "@sentry/nextjs";\nexport const hold = [S.init];',
    ],
    ["object holder shorthand", "const holder = { init };\nholder.init({});"],
    ["object holder property", "const holder = { start: init };\nholder.start({});"],
    ["class static holder", "class Holder {\n  static start = init;\n}\nexport { Holder };"],
    ["default parameter", "export function later(run = init) {\n  run({});\n}"],
    ["passed as argument", "boot(init);\nfunction boot(_: unknown) {}"],
    ["passed to then", "Promise.resolve({}).then(init);"],
    ["passed to setTimeout", 'import * as S from "@sentry/nextjs";\nsetTimeout(S.init, 0);'],
    ["new", "new (init as never)({});"],
    ["tagged template", "init`x`;"],
    ["export of the binding", "export { init };"],
    ["export under another name", "export { init as start };"],
    ["export as default alias", "export { init as default };"],
    ["export default init", "export default init;"],
  ];

  it.each(indirect)("fails %s", (_title, shape) => {
    expectRuleOn(repoWithInit(initSource({ after: shape })), "T4", INIT_PATH);
  });

  it.each(indirect)("fails %s when the same code sits in another src file", (_title, shape) => {
    const body = `${HEADER}\n${shape}`;
    expectAnyProblemOn(repo([file(OTHER, body)]), OTHER);
  });

  // A re-export or a namespace used as a value cannot be read as a call; T7 fails them (fail closed).
  const closed: Array<[string, string]> = [
    ["export * from the package", 'export * from "@sentry/nextjs";'],
    ["named re-export", 'export { init } from "@sentry/nextjs";'],
    ["renamed re-export", 'export { init as start } from "@sentry/nextjs";'],
    ["namespace re-export", 'export * as S from "@sentry/nextjs";'],
    [
      "wrapper that re-exports",
      'import { init as i } from "@sentry/nextjs";\nexport const start = i;',
    ],
    [
      "destructured from namespace",
      'import * as S from "@sentry/nextjs";\nconst { init: go } = S;\ngo({});',
    ],
    ["namespace copied", 'import * as S from "@sentry/nextjs";\nconst copy = S;\ncopy.init({});'],
    ["namespace spread", 'import * as S from "@sentry/nextjs";\nObject.assign({}, S).init({});'],
    ["dynamic import then init", 'import("@sentry/nextjs").then((m) => m.init({}));'],
    ["require then init", 'const m = require("@sentry/nextjs");\nm.init({});'],
    ["await dynamic import", 'const { init: go } = await import("@sentry/nextjs");\ngo({});'],
    ["import equals require", 'import S = require("@sentry/nextjs");\nS.init({});'],
  ];

  it.each(closed)("fails closed on %s in another src file", (_title, shape) => {
    expectAnyProblemOn(repo([file(OTHER, shape)]), OTHER);
  });

  it.each(closed)("fails closed on %s in the init file", (_title, shape) => {
    expectAnyProblemOn(repoWithInit(initSource({ after: shape })), INIT_PATH);
  });

  const spellings: Array<[string, string]> = [
    ["direct named call", "init({"],
    ["parenthesised callee", "(init)({"],
    ["non-null callee", "init!({"],
    ["doubly wrapped callee", "((init)!)({"],
    ["namespace member call", "S.init({"],
    ["namespace bracket call", 'S["init"]({'],
    ["parenthesised namespace member", "(S.init)({"],
    ["awaited call", "await init({"],
    ["void call", "void init({"],
  ];

  it.each(spellings)("accepts the one call spelled as %s", (_title, call) => {
    const source = initSource({
      header: `${HEADER}\nimport * as S from "@sentry/nextjs";`,
    }).replace("init({", call);
    expectClean(repoWithInit(source));
  });

  it("accepts a renamed import as the one direct call", () => {
    const source = initSource({
      header: HEADER.replace("init,", "init as startSentry,"),
    }).replace("init({", "startSentry({");
    expectClean(repoWithInit(source));
  });

  it("does not mistake an unrelated function called init for Sentry's", () => {
    const unrelated = file(
      "src/lib/app-init.ts",
      'import { init } from "./local-init";\ninit();\nexport { init };\nexport const again = init;\nfunction wrap(run: () => void) { run(); }\nwrap(init);\n',
    );
    expectClean(repo([unrelated]));
  });

  it("does not count an export that is merely named init as a use of Sentry's init", () => {
    const after = "const mine = () => 1;\nexport { mine as init };";
    expectClean(repoWithInit(initSource({ after })));
  });

  it("does not mistake a local variable called init for Sentry's in a Sentry-importing file", () => {
    const local = file(
      OTHER,
      'import { captureException } from "@sentry/nextjs";\nconst init = () => 1;\ninit();\nexport const again = init;\ncaptureException(new Error("x"));\n',
    );
    expectClean(repo([local]));
  });
});

describe("C73-T4: where the one init is, how many there are, who imports it", () => {
  it("passes the contract's layout", () => {
    expectClean(repo());
  });

  it("fails when Sentry is present and no init call exists", () => {
    expectRuleOn(repoWithInit(`${HEADER}\nexport {};\n`), "T4", INIT_PATH);
  });

  it("fails when there is no init file at all", () => {
    const fixture = repo([], { files: [INSTRUMENTATION] });
    expectRuleOn(fixture, "T4", INIT_PATH);
  });

  it.each([
    ["a second call in the init file", `init({});`, INIT_PATH],
    ["a second call in a function", "export function again() {\n  init({});\n}", INIT_PATH],
    ["a second call in a branch", "if (process.env.X) {\n  init({});\n}", INIT_PATH],
  ])("fails %s", (_title, after, path) => {
    expectRuleOn(repoWithInit(initSource({ after })), "T4", path);
  });

  it.each([
    ["src/lib/boot.ts", "src/lib/boot.ts"],
    ["src/app/layout.tsx", "src/app/layout.tsx"],
    ["src/instrumentation.ts", "src/instrumentation.ts"],
    ["sentry.server.config.ts", "sentry.server.config.ts"],
    ["next.config.ts", "next.config.ts"],
    ["middleware.ts", "middleware.ts"],
    ["scripts/seed.mjs", "scripts/seed.mjs"],
    ["prisma/seed.ts", "prisma/seed.ts"],
    ["src/generated-x/x.ts (a look-alike of src/generated)", "src/generated-x/x.ts"],
  ])("fails an init call in %s", (_title, path) => {
    const source = `import * as Sentry from "@sentry/nextjs";\nSentry.init({});\n`;
    const files =
      path === "src/instrumentation.ts"
        ? [file(path, source)]
        : [INSTRUMENTATION, file(path, source)];
    expectRuleOn(repo([], { files: [COMPLIANT_INIT, ...files] }), "T4", path);
  });

  it.each([
    "scripts/job.ts",
    "next.config.ts",
    "prisma/seed.ts",
    "playwright.config.ts",
    "middleware.ts",
  ])("fails any @sentry import outside src/ (%s), even without a call", (path) => {
    expectRuleOn(
      repo([
        file(path, 'import { captureException } from "@sentry/nextjs";\ncaptureException(1);\n'),
      ]),
      "T4",
      path,
    );
  });

  const importers: Array<[string, string, string]> = [
    ["static", "src/lib/a.ts", 'import "../sentry.server.config";'],
    ["static with @ alias", "src/lib/a.ts", 'import "@/sentry.server.config";'],
    ["static with .ts", "src/lib/a.ts", 'import "../sentry.server.config.ts";'],
    ["static with .js", "src/lib/a.ts", 'import "../sentry.server.config.js";'],
    ["named", "src/lib/a.ts", 'import * as c from "../sentry.server.config";\nexport { c };'],
    ["dynamic", "src/lib/a.ts", 'export const l = () => import("../sentry.server.config");'],
    ["require", "src/lib/a.ts", 'const c = require("../sentry.server.config");\nexport { c };'],
    ["export star", "src/lib/a.ts", 'export * from "../sentry.server.config";'],
    ["export named", "src/lib/a.ts", 'export { x } from "../sentry.server.config";'],
    [
      "import equals",
      "src/lib/a.ts",
      'import c = require("../sentry.server.config");\nexport { c };',
    ],
    ["from the same folder", "src/a.ts", 'import "./sentry.server.config";'],
    ["from a script", "scripts/a.ts", 'import "../src/sentry.server.config";'],
    ["from a tsx page", "src/app/page.tsx", 'import "@/sentry.server.config";'],
    ["template literal", "src/lib/a.ts", "void import(`../sentry.server.config`);"],
  ];

  it.each(importers)(
    "fails an importer of the init file other than instrumentation: %s",
    (_t, path, source) => {
      expectRuleOn(repo([file(path, source)]), "T4", path);
    },
  );

  // v1.0.20 (SEC-03): instrumentation.ts may reach the init file only through a dynamic import()
  // in register(), in the nodejs branch, after getEnv(). This replaces the old "static, dynamic or
  // require are all fine" expectation. v1.0.21 (QLT-R2-02): getEnv must be bound from the env module.
  const BOOT = (body: string) =>
    `${GET_ENV_IMPORT}\nexport async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n${body}\n  }\n}`;

  it.each([
    [
      "a relative dynamic import",
      BOOT('    getEnv();\n    await import("./sentry.server.config");'),
    ],
    ["an alias dynamic import", BOOT('    getEnv();\n    await import("@/sentry.server.config");')],
    [
      "getEnv() held in a variable statement",
      BOOT('    const env = getEnv();\n    await import("./sentry.server.config");'),
    ],
  ])("allows src/instrumentation.ts to import it as %s", (_t, source) => {
    expectClean(repo([], { files: [COMPLIANT_INIT, file(INSTRUMENTATION_PATH, source)] }));
  });

  it.each([
    ["a static import", 'import "./sentry.server.config";'],
    ["a require", 'export function register() {\n  require("./sentry.server.config");\n}'],
    ["a dynamic import at module level", 'await import("./sentry.server.config");'],
  ])("fails src/instrumentation.ts importing it as %s", (_t, source) => {
    const files = [COMPLIANT_INIT, file(INSTRUMENTATION_PATH, source)];
    expectRuleOn(repo([], { files }), "T4", INSTRUMENTATION_PATH);
  });

  it("does not take a different file that merely looks like the init file for it", () => {
    for (const source of [
      'import "./sentry.server.config.helper";',
      'import "./my-sentry.server.config";',
      'import "./sentry.server";',
    ]) {
      expectClean(repo([file("src/lib/a.ts", source)]));
    }
  });
});
