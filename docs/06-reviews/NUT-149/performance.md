# Review Report — STORY-01.12 (NUT-149) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-149-db-timezone-utc` (PR #102, merge-base `5bcd06d`) |
| Commit reviewed | `99fd933` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

## Summary
No `src/` change, so no runtime hot path moves. The migration is one catalogue update (O(1), independent of table size or data volume) and adds no per-connection cost: the zone is a database-level default applied at backend start, so there is no `SET` round trip per connection and no startup parameter that Neon's PgBouncer would reject. The two new test files cost about 2.35 s of summed test time in CI, and the `quality` job ran slightly faster than its baseline. One Info finding: the guard reads every file under three roots with no size bound, which is harmless today and worth a one-line cap before the S4 reference-data import lands.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 1 |

## Checks Run
Measured from CI, no local benchmarks (as briefed). A/B pair: master push run 49631966531 on `5bcd06d` (the merge-base, so the same code plus PR #95) against PR run 49633356675 on `99fd933` (merge-base plus these 4 files). Read with `gh run view` and the job log of `quality`.

| Check | Source | Result |
|-------|--------|--------|
| `npm test` step wall time | CI step timestamps | 72 s baseline (142 files) vs 71 s PR (144 files); vitest `Duration` 70.82 s vs 69.88 s. No measurable change; the difference is runner noise |
| `quality` job total | CI job timestamps | 165 s baseline vs 171 s PR, against `timeout-minutes: 15` (900 s): 19%, Green (rule: Green up to 60%, architecture §9.2 "CI time budget") |
| `tests/integration/database-timezone.test.ts` | vitest per-file time in the log | 2,313 ms for 7 tests (3 `CREATE DATABASE`, 2 `prisma migrate deploy` spawns). The other integration files take 1.5 to 12.2 s (e.g. `email-outbox` 2.1 s, `migrations` 2.9 s, `seed-demo` 12.2 s), so it sits at the cheap end |
| `tests/config/session-zone-guard.test.ts` | same | 32 ms for 46 tests |
| `Migration drift check` step | CI step timestamps | under 1 s on both runs |
| `vercel-build` in the e2e job (runs `migrate deploy` over every migration, then the build) | CI step timestamps | 15 s on the PR run; 14 s to 18 s on the three baseline engine jobs. The extra migration is not visible |
| `e2e (chromium)` job | CI job timestamps | 8m01s against `timeout-minutes: 20`: 40%, Green. No e2e test was added; the PR run is Chromium only, so it is not an A/B against the three-engine baseline run (7m31s Chromium there) and the 30 s gap is not attributed to this PR |
| Guard scan size | `git ls-tree -r -l 99fd933 -- src prisma scripts` | 230 tracked files, 630 KB in total, largest 15.7 KB (`src/app/globals.css`); `src/generated` (14 untracked files on disk) is walked but not read |
| Pool and connection impact | read `src/server/db.ts`, `tests/integration/setup.ts`, the diff | see "Connection-pool impact" below |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `tests/config/session-zone-guard.test.ts` :50-58 (`BINARY_FILES`, `scannedFiles()`) and :87 (`readText` in the AC-4 scan) | Architecture §9.2 CI time budget (quality job Green up to 60%); AC-4 | The guard reads every file under `src/`, `prisma/` and `scripts/` whole, as UTF-8, with only an extension deny-list (`BINARY_FILES`) and no size cap. Cost today: 230 files, 630 KB, 32 ms. The scan walks the disk, not git, so a large untracked or generated data file placed in these roots is read on every `npm test`. S4 (FDB-01) brings a reference-data import and a 20,000-row synthetic food generator (architecture §16, NFR-01 test data); if their CSV or JSON output sits under `prisma/seed/` or `scripts/`, it is read and matched against 8 regexes each run | Estimate, not measured: 20,000 rows at about 100 B is roughly 2 MB, still tens of ms. A 50 to 100 MB file would add seconds and a large string allocation in the worker. The regexes are linear (no nested quantifiers), so only file size matters. No budget risk now; the quality job is at 19% of its timeout | In the next story that adds data files to those roots (S4 FDB-01), either keep them outside the three roots (as `data/reference/incoming/` already is) or add a size ceiling to `scannedFiles()` (for example skip above 1 MB and assert that no source file exceeds it, so a skipped file is a visible failure rather than a silent hole). Owner: developer, trigger S4. No change needed for this PR |

## Detailed notes

### Migration cost and locking on Neon (checked, no finding)
- **Work done:** one `DO` block that runs `ALTER DATABASE <current> SET timezone TO 'UTC'`. This writes one row in `pg_db_role_setting` (a shared catalogue). It touches no user table, rewrites nothing, builds no index and scans no data, so its cost does not grow with the 1 GB Neon Free limit or any NFR-12 volume (1,000 users, 50 concurrent). Expect milliseconds.
- **Locking (from PostgreSQL's documented behaviour, not measured on Neon):** `ALTER DATABASE ... SET` takes a lock on the database object and a row lock on that catalogue, not on any table, so it does not block queries from sessions already running on the preview. It does not terminate or reset live sessions: they keep the zone they started with, which architecture §5.3 rule 1 already covers (the pooler's earlier server connections report `GMT`, same zero offset). Prisma holds its own advisory lock while `migrate deploy` runs, so two deploys cannot interleave.
- **Where it runs:** `vercel-build` over `DATABASE_URL_UNPOOLED`, before `next build`, as every migration does. It adds no extra compute wake-up (the deploy already connects), so no change to the Neon Free 100 CU-h/month figure (NFR-12, RISK-P3).
- **Failure path:** a role that is not the database owner makes `migrate deploy` fail and the previous deployment keeps running (A-ARCH-14); Prisma then records a failed row and later deploys stop on P3009 until the documented `resolve` steps are run. That is an availability and process matter, already written out in the Dev Record fallback and cross-referenced to the security and quality reviews; it is not a resource cost.
- **Rejected alternatives, confirmed as the cheaper choice:** a per-connection `SET` or `options=-c TimeZone` would add a round trip or a startup parameter on every new pooled connection, and Neon's PgBouncer rejects unsupported startup parameters (the `statement_timeout` note in `src/server/db.ts`). The database-level default costs nothing per connection. Good call.

### Guard scan cost (PRF-01)
Files walked: all of `src/`, `prisma/`, `scripts/` (`filesUnder` runs a `readdirSync` plus a `statSync` per entry, three times per test run because three tests call `scannedFiles()`). Files read: the 230 non-binary files outside `src/generated`, once, in the first test; the migration is read a second time by the exemption check. Cost is linear in the file count and bytes; measured 32 ms for the whole file. At the v1.0 scale (a few hundred to about 1,000 source files) it stays below 0.2 s. Repeating the walk three times is a micro-cost and is not worth a change.

### Integration test cost in the CI quality job
- Per run: three `CREATE DATABASE` and drop pairs, two `prisma migrate deploy` child processes (one for the migrated database, one in the Kolkata case, which needs an unmigrated database so it cannot share the first), and five `getDb()` clients (`vi.resetModules` plus a dynamic import each, disconnected in `afterEach`). Measured total 2.3 s, within the 60 s `testTimeout` by a wide margin and about 3% of the 70 s `npm test` step.
- Effect on the other integration tests: every `createMigratedDatabase()` now applies one more migration (one statement, in the millisecond range). The suite wall time did not move (70.82 s to 69.88 s).
- Budget: `quality` is at 19% of 15 min. The 60% Warn line is 9 min, so there is room for about 6 more minutes of growth. The story adds no e2e test and changes no workflow file, so the §9.2 "who checks" trigger for reviewer-performance (e2e added or CI changed) is not met; the figures above are given as a courtesy baseline for the sprint forecast.

### Connection-pool impact
- **Runtime:** none. No `src/` change; `POOL_MAX = 5`, connect, idle and query timeouts in `src/server/db.ts` are untouched, and the per-database default adds no connection, no round trip and no startup parameter. NFR-12's 50 concurrent users are unaffected.
- **Tests:** `runtimeClient()` builds the app client (pool max 5, lazily connected) and `afterEach` disconnects it and deletes the `globalThis` singleton, so no pool outlives its test. Helper clients use `TEST_POOL_MAX = 2`; the "before", "after", direct and `bare` clients are closed in `finally` blocks. The single-statement tests hold one or two connections at a time, so the peak of this file is well below the CI service container's default `max_connections` of 100 even with other files running in parallel workers. No leak found.

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, search p95 at 20,000 rows) | None. No `src/` change, no query or index change, no per-connection cost | none |
| NFR-12 (capacity, 50 concurrent, Neon Free compute) | None. Pool untouched, no extra connection or wake-up, migration cost independent of data volume | none |
| NFR-07 / architecture §9.2 CI time budget (`quality` 15 min, e2e 20 min; Green to 60%) | Low. `quality` 171 s (19%), `npm test` unchanged within noise, e2e chromium 40%, no e2e added | PRF-01 (Info, future trigger) |
| NFR-04, NFR-20 (privacy, preview environment) | Not a performance concern here; the migration runs in the preview build over `DATABASE_URL_UNPOOLED` as designed | none |

## Previous Findings (re-review only)
First round, none.

## Issues for other roles
- None for another role from the performance view. A-ARCH-14 and P3009 recovery were noted above and sit with the security and quality reviews and the Dev Record; the missing non-owner test is explained in the Dev Record and is QA's AC1-07 to AC1-09.
- Process note: the PRD gives no CI time numbers; the CI time budget lives in architecture §9.2 and was used as the NFR source. No PRD gap raised.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-149/performance.md`
- Jira / GitHub updates: hand-off comment on NUT-149; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (PRF-01 is an Info trigger for S4)
- Verdict: APPROVE. Blocker 0, Critical 0, Major 0, Minor 0, Info 1
- Recommended next agent: orchestrator, to consolidate with the other three reviews and QA for the story gate
