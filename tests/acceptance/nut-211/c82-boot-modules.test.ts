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

// NUT-211 AC-7 (SEC-R2-02) and AC-10. NUT-153 AC-10 creates src/instrumentation-node.ts and adds its own
// checks, so it is now the one boot module: register() reaches it by a guarded dynamic import(), and
// registerNode() holds getEnv() and then the init-file import. Every other way to the init file still
// fails closed, naming the file and the line. Black box: only `sentryContractProblems` is called.

/** A compliant boot function for the node module. */
const COMPLIANT_NODE_BODY = [
  ENV_IMPORT,
  "export async function registerNode() {",
  "  getEnv();",
  `  ${IMPORT}`,
  "}",
].join("\n");

const NODE_REFERENCES = [
  ["a static import", 'import "./sentry.server.config";\nexport {};', REASON.static],
  ["a require", 'const c = require("./sentry.server.config");\nexport { c };', REASON.static],
  ["a re-export", 'export * from "./sentry.server.config";', REASON.static],
  ["a named re-export", 'export { init } from "./sentry.server.config";', REASON.static],
  ["a dynamic import at module level", `${IMPORT}\nexport {};`, REASON.placement],
  [
    "a dynamic import in another function",
    `export async function startNode() {\n  ${IMPORT}\n}`,
    REASON.placement,
  ],
  [
    "a dynamic import without getEnv()",
    `export async function registerNode() {\n  ${IMPORT}\n}`,
    REASON.missing,
  ],
] as const;

const REGISTER_TO_NODE = [
  "export async function register() {",
  `  if (${R} === "nodejs") {`,
  '    await import("./instrumentation-node");',
  "  }",
  "}",
].join("\n");

function nodeRepository(nodeSource: string, instrumentation = REGISTER_TO_NODE) {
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

describe("NUT-211 AC-7: src/instrumentation-node.ts is the boot module, with its own checks", () => {
  it.each(NODE_REFERENCES)("fails %s, naming file and line", (_title, source, reason) => {
    expect(problems(nodeRepository(source))).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^T4 \\(.*\\) src/instrumentation-node\\.ts:${String(lineOfImport(source))}: ${reason}: `,
        ),
      ),
    );
  });

  it("passes the NUT-153 layout: register() imports the node module, which boots", () => {
    expect(problems(nodeRepository(COMPLIANT_NODE_BODY))).toEqual([]);
  });

  it("names only instrumentation.ts when it still imports the init file beside the node module", () => {
    const source = INSTRUMENTATION.source;
    const found = problems(nodeRepository(COMPLIANT_NODE_BODY, source));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(notBootModuleProblem("src/instrumentation.ts", lineOfImport(source)));
  });

  it("does not report the node module when it does not reach the init file", () => {
    const quiet = "export async function registerNode() {\n  return 1;\n}";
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

  it("keeps src/instrumentation.ts as the boot module while there is no node module", () => {
    expect(problems(repo())).toEqual([]);
    expect(problems(withInstrumentation(INSTRUMENTATION.source).repository)).toEqual([]);
  });
});

describe("NUT-211 AC-10: new failures name the file, the line and section 8 T4 (v1.0.21)", () => {
  it("the not-a-boot-module message is complete", () => {
    const [message] = problems(nodeRepository(COMPLIANT_NODE_BODY, INSTRUMENTATION.source));
    expect(message).toMatch(/src\/instrumentation\.ts:\d+: NOT_BOOT: /);
    expect(message).toContain("architecture section 8 T4 (v1.0.21)");
    expect(message).toContain("src/instrumentation-node.ts");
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
