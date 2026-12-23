# Review Report — NUT-210 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...` PR #115 head (DEF-034 / C78) |
| Commit reviewed | dd3e65f (CI run 49688313357 green) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change to `tests/integration/age-gate.test.ts` (18 insertions, 2 deletions). The AC-6 lock test now keeps handles on both registrations, drains them in `finally`, then awaits the waiting adult registration and checks the row delta. Added time is about 0.25 s (estimate) on a 3.8 s test and a 37 s file. No lock, session, connection or row can outlive the test on the normal path or on an assertion-failure path. One Minor hardening finding on an abnormal path (`await locked` throwing before the drain) and two Info notes. No product code is touched, so no runtime NFR is affected.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...HEAD` | 1 file, +18/-2 |
| Time the one file | `npx vitest run tests/integration/age-gate.test.ts --maxWorkers=1 --reporter=verbose` | 20/20 passed; file 37.26 s (wall 44.5 s incl. start-up); AC-6 lock test **3807 ms** |
| Cleanup path read | `tests/integration/setup.ts` (`connect`, `drop`) | Per-file database, `DROP DATABASE ... WITH (FORCE)` in `afterAll`; holder client pool max 2 |

Not run: full suite, build, e2e (out of scope per brief).

## Time and resource analysis
| Item | Cost | Basis |
|------|------|-------|
| Fixed wait before the minor call | 500 ms | `setTimeout` (unchanged) |
| Minor race | ~tens of ms (resolves before the 3 s timer) | unchanged |
| Adult race, always times out by design | 3000 ms | unchanged; the negative-assertion window |
| New: `counts()` before the lock | 1 query, ~ms | added |
| New: drain and awaited adult commit after `release()` | ~200-250 ms (estimate: scrypt hash plus 3-row transaction; the AC-1 adult tests measure 340-850 ms with their own set-up) | added |
| New: `counts()` and `orphans()` after | 2 queries, ~ms | added |
| **Added to the test** | **about 0.25 s (estimate; I did not time `master` because the worktree is read-only)** | measured total 3807 ms vs about 3.55 s inferred from the unchanged waits |
| Worst case within the test | 500 + 3000 + 3000 (if the minor path hit its timeout) + drain = about 6.8 s | well inside the 30 s test timeout (about 4x margin) |
| Share of file | about 0.7 % of 37 s | file time is dominated by `createMigratedDatabase` and per-test hashing |

The work done after `release()` is not extra work. The adult registration was already queued and would have committed anyway; it now commits while the test is still running instead of during the next test. That is the purpose of the fix, and it also removes a source of nondeterminism (a late row landing during the next test's `counts()`), which costs more in CI re-runs than 0.25 s.

CI budget: no numeric CI-time NFR exists in `docs/02-product/prd.md` or in the standards (NFR-01 to NFR-16 cover product latency and capacity only). The change adds under 0.3 s to one job, which is immaterial under any plausible budget, and it adds no new job, container or dependency. See Issues for other roles.

## Lock and connection cleanup
| Path | Lock released | Holder client closed | Registrations drained | Result |
|------|---------------|----------------------|-----------------------|--------|
| Normal | `release()` in `finally`, then `await locked` | `holder.$disconnect()` | `Promise.allSettled([...])` before disconnect | Clean |
| Assertion fails (minor times out, or adult unexpectedly finishes) | Same `finally` | Same | Same (also drains a minor stuck behind the lock) | Clean; the drain comment matches behaviour |
| Registration rejects | `allSettled` absorbs it; the later `await expect(adultRegistration).resolves` fails the test visibly | Closed | Yes | Clean |
| `await locked` rejects (lock transaction errors) | Lock gone with its session | `$disconnect()` skipped | Drain skipped | Gap, see PRF-01 |
| Test timeout (30 s) fires mid-hold | `finally` still runs when the awaited promise settles, possibly during the next test | n/a | n/a | Not reachable in practice, see PRF-02 |

Cross-file isolation is sound: each file owns its database and `afterAll` drops it with `WITH (FORCE)`, which terminates any stray backend. A leak can therefore only affect later tests in the same file, and on the paths above none does. The service's own client is disconnected in `afterAll`. The service pool connections held by the blocked adult registration are returned on commit after `release()`.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `tests/integration/age-gate.test.ts:272-276` (the `finally` block) | Test hygiene; C78 | `await locked` sits before the drain and `holder.$disconnect()`. If the lock transaction rejects (connection drop, `maxWait` 10 s exceeded on the `LOCK TABLE`), the `finally` exits with that error and skips the drain and the disconnect. The registrations are then still in flight and the holder pool is open until `afterAll` drops the database. Rare, and bounded to this file, but it is the one path where the "no write after this test ends" guarantee does not hold. | Cold path: a late row or an open client in a failed run, which then fails a later test with a confusing count. No effect on a green run. | Settle the lock first without throwing: `await Promise.allSettled([locked, minorRegistration, adultRegistration]); await holder.$disconnect();`, then assert on `locked` separately if its failure should fail the test. |
| PRF-02 | Info | `tests/integration/age-gate.test.ts:283` (timeout `30_000`) vs `:241` (`timeout: 60_000`) | Test hygiene | The lock transaction can outlive the test timeout (60 s vs 30 s). Normal runtime is about 3.8 s and worst case about 6.8 s, so it is not reachable today. | None now; only relevant if the waits are raised later. | If the waits grow, keep the lock transaction timeout at or below the test timeout so the lock cannot outlive a timed-out test. |
| PRF-03 | Info | `tests/integration/age-gate.test.ts:252` (500 ms sleep), `:260-266`, `:274-280` (3 s timers) | Test time | Fixed sleeps account for about 3.5 s of the 3.8 s. The 500 ms wait could poll `pg_locks` until the lock is granted and cut the wait to a few ms, and it would also remove a timing assumption. The 3 s window is the negative-assertion window and is sensible under CI load. | About 0.5 s per run; not worth a change on its own. | Optional follow-up only. No action required for this PR. |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (latency) | None, test-only | - |
| NFR-09 (test quality) | Positive: removes a cross-test race (C78) | - |
| NFR-12 (capacity) | None | - |
| CI time budget | No numeric NFR defined; +0.25 s on one file | PRF-03 (optional) |

## Issues for other roles
- product-manager / solution-architect: there is no quantified CI duration budget (PRD NFR set and coding standards section 7 cover product performance only). A number such as "PR pipeline p95 <= N min" would let reviewers judge test-time additions against a limit. Assumption used here: sub-second additions to a single file are immaterial. Not a blocker.
- reviewer-quality: PRF-01 overlaps with test-robustness; the fix is a one-line change.

## Previous Findings (re-review only)
Not applicable, round 1.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 1, Info 2)
