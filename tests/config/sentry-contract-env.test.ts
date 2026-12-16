import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import { expectEveryBootCaseToFail, type BootCase } from "../support/sentry-assertions";
import { REASON } from "../support/sentry-contract-core";
import {
  GET_ENV_IMPORT,
  INSTRUMENTATION_PATH,
  addFiles,
  makeFile,
} from "../support/sentry-fixtures";

// Rule T4 of the C54 (a) tripwire, the `getEnv()` check (architecture section 8 "Sentry contract" T4,
// "The `getEnv()` check", v1.0.21, QLT-R2-02 = SEC-R2-01; NUT-211 AC-4 to AC-6, AC-10). The call is a
// statement of its own in a block that encloses the import, earlier in that block, with no function,
// `if`, `switch`, conditional, `&&`, `||`, `??` or loop between the two; inside a `try` only when the
// `catch` cannot fall through; and `getEnv` is bound from `@/server/config/env`.

const IMPORT = 'await import("./sentry.server.config");';
const GUARD = 'if (process.env["NEXT_RUNTIME"] !== "nodejs") return;';
const DESTRUCTURED = 'const { getEnv } = await import("@/server/config/env");';
const EXIT = "process.exit(1);";

/** `src/instrumentation.ts`: `header`, then `register()` whose body is `body` (statements, one per entry). */
const instrumentation = (header: string, body: ReadonlyArray<string>) =>
  addFiles(
    makeFile(
      INSTRUMENTATION_PATH,
      `${header}\nexport async function register() {\n  ${body.join("\n  ")}\n}\n`,
    ),
  );

/**
 * `lines` inside the then-branch of the `=== "nodejs"` guard (shape (a)). The failing cases use this
 * shape so that each one fails on the getEnv() rule alone, never on the guard shape.
 */
const boot =
  (lines: ReadonlyArray<string>, header: string = GET_ENV_IMPORT) =>
  () =>
    instrumentation(header, ['if (process.env.NEXT_RUNTIME === "nodejs") {', ...lines, "}"]);

/** `lines` after the early-return guard (shape (b)), the shape of the real src/instrumentation.ts. */
const early =
  (lines: ReadonlyArray<string>, header: string = GET_ENV_IMPORT) =>
  () =>
    instrumentation(header, [GUARD, ...lines]);

/** A `try` around `getEnv()` whose catch is `catchBody`. */
const guarded = (catchBody: string, after = "") =>
  `try {\n    getEnv();\n  } catch (error) {\n    ${catchBody}\n  }${after}`;

const clean = (build: () => ReturnType<typeof addFiles>) => {
  expect(sentryContractProblems(build())).toEqual([]);
};

describe("T4 getEnv() as a plain statement before the import (AC-4)", () => {
  // Each case runs under both guard shapes: the then-branch (a) and the early return (b).
  it.each([
    ["getEnv();", ["getEnv();", IMPORT]],
    ["await getEnv();", ["await getEnv();", IMPORT]],
    ["const env = getEnv();", ["const env = getEnv();", "void env;", IMPORT]],
    ["statements between the check and the import", ["getEnv();", "log();", "warm();", IMPORT]],
    ["a plain nested block around the import", ["getEnv();", `{\n    ${IMPORT}\n  }`]],
    [
      "a try block around the import (the check in the enclosing block)",
      ["getEnv();", `try {\n    ${IMPORT}\n  } catch (error) {\n    throw error;\n  }`],
    ],
    ["a catch that ends in throw", [guarded("throw error;"), IMPORT]],
    ["a catch that ends in process.exit(...)", [guarded(EXIT), IMPORT]],
    [
      "an inner if (...) throw before process.exit(...), as the real file does",
      [guarded(`if (!(error instanceof EnvValidationError)) throw error;\n    ${EXIT}`), IMPORT],
    ],
    [
      "await getEnv() inside the try",
      [guarded("throw error;").replace("getEnv();", "await getEnv();"), IMPORT],
    ],
  ])("accepts %s", (_title, lines) => {
    clean(
      early(lines, `${GET_ENV_IMPORT}\nimport { EnvValidationError } from "@/server/config/env";`),
    );
    clean(
      boot(lines, `${GET_ENV_IMPORT}\nimport { EnvValidationError } from "@/server/config/env";`),
    );
  });
});

