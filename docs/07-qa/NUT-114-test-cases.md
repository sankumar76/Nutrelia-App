# Test Cases: NUT-114 / STORY-01.11 CI e2e sharding (PRF-02), enabler

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-15), design only: no code, no build, no e2e run, no server (memory guard) |
| Story | NUT-114, ACs AC-1..AC-5 (Jira is the source), Sprint 2 rank 0, lane B, 1 point, merges first. PO amendments (comment 15144): trace adds NFR-07 and NFR-18, MoSCoW Must; **AC-3 is read after the merge and does not hold the story gate** |
| Based on | Jira NUT-114 description and Dev Context; architecture v1.0.14 section 9.2 "CI time budget" (ledger worktree `wt-status`); GitHub #88; `.github/workflows/ci.yml` and `nfr.yml`, `playwright.config.ts`, `e2e/global-setup.ts` at `origin/master` (`ae95a6a`, code identical to `e3c4df7`); Playwright 1.65.2 sharding source (Context7: `filterForShard`, list mode, global setup tasks); `docs/07-qa/test-plan.md` sections 7, 14 |
| Baseline | Master push run **49495335035** on `e3c4df7`, unsharded, 1,237 planned per engine. Chromium 8m09s (step 6m55s): 1,226 passed, 11 skipped. WebKit 11m11s (step 9m50s): 1,030 passed, 207 skipped. Firefox **16m17s** (step 15m01s): 1,061 passed, 176 skipped. 0 failed everywhere. Per executed test: 0.34 / 0.57 / 0.85 s |
| Next step | Execution after the developer's G5: write the one new test file, review the updated coupled tests, collect CI evidence (section 6), report in `docs/07-qa/NUT-114-test-report.md`; AC-3 and the sprint figures go to `sprint-02-regression.md` |

## 0. Risk signals up front

| # | Signal | Why it matters | Cases |
|---|--------|----------------|-------|
| R-1 | **Existing tests read `ci.yml` and will go red.** Five files match the old job shape: the matrix `browser` as a string (`ci-browsers.test.ts`, `ci-wiring.test.ts`) and the exact command `"npm run test:e2e"` (`ac3-e2e-job`, `ac2-drift`, `nut-12-config`). G5 (`npm test`) is red until they are updated | The story says "no new tests", but the quality loop cannot pass unchanged. The fix must not weaken them | C-01..C-06 |
| R-2 | **Silent loss of tests.** A shard flag that is dropped or ignored would run everything 9 times (sums too high); a wrong matrix entry would drop a slice (sums too low). The only proof is the per-engine sum | AC-2 is the story's reason to exist ("no test removed") | AC2-01..AC2-05 |
| R-3 | **Shard imbalance.** Playwright cuts the ordered test list into contiguous slices of equal size. Statically skipped tests are not counted, but tests skipped at run time by a `browserName` callback are (176 on Firefox, 207 on WebKit). If those cluster, one shard is full of free tests and another carries the slow ones | AC-3 is judged on the slowest job, not the mean | EC-01, AC3-04 |
| R-4 | **Global setup runs in every shard** (list mode only skips it), and registers a user through the real form each time. It uses `config.projects[0]`, which `E2E_BROWSER` pins to the job's engine (DEF-025) | A regression launches Chromium in a Firefox shard, or registration fails in one shard and turns its whole slice red | EC-02 |
| R-5 | **Hidden order dependence across files.** Today a spec may rely on state left by an earlier spec in the same run (outbox contents, rate-limit counters, "first user"). Shard boundaries move whenever a story adds tests, so a dependency that survived the first run can break on a later one | A red shard that no story touched; wrongly blamed on the last story | EC-03 |
| R-6 | **Artifact name collision** (upload-artifact v4+ refuses a second artifact of the same name in one run) and **what is uploaded** (public repo: SEC-09, `playwright/.auth/user.json` must never be in it) | AC-5 | AC5-01..AC5-06 |
| R-7 | **Job rename.** `e2e (chromium)` becomes `e2e (chromium 1/2)`. No branch protection exists today (checked: `GET .../branches/master/protection` returns 404), and no script or agent file references `e2e (`; PRF-08 plans `ci-gate` as the only required check | Stuck required checks would block every PR | EC-10 |
| R-8 | **AC-3 cannot be tested before the merge** and a master run is the only evidence. A Warn or Act reading starts the standing-authority bump or the stop-the-line rule | Timing is noisy on shared runners; one run can mislead | AC3-01..AC3-07 |

