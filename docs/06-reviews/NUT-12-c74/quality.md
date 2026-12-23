# Review Report — NUT-12-c74 (GitHub #99, PR #103) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-12-ac6-10-pool-flake` |
| Commit reviewed | 826e118 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
C74 is met. The new sampler counts every session that the code under test opens, and nothing else. It does not weaken `≤ 5`. A mutation that gives the pool a real sixth connection still fails with `expected 6 to be less than or equal to 5`, and a mutation that loses the tag fails loudly instead of passing (see Checks Run). The fix is right, but the stated root cause is not. The original sampler could not have held a second session (QLT-01). The "mechanism evidence" in the PR shows a defect of the developer's intermediate version, not of the original test. This does not affect the fix: the new filter excludes every plausible non-application source of the original sixth session. The control test is useful but has a premature-exit race and a teardown that can mask a failure (QLT-02, QLT-03). Both are cheap to fix and test-only.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff origin/master...826e118` | 1 file, `tests/acceptance/nut-12/ac6-health.test.ts`, +83 / -8. Test-only, no `src/` |
| CI on head | `gh run view 49646145621` | headSha 826e118: quality, security and e2e (chromium) all pass |
| Original failure | `gh run view 49620068209 --attempt 1 --log-failed` | `AC6-10 … expected 6 to be less than or equal to 5` at old line 280 (1887 ms) |
| Stability (own run) | AC6 file × 5, sequential, from an isolated `git archive 826e118` copy in the reviewer scratchpad (local compose Postgres 17, no `.env.local`) | 5 of 5 runs: 16/16 passed. Main AC6-10 took 2.08–2.26 s, control 2.16–2.23 s |
| Mutation M1: real sixth app session | same copy, `src/server/db.ts` `POOL_MAX = 6`, `-t "AC6-10"` | **Main test fails: `expected 6 to be less than or equal to 5`**. Control passes. The limit still bites |
| Mutation M2: tag lost | `db.ts` strips the query string from `DATABASE_URL` before `PrismaPg` | **Both fail: `expected 0 to be greater than 1`; `expected +0 to be 2`**. A lost tag cannot pass silently |
| Full suite, lint, type-check | not run | Orchestrator runs G5 (brief). PR reports full suite 3289 passed, lint and tsc exit 0 |
| Library behaviour | `node_modules` of dev1 (pg 8.23.1) | `pg-connection-string/index.js:40` copies every URL query parameter into the config. `pg/lib/connection-parameters.js:60` merges the parsed URL **over** explicit config, and `:119,148` sends `application_name` at startup. `pg-pool/index.js:472-476` calls `client.release()` **before** it resolves `pool.query()`. `@prisma/adapter-pg` `performIO` → `pool.query`, `startTransaction` → `pool.connect()` (`dist/index.js:744`): both use the same pool and therefore carry the tag |

