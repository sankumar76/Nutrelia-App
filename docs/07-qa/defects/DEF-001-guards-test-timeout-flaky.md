# DEF-001: `tests/lint/guards.test.ts` times out on a cold, loaded full `npm test` run (flaky)

| Field | Value |
|-------|-------|
| Story / AC | NUT-11 (STORY-01.01) / AC-1 (quality loop must be deterministic); review item B7 / QLT-04 |
| Severity | Sev-3 Moderate (does not block the story: passes in isolation, in the next full run and in CI run 47343314349) |
| Priority | P2 |
| Type | Test (developer-owned test file) |
| Status | New |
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
| Fixed | developer | | |
| Regression test added | developer | | |
| Verified | qa-engineer | | |
