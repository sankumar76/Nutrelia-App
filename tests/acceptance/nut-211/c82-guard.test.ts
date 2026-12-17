import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { REASON } from "../../support/sentry-contract-core";
import {
  ENV_IMPORT,
  IMPORT,
  R,
  afterReturn,
  boot,
  expectFailsClosed,
  expectFailsOnOldRule,
  expectPasses,
  inNode,
  problems,
  withInstrumentation,
} from "./c82-fixtures";

// NUT-211 AC-1, AC-2, AC-3 (QLT-R2-01): the runtime guard shapes of architecture section 8 T4 (v1.0.21).
// Every body below has a valid getEnv() statement before the import, so a failure is about the guard.

const ENV = "getEnv();";
const BRACKET = 'process.env["NEXT_RUNTIME"]';

describe("NUT-211 AC-1: the two accepted guard shapes", () => {
  it.each([
    ["(a) ===", inNode(ENV, IMPORT)],
    ["(a) ==", inNode(ENV, IMPORT).replace("===", "==")],
    [
      '(a) literal first: "nodejs" === R',
      inNode(ENV, IMPORT).replace(`${R} === "nodejs"`, `"nodejs" === ${R}`),
    ],
    [
      '(a) literal first: "nodejs" == R',
      inNode(ENV, IMPORT).replace(`${R} === "nodejs"`, `"nodejs" == ${R}`),
    ],
    ["(a) bracket access", inNode(ENV, IMPORT).replace(R, BRACKET)],
    ["(a) import in a block nested inside the then-block", inNode(ENV, `{ ${IMPORT} }`)],
    ["(b) !==", afterReturn(ENV, IMPORT)],
    ["(b) !=", afterReturn(ENV, IMPORT).replace("!==", "!=")],
    [
      '(b) literal first: "nodejs" !== R',
      afterReturn(ENV, IMPORT).replace(`${R} !== "nodejs"`, `"nodejs" !== ${R}`),
    ],
    [
      '(b) literal first: "nodejs" != R',
      afterReturn(ENV, IMPORT).replace(`${R} !== "nodejs"`, `"nodejs" != ${R}`),
    ],
    ["(b) bracket access", afterReturn(ENV, IMPORT).replace(R, BRACKET)],
    [
      "(b) then-branch is a block holding only a bare return",
      afterReturn(ENV, IMPORT).replace("return;", "{ return; }"),
    ],
    [
      "(b) guard is not the first statement of the body",
      `  const started = 1;\n  void started;\n${afterReturn(ENV, IMPORT)}`,
    ],
    [
      "(b) other statements between the guard and the import",
      afterReturn("log();", ENV, "log();", IMPORT),
    ],
  ])("accepts %s", (_title, body) => {
    expectPasses(boot(body));
  });
});

