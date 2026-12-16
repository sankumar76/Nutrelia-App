import { describe, it } from "vitest";
import {
  COMPLIANT_INIT,
  INSTRUMENTATION_PATH,
  expectClean,
  expectRuleOn,
  file,
  repo,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73 round 2: architecture v1.0.20 section 8 T4 / SEC-03. The one
// reference to the init file is a dynamic import() inside the boot function, after the
// NEXT_RUNTIME === "nodejs" guard and after the statement that calls getEnv(), never in a catch.
// Black box: only `sentryContractProblems` is called.

const NODE_MODULE = "src/instrumentation-node.ts";
const IMPORT = 'await import("./sentry.server.config");';

/** The repository with `source` as src/instrumentation.ts (the compliant init file stays). */
function booting(source: string, path = INSTRUMENTATION_PATH) {
  return repo([], { files: [COMPLIANT_INIT, file(path, source)] });
}

/** `register()` with `body` inside the Node.js branch. */
const inNode = (body: string) =>
  `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n${body}\n  }\n}`;

describe("C73-SEC-03: the boot module reaches the init file by a late dynamic import", () => {
  it.each([
    ["getEnv() then the import", inNode(`    getEnv();\n    ${IMPORT}`)],
    ["the alias specifier", inNode('    getEnv();\n    await import("@/sentry.server.config");')],
    ["the .ts specifier", inNode('    getEnv();\n    await import("./sentry.server.config.ts");')],
    ["getEnv() held in a variable", inNode(`    const env = getEnv();\n    ${IMPORT}`)],
    [
      "statements between the check and the import",
      inNode(`    getEnv();\n    log("x");\n    ${IMPORT}`),
    ],
    ["a void import", inNode('    getEnv();\n    void import("./sentry.server.config");')],
    [
      "the result bound",
      inNode(
        '    getEnv();\n    const mod = await import("./sentry.server.config");\n    void mod;',
      ),
    ],
    [
      "register as an arrow function",
      `export const register = async () => {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n    ${IMPORT}\n  }\n};`,
    ],
    [
      "the runtime check written the other way round",
      `export async function register() {\n  if ("nodejs" === process.env.NEXT_RUNTIME) {\n    getEnv();\n    ${IMPORT}\n  }\n}`,
    ],
    [
      "other work in register, and an unrelated catch before the check",
      `export async function register() {\n  try {\n    warm();\n  } catch {\n    log("x");\n  }\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n    ${IMPORT}\n  }\n}`,
    ],
  ])("accepts %s", (_title, source) => {
    expectClean(booting(source));
  });

  it("accepts src/instrumentation-node.ts as the one boot module (NUT-116 AC-10 layout)", () => {
    const instrumentation = file(
      INSTRUMENTATION_PATH,
      'export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    await import("./instrumentation-node");\n  }\n}',
    );
    const node = file(
      NODE_MODULE,
      `export async function startNode() {\n  getEnv();\n  ${IMPORT}\n}`,
    );
    expectClean(repo([], { files: [COMPLIANT_INIT, instrumentation, node] }));
  });

  it.each([
    [
      "a static side-effect import",
      'import "./sentry.server.config";\nexport async function register() {}',
    ],
    [
      "a static default import",
      'import config from "./sentry.server.config";\nexport async function register() {\n  void config;\n}',
    ],
    [
      "a static alias import",
      'import "@/sentry.server.config";\nexport async function register() {}',
    ],
    ["a re-export", 'export * from "./sentry.server.config";'],
    ["a named re-export", 'export { x } from "./sentry.server.config";'],
    ["a require in register", inNode('    getEnv();\n    require("./sentry.server.config");')],
    ["an import = require", 'import c = require("./sentry.server.config");\nexport { c };'],
    ["a dynamic import at module level", `${IMPORT}\nexport async function register() {}`],
  ])("fails %s", (_title, source) => {
    expectRuleOn(booting(source), "T4", INSTRUMENTATION_PATH);
  });

  it.each([
    ["no getEnv() call at all", inNode(`    ${IMPORT}`)],
    ["the import before getEnv()", inNode(`    ${IMPORT}\n    getEnv();`)],
    [
      "getEnv() only in a catch clause",
      inNode(`    try {\n      warm();\n    } catch {\n      getEnv();\n    }\n    ${IMPORT}`),
    ],
    [
      "the import inside a catch clause",
      inNode(`    getEnv();\n    try {\n      warm();\n    } catch {\n      ${IMPORT}\n    }`),
    ],
    [
      "the import in a catch although getEnv() is in the try",
      inNode(`    try {\n      getEnv();\n    } catch {\n      ${IMPORT}\n    }`),
    ],
    [
      "the import before the runtime guard",
      `export async function register() {\n  getEnv();\n  ${IMPORT}\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    warm();\n  }\n}`,
    ],
    [
      "the import after the runtime guard, outside it",
      `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    warm();\n  }\n  ${IMPORT}\n}`,
    ],
    [
      "the import in the else branch of the guard",
      `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    warm();\n  } else {\n    ${IMPORT}\n  }\n}`,
    ],
    [
      "the import in the edge branch",
      `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "edge") {\n    ${IMPORT}\n  }\n}`,
    ],
    [
      "a guard that compares another variable to nodejs",
      `export async function register() {\n  getEnv();\n  if (process.env.OTHER === "nodejs") {\n    ${IMPORT}\n  }\n}`,
    ],
    [
      "a function that is not register",
      `export async function boot() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n    ${IMPORT}\n  }\n}`,
    ],
    [
      "a callback inside register",
      `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n    await Promise.resolve().then(() => import("./sentry.server.config"));\n  }\n}`,
    ],
    [
      "a nested helper inside register",
      `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n    const later = async () => {\n      ${IMPORT}\n    };\n    await later();\n  }\n}`,
    ],
    ["a different check function", inNode(`    checkEnv();\n    ${IMPORT}`)],
  ])("fails %s", (_title, source) => {
    expectRuleOn(booting(source), "T4", INSTRUMENTATION_PATH);
  });

  it("fails when two boot modules both reach the init file", () => {
    const instrumentation = file(INSTRUMENTATION_PATH, inNode(`    getEnv();\n    ${IMPORT}`));
    const node = file(
      NODE_MODULE,
      `export async function startNode() {\n  getEnv();\n  ${IMPORT}\n}`,
    );
    expectRuleOn(repo([], { files: [COMPLIANT_INIT, instrumentation, node] }), "T4", NODE_MODULE);
  });

  it.each([
    ["a static import", 'import "./sentry.server.config";\nexport {};'],
    ["a require", 'const c = require("./sentry.server.config");\nexport { c };'],
    ["a re-export", 'export * from "./sentry.server.config";'],
  ])("fails %s in src/instrumentation-node.ts", (_title, source) => {
    expectRuleOn(
      repo([], { files: [COMPLIANT_INIT, file(NODE_MODULE, source)] }),
      "T4",
      NODE_MODULE,
    );
  });

  it.each([
    "src/lib/boot.ts",
    "src/app/layout.tsx",
    "src/instrumentation.tsx",
    "src/instrumentation-edge.ts",
    "instrumentation.ts",
  ])("fails a dynamic import of the init file from %s (not a boot module)", (path) => {
    const fixture = repo([], {
      files: [
        COMPLIANT_INIT,
        file(
          path,
          `export async function register() {\n  getEnv();\n  await import("@/sentry.server.config");\n}`,
        ),
      ],
    });
    expectRuleOn(fixture, "T4", path);
  });
});
