# DEF-023: NUT-15 QA specs `no-sideways-scroll` (AC10) and `banner-cookie` (AC9) time out at 30 s in Firefox and WebKit with two workers (test defect)

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 (STORY-01.07) AC-9, AC-10 specs, seen while running NUT-18 regression. **Scope extended (C61, D-035 ruling 2, 2026-12-15):** `nut-18-login-a11y` (NUT-18) and `nut-19-qa-age-gate` (NUT-19) WebKit 30 s load timeouts |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (timing margin of an existing spec; no product defect) |
| Status | New |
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

## Suspected Area
The loop tests have no margin: one test loads 27 pages. Fix: split the loop per path (one test per page and theme) or `test.setTimeout(120_000)` for the two describes; keep the assertions unchanged.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer or qa-engineer (NUT-15 QA files) | | |
| Verified | qa-engineer | | |
