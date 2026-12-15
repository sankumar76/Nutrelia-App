# Review Report — STORY-02.05 (NUT-97) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-97-login-lockout-signup-throttle` (PR #100, merge-base `5bcd06d`) |
| Commit reviewed | `bd16fd0` |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The request path is cheap and correct in shape: a refused log-in makes 0 Argon2id calls, each throttle statement is its own autocommit statement (no pool connection is held across a hash), the composite index matches the window count, and the HMAC costs about 25 µs a call. Two Major findings stop the story. **PRF-02:** the window count is unbounded, so the cost of one count grows with the attacker's own request rate, because refused attempts keep inserting rows into the key they are counted on; a one-line cap removes it. **PRF-01:** `master` is already in the §9.2 **Act** band for WebKit (14m07s) and Firefox (14m52s), this PR adds 20 e2e tests and carries no shard bump, so by the stop-the-line rule it cannot merge before PR #98 (NUT-114 sharding) lands and a `master` push run is Green again. No code change is needed for PRF-01, only merge order.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 |
| Minor | 3 |
| Info | 3 |

## Checks Run
Read-only: `git diff origin/master...bd16fd0`, CI step and job timestamps, per-test durations parsed from the Playwright logs of the two CI runs, one Node micro-benchmark. No suite, build or e2e run; no database was provided, so no `EXPLAIN` (query costs below are reasoned from the index and labelled **estimate**).

| Check | Source | Result |
|-------|--------|--------|
| e2e Chromium, PR run 49647191153 (`bd16fd0`) vs master run 49631966531 (`5bcd06d`, the merge-base) | job and step timestamps, Playwright summary | Job 8m35s vs 7m31s (+1m04s); `test:e2e` step 7m20s vs 6m22s (+58 s); 1,257 tests (1,246 passed, 11 skipped) vs 1,237 (1,226 passed, 11 skipped). 20 tests added, all executed on Chromium |
| Run-to-run noise | same 1,237 tests, runs 49495335035 (`e3c4df7`) vs 49631966531 | Chromium 8m09s vs 7m31s, WebKit 11m11s vs 14m07s, Firefox 16m17s vs 14m52s; NUT-149 PR run (no e2e test added) 8m01s Chromium. A single job-to-job delta is good to about ±30 s on Chromium and much more on the other engines, so cost is attributed from per-test durations below |
| New spec `e2e/nut-97-login-lockout.spec.ts`, Chromium | per-test durations in the PR log | 20 tests, 39.1 s of worker time (avg 1.96 s; the suite average is 0.58 s). About 20 s of wall time on 2 workers |
| Existing specs given `clearLoginAttemptsOf` in `beforeEach` | per-test durations, PR vs master | `nut-18-login` 18.8→20.1 s, `login-a11y` 5.1→5.8, `qa-demo-accounts` 2.8→3.3, `qa-journey` 19.7→23.0, `qa-shell` 26.8→29.8 (about +0.06 to 0.09 s per test); `nut-18-logout-more`, not changed, 5.9→6.9. Net hook cost about +8.8 s of worker time (≈ 4 s of wall time) per engine |
| `quality` job | job timestamps | 3m08s vs 2m45s, 21% of `timeout-minutes: 15`, Green. `npm test` step 1m27s vs 1m12s (about 135 new unit and integration tests) |
| PR feedback target (quality + slowest Chromium e2e) | job timestamps | 11m55s end to end against the 15 min target, met |
| HMAC-SHA256 key derivation | `node` micro-benchmark, 200,000 calls, Node 24.19 on the dev machine | 25 µs per call (includes `createHmac` set-up). At most 4 calls per request: about 0.1 ms. Negligible next to Argon2id (70 to 140 ms) |

### Request-path cost (estimate)
Assumption: 2 to 4 ms per statement (app and Neon co-located, pooled; the NFRs give no figure). Every statement is sequential and autocommit.

| Path | Statements before the decision | After | Added latency |
|------|-------------------------------|-------|---------------|
| Log-in, allowed (success) | 6: purge `DELETE`, `IP` insert, `IP` count, account read, `ACCOUNT` insert, `ACCOUNT` count | 1 (`updateMany success=true` by id) | 18 to 28 ms on top of one Argon2id (70 to 140 ms) |
| Log-in, wrong password | 6 | 0 | 12 to 24 ms |
| Log-in, refused | 6 | 0 | 12 to 24 ms, **0 Argon2id** (verified in `login-service.ts:121-124`: return before `hashPassword` and `api.*`) |
| Sign-up, `local` or `ci` | 7 (purge, then insert and count for `IP`, `EMAIL`, `USERNAME`) | 1 | 24 to 32 ms |
| Sign-up, hosted (`preview`) | 9 (adds the `GLOBAL` reservation insert and count) | 1 | 30 to 40 ms on top of one hash (70 to 140 ms) |

