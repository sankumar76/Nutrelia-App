import { describe, expect, it } from "vitest";
import { readText } from "../support/files";
import { sentryContractProblems } from "../support/sentry-contract";
import { expectEveryBootCaseToFail, type BootCase } from "../support/sentry-assertions";
import { REASON } from "../support/sentry-contract-core";
import {
  INIT_IMPORT,
  INSTRUMENTATION_PATH,
  addFiles,
  lineOfText,
  makeFile,
  withGetEnv,
} from "../support/sentry-fixtures";

// Rule T4 of the C54 (a) tripwire, the runtime guard (architecture section 8 "Sentry contract" T4,
// "Runtime guard shapes", v1.0.21, QLT-R2-01; NUT-211 AC-1 to AC-3, AC-10). The boot function may
// reach the init file after one of two guards: an `=== "nodejs"` then-branch, or an early
// `if (R !== "nodejs") return;` directly in its body. R is `process.env.NEXT_RUNTIME` or
// `process.env["NEXT_RUNTIME"]` and nothing else. Every other shape fails closed.

const NODE_ENV = "process.env.NEXT_RUNTIME";
const NODE_ENV_INDEXED = 'process.env["NEXT_RUNTIME"]';

/** `src/instrumentation.ts` with `getEnv` bound and `source` as the rest of the module. */
const boot = (source: string) => () => addFiles(makeFile(INSTRUMENTATION_PATH, withGetEnv(source)));

/** `register()` whose body is `lines`, one statement or block per entry. */
const register = (...lines: string[]) =>
  `export async function register() {\n${lines.map((line) => `  ${line}`).join("\n")}\n}`;

/** Shape (b): the early return, then the environment check and the import. */
const early = (guard: string) => register(guard, "getEnv();", INIT_IMPORT);

/** Shape (a): the guard's then-branch holds the environment check and the import. */
const branch = (condition: string) =>
  register(`if (${condition}) {`, "  getEnv();", `  ${INIT_IMPORT}`, "}");

const problemsOf = (build: () => ReturnType<typeof addFiles>) => sentryContractProblems(build());

describe("T4 runtime guard shapes that pass (QLT-R2-01)", () => {
  it.each([
    ["(a) === with the member access", branch(`${NODE_ENV} === "nodejs"`)],
    ["(a) == with the member access", branch(`${NODE_ENV} == "nodejs"`)],
    ["(a) the operands swapped", branch(`"nodejs" === ${NODE_ENV}`)],
    ["(a) the string-literal element access", branch(`${NODE_ENV_INDEXED} === "nodejs"`)],
    ["(a) the whole condition in parentheses", branch(`(${NODE_ENV} === "nodejs")`)],
    ["(b) !== then a bare return", early(`if (${NODE_ENV} !== "nodejs") return;`)],
    ["(b) != then a bare return", early(`if (${NODE_ENV} != "nodejs") return;`)],
    ["(b) the operands swapped", early(`if ("nodejs" !== ${NODE_ENV}) return;`)],
    [
      "(b) the string-literal element access, as src/instrumentation.ts has it",
      early(`if (${NODE_ENV_INDEXED} !== "nodejs") return;`),
    ],
    ["(b) a block holding only the return", early(`if (${NODE_ENV} !== "nodejs") { return; }`)],
    [
      "(b) another statement before the guard",
      register("warm();", `if (${NODE_ENV} !== "nodejs") return;`, "getEnv();", INIT_IMPORT),
    ],
  ])("accepts %s", (_title, source) => {
    expect(problemsOf(boot(source))).toEqual([]);
  });

  it("accepts the real boot files: register() behind the guard, the import after the try (AC-3)", () => {
    // NUT-153 AC-10 moved the check and the init import to the node boot module. The files are checked
    // exactly as they are on disk.
    const node = readText("src/instrumentation-node.ts");
    expect(node.indexOf(INIT_IMPORT)).toBeGreaterThan(node.lastIndexOf("process.exit(1);"));
    expect(node.indexOf(INIT_IMPORT)).toBe(node.lastIndexOf(INIT_IMPORT));
    const real = readText("src/instrumentation.ts");
    expect(real).not.toContain(INIT_IMPORT);
    expect(
      problemsOf(() =>
        addFiles(
          makeFile(INSTRUMENTATION_PATH, real),
          makeFile("src/instrumentation-node.ts", node),
        ),
      ),
    ).toEqual([]);
  });
});

