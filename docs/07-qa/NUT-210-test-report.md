# Test Report: NUT-210 / PR #115, age-gate AC-6 lock test awaits its adult registration (C78, DEF-034)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | developer `dd3e65f` on `fix/NUT-210-age-gate-lock-test-await`; QA docs on top |
| Environment | Windows 11, Node 24, Vitest 5.1.2, local Docker PostgreSQL 17.11; scratch copy under `.claude/tmp/qa210-clone` (not committed) |
| Date | 2026-12-15 |
| **Recommendation** | **ACCEPT** |

## Change under test
Test-only (`tests/integration/age-gate.test.ts`, +18 / -2, no `src/` change). The AC-6 lock test now keeps both registration promises, drains them in `finally` (`Promise.allSettled`), and after the lock is gone asserts the adult registration resolved `{ ok: true }`, users and profiles went up by exactly 1 from a count read before the lock, and there are no orphans. Nothing after the test can then change the count that AC-5 reads.

## Verification
| Check | Result | Evidence |
|-------|--------|----------|
| Mutation: remove the drain and the adult `await` from the new test (scratch copy) | **Caught, deterministically** | Run alone, the AC-6 test fails with `AssertionError: expected 10 to be 11`: the new `before + 1` assertion sees the row has not landed. The race the old test lost silently is now a visible failure |
| Original test (master `6f273c4`), repeated in the scratch copy | 6 of 6 pass | The flake does not reproduce locally on a quiet machine, so a repeat loop of the original cannot prove the fix. The mutation above is what pins the behaviour |
| New file on the head, 10 consecutive runs, `--maxWorkers=1` | **10 of 10 pass** (20 of 20 tests each) | `npx vitest run tests/integration/age-gate.test.ts --maxWorkers=1`, dev5 worktree at `dd3e65f` |
| Scope | Pass | `git diff origin/master...dd3e65f --stat`: one test file; AC-5 and the other age-gate tests are unchanged, no assertion removed or loosened (assertions only added) |
| Lint, format | see CI | docs only added by QA; `prettier --write` run on both files |

The probe copy was made with `git archive` into `.claude/tmp/qa210-clone` (allowed this time); it is scratch and the housekeeper can remove it.

## Defects
DEF-034 (Sev-4, test flake): fixed by this PR, verified here. Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0 open.

## CI
CI on the QA head is recorded in the NUT-210 and PR #115 comments (a commit that wrote the run id here would itself be a new head). Run 49698595001 on `44945da`, the head before this line was reworded: success (quality, security, e2e chromium 1-2/2).
