import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import {
  expectBootProblem,
  expectEveryBootCaseToFail,
  type BootCase,
} from "../support/sentry-assertions";
import { REASON } from "../support/sentry-contract-core";
import { INSTRUMENTATION_PATH, addFiles, makeFile } from "../support/sentry-fixtures";

// Rule T4 of the C54 (a) tripwire, "The destructuring is a plain `const`" (architecture section 8 "Sentry
// contract" T4, v1.0.23, C83 (1), SEC-01 = QLT-01; NUT-214 AC-1). When `getEnv` is destructured from
// `await import("@/server/config/env")`, the declaration is exactly `const`: `let`, `var`, `using` and
// `await using` fail even when nothing reassigns the name, and so does any assignment to `getEnv`,
// plain or by destructuring. Each must-fail case fails with UNBOUND, and the guard and the import are
// valid in every fixture, so no other rule can be the reason.

const IMPORT = 'await import("./sentry.server.config");';
const GUARD = 'if (process.env["NEXT_RUNTIME"] !== "nodejs") return;';
const ENV_MODULE = 'await import("@/server/config/env")';
const STATIC_IMPORT = 'import { getEnv } from "@/server/config/env";';
const STUB = "() => ({}) as never";

/** `src/instrumentation.ts`: `header`, then `register()` with the early-return guard and `lines`. */
const boot =
  (lines: ReadonlyArray<string>, header = "") =>
  () =>
    addFiles(
      makeFile(
        INSTRUMENTATION_PATH,
        `${header}\nexport async function register() {\n  ${[GUARD, ...lines].join("\n  ")}\n}\n`,
      ),
    );

/** The same lines under the then-branch guard (shape (a)). */
const branch = (lines: ReadonlyArray<string>) => () =>
  addFiles(
    makeFile(
      INSTRUMENTATION_PATH,
      `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    ${lines.join("\n    ")}\n  }\n}\n`,
    ),
  );

const CONST = `const { getEnv } = ${ENV_MODULE};`;

describe("T4 getEnv destructured with a plain const passes (C83 (1), AC-1)", () => {
  it.each([
    ["const, under the early return", boot([CONST, "getEnv();", IMPORT])],
    ["const, under the then-branch guard", branch([CONST, "getEnv();", IMPORT])],
    [
      "const beside another name, as the real file does",
      boot([`const { getEnv, EnvValidationError } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
    ],
  ])("accepts %s", (_title, build) => {
    expect(sentryContractProblems(build())).toEqual([]);
  });
});

describe("T4 getEnv bound any other way than a plain const fails with UNBOUND (C83 (1), AC-1)", () => {
  const cases: BootCase[] = [
    [
      "a let destructuring followed by a plain reassignment",
      boot([`let { getEnv } = ${ENV_MODULE};`, `getEnv = ${STUB};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a let destructuring that nothing reassigns",
      boot([`let { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a var destructuring that nothing reassigns",
      boot([`var { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a let destructuring followed by a destructuring assignment",
      boot([
        `let { getEnv } = ${ENV_MODULE};`,
        `({ getEnv } = { getEnv: ${STUB} });`,
        "getEnv();",
        IMPORT,
      ]),
      REASON.unbound,
    ],
    [
      "a using destructuring that nothing reassigns",
      boot([`using { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "an await using destructuring that nothing reassigns",
      boot([`await using { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a let destructuring under the then-branch guard",
      branch([`let { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    // An assignment rebinds the name whatever it was declared with.
    [
      "a const destructuring followed by a destructuring assignment",
      boot([CONST, `({ getEnv } = { getEnv: ${STUB} });`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a const destructuring followed by an array destructuring assignment",
      boot([CONST, `[getEnv] = [${STUB}];`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a const destructuring followed by a renamed destructuring assignment",
      boot([CONST, `({ stub: getEnv } = { stub: ${STUB} });`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a const destructuring followed by a plain assignment",
      boot([CONST, `getEnv = ${STUB};`, "getEnv();", IMPORT]),
      REASON.unbound,
    ],
    [
      "a static import followed by a plain assignment",
      boot(["getEnv();", `getEnv = ${STUB};`, IMPORT], STATIC_IMPORT),
      REASON.unbound,
    ],
    [
      "a static import followed by a compound assignment",
      boot(["getEnv();", "getEnv ||= undefined as never;", IMPORT], STATIC_IMPORT),
      REASON.unbound,
    ],
    [
      "a static import with a for-of target named getEnv",
      boot(["getEnv();", "for (getEnv of []) {}", IMPORT], STATIC_IMPORT),
      REASON.unbound,
    ],
  ];
  expectEveryBootCaseToFail(cases);

  it("names src/instrumentation.ts and the line of the import, and cites v1.0.23", () => {
    const fixture = boot([`let { getEnv } = ${ENV_MODULE};`, "getEnv();", IMPORT])();
    const source = fixture.files.find((entry) => entry.path === INSTRUMENTATION_PATH)?.source ?? "";
    const line = source.split("\n").findIndex((text) => text.includes("sentry.server.config")) + 1;
    expectBootProblem(fixture, REASON.unbound, INSTRUMENTATION_PATH, line);
    expect(sentryContractProblems(fixture)).toContainEqual(
      expect.stringContaining("architecture section 8 T4 (v1.0.23)"),
    );
  });
});