describe("T4 runtime guard shapes that fail (QLT-R2-01)", () => {
  const cases: BootCase[] = [
    [
      "the comma guard (R, 'nodejs') === 'nodejs'",
      boot(branch(`(${NODE_ENV}, "nodejs") === "nodejs"`)),
      REASON.guard,
    ],
    [
      "the comma guard on the early return",
      boot(early(`if ((${NODE_ENV}, "nodejs") !== "nodejs") return;`)),
      REASON.guard,
    ],
    [
      'an early return on !== "edge"',
      boot(early(`if (${NODE_ENV} !== "edge") return;`)),
      REASON.guard,
    ],
    ['a then-branch on === "edge"', boot(branch(`${NODE_ENV} === "edge"`)), REASON.guard],
    [
      "a guard that does not return",
      boot(early(`if (${NODE_ENV} !== "nodejs") { console.warn("edge"); }`)),
      REASON.guard,
    ],
    [
      "a guard that returns a value",
      boot(early(`if (${NODE_ENV} !== "nodejs") return skip();`)),
      REASON.guard,
    ],
    [
      "a guard that throws instead of returning",
      boot(early(`if (${NODE_ENV} !== "nodejs") throw new Error("edge");`)),
      REASON.guard,
    ],
    [
      "a guard whose block does more than return",
      boot(early(`if (${NODE_ENV} !== "nodejs") { log(); return; }`)),
      REASON.guard,
    ],
    [
      "a guard with an else branch",
      boot(early(`if (${NODE_ENV} !== "nodejs") return; else { warm(); }`)),
      REASON.guard,
    ],
    [
      "=== with a return (the wrong way round)",
      boot(early(`if (${NODE_ENV} === "nodejs") return;`)),
      REASON.guard,
    ],
    [
      "an early-return operator on a then-branch import",
      boot(branch(`${NODE_ENV} !== "nodejs"`)),
      REASON.guard,
    ],
    [
      "a guard in a nested block",
      boot(register(`{`, `  if (${NODE_ENV} !== "nodejs") return;`, "}", "getEnv();", INIT_IMPORT)),
      REASON.guard,
    ],
    [
      "a guard and the import together in a nested block",
      boot(
        register(
          "if (ready) {",
          `  if (${NODE_ENV} !== "nodejs") return;`,
          "  getEnv();",
          `  ${INIT_IMPORT}`,
          "}",
        ),
      ),
      REASON.guard,
    ],
    [
      "a guard that comes after the import",
      boot(register("getEnv();", INIT_IMPORT, `if (${NODE_ENV} !== "nodejs") return;`)),
      REASON.guard,
    ],
    [
      "R read through a variable",
      boot(
        register(
          `const runtime = ${NODE_ENV};`,
          'if (runtime !== "nodejs") return;',
          "getEnv();",
          INIT_IMPORT,
        ),
      ),
      REASON.guard,
    ],
    [
      "R read through a variable in a then-branch",
      boot(
        register(
          `const runtime = ${NODE_ENV};`,
          'if (runtime === "nodejs") {',
          "  getEnv();",
          `  ${INIT_IMPORT}`,
          "}",
        ),
      ),
      REASON.guard,
    ],
    [
      "R read through destructuring",
      boot(
        register(
          "const { NEXT_RUNTIME } = process.env;",
          'if (NEXT_RUNTIME !== "nodejs") return;',
          "getEnv();",
          INIT_IMPORT,
        ),
      ),
      REASON.guard,
    ],
    [
      "R read through destructuring in a then-branch",
      boot(
        register(
          "const { NEXT_RUNTIME } = process.env;",
          'if (NEXT_RUNTIME === "nodejs") {',
          "  getEnv();",
          `  ${INIT_IMPORT}`,
          "}",
        ),
      ),
      REASON.guard,
    ],
    [
      "R read with an optional chain",
      boot(early(`if (process.env?.NEXT_RUNTIME !== "nodejs") return;`)),
      REASON.guard,
    ],
    [
      "R with a non-null assertion",
      boot(early(`if (${NODE_ENV}! !== "nodejs") return;`)),
      REASON.guard,
    ],
    [
      "another variable compared to nodejs",
      boot(early('if (process.env.OTHER !== "nodejs") return;')),
      REASON.guard,
    ],
    [
      "the literal as a template string",
      boot(early(`if (${NODE_ENV} !== \`nodejs\`) return;`)),
      REASON.guard,
    ],
    [
      "the literal in a different case",
      boot(early(`if (${NODE_ENV} !== "NodeJS") return;`)),
      REASON.guard,
    ],
  ];
  expectEveryBootCaseToFail(cases);
});

describe("T4 runtime guard failures name the file, the line and the contract (AC-10)", () => {
  it("names src/instrumentation.ts, the line of the import and section 8 T4 (v1.0.21)", () => {
    const source = register("getEnv();", "", `if (${NODE_ENV} !== "edge") return;`, INIT_IMPORT);
    // Line 1 is the getEnv import, then register(), getEnv(); the import is the fifth statement line.
    const importLine = lineOfText(boot(source)(), INSTRUMENTATION_PATH, "await import");
    expect(problemsOf(boot(source))).toContainEqual(
      expect.stringMatching(
        new RegExp(
          String.raw`^T4 .*src/instrumentation\.ts:${String(importLine)}: GUARD: .*section 8 T4 \(v1\.0\.21\)`,
        ),
      ),
    );
  });
});
