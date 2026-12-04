# Test Cases: NUT-13 / STORY-01.03 Email transport config (outbox, Resend adapter, `/dev/outbox`)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (design only, no code; written while NUT-12 is in development) |
| Story | NUT-13, branch `feat/NUT-13-email-transport`, ACs AC-1..AC-8 (Jira is the source of the ACs; AC-5 amended by the product-owner 2026-12-03), blocked by NUT-12 (database, integration harness) and NUT-14 (base components) |
| Based on | architecture.md §4 C14, §5.1/5.2 (`email_outbox`), §6 (Result, error codes), §7 NFR-16, §8 (privacy B3), §9.5 (preview, action 4), §10 (`dev/outbox`), §13 (test data rules); PRD NFR-04, NFR-16, NFR-20; coding-standards §3, §4, §5, §10 SQL; decision D-016 |
| Builds on | `docs/07-qa/NUT-12-test-cases.md` (harness safety X-01, seed-data scan AC7, drift check AC2, line endings AC1-10) and `docs/07-qa/NUT-11-test-cases.md` (env validation, boot failure spec pattern `e2e/env-fail-fast.spec.ts`, security headers, a11y basics) |
| Next step | Automate and execute in the review wave once the story is In Review and NUT-12 and NUT-14 are merged; results go to `docs/07-qa/NUT-13-test-report.md` |

## 1. Approach

- **Levels:** U = Vitest unit, no DB, Resend SDK **stubbed** (`vi.mock`); I = Vitest integration against real Postgres 17
  through the NUT-12 harness (`tests/integration/setup.ts`, own database `nutrelia_qa_<random>`, refuses non-local hosts);
  E = Playwright against `next build && next start`, with extra server processes spawned by the spec for each
  `EMAIL_TRANSPORT` x `APP_ENV` combination (same pattern as `e2e/env-fail-fast.spec.ts`, no shell, env only);
  AX = axe on the page (needs `@axe-core/playwright`, see OQ-9); S = scripted check in a scratch clone under the
  scratchpad; H = a check only Santhosh can do on the hosted preview (section 12). QA's acceptance files live in
  `tests/acceptance/nut-13/*.test.ts` and `e2e/nut-13-ac<n>-*.spec.ts`, named with the AC ID. The developer's own specs
  are never edited.
- **API shape:** the code does not exist yet. Cases use the names in the story (`EmailSender.send({ to, subject, text })`,
  `deleteOutboxOlderThan(days)`, `EMAIL_TRANSPORT`, `APP_ENV`, `RESEND_API_KEY`, `EMAIL_FROM`, table `email_outbox`).
  Wiring (factory name, how the stub is injected) is adapted when the code lands; the conditions do not change.
- **No live provider (non-negotiable):** H3 (Resend account and key) is not done (D-016), and the story gate does not
  need it. QA never calls the real Resend API, never uses the Resend connector present on this machine, never sends to a
  real inbox. Every `resend` case uses a stub of the SDK. Placeholders are obviously fake (`FAKE_KEY_NOT_REAL_0000`,
  `Nutrelia <noreply@example.test>`), built so they never look like a provider key (no provider prefix, see AC7-05).
- **Preview reality:** until H3, the preview runs `EMAIL_TRANSPORT=outbox` with `APP_ENV=preview` and `/dev/outbox` is the
  only mailbox (D-016, §9.5 action 4). No S1 code path sends mail (registration is S2), so on the preview the page is
  empty; non-empty behaviour is proven locally and in CI with rows inserted by a test helper.
- **Decision table (drives AC-1, AC-3, AC-4, AC-5).** Every combination is tested once in I and once in E:

  | # | `EMAIL_TRANSPORT` | `APP_ENV` | Resend SDK calls per send | Outbox rows per send | `/dev/outbox` |
  |---|-------------------|-----------|---------------------------|----------------------|---------------|
  | D1 | outbox | local | 0 | 1 | 200 |
  | D2 | outbox | ci | 0 | 1 | 200 |
  | D3 | outbox | preview | 0 | **1 (not 2)** | 200 |
  | D4 | resend | local | 1 | 0 | **404** |
  | D5 | resend | ci | 1 | 0 | **404** |
  | D6 | resend | preview | 1 | **1** | 200 |
  | D7 | any | unset, empty, `production`, `Preview`, ` preview`, `staging` | app does not boot (AC-5 second half) | n/a | n/a |

- **Database safety:** same rules as NUT-12 section 1 (never the `accucut-demo-db` container, never a Neon URL,
  destructive cases only in scratch databases). The outbox is destructive-test friendly: tests truncate **only** their own
  database.
- **Priority (impact x likelihood):** P1 = AC-5 (gate, no leak, no row in resend mode), AC-6 (no PII in logs, never
  throws, no false success), AC-3 (exactly one copy), `/dev/outbox` XSS and link handling (AC-4), AC-8 over-deletion,
  AC-7 boot refusal. P2 = AC-1, AC-2, AC-4 content and ordering, a11y. P3 = exploratory.
- **Vacuity watch:** the page is empty on the preview and the sender has no caller in S1, so "no row written" and "404"
  pass trivially unless the test can fail. Each negative case therefore has a positive twin in the same run (same helper,
  gate open, row appears) and the decision table is run as one parameterised test so a row cannot be silently dropped.

## 2. What needs which environment

