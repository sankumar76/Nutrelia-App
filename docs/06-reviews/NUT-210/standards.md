# Review Report — NUT-210 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...fix/NUT-210-age-gate-lock-test-await` (PR #115) |
| Commit reviewed | `dd3e65f` |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only, one file (`tests/integration/age-gate.test.ts`, +18 / -2), one commit. Naming, branch, commit message, comments (they explain why) and data hygiene (`example.test` emails, computed dates of birth, no real data) conform. The only deviations are two size thresholds the change pushes over (file length, test callback length) and a test title that no longer describes everything the test asserts. All are Minor; none blocks the merge. Good practice: the drain runs in `finally` so it also runs when an assertion fails, and no existing assertion was weakened.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + Prettier | not run by me (orchestrator runs it) | CI run 49688313357 (quality job) green per brief; PR Dev Record reports `npm run lint` exit 0 |
| Type-check | not run by me | PR Dev Record reports `npx tsc --noEmit` exit 0 |
| File size | `git show origin/master:tests/integration/age-gate.test.ts \| wc -l` vs `wc -l` | 391 on master, 407 on the branch (limit 400) |
| Callback size | line count of the AC-6 lock `it(...)` (227-284) | 46 lines on master, 58 on the branch (limit 40) |
| Debug / TODO / disabled lint rules | grep `console.`, `TODO`, `eslint-disable` in the file | none |
| Secrets / new dependencies | diff review | none; no `package.json` or lockfile change |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `tests/integration/age-gate.test.ts` (whole file, last line 407) | Coding Standards §1 (files ≤ 400 lines, justify exceptions inline) | The change adds 16 net lines and takes the file from 391 to 407 lines, crossing the 400-line threshold. No inline justification. | The file now exceeds the standard because of this change. Small overrun, but it grows the file that already holds the most setup. | Preferred: move the lock-holding setup (`connect`, `LOCK TABLE ...`, `held` promise, `release`) into a helper in `tests/support/` (see STD-02), which brings the file back under 400. Alternative: a one-line justification near the top of the file. |
| STD-02 | Minor | `tests/integration/age-gate.test.ts:227-284` | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10) | The AC-6 lock test callback is now 58 lines (it was already 46 before this change; the diff adds 12). It mixes lock setup, two timed races, teardown and the new post-release assertions. | Harder to read and to change; the C78 drain logic is buried in the middle of lock plumbing. | Extract a helper, for example `holdAccessExclusiveLock(tables): { release(): Promise<void> }` in `tests/support/` (or a file-local function). The test then reads: take lock, race minor, race adult, `release()`, assert. The drain stays in the test's `finally`. |
| STD-03 | Minor | `tests/integration/age-gate.test.ts:227` | Coding Standards §6 (one behaviour per test, descriptive names) | The title still says only "a minor's answer does not touch the tables at all". The test now also asserts the adult registration completes after release with `{ ok: true }`, users +1, profiles +1 and no orphans (lines 279-283). | A failure of the new assertions reads as a failure of the minor-lock behaviour, and the title hides what is protected (no write outlives the test). | Either update the title, e.g. `"... lock held by another connection; the blocked adult registration then completes inside the test"`, or move the post-release checks into an `afterEach`-style drain helper so the test keeps one behaviour. |
| STD-04 | Info | `tests/integration/age-gate.test.ts:256, 267` | Coding Standards §1 (no magic numbers) | The 3 s race timeout is written twice as a literal `3000` (plus `500` and `30_000`). Pre-existing, not introduced by this diff; the diff duplicates no new literal. | Cosmetic. | When STD-02 is done, introduce `const LOCK_RACE_TIMEOUT_MS = 3000` and a `raceWithTimeout(promise)` helper to remove the duplicated race blocks. Not required for this PR. |
| STD-05 | Info | `tests/integration/age-gate.test.ts:243-245` | Coding Standards §8 (comments explain why), §9 | Good practice: the C78 comment states the cause (adult registration still waiting at `release()`, commits during the next test's count) and the rule that follows from it. The inline note at line 230 explains why `counts()` runs before the lock. Branch `fix/NUT-210-age-gate-lock-test-await` and commit `test(age-gate): ... [NUT-210]` with `Closes #114` follow §9 and the playbook. | None. | None. |

## Cross-references (not findings for this role)
- reviewer-quality: in the `finally` block, `await locked` (line 273) precedes the drain at line 275. If the lock transaction rejects (60 s transaction timeout or a connection error), the drain and `holder.$disconnect()` are skipped, which is the leak this PR closes. Ordering and robustness belong to quality's review.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-210/standards.md`
- Jira / GitHub updates: summary comment on PR #115 (see hand-off message); no Jira comment posted (orchestrator consolidates)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate with the quality, performance and security reviews; Minor findings need no blocking fix
