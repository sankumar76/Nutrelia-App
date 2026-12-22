# Review Report — STORY-02.05 (NUT-97) — Performance, round 3 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 3 (delta `075bebe..ab95635`; the fix is fix item 21, the test split is item 24) |
| Commit reviewed | `ab95635` (PR #100; CI run 49741197491: `quality`, `security`, both `e2e (chromium)` shards pass) |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE** (PRF-02 fixed and measured; no open Blocker, Critical, Major or Minor finding from performance) |

## Summary
PRF-02 is fixed. `countAttempts` now sends `ORDER BY "public"."auth_attempt"."attempted_at" DESC LIMIT $6`, the same rows are counted, and the cap is now cheap in every shape I tried. The recorded-SQL assertion the developer added fails if the order goes back to `id`. The test split (item 24) moves tests without changing them. Nothing else in the delta touches a hot path in a way that costs anything.

| Severity | Open | Closed this round |
|----------|------|-------------------|
| Blocker | 0 | 0 |
| Critical | 0 | 0 |
| Major | 0 | PRF-02 |
| Minor | 0 | 0 |
| Info | 5 (PRF-04, 06, 07, 08, 09 carried; PRF-10 closed as no action; PRF-11 new) | |

## Checks Run
Read-only on code. The code diff (`git diff 075bebe ab95635`) was read for `auth-attempt-repository.ts`, `rate-limit.test.ts`, `rate-limit-signup.test.ts` and the changes in `login-service.ts`, `env-schema.ts` (config and error-path changes, no new statements). No build, e2e, ESLint or test suite was run by me; I relied on CI run 49741197491 for the integration tests (the `quality` job passes), and on `gh pr checks 100`.

Measurements: PostgreSQL 17 in the local `nutrelia-db` container, in a **throwaway database** (`prf_r3_scratch`) with the table created from `prisma/migrations/20261215180000_auth_attempt/migration.sql`. Rows were inserted in time order, so ids grow with time as in a real flood (my first load used random timestamps, which hides the problem, and I discarded it). The two statements are the exact SQL the branch's own generated Prisma client sends (captured with the query log, `@prisma/adapter-pg`): before the fix `... ORDER BY "public"."auth_attempt"."id" ASC LIMIT $6 OFFSET $7`, after it `... ORDER BY "public"."auth_attempt"."attempted_at" DESC LIMIT $6 OFFSET $7`. All timings are single `EXPLAIN (ANALYZE)` runs on a busy developer machine: read the ratios.

| Scenario (cap 7, window 15 min, `success = false`) | Table | Merged at `075bebe` (`ORDER BY id`) | Fixed at `ab95635` (`ORDER BY attempted_at DESC`) |
|---|---|---|---|
| B. Sustained: 200,000 rows of one key over 24 h plus 20,000 of others (about 2,070 of the key in the window) | 220,000 | primary-key scan, **217,725 rows removed by filter**, 2,011 buffers, **106 ms** | index scan backward, 4 buffers, **0.13 ms** |
| C1. B plus a burst of 50,000 rows of a second key inside the window, statistics stale; counting the **flooded** key | 270,000 | reads all 50,000 rows through the composite index and sorts: **213 ms** | composite index in order, **0.28 ms** |
| C2. same, stale statistics; counting the sustained key | 270,000 | primary-key scan, 217,835 removed: **332 ms** | `attempted_at` index backward, 3,639 removed: **2.7 ms** |
| C3. same, fresh statistics; flooded key | 270,000 | primary-key scan, 220,000 removed: **243 ms** | **0.31 ms** |
| C4. same, fresh statistics; sustained key | 270,000 | primary-key scan, 217,847 removed: **94 ms** | **2.4 ms** |

Decision parity: for the sustained key the capped count returns 7 with both orders (`7|7`); the where clause, the cap and the rows that qualify are unchanged, so every throttle decision is unchanged. The cap tests (`rate-limit.test.ts:148-171`) still apply as written.

The fix removes the table-size and flood-size dependence: cost is now 0.1 to 3 ms in every case, against 94 to 332 ms. At design load (30 to 50 DAU, a few thousand rows a day) the throttle was never near a budget; the fix closes the sustained-flood property PRF-02 was raised against (the count getting dearer the longer an attack runs).

### The new assertion (`rate-limit.test.ts`, "the capped count orders by the attempt time ...")
Read in full. It records the SQL at `pg.Client.prototype.query` (below Prisma, so it sees what the database sees), takes the one `SELECT` on `auth_attempt`, extracts the text between `ORDER BY` and `LIMIT`, and requires it to end in `"attempted_at" DESC` and not contain `"id"`. I ran the same regular expression against both statements above: the merged statement yields `"public"."auth_attempt"."id" ASC` and **fails** both checks; the fixed statement yields `"public"."auth_attempt"."attempted_at" DESC` and passes. So the test is not vacuous and does not depend on timing. It is in the real-PostgreSQL integration file, and `quality` is green on this head.

### Test split (item 24)
`rate-limit.test.ts` is now 300 lines and `rate-limit-signup.test.ts` 176. The sign-up `describe` blocks moved with their own `beforeAll` (each starts its own harness, as before) and the same Argon2 spy mock; no test body changed. Cost: one extra harness start (a migrated throwaway database) for the second file, about 1 to 2 s of worker time, and the two files can run in parallel. Not a concern.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-02 | **Closed (fixed)** | `src/server/repositories/auth-attempt-repository.ts:44-47` | AUTH-06; NFR-12; threat B1 (D) | `orderBy: { attemptedAt: "desc" }` added to the capped count, with a comment that explains why the order matters. Measured above: 94 to 332 ms down to 0.1 to 3 ms. Assertion on the recorded SQL added. | None remaining. | None. |
| PRF-11 | Info (new) | `auth-attempt-repository.ts:44-47` | NFR-12 | In one of my shapes (C2/C4: a sparse key counted while another key floods the same 15 minutes, statistics stale or fresh) the planner picks the single-column `attempted_at` index backward and filters by key, about 3,600 rows read for 7 matches (2.4 to 2.7 ms). Cost is bounded by the traffic of the **last 15 minutes**, not by table size, so it cannot grow the way PRF-02 did, and it is 30 to 130 times cheaper than before. | Negligible. Worst case is the whole window of one flood read once: at 2 requests a second that is 1,800 rows, at 50,000 in a burst about 50 ms, and only for a sparse key sharing the window. | None now. Optional, only if it ever shows in a trace: nothing needed in code (the composite index already exists). |
| PRF-04 | Info, carried | `throttle.ts` | NFR-12; RISK-P3, RISK-022 | Row growth under a flood (storage half). The CPU half is now closed by PRF-02. | As round 2. | Trigger before any deployment reachable without Vercel Authentication (routed). |
| PRF-06, PRF-07, PRF-08 | Info, carried | as round 2 | | Unchanged. | | |
| PRF-09 | Info, carried | `src/config/rate-limits.ts:65` | NFR-12; hosted only | `success` is not in the index, so the hosted daily-cap count still reads the day's `GLOBAL` rows. The order fix does not change that (the rows are not at the start of the order by `id` either way). | Small: tens to hundreds of rows a day at design load. | Fold into the PRF-04 trigger work. |
| PRF-10 | Closed, no action | `throttle.ts` release path | | Fault path only, as in round 2. | None. | None. |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, search p95) | None. The throttle runs only inside the log-in and register Server Actions. | none |
| NFR-07 / CI time budget (RISK-014) | Low. This delta adds one integration test and one harness start; CI shards on this head: Chromium 5m13s and 5m09s, `quality` 3m19s, all within the 12 min band. | none |
| NFR-12 (1,000 users, 100 DAU, 50 concurrent; Neon Free; pool of 5) | **Low.** The sustained-flood cost of the throttle is bounded again. Row growth stays with PRF-04. | PRF-02 (closed), PRF-04, PRF-09, PRF-11 |
| NFR-03 / threat B1 (D) (throttle stays cheap under attack) | **Low.** Each count is 0.1 to 3 ms regardless of table or flood size. | PRF-02 (closed), PRF-04 |
| NFR-11 | None, not touched. | none |

