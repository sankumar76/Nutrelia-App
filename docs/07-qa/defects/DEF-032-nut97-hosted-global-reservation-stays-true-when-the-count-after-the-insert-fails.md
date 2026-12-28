# DEF-032: Hosted daily-cap reservation is left true when the count after its insert fails

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.05 (NUT-97, PR #100) / AC-12 (architecture v1.0.15 section 8: every outcome except a created user releases the reservation); reviewer finding QLT-03 |
| Severity | Sev-3 Moderate |
| Priority | P3 |
| Type | Product |
| Status | Verified / Closed (fixed in 4edf0c7, verified 2026-12-21, on `master` in 08eb44b) |
| Tracking | Jira NUT-170 (Done 2026-12-21), GitHub #109 (closed, completed) |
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
| Fixed | developer | 2026-12-15 | 4edf0c7 on PR #100: `countWithinLimit` in `throttle.ts` releases the GLOBAL reservation when a later count throws after the insert, also when the release itself fails (logged, still fail-closed) |
| Regression test added | developer | 2026-12-15 | `throttle-signup.test.ts` (three cases); QA case AC12-09 / QLT-03 with the `it.fails` marker removed (no `.fails` left in `qa-nut-97-signup-hosted.test.ts` on `master`) |
| Verified | qa-engineer | 2026-12-21 | AC12-09 passes as a normal test: hosted file 239 of 239 on 075bebe, 596-test targeted set at ab95635, full unit regression at cee6011 4776 passed, 0 failed; the later fail-closed `isHostedEnv` change (7d553f2) keeps it green; PR #100 head 52cdd01 CI green (`docs/07-qa/NUT-97-test-report.md`) |
| Merged to `master` | orchestrator | | 08eb44b (PR #100 squash) |
| Status reconciled | qa-engineer | 2026-12-22 | file was still "New" after the 2026-12-21 verification; Jira NUT-170 and GitHub #109 were already closed |
