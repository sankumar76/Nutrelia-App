# Test Report: NUT-149 / STORY-01.12 Database sessions are UTC, enforced (C41 enabler)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #102, developer head `99fd933`; QA tests on top, final head in section 9 |
| Environment | Windows 11, Node 24, Vitest 5.1.2, local Docker PostgreSQL 17.11 (`nutrelia-db`, port 55432, server default `Etc/UTC`). Throwaway databases and roles only (`nutrelia_test_*`, `QA-Tz ...`, `qa_tz_*`). Two extra local containers (same pinned image, own ports, removed afterwards) for the server-default cases. No Neon, no hosted URL |
| Date | 2026-12-15 |
| Test design | `docs/07-qa/NUT-149-test-cases.md` (branch `qa/NUT-149-test-design`, c8f6ba9) |
| **Recommendation** | **ACCEPT** (all five ACs pass, no open Sev-1/2/3; one Sev-4 defect, DEF-029, does not block). Hosted checks H-1 to H-3 stay with Santhosh |

## 1. Summary
The migration stores `TimeZone=UTC` as the database default, every new session reports exactly `UTC`, the check fails when UTC comes only from the server default, a non-owner fails closed and the written fallback works, and the guard stops the listed spellings. Four QA files add 56 tests; the full suite is green (148 files, 3397 passed, 0 failed). QA ran the developer's own test against mutated migrations on servers whose default is `UTC` and `Asia/Kolkata`: it goes red for the right reason each time.

## 2. AC verification matrix
Tests are in `tests/acceptance/nut-149/` unless noted. "Probe" = scratch copy, never committed (section 4).

