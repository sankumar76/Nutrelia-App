# DEF-032: Hosted daily-cap reservation is left true when the count after its insert fails

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.05 (NUT-97, PR #100) / AC-12 (architecture v1.0.15 section 8: every outcome except a created user releases the reservation); reviewer finding QLT-03 |
| Severity | Sev-3 Moderate |
| Priority | P3 |
| Type | Product |
| Status | New |
| Tracking | Jira NUT-170, GitHub #109 |
| Found by / date | qa-engineer, 2026-12-15 |
| Build / commit | bd16fd0 / 7109b35 |
| Environment | Local, `APP_ENV=preview`, real services on a throwaway migrated database; fault injected one level below Prisma (the `pg` client) |

## Steps to Reproduce
1. Start the services with `APP_ENV=preview` and an empty `auth_attempt` table.
2. Submit a valid sign-up; make the 4th `SELECT ... auth_attempt` (the count after the GLOBAL reservation insert) fail with a connection error.
3. Count GLOBAL rows with `success = true`.

## Expected Result
Answer INTERNAL, zero Argon2, no user, and the reservation row released (`success = false`), so 0 true GLOBAL rows.

## Actual Result
INTERNAL, zero Argon2, no user (correct), but the reservation row stays `true` for 24 h and keeps counting toward the 30-a-day cap. Each transient database error at that step burns one of the 30 daily sign-ups for a day.

## Evidence
`tests/integration/qa-nut-97-signup-hosted.test.ts`, case "AC12-09 / QLT-03 the count after the reservation insert fails ... the reservation row is false": `expected 1 to be 0`. The release-on-every-other-outcome cases (AC12-09, AC12-10) pass.

## Suspected Area
`src/server/services/throttle.ts` `throttleSignup` GLOBAL step (about lines 246-249): on a throw after the insert, call `settleAttempts` to release the ids, then rethrow.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | QA case above |
| Verified | qa-engineer | | |
