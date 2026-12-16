import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../../support/sentry-contract";
import { COMPLIANT_INIT, INSTRUMENTATION_PATH, file, repo } from "../nut-19/c73-fixtures";

// QA acceptance tests for NUT-214 (C83): the Sentry tripwire rules of architecture section 8 T4 (v1.0.23).
// Black box: only `sentryContractProblems` is called, with in-memory fixtures. Written from the acceptance
// criteria on the Jira issue and from architecture section 8 T4, not from the developer's tests; the cases
// are ones the developer's tables do not hold. Each must-fail case asserts that the T4 problems carry
// exactly the expected reason label (so no other rule can be the reason) and name the file. Synthetic data only.

const IMPORT = 'await import("./sentry.server.config");';
const GUARD = 'if (process.env["NEXT_RUNTIME"] !== "nodejs") return;';
const ENV_MODULE = 'await import("@/server/config/env")';
const CONST = `const { getEnv } = ${ENV_MODULE};`;
const STATIC_IMPORT = 'import { getEnv } from "@/server/config/env";';
const STUB = "(() => ({})) as never";

/** `src/instrumentation.ts`: `header`, then `register()` with the early-return guard and `lines`. */
function boot(lines: ReadonlyArray<string>, header = "", guard = GUARD) {
  const source = `${header}\nexport async function register() {\n  ${[guard, ...lines].join("\n  ")}\n}\n`;
  return repo([], { files: [COMPLIANT_INIT, file(INSTRUMENTATION_PATH, source)] });
}

/** A valid register() (guard, getEnv bound by a static import, check, import) beside `module` and `inside`. */
function beside(module: string, inside = "") {
  return boot([inside, "getEnv();", IMPORT], `${STATIC_IMPORT}\n${module}`);
}

function t4(repository: ReturnType<typeof repo>): string[] {
  return sentryContractProblems(repository).filter((problem) => problem.startsWith("T4 "));
}

/** The reason labels of the T4 problems that name src/instrumentation.ts, sorted and without repeats. */
function labels(repository: ReturnType<typeof repo>): string[] {
  const found = t4(repository).map((problem) => {
    const match = /^T4 \(.*\) src\/instrumentation\.ts(?::\d+)?: ([A-Z_]+): /.exec(problem);
    return match?.[1] ?? `(no label) ${problem}`;
  });
  return [...new Set(found)].sort();
}

