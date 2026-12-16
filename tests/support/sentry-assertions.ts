import { expect, it } from "vitest";
import { sentryContractProblems, type Repository } from "./sentry-contract";

// Assertions shared by the Sentry contract tripwire tests.

const RULES_ON_FIXTURE_FILE = new Set(["T3", "T4", "T5", "T6", "T7"]);

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/** Asserts that `rule` reports a problem in `file`: failing for some other reason is not enough. */
export function expectProblem(fixture: Repository, rule: string, file: string): void {
  const pattern = new RegExp(`^${rule} \\(.*\\) ${escapeRegExp(file)}(:\\d+)?: `);
  expect(sentryContractProblems(fixture)).toContainEqual(expect.stringMatching(pattern));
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
