# Test Report: NUT-112 / DEF-025 global setup launches the browser of the job

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `7c62468` on `fix/NUT-112-global-setup-browser` (PR #90, GitHub issue #89); base `0879e4b` |
| Environment | Windows 11 development machine shared with other agents; Node 24; developer worktree `wt-fix-m4` (`next start`, `E2E_ALL_BROWSERS=true`, throwaway database `nutrelia_e2e_nut112`); Playwright WebKit from the developer's WebKit-only folder (`PLAYWRIGHT_BROWSERS_PATH`); synthetic data only |
| Date | 2026-12-15 |
| **Recommendation** | **ACCEPT the fix** (DEF-025 stays "Fixed, verification pending master push run": the final proof is the master push run with all three `e2e` jobs) |

## Summary

The fix is the smallest change that removes the cause: `e2e/global-setup.ts` launches `chromium`, `firefox` or `webkit` according to `config.projects[0].use.defaultBrowserType` (Chromium when absent), and `E2E_BROWSER` already leaves exactly one project, so the browser the job installed is the one launched. A local all-browser run still starts with Chromium, so it is unchanged. The new unit test passes (8 of 8). My independent WebKit-only run no longer fails with `browserType.launch: Executable doesn't exist` (the DEF-025 error); it launched WebKit and submitted the real register form, but both of my runs then hit the 5 s URL check in `registerThroughForm` on a loaded machine (see O-1), so I do not claim an independent green run.

## Verification matrix (DEF-025 repro)

| Check | How | Result | Evidence |
|-------|-----|--------|----------|
| V-1 Diff is scoped to the cause | `git show 7c62468 --stat`: only `e2e/global-setup.ts` (+6 -3) and `tests/e2e-harness/global-setup-browser.test.ts` (new); `playwright.config.ts` is byte-identical to `0879e4b` | Pass | read in full |
| V-2 Browser chosen from the project, fallback Chromium | code read: `{ chromium, firefox, webkit }[config.projects[0]?.use.defaultBrowserType ?? "chromium"].launch()` | Pass | `e2e/global-setup.ts:19-20` |
| V-3 New unit test passes on the fix | `npx vitest run tests/e2e-harness/global-setup-browser.test.ts` in `wt-fix-m4` | Pass: 1 file, 8 tests, 0 failed (3.66 s) | the three per-job cases (only its own browser launched, the other two never called), the fallback case, three `E2E_BROWSER=<x>` cases that leave exactly that project first, and the local all-browser order chromium, firefox, webkit |
| V-4 The same test fails on the old global-setup | I planned to copy the test into my QA worktree (base `0879e4b`, old `chromium.launch()` at line 18) and run it | **Not run: the tool permission for that command was denied; I did not work around it** | Instead: old line 18 read at `0879e4b`; by reading, the firefox and webkit cases would call the rejecting `chromium` mock and fail the `"reached"` assertion. The developer's control run of the old code (`wt-fix-m4/.claude/tmp/control.log`) reproduces the CI error at `global-setup.ts:18:34` |
| V-5 Browser-only global-setup proof, WebKit, `health.spec.ts`, 1 worker, via `locked3.sh` | memory checked right before each run (7.55 GB, then 4.57 GB, both at or above 4); logs `.claude/tmp/nut112-qa-webkit.log` and `...-run2.log` in the QA worktree | **Launch fixed; run not green (O-1)** | run 1 (02:03): WebKit launched, form submitted, URL stayed `/register` for 5 s; run 2 (02:05): account created, URL `/diary`, the redirect to `/diary/<date>` was not seen within 5 s. Neither error is `Executable doesn't exist` |
| V-6 Developer proof (taken as given, not re-run by me) | WebKit-only and Firefox-only folders, specs health, smoke, signed-out, 2 workers | Chromium 10 passed; Firefox 7 passed + 3 skipped; WebKit 7 passed + 3 skipped | `wt-fix-m4/.claude/tmp/proof.log` (WebKit tail read: `7 passed (12.6s)`, exit 0) |

## Observations

- **O-1 (not filed as a defect yet).** `registerThroughForm` (`e2e/support/auth.ts:143`) waits only the default 5 s for `/diary/<date>` after "Create account". In my two 1-worker WebKit runs on a loaded machine (free commit memory 7.55 then 4.57 GB, other agents running) that wait expired, once on `/register` and once on `/diary`. The developer's 2-worker runs passed at a quieter moment, so this is a timing sensitivity, not a contradiction, and it sits after the DEF-025 failure point. It is the same family as DEF-021 and DEF-023 (a slow first interaction on a busy machine). Watch the master push run: if `e2e (firefox)` or `e2e (webkit)` fails at `auth.ts:143`, file a new defect (type test, Sev-2 while master is red) with a longer wait or a wait on the registration response in `registerThroughForm`. I do not recommend changing it speculatively now.
- Not run by me: lint, `tsc --noEmit`, full regression (the change touches only the e2e harness and one test; the PR's CI covers lint and type-check).

## Automated test results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New unit test | `npx vitest run tests/e2e-harness/global-setup-browser.test.ts` | 8 | 8 | 0 | 0 | 3.66 s |
| WebKit-only e2e proof (mine), `e2e/health.spec.ts`, 1 worker | `E2E_BROWSER=webkit npx playwright test e2e/health.spec.ts --workers=1` | 0 run | 0 | 2 runs stopped in global setup at `auth.ts:143` (after the browser launched) | 0 | about 2 min each |

## Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-025 | master e2e (firefox, webkit): global setup launches Chromium | Sev-2 | Fixed, verification pending master push run (Jira NUT-112, GitHub #89) | NUT-16 M4 (D-035) |

## Residual risks

- Final proof is the master push run after merge: `e2e (chromium)`, `e2e (firefox)`, `e2e (webkit)`, `quality` and `security` all green. Then re-base the Sprint 1 regression on that commit.
- O-1 above.
- RISK-018 note: the unit test is what keeps this from regressing on pull requests, because PR CI runs Chromium only.
