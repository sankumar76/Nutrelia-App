# DEF-013: Lighthouse mobile LCP for / is 2.3-2.7 s (limit 2.0 s), Diary borderline

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / G-08, G-09, architect OQ-11 (LCP <= 2000 ms) |
| Severity | Sev-3 Moderate |
| Priority | P2 |
| Type | Product (NFR, lab-measured; master to decide) |
| Status | Closed (Jira NUT-88 Done, GitHub #57 closed; C51 signed-in Diary Lighthouse pass, PR #78) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | `9ea6128` |
| Environment | local production build on port 3100, `@lhci/cli@0.17.0`, Chrome 158 headless, loaded developer machine |

## Steps to Reproduce
1. `next start --port 3100` on the production build.
2. `CHROME_PATH=<chrome> npx @lhci/cli@0.17.0 autorun --config=.github/lighthouserc.json` (preset perf, mobile, 3 runs, median).

## Expected Result
Median LCP <= 2000 ms, CLS <= 0.1, server-response-time <= 600 ms for `/` and `/diary/2026-11-18`.

## Actual Result
| URL | LCP runs (ms) | Median | CLS | server-response-time |
|-----|---------------|--------|-----|----------------------|
| `/` (307 to the day) | 2644, 2291, 2743 | 2644 FAIL | 0 | 563 (limit 600) |
| `/diary/2026-11-18` | 1888, 2066, 1825 | 1888 (margin 112) | 0 | 563 |

Lighthouse "redirects" audit about 590 ms for `/`. Four of six runs carried the "slower CPU" warning, but `/` exceeded 2000 ms in every run.

Real Chromium with mobile emulation (`e2e/perf/nut-15-qa-cls-lcp.spec.ts`, median of 5, no network throttle): `/` LCP 984 ms, Diary 852 ms, unknown URL 832 ms, CLS <= 0.0002, TTFB 155-334 ms. Desktop: LCP 124-200 ms.

## OQ-15
Lighthouse refuses the unknown URL (404): `ERRORED_DOCUMENT_REQUEST ... Status code: 404`. It cannot be added to `.github/lighthouserc.json`; the Playwright perf spec covers it.

## Suspected Area
The `/` to `/diary/<today>` redirect (one extra simulated round trip). `.github/workflows/nfr.yml` is dispatch-only, so CI does not catch it. Run it on a GitHub runner for the authoritative figure before deciding.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Decision (accept / fix / re-measure) | master / architect | | |
| Closed | qa-engineer | 2026-12-14 | status file updated in the NUT-16 QA pass: GitHub #57 is closed and Jira NUT-88 is Done; the Lighthouse check of the Diary is the C51 job (PR #78) |
