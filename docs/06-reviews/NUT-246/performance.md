# Review Report — NUT-246 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...feat/NUT-246-bound-playwright-install` (PR [#158](https://github.com/sankumar76/Nutrelia-App/pull/158)) |
| Commit reviewed | a86d596ea73d3926d3785c00c13a8f58b6916df8 (net diff equals e783c89; 0e7809d is the temporary AC-5 commit, reverted) |
| Date | 2026-12-23 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change does what C109 needs. No setup step can now run longer than its 300 s step limit, and the two attempts of one step add up to 270 s or less by construction (attempt 1 ends by 140 s, attempt 2 ends by 260 s plus at most a 10 s kill, because `limit` is computed after the clean-up). In eight Chromium jobs on three runs the package step took 3 to 21 s (log line) and never needed more than one network attempt, against a master baseline of 12 to 47 s with outliers of 244 s and 801 s. Worst case per job recomputed from the logs is about 17m46s, under the 20 min kill. I found no Blocker, Critical or Major issue. The findings are three Minor items (an AC-6 wording that is close to a coin flip, a fallback trigger that will probably fire without a real problem, and a browser step whose second attempt does not continue the first) and four Info notes.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 4 |

## Checks Run
Read-only. No build, test, server, locked run or CI re-run was started.

| Check | Command | Result |
|-------|---------|--------|
| Diff and head | `git diff origin/master...HEAD --stat`, `git rev-parse HEAD` | 2 files (`ci.yml` +113/-6, new test file); head is a86d596 |
| Spec | architecture §9.2 "Setup-step bound" v1.0.33 (read from branch `docs/NUT-1-status-sprint-02`, it is not on `master` or on this branch yet) | rules 1 to 7 and "After C109 lands" read |
| ACs | Jira NUT-246 description | AC-1 to AC-6 and Testing Notes read |
| Run and step timings | `gh run view --json jobs`, `gh api .../actions/runs/<id>/attempts/1/jobs` | 3 runs, 4 run attempts, 8 e2e jobs |
| Job logs (stripped of escape codes into the session scratchpad) | `gh api --allow-escape-sequences .../actions/jobs/<id>/logs` | `playwright-setup` lines, cache keys, cloud and region, `Fetched`, `Get:` read for 8 jobs |
| Hit-path purity (AC-4) | `grep` for `apt-get update`, ` Get:N`, `Fetched N` in the 4 hit-path job logs | 0 matches in all 4 |
| Master baseline | step durations of runs 51166787858 and 51160736873 (old "Install Playwright browsers") | 18 jobs, listed in PRF-04 |
| Playwright downloader | read `node_modules/playwright-core/lib/coreBundle.js` (1.65.2), `downloadBrowserWithProgressBar` | no resume: see PRF-03 |

## Setup-step seconds per job per run (AC-6 evidence, PR side)
Log seconds are the `seconds=` field of the `playwright-setup` line. Step wall is from step timestamps (1 s resolution) and includes the sudo clean-up before attempt 1 and the copy after. Deb-cache restore is the step "Cache Playwright system packages". The browser step was skipped in every job (browser cache hit). All eight jobs are `ubuntu-26.04`.

| Run (head) | Job | Runner (cloud, region) | Deb key | `playwright-setup step=packages` line(s) | Step wall (s) | Deb-cache restore (s) | Job total (s) | Test step (s) |
|------------|-----|------------------------|---------|-------------------------------------------|---------------|-----------------------|---------------|---------------|
| 51250671690 attempt 1, e783c89, miss (AC-3) | chromium 1/2 | AWS, us-west-2 | `...a8f8c047a1302b58` | `path=network attempt=1 limit=130 seconds=21 result=ok` | 21 | 0 (not found; saved after job) | 324 | 240 |
| same | chromium 2/2 | Azure, westus2 | `...c685d6893aa9e394` | `path=network attempt=1 limit=130 seconds=8 result=ok` | 8 | 0 (not found; saved after job) | 305 | 239 |
| 51250671690 attempt 2, e783c89, hit (AC-4) | chromium 1/2 | Azure, southcentralus | `...c685...` | `path=cache attempt=1 limit=130 seconds=3 result=ok` | 3 | 1 | 392 | 319 |
| same | chromium 2/2 | AWS, us-west-2 | `...a8f8...` | `path=cache attempt=1 limit=130 seconds=15 result=ok` | 15 | 3 | 312 | 228 |
| 51254716312, 0e7809d, forced attempt-1 failure (AC-5) | chromium 2/2 | Azure, northcentralus | `...c685...` (hit) | `path=cache attempt=1 limit=130 seconds=0 result=fail`, then `path=network attempt=2 limit=260 seconds=11 result=ok` | 11 | 1 | 428 | 345 |
| same | chromium 1/2 | Azure, eastus | `...c685...` (hit) | `path=cache attempt=1 limit=130 seconds=0 result=fail`, then `path=network attempt=2 limit=260 seconds=8 result=ok` | 8 | 1 | 320 | 256 |
| 51256051118, a86d596 (final head) | chromium 1/2 | Azure, westus3 | `...c685...` | `path=cache attempt=1 limit=130 seconds=4 result=ok` | 5 | 1 | 347 | 274 |
| same | chromium 2/2 | AWS, us-east-1 | `...a8f8...` | `path=cache attempt=1 limit=130 seconds=13 result=ok` | 13 | 0 | 285 | 220 |

