# Test Cases: NUT-149 / STORY-01.12 Database sessions are UTC, enforced (C41 enabler)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-15), design only: no code, no build, no test run, no server started |
| Story | NUT-149, ACs AC-1..AC-5 (Jira is the source), Sprint 2 lane A, 1 point, enabler, no FR. Blocks NUT-97 story gate, NUT-98 T4 (NUT-134), NUT-117. Developer branch `feat/NUT-149-db-timezone-utc`; this branch (`qa/NUT-149-test-design`) holds documents only |
| Based on | Jira NUT-149 (description and comments to 2026-12-15 14:36), architecture v1.0.14 section 5.3 "Database time zone" points 1 to 5 and "Placement" (read from `docs/NUT-1-status-sprint-02`), A-ARCH-14 (architecture risk table), coding-standards section 10 SQL (D-018), DEF-015 (`docs/07-qa/defects/DEF-015-*.md`, GitHub #61), `docs/07-qa/test-plan.md` v0.3 sections 9, 11 |
| Read in the code (master `ae95a6a`) | `tests/integration/setup.ts` (harness, `createMigratedDatabase`), `src/server/db.ts` (`getDb`, globalThis singleton), `tests/acceptance/nut-12/ac1-migrations.test.ts` (AC1-06, AC1-08, AC1-10, AC1-11), `tests/acceptance/nut-19/source-scans.test.ts` AC9-04, `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08, `tests/integration/email-outbox.test.ts` AC-8, `tests/config/nut-12-config.test.ts` (raw-SQL guard style), `scripts/vercel-build.ts`, `docker-compose.yml`, `.github/workflows/ci.yml`; sibling branch `origin/feat/NUT-97-login-lockout-signup-throttle` (migration `20261215180000_auth_attempt`) |
| Next step | Execution after the developer's G5: automate exactly these cases in `tests/acceptance/nut-149/`, run the full regression, write `docs/07-qa/NUT-149-test-report.md` |

## 0. Risk signals up front

| # | Signal | Why it matters | Cases |
|---|--------|----------------|-------|
| R-1 | **A server that is UTC by default passes `SHOW TIME ZONE` by accident.** The pinned local and CI image (`postgres:17@sha256:97fb...`) both start in UTC, so the effective-zone check alone can never fail on either environment, which is exactly the failure mode the story exists to stop (a restore, a new Neon project, a developer's own server) | Vacuous test, enforcement never proven | AC2-04, AC2-05, AC2-06 |
| R-2 | **The stored-setting query must be scoped.** `pg_db_role_setting` also holds role-level and global rows (`setdatabase = 0`, `setrole = 0`). A query that only looks for `timezone=UTC` in any `setconfig` matches `ALTER ROLE x SET timezone` or `ALTER ROLE ALL SET timezone`, which is not the per-database default the architecture rules (role setting is rejected: the role name differs per environment). Required form: `setdatabase = (oid of current_database()) AND setrole = 0` | A role-level setting would satisfy a loose check | AC2-03, AC2-05 (mutation d) |
| R-3 | **Precedence.** Session startup option (`options=-c TimeZone=..`) beats role-in-database, role, database and server default. After the migration an `options=` string still wins; that is why the guard (AC-4) is the only protection against code that sets the zone, and why the DEF-015 three-zone case (which uses `options=`) stays valid until NUT-98 | The two checks (effective and stored) cover different failures; neither replaces the guard | AC2-06, AC5-04 |
| R-4 | **The guard would fail on the migration itself.** The migration holds `ALTER DATABASE %I SET timezone TO %L`, which contains `SET timezone`, a listed pattern, and the guard scans `prisma/`. The allow-list must be exactly that file. The same holds later for STORY-13.03 (`restore.sh` runs the same `ALTER DATABASE`): the guard needs an allow-list mechanism, narrow, with a "names a real file" check as in `tests/config/nut-12-config.test.ts` | Guard red on its own story, or silently widened | AC4-08 to AC4-10 |
| R-5 | **False positives on the real tree.** Today `src/lib/dates.ts` (`timeZone`, `todayInZone`), `src/lib/format-utc-timestamp.ts` (`timeZone: "UTC"`) and `prisma/schema.prisma` (`timeZone String? @map("time_zone")`) contain the word. A bare case-insensitive `TimeZone` pattern fails on them. JSX `options={...}` is a plausible future prop in `src/`. The patterns must match the connection-parameter forms (`TimeZone=`, `-c TimeZone`, `[?&]options=`), not identifiers | Guard red on `master` or training developers to disable it | AC4-05, AC4-06 |
| R-6 | **Stored key spelling is unverified.** PostgreSQL may store the canonical name (`TimeZone=UTC`) rather than the typed `timezone=UTC`. AC-2 writes `timezone=UTC`. Resolve at execution with `\drds` / `SELECT setconfig FROM pg_db_role_setting`; the oracle compares the key case-insensitively and the value exactly (`UTC`) | A literal compare could fail on a correct database, or a case-insensitive guard assumption could hide a wrong value | AC2-03, OQ-5 |
| R-7 | **Stale `getDb()` singleton.** `getDb()` caches the client on `globalThis.nutreliaDb` and reads `DATABASE_URL` once. If the singleton was created for another database (earlier import in the same worker, env not stubbed first) the test asserts the wrong database and passes vacuously | False green | AC2-07 |
| R-8 | **A pooled connection opened before the migration keeps the old zone.** `ALTER DATABASE SET` reaches sessions opened afterwards. `createMigratedDatabase` returns a lazy pool (`connect` does not query), so a harness query before `migrate deploy` would pin a pre-migration session | Flaky or wrong AC-2 | AC2-02 |
| R-9 | **Fail closed on Neon (A-ARCH-14).** A role that does not own the database cannot run `ALTER DATABASE ... SET`. `migrate deploy` must exit non-zero, the build must stop before `next build`, Prisma records a failed migration (later deploys then stop with P3009 until it is resolved), and the written fallback must work step by step | Preview broken, or worse: build continues on a non-UTC database | AC1-07 to AC1-09 |
| R-10 | **Existing tests coupled to the migration list.** `tests/acceptance/nut-19/source-scans.test.ts` AC9-04 asserts that `_profile` is the newest migration (`migrations.at(-1)`): a new migration turns it red. The NUT-97 branch already rewrites it to find `_profile` by name (same intent). Both stories change the same lines (merge conflict, and AC-5 says "no existing test changes behaviour"). Other readers: AC1-06 (unique 14-digit timestamps), AC1-10 (LF), AC1-11 (one bookkeeping row per folder) include the new folder automatically | Red regression on the first migration after `_profile`, or a conflict between two lane A PRs | AC1-10, AC5-04, OQ-4 |
| R-11 | **`DO $$ ... ; ... $$;` contains a semicolon.** Tests that split a migration on `;` (nut-12 AC1-06 on migration 0001, nut-19 `qa-nut-19-catalogue` which replays folders up to `_profile` only) are not affected today; a later "every migration is expand-only" test that splits all folders would mis-parse the block | Latent trap for later stories | AC1-02 note |
| R-12 | **Hosted checks are not reachable by agents.** Neon's pooler (PgBouncer) and the real owner rights can only be checked by Santhosh on the preview | Residual risk | H-1 to H-3 |

## 1. Approach

- **Levels.** A = Vitest static (file content, source scans). I = Vitest integration on real PostgreSQL 17 through the NUT-12 harness (`createMigratedDatabase`, throwaway `nutrelia_test_<hex>` database per file, refuses non-local hosts). X = child process (Prisma CLI, `vercel-build`). S = scratch clone of the story head under the scratchpad (mutations, a violating file for the guard), never committed, never pushed. H = check only Santhosh can do on the preview.
- **Files.** The developer's tests: `tests/integration/database-timezone.test.ts` (AC-2, AC-3) and one guard file in `tests/config/`. QA files: `tests/acceptance/nut-149/` (independent oracle, sensitivity cases, non-owner rehearsal, guard black-box run). QA never edits the developer's files.
- **Independent oracle.** `tests/acceptance/nut-149/oracle.ts` holds the expected statement, the instants table, the cutoff table and the guard fixture lists; it imports nothing from `src`.
- **Mutation by scratch clone.** The key proof ("UTC by default must still fail") is made by running the developer's own test file against a clone whose migration is neutralised (S level), plus an in-test mutation on the harness database for the QA oracle. Both are needed: the first proves the developer's test, the second proves the oracle.
- **Throwaway roles and databases only.** Never `ALTER ROLE` the shared `nutrelia` role or `ALTER ROLE ALL`: the local container is shared with other test files and the e2e database. Roles are `qa_tz_<hex>` created and dropped by the test (same pattern as nut-12 AC1-08). That pattern uses `Prisma.raw`, which the raw-SQL guard in `tests/config/nut-12-config.test.ts` allows only for listed files, so the QA file is added to that allow-list in the same change or quotes identifiers another way (DEF-014 lesson, decided at execution).
- **Synthetic data only** (D-005): `qa-tz-<n>@example.test`, subjects `qa tz at`, `qa tz minus 1 ms`; no real secrets; role passwords generated per run.
- **Priority.** P1 = AC2-03/04/05 (the negative), AC1-07 to AC1-09 (fail closed), AC3-02 (boundary), AC4-01 to AC4-04 and AC4-08 (guard). P2 = the rest of AC-1 and AC-4, AC3-01. P3 = optional matrix rows.
- **Regression.** Full `npm test` (including the unchanged DEF-015 three-zone cases), `npm run lint`, `npx tsc --noEmit`, `npm run db:drift`, and `npm run test:e2e` only if the developer's diff touches anything the e2e database or `vercel-build` uses (it should not: no `src/` change). `npm run build` once (vercel-build chain is X-level in AC1-07).

## 2. What needs which environment

| Check | Static (A) | Local Docker 55432 | CI service container 5432 | Scratch clone (S) | Preview (H) |
|-------|-----------|--------------------|---------------------------|-------------------|-------------|
| Migration file content, name, LF, timestamp | yes | no | no | mutations | no |
| Effective zone, stored setting, round trip, boundary | no | yes (`npm run db:up`) | yes (job `quality` and the e2e job) | mutations | H-1 |
| Non-owner fails closed, fallback rehearsal | no | yes (throwaway roles) | yes (same role model: `nutrelia` is superuser) | no | H-2 |
| Guard run and violating fixtures | yes | no | yes | one scratch run | no |
| Server default other than UTC | no | optional second container (own port, own volume) | no | no | no |
| Neon pooler, `neondb_owner` rights | no | no | no | no | H-1, H-2 |

## 3. AC-1 Migration (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | **Name and order.** Exactly one folder matching `^\d{14}_database_timezone_utc$`; its timestamp is greater than `20261213051221` (the newest on master) and unique among all folders (AC1-06 of nut-12 already asserts uniqueness). If `20261215180000_auth_attempt` (NUT-97) is on the base, the order of the two is recorded and either order must deploy on a fresh database | A + I | Folder list, order |
| AC1-02 | **Content exactly the statement.** After removing `--` comment lines and normalising whitespace, `migration.sql` equals `DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;` (one statement, one `DO` block, nothing else: no `CREATE`, `DROP`, `ALTER ROLE`, `SET LOCAL`, second `ALTER`). LF line endings, no carriage return (AC1-10 of nut-12 covers every folder), final newline. Comment lines allowed or not: OQ-1 | A | Normalised text equal |
| AC1-03 | **Current database, not a hard-coded name, quoted with `%I`.** Migrate two throwaway databases A and B: each gets its own `pg_db_role_setting` row; the admin database (`nutrelia`), `postgres` and `template1` have no new `timezone` row (compare all rows with `setrole = 0` before and after). Boundary: a database whose name has upper case, a hyphen and a double quote (`QA-Tz "Q" <hex>`) migrates and gets the row (proves `%I`; created by the test with its own quoting) | I | Row set before/after |
| AC1-04 | **Overrides an earlier value; idempotent.** Database pre-set with `ALTER DATABASE x SET timezone TO 'Asia/Kolkata'`, then `migrate deploy`: one row, `timezone=UTC`, no duplicate key in `setconfig`; a second `migrate deploy` prints "No pending migrations" and changes nothing; running the statement by hand a second time does not error | I + X | Row, output |
| AC1-05 | **Other database settings survive.** Database pre-set with `ALTER DATABASE x SET statement_timeout TO '7s'`; after deploy `setconfig` still holds `statement_timeout=7s` next to the timezone entry (`ALTER DATABASE SET` replaces only its own key) | I | `setconfig` array |
| AC1-06 | **No drift.** `npm run db:drift` (`prisma migrate diff --from-migrations ... --to-schema ... --exit-code`) exits 0 on the story head on local Docker and in CI (shadow database `nutrelia_shadow`, where the statement sets the shadow's own zone: harmless); `tests/integration/drift.test.ts` AC-2 stays green including its negative (schema change without migration still exit 2) | I + X | Exit codes |
| AC1-07 | **Non-owner fails closed (A-ARCH-14).** Setup: roles `qa_tz_owner_<hex>` (LOGIN, not superuser) and `qa_tz_other_<hex>` (LOGIN, not superuser, not owner); database owned by the owner and migrated to everything **before** the new migration (scratch project with that folder removed, as nut-13 AC1-04 does); the other role granted `ALL` on the database and `public` schema so that only database ownership is missing. Then the full project `migrate deploy` as the other role: exit code non-zero; output names a permission or ownership error and contains neither the password nor the connection string; `_prisma_migrations` holds the new migration with `finished_at IS NULL` (started, failed); no `timezone` row in `pg_db_role_setting` for that database; a second deploy also exits non-zero (P3009, not silently skipped). The statement is allowed for a plain non-superuser **owner** (`timezone` is user-settable): the existing nut-12 AC1-08 (owner role migrates) stays green with the new folder | I + X | Exit codes, rows, redacted output |
| AC1-08 | **Build stops before `next build`.** `scripts/vercel-build.ts` runs `migrate deploy` first, then seed, then `next build`; with the failing migrate of AC1-07 the chain ends at the first non-zero step and `next build` is never started (reuse the `tests/scripts/vercel-build.test.ts` method: run the real script with a harmless `next` stub or assert the step loop from its exported `BUILD_STEPS`; do not run a real build against a hosted URL) | X | Exit code, steps run |
| AC1-09 | **Fallback rehearsal, written in the Dev Record and run verbatim.** From the state of AC1-07: the owner role runs the Dev Record's SQL statement once; `prisma migrate resolve --applied <folder>` with the failed row present; then `migrate deploy` prints "No pending migrations"; `SHOW TIME ZONE` on a new connection is `UTC` and the stored row is present. The Dev Record names the folder, the two commands, who runs which (Santhosh as owner, developer for `resolve`), and the C67 note. A step that cannot be run as written is a defect against the Dev Record (Sev-3) | I + X, document review | Command outputs; Dev Record text |
| AC1-10 | **Existing migration tests still pass with the new folder:** nut-12 AC1-06, AC1-08, AC1-10, AC1-11 (two simultaneous deploys: one bookkeeping row per folder, including the new one), nut-13 AC1-03/AC1-04 (found by name), nut-19 AC9-04 (R-10, OQ-4), `qa-nut-19-catalogue` (replays up to `_profile` only). A change to any of these files is listed in the report with the reason; weakening one is a defect | I | Regression run |

## 4. AC-2 `database-timezone` integration test (P1)

The developer's test carries the AC; QA's oracle repeats the same facts independently and adds the sensitivity cases.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | **Effective zone through the runtime path.** On a database from `createMigratedDatabase`, with `DATABASE_URL` and `DATABASE_URL_UNPOOLED` stubbed to it **before** the first import of `src/server/db` and the module registry reset, `getDb()` returns `SHOW TIME ZONE` = exactly `UTC` (not `Etc/UTC`, `GMT`, `utc`, an offset), and `current_setting('TimeZone')` agrees | I | Query result |
| AC2-02 | **Second, direct connection and every new session.** A `pg` `Client` opened straight from the URL (not Prisma) reports `UTC`; a second `PrismaClient` with its own pool reports `UTC`; five concurrent connections (above the harness pool of 2) all report `UTC`. All opened **after** the migration (R-8) | I | Five results |
| AC2-03 | **Stored database default.** `SELECT setconfig FROM pg_db_role_setting WHERE setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database()) AND setrole = 0` returns exactly one row whose array has exactly one `timezone` entry with value `UTC` (key compared case-insensitively, R-6). A row for another database, for a role, or for `setdatabase = 0` does not count (R-2) | I | Rows |
| AC2-04 | **KEY NEGATIVE: UTC only by server default must fail.** (a) On the harness database run `ALTER DATABASE <name> RESET timezone` after migrating, open a **new** connection: `SHOW TIME ZONE` is still `UTC` (server default), `pg_db_role_setting` has no row. The QA oracle's `assertEnforced` must **reject** this state at the stored-setting step and not at the `SHOW` step. (b) **Developer's test proven red:** in a scratch clone of the story head replace the body of the new migration with `SELECT 1;` (same folder, so deploy succeeds), run `npx vitest run tests/integration/database-timezone.test.ts`: it fails, the failure is on the `pg_db_role_setting` assertion, and the `SHOW TIME ZONE` assertions of the same run pass. (c) Same clone with `... SET timezone TO 'Asia/Kolkata'`: fails at `SHOW TIME ZONE`. Not run on the developer's branch, nothing committed | I + S | Failure messages quoted in the report |
| AC2-05 | **Scoped query proof (R-2), by role.** With throwaway owner role `qa_tz_<hex>` and a database that has **no** database-level row: `ALTER ROLE qa_tz_<hex> SET timezone TO 'UTC'` and a migrated state with the database row removed (`RESET timezone`): connecting as that role, `SHOW TIME ZONE` is `UTC` and a loose `setconfig @> ARRAY['timezone=UTC']` over all rows would match, but the scoped query of AC2-03 returns no row, so the oracle fails the database. The developer's test must also fail here (S-level repeat of AC2-04 (b) with `ALTER ROLE` in place of the database statement in the mutated migration) | I + S | Rows, failure message |
| AC2-06 | **Precedence documented, not a defect.** With `options=-c TimeZone=Asia/Kolkata` in the URL (what email-outbox AC-8 does), `SHOW TIME ZONE` returns `Asia/Kolkata` on a migrated database; with `ALTER ROLE <throwaway> IN DATABASE <db> SET timezone TO 'Asia/Kolkata'`, the throwaway role sees `Asia/Kolkata`. Records that effective and stored checks cover different failures and that only the guard (AC-4) stops code from using a startup option | I | Results |
| AC2-07 | **Test points at the right database.** The test asserts `current_database()` through `getDb()` equals the migrated throwaway database name. Mutation: pre-seed `globalThis.nutreliaDb` with a client for another database; the developer's test must fail (or must create the client afresh): a silent pass is a Sev-3 test defect | I | Assertion |
| AC2-08 | **Hygiene.** The file drops its database in `afterAll` (database count `nutrelia_test_%` before and after a run is equal; also after a forced failure), has no network call, runs alone and with `--sequence.shuffle.files` (file order), and does not pass if the harness host guard rejects a non-local URL (existing `x-harness-safety` test stays green) | I | Counts |

## 5. AC-3 Round trip and boundary (P1/P2)

Data table (oracle). Each instant is chosen to move if the session zone is not UTC:

| Label | Instant (UTC) | Why |
|-------|---------------|-----|
| epoch | `1970-01-01T00:00:00.000Z` | zero, negative offsets below it |
| before epoch | `1969-12-31T23:59:59.999Z` | negative, ms edge |
| LA gap | `2026-03-08T02:30:00.000Z` | 02:30 wall clock does not exist in `America/Los_Angeles` that day, so a zone-less binding is moved by an hour |
| LA ambiguous | `2026-11-01T01:30:00.000Z` | 01:30 occurs twice in `America/Los_Angeles` |
| London gap | `2026-03-29T01:30:00.000Z` | 01:30 does not exist in `Europe/London` |
| Kolkata midnight | `2026-12-31T18:30:00.000Z` | local midnight of the next day at +05:30 |
| Kiritimati | `2026-12-15T10:00:00.000Z` | +14:00, largest offset (the nut-13 matrix uses it) |
| leap day | `2028-02-29T12:00:00.000Z` | calendar edge |
| ms low / high | `2026-12-15T12:00:00.001Z`, `2026-12-15T23:59:59.999Z` | millisecond precision, day end |
| 2038 | `2038-01-19T03:14:07.999Z` | 32-bit boundary |

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | **Round trip through the query builder.** For each instant: write a `Date` through Prisma `create` into a `timestamptz(3)` column (`email_outbox.created_at`, and a second family, `auth_session.expires_at`, so the invariant is not proven on one column); `to_char(col AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')` equals `date.toISOString()`, and the `Date` read back has the same `getTime()`. Natural invariant (P2): `@updatedAt` (written by the client as a JS `Date`) and `@default(now())` (database clock) of one `auth_session` row differ by under 5 s | I | Table of eight to eleven rows |
| AC3-02 | **Boundary, `lt`.** Rows at cutoff minus 1 day, minus 1 ms, equal, plus 1 ms (subjects `qa tz oldest`, `minus 1 ms`, `at`, `plus 1 ms`); first assert all four exist; `deleteMany({ where: { createdAt: { lt: cutoff } } })` returns `count` 2; remaining subjects are exactly `at` and `plus 1 ms` (equal kept, 1 ms older deleted). Repeat with cutoffs `2026-12-04T12:00:00.000Z` (the DEF-015 value), the LA gap instant and the Kolkata midnight | I | Count, kept list |
| AC3-03 | **Other operators (P2).** Same four rows: `lte` deletes three (oldest, minus 1 ms, equal), `gt` deletes one (plus 1 ms), `gte` deletes two (equal and plus 1 ms). Proves equal semantics under UTC for the operators later stories use (NUT-97 windows, NUT-98 purge) | I | Counts |
| AC3-04 | **The check can see a shifted zone (test of the test).** The oracle's round-trip and boundary functions run on a client whose URL carries `options=-c TimeZone=America/Los_Angeles`, then `Asia/Kolkata`: the round trip **fails** for the LA gap instant and the boundary result differs from AC3-02. If it still passes, the test has no teeth (Sev-3 test defect). Exact shifted values recorded in the report, not asserted here | I | Mismatch evidence |
| AC3-05 | **Isolation.** Rows live only in the throwaway database; the test leaves no row in the shared `nutrelia` database; running the file twice in one process gives the same result | I | Row counts |

## 6. AC-4 Session-zone guard (P1/P2)

The guard's observable behaviour is tested black-box so QA does not depend on the developer's function names: S level, a scratch clone of the story head; QA adds files, runs `npx vitest run tests/config/<guard file>`, and reads the exit code and the failure message (which must name each offending file and pattern, not only "false"). One scratch run seeds all must-fail files (attribution by file name), a second run seeds the must-pass files, a third is the untouched head.

**Must fail** (one file each; directory and extension varied: `src/server/zz-f01.ts`, `src/components/zz-f02.tsx`, `prisma/zz-f03.sql`, `scripts/zz-f04.sh`, `scripts/zz-f05.ps1`, `scripts/zz-f06.mjs`, nested `src/a/b/c/d/zz-f07.ts`):

| ID | Content of the seeded file | Pattern family |
|----|----------------------------|----------------|
| AC4-01 | `SET TIME ZONE 'UTC'`; `set time zone 'Asia/Kolkata'`; `Set Time Zone 'UTC'`; `SET   TIME   ZONE 'UTC'` (several spaces); tab-separated; `SET\n  TIME\n  ZONE` (newline between words); CRLF variant | SET TIME ZONE, case and whitespace |
| AC4-02 | `SET timezone TO 'UTC'`; `SET TIMEZONE = 'UTC'`; `set TimeZone to 'x'`; `ALTER DATABASE x SET timezone TO 'UTC'` in any file **other than** the allowed migration; `ALTER ROLE x SET timezone ...` | SET timezone, case, ALTER forms |
| AC4-03 | `set_config('timezone', 'UTC', false)`; `set_config( 'TimeZone' , $1 , true )`; `SET_CONFIG('TIMEZONE'`; `` set_config(`timezone` `` is not valid SQL and is not required | set_config, case, spacing |
| AC4-04 | Connection parameters: `postgresql://u:p@h/db?options=-c%20TimeZone%3DUTC`; `?options=-c+timezone=UTC`; `&options=--timezone%3DAsia%2FKolkata`; `?TimeZone=UTC`; `?x=1&TimeZone=UTC`; object form `{ options: "-c TimeZone=UTC" }` and `options: '-c timezone=UTC'` passed to `PrismaPg` or `pg`; env form `PGOPTIONS="-c TimeZone=UTC"` and `PGTZ=UTC` (**recommended extras**, OQ-2) | TimeZone / options= parameter |
| AC4-05 | Variants the pattern may miss: `SET LOCAL TIME ZONE 'UTC'`, `SET SESSION TIME ZONE`, `SET LOCAL timezone` (**recommended**, OQ-2: a transaction-local zone still changes what the query builder compares); `RESET TIME ZONE`, `RESET timezone` (**question**, OQ-2: returns to the server default, which is UTC only when enforced) | Extras |

**Must pass** (false-positive control, R-5; same scratch run, expect exit 0):

| ID | Content | Why it must pass |
|----|---------|------------------|
| AC4-06 | The real `src/lib/dates.ts`, `src/lib/format-utc-timestamp.ts`, `prisma/schema.prisma` (`timeZone String? @map("time_zone")`); `new Intl.DateTimeFormat("en", { timeZone: "UTC" })`; `todayInZone(timeZone)`; `<Select options={items} />`; `const options = { a: 1 }`; `{ options: [] }`; `SET NOT NULL`; `SET search_path TO public`; `SET statement_timeout`; prose such as `offset time zone` and `reset` | Identifiers and unrelated `SET` must not match |
| AC4-07 | Files **outside** the scanned roots with the forbidden text pass: `tests/zz-allowed.test.ts` containing `SET TIME ZONE`, `e2e/zz.spec.ts` containing `options=-c TimeZone=Asia/Kolkata`, `docs/zz.md`; the real `tests/integration/email-outbox.test.ts` and `tests/acceptance/nut-13/db-outbox.test.ts` (both open zoned sessions on purpose) stay untouched and the guard does not read them | AC-4: tests may open a zoned session |

**Allow-list for the one migration** (R-4):

| ID | Condition | Lvl | Expected |
|----|-----------|-----|----------|
| AC4-08 | On the unmodified story head the guard is green although the migration contains `SET timezone` (so the allow-list exists and is exactly one path `prisma/migrations/<14 digits>_database_timezone_utc/migration.sql`) | S/I | Exit 0 |
| AC4-09 | The same statement in **another** migration folder (`prisma/migrations/20261216000000_zz_other/migration.sql`), or in a second file in the allowed folder, fails. Preferred (OQ-3): the allowed file must also equal the expected statement, so an edit of the allowed migration that adds `SET TIME ZONE 'Asia/Kolkata'` fails | S | Exit non-zero, file named |
| AC4-10 | The allow-list names real files (a rename or deletion of the migration fails the guard instead of widening it), as the raw-SQL allow-list does in `tests/config/nut-12-config.test.ts` | A | Test present |

**Proof by fixture, not by editing source** (AC-4 last clause):

| ID | Condition | Lvl | Expected |
|----|-----------|-----|----------|
| AC4-11 | The guard file contains a failing example per pattern as in-file strings (SQL, set_config, `options=`, `TimeZone=`) and asserts the detector flags each and flags none of a benign list; the fixtures are built so the guard file does not match itself (it lives in `tests/`, outside the scan) | A | Test names |
| AC4-12 | Known limits recorded, not defects: dynamically built SQL (`"SET TIME" + " ZONE"`), a zone set through a driver option object that spells neither listed word, and comments that quote the forbidden text (a comment in `src/` **fails** the guard: text scan, no AST; the developer words around it). The C44 raw-SQL guard (no `Prisma.raw`, no `*Unsafe` in `src/prisma/scripts`) is what limits dynamic SQL | A | Note in report |
| AC4-13 | The scan reads every file type under `src/`, `prisma/`, `scripts/` the repository can hold (`.ts .tsx .js .mjs .sql .sh .ps1 .json .prisma`), skips only `src/generated`; run once **after** `prisma generate` (clean-checkout rule) to prove the generated client has no hit; a missing scan root fails loudly (no silent empty scan: assert the scanned file count is above a sane floor, as the existing config tests do) | A + I | Scanned count |
| AC4-14 | The guard is included by `npm test` (`vitest.config.ts` include `tests/**/*.test.ts`) and appears in the run output; local and CI both run it (no database needed) | A | Run listing |

## 7. AC-5 Local and CI (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **Local Docker.** `npm run db:up` (service `nutrelia-db`, port 55432, image pinned by digest); `npx prisma migrate deploy` on the local `nutrelia` database applies the new folder (the e2e database); AC-2 and AC-3 tests pass; the whole `npm test` is green | I | Run output |
| AC5-02 | **CI.** The PR run of workflow `ci.yml`: job `quality` (service container 5432, `nutrelia_shadow`) runs the new integration test and the drift check green; the e2e job's `vercel-build` log shows `database_timezone_utc` applied; run ID and job URLs go in the report. QA does not add workflow steps | CI | Run ID |
| AC5-03 | **Server default other than UTC (optional, P3).** A second container on its own port and volume (`TZ=Asia/Kolkata` at first start so the cluster default is Kolkata; verify with `SHOW TIME ZONE` before migrating), `DATABASE_URL_UNPOOLED` pointed at it (allowed: local host): the migrated test database reports `UTC` and AC2-03 passes; an un-migrated database on it reports `Asia/Kolkata`. Container removed after. Not the project's container | X | Outputs |
| AC5-04 | **No existing test changes behaviour.** `git diff origin/master...<head> -- tests e2e` shows only new files plus, at most, the by-name rewrite of nut-19 AC9-04 (same assertions, `_profile` found by name; coordinate with the NUT-97 branch which already makes this change: OQ-4). `tests/integration/email-outbox.test.ts` and `tests/acceptance/nut-13/db-outbox.test.ts` are byte-identical to master; DEF-015's three-zone cases (UTC, Asia/Kolkata, America/Los_Angeles, plus Pacific/Kiritimati) pass unchanged because their startup option beats the new database default (R-3). Any other changed test is listed with the reason | A | Diff stat |
| AC5-05 | **Full regression** on an LF checkout (Windows copy fails Prettier on CRLF): `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run db:drift`, `npm run build`; the e2e suite only if the diff touches shared e2e infrastructure. Pass counts compared with the Sprint 1 baseline in `docs/07-qa/sprint-01-regression.md` | all | Counts |

## 8. Non-functional and security checks

| ID | Check | Expected |
|----|-------|----------|
| NF-1 | **No `src/` change** (`git diff --stat origin/master -- src`), no new dependency, no lockfile change, no workflow change | Empty for these paths |
| NF-2 | **Migration is non-destructive and fast:** the statement locks nothing a running session needs; `migrate deploy` of the new folder on a populated database (seeded) takes under 2 s and leaves data and table hashes unchanged (`snapshotDatabase` before/after) | Hashes equal |
| NF-3 | **Error leakage:** failure output of AC1-07 holds no password, URL or role secret; Dev Record holds none | Scan of output |
| NF-4 | **Privilege:** no `GRANT`, `CREATE ROLE`, `ALTER ROLE` or superuser-only setting in the migration; works for a plain database owner | AC1-02, AC1-07 |
| NF-5 | **Secrets in tests:** role passwords generated per run, not committed; Gitleaks job green | CI |

## 9. Hosted checks for Santhosh (agents have no preview access)

| ID | Check | Expected |
|----|-------|----------|
| H-1 | After the first preview build with this migration: Neon SQL editor on the preview database, `SHOW TIME ZONE` on a new session and through the **pooled** connection string (pooler), and `SELECT setconfig FROM pg_db_role_setting WHERE setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database()) AND setrole = 0` | `UTC`; one row with `TimeZone`/`timezone=UTC`. A pooled server connection opened earlier may report `GMT` (same zero offset, architecture 5.3) |
| H-2 | Build log of that preview: migration `database_timezone_utc` applied. If the owner role cannot run the statement the build **fails** and the previous deployment keeps serving (the fallback of AC1-09 then applies) | Log excerpt, deployment list |
| H-3 | After the fallback (only if H-2 failed): `prisma migrate resolve --applied` ran once and the next build is green | Build log |

## 10. Exploratory charters (time-boxed 30 min each, at execution)

1. **"Make the database lie about its zone."** Mission: find a way to get a green AC-2 with a non-UTC effective session or a missing stored default. Areas: role and role-in-database settings, `options=` in the URL, `PGTZ`/`PGOPTIONS` in the environment of the test process, `SET` inside a transaction, a second schema, a database named like another.
2. **"Break the guard."** Mission: write a violating line the patterns miss and a harmless line they flag. Areas: Unicode spaces, mixed case, comments, template literals, JSON config, YAML, `.env` files in scanned dirs, markdown in `scripts/`.
3. **"Fail the deploy halfway."** Mission: leave the database in a state that confuses the next build. Areas: failed migration row, interrupted run, two concurrent deploys with one failing, `resolve --rolled-back` instead of `--applied`.

## 11. Open questions (owners and needed-by)

| ID | Question | Owner | Needed by | QA assumption meanwhile |
|----|----------|-------|-----------|--------------------------|
| OQ-1 | AC-1 says the migration "holds only the statement". Are `--` comment lines allowed (other migrations have Prisma header comments; the standards tests filter them)? | product-owner | Execution | Comment lines allowed; the SQL after removing them is exactly the statement |
| OQ-2 | AC-4 lists four patterns. Should the guard also cover `SET LOCAL/SESSION TIME ZONE`, `RESET TIME ZONE`, `PGTZ` and `PGOPTIONS`? They change the session zone the same way | product-owner with solution-architect | Developer's T3 | Extras are P2 "recommended"; a miss is reported as an observation (Sev-4), not a failed AC |
| OQ-3 | Should the guard's allow-list for the migration compare **content**, not only the path, so that an edited migration cannot carry a second zone statement? | solution-architect | Developer's T3 | Path-only passes the AC; content check reported as a recommendation |
| OQ-4 | AC-5 says no existing test changes behaviour, yet nut-19 AC9-04 (`_profile` must be the newest migration) is red by construction once any migration follows it. NUT-97's branch already rewrites it by name. Who owns the edit, and which PR merges first? | product-owner with scrum-master | Before the first of the two PRs merges | The by-name rewrite with identical assertions is not a behaviour change; QA verifies it is not weaker (same four assertions) |
| OQ-5 | Which key spelling does PostgreSQL store (`TimeZone=UTC` or `timezone=UTC`)? | qa-engineer (verify at execution with `\drds`) | Execution | Key compared case-insensitively, value exactly `UTC` |
| OQ-6 | Migration timestamp relative to NUT-97's `20261215180000_auth_attempt`: either order deploys, but the two PRs should not be merged with the same 14 digits | developer | Developer's T1 | Unique timestamp required (AC1-01) |

## 12. Traceability

| AC | Cases | Priority |
|----|-------|----------|
| AC-1 | AC1-01 to AC1-10, NF-2, NF-3, NF-4, H-2, H-3 | P1 (07 to 09), P2 |
| AC-2 | AC2-01 to AC2-08, H-1 | P1 (03 to 05), P2 |
| AC-3 | AC3-01 to AC3-05 | P1 (02), P2 |
| AC-4 | AC4-01 to AC4-14 | P1 (01 to 04, 08), P2 |
| AC-5 | AC5-01 to AC5-05 | P1 |

Estimated execution effort: about 1 day (about 45 cases; the scratch-clone runs and the non-owner rehearsal are the long parts).
