# Review Report — NUT-149 (STORY-01.12) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-149-db-timezone-utc` (PR #102) |
| Commit reviewed | `99fd933` |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** (1 Major) |

## Summary
The migration is exactly the §5.3 statement (LF, final newline). The integration test checks the right things: `SHOW TIME ZONE` through `getDb()` and through a direct connection, plus the stored setting. The catalogue query is scoped to `current_database()` and `setrole = 0` (QA R-2). The Asia/Kolkata override case shows the migration has an effect. The guard exempts the migration by path and content, and its checks are well thought out: the exemption must name a real file, alone in its folder; the scan must read at least 50 files; and there are fixtures for both flagged and clean text. The nut-19 AC9-04 edit keeps all four assertions and adds `profileIndex > 0`, so it is not weaker.
**The key negative holds.** A database that is UTC only by server default fails AC-2. The stored-setting assertion does not depend on the server zone, the bare-database control proves the probe returns `[]` without the migration, and the developer's mutation run (`SELECT 1;` body) turns the stored check red.
**Blocking issue:** the guard misses the `--timezone=` startup option when it is written in lower or mixed case in an options value (QLT-01). Architecture v1.0.17 names that form explicitly and says it is matched case-insensitively. Also, the AC-3 boundary test cannot detect a wrong session zone, because every operand is shifted by the same amount (QLT-03). AC-3 is still met as worded.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 3 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope (AC-5, "no `src/` change") | `git diff --stat origin/master...99fd933` | 4 files: migration, 2 new test files, nut-19 `source-scans.test.ts`. No `src/` change, `email-outbox.test.ts` untouched |
| Migration bytes | `git show 99fd933:<migration> \| od -c` | One line, LF, final `\n`, no CR |
| Guard regex probe (FP/FN) | `node <scratchpad>/nut149/patterns.js`: the guard's pattern list copied verbatim from `99fd933` | Misses `options: "--timezone=…"`, `'--Timezone=…'`, `SET "TimeZone" TO …`, `ALTER DATABASE x SET "timezone" = …`, `ALTER DATABASE x RESET ALL`, `set_config(E'timezone'…`. Flags prose comments with `options=` or `SET TIME ZONE` (documented limit) |
| Proposed fix probe | `node <scratchpad>/nut149/fix.js` | With the QLT-01 and QLT-02 patterns, all 19 must-flag strings are flagged (5 new ones plus the PR's own fixtures) and none of the 14 benign strings, including all of the PR's own benign fixtures |
| Test suite | not run by me (the brief says the orchestrator runs G5; a scratchpad copy would need the whole repo and `node_modules`) | PR CI run 49633356675 on `99fd933`: `quality` (lint, type-check, `npm test` with integration on Postgres 17), `security` and `e2e (chromium)` SUCCESS. The developer reports 3341 passed locally, and 7 + 46 for the two new files |
| Key-negative evidence | read: Dev Record mutation (`SELECT 1;` body), and the test `database-timezone.test.ts:101` | 4 of 7 red, including the stored `timezone=UTC` check (`[]`). The bare-database control is committed |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 Migration holds only the statement; §10 SQL; no drift; non-owner fails closed; fallback in the Dev Record | `prisma/migrations/20261215190000_database_timezone_utc/migration.sql:1` | `session-zone-guard.test.ts:88-95` (exact statement, alone in its folder), `database-timezone.test.ts:170-198` (Kolkata → UTC after deploy, exactly one stored entry), existing `tests/integration/drift.test.ts` (CI `quality` green) | **Met.** The non-owner fail-closed path is PostgreSQL behaviour and is not tested by the developer; QA covers it in AC1-07 to AC1-09. The fallback is written in the Dev Record (owner statement, `migrate resolve --applied`, C67 note) |
| AC-2 `SHOW TIME ZONE` = `UTC` through `getDb()` and a direct connection; `pg_db_role_setting` holds `timezone=UTC` | the migration | `database-timezone.test.ts:83-112`; negative control at `:101` | **Met.** The key compares case-insensitively (PostgreSQL stores `TimeZone=UTC`; architect and QA agreed under R-6 and OQ-5), and the value compares exactly. The query is scoped to the database and `setrole = 0`. The runtime client does not prove which database it points at (QLT-04) |
| AC-3 Round trip; `lt` keeps the equal row, deletes the row 1 ms older | n/a (query-builder behaviour) | `database-timezone.test.ts:126-161` | **Met as worded.** The round trip catches a shifted zone. The boundary test would pass in any session zone (QLT-03) |
| AC-4 Guard over `src/`, `prisma/`, `scripts/`; listed patterns plus extras; one exemption; failing examples are fixture strings | `tests/config/session-zone-guard.test.ts` | the same file: scan, exemption, fixtures | **Partially met:** the `--timezone=` startup option in an options value is missed unless it is spelled `--TimeZone=` (QLT-01). Quoted-identifier forms are missed (QLT-02, outside the listed patterns) |
| AC-5 Local and CI green; no existing test changes behaviour except nut-19 AC9-04 by name | `tests/acceptance/nut-19/source-scans.test.ts:169-183` | CI run 49633356675; the developer's local run | **Met.** All AC9-04 assertions are kept (named `_profile`, directly after `_auth_tables`, later timestamp, expand-only content now read from the `_profile` folder) and one is added. Other migration-list readers (`qa-nut-19-catalogue`, nut-13 static checks, nut-12 helpers) find folders by name and are unaffected |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `tests/config/session-zone-guard.test.ts:21-26` | AC-4 ("a `TimeZone` … connection parameter"); architecture v1.0.17 §5.3 rule 2 guard scope ("`-c TimeZone=`, `--timezone=` … matched case-insensitively") | The startup-option pattern only matches `-c timezone=`. `--timezone=` is caught only by the case-sensitive DSN pattern `\bTimeZone=`, so `options: "--timezone=Asia/Kolkata"` and `'--Timezone=UTC'` pass the guard. The URL form is still caught by `options=`. Probe-verified | A seed, script or second client in `prisma/` or `scripts/` built with `new PrismaPg({ …, options: "--timezone=Asia/Kolkata" })` writes every bound `Date` shifted by the zone offset, and nothing fails. In `src/server/db.ts` only AC-2's `getDb()` check would catch it. The architecture ruling names this exact form | Change line 23 to `/(?:-c\s*\|--)time_?zone\s*=\|[?&;]time_?zone=/iu` and add the fixtures `options: "--timezone=Asia/Kolkata"` and `options: '--Timezone=UTC'`. The probe shows no new false positive on the PR's benign fixtures |
| QLT-02 | Minor | `session-zone-guard.test.ts:15-16` | AC-4 (extras, PO ruling 8.6 (2): Sev-4 class) | `SET "TimeZone" TO 'x'`, `ALTER DATABASE x SET "timezone" = …` and `RESET "timezone"` (quoted identifiers, valid PostgreSQL) are not flagged | A tagged-template `$executeRaw` in `src/` can change the pooled session zone without tripping the guard. This form is uncommon | Allow an optional quote: `/\bSET\s+(?:SESSION\s+\|LOCAL\s+)?"?TIMEZONE\b/iu` and `/\bRESET\s+(?:TIME\s+ZONE\|"?TIMEZONE)\b/iu`, plus one fixture for each. Probe-verified |
| QLT-03 | Minor | `tests/integration/database-timezone.test.ts:146-161` | AC-3 (intent: "compares the instant it means to"), DEF-015 | All three rows and the cutoff go through the same offset-less `Date` binding (§5.3). In a non-UTC session every operand moves by the same offset, so `count === 1` and `["equal", "1 ms newer"]` still hold. The test proves strict `lt` semantics, not the zone. DEF-015's failure was rows stamped by the database compared against a bound `Date`. (Reasoned from §5.3; QA AC3-04 will show it either way.) | Only the round trip (`:126-144`) protects AC-3. A later refactor that drops it leaves AC-3 with no zone sensitivity | Write the boundary rows with server-side instants that do not depend on the session zone, for example `INSERT … (created_at) VALUES (${iso}::timestamptz)` with `iso` ending in `Z`, then delete with the query-builder `lt` against the `Date`. Under `options=-c TimeZone=Asia/Kolkata` that version deletes 0 rows instead of 1 |
| QLT-04 | Minor | `database-timezone.test.ts:72-80` | AC-2 (QA R-7 and AC2-07) | `runtimeClient()` does not check that `getDb()` is connected to this file's database. If a `globalThis.nutreliaDb` singleton was created earlier for another database, `getDb()` returns it and the test checks the wrong database (`??=` in `src/server/db.ts`). Vitest's per-file isolation and the `afterEach` drop make this unlikely today | It could give a false green if isolation or the order of the `afterEach` hooks changes | Call `await dropRuntimeClient()` before the dynamic import, and/or assert `SELECT current_database()` through `getDb()` equals `database.name` once in the AC-2 block |
| QLT-05 | Info | `session-zone-guard.test.ts:46` | AC-4 scope | The scan roots are as specified. Root-level files are out of scope: `package.json` scripts (`"db:seed": "PGTZ=… prisma db seed"`), `docker-compose.yml`, `.github/workflows/*`, `.env.example` | A zone set in an npm script or workflow env would not be caught | For the architect when STORY-13.03 widens the roots (`ops/backup/`): consider `package.json` and `.github/workflows/` too |
| QLT-06 | Info | `session-zone-guard.test.ts:4-9` | — | Text-scan limits are documented: a comment containing `options=` or `SET TIME ZONE` in a scanned root fails. `ALTER DATABASE … RESET ALL` is not flagged, but a migration containing it would turn AC-2 red, because `createMigratedDatabase` applies every migration. So the two layers cover each other | None | None. Recorded so QA's AC4-12 limit list matches |
| QLT-07 | Info | `database-timezone.test.ts:47-54` | Maintainability | `dropRuntimeClient` / `GlobalWithDb` is now copied in at least five test files (nut-12 ac6, nut-13 db-outbox, nut-17, nut-18, this one) | Any change to the singleton has to be made in five places | Follow-up: move it into `tests/integration/setup.ts` as `resetRuntimeDb()`. Not for this story |
| QLT-08 | Info | whole PR | — | Good practice: exemption by path and content, a "names a real file" check, a scan floor, flagged and clean fixtures, an override test from a non-UTC stored zone, and the nut-19 edit made stricter rather than looser | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`session-zone-guard.test.ts:21-26`)
```ts
{
  name: "TimeZone connection parameter",
  pattern: /-c\s*time_?zone\s*=|[?&;]time_?zone=/iu,
},
// The DSN key keeps its spelling, so it is matched case-sensitively: `timeZone = ...` is an identifier.
{ name: "TimeZone connection parameter", pattern: /\bTimeZone=/u },
```
**Suggested**
```ts
{
  name: "TimeZone connection parameter",
  // `-c timezone=` and `--timezone=` (startup option, any case), or a `?timezone=` query key.
  pattern: /(?:-c\s*|--)time_?zone\s*=|[?&;]time_?zone=/iu,
},
```
Fixtures to add to the "flags" table:
```ts
["--timezone startup option", 'options: "--timezone=Asia/Kolkata"', "TimeZone connection parameter"],
["--Timezone in mixed case", "options: '--Timezone=UTC'", "TimeZone connection parameter"],
```
Test that would have caught it: the two fixtures above (they fail on `99fd933`).

