# Review Report — NUT-210 — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master...fix/NUT-210-age-gate-lock-test-await` (PR #115) |
| Commit reviewed | `dd3e65f` (base `6f273c4`) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix removes the C78 race. On every path where the lock transaction settles normally, both registrations are drained before the test ends. The two original assertions keep the same strength: same 3 s timers, same expected values, and each call starts in the same tick as before. The three new assertions are correct and make the test stronger. No other write in the file is left running. One Minor remains, on the `finally` order in a failure path that can only happen when the run is already failing. D-043 is met: the flake is fixed and no assertion is weaker.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Target test file, 3 runs (local Postgres `nutrelia-db`, worktree `wt-s2-dev5` at `dd3e65f`) | `npx vitest run tests/integration/age-gate.test.ts` x 3 | 3/3 runs: 1 file, 20 tests passed |
| CI | run 49688313357 (per brief) | green |
| Developer evidence (PR Dev Record) | 20 runs of the file; full suite with `--maxWorkers=2` | 20/20; 3,420 passed (not re-run by me: no full suite per brief) |
| Write-path audit | read `src/server/services/auth-service.ts:86-127`, `src/server/auth/registration.ts`, `src/server/auth/auth.ts:84-115`, `src/server/db.ts` | `registerUser` resolves only after `signUpEmail` (the sign-up transaction) returns. No sign-up email verification (`requireEmailVerification: false`, no `sendOnSignUp`). Hooks are awaited. No fire-and-forget write. |
| Scratch probes (old vs new, `finally` failure path) in `.claude/tmp/nut210-probe` | — | **Not run: permission denied.** I did not try another way. The conclusions below rest on code reading and the runs above. |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `tests/integration/age-gate.test.ts:272-276` | #114 ("no write lands after the test"); checklist 3 (cleanup on error paths) | In `finally`, `await locked` runs before the drain (line 275) and before `holder.$disconnect()` (276). If the lock transaction rejects (lost connection, Prisma transaction expiry, `LOCK TABLE` error), the error thrown in `finally` skips both. It also replaces the assertion error from the `try` block. The rollback releases the lock, so a pending adult registration can still commit during the next test. The comment on line 274 ("also when an assertion above failed") holds for assertion failures only, not for a failed lock. Pre-existing ordering (`await locked` was already there), but the new drain inherits it. | Only on a run that is already failing: the next test (AC-5 counts) can fail too, which hides the first cause. A holder connection leaks until `afterAll` drops the database. No effect on a green run. | Settle everything first, then disconnect, then rethrow the lock error (see note). |
| QLT-02 | Minor | `tests/integration/age-gate.test.ts:280-282` | Checklist 7 (meaningful assertions) | The new delta assertion checks only `users` and `profiles`. A registration also writes `auth_account` and `auth_session` (`autoSignIn: true`; the AC-9 delete test at 397-405 relies on that). A whole-object comparison would prove that the adult's write is complete and that the minor wrote nothing anywhere, including `auth_verification`. | Low. The current check already catches the C78 symptom, which is the users and profiles count. | `expect(await counts()).toEqual({ ...before, users: before.users + 1, profiles: before.profiles + 1, accounts: before.accounts + 1, sessions: before.sessions + 1 });` Confirm on one run that `verifications` is +0. |
| QLT-03 | Info | `tests/integration/age-gate.test.ts:250-270` | D-043 (no weakening) | The original assertions have the same strength. Each call is now assigned to a variable one statement before `Promise.race`, with no `await` in between, so the call starts in the same tick as before. Timers (3000 ms), expected values (`{ ok: false, failure: "underage" }`, `"timed out"`) and their order are unchanged. | — | — |
| QLT-04 | Info | `tests/integration/age-gate.test.ts:230, 275, 279-283` | #114 | The race is removed on the normal path. `release()` → `await locked` (commit, lock gone) → `allSettled` on both registrations → the test continues. `registerUser` returns only after its transaction commits, so the adult rows exist before line 280, and no write outlives the test. Under the lock the adult waits in `usernameExists` (a plain SELECT, outside the sign-up transaction), so no interactive-transaction timeout applies. The client `query_timeout` of 10 s (`src/server/db.ts:21`) leaves about 7 s of headroom over the about 3 s wait. Reading `before` before the lock is needed and correct: `counts()` would block under the lock. The `+1` deltas are correct only if the minor wrote 0 rows and the adult exactly one user and one profile, so they also strengthen AC-6. | — | — |
| QLT-05 | Info | whole file | Checklist 4 (unawaited promises) | No other write in the file is left running. Every `registerUser`, `signUpEmail`, `$executeRaw` and `counts()` call is awaited in its own test: lines 112, 119, 138, 157, 163-164, 168, 175 (`Promise.all`), 191, 200-204, 210, 213, 221-223, 292, 320-321, 380, 384-391, 396, 398. This agrees with the Dev Record. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current**
```ts
} finally {
  release();
  await locked;
  // Drain, also when an assertion above failed: no write may land after this test ends.
  await Promise.allSettled([minorRegistration, adultRegistration]);
  await holder.$disconnect();
}
```
**Suggested**
```ts
} finally {
  release();
  // Drain, also when an assertion or the lock transaction failed: no write may land after this test.
  const [lock] = await Promise.allSettled([locked, minorRegistration, adultRegistration]);
  await holder.$disconnect();
  if (lock.status === "rejected") throw lock.reason;
}
```
A test that would catch it: in a scratch copy, give the holder `{ timeout: 2_000 }` so `locked` rejects. Add a probe test after the AC-6 describe that reads `counts()`, waits 2 s and expects no change. With the current code the probe can see a late adult row; with the suggestion it cannot. This was not run here because the permission was denied.
</details>

## Reviewer-specific tables
**AC conformance** (#114 / DEF-034 / C78; the story ACs of NUT-19 are not changed)

| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| No write lands after the AC-6 lock test ends | `age-gate.test.ts:246-247, 250, 261, 272-279` | the AC-6 lock test itself (lines 279-283); 3/3 local runs, 20/20 developer runs, CI 49688313357 | Met on every path except a rejected lock transaction (QLT-01, Minor) |
| A minor resolves `underage` under the lock (unchanged strength) | `age-gate.test.ts:250-259` | same assertion, same 3 s timer | Met (QLT-03) |
| An adult does not finish under the lock (unchanged strength) | `age-gate.test.ts:261-270` | same assertion, same 3 s timer | Met (QLT-03) |
| New: adult completes after release, rows +1 each, no orphans | `age-gate.test.ts:279-283` | itself | Correct; can be stronger (QLT-02) |
| D-043: no assertion weakened or removed | diff `origin/master...dd3e65f` | diff read line by line | Met: 0 removed, 0 weakened, 3 added |

## Cross-references
- reviewer-standards STD-02 / STD-03 (test length, title): if the lock setup moves into a helper, apply the QLT-01 order there.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-210/quality.md`
- Jira / GitHub updates: summary comment on PR #115; no Jira comment (orchestrator consolidates)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate; no blocking finding. QLT-01 and QLT-02 are cheap and optional before merge.