## AC conformance (C74, D-023 (1), D-041 (3))
| Requirement | Implemented in | Tested by | Result |
|-------------|----------------|-----------|--------|
| The sampler excludes its own sessions | `maintenanceUrl` → sampler in `postgres` DB (`ac6-health.test.ts:57-59, 297`) | Control `:343-346` (`current_database() = 'postgres'`) | Pass |
| The sampler excludes other clients and other test files | `countSessionsOpenedBy` filters `datname` + random `application_name` + `backend_type` (`:67-78`) | Control `:318-357` (2 of ≥ 4 counted) | Pass (see QLT-02) |
| Counts every session the application pool opens | Tag on both stubbed URLs via `loadDb(withApplicationName(...))` (`:294-295`); `db.ts` is the only runtime pool in `src/` (`git grep`) | Main `:314`; control `:349`; mutations M1, M2 | Pass |
| `≤ 5` not weakened; load unchanged | `:310-315` unchanged (30 × `pg_sleep(0.3)`, `> 1`, `≤ 5`) | M1 | Pass |
| Root cause stated | PR body, #99, JSDoc `:51-56` | — | **Inaccurate (QLT-01)** |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `tests/acceptance/nut-12/ac6-health.test.ts:51-56`; PR #103 "Root cause"; #99 closing comment | Coding standards (accurate comments); D-023 (1) root-cause record | The stated root cause cannot have happened. The old sampler ran one query at a time. pg-pool releases the client before `pool.query()` resolves (`pg-pool/index.js:472-476`), and at a 40 ms poll the 10 s default idle timeout never fires, so the sampler pool always held **one** session. The old query excluded that session with `pid <> pg_backend_pid()`. The cited evidence (3 of 3 failures with a sixth *tagged* session) is a defect of the intermediate version. That version stubbed `DATABASE_URL_UNPOOLED` to the tagged URL, so `adminUrl()` gave the sampler the application's tag, and the new query had no self-exclusion. The JSDoc records this as the history of the original test ("under the same application name"). More likely sources of the original sixth row: the untagged backend of AC8-05's client, which closed in the `afterEach` just before and can still be listed while it exits; or an autovacuum worker in the test DB. CI creates and drops about 140 databases per run, so the launcher starts workers often, and the old query did not filter `backend_type`. pg-pool enforces `max`, so a real sixth pool connection is the least likely source | No defect escapes. The new filter excludes all of these candidates, and M1 shows a real sixth session is still caught. The cost is a wrong record. The next person to see a flake here will look in the wrong place, and the comment gives the wrong reason for the maintenance database. The real reason is that `adminUrl()` follows the stubbed `DATABASE_URL_UNPOOLED`, which now carries the tag | Reword the JSDoc and add a correcting comment on #99 (snippet below). No change to the code |
| QLT-02 | Minor | `ac6-health.test.ts:334-341, 349` | Test determinism | The control loop stops as soon as `everyone ≥ 4`, and `everyone` counts any session in the DB. The previous test's five tagged sessions may still be listed while they exit, and a stray backend can also inflate the count. Either can end the loop before the two application sessions exist: the first Prisma query after `vi.resetModules()` includes client start-up. Then `ours` is read as 0 or 1 and `toBe(2)` fails | A rare false red in the control, which is the same class of flake C74 removes from the main test. 5 of 5 local runs passed, so this is low likelihood | Wait for the state the assertions need: loop `while (attempt < 50 && (ours < 2 \|\| everyone - ours < 2))`, then keep `expect(ours).toBe(2)` and assert `everyone - ours ≥ 2`, which proves the other client's sessions were present and not counted. A tagged-count regression to "count everything" still reads 4 and fails |
| QLT-03 | Minor | `ac6-health.test.ts:351-356` | Error paths / cleanup | `finally { await running; await other.$disconnect(); await admin.$disconnect(); }`: if any `pg_sleep` query rejects (for example on the 10 s `query_timeout` on a slow runner), `await running` throws. Then `other` and `admin` are never disconnected, and the thrown error **replaces** an assertion error from the `try` block | On a failure the report shows the wrong error, and two pools stay open until `drop() WITH (FORCE)`. A passing run is not affected | `finally { await Promise.allSettled([running]); await Promise.allSettled([other.$disconnect(), admin.$disconnect()]); }` and let the `try` block surface the failure (or `await running` as the last statement of `try`) |
| QLT-04 | Info | `:45-49, 294-295`; `src/server/db.ts:27-34` | Brief question: can the tag miss an app session? | No. (1) `db.ts` is the only runtime pool in `src/`. (2) `loadDb` stubs **both** `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the tagged URL, so any code in that module graph is tagged. (3) The URL `application_name` overrides an explicit pool option or `PGAPPNAME` (`connection-parameters.js:60`). (4) Transactions use the same pool. (5) If the tag is ever lost, `> 1` fails (M2). The untagged URLs in this test are the deliberate `connect(database.url)` and `maintenanceUrl` only | — | — |
| QLT-05 | Info | `:75` | — | Good. `backend_type = 'client backend'` correctly leaves out parallel workers and autovacuum workers, which carry the database's `datname` and were counted before. Neither is a pool connection | — | — |
| QLT-06 | Info | `:57-59` | Portability | The sampler depends on a `postgres` database on the test server. It exists in the compose image and the CI service container. Without it the connect fails loudly, not silently. The harness only allows local servers (`assertLocalDatabase`) | — | None. Optionally state the dependency in the JSDoc |

<details><summary>Code suggestions</summary>

### QLT-01 (JSDoc at `:51-56`)
**Suggested**
```ts
/**
 * The same server, its `postgres` maintenance database. The sampler must not connect to the database it
 * measures: `adminUrl()` follows `DATABASE_URL_UNPOOLED`, which `loadDb` points at the tagged test URL, so a
 * sampler there would carry the application's name and count itself. Measuring from `postgres` keeps every
 * sampler session out of the count, however many its pool opens (C74, #99).
 */
