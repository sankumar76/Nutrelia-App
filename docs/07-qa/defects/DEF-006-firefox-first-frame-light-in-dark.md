# DEF-006: Firefox and CI Chromium, dark system theme: an early animation frame can show the light theme before the theme script runs (intermittent)

| Field | Value |
|-------|-------|
| Story / AC | NUT-14 (STORY-01.04) / AC-4 (theme follows the system, no flash), UX 0.7.2 section 6 "no flash of the wrong theme", NFR-07 (Firefox) |
| Severity | Sev-3 Moderate (intermittent, one frame; reproduced on Firefox locally and once on Chromium in CI on Linux; whether the frame is visible to the eye is not proven) |
| Priority | P2 |
| Type | Product (suspected; the check is a race measurement, see Notes) |
| Jira / GitHub | NUT-79 / #39 |
| Status | Fixed and verified (QA round 3, 2026-12-11, head `c65aa58`) |
| Found by / date | qa-engineer, 2026-12-10 |
| Build / commit | `daa2548` (code of `c50c7ec`) on `feat/NUT-14-design-tokens-components`, production build, `APP_ENV=ci` |
| Environment | Playwright Firefox (1572), Windows 11, Node 24.19.0, `E2E_ALL_BROWSERS=true` |

## Steps to Reproduce
1. `npm run build`, then `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-14-qa-tokens-theme.spec.ts -g "AC4-03 the theme is right" --project=firefox --workers=1 --repeat-each=3`.
2. The case sets the system scheme to dark, delays every `/_next/static/chunks/**` request by 2 s and records, at the first animation frame at which `<body>` exists, the `dark` class on `<html>` and the body background.

## Expected Result
`dark` class present and body background `rgb(11, 18, 32)` at that frame (as in Chromium and WebKit, 3 of 3 runs each).

## Actual Result
Firefox dark: in 3 of 4 runs (twice in the full run, once in a 3-repeat isolated run, one of three passes) the body background is `rgb(246, 248, 251)` (light) at that frame. Light scheme never fails.

## Evidence
`e2e/nut-14-qa-tokens-theme.spec.ts` "AC4-03 the theme is right at the first frame even when every app script is delayed 2 s (dark)", Firefox project. Chromium (local and CI): green. WebKit: green.

## Suspected Area
`src/app/layout.tsx`: next-themes' inline script is the first child **inside `<body>`**, so a frame can be produced after `<body>` exists and the stylesheet is applied but before the script has set `.dark`. Options: a tiny nonce'd inline script in `<head>`, or a `@media (prefers-color-scheme: dark)` default for `--bg` that the `.light`/`.dark` class then overrides.

## Notes
The first-frame hook runs in `requestAnimationFrame`, i.e. just before a paint, so it is a fair proxy for a visible frame, but QA did not capture a screenshot of one. Santhosh's H-02 check on Firefox (dark system theme, hard reload) settles visibility. The case stays strict (never weakened). Until fixed, Firefox runs on `push` to `master` (`E2E_ALL_BROWSERS`, `.github/workflows/ci.yml`) can fail intermittently here.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-11 | `c023f80`: `ThemeInitScript` (nonce'd inline script) is the first child of `<head>` in `src/app/layout.tsx`; storage key shared through `theme-constants.ts`; no CSP relaxation |
| Verified | qa-engineer | 2026-12-11 | AC4-03 dark, `--repeat-each=10 --workers=1`: Firefox 10 of 10, Chromium 10 of 10. Full run, all three browsers: AC4-03 dark and light pass in Chromium, Firefox and WebKit, and the sensitivity case (the stripped page is wrong in dark) still passes, so the test can see the defect. Before the fix: 3 of 4 Firefox runs red |

## Update 2026-12-10: also seen on Chromium in CI
CI run 48715651074 (head `2ac7130`, `ubuntu-latest`, Chromium): "AC4-03 ... (dark)" failed on the first attempt (`rgb(246, 248, 251)` at the first frame) and passed on the retry, so the job reported it as flaky. The race is therefore not Firefox-only; it shows when the runner is slower. Priority raised to P2 because it decides whether the AC-4 "no flash" promise holds on a loaded phone.