## Previous Findings (re-review)
| ID | Round 2 | Round 3 |
|----|---------|---------|
| PRF-02 | Major, reopened (`ORDER BY id`, 162 ms against 0.3 ms) | **Closed**: fixed, measured, and pinned by a SQL assertion |
| PRF-03 | Closed, rebuttal accepted | Unchanged (master to rule) |
| PRF-04, 06, 07, 08, 09 | Info, carried | Info, carried |
| PRF-10 | Info | Closed, no action |

## Cleanup note
My scratch files were in `.claude/tmp/prf-r3` and the scratch database `prf_r3_scratch` in the local `nutrelia-db` container. The command that would have dropped the database and removed the folder was **denied by the permission system**, so I did not retry or work around it. Both remain, and the housekeeper or the delivery lead should remove them (`DROP DATABASE prf_r3_scratch;` on the local container only, and delete `.claude/tmp/prf-r3`). They contain no secrets and no repository data (the folder holds the generated load script, the query script and a copy of the migration SQL; the Prisma script contains the documented local-only docker-compose credential).

## Hand-off
- Status: COMPLETE (cleanup of my own scratch database and folder denied by the permission system; reported above, not worked around)
- Verdict: **APPROVE**. Open findings by severity: Blocker 0, Critical 0, Major 0, Minor 0, Info 5 (PRF-04, 06, 07, 08, 09 carried; PRF-11 new, no action). Closed this round: PRF-02, PRF-10.
- Artefacts written/updated: `docs/06-reviews/NUT-97/performance-r3.md`
- Jira / GitHub updates: Jira NUT-97 comment (see the orchestrator's note); no PR comment (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator, to consolidate round 3 (performance now APPROVE) and proceed to the story gate once QA round 2 and the quality delta are in; housekeeper for the scratch database `prf_r3_scratch` and `.claude/tmp/prf-r3`.
