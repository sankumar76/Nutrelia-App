# DEF-045: nut-18-qa-shell axe loop takes 27 to 35 s on WebKit and times out at 30 s, even with one worker (DEF-023 family)

| Field | Value |
|-------|-------|
| Story / AC | NUT-18 (STORY-01.06) / AC9-07, AC9-08 (QA spec `e2e/nut-18-qa-shell.spec.ts:231`) |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (timing margin; no product defect) |
| Status | Closed (2026-12-31, M5 of the NUT-255 gate, D-088 / D-089 (3)) |
| Found by / date | qa-engineer, 2026-12-22 (Sprint 2 regression, NUT-148 Part B) |
| Build / commit | `23556ab` (master) |
| Environment | Windows 11, Node 24, local Postgres 17, WebKit (Playwright), `APP_ENV=ci`, `--retries=0` |
| Tracking | Jira [NUT-255](https://sankumar76.atlassian.net/browse/NUT-255) (relates to NUT-96 / DEF-023 and NUT-18), GitHub [#157](https://github.com/sankumar76/Nutrelia-App/issues/157) |

## Steps to Reproduce
1. Fresh worktree of `23556ab`, `npm ci`, `npm run build`, a migrated private database.
2. `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit npx playwright test e2e/nut-18-qa-shell.spec.ts --retries=0 --workers=1` (hold the team lock).

## Expected Result
Every case finishes well inside the 30 s test timeout.

## Actual Result
- Full run, 2 workers (`s2reg-webkit.json`): "axe, light, 1440 px" and "axe, dark, 1440 px" timed out at 32.7 s each.
- Quiet re-run, 1 worker, same commit (`s2reg-rerun-b.json`): 1440 px light 29.7 s (passed), 1440 px dark 27.0 s (passed), **360 px light timed out at 35.2 s**, 360 px dark 15.9 s. 32 passed, 1 failed, 2 skipped (35 tests).
- The failure moves between instances of the same loop, so the margin is too small, not one case flaky. DEF-023 records that its family passes with one worker; this spec does not always.
- CI (Linux) is green on the same commit: run 51166787858.

## Evidence
`Test timeout of 30000ms exceeded.` in `e2e/nut-18-qa-shell.spec.ts:231` (`AC9-07 / AC9-08 ... axe, light, 360 px: default, empty errors, wrong credentials, password shown`). Logs in `.claude/tmp/` of the main folder (git-ignored): `s2reg-chain.log`, `s2reg-rerun-b.log`.

## Suspected Area
One test drives four states of `/login` and runs axe on each. Fix hint: split the states into separate tests, or mark the describe `test.slow()`. Keep every assertion; do not raise the global timeout (test plan section 10).

## Fix & Verification
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-24 | PR #165, squash `c0fabac` on `master` (`test.slow()` on the axe test) |
| Regression test added | developer | n/a | The fix is in the failing spec itself |
| Verified | qa-engineer | 2026-12-31 | NUT-255 QA report (3 engines, 2 workers twice; 1 worker had no timeout) and `master` push run 53026915804 on `c0fabac`: all 10 non-security jobs green |
