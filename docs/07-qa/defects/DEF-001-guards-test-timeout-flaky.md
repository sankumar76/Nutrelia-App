# DEF-001: `tests/lint/guards.test.ts` times out on a cold, loaded full `npm test` run (flaky)

| Field | Value |
|-------|-------|
| Story / AC | NUT-11 (STORY-01.01) / AC-1 (quality loop must be deterministic); review item B7 / QLT-04 |
| Severity | Sev-3 Moderate (does not block the story: passes in isolation, in the next full run and in CI run 47343314349) |
| Priority | P2 |
| Type | Test (developer-owned test file) |
| Status | Closed (verified 2026-12-04, C18 / master D-017) |
| Found by / date | qa-engineer, 2026-12-04 |
| Build / commit | `e8a21ca` on `feat/NUT-11-project-setup-ci` |
| Environment | Windows 11, Git Bash, Node 24.19.0, local working copy |

## Steps to Reproduce
1. Right after `npm run lint` and `npx tsc --noEmit` have run (cold disk cache), run `npm test` in the working copy.
2. `tests/lint/guards.test.ts` > "QLT-09: rejects a template literal as JSX text or as a user-facing attribute" is the first test to lint a `.tsx` virtual file.

## Expected Result
All 132 tests pass on every run.

## Actual Result
Run 1: `TestTimeoutError: Test timed out in 5000ms` (test took 5230 ms; file took 39.6 s), exit 1, 131 of 132 passed.
Run 2 (immediately after, `npm test`): 132 of 132 passed, exit 0. Three isolated runs of the file: 6 of 6 passed (5.8 s to 11.7 s).

## Evidence
`beforeAll` has a 180 s timeout and warms up ESLint with a `src/lib/*.ts` file, but the first lint of a `src/components/*.tsx` path still loads the React, jsx-a11y and i18next rule configs inside the first `it`, which has the default 5 s Vitest timeout. On a slow or cold machine this exceeds 5 s.

## Suspected Area
`tests/lint/guards.test.ts` `beforeAll` warm-up path. Suggested fix (developer): warm up with a `.tsx` path under `src/components/` as well, or give the `describe` a larger timeout (for example 30 s). Do not weaken any assertion.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-04 | `81b1173` on the NUT-11 branch (now on master through the squash merge `45bc8c8`): warm-up with a `.tsx` file under `src/components`, explicit documented budgets (180 s warm-up, 30 s per lint test), one shared helper `tests/lint/eslint-probe.ts` |
| Regression test added | developer | 2026-12-04 | The fix is in the test code itself: `tests/lint/guards.test.ts` and `tests/acceptance/nut-11/ac4-lint-violations.test.ts` both use the shared probe, so the first `.tsx` lint can no longer hit the 5 s default |
| Verified | qa-engineer | 2026-12-04 | See below |

### Verification (C18)
- **No assertion changed (QA's file):** `git show 81b1173 -- tests/acceptance/nut-11/ac4-lint-violations.test.ts` removes only the local `ESLint` setup, the warm-up and the `rulesReported` helper (moved to `tests/lint/eslint-probe.ts`) and adds `vi.setConfig({ testTimeout })`; every `it(...)` body and `expect` is untouched. The same holds for `tests/lint/guards.test.ts`.
- **Full `npm test` on the NUT-12 branch (head `06ae229` plus QA's new tests), under load from the other agents and QA's own concurrent runs:**

| Run | Command | Load | Result | Duration |
|-----|---------|------|--------|----------|
| 1 | `npm test` | review wave running | 383 passed, 0 failed | 133.9 s |
| 2 | `npm test -- --sequence.shuffle.files` | review wave running | 383 passed, 0 failed | 143.1 s |
| 3 | `npm test` | review wave plus `npm run lint` and `npx tsc --noEmit` started at the same time | 383 passed, 0 failed | 206.6 s |

  The unloaded baseline at the start of the session was 244 passed in 69 s. The two lint files on their own (verbose run, 21 tests) show every test in 1 to 278 ms after the warm-up, so the first `.tsx` lint no longer sits inside a 5 s window. No `TestTimeoutError` in any of the four runs (logs under `.claude/tmp/qa-nut12/`, not committed).
- Jira NUT-73 and GitHub issue #15 closed with this evidence.