## 1. Approach

- **Levels.** S = static, a Vitest acceptance test that parses `ci.yml` with `yaml` (no browser; the repository precedent is `tests/acceptance/nut-16/ci-wiring.test.ts`). L = local `playwright test --list` (loads specs only: no web server, no global setup, no browser; sharding is applied in list mode). CI = read from a GitHub Actions run with `gh` (read-only). P = a throwaway probe pull request (never merged) for the failure path.
- **What QA writes (at execution, not now).** One file, `tests/acceptance/nut-114/ci-e2e-sharding.test.ts`, with S cases only. It asserts **invariants, not the exact 2/3/4 map**, because the standing authority (section 9.2 T1) lets a developer bump an engine's shard count in a one-line matrix change; a test pinned to 2/3/4 would turn each bump into a test edit. The exact map and the 9 and 2 job counts are proven by CI evidence (AC1-05, AC1-06), which is the AC's own wording. The shard ceiling (more than 5 per engine, more than 12 jobs per push goes to the architect, T4) is asserted as an invariant.
- **Test data (SEC-09).** None. The probe specs (AC5-03) are `expect(1).toBe(2)` with no credentials, no network, no personal data. No secret is read, printed or passed anywhere.
- **No local e2e.** Nothing here starts a build or a server. L cases are `--list` only and wait until memory allows (one short Node process).
- **Priority.** P1 = AC-1, AC-2, AC-4, AC-5, R-1. P2 = AC-3 (cannot gate, still recorded), EC cases. P3 = exploratory.
- **Assumptions (labelled).** A-1: "passed plus skipped" in AC-2 counts a test that passed on its retry (Playwright reports it as `flaky`, neither passed nor skipped); QA sums passed + flaky + skipped and reports the flaky count, because the baseline had 0 flaky and retries are unchanged. A-2: "same commit" means the code under test is equal; today `git diff e3c4df7 origin/master -- . ':!docs'` is empty, and QA repeats that check against the run's SHA (excluding `.github/workflows/ci.yml` and test-only files). If it is not empty, QA recomputes the unsharded baseline with the L case (AC2-02) instead of using the run-49495335035 figures.

## 2. Test conditions per acceptance criterion

### AC-1 Matrix: 2 Chromium jobs on a PR; 9 jobs on a push (Chromium 1/2..2/2, WebKit 1/3..3/3, Firefox 1/4..4/4)

