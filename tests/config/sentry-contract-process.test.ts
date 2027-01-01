import { describe, expect, it } from "vitest";
import { readText } from "../support/files";
import { sentryContractProblems } from "../support/sentry-contract";
import {
  expectBootProblem,
  expectEveryBootCaseToFail,
  type BootCase,
} from "../support/sentry-assertions";
import { REASON } from "../support/sentry-contract-core";
import {
  EARLY_RETURN_GUARD,
  GET_ENV_IMPORT,
  INIT_IMPORT,
  INSTRUMENTATION_PATH,
  addFiles,
  lineOfText,
  makeFile,
  registerFixture,
} from "../support/sentry-fixtures";

// Rule T4 of the C54 (a) tripwire, "`process` is the Node.js global" (architecture section 8 "Sentry
// contract" T4, v1.0.23, C83 (2), SEC-02 = QLT-02; NUT-214 AC-2). A boot module that declares or binds the
// name `process` anywhere fails with PROCESS, even beside a valid guard, `getEnv()` check and import,
// because the guard and the catch's `process.exit(...)` prove nothing about a name that is not the global.
// Every binding below sits beside a valid boot function, so PROCESS is the only possible reason.

const BOOT = [EARLY_RETURN_GUARD, "getEnv();", INIT_IMPORT] as const;

/** `src/instrumentation.ts` with `module` before a valid `register()` and `inside` as its first statements. */
const boot =
  (module: string, inside = "") =>
  () =>
    registerFixture(`${GET_ENV_IMPORT}\n${module}`, [inside, ...BOOT]);

/** One case at module level and one inside `register()`, for a statement that is legal in both places. */
function both(title: string, statement: string): BootCase[] {
  return [
    [`${title}, at module level`, boot(statement), REASON.process],
    [`${title}, in register()`, boot("", statement), REASON.process],
  ];
}

/** A binding that the syntax allows only at the top of a module (imports, ambient declarations). */
const moduleOnly = (title: string, statement: string): BootCase => [
  `${title}, at module level`,
  boot(statement),
  REASON.process,
];

const NO_OP_EXIT = "{ env: globalThis.process.env, exit: () => undefined }";

describe("T4 a boot module that does not bind process passes (C83 (2), AC-2)", () => {
  // Since NUT-153 AC-10 the try statement and the init-file import are in the node boot module.
  it("accepts the real boot files, whose init-file import follows the try statement", () => {
    const real = (path: string) => readText(path).replaceAll("\r\n", "\n");
    const node = real("src/instrumentation-node.ts");
    expect(node.indexOf('import("./sentry.server.config")')).toBeGreaterThan(
      node.indexOf("process.exit(1);"),
    );
    const repository = addFiles(
      makeFile(INSTRUMENTATION_PATH, real(INSTRUMENTATION_PATH)),
      makeFile("src/instrumentation-node.ts", node),
    );
    expect(sentryContractProblems(repository)).toEqual([]);
  });

  it.each([
    ["a property named process", "const holder = { process: 1 };\nvoid holder.process;"],
    ["a class method named process", "class Worker {\n  process() {}\n}\nvoid Worker;"],
    [
      "a destructured property renamed away",
      "const { process: handle } = {} as never;\nvoid handle;",
    ],
    ["a read of globalThis.process", "const real = globalThis.process;\nvoid real;"],
    ["a call of process.exit", "function stop() {\n  process.exit(1);\n}\nvoid stop;"],
  ])("accepts %s", (_title, statement) => {
    expect(sentryContractProblems(boot(statement)())).toEqual([]);
  });

  it("does not apply to a module that is not a boot module", () => {
    const other = makeFile("src/lib/worker.ts", "export const process = { id: 1 };");
    expect(sentryContractProblems(addFiles(other))).toEqual([]);
  });
});

