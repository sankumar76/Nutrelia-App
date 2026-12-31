# Review Report — NUT-255 (with NUT-96) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master (01f4dcf)...fix/NUT-255-NUT-96-heavy-loop-timeouts` (PR #165) |
| Commit reviewed | 4bf4290 |
| Date | 2026-12-24 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change. Passing runs cost the same: the split keeps the same 54 AC10 page loads and `test.slow()` does not
lengthen a passing test. Workers, retries, shards and config are unchanged. The one real cost is on the failure
path, where hung tests now hold a worker three times as long.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff 01f4dcf...4bf4290` | 5 e2e specs, +33 / -4; no `src/`, config or workflow change |
| Test count (list only, nothing run) | `npx playwright test <5 specs> --list`, all engines | 291 tests, matching the PR body (280 passed + 11 skipped) |
| Whole suite count (list only) | `npx playwright test --list` | 1,509 per engine, 4,527 for 3 engines |
| CI timings | `gh run view 51319540024`, `gh pr checks 165` | see the table below |
| Playwright config | `playwright.config.ts` | no `globalTimeout`, `maxFailures` or `navigationTimeout`; CI `retries: 1` |
| Build, e2e | not run (brief); run timings are taken from the PR body, not re-measured | |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `e2e/nut-19-qa-age-gate.spec.ts:31-33` (also `e2e/nut-15-qa-banner-cookie.spec.ts:199-201`, `e2e/nut-15-qa-no-sideways-scroll.spec.ts:26-28`) | Architecture §9.2 CI time budget (20 min kill) | `test.slow()` is set for a whole file and two describes: about 46 tests per engine, 24 of them in the age-gate file. There is no run-level limit to end a broken run early. | Failure path only. A hung test now costs 90 s x 2 attempts = 180 s of one of 2 workers (was 60 s). The slowest job is 7m12s, so about 9 hung slow tests on one shard reach the 20 min kill (about 25 before). If all 24 age-gate tests hang, that adds about 36 min to the job (was 12). A job killed by timeout is not a `failure()`, so the report upload (`.github/workflows/ci.yml`, `if: failure()`) is likely skipped and the diagnosis is lost (estimate, not reproduced). | Not in this PR. Follow-up chore: set a CI `globalTimeout` in `playwright.config.ts` below the job limit (for example 15 min), so Playwright ends the run itself, writes the report and fails the step. Narrowing the age-gate `slow()` is possible but the PR's reason (the slow cases vary run to run) is sound. |
| PRF-02 | Info | `e2e/nut-18-qa-shell.spec.ts:236`, `e2e/nut-18-login-a11y.spec.ts:148` | DEF-045, DEF-023 | A load-time regression up to about 3x in these flows would no longer fail these specs. | Low: e2e timeouts are not the performance gate (NFR-01 is measured separately). The cause of the 27 to 35 s one-worker WebKit figure against 14.6 s in run 2 is not established. | QA keeps recording the slowest touched tests in the sprint regression; if one passes two thirds of 90 s, open a defect and do not raise the limit again. |

## Effect on CI wall time and worker load
- **Wall time, passing run:** +4 tests per engine (2 tests of 27 loads become 6 of 9 loads). The only new cost is 4
  more browser contexts per engine, about 1 s each (estimate), spread over the shards. The PR body's 12.6 min is a
  local 3-engine run of 5 specs and is not comparable with a CI job.
- **Worker load:** unchanged. Workers stay at the Playwright default (2 per job on CI), so peak concurrency on the app
  server and Postgres is the same. No extra page loads.
- **Balance and retries:** better. The largest indivisible AC10 unit drops from 27 loads to 9, and a retry replays 9
  loads, not 27. Shard boundaries move by a few tests, which is not material.
- **Timeout headroom (PR body, local):** slowest touched test 28.1 s against 90 s (31%), under the two-thirds rule.
- **§9.2 rules:** `test.slow()` carries a written reason at every use (T3). The "do not raise per-test timeouts" rule
  covers budget tactics; here it is the DEF-023 / DEF-045 fix, not a way to absorb job-time growth. `timeout-minutes`,
  `retries`, `workers`, viewports, engines and assertions are unchanged.

## CI time budget (architecture §9.2)
Latest green `master` push run: 51319540024 on `01f4dcf`.

| Engine | Shards | Slowest job on `master` | Projected after this PR | Band (Green up to 12 min) |
|--------|--------|-------------------------|-------------------------|---------------------------|
| Chromium | 2 | 6m04s | about 6m06s | Green |
| WebKit | 3 | 7m12s | about 7m14s | Green |
| Firefox | 4 | 4m57s | about 4m59s | Green |

The PR's own Chromium jobs ran 6m33s and 5m38s (Green).

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, search latency) | None: no product code change | PRF-02 |
| NFR-05, NFR-06, NFR-07 (verification cost) | None: same assertions, widths and engines | none |
| CI time budget (architecture §9.2, RISK-014) | Low on passing runs; failure path slower | PRF-01 |

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-255/performance.md`
- Jira / GitHub updates: comment on NUT-255; no PR comment (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate; PRF-01 is a follow-up chore, not a blocker
