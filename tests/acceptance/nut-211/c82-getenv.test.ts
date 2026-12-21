import { describe, it } from "vitest";
import { REASON } from "../../support/sentry-contract-core";
import {
  ENV_IMPORT,
  IMPORT,
  afterReturn,
  boot,
  expectFailsClosed,
  expectPasses,
  inNode,
} from "./c82-fixtures";

// NUT-211 AC-4, AC-5, AC-6 (QLT-R2-02 = SEC-R2-01): the getEnv() statement rule of architecture section 8
// T4 (v1.0.21). Every body has a valid runtime guard (shape (a) or (b)), so a failure is about getEnv().
// Each must-fail table is paired with the pass table above it: same wrapper, so the wrapper is sound.

const CATCH_THROWS = ["} catch (error) {", "  console.error(error);", "  throw error;", "}"];
const CATCH_EXITS = ["} catch (error) {", "  console.error(error);", "  process.exit(1);", "}"];

/** Both guard shapes around the same lines. */
const wrappers: ReadonlyArray<[string, (...lines: string[]) => string]> = [
  ["shape (a)", inNode],
  ["shape (b)", afterReturn],
];

describe.each(wrappers)(
  "NUT-211 AC-4: getEnv() as a statement before the import, %s",
  (_shape, wrap) => {
    it.each([
      ["getEnv();", ["getEnv();", IMPORT]],
      ["await getEnv();", ["await getEnv();", IMPORT]],
      ["const x = getEnv();", ["const x = getEnv();", "void x;", IMPORT]],
      [
        "other statements between the call and the import",
        ["getEnv();", "log();", "log();", IMPORT],
      ],
      [
        "the call in an enclosing block, the import in a nested plain block",
        ["getEnv();", `{ ${IMPORT} }`],
      ],
      [
        "the import inside a try after getEnv() in the enclosing block",
        ["getEnv();", "try {", `  ${IMPORT}`, "} catch (error) {", "  throw error;", "}"],
      ],
      [
        "getEnv() and the import both in one try block",
        ["try {", "  getEnv();", `  ${IMPORT}`, ...CATCH_THROWS],
      ],
      ["a try whose catch ends in throw", ["try {", "  getEnv();", ...CATCH_THROWS, IMPORT]],
      [
        "a try whose catch ends in process.exit(...)",
        ["try {", "  getEnv();", ...CATCH_EXITS, IMPORT],
      ],
      [
        "a try whose catch has an inner if that throws, then ends in process.exit",
        [
          "try {",
          "  getEnv();",
          "} catch (error) {",
          "  if (!(error instanceof Error)) throw error;",
          "  process.exit(1);",
          "}",
          IMPORT,
        ],
      ],
      [
        "a try with a finally that does not jump",
        [
          "try {",
          "  getEnv();",
          ...CATCH_THROWS.slice(0, -1),
          "} finally {",
          "  log();",
          "}",
          IMPORT,
        ],
      ],
      [
        "nested try statements that each end in throw",
        [
          "try {",
          "  try {",
          "    getEnv();",
          "  } catch (inner) {",
          "    throw inner;",
          "  }",
          "} catch (outer) {",
          "  throw outer;",
          "}",
          IMPORT,
        ],
      ],
    ])("passes: %s", (_title, lines) => {
      expectPasses(boot(wrap(...lines)));
    });
  },
);