| Check | Local Docker Postgres 17 | CI service container | Hosted preview (Santhosh) |
|-------|--------------------------|----------------------|---------------------------|
| AC-1..AC-8 automated cases | yes | yes (the gate) | no |
| Resend adapter | stub only | stub only | not before H3 (S2) |
| Gate and page behaviour on `next start` | yes | yes (`e2e` job, default env `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`) | yes, one look (section 12) |
| Boot refusal (`next start` exit code) | yes | yes | no (a refusal would just fail the build log) |
| Server time zone behaviour | `TZ` env on the spawned server | same | Vercel runs UTC |

## 3. AC-1 Outbox transport writes one row and nothing leaves (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | D1: `send({ to: "ana@example.test", subject: "Verify your email", text: "Open https://example.test/verify?t=1" })` returns ok; exactly one `email_outbox` row with `to_address`, `subject`, `body_text` equal to the inputs byte for byte, `created_at` within 5 s of DB `now()`, timezone aware | I | Row assertion |
| AC1-02 | **Nothing leaves the app:** with `EMAIL_TRANSPORT=outbox` the Resend SDK constructor and `emails.send` are never called (module mock), `RESEND_API_KEY` is never read, and global `fetch`, `node:http` and `node:https` request functions are not called during `send` (spies) | U + I | Spy counts all 0 |
| AC1-03 | Table and migration: `email_outbox` exists with `to_address`, `subject`, `body_text` text NOT NULL, `created_at` timestamptz NOT NULL default `now()`, a primary key, and an index usable for `ORDER BY created_at DESC`; Prisma model `EmailOutbox` with `@@map("email_outbox")`; **new** migration folder after `..._enable_pg_trgm` (the existing one is byte-identical: `git diff` on it is empty); SQL is `CREATE TABLE` and `CREATE INDEX` only (expand-only: no `DROP`, no `ALTER` of existing objects); `prisma migrate diff --exit-code` exits 0 (NUT-12 drift step) | I + S | `information_schema`, `pg_indexes`, git diff, exit code |
| AC1-04 | Upgrade path: on a database that already has the NUT-12 migration, `migrate deploy` applies only the new one; on an empty database both apply in order; a second run is "No pending migrations" | I + S | `_prisma_migrations` rows |
| AC1-05 | Values stored as given: mixed case address `Ana.K+1@Example.test`, unicode and emoji subject, `\r\n` line breaks and leading/trailing spaces in the body, 1 MB body (length equal after read back). Record whether the address is trimmed or lower-cased (not specified; observation) | I | Read-back equality |
| AC1-06 | Hostile characters are data: subject and body containing `'; DROP TABLE email_outbox; --`, `$1`, `%`, backslashes: stored literally, table intact. `$queryRawUnsafe` and `$executeRawUnsafe` appear nowhere in `src/`, `prisma/`, `scripts/`, `tests/` (coding-standards §10) | I + U | Row text, grep |
| AC1-07 | **NUL byte** (`\u0000`) in subject or body: Postgres rejects it; `send` returns an error Result (does not throw), no partial row, nothing logged from the input (see AC6-06) | I | Result, row count 0 |
| AC1-08 | Port-level validation (Zod, coding-standards §4 boundaries): `to` of `abc`, `a@b`, `a@@b.test`, `a b@example.test`, `a@example.test, c@example.test` (list), `"X" <a@example.test>`, empty, whitespace only; subject empty or whitespace only or longer than the documented cap; text empty: each returns `VALIDATION` error Result (or the documented rule for empty text), writes **no row**, calls **no SDK**. CR/LF or other control characters in `to` or `subject` (header-injection shape `a@example.test\r\nBcc: x@example.test`) are rejected | U | Table of inputs and results |
| AC1-09 | Concurrency: 50 parallel `send` calls give exactly 50 rows, none lost or duplicated; peak app connections <= the pool maximum (`pg_stat_activity`) | I | Counts |
| AC1-10 | Outbox transport with the DB unreachable (valid URL, closed port): `send` returns an error Result within a bounded time (assumption <= 5 s), never throws, logs a code only; the process stays alive | I | Result, duration |
| AC1-11 | Adapter selection (unit note from the story): factory returns the outbox adapter for `outbox`, the Resend adapter for `resend`; importing `src/server/email` does not read env, open a connection or construct the SDK at import time; the Resend SDK is loaded only when needed (dynamic import) so outbox mode never pulls it | U | Assertions |
| AC1-12 | Layering and server-only: every file in `src/server/email` and `src/server/repositories/email-outbox.ts` starts with `import "server-only"`; importing them from a client component fails lint or build (NUT-11 layering zones); `npm run lint` passes with no new `eslint-disable` | S | Lint output, grep |

