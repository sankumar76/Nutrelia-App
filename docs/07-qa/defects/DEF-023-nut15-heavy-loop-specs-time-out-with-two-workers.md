# DEF-023: NUT-15 QA specs `no-sideways-scroll` (AC10) and `banner-cookie` (AC9) time out at 30 s in Firefox and WebKit with two workers (test defect)

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 (STORY-01.07) AC-9, AC-10 specs, seen while running NUT-18 regression. **Scope extended (C61, D-035 ruling 2, 2026-12-15):** `nut-18-login-a11y` (NUT-18) and `nut-19-qa-age-gate` (NUT-19) WebKit 30 s load timeouts. **Scope extended again (C110, D-070 (2), 2026-12-22):** 8 Firefox load timeouts in `nut-19-age-gate` and `nut-19-qa-age-gate` (NUT-225 QA run); the re-run-alone rule covers Firefox too |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (timing margin of an existing spec; no product defect) |
| Status | Closed (2026-12-31, M5 of the NUT-255 gate, D-088 / D-089 (3)); C61 closes with it |
| Tracking | Jira NUT-96, GitHub issue #75 |
| Found by / date | qa-engineer, 2026-12-13 |
| Build / commit | `5dccd71` (`feat/NUT-18-login-logout`); specs unchanged since NUT-15 |
| Environment | `next build && next start`, `APP_ENV=ci`, Playwright `--workers=2`, Windows 11 development machine shared with other agents |

## Steps to Reproduce
1. `E2E_ALL_BROWSERS=true npx playwright test --workers=2 e2e/nut-15-qa-no-sideways-scroll.spec.ts e2e/nut-15-qa-banner-cookie.spec.ts`.
2. Watch Firefox and WebKit.

## Expected Result
Green in every engine, as in the NUT-15 report.

## Actual Result
Reproducible with two workers: "AC10 ... Diary, not-found and unknown URL at every boundary width" (light and dark; 3 pages x 9 widths = 27 page loads in one test, 11.7 to 13.5 s in Chromium) and several "AC9 the remembered menu state" cases time out at the default 30 s (31 to 46 s) in Firefox (3 cases) and WebKit (4 cases). With `--workers=1` the same files pass in Firefox and WebKit (43 passed, 7 skipped, the two DEF-012 expected failures). The NUT-15 report (first-run failures, "environment, load") recorded the same symptom, and the NUT-18 developer reported two of these as flaky.

