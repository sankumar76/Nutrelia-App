import { expect, it } from "vitest";
import { sentryContractProblems, type Repository } from "./sentry-contract";
import { INSTRUMENTATION_FILE, REASON, RULE, type Reason } from "./sentry-contract-core";

// Assertions shared by the Sentry contract tripwire tests.

const RULES_ON_FIXTURE_FILE = new Set(["T3", "T4", "T5", "T6", "T7"]);

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

const REASON_LABELS = Object.values(REASON).join("|");

/**
 * Asserts that `rule` reports a problem in `file`: failing for some other reason is not enough. It is for
 * the rules that carry no reason label. A T4 boot-order problem (one that carries a label) is refused, so a
 * case cannot assert only "T4 + file" for it: use `expectBootProblem` (C83 (3), NUT-214 AC-3, QLT-02).
 */
export function expectProblem(fixture: Repository, rule: string, file: string): void {
  const pattern = new RegExp(`^${rule} \\(.*\\) ${escapeRegExp(file)}(:\\d+)?: `);
  const labelled = new RegExp(`${pattern.source}(${REASON_LABELS}): `);
  const matches = sentryContractProblems(fixture).filter((problem) => pattern.test(problem));
  expect(matches).not.toEqual([]);
  // Every match: an unlabelled T4 problem in the same file is what the case asserts, so it may pass.
  if (matches.every((problem) => labelled.test(problem))) {
    throw new Error(
      `${rule} problem in ${file} carries a boot-order reason: assert it with expectBootProblem or BootCase`,
    );
  }
}

/**
 * A fixture (built when the case runs, so a throwing detector fails one named case), the rule it
 * must trip, and the file the problem must name (default: the last fixture file).
 */
export type Case = [title: string, build: () => Repository, rule: string, file?: string];

export function expectEveryCaseToFail(cases: ReadonlyArray<Case>): void {
  it.each(cases)("%s", (_title, build, rule, file) => {
    const fixture = build();
    const named =
      file ?? (RULES_ON_FIXTURE_FILE.has(rule) ? fixture.files.at(-1)?.path : undefined);
    if (named === undefined) throw new Error(`case for ${rule} needs the expected file`);
    expectProblem(fixture, rule, named);
  });
}

/**
 * Asserts that the T4 boot-order check reports `reason` in `file`, and that the problem says why: a case
 * that fails for another reason (the placement rule instead of the binding rule, say) is not enough
 * (C83 (3), NUT-214 AC-3). Pass `line` to pin the line the message names.
 */
export function expectBootProblem(
  fixture: Repository,
  reason: Reason,
  file: string,
  line?: number,
): void {
  const where = line === undefined ? String.raw`(:\d+)?` : `:${String(line)}`;
  const pattern = new RegExp(
    `^${escapeRegExp(RULE.init)} ${escapeRegExp(file)}${where}: ${reason}: `,
  );
  expect(sentryContractProblems(fixture)).toContainEqual(expect.stringMatching(pattern));
}

/**
 * A T4 boot-order must-fail case: a fixture, the reason label it must fail with and the file the problem
 * must name (default: `src/instrumentation.ts`). The reason is required, so a case cannot be added
 * without saying why it fails.
 */
export type BootCase = [title: string, build: () => Repository, reason: Reason, file?: string];

export function expectEveryBootCaseToFail(cases: ReadonlyArray<BootCase>): void {
  it.each(cases)("%s", (_title, build, reason, file = INSTRUMENTATION_FILE) => {
    expectBootProblem(build(), reason, file);
  });
}
