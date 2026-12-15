# Review Report — NUT-16 (STORY-01.06) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `c58c952...feat/NUT-16-four-width-a11y` (PR #71) |
| Commit reviewed | 574836f |
| Date | 2026-12-13 |
| **Verdict** | **REQUEST CHANGES** (one Major, a CI job timeout; the fix is one line in `ci.yml` or a small matrix split) |

## Summary
The diff adds no application or client code (15 files: `e2e/`, `tests/e2e-harness/`, `README.md`), so runtime
performance, the JS budget (`/diary` 179.5 KiB, `/` 170.3 KiB unchanged) and every product NFR are unaffected. The
risk is CI cost. The story adds 63 Playwright tests per browser (29 matrix, 16 axe, 9 keyboard, 9 reduced motion),
about 12% more tests than the 527 already on master. Measured on the story's own PR run, they add about 53 s to the
Chromium PR run (+31%); on the three-browser push to `master` I estimate +3.4 min, which takes the `e2e` job past its
20-minute `timeout-minutes` once it lands on top of NUT-17 (PRF-01). The harness is otherwise lean: one navigation per
test, no `networkidle`, request listeners removed, no leaks.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat c58c952 574836f` | 15 files, `e2e/`, `tests/e2e-harness/`, `README.md` only; no `package.json`, no `src/` |
| Test count | read the four specs (3 registry rows x widths/schemes + negative tests) | 29 + 16 + 9 + 9 = 63 per browser, 189 on `master`; `playwright test --list` on the 4 specs agrees for matrix (29); full list 590 Chromium tests |
| Local timings (loaded dev box, 2 workers) | parsed `.claude/tmp/nut16-run1.log` (developer's 3-browser run) | table below |
| CI timings | `gh run view` per job, steps `Run npm run test:e2e` | table below |
| Test execution by me | none (the measurements above already exist; no new run was needed) | n/a |

**Local per-test cost, developer run `nut16-run1`** (sum of durations, loaded shared machine, so absolute values are high):

| Spec | Tests | Chromium | Firefox | WebKit |
|------|-------|----------|---------|--------|
| viewport-matrix | 29 | 39.6 s (avg 1.4 s) | 135.9 s | 139.3 s |
| a11y (axe) | 16 | 78.5 s (avg 4.9 s) | 150.8 s | 276.8 s (max 27.9 s) |
| keyboard | 9 | 21.3 s | 65.5 s | 115.5 s |
| reduced-motion | 9 | 13.5 s | 47.0 s | 43.8 s |
| **Total** | 63 | **152.9 s** | 399.2 s | 575.4 s |

**CI `Run npm run test:e2e` step, `ubuntu-latest`, 2 default workers:**

| Run | Event | Browsers | Step time | Note |
|-----|-------|----------|-----------|------|
| 49033339854 (NUT-13 PR) | PR | 1 | 2:52 | master c58c952 content, no NUT-16 specs |
| 49141253140 (NUT-16 PR, this story) | PR | 1 | **3:45** | same app, +63 tests: **+53 s (+31%)** |
| 49153298255 (NUT-17 PR) | PR | 1 | 4:27 | |
| 49034022774 (NUT-13 push) | push master | 3 | 10:56 (job 12:16) | ratio push / PR = 3.8 |
| 49154424967 (NUT-17 push) | push master | 3 | 17:14 (job **18:49**) | ratio 3.9; limit is 20:00 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | **Major** | `.github/workflows/ci.yml:83` (cost added by `e2e/*.spec.ts`) | RISK-014; NFR-07 verification (three browsers on `master`); AC-7 | The `e2e` job keeps `timeout-minutes: 20`, but the three-browser run on `master` already takes 18:49 (NUT-17 push, run 49154424967) and this story adds 63 tests per browser. | Estimate: the PR step grew by 53 s on Chromium; the push multiplies PR time by 3.8 to 3.9, so about +3.4 min (range +3 to +6, because WebKit axe and keyboard are the slowest tests: 575 s vs 153 s Chromium on the loaded box). Job time becomes about 22 to 25 min and is **killed at 20 min**: the first push to `master` after #71 and NUT-17 are both in goes red. `retries: 1` makes it worse (a retried test costs twice). | Pick one: (a) minimal, raise `timeout-minutes` to 40 and note it in RISK-014; (b) preferred: split the `master` push into a matrix job per browser (`chromium`, `firefox`, `webkit`, `fail-fast: false`, `--project=${{ matrix.browser }}`). Wall time falls to about 7 to 9 min (limited by WebKit), billed minutes are unchanged (the repo is public, so free), the Playwright cache key already holds the browser set. Either way the PR run (Chromium only) stays as it is. Owner: developer (the PR body says "ci.yml: no change", which no longer holds). |
| PRF-02 | Minor | `e2e/routes.ts:34`, `e2e/viewport-matrix.spec.ts:11`, `a11y.spec.ts:16`, `keyboard.spec.ts:16`, `reduced-motion.spec.ts:12` | RISK-014; NFR-05/06 | Cost is linear in the registry: 15 tests per row per browser (6 matrix + 4 axe + 3 keyboard + 2 motion), every row opened 15 times. The registry has 3 rows; the UX spec names 31 screens (SCR-01 to SCR-31) and every v1.0 screen is meant to be a row (README, NFR-05). | Estimate at CI speed (53 s / 63 tests = 0.84 s per test wall): 20 rows = 300 tests = about 4.2 min on every PR run and about 16 min extra on every `master` push, on top of PRF-01. No budget exists for CI time (PRD and architecture §7 have no number), so nothing flags it before it is too late. | (1) Product-manager/architect: state a CI time budget (for example PR e2e step ≤ 8 min, `master` job ≤ 25 min) beside RISK-014. (2) Keep the per-browser matrix of PRF-01 so the growth is parallel, not serial. (3) Do not change test design now; revisit when row count passes about 10 (options then: the 6-width matrix reuses one page with `setViewportSize` for the four non-boundary widths; axe and motion on Chromium plus one other engine only, which needs a product decision because AC-7 says three browsers). |
| PRF-03 | Minor | `e2e/a11y.spec.ts:19-20` | AC-2 | The axe tests set no timeout. On the loaded dev box WebKit axe tests took up to 27.9 s (Diary, 1440 px, light) against Playwright's default 30 s; the developer's full-suite run recorded other Firefox/WebKit tests that hit that 30 s limit. On unloaded CI they are far below it (estimate 3 to 8 s), but QA and the developer run on the shared machine, and a timeout there triggers a retry (cost x2) or a false red. | Flaky red on the shared machine, wasted reruns. Not a CI problem. | Add `test.slow()` (triples the timeout) or `test.setTimeout(60_000)` inside the AC-2 describe, with a one-line reason. Do not raise the global timeout. |
| PRF-04 | Info | `e2e/support/keyboard.ts:38`, `e2e/keyboard.spec.ts:28` | | `linksAreTabbable` opens and closes a second page in each of the 6 keyboard tests to learn a per-engine constant. | About 0.2 to 0.5 s per test, below noise. | Optional: cache the answer per worker (`let cached: Promise<boolean>`). Do not spend a fix cycle on it. |
| PRF-05 | Info | `playwright.config.ts` (unchanged), `.github/workflows/ci.yml:139` | RISK-014 | Nothing records e2e time per run. This review rebuilt it from `gh run view`; the story's own plan ("QA records the added job time") is manual. | The creep in PRF-01 and PRF-02 can only be seen by hand. | Optional: add `reportSlowTests: { max: 10, threshold: 30 }` to the Playwright config and print the `Run npm run test:e2e` step time in the sprint review package; orchestrator to watch it with the weekly RISK-014 check. |

<details><summary>Detailed notes</summary>

### PRF-01 arithmetic (estimate, labelled)
- NUT-13 PR step 172 s; NUT-16 PR step 225 s. Same application code (this story changes none), so +53 s (+31%) is the
  cost of the 63 tests. Single sample per side, noise about +/-15 s.
- Push step 656 s (NUT-13) and 1034 s (NUT-17); PR steps 172 s and 267 s: ratio 3.8 and 3.9.
- Delta on push = 53 s x 3.85 = 204 s = 3.4 min. Job time = 18.8 min (NUT-17 push) + 3.4 = 22.2 min. The loaded-box data
  (3 browsers cost 7.4x Chromium for these specs, mostly WebKit axe) suggests the upper end could be 25 min.
- NUT-18, NUT-19 and later stories add their own tests as well, so even option (a) with 40 min is a stopgap;
  option (b) keeps the wall time flat per browser.

### Sketch for PRF-01 (b), not a requirement on exact syntax
```yaml
e2e:
  strategy:
    fail-fast: false
    matrix:
      browser: ${{ github.event_name == 'push' && fromJSON('["chromium","firefox","webkit"]') || fromJSON('["chromium"]') }}
  ...
  env:
    E2E_ALL_BROWSERS: ${{ github.event_name == 'push' && 'true' || 'false' }}
  steps:
    - run: npx playwright test --project=${{ matrix.browser }}
```
The Playwright cache key and install step then use `matrix.browser` instead of the browser list. Each job repeats
`npm ci` and the preview build chain (about 1.5 min); that is the price of parallelism.

### What is already good
- One navigation per test; `waitForAppReady` (no `networkidle`); the only fixed waits are 100 ms (overflow, 18 per
  browser) and the 500 ms quiet window (keyboard, 6 per browser), both under 5 s of total test time.
- `waitForRequestQuiet` removes its listener in `finally`; the focus recorder and listeners live on a fresh page per test.
- `readMotion` visits every element and 2 pseudo-elements (about 1,800 `getComputedStyle` calls on the empty Diary,
  an estimated 20 to 60 ms); it grows with page size, so re-check on the first dense screen (Add food), but it is not an issue now.
- Negative tests run on `setContent` fixtures, with no server round trip.
- No new dependency (`@axe-core/playwright` was already in `package.json`).
</details>

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, JS budget) | None. No `src/` change; `/diary` 179.5 KiB and `/` 170.3 KiB are unchanged (budget 204,800 bytes). | none |
| NFR-05 (WCAG 2.2 AA verification) | Cost of the gate grows with each screen; PRF-03 on slow machines | PRF-02, PRF-03 |
| NFR-06 (no sideways scroll) | Same: 6 widths per row | PRF-02 |
| NFR-07 (three browsers on `master`) | `master` e2e job will exceed its 20 min timeout | PRF-01 |
| NFR-12 (capacity) | None | none |
| RISK-014 (Actions minutes, CI time) | Repository is public, so minutes are free; if it turns private, this story adds about 1.2 min per PR run and about 3.4 min per push; the 2,000-minute cap would then bind (a master push alone is about 25 billed minutes) | PRF-01, PRF-02, PRF-05 |

**Issue for another role (owner: product-manager / solution-architect):** the PRD and architecture §7 have no CI time
budget, only NFR targets for the product. I assumed none and judged PRF-01 against the existing `timeout-minutes: 20`.
Add one next to RISK-014 (PRF-02).

## Previous Findings (re-review only)
Not applicable (round 1).
