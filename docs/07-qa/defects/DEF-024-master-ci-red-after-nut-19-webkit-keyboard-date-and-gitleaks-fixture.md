# DEF-024: master CI red after NUT-19 (WebKit keyboard-date tests on Linux, Gitleaks fixture)

| Field | Value |
|-------|-------|
| Story / AC | STORY-03.01 (NUT-19) / QLT-03 keyboard-typed date (review finding), SEC-06 (synthetic fixture) |
| Severity | Sev-2 Major (master CI red: `e2e` and `security` jobs) |
| Priority | P1 |
| Type | Test (two test-file causes; no product change) |
| Status | Verified (fix merged as fa4ef99, PR #85; master CI green) |
| Found by / date | qa-engineer (relayed by the orchestrator after the master push run), 2026-12-14 |
| Build / commit | 4ea7415 (squash merge of PR #80), master push run 49335651201 |
| Environment | GitHub Actions ubuntu runner: Playwright WebKit (e2e), Gitleaks 8.24.3 push scan of the last commit (security) |
| Links | Jira Bug NUT-111 (relates to NUT-19); GitHub issue #84 |

## Steps to Reproduce
1. Merge of NUT-19 into master (4ea7415); the push workflow runs.
2. `e2e` job, project `webkit`: `e2e/nut-19-qa-age-gate.spec.ts` lines 389 and 402 (both attempts fail).
3. `security` job: Gitleaks push scan (`--log-opts=-1`, default rules, `.gitleaksignore` present).

## Expected Result
Both jobs green on every engine; the keyboard-typed date reaches the control as the same YYYY-MM-DD value.

## Actual Result
1. `expect(locator).toHaveValue(expected)` on the Date of birth field: expected "1987-06-05" (and "2008-12-15" in the minor case), received "" after 5 s. The element is a real `type="date"` control that reports an empty value.
2. One finding, rule `generic-api-key`, `tests/integration/age-gate-atomic.test.ts` line 28; fingerprint `4ea74151ade00e1d7239d776976ab6faab0daafe:tests/integration/age-gate-atomic.test.ts:generic-api-key:28`. The value is a synthetic secret handed to a throwaway Better Auth instance in a test (security review SEC-06); it opens nothing.

## Evidence
- CI log of run 49335651201, job `e2e`: the two WebKit tests above fail on the first run and on the retry; every Chromium and Firefox test of the spec passes.
- CI log, job `security`, step Gitleaks: `leaks found: 1` with the fingerprint above (secret redacted by the tool; not repeated here).
- QA's local full run (Windows, 3 browsers) was green: the Playwright WebKit build on Windows treats the control as plain text.

3. (Found on the first fix PR run 49354971595, quality job.) `tests/integration/qa-nut-19-register.test.ts` AC6-05 failed once on the ubuntu runner: `expected 40 to be 39` for the profile count (line 590). Cause: a flaky test of QA's own. The lock-technique test before it starts an adult sign-up that waits on the table lock, gives up waiting after 3 s (the sensitivity check) but does not wait for the sign-up itself; after the lock is released the sign-up completes and writes one user and one profile while AC6-05 is counting rows. It passed locally and on the first PR run only because of timing. Type: Test (flaky), not a product defect: the one extra profile belongs to a complete sign-up with a user.

## Suspected Area
1. Test helper `typeDate` in `e2e/nut-19-qa-age-gate.spec.ts` (QA's own code). It chose the route by asking whether the control sanitises a bad value. Linux WebKit sanitises (it has a real date control), so the digits-only route ran. Measured on the Playwright 1.65.2 Linux image (WebKit, static page with one `type="date"` control, real key presses): `06051987` leaves the value empty, ISO text gives `0005-12-06`, and `06/05/1987` gives `1987-06-05` (the "/" is what moves WebKit on Linux to the next segment). Windows WebKit does not sanitise, so the text route ran locally and hid the problem. Root cause: the route was chosen from one capability probe on one platform and never confirmed against the value; no Linux WebKit run was available to QA before merge. PR CI runs Chromium only (`E2E_ALL_BROWSERS` is true on push to master), so the Linux WebKit proof for the real spec is the master run after merge; the Linux probe covers the control itself.
2. Test fixture in `tests/integration/age-gate-atomic.test.ts`: a 32+ character, high-entropy-looking made-up secret literal, matching the `generic-api-key` rule. The project already has a shared low-entropy constant for this (`tests/support/auth-secret.ts`, `TEST_AUTH_SECRET`).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | qa-engineer (test files only) | 2026-12-14 | branch `fix/NUT-111-master-ci-webkit-gitleaks`: (1) `typeDate` tries "segments", "separated-segments" (`mm/dd/yyyy`) and "text" in turn and accepts a route only when the control reports exactly the intended date; the `toHaveValue` assertions are unchanged and no engine is skipped; on total failure the error lists each route and the value it left. Checked on the Linux image for 1987-06-05, 2008-12-15, 2000-02-29, 2008-01-31 in Chromium (segments), Firefox (segments) and WebKit (separated-segments). (2) The fixture uses `TEST_AUTH_SECRET`; the exact fingerprint (one line, no pattern, no path) is added to `.gitleaksignore` because 4ea7415 stays in history. (3) The lock-technique test keeps the adult sign-up promise and awaits it after the lock is released, so it finishes before the next test; no assertion changed. |
| Regression test added | qa-engineer | 2026-12-14 | the two existing QLT-03 tests are the regression tests; Gitleaks in CI is the regression check for the fixture |
| Verified | qa-engineer | 2026-12-15 | PR #85 merged (fa4ef99); the master push run on fa4ef99 has `quality`, `security` and `e2e` all success; GitHub #84 closed |
