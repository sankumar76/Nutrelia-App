# NUT-114 post-merge reading (first master push run)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Merge | PR #98 squash-merged as `1e312b5` (`ci(e2e): shard the e2e job per browser (PRF-02) [NUT-114]`) |
| Run read | CI [49661120525](https://github.com/sankumar76/Nutrelia-App/actions/runs/49661120525), `push`, head `1e312b5`, conclusion **success**, read with `gh` (read-only; no local process) |
| Baseline | run 49495335035 on `e3c4df7`, unsharded (Chromium 1,237 / 1,226 passed / 11 skipped; Firefox 1,061 + 176; WebKit 1,030 + 207) |
| Date | 2026-12-15 |
| Test report | `docs/07-qa/NUT-114-test-report.md` on the PR branch (rounds 1 and 2) |
| **Result** | **All post-merge criteria met. No defect.** Recommendation: NUT-114 **Done** |

A-2 precondition (baseline still applies): `git diff --name-only e3c4df7 1e312b5 -- . ':!docs' ':!.github/workflows/ci.yml' ':!tests' ':!README.md'` is empty. The three commits since the baseline (`5bcd06d`, `67ebdf8`, `1e312b5`) touch only tests, CI and docs, so the planned and skipped counts must equal the baseline, and they do.

## AC-1 push half: exactly 9 e2e jobs (Pass)
Jobs on the run: `quality`, `security` and exactly nine `e2e (...)` jobs, all success: `chromium 1/2`, `chromium 2/2`, `webkit 1/3`, `webkit 2/3`, `webkit 3/3`, `firefox 1/4`, `firefox 2/4`, `firefox 3/4`, `firefox 4/4`. Every job env shows `E2E_ALL_BROWSERS: true`, `E2E_BROWSER` of its own engine and `E2E_SHARD` of its own slice. Each log says `shard i of n` with the right n. Foreign-engine tags (`[firefox]` / `[webkit]` / `[chromium]` from another engine) counted in three logs (WebKit 1/3, Firefox 1/4, Chromium 1/2): 0 in each. Every job restored its per-engine Playwright cache on the unchanged key (`playwright-Linux-1.65.2-<engine>`, hit, no save).

## AC-2 test sums per engine (Pass, equal to baseline)
| Engine | Shard (planned) | Passed | Skipped | Sum planned | Sum passed | Sum skipped | Failed / flaky |
|--------|-----------------|--------|---------|-------------|------------|-------------|----------------|
| Chromium | 1/2 (614), 2/2 (623) | 613, 613 | 1, 10 | 1,237 | **1,226** | **11** | 0 / 0 |
| WebKit | 1/3 (410), 2/3 (408), 3/3 (419) | 340, 323, 367 | 70, 85, 52 | 1,237 | **1,030** | **207** | 0 / 0 |
| Firefox | 1/4 to 3/4 (307 each), 4/4 (316) | 250, 236, 283, 292 | 57, 71, 24, 24 | 1,237 | **1,061** | **176** | 0 / 0 |

Every shard's passed + skipped equals its planned count, so no failed, flaky, interrupted or did-not-run test exists, and nothing ran twice or was dropped. Note for readers of the raw logs: a few `✘` lines appear (for example `AC3-14 DEF-005`, `AC5-02 ... DEF-016`, `required-fields` R-1). They are `test.fail()` known-defect markers, expected failures counted as passed. The baseline run has the same kind of lines (21), so this is not new.

## AC-3 job time (Pass): every job at most 12 min
| Job | Wall | Playwright test step |
|-----|------|----------------------|
| `e2e (webkit 1/3)` | 6m01s | 4.3 min |
| `e2e (chromium 1/2)` | 5m58s | 4.7 min |
| `e2e (webkit 2/3)` | 5m21s | 3.9 min |
| `e2e (chromium 2/2)` | 5m02s | 3.8 min |
| `e2e (webkit 3/3)` | 5m14s | 3.7 min |
| `e2e (firefox 4/4)` | 5m02s | 3.7 min |
| `e2e (firefox 1/4)` | 4m58s | 3.6 min |
| `e2e (firefox 2/4)` | 4m37s | 2.8 min |
| `e2e (firefox 3/4)` | 4m00s | 2.5 min |
| `quality` / `security` | 3m52s / 0m23s | n/a |

Queue time is apart from wall: every e2e job started within about 3 s of `quality` finishing. The workflow run itself waited in the queue behind the earlier master run (`67ebdf8`) from 22:15:59 to 22:18:44; that is queue time, not job time, and is not counted.
- **Band (AC3-02):** Green for every engine. Slowest job per engine: Chromium 5m58s, WebKit 6m01s, Firefox 5m02s, against Green up to 12 min. `quality` and `security` are Green (at most 9 min).
- **Tripwire (reviewer-performance, > 8 min for any engine's slowest job): not tripped.** The slowest job anywhere is 6m01s (WebKit 1/3), about 2 min under the tripwire and 6 min under the AC-3 line. The projection holds.
- **Imbalance R-3 / AC3-04** (slowest vs fastest test step; reported, no pass line): Chromium 4.7 / 3.8 = **1.24**; WebKit 4.3 / 3.7 = **1.16**; Firefox 3.7 / 2.5 = **1.48** (just under the 1.5 raise-to-reviewer-performance line; Firefox 3/4 and 4/4 are the extremes, with 24 runtime skips each against 57 and 71 in shards 1 and 2). No finding raised; Firefox is the one to watch.
- **Floor AC3-05 (test step under 3 min, informational):** Firefox 2/4 (2.8 min) and Firefox 3/4 (2.5 min). Both are under the floor, as the design predicted ("already close"). Their job walls are 4m37s and 4m00s, because fixed overhead (about 1m15s plus global setup) per job dominates. This is a signal that Firefox should not get more shards; it is not a failure.
- **Forecast AC3-07:** inputs recorded above (slowest wall per engine, imbalance ratios). The forecast calculation goes into `sprint-02-regression.md` with the next story's e2e additions.
- **AC3-06 (PR feedback, observation):** on the PR run of `193d4bf` (run 49625922982) `quality` was 3m36s and each Chromium shard about 4m15s to 4m36s; run start to last job end was 13m52s, but that includes a runner wait of about 5 min before Chromium 2/2 started (queue, not job time). Within the 15-min target.

## AC5-05 on master (Pass)
The only artifact of the green master run is `gitleaks-results.sarif`. No `playwright-report-*` artifact was uploaded. The upload step is `if: failure()`, so a green run uploads nothing, as required.

## Watch items
- **R-3 imbalance:** see above. Firefox ratio 1.48 is the closest to the 1.5 line; re-read on the next master push run after a story adds e2e tests.
- **R-5 order dependence (EC-03):** all nine shards were green on the first master run, which is the first half of the evidence. The second half (the run after another story shifts a shard boundary) is **not yet available**: planned counts here (Chromium 614 / 623) are identical to the PR run, so no boundary has moved. Still open; read it on the next master push run after a story that adds or removes e2e tests.
- **AC-5 failure-path probe (AC5-03/04/06/07):** still deferred and optional (see the test report). Not part of this reading.

## Defects
None. No Jira Bug or GitHub issue created. Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0.

## Not done
- No local process, build or e2e was run for this reading.
- One local command that wrote a temporary log file was refused by the permission system and was not retried in that form. The same log reads were then done as read-only pipes with no file written, which is why some figures come from `gh run view --log` output rather than a saved file.