describe.each(wrappers)(
  "NUT-211 AC-5: getEnv() placements and catches that fail closed, %s",
  (_shape, wrap) => {
    it.each([
      // R3d: the catch can fall through.
      [
        "R3d: a catch that only logs",
        ["try {", "  getEnv();", "} catch (error) {", "  console.error(error);", "}", IMPORT],
      ],
      ["R3d: an empty catch", ["try {", "  getEnv();", "} catch (error) {", "}", IMPORT]],
      [
        "R3d: a catch without a binding that swallows",
        ["try {", "  getEnv();", "} catch {", "  log();", "}", IMPORT],
      ],
      [
        "R3d: a catch that returns",
        ["try {", "  getEnv();", "} catch (error) {", "  return;", "}", IMPORT],
      ],
      [
        "R3d: a catch that ends in throw but holds a return",
        [
          "try {",
          "  getEnv();",
          "} catch (error) {",
          "  if (ready()) {",
          "    return;",
          "  }",
          "  throw error;",
          "}",
          IMPORT,
        ],
      ],
      [
        "R3d: a catch that ends in process.exit but holds a return",
        [
          "try {",
          "  getEnv();",
          "} catch (error) {",
          "  if (ready()) {",
          "    return;",
          "  }",
          "  process.exit(1);",
          "}",
          IMPORT,
        ],
      ],
      [
        "R3d: process.exit is not the last statement of the catch",
        [
          "try {",
          "  getEnv();",
          "} catch (error) {",
          "  process.exit(1);",
          "  log();",
          "}",
          IMPORT,
        ],
      ],
      [
        "R3d: a try with only a finally",
        ["try {", "  getEnv();", "} finally {", "  log();", "}", IMPORT],
      ],
      [
        "a finally that returns",
        [
          "try {",
          "  getEnv();",
          ...CATCH_THROWS.slice(0, -1),
          "} finally {",
          "  return;",
          "}",
          IMPORT,
        ],
      ],
      // R3f: not in the function's own flow.
      ["R3f: a call in an immediately invoked arrow", ["(() => getEnv())();", IMPORT]],
      [
        "R3f: a call in an arrow stored in a variable",
        ["const run = () => {", "  getEnv();", "};", "void run;", IMPORT],
      ],
      ["R3f: a call in a callback", ["[1].forEach(() => getEnv());", IMPORT]],
      [
        "R3f: a call in an async arrow that is awaited",
        ["await (async () => {", "  getEnv();", "})();", IMPORT],
      ],
      ["R3f: a call in a function expression", ["(function () {", "  getEnv();", "})();", IMPORT]],
      [
        "R3f: a call in a nested function declaration",
        ["async function check() {", "  getEnv();", "}", "await check();", IMPORT],
      ],
      // R3g and the rest: in a branch, a loop or an expression that can skip it.
      [
        "R3g: a call in one branch, the import in the other",
        ["if (ready()) {", "  getEnv();", "} else {", `  ${IMPORT}`, "}"],
      ],
      [
        "R3g: a call in a branch, the import after it",
        ["if (ready()) {", "  getEnv();", "}", IMPORT],
      ],
      ["if (false) getEnv();", ["if (false) getEnv();", IMPORT]],
      ["if (false) { getEnv(); }", ["if (false) {", "  getEnv();", "}", IMPORT]],
      [
        "a call in a switch case",
        ["switch (mode()) {", "  case 1:", "    getEnv();", "    break;", "}", IMPORT],
      ],
      ["a call in a ternary", ["ready() ? getEnv() : undefined;", IMPORT]],
      ["a call after &&", ["ready() && getEnv();", IMPORT]],
      ["a call after ||", ["ready() || getEnv();", IMPORT]],
      ["a call after ??", ["ready() ?? getEnv();", IMPORT]],
      ["a call in a for-of loop", ["for (const item of []) {", "  getEnv();", "}", IMPORT]],
      ["a call in a while loop", ["while (false) {", "  getEnv();", "}", IMPORT]],
      ["a call in a do-while loop", ["do {", "  getEnv();", "} while (false);", IMPORT]],
      [
        "a call in a sibling block that closes before the import",
        ["{", "  getEnv();", "}", IMPORT],
      ],
      [
        "a call in the finally block of an earlier try",
        ["try {", "  log();", "} finally {", "  getEnv();", "}", IMPORT],
      ],
      ["a call after the import", [IMPORT, "getEnv();"]],
      ["no call at all", [IMPORT]],
      ["a reference that is not a call", ["getEnv;", IMPORT]],
      ["an optional call", ["getEnv?.();", IMPORT]],
      ["a call through .call", ["getEnv.call(undefined);", IMPORT]],
      [
        "a call that is only part of an expression",
        ["const x = ready() || getEnv();", "void x;", IMPORT],
      ],
    ])("fails %s", (_title, lines) => {
      expectFailsClosed(boot(wrap(...lines)), REASON.missing);
    });
  },
);