describe("NUT-211 AC-2: guard shapes that fail closed, naming file and line", () => {
  it.each([
    [
      'the comma guard (R, "nodejs") === "nodejs"',
      inNode(ENV, IMPORT).replace(R, `(${R}, "nodejs")`),
    ],
    ["the comma guard in an early return", afterReturn(ENV, IMPORT).replace(R, `(${R}, "nodejs")`)],
    [
      'a comparison with "edge": !== "edge" around the import',
      inNode(ENV, IMPORT).replace('=== "nodejs"', '!== "edge"'),
    ],
    [
      'a comparison with "edge": != "edge" around the import',
      inNode(ENV, IMPORT).replace('=== "nodejs"', '!= "edge"'),
    ],
    [
      'an early return on "edge": === "edge" return',
      afterReturn(ENV, IMPORT).replace('!== "nodejs"', '=== "edge"'),
    ],
    [
      'an early return on "edge": !== "edge" return',
      afterReturn(ENV, IMPORT).replace('!== "nodejs"', '!== "edge"'),
    ],
    [
      "a guard that does not return (logs)",
      `  if (${R} !== "nodejs") { console.warn("x"); }\n  ${ENV}\n  ${IMPORT}`,
    ],
    ["a guard with an empty block", `  if (${R} !== "nodejs") {}\n  ${ENV}\n  ${IMPORT}`],
    [
      "a guard that throws instead of returning",
      `  if (${R} !== "nodejs") throw new Error("x");\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "a guard that returns a value",
      `  if (${R} !== "nodejs") return null;\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "a guard that returns undefined explicitly",
      `  if (${R} !== "nodejs") return undefined;\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "a guard block with more than the bare return",
      `  if (${R} !== "nodejs") { log(); return; }\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "a guard with an else",
      `  if (${R} !== "nodejs") return; else { log(); }\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "a guard in a nested block before the import",
      `  { if (${R} !== "nodejs") return; }\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "a guard and the import both inside a nested block",
      `  if (ready()) {\n    if (${R} !== "nodejs") return;\n    ${ENV}\n    ${IMPORT}\n  }`,
    ],
    [
      "the import before the early return",
      `  ${ENV}\n  ${IMPORT}\n  if (${R} !== "nodejs") return;`,
    ],
    [
      "R read through a variable",
      `  const runtime = process.env.NEXT_RUNTIME;\n  if (runtime === "nodejs") {\n    ${ENV}\n    ${IMPORT}\n  }`,
    ],
    [
      "R read through a variable in an early return",
      `  const runtime = process.env.NEXT_RUNTIME;\n  if (runtime !== "nodejs") return;\n  ${ENV}\n  ${IMPORT}`,
    ],
    [
      "R read through destructuring",
      `  const { NEXT_RUNTIME } = process.env;\n  if (NEXT_RUNTIME === "nodejs") {\n    ${ENV}\n    ${IMPORT}\n  }`,
    ],
    [
      "R read through an alias of process.env",
      `  const env = process.env;\n  if (env.NEXT_RUNTIME === "nodejs") {\n    ${ENV}\n    ${IMPORT}\n  }`,
    ],
    [
      "the import in the else of the nodejs test",
      `  if (${R} === "nodejs") { log(); } else {\n    ${ENV}\n    ${IMPORT}\n  }`,
    ],
    [
      "a negated test: !(R === nodejs) return",
      `  if (!(${R} === "nodejs")) return;\n  ${ENV}\n  ${IMPORT}`,
    ],
    ["the other operand is a different literal", inNode(ENV, IMPORT).replace('"nodejs"', '"node"')],
    ["the other operand has a different case", inNode(ENV, IMPORT).replace('"nodejs"', '"Nodejs"')],
    [
      "the other operand has a trailing space",
      inNode(ENV, IMPORT).replace('"nodejs"', '"nodejs "'),
    ],
    [
      "the other operand is a template literal",
      inNode(ENV, IMPORT).replace('"nodejs"', "`nodejs`"),
    ],
    [
      "the other operand is a constant",
      `  const NODE = "nodejs";\n  if (${R} === NODE) {\n    ${ENV}\n    ${IMPORT}\n  }`,
    ],
    ["optional chaining on env", inNode(ENV, IMPORT).replace(R, "process.env?.NEXT_RUNTIME")],
    ["a type assertion on R", inNode(ENV, IMPORT).replace(R, `(${R} as string)`)],
    ["a different variable name", inNode(ENV, IMPORT).replace("NEXT_RUNTIME", "NEXT_RUNTIMES")],
    [
      "a computed variable name",
      inNode(ENV, IMPORT).replace(R, 'process.env["NEXT_" + "RUNTIME"]'),
    ],
    [
      "the nodejs test combined with && (not an exact shape)",
      inNode(ENV, IMPORT).replace('=== "nodejs"', '=== "nodejs" && ready()'),
    ],
    ["no guard at all", `  ${ENV}\n  ${IMPORT}`],
  ])("fails %s", (_title, body) => {
    expectFailsClosed(boot(body), REASON.guard);
  });
});

// AC-3: the real src/instrumentation.ts, read from disk and never written. The import is added after
// its `try` statement in an in-memory copy, which is the NUT-116 T6 change.

const REAL = readFileSync(
  fileURLToPath(new URL("../../../src/instrumentation.ts", import.meta.url)),
  "utf8",
).replaceAll("\r\n", "\n");
const ADDED = `  ${IMPORT}\n`;

/** The real source with `ADDED` inserted before the closing brace of register(). */
function realWithImport(source = REAL): string {
  const end = source.lastIndexOf("}");
  expect(end).toBeGreaterThan(0);
  return `${source.slice(0, end)}${ADDED}${source.slice(end)}`;
}

/** Replaces `from` by `to` in the real source; fails the test when `from` is not there (no vacuous mutant). */
function mutate(from: string, to: string): string {
  expect(REAL).toContain(from);
  return REAL.replace(from, to);
}

