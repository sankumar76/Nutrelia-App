# C35 / PR #44 — consolidated review (round 1)

| Item | Value |
|------|-------|
| PR | #44 (`fix/NUT-14-c35-e2e-networkidle`), test-only, closes #42 |
| Reviewed head | ee13f16 (QA verification commit 50be222 adds docs only) |
| Verdicts | security **REQUEST CHANGES**, quality **REQUEST CHANGES**, standards AWC, performance AWC |
| QA | ACCEPT on flake measurement (Firefox 165/165, WebKit 165/165, all-browser 697/0 failed); does not cover the window-shortening found by review |
| Rule | C35 / D-023: no assertion weakened. A shorter observation window counts as weakening |

## A. Must fix

| # | Finding | File:line | Fix |
|---|---------|-----------|-----|
| A1 | SEC-01 + QLT-01 (Major, same root) | `e2e/support/app-ready.ts:14-23`; call sites `e2e/nut-11-ac8-headers-extended.spec.ts:166, 252`, `e2e/security-headers.spec.ts:45` | The ready wait ends when React *starts* hydrating, before effects and `afterInteractive` scripts run, so AC8-13 (no third-party requests), AC8-09 and both "no CSP violations" checks observe a shorter window than with `networkidle`. Wait until hydration has *finished* (see quality.md snippet), then, for the absence checks, a settle window: no new request started for 500 ms, capped at 5 s, not failing at the cap (see security.md helper). Every assertion stays identical. |

## B. Same pass (Minor, cheap)

| # | Finding | Fix |
|---|---------|-----|
| B1 | SEC-02 | Covered by A1 at the two CSP-violation call sites. |
| B2 | QLT-02 | Check the collected violation lists before the readiness wait, so a CSP block on Next.js scripts fails with the directive, not a 30 s timeout. |
| B3 | QLT-03 / SEC-05 | Correct the helper's doc comment (what it waits for; not a "page settled" wait unless the settle step is used). |
| B4 | PRF-01 | Give `waitForFunction` its own timeout (`{ timeout: 10_000 }`). |
| B5 | STD-01, STD-02 | Rename `running()` (e.g. `requireRunningInstance()`); stop shadowing `app`/`database`. |
| B6 | STD-03 | Replace the `window as unknown as …` cast with a `declare global { interface Window }` declaration. |
| B7 | STD-04 | PR body per `.github/pull_request_template.md`. |
| B8 | QA (security proposal) | qa-engineer adds negative control **AC8-13b**: a script request to a reserved `.invalid` host injected about 300 ms after boot, all foreign requests aborted; must be caught by AC8-13. Show it misses or flakes at ee13f16 and passes with A1. |

## C. Info, no action
QLT-04, QLT-05, QLT-06, SEC-03, SEC-04, PRF-02, PRF-03, STD-05 (C35 brief authorised the developer to edit these e2e files), STD-06, STD-07.

## Re-review scope (round 2)
Security and quality on the delta; QA: AC8-13b, Firefox/WebKit repeat-each=5 (retries 0), full all-browser regression. Standards and performance approved; not re-run unless B4–B7 are not done.