| ID | Condition | Technique | Level | Evidence | Pri |
|----|-----------|-----------|-------|----------|-----|
| AC1-01 | `jobs.e2e.strategy.matrix.include` is one `${{ ... }}` expression that picks between two `fromJSON('[...]')` literals with `github.event_name == 'push'`; both literals parse as JSON arrays of `{browser, shard, shards}` | EP (two event partitions) | S | test output | P1 |
| AC1-02 | Invariants of both lists: every entry has integer `shard` and `shards`; per engine the shard numbers are exactly 1..`shards`, with one common `shards`; no duplicate `(browser, shard)`; push list has all of chromium, firefox, webkit (NFR-07); PR list has only chromium and at least 2 entries; per engine `shards` is 5 or fewer; push list has 12 entries or fewer | BVA on the ceilings, state table | S | test output | P1 |
| AC1-03 | Job name is exactly `e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})` | oracle | S | test output | P1 |
| AC1-04 | Job env has `E2E_SHARD: ${{ matrix.shard }}/${{ matrix.shards }}`, `E2E_BROWSER: ${{ matrix.browser }}`, and the unchanged `E2E_ALL_BROWSERS` expression | oracle | S | test output | P1 |
| AC1-05 | **PR run (story PR head).** The run lists exactly 2 e2e jobs, `e2e (chromium 1/2)` and `e2e (chromium 2/2)`, plus `quality` and `security` (4 jobs); all `success`; each job env shows `E2E_ALL_BROWSERS: false` | observation | CI | run ID, `gh run view <id> --json jobs` | P1 |
| AC1-06 | **First master push run.** Exactly 9 e2e jobs named `e2e (chromium 1/2)`, `(chromium 2/2)`, `(webkit 1/3)`, `(webkit 2/3)`, `(webkit 3/3)`, `(firefox 1/4)` to `(firefox 4/4)`, plus `quality` and `security` (11 jobs); env shows `E2E_ALL_BROWSERS: true` | observation | CI | run ID, job list | P1 |
| AC1-07 | The workflow is valid on GitHub: the PR run exists and is not a "workflow file issue" failure (the `include` + `fromJSON` ternary is accepted) | error guessing | CI | run starts | P1 |
| AC1-08 | **Browser mapping.** In every job log the `Running N tests using 2 workers, shard i/n` line has the job's own `i/n`, and the reporter lines carry only that job's project tag (`[chromium]`, `[firefox]` or `[webkit]`); the other two tags appear 0 times; `Install Playwright browsers` installs only that engine | EP per engine | CI | `gh run view --log` greps | P1 |

### AC-2 Per engine, passed + skipped over shards equals the unsharded total, 0 failed

| ID | Condition | Technique | Level | Evidence | Pri |
|----|-----------|-----------|-------|----------|-----|
| AC2-01 | For each engine, sum over its shards of passed + flaky + skipped (A-1) = **1,237**; sum of passed = 1,226 / 1,030 / 1,061 and of skipped = 11 / 207 / 176 (Chromium / WebKit / Firefox) when A-2 holds; failed, `did not run` and `interrupted` are 0 in every shard | oracle (baseline run 49495335035) | CI | summary lines of every shard job, in a table | P1 |
| AC2-02 | Independent partition proof, no browser: for each engine and each `i/n` of the accepted map run `E2E_ALL_BROWSERS=true E2E_BROWSER=<engine> npx playwright test --list --reporter=json --shard=i/n`; the union of the shards' test IDs equals the unsharded `--list`; shards are pairwise disjoint; sizes sum to 1,237 | set equality | L | counts and a hash of the sorted ID list, in the report | P1 |
| AC2-03 | Each shard's `Running N tests` equals its `--list` size from AC2-02 (the flag really reached Playwright, was not dropped or ignored) | cross-check | L + CI | table | P1 |
| AC2-04 | The sum of `Running N` over an engine's shards is 1,237, not 2 x, 3 x or 4 x (a silently ignored `--shard` would run everything in every shard) | error guessing | CI | table | P1 |
| AC2-05 | Flaky count per shard is recorded. If above 0, the tests are named and one is re-run in isolation to show the flake is not caused by the shard boundary (see EC-03) | error guessing | CI | log lines | P2 |
| AC2-06 | Chromium half of AC-2 is checked on the **story PR run** (same commit, Chromium is the only engine there); the Firefox and WebKit halves need the master push run | scheduling | CI | PR run vs master run | P1 |

### AC-3 First green master push run: every e2e job is 12 minutes or less

