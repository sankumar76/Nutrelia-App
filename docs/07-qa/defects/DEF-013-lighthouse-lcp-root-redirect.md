# DEF-013: Lighthouse mobile LCP for / is 2.3-2.7 s (limit 2.0 s), Diary borderline

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / G-08, G-09, architect OQ-11 (LCP <= 2000 ms) |
| Severity | Sev-3 Moderate |
| Priority | P2 |
| Type | Product (NFR, lab-measured; master to decide) |
| Status | Open, C38: runner figures recorded 2026-12-12 (below); architect section 7 amendment due Thu 17 Dec (Jira NUT-88, GitHub #57) |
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
| Verified | qa-engineer | | |

## Runner measurement (C38, gate-log 2026-12-12)
`NFR` workflow dispatched on `master` at `c979b6c` (NUT-15 merged): run 49001807307, GitHub-hosted `ubuntu-latest`, `@lhci/cli@0.17.0`, mobile defaults, 3 runs per URL, median. All error-level assertions passed. https://github.com/sankumar76/Nutrelia-App/actions/runs/49001807307

| URL | LCP runs (ms) | LCP median | Limit | CLS | Server response (simulated) |
|-----|---------------|-----------|-------|-----|-----------------------------|
| `/diary/2026-11-18` (the NFR-01 target) | 1348 / 1321 / 1341 | **1341 ms** (margin 659 ms) | 2000 | 0 | 563 ms (limit 600, margin 37 ms) |
| `/` (redirects to `/diary/<today>`) | 2124 / 1955 / 1907 | **1955 ms** (margin 45 ms) | 2000 | 0 | 563 ms |

Result: the Diary has no NFR-01 miss, so no Sev-2 is raised and the next story merge is not blocked. `/` passes on the runner, but with only 45 ms of margin, so the architect's section 7 decision (option ii: `/` at warn level with an entry-point budget; master's threshold for option i is `/` above about 3 s) stands as the open item. Server response sits 37 ms under the limit, and is a simulated figure that was identical in all six runs. Lighthouse warns on `/` that the page redirected (expected).
