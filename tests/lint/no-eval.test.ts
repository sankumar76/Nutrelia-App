import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createLintProbe,
  LINT_TEST_TIMEOUT_MS,
  LINT_WARM_UP_TIMEOUT_MS,
  type LintProbe,
} from "./eslint-probe";

// NUT-116 T1 (architecture section 8 T4, v1.0.24): `"no-eval": "error"` covers the one dynamic-code
// path that `@typescript-eslint/no-implied-eval` does not (`eval`), so a boot module cannot run
// code built from a string. Core rule, default options, all of `src/`.

const NO_EVAL = "no-eval";

vi.setConfig({ testTimeout: LINT_TEST_TIMEOUT_MS });

let rulesReported: LintProbe["rulesReported"];

beforeAll(async () => {
  ({ rulesReported } = await createLintProbe());
}, LINT_WARM_UP_TIMEOUT_MS);

describe("no-eval (NUT-116 T1, architecture v1.0.24)", () => {
  it.each([
    ["a direct call", 'export const run = (): unknown => eval("1 + 1");\n'],
    ["an indirect call", 'export const run = (): unknown => (0, eval)("1 + 1");\n'],
    ["a call through globalThis", 'export const run = (): unknown => globalThis.eval("1 + 1");\n'],
  ])("rejects %s in src/", async (_label, code) => {
    expect(await rulesReported("src/instrumentation.ts", code)).toContain(NO_EVAL);
    expect(await rulesReported("src/server/probe.ts", code)).toContain(NO_EVAL);
  });

  it("does not flag a name that only contains the word", async () => {
    const code = "export const evaluate = (value: number): number => value + 1;\n";
    expect(await rulesReported("src/server/probe.ts", code)).not.toContain(NO_EVAL);
  });
});