Reading of the table against the ACs:
- **AC-3:** both jobs `path=network`, 21 s and 8 s (limit 300 s), cache saved for both keys. Met.
- **AC-4:** both jobs `path=cache attempt=1 result=ok`, 3 s and 15 s (limit 60 s), no `apt-get update`, `Get:` or `Fetched` line. Met, also on the final head (4 s, 13 s).
- **AC-5:** attempt 2 shows `limit=260` (above 130), both jobs green. Met. A fast first failure gives attempt 2 the whole budget, as rule 3 says.
- **Sum of two attempts per step:** 11 s and 8 s in the observed retry. By construction the maximum is 270 s (130 s plus a 10 s kill, the clean-up, then `limit = 260 - SECONDS` plus a 10 s kill), which leaves 30 s of the 300 s step limit for the copy and the marker. Met (QLT-05 agrees).
- **Key stability:** the key is set by the cloud, not the shard or region. Three AWS jobs all got `a8f8c047a1302b58`, five Azure jobs in five regions all got `c685d6893aa9e394`. The cache never mixed variants.

AC-6 could not be filled at review time (post-merge, NUT-253). The first `master` push run is now recorded in "AC-6 evidence (post-merge, NUT-253)" below. The later pushes (hit path) are still to be added there.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | Jira NUT-246 AC-6; architecture §9.2 "After C109 lands" | AC-6 ("the next `master` push run shows the hit path on every job") | The key varies by cloud (AWS `a8f8...`, Azure `c685...`). A job gets the hit path only if an earlier run saved its engine and cloud variant. Master saves only the variants that happened to run on the first push. With the observed mix (3 AWS of 8 jobs, so p(AWS) about 0.4, an estimate from a small sample) and 2, 3 and 4 shards for Chromium, WebKit and Firefox, the chance that all 9 jobs of the second push hit is about 42% (2 shards 0.64, 3 shards 0.77, 4 shards 0.86). The expected share of hit jobs is about 87% (about 1 network job of 9). | A correct implementation fails AC-6 as worded more often than it passes it. That is a measurement problem, not a defect in the workflow, but it will cost a re-run or a debate at the T7 gate. | Reword AC-6: "every job whose engine and cloud key was saved by an earlier push shows the hit path; every setup step is 5 min or less; the table records path and seconds per job". Owner: product-owner, with solution-architect. Optional design change (architect): key on a hash of only the packages Playwright installs, so both clouds can share a key. That goes against the "exact key" rule 4 and needs the architect's ruling. |
| PRF-02 | Minor | architecture §9.2 "After C109 lands" (fallback trigger) | Rule: "network path in more than a third of a sprint's `master` push e2e jobs" | The count includes misses the design causes: the first `master` push after merge (9 of 9 jobs, because `master` cannot read PR caches) and the first push after each runner-image or Playwright change (the key changes). Estimate for a sprint of 12 `master` pushes (108 jobs): first push 9, each image rotation about 9 plus about 1 more per later push, steady state about 1 per push. One rotation gives about 28 network jobs (26%), two rotations about 38 (35%). All numbers are estimates. | The trigger can fire with no real mirror problem, and QA will have to argue it down each sprint. It would send the architect to option (b) (a container image and an ADR) for nothing. | Count only network-path jobs whose key had already been saved (a fail-over from a broken hit, QLT-01) or whose `seconds` exceed a stated value (for example 60 s); state that the first push after a key change is excluded. Owner: solution-architect. QA applies it in `sprint-NN-regression.md`. |
| PRF-03 | Minor | `.github/workflows/ci.yml:243-269` (step "Install Playwright browser"), architecture §9.2 rule 3 | Rule 3 ("attempt 2 continues attempt 1's download"); D-071 (2) | The shared 260 s budget is justified by apt resuming a partial download. The browser step has no resume. In Playwright 1.65.2, `downloadBrowserWithProgressBar` (`coreBundle.js:34076-34105`) makes a fresh temp directory per run, downloads the whole archive and deletes the partial file on error. So after a full 130 s attempt 1, attempt 2 starts from zero and gets only about 115 to 125 s (`260 - SECONDS`). The second attempt is shorter than the first, so a slow but moving download that needs more than about 130 s fails both attempts: the v1.0.31 shape that D-071 (2) fixed for packages. Playwright also retries 5 times inside one run, so the outer retry adds little for stalls. | Cold path: the step runs only on a browser cache miss (a Playwright version change, or an evicted cache), about a few times a month, and the CDN is not the mirror that stalled on 22 Dec. When it does miss, the first `master` push after a Playwright bump runs it in all 9 jobs. Archive sizes were not measured here (estimate: 100 to 250 MB per engine), so the lowest passing rate is roughly 1 to 2 MB/s, per attempt. | In the browser step give attempt 1 most of the budget instead of splitting it (for example one attempt of up to 250 s, or attempt 1 of 200 s and attempt 2 only when attempt 1 fails fast), and amend rule 3 to say the "continue" clause applies to the package step only. Owner: solution-architect (rule), developer (script). No change needed to merge. |
| PRF-04 | Info | `.github/workflows/ci.yml:196-206` | AC-6 reading | On a healthy mirror the hit path is not faster than the miss path: hit 3 to 15 s (plus 0 to 3 s of cache restore), miss 8 to 21 s. The cost is mostly `dpkg` triggers (font caches), the same on both paths: AWS hit 13 to 15 s, Azure hit 3 to 4 s. The old step on `master` was 12 to 47 s for 9 jobs of run 51166787858 (median 20 s) and 12 to 244 s for 9 jobs of run 51160736873 (median 31 s, one outlier of 244 s); on the NUT-225 PR run it was 801 s. | The gain is the removal of the tail (the 244 s and 801 s cases), not a lower typical time. Do not judge AC-6 on the median. | Judge AC-6 on the maximum and on the 5 min bound, not on the median. No change. |
| PRF-05 | Info | `.github/workflows/ci.yml:119` (`E2E_ALL_BROWSERS`), AC-3 to AC-5 | AC-6 | PR runs use Chromium only, so no Firefox or WebKit setup step has run on this change. WebKit's packages are about 140 MB and Firefox's about 55 MB (architecture §9.2 rule 3, from run 51160736873), against 22 MB for Chromium. Their hit path installs more packages with one `dpkg -i`; the first real runs are the first and next `master` push. A failed hit falls back to the network inside the bound, so the risk is time, not a red run. | Expect the first `master` push to show `path=network` for all 9 jobs. WebKit on a slow route needs about 570 kB/s to pass a miss (architecture §9.2), against about 1.7 MB/s seen in the worst old WebKit step (82 s). | Record Firefox and WebKit rows (path, seconds, cache-restore seconds) in the AC-6 table. No change. |
| PRF-06 | Info | `.github/workflows/ci.yml:91` (`timeout-minutes: 20`), `:179-180`, `:243-245` | Rule 6; architecture §9.2 "CI time budget" | Worst case recomputed from the logs: job start to the setup steps 47 to 64 s, packages step at most 300 s, browser step at most 300 s (only on a browser cache miss), the largest test step seen on `master` 382 s (run 51160736873, WebKit 3/3), artifact and post about 20 s: about 1066 s, 17m46s (structural, 270 s per step: 16m46s). Under the 20 min kill with 134 s to spare. With worst-case setup the test step can grow to about 516 s (8m36s) before the job could breach 20 min; it is 382 s now. Cache footprint (estimate): about 0.43 GB per key generation (2 clouds x 22 + 55 + 140 MB), a new generation per runner-image or Playwright change, well under the 10 GB repository limit with LRU eviction. A broken hit entry is never replaced (QLT-01), so it costs one failed attempt 1 plus a network install (8 to 21 s per job) until the key changes. | None now. The headroom matters if one engine's test step passes about 8 min together with a double setup miss. | None required. Keep reading the setup time per job in the sprint regression (AC-6, T7). |
| PRF-07 | Info | `.github/workflows/ci.yml:186-189`, `:247-250` | Observability for performance | The log line per attempt exists, with `limit` and `seconds`. It is only in the raw job log, so AC-6 (9 jobs per run, two runs, plus QA's sprint count) needs 9 log downloads per run. | Slow evidence gathering, no runtime cost. | Optionally also append the same line to `$GITHUB_STEP_SUMMARY`, so the table can be read from the run summary. The shape test that pins the line would need to follow. Not needed for merge. |

<details><summary>Detailed notes</summary>

### PRF-01 hit-rate arithmetic (estimate)
Assume each job lands on AWS with probability p = 0.4 and on Azure with q = 0.6, independently, and that no key changed between the two pushes. For an engine with n shards, the next push hits on every job if every job's cloud was seen in the first push. P = P(both clouds seen) + P(only AWS seen) x p^n + P(only Azure seen) x q^n.
- n = 2: 0.48 + 0.16 x 0.16 + 0.36 x 0.36 = 0.635
- n = 3: 0.72 + 0.064 x 0.064 + 0.216 x 0.216 = 0.771
- n = 4: 0.845 + 0.0256 x 0.0256 + 0.1296 x 0.1296 = 0.862
- All 9 jobs: 0.635 x 0.771 x 0.862 = 0.42

Expected share of jobs that hit on the second push: (2 x 0.76 + 3 x 0.875 + 4 x 0.93) / 9 = 0.87. Later pushes converge to 100% until a key changes. p comes from 3 AWS of 8 jobs, so it is only an estimate; the conclusion (well under certain) holds for any p between 0.2 and 0.8.

### PRF-03 evidence
`node_modules/playwright-core/lib/coreBundle.js:34084-34098`: `mkdtemp(... "playwright-download-")`, then for attempts 1 to 5: download to `zipPath`; on error `unlink(zipPath)` and `removeFolders([browserDirectory])`. There is no `Range` or partial-file reuse. The apt side is different: apt keeps `/var/cache/apt/archives/partial/` and resumes (architecture §9.2 rule 4).

### Not run
The path "attempt 1 times out in the middle of a real `apt-get` download, then attempt 2 resumes the partial file" has no CI evidence: AC-5 forced a failure at 0 s on the hit path, so the shared-budget resume (the point of D-071 (2)) is covered only by the stub tests. The architecture's arithmetic for it is sound (QLT-05) and a failure there is bounded, so I do not raise it as a finding. If the team wants evidence, one throwaway run with `timeout 3s` on the network attempt 1 would show it; I did not ask for one because AC-5 does not require it.

### Cross-references
QLT-01 (a broken cache entry is never replaced), QLT-05 (budget arithmetic) and QLT-06 (`pkill -x` does not reach apt's `http` method) are the quality reviewer's and are consistent with the numbers above. Nothing here touches the security reviewer's points. The same unbounded `--with-deps` install in `nfr.yml` is already tracked in [#160](https://github.com/sankumar76/Nutrelia-App/issues/160).
</details>

## Reviewer-specific tables
**Performance: NFR impact**

| NFR / budget | Risk | Findings |
|--------------|------|----------|
| C109 / D-070 (3): no setup step over 5 min, job never ends at the 20 min kill because of a mirror stall | Low. Met by construction (270 s per step, 300 s hard limit) and shown on 8 jobs (3 to 21 s). | PRF-03 (cold path, browser step), PRF-06 |
| CI time budget, architecture §9.2 (Green up to 60%, Warn above 60%, Act above 70% of the 20 min timeout) | Low. Setup is 1% to 5% of a job on every path observed (3 to 21 s of 285 to 428 s). Worst case 17m46s. | PRF-04, PRF-06 |
| NFR-07 (e2e on Chromium, WebKit, Firefox on every `master` push, engine set never cut) | Low. No test, engine or viewport is changed. Firefox and WebKit paths not yet run with this change. | PRF-05 |
| RISK-018 / fallback trigger (network path in more than a third of `master` jobs) | Medium for a false trigger: design-caused misses are counted. | PRF-01, PRF-02 |
| Product NFRs (page latency, LCP, API p95, data volumes) | None. CI only, no application code. | n/a |

## AC-6 evidence (post-merge, NUT-253)

Recorded 2026-12-23 by reviewer-performance, read-only from the logs of `master` push run [51311835241](https://github.com/sankumar76/Nutrelia-App/actions/runs/51311835241) (head `1d4b355`, the squash merge of PR #158, 11 of 11 jobs green). Nothing was re-run. AC-6 wording is the reworded one (consistency-report 8.20.13, commit 49e2a99; Jira NUT-246 comment 15793).

Sources: job logs through `gh run view --log` (the lines `playwright-setup`, `Cache not found`, `Cache saved`, `Failed to save`, `Region:`, `Cloud:`) and step timings through `gh run view --json jobs`. Note for the next reader: in `gh run view --log` every step of these e2e jobs is labelled `UNKNOWN STEP`, so pick the lines by their text, not by step name. All 9 e2e jobs ran on image `ubuntu-26.04`, version `20261214.36.1`, Playwright `1.65.2`. The key is `playwright-debs-Linux-X64-1.65.2-<engine>-<dpkg-state>`; the table shows the dpkg-state part. Browser step: skipped in all 9 jobs (the browser cache `playwright-Linux-1.65.2-<engine>` hit), so there is no `step=browser` line. Step wall is the "Install Playwright system packages" step (1 s resolution, includes the clean-up before and the copy after the attempt).

| Job (engine shard) | Runner (cloud, region) | dpkg-state | Deb cache at start | `playwright-setup step=packages` line | Step wall (s) | Cache saved at job end | Test step (s) | Job total (s) |
|--------------------|------------------------|------------|--------------------|----------------------------------------|---------------|------------------------|---------------|---------------|
| chromium 1/2 | Azure, westus3 | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=12 result=ok` | 12 | no: "Unable to reserve ... another job may be creating this cache" (chromium 2/2 saved it) | 266 | 345 |
| chromium 2/2 | Azure, westus | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=15 result=ok` | 15 | **yes** (10:49:50) | 254 | 340 |
| firefox 1/4 | Azure, westus3 | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=13 result=ok` | 13 | **yes** (10:48:54) | 204 | 284 |
| firefox 2/4 | Azure, northcentralus | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=12 result=ok` | 12 | no: unable to reserve (firefox 1/4 saved it) | 271 | 347 |
| firefox 3/4 | **AWS**, us-west-2 | `a8f8c047a1302b58` | not found | `path=network attempt=1 limit=130 seconds=29 result=ok` | 29 | **yes** (10:48:45) | 172 | 267 |
| firefox 4/4 | Azure, westus | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=12 result=ok` | 12 | no: unable to reserve (firefox 1/4 saved it) | 307 | 394 |
| webkit 1/3 | Azure, centralus | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=27 result=ok` | 27 | **yes** (10:49:54) | 257 | 343 |
| webkit 2/3 | Azure, eastus2 | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=31 result=ok` | 32 | no: unable to reserve (webkit 1/3 saved it) | 278 | 372 |
| webkit 3/3 | Azure, westus2 | `c685d6893aa9e394` | not found | `path=network attempt=1 limit=130 seconds=25 result=ok` | 25 | no: unable to reserve (webkit 1/3 saved it) | 378 | 472 |

Each job logged exactly one `playwright-setup` line: no attempt 2, no `result=fail`, no `::warning::` or `::error::` from the step. Deb-cache restore step 0 to 1 s (a miss). Post-step save time 2 to 3 s on the four jobs that saved. The other five "Failed to save" lines are the expected race of shards that share one key (the first to finish reserves it); they are not failures and the job result is not affected.

### First-push conditions of AC-6

| Condition (reworded AC-6, first `master` push) | Evidence | Result |
|-----------------------------------------------|----------|--------|
| All 9 e2e jobs green | Run conclusion `success`; 9 of 9 e2e jobs plus `quality` and `security` (11 of 11) | Met |
| Every setup step 5 min or less | Longest packages step 32 s (webkit 2/3); longest `seconds=` 31 s; one attempt per job; browser step skipped in all 9. 300 s step limit: at most 11% used | Met |
| Network path expected | 9 of 9 `path=network attempt=1 result=ok`; 9 of 9 `Cache not found for input keys: playwright-debs-...` (the new key had no earlier master entry; PR-run caches are not readable from `master`) | Met |

**The first-push part of AC-6 is met.** AC-6 as a whole stays open until the later pushes show the hit path (below).

### Engine and key combinations now saved on `master`

Saved by this run (Cache saved lines, all on the first-push run):

| Engine | dpkg-state | Typical runner | Saved by | Full key |
|--------|------------|----------------|----------|----------|
| chromium | `c685d6893aa9e394` | Azure | chromium 2/2 | `playwright-debs-Linux-X64-1.65.2-chromium-c685d6893aa9e394` |
| firefox | `c685d6893aa9e394` | Azure | firefox 1/4 | `playwright-debs-Linux-X64-1.65.2-firefox-c685d6893aa9e394` |
| firefox | `a8f8c047a1302b58` | AWS | firefox 3/4 | `playwright-debs-Linux-X64-1.65.2-firefox-a8f8c047a1302b58` |
| webkit | `c685d6893aa9e394` | Azure | webkit 1/3 | `playwright-debs-Linux-X64-1.65.2-webkit-c685d6893aa9e394` |

Not saved yet: chromium with `a8f8c047a1302b58` and webkit with `a8f8c047a1302b58` (the only AWS job this run was firefox 3/4). The AWS key is the one the PR runs saw (PRF-01), so an AWS chromium or WebKit job on the next push would legitimately take the network path.

### What the next `master` push must show (how to judge it)

Same Playwright version and same runner image are assumed. For each of the 9 e2e jobs, read the `dpkg-state` and engine from its `Cache hit for:` or `Cache not found for input keys:` line for `playwright-debs-...`, then check:

1. **Key is in the saved list above:** the job must show `Cache hit for: playwright-debs-...` and `path=cache attempt=1 limit=130 ... result=ok`, with a small `seconds` (PR runs showed 3 to 15 s; PRF-04). A `path=network` line here is a failure of AC-6 and points at QLT-01 (broken or missing entry) or at cache eviction. An attempt 2 is also a finding.
2. **Key is not in the saved list** (AWS chromium or WebKit, or any new `dpkg-state` or Playwright version): `path=network` is correct, the job is a warm-up job and should save the key. It does not count against AC-6. If the whole key set changed (image or Playwright version), treat the run as a new first push and do not count it among the allowed warming pushes unless the PO rules otherwise.
3. **Met when** every engine has shown `path=cache` on at least one job and no job whose key was already saved took the network path. Up to 3 further pushes may warm the rest. Firefox covers both clouds; chromium needs one Azure job, WebKit one Azure job. Estimate: with 1 AWS job of 9 here and 3 of 8 in the PR runs, the chance that both chromium jobs (or all three WebKit jobs) land on AWS in one push is about 4% to 16% (chromium) and 1% to 6% (WebKit); over up to 3 further pushes this is unlikely to block.
4. Still true on that run: every packages step 5 min or less, all 9 e2e jobs green. Record the table in the same form, with the `Cache saved` lines, so the saved list can be updated.

Cache entries also expire when unused for 7 days (GitHub's documented behaviour, not checked here). A master push after a long gap can therefore miss on a saved key. If that is the only explanation, say so in the record rather than reading it as a defect.

### Second `master` push (run 2), recorded 2026-12-23 by reviewer-performance (NUT-253)

Run [51319540024](https://github.com/sankumar76/Nutrelia-App/actions/runs/51319540024), event `push`, branch `master`, head `01f4dcf` (the NUT-116 squash merge), conclusion `success`, 11 of 11 jobs green (9 e2e, `quality`, `security`). Read only from the job logs (`gh run view --log`), the job and step timings (`gh run view --json jobs`) and `gh cache list`. Nothing was re-run. As in run 1, every step is labelled `UNKNOWN STEP` in the log, so lines were picked by their text.

**Did the key inputs change since run 1?** No.

| Input | Run 1 (`1d4b355`) | Run 2 (`01f4dcf`) | Same? |
|-------|-------------------|-------------------|-------|
| Playwright version | 1.65.2 | 1.65.2 (key text `1.65.2`; `package-lock.json` still resolves `@playwright/test` 1.65.2) | yes |
| Runner image | `ubuntu-26.04`, `20261214.36.1` | `ubuntu-26.04`, `20261214.36.1` (all 9 jobs) | yes |
| dpkg-state | `c685d6893aa9e394` (Azure), `a8f8c047a1302b58` (AWS) | `c685d6893aa9e394` on all 9 jobs (all Azure) | yes |
| CI files (`.github/**`, `scripts/**`, `playwright.config.ts`) | n/a | 0 files changed between `1d4b355` and `01f4dcf` | yes |

NUT-116 did change `package.json` (+1 line, `@sentry/nextjs` 11.27.0) and `package-lock.json` (large). Neither touches Playwright or the key text: the key is built from the Playwright version and the dpkg state, not from the lockfile hash. The new dependencies did not move the dpkg state either (`c685d6893aa9e394` is unchanged).

| Job (engine shard) | Runner (cloud, region) | dpkg-state | Key in saved list before run? | Deb cache at start | `playwright-setup step=packages` line | Step wall (s) | Cache saved at job end | Test step (s) | Job total (s) |
|--------------------|------------------------|------------|-------------------------------|--------------------|----------------------------------------|---------------|------------------------|---------------|---------------|
| chromium 1/2 | Azure, eastus | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=2 result=ok` | 2 | no (hit on primary key) | 249 | 310 |
| chromium 2/2 | Azure, eastus | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=5 result=ok` | 5 | no (hit on primary key) | 291 | 364 |
| firefox 1/4 | Azure, eastus2 | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=5 result=ok` | 5 | no (hit on primary key) | 205 | 268 |
| firefox 2/4 | Azure, eastus2 | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=7 result=ok` | 8 | no (hit on primary key) | 226 | 297 |
| firefox 3/4 | Azure, westcentralus | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=3 result=ok` | 3 | no (hit on primary key) | 200 | 260 |
| firefox 4/4 | Azure, westus3 | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=4 result=ok` | 4 | no (hit on primary key) | 234 | 294 |
| webkit 1/3 | Azure, centralus | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=13 result=ok` | 13 | no (hit on primary key) | 270 | 343 |
| webkit 2/3 | Azure, eastus | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=11 result=ok` | 11 | no (hit on primary key) | 294 | 369 |
| webkit 3/3 | Azure, eastus2 | `c685d6893aa9e394` | yes | **hit** | `path=cache attempt=1 limit=130 seconds=32 result=ok` | 32 | no (hit on primary key) | 333 | 432 |

Totals: 9 of 9 `Cache hit for: playwright-debs-Linux-X64-1.65.2-<engine>-c685d6893aa9e394`; 9 of 9 `path=cache attempt=1 result=ok`; 0 `path=network`; 0 `attempt=2`; 0 `result=fail`; 0 `Cache not found` for the deb key; 0 `Failed to save`. The browser cache (`playwright-Linux-1.65.2-<engine>`) also hit on all 9 jobs, so the browser step was skipped (no `step=browser` line). The `::warning::` and `::error::` strings that a plain grep finds are the text of the step's script echoed by the log, not emitted annotations; the only `Warning:` in the logs is the Next.js build message "A Node.js API is used (process.exit at line: 28) which is not supported in the Edge Runtime" (`src/instrumentation.ts`). Run 1 had the same message at line 20, so it is not new and not part of the setup step (see "Issues for other roles").

Seconds: packages step 2 to 32 s (median 5 s; run 1 was 12 to 32 s, median 15 s). Longest 32 s, which is 12% of the 260 s budget and 11% of the 300 s step limit. Cloud mix: 9 of 9 Azure, no AWS job.

### AC-6 verdict: MET

| Condition (reworded AC-6, consistency-report 8.20.13) | Evidence | Result |
|-------------------------------------------------------|----------|--------|
| Every job whose engine and dpkg key were saved by an earlier `master` push shows `path=cache attempt=1 result=ok` | All 9 jobs carry `c685d6893aa9e394`, which was saved for chromium, firefox and webkit by run 1. All 9 show `path=cache attempt=1 result=ok` | Met |
| No job with a saved key took the network path or needed attempt 2 | 0 `path=network`, 0 `attempt=2`, 0 `result=fail` | Met |
| Every engine has hit on at least one job | chromium 2 of 2, firefox 4 of 4, webkit 3 of 3 | Met |
| A job with an unsaved key may use the network path | No such job in this run (no AWS runner) | Not exercised |
| Warming pushes used: 1 of 3 allowed (run 2 is the first of the further pushes) | No more pushes needed | Met |
| Every setup step 5 min or less, all e2e jobs green | Longest packages step 32 s; 9 of 9 e2e green | Met |

**AC-6 is MET on the second `master` push.** No further warming push is required. This is the cache-hit evidence that T7 (NUT-253) asked for.

What this does not show (no change to the verdict):
- The AWS combinations `chromium + a8f8c047a1302b58` and `webkit + a8f8c047a1302b58` are still unsaved, and the saved `firefox + a8f8c047a1302b58` entry has not been read yet (`gh cache list`: created 10:48:45Z, last accessed 10:48:45Z). A future `master` job that lands on AWS with chromium or WebKit will correctly take the network path and save the key. Under the AC-6 rule that is a warm-up job, not a failure. Reviewers of later runs should read the `Cache not found for input keys:` line for the dpkg-state before judging it (PRF-01, PRF-02).
- Cache entries expire after 7 days without use (GitHub's documented behaviour, not checked here). The four entries were last accessed on 2026-12-23 (the three `c685...` entries at 11:27 UTC), so they stay warm as long as a `master` push happens within 7 days.

### Saved-key list after run 2

Run 2 saved nothing (all 9 jobs hit on the primary key and skip the save). The list is unchanged; "last accessed" is from `gh cache list --key playwright-debs --ref refs/heads/master`.

| Engine | dpkg-state | Typical runner | Size | Created (UTC) | Last accessed (UTC) | Full key |
|--------|------------|----------------|------|---------------|---------------------|----------|
| chromium | `c685d6893aa9e394` | Azure | 21.07 MiB | 10:49:50 | 11:27:29 | `playwright-debs-Linux-X64-1.65.2-chromium-c685d6893aa9e394` |
| firefox | `c685d6893aa9e394` | Azure | 52.09 MiB | 10:48:54 | 11:27:25 | `playwright-debs-Linux-X64-1.65.2-firefox-c685d6893aa9e394` |
| firefox | `a8f8c047a1302b58` | AWS | 52.12 MiB | 10:48:45 | 10:48:45 (not read yet) | `playwright-debs-Linux-X64-1.65.2-firefox-a8f8c047a1302b58` |
| webkit | `c685d6893aa9e394` | Azure | 133.54 MiB | 10:49:54 | 11:27:29 | `playwright-debs-Linux-X64-1.65.2-webkit-c685d6893aa9e394` |

### Observations from run 2 (no finding raised)

- **WebKit gains little from the cache path (Info, supports PRF-04).** The cache path still runs dpkg to unpack and configure the packages (about 134 MB of debs for WebKit), so it removes the download, not the install. WebKit 1/3 and 2/3 took 13 s and 11 s (run 1 network: 27 s and 32 s), but WebKit 3/3 took 32 s on the cache path (run 1 network: 25 s), almost all of it in `Setting up ...` and `Processing triggers` lines. Chromium (21 MiB) and Firefox (52 MiB) dropped to 2 to 8 s. The 32 s is 12% of the 260 s budget and about 7% of that job's 432 s total, so it needs no action; it only says the saving for WebKit is not guaranteed.
- **PR-side numbers still hold.** Packages step on the hit path (2 to 32 s) sits in the 3 to 15 s range seen on PR runs for chromium and firefox, with the WebKit outlier above.

### Issues for other roles
- developer / solution-architect (Info, not a finding against this story): the Next.js build warning about `process.exit` in `src/instrumentation.ts` (Edge Runtime) appears in every job of run 2 (line 28) and appeared in run 1 (line 20). It is a build message, not a CI cache matter; whether it needs a guard is the owner's call.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-246/performance.md` (in worktree `wt-s3-dev246`, not committed or pushed)
- Jira / GitHub updates: Jira comment on NUT-246 (see below); no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none. Assumption: p(AWS) about 0.4 for the PRF-01 estimate (3 of 8 jobs).
- Risks raised: none new; PRF-02 touches RISK-018's fallback trigger
- Verdict: **APPROVE WITH COMMENTS**. Findings: Blocker 0, Critical 0, Major 0, Minor 3 (PRF-01, PRF-02, PRF-03), Info 4 (PRF-04 to PRF-07)
- Recommended next agent: orchestrator to consolidate. PRF-01 and PRF-02 go to product-owner and solution-architect (AC-6 wording and the fallback-trigger count, before T7 / NUT-253). PRF-03 goes to solution-architect (rule 3 wording) and, if accepted, the developer; none blocks the merge. After the merge, reviewer-performance or QA fills the AC-6 table for the first and next `master` push runs.