| ID | Condition | Technique | Level | Evidence | Pri |
|----|-----------|-----------|-------|----------|-----|
| AC3-01 | For each of the 9 e2e jobs, wall time (`completedAt` minus `startedAt`; queue time is reported apart) is 12m00s or less | BVA at 12:00 | CI | table in section 6 | P2 |
| AC3-02 | Band per engine, from the slowest job, by the section 9.2 formula: Green up to 12 min, Warn above 12, Act above 14 (stop the line), Kill 20. The other CI jobs follow the same formula: `quality` and `security` Green at 9 min or less | oracle | CI | table | P2 |
| AC3-03 | Today's expectation from section 9.2 is about 4.5 to 5 min per job. A job above 7 min is not a failure of AC-3 but is reported as a deviation with its cause (fixed overhead, global setup, imbalance) | judgement | CI | note | P3 |
| AC3-04 | Imbalance per engine: slowest and fastest shard test-step time, ratio, and which spec files lie in the slowest shard. Reported, no pass line, because AC-3 judges only the slowest job. A ratio above 1.5 is raised as a finding to reviewer-performance | observation | CI | table | P2 |
| AC3-05 | Floor check (section 9.2 "Floor"): a shard whose test step is under 3 min is reported (3.3 to 3.8 min is expected from the baseline steps 6.9 / 9.8 / 15.0 divided by 2 / 3 / 4, so the floor is already close) | BVA at 3:00 | CI | table | P3 |
| AC3-06 | PR feedback target: `quality` + the slowest Chromium e2e job is 15 min or less, read on the story PR run | oracle | CI | PR run | P2 |
| AC3-07 | Forecast for the next sprint per engine = fixed overhead (about 1m15s plus global setup) + (executed tests now + planned stories x about 100) x measured wall per executed test x imbalance ratio / shards. Forecast in Warn means the scrum-master puts a T1 chore into the next sprint plan | oracle | CI | `sprint-02-regression.md` | P2 |

**If AC-3 fails.** A job above 12 min is Warn: QA logs a defect (Sev-3, type product; remedy is the one-line shard bump under the standing authority, no new ruling). Above 14 min is Act: Sev-2, the orchestrator applies the stop-the-line rule. Neither blocks the story gate (PO amendment); both are recorded in the sprint regression. If the first master run is red, the first **green** run is used; if no run is green, that is a master-red issue first (RISK-018).

### AC-4 Everything else unchanged, and the PR description says so

| ID | Condition | Technique | Level | Evidence | Pri |
|----|-----------|-----------|-------|----------|-----|
| AC4-01 | `playwright.config.ts` has no diff against `origin/master`; neither do `e2e/**`, `src/**`, `package.json`, `nfr.yml`, `e2e/nfr/playwright.config.ts`. The changed file list is `.github/workflows/ci.yml` plus the updated coupled tests (and docs) | scope check | git | `git diff --name-only origin/master...HEAD` | P1 |
| AC4-02 | Parse `ci.yml` before (`git show origin/master:...`) and after: `on`, `concurrency`, `permissions`, workflow `env`, `jobs.quality`, `jobs.security` are deep-equal | oracle | git (S at execution) | test output | P1 |
| AC4-03 | `jobs.e2e` is deep-equal to master except exactly: `name`, `strategy.matrix`, the added `env.E2E_SHARD`, the test step's `run`, and the upload step's `with.name`. So `timeout-minutes` is 20, `fail-fast` is false, `needs`, `runs-on`, `services.postgres` (image digest), the cache step and key, and every other step are unchanged | oracle | git (S) | test output | P1 |
| AC4-04 | Named knobs by token: no `retries`, `workers`, `--workers`, `--retries`, `--repeat-each`, `--grep`, `--project`, `--only-changed` in ci.yml; `playwright.config.ts` still has `retries: process.env["CI"] ? 1 : 0` and no `workers`; the cache key still ends in `-${{ matrix.browser }}` (no shard in the key); `npm run vercel-build` still runs before the test step | negative scan | S | test output | P1 |
| AC4-05 | The test step is `npm run test:e2e -- --shard="$E2E_SHARD"`, the value reaches the shell through env, and no `run:` of the e2e job contains `${{` (no inline expression in a shell line) | error guessing (script injection hygiene) | S | test output | P1 |
| AC4-06 | The PR description names each unchanged item: `timeout-minutes: 20`, `fail-fast: false`, `retries`, `workers`, `E2E_BROWSER`, `E2E_ALL_BROWSERS`, the per-browser cache key, the `vercel-build` step, the Postgres service, and that `playwright.config.ts` is not touched | review | manual | PR body text | P1 |
| AC4-07 | The job comment in ci.yml points to architecture section 9.2 "CI time budget", and the stale comments (`one job per browser`, `Chromium only on pull requests`, the NUT-18 stopgap sentence) are brought in line with the new matrix | review | manual | diff | P3 |

