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

---

# Round 2 — delta re-review

| Field | Value |
|-------|-------|
| Review round | 2 |
| Diff reviewed | `git diff 9b41457..4acb885` (25 files, +487 / −115) |
| Commit reviewed | `4acb885` (local worktree HEAD = PR #48 head). QA had uncommitted test edits in `tests/acceptance/nut-13/` while I worked; I did not review them. |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | Count (new in round 2) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Unit, one file at a time | `npx vitest run <file>` for `resend-adapter.test.ts`, `email-sender.test.ts`, `env.test.ts`, `email-policy.test.ts`, `linkify.test.ts` | 48, 37, 49, 8 and 33 passed, 0 failed |
| Integration on real Postgres | `npx vitest run tests/integration/email-outbox.test.ts` | 41 passed (16 s). Includes the DEF-015 cases for UTC, Asia/Kolkata and America/Los_Angeles, with `SHOW TIME ZONE` asserted |
| NUT-12 config test (B7) | `npx vitest run tests/config/nut-12-config.test.ts` | 26 passed |
| SDK contract | read `node_modules/resend/dist/index.mjs` 6.43.2 `post` / `fetchRequest` | `idempotencyKey` sets the `Idempotency-Key` header. `...options` passes `signal` to `fetch`. |
| DEF-015 root cause | read `node_modules/@prisma/adapter-pg` 7.10.1 `formatDateTime` | A `Date` is sent as UTC wall-clock text **without an offset** (`YYYY-MM-DD HH:MM:SS.mmm`), so `timestamptz` reads it in the session zone. This confirms QA's diagnosis. |
| Old vs new trim cost (scratch script, not repo code) | old quadratic `trimTrailing` on 9 × 2,048-character `)` candidates (≈18.5 k body, inside both new caps) | **808 ms** for one body. See QLT-R2-02. |
| Not run (brief) | build, e2e, full suite, coverage | CI and QA re-verification cover these |

## Prior findings
| ID | Round-1 severity | Status | Evidence |
|----|------------------|--------|----------|
| QLT-01 env trim | Minor | **Resolved** | `env-schema.ts:28` `.trim()` before `.max()` and the refine, which now checks the trimmed value. `:54` `RESEND_API_KEY: z.string().trim().min(1)`. `min(1)` cannot fail after the blank-is-missing filter at `:104-106`, so it is only a guard, and messages still name the variable, never the value. Tests: `env.test.ts:118-134` (space, tab, LF, CRLF padding on both values, which come back trimmed; trailing CR/LF on the sender). |
| QLT-02 invalid `now` | Minor | **Resolved** | `email-outbox.ts:79-88` `isoInstant` rejects a non-Date, an invalid Date, and a cutoff whose ISO text has no 4-digit year. It throws `AppError("VALIDATION")` before any query. Integration `:326-341`: NaN Date, string, `null` and `8.64e15` each give `VALIDATION`, and the row count stays at 1. |
| QLT-03 abort | Minor | **Resolved**, with a comment caveat (QLT-R2-01) | `resend-adapter.ts:124-149`: one `AbortController` per call, `abort()` in the deadline callback, timer cleared in `finally`. Tests `resend-adapter.test.ts:233-251`: the signal is not aborted at 9,999 ms, is aborted at 10,000 ms with `INTERNAL`, and is not aborted after a normal answer. The idempotency key (`:253-265`) goes into the options, not the payload. |
| QLT-04 429 detection and retry-after cap | Minor | **Resolved** | `resend-adapter.ts:39-43, 88-93`: `limited` = status 429 **or** a documented name. `statusCode` and `name` are read with type checks, so a string `"429"` or a numeric name cannot throw, and it maps to `INTERNAL` (tested). `:72` `Math.min(seconds, 3600)`. Tests `:142-185`: 3600, 3601 and 999999 all give 3600; each quota name without a status gives `RATE_LIMITED`; 429 with an unknown name gives `RATE_LIMITED`; 422 gives `INTERNAL`. |
| QLT-05 #49 | Minor (for master) | **Unchanged.** Still for master at the story gate, together with B12 below. | — |
| QLT-06 `rateLimited` helper | Info | **Resolved** | `email-sender.ts:93-98`, used at `resend-adapter.ts:165`. The inline shape and the adapter's `en.json` import are gone. |
| QLT-07 `requestId` | Info | Unchanged (STORY-01.08) | — |

## Focus checks requested by the orchestrator

**B11 / DEF-015: UTC cutoff under non-UTC sessions: correct.** The cutoff is `toISOString()` (always `Z`), bound as a parameter, and cast with `::timestamptz`. PostgreSQL resolves an explicit offset the same way in every session zone. Strict `<` and millisecond precision are kept, because the column is `timestamptz(3)` and the ISO text has milliseconds. The test changes the zone through the connection URL (`options=-c TimeZone=…`), proves it took effect with `SHOW TIME ZONE` on the repository's own client, and checks the ±1 ms boundary. It is a real regression test: QA's `it.fails` cases failed on the old code. Outbox writes are not affected, because `created_at` uses the database `DEFAULT now()`. Two notes on the chosen fix: it is local (QLT-R2-03), and it adds a raw `DELETE` in a repository, which `coding-standards.md:92` does not list as an allowed raw-SQL use (see "Issues for other roles").

**A3 body cap (20,000), consistent with the AC, and typed for callers: yes.** `email-sender.ts:43, 57-60` → `createEmailSender` runs `validateMessage` before any transport and before the preview copy. Callers get `fail("VALIDATION", Email.invalidMessage, { text: ["Email.fieldInvalid"] })`. That is a typed Result with the field name and never a throw. No row is written and the SDK is not called (integration `:95-100`, unit `email-sender.test.ts:66-69`, exact boundaries 20,000 and 20,001). The ACs do not state a size limit. AC-1 is about where the row goes, and Testing Notes only says "very long body", so the cap does not contradict any AC. It extends PO decision (4) (port validation). QA's AC1-05 "1 MB body" and AC3-04 "100,000" conditions must change to the new rule. QA has already flagged this. Small points are in QLT-R2-04.

**B7: NUT-12 config test not weakened.** The old check was `playwright.config.ts` contains the compose URL. The new checks are that `e2e/support/local-database.ts` contains the compose URL and that `playwright.config.ts` imports that module. The config uses the import for both `DATABASE_URL` fallbacks (`playwright.config.ts:35-36`), and no other `postgresql://` literal remains in the config or the e2e helpers (grep). The assertion is just as strong as before, and it now also covers `next-server.ts` and `outbox-db.ts`, which import the same constant. 26/26 passed.

**B12 / DEF-016: opinion for master.**
- **Same root cause as #49? Yes, in my judgement.** Both happen because the closed gate is decided **during page render**: `connection()`, then `notFound()` inside `page.tsx`, after Next has already chosen the route and its response pipeline. For an unknown URL, routing finds no match. So Next takes its "notFound thrown while rendering a matched route" path. For an HTML request that path gives the client error shell (#49). For an RSC request it gives a 200 flight payload with the not-found boundary (DEF-016). The developer's experiment supports this. A `proxy.ts` rewrite still answered 200 for RSC and added `x-middleware-rewrite`, so you cannot get the unknown-URL response from inside the matched route or through a rewrite. The fix has to stop the route from matching, or answer before the App Router renders. That is the same work as #49 and NUT-15 DEF-011 (#52). I have not run the RSC request myself; this rests on QA's measurements and the Dev Record.
- **Is deferring safe? Yes, under conditions.**
  1. QA measured that the RSC body holds no row, address or outbox text. Only the status differs, so the "no content leak" part of AC-5 holds.
  2. The gate is closed only on `local` and `ci`, which are not public. On `preview` the mailbox is open by design, and no production environment exists.
  3. What leaks is the route's existence. That is the same in every environment and visible in the source.
  - Conditions: (a) track it under #49/#52 with STORY-01.08 (C36), as master already ruled for DEF-011; (b) keep the two `test.fail()` markers, so the fix shows up automatically; (c) **fix it before any public environment where the gate is closed exists**, that is before a `production` `APP_ENV` is added. `MAILBOX_ENVS` would close the gate there, and the 200 RSC answer would then be visible on a public host. I recommend that master records (c) as the deferral condition.

## Findings (round 2)
| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-------|--------|---------------|----------------------|
| QLT-R2-01 | Minor | `src/server/email/resend-adapter.ts:115-117`; `src/server/email/email-sender.ts:11-15`; test comment `resend-adapter.test.ts:233` | The doc comment says that aborting at the deadline means "a message the caller was told failed is not delivered later". That is not guaranteed. An abort only stops the client from waiting. If Resend has already received the request body, it can still deliver. Only the idempotency key prevents the duplicate, and only when the caller sends one and retries with the same key inside the provider's key window. | S2 (verification/reset) may rely on the abort and leave out `idempotencyKey`. In that case a slow provider plus "Send the link again" can still send two emails and use up the 100/day free-tier quota, which is the scenario QLT-03 was about. | Reword it: "At the deadline the request is aborted so the socket is released; a request the provider already received may still be delivered, so callers that retry must pass the same `idempotencyKey`." Add to STORY-02.03 Dev Context (scrum-master/PO): pass a stable key per logical message, for example the token id. | Documentation only. For S2: a test that a retry of the same verification sends the same `idempotencyKey`. |
| QLT-R2-02 | Minor | `src/lib/linkify.test.ts:98-108` (and the A3 evidence in the Dev Record) | The three "finishes quickly on 50,000 trailing …" cases never reach `trimTrailing`. Each candidate is longer than `MAX_URL_LENGTH`, so `linkify.ts:55` skips it first. They test the length cap, not the linear trim. If someone reverts to the old quadratic `trimTrailing`, every linkify test still passes. | The linear trim still matters under both caps. The old version takes **≈0.8 s** for one 18.5 k body of nine 2,048-character `)` candidates (measured, see Checks run). At 100 rows per page that is a stalled `/dev/outbox` render: PRF-01 comes back without any test failing. | Add a case inside the caps: `const unit = "https://example.test/x" + ")".repeat(2_026); const text = Array(9).fill(unit).join(" ");` Assert `links(text)` equals nine times `"https://example.test/x"` and that `splitLinks` finishes in under ~100 ms. Correct the test comment so it says that the 50,000 cases cover the cap. | The case above. It fails on the quadratic version (~800 ms) and passes on the linear one. |
| QLT-R2-03 | Info | `src/server/repositories/email-outbox.ts:70-75` | DEF-015 is fixed for this one query. The root cause is in `@prisma/adapter-pg` 7.10.1, which sends every `Date` parameter without an offset, so it remains for every Prisma **write or filter** of a `Date` on a `timestamptz` column. S2 will add token `expires_at` and its comparisons. A non-UTC session would move every such instant by the zone offset. Session parameters cannot be set on Neon's pooled connection (`db.ts:15-20`), so the local raw-SQL fix was a sensible choice here. | Latent: every supported database runs in UTC today. The risk is that the next story repeats the bug through the query builder. | solution-architect: make "database sessions are UTC" an explicit invariant. Options: `ALTER DATABASE … SET timezone = 'UTC'` in the environment runbook or a migration, which works through PgBouncer because it is set on the server side; or an integration or health check that asserts `SHOW TIME ZONE` = `UTC` on the runtime client. Record it in architecture §5 and the coding standards. | An integration test that asserts `SHOW TIME ZONE` returns `UTC` through `getDb()`. |
| QLT-R2-04 | Info | `src/server/email/email-sender.ts:37-43, 57-60`; `src/messages/en.json:17`; `README.md:61-62`; `resend-adapter.ts:66-73` | (a) `.max(20_000)` counts UTF-16 code units, not characters, so an emoji counts as 2. The README and the comments say "characters". (b) `Email.invalidMessage` still says "address, subject or text". It now also covers an over-long body (which is "text", so acceptable) and an invalid `idempotencyKey`, which it does not name. (c) A `daily_quota_exceeded` without a `retry-after` header gets the 60 s default, so the user is told to retry soon when the quota resets in hours. | Cosmetic, or S2 wording only. Templates are about 2 k characters, and the key is set by code. | (a) Say "20,000 UTF-16 code units", or leave it as is and note it. (b) Optional wording change in S2. (c) S2 may map the quota names to `MAX_RETRY_AFTER_SECONDS` when no header is present. | — |
| QLT-R2-05 | Info (praise) | tests in the delta | The new tests are behavioural and on the boundaries: abort checked at 9,999 and 10,000 ms of fake time; idempotency key present or absent, and never in the payload; defensive type cases for `statusCode` and `name`; real-Postgres zone cases that prove the zone took effect; the 20,000/20,001 boundary at unit and integration level; an index-name check against `pg_indexes`; the `production` allow-list case for the gate. No assertion was weakened. The round-1 `"999999"` fallback case moved to the cap table, which is the intended behaviour change. | — | — | — |

## Issues for other roles
- **master:** decide B12/DEF-016 together with QLT-05/#49 and NUT-15 DEF-011/#52 (opinion and conditions above). The deferral condition I recommend: fix it before any public environment where the gate is closed.
- **reviewer-standards:** the raw `DELETE` at `email-outbox.ts:73-75` is outside the raw-SQL uses that `coding-standards.md:92` allows. It is parameterised (`Prisma.sql`, no `Prisma.raw`) and needed for correctness (DEF-015). I suggest you record it as an exception in the decision log, or extend the rule ("(d) instants that must not depend on the session time zone"), and not revert it.
- **solution-architect:** QLT-R2-03 (database sessions must be UTC, before S2 adds `expires_at`).
- **scrum-master / product-owner:** STORY-02.03 Dev Context should require a stable `idempotencyKey` per logical message (QLT-R2-01) and note the 20,000 body cap.
- **qa-engineer:** update AC1-05 and AC3-04 to the 20,000 cap, AC7-03 to "trimmed", and O-4 and O-8 to the new behaviour, and remove the two DEF-015 `it.fails` markers. QLT-R2-02 is a test gap you could also close from the QA suite.

## Hand-off (round 2)
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-13/quality.md` (Round 2 section appended, uncommitted, in `wt-nut13-dev`)
- Jira / GitHub updates: Jira NUT-13 hand-off comment. No GitHub post (`PR_REVIEW_STYLE = summary`; also, the GitHub API rate limit was exhausted during this run).
- Open questions: none
- Risks raised: QLT-R2-03 (latent session-zone dependence of Prisma `Date` parameters), for solution-architect
- Recommended next agent: orchestrator. Quality has no Blocker, Critical or Major findings. The two Minor findings are cheap and can go in the next pass or be accepted. Master is needed for B12/DEF-016 together with #49.

---

# Round 3 addendum — confirmation

| Field | Value |
|-------|-------|
| Diff reviewed | `git diff 4acb885..25fcf09` (1 commit, 4 files, +28 / −7: comments, README and one test; no production logic changed) |
| Commit reviewed | `25fcf09` (worktree HEAD) |
| **Verdict** | **APPROVE WITH COMMENTS**: 0 Blocker, 0 Critical, 0 Major, 0 Minor open; 1 new Info |

| Prior | Status | Evidence |
|-------|--------|----------|
| QLT-R2-01 (comment says the abort prevents late delivery) | **Resolved** | `resend-adapter.ts:115-120` now says the abort frees the connection, cannot recall a request the provider already received, and that a retry may send twice without an `idempotencyKey`. `email-sender.ts:11-18` says the key is "the only protection against a duplicate". |
| QLT-R2-02 (no test guards the linear trim) | **Resolved** | `linkify.test.ts:110-123`. The candidate is `https://example.test/x` + 2,000 `)` = 2,022 characters, under `MAX_URL_LENGTH` (2,048) and the body cap, so `trimTrailing` runs. The test also asserts the exact segments. **Against the old quadratic trim** (scratch replay of the old code on the same input, 3 processes × 8 runs): 101–194 ms per call, cold run 144–194 ms. That is 2–4× above the 50 ms bound, so the test fails on the old code. The new code passed 3 of 3 runs of the file (34/34 each). |
| SEC-08 wording (key is opaque and non-secret) | **Right** | `email-sender.ts:15-17` and `README.md:62-64` say the key must be an opaque, non-secret id such as `verify/<token row id>`, never the token value, an email address or other personal data, because the provider stores it. The example fits the key's validation rules (visible ASCII with `/`, at most 256 characters). SEC-09 is reviewer-security's call. |

| ID | Severity | File:line | Note |
|----|----------|-----------|------|
| QLT-R3-01 | Info | `src/lib/linkify.test.ts:114`; `src/server/email/email-sender.ts:12-13`; `README.md:62` | (a) The timing margin is only about 2× on this machine, so on a much faster runner the old trim could slip under 50 ms. The correctness assertions hold for both versions, so time is the only signal. If that ever matters, put several such URLs in one body: nine candidates took about 800 ms on the old code in round 2. (b) "a retry after a timeout cannot send twice" holds only when the retry reuses the same key inside the provider's key window. Worth one word in S2. (c) README line 62 is longer than the lines around it; a cosmetic wrap. No action needed for the gate. |

Checks: `npx vitest run src/lib/linkify.test.ts` 3 times: 34/34 each. `npx vitest run src/server/email/resend-adapter.test.ts src/server/email/email-sender.test.ts`: 85/85. No build, no e2e.
