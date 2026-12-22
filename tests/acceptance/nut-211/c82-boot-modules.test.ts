import { describe, expect, it } from "vitest";
import { REASON } from "../../support/sentry-contract-core";
import { COMPLIANT_INIT, INSTRUMENTATION, file, repo } from "../nut-19/c73-fixtures";
import {
  ENV_IMPORT,
  IMPORT,
  NODE_PATH,
  R,
  lineOfImport,
  problems,
  withInstrumentation,
} from "./c82-fixtures";

// NUT-211 AC-7 (SEC-R2-02) and AC-10: src/instrumentation-node.ts is a non-boot module until the PR that
// creates it adds its own checks, so any reference from it to the init file fails closed, naming the file,
// the line and architecture section 8 T4 (v1.0.21). Black box: only `sentryContractProblems` is called.

/** A `startNode()` that is as compliant as a boot function can be: guard, getEnv(), dynamic import. */
const COMPLIANT_NODE_BODY = [
  ENV_IMPORT,
  "export async function startNode() {",
  `  if (${R} === "nodejs") {`,
  "    getEnv();",
  `    ${IMPORT}`,
  "  }",
  "}",
].join("\n");

const NODE_REFERENCES = [
  ["a guarded dynamic import after getEnv(), as a boot module would do it", COMPLIANT_NODE_BODY],
  ["a static import", 'import "./sentry.server.config";\nexport {};'],
  ["a require", 'const c = require("./sentry.server.config");\nexport { c };'],
  ["a re-export", 'export * from "./sentry.server.config";'],
  ["a named re-export", 'export { init } from "./sentry.server.config";'],
  ["an unguarded dynamic import", `export async function startNode() {\n  ${IMPORT}\n}`],
] as const;

const REGISTER_TO_NODE = [
  "export async function register() {",
  `  if (${R} === "nodejs") {`,
  '    await import("./instrumentation-node");',
  "  }",
  "}",
].join("\n");

function nodeRepository(nodeSource: string, instrumentation = INSTRUMENTATION.source) {
  return repo([], {
    files: [
      COMPLIANT_INIT,
      file("src/instrumentation.ts", instrumentation),
      file(NODE_PATH, nodeSource),
    ],
  });
}

function notBootModuleProblem(path: string, line: number): RegExp {
  const escaped = path.replaceAll(".", String.raw`\.`);
  return new RegExp(
    `^T4 \\(.*\\) ${escaped}:${String(line)}: ${REASON.notBoot}: .*not a boot module .*section 8 T4 \\(v1\\.0\\.21\\)`,
  );
}

describe("NUT-211 AC-7: src/instrumentation-node.ts is a non-boot module", () => {
  it.each(NODE_REFERENCES)("fails %s, naming file, line and v1.0.21", (_title, source) => {
    expect(problems(nodeRepository(source))).toContainEqual(
      expect.stringMatching(notBootModuleProblem(NODE_PATH, lineOfImport(source))),
    );
  });

  it.each(NODE_REFERENCES)(
    "fails %s in the NUT-116 layout (register() imports ./instrumentation-node)",
    (_title, source) => {
      expect(problems(nodeRepository(source, REGISTER_TO_NODE))).toContainEqual(
        expect.stringMatching(notBootModuleProblem(NODE_PATH, lineOfImport(source))),
      );
    },
  );

  it("names only the node module when the boot module is compliant and the node module also imports", () => {
    const found = problems(nodeRepository(COMPLIANT_NODE_BODY));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/^T4 .* src\/instrumentation-node\.ts:\d+: NOT_BOOT: /);
  });

  it("does not report the node module when it does not reach the init file", () => {
    const quiet = "export async function startNode() {\n  return 1;\n}";
    expect(problems(nodeRepository(quiet))).toEqual([]);
  });

  it.each([
    ["src/instrumentation-node.tsx", "a different extension"],
    ["src/server/instrumentation-node.ts", "a different folder (relative path adjusted)"],
    ["src/instrumentation-nodejs.ts", "a different name"],
    ["src/boot.ts", "an unrelated module"],
  ])("fails %s (%s) as an importer of the init file", (path) => {
    const specifier = path.startsWith("src/server/")
      ? "../sentry.server.config"
      : "./sentry.server.config";
    const source = `import "${specifier}";\nexport {};`;
    const found = problems(
      repo([], { files: [COMPLIANT_INIT, INSTRUMENTATION, file(path, source)] }),
    );
    expect(found).toContainEqual(expect.stringContaining(`${path}:1: ${REASON.notBoot}: `));
  });

  it("keeps src/instrumentation.ts as the one boot module: a compliant register() alone passes", () => {
    expect(problems(repo())).toEqual([]);
    expect(problems(withInstrumentation(INSTRUMENTATION.source).repository)).toEqual([]);
  });
});

describe("NUT-211 AC-10: new failures name the file, the line and section 8 T4 (v1.0.21)", () => {
  it("the not-a-boot-module message is complete", () => {
    const [message] = problems(nodeRepository('import "./sentry.server.config";\nexport {};'));
    expect(message).toContain("src/instrumentation-node.ts:1: NOT_BOOT: ");
    expect(message).toContain("architecture section 8 T4 (v1.0.21)");
    expect(message).toContain("src/instrumentation.ts");
  });

  it("a getEnv failure names the line of the import, not the line of the call", () => {
    const source = [
      ENV_IMPORT,
      "export async function register() {",
      `  if (${R} !== "nodejs") return;`,
      "  log();",
      "  log();",
      `  ${IMPORT}`,
      "}",
    ].join("\n");
    const found = problems(withInstrumentation(source).repository);
    expect(found).toContainEqual(
      expect.stringMatching(
        /^T4 .* src\/instrumentation\.ts:6: MISSING: .*section 8 T4 \(v1\.0\.21\)/,
      ),
    );
  });
});