### AC-5 Failure artifact: unique name per shard, uploaded on failure only (SEC-09)

| ID | Condition | Technique | Level | Evidence | Pri |
|----|-----------|-----------|-------|----------|-----|
| AC5-01 | Upload step has `if: failure()` and `with.name` exactly `playwright-report-${{ matrix.browser }}-${{ matrix.shard }}`, path `playwright-report`, `retention-days: 7`; the name uses `matrix.shard`, not `E2E_SHARD` (the value `1/4` contains `/`, which an artifact name cannot hold) | oracle | S | test output | P1 |
| AC5-02 | Over the push and PR lists the computed names are all distinct (a set of the same size as the list) | uniqueness | S | test output | P1 |
| AC5-03 | **Failure path (probe PR, never merged).** Branch `qa/NUT-114-fail-probe` from the story branch head, two synthetic specs that fail on purpose (`expect(1).toBe(2)`), placed so one lands in shard 1/2 and one in shard 2/2 (confirm first with `--list --shard=1/2` and `2/2`, because slices are contiguous in discovery order). Run A: only the shard 1 probe present. Run B: both present | state transition | P | run IDs, artifact list | P1 |
| AC5-04 | Run A: `e2e (chromium 1/2)` fails, `e2e (chromium 2/2)` still completes and passes (not cancelled: `fail-fast: false`), the run conclusion is failure, and the artifact list holds `playwright-report-chromium-1` only. Run B: both jobs fail and both `playwright-report-chromium-1` and `-2` exist, no upload conflict error in either job log | oracle | P | `gh api .../runs/<id>/artifacts` | P1 |
| AC5-05 | Green runs upload nothing: the artifact list of the story PR run and of the master run has no `playwright-report-*` entry | negative | CI | artifact list | P1 |
| AC5-06 | SEC-09 on the artifact: download one report; it contains `index.html` and `data/` only, no `playwright/.auth/user.json`, no `.env*`, no `test-results/` sibling; it holds only that shard's tests (a failing shard's report is its own, see EC-05) | error guessing | P | file listing | P1 |
| AC5-07 | Exploratory: use "Re-run failed jobs" on probe run B. A re-run of a shard that failed uploads the same artifact name again; record whether it ends in a 409 conflict. Informational: a possible `overwrite: true` is a change outside the ACs and goes to product-owner and architect, not into this story | exploratory | P | log | P3 |

## 3. Edge cases and cross-cutting conditions