describe("AC-1 getEnv must be a plain const: further shapes fail with UNBOUND only", () => {
  const unbound: ReadonlyArray<[string, ReadonlyArray<string>, string?]> = [
    [
      "a let destructuring, getEnv ??= reassigned",
      [`let { getEnv } = ${ENV_MODULE};`, `getEnv ??= ${STUB};`, "getEnv();", IMPORT],
    ],
    [
      "a let destructuring, getEnv++",
      [`let { getEnv } = ${ENV_MODULE};`, "getEnv++;", "getEnv();", IMPORT],
    ],
    [
      "a let destructuring, parenthesised assignment",
      [`let { getEnv } = ${ENV_MODULE};`, `(getEnv) = ${STUB};`, "getEnv();", IMPORT],
    ],
    [
      "a let destructuring, destructuring assignment with a default",
      [`let { getEnv } = ${ENV_MODULE};`, `({ getEnv = ${STUB} } = {});`, "getEnv();", IMPORT],
    ],
    [
      "a let destructuring, for-in target",
      [`let { getEnv } = ${ENV_MODULE};`, "for (getEnv in {}) {}", "getEnv();", IMPORT],
    ],
    [
      "a var destructuring with other names",
      [`var { getEnv, EnvValidationError } = ${ENV_MODULE};`, "getEnv();", IMPORT],
    ],
    [
      "a let destructuring with a string-literal key",
      [`let { "getEnv": getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT],
    ],
    [
      "a const destructuring and a reassignment inside a never-called function",
      [CONST, `function later() {\n    getEnv = ${STUB};\n  }`, "getEnv();", IMPORT],
    ],
    [
      "a const destructuring and a let that shadows getEnv in another function",
      [
        CONST,
        "function other() {\n    let getEnv = 1;\n    void getEnv;\n  }",
        "getEnv();",
        IMPORT,
      ],
    ],
    [
      "a const destructuring and a non-null assertion assignment",
      [CONST, `getEnv! = ${STUB};`, "getEnv();", IMPORT],
    ],
  ];
  it.each(unbound)("%s", (_title, lines) => {
    expect(labels(boot(lines))).toEqual(["UNBOUND"]);
  });

  it("fails a static import followed by getEnv++ with UNBOUND only", () => {
    expect(labels(boot(["getEnv();", "getEnv++;", IMPORT], STATIC_IMPORT))).toEqual(["UNBOUND"]);
  });

  it("names the line of the init-file import", () => {
    const repository = boot([`let { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]);
    const source =
      repository.files.find((item) => item.path === INSTRUMENTATION_PATH)?.source ?? "";
    const line = source.split("\n").findIndex((text) => text.includes("sentry.server.config")) + 1;
    expect(t4(repository)).toContainEqual(
      expect.stringContaining(`${INSTRUMENTATION_PATH}:${String(line)}: UNBOUND: `),
    );
  });

  it.each([
    ["a plain const", boot([CONST, "getEnv();", IMPORT])],
    [
      "a plain const with an alias key spelled out",
      boot([`const { getEnv: getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
    ],
    ["a plain const with await getEnv()", boot([CONST, "await getEnv();", IMPORT])],
    [
      "a plain const in the then-branch guard",
      repo([], {
        files: [
          COMPLIANT_INIT,
          file(
            INSTRUMENTATION_PATH,
            `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    ${CONST}\n    getEnv();\n    ${IMPORT}\n  }\n}\n`,
          ),
        ],
      }),
    ],
    [
      "an assignment to a property that is named getEnv",
      boot([CONST, `const holder = { getEnv: 1 };\n  holder.getEnv = 2;`, "getEnv();", IMPORT]),
    ],
    [
      "a read of getEnv as a value",
      boot([CONST, "const again = getEnv;\n  void again;", "getEnv();", IMPORT]),
    ],
  ])("still accepts %s", (_title, repository) => {
    expect(t4(repository)).toEqual([]);
  });
});

describe("AC-2 no binding named process: further declaration kinds fail with PROCESS only", () => {
  const both = (title: string, statement: string): ReadonlyArray<[string, string, string]> => [
    [`${title}, at module level`, statement, ""],
    [`${title}, in register()`, "", statement],
  ];
  const cases: ReadonlyArray<[string, string, string]> = [
    ...both("a for-of const", "for (const process of [] as number[]) {\n    void process;\n  }"),
    ...both("a for-in var", "for (var process in {}) {}"),
    ...both("a classic for let", "for (let process = 0; process < 1; process++) {}"),
    ...both("a single-parameter arrow", "const f = (process: number) => process;\n  void f;"),
    ...both("a rest parameter", "function f(...process: number[]) {\n    void process;\n  }"),
    ...both(
      "a rest element in an object pattern",
      "const { ...process } = {} as never;\n  void process;",
    ),
    ...both(
      "a rest element in an array pattern",
      "const [...process] = [] as number[];\n  void process;",
    ),
    ...both("a nested pattern", "const { a: { process } } = {} as never;\n  void process;"),
    ...both("a pattern with a default", "const { process = 1 } = {} as never;\n  void process;"),
    ...both(
      "a destructured catch variable",
      "try {\n    void 0;\n  } catch ({ process }) {\n    void process;\n  }",
    ),
    ...both(
      "a method parameter",
      "class Worker {\n    run(process: number) {\n      void process;\n    }\n  }\n  void Worker;",
    ),
    ...both(
      "a set accessor parameter",
      "const o = {\n    set value(process: number) {\n      void process;\n    },\n  };\n  void o;",
    ),
    ...both("a let without an initialiser", "let process;\n  void process;"),
    ...both(
      "a function expression parameter",
      "const f = function (process: number) {\n    return process;\n  };\n  void f;",
    ),
    ...both("a generator", "function* process() {}"),
    ...both("an async function", "async function process() {}"),
    ...both("a using declaration", "using process = { [Symbol.dispose]() {} };"),
    ...both("a const enum", "const enum process {}"),
    ["an exported const", "export const process = 1;", ""],
    ["an exported function", "export function process() {}", ""],
    ["a default-exported function", "export default function process() {}", ""],
    ["an exported class", "export class process {}", ""],
    ["a declare function", "declare function process(): void;", ""],
    ["a declare namespace", "declare namespace process {\n  const env: unknown;\n}", ""],
    ["a declare module-level var", "declare var process: unknown;", ""],
    [
      "an import with a default and a named import",
      'import process, { argv } from "node:process";',
      "",
    ],
    [
      "an import of a string-named export",
      'import { "process" as process } from "node:process";',
      "",
    ],
    [
      "a binding in a block that the boot path never reaches",
      "",
      "if (Math.random() > 2) {\n    const process = {};\n    void process;\n  }",
    ],
    [
      "a binding in a function nobody calls",
      "function neverCalled() {\n  const process = {};\n  return process;\n}",
      "",
    ],
  ];
  it.each(cases)("%s", (_title, module, inside) => {
    const repository = beside(module, inside);
    expect(labels(repository)).toEqual(["PROCESS"]);
    expect(t4(repository).join("\n")).toContain("architecture section 8 T4 (v1.0.23)");
  });

  it("fails with PROCESS beside a getEnv that is not a plain const (PROCESS runs first, nothing else is reported)", () => {
    const repository = boot([
      `let { getEnv } = ${ENV_MODULE};`,
      "const process = {};",
      "getEnv();",
      IMPORT,
    ]);
    expect(labels(repository)).toEqual(["PROCESS"]);
  });

  it("names the line of the binding", () => {
    const repository = beside("", "const process = {};");
    const source =
      repository.files.find((item) => item.path === INSTRUMENTATION_PATH)?.source ?? "";
    const line = source.split("\n").findIndex((text) => text.includes("const process")) + 1;
    expect(t4(repository)).toContainEqual(
      expect.stringContaining(`${INSTRUMENTATION_PATH}:${String(line)}: PROCESS: `),
    );
  });

  it.each([
    ["a type alias", "type process = { id: number };"],
    ["an interface", "interface process {\n  id: number;\n}"],
    ["a dynamic import of node:process", 'const loaded = import("node:process");\nvoid loaded;'],
    ["typeof process", "type Kind = typeof process;\nexport type { Kind };"],
    [
      "a property assignment on another object",
      "const holder = { process: 1 };\nholder.process = 2;",
    ],
    ["a string that says const process", 'const text = "const process = 1";\nvoid text;'],
    ["a comment that says const process", "// const process = {};"],
    ["a method named process on a class", "class Queue {\n  process() {}\n}\nvoid Queue;"],
    [
      "a call of process.exit and a read of process.env",
      "function stop() {\n  process.exit(1);\n  return process.env;\n}\nvoid stop;",
    ],
  ])("still accepts %s", (_title, module) => {
    expect(t4(beside(module))).toEqual([]);
  });

  it("does not apply to a module that is not a boot module and does not reach the init file", () => {
    const other = file(
      "src/lib/worker.ts",
      "export const process = { id: 1 };\nexport function run(process: number) { return process; }",
    );
    expect(t4(repo([other]))).toEqual([]);
  });
});

describe("AC-2 writes to the global through a wrapped globalThis (DEF-037)", () => {
  // Architecture section 8 T4 (v1.0.23) lists `globalThis.process = ...` as a must-fail shape. These spellings
  // only wrap globalThis in a cast, a non-null assertion or `satisfies`, so they are the same write, and the
  // tripwire reports nothing today. `it.fails` keeps the suite green while DEF-037 is open and turns red the
  // moment the rule catches them, which tells the developer to remove `.fails`.
  const wrapped: ReadonlyArray<[string, string]> = [
    ["a cast of globalThis", "(globalThis as never as { process: unknown }).process = {};"],
    ["a non-null globalThis", "globalThis!.process = {} as never;"],
    ["a satisfies-wrapped globalThis", "(globalThis satisfies object).process = {};"],
  ];
  it.fails.each(wrapped)("fails %s with PROCESS", (_title, statement) => {
    expect(labels(beside("", statement))).toEqual(["PROCESS"]);
  });

  it("fails global.process = ... with PROCESS", () => {
    expect(labels(beside("", "global.process = {} as never;"))).toEqual(["PROCESS"]);
  });
});

describe("AC-3 reasons: escaped importers of the init file fail with NOT_BOOT (DEF-038 covers the developer's tests)", () => {
  // Two cases of sentry-contract-boot.test.ts ("an escaped alias import" and "an escaped relative import")
  // assert only the rule and the file today. Here the reason is asserted as well.
  it.each([
    ["an escaped alias import", 'import "@/sentry\\u002eserver.config";'],
    ["an escaped relative import", 'import "../sentry\\x2eserver.config";'],
  ])("%s", (_title, source) => {
    const found = t4(repo([file("src/lib/x.ts", source)]));
    expect(found).toContainEqual(expect.stringMatching(/^T4 \(.*\) src\/lib\/x\.ts:1: NOT_BOOT: /));
  });
});

describe("AC-3 R3e local arrow beside a valid destructuring fails on UNBOUND, not on placement", () => {
  const DESTRUCTURED = `const { getEnv } = ${ENV_MODULE};`;

  it("fails with UNBOUND only when the block encloses the import", () => {
    const lines = [
      DESTRUCTURED,
      `{\n    const getEnv = () => ({});\n    getEnv();\n    ${IMPORT}\n  }`,
    ];
    expect(labels(boot(lines))).toEqual(["UNBOUND"]);
  });

  it("fails with MISSING when the check sits in a block that does not enclose the import (the old fixture's flaw)", () => {
    const lines = [DESTRUCTURED, "{\n    const getEnv = () => ({});\n    getEnv();\n  }", IMPORT];
    expect(labels(boot(lines))).toEqual(["MISSING"]);
  });
});