describe("T4 a binding named process fails with PROCESS (C83 (2), AC-2)", () => {
  const cases: BootCase[] = [
    // Variables: the always-true guard object and the no-op exit.
    ...both(
      "a const guard object",
      'const process = { env: { NEXT_RUNTIME: "nodejs" }, exit: () => undefined };',
    ),
    ...both("a let variable", "let process = {};"),
    ...both("a var variable", "var process = {};"),
    ...both("a no-op exit object", `const process = ${NO_OP_EXIT};`),
    moduleOnly("a declare const", "declare const process: unknown;"),
    // Parameters, including the boot function's own and the catch variable.
    ...both("a function parameter", "function helper(process: unknown) {\n  void process;\n}"),
    ...both("an arrow parameter", "const helper = (process: unknown) => process;"),
    ...both("a default-valued parameter", "function helper(process = 1) {\n  void process;\n}"),
    ...both("a destructured parameter", "const helper = ({ process }: never) => process;"),
    ...both("a catch variable", "try {\n    log();\n  } catch (process) {\n    log();\n  }"),
    [
      "the boot function's own parameter",
      () =>
        addFiles(
          makeFile(
            INSTRUMENTATION_PATH,
            `${GET_ENV_IMPORT}\nexport async function register(process: unknown) {\n  ${BOOT.join("\n  ")}\n}\n`,
          ),
        ),
      REASON.process,
    ],
    // Functions and classes, declared or named expressions.
    ...both("a function declaration", "function process() {}"),
    ...both("a class declaration", "class process {}"),
    ...both("a named function expression", "const f = function process() {};\nvoid f;"),
    ...both("a named class expression", "const C = class process {};\nvoid C;"),
    // Imports, every form, type-only ones included.
    moduleOnly("a default import", 'import process from "node:process";'),
    moduleOnly("a namespace import", 'import * as process from "node:process";'),
    moduleOnly("a named import", 'import { process } from "node:process";'),
    moduleOnly("a renamed default import", 'import { default as process } from "node:process";'),
    moduleOnly("an import = require", 'import process = require("node:process");'),
    moduleOnly("a type-only default import", 'import type process from "node:process";'),
    moduleOnly("a type-only named import", 'import type { process } from "node:process";'),
    // Destructuring.
    ...both("an object pattern", "const { process } = globalThis;\nvoid process;"),
    ...both("a renamed object pattern", "const { p: process } = { p: 1 };\nvoid process;"),
    ...both("an array pattern", "const [process] = [1];\nvoid process;"),
    // Enums and namespaces.
    ...both("an enum", "enum process {}"),
    moduleOnly("a namespace", "namespace process {}"),
    // Assignments that rebind the name.
    ...both("a plain assignment", "process = {} as never;"),
    ...both("a compound assignment", "process ||= {} as never;"),
    ...both("an object destructuring assignment", "({ process } = globalThis);"),
    ...both("an array destructuring assignment", "[process] = [] as never[];"),
    ...both("a for-of target", "for (process of [] as never[]) {}"),
    ...both("an increment", "process++;"),
    ...both("a globalThis.process assignment", "globalThis.process = {} as never;"),
    ...both('a globalThis["process"] assignment', 'globalThis["process"] = {} as never;'),
    ...both("a global.process assignment", "global.process = {} as never;"),
    // globalThis seen through parentheses, casts, `!` and chains (v1.0.24, SEC-01 = QLT-01).
    ...both(
      "a cast globalThis.process assignment",
      "(globalThis as unknown as { process: unknown }).process = {};",
    ),
    ...both("a parenthesised globalThis.process assignment", "(globalThis).process = {} as never;"),
    ...both("a non-null globalThis.process assignment", "globalThis!.process = {} as never;"),
    ...both(
      "a globalThis.globalThis.process assignment",
      "globalThis.globalThis.process = {} as never;",
    ),
    ...both(
      "a satisfies globalThis.process assignment",
      "(globalThis satisfies object).process = {};",
    ),
    ...both("a global.globalThis.process assignment", "global.globalThis.process = {} as never;"),
    ...both(
      "an angle-bracket cast globalThis.process assignment",
      "(<{ process: unknown }>globalThis).process = {};",
    ),
    // The write side looks through `<T>` casts too (SEC-R2-01).
    ...both("an angle-bracket cast process assignment", "(<unknown>process) = {};"),
    ...both(
      "an angle-bracket cast globalThis.process target",
      "(<unknown>globalThis.process) = {};",
    ),
    ...both(
      'a cast globalThis["process"] assignment',
      '(globalThis as unknown as { process: unknown })["process"] = {};',
    ),
  ];
  expectEveryBootCaseToFail(cases);

  it("names the file and the line of the binding and cites v1.0.23", () => {
    const fixture = boot("", "const process = {};")();
    const line = lineOfText(fixture, INSTRUMENTATION_PATH, "const process");
    expectBootProblem(fixture, REASON.process, INSTRUMENTATION_PATH, line);
    expect(sentryContractProblems(fixture)).toContainEqual(
      expect.stringContaining("architecture section 8 T4 (v1.0.23)"),
    );
  });

  it("reports one problem for each binding", () => {
    const found = sentryContractProblems(boot("var process = 1;", "process = 2;")());
    expect(found.filter((problem) => problem.includes("PROCESS: "))).toHaveLength(2);
  });

  it("fails first: a bad guard beside a binding reports PROCESS and nothing else", () => {
    const fixture = addFiles(
      makeFile(
        INSTRUMENTATION_PATH,
        `const process = {};\nexport async function register() {\n  if (process.env.NEXT_RUNTIME !== "edge") return;\n  ${INIT_IMPORT}\n}\n`,
      ),
    );
    const found = sentryContractProblems(fixture);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("PROCESS: ");
  });
});
