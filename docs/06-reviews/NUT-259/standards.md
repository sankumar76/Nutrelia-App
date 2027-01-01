# Review Report — NUT-259 (DEF-047, C128) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master` (`fc49def`) `...test/NUT-259-g02-prefetch-quiet` (PR #175) |
| Commit reviewed | `4cd934e` (`da95e23` + merge of `master`) |
| Date | 2026-12-31 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change: one file, +6 / −0. It meets the test-only branch and commit rules (§9), reuses the shared `waitForRequestQuiet` helper as that helper's contract asks, and its comment says why the wait is there. Nothing needs to change in the code.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Lint and format | CI run 53073116059 on head `4cd934e`, step `npm run lint` (`eslint . && prettier --check .`) | passed; not re-run locally (memory limit) |
| Type-check | same run, step `npx tsc --noEmit` | passed |
| Secret, dependency, SAST scans | same run: Gitleaks, `npm audit`, Semgrep | passed |
| Whitespace | `git diff --check fc49def 4cd934e` | clean |
| Scope, stray files | `git diff --name-status fc49def 4cd934e`; `git log --no-merges --name-status fc49def..4cd934e` | only `e2e/nut-15-qa-no-sideways-scroll.spec.ts`; `e2e/zz-ff-diag.spec.ts` is not in the PR |
| Branch and commits | §9 (D-051), playbook §7.3 | `test/NUT-259-g02-prefetch-quiet`; `da95e23` is `test(e2e): … (DEF-047) [NUT-259]`; the merge commit carries the key (merge, no rebase) |
| Helper use | `e2e/support/app-ready.ts` contract; `open()` in `e2e/support/qa-shell.ts` ends with `waitForAppReady` | correct order (ready, then quiet); same import and call pattern as `e2e/keyboard.spec.ts` |
| Test conventions (§6) | diff | existing name, location and assertions unchanged; no fixed sleep, `skip`, `fixme`, retry or timeout added; no real data |
| File size (§1) | spec file | 181 lines (limit 400) |
| D-088 ruling 4 (scope) | diff | prefetches are awaited; page-error assertion kept; no filter added. The 20× run and the mutants are QA evidence, not re-run here |
| PR title, labels, Dev Record | `gh pr view 175`, body as updated 2027-01-01T02:56Z | title `NUT-259: …`, labels `ai-delivery`, `test`; Dev Record names head `4cd934e`, run 53073116059, the file changed and the D-088 timing deviation; `Refs #170` (no early close); all four reviews listed |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Info | PR #175 title | Coding Standards §9 | The PR title follows the playbook form (`<KEY>: <title>`), which is not a Conventional Commit. | A squash that keeps the default title would put a non-conforming subject on `master`. | At merge, set the squash title to the one in the PR body: `test(e2e): wait for request quiet before leaving each G-02 page (DEF-047) [NUT-259]`. |
| STD-02 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:135-180` | Coding Standards §1 (functions ≤ 40 lines) | The G-02 test is now 46 raw lines (41 before); 14 of them are comments, so the code itself is within the limit. | None now. | None in this PR. If G-02 grows again, move the DEF-018 tolerance (`:140-154, 166-177`) into `e2e/support/`. |
| STD-03 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:155-163` | Coding Standards §8 | Good practice: existing helper instead of a new filter, and a comment with the defect and story IDs that explains why. | — | — |

## Cross-references
- The quality review's QLT-02 (stale PR body) is addressed by the body read above.

## Issues for other roles
- qa-engineer: at `4cd934e` the DEF-047 defect file still reads `Status: New`, has empty Fix and Verification rows and lacks the "Root cause and fix plan" section that the PR body cites (commit `0edff9f` on the status branch). Update it on the docs branch; it does not belong in this test-only PR.
