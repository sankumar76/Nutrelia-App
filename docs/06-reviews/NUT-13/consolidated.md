# NUT-13 · PR #48 — Consolidated review findings (round 1, head a1ae841)

| Reviewer | Verdict | B / C / M / Mi / I |
|---|---|---|
| Standards | REQUEST CHANGES | 0 / 0 / 2 / 6 / 4 |
| Quality | APPROVE WITH COMMENTS | 0 / 0 / 0 / 5 / 3 |
| Performance | REQUEST CHANGES | 0 / 0 / 1 / 2 / 2 |
| Security | APPROVE WITH COMMENTS | 0 / 0 / 0 / 4 / 3 |

Reports: [standards](standards.md) · [quality](quality.md) · [performance](performance.md) · [security](security.md). QA findings are added below when the QA run finishes.
Developer: fix **all A and B items in one pass**, then run the quality loop once (build and e2e under the shared build lock).

## A — Major (block the story gate)

| # | ID | File | Fix |
|---|---|---|---|
| A1 | STD-01 | `prisma/schema.prisma:27`, `migration.sql:13` | Index name `idx_email_outbox_created_at_id` (`map:`), regenerate the migration before merge |
| A2 | STD-02 | `src/server/repositories/email-outbox.ts:29,40` | Explicit `select` on every Prisma read |
| A3 | PRF-01 (+ PRF-02) | `src/lib/linkify.ts:11-24`; `email-sender.ts:41` | Linear `trimTrailing` (count parentheses once) and cap the URL candidate length; add a maximum `text` length at the send boundary; add a test with a 50,000-character `)` run that finishes fast |

## B — Minor (fix in the same pass)

| # | ID(s) | Fix |
|---|---|---|
| B1 | SEC-02 + QLT-01 | Trim `EMAIL_FROM` and `RESEND_API_KEY` inside the schema (`z.string().trim()`), with tests for surrounding whitespace and CR/LF |
| B2 | SEC-01 | `/dev/outbox` gate also requires an `APP_ENV` allow-list (as `/dev/components` has), not only `EMAIL_TRANSPORT=outbox` |
| B3 | QLT-02 | `deleteOutboxOlderThan`: invalid `now` returns the promised `VALIDATION` error (QA case AC8-11) |
| B4 | QLT-03 + PRF-03 | Pass an `AbortController` signal so the 10 s timeout cancels the provider call; add an idempotency key if the SDK supports it (check the installed 6.43.2 source) |
| B5 | QLT-04 + STD-08 + QLT-06 | Recognise 429 from both the status code and the provider error name; cap `retry-after` at 3600 s instead of falling back to 60 s; add a `rateLimited()` helper next to `sendFailed()` (or `fail()` with `retryAfter`) |
| B6 | STD-03 | `createResendAdapter` ≤ 40 lines |
| B7 | STD-04 | One local database URL constant (reuse `LOCAL_DATABASE_URL` from `playwright.config.ts`) |
| B8 | STD-05 | " UTC" suffix from `en.json` |
| B9 | STD-06 | `import "server-only"` in `email-policy.ts` |
| B10 | STD-07 | Consistent RFC 320 / 254 comments |
| B11 | DEF-015 (QA, Sev-3) | `deleteOutboxOlderThan` (and outbox writes) must not depend on the database session time zone: compare in UTC explicitly (e.g. bind the cutoff as `timestamptz` / use `AT TIME ZONE 'UTC'` consistently); QA's `it.fails` cases for Asia/Kolkata and America/Los_Angeles must then pass |
| B12 | DEF-016 (QA, Sev-3; NUT-87 / #56) | A closed `/dev/outbox` must answer an RSC (flight) request with 404, as an unknown URL does. It shares its root cause with #49 and NUT-15 DEF-011 (#52, deferred to STORY-01.08 under C36). Fix it if a small, contained change does it (for example, gate in `proxy`/route config before render). If the fix needs the shared streaming/`notFound()` rework, do not force it: report it, and master rules the deferral together with #49 |

## For master at the story gate

| ID | Ask |
|---|---|
| QLT-05 / #49 | Accept page-level `notFound()` rendering Next's client error shell for AC-5 (pre-existing on `/dev/components`; status, content type and visible result match an unknown URL); keep #49 as the follow-up |

## Other roles

| ID | Owner | Action |
|---|---|---|
| SEC-03 | solution-architect | Preview outbox is never purged (Vercel cron runs on production only); decide before STORY-02.03 (S2) |
| SEC-04 | solution-architect | The Vercel bypass secret for the uptime monitor also opens `/dev/outbox`; decide before S2 |
| SEC-05 | solution-architect / docs | Document "never set `RESEND_DEBUG` / `RESEND_BASE_URL`" |
| PRF-04, PRF-05, QLT-07 | backlog | Retention job (EPIC-02/13), `duration_ms` in send logs (NFR-16), `requestId` (STORY-01.08) |

Info items (STD-09..12, SEC-06/07, QLT-08, PRF-04/05): no developer action.
