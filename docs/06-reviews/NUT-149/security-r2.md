# Review Report — NUT-149 — Security (round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 |
| Base…branch | `origin/master...feat/NUT-149-db-timezone-utc` (PR #102). Delta reviewed: `99fd933..e786450`, developer fix commit `e786450`, plus the QA tests now on the branch |
| Commit reviewed | `e786450` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
SEC-01 and the named forms of SEC-02 are fixed. I re-ran the round 1 probe against the new patterns: 11 of the 13 spellings are now flagged. The two still missed are `ALTER DATABASE … RESET ALL` and `Prisma.sql` fragment composition. The migration has not changed since round 1. The new code on the branch is the developer's server-side boundary insert and QA's `tests/acceptance/nut-149/**`. It is parameterised or correctly escaped, runs only on local databases, and contains no secret. QA's AC1-07 now runs the A-ARCH-14 non-owner `migrate deploy`. It shows the deploy fails closed and that no credential leaks into the output. Three new Minor hardening items:
- `RESET ALL` and `--` line comments between words are still missed.
- The narrower `options=` rule no longer flags a bare `"options=" + value`.
- QA's harness builds SQL strings through plain `pg`, and the C44 guard cannot see that path.

None of these is exploitable.

| Severity | Count (new in round 2) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 2 |

Still open from round 1: SEC-03 (Minor, with solution-architect, not a change for this PR).

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| PR scope | `git diff --stat origin/master...e786450` (merge base `1e312b5` = `origin/master`) | 12 files: migration (unchanged since `99fd933`: `git diff 99fd933 e786450 -- prisma/` is empty), 2 developer test files, nut-19 AC9-04, QA `tests/acceptance/nut-149/*` (6 files), QA report and DEF-029. `ci.yml`, `nut-12-config.test.ts` and other files in `99fd933..e786450` came in from `master` (PR #98, #103) and are not part of this PR |
| Fix commit | `git show e786450 -- tests/config/session-zone-guard.test.ts tests/integration/database-timezone.test.ts` | Reviewed: `GAP` (l.13), quoted `"?TIMEZONE` (l.20-29), `set_config(` on every call (l.31), `options=` (l.36), `--timezone=` (l.40), new must-fail and must-pass fixtures |
| Guard probe, re-run | Scratchpad `probe-r2.mjs`, with the round 2 patterns copied verbatim; no shared worktree touched | Round 1 spellings: 11 of 13 now flagged. Still missed: `ALTER DATABASE neondb RESET ALL` and `Prisma.sql` fragment composition. A new variant is also missed: `SET -- c⏎TIME ZONE` (a line comment between words). Regression set: the r1 fixtures (`url + "options=-c TimeZone"`, `?options=`, `&options=`) are still flagged. `"options=" + encodeURIComponent(...)` and a bare `"options=%2Dc…"` are no longer flagged (SEC-R2-02). The must-pass cases (`options="a"`, `options="-"`, `AT TIME ZONE`, `SET NOT NULL`) stay clean |
| Raw SQL (A03), developer | `database-timezone.test.ts` `insertServerSide` | `Prisma.sql` with `${subject}` and `${createdAt.toISOString()}::timestamptz` bound as parameters. `SELECT current_database()` is a constant. Before the fix, `getDb()` could reuse a singleton from an earlier test and measure the wrong database; it is now dropped first and the database name is asserted |
| Raw SQL (A03), QA | `git grep -n -iE "Unsafe\|Prisma\.raw\|CREATE ROLE\|\.query\(" e786450 -- tests/acceptance/nut-149/`; read `harness.ts` | No `Prisma.raw` or `*Unsafe`. Identifiers and the role password are built into SQL strings with `pg.escapeIdentifier` / `pg.escapeLiteral` (`harness.ts:96-118`, `ac1-migration.test.ts:145,247-251`, `ac2-sessions.test.ts:134,154,169`). Every value is self-generated (`hex()`). Values that are not identifiers are bound (`$1`). Every connection goes through `adminUrl()` → `assertLocalDatabase`. See SEC-R2-03 |
| Roles and cleanup | `ac1-migration.test.ts:232-260`, `ac2-sessions.test.ts:160-213` | Each LOGIN role gets a random `hex(12)` password and is dropped in `afterAll` / `finally`. Grants are on throwaway databases only |
| A-ARCH-14 fail closed | `ac1-migration.test.ts:293-337` (QA AC1-07 to AC1-09) | The non-owner `migrate deploy` exits non-zero, gives `must be owner of database`, and leaves a failed `_prisma_migrations` row. The test asserts that neither password and no `postgresql://` appear in the output or `logs`. `console.info` prints only the cause line. This closes the "not run" note from round 1 |
| Black-box guard run | `ac4-guard-blackbox.test.ts:30-100` | Runs on a `mkdtemp` copy in the OS temp folder; seeded files go only into that copy, and it is removed afterwards. `node_modules` is linked by a junction, which `rmSync` removes without following it. The child process gets fixed arguments and no shell |
| Secrets (A02) | `git grep` (above) and the diff read | Only placeholders and per-run random values: `user:password@host*.example.test` (`ac1-migration.test.ts:348-349`), `u:p@h` fixtures and `TEST_AUTH_SECRET`. The CI security job (Gitleaks, `npm audit --audit-level=high`, Semgrep) passed |
| Dependencies (A06) | `git diff --stat origin/master...e786450` | No `package.json` or lockfile change |
| CI | `gh run list --commit e786450…` | Run 49663919219 (`pull_request`): quality, security, e2e chromium 1/2 and 2/2 succeeded |
| Not run (constraint) | Full suite, builds | Not run, per the brief |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-R2-01 | Minor | `tests/config/session-zone-guard.test.ts:13,27` | A05; CWE-185; AC-4 (PO 8.6 (2): Sev-4 class) | Two spellings from round 1 SEC-02 are still missed: `RESET ALL` (with `ALTER DATABASE … RESET ALL` or `ALTER ROLE … RESET ALL`, it removes the stored `TimeZone=UTC` that the migration writes). A `--` line comment between words (`SET -- c⏎TIME ZONE`) also gets past `GAP` | Needs deliberate code, which review still checks. On a server whose default is not UTC, `RESET ALL` on the database undoes AC-1 with the guard still green | Add `\bRESET${GAP}ALL\b` (there is no `RESET ALL` under the scan roots today). Widen `GAP` to `(?:\s\|/\*[\s\S]*?\*/\|--[^\n]*\n)+`. Add both as must-fail fixtures |
| SEC-R2-02 | Minor | `tests/config/session-zone-guard.test.ts:36` | A05; AC-4 ("`options=` connection parameter") | Narrowing `options=` to stop flagging JSX props also stopped flagging a bare `options=` at the end of a string, followed by a value built at run time: `"options=" + encodeURIComponent(opts)`, `` `options=${opts}` `` (no `?`, `&` or `;` before it), or a URL-encoded `options=%2Dc…`. Round 1 flagged all of these | A startup option built in code would reach `pg` unseen. The zone value sits in a variable, so the `TimeZone` pattern cannot see it either | Extend the lookahead to the concatenation and template forms, which JSX never produces: `` /[?&;]options=\|\boptions=(?=["'`]?\s*(?:-c\b\|--\|%2D)\|["'`]\s*\+\|\$\{)/iu `` Then add `"options=" + x`, `` `options=${x}` `` and `"options=%2Dc"` as must-fail fixtures, and keep `options="a"` as must-pass |
| SEC-R2-03 | Minor (cross-ref reviewer-standards; rule owner solution-architect) | `tests/acceptance/nut-149/harness.ts:5-7,96-118,121-122` | A03 / CWE-89 (defence in depth); coding-standards §10 SQL (D-018: "never string-built … only in the test files on the raw-SQL allow-list"); C44 | QA's harness avoids `Prisma.raw` and builds DDL as template strings for a plain `pg.Client` (`CREATE ROLE ${pg.escapeIdentifier(name)} LOGIN PASSWORD ${pg.escapeLiteral(password)}`). It also exports `q` and `lit` for the test files. The usage here is safe: values are self-generated, escaping is correct, and databases are local only. But the C44 guard (`nut-12-config.test.ts`) only looks for `Prisma.raw(` and `*Unsafe`, so this second way of building SQL strings is not on the allow-list and is invisible to it | Nothing in this PR. The risk is a precedent: the same `pg` + `escapeLiteral` pattern copied into `src/` would pass C44 | Either put `tests/acceptance/nut-149/*.ts` on the C44 allow-list explicitly, or add `escapeIdentifier`, `escapeLiteral` and `from "pg"` to the C44 forbidden words outside the allow-list (no `src/` file imports `pg` directly; `@prisma/adapter-pg` is the runtime path). The architect owns the C44 rule; standards decides the D-018 reading |
| SEC-R2-04 | Info (good practice) | `tests/acceptance/nut-149/ac1-migration.test.ts:293-337,383-386` | A04, A09 / CWE-532; A-ARCH-14 | The non-owner failure is now proven: the deploy exits non-zero, names the cause, leaves a failed row, and leaks no password or URL in the output or the `_prisma_migrations.logs` column. An unreachable-host run also leaks no password | Turns the round 1 assumption into evidence | Keep it |
| SEC-R2-05 | Info (good practice) | `tests/integration/database-timezone.test.ts` (`runtimeClient`, AC-2 first test, `insertServerSide`) | A03; AC-2, AC-3 | The singleton is dropped before each `getDb()` and the connected database is asserted, so AC-2 cannot measure another database. The boundary rows are bound as ISO text cast on the server, so AC-3 now reacts to the session zone | Stronger test, no new risk | None |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| SEC-01 | Minor | **Fixed** | `(?:-c\s*\|--)time_?zone\s*=` with `iu` (l.40). Probes `options: "--timezone=Asia/Kolkata"` and `"--TIMEZONE=x"` are flagged, and there are fixtures for lower, mixed and upper case. Same as DEF-029 |
| SEC-02 | Minor | **Fixed (named forms); remainder in SEC-R2-01** | Quoted names, block comments between words and every `set_config(` call are flagged, each with a fixture. Still missed: `RESET ALL` (now SEC-R2-01). `Prisma.sql` fragment composition is accepted as a limit of a text scan; the guard header says so |
| SEC-03 | Minor | **Open, routed to solution-architect** | Scan roots are unchanged, as ruled. Not a change for this PR |
| SEC-04 | Info | Unchanged | The migration has not changed since `99fd933` |
| SEC-05 | Info | Unchanged | Ops note for the fallback (check `pg_db_role_setting` before `resolve --applied`). QA's AC1-09 rehearses the fallback locally |
| SEC-06 | Info | Still holds | The developer test files still contain no `Prisma.raw` or `*Unsafe` |
| SEC-07 | Info | Unchanged | The allow-list normaliser has not changed |
| SEC-08 | Info | Still holds | No secrets. QA adds positive no-leak assertions (SEC-R2-04) |

## Issues for other roles
| Owner | Issue | Severity |
|-------|-------|----------|
| developer | SEC-R2-01, SEC-R2-02: one pattern pass plus fixtures (may ride with DEF-029 / NUT-152 if the gate accepts them as follow-ups) | Minor |
| solution-architect | SEC-R2-03: decide whether the C44 rule covers string-built SQL through plain `pg` (allow-list or forbidden words); SEC-03 still open | Minor |
| reviewer-standards | SEC-R2-03: D-018 reading for the QA harness (cross-reference, not a duplicate finding) | Info |

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (round 2 new: Blocker 0, Critical 0, Major 0, Minor 3, Info 2; still open from round 1: SEC-03 Minor, with the architect)
- Artefacts written/updated: `docs/06-reviews/NUT-149/security-r2.md`
- Jira / GitHub updates: Jira NUT-149 hand-off comment; PR #102 not commented (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator — story gate. No Blocker, Critical or Major from security. Record SEC-R2-01 to SEC-R2-03 as accepted Minors or follow-ups (SEC-R2-01 and SEC-R2-02 can join DEF-029 / NUT-152)
