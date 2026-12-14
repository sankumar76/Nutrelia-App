# Review Report — C51 / PR #78 (GitHub #70, NUT-17) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master (6d18ad7)...test/NUT-17-c51-signed-in-lighthouse` |
| Commit reviewed | b73c4fa |
| Date | 2026-12-14 |
| **Verdict** | **REQUEST CHANGES** (one code change, PRF-02; PRF-01 and PRF-03 can close by an architect ruling plus a follow-up issue that master accepts) |

## Summary
Test and CI only: no product code ships, so nothing here can breach an NFR at runtime. The question is whether the new measurement can tell a pass from a miss. For **LCP and CLS of the signed-in Diary the method is sound** and worth having: the job boots like CI e2e, makes the session through the real form, proves it with `curl`, warms the server, and fails any run that does not end on `/diary/...`. Three runs per URL show tight spread (Diary LCP 1,346 / 1,353 / 1,358 ms). For **server response and for `/` it is not**: the Lighthouse server-response figure is a constant 563 ms that cannot move with the server, the signed-in Diary's real server response (the session read that PRF-01 added) is not measured anywhere, and the `/` "estimate" cannot fail on its own. QA disclosed the first and third honestly; the second is a gap in what C51 set out to deliver.

I downloaded the run's artifact (49293152104, `lighthouse-reports`, read-only) and checked the figures below against the raw reports, not only QA's summary.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 3 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read in full | `git diff 6d18ad7..b73c4fa` (workflow, both LHCI configs, `scripts/nfr-lighthouse.ts`, e2e session, test plan §14) | done |
| Throttling facts | Context7 `/googlechrome/lighthouse` (`core/config/perf-config.js`, `docs/throttling.md`) and `/googlechrome/lighthouse-ci` (`collect.settings`, `puppeteerScript`) | `--preset=perf` sets `throttlingMethod: 'devtools'`; devtools mobile = 562.5 ms HTTP latency, 1,474.56 Kbps down, 4x CPU |
| Raw reports of run 49293152104 | `gh run download` to scratch, parsed `configSettings`, `audits`, `network-requests` of all 9 LHRs | `throttlingMethod: devtools`, `requestLatencyMs: 562.5`, `server-response-time` = 563 in 9 of 9 reports |
| nfr.yml step timings | `gh run view 49293152104 --json jobs` | 3 m 44 s wall; Lighthouse 2 m 19 s of it |
| PR CI timings | `gh run view 49294698638`, `gh run list` | 9 m 15 s wall (quality 3 m 22 s, e2e 5 m 29 s), against 10 m 21 s for the NUT-16 PR run 49290692224 |
| Local build, Lighthouse, tests | not run (reviewer constraint) | n/a |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Major | `.github/lighthouserc.json:6,18`, `.github/lighthouserc.signed-in.json:6`, `scripts/nfr-lighthouse.ts:123-127` | PRF-04 (server response ≤ 600 ms), §7 "nfr.yml Lighthouse assertions", RISK-019 | `preset: "perf"` applies **devtools** throttling (Lighthouse `perf-config.js`; confirmed in the LHRs: `requestLatencyMs 562.5`). Every request carries 562.5 ms of emulated latency, and the `server-response-time` audit reports 563 ms in 9 of 9 reports (login, register, Diary), while the unthrottled probe on the same server reads 8 to 12 ms. The figure is pinned to the emulation floor and does not follow the server. Pre-existing since NUT-15 (the preset is in the base config), surfaced now. §7 says "simulated"; the runs are not. | The error-level PRF-04 assertion has 37 ms of headroom and no resolution: a server that slows by 30 ms (for example an extra query on the session path) still reads 563 and passes, and a loaded runner can fail it with no product change. RISK-019's trigger "server response above 570 ms" sits 7 ms above the floor, so it cannot mean what it says. The NFR-01 text ("1.6 Mbps, 150 ms RTT") also matches simulated throttling, not 562.5 ms per request. | Architect to rule (QA asked the same). Cheapest sound option: drop `preset` and set `"throttlingMethod": "simulate"` explicitly in both configs (Lighthouse's default; server response then comes from the observed trace, so the 600 ms budget has a meaning) and re-baseline LCP once. Also gate the unthrottled probe per PRF-02 and PRF-04 so a regression shows in either method. Whichever is chosen, fix the §7 wording and record the baseline. If devtools is kept, assert Lighthouse server response at 600 + 562.5 ms and say so. |
| PRF-02 | Major | `.github/workflows/nfr.yml:140-147`, `scripts/nfr-lighthouse.ts:471,482` | §7 v1.0.9 item 5 ("signed-in server response now includes one indexed session read, about 10 to 40 ms warm"), PRF-01 (NUT-17) | The one quantity NUT-17 PRF-01 added to the Diary (the session read) is not measured unthrottled. `probe` runs only for the 404 and `/login`. The `entry` step times `/` with the cookie (12 ms) but passes on any value. The Diary itself is seen only through the saturated Lighthouse figure (PRF-01). | A slow or missing index on the session lookup, or a second read added to `requireUser()`, would pass this job unseen, and C51's stated purpose (not silently losing the signed-in Diary) is met for the page URL but not for its server cost. | Add `probe "$BASE_URL$DIARY_PATH" 200` with the session header (the `probe` function already takes headers; add a cookie-file argument to the CLI command) and gate it (budget per PRF-04). Report `Diary minus /login` as the session-read cost. About 10 lines plus one unit test. |
| PRF-03 | Major | `scripts/nfr-lighthouse.ts:335,372-374`, `docs/07-qa/test-plan.md` §14 deviation 2 | §7 item 5 and D-024 (3): `/` at warn level, ≤ 2,600 ms; option (i) trigger "`/` above about 3,000 ms" | The `/` figure is an estimate (Diary median LCP + Diary median server response) and is circular. With Diary server response at 563 ms it warns only when Diary LCP is above about 2,037 ms, and the error-level Diary assertion already fails above 2,000 ms. So the `/` check adds no information. It also cannot reach the 3,000 ms trigger while the Diary passes (maximum about 2,563 ms). The "PASS 1,916 ms" row is therefore not evidence about `/`. The estimator is also tied to devtools throttling: under simulated throttling (PRF-01) the Diary server response is about 10 ms, so the estimate would drop by about 550 ms and understate the hop. | D-024 (3) effectively resolves to "option (ii) forever" by construction. The real cost of `/` (one more request plus one function invocation, plus a cold start on the hosted preview) is not observed. Cross-dependency: fixing PRF-01 breaks the estimator. | Choose with the architect: (a) keep as an informational line only, computed as Diary LCP + `requestLatencyMs` read from the LHR + observed hop ms, with "cannot fail independently" stated; (b) measure `/` for real with the Playwright already installed in the job (`context.addCookies`, CDP `Network.emulateNetworkConditions` and CPU rate 4, LCP from a `PerformanceObserver`, 3 to 5 runs; ~30 lines, unverified here); (c) take D-024 option (i) (serve the Diary at `/`) and drop the question. Rejecting `puppeteerScript` (needs `puppeteer` installed, per the LHCI docs) was reasonable. Whichever is chosen, the S2 review package should keep a hosted `/` check by Santhosh, as for the 404. |
| PRF-04 | Minor | `scripts/nfr-lighthouse.ts:444,471,482` | PRF-04 | The probe budget is 600 ms for an unthrottled localhost request that reads 8 to 12 ms (50 to 75x slack), so a 10x server regression passes. `fetch` in `timeToHeaders` has no abort timeout, so a hung server holds the step until the job's 25-minute limit. | Regression guard that cannot trip; a hang costs up to 25 runner-minutes. | Make the local probe budget a calibrated regression limit (estimate: about 100 ms, roughly 8 to 10x the observed median; keep 600 ms as the hosted budget in §7). Add `signal: AbortSignal.timeout(10_000)` to the fetch. |
| PRF-05 | Minor | `docs/00-governance/risk-register.md` RISK-019 (triggers), `scripts/nfr-lighthouse.ts` summary | RISK-019, NFR-01 | RISK-019 triggers (Diary LCP 1,900 ms; first-load JS 190 KiB) were set from a loaded local machine (Diary LCP 1,888 ms). The runner reads 1,353 ms, 28% lower, with per-run spread of about 12 to 48 ms (Diary 1,346 to 1,358; login 1,338 to 1,367; register 1,367 to 1,415). The summary prints medians only. | Drift of about 550 ms (40%) goes unnoticed on the runner before the 1,900 trigger, which is the exact failure RISK-019 describes ("LCP drifts past 2.0 s unnoticed between dispatches"). | Record the runner baseline (1,353 ms) in the test plan, add a baseline-relative warn (for example above 1.2x the last recorded median, about 1,620 ms; estimate, spread is under 4%), and print min/max next to each median. Re-derive the 570 ms server-response trigger after PRF-01. |
| PRF-06 | Minor | `e2e/nfr/session.ts:16`, `nfr.yml:46` | NFR-01 ("warm database") | The measured Diary is empty: a freshly registered user, a past date (2026-11-18), no rows. That is correct today (no logging yet), but from the first S2 logging story the same harness would measure an empty page while users see meals. | NFR-01 would be measured on the cheapest possible Diary and RISK-019 would not see data-driven growth. | Add to the DoR of the first S2 Diary story: the session step seeds a representative day (PRD volume per day, not yet a stated number) for the nfr user, and the URL date is that day. Owner qa-engineer. If the PRD has no per-day volume, that is a gap for product-manager. |
| PRF-07 | Info | LHR `network-requests`, Diary run | NFR-01, RISK-019 | Diary critical path on the runner is two serial waves: HTML 0 to 617 ms, then CSS 629 to 1,277 ms; LCP 1,353 ms. The 2,000 ms budget leaves about 650 ms, which is **one** more serial request at 562.5 ms. JS requested in the run: 10 chunks, 187,303 B on the wire = 182.9 KiB (may include chunks of prefetched routes; compare with the `next build` first-load figure). | A new render-blocking resource or a client-side data fetch before first paint would breach NFR-01 in this lab. 7 KiB under the 190 KiB RISK-019 trigger, and the Undo toaster alone is about 10 KiB. | Developer and QA: keep new Diary code off the critical path (server-rendered, deferred JS). Expect the 190 KiB trigger to fire at the first S2 Diary story. |
| PRF-08 | Info | LHR `network-requests` (outside the diff) | NFR-12, §7 rendering trade-off | One Diary view makes 3 extra dynamic server requests besides the document: `/favicon.ico` (404, so a function call per view because every route is dynamic) and two RSC prefetches (`/more`, `/diary/<today>`). | About 4 invocations per view instead of 1, against the NFR-12 estimate (about 10 min of Active CPU per month at 50 DAU), which may assume one. Small, but a hot path. | Developer: serve a static icon from `public/` or `app/icon` so the favicon is a static asset. Architect: confirm whether the NFR-12 estimate counts prefetches. |
| PRF-09 | Info | `.github/workflows/nfr.yml:52,162-163` | RISK-014 | CI cost: `nfr.yml` is `workflow_dispatch` only, 3 m 44 s wall (about 1 m boot and build, 2 m 19 s Lighthouse, about 20 s Chromium install). At about one dispatch per sprint plus Diary-story gates that is under 1% of 2,000 min per dispatch (4 / 2,000 = 0.2%). The PR's own CI is not slower (9 m 15 s against 10 m 21 s for the NUT-16 PR run); the diff adds one unit-test file and no job. The timeout rises 20 to 25 minutes against a 3.7-minute normal run. | None on RISK-014. A hang burns up to 25 min. | Optional: `timeout-minutes: 10`. With PRF-04's fetch timeout the step cannot hang. |