| AC | Cases | Result | Evidence |
|----|-------|--------|----------|
| AC-1 migration | AC1-01, AC1-02, NF-4 (`ac1-migration.test.ts`, static) | Pass | One folder `20261215190000_database_timezone_utc`, newer than `_profile` (20261213051221) and NUT-97's `20261215180000_auth_attempt`, unique stamp. SQL minus `--` lines equals the architecture statement exactly; LF, final newline, alone in its folder; no GRANT, ROLE, SET LOCAL, DROP, CREATE; one ALTER. The file has no comments (allowed, not required: PO 8.6 point 1) |
| AC-1 current database, quoting | AC1-03 | Pass | Two migrated databases each get one row; `postgres` and `template1` unchanged; database `QA-Tz "Q" <hex>` (upper case, hyphen, space, double quote) migrates and is enforced (`%I` works) |
| AC-1 override, idempotent, other settings | AC1-04, AC1-05, NF-2 | Pass | Pre-set `Asia/Kolkata` becomes one `TimeZone=UTC` entry; second deploy "No pending migrations"; hand re-run no error, under 2 s, still one entry; `statement_timeout=7s` survives; applying only the new folder to a populated database leaves every table hash and bookkeeping checksum unchanged |
| AC-1 no drift | AC1-06 (+ developer's `drift.test.ts`) | Pass | `prisma migrate diff --exit-code` exit 0 on the head |
| AC-1 non-owner fails closed (A-ARCH-14) | AC1-07 | Pass | Roles not superuser, only `owner` owns the database. `migrate deploy` as the other role: exit non-zero, `ERROR: must be owner of database nutrelia_test_qa149...`, no password or `postgresql://` in output or in `_prisma_migrations.logs`; row for the folder has `finished_at` NULL; no stored zone; second deploy exit non-zero with P3009 |
| AC-1 build stops | AC1-08 | Pass | `runVercelBuild` with the real failing migrate: exit 1, executor calls = `["prisma migrate deploy"]`, so seed and `next build` never start |
| AC-1 fallback as written in the Dev Record | AC1-09 | Pass | Owner runs the statement; `prisma migrate resolve --applied <folder>` as the build role works **directly** over the failed row (the `--rolled-back` step in the Dev Record is not needed here); `migrate deploy` prints "No pending migrations"; new session `UTC`, one stored entry. Only the owner step needs the Neon login |
| AC-2 effective zone | AC2-01, AC2-02, AC2-07 (`ac2-sessions.test.ts`) | Pass | `getDb()` returns `current_database()` = the migrated database and `SHOW TIME ZONE` = exactly `UTC`; direct `pg`, second `PrismaClient` and five concurrent connections all `UTC` |
| AC-2 stored default, scoped | AC2-03 (+ developer's test) | Pass | Scoped query (`setdatabase` = this database, `setrole = 0`) returns exactly one `TimeZone=UTC` entry |
| AC-2 negative: UTC by default must fail | AC2-04a/c, AC2-05, AC2-06, probes P1 to P3 | Pass | Oracle rejects after `RESET timezone` (on this image at the effective step, `Etc/UTC`), rejects `Asia/Kolkata`, and rejects a role-level UTC setting that a loose query would accept. Probes: the developer's own test fails on a UTC-default server when the migration is a no-op (section 4) |
| AC-3 round trip | AC3-01 | Pass | 11 instants (epoch, before epoch, LA and London gaps, LA ambiguous hour, Kolkata midnight, Kiritimati, leap day, ms edges, 2038) round-trip exactly through `email_outbox.created_at` and `auth_session.expires_at`; `@updatedAt` vs `@default(now())` within 5 s |
| AC-3 boundary | AC3-02, AC3-03 | Pass | `lt` keeps equal, deletes 1 ms older (count 2) at three cutoffs including the DEF-015 value; `lte` 3, `gt` 1, `gte` 2 |
| AC-3 the check can see a shift | AC3-04 | Pass, with a finding | Under `America/Los_Angeles` and `Asia/Kolkata` sessions all 11 instants shift (e.g. epoch stored as `1970-01-01T08:00:00Z` and `1969-12-31T18:30:00Z`). The boundary alone does **not** see it when write and compare share the zone: counts `{sameUtc: 2, sameLa: 2, acrossLa: 4, acrossKolkata: 1}`. This is reviewer-quality QLT-03; the design expectation "boundary differs" was wrong, the test now asserts what is true. The round trip, read through an independent connection with `AT TIME ZONE`, is the check with teeth |
| AC-4 guard, patterns | AC4-01..05, AC4-09 | Pass | Black box in a scratch copy: 32 seeded violating files (SET/RESET forms, case, tabs, newlines, CRLF, ALTER DATABASE/ROLE outside the migration, `set_config`, `options=` and `TimeZone=` in URLs, object and env forms, `PGOPTIONS`, `PGTZ`, `.ts .tsx .sql .sh .mjs .ps1`, a nested folder, a second statement added to the allowed migration, a second file in the allowed folder): the guard fails and names every file |
| AC-4 no false positives, outside roots | AC4-06, AC4-07 | Pass | `Intl timeZone`, `todayInZone`, `time_zone` column, JSX `options={...}`, `SET NOT NULL`, `SET search_path`, `SET statement_timeout`, `AT TIME ZONE`, prose: exit 0. `tests/`, `e2e/`, `docs/` with the forbidden text: exit 0 |
| AC-4 allow-list | AC4-08, AC4-10 | Pass | Untouched head green (the migration names `SET timezone`); deleting the allowed folder fails the guard instead of widening it; path and content are both checked (OQ-3 as ruled) |
| AC-4 fixtures | AC4-11 (developer's file: 46 tests) | Pass | Failing and benign fixtures are in-file strings; the guard does not match itself |
| AC-4 limits | AC4-12 | Recorded | Run-time built SQL (`"SET TIME" + " ZONE"`) is not seen (exit 0), known and accepted; the C44 raw-SQL guard limits it. See DEF-029 for spellings that are not |
| AC-5 local and CI | AC5-01, AC5-03, AC5-05, CI | Pass | Local full suite green (section 3). AC5-03: on a server whose default is `Asia/Kolkata` the migrated database reports `UTC`: developer's test, QA AC-2 and AC-3 files 38 of 38 passed. CI: section 9 |
| AC-5 no existing test changes behaviour | AC5-04 | Pass | `git diff origin/master...HEAD --stat`: the migration, two new test files and one edit, `nut-19/source-scans.test.ts` AC9-04. `email-outbox.test.ts` and `nut-13/db-outbox.test.ts` untouched; DEF-015's three zones pass (startup option beats the database default) |

### AC9-04 not weakened (PO 8.6 point 3, QA action)
Before: `last = migrations.at(-1)` must be `_profile`, `at(-2)` must be `_auth_tables`, `last` stamp later than `at(-2)`; second test reads `last`. After: `_profile` found by name, `previous` is the entry before it, and the same three assertions run; `expect(profileIndex).toBeGreaterThan(0)` is added; the expand-only test reads the same folder. The only dropped property is "is the newest migration", which cannot hold after any later migration. Same four assertions plus one; condition met. NUT-97 changes the same lines: whichever merges second keeps the by-name form (PO ruling).

## 3. Regression and quality checks
| Suite | Command | Total | Passed | Failed | Notes |
|-------|---------|-------|--------|--------|-------|
| QA acceptance, final tests (0645404) | `npx vitest run tests/acceptance/nut-149 --maxWorkers=2` | 4 files, 56 tests | 56 | 0 | 279 s |
| Full suite on `3b867be` | `npm test -- --maxWorkers=2` | 148 files, 3398 tests | 3397 | 0 | 1 todo (pre-existing). Coverage gate met, `src/lib` lines 99.26 %. 727 s on a busy machine. Developer's baseline 144 files, 3341 tests; QA adds 4 files, 56 tests |
| Type check | `npx tsc --noEmit` | | exit 0 | | head 0645404 |
| Lint | `npm run lint` via `locked3.sh` | | exit 0 | | head 0645404 (ESLint and Prettier) |
| Build | not run | | | | no `src/` change; the CI e2e job runs `vercel-build` (migration applied) |
| e2e | not run | | | | none added, no shared e2e infrastructure touched (NF-1: `git diff origin/master -- src package.json package-lock.json .github` is empty) |

Cleanup: my first run left one database and two roles (`nutrelia_test_qa149...`, `qa_tz_*`) behind after a hook timed out on a loaded machine. Removed by hand; the hook now runs every drop even when one fails and the file sets a 240 s timeout. After the later runs none remain.

## 4. Mutation probes (scratch copy of `99fd933` under the scratchpad, never committed, never in the shared worktree)
The local image's server default is `Etc/UTC`, so the "UTC by default passes by accident" trap of the design (R-1) only bites on a server whose default is exactly `UTC`. QA started a second local container with `-c timezone=UTC` for that.

| Probe | Migration body | Server default | Developer's `database-timezone.test.ts` |
|-------|----------------|----------------|-----------------------------------------|
| P1 | `SELECT 1;` | `UTC` | 2 of 7 fail: the stored-entry check (`[]`) and the Kolkata override. **The `SHOW TIME ZONE` tests pass**: the trap is real and the stored-entry check is what catches it |
| P1b | `SELECT 1;` | `Etc/UTC` (local image) | 4 of 7 fail: both `SHOW` tests (`Etc/UTC`), stored entry, Kolkata override |
| P2 | sets `Asia/Kolkata` | `UTC` | 5 of 7 fail, including AC-3 round trip (`...07:04:56Z` read back for `...12:34:56Z`) |
| P3 | `ALTER ROLE` (role-level UTC) instead of the database default | `UTC` | stored-entry check fails (`[]`): a role setting does not satisfy it |
| P4 | the real head | `Asia/Kolkata` | developer's test, QA AC-2 and AC-3: 38 of 38 pass |

## 5. Non-functional checks
| Check | Result |
|-------|--------|
| Statement time (NF-2) | Hand re-run under 2 s asserted; populated database unchanged (hashes equal) |
| Error leakage (NF-3) | Failed deploy output and `_prisma_migrations.logs` hold no password or URL; closed-port deploy also clean |
| Privilege (NF-4) | No role, grant or superuser statement; works for a plain database owner (nut-12 AC1-08 stays green with the new folder) |
| Secrets in tests | Role passwords generated per run (`randomBytes`), none committed; roles and databases dropped |
| Accessibility, performance budgets | n/a (no UI, no `src/` change) |

## 6. Exploratory sessions
1. **Make the database lie about its zone.** Role-level and role-in-database settings, `options=` startup option, `RESET`, stale `globalThis.nutreliaDb` singleton (the runtime path then reads another database; QA's `current_database()` assertion catches it, the developer's test has no such assertion, Sev-4 observation, no ticket: the singleton is dropped in `afterEach` and each file is isolated). Result: only the startup option (documented, DEF-015) and a role-in-database setting beat the stored default; neither is reachable from `src/`, `prisma/`, `scripts/` once the guard holds.
2. **Break the guard.** Probe of the eight patterns against 20 spellings: caught NBSP, `SET TIME ZONE LOCAL`, `ALTER ROLE ... SET TIME ZONE`, `pg_catalog.set_config`, `PGOPTIONS` in any case, `TIMEZONE=`. Missed: `options: "--timezone=UTC"` (a real session change, confirmed on PostgreSQL), quoted `SET "TimeZone"`, `SET /* c */ TIME ZONE`, `set_config` with a non-literal name. False positive: `<Select options="a" />`. Filed as **DEF-029, Sev-4** (Jira NUT-152, GitHub #104): all outside the five patterns of AC-4.
3. **Fail the deploy halfway.** Failed row `finished_at` NULL, P3009 on the next deploy, `resolve --applied` clears it, then a clean deploy. Not tried: `resolve --rolled-back` first, and two concurrent deploys with one failing (nut-12 AC1-11 covers two concurrent clean deploys).

## 7. Defects
| ID | Sev | Title | Status |
|----|-----|-------|--------|
| DEF-029 | Sev-4 | Guard misses `--timezone=` object form, quoted GUC name, comment between words, non-literal `set_config` name; flags JSX `options="a"` | Open, Jira NUT-152, GitHub #104. Does not block |

Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 1.

## 8. Notes for other roles
- **Product owner:** AC-2 says the stored entry is `timezone=UTC`; PostgreSQL stores `TimeZone=UTC` (OQ-5 closed). Suggest rewording to "a `timezone` entry with value `UTC`" (Minor).
- **Open questions closed:** OQ-1 (comments allowed, file has none), OQ-2 and OQ-3 (guard scope and path-plus-content allow-list, verified black box), OQ-4 (AC9-04, above), OQ-5 (`TimeZone=UTC`), OQ-6 (stamp 20261215190000, unique).
- **Orchestrator:** NUT-97 rewrites the same AC9-04 lines; the second PR to merge keeps the by-name form and neither may merge with it red.
- **Developer:** none required. DEF-029 is optional (one pattern, `--time_?zone\s*=`).
- **Residual risk:** the PR's "no non-owner test" gap is closed locally by AC1-07 to AC1-09 with throwaway roles; PostgreSQL behaviour for a role without ownership is the same on Neon, but the pooler and the real `neondb_owner` rights are hosted-only.

## 9. Hosted checks for Santhosh (agents have no preview access)
| ID | Check | Expected |
|----|-------|----------|
| H-1 | After the first preview build: in the Neon SQL editor `SHOW TIME ZONE` on a new session and through the pooled string, and `SELECT setconfig FROM pg_db_role_setting WHERE setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database()) AND setrole = 0` | `UTC` (a pooled connection opened earlier may say `GMT`, same offset); one `TimeZone=UTC` entry |
| H-2 | Preview build log shows `database_timezone_utc` applied. If the owner role cannot run it the build fails and the previous deployment keeps serving; the fallback (AC1-09) applies | Log excerpt |
| H-3 | Only if H-2 failed: after the owner statement and `prisma migrate resolve --applied 20261215190000_database_timezone_utc`, the next build is green | Build log |

## 10. Final head and CI
QA tests and this report were pushed to `feat/NUT-149-db-timezone-utc`; the head of the test code is `0645404`. **CI run [49653704723](https://github.com/sankumar76/Nutrelia-App/actions/runs/49653704723) on 0645404: success**, jobs quality ([152933157651](https://github.com/sankumar76/Nutrelia-App/actions/runs/49653704723/job/152933157651), full suite with the new tests and the drift check), security ([152933158005](https://github.com/sankumar76/Nutrelia-App/actions/runs/49653704723/job/152933158005)) and e2e (chromium) ([152935805650](https://github.com/sankumar76/Nutrelia-App/actions/runs/49653704723/job/152935805650), `vercel-build` applies the migration). The commit that adds the CI figures to this report changes documents only.

## 11. Round 2 (head `e786450`: developer's fix of the consolidated list, `origin/master` PR #98 and #103 merged)

**Recommendation: ACCEPT, unchanged.** DEF-029 is verified fixed. Two of the re-checks asked for could not be run as planned (below).

| Item | Result | Evidence |
|------|--------|----------|
| DEF-029 verify (NUT-152, #104) | **Verified** | `ac4-guard-blackbox.test.ts` now seeds nine more files into the scratch copy and runs the developer's guard as a black box: `--timezone=UTC` and `--Timezone=Asia/Kolkata` in object form, `SET "TimeZone"`, `ALTER DATABASE ... SET "timezone"`, `SET /* note */ TIME ZONE`, `SET LOCAL /* note */ timezone`, and `set_config` with a bind parameter, a variable and an escape-string name. All fail the guard and each file is named (41 must-fail files in 6 batches). `<Select options="a" />` (the false positive) now passes with the other harmless text. The AC4-12 known limit (SQL built at run time) still passes, as accepted |
| AC-2 `getDb()` points at the right database | Re-read, not mutated | The developer's test now asserts `current_database()` equals its own database and drops a stale singleton before each `getDb()`. QA's own AC2-01 / AC2-07 assertions (same check, independent oracle) pass on the new head. The planned mutation (point `DATABASE_URL` at another database in a scratch copy and see the new assertion fail) was **not run, permission denial**: the command that refreshes the scratch copy was denied and was not retried in any form |
| AC-3 / QLT-03 server-side boundary rows | Re-read, not mutated | The developer's boundary rows are now inserted server side (`'<ISO>'::timestamptz`), so only the cutoff goes through the offset-less `Date` binding. QA's independent AC3-04 (write from one session zone, `lt` delete from another: counts 2 / 2 / 4 / 1) and the 11-instant round trip under shifted sessions pass on the new head. The planned mutation of the developer's test (shifted `DATABASE_URL`) was **not run, permission denial**, as above. Other evidence cited, not produced by QA: the developer's scratch-database probe in the PR #102 Dev Record (1, 0 and 3 rows deleted under UTC, Asia/Kolkata and America/Los_Angeles) and reviewer-quality round 2 (`quality-r2.md`: 23 must-flag and 18 benign probes) |
| QA tests on the new head | 58 of 58 pass | `npx vitest run tests/acceptance/nut-149 --maxWorkers=2`, 4 files, 582 s. Two more tests than round 1: two extra black-box batches for the DEF-029 files |
| Lint, type check | see below | `npx tsc --noEmit` and `eslint tests/acceptance/nut-149` clean after the oracle change |
| CI | green | run [49663919219](https://github.com/sankumar76/Nutrelia-App/actions/runs/49663919219) on `e786450` (orchestrator's figure, confirmed with `gh run view`) |
| Regression figures | orchestrator's G5 run | see the line added at the end of this section |

AC-1 to AC-5 verdicts stand: the migration, the non-owner rehearsal, the stored-entry check and the cross-zone boundary evidence did not change in the round 2 diff (`git diff ec6eff0 HEAD` touches only the guard test, the developer's integration test and a stricter by-name lookup in nut-19 AC9-04: the regex is anchored to `<14 digits>_profile` and the test throws if it finds no such migration, so it is not weaker). Defects after round 2: Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0 open (DEF-029 verified).

Note: my 582 s run of the nut-149 folder overlapped the orchestrator's G5 suite on the same machine and the same Docker database, so it added load to it. Timeouts the G5 log shows while the two overlapped (nut-12 `ac1-migrations` AC1-11 and `ac3-ac4-vercel-build` AC3-04, 60 s each) are load symptoms until a quiet rerun says otherwise.

**Regression figures (orchestrator's G5 run on `e786450`, `g5-102r2-test.log`, which I did not repeat):** 148 files, 3421 tests: 3418 passed, 1 todo, **2 failed**, 1491 s. Both failures were 60 s timeouts while my nut-149 run shared the machine and the Docker database: `nut-12/ac1-migrations` AC1-11 (two concurrent deploys) and `nut-12/ac3-ac4-vercel-build` AC3-04. QA reran those two files alone afterwards (`--maxWorkers=1`, 425 s because the machine was still busy): **2 files, 60 of 60 passed**. CI on the same head passed the full suite (run 49663919219). The two timeouts are therefore load-induced, not caused by the change; they show that these two files are close to their 60 s limit on a loaded machine. No defect filed; worth a note to reviewer-performance for the next CI-budget review.

## 12. Correction after merge (2026-12-15)
**CI on the QA heads was not reported completely.** Section 10 and section 11 cite green runs only. The run on my commit `80c88b0` (docs and oracle additions only, branch `feat/NUT-149-db-timezone-utc`) was **red**: [49673126172](https://github.com/sankumar76/Nutrelia-App/actions/runs/49673126172), job `quality`, `tests/integration/age-gate.test.ts` AC-5 "a direct auth.api.signUpEmail call without the registration context writes 0 rows" counted 11 users and profiles where it expected 10 (line 285). That is an unrelated, intermittent test flake (DEF-034, Jira NUT-210, GitHub #114): the AC-6 lock test never awaited its adult `registerUser`, which committed after the lock was released. The branch head after it, `2353fbe`, was green ([49674992070](https://github.com/sankumar76/Nutrelia-App/actions/runs/49674992070)), as was master after the squash merge `6f273c4` ([49684899837](https://github.com/sankumar76/Nutrelia-App/actions/runs/49684899837)). The NUT-149 verdict is unchanged (ACCEPT). From now on QA cites CI on its own final head (D-024 (7)).

| Head | CI run | Result |
|------|--------|--------|
| `99fd933` (developer) | 49633356675 | success |
| `0645404` (QA tests) | 49653704723 | success |
| `6f147bc` (QA report) | 49656440621 | success |
| `e786450` (developer, round 2) | 49663919219 | success |
| `80c88b0` (QA round 2) | 49673126172 | **failure**, DEF-034 flake |
| `2353fbe` (QA final) | 49674992070 | success |
| `6f273c4` (master, squash) | 49684899837 | success |