describe("NUT-211 AC-6: getEnv is bound from @/server/config/env", () => {
  const body = inNode("getEnv();", IMPORT);
  const early = afterReturn("getEnv();", IMPORT);

  it.each([
    ["a static named import", body, ENV_IMPORT],
    [
      "a static named import beside other names",
      body,
      'import { getEnv, EnvValidationError } from "@/server/config/env";',
    ],
    ["a static named import under shape (b)", early, ENV_IMPORT],
    [
      "destructured from await import() in register, before the call",
      inNode('const { getEnv } = await import("@/server/config/env");', "getEnv();", IMPORT),
      "",
    ],
    [
      "destructured beside another name, as the real src/instrumentation.ts does",
      afterReturn(
        'const { getEnv, EnvValidationError } = await import("@/server/config/env");',
        "void EnvValidationError;",
        "getEnv();",
        IMPORT,
      ),
      "",
    ],
    [
      "destructured in the enclosing block of the call",
      inNode(
        'const { getEnv } = await import("@/server/config/env");',
        "try {",
        "  getEnv();",
        ...CATCH_THROWS,
        IMPORT,
      ),
      "",
    ],
  ])("passes: %s", (_title, source, header) => {
    expectPasses(boot(source, header));
  });

  it.each([
    ["R3e: a local function declaration", body, "function getEnv() {}"],
    ["R3e: a local function beside the valid import", body, `${ENV_IMPORT}\nfunction getEnv() {}`],
    ["R3e: a local arrow constant", body, "const getEnv = () => undefined;"],
    [
      "R3e: a local arrow constant beside the valid import",
      body,
      `${ENV_IMPORT}\nconst getEnv = () => undefined;`,
    ],
    ["a named import from another module", body, 'import { getEnv } from "./env";'],
    [
      "a named import from a near-miss module path",
      body,
      'import { getEnv } from "@/server/config/environment";',
    ],
    [
      "a named import from the env module path with an extension",
      body,
      'import { getEnv } from "@/server/config/env.ts";',
    ],
    ["a default import", body, 'import getEnv from "@/server/config/env";'],
    ["a namespace import named getEnv", body, 'import * as getEnv from "@/server/config/env";'],
    ["a type-only import", body, 'import type { getEnv } from "@/server/config/env";'],
    [
      "an import of another export renamed to getEnv",
      body,
      'import { loadEnv as getEnv } from "@/server/config/env";',
    ],
    ["a require binding", body, 'const getEnv = require("@/server/config/env").getEnv;'],
    ["a global getEnv with no binding", body, ""],
    [
      "destructured from the wrong module",
      inNode('const { getEnv } = await import("@/server/config/other");', "getEnv();", IMPORT),
      "",
    ],
    [
      "destructured from require",
      inNode('const { getEnv } = require("@/server/config/env");', "getEnv();", IMPORT),
      "",
    ],
    [
      "destructured after the call",
      inNode("getEnv();", 'const { getEnv } = await import("@/server/config/env");', IMPORT),
      "",
    ],
    [
      "destructured in a sibling block that does not enclose the call",
      inNode(
        "{",
        '  const { getEnv } = await import("@/server/config/env");',
        "}",
        "getEnv();",
        IMPORT,
      ),
      "",
    ],
    [
      "a key other than getEnv renamed to getEnv",
      inNode(
        'const { loadEnv: getEnv } = await import("@/server/config/env");',
        "getEnv();",
        IMPORT,
      ),
      "",
    ],
  ])("fails: %s", (_title, source, header) => {
    expectFailsClosed(boot(source, header), REASON.unbound);
  });

  it("R3e: fails a parameter named getEnv even beside the valid import", () => {
    expectFailsClosed(boot(body, ENV_IMPORT, "register(getEnv: () => void)"), REASON.unbound);
  });

  it("R3e: fails a parameter named getEnv with no import", () => {
    expectFailsClosed(boot(body, "", "register(getEnv: () => void)"), REASON.unbound);
  });
});
