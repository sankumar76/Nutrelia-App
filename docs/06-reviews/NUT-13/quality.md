# Review Report — NUT-13 (STORY-01.03) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-13-email-transport` (PR #48) |
| Commit reviewed | `a1ae841` |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All nine ACs are implemented and tested, and so are the PO decisions in Jira comment 13965. The four QA signals in 14713 are applied:
- `@db.Timestamptz(3)`.
- Whitespace-only `RESEND_API_KEY` and `EMAIL_FROM` count as missing.
- The `/dev/outbox` gate is decided per request through `connection()`, before any database access.
- `/dev/outbox` and `/dev/components` have separate gates.

The provider mapping matches decision (2): 429 gives `RATE_LIMITED` with `retryAfter`, and everything else, including a timeout, an SDK exception or a malformed answer, gives `INTERNAL`. I checked this against the installed `resend` 6.43.2 `fetchRequest` source.

No finding blocks the story. The Minor findings fix places where a check covers the value as written but not the value that is used later (padded settings, an invalid `now`), plus two robustness points in the provider adapter. Developer risk #49 is a framework behaviour that was already there before this PR. It does not leak data, and I recommend accepting it for AC-5 and tracking it in #49 (QLT-05).

The tests are strong. They include a decision table for transport × environment, sentinel-based checks that nothing sensitive is logged, real-Postgres tests for the 7-day boundary at millisecond precision, and a query-plan check that the list uses the index.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Targeted unit tests (read-only, QA worktree at `a1ae841`, tracked files unmodified) | `vitest run src/server/email src/server/config/env.test.ts src/app/dev/outbox src/lib/linkify.test.ts src/lib/format-utc-timestamp.test.ts` | **9 files, 182 tests passed** (25 s) |
| CI on head | PR #48 check runs, run 48941884111 | quality ✅, security ✅, e2e ✅ |
| SDK contract check | read `node_modules/resend/dist/index.mjs` 6.43.2 (`fetchRequest`, `post`) | API errors resolve to `{ data: null, error: <API body>, headers }`, and network failures to `statusCode: null`. Headers are lower-cased, and `post` passes `signal` and `idempotencyKey` through. The adapter's assumptions hold, with the caveat in QLT-04. |
| Not run (brief: the machine is loaded) | integration (`tests/integration/email-outbox.test.ts`), full suite, e2e, coverage | I used the CI result and the Dev Record evidence instead (linkify 92.6 % lines). |

