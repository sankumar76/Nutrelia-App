# NUT-246 post-merge reading (M5, AC-6)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Merge | PR #158 squash-merged as `1d4b355` (C109 enabler: bound the CI Playwright install step and cache apt packages) |
| Story gate | GO by auto-pass (lean rule), gate-log `738bd2e` |
| Run read | CI [51319540024](https://github.com/sankumar76/Nutrelia-App/actions/runs/51319540024), `push`, head `01f4dcf`, conclusion **success**; read with `gh run view --log` (read-only, nothing re-run) |
| Date | 2026-12-23 |
| Test report | `docs/07-qa/NUT-246-test-report.md` (ACCEPT for AC-1 to AC-5) |

**M5: AC-6 is MET. NUT-253 (T7) and NUT-246 are Done** (Jira comment 15812 on NUT-246). NUT-247 to NUT-252 (T1 to T6) were already Done, so no sub-task is left open. No defect.

## AC-6 evidence (reworded, consistency-report 8.20.13)

| Run | Result |
|-----|--------|
| 51311835241 (first master push after merge) | 9 of 9 e2e jobs took the network path, as expected; 4 keys saved (reviewer-performance, `docs/06-reviews/NUT-246/performance.md`, "AC-6 evidence (post-merge, NUT-253)", commits c317c87 and a473297) |
| 51319540024 (read by QA) | 9 of 9 e2e jobs logged `playwright-setup step=packages path=cache attempt=1 limit=130 result=ok`; 0 lines with `path=network` |

Setup time per job in run 51319540024 (`seconds=` in the log line):

| Engine and shard | Seconds |
|------------------|---------|
| chromium 1/2 | 2 |
| chromium 2/2 | 5 |
| firefox 1/4 | 5 |
| firefox 2/4 | 7 |
| firefox 3/4 | 3 |
| firefox 4/4 | 4 |
| webkit 1/3 | 13 |
| webkit 2/3 | 11 |
| webkit 3/3 | 32 |

No job that had a saved key took the network path. The slowest cache-path job (webkit 3/3, 32 s) is far inside the 130 s attempt limit.

## Residual and carry-forward

- The AWS chromium and webkit keys are not saved yet. A later AWS job that takes the network path is cache warm-up, not a failure.
- QA records setup time per job in the Sprint 3 regression and flags any cache-path job that approaches the 130 s limit.
