# Review Report: NUT-114 Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (re-review of the round 1 fix; new diff only) |
| Base...branch | `master...feat/NUT-114-e2e-sharding` (PR #98) |
| Diff reviewed | `30c8403...193d4bf` (head `193d4bf`; commits `eb44ba7` QA report, `193d4bf` round 1 fixes) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** (the Major is fixed; one Minor is an orchestrator action at squash-merge) |

## Summary
All four fix-list items for this role are done. The README now describes the real job topology and points to architecture section 9.2. The two CI-shape tests share one new helper, `tests/support/ci-matrix.ts`, which validates each matrix entry at run time, so the unchecked `as` cast and the duplicated extraction regex are gone and no assertion was weakened. The stale header comment is corrected. STD-06 is closed by the architect's ruling (v1.0.17 section 9.2). Nothing new above Info.

| Severity (open) | Count |
|-----------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (STD-04, merge-time action) |
| Info | 3 (STD-05, STD-08, STD-09) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format (changed files) | `npx prettier --check` on `README.md`, `ci-wiring.test.ts`, `ci-browsers.test.ts`, `tests/support/ci-matrix.ts` | pass |
| Lint (changed files only) | `npx eslint --no-cache` on the 3 changed `.ts` files | pass, exit 0, no output (no unused imports after the refactor) |
| Type-check, unit tests | not re-run by me; the QA/orchestrator regression on the new head covers them | accepted |
| Secrets / dependencies | round 2 diff read: no `package.json`, lockfile or `ci.yml` change; no secrets | pass |
| Stale-reference search | `git grep "one job per browser\|runs one job"` outside governance history | only `playwright.config.ts:7` (STD-06, ruled out of scope) and historical review/QA reports of earlier stories (correct for their date) |

## Previous Findings
| ID | Severity | Status | Evidence |
|----|----------|--------|----------|
| STD-01 | Major | **Fixed** | `README.md:202-204` now says the job is sharded per browser, a PR runs 2 e2e jobs (Chromium 1/2, 2/2), a push to `master` runs 9 (Chromium 2, WebKit 3, Firefox 4), and cites architecture section 9.2 "CI time budget". Matches `ci.yml` (QA verified the 9 entries). |
| STD-02 | Minor | **Fixed** | `ci-browsers.test.ts:4-7` header now says one job per browser and shard, with the shard counts, and points to section 9.2. Matches the `describe` below it. |
| STD-03 | Minor | **Fixed** | `tests/support/ci-matrix.ts` (new) exports `asEntry`, `matrixExpression`, `matrixLists`, `browsersOf`; both tests import it. The `as` cast in `ci-wiring.test.ts` and the second regex copy are gone; the helper throws on a malformed entry or a list count other than two. Every previous assertion is kept (the `||` operand regex, `fail-fast`, the browser sets); two cases were added (see Info). Rule: standards section 10, section 1 DRY. |
| STD-04 | Minor | **Open, deferred to merge (orchestrator)** | Commit `30c8403` still carries the `wip(ci)` subject and its "not yet completed" body; history was not rewritten, as agreed. The new commit `193d4bf` is a valid Conventional Commit with the story key. Closed when the squash subject is set to `ci(e2e): shard the e2e job per browser (PRF-02) [NUT-114]` with a clean body and the attribution line. |
| STD-05 | Info | Not actioned (optional) | `ci.yml` is unchanged in this round, so the long one-line `include` and the two-edit Chromium shard bump are as before. Still covered by the "shards 1..n" test; the optional "change both lists" comment was not added. No action required. |
| STD-06 | Info | **Rebutted, accepted** (architect ruling, architecture v1.0.17 section 9.2) | `playwright.config.ts:7` stays untouched here (AC-4); fixed by the next story that touches that file. Not a finding for this PR. |
| STD-07 | Info | No change (praise) | Env-passed shard value, SHA pins, `if: failure()` unchanged by the fix. |

## New Findings
| ID | Severity | File:line | Rule | Issue | Suggested fix |
|----|----------|-----------|------|-------|---------------|
| STD-08 | Info | `tests/e2e-harness/ci-browsers.test.ts:15` | Standards section 8 (clarity) | `const matrix = matrixLists(e2e);` runs at module load. If the `include` expression is edited into a shape the helper rejects, the whole file fails with a load error instead of a named failing test. The thrown message is specific ("expected exactly two fromJSON lists in matrix.include"), so it is actionable. | Optional: call `matrixLists(e2e)` inside a small `beforeAll`, or leave as is. No action required. |
| STD-09 | Info | `README.md:203-204` | Standards section 8 | "Chromium 1/2 to 2/2, WebKit 1/3 to 3/3, Firefox 1/4 to 4/4" reads awkwardly; the counts "2 / 3 / 4 shards" say the same thing more plainly. Accurate as written. | Optional rewording: "(Chromium in 2 shards, WebKit in 3, Firefox in 4)". |

Praise: `tests/support/ci-matrix.ts` is small, documented (why it exists and who shares it), readonly-typed, and fails loudly with actionable messages; the new tests (two or more PR Chromium shards, exact job name, exact Playwright cache key) close the QLT-01 and QLT-02 gaps without loosening anything.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**
- Findings by severity (open): Blocker 0 · Critical 0 · Major 0 · Minor 1 (STD-04, at squash-merge) · Info 3 (STD-05, STD-08, STD-09)
- Round 1: STD-01, STD-02, STD-03 Fixed; STD-04 deferred to merge; STD-06 Rebutted-accepted (architect); STD-05, STD-07 Info, no action.
- Artefacts: `docs/06-reviews/NUT-114/standards-r2.md` (wt-status worktree)
- Tooling gaps: none (full-repo tsc and unit tests deliberately not run by me)
- Recommended next agent: orchestrator, to set the squash subject (STD-04) and record the story gate.