| ID | Condition | How | Level | Pri |
|----|-----------|-----|-------|-----|
| EC-01 | **Shard imbalance.** Slices are contiguous and equal in count of non-statically-skipped tests; runtime `browserName` skips are counted as slots. Per engine record planned (`Running N`), executed, skipped, test-step time per shard, spread ratio, and the spec files in the slowest shard (from `--list --shard=i/n` once, L). Check the WebKit (207 skips) and Firefox (176 skips) maps first. Sensitivity: add one synthetic entry mentally at the front of the list and see which shard it pushes over (no run needed) | table, L | P2 |
| EC-02 | **Global setup per shard.** Every shard log shows the registration (global setup) pass; it launches the job's own engine (`tests/e2e-harness/global-setup-browser.test.ts` stays green); its time is part of the step and is subtracted when quoting per-test cost; each job has its own Postgres service and a random `uniqueCredentials("setup")`, so 9 registrations cannot collide. A shard whose setup fails is red as a whole: confirm the log makes that distinguishable from test failures | CI log read | P2 |
| EC-03 | **Order dependence.** Static scan of `e2e/**` for shared state across files: `mode: "serial"` groups (kept whole in one shard by Playwright), module-level mutable state, specs that read the outbox page, rate-limit counters, row counts or "the only user" assumptions. Evidence of absence: all shards green on the first master run and on the next run after another story shifts the boundaries. A red shard with no related change is logged as a test defect with the suspect pair of specs | scan, 2 runs | P2 |
| EC-04 | **A failing shard fails the job and the run.** Covered by AC5-04: Playwright exits non-zero, the step fails, the job is red, the run is red, sibling shards finish. Also: `--shard` with a bad value must fail loudly. At execution run `npx playwright test --list --shard=0/2` and `--shard=` locally and record that each errors instead of listing everything (a flag that is ignored would show as AC2-04) | L + P | P1 |
| EC-05 | **Report merge.** No blob reporter and no `merge-reports` exist in the repository (reporters are `list` and `html`); each shard writes its own `playwright-report`, so a failed shard's artifact covers that shard's tests only and triage opens the failing shard's report. Confirm by grep and by AC5-06. Not a defect: the ACs ask for per-shard artifacts. Open question OQ-1 below | grep + P | P3 |
| EC-06 | **Retries.** `retries: 1` in CI applies inside each shard, unchanged (AC4-04). A retried-then-passed test is `flaky`, counted per A-1. `forbidOnly` is on in CI, so a stray `test.only` fails every shard. A genuinely failing test costs its time twice in its shard; this affects red runs only and is not an AC-3 reading (green run only) | log read | P2 |
| EC-07 | **Cache.** All shards of one engine share the key `playwright-Linux-<version>-<engine>` (unchanged, AC4-04). First master run after merge should hit the existing caches (same key as before). On a miss, parallel shards each try to save and a "Unable to reserve cache" warning is expected and harmless; record hit or miss per job because a miss adds download time to AC-3 | log read | P3 |
| EC-08 | **Concurrency and queue.** A master push starts 11 jobs at once; read queue time (`createdAt` to `startedAt`) separately from wall time so a busy runner pool is not mistaken for a slow shard. Master pushes are not cancelled (`cancel-in-progress` is false on push), but a newer queued run replaces an older **pending** one; if the first run after merge is replaced, use the first run that completes | table | P3 |
| EC-09 | **Fixed overhead x 9.** Each job repeats install, `vercel-build` (migrate, seed, `next build`) and browser restore, about 1m15s. Record the overhead per job; it sets the floor of any shard count and the +8 billed minutes if the repository ever goes private | table | P3 |
| EC-10 | **Names.** No branch protection (404 today) and no reference to `e2e (` in `scripts/`, `.claude/agents`, `.claude/skills`, `docs/standards` (grep: none). Historical QA documents may keep the old names. Re-check protection at execution time | `gh api`, grep | P2 |
| EC-11 | **Local use unchanged.** `npm run test:e2e` without a flag still runs everything (no `E2E_SHARD` outside CI); README commands untouched (existing AC1-12 test) | read | P3 |
| EC-12 | **Events.** The two lists are chosen on `github.event_name == 'push'` only. `pull_request` (including Dependabot) gets Chromium only. `workflow_dispatch` is not a trigger of `ci.yml` (existing AC1-05 test) | S | P3 |

## 4. Existing tests that will turn red (hand-off to the developer, through the orchestrator)

Read from the code at `origin/master`; the set is confirmed by `npm test` on the developer's branch. Updating them is not weakening **if each new assertion is at least as strict as the old one** and still checks what the old one protected. QA reviews every change in these files for that at execution and rejects a loosened or deleted assertion.