## AC Conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 outbox row, nothing leaves | `outbox-adapter.ts`, `repositories/email-outbox.ts:27`, `services/email.ts`. The SDK is loaded only on the first Resend send. | `outbox-adapter.test.ts`, `create-email-sender.test.ts` (0 provider calls), integration AC-1 (row, timestamptz column, 1 MB body, DB down returns `INTERNAL`) | Met |
| AC-2 Resend with from/to/subject/text, `ok` | `resend-adapter.ts:104-117` | `resend-adapter.test.ts` (exact payload, lazy single construction) | Met |
| AC-3 preview copy, exactly one | `email-policy.ts:9` (`preview && resend`), `withOutboxCopy` | policy table, sender table (outbox on preview writes 1 row, also with 20 parallel sends), integration AC-3, decision (1) both branches | Met |
| AC-4 page: newest first, links http/https only, cap 100 + note, empty state | `app/dev/outbox/page.tsx`, `outbox-table.tsx`, `linkify.ts`, `services/outbox.ts` (`OUTBOX_PAGE_SIZE = 100`), index `(created_at DESC, id DESC)` | `page.test.tsx`, `linkify.test.ts`, integration (tie-break by id, 100 of 101, index plan without a Sort step), e2e AC-4 | Met |
| AC-5 resend on local/ci: 404, no row | `isMailboxOpen` (`email-policy.ts:17`), `page.tsx:34`, `connection()` before `getEnv()` | `page.test.tsx` (gate table, no DB read when closed), integration (no row with resend on local/ci), e2e on a second server | Met. The raw HTML differs from an unknown URL (#49), see QLT-05. |
| AC-6 typed Result, never throws, no PII in logs, retry | `resend-adapter.ts` (Zod-parsed answer, 10 s deadline, fixed log line), `sendFailed()` | `resend-adapter.test.ts` (status table, rejects/throws, malformed answers, fake-timer timeout, timer cleanup, sentinels, fail-fail-success) | Met (QLT-03, QLT-04 for robustness) |
| AC-7 resend needs key and sender; blank = missing; no prefix check | `env-schema.ts:45-49, 93-95, 127-158` | `env.test.ts` (missing, both, `""`/`" "`/`"\t\n"`, outbox ignores them, no prefix check, sender shapes), e2e boot refusal | Met (QLT-01: padded values are not trimmed) |
| AC-8 `deleteOutboxOlderThan(days, now)`, strict `<`, count, bad `days` rejected | `repositories/email-outbox.ts:53-59` | integration (exact 7 days kept, 1 ms older deleted, `days` validation table, SQL-ish string, idempotent, other tables untouched) | Met (QLT-02: `now` is not validated) |
| AC-9 `APP_ENV` unset/invalid refuses boot with either transport | `envSchema` enum (unchanged), `instrumentation.ts` exit | `env.test.ts` AC-9 block (both transports, whitespace and case variants, no value echoed), e2e exit-code spec | Met |

**PO decisions (13965 / Dev Context):**
- (1) preview copy on provider failure, `ok` when only the copy fails: met.
- (2) 10 s timeout; `{ data, error }` is a failure; 429 gives `RATE_LIMITED`, everything else `INTERNAL`: met.
- (3) injectable `now`: met.
- (4) port validation, one plain address, CR/LF gives `VALIDATION` with no row and no SDK call: met.
- (5) no automatic retry: met (tested).
- (6) no `userId` on the repository: met.
- OQ-5 `table` via the CLI, used only by `/dev/outbox`: met.
- OQ-11 `noindex` and the route comment: met.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `src/server/config/env-schema.ts:47-48` (and `:21-26`) | AC-7 fail-fast intent | `EMAIL_FROM` is checked on `value.trim()`, but the untrimmed value is returned. `RESEND_API_KEY` is returned as written. So `" key\n"` or `" Nutrelia <a@x.test> "` (a common copy-paste mistake in the Vercel env UI) passes boot validation. | With `resend`, every send fails at runtime as `INTERNAL`: the Authorization header contains a newline, or the provider rejects `from`. Boot does not catch it, although AC-7 exists to catch configuration errors at boot. | Trim in the schema so the checked value is the one used: `RESEND_API_KEY: z.string().trim().min(1)`, and `EMAIL_FROM: z.string().trim().max(320).refine(...)` (drop the inner `.trim()`). Test: `parseEnv({ ...resend, RESEND_API_KEY: " k\n", EMAIL_FROM: " Nutrelia <a@example.test> " })` returns the trimmed values. This also answers QA AC7-03 ("record whether trimmed"). |
| QLT-02 | Minor | `src/server/repositories/email-outbox.ts:53-57` | AC-8, QA AC8-11, doc comment at `:49` | Only `days` is validated. An invalid `now` (`new Date(NaN)`) becomes an Invalid Date cutoff and reaches Prisma, which throws a `PrismaClientValidationError`. A non-Date value (`null`, a string) throws a raw `TypeError`. Neither is the typed `VALIDATION` error that the comment promises ("rejected before the database is touched"). | Nothing is deleted, so there is no data loss. But the daily job in EPIC-02/13 would get an untyped error whose Prisma text can reach logs, and QA case AC8-11 will fail as written. | Add before the cutoff: `if (!(now instanceof Date) \|\| !Number.isFinite(now.getTime())) throw new AppError("VALIDATION", "now must be a valid date.");` Integration test: `it.each([new Date(Number.NaN), "2026-12-10", null])` rejects with `VALIDATION`, and the row count is unchanged. |
| QLT-03 | Minor | `src/server/email/resend-adapter.ts:104-115` | AC-6, NFR-16, PO decision (5) | The 10 s deadline wins the race, but the HTTP request keeps running. The SDK's `post` passes `requestOptions.signal` to `fetch`, but the adapter does not use it. | If the provider accepts the message after 10 s, the user sees "could not be sent", presses "Send the link again" (S2), and gets two emails. On the 100/day free tier that also uses up the quota. The socket also stays open after the caller has moved on. | Create an `AbortController` per send, pass `{ signal }` as the second argument (widen `ResendClient.emails.send` to `(payload, options?: { signal?: AbortSignal })`), and call `abort()` in the deadline callback. Unit test: the stub receives a signal, and `signal.aborted === true` after 10 000 ms of fake time. (An idempotency key for S2 is QA's AC6-11 observation; out of scope here.) |
| QLT-04 | Minor | `src/server/email/resend-adapter.ts:34, 47, 60, 120` | AC-6 mapping, A-1 | Two problems. (a) A 429 is recognised only by `statusCode` inside the API **body**: for a JSON error, the SDK returns the parsed body as `error` and does not add the HTTP status, so a body without `statusCode` (or with it as a string) degrades `RATE_LIMITED` to `INTERNAL` without any warning. (b) A `retry-after` above 3 600 s falls back to 60 s instead of being capped. | A daily or monthly quota error (Resend free tier 100/day, Dev Context) can tell the user "try again shortly" (60 s) when the real wait is hours. A rate limit can also show as a generic failure. | (a) Also treat `error.name` in `{ "rate_limit_exceeded", "daily_quota_exceeded", "monthly_quota_exceeded" }` as rate-limited. (b) `Math.min(seconds, MAX_RETRY_AFTER_SECONDS)` for valid values above the cap. Update the `"999999"` case to expect 3600 and add a case with `name: "daily_quota_exceeded"` and no `statusCode`. |
| QLT-05 | Minor | `src/app/dev/outbox/page.tsx:34`; `e2e/nut-13-dev-outbox.spec.ts:165-190` | AC-5 "same response as an unknown URL" | Developer risk **#49**: a page-level `notFound()` is served as Next's client error shell (`<html id="__next_error__">`). An unknown URL gets a server-rendered not-found page. The AC-5 e2e therefore compares status, content type and the visible title, `h1` and body after hydration, not the raw HTML. | **Assessment:** the behaviour was already there before this PR (`/dev/components` behaves the same, and the issue shows a throwaway `notFound()` page does too), so this story did not cause it. Status, content type and visible result are identical. Sentinel rows never appear in the closed response. The difference only shows that the route is compiled into the build, which is the same in every environment and public in the source. It does not show whether this deployment's mailbox is open, so the "no existence leak" intent holds. The real cost is that a no-JavaScript visitor gets an empty 404 body on every gated page. | Accept for AC-5. **Master should record this interpretation at the story gate.** Keep #49 as a cross-cutting follow-up for the app-shell or error-page owner. One fix to evaluate there: decide closed `/dev/*` gates in `src/proxy.ts` with a rewrite to an unmatched path, so the response is byte-for-byte the unknown-URL 404. Once fixed, the AC-5 e2e should compare the raw HTML (without nonces). Cross-reference to reviewer-security for the leak judgement. |
| QLT-06 | Info | `src/server/email/resend-adapter.ts:121-130` | Design consistency | The `RATE_LIMITED` Result is built inline, while `INTERNAL` comes from `sendFailed()` in `email-sender.ts`. | All Email Results cannot be found in one place, and S2 may copy the inline shape. | Add `rateLimited(retryAfter: number): SendResult` next to `sendFailed()`. |
| QLT-07 | Info | `src/server/email/email-sender.ts:63` | Architecture §6, QA AC6-01 | `INTERNAL` Results have no `requestId`. That is expected, because the request-ID infrastructure does not exist yet (`proxy.ts` says "added by a later story"). | QA's AC6-01 wording ("with a `requestId`") cannot be met yet. | No change now. Re-verify when STORY-01.08 (logger and request ID) lands. Note it in the QA report. |
| QLT-08 | Info | tests overall | Test adequacy (praise) | The tests check behaviour rather than mocks: a transport × environment decision table at three levels (policy, factory, page), sentinel log checks, non-Error rejections, fake-timer timeout with timer cleanup, the strict-`<` millisecond boundary on real Postgres, the index plan, and a lazy-load retry after a failed `import("resend")`. Two NUT-11/14 expectations were changed because the requirements changed, and no assertion was weakened (diff checked). | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current**
```ts
const resendSchema = z.object({
  RESEND_API_KEY: z.string(),
  EMAIL_FROM: senderAddress, // refine(value.trim()), returns the untrimmed value
});
```
**Suggested**
```ts
const senderAddress = z.string().trim().max(MAX_MAILBOX_LENGTH).refine((value) => {
  const match = SENDER_PATTERN.exec(value);
  return z.email().safeParse(match?.[1] ?? match?.[2]).success;
});
const resendSchema = z.object({
  RESEND_API_KEY: z.string().trim().min(1),
  EMAIL_FROM: senderAddress,
});
```