### QLT-02
```ts
{ name: "SET timezone", pattern: /\bSET\s+(?:SESSION\s+|LOCAL\s+)?"?TIMEZONE\b/iu },
{ name: "RESET time zone", pattern: /\bRESET\s+(?:TIME\s+ZONE|"?TIMEZONE)\b/iu },
// fixtures
["SET quoted TimeZone", `SET "TimeZone" TO 'Asia/Kolkata'`, "SET timezone"],
["RESET quoted timezone", `RESET "timezone"`, "RESET time zone"],
```

### QLT-03
```ts
it("AC-3 a query-builder lt filter keeps the boundary row against rows stamped server-side", async () => {
  const db = await runtimeClient();
  const cutoff = writtenAt;
  for (const [offset, subject] of [[-1, "1 ms older"], [0, "equal"], [1, "1 ms newer"]] as const) {
    const iso = new Date(cutoff.getTime() + offset).toISOString(); // ends in Z: zone-independent
    await db.$executeRaw(Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at)
      VALUES ('ana@example.test', ${subject}, 'synthetic', ${iso}::timestamptz)`);
  }
  const deleted = await db.emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } });
  expect(deleted.count).toBe(1);
});
```
(Use the `$executeRaw` tagged template, which the D-018 guard allows in `tests/`. Keep the existing test as well; it documents strict `lt`.)

### QLT-04
```ts
async function runtimeClient(): Promise<DbClient> {
  await dropRuntimeClient();
  vi.resetModules();
  // … stubs …
  const { getDb } = await import("../../src/server/db");
  return getDb();
}
// once, in the AC-2 block:
const [row] = await db.$queryRaw<{ name: string }[]>(Prisma.sql`SELECT current_database() AS name`);
expect(row?.name).toBe(database.name);
```
</details>

## Key negative: "a database that is UTC only by server default must fail"
- **Committed proof:** `database-timezone.test.ts:96-98` requires a stored `timezone=UTC` entry for `current_database()` with `setrole = 0`. Only the migration writes that entry, and no server default can supply it. `:101-112` shows the same probe returns `[]` on a bare database on the same server, so the assertion can fail.
- **Mutation proof (Dev Record):** with a `SELECT 1;` body, the stored check fails with `[]`. In this environment `SHOW TIME ZONE` also fails, because the image's server default is `Etc/UTC`, not `UTC`. So the scenario "`SHOW` passes, stored check fails" is not shown end to end here. Nothing more is needed to prove it in code: the two assertions are independent. QA AC2-04 (a), `RESET timezone` after migrating, shows it directly.
- Verdict on the key negative: **adequate**.

## Issues for other roles
- **qa-engineer:** QA AC3-04 expects "the boundary result differs from AC3-02" under a shifted zone. With every row written through the query builder it should not differ (QLT-03). Seed the boundary rows server-side if AC3-04 is meant to show the shift. QLT-01 and QLT-02 strings can join AC4-04 and AC4-05.
- **solution-architect:** QLT-05 scope note for STORY-13.03.