### Sound parts (no action)
- The session is proven (`curl`: guest 307 to `/login`, session Diary 200, session `/` 307 to `/diary/<date>`) before any timing, so the job cannot silently measure `/login`. The final-URL guard checks every run, and the failed first dispatch (49291402568, `/` ended on `/login`) shows it works.
- The `curl` and probe steps request the Diary and `/login` before Lighthouse, so the first Lighthouse run is not a cold route compile. Cold start remains outside NFR-01 by definition (architecture risk table, "Cold start after 5 min idle").
- Median of 3 with the spread seen above is stable on the runner. Median of 3 is not a p75 (NFR-01 wording); it is a regression guard, as §7 already says.
- Each URL type fails on a missing run, runtime error or missing metric, so a broken run cannot pass as "no data".

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 Diary LCP p75 ≤ 2.0 s | Medium: LCP and CLS measured soundly now; `/` and growth are not | PRF-03, PRF-05, PRF-06, PRF-07 |
| PRF-04 server response ≤ 600 ms | High: no usable signal | PRF-01, PRF-02, PRF-04 |
| NFR-12 function CPU | Low | PRF-08 |
| RISK-019 (drift unnoticed) | Medium: triggers uncalibrated | PRF-01, PRF-05 |
| RISK-014 CI minutes | Low | PRF-09 |

## Issues for other roles
- **solution-architect:** PRF-01 (throttling method and §7 wording "simulated"), PRF-03 (`/` option), PRF-08 (NFR-12 prefetch count).
- **qa-engineer:** PRF-02, PRF-04, PRF-05 code and test-plan changes.
- **product-manager:** PRF-06, if the PRD has no per-day Diary volume.
- **master:** PRF-01 and PRF-03 may be accepted as deviations with owned follow-up issues; PRF-02 should be fixed in this PR (small). Cross-ref reviewer-security: cookie handling (0600 file, masking, redaction) is not assessed here.
