import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import {
  expectEveryBootCaseToFail,
  expectEveryCaseToFail,
  expectProblem,
} from "../support/sentry-assertions";
import { REASON } from "../support/sentry-contract-core";
import { INSTRUMENTATION_SOURCE, addFiles, makeFile, withGetEnv } from "../support/sentry-fixtures";

// Rule T4 of the C54 (a) tripwire, how the init file is reached (architecture section 8 "Sentry
// contract" T4, SEC-03, QLT-02, v1.0.20 and v1.0.21): one boot module, a dynamic import() in the boot
// function after the runtime guard and the getEnv() check, never a static import, and never through an
// escaped specifier. Moved from sentry-contract-init.test.ts (STD-C73-13, NUT-211 AC-9). The guard
// shapes and the getEnv() rules have their own files: sentry-contract-guard.test.ts and
// sentry-contract-env.test.ts. Every fixture binds getEnv as v1.0.21 requires (withGetEnv).

describe("T4 the init file is reached only by a dynamic import in the boot function (SEC-03)", () => {
  const boot =
    (body: string, path = INSTRUMENTATION_SOURCE.path) =>
    () =>
      addFiles(makeFile(path, withGetEnv(body)));
  const REGISTER = (inner: string) =>
    `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n${inner}\n  }\n}`;
  const IMPORT = '    await import("./sentry.server.config");';

  expectEveryBootCaseToFail([
    [
      "a static import",
      boot('import "./sentry.server.config";\nexport async function register() {}'),
      REASON.static,
    ],
    [
      "a static named import",
      boot('import * as config from "./sentry.server.config";\nexport const c = config;'),
      REASON.static,
    ],
    [
      "a require inside register",
      boot(REGISTER('    require("./sentry.server.config");')),
      REASON.static,
    ],
    [
      "a dynamic import at module level",
      boot('await import("./sentry.server.config");'),
      REASON.placement,
    ],
    [
      "a dynamic import before getEnv()",
      boot(REGISTER(`${IMPORT}\n    getEnv();`)),
      REASON.missing,
    ],
    ["a dynamic import with no getEnv() at all", boot(REGISTER(IMPORT)), REASON.missing],
    [
      "a dynamic import outside the nodejs branch",
      boot(`export async function register() {\n  getEnv();\n${IMPORT}\n}`),
      REASON.guard,
    ],
    [
      "a dynamic import in the else branch of the guard",
      boot(
        `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "nodejs") {} else {\n${IMPORT}\n  }\n}`,
      ),
      REASON.guard,
    ],
    [
      "a dynamic import under a guard for another runtime",
      boot(
        `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "edge") {\n${IMPORT}\n  }\n}`,
      ),
      REASON.guard,
    ],
    [
      "a dynamic import in a catch clause",
      boot(REGISTER(`    getEnv();\n    try { getEnv(); } catch {\n  ${IMPORT}\n    }`)),
      REASON.placement,
    ],
    [
      "getEnv() only inside a catch clause",
      boot(REGISTER(`    try { throw 1; } catch { getEnv(); }\n${IMPORT}`)),
      REASON.missing,
    ],
    [
      "a dynamic import in a function that is not register",
      boot(
        `export async function start() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n${IMPORT}\n  }\n}`,
      ),
      REASON.placement,
    ],
    [
      // SEC-R2-02: once instrumentation-node.ts exists it is the one boot module, so
      // src/instrumentation.ts may not reach the init file beside it.
      "two modules that both import it (instrumentation.ts is not the boot module then, SEC-R2-02)",
      () =>
        addFiles(
          INSTRUMENTATION_SOURCE,
          makeFile(
            "src/instrumentation-node.ts",
            withGetEnv(`export async function registerNode() {\n  getEnv();\n${IMPORT}\n}`),
          ),
        ),
      REASON.notBoot,
      "src/instrumentation.ts",
    ],
  ]);

  it("names the line of a static import", () => {
    const problems = sentryContractProblems(boot('\nimport "./sentry.server.config";')());
    expect(problems).toContainEqual(
      expect.stringMatching(
        /^T4 .*src\/instrumentation\.ts:3: STATIC: a static import, re-export or require runs init at module load/,
      ),
    );
  });

  it.each([
    ["a guard written with ==", 'if (process.env.NEXT_RUNTIME == "nodejs") {'],
    ["a guard with the operands swapped", 'if ("nodejs" === process.env.NEXT_RUNTIME) {'],
    ["a guard in parentheses", 'if ((process.env.NEXT_RUNTIME === "nodejs")) {'],
  ])("accepts %s", (_title, guard) => {
    const body = `export async function register() {\n  ${guard}\n    getEnv();\n${IMPORT}\n  }\n}`;
    expect(sentryContractProblems(boot(body)())).toEqual([]);
  });
});