Connection pool: `POOL_MAX = 5` per instance (`src/server/db.ts`). The throttle takes a connection for one short statement at a time and never holds one across Argon2id, so at the NFR-12 design load (50 concurrent, 100 DAU) it adds well under 1 ms of pool time per second per user. No pool finding.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | **Major** | `.github/workflows/ci.yml` (unchanged, no shard); `e2e/nut-97-login-lockout.spec.ts` (+20 tests) | Architecture §9.2 "CI time budget" (Act band, stop the line); NFR-07; RISK-014; issue #88 | `master` is already in Act on two engines: run 49631966531 gives WebKit 14m07s and Firefox 14m52s (Act is above 14 min; timeout 20 min). Sharding is not on `master` (PR #98 is open). This PR adds 20 e2e tests (16 run on every engine, 4 on Chromium only) and does not carry the shard bump. | The rule says no story that adds e2e tests merges until the tactic lands and a `master` push run is back in Green. Merging first puts Firefox at about 15m42s (79% of the kill) and WebKit about 14m55s (estimates, table below). A Firefox timeout is a red `master` (RISK-018). | **No code change in this PR.** Merge PR #98 first and wait for a Green `master` push run, then merge #100. Orchestrator owns the order. The PR's own Chromium job is Green (8m35s, 43%). |
| PRF-02 | **Major** | `src/server/repositories/auth-attempt-repository.ts:35-45` (`countAttempts`), called at `src/server/services/throttle.ts:144` | AUTH-06; architecture §8 "Sign-up throttle" (CPU and storage protection); NFR-12; threat B1 (D) | The window count is `count(*)` over every row of the key in the window, but the decision needs only "is it above `limit`". Refused attempts still insert a row on that same key (by ruling, QA-OQ-1), so the rows of a flooded key grow with the attacker's own rate, and every request counts all of them. `success` is not in the index, so a `failures` or `successes` count also fetches each heap row. Cost per request is O(m), m = rows of the key in the window, so total work under a flood is O(n²). | **Estimate** (not measured): about 5 to 10 µs per row. One client sending 11 requests a second at one `IP` key (or one account) reaches m ≈ 10,000 in 15 min, so each count takes 50 to 100 ms and the flood then costs about 1 s of DB time per second, which stalls every other log-in and sign-up on a small Neon compute. At 2 requests a second the cost is still about 10 to 20 ms. The throttle's job is to stay cheap under attack; today it gets dearer the harder it is attacked. Not reached by the invite-only load behind Vercel Authentication (30 to 50 DAU). | Bound the read by the limit: `findMany({ where, select: { id: true }, take: rule.limit + 1 })` and use `rows.length` (or `count({ where, take })` if the project's Prisma version supports it: verify). The decision `counted > limit` is identical, and the cost becomes O(limit), at most 6 to 11 rows, at any flood rate. Add one integration case with, say, 200 rows on one key that proves the same decision. No schema change; no index change needed. |
| PRF-03 | Minor | `src/server/services/throttle.ts:102-108` (`beginThrottle`) | AC-17 | The purge `DELETE ... WHERE attempted_at < cutoff` runs as the first statement of every log-in and sign-up, although almost every call deletes 0 rows. It is 1 of 6 to 9 statements. At volume it also re-scans the head of `idx_auth_attempt_attempted_at` over dead index entries until autovacuum runs (the usual "delete oldest first" queue pattern), and concurrent requests purge the same rows. | At the NFR-12 load: one idle round trip (about 3 ms) per attempt, no real cost. Under a flood it adds a contended statement to every request. | Purge at most once per interval per instance (module-level `lastPurgeAt`, for example every 60 s), keeping the 24 h cutoff and the fail-open logging. Retention (24 h) and AC-17 are unchanged. |
| PRF-04 | Minor | `src/server/services/throttle.ts:133-145` (`recordStep`); `:204-210` | NFR-12 (Neon Free: 1 GB, compute 100 CU-h, RISK-P3); architecture §15 (no scheduled purge) | Every attempt writes its rows before the decision, refused or not: 2 rows per log-in, 3 per sign-up (4 hosted), and none of it is capped. Rows live 24 h and leave only through purge on write. | Expected load: about 600 to 10,000 rows a day (100 to 1,000 users at 3 to 5 log-ins), tens of KB. **Estimate** under a flood at R requests a second: about 170,000 × R rows a day, about 250 bytes each with three indexes, so R = 10 is about 1.7 M rows (about 430 MB) and R = 25 would fill Neon Free. The same traffic keeps the database awake (compute budget). Architecture accepts the exposure only behind Vercel Authentication (HS-6, RISK-022). | No change needed now. Record the trigger: before any deployment reachable without Vercel Authentication (including the production domain), add the edge rule already named in §8 B1 (Vercel WAF rate limit on `POST /login` and `POST /register`) and, in the helper, skip the insert once the `IP` key is already over its limit (the STORY-02.04 / NUT-118 AC-D short-circuit already does this for log-in; sign-up needs the same). Owner: solution-architect to carry the trigger in §15. |
| PRF-05 | Minor | `e2e/nut-97-login-lockout.spec.ts:217` and `:292-325` | Architecture §9.2 T2 ("T2 misuse in either direction is a finding"); NFR-07 | The `keys and table (Chromium)` block skips WebKit and Firefox. Three of its four tests are database or server-answer checks and belong there. The fourth, "a sixth sign-up ... Create account enabled, values kept and focused", asserts `toBeFocused()`, `toBeEnabled()` and form state in the browser; T2 keeps focus assertions on all three engines. | Register-form focus after a refusal is checked on Chromium only. Cost to restore on the other engines: about 4 s of Chromium time, so about 10 s per extra engine, split over the shards. | Move that one test out of the Chromium-only block (keep the `x-forwarded-for`-free body as is), or split the focus assertions into their own test that runs on all engines. The other three stay where they are. |
| PRF-06 | Info | `src/server/services/throttle.ts:133-145`, `:164-171`; `src/server/services/login-service.ts:137`; `src/server/services/auth-service.ts:134` | NFR-12 | (a) The `IP`, `EMAIL` and `USERNAME` pairs are independent and run one after another (6 sequential statements); running the three pairs together would cut the depth to 2 but would take up to 3 of the 5 pool slots per request, so keep it sequential unless sign-up latency becomes an issue. (b) For `SIGNUP`, `counts` is `all` for the identifier keys, so nothing reads the `success` update that `settle(true)` writes to those 3 rows: 1 statement and 3 dead tuples per created user for no reader. (c) `settle(true)` is awaited before the log-in returns; it is bookkeeping only and could run after the response. | About 3 ms each. | Optional: (b) skip the update for keys whose rule counts `all` (architecture §8 says "success is set after the outcome is known", so check that with the architect first); (c) `after()` / `waitUntil`. No action needed at v1.0 load. |
| PRF-07 | Info | `e2e/support/db.ts:58-80` (`clearLoginAttemptsOf`) | Architecture §9.2 T3 | Each call builds a new `PrismaClient` and pg pool, opens a connection and disconnects, once per test in 5 specs (about 120 tests per engine). Measured about 0.06 to 0.09 s per test, about 4 s of wall time per engine, and the same hook runs on every engine. | About 12 s of wall time across the three engines on a push to `master`. Small. | Reuse one client per worker (lazy module-level client, `$disconnect` in a worker-scoped `afterAll`), or clear only in the tests that fail log-ins. |
| PRF-08 | Info | `docs/02-product/prd.md` NFR table | NFR-01, NFR-12 | The PRD has no latency target for the log-in and register actions, and no stated behaviour or cost bound for the auth endpoints under flood. Assumption used here: p95 server time of a log-in or sign-up at most 1 s, and a refused attempt cheaper than an allowed one at any request rate. Owner: product-manager. | Review basis only. | Add one line to NFR-01 or NFR-12, or confirm the assumption. |

### CI time budget table (§9.2 "Who checks")
Latest green `master` push run: 49631966531 on `5bcd06d`, unsharded (PR #98 is open). Two projections: the §9.2 formula (tests added × QA's wall per executed test), and a **measured-scaled estimate**: the new tests cost 5.7 times the suite average on Chromium (39.1 s of worker time for 20 tests), which the formula does not see. Scaling: Chromium wall for the 16 all-engine tests ≈ 15.9 s plus the hook cost ≈ 4.4 s; WebKit and Firefox per-test cost is 2.4 and 2.5 times Chromium's (0.746 and 0.77 s against 0.313 s, from the same run).

| Engine | Shards today | Slowest job, latest master push | Added by this PR (formula / measured-scaled) | Projected job, unsharded (formula / scaled) | Band | After PR #98 (2 / 3 / 4 shards, about 4.5 to 5 min per job today) |
|--------|--------------|---------------------------------|----------------------------------------------|---------------------------------------------|------|------|
| Chromium | 1 | 7m31s (test step 6m22s) | 20 tests: +7 s / +24 s | 7m38s / 7m55s | Green (≤ 12 min) | about 5 min (+12 s per shard) Green |
| WebKit | 1 | 14m07s (12m48s) | 16 tests: +9 s / +49 s | 14m16s / 14m56s | **Act** (> 14 min) | about 5 min (+16 s per shard) Green |
| Firefox | 1 | 14m52s (13m39s) | 16 tests: +14 s / +51 s | 15m06s / 15m43s | **Act** | about 5 min (+13 s per shard) Green |

PR run band (slowest Chromium job of the PR): 8m35s, Green. The estimate columns are not measured on WebKit or Firefox: the PR run is Chromium only, and the developer's local three-engine run (52 passed, 8 skipped) gives no timings. QA's sprint regression should record the real figures after #98.

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, search p95) | None. The throttle runs only inside the log-in and register Server Actions, not on any GET page or `/api/foods/search`. | none |
| NFR-07 / §9.2 CI time budget (RISK-014, #88) | **Major today**: `master` is in Act on WebKit and Firefox, and this PR adds e2e time without a shard bump. Chromium and the PR run are Green. | PRF-01, PRF-05, PRF-07 |
| NFR-12 (1,000 users, 100 DAU, 50 concurrent; Neon Free compute and 1 GB; pool of 5) | Low at design load (6 to 9 extra statements per auth action, a few thousand rows a day, no connection held across a hash). **Medium under a flood**: count cost grows with the attacker's rate, rows grow without a cap, and the traffic keeps Neon awake (RISK-P3). | PRF-02, PRF-03, PRF-04, PRF-06 |
| NFR-03 / threat B1 (D) (throttle must stay cheap under attack) | The throttle is the control; its own cost under attack is PRF-02 and PRF-04. | PRF-02, PRF-04 |
| NFR-11 (parse and match) | None, not touched | none |

## Notes on what was checked and found sound
- **Index fit.** `(action, key_type, key_hash, attempted_at DESC)` serves the window count as equality on three columns plus a range on the fourth; `(attempted_at)` serves the purge. Both are needed and neither is redundant. Three indexes per insert (with the primary key) is acceptable at this volume.
- **No lock scope problem.** Every statement is autocommit (`auth-attempt-repository.ts` header), so no row lock is held across a hash, and a throttle row never rolls back with a sign-up.
- **Zero Argon2id on refusal.** A refused log-in returns at `login-service.ts:121-124` before `hashPassword` and before the Better Auth call; a refused sign-up returns at `auth-service.ts:124-127` before the common-password list, the lookups and the hash.
- **HMAC input is bounded.** `hashKey` throws above `IDENTIFIER_MAX_LENGTH`, so an attacker-sized string never reaches the HMAC.
- **T2 use is right for three of the four Chromium-only tests,** and the 16 browser-behaviour tests run on all three engines.
- **Index-ordered purge, `Date` cutoff, no raw SQL.** Matches AC-17 and C41 (NUT-149).

## Previous Findings (re-review only)
Not applicable, round 1.

## Hand-off
- Status: COMPLETE
- Verdict: **REQUEST CHANGES**. Findings by severity: Blocker 0, Critical 0, Major 2 (PRF-01, PRF-02), Minor 3 (PRF-03, PRF-04, PRF-05), Info 3 (PRF-06, PRF-07, PRF-08)
- Fix list for the developer: PRF-02 (required, one line plus one test); PRF-03 and PRF-05 (recommended in the same pass); PRF-06, PRF-07 optional. PRF-01 needs no code: merge order (PR #98 first, then a Green `master` push run).
- Artefacts written: `docs/06-reviews/NUT-97/performance.md`
- Issues for other roles: solution-architect, carry the PRF-04 trigger in §15 and confirm whether the `success` update on `counts: all` keys can be dropped (PRF-06 b); product-manager, PRF-08; orchestrator, merge order for PRF-01 and the Act-band read after each `master` push; QA, record real WebKit and Firefox timings for the new spec after #98 lands.
- Open questions: none. Risks raised: none new (RISK-014 and RISK-P3 already cover PRF-01 and PRF-04).
- Recommended next agent: developer, to fix PRF-02 (and PRF-03, PRF-05); orchestrator, to hold the merge of #100 behind #98.