describe("T4 getEnv() placements and catches that fail closed (AC-5)", () => {
  const failing: BootCase[] = [
    // R3d: a catch that falls through, so a refused environment still reaches the import.
    [
      "R3d a catch that only logs",
      boot([guarded("console.error(error);"), IMPORT]),
      REASON.missing,
    ],
    ["R3d an empty catch", boot([guarded(""), IMPORT]), REASON.missing],
    [
      "R3d a catch that swallows after a conditional throw",
      boot([guarded("if (fatal) throw error;"), IMPORT]),
      REASON.missing,
    ],
    [
      "a catch whose last statement is not throw or exit",
      boot([guarded(`throw error;\n    log(error);`), IMPORT]),
      REASON.missing,
    ],
    [
      "a catch with a return before the throw",
      boot([guarded("if (quiet) return;\n    throw error;"), IMPORT]),
      REASON.missing,
    ],
    [
      "a catch with a continue before the throw",
      boot([
        `for (const quiet of list) {\n    ${guarded("if (quiet) continue;\n    throw error;")}\n    ${IMPORT}\n  }`,
      ]),
      REASON.missing,
    ],
    [
      "a catch with a break before process.exit(...)",
      boot([
        `for (const quiet of list) {\n    ${guarded(`if (quiet) break;\n    ${EXIT}`)}\n    ${IMPORT}\n  }`,
      ]),
      REASON.missing,
    ],
    [
      "a try with a finally and no catch",
      boot([`try {\n    getEnv();\n  } finally {\n    log();\n  }`, IMPORT]),
      REASON.missing,
    ],
    [
      "a finally that returns",
      boot([guarded("throw error;", ` finally {\n    return;\n  }`), IMPORT]),
      REASON.missing,
    ],
    // R3f, R3g and the dead branch.
    [
      "R3f the call in a nested arrow",
      boot(["const check = () => {\n    getEnv();\n  };", IMPORT]),
      REASON.missing,
    ],
    [
      "R3f a nested arrow that is called",
      boot(["[1].forEach(() => getEnv());", IMPORT]),
      REASON.missing,
    ],
    [
      "R3g the call in a sibling branch",
      boot([`if (ready) {\n    getEnv();\n  } else {\n    ${IMPORT}\n  }`]),
      REASON.missing,
    ],
    [
      "the call under an if, then the import after it",
      boot(["if (ready) {\n    getEnv();\n  }", IMPORT]),
      REASON.missing,
    ],
    ["if (false) getEnv()", boot(["if (false) getEnv();", IMPORT]), REASON.missing],
    ["if (false) { getEnv() }", boot(["if (false) {\n    getEnv();\n  }", IMPORT]), REASON.missing],
    ["the call after the import", boot([IMPORT, "getEnv();"]), REASON.missing],
    ["no call at all", boot([IMPORT]), REASON.missing],
    ["a call on another object", boot(["env.getEnv();", IMPORT]), REASON.missing],
    // The call is not a statement of its own.
    ["a call behind &&", boot(["ready && getEnv();", IMPORT]), REASON.missing],
    ["a call behind ||", boot(["ready || getEnv();", IMPORT]), REASON.missing],
    ["a call behind ??", boot(["ready ?? getEnv();", IMPORT]), REASON.missing],
    [
      "a call in a conditional expression",
      boot(["ready ? getEnv() : undefined;", IMPORT]),
      REASON.missing,
    ],
    [
      "a call inside a switch",
      boot([`switch (mode) {\n    case 1:\n      getEnv();\n  }`, IMPORT]),
      REASON.missing,
    ],
    [
      "a call inside a loop",
      boot(["for (const x of list) {\n    getEnv();\n  }", IMPORT]),
      REASON.missing,
    ],
    // A boundary between the call and the import.
    [
      "an if between the call and the import",
      boot(["getEnv();", `if (ready) {\n    ${IMPORT}\n  }`]),
      REASON.missing,
    ],
    [
      "a switch between the call and the import",
      boot(["getEnv();", `switch (mode) {\n    case 1:\n      ${IMPORT}\n  }`]),
      REASON.missing,
    ],
    [
      "a loop between the call and the import",
      boot(["getEnv();", `for (const x of list) {\n    ${IMPORT}\n  }`]),
      REASON.missing,
    ],
    [
      "a while loop between the call and the import",
      boot(["getEnv();", `while (more()) {\n    ${IMPORT}\n  }`]),
      REASON.missing,
    ],
    [
      "a conditional expression around the import",
      boot(["getEnv();", `ready ? ${IMPORT.replace(";", "")} : undefined;`]),
      REASON.missing,
    ],
    ["&& around the import", boot(["getEnv();", `ready && ${IMPORT}`]), REASON.missing],
  ];
  expectEveryBootCaseToFail(failing);
});

