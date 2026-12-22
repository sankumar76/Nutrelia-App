# DEF-043: WebKit full run: NUT-17 AC2-07 counts messages without waiting (fails about 1 in 5) and NUT-14 AC3-12 hydration race recurs (test defect, intermittent)

| Field | Value |
|-------|-------|
| Story / AC | Found while QA-ing NUT-116 (not caused by it). Specs: `e2e/nut-17-qa-journey.spec.ts` AC2-07 (NUT-17) and `e2e/nut-14-qa-components.spec.ts` AC3-12 (NUT-14, earlier DEF-008) |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (timing; no product defect shown) |
| Status | **Verified and Closed** (2026-12-22, M5) |
| Tracking | Jira NUT-224, GitHub issue #147 |
| Found by / date | qa-engineer, 2026-12-21 |
| Build / commit | `81d367ae33f0e9322c2e19f974e21af2d4ceca49` (`feat/NUT-116-observability-core`) |
| Environment | Windows 11, `next build` + `next start` on port 3516, `APP_ENV=ci`, Playwright WebKit, `--workers=1 --retries=0`, one run alone on the machine (build-lock-3), private database `nutrelia_e2e_qa116` |

## Steps to Reproduce
1. `npm run build`, then `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit npx playwright test --workers=1 --retries=0` (full suite): both specs failed once in this run.
2. Alone: `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit npx playwright test e2e/nut-14-qa-components.spec.ts e2e/nut-17-qa-journey.spec.ts --workers=1 --retries=0 --repeat-each=5` (260 tests): 259 passed, 1 failed (AC2-07 again). AC3-12 passed 5 of 5.

## Expected Result
Both specs pass every time.

## Actual Result
- AC2-07 ("show/hide changes no message and the typed value stays as typed"): `expect(await page.getByText(MESSAGES.passwordRules).count()).toBe(before)` got 2, expected 1. Failed in the full run and in 1 of 5 isolated repeats (`expect(...).count()` does not wait: the blur validation message can arrive between the two counts).
- AC3-12 ("the form has autocomplete attributes and no placeholder-only labels"): `unlabelled` was `["", "", ""]`, the three server-HTML Radix "bubble" inputs that React removes at hydration. The spec already calls `waitForHydration` and its comment names this race (DEF-008); it recurred once under the load of a full WebKit run.

## Evidence
- Full clean WebKit run on 81d367a (log `.claude/tmp/qa116-e2e-webkit3.log`, JSON `qa116-webkit3.json`): 1,466 tests, 1,205 passed, 259 skipped, 2 failed (these two), 0 flaky.
- Repeat run (`qa116-webkit4.json`): 259 passed, 1 failed (AC2-07).
- Firefox full clean run on the same head: 0 unexpected failures. Chromium CI on the same head: 0 failed.
- The NUT-116 branch changes no component or page (`git diff origin/master...HEAD` lists only `src/actions`, `src/server`, `src/lib`, `src/proxy.ts`, `src/instrumentation.ts`, `src/sentry.server.config.ts`, health route, tests and docs); both specs run client-side form code only.

## Suspected Area
Both are test timing: AC2-07 should wait for the message state to settle (`await expect(locator).toHaveCount(before)` with auto-retry, or wait for hydration and for the blur message first). AC3-12 needs a stronger hydration condition than `waitForHydration` on WebKit, or should read the inputs through a retrying assertion.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | qa-engineer (NUT-14 and NUT-17 QA specs), PR #150 | 2026-12-22 | `b0cfd97`, squash-merged as `23556ab` (`closes #147`) |
| Verified | qa-engineer | 2026-12-22 | Reviewed fix: `docs/07-qa/NUT-224-test-report.md` sections 1 to 9 (WebKit x10, 520 of 520). Post-merge: `master` push run 51166787858 (`23556ab`, 11 of 11 jobs green) shows NUT-17 AC2-07 and NUT-14 AC3-12 ("autocomplete attributes and no placeholder-only labels") passing once each on Firefox and WebKit, no retry (report section 10). C101 closed |
