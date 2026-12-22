# Review Report — STORY-02.05 (NUT-97) — Performance, round 2 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (delta `34ea7a6..075bebe`, fix commits 4edf0c7, 64963bc, b3242bf, 2b7e0b6, 075bebe, plus the master merges) |
| Commit reviewed | `075bebe` (PR #100, CI run 49706162937 green) |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** (one Major: PRF-02 is not fixed as intended and is worse than before in a sustained flood; the fix is one line) |

## Summary
PRF-01 and PRF-05 are fixed. The PRF-03 rebuttal is acceptable (position below). **PRF-02 is reopened.** The cap is in (`count({ take: limit + 1 })`), and the semantics are right and proven by the integration test, but Prisma writes `count` with `take` as `... ORDER BY id ASC LIMIT n`. That order does not match the index `(action, key_type, key_hash, attempted_at DESC)`, so PostgreSQL either walks the primary key and filters every older row of the whole table, or reads and sorts every row of the key. I measured both on a local PostgreSQL 17: under a sustained flood the capped count is **20 to 30 times slower than the uncapped count it replaced** (162 ms against 8 ms at p50, 220,000 rows). Adding `orderBy: { attemptedAt: "desc" }` to the same call brings it to 0.3 to 0.5 ms in every case I tried.

| Severity | Open | Closed / accepted this round |
|----------|------|-------------------------------|
| Blocker | 0 | 0 |
| Critical | 0 | 0 |
| Major | 1 (PRF-02, reopened) | PRF-01 |
| Minor | 0 | PRF-03 (rebuttal accepted), PRF-05 (fixed) |
| Info | 5 (PRF-04, 06, 07, 08 carried; PRF-09, PRF-10 new) | |

## Checks Run
Read-only on code. Targeted measurements on the local docker-compose PostgreSQL 17.11 (`nutrelia-db`), in a **throwaway database created and dropped by me** (it was dropped; no repository file, no shared environment and no `.env` touched). The table was created from `prisma/migrations/20261215180000_auth_attempt/migration.sql`. Queries were taken from the branch's own generated Prisma client (7.10.1, `@prisma/adapter-pg`, query log on), so the SQL below is what the service sends. Scripts were kept in the scratchpad, not in the repository. No suite, build or e2e was run. All timings are from a busy developer machine: read the ratios, not the absolute milliseconds.

### PRF-02 measurements (`countAttempts`, window 15 min, `success = false`, cap 6 as for the account key)
SQL as merged: `SELECT COUNT(*) FROM (SELECT id FROM auth_attempt WHERE action=… AND key_type=… AND key_hash=… AND attempted_at > $4 AND success=$5 ORDER BY id ASC LIMIT $6 OFFSET $7) sub`.

| Scenario (one flooded key) | Table | Before the round-2 fix (no cap) | As merged (`take`, `ORDER BY id`) | Proposed (`take` + `orderBy attempted_at desc`) |
|---|---|---|---|---|
| A. Burst: 50,000 rows of the key inside the window (QA's shape) | 70,000 | p50 127 ms, p95 186 ms (seq scan, 48.8 ms in `EXPLAIN`) | p50 9.8 ms; plan: primary-key scan, 3 buffers, 0.2 ms | not needed here; same shape as below |
| B. Sustained: 200,000 rows of the key spread over 24 h (about 2.3 requests a second for a day), 1,977 of them in the window, plus 20,000 other rows | 220,000 | p50 8.3 ms, p95 14.4 ms (index range on `attempted_at`, 5.5 ms in `EXPLAIN`) | **p50 161.9 ms, p95 299 ms**; plan: primary-key scan, **197,961 rows removed by filter**, 3,372 buffers, 258 ms | **p50 4.9 ms, p95 6.7 ms**; plan: index scan backward, 9 buffers, **0.32 ms** |
| C. B plus a burst of 50,000 rows of a second key inside the window, statistics **not yet refreshed** (autovacuum analyze lag) | 270,000 | n/a | reads all 50,000 rows of the key through the composite index and sorts them: **81 ms** | 0.32 ms (composite index, already in order) |
| C. same, statistics fresh | 270,000 | n/a | primary-key scan, 220,000 rows removed: **251 ms** | 0.5 ms (index scan backward) |

Why it happens (verified in the plans, not guessed): `ORDER BY id` cannot use the key index, so the planner has two choices. If it thinks the key is common, it walks the primary key in id order, but the key's rows inside the window are the **newest** ids, so it filters nearly the whole table before it finds six matches (cost grows with the table, about 1.3 µs a row here). If it thinks the key is rare (stale statistics, which is exactly the first minute of a new flood), it reads every row of the key and sorts them, which is the original O(m) cost again. With `ORDER BY attempted_at DESC` the order is the index order, the scan stops after `limit + 1` rows, and the cost is O(limit) in all four cases.

Why QA did not see it (QA report §6): it measured the burst shape (A), where the rows of the key are dense in the table and the primary-key walk ends at once, and it measured before the cap was added. Neither covers a flood that has run for more than 15 minutes, which is the case the throttle exists for.

**Cost at stated scale (estimate from the figures above):** a client at 2 requests a second against one account for a few hours leaves a table of 50,000 to 200,000 `auth_attempt` rows of that key (refused attempts still insert, by ruling QA-OQ-1). Each log-in does two counts (IP and ACCOUNT), both on flooded keys if the attacker uses one address, so 60 to 320 ms of database time per request, 0.1 to 0.6 s of database time per second of attack, on a Neon Free compute (RISK-P3). At design load (30 to 50 DAU, a few thousand rows a day) the table is small and the cost is below 1 ms, so there is **no NFR breach at expected load**; the throttle, though, gets dearer the longer it is attacked, which is the property PRF-02 was raised against.

### Other checks
| Check | Source | Result |
|-------|--------|--------|
| Cap semantics | `rate-limit.test.ts:148-171` (real PostgreSQL) | Correct: 5, 6, 7 and 200 rows decide as limit, limit+1, and refused; the count stops at `limit + 1`. Unaffected by the `orderBy` fix (same rows counted) |
| Purge `DELETE` cost (PRF-03) | `EXPLAIN (ANALYZE)` in rolled-back transactions, 270,000 rows | No-op purge **0.2 ms** server time even after deleting 150,000 oldest rows with no vacuum (150,000 dead tuples at the head of `idx_auth_attempt_attempted_at`); a purge that deletes about 250 rows 1.0 to 1.2 ms. One indexed range probe |
| e2e time (PRF-01, PRF-05) | Master push run 49701687154 (`98a79b4`, sharded); PR run 49706162937 | Master: slowest job WebKit 3/3 **6m29s**, Firefox 4m18s to 5m15s, Chromium 4m30s and 4m51s, `quality` 3m16s: all Green (under 12 min). PR run Chromium shards 5m04s and 6m05s, `quality` 4m29s |
| Delta in `login-service.ts`, `auth-service.ts`, `use-register-form.ts` | read in full | `loginUser` split into `runThrottle` (no change in statements); the folded form is computed once and reused for the account read; client change is one state counter. No performance effect |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-02 | **Major** (reopened, same severity as round 1) | `src/server/repositories/auth-attempt-repository.ts:43-44` (`getDb().authAttempt.count({ take: cap, where })`), called at `src/server/services/throttle.ts:200` (`countWithinLimit`, `:192`) | AUTH-06; architecture §8 (throttle protects CPU and storage); NFR-12; threat B1 (D) | The cap bounds the rows **returned**, not the rows **read**. Prisma adds `ORDER BY id ASC` to a `count` with `take`, which the index cannot serve. Measured above: sustained flood 162 ms against 8 ms before the "fix" (a 20x regression), burst with stale statistics 81 ms, burst with fresh statistics 251 ms. | The throttle's own cost under attack still grows with the attacker's rate and duration, and in the common sustained case it grew compared with round 1. Expected-load impact: none (table is small). Flood impact: 0.1 to 0.6 s of database time per second at 2 requests a second. | **One line:** `getDb().authAttempt.count({ take: cap, orderBy: { attemptedAt: "desc" }, where })`. The decision is identical (same rows, same cap). Plan becomes `Index Scan Backward` or the composite index in order, 3 to 9 buffers in all four scenarios. Test it cheaply and without timing: in an integration test that already runs on real PostgreSQL, record the SQL with `tests/support/sql-recorder.ts` and assert the count statement contains `ORDER BY "public"."auth_attempt"."attempted_at" DESC LIMIT`. Keep the existing cap test as it is. Optionally add a note in the function comment that the order is what makes the cap cheap, so it is not removed later. |
| PRF-01 | Closed | `.github/workflows/ci.yml` | Architecture §9.2; NFR-07; RISK-014 | Met: PR #98 sharding is on `master` (1e312b5, in this branch), and the latest `master` push run 49701687154 is Green with a slowest job of 6m29s. The branch adds about 2 to 3 minutes of worker time per engine spread over 2 to 4 shards, about 5 to 15 s per shard: no band change expected. | None. | None. Recorded for QA's regression to note real WebKit and Firefox timings of the new spec, as in round 1. |
| PRF-03 | Closed, **rebuttal accepted** | `src/server/services/throttle.ts:139-150` | AC-17 | See "Position on the PRF-03 rebuttal" below. | A no-op purge is 0.2 ms of server time; the real cost is one round trip. | None now. Optional follow-up: PRF-04 trigger. |
| PRF-04 | Info, carried | `throttle.ts` (insert before decision) | NFR-12; RISK-P3, RISK-022 | Unchanged by this delta and routed (consolidated.md "Not in this PR"): row growth under a flood, trigger before any deployment without Vercel Authentication. | Estimate as in round 1. | The `orderBy` fix removes the CPU half of this risk; the storage half remains and is covered by the trigger. |
| PRF-05 | Closed (fixed) | `e2e/nut-97-login-lockout.spec.ts:227-266` | Architecture §9.2 T2 | The refused sign-up test moved out of the Chromium-only block into `a refused sign-up`, which runs on all three engines; the three database and server checks stay Chromium-only. A mouse-click focus test was added (QLT-08). | About +2 tests per engine, about 4 to 6 s on Chromium, less than 15 s per engine in total, spread over the shards. | None. |
| PRF-06 | Info, carried | `throttle.ts` | NFR-12 | Sequential statements (6 to 9 per auth action); `settle(true)` on `all` keys. Not touched, accepted in round 1. | About 3 ms each. | Optional, none needed at v1.0 load. |
| PRF-07 | Info, carried | `e2e/support/db.ts` | §9.2 T3 | The one-client-per-call hook was refactored into `withDb` (STD-11) but still builds a client per call; developer left it as Info. | About 4 s of wall time per engine. | Optional: one client per worker. |
| PRF-08 | Info, carried | `docs/02-product/prd.md` | NFR-01, NFR-12 | No PRD latency target for log-in and sign-up. Owner product-manager, routed in round 1. | Review basis only. | As round 1. |
| PRF-09 | Info (new) | `src/config/rate-limits.ts:65` (GLOBAL rule: `counts: successes`, window 24 h) | NFR-12; hosted only | `success` is not in the index, so the hosted daily-cap count reads (and heap-checks) every `GLOBAL` row of the last 24 h to find the true ones. Refused sign-ups release their row to `false` at once, so the `false` rows stay and are read. With the `orderBy` fix the read stops after 31 true rows, but there are normally fewer than 31, so it reads the whole day of `GLOBAL` rows. Rows are written only after the IP, e-mail and User ID checks pass. | Small: one row per sign-up attempt that passed those checks, so tens to hundreds a day at design load. Only an attacker with many addresses makes it grow. | None now. Fold into the PRF-04 trigger work (a partial index `WHERE success` on `(key_hash, attempted_at)` for `GLOBAL`, or skip the insert once the daily cap is full). |
| PRF-10 | Info (new) | `throttle.ts:192-206` (`countWithinLimit` release), `settleAttempts` | NFR-12 | New reservation-release path. Cost when it runs: one `UPDATE auth_attempt SET success=false WHERE id IN ($1)` on the primary key, caught and logged as `auth.throttle.bookkeeping_failed` if it fails. It runs only when the count throws after a hosted sign-up inserted its reservation, so it is a fault path, not a request path. During a database outage the release is one more statement against the failing store: at most one extra connection timeout (the QA report records 5 s) on a request that has already failed closed with `INTERNAL`. | Negligible. It uses a pooled connection for one short statement and never holds one across a hash. | None. Do not add a retry here. |

## Position on the PRF-03 rebuttal (for master)
**Accept the rebuttal.** Reasons, in order of weight:
1. **The cost is small, and I measured it rather than estimating it.** A purge that deletes nothing costs **0.2 ms** of server time on a 270,000-row table, even with 150,000 dead tuples at the start of the `attempted_at` index and no vacuum (the index marks dead entries and skips them). A purge that deletes about 250 rows costs about 1 ms. My round-1 worry (re-scanning dead index entries) does not show up. What remains is one round trip, about 2 to 4 ms on Neon (estimate), against 6 to 9 statements per auth action, on an endpoint that already pays 70 to 140 ms for Argon2id. At the NFR-12 design load this is not visible.
2. **It is not an idle statement in steady state.** At a constant rate, the rows that age out per request equal the rows inserted, so each write's purge deletes about one real row. Time-gating would batch that work, not remove it, and the saving is the round trip only.
3. **AC-17 says "on write", and QA pins it** (AC17-01, AC17-07: two writes seconds apart; a failed purge retried by the next write). Gating the purge changes an observable rule for a gain of one round trip. That is a product decision, not a performance defect, and the cost does not justify opening it.
4. **Concurrency is not a problem.** Concurrent purges contend on the same oldest rows, but a second `DELETE` only waits for the first row lock for a millisecond and then skips the rows.

I downgrade PRF-03 to closed. If master wants a follow-up, it belongs with the PRF-04 trigger (before any deployment reachable without Vercel Authentication), changing AC-17 and the two QA pins together, as the developer proposes. I would not open a ticket before that trigger, and this does not hold the story.

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, search p95) | None. The throttle runs only inside the log-in and register Server Actions. | none |
| NFR-07 / §9.2 CI time budget (RISK-014, #88) | Low. `master` is sharded and Green (slowest 6m29s); the PR's own shards are 5m04s and 6m05s. | PRF-01 (closed), PRF-05 (closed), PRF-07 |
| NFR-12 (1,000 users, 100 DAU, 50 concurrent; Neon Free compute and 1 GB; pool of 5) | Low at design load. **Medium under a sustained flood** until PRF-02 is fixed (count cost grows with table size, 0.1 to 0.6 s of database time per second at 2 requests a second); row growth stays under PRF-04. | PRF-02, PRF-04, PRF-09, PRF-10 |
| NFR-03 / threat B1 (D) (the throttle must stay cheap under attack) | The throttle is the control; PRF-02 is its cost under attack. | PRF-02, PRF-04 |
| NFR-11 | None, not touched. | none |

## Previous Findings (re-review)
| ID | Round 1 | Round 2 |
|----|---------|---------|
| PRF-01 | Major, merge order | **Closed**: sharding on `master`, run 49701687154 Green, 6m29s slowest |
| PRF-02 | Major, unbounded count | **Reopened, Major**: cap added, but `ORDER BY id` defeats the index; one-line fix above |
| PRF-03 | Minor, purge every write | **Closed, rebuttal accepted** (measured 0.2 ms; AC-17 and QA pins) |
| PRF-04 | Minor, row growth | Info, carried and routed (consolidated.md) |
| PRF-05 | Minor, Chromium-only focus test | **Closed**: runs on all engines |
| PRF-06, PRF-07, PRF-08 | Info | Info, carried |

## Hand-off
- Status: COMPLETE
- Verdict: **REQUEST CHANGES**. Findings by severity (open): Blocker 0, Critical 0, Major 1 (PRF-02, reopened), Minor 0, Info 5 (PRF-04, 06, 07, 08 carried; PRF-09, PRF-10 new). Closed this round: PRF-01, PRF-03 (rebuttal accepted), PRF-05.
- Position on PRF-03: accept the rebuttal; it needs no code and no ticket before the PRF-04 trigger.
- Fix list for the developer: PRF-02 only: add `orderBy: { attemptedAt: "desc" }` to the count at `auth-attempt-repository.ts:43-44` and one integration assertion on the recorded SQL. No other code change. After the fix, a performance re-check is a 10-minute delta (re-run the three scenarios; expected 0.3 to 0.5 ms).
- Artefacts written: `docs/06-reviews/NUT-97/performance-r2.md`
- Issues for other roles: QA, the PRF-02 "not a measurable cost" note in report §6 covers only the dense burst shape (A); add the sustained-flood shape (200,000 rows over 24 h) to the regression check if a performance case is kept. Solution-architect, carry PRF-04 and PRF-09 in §15 (trigger before any deployment without Vercel Authentication) and add `auth.throttle.fault` to the log catalogue (STD-04).
- Open questions: none. Risks raised: none new (RISK-P3, RISK-022 cover PRF-04, PRF-09).
- Recommended next agent: developer, to make the one-line change for PRF-02; then reviewer-performance for the delta check; master can rule PRF-03 as accepted.