describe("T4 getEnv is bound from @/server/config/env (AC-6)", () => {
  it.each([
    ["a static named import", GET_ENV_IMPORT, ["getEnv();", IMPORT]],
    [
      "destructured from await import(...), as the real file does",
      "",
      [DESTRUCTURED, "getEnv();", IMPORT],
    ],
    [
      "destructured with another name beside it",
      "",
      [
        'const { getEnv, EnvValidationError } = await import("@/server/config/env");',
        "getEnv();",
        IMPORT,
      ],
    ],
    [
      "destructured under its own name explicitly",
      "",
      ['const { getEnv: getEnv } = await import("@/server/config/env");', "getEnv();", IMPORT],
    ],
  ])("accepts %s", (_title, header, lines) => {
    clean(boot(lines, header));
    clean(early(lines, header));
  });

  const unbound: BootCase[] = [
    [
      "R3e a local function named getEnv",
      boot(["function getEnv() {}", "getEnv();", IMPORT], ""),
      REASON.unbound,
    ],
    [
      "R3e a parameter named getEnv",
      () =>
        addFiles(
          makeFile(
            INSTRUMENTATION_PATH,
            `export async function register(getEnv: () => void) {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n    ${IMPORT}\n  }\n}\n`,
          ),
        ),
      REASON.unbound,
    ],
    [
      "R3e a local arrow named getEnv",
      boot(["const getEnv = () => ({});", "getEnv();", IMPORT], ""),
      REASON.unbound,
    ],
    [
      "R3e a local function beside a valid import",
      boot(["function getEnv() {}", "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "R3e a local arrow beside a valid destructuring",
      // The block encloses the import, so the placement is valid and only the binding rule can fail it (C83 (3)).
      boot(
        [DESTRUCTURED, `{\n    const getEnv = () => ({});\n    getEnv();\n    ${IMPORT}\n  }`],
        "",
      ),
      REASON.unbound,
    ],
    ["no binding for getEnv", boot(["getEnv();", IMPORT], ""), REASON.unbound],
    [
      "an import from another module",
      boot(["getEnv();", IMPORT], 'import { getEnv } from "@/lib/other";'),
      REASON.unbound,
    ],
    [
      "a relative import of the env module",
      boot(["getEnv();", IMPORT], 'import { getEnv } from "../server/config/env";'),
      REASON.unbound,
    ],
    [
      "another export bound to the name getEnv",
      boot(["getEnv();", IMPORT], 'import { loadEnv as getEnv } from "@/server/config/env";'),
      REASON.unbound,
    ],
    [
      "a type-only import",
      boot(["getEnv();", IMPORT], 'import type { getEnv } from "@/server/config/env";'),
      REASON.unbound,
    ],
    [
      "a namespace import",
      boot(["getEnv();", IMPORT], 'import * as getEnv from "@/server/config/env";'),
      REASON.unbound,
    ],
    [
      "destructured from another module",
      boot(['const { getEnv } = await import("@/lib/other");', "getEnv();", IMPORT], ""),
      REASON.unbound,
    ],
    [
      "another member destructured as getEnv",
      boot(
        ['const { loadEnv: getEnv } = await import("@/server/config/env");', "getEnv();", IMPORT],
        "",
      ),
      REASON.unbound,
    ],
    ["destructured after the call", boot(["getEnv();", DESTRUCTURED, IMPORT], ""), REASON.unbound],
    [
      "destructured in a block that does not enclose the call",
      boot(["if (ready) {\n    " + DESTRUCTURED + "\n  }", "getEnv();", IMPORT], ""),
      REASON.unbound,
    ],
  ];
  expectEveryBootCaseToFail(unbound);
});

describe("T4 getEnv failures name the file, the line and the contract (AC-10)", () => {
  it("names src/instrumentation.ts, the line of the import and section 8 T4 (v1.0.21)", () => {
    const fixture = boot(["getEnv();", `if (ready) {\n    ${IMPORT}\n  }`])();
    const source = fixture.files.find((entry) => entry.path === INSTRUMENTATION_PATH)?.source ?? "";
    const importLine = source.split("\n").findIndex((line) => line.includes("await import")) + 1;
    expect(sentryContractProblems(fixture)).toContainEqual(
      expect.stringMatching(
        new RegExp(
          String.raw`^T4 .*src/instrumentation\.ts:${String(importLine)}: MISSING: .*section 8 T4 \(v1\.0\.21\)`,
        ),
      ),
    );
  });
});
