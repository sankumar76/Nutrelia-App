# Test Report — NUT-246: C109 bound the CI Playwright install step and cache apt packages (enabler)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `a86d596ea73d3926d3785c00c13a8f58b6916df8` on `feat/NUT-246-bound-playwright-install` (PR [#158](https://github.com/sankumar76/Nutrelia-App/pull/158)) |
| Environment | GitHub Actions run logs (read-only, no re-runs); local shape tests through the team lock (Windows, Git Bash) |
| Date | 2026-12-23 |
| **Recommendation** | **ACCEPT** for AC-1 to AC-5. AC-6 (NUT-253) is post-merge and pending; the story stays open until NUT-253 records it. |

## Summary
`ci.yml` is the only changed workflow file, plus one new shape and stub test file. AC-1 to AC-5 are verified from the diff and the real CI job logs of three runs and four jobs per path. No defect found. The miss path, hit path and retry path each behaved as the story states. Two things CI could not show are listed under Residual Risks: the 130 s and 260 s bounds against a genuinely slow mirror, and the browser step, which was skipped in every run.

No `docs/07-qa/NUT-246-test-cases.md` existed. I derived the checks from the ACs and the Testing Notes. No new automated tests were added: the developer's `ci-setup-bound.test.ts` already covers AC-1 and AC-2 and the stub runs of AC-3 to AC-5.