## Evidence
Full run (1.2 h, 3 engines) and two re-runs on 2026-12-13: failures in `nut-15-qa-no-sideways-scroll` light and dark and `nut-15-qa-banner-cookie` AC9-03, AC9-07, AC9-08 in Firefox and WebKit; one worker: all pass. Not caused by NUT-18 as far as the evidence goes (the failing steps are the shell's load and layout loops, not login); not verified against a build of `master`.

### Further evidence, NUT-16 round 2 (2026-12-15)
Same family on WebKit with two workers, in a 1.1 h locked run on `f78e81b`: 6 of 1,602 tests failed with `Test timeout of 30000ms exceeded`, all WebKit, all on tests that register or log in (including `nut-18-login-a11y` and two `nut-19-qa-age-gate` cases, which belong to other stories). A second batch of 11 failed 8 with the same message while the machine was slow; re-run alone on one worker, 10 of 11 passed, and the `nut-18` and `nut-19-qa` specs passed in `master` CI on `fa4ef99`. No assertion failed. Those specs were left unchanged. Remedy as below, extended to the axe loop in `nut-18-login-a11y` and the two `nut-19-qa-age-gate` cases (`test.slow()` or split loops).

**Scope (C61, D-035 ruling 2):** this defect now covers four spec families, all test type, all Sev-4: `nut-15-qa-no-sideways-scroll` and `nut-15-qa-banner-cookie` (NUT-15), `nut-18-login-a11y` (NUT-18) and `nut-19-qa-age-gate` (NUT-19). Condition: they pass in the `master` 3-engine CI run and alone on one worker; if the M4 push run on `0879e4b` (run 49478333992) shows the same 30 s timeout twice, D-023 makes it a known failure and D-022 stops further merges. The fix (`test.slow()` or per-path split, assertions unchanged) is due before G8.

### Further evidence, NUT-225 QA run: Firefox, 8 NUT-19 tests (2026-12-22, C110 of D-070)
**Run:** Firefox, full e2e suite, `E2E_ALL_BROWSERS=true E2E_BROWSER=firefox npx playwright test --retries=0 --workers=2`, locked, head `61b6073` (PR #152, test-only), private database, port 3325, Windows 11. Raw JSON (`qa225-firefox.json`): 1,238 expected, 8 unexpected, 224 skipped, 0 flaky, `config.workers` 2. It was the second engine of a 2 h 17 min chain under the low-memory WARN (free commit memory 8.2 GB at the start, about 5.2 GB at 14:10). Not CI-representative.

**The 8 tests** (all `firefox`, all in specs that import nothing PR #152 changes):

| # | Spec : line | Test | Time | Error |
|---|-------------|------|------|-------|
| 1 | `e2e/nut-19-age-gate.spec.ts:188` | AC-2, AC-8 a minor is blocked, politely, with nothing stored > fixing the date and submitting again creates the account | 24.8 s | `expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/)` timed out at 5 s; received the intermediate `http://localhost:3325/diary` |
| 2 | `e2e/nut-19-qa-age-gate.spec.ts:121` | AC2-01, AC2-03, AC7-03 the block through the real form > the block is the same sentence for a taken email and User ID (AC-6, no enumeration) | 33.5 s | `Test timeout of 30000ms exceeded.` |
| 3 | `e2e/nut-19-qa-age-gate.spec.ts:461` | AC8-07, X-04 axe, widths and CSP in the three Register states > light at 320 px | 37.9 s | `Test timeout of 30000ms exceeded.` |
| 4 | same | ... > light at 360 px | 36.6 s | same |
| 5 | same | ... > light at 1440 px | 35.4 s | same |
| 6 | same | ... > dark at 320 px | 34.2 s | same |
| 7 | same | ... > dark at 360 px | 34.8 s | same |
| 8 | same | ... > dark at 1440 px | 34.4 s | same |

Tests 3 to 8 are titled "axe finds no serious or critical issue, no sideways scroll, no console error or CSP violation". Tests 2 to 8 are bare 30 s timeouts; no assertion failed in them.

**Re-run alone:** `E2E_BROWSER=firefox npx playwright test e2e/nut-19-age-gate.spec.ts e2e/nut-19-qa-age-gate.spec.ts --retries=0 --workers=1`, locked, same head, 2026-12-22 15:11 to 15:13 (`qa225-firefox-rerun.json`): **40 passed, 0 failed, 0 skipped, 0 flaky** in 2.2 min. This includes test 1, which was not a bare timeout (a slow registration on a loaded machine fits).

**Ruling (D-070 (2), master, 2026-12-22):** the D-052 (3) re-run-alone rule now covers **Firefox as well as WebKit**. These 8 are DEF-023 (Sev-4, type test, no product defect), scope now Firefox and WebKit. `nut-19-age-gate` (test 1) is a new spec in the scope; `nut-19-qa-age-gate` was already in scope (C61). The classification covers **local runs only**. In an M4 Firefox job on `master`, any of the 8 falls under D-023 (1): one re-run; a second failure makes it a known failure. The fix is unchanged (`test.slow()` or per-path split, assertions unchanged), due before G8.

## Suspected Area
The loop tests have no margin: one test loads 27 pages. Fix: split the loop per path (one test per page and theme) or `test.setTimeout(120_000)` for the two describes; keep the assertions unchanged.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-24 | PR #165, squash `c0fabac` on `master` (scoped `test.slow()` and the AC10 split; assertions unchanged, no global timeout change) |
| Verified | qa-engineer | 2026-12-31 | NUT-255 QA report (full regression on 3 engines) and `master` push run 53026915804 on `c0fabac`: all 10 non-security jobs green, no timeout. `nut-19-age-gate.spec.ts:188` (test 1 above) was a 5 s URL wait, not reproduced (45 of 45 repeats); a recurrence is a new defect |

One test was flaky in that run (WebKit 2/3): G-02 in `nut-15-qa-no-sideways-scroll.spec.ts:134`, a
`?_rsc=` page error that passed on retry. It is DEF-047 (NUT-259, #170), not a timeout and not this
defect.