| ID | File and case | Why it breaks | Acceptable replacement (equal or stricter) |
|----|---------------|---------------|---------------------------------------------|
| C-01 | `tests/e2e-harness/ci-browsers.test.ts` "is a matrix on the browser..." | `matrix.browser` no longer exists; the matrix is `include` | Read `matrix.include`; keep `fail-fast` false, `github.event_name == 'push'`, the three engines in the push list and Chromium only in the PR list |
| C-02 | `tests/acceptance/nut-16/ci-wiring.test.ts` AC7-01 "is Chromium on a pull request and ... one job each" | same | same as C-01 |
| C-03 | same file, AC7-01 "runs `npm run test:e2e`..." (`step.run === "npm run test:e2e"`) | the command now has `-- --shard="$E2E_SHARD"` | Match the exact new string `npm run test:e2e -- --shard="$E2E_SHARD"`, not a prefix |
| C-04 | `tests/acceptance/nut-11/ac3-e2e-job.test.ts` AC3-03 (`command === "npm run test:e2e"`) | same | same exact match |
| C-05 | `tests/acceptance/nut-12/ac2-drift.test.ts` AC2-10 (`indexOf("npm run test:e2e")` returns -1) | same | `findIndex` on the exact new string; keep "after `vercel-build`" |
| C-06 | `tests/config/nut-12-config.test.ts` AC-5 (`indexOf` and `order.indexOf("npm run test:e2e")`) | same | same |

Also check (not expected to break, listed so they are not overlooked): `ci-browsers.test.ts` "names the report after it" uses `toContain("name: playwright-report-${{ matrix.browser }}")`, which still passes as a prefix of the new name, so it would not catch a lost shard suffix; AC5-01 closes that gap. `tests/acceptance/nut-11/ac1-ci-quality-loop.test.ts` (job set, step order of `quality`, SHA pins, no `secrets.`) must stay green untouched.

## 5. Non-functional and security checks that apply

- **Security (SEC-09, reviewer-security overlap).** No `secrets.` and no hosted URL in the e2e job (existing AC7-04 test stays green); every `uses:` still pinned to a full SHA (existing AC1-05 test); no new `permissions`; the shard value is not interpolated into a shell line (AC4-05); report artifact contents (AC5-06).
- **Performance.** Section 9.2 budget, all in AC3-xx. No other NFR changes. No Lighthouse or k6 run (CI-only change, no product code).
- **Accessibility, UX.** Not applicable (no UI).
- **Product-code regression.** None expected; `src/**` and `e2e/**` have no diff (AC4-01). The full `npm test` is run on the final branch; e2e is the CI run itself.

## 6. CI evidence QA will collect

Read-only commands, repository `sankumar76/Nutrelia-App`, workflow `ci.yml`. Nothing is dispatched except the probe PR.

| Run | What it is | Feeds |
|-----|------------|-------|
| R0 | Baseline master push run **49495335035** (`e3c4df7`), unsharded | AC2-01, AC3-07 (per-test wall) |
| R1 | Story PR run, latest head SHA (record the ID and SHA) | AC1-05, AC1-07, AC2-06, AC3-06, AC5-05 |
| R2a, R2b | Probe PR runs A and B (throwaway, closed after; branch deletion left to the housekeeper) | AC5-03, AC5-04, AC5-06, AC5-07, EC-04 |
| R3 | **First green master push run after the merge** (record ID, SHA, whether it is the first run) | AC1-06, AC1-08, AC2-01..04, AC3-01..07, AC5-05, EC-01, EC-02, EC-07 |
| R4 | Next master push run after another Sprint 2 story merges (if any before the sprint regression) | EC-01, EC-03 (boundary shift), AC3 stability |

```
gh run list --repo sankumar76/Nutrelia-App --workflow ci.yml --branch master --event push --limit 5 --json databaseId,headSha,conclusion,createdAt
gh run view <id> --repo sankumar76/Nutrelia-App --json jobs --jq '.jobs[] | {id:.databaseId,name,conclusion,createdAt,startedAt,completedAt,steps:[.steps[]|select(.name|startswith("Run npm run test:e2e"))|{startedAt,completedAt}]}'
gh run view <id> --repo sankumar76/Nutrelia-App --job <jobId> --log | grep -E "Running [0-9]+ tests|[0-9]+ (passed|skipped|flaky|failed|did not run|interrupted)|E2E_(SHARD|BROWSER|ALL_BROWSERS)"
gh api repos/sankumar76/Nutrelia-App/actions/runs/<id>/artifacts --jq '.artifacts[].name'
git diff --name-only e3c4df7 <runSha> -- . ':!docs' ':!.github/workflows/ci.yml'      # A-2 precondition
```