// NUT-153 AC-10 creates src/instrumentation-node.ts, so it is the boot module and carries its own checks
// (section 8 T4, SEC-R2-02): register() reaches it only by a guarded dynamic import(), registerNode()
// holds the getEnv() check and then the init-file import, and nothing calls it at module load.
describe("T4 the node boot module (SEC-R2-02)", () => {
  const NODE = "src/instrumentation-node.ts";
  const NODE_IMPORT = 'await import("./instrumentation-node");';
  const NODE_BOOT = `export async function registerNode() {\n  getEnv();\n  await import("./sentry.server.config");\n}`;
  const guarded = (inner: string) =>
    `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    ${inner}\n  }\n}`;
  const layout =
    (node: string, instrumentation = guarded(NODE_IMPORT), ...extra: [string, string][]) =>
    () =>
      addFiles(
        makeFile(INSTRUMENTATION_SOURCE.path, instrumentation),
        makeFile(NODE, withGetEnv(node)),
        ...extra.map(([path, text]) => makeFile(path, text)),
      );

  it.each([
    ["a guarded then-branch", guarded(NODE_IMPORT)],
    [
      "an early return",
      `export async function register() {\n  if (process.env["NEXT_RUNTIME"] !== "nodejs") return;\n  ${NODE_IMPORT}\n}`,
    ],
  ])("accepts register() reaching it behind %s", (_title, instrumentation) => {
    expect(sentryContractProblems(layout(NODE_BOOT, instrumentation)())).toEqual([]);
  });

  expectEveryBootCaseToFail([
    [
      "a static import of the node module",
      layout(NODE_BOOT, 'import "./instrumentation-node";\nexport async function register() {}'),
      REASON.static,
      "src/instrumentation.ts",
    ],
    [
      "an unguarded import of the node module",
      layout(NODE_BOOT, `export async function register() {\n  ${NODE_IMPORT}\n}`),
      REASON.guard,
      "src/instrumentation.ts",
    ],
    [
      "an import of the node module outside register()",
      layout(NODE_BOOT, `export async function start() {\n  ${NODE_IMPORT}\n}`),
      REASON.placement,
      "src/instrumentation.ts",
    ],
    [
      "another module that imports the node module",
      layout(NODE_BOOT, guarded(NODE_IMPORT), [
        "src/lib/x.ts",
        'import "../instrumentation-node";',
      ]),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "instrumentation.ts that binds process beside the import",
      layout(NODE_BOOT, `const process = { env: {} };\n${guarded(NODE_IMPORT)}`),
      REASON.process,
      "src/instrumentation.ts",
    ],
    [
      "a boot function with another name",
      layout(NODE_BOOT.replace("registerNode", "startNode")),
      REASON.placement,
      NODE,
    ],
    [
      "a call of the boot function at module level",
      layout(`${NODE_BOOT}\nvoid registerNode();`),
      REASON.placement,
      NODE,
    ],
    [
      "no getEnv() before the init-file import",
      layout(NODE_BOOT.replace("getEnv();", "void 0;")),
      REASON.missing,
      NODE,
    ],
    [
      "a static import of the init file",
      layout('import "./sentry.server.config";\nexport async function registerNode() {}'),
      REASON.static,
      NODE,
    ],
  ]);
});

describe("T4 and T7 see through escaped specifiers (QLT-02)", () => {
  const escaped = (path: string, text: string) => () => addFiles(makeFile(path, text));
  const BARE = "init({ dsn: env.sentryDsn });";

  expectEveryCaseToFail([
    [
      "a bare second init behind a unicode escape",
      escaped("src/lib/other.ts", `import { init } from "\\u0040sentry/nextjs";\n${BARE}`),
      "T4",
    ],
    [
      "a bare second init behind a hex escape",
      escaped("src/lib/other.ts", `import { init } from "\\x40sentry/nextjs";\n${BARE}`),
      "T4",
    ],
    [
      "a bare second init behind a line continuation",
      escaped("src/lib/other.ts", `import { init } from "@sen\\\ntry/nextjs";\n${BARE}`),
      "T4",
    ],
    [
      "a bare second init behind an escape, seen by T5 too",
      escaped("src/lib/other.ts", `import { init } from "\\u0040sentry/nextjs";\n${BARE}`),
      "T5",
    ],
    [
      "a require of a forbidden member behind an escape",
      escaped("src/lib/x.ts", 'export const { setUser } = require("\\u0040sentry/nextjs");'),
      "T7",
    ],
    [
      "an escaped import outside src/",
      escaped("scripts/x.ts", 'import { captureException } from "\\u0040sentry/nextjs";'),
      "T4",
    ],
  ]);

  // A non-boot module that reaches the init file through an escaped specifier: NOT_BOOT (C83 (3), DEF-038).
  expectEveryBootCaseToFail([
    [
      "an escaped alias import of the init file",
      escaped("src/lib/x.ts", 'import "@/sentry\\u002eserver.config";'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "an escaped relative import of the init file",
      escaped("src/lib/x.ts", 'import "../sentry\\x2eserver.config";'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
  ]);

  // The guard of expectProblem (QLT-02): a T4 boot-order problem needs its reason asserted (QLT-R2-02).
  it("refuses a reason-less T4 assert of a boot-order problem", () => {
    const fixture = escaped("src/lib/x.ts", 'import "@/sentry\\u002eserver.config";')();
    expect(() => {
      expectProblem(fixture, "T4", "src/lib/x.ts");
    }).toThrow(/expectBootProblem/);
  });

  it("accepts a reason-less T4 assert of an unlabelled T4 problem", () => {
    const fixture = escaped(
      "src/lib/other.ts",
      `import { init } from "@sentry/nextjs";\n${BARE}`,
    )();
    expectProblem(fixture, "T4", "src/lib/other.ts");
  });

  it("leaves a file with an unrelated escape alone", () => {
    const clean = makeFile("src/lib/regex.ts", "export const digits = /\\d+/;");
    expect(sentryContractProblems(addFiles(clean))).toEqual([]);
  });
});
