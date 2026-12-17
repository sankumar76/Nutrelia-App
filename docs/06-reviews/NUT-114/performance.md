# Review Report — NUT-114 (STORY-01.11, CI e2e sharding, PRF-02) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...feat/NUT-114-ci-e2e-sharding` (PR #98; worktree `wt-s2-dev2`) |
| Commit reviewed | `30c8403` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker, Critical or Major; one Minor, three Info) |

## Summary
The change turns the e2e job into a `browser × shard` matrix (Chromium 2, WebKit 3, Firefox 4 on a push; Chromium 2 on a PR),
passes the shard through `E2E_SHARD`, and names the failure report per shard. It drops no test, engine, viewport or timeout.
The measured Chromium result is a drop of the slowest job from 8m09s to 5m59s (Green). Shard test counts match the
unsharded baseline exactly (AC-2 for Chromium). WebKit and Firefox are not run on a PR, so their figures below are
**projections** from the baseline run, not measurements. All three engines project Green at the end of Sprint 2, but Firefox
only by a thin margin (about 0.9 min below Warn), and the two Chromium shards are visibly unbalanced (4m35s against 3m02s of
test time). Merge it: until it merges, every e2e story gate is under the Act stop-the-line rule (§9.2).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...HEAD` | `ci.yml` plus 5 CI-shape tests. `playwright.config.ts`, `timeout-minutes: 20`, `fail-fast: false`, `retries`, `workers`, cache key, `vercel-build` step and Postgres service untouched (AC-4 holds on the diff). |
| Budget rule read | architecture §9.2 "CI time budget" (v1.0.13) | Green ≤ 12 min, Warn > 12, Act > 14, Kill 20; standing authority, floor 3 min, ceiling 5 shards / 12 jobs. |
| PR run timings | `gh run view 49613298144 --json jobs` | Chromium 1/2 5m59s (test step 4m35s); 2/2 4m16s (3m02s); `quality` 2m50s; whole run 8m54s. |
| Baseline run timings | `gh run view 49495335035 --json jobs` | Chromium 8m09s (step 6m55s), WebKit 11m11s (9m50s), Firefox 16m17s (15m01s). |
| Shard counts | `gh run view --job … --log` (both Chromium shards) | 1/2: 613 passed, 1 skipped (614). 2/2: 613 passed, 10 skipped (623). Sum 1,226 passed + 11 skipped = 1,237 planned, 0 failed. Equals baseline. |
| Per-spec cost per shard | `gh run view --job … --log`, summed per-test durations (read only, piped to stdout) | Shard 1: 504 s over 608 tests (0.83 s each). Shard 2: 339 s over 609 tests (0.56 s each). |
| Playwright shard algorithm | installed `playwright` 1.65.2 (`lib/runner`, `lib/cli/testActions.js`) and docs | Contiguous ranges of test groups by active-test count; `PWTEST_SHARD_WEIGHTS` is read by the CLI. |
| Repo visibility | `gh repo view` | PUBLIC, so Actions minutes are free. |

Not run, by constraint: build, e2e, any server. WebKit and Firefox shard times do not exist yet (push-only matrix).

## Per-engine budget table (§9.2 "Who checks")

Model (every input measured in the two runs above; labelled estimate where noted):
slowest job = O + g · f · c · N / n, where O = 85 s fixed job overhead (measured 74–84 s sharded, 74–81 s unsharded),
f = 1.10 shard fan-out cost (Chromium shard test steps sum to 457 s against 415 s unsharded), g = 1.20 imbalance (slowest
shard step 275 s over the 228 s mean), c = unsharded seconds per executed test, N = executed tests, n = shards.
End of Sprint 2 assumes +1,000 executed tests per engine (architecture forecast: about 10 stories × 100 tests; worst case,
because T2 moves engine-agnostic tests to Chromium only). Executed = passed in the baseline run.

| Engine | Shards | Baseline job (unsharded) | Slowest job now | Slowest job, end of Sprint 2 (imbalance as measured / evenly balanced) | Architecture forecast | Band at end of S2 | Headroom to Warn (12 min) | Tests added before Warn (≈ stories at 100) |
|--------|--------|--------------------------|-----------------|------|------|------|------|------|
| Chromium | 2 | 8m09s | **5m59s, measured** (1/2: 5m59s, 2/2: 4m16s) | 9.7 min / 8.3 min (estimate) | 7.5 min | Green | 2.3 min | about +1,600 (16) |
| WebKit | 3 | 11m11s | about 5.8 min (estimate, not measured) | 10.0 min / 8.5 min (estimate) | 7.5 min | Green | 2.0 min | about +1,480 (15) |
| Firefox | 4 | 16m17s | about 6.4 min (estimate, not measured) | 11.1 min / 9.4 min (estimate) | 8.5 min | **Green, closest to Warn** | 0.9 min | about +1,200 (12) |

Other budget lines:
- PR feedback target (`quality` plus slowest Chromium e2e ≤ 15 min): now 2m50s + 5m59s = 8m49s (whole run 8m54s), against about 11m50s unsharded.
  End of S2 estimate: about 3–4 min + 9.7 min = 13–14 min, so under 15 with 1–2 min to spare.
- AC-3 (first green master push run, every e2e job ≤ 12 min): expected to pass with about 5 min to spare. It would take a
  slowest shard step of about 635 s (2.1 times the mean, against 1.2 measured) to fail it.
- Tripwire for the first master push run: if any engine's slowest job is above 8 min, the model is wrong (most likely
  imbalance on that engine, see PRF-01) and the shard map should be reviewed before Sprint 2 stories add tests.
- Sensitivity: the Firefox end-of-S2 figure moves by about 1.1 min for every 0.1 of imbalance factor and about 0.4 min for every 100 extra executed tests per story across the sprint.

## NFR impact
| NFR / risk | Risk | Findings |
|------------|------|----------|
| NFR-07 (three engines on every push to master, held to the §9.2 budget) | Held: all three engines project Green at the end of Sprint 2; Firefox has the least headroom. No engine, test or run frequency dropped. | PRF-01, PRF-02 |
| RISK-014 / GitHub #88 / NUT-16 PRF-02 / NUT-112 PRF-01 (CI time budget) | Answered for the Chromium job by measurement; WebKit and Firefox by projection until the first master push run. | PRF-01, PRF-02, PRF-04 |
| PR feedback target (≤ 15 min) | Met now (8m49s); 1–2 min margin at end of S2. | none |
| CI cost (Actions minutes, RISK-014 minutes row) | Not binding while the repo is public. | PRF-03 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `.github/workflows/ci.yml:99` (matrix `include`), `playwright.config.ts` `fullyParallel` | §9.2 T1, NFR-07 | Shards are balanced by test **count**, not by time. Playwright cuts contiguous ranges of the sorted test list, so the heavy specs sit together. Chromium 1/2 holds `nut-16-qa-axe` (68 s), `nut-15-qa-keyboard-a11y`, `nut-14-qa-focus-motion`, `nut-14-qa-toast`, `a11y`: 0.83 s per test. Chromium 2/2 holds the 172-test `nut-16-qa-matrix` at 0.42 s per test: 0.56 s per test. Active test counts are equal (613 each), yet the test steps are 4m35s and 3m02s (1.5 times). | The slowest job, not the mean, sets the band. The imbalance costs about 45 s on today's slowest Chromium job and, extrapolated, about 1.4 min on Firefox at the end of S2, which is most of Firefox's 0.9 min headroom to Warn. It is not a defect: the budget holds. | No change before merge. Keep the §9.2 standing authority (raise the engine's shard count by one when its slowest job reaches Warn). QA records per-shard step times in `sprint-02-regression.md` so the imbalance is visible per engine. If one engine is persistently skewed, options for the architect to rule on: `PWTEST_SHARD_WEIGHTS` (read by the Playwright 1.65.2 CLI; per-engine static weights that drift as tests grow, so only worth it if a shard bump is not enough) or splitting the heaviest spec files so contiguous ranges mix cost. Do not use fewer shards to rebalance. |
| PRF-02 | Info | `.github/workflows/ci.yml:99` | AC-3, AC-1 | The seven WebKit and Firefox jobs cannot run on a PR (matrix is push-only), so the shard counts, the `E2E_SHARD` plumbing for those engines and the per-engine times have only the YAML shape tests and the Chromium run behind them. First live proof is the first master push run after merge. | A mis-set shard (for example `3/3` missing) would be caught by `ci-browsers.test.ts` (1..n, no duplicates), but a slow or red WebKit or Firefox job would only show after merge. Risk is low: the same step and env are proven on Chromium. | Orchestrator reads `gh run view` on the first master push run (AC-3) and records the nine job times, the three engine totals (passed + skipped must equal 1,226 / 1,030 / 1,061 passed and 1,237 planned) and the band against the tripwire above. |
| PRF-03 | Info | `.github/workflows/ci.yml:84-90` | RISK-014 (minutes row) | Every shard repeats the fixed work: `npm ci` plus `vercel-build` take 28–38 s, and fixed overhead is about 85 s per job. Total job time per master push rises from about 35.6 min to about 47.5 min (estimate, +11.9 min, +33%); a PR rises from 8.2 to 10.3 min (+2.1 min, measured). The story note says about +8 billed minutes; the estimate here is higher because of per-job overhead on 9 jobs. | None while the repo is public (standard runners free). If it goes private, a master push costs about 12–16 billed minutes more (each job is rounded up to a whole minute). | No action. Revisit only if the repo goes private. Do not share a build between shards now (more moving parts than the saving is worth). |
| PRF-04 | Info | architecture §9.2 T1 "Floor" (owner: solution-architect) | §9.2 floor rule | The floor says to lower an engine's shard count when "a shard's test step falls under 3 min". Chromium shard 2/2 ran 3m02s, right on that line, while its sibling ran 4m35s. Read literally, a quicker-than-3-min shard 2 on a later run would license cutting Chromium to one shard, which would put the single job back at about 8 min now and about 12 min at the end of S2 (Warn). | Wording gap, not a code fault; a developer following the floor to the letter could undo this change for Chromium. | solution-architect: say that the floor applies to the **slowest** shard of an engine (or to the mean), not to any single shard. Until then, reviewers read the floor that way. Issue for another role; no change to this PR. |

## Previous Findings (re-review only)
Not applicable (round 1). NUT-16 PRF-02 and NUT-112 PRF-01 are answered by this report and §9.2; both stay open to the master push run in PRF-02 above.

## Acceptance criteria seen from the performance side
| AC | Result |
|----|--------|
| AC-1 (2 Chromium jobs on a PR; 9 jobs on a push) | PR: 2 jobs seen in run 49613298144. Push: 9 `include` entries, checked by `ci-browsers.test.ts` (shards 1..n, no duplicates). Live proof after merge (PRF-02). |
| AC-2 (shard sums equal the unsharded total) | Chromium: 613 + 613 = 1,226 passed, 1 + 10 = 11 skipped, 1,237 planned, 0 failed. Matches baseline. WebKit and Firefox after merge. |
| AC-3 (first master push run, each e2e job ≤ 12 min) | Not yet testable; expected to pass (see table). |
| AC-4 (settings unchanged, `playwright.config.ts` not touched) | Holds on the diff. |
| AC-5 (unique failure artifact, on failure only) | `playwright-report-<browser>-<shard>`, `if: failure()` kept. Holds. |

## Issues for other roles
- solution-architect: PRF-04 (floor wording). Also the forecast in §9.2 (7.5 / 7.5 / 8.5 min at end of S2) is optimistic against this report's estimate (9.7 / 10.0 / 11.1 min with measured imbalance), because it assumes perfect balance and no shard fan-out cost; the order is the same and all stay Green. Suggest quoting the range when v1.0.14 is next touched.
- qa-engineer: record per-shard step times, counts and the imbalance factor per engine in `sprint-02-regression.md` (already required by §9.2).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-114/performance.md`
- Jira / GitHub updates: Jira NUT-114 hand-off comment (see orchestrator note); no GitHub post (`PR_REVIEW_STYLE = summary`)
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 1 (PRF-01), Info 3 (PRF-02, PRF-03, PRF-04)
- Open questions: none
- Risks raised: none new; RISK-014 stays open until the first master push run confirms WebKit and Firefox (PRF-02)
- Recommended next agent: orchestrator — consolidate the four reviews; after merge read the first master push run (AC-3) against the tripwire