**Evidence table to fill per run (R1, R3, R4), one row per job.** Columns: job name | conclusion | queue | wall | test step | `Running N` | passed | flaky | skipped | failed | cache hit | band. After the rows, one line per engine: sum of passed + flaky + skipped vs 1,237, slowest job, spread ratio, wall per executed test (test-step sum / executed sum), forecast and band.

**Budget reference (section 9.2, v1.0.14).** Green up to 12 min (`quality` and `security`: 9), Warn above (9), Act above 14 (10.5), Kill 20 (15). Expected after the change: Chromium 4.5 to 5 min, about 7.5 at the end of Sprint 2; WebKit 4.5 to 5 and about 7.5; Firefox 4.5 to 5 and about 8.5.

## 7. Exploratory charter (30 min, after the developer's G5)

Mission: try to make sharding lose, duplicate or mis-route a test, or hide a failure. Areas: (1) the matrix expression with the PR and push literals pasted into a scratch workflow check; (2) `--list --shard` for every shard with a bad value, an empty value, `n` larger than the test count, `i` above `n`; (3) where the contiguous slices cut the largest registry-driven specs (viewport matrix, axe, keyboard) and whether a cut falls inside a `serial` group; (4) reading the probe report for what a maintainer sees when one shard fails; (5) job log of one shard for anything that names another shard or engine. Findings go to the test report, not here.

## 8. Entry, exit and order of execution

- **Entry.** Developer G5 green with C-01..C-06 updated; PR open with the Dev Record including the AC-4 statement; R1 exists.
- **Order.** (1) Static and git cases AC1-01..04, AC4-01..05, AC5-01..02 in the new test file and `git` reads. (2) L cases AC2-02, AC2-03, EC-04 once memory allows. (3) R1 reads. (4) Probe PR R2a, R2b. (5) Full `npm test` regression on the final branch. (6) After the merge: R3 reads; the sprint regression gets the per-engine figures and the forecast.
- **Exit for the story gate (G6 + G7 lean).** ACCEPT when AC-1 (PR half), AC-2 (Chromium half), AC-4 and AC-5 pass, `npm test` is green with no weakened assertion, and no Sev-1 or Sev-2 is open. The push halves of AC-1 and AC-2 and all of AC-3 are recorded as **pending on R3** (PO amendment) and closed in the sprint regression; a failure there opens a defect against NUT-114 per section 2 "If AC-3 fails".

## 9. Open questions and issues for other roles

| ID | To | Item |
|----|----|------|
| OQ-1 | product-owner (informational, no block) | A merged Playwright report (blob reporter + `merge-reports` job) is not in the ACs. QA assumes per-shard reports are the intent. Say so if a merged report is wanted; it would be a new story |
| OQ-2 | product-owner | Confirm A-1: a test that passes on its retry counts as passed for AC-2 |
| OQ-3 | architect (informational) | Runtime `browserName` skips count as shard slots while static skips do not, so the engines with many skips may balance worse than Chromium. QA will measure (EC-01) before any ruling |
| OQ-4 | architect (informational) | Re-running only a failed shard re-uploads the same artifact name (AC5-07); decide only if it fails in practice |
| I-1 | developer, via orchestrator | Update C-01..C-06 in the same change (section 4); the AC-4 statement in the PR description names every item of AC-4 |
| I-2 | reviewer-performance | QA's per-test figures for the projection are 0.34 / 0.57 / 0.85 s per executed test (run 49495335035) until R3 refreshes them |
