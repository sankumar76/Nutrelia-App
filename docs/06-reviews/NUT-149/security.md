# Review Report — NUT-149 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-149-db-timezone-utc` (PR #102) |
| Commit reviewed | `99fd933` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The migration is safe. It builds its one dynamic statement with `format('%I', current_database())` and a constant `%L` literal, so no outside value reaches the SQL. The A-ARCH-14 path fails closed: if the role is not the database owner, `ALTER DATABASE` errors, `migrate deploy` exits non-zero, and `runVercelBuild` stops before `next build`. The new tests use only parameterised `Prisma.sql` and contain no secret or real connection string. The comments are about the session-zone guard. It is a text tripwire, and some spellings get past it. One of them, `--timezone=` as a startup option, is named in architecture v1.0.17 rule 2 (SEC-01). The others are SQL lexical variants (SEC-02) and files outside the scan roots (SEC-03). None of these is exploitable: changing them needs a code change, which code review and the AC-2 runtime test still check. So all three are Minor.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read in full, by SHA | `git diff origin/master...99fd933` (4 files: migration, `session-zone-guard.test.ts`, `database-timezone.test.ts`, nut-19 `source-scans.test.ts`) | Reviewed. No `src/` change |
| Migration SQL (A03) | Read `prisma/migrations/20261215190000_database_timezone_utc/migration.sql:1` | One `DO` block. `%I` quotes the catalogue's `current_database()`. `%L` quotes the constant `'UTC'`. `format` and `current_database` resolve in `pg_catalog`, which is searched first implicitly, so a `public.format` cannot shadow them. Dollar-quoted body; no user input. See SEC-04 |
| Fail closed, A-ARCH-14 (A04/A05) | `git show 99fd933:scripts/vercel-build.ts` (`runVercelBuild`, `BUILD_STEPS`) | `prisma migrate deploy` is step 1. Any non-zero status gives `return 1` before `next build` runs. Prisma records the failed migration, so later deploys stop with P3009 until someone resolves it. This fails closed. See SEC-05 |
| Raw SQL vs C44 guard (A03) | `git grep -n -i "unsafe\|Prisma\.raw" 99fd933 -- <2 new test files>`; read `tests/config/nut-12-config.test.ts:61-87` | No match (exit 1). Every raw statement in the new tests is a `Prisma.sql` tagged template, and `${id}` is a bind parameter. The Kolkata `DO` block (`database-timezone.test.ts:179`) names `current_database()`, so no identifier is built in JS. It follows coding-standards §10 SQL (D-018) rule (c). See SEC-06 |
| Test DB isolation | `tests/integration/setup.ts` (`assertLocalDatabase`, `createDatabase`) | `ALTER DATABASE` in the test runs only on a throwaway `nutrelia_test_<hex>` database, after `assertLocalDatabase` has refused any non-local host |
| Guard bypass probe | Patterns and normaliser copied verbatim to a scratchpad script (`node probe.mjs`); no shared worktree touched | 13 candidate spellings tried. 11 are missed, listed in SEC-01 and SEC-02. The 2 controls (`-c timezone=`, `pgtz`) are flagged. The normaliser accepts a `--` line placed inside a string literal; analysed in SEC-07 |
| `pg` env inputs | `node_modules/pg/lib/connection-parameters.js:9-15,83` | `options` falls back to `process.env.PGOPTIONS`. This supports SEC-03 |
| Secrets in the diff (A02) | `git diff ... \| grep -inE "password\|secret\|token\|api[_-]?key\|PRIVATE\|postgres(ql)?://\|neon\.tech\|ghp_\|AKIA"` | Only placeholders: guard fixtures `postgresql://u:p@h/db?...` (`session-zone-guard.test.ts`), `TEST_AUTH_SECRET` (an existing labelled non-secret), and `ana@example.test`. `gitleaks` and `trufflehog` are not installed locally. The CI Gitleaks step passed on run 49633356675 (head `99fd933`). See SEC-08 |
| Dependencies (A06) | `git diff --name-only origin/master...99fd933 -- package.json package-lock.json` | No dependency change. CI `npm audit --audit-level=high` passed (run 49633356675). Not re-run locally |
| SAST | Semgrep is not installed locally | CI Semgrep passed (run 49633356675, security job) |
| CI evidence | `gh run view 49633356675 --json headSha,conclusion` | `pull_request` on `99fd93315f5f…`: success (quality, security, e2e chromium) |
| Not run (constraint) | Full suite, builds, a non-owner `migrate deploy` | Not run, per the brief. The non-owner failure is PostgreSQL's own `must be owner of database`. QA AC1-07 to AC1-09 rehearse it |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `tests/config/session-zone-guard.test.ts:23,26` | A05 / CWE-1188 (insecure default via config); AC-4; architecture §5.3 rule 2 "Guard scope" (`--timezone=`) | The PostgreSQL startup option `--timezone=X` (the long form of `-c timezone=X`) is not flagged in lower or upper case. Example: `new PrismaPg({ connectionString, options: "--timezone=Asia/Kolkata" })`. Line 23 needs a `-c` prefix. Line 26 is case-sensitive `TimeZone=`. `options:` (an object key, not `options=`) does not match line 20 | A developer can add a startup option in `prisma/seed/**` or `scripts/**` and the guard stays green. In `src/server/db.ts` the AC-2 `getDb()` test would still catch it (defence in depth), but only for that one client. Architecture v1.0.17 names this form explicitly | Accept both option prefixes: `/(?:-c\s*\|--)time_?zone\s*=\|[?&;]time_?zone=/iu`. Add the fixtures `options: "--timezone=UTC"` and `"--TIMEZONE=x"` to the "flags" table |
| SEC-02 | Minor | `tests/config/session-zone-guard.test.ts:14-17` | A05; CWE-185 (incorrect regular expression); AC-4 (PO 8.6 (2): misses outside the named patterns are Sev-4) | These SQL spellings change or clear the zone and are missed: a quoted parameter name `SET "TimeZone" TO 'x'` or `SET LOCAL "timezone" = 'x'`; a comment between tokens `SET/**/TIME ZONE`; `set_config` with a non-plain first argument (`${name}` bind parameter, `E'timezone'`, `$q$timezone$q$`, `'time' \|\| 'zone'`); `Prisma.sql` fragment composition (`SET ` followed by an interpolated `Prisma.sql` fragment holding `TIME ZONE`); `ALTER DATABASE … RESET ALL`, which removes the stored default | All of these need deliberate code, so this is a hardening gap, not a vulnerability. Code review is still the main control. `RESET ALL` on the database would undo the migration with no test failing in the PR that adds it, until AC-2 runs on a freshly migrated DB. Even then that test would not see it, because the guard only scans files | Allow an optional `"` around the name: `TIME\s+ZONE\|"?TIMEZONE"?`. Let the token gap also match comments: `(?:\s\|/\*[\s\S]*?\*/)+`. Flag every `set_config\s*\(` under the scan roots; there are none today, and a future legitimate use can get an allow-list entry. Add `\bRESET\s+ALL\b`. Add one fixture per form |
| SEC-03 | Minor (design, to solution-architect) | `tests/config/session-zone-guard.test.ts:48` | A05; architecture §5.3 rule 2 "Scan roots stay `src/`, `prisma/` and `scripts/`" | Several files that can set the zone are not scanned: `package.json` scripts (`"start": "PGOPTIONS=… next start"`), root `prisma.config.ts`, `next.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `docker-compose.yml` and `.github/workflows/*.yml`. `pg` reads `PGOPTIONS` from the environment (`connection-parameters.js:15,83`), so a variable set in any of these reaches every runtime and seed session. The PR follows the ruled scope | A zone set through these files is not caught by AC-4. AC-2 catches it only where the same environment reaches the integration test run | Architect to decide whether to add `package.json` (scripts only), root `*.config.{ts,mjs}`, `.env.example`, `docker-compose.yml` and `.github/workflows` as extra scan inputs. The same patterns apply; `PGTZ` and `PGOPTIONS` are the useful ones there. Not a change for this PR unless the architect rules it in |
| SEC-04 | Info (good practice) | `prisma/migrations/20261215190000_database_timezone_utc/migration.sql:1` | A03 / CWE-89 | Dynamic DDL is built with `format('%I', current_database())` and `%L` for a constant | No injection surface. The only variable is a catalogue value, quoted as an identifier | Keep it. STORY-13.03 `restore.sh` should reuse this exact statement (architecture rule 3) and not interpolate a database name in shell |
| SEC-05 | Info | PR #102 Dev Record "A-ARCH-14 fallback"; `scripts/vercel-build.ts` (`runVercelBuild`) | A04; A-ARCH-14 | Fail-closed confirmed: a refused `ALTER DATABASE` stops the build before `next build`, and P3009 blocks later deploys until resolved. In the fallback, `prisma migrate resolve --applied` marks the migration applied without running it. If step 1 was skipped or ran on the wrong database, the history says applied while the setting is missing | Mistake risk only, and only during the one-off fallback | Before step 2 (`resolve --applied`), confirm with the owner session that `SELECT setconfig FROM pg_db_role_setting s JOIN pg_database d ON d.oid = s.setdatabase WHERE d.datname = current_database() AND s.setrole = 0;` shows `TimeZone=UTC`, not just `SHOW TIME ZONE` (Neon's `GMT` default would hide a miss). This is an ops note for C67, not a code change |
| SEC-06 | Info (good practice) | `tests/integration/database-timezone.test.ts:24-28,32,117,135,179` | A03; coding-standards §10 SQL (D-018); C44 | All raw SQL uses `Prisma.sql` with no `Prisma.raw` and no `*Unsafe` calls, so the file stays off the C44 allow-list. `${id}` is bound. The Kolkata setup statement reuses `current_database()` instead of quoting a generated name | Compliant. The C44 guard (`nut-12-config.test.ts:61-76`) scans this file and stays green | None |
| SEC-07 | Info | `tests/config/session-zone-guard.test.ts:64-71` | AC-4 allow-list (path + content) | `statementOf` drops whole-line `--` comments without SQL lexing. A `--` line placed inside the `format` string literal (a break at a space inside `'ALTER DATABASE %I SET timezone TO %L'`) is accepted, although in SQL it is literal text. Analysed: whatever follows such a line, the dynamic statement ends in an incomplete `ALTER DATABASE … TO` plus a comment, so `EXECUTE` raises an error and the migration transaction aborts. No different executed statement can pass the allow-list | No bypass. Merged migrations are also checksum-locked by Prisma | Optional: also require that the raw file contains no line break inside a quoted literal. Not needed for merge |
| SEC-08 | Info | `tests/integration/database-timezone.test.ts:3,78,123,189`; `session-zone-guard.test.ts` URL fixtures | A02 / CWE-798, CWE-532 | No secret or real connection string. URL fixtures use `u:p@h`. `TEST_AUTH_SECRET` is the existing labelled non-secret. `expect(result.status, result.stderr)` follows the existing pattern in `ac1-migrations.test.ts` and `ac2-drift.test.ts`. Prisma CLI errors name the host and database, not the password, and the URL is local-only (`assertLocalDatabase`) | None | None |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`session-zone-guard.test.ts:21-26`)
```ts
  {
    name: "TimeZone connection parameter",
    pattern: /-c\s*time_?zone\s*=|[?&;]time_?zone=/iu,
  },
  { name: "TimeZone connection parameter", pattern: /\bTimeZone=/u },
```
**Suggested**
```ts
  {
    name: "TimeZone connection parameter",
    // `-c timezone=` and its long form `--timezone=` (architecture 5.3 rule 2), any case.
    pattern: /(?:-c\s*|--)time_?zone\s*=|[?&;]time_?zone=/iu,
  },
  { name: "TimeZone connection parameter", pattern: /\bTimeZone=/u },
// fixtures, "flags" table:
//   ["--timezone startup option", 'options: "--timezone=UTC"', "TimeZone connection parameter"],
//   ["--TIMEZONE in upper case", 'options: "--TIMEZONE=x"', "TimeZone connection parameter"],
```

### SEC-02
**Suggested** (one shape; the developer may choose another as long as the fixtures below fail)
```ts
const GAP = String.raw`(?:\s|/\*[\s\S]*?\*/)+`;            // whitespace or block comments
const NAME = String.raw`(?:TIME${GAP}ZONE|"?TIMEZONE"?)`;   // optional double quotes
{ name: "SET time zone", pattern: new RegExp(String.raw`\bSET${GAP}(?:(?:SESSION|LOCAL)${GAP})?${NAME}`, "iu") },
{ name: "RESET time zone", pattern: new RegExp(String.raw`\bRESET${GAP}(?:${NAME}|ALL\b)`, "iu") },
{ name: "set_config", pattern: /\bset_config\s*\(/iu },     // none in src/prisma/scripts today
```
Must-fail fixtures: `SET "TimeZone" TO 'x'`, `SET LOCAL "timezone" = 'x'`, `SET/**/TIME ZONE 'x'`,
`SELECT set_config($1, $2, true)`, `ALTER DATABASE d RESET ALL`. Must-pass fixtures: keep the current table.
Check that `AT TIME ZONE` and `SET NOT NULL` still pass.

### QA test idea (no payload)
SEC-01: add a fixture string, not edited source, for `options: "--timezone=UTC"`. It should be red before the fix and green after.

</details>

## Issues for other roles
| Owner | Issue | Severity |
|-------|-------|----------|
| solution-architect | SEC-03: decide whether root config files, `package.json` scripts, `.env.example`, `docker-compose.yml` and `.github/workflows` join the session-zone scan (`PGOPTIONS` reaches `pg` from the environment) | Minor |
| developer | SEC-01, SEC-02: widen the patterns and add fixtures (one pass with the consolidated list) | Minor |
| qa-engineer | SEC-01: one fixture per missed form, red before the fix and green after; SEC-05: add the `pg_db_role_setting` check to the AC1-09 fallback rehearsal | Info |

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (Blocker 0, Critical 0, Major 0, Minor 3, Info 5)
- Artefacts written/updated: `docs/06-reviews/NUT-149/security.md`
- Jira / GitHub updates: Jira NUT-149 hand-off comment; PR #102 not commented (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (A-ARCH-14 unchanged; SEC-05 is an ops note on its fallback)
- Recommended next agent: orchestrator — add SEC-01 to SEC-03 to `consolidated.md`; route SEC-03 to solution-architect