## AC Verification Matrix
| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 diff | `ci-setup-bound.test.ts` "AC-1 ..." (6 tests); manual diff review `git diff 23556ab a86d596 -- .github/workflows/ci.yml` | Diff inspection, negative grep | Pass | Only one hunk region changes: the "Resolve Playwright version" step (+`dpkg-state` output), a new cache step, and the replaced install step. Job `timeout-minutes: 20` (line 91), matrix, `fail-fast`, `retries`, `workers`, env, Postgres service, browser cache key and path, test step and artifact step are not in the diff. Both setup steps carry `timeout-minutes: 5` (lines 180, 245). `grep` gives 0 `container:` and 0 `restore-keys`. The only new `uses:` is `actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9` (line 170), the SHA already pinned at line 160. No `permissions` or trigger lines changed. |
| AC-2 shape tests | `ci-setup-bound.test.ts` "AC-2 ..." (12 tests: key without shard, dpkg state in the resolve step, step order, attempt 1 `timeout --kill-after=10s 130s`, attempt 2 from `260 - SECONDS`, single `/var/cache/apt/archives/*.deb` delete before the attempts, process clean-up, marker last, browser step on cache miss only, log line, comments) | Static shape assertions | Pass | Locked run: `npx vitest run tests/e2e-harness`, 4 files, 62 passed, 0 failed, exit 0, 11.9 s (log `.claude/tmp/qa246-shape.log`). |
| AC-3 miss path | "AC-3 ..." (3 stub tests) and "the browser step" (2); CI run [51250671690](https://github.com/sankumar76/Nutrelia-App/actions/runs/51250671690) attempt 1, head e783c89, the first run on the branch | Real CI log, stub run | Pass | Both Chromium jobs: `playwright-setup step=packages path=network attempt=1 limit=130 seconds=21 result=ok` and `... seconds=8 result=ok`. Step durations from the API: 21 s and 8 s. Both logs show `Cache saved with key: playwright-debs-Linux-X64-1.65.2-chromium-a8f8c047a1302b58` and `...-c685d6893aa9e394`. Control: the same logs contain 35 `Get:` lines and `Fetched 22.2 MB`, so the AC-4 grep does detect a network run. |
| AC-4 hit path | "AC-4 ..." (2 stub tests); CI run 51250671690 attempt 2 (re-run), plus final-head run [51256051118](https://github.com/sankumar76/Nutrelia-App/actions/runs/51256051118) | Real CI log | Pass | Attempt 2: `path=cache attempt=1 limit=130 seconds=3 result=ok` and `seconds=15 result=ok`; 0 lines for `apt-get update`, `Get:` or `Fetched` in both jobs. Final head: `seconds=4` and `seconds=13`, same 0 counts. All four steps are 60 s or less (API step durations 3, 15, 5, 13 s). |
| AC-5 retry path | "AC-5 ..." (3 stub tests) and "browser step" retry (1); temporary commit `0e7809d`, CI run [51254716312](https://github.com/sankumar76/Nutrelia-App/actions/runs/51254716312) | Real CI log, error guessing | Pass | Both e2e jobs: `path=cache attempt=1 limit=130 seconds=0 result=fail`, then `path=network attempt=2 limit=260 seconds=11 result=ok` and `seconds=8 result=ok`. `limit=260` is above 130. Both e2e jobs green; quality red on that commit as designed (run conclusion `failure`, quality `failure`). **Revert verified:** `a86d596` reverts `0e7809d`, and `git diff e783c89 a86d596` is empty (0 bytes), so the forced `false` and the dropped `needs: quality` are both gone at the head. Both run links are in the PR Dev Record. |
| AC-6 post-merge | n/a | n/a | **Post-merge, pending** | NUT-253: first `master` push run (9 e2e jobs, network path expected, every setup step 5 min or less) and the next push (hit path on every job). QA carries it into the Sprint 3 regression. See Residual Risks 1 for what to watch. |

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| NUT-246 shape and stub tests (with the other harness files) | `bash .claude/tmp/locked3.sh qa-246 <worktree> .claude/tmp/qa246-shape.log npx vitest run tests/e2e-harness` | 62 (4 files; `ci-setup-bound.test.ts` is 28: 18 shape, 10 stub) | 62 | 0 | 0 | 11.9 s |
| Full regression | Not re-run locally. Evidence is the CI run on this exact head plus the G5 local run, see below | CI: quality, security, e2e chromium 1/2 and 2/2 | 4 of 4 green (run 51256051118) | 0 | n/a | n/a |

**Regression statement.** This is a CI-only enabler: it changes `.github/workflows/ci.yml` and adds one test file under `tests/e2e-harness/`, with no application code and no `package.json` change. The regression evidence is (1) CI run 51256051118 on head `a86d596` (quality runs the full `npm test`, lint and type-check; both e2e jobs run the Playwright suite; security green), and (2) the orchestrator's G5 local run: lint and `tsc` clean, `npm test` 6,028 passed, with two untouched files that timed out under load passing 62 of 62 in a locked run (Jira comment 15785). I did not repeat that run, and no local e2e was run, as instructed. The commit-to-commit diff `e783c89` to `a86d596` is empty, so the CI result on e783c89 (run 51250671690, attempts 1 and 2, green) also applies.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Setup-step time | Architecture 9.2 time budget, 5 min per setup step | Step durations from the Actions API for every run | Pass. Miss 21 s and 8 s, hit 3 s, 15 s, 4 s, 13 s, retry run 11 s and 8 s (attempt 2 as measured by the log line). The browser step was skipped (browser cache hit) in all four runs. All far below 300 s. |
| Job time | NFR time budget (job timeout 20 min, unchanged) | Diff and grep: `timeout-minutes: 20` at line 91 untouched | Pass |
| Security smoke | Security paragraph of the story | Diff: `permissions` and triggers unchanged, no `pull_request_target`, no new third-party action, no secret read, same pinned SHA for the second cache, exact key with no `restore-keys` | Pass. The residual trust item (hit path `dpkg -i` skips apt's signature check) is accepted in the story; reviewer-security owns the verdict. |
| Accessibility | n/a | No UI | n/a |

## Exploratory Testing
Charter: read the three real runs as an adversary of the design, looking for a path the stubs and the story do not cover. Time-box 30 min. Areas: step logs, cache keys, the temporary commit, the revert.
- Both Chromium jobs of one run got different `dpkg-state` keys (`a8f8c047a1302b58` and `c685d6893aa9e394`). Both were saved on the miss and both hit on the re-run, so the design behaves as the Dev Record says. Detail in Residual Risk 1.
- In the AC-5 run, attempt 1 took the cache path (the hit existed), failed at 0 s, and attempt 2 correctly took the network path with the full 260 s. This confirms the failed-hit fallback on a real runner, not only under stubs.
- In the AC-5 run, no `apt-get` or `dpkg` process was left, so `pkill` skipped its branch. The `pkill -x 'apt-get|dpkg'` branch (kill a left-over process) has never run on a real runner. It is only reached by a timeout of attempt 1.
- The AC-4 grep for `Get:` and `Fetched` is meaningful: the miss-run logs hold 35 `Get:` lines, and the step text itself holds none (the shape test "keeps the words ... out of the step text" guards this).
- The PR history keeps the temporary commit `0e7809d` (it dropped `needs: quality`). The net tree is clean, so a squash merge (the project convention) removes it; a merge commit would keep it in history only.

## Defects
None. Product defects Sev-1 to Sev-4: 0. Test defects: 0. Environment issues: 0.

## Residual Risks / Notes
1. **AC-6 may need more than two `master` pushes to show the hit path on every job.** Run 51250671690 shows two dpkg-state variants per engine on the same image (AWS and Azure hosts). Firefox and WebKit have never run in a PR (PR runs are Chromium only), so the first `master` push will take the network path on those jobs, and a job that lands on a variant that was not saved by that push will take the network path again on the next push. NUT-253 should judge "hit path on every job" with that in mind, and count network-path jobs for the fallback trigger (more than a third of a sprint's `master` e2e jobs). The developer has already raised this for the solution-architect.
2. **The bounds were not exercised against a slow mirror in CI.** The miss runs downloaded 22.2 MB in under a second. The 130 s and 260 s logic is covered by the stub runs and by the forced-failure run, which tests the retry but not a timeout. This is acceptable for the AC wording, and AC-6's network path on `master` is the first live evidence under a normal mirror.
3. **The browser step ("Install Playwright browser") was skipped in every run** because the browser cache hit. Its two-attempt logic is covered by 2 stub tests only. It runs live for the first time when the Playwright version changes or the cache is evicted.
4. The shape and stub tests need `bash` and GNU `timeout` (Dev Record decision 6). They pass in Git Bash here and on the CI runner.
5. Follow-up GitHub issue [#160](https://github.com/sankumar76/Nutrelia-App/issues/160): `nfr.yml` has the same unbounded install. Out of scope here; not a defect of this story.
6. Done waits for NUT-253 (AC-6). QA does not move the Jira status to Done at merge.