## 4. AC-2 Resend adapter with a stubbed SDK (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | D4: SDK constructed once with `RESEND_API_KEY`; `emails.send` called exactly once with a payload whose keys are exactly `from`, `to`, `subject`, `text` (no `html`, `cc`, `bcc`, `reply_to`, `headers`, `tags`, `attachments`); `to` equals the argument; the API key is **not** in the payload; stub success `{ data: { id: "stub-id-1" }, error: null }` returns ok (a `Result` with `ok: true`, shape from `src/lib/result.ts`) | U | Recorded call, result |
| AC2-02 | `from` equals `EMAIL_FROM` verbatim, both for `Nutrelia <noreply@example.test>` and a bare address; not hard-coded | U | Two assertions |
| AC2-03 | Resend test recipients pass validation: `delivered+tester1@resend.dev`, `delivered@resend.dev`, `bounced@resend.dev` (story, A-ARCH-08) | U | Pass |
| AC2-04 | Resend mode writes no outbox row off preview (cross-reference AC5-03) and does not touch the database at all in D4 and D5 (repository spy count 0) | U + I | Spy count |
| AC2-05 | The SDK client is created once per process, not per call (spy on constructor over 10 sends); the key is never part of the returned Result | U | Constructor count |
| AC2-06 | Dependency hygiene: `resend` is 6.x, exact version in `dependencies` (not dev), imported only from `resend-adapter.ts`; no other new top-level package besides `resend` (architecture §11 lists it, approved); `npm audit --audit-level=high` clean; licence MIT | S + CI | `npm ls --depth=0`, audit output, lockfile diff |
| AC2-07 | No live call exists: no test, fixture or workflow supplies a real-looking key; `git grep` for key-shaped strings (provider prefix plus 20 or more characters) is empty; CI `e2e` job has no Resend variable; Gitleaks green | S + CI | Grep, job env |
| AC2-08 | Client bundle: after `next build`, `.next/static` contains no `resend`, `api.resend.com` or `RESEND_API_KEY` strings (server-only code stays server-only) | S | Grep |

## 5. AC-3 Preview copy, exactly one per message (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | Parameterised over D1..D6 (section 1): SDK calls and outbox rows per `send` match the table exactly; one test body, one row per decision | U + I | Counts per row of the table |
| AC3-02 | **No duplicate** in D3 (`preview` + `outbox`): two writers (the outbox transport and the preview copy) must not both write; assert row count 1 after one send, and 1 after one send under 50 parallel callers with distinct messages (50 rows) | I | Counts |
| AC3-03 | Distinct messages are not collapsed: the same message sent twice in D3 gives 2 rows, in D6 gives 2 SDK calls and 2 rows (dedupe is per message, not per content; no unique constraint on content) | I | Counts |
| AC3-04 | The preview copy is identical to the message (to, subject, body unchanged, not redacted or truncated) so a tester can open the link; its `created_at` is the send time | I | Row equals input |
| AC3-05 | D6 with the provider failing (stub returns an error): `send` returns the error Result (AC-6) and the outbox copy is still written, so a tester can still open the link. ASSUMPTION, see OQ-2 | I | Result, row |
| AC3-06 | D6 with the outbox write failing (DB unreachable) and the provider succeeding: the email has left, so the Result is ok and the copy failure is logged by code only; the call does not hang. ASSUMPTION, see OQ-2 | I | Result, log capture |
| AC3-07 | A retry after a failure ("Send the link again") is a new message: D6 fail then success gives 2 rows and 2 SDK calls; no internal automatic retry inside one `send` (SDK call count 1 per failing send) | U + I | Counts |
| AC3-08 | The copy rule reads the validated env (`getEnv()`), not raw `process.env`, and cannot be switched on by request data or by anything but `APP_ENV=preview` (in D4/D5 changing `NODE_ENV`, `VERCEL_ENV=preview`, `CI` has no effect) | U | Assertions |

## 6. AC-4 `/dev/outbox` page (P1 for XSS and links, P2 otherwise)

