# Review Report — NUT-259 (DEF-047, C128) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master` (`fc49def`) `...test/NUT-259-g02-prefetch-quiet` (PR #175) |
| Commit reviewed | `4cd934e` (`da95e23` + merge of `master`) |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE** |

## Summary
The change makes one existing test, G-02, slower: 16 page visits per engine, each followed by a quiet wait of at least 500 ms. That is at least 8 s and, in the normal case, about 7 to 16 s more per engine run, on one shard per engine. The 90 s test limit and the 20 minute job limit keep wide headroom. No product code changes, no test is added or removed, and the shard allocation does not move. Nothing needs to change.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Scope | `git diff origin/master...4cd934e` | 1 spec file, +6 / −0; no `src/`, config or workflow change |
| Helper cost | `e2e/support/app-ready.ts:15-20, 57-71` | 500 ms window, 5 s cap, 50 ms poll; counts request starts only, so an open request cannot block it |
| PR CI on the head | `gh run view 53073116059` (jobs and log) | 4/4 green; G-02 Chromium 10.8 s; `e2e (chromium 1/2)` 355 s, `2/2` 372 s |
| Baseline, `master` push runs | logs of 53071528746 (`fc49def`) and 53026915804 (`c0fabac`) | G-02 Chromium 3.8 / 4.0 s, Firefox 4.7 / 4.6 s, WebKit first attempt failed and the retry passed (3.9 / 3.4 s) |
| Local timing after the fix | QA, PR #175 body (not re-run) | WebKit ×20: 22.0 / 22.6 / 26.4 s (min / median / max), about 7 s before; one run per engine: Chromium 17.0 s, Firefox 22.5 s, WebKit 22.1 s |
| Pollers in the app | `grep -rnE "setInterval\|EventSource\|WebSocket\|refetchInterval\|router\.refresh" src` | no match |
| Tests, e2e, build | not run (read-only brief) | CI and QA evidence used |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:159-164` | Architecture §9.2 CI time budget; 90 s limit from `test.slow()` (`:27-29`) | G-02 now costs about 3 to 4 times as much (CI Chromium 3.8 s to 10.8 s; local WebKit about 7 s to 22.6 s). CI WebKit and Firefox times after the fix are not measured yet, because PR runs are Chromium only. | Green: see the bounds and tables below. The headroom relies on the describe-level `test.slow()`: the test does not fit the 30 s default (QA test report `203287b`: 27 to 33 s on Firefox and WebKit on a base without #165, with 3 of 9 mutant runs timing out at 30 s). | No change. Read G-02 by name, with its duration, on the first `master` push run (`webkit 2/3` and `firefox 2/4` on the current split). |
| PRF-02 | Info | `e2e/support/app-ready.ts:57-71` | Cost of the wait | A slightly cheaper wait is possible: track same-origin `?_rsc=` requests until each finishes or fails, then settle for about 100 to 150 ms. It would still need a settle, because the second prefetch step starts when the first answers, so it is not strictly deterministic either. | Saves at most about 6 s per engine run, about 18 s per push run (estimate). | Not recommended. Reusing the shared helper is the better trade. If DEF-047 returns, the in-flight tracking is justified for reliability (quality QLT-01), not for speed. |

## Cost bounds (per G-02 execution, 4 widths × 4 paths = 16 visits)
| Case | Waiting time | Basis |
|------|--------------|-------|
| Floor | 16 × 0.5 s = **8.0 s** (up to 0.8 s more from the 50 ms poll) | the window starts at the call (`app-ready.ts:58`) |
| Observed, CI Chromium | **+7.0 s** | 3.8 s to 10.8 s; two different runners, so the difference carries runner variance |
| Observed, local WebKit | **about +15.6 s**, about 1 s per visit | 7 s to 22.6 s median; the part above the floor was not profiled |
| Estimate, CI WebKit and Firefox | about 12 to 20 s per test in total | baseline 3.4 to 4.7 s plus the floor, up to the local WebKit increase |
| Ceiling | 16 × 5 s = **80 s** (up to 0.8 s more) | every visit reaching the cap |

- **Per run:** 1 execution on a PR (Chromium), 3 on a `master` push. Measured +7 s runner time on a PR; estimate +25 to +50 s on a push. Job wall time grows by at most the added test time on the one shard that holds G-02 (about half to all of it with 2 workers).
- **Worst case:** the ceiling needs a new request at least every 500 ms on all 16 pages. With 3 to 7 s of navigation the total would be about 84 to 88 s, just inside 90 s and over it on a loaded runner. No page in the app polls, and the longest measured runs were about 33 s (QA test report, before #165 was merged in). The failure mode is a visible timeout, never a false pass. With the CI retry it would use 180 s of one worker: the slowest affected job (419 s) would reach about 600 s, under the 720 s Warn band and the 1,200 s kill.
- **Headroom against 90 s:** 8.3× on CI Chromium (10.8 s); 3.4× on the slowest local WebKit repeat (26.4 s), about 2.7× on the slowest run reported (33 s).
- **Polling cost:** about 10 timer wake-ups per visit, about 160 per test, in the Playwright worker. A poll makes no call to the browser. One `request` listener is added and removed per visit (`finally` block, no leak). Negligible.
- **Retries saved:** on both `master` runs above, WebKit G-02 failed once and ran again. The fix is meant to remove that extra run.

## Reviewer-specific tables

### NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 and other runtime performance NFRs | None: test-only, no product code | none |
| NFR-07 (browser matrix) | None: same test, engines and run frequency | none |
| Architecture §9.2 CI time budget | Green: every job stays far below 12 min | PRF-01 |

### CI time budget (§9.2), from `master` push run 53071528746
| Engine | Shards | Slowest job | Job holding G-02 | That job after the change (upper estimate) | Band |
|--------|--------|-------------|------------------|--------------------------------------------|------|
| Chromium | 2 | 419 s (1/2) | 1/2, 419 s | about 435 s | Green |
| WebKit | 3 | 429 s (1/3) | 2/3, 353 s | about 370 s | Green |
| Firefox | 4 | 350 s (2/4) | 2/4, 350 s | about 366 s | Green |

- **Shard balance:** unchanged. With `fullyParallel`, Playwright splits by test count, not duration, and no test is added or removed (Chromium 792 + 801). The added seconds are small against the spread between shards. No shard-count change is due.
- **Job timeouts:** e2e 20 min and `quality` / `security` 15 min are unchanged. GitHub #174 (C129, CI `globalTimeout`) is not affected: this PR adds no run-level risk beyond the ceiling above.

## Issues for other roles
- qa-engineer: D-090 asks for G-02 to pass first time "in every WebKit and Firefox shard". G-02 is one test, so it runs in one shard per engine. Read those two lines and record their durations in the sprint regression (PRF-01).
