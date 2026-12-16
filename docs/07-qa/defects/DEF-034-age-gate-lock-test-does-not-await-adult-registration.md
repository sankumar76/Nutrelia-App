# DEF-034: age-gate AC-6 lock test leaves an adult registerUser running, so AC-5 sometimes counts 11 users instead of 10

| Field | Value |
|-------|-------|
| Story / AC | NUT-19 tests (`tests/integration/age-gate.test.ts`); found on the NUT-149 branch, gate item C78 |
| Severity | Sev-4 Minor (sub-threshold flake, test only, D-023 (1) as relayed by the orchestrator) |
| Priority | P3 |
| Type | Test (flaky) |
| Status | Fixed, verified (see NUT-210 report) |
| Found by / date | qa-engineer, 2026-12-15 |
| Build / commit | `80c88b0` (CI run 49673126172); code under test unchanged since NUT-19 |
| Environment | GitHub Actions `quality` job, PostgreSQL 17 service container |
| Links | Jira Bug NUT-210 (relates to NUT-149); GitHub issue #114; fix PR #115 |

## Steps to Reproduce
Intermittent (not reproduced locally in 6 of 6 runs of the original file on a quiet machine). In CI `npm test`:
1. "a minor's answer does not touch the tables at all (ACCESS EXCLUSIVE lock held by another connection)" starts an adult `service.registerUser(input(), TODAY)` and races it against a 3 s timer; the adult call needs the locked tables, so the timer wins.
2. The promise is never awaited. `release()` frees the lock and the adult registration commits one user and one profile.
3. "AC-5: no way around the gate ... writes 0 rows" counts rows (line 285).

## Expected Result
10 users and 10 profiles.

## Actual Result
`expected { users: 11, profiles: 11, ... } to deeply equal { users: 10, profiles: 10, ... }` at `age-gate.test.ts:285:28`.

## Evidence
CI run 49673126172, job `quality`. Same test code green on 99fd933, e786450, 2353fbe and on master 6f273c4.

## Suspected Area
The un-awaited adult `registerUser` in the AC-6 lock test (exactly one extra user and profile).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | dd3e65f (PR #115): adult and minor promises kept, drained in `finally`, adult result and counts asserted inside the test |
| Regression test added | developer | 2026-12-15 | dd3e65f: new assertions in the same test (`before + 1` users and profiles, no orphans) |
| Verified | qa-engineer | 2026-12-15 | `docs/07-qa/NUT-210-test-report.md` |