Data comes from a test helper that inserts rows directly (synthetic `example.test` addresses, explicit `created_at`
values, never sleeping). The page is reached on the gate-open servers D1, D2, D3 and D6.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | **Empty state:** zero rows: HTTP 200, text "No messages yet" (string from `en.json`), one `h1`, one `main` landmark, no table of empty rows, no error | E | Text, status |
| AC4-02 | **Newest first:** rows inserted in shuffled order with `created_at` T1 < T2 < T3 appear T3, T2, T1. Rows with an identical `created_at` appear in a stable, deterministic order across two loads (tie-break, for example by id) | E + I | Row order |
| AC4-03 | Each row shows to, subject, created time and body text; headers come from `en.json`; created time is a `<time datetime>` element in the UX §8 style ("18 Nov 2026" plus time); value within one minute of `created_at` | E | DOM assertions |
| AC4-04 | **Links:** a body containing `https://example.test/verify?token=SENTINEL_TOKEN&x=1` renders an `<a>` with that exact `href`, `rel` containing `noopener` and `noreferrer`, reachable by Tab, visible focus ring. Several links in one body; trailing punctuation `(https://example.test/a).` excluded from the `href`; `http://` linked; the link text is readable (the URL) | E | Attribute assertions |
| AC4-05 | **Schemes that must not become links:** `javascript:alert(1)`, `JaVaScRiPt:alert(1)`, `data:text/html,x`, `vbscript:x`, `file:///etc/passwd`, `ftp://example.test/x`, `//example.test/x`. Record `mailto:` and `www.example.test` (ASSUMPTION: only `http(s)` is linked, OQ-6). No `<a>` with a forbidden scheme exists | E | DOM query count 0 |
| AC4-06 | **XSS (body, subject, to_address):** `<script>window.__xss=1</script>`, `<img src=x onerror="window.__xss=1">`, `<svg onload="window.__xss=1">`, `"><b>x</b>`. All appear as visible text; `window.__xss` is undefined; no dialog; no `script`, `img`, `svg`, `b` element created inside the list; raw HTML contains the escaped form; `dangerouslySetInnerHTML` appears nowhere (`react/no-danger` already an error) | E + U | DOM, grep |
| AC4-07 | Attribute breakout via URL: `https://example.test/"onmouseover="window.__xss=1` and `https://example.test/'><script>`: the anchor (if one is made) has only `href`, `rel` (and style classes), no `on*` attribute, and no extra element | E | Attribute list |
| AC4-08 | Long content: a 5,000 character URL, a 100,000 character word with no spaces, a 254 character address, a 1 MB body: no horizontal scroll of the page at 360 px (`documentElement.scrollWidth <= clientWidth`; long tokens wrap or scroll inside their own wrapper), page responds, text is not clipped without a way to read it | E | Metrics |
| AC4-09 | Whitespace: line breaks in the body are shown as line breaks (a multi-line verification mail stays readable); `\r\n` handled; leading spaces kept | E | Rendered text lines |
| AC4-10 | **10,000 rows** (`generate_series`): newest at top, page returns within 1.5 s on a warm local build (ASSUMPTION, record p95 over 10 loads), the number of rendered rows is capped (ASSUMPTION <= 100, OQ-3) and the cap is stated on the page. The list query has an index on `created_at`: `EXPLAIN` with `enable_seqscan=off` uses it and shows no `Sort` node | I + E | Timing, plan |
| AC4-11 | Gate open under D1, D2, D3, D6 (decision table); the same page text in each | E | Four green runs |
| AC4-12 | **Dynamic, not frozen at build:** build with an empty table, start, insert a row, reload: row appears; response `Cache-Control` is not publicly cacheable; HTML is not prerendered (no `.next/server/app/dev/outbox.html`) | E + S | Two responses, file absence |
| AC4-13 | DB unreachable while the gate is open: generic error (HTTP 500 or the app error page), no connection string, host, `P1001`, stack or driver text in the body, within 5 s | E | Body grep |
| AC4-14 | **Time zone:** server started with `TZ=UTC` and with `TZ=Asia/Kolkata`: the displayed time is the same instant (either identical text or the zone is stated); no `Invalid Date`; no hydration warning | E | Two renders |
| AC4-15 | Strings (NFR-10): `npm run lint` passes with `i18next/no-literal-string` on the page; every visible label equals an `en.json` value (change one value in the scratch clone and the page follows) | S | Lint, scratch diff |
| AC4-16 | Built from NUT-14 components (Card, Alert, and a table or list): tokens only, no hex (NUT-14 AC-6 check passes), no new literal colours. Table is semantic: `<table>` with `<caption>`, `<th scope="col">` (or, if the developer chooses a list, a list with accessible names); see OQ-5 (Table is not in NUT-14's component list) | U + E | DOM structure |
| AC4-17 | Console and network: no console error or warning, no CSP violation (`securitypolicyviolation`), no request to any origin but the app's own; NUT-11 security headers present on the page; no `x-nonce` response header | E | Event log, header dump |
| AC4-18 | Layering note: the page reads data through the repository (the story lists no service); `npm run lint` layering zones pass. Observation for reviewer-standards if the layering rule had to be loosened | S | Config diff |

## 7. AC-5 Gate closed: 404, no leak, no row (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | D4 and D5: `GET /dev/outbox` returns **404**, and the response is indistinguishable from an unknown URL (`/qa-no-such-page`): same status, same `Content-Type`, same visible title, `h1` and body text after removing nonces; **no redirect**; no custom header such as `x-outbox`; the 404 renders the normal not-found page | E | Side-by-side comparison |
| AC5-02 | Variants stay 404 when closed: `/dev/outbox/`, `/dev/outbox/x`, `/dev/outbox?x=1`, `/dev/outbox.json`, `/DEV/OUTBOX`, `/dev//outbox`, and the RSC form (`GET /dev/outbox` with header `RSC: 1`, and `?_rsc=abc`); `HEAD`, `OPTIONS`; `POST` with a `Next-Action` header. None returns 200, none contains a row | E | Status table |
| AC5-03 | **No outbox row in resend mode off preview:** D4 and D5: after a successful send the row count is unchanged; after a failing send (provider error) it is also unchanged; the repository is not called (spy); a DB outage does not affect the send. Positive twin: D6 in the same run writes one row | I | Counts, spy |
| AC5-04 | **Existing data stays hidden:** with rows present in the database (inserted by the helper with sentinel strings `SENTINEL_ROW_ADDR`, `SENTINEL_ROW_BODY`) and D4/D5 running, neither the 404 HTML, the RSC payload, `/` nor `/_next` assets contain a sentinel | E | Grep |
| AC5-05 | **Gate check precedes the database:** D4/D5 with `DATABASE_URL` unreachable still return 404 immediately (not 500, no query attempted) | E | Status, timing |
| AC5-06 | **Request data cannot open the gate:** D5 with `?env=preview`, headers `x-app-env: preview`, `x-forwarded-host: preview.example.test`, `x-vercel-env: preview`, cookie `APP_ENV=preview`: still 404 | E | Status table |
| AC5-07 | **Second half of AC-5, boot refusal (D7):** `parseEnv` unit table: `EMAIL_TRANSPORT=resend` (with key and from set) and `APP_ENV` unset, empty, whitespace, `production`, `prod`, `staging`, `Preview`, `PREVIEW`, ` preview`, `preview ` all throw `EnvValidationError` naming `APP_ENV`, the message holds no value and no other variable's value (sentinels in `RESEND_API_KEY`, `DATABASE_URL`). One real `next start` for `unset` and `production`: exit code 1 within 30 s, stderr names `APP_ENV` and prints no sentinel | U + E | Table, exit code |
| AC5-08 | Same refusal for `EMAIL_TRANSPORT=outbox` with an invalid `APP_ENV` (APP_ENV is required whatever the transport; NUT-11 behaviour, regression) and for an invalid `EMAIL_TRANSPORT` (`smtp`, `Outbox`, empty): names `EMAIL_TRANSPORT` | U | Table |
| AC5-09 | AC wording check (OQ-1): the AC text mixes "`APP_ENV` unset" with "returns 404". With `APP_ENV` unset the app cannot boot, so a 404 cannot be observed. QA verifies the two halves separately (valid but not `preview`: 404 and no row, AC5-01..06; invalid: no boot, AC5-07) | none | Note in report |
| AC5-10 | Not discoverable: no link to `/dev/outbox` in any page, nav or sitemap; no `robots.txt` entry advertising it. Suggestion to reviewer-security: `noindex` metadata on the page (preview is behind Vercel Authentication, so this is hygiene) | S | Grep, observation |
| AC5-11 | Future-story guard (note for NUT-17/18): when `proxy.ts` gets the auth redirect, `/dev/outbox` must keep its 404 when closed and stay public when open on the preview (it is unauthenticated by design, PO note on NUT-13). QA re-runs AC5-01 and AC4-11 in those stories | none | Regression note |

## 8. AC-6 Failure handling: typed Result, never throws, no PII in logs (negative, P1)

Stub the SDK per case. Capture **everything** that could be a log: `console.*`, `process.stdout.write`,
`process.stderr.write`, and any logger module present. Sentinels: address `sentinel.addr@example.test`, subject
`SENTINEL_SUBJECT_91c2`, body `SENTINEL_BODY_5d7e https://example.test/verify?token=SENTINEL_TOKEN_0b13`, key
`FAKE_KEY_SENTINEL_a4f8`. Each stubbed error message and each thrown error (message, `cause`, `stack`) **contains** the
address, the subject and the key, which is how real providers and HTTP libraries behave.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | **No false success:** the Resend SDK does not throw for API errors, it returns `{ data: null, error: { name, message, statusCode } }`. Stub that with 401 (`invalid_api_key`), 403 (sender or recipient restriction, expected with the shared test sender), 422 (`validation_error`), 429 (`rate_limit_exceeded` and the free-tier daily quota), 500, 502, 503: each gives `ok: false`, a code from `ERROR_CODES` (`src/lib/errors.ts`), a display `message` that is safe (from `en.json`, not the provider's text). An adapter that only wraps `try/catch` would report ok and fail this case | U | Table of results |
| AC6-02 | **Thrown and rejected:** SDK throws synchronously, rejects with `Error("ECONNRESET")`, `TypeError("fetch failed")`, a string, `undefined`, a plain object carrying a `request` with an Authorization header: `send` always resolves to `ok: false`; it never rejects or throws; no `unhandledRejection` is raised during the whole run | U | Resolves, unhandled count 0 |
| AC6-03 | **Timeout:** stub never settles. With fake timers, `send` returns `ok: false` by the timeout budget (ASSUMPTION <= 10 s, the developer sets it, OQ-4; NFR-16 expects about 0.3 s normally); no timer is left running; a late resolution or rejection of the stub after the timeout produces no second result, no unhandled rejection and no second log line | U | Timer count, log count |
| AC6-04 | Malformed SDK results: `{ data: null, error: null }`, `undefined`, `{}`, `{ data: {} }`: treated as failure (ASSUMPTION: success needs `error` null and a `data` object). Record what the developer chose | U | Table |
| AC6-05 | **Log content, positive:** on every failure above exactly the documented minimum is logged: an error code and a static message (the story: until STORY-01.08, "log only a code and a static message"); at least one log entry exists (so the next case is not vacuous) | U | Captured entries |
| AC6-06 | **Log content, negative:** across all captured output and a `JSON.stringify` of every logged argument: none of the address (or its local part or domain), subject, body text, URL or token in the body, API key, `EMAIL_FROM`, the provider's raw message, `cause`, or stack text. Same for the outbox transport failures (AC1-07, AC1-10) and the preview-copy failure (AC3-06) | U + I | Grep over capture |
| AC6-07 | Success path logs nothing sensitive: no address, subject, body or key in any output, in D1..D6 | U + I | Grep |
| AC6-08 | **Result content:** `JSON.stringify(result)` of every failure holds none of the sentinels; the Result is serialisable (it is returned from Server Actions in S2); `requestId`, `retryAfter` (when 429 maps to `RATE_LIMITED`) are the only extras | U | Serialised text |
| AC6-09 | **Caller can retry:** sequence fail, fail, success from the stub gives `false, false, true`; no sticky failure state, no latch, no module-level flag; concurrent sends do not interfere. (The 60 s resend cooldown is S2's rule, not tested here) | U | Result sequence |
| AC6-10 | Defensive: adapter built with a missing key at runtime (cannot happen after boot validation) returns `ok: false` with `INTERNAL` rather than throwing at call time | U | Result |
| AC6-11 | Observation: a provider that accepted the mail but lost the response makes a retry send twice; the SDK supports an idempotency key. Suggest to the developer/architect for S2; not a requirement here | none | Note |
| AC6-12 | Observation: when STORY-01.08 delivers the redacting logger, AC6-05..07 are re-run against it (allow-list), and Sentry (STORY-13.x) must not receive the provider error text | none | Re-test note |

## 9. AC-7 Boot validation by transport (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | `resend` with `RESEND_API_KEY` and `EMAIL_FROM` set: `parseEnv` succeeds and returns both values | U | Pass |
| AC7-02 | `resend` with `RESEND_API_KEY` missing: `EnvValidationError`, `variables` is `["RESEND_API_KEY"]`, message contains `RESEND_API_KEY` and "missing"; with `EMAIL_FROM` missing: names `EMAIL_FROM`; both missing: both named, one error, deterministic order | U | Named assertions |
| AC7-03 | Empty string (copied but unfilled `.env.example` line) counts as missing, as already done for other variables; **whitespace only** (`"   "`) is also rejected (error guessing: a key of spaces would only fail at send time); a rejected whitespace value is reported as invalid or missing, never echoed | U | Table |
| AC7-04 | `outbox` with both variables missing: boots; `outbox` with both present: boots; with `outbox` a malformed `EMAIL_FROM` does not block boot (ASSUMPTION: values ignored when not needed; record the developer's choice) | U | Table |
| AC7-05 | **Placeholder contract:** `RESEND_API_KEY` validation must not require a provider-specific prefix or pattern, because the project forbids real-provider key prefixes in any test or fixture; `FAKE_KEY_NOT_REAL_0000` must pass. If the developer adds a prefix check, QA raises the conflict to the product-owner and tests with a runtime-built value only after approval | U | Pass with placeholder |
| AC7-06 | `EMAIL_FROM` shape (ASSUMPTION, observation if not validated): `Nutrelia <noreply@example.test>` and `noreply@example.test` pass; `Nutrelia`, `<>`, and a value with CR/LF (header injection into From) are rejected; length above 320 rejected | U | Table |
| AC7-07 | **No leak:** each invalid case above with sentinels in every variable: the message, `variables`, `stack` and `cause` of the error hold no sentinel; only names and missing/invalid flags | U | Grep |
| AC7-08 | Real boot: `next start` with `EMAIL_TRANSPORT=resend`, `APP_ENV=ci`, `RESEND_API_KEY` unset: exit code 1 within 30 s, stderr names `RESEND_API_KEY`, no sentinel from `DATABASE_URL`; with only `EMAIL_FROM` missing names `EMAIL_FROM`; with `outbox` and neither set: serves `/` | E | Exit code, stderr |
| AC7-09 | `.env.example` (names only, NUT-11 AC6-10 still holds): contains `RESEND_API_KEY` and `EMAIL_FROM`; key set equals the env schema keys (no drift); values empty or obviously fake; documents `EMAIL_TRANSPORT=outbox` as the local default; no key-shaped value | U | Parsed file |
| AC7-10 | Server-only: `RESEND_API_KEY` and `EMAIL_FROM` are not `NEXT_PUBLIC_*`, and a sentinel set for them at build and run time does not appear in any file under `.next/static` | S | Grep |
| AC7-11 | Regression: the NUT-11 env tests and `e2e/env-fail-fast.spec.ts` pass without edits that weaken them; the only unavoidable change is test environment fixtures (database URLs added by NUT-12). Preview of the human mistake that matters: Santhosh sets `EMAIL_TRANSPORT=resend` (H3, before S2) but forgets `EMAIL_FROM`: the build log names it (AC7-02) | U + S | Diff of test files |

## 10. AC-8 `deleteOutboxOlderThan(days)` retention (P1 for over-deletion)

Timestamps are moved, never slept (architecture §13). Rows are inserted with `created_at = now() - interval '...'`
computed by the database. Ages used: 8 days, 7 days + 1 minute, 7 days - 1 minute, 6 days, now, now + 1 hour (clock skew).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | `deleteOutboxOlderThan(7)` removes the 8 days and 7 days + 1 minute rows and keeps the 7 days - 1 minute, 6 days, now and future rows; the return value (if the function returns a count) is 2 | I | Surviving ids |
| AC8-02 | **Exactly 7 days (story Testing Notes):** semantics are "strictly older than `now() - days`". A row at exactly the cutoff instant is kept, which is only deterministic with an injectable clock or a `now` parameter. If neither exists the exact case is not testable (time advances between insert and call, and the row is deleted); QA then asserts the +/- 1 minute cases only and records it. See OQ-8 | I | Result with clock, or note |
| AC8-03 | Only `email_outbox` is touched: row counts and a content hash of every other table (enumerated from `pg_tables`, so S2 tables are covered) are identical before and after | I | Hashes |
| AC8-04 | Idempotent and empty-safe: second call returns 0 and changes nothing; call on an empty table returns 0 without error | I | Counts |
| AC8-05 | **Hostile or odd `days`** (error guessing, the daily job will pass a constant, but the function is exported): `0`, `-1`, `0.5`, `NaN`, `Infinity`, `"7"` (string), `null`, `undefined`, `1e9`, `Number.MAX_SAFE_INTEGER`: none deletes rows that the valid value 7 would keep; invalid input is rejected (throws a typed error or returns a failure) and **no row is deleted**. Valid: `1`, `7`, `365`. A negative or zero `days` that wipes the table is a Sev-3 defect (ASSUMPTION: positive integer only, OQ-8) | I | Row counts per input |
| AC8-06 | SQL safety: a value like `"7 days'; DROP TABLE email_outbox; --"` forced through the type system is rejected or bound as a parameter; the table is intact; no string concatenation into SQL (grep, `Prisma.sql`) | I + U | Table intact, grep |
| AC8-07 | Scale and concurrency: 10,000 rows with 9,000 old: one call completes within 2 s (record), uses the `created_at` index (plan), a concurrent insert during the delete is neither lost nor deleted | I | Timing, counts |
| AC8-08 | Session time zone independence: run with `SET TIME ZONE 'Asia/Kolkata'` and `'UTC'`: same deleted set | I | Two result sets |
| AC8-09 | **Not wired yet:** no `src/app/api/cron/daily`, no `crons` entry in `vercel.json` (NUT-12 AC8-01 requires `vercel.json` to hold the region only, and cron runs on production deployments only); the function has no caller except tests | S | Grep, file content |
| AC8-10 | Cross-user rule: the repository function takes no `userId` because outbox rows are not user-owned (story Dev Context, architecture §5.2 "Internal"); justified, no cross-user test required. Record for reviewer-standards | none | Note |

## 11. Cross-cutting checks

### 11.1 Regression, harness and data hygiene

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | Full regression on an LF checkout: `npm test` (0 skipped in `tests/integration` and `tests/acceptance`), `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e`; NUT-11 and NUT-12 specs present and unchanged in meaning | S + CI | Command output |
| X-02 | **QA-owned NUT-12 tests must change with this story:** `tests/acceptance/nut-12` cases written for "one migration, no tables" (NUT-12 AC1-01, AC1-05) fail the moment `email_outbox` and its migration exist. QA makes them data-driven from `prisma/migrations/` before NUT-13 merges (expected tables and migration count derived from the folder list, extra tables not named by a merged story still fail). Not a product defect; recorded so the story gate does not stall | S | Updated tests, green run |
| X-03 | Harness safety (NUT-12 X-01) still refuses a non-local host; NUT-13 integration tests use their own database and leave the developer's local data untouched | U + I | Abort message, counts |
| X-04 | Seed-data scan (NUT-12 AC7): any helper or fixture that inserts outbox rows and lives under `tests/fixtures`, `tests/factories` or `prisma/seed` uses only `example.test` (and `resend.dev` test recipients). `prisma/seed/preview.ts` does not insert outbox rows (preview starts empty, sprint plan "No messages yet") | U | Scan result |
| X-05 | Privacy grep: `to_address`, `toAddress`, `bodyText` appear only in the schema, the repository, the adapters and the page; no `console.*` call anywhere in `src/server/email`, the repository or the page that takes address, subject or body | S | Grep table |
| X-06 | Secrets: Gitleaks green; `git grep` finds no key-shaped value, no real provider host in config; docs and tests use `example.test` | CI + S | Scan output |
| X-07 | Docs as test: README or `.env.example` comments tell how to choose the transport and where the mailbox is; every command copied literally works (local `EMAIL_TRANSPORT=outbox`, open `/dev/outbox`) | S | Terminal log |
| X-08 | Coverage gate (NUT-11 AC5) unchanged: email code lives in `src/server`, outside the `src/lib/**` gate; if the developer places pure helpers in `src/lib` (link detection, address validation) they carry tests at 80 % per file | S | Coverage table |

### 11.2 Security and non-functional

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| SEC-01 | `/dev/outbox` is the first page that shows stored third-party text: re-confirm the XSS set (AC4-06, AC4-07) with CSP active and check no inline handler or `javascript:` navigation is possible by keyboard (Enter on a link) | E | Event log |
| SEC-02 | Exposure review: on the preview the page is unauthenticated by design and lists verification and reset links (PO note on NUT-13); safe only because Vercel Authentication is on and data is synthetic. QA confirms the gate closes in D4/D5, that no production value of `APP_ENV` exists, and recommends reviewer-security note: never enable the outbox transport where real users register (v1.0 has no such environment) | none | Note |
| SEC-03 | Semgrep scope (NUT-12 SEC-02): `src e2e tests` only; `scripts/` and `prisma/` are not scanned. The new code is in `src/`, so it is covered; no action | CI | Workflow text |
| SEC-04 | `npm audit --audit-level=high` after adding `resend`: record advisory count and the lockfile diff (new packages only the SDK and its dependencies) | CI | Audit output |
| NFR-01 | Timing: outbox `send` p95 on local Postgres (record, expectation well under 50 ms); page render with 100 rows (record); NFR-16 (p95 <= 60 s to provider acceptance) cannot be measured before H3 and is deferred to S2 with the first real send to `delivered+<label>@resend.dev` | I + E | Durations |
| NFR-02 | Accessibility (AX): axe 0 serious and critical on `/dev/outbox` at 360 and 1440 px, light and dark, empty and populated; keyboard: links reachable in reading order, no trap, focus ring from NUT-14 visible; page works at 200 % zoom and 320 px with no page-level horizontal scroll (NFR-06); one `h1`; table `caption` and header cells; reduced motion honoured; tests in both themes | AX + E | Axe results |
| EXP-1 | Charter, 30 min: "Break the mailbox page" (HTML and URL tricks, 10,000 rows, rapid reloads while inserting, very wide bodies, emoji and right-to-left text, copy-paste a link, back button after clicking a link) | E | Session notes |
| EXP-2 | Charter, 30 min: "Break the sender" (provider stub flapping, DB down mid-send, two sends in the same millisecond, huge subject, odd addresses) | I | Session notes |

## 12. Checks only Santhosh can do on the Vercel preview (after NUT-12 merges and the fork is synced)

These go into the NUT-1 sprint review package in plain language; QA runs the equivalent on a local build of the named
`master` commit as agent-side evidence. Resend (H3) is not set up, so nothing is sent and nothing needs checking in an inbox.

| ID | What Santhosh does | What he should see | AC |
|----|--------------------|--------------------|----|
| H-01 | Open `<preview-url>/dev/outbox` while logged in to Vercel (laptop, then phone) | A page in the teal look with the message "No messages yet" and nothing else (no error, no table of empty rows) | AC-4 |
| H-02 | Switch the phone or laptop to dark mode and reload | Same page, dark theme, readable | AC-4 (NUT-14) |
| H-03 | Neon console, project `nutrelia-preview`, branch `preview/master`, Tables | Table `email_outbox` exists and is empty; `_prisma_migrations` shows two migrations | AC-1 |
| H-04 | Vercel Settings, Environment Variables, Preview: `EMAIL_TRANSPORT` is `outbox` and `APP_ENV` is `preview`; do not paste values anywhere | Both present (the build log shows the app booted) | AC-3, AC-7 |
| H-05 | **Later, with H3 (before S2):** add `RESEND_API_KEY` and `EMAIL_FROM`, set `EMAIL_TRANSPORT=resend`, redeploy; open `/dev/outbox` again | Page still opens because `APP_ENV=preview`; if one of the two new variables is forgotten the build log names it instead of the app starting | AC-5, AC-7 |
| H-06 | **Not done in S1:** a real send, because no screen sends mail yet; verified in S2 with `delivered+tester1@resend.dev` | n/a (H3 open, D-016) | AC-2 |

## 13. Test data and environment

- Node 24, Windows 11 Git Bash locally; `ubuntu-latest` and the `postgres:17` service container in CI. Ports for extra
  server processes: free ports other than 3000-3010, 3100, 3199, the developer's compose port and 55460.
- Addresses: `example.test` only (plus `delivered@resend.dev`, `delivered+tester1@resend.dev`, `bounced@resend.dev` where
  the story names them). Sentinels `SENTINEL_*` sit inside otherwise plausible values. Fake secrets are assembled at
  runtime so no committed test text trips Gitleaks and none looks like a provider key.
- Tools to check at execution: Docker Desktop and `docker compose`, `psql` via `docker exec`, Playwright Chromium,
  `@axe-core/playwright` (OQ-9), `gitleaks` (else CI evidence). Missing tools are reported as tooling gaps.

## 14. Evidence expected in the test report

AC matrix (AC ID, test IDs above, Pass/Fail, evidence); the decision table D1..D7 with measured counts; full `npm test`
(integration run counts, skipped = 0) and `npm run test:e2e` output; terminal logs for AC5-01, AC5-07, AC6-06, AC7-08;
the log-capture proof for AC6-05 (non-empty) next to AC6-06 (clean); updated NUT-12 acceptance tests (X-02); axe results;
defect list (Jira Bug plus GitHub issue); the section 12 table with "run by Santhosh / not run" per row.

## 15. Open questions and issues for other roles

| # | To | Item |
|---|----|------|
| OQ-1 | product-owner | AC-5 wording: "`APP_ENV` unset ... `/dev/outbox` returns 404" cannot be observed because the same row says the app refuses to boot. QA tests the two halves separately (AC5-09). Please confirm, or reword. |
| OQ-2 | developer / product-owner | Preview with `resend`: (a) provider fails, is the outbox copy still written? (b) outbox copy fails but the provider succeeded, is the Result ok? ASSUMPTION used: (a) yes, so a tester can still open the link; (b) ok, copy failure logged by code only. |
| OQ-3 | developer | `/dev/outbox` has no stated row cap, yet the story tests a 10,000-row outbox. ASSUMPTION: the page shows the newest <= 100 rows and says so. Please confirm the number. |
| OQ-4 | developer | Define the provider timeout (QA assumes <= 10 s) and the mapping of provider errors to `ERROR_CODES` (for example 429 to `RATE_LIMITED` with `retryAfter`, everything else `INTERNAL`). |
| OQ-5 | scrum-master / product-owner | NUT-13 Dev Context says to build the page from "Table, Card, Alert of STORY-01.04", but NUT-14 AC-3 and its file list do not include a Table component (NUT-14 Dev Context says tables come with their stories). Either NUT-13 adds `table` through the shadcn CLI, or it uses Card rows. QA tests semantics, not the component. |
| OQ-6 | product-owner | Which links are clickable: ASSUMPTION `http` and `https` only. `mailto:` and scheme-less `www.` text: linked or plain? |
| OQ-7 | developer | `RESEND_API_KEY` must not be pattern-checked against a provider prefix (AC7-05), and whitespace-only values should be rejected (AC7-03). |
| OQ-8 | developer | `deleteOutboxOlderThan`: please make the clock injectable (or take a `now` parameter) so "exactly 7 days" is testable, return the deleted count, and reject `days` that is not a positive integer so a bad call cannot empty the table. |
| OQ-9 | solution-architect / developer | `@axe-core/playwright` (architecture §11, "from STORY-01.04 on") is not installed. NUT-14 is the first story to need it; whichever of NUT-14 or NUT-13 lands first should add it as a pinned devDependency. |
| OQ-10 | qa-engineer (own action) | Update `tests/acceptance/nut-12` before NUT-13 merges (X-02). |
| OQ-11 | reviewer-security | `/dev/outbox` shows verification and reset links without login on the preview (accepted by the PO). Consider `noindex` metadata and a one-line comment in code stating that the route exists only for `outbox`/`preview`. |