```
Correcting note for #99: "The original test's sampler held one session, which it excluded. The sixth row was most likely a non-application backend in the test database (a closing session of the previous test, or an autovacuum worker). The fix excludes both, and every other non-application session. A real sixth pool session still fails (mutation `POOL_MAX = 6`)."

### QLT-02 / QLT-03 (control test)
```ts
try {
  let ours = 0;
  let everyone = 0;
  for (let attempt = 0; attempt < 50 && (ours < 2 || everyone - ours < 2); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    // ...same two reads...
  }
  // ...current_database() check...
  expect(ours).toBe(2);
  expect(everyone - ours).toBeGreaterThanOrEqual(2); // the other client's sessions were there and not counted
} finally {
  await Promise.allSettled([running]);
  await Promise.allSettled([other.$disconnect(), admin.$disconnect()]);
}
```
</details>

## Issues for other roles
- **master (D-025 (5) diff read):** C74 is substantively met. QLT-01 concerns the record, not the fix. Decide whether QLT-01 to QLT-03 are fixed on this PR or deferred as a `tech-debt` issue. None of them blocks C74.

## Round 2 (E2, D-042): delta `826e118..e589d10`

| Field | Value |
|-------|-------|
| Commit reviewed | e589d10 (one commit on 826e118, PR #103 head) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

### Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta | `git diff 826e118 e589d10` | 1 file, +9 / -8, three hunks: JSDoc `:51-56`, control loop `:334`, control assertions and teardown `:350-356` |
| Untouched | same diff | The main AC6-10 test (`:291-316`), `countSessionsOpenedBy` (`:67-78`), `withApplicationName` and `maintenanceUrl` bodies have no hunks |
| CI on head | `gh run view 49654249627` | headSha e589d10: quality, security, e2e (chromium) pass |
| Own run | AC6 file × 2 from an isolated `git archive e589d10` copy in the reviewer scratchpad | 2 of 2: 16/16 passed |

### Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 | Minor | Fixed | JSDoc now gives the real reason for the maintenance database: the stubbed `DATABASE_URL_UNPOOLED` carries the tag. This matches the suggested text. #99 has a correcting comment that says the original cause is not determined and names the likely sources |
| QLT-02 | Minor | Fixed | The loop runs while `ours < 2 \|\| everyone - ours < 2`. It now asserts `ours === 2` and `everyone - ours ≥ 2`. Stale sessions can no longer end the loop early. A regression to "count everything" makes `everyone - ours` 0, so the loop runs out and the assertion fails |
| QLT-03 | Minor | Fixed | `Promise.allSettled([running])`, then `allSettled` on both disconnects. An assertion error from the `try` block is no longer replaced, and both pools are always closed |
| QLT-04..06 | Info | n/a | Unchanged |

| ID | Severity | File:line | Issue | Note |
|----|----------|-----------|-------|------|
| QLT-07 | Info | `ac6-health.test.ts:355` | `allSettled([running])` also hides a rejected `pg_sleep` query when the assertions pass | Acceptable. An early rejection leaves `ours < 2`, so the test still fails. A late rejection does not change what the control proves (the counting). No action |

Round 2 counts: Blocker 0 · Critical 0 · Major 0 · Minor 0 · Info 1 (QLT-07). C74 is met.
