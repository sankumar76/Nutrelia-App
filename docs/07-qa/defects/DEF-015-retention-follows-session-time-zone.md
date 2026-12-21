# DEF-015: deleteOutboxOlderThan follows the database session time zone

| Field | Value |
|-------|-------|
| Story / AC | NUT-13 (STORY-01.03) / AC-8 |
| Severity | Sev-3 Moderate (latent: a UTC database is exact) |
| Priority | P3 |
| Type | Product |
| Jira / GitHub | [NUT-86](https://sankumar76.atlassian.net/browse/NUT-86) / [#55](https://github.com/sankumar76/Nutrelia-App/issues/55) |
| Status | **Closed** (verified 2026-12-12, round 2) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | PR #48 at `a1ae841` |
| Environment | Windows 11, Node 24, local Docker Postgres 17 (UTC by default), scratch database per test |

## Steps to Reproduce
1. Scratch database, `ALTER DATABASE <db> SET timezone TO 'America/Los_Angeles'` (also `Asia/Kolkata`); open a new connection.
2. Insert four rows by SQL with explicit instants: cutoff - 1 day, cutoff - 1 ms, cutoff, cutoff + 1 ms (cutoff `2026-12-04T12:00:00.000Z`).
3. `deleteOutboxOlderThan(7, new Date("2026-12-11T12:00:00.000Z"))`.

## Expected / Actual
Expected 2 deleted, the rows at and after the cutoff stay. Actual: Los Angeles 4 (rows up to 8 h younger than the cutoff are lost), Kolkata 1, UTC 2.

## Evidence
`tests/acceptance/nut-13/db-outbox.test.ts` "AC8-08 database time zone ..." (passes for UTC, `it.fails` for the two other zones). A `Date` written to the `timestamptz` column through Prisma shifts by the zone offset in the same way, which shows the parameter reaches Postgres without a zone.

## Suspected Area
`src/server/repositories/email-outbox.ts`, `deleteMany({ where: { createdAt: { lt: cutoff } } })`. Fix idea: compare in SQL with an explicit instant (`Prisma.sql` and `${cutoff.toISOString()}::timestamptz`) or pin the pool's session zone to UTC. Impact is small: the supported environments run in UTC and the table is a 7-day test mailbox.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | developer | 2026-12-12 | `4acb885`: the cutoff is bound as an ISO instant and cast `::timestamptz` in a parameterised `Prisma.sql` DELETE (`src/server/repositories/email-outbox.ts`); strict `<` and millisecond precision kept |
| Regression test added | developer, qa-engineer | 2026-12-12 | Developer: integration cases for UTC, Asia/Kolkata and America/Los_Angeles with `SHOW TIME ZONE` asserted. QA `64f6d96`: both `it.fails` markers removed; AC8-08 passes for UTC, Asia/Kolkata, America/Los_Angeles and Pacific/Kiritimati (UTC+14) |
| Verified | qa-engineer | 2026-12-12 | Head `f082aef`: `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08 (4 zones) and `tests/integration/email-outbox.test.ts` (41 tests) pass on real Postgres 17; the exact set is deleted in every zone. See the round-2 addendum in `docs/07-qa/NUT-13-test-report.md` |

Residual note (not part of this defect): the cause lives in `@prisma/adapter-pg` (a `Date` parameter is sent without an offset), so a future Prisma write or filter of a `Date` on a `timestamptz` column still depends on the session zone. Raised by reviewer-quality as QLT-R2-03 for the solution-architect (database sessions are UTC as a stated invariant, before STORY-02.03 adds `expires_at`).

## Status note (NUT-98, 2026-12-21, qa-engineer)
Closed; the root cause is now guarded by C41 (NUT-149: `tests/integration/database-timezone.test.ts`, `tests/config/session-zone-guard.test.ts`). The retention delete moved to the query builder (`deleteMany({ createdAt: { lt: cutoff } })`, NUT-98 AC-5), which is right only because every session is UTC. The three-zone case in `tests/integration/email-outbox.test.ts` and the three non-UTC cases of AC8-08 in `tests/acceptance/nut-13/db-outbox.test.ts` were replaced by the same four boundary rows under the enforced UTC default (a recorded contract change, not a weaker assertion). Sensitivity evidence: `tests/integration/qa-nut-98-sender.test.ts` ("SENSITIVITY") shows that in a session forced to Asia/Kolkata the same delete gives a different set. See `docs/07-qa/NUT-98-test-report.md`.
