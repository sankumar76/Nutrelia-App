# Review Report — NUT-16 (STORY-01.06) — Performance, round 2 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (delta since round 1 head `574836f`) |
| Base…branch | `4ea7415...ab170da` (PR #71, draft) |
| Commit reviewed | `ab170da` |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** (PRF-01 and PRF-03 fixed; PRF-02 stays open as Minor, routed to the architect) |

## Summary
The developer split the `e2e` job into one job per browser (`ci.yml` matrix, `E2E_BROWSER`, `playwright.config.ts` project
filter) and kept `timeout-minutes: 20` per job. I checked this against real run data, not against the round 1 estimate.
The result is that the 20-minute limit is safe per browser: the projected jobs take about 6.5 min (Chromium) and about
10 min (Firefox, WebKit), so headroom is about 2x. The split was also not optional: the single three-browser job on
`master` is already at 20:32 *without* NUT-16 (run 49335651201), so a 20-minute limit on that job would fail today. The
suite NUT-16 adds is cheaper on CI than I estimated in round 1 (about 0.45 s of test time per test on Chromium, not
0.84 s), but the arithmetic on the unsplit job still ends above 20 minutes, so the finding was right.

| Severity | Open | Closed this round |
|----------|------|-------------------|
| Blocker | 0 | 0 |
| Critical | 0 | 0 |
| Major | 0 | 1 (PRF-01) |
| Minor | 1 (PRF-02) | 1 (PRF-03) |
| Info | 3 (PRF-04, PRF-05, PRF-06 new) | 0 |

## Previous findings
| ID | Round 1 | Status | Evidence |
|----|---------|--------|----------|
| PRF-01 | Major | **Fixed (verified with run data)** | `ci.yml:89-97` matrix `browser` (push: chromium, firefox, webkit; otherwise chromium), `fail-fast: false`, `E2E_BROWSER`, browser cache key per browser, `playwright-report-<browser>`. Numbers below. `tests/e2e-harness/ci-browsers.test.ts` pins the shape. |
| PRF-02 | Minor | **Open, routed** | No CI time budget in architecture §7 v1.0.12, the risk register or the PRD (grepped `CI time`, `RISK-014`; only the Actions-minutes and PR-Chromium-only tactics exist). Row cost is now measured (below), so the budget can be set from data. Owner: solution-architect. No code change in this story. |
| PRF-03 | Minor | **Fixed** | `e2e/a11y.spec.ts:21-22` `test.slow()` with the reason in the comment. Timeout 30 s becomes 90 s for axe tests only; the global timeout is unchanged. |
| PRF-04 | Info | Not done, no action needed | `linksAreTabbable` still opens a probe page per keyboard test (about 0.2 to 0.5 s, 9 tests per row-set per browser). Below noise. |
| PRF-05 | Info | Partly improved | The per-browser job names (`e2e (webkit)`) now show each browser's time in the Actions UI, which makes the trend visible without `gh`. `reportSlowTests` was not added; still optional. |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat 4ea7415...ab170da` | 33 files, no `src/`, no `package.json`; CI change is `ci.yml` and `playwright.config.ts` only |
| `master` push run, real timings | `gh run view 49335651201 --json jobs` and `--log` | Table 1 |
| NUT-16 spec cost on CI | parsed the `list` reporter durations in PR run 49330503138 (Chromium, head `7341bc8`) | 121 tests, 54.9 s summed test time |
| Test counts now | `npx playwright test --list` (list only, no run, no build) | NUT-16 specs: 130 tests per browser; full Chromium project: 948 (818 on `master` + 130) |
| Project settings | `playwright.config.ts` | `fullyParallel`, `retries: 1` on CI, default workers (2 on the 4-vCPU public runner, as the logs show) |
| Repo visibility, branch protection | `gh repo view`, `gh api .../branches/master/protection` | public (Actions minutes are free); `master` not protected (no required check names to break) |
| Head CI run | `gh run view 49361206937` | `quality` and `security` green; `e2e (chromium)` was still running when I wrote this (see "Open check") |
| Test execution by me | none | no builds, no e2e runs |

### Table 1: real numbers, `master` push run 49335651201 (head `4ea7415` = NUT-19, three browsers in one job)
| Item | Value |
|------|-------|
| Job `e2e` | 16:33:31 to 16:54:03 = **20:32** (limit on `master` today: 35 min stopgap) |
| Step `Run npm run test:e2e` | 16:35:10 to 16:53:58 = **18:48**; "2058 passed, 394 skipped, 2 failed (18.8m)"; 2,454 tests = 818 per browser |
| Job overhead before the tests (checkout, `npm ci`, preview build chain, Playwright install, three browsers) | 1:39 |
| Chromium share (tests 1 to 818) | 16:35:13 to 16:39:58 = **4:45** |
| Firefox share (819 to 1636) | 16:39:59 to 16:47:18 = **7:19** |
| WebKit share (1637 to 2454) | 16:47:18 to 16:53:57 = **6:39** |
| Summed test time (list reporter), per project | Chromium 545 s, Firefox 848 s, WebKit 765 s, which is wall time x 2 workers within 5%: the data are consistent |

Earlier `master` pushes, step time, three browsers: NUT-13 10:56 (run 49034022774), NUT-17 17:14 (49154424967), NUT-18 about
20:52 (49248349674: 08:56:47 to 09:17:39), C51 18:50 (49310160887: 14:37:02 to 14:55:52), NUT-19 18:48. The suite grew from
527 to 818 tests per browser in three stories.

### Table 2: what NUT-16 adds (measured on Chromium, estimated on the other two)
| Item | Value | Basis |
|------|-------|-------|
| Tests now | 130 per browser (matrix 47, axe 28, keyboard 25, motion 15, required fields 9, signed-out 6) | `--list` |
| Chromium test time, CI | 121 tests = 54.9 s (matrix 0.30 s, axe 0.70 s, keyboard 0.64 s, motion 0.32 s average); plus 9 required-field tests, estimated 3 s | PR run 49330503138; `required-fields.spec.ts` is new in `ab170da`, so not in that run |
| Added wall time, Chromium | about 29 s | 58 s / 2 workers |
| Added wall time, Firefox | **about 58 to 75 s** | 58 s x 2.0 (the `master` Firefox/Chromium per-test ratio, 1.96) up to x 2.6 (developer's loaded-laptop ratio), / 2 |
| Added wall time, WebKit | **about 55 to 110 s** | x 1.9 (`master` ratio, 1.85) up to x 3.8 (laptop ratio; WebKit axe is the slowest), / 2 |
| Total added serial time if the job were not split | **2.4 to 3.6 min** | sum of the three. Round 1 said 3.4; the upper end agrees |

The developer's local number (2,001 tests, 1.1 h at 2 workers on a loaded laptop) is not usable for CI timing. The same
Chromium specs cost about 2.4 s per test on that laptop and 0.45 s on CI, so the laptop is about 5x slower; 66 min on the
laptop is about 13 to 19 min of CI work, which matches the 18.8 min seen on `master`. I used the CI numbers.

### Is the 20-minute per-browser limit safe? Yes, with about 2x headroom
Projected jobs on `master` after #71 merges (818 + 130 tests per browser; overhead is about 1 min with a warm Playwright
cache, as in the PR run 49330503138: job start 16:09:44, tests start 16:10:38, which is 54 s):

| Job | Test step | Overhead | Job total | vs 20 min |
|-----|-----------|----------|-----------|-----------|
| e2e (chromium) | 285 + 29 = about 314 s (5.2 min) | about 1 min | **about 6.3 min** | 31% |
| e2e (firefox) | 439 + 58 to 75 = 497 to 514 s (8.3 to 8.6 min) | about 1 to 1.7 min | **about 9.5 to 10.3 min** | about 50% |
| e2e (webkit) | 399 + 55 to 110 = 454 to 509 s (7.6 to 8.5 min) | about 1 to 1.7 min | **about 8.6 to 10.2 min** | about 50% |

The first push after merge starts with cold caches for the new per-browser keys (the old key was
`playwright-<os>-<version>-<true|false>`), so add about 1 min to the first run only. Wall time of the whole push pipeline
is `quality` (about 2:45) plus the slowest e2e job, about 13 min, instead of about 23 to 24 min as one job
(20:32 now, plus 2.4 to 3.6 min for NUT-16, plus overhead). Even if every Firefox or WebKit test took twice the estimate,
the job would end at about 19 min; the margin is real but not unlimited (PRF-02).

Billed minutes (relevant only if the repo turns private, RISK-014): 3 jobs x their own overhead is about 26 min per push
against about 21 min as one job (+5 min); pull requests are unchanged (one Chromium job). The repo is public, so no cost today.

## Findings (new or still open)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-02 | Minor (open) | `.github/workflows/ci.yml:89-97`, `e2e/routes.ts:55-91` | RISK-014; NFR-05/06/07 verification | The split makes the wall time per browser, not per suite, but each job still grows by about 0.6 to 0.9 min per story (measured on `master`: Chromium 0.35 s, Firefox 0.54 s, WebKit 0.49 s per test, about 100 tests per story) and by the registry. One more registry row costs 15 tests, about 7.1 s of Chromium test time (3.6 s wall) and an estimated 7 to 14 s wall on Firefox or WebKit. The registry has 6 rows; UX names 31 screens. | Estimate: Firefox job about 10 min now, +3 min for 25 more rows, +0.8 min per story: it reaches 20 min after roughly 9 more stories, which is Sprint 2. Nothing flags it before the job is killed, because there is no CI time budget. | (1) solution-architect: write a CI time budget beside RISK-014, for example "each `e2e` job at most 14 min, alert at 70% of `timeout-minutes`; PR e2e step at most 8 min". (2) When a job passes 14 min, add `--shard=i/2` to the matrix (`browser x shard`), which halves each job and needs no test change. (3) Keep `timeout-minutes: 20`; do not raise it. No code change in this story. |
| PRF-06 | Info (new) | `.github/workflows/ci.yml:97`, `tests/e2e-harness/ci-browsers.test.ts:14-20` | | The matrix expression for a push (`fromJSON('["chromium","firefox","webkit"]')`) was not exercised by any CI run: the PR runs only take the `chromium` branch, and the harness test only checks the strings. | If the expression were wrong, the first `master` push after the merge would show it at once (workflow error or one job instead of three), not silently. Low risk: it is the standard `cond && fromJSON(a) || fromJSON(b)` idiom. Separately, if a branch protection rule is ever added, require only `e2e (chromium)`: a pull request never produces `e2e (firefox)` or `e2e (webkit)`, so requiring them would block every PR. | The orchestrator checks the first push run after the merge: three jobs `e2e (chromium|firefox|webkit)`, each under 12 min. No code change. |
| PRF-04 | Info (open) | `e2e/support/keyboard.ts:38` | | See round 1. | Below noise. | Optional. |
| PRF-05 | Info (open) | `playwright.config.ts` | RISK-014 | See round 1; per-browser job names help, `reportSlowTests` still absent. | Trend only visible by hand. | Optional: record the three job times in the sprint review package. |

## NFR impact
| NFR / risk | Risk after round 2 | Findings |
|------------|--------------------|----------|
| NFR-01 (Diary LCP, JS budget) | None. No `src/` change. | none |
| NFR-05 (WCAG 2.2 AA verification) | Cost of the gate grows per screen; measured now | PRF-02 |
| NFR-06 (no sideways scroll) | Same, 6 widths per row | PRF-02 |
| NFR-07 (three browsers on `master`) | **Resolved:** three parallel jobs, each about 6 to 10 min against 20 | PRF-01 (closed), PRF-06 |
| NFR-12 (capacity) | None | none |
| RISK-014 (Actions minutes, CI time) | Public repo: no cost. If private: +5 min billed per push, PR unchanged. Growth not yet bounded by a budget | PRF-02, PRF-05 |

## Open check
`e2e (chromium)` for head `ab170da` (run 49361206937) was running at 18:38 UTC when I wrote this. I expect a step time of
about 4.5 to 5 min (the previous branch run at `7341bc8`: 4:29 for 915 tests; `ab170da` adds 9 required-field tests and
a few registry negatives). If it shows more than 6 min or a red e2e job, tell me and I will re-check; I do not expect either.

## Issues for other roles
- **solution-architect (PRF-02):** CI time budget missing in §7 and beside RISK-014; I gave the measured per-row and per-story cost above.
- **developer NUT-19 / qa-engineer (outside this story, not a timing matter):** the `master` push run 49335651201 is red for a functional reason:
  `[webkit] e2e/nut-19-qa-age-gate.spec.ts:389` and `:402` ("QLT-03 the date typed with the keyboard", typed date). Two failures
  out of 2,454, both WebKit, `retries: 1` already applied. NUT-16 does not touch these specs; once #71 merges the next push
  will show them again until NUT-19 is fixed. Check whether a defect exists.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-16/performance-r2.md` (wt-status worktree, not committed)
- Jira / GitHub updates: one summary comment on PR #71 and one short comment on NUT-16 (see the orchestrator's note if either failed)
- Open questions: none
- Risks raised: RISK-014 (CI time budget missing, PRF-02), no new risk ID
- Verdict: **APPROVE WITH COMMENTS**. Open: Blocker 0, Critical 0, Major 0, Minor 1 (PRF-02), Info 3 (PRF-04, PRF-05, PRF-06)
- Recommended next agent: solution-architect (CI time budget, PRF-02); orchestrator to check the first `master` push after merge (PRF-06)