### QLT-02
```ts
if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
  throw new AppError("VALIDATION", "The clock must be a valid date.");
}
```

### QLT-03
```ts
const controller = new AbortController();
const limit = deadline(SEND_TIMEOUT_MS, () => controller.abort());
// ...
sdk.emails.send({ from, to, subject, text }, { signal: controller.signal })
```

### QLT-04
```ts
const RATE_LIMIT_NAMES = new Set(["rate_limit_exceeded", "daily_quota_exceeded", "monthly_quota_exceeded"]);
const limited = outcome.status === HTTP_TOO_MANY_REQUESTS || RATE_LIMIT_NAMES.has(outcome.name ?? "");
// retryAfterSeconds: seconds >= 1 ? Math.min(seconds, MAX_RETRY_AFTER_SECONDS) : DEFAULT_RETRY_AFTER_SECONDS
```
</details>

## Notes checked and not raised
- **Concurrency.** The `loading ??=` promise is shared by concurrent first sends and reset after a failed load. `Promise.race` attaches handlers to the losing promise, so a late rejection after the timeout is not unhandled. The `finally` clears the timer.
- **Env typing.** `Env = Omit<Base, "EMAIL_TRANSPORT"> & EmailEnv` narrows the Resend settings to `resend` only. `createEmailSender` takes `Pick<Env, "APP_ENV"> & EmailEnv` (CI fix `a1ae841`), so nothing reads the raw `process.env`. The unreachable `throw` at `env-schema.ts` is a guard that keeps the types sound.
- **Separate gates.** `GALLERY_ENVS` (`/dev/components`) and `isMailboxOpen` (`/dev/outbox`) have no shared helper. The page comment says the difference is deliberate.
- **Migration.** Expand-only `CREATE TABLE` and `CREATE INDEX`. The timestamp `20261211180000` sorts after `20261204120000_enable_pg_trgm`. `TIMESTAMPTZ(3)` keeps the millisecond the boundary test needs. Rollback is a drop of the new table.
- **Linkify.** Only `http`/`https` with a non-empty host are linked. The rendered output is React nodes, never HTML. `trimTrailing` is quadratic only for a URL that ends in thousands of `)`. Bodies come from templates (S2), so this is not raised here; reviewer-performance can comment.

## Issues for other roles
- **master:** record the AC-5 interpretation in QLT-05 at the story gate.
- **qa-engineer:** QLT-02 matches your AC8-11. QLT-07 explains why `requestId` is missing in AC6-01.
- **reviewer-security:** the raw-HTML difference in QLT-05 and the `EMAIL_FROM` display-name rules (commas allowed; the value is owner-controlled).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-13/quality.md` (uncommitted, in `wt-nut13-dev`)
- Jira / GitHub updates: Jira NUT-13 hand-off comment. No GitHub post (`PR_REVIEW_STYLE = summary`).
- Open questions: none
- Risks raised: none new (QLT-05 is tracked in #49)
- Recommended next agent: orchestrator. Consolidate with the other three reviews and the QA result. With no Blocker, Critical or Major findings, the five Minor findings can go to the developer in one pass, or be deferred by master.
