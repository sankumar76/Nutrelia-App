# DEF-029: NUT-149 session-zone guard misses four spellings that set a session zone and flags one harmless JSX prop

| Field | Value |
|-------|-------|
| Story / AC | STORY-01.12 (NUT-149) / AC-4 |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Product (guard coverage, `tests/config/session-zone-guard.test.ts`) |
| Status | Closed (verified 2026-12-15 on e786450) |
| Found by / date | qa-engineer, 2026-12-15 |
| Build / commit | 99fd933 (PR #102) |
| Environment | Windows 11, Node 24, Vitest 5.1.2, PostgreSQL 17.11 (Docker) |
| Links | Jira Bug NUT-152 (relates to NUT-149); GitHub issue #104 |

## Steps to Reproduce
Apply the guard's eight patterns to each line (QA probe, report section 6), or seed the line into a file under `src/`, `prisma/` or `scripts/` of a scratch copy and run `npx vitest run tests/config/session-zone-guard.test.ts`.
1. `new Client({ options: "--timezone=UTC" })`
2. `SET "TimeZone" TO 'UTC'` and `ALTER DATABASE x SET "timezone" TO 'UTC'`
3. `SET /* note */ TIME ZONE 'UTC'`
4. `set_config($1, 'UTC', false)`, `set_config(name, 'UTC', true)`, `set_config(E'timezone', ...)`
5. `<Select options="a" />`

## Expected Result
1 to 4 flagged (or listed as known limits in the file header); 5 not flagged (or documented).

## Actual Result
1 to 4 pass the guard. 5 fails it (`options=` followed by anything but `{`).

## Evidence
Item 1 is a real session-zone change: on local PostgreSQL 17 a `pg` client with `options: "--timezone=Asia/Kolkata"` reports `SHOW TIME ZONE` = `Asia/Kolkata`. Architecture 5.3 rule 2 names `--timezone=` as a startup option. The other items are valid SQL spellings of the same statements. All five lie outside the five patterns named in AC-4, so by the PO ruling (consistency-report 8.6 point 2) this is a Sev-4 observation, not a failed AC.

## Suspected Area
The connection-parameter pattern `-c\s*time_?zone\s*=|[?&;]time_?zone=` has no `--` form; the SQL patterns accept only whitespace between words.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | e786450 (guard patterns) |
| Regression test added | developer | 2026-12-15 | e786450 (fixture strings in `session-zone-guard.test.ts`) |
| Verified | qa-engineer | 2026-12-15 | black-box run of nine seeded files plus the JSX string prop, report section 11 |
