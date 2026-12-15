# Test Report: NUT-114 / STORY-01.11 CI e2e sharding (PRF-02), enabler

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `30c84034c5bbaaac798322b814b393174de40e1e` on `feat/NUT-114-e2e-sharding` (PR #98); merge-base with `origin/master` is `ae95a6a` (= master head) |
| Environment | GitHub Actions run [49613298144](https://github.com/sankumar76/Nutrelia-App/actions/runs/49613298144) (`pull_request`, read with `gh`); local: Vitest on 7 files only. No build, no e2e, no server, no new test file (memory guard and brief) |
| Date | 2026-12-15 |
| Design | `docs/07-qa/NUT-114-test-cases.md` (qa/NUT-114-test-design) |
| **Recommendation** | **ACCEPT** (round 1 at 30c8403, confirmed in round 2 at 193d4bf; AC-1 PR half, AC-2 Chromium half, AC-4, AC-5 static pass; push halves and AC-3 pending post-merge, see below) |

## Summary
The change shards the e2e job per browser (Chromium 2, WebKit 3, Firefox 4 on a push; Chromium 2 on a PR) and uploads one failure report per shard. On the PR run the two Chromium shards together plan, pass and skip exactly what the unsharded baseline did (1,237 / 1,226 / 11, 0 failed). `playwright.config.ts` and all product and e2e code are untouched; the six edited CI-shape tests are equal or stricter than before. No defect found.

## AC Verification Matrix
| AC | Test / check | Technique | Result | Evidence |
|----|--------------|-----------|--------|----------|
| AC-1 (PR half) | AC1-05, AC1-07, AC1-08 | observation | Pass | Run 49613298144, head 30c8403, event `pull_request`, conclusion success. Exactly 4 jobs: `security`, `quality`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`. Job env `E2E_ALL_BROWSERS: false`, `E2E_BROWSER: chromium`, `E2E_SHARD` 1/2 and 2/2. Logs say `shard 1 of 2` / `shard 2 of 2`; no `[firefox]` or `[webkit]` tag in either log; the workflow was accepted by GitHub (include + `fromJSON` ternary) |
| AC-1 (push half: 9 jobs) | AC1-06 | observation | **Pending, not PASS** | Read on the first master push run after the merge (R3): 9 e2e jobs `chromium 1/2..2/2`, `webkit 1/3..3/3`, `firefox 1/4..4/4`, `E2E_ALL_BROWSERS: true`. Statically the push literal in `ci.yml` lists exactly these 9 entries (read by eye) |
| AC-1 (static) | AC1-01..04 | oracle, EP | Pass (by eye) | `ci.yml` diff: `matrix.include` is one expression choosing between two `fromJSON` literals on `github.event_name == 'push'`; job name `e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})`; `E2E_SHARD: ${{ matrix.shard }}/${{ matrix.shards }}`; `E2E_ALL_BROWSERS` expression unchanged. Per engine shards are 1..n with one common `shards`; the PR list is Chromium 1/2, 2/2. Ceilings hold (max 4 per engine, 9 jobs). Also asserted by `ci-browsers.test.ts` (see regression) |
| AC-2 (Chromium) | AC2-01, AC2-04, AC2-06 | oracle vs baseline run 49495335035 | Pass | Table below. Planned 614 + 623 = 1,237 (not a multiple: the flag reached Playwright and nothing ran twice); passed 1,226; skipped 11; failed, flaky, interrupted, did not run: 0 |
| AC-2 (Firefox, WebKit) | AC2-01 | oracle | **Pending, not PASS** | Needs R3. Expected sums: Firefox 1,061 passed + 176 skipped, WebKit 1,030 + 207 = 1,237 each |
| AC-3 | AC3-01..07 | BVA at 12:00 | **Pending post-merge** | Does not hold the story gate (PO amendment, comment 15144). Read on the first green master push run; Warn above 12 min is a Sev-3 defect, Act above 14 min Sev-2 (design section 2). For orientation only, from the PR run (Chromium, not an AC-3 reading): job wall 5m59s and 4m16s, both under 12 |
| AC-4 | AC4-01, AC4-02, AC4-03, AC4-04, AC4-05, AC4-06 | scope check, review | Pass | See AC-4 section |
| AC-5 | AC5-01, AC5-02, AC5-05 | oracle, negative | Pass (static plus green side) | See AC-5 section. Failure path (AC5-03/04/06/07) deferred |

### AC-2 Chromium, per shard (baseline: run 49495335035 on `e3c4df7`, one job)

| Job | Running | Passed | Skipped | Failed / flaky | Test step | Job wall |
|-----|---------|--------|---------|----------------|-----------|----------|
| `e2e (chromium 1/2)` (job 152790401321) | 614 | 613 | 1 | 0 / 0 | 4.6 min | 5m59s |
| `e2e (chromium 2/2)` (job 152790401375) | 623 | 613 | 10 | 0 / 0 | 3.0 min | 4m16s |
| **Sum** | **1,237** | **1,226** | **11** | **0** | | |
| Baseline `e2e (chromium)` | 1,237 | 1,226 | 11 | 0 | 6.9 min | 8m09s |

Same-commit precondition (A-2): `git diff --name-only e3c4df7 HEAD -- . ':!docs' ':!.github/workflows/ci.yml' ':!tests'` is empty, so the baseline figures apply. Both shards restored the Playwright cache on the unchanged key `playwright-Linux-1.65.2-chromium` (hit, no save).

### AC-4 unchanged items
- `git diff --name-status origin/master...HEAD`: six files only, `.github/workflows/ci.yml` and five test files. No diff in `playwright.config.ts`, `e2e/**`, `src/**`, `package.json`, `package-lock.json`, `prisma`, `.github/workflows/nfr.yml`.
- `ci.yml` diff read by eye (the scripted structural comparison was **not run**: the command was denied by the permission system and was not retried by another route). Changed: job name, `strategy.matrix`, new `env.E2E_SHARD`, the test step's `run`, the upload step's `name`, and comments. Not in the diff, therefore unchanged: `timeout-minutes: 20`, `fail-fast: false`, `needs: quality`, `runs-on`, the Postgres service and its image digest, the cache step and key (`-${{ matrix.browser }}`, no shard), the `vercel-build` step before the test step, `quality`, `security`, `on`, `concurrency`, `permissions`.
- Knob scan of `ci.yml`: no `workers`, `--grep`, `--project`, `--repeat-each`, `--only-changed`; the only `retries` text is Postgres `--health-retries 10`. `playwright.config.ts:30` still `retries: process.env["CI"] ? 1 : 0`.
- Shell hygiene (AC4-05): the command is `npm run test:e2e -- --shard="$E2E_SHARD"`; the value comes from job env; the diff adds no `${{ }}` inside a `run:` line.
- PR description (AC4-06) lists `timeout-minutes: 20`, `fail-fast: false`, `retries`, `workers`, `E2E_BROWSER`, `E2E_ALL_BROWSERS`, the per-browser cache key, the `vercel-build` step, the Postgres service and "`playwright.config.ts` is not touched". Pass.
- Comments (AC4-07): brought in line, point to architecture section 9.2. Pass.

### AC-5
- Static: upload step keeps `if: failure()`, `path: playwright-report`, `retention-days: 7`; name `playwright-report-${{ matrix.browser }}-${{ matrix.shard }}` uses `matrix.shard` (not `E2E_SHARD`, whose `/` is illegal in an artifact name). Names over both lists are distinct (`-chromium-1`, `-chromium-2`, `-webkit-1..3`, `-firefox-1..4`; checked by eye, and the new `ci-browsers.test.ts` case asserts shards 1..n with no duplicate pair, which implies distinct names).
- Green side (AC5-05): the PR run's only artifact is `gitleaks-results.sarif`; no `playwright-report-*` was uploaded. No secret or `.auth` path is in the upload `path`.
- **Failure-path probe PR (AC5-03/04/06/07): deferred, not run.** Reason: it is optional evidence that costs two CI runs, and the static evidence covers the unique-name and failure-only requirements. What it would add (sibling shard finishing under `fail-fast: false`, artifact contents, the re-run 409 question) is behaviour of GitHub and upload-artifact, not of this change. Run it if the first real shard failure shows a surprise, or on request. Not a PASS claim for AC5-03/04/06/07.

## Review of the six edited tests (R-1: equal or stricter, none deleted or loosened)
| Case | Change | Verdict |
|------|--------|---------|
| `ci-browsers.test.ts` matrix case | reads `matrix.include`, asserts `browser` axis gone, three engines in push list, only Chromium in PR list (old: substring checks) | Stricter |
| `ci-browsers.test.ts` (new case) | shards exactly 1..n per engine, one common `shards`, no duplicate pair | Added |
| `ci-browsers.test.ts` env/report case | adds `E2E_SHARD` and the exact `-${{ matrix.shard }}` suffix (closes the gap that the old prefix match would have hidden) | Stricter |
| `ci-wiring.test.ts` command | exact new string (was exact old string) plus `E2E_SHARD` env | Same, plus one |
| `ci-wiring.test.ts` matrix | engines per list, PR list is the `||` operand | Stricter |
| `ac3-e2e-job.test.ts`, `ac2-drift.test.ts` | exact new string, still after `vercel-build` | Same strictness |
| `nut-12-config.test.ts` | exact new string and now asserts it exists (old `toBeLessThan(indexOf)` passed vacuously on -1) | Stricter |

Minor observation, not a defect: `ci-wiring.test.ts` locates the lists with a non-greedy `fromJSON('[...]')` regex; it works for the current literals and fails loudly (empty list) if the shape changes.

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New acceptance tests (QA) | none written: brief limited this commit to the report; AC-1..5 static checks are covered by the six updated developer tests plus by-eye reading | n/a | n/a | n/a | n/a | n/a |
| Coupled and neighbouring CI tests | `npx vitest run <5 edited files + ac1-ci-quality-loop.test.ts + global-setup-browser.test.ts> --maxWorkers=1` | 92 tests / 7 files | 92 | 0 | 0 | 71.5 s |
| Full regression (unit) | not re-run by QA; G5 (orchestrator) reported tsc 0, lint 0, `npm test` 141 files, 3,156 passed | | | | | |
| Full regression (e2e) | PR CI run 49613298144: Chromium shards above, 1,226 passed, 11 skipped, 0 failed | 1,237 | 1,226 | 0 | 11 | 4.6 / 3.0 min |

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| CI time budget | NFR-07, NFR-18 (PRF-02) | PR run job wall 5m59s and 4m16s | Informational only; AC-3 reading is pending the master run |
| Security hygiene | SEC-09 | `ci.yml` diff: no new `secrets.`, no new `permissions`, `uses:` lines unchanged and still SHA-pinned, shard value passed via env not inline, upload path unchanged, `quality-loop` and no-secrets tests green | Pass |
| Branch protection and names | | `gh api .../branches/master/protection` returns 404; no reference to `e2e (` in `scripts`, `.claude/agents`, `.claude/skills`, `docs/standards` | Pass: job rename blocks nothing |
| Accessibility | | n/a, no UI | n/a |

## Exploratory Testing
Time-boxed to log reading (about 15 min): looked for a shard that names another shard or engine (none), a tag from another engine (none), a dropped or duplicated slice (none; 614 + 623 = 1,237), and cache misses (none, both hit). Not done: local `--list --shard` edge values (EC-04), per-slice spec map (EC-01), because no local Playwright process was run in this wave.

Observations for reviewer-performance and the sprint regression (not defects): shard imbalance on Chromium, test step 4.6 vs 3.0 min (ratio 1.5, R-3; runtime skips count as slots: shard 1 has 1 skip, shard 2 has 10); fixed overhead per job is repeated on every shard.

## Defects
None. No Sev-1 to Sev-4 defect opened; no Jira Bug or GitHub issue created.

## Pending post-merge (read on the first green master push run, R3)
1. **AC-1 push half**: exactly 9 e2e jobs named as above, `E2E_ALL_BROWSERS: true` (AC1-06), each log showing its own `shard i of n` and only its own engine tag (AC1-08).
2. **AC-2 Firefox and WebKit**: per engine passed + flaky + skipped over shards = 1,237, passed 1,061 / 1,030, skipped 176 / 207, 0 failed, provided the A-2 code diff against the run SHA is empty (else recompute the baseline).
3. **AC-3**: every e2e job 12 min or less (queue time reported apart); band per engine; imbalance and floor (AC3-04/05); forecast (AC3-07). A Warn is a Sev-3 defect (remedy: one-line shard bump under the standing authority), an Act a Sev-2; neither blocks this story's gate. Figures go to `sprint-02-regression.md`.
4. **AC5-05 on master**: no `playwright-report-*` artifact on a green master run.
5. **Deferred, optional**: AC-5 failure-path probe (AC5-03/04/06/07) and EC-03 order dependence across a boundary shift (second run after another story merges).

## Residual Risks / Notes
- **Scripted structural check not run.** The Node/YAML deep-equal comparison of master versus head `ci.yml` was blocked by a permission denial and was not retried. AC1-01/02, AC4-02/03/05 and AC5-02 rest on reading the full `ci.yml` diff by eye plus the green PR run. The diff is small (one job, 6 hunks) and the run executed the real workflow, so the residual risk is low.
- R-3 (imbalance) and R-5 (order dependence) remain open watch items for R3 and the next run.
- OQ-1 (merged Playwright report) and OQ-2 (flaky counts as passed): not triggered; there were 0 flaky tests and per-shard reports match the ACs.

## Round 2 (re-check at fix head `193d4bf`, 2026-12-15)

Scope: the fix pass `30c8403..193d4bf` (consolidated review fix list STD-01..03, QLT-01..02). Recommendation: **ACCEPT**, unchanged. No defect.

**What changed (`git diff --stat 30c8403..193d4bf`, excluding this report):** `README.md` (CI description), `tests/e2e-harness/ci-browsers.test.ts`, `tests/acceptance/nut-16/ci-wiring.test.ts`, and the new `tests/support/ci-matrix.ts`. **`.github/workflows/ci.yml` is not in this range** (the brief expected it): the workflow, `playwright.config.ts`, `e2e/**`, `src/**` and `package.json` are identical to round 1 (`git diff --quiet 30c8403 193d4bf -- .github playwright.config.ts e2e src package.json` exits 0). Every ci.yml-based round 1 result (AC-1 static, AC-4 unchanged items, AC-5 static) therefore carries over without a re-read.

| AC | Round 2 check | Result |
|----|---------------|--------|
| AC-1 (PR half) | Run [49625922982](https://github.com/sankumar76/Nutrelia-App/actions/runs/49625922982), head 193d4bf, `pull_request`, success: exactly 4 jobs `security`, `quality`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` | Pass |
| AC-1 (static) | `ci-browsers.test.ts` now also pins the job name `e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})` and at least two Chromium shards on a PR; shards 1..n per engine and no duplicate pair are still asserted over both lists | Pass, stricter than round 1 |
| AC-2 (Chromium) | Same figures as round 1 on the new run: shard 1/2 `Running 614 tests ... shard 1 of 2`, 1 skipped, 613 passed; shard 2/2 `Running 623 tests ... shard 2 of 2`, 10 skipped, 613 passed. Sum 1,237 planned, 1,226 passed, 11 skipped, 0 failed, matching baseline 49495335035 | Pass |
| AC-4 | The range touches no `ci.yml`, config, e2e or product file; README is documentation. The new cache-key test (`PLAYWRIGHT_CACHE_KEY`, exact match, no shard in the key) pins the "cache key unchanged" item that round 1 verified only by eye | Pass, stricter |
| AC-5 | Upload step untouched; green side again: no failure, no report expected | Pass (static plus green side) |
| AC-1 push half, AC-2 Firefox/WebKit, AC-3, AC5-05 on master | Unchanged, see "Pending post-merge" | **Pending** |

**README (STD-01) re-read:** states 2 e2e jobs on a PR (Chromium 1/2, 2/2) and 9 on a push (Chromium 1/2 to 2/2, WebKit 1/3 to 3/3, Firefox 1/4 to 4/4) and points to architecture section 9.2. Matches the workflow's lists.

**Test review (R-1, equal or stricter):** `ci-matrix.ts` takes `asEntry` and `matrixLists` out of `ci-browsers.test.ts`, validates at run time (no `as` cast) and throws unless exactly two `fromJSON` lists exist, which closes the round 1 minor observation (a changed shape now fails loudly). `ci-wiring.test.ts` uses the shared helpers with the same assertions. No assertion deleted or loosened.

**Automated results (round 2, local, serial):** `npx vitest run` on `ac1-ci-quality-loop`, `ac3-e2e-job`, `ac2-drift`, `ci-wiring`, `nut-12-config`, `ci-browsers` and `global-setup-browser` with `--maxWorkers=1`: 7 files, 95 tests passed, 0 failed, 144.7 s (round 1: 92 tests; the 3 added are the job-name, two-Chromium-shard and cache-key cases). Full unit regression not re-run by QA; G5 at 193d4bf reported tsc 0, lint 0, 141 files / 3,159 passed (+3 matches the new cases). No e2e locally; Chromium evidence is the PR run above.

**CI note:** the run on eb44ba7 (49621702193) failed in `quality` only (the apt 403 infrastructure error); no e2e job ran there and the product and workflow code are unchanged by it. The run on 193d4bf is green.

**Post-merge items stay pending (read on the first green master push run, R3):** AC-1 push half (9 jobs, `E2E_ALL_BROWSERS: true`), AC-2 Firefox (1,061 passed + 176 skipped) and WebKit (1,030 + 207), AC-3 (every job at most 12 min; Warn above 12 is Sev-3, Act above 14 is Sev-2), AC5-05 on master, and the reviewer-performance tripwire: any engine's slowest job above 8 min means the projection is wrong (raise it; shard-bump remedy under the standing authority). Round 2 evidence is a Chromium PR run only, so shard walls are not an AC-3 reading.

**Defects (round 2):** none; no Jira Bug or GitHub issue created.
