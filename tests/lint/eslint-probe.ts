import { resolve } from "node:path";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";

/** Repository root (tests run from it). */
export const ROOT = resolve(import.meta.dirname, "..", "..");

/**
 * Budget for the one-off ESLint warm-up. Loading the whole project config and the rule plugins
 * takes about 30 s on a cold, busy Windows machine (measured), so 180 s leaves a 6x margin.
 */
export const LINT_WARM_UP_TIMEOUT_MS = 180_000;

/**
 * Budget for each lint test. After the warm-up a lint takes milliseconds (CI: about 300 ms); a
 * machine loaded by unrelated processes took 5 to 11 s, which broke the 5 s Vitest default
 * (DEF-001). 30 s is a 3x margin over the worst measurement.
 */
export const LINT_TEST_TIMEOUT_MS = 30_000;

/** Warm-up input. JSX under `src/components` loads the React, jsx-a11y and i18next rules. */
const WARM_UP_FILE = "src/components/lint-probe-warm-up.tsx";
const WARM_UP_CODE = 'export function WarmUp() { return <p id="warm-up">{"x"}</p>; }\n';

export interface LintProbe {
  eslint: ESLint;
  /** Rule ids reported for `code` linted as if it lived at `filePath`; parse errors as `PARSE: ...`. */
  rulesReported: (filePath: string, code: string) => Promise<string[]>;
}

/**
 * Builds an ESLint instance with the project's own config that lints in-memory files at their real
 * repository paths. Type-aware rules are switched off because virtual files are not part of the
 * TypeScript project; the rules under test are not type-aware. It lints a `.tsx` file first so the
 * first real test does not pay the cold-start cost (use it in `beforeAll` with
 * `LINT_WARM_UP_TIMEOUT_MS`).
 */
export async function createLintProbe(): Promise<LintProbe> {
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfig: [
      tseslint.configs.disableTypeChecked,
      { languageOptions: { parserOptions: { projectService: false, project: null } } },
    ],
  });
  await eslint.lintText(WARM_UP_CODE, { filePath: WARM_UP_FILE });

  async function rulesReported(filePath: string, code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    return (result?.messages ?? []).flatMap((message) =>
      message.ruleId === null ? [`PARSE: ${message.message}`] : [message.ruleId],
    );
  }

  return { eslint, rulesReported };
}
