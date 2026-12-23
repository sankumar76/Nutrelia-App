# Consolidated review and QA findings: PR #98 (NUT-114, CI e2e sharding), round 1

Head reviewed: 30c8403 (QA report added at eb44ba7). G5 (orchestrator): `tsc` 0, lint 0, unit 141 files / 3,156 passed; PR CI run 49613298144 green (chromium 1/2 5m59s, 2/2 4m16s).

| Area | Verdict | B / C / Ma / Mi / Info | Report |
|------|---------|------------------------|--------|
| Standards | **REQUEST CHANGES** | 0 / 0 / 1 / 3 / 3 | [standards.md](standards.md) |
| Quality | APPROVE WITH COMMENTS | 0 / 0 / 0 / 2 / 3 | [quality.md](quality.md) |
| Performance | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 3 | [performance.md](performance.md) |
| Security | APPROVE | 0 / 0 / 0 / 0 / 3 | [security.md](security.md) |
| QA | ACCEPT (no defects) | — | `docs/07-qa/NUT-114-test-report.md` on the PR branch |

Pending after merge (do not hold the gate): AC-1 push half (9 jobs), AC-2 Firefox/WebKit halves, AC-3 (≤ 12 min per job; reviewer-performance tripwire: any engine's slowest job > 8 min means the projection is wrong), AC-5 green-side on master.

## Fix list for the developer (one pass)

| # | ID | Severity | Where | Fix |
|---|----|----------|-------|-----|
| 1 | STD-01 | **Major** | `README.md:202-203` | CI description: 2 e2e jobs on a PR (Chromium 1/2, 2/2), 9 on a push to `master`; point to architecture §9.2 |
| 2 | STD-02 | Minor | `tests/e2e-harness/ci-browsers.test.ts:4-5` | Header comment: no longer "one job per browser" |
| 3 | STD-03 | Minor | `tests/acceptance/nut-16/ci-wiring.test.ts:47-51` | Replace the unchecked `as` cast with runtime validation; move `asEntry`/`matrixLists` to `tests/support/` and share with `ci-browsers.test.ts` |
| 4 | QLT-01 | Minor | tests | Pin that the PR list has ≥ 2 Chromium shards and the job name `e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})` |
| 5 | QLT-02 | Minor | `tests/e2e-harness/ci-browsers.test.ts:69` | Assert the Playwright cache step `key` exactly (AC-4 unchanged item) |

No change: PRF-01 (shard imbalance 4m35s vs 3m02s; standing authority applies at Warn; QA records per-shard times in the sprint regression). STD-05..07, QLT-03..05, PRF-02..03, SEC-01..03 Info.

At merge (orchestrator): STD-04 — squash subject `ci(e2e): shard the e2e job per browser (PRF-02) [NUT-114]`, not the `wip(ci)` subject.

## Issues for other roles
- solution-architect: PRF-04 — §9.2 floor rule should apply to the slowest shard of an engine, not "a shard" (Chromium 2/2 ran 3m02s).
- solution-architect (follow-up, not this PR): STD-06 stale comment at `playwright.config.ts:7` (AC-4 forbids touching it here).

## Re-review scope (round 2)
reviewer-standards only (raised the Major), plus QA regression check on the new head (unit + PR CI).