describe("NUT-211 AC-3: the real src/instrumentation.ts", () => {
  it("is shaped as the story assumes: early return, then getEnv bound by destructuring, then a try", () => {
    expect(REAL).toContain('process.env["NEXT_RUNTIME"] !== "nodejs") return;');
    expect(REAL).toContain('await import("@/server/config/env")');
    expect(REAL.indexOf("try {")).toBeGreaterThan(REAL.indexOf("await import("));
  });

  it("passes with await import(./sentry.server.config) added after its try statement", () => {
    const source = realWithImport();
    expect(source.indexOf(IMPORT)).toBeGreaterThan(source.indexOf("process.exit(1);"));
    expectPasses(withInstrumentation(source));
  });

  it.each([
    [
      "the early return is removed",
      () => mutate('if (process.env["NEXT_RUNTIME"] !== "nodejs") return;', "void 0;"),
      REASON.guard,
    ],
    [
      "the early return compares with edge",
      () => mutate('!== "nodejs") return;', '!== "edge") return;'),
      REASON.guard,
    ],
    [
      "getEnv() is no longer called in the try",
      () => mutate("getEnv();\n", "void 0;\n"),
      REASON.missing,
    ],
    [
      "the catch no longer exits (R3d, swallowed)",
      () => mutate("process.exit(1);", "void 0;"),
      REASON.missing,
    ],
    [
      "getEnv is bound from another module",
      () => mutate('"@/server/config/env"', '"@/server/config/other"'),
      REASON.unbound,
    ],
  ])("fails when %s", (_title, makeSource, reason) => {
    expectFailsClosed(withInstrumentation(realWithImport(makeSource())), reason);
  });

  it("fails when the import is added before the try statement", () => {
    const marker = "  try {";
    expect(REAL).toContain(marker);
    expectFailsClosed(
      withInstrumentation(REAL.replace(marker, `${ADDED}${marker}`)),
      REASON.missing,
    );
  });

  it("fails when the import is added inside the catch clause", () => {
    // The catch rule is older (v1.0.20 SEC-03), so its message does not cite v1.0.21.
    expectFailsOnOldRule(
      withInstrumentation(mutate("process.exit(1);", `${IMPORT}\n    process.exit(1);`)),
      REASON.placement,
    );
  });

  it("reports nothing about the real file while it holds no init-file import", () => {
    expect(problems(withInstrumentation(REAL).repository)).toEqual([]);
  });
});

// Error guessing around AC-1 and AC-2: spellings and containers the ACs allow or forbid by implication.
describe("NUT-211 error guessing: other spellings of the boot function and the guard", () => {
  const arrow = (body: string) =>
    `${ENV_IMPORT}\nexport const register = async () => {\n${body}\n};\n`;

  it.each([
    ["single-quoted literals in shape (a)", inNode(ENV, IMPORT).replace('"nodejs"', "'nodejs'")],
    [
      "single-quoted literals in shape (b)",
      afterReturn(ENV, IMPORT).replace('"nodejs"', "'nodejs'"),
    ],
    [
      "single-quoted bracket key",
      afterReturn(ENV, IMPORT).replace(R, "process.env['NEXT_RUNTIME']"),
    ],
    [
      "shape (a) with an else branch that holds no import",
      `${inNode(ENV, IMPORT)}\n  else { log(); }`,
    ],
    ["getEnv() before the early return", `  ${ENV}\n${afterReturn(IMPORT)}`],
  ])("accepts %s", (_title, body) => {
    expectPasses(boot(body));
  });

  it("accepts a register arrow function with shape (b)", () => {
    expectPasses(withInstrumentation(arrow(afterReturn(ENV, IMPORT))));
  });

  it("accepts a register arrow function with shape (a)", () => {
    expectPasses(withInstrumentation(arrow(inNode(ENV, IMPORT))));
  });

  it("fails a register arrow function with no guard", () => {
    expectFailsClosed(withInstrumentation(arrow(`  ${ENV}\n  ${IMPORT}`)), REASON.guard);
  });

  it("fails an expression-bodied arrow register that imports directly", () => {
    const source = `${ENV_IMPORT}\nexport const register = async () => import("./sentry.server.config");\n`;
    expectFailsClosed(withInstrumentation(source), REASON.guard);
  });

  it("reports the same line for a source with CRLF line endings", () => {
    const lf = boot(afterReturn(IMPORT)); // no getEnv: fails, so there is a line to compare
    const crlf = withInstrumentation(
      `${ENV_IMPORT}\nexport async function register() {\n${afterReturn(IMPORT)}\n}\n`.replaceAll(
        "\n",
        "\r\n",
      ),
    );
    expect(crlf.line).toBe(lf.line);
    expectFailsClosed(crlf, REASON.missing);
  });
});
