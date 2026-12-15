# DEF-025: master push run is red: `e2e (firefox)` and `e2e (webkit)` fail in global setup because it always launches Chromium, which the per-browser matrix does not install

| Field | Value |
|-------|-------|
| Story / AC | NUT-16 (STORY-01.06), M4 of D-035 / D-022. Root cause is an interaction: the per-browser CI matrix comes from NUT-16; `e2e/global-setup.ts` comes from NUT-17 (`8ff71a3`) |
| Severity | Sev-2 Major (master CI red; two of three engines cannot run a single test; no change to application behaviour) |
| Priority | P1 (D-022: no further merge until fixed forward) |
| Type | Test / CI (test harness and workflow; no product defect) |
| Status | Closed (verified 2026-12-15 on master push run 49495335035, commit `e3c4df7`: all five jobs green; `e2e (firefox)` and `e2e (webkit)` run in full) |
| Tracking | Jira NUT-112, GitHub issue #89 |
| Found by / date | qa-engineer, 2026-12-15 (reported by the orchestrator from the M4 run) |
| Build / commit | `0879e4b` on `master` |
| Environment | GitHub Actions, `ubuntu`, push to `master`, run 49478333992 (jobs `e2e (firefox)` 152319916255, `e2e (webkit)` 152319916198) |

## Steps to Reproduce
1. Push to `master` (all three e2e matrix jobs run; PR runs use Chromium only).
2. In the `e2e (firefox)` or `e2e (webkit)` job, step "Run npm run test:e2e", read the first error.
3. Local equivalent: `E2E_BROWSER=firefox npm run test:e2e` on a machine where only Firefox is installed (`npx playwright install firefox`, no Chromium).

## Expected Result
Each matrix job runs its own engine. Global setup (register one throwaway user, save the session cookie) works with the browser that job installed.

## Actual Result
Both jobs stop before any test runs:

```
Error: browserType.launch: Executable doesn't exist at
  /home/runner/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell
    at globalSetup (e2e/global-setup.ts:18:34)
```

`e2e/global-setup.ts:18` is `const browser = await chromium.launch();` and takes no account of `E2E_BROWSER`. The "Install Playwright browsers" step in `.github/workflows/ci.yml` (lines 151 to 159) installs only `$E2E_BROWSER`. `e2e (chromium)`, `quality` and `security` are green.

## Evidence
- `gh run view 49478333992 --log-failed`: identical error in both jobs (06:30:39 and 06:31:18 UTC).
- Why nothing caught it earlier: PR CI runs Chromium only, where the Chromium launch succeeds; local runs have all three browsers installed.
- Test-plan section 10 ("three engines, no retries") and D-035 M4 exist to catch exactly this class of gap (RISK-018).

## Suspected Area
`e2e/global-setup.ts:18` (launch the browser named by `E2E_BROWSER`, or install Chromium in every matrix job, or register through `request` / `APIRequestContext` and no browser). Whichever is chosen must keep the single registration through the real form (NUT-17 intent) and the session cookie shared by all projects. Fix-forward branch: `fix/NUT-16-global-setup-browser` (developer).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | `7c62468` on `fix/NUT-112-global-setup-browser` (PR #90); unit test `tests/e2e-harness/global-setup-browser.test.ts` |
| Checked by QA | qa-engineer | 2026-12-15 | `docs/07-qa/NUT-112-test-report.md`: unit test 8 of 8, fix read and accepted; own WebKit-only run passes the launch but hits the 5 s URL wait in `registerThroughForm` on a loaded machine (O-1) |
| Verified on CI (global-setup cause) | qa-engineer | 2026-12-15 | master push run 49486025082 on `b4a02aa` (attempts 1 and 2): the `e2e (firefox)` and `e2e (webkit)` jobs now start and run their tests, with no `browserType.launch: Executable doesn't exist` error; `e2e (firefox)`, `e2e (chromium)`, `quality` and `security` are green |
| Closed | qa-engineer | 2026-12-15 | Master push run 49495335035 on `e3c4df7` (first run after DEF-026). `e2e (firefox)` 1,061 passed, 176 skipped, 0 failed; `e2e (webkit)` 1,030 passed, 207 skipped, 0 failed; `e2e (chromium)` 1,226 passed, 11 skipped, 0 failed; `quality` and `security` success. Both non-Chromium jobs ran their tests, so the global-setup cause is verified fixed and D-035 M4 is met |
