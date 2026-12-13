# Test Cases: NUT-13 / STORY-01.03 Email transport config (outbox, Resend adapter, `/dev/outbox`)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.2 (2026-12-11, design only: no code, no suite or build was run; every case is a plan). 0.2 applies the PO refinement of 2026-12-04 (Jira comment 13965: AC-9 added, AC-5 split, row cap, injectable clock, whitespace rule), the merged state of master d6727c9 (NUT-12 and NUT-14 Done) and the orchestrator brief of 2026-12-11 (comment 14711). Earlier: 0.1 (2026-12-04, commit 4706640 on master, written against AC-1..AC-8) |
| Story | NUT-13, ACs AC-1..AC-9 (Jira is the source of the ACs; PO-refined 2026-12-04), Sprint 1, 3 points; blocked by NUT-12 and NUT-14, both Done and merged (master d6727c9); blocks STORY-02.03 (S2). Developer branch `feat/NUT-13-email-transport` (worktree `wt-nut13-dev`); this branch (`qa/NUT-13-test-design`) holds documents only |
| Based on | architecture.md §4 C14, §5.1/5.2 (`email_outbox`), §6 (Result, error codes), §7 NFR-16, §8 (privacy B3), §9.5 (preview, action 4), §10 (`dev/outbox`), §13 (test data rules); PRD NFR-04, NFR-16, NFR-20; coding-standards §3, §4, §5, §10 SQL; decision D-016 |
| Builds on | `docs/07-qa/NUT-12-test-cases.md` (harness safety X-01, seed-data scan AC7, drift check AC2, line endings AC1-10), `docs/07-qa/NUT-11-test-cases.md` (env validation, boot failure spec pattern `e2e/env-fail-fast.spec.ts`, security headers, a11y basics) and `docs/07-qa/NUT-14-test-cases.md` (axe helper, CSP violation collector, computed-style technique, hex scan); `docs/07-qa/NUT-15-test-cases.md` (0.2 house style, three-browser rule) |
| Next step | Execution phase (after the developer's G5): automate exactly these cases, add what the code reveals, run the full regression with the page cases in all three browsers (D-022), run `npm run build` and `npm run test:e2e` under the shared build lock, write `docs/07-qa/NUT-13-test-report.md`, raise defects |

## 0. What changed in 0.2 (2026-12-11)

| Cases | Change | Source |
|-------|--------|--------|
| Section 11 (AC9-01 to AC9-10), AC5-07 to AC5-10 | **AC-9 is new.** AC-5 now covers only a valid but not-`preview` `APP_ENV` (404 and no row). The unset or invalid `APP_ENV` half moved to AC-9 as a boot refusal checked by exit code, so old AC5-07 to AC5-09 are replaced | PO 12-04 (OQ-1) |
| AC3-05, AC3-06, AC3-07, AC3-09 | A provider failure on preview still writes the copy; a copy failure after provider success is `ok` and logged by code only; no automatic retry. Assumptions became decisions | PO 12-04 (OQ-2), Dev Context (1), (5) |
| AC4-05, AC4-10, AC4-16, AC4-19 to AC4-22 | Only `http` and `https` are linked; the cap is exactly 100 rows and the page says so; the page uses a semantic `table` that this story adds with the shadcn CLI; `noindex` and a code comment are required; table provenance and data-minimisation checks added | PO 12-04 (OQ-3, OQ-5, OQ-6, OQ-11) |
| AC6-01, AC6-03, AC6-13 | The mapping is fixed: HTTP 429 gives `RATE_LIMITED` with `retryAfter`, everything else `INTERNAL`; provider timeout at most 10 s; a `{ data, error }` with an error is a failure | PO 12-04 (OQ-4), Dev Context (2) |
| AC1-03, AC1-08 | Port validation is a story decision (`to` is one plain address, CR/LF rejected, `VALIDATION`, no row, no SDK call); timestamp-type risk signal added | Dev Context (4) |
| AC7-03, AC7-05, AC7-06, AC7-12 | Whitespace-only counts as missing; no provider-prefix check on `RESEND_API_KEY`; `EMAIL_FROM` shape is an observation only; the Vercel build refuses on the same rule (new case) | PO 12-04 (OQ-7) |
| AC8-01, AC8-02, AC8-05, AC8-11 | `deleteOutboxOlderThan(days, now = new Date())` returns the deleted count; the exact 7-day boundary is testable; `days` must be a positive integer, otherwise nothing is deleted; invalid `now` added | PO 12-04 (OQ-8), Dev Context (3) |
| X-02, X-09, X-10 | X-02 is **no longer a QA action**: the NUT-12 acceptance tests already derive tables and migrations from the schema and the folder list; PR scope and env-fixture checks added | master d6727c9, D-017 |
| NFR-02, section 1 | `@axe-core/playwright` 4.14.1 is installed (NUT-14), so OQ-9 is closed; page cases run in Chromium, Firefox and WebKit as in the NUT-15 design (D-022, D-023) | NUT-14 merge |
| Section 16 | All 11 questions closed with their source and where each is applied; six non-blocking assumptions listed; nothing is open for the product-owner | Jira 13965 |

## 1. Approach

- **Levels:** U = Vitest unit, no DB, Resend SDK **stubbed** (`vi.mock`); I = Vitest integration against real Postgres 17
  through the NUT-12 harness (`tests/integration/setup.ts`, own database `nutrelia_qa_<random>`, refuses non-local hosts);
  E = Playwright against `next build && next start`, with extra server processes spawned by the spec for each
  `EMAIL_TRANSPORT` x `APP_ENV` combination (same pattern as `e2e/env-fail-fast.spec.ts`, no shell, env only);
  AX = axe on the page (`@axe-core/playwright` 4.14.1, installed by NUT-14); S = scripted check in a scratch clone under the
  scratchpad; H = a check only Santhosh can do on the hosted preview (section 13). QA's acceptance files live in
  `tests/acceptance/nut-13/*.test.ts` and `e2e/nut-13-ac<n>-*.spec.ts`, named with the AC ID. The developer's own specs
  are never edited.
- **Browsers (D-022, D-023, as in the NUT-15 design).** Page cases (AC-4, axe, keyboard, layout) run in Chromium, Firefox and WebKit; before ACCEPT QA runs the full suite with `E2E_ALL_BROWSERS=true npm run test:e2e` with no other load on the machine. Server-process cases (variant servers, boot exit codes) run once, in Chromium (`test.skip(({ browserName }) => browserName !== "chromium")`, as `e2e/env-fail-fast.spec.ts` does). A case that fails twice in a row, or at 10 % or more per attempt, is a known failure; no case is `skip`ped or `fixme`d to get green. Engine risks for this page: long unbroken words (`overflow-wrap`), `<table>` overflow at 320 px, `:focus-visible` on links in WebKit and Firefox.
- **API shape:** the code does not exist yet. Cases use the names in the story and the PO decisions of 2026-12-04: `EmailSender.send({ to, subject, text })` returning a `Result` (`src/lib/result.ts`), `deleteOutboxOlderThan(days, now = new Date())` returning the deleted count, `EMAIL_TRANSPORT`, `APP_ENV`, `RESEND_API_KEY`, `EMAIL_FROM`, table `email_outbox`, Prisma model `EmailOutbox`, error codes from `src/lib/errors.ts`.
  Wiring (factory name, how the stub is injected, whether a bad `days` throws or returns a failure) is adapted when the code lands; the conditions do not change.
- **Existing behaviour this story builds on (read from master d6727c9):** `src/server/config/env-schema.ts` already requires `APP_ENV` (`local`, `ci`, `preview`) and `EMAIL_TRANSPORT` (`outbox`, `resend`) and treats `""` as missing, but **not** whitespace-only; `scripts/vercel-build.ts` runs the same `parseEnv` and stops "before touching the database" on a bad environment; `src/instrumentation.ts` exits 1 and prints names only; `src/app/dev/components/page.tsx` is the pattern for an env-gated dev route (`notFound()`); `playwright.config.ts` and `.github/workflows/ci.yml` default to `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox` and set no Resend variable; `prisma/migrations` holds one migration (`..._enable_pg_trgm`); `@axe-core/playwright` is installed; no `src/server/email`, repository or `/dev/outbox` exists yet.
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
  | D7 | any | unset, empty, whitespace, `production`, `Preview`, ` preview`, `staging` | app does not boot (AC-9) | n/a | n/a |

- **Database safety:** same rules as NUT-12 section 1 (never the `accucut-demo-db` container, never a Neon URL,
  destructive cases only in scratch databases). The outbox is destructive-test friendly: tests truncate **only** their own
  database.
- **Priority (impact x likelihood):** P1 = AC-5 and AC-9 (gate closed, boot refusal, no leak, no row in resend mode), AC-6 (no PII in logs, never throws, no false success, fixed code mapping), AC-3 (exactly one copy), `/dev/outbox` XSS, link handling and the 100-row cap (AC-4), AC-8 over-deletion and the strict boundary, AC-7 boot refusal and the whitespace rule. P2 = AC-1, AC-2, AC-4 content and ordering, a11y. P3 = exploratory.
- **Vacuity watch:** the page is empty on the preview and the sender has no caller in S1, so "no row written" and "404"
  pass trivially unless the test can fail. Each negative case therefore has a positive twin in the same run (same helper,
  gate open, row appears) and the decision table is run as one parameterised test so a row cannot be silently dropped.
- **AC-9 is already true on master** (NUT-11 made `APP_ENV` a required enum), so its cases pass trivially unless the new conditional validation weakens it. AC9-08 mutates a scratch clone to prove each AC-9 case can fail; the same habit applies to the whitespace rule (AC7-03).

## 2. What needs which environment

| Check | Local Docker Postgres 17 | CI service container | Hosted preview (Santhosh) |
|-------|--------------------------|----------------------|---------------------------|
| AC-1..AC-8 automated cases | yes | yes (the gate) | no |
| Resend adapter | stub only | stub only | not before H3 (S2) |
| Gate and page behaviour on `next start` | yes | yes (`e2e` job, default env `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`) | yes, one look (section 13) |
| Boot refusal (`next start` exit code) | yes | yes | no (a refusal would just fail the build log) |
| Server time zone behaviour | `TZ` env on the spawned server | same | Vercel runs UTC |

## 3. AC-1 Outbox transport writes one row and nothing leaves (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | D1: `send({ to: "ana@example.test", subject: "Verify your email", text: "Open https://example.test/verify?t=1" })` returns ok; exactly one `email_outbox` row with `to_address`, `subject`, `body_text` equal to the inputs byte for byte, `created_at` within 5 s of DB `now()`, timezone aware | I | Row assertion |
| AC1-02 | **Nothing leaves the app:** with `EMAIL_TRANSPORT=outbox` the Resend SDK constructor and `emails.send` are never called (module mock), `RESEND_API_KEY` is never read, and global `fetch`, `node:http` and `node:https` request functions are not called during `send` (spies) | U + I | Spy counts all 0 |
| AC1-03 | Table and migration: `email_outbox` exists with `to_address`, `subject`, `body_text` text NOT NULL, `created_at` **timestamptz** NOT NULL default `now()`, a primary key, and an index usable for `ORDER BY created_at DESC`; Prisma model `EmailOutbox` with `@@map("email_outbox")`; **new** migration folder after `..._enable_pg_trgm` (the existing one is byte-identical: `git diff` on it is empty); SQL is `CREATE TABLE` and `CREATE INDEX` only (expand-only: no `DROP`, no `ALTER` of existing objects); `prisma migrate diff --exit-code` exits 0 (NUT-12 drift step). **Risk signal:** Prisma's default `DateTime` is `timestamp(3)` without time zone; the model must say `@db.Timestamptz`, otherwise this case fails and AC4-14 and AC8-08 can fail under a non-UTC session or server zone | I + S | `information_schema`, `pg_indexes`, git diff, exit code |
| AC1-04 | Upgrade path: on a database that already has the NUT-12 migration, `migrate deploy` applies only the new one; on an empty database both apply in order; a second run is "No pending migrations" | I + S | `_prisma_migrations` rows |
| AC1-05 | Values stored as given: mixed case address `Ana.K+1@Example.test`, unicode and emoji subject, `\r\n` line breaks and leading/trailing spaces in the body, 1 MB body (length equal after read back). Record whether the address is trimmed or lower-cased (not specified; observation) | I | Read-back equality |
| AC1-06 | Hostile characters are data: subject and body containing `'; DROP TABLE email_outbox; --`, `$1`, `%`, backslashes: stored literally, table intact. `$queryRawUnsafe` and `$executeRawUnsafe` appear nowhere in `src/`, `prisma/`, `scripts/`, `tests/` (coding-standards §10) | I + U | Row text, grep |
| AC1-07 | **NUL byte** (`\u0000`) in subject or body: Postgres rejects it; `send` returns an error Result (does not throw), no partial row, nothing logged from the input (see AC6-06) | I | Result, row count 0 |
| AC1-08 | **Port validation (Dev Context (4)):** `to` is exactly one plain address. `abc`, `a@b`, `a@@b.test`, `a b@example.test`, the list `a@example.test, c@example.test`, `"X" <a@example.test>`, empty, whitespace only, and the header-injection shapes `a@example.test\r\nBcc: x@example.test`, `a@example.test\nBcc: x@example.test`, and CR or LF inside `subject`: each returns a `VALIDATION` error Result (never a throw), writes **no row** and makes **no SDK call** (spy 0), under every transport and in D6. Valid: `ana@example.test`, `a+b@example.test`, `delivered+tester1@resend.dev`. Not specified, recorded as observations: empty subject, a subject length cap, empty text | U | Table of inputs and results |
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
| AC2-06 | Dependency hygiene: `resend` is 6.x, **exact-pinned** (no `^` or `~`) in `dependencies` (not dev), imported only from `resend-adapter.ts`; no other new top-level package besides `resend` (architecture §11 lists it, approved; the shadcn `table` adds none); `npm audit --audit-level=high` clean; licence MIT | S + CI | `npm ls --depth=0`, audit output, lockfile diff |
| AC2-07 | No live call exists: no test, fixture or workflow supplies a real-looking key; `git grep` for key-shaped strings (provider prefix plus 20 or more characters) is empty; CI `e2e` job has no Resend variable; Gitleaks green | S + CI | Grep, job env |
| AC2-08 | Client bundle: after `next build`, `.next/static` contains no `resend`, `api.resend.com` or `RESEND_API_KEY` strings (server-only code stays server-only) | S | Grep |

## 5. AC-3 Preview copy, exactly one per message (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | Parameterised over D1..D6 (section 1): SDK calls and outbox rows per `send` match the table exactly; one test body, one row per decision | U + I | Counts per row of the table |
| AC3-02 | **No duplicate** in D3 (`preview` + `outbox`): two writers (the outbox transport and the preview copy) must not both write; assert row count 1 after one send, and 1 after one send under 50 parallel callers with distinct messages (50 rows) | I | Counts |
| AC3-03 | Distinct messages are not collapsed: the same message sent twice in D3 gives 2 rows, in D6 gives 2 SDK calls and 2 rows (dedupe is per message, not per content; no unique constraint on content) | I | Counts |
| AC3-04 | The preview copy is identical to the message (to, subject, body unchanged, not redacted or truncated) so a tester can open the link; its `created_at` is the send time | I | Row equals input |
| AC3-05 | D6 with the provider failing, one case per failure kind (the SDK's `{ data: null, error }`, a throw, a stub that never settles for 10 s): `send` returns the error Result (AC-6) **and the outbox copy is still written** (PO decision (1)), exactly one row equal to the message, so a tester can still open the link | I | Result, row |
| AC3-06 | D6 with the outbox write failing (DB unreachable, or the repository stubbed to throw) and the provider succeeding: the Result is `ok` because the mail has left; the copy failure is logged by code only (no address, subject or body, see AC6-06); the call returns within a bounded time (PO decision (1)) | I | Result, log capture |
| AC3-07 | A retry after a failure ("Send the link again") is a new message (PO decision (5)): D6 fail then success gives 2 rows and 2 SDK calls; there is no automatic retry inside one `send` (SDK call count 1 per failing send, also after 30 s of fake time) | U + I | Counts |
| AC3-08 | The copy rule reads the validated env (`getEnv()`), not raw `process.env`, and cannot be switched on by request data or by anything but `APP_ENV=preview` (in D4/D5 changing `NODE_ENV`, `VERCEL_ENV=preview`, `CI` has no effect) | U | Assertions |
| AC3-09 | D6 with the provider failing **and** the copy failing: the Result is the provider's error Result, nothing throws, no unhandled rejection, one log entry per failure and each by code only | U + I | Result, log capture |

## 6. AC-4 `/dev/outbox` page (P1 for XSS and links, P2 otherwise)

Data comes from a test helper that inserts rows directly (synthetic `example.test` addresses, explicit `created_at`
values, never sleeping). The page is reached on the gate-open servers D1, D2, D3 and D6. Page cases run in all three browsers (section 1).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | **Empty state:** zero rows: HTTP 200, text "No messages yet" (string from `en.json`), one `h1`, one `main` landmark, no table of empty rows, no error | E | Text, status |
| AC4-02 | **Newest first:** rows inserted in shuffled order with `created_at` T1 < T2 < T3 appear T3, T2, T1. Rows with an identical `created_at` appear in a stable, deterministic order across two loads (tie-break, for example by id) | E + I | Row order |
| AC4-03 | Each row shows to, subject, created time and body text; headers come from `en.json`; created time is a `<time datetime>` element in the UX §8 style ("18 Nov 2026" plus time); value within one minute of `created_at` | E | DOM assertions |
| AC4-04 | **Links:** a body containing `https://example.test/verify?token=SENTINEL_TOKEN&x=1` renders an `<a>` with that exact `href`, `rel` containing `noopener` and `noreferrer`, reachable by Tab, visible focus ring. Several links in one body; trailing punctuation `(https://example.test/a).` excluded from the `href`; `http://` linked; the link text is readable (the URL) | E | Attribute assertions |
| AC4-05 | **Only `http` and `https` become links (PO 12-04).** `mailto:ana@example.test` and `www.example.test` stay visible plain text (no `<a>`). Also plain: `javascript:alert(1)`, `JaVaScRiPt:alert(1)`, `data:text/html,x`, `vbscript:x`, `file:///etc/passwd`, `ftp://example.test/x`, `//example.test/x`, `https://` with nothing after it, `http:/example.test`. No `<a>` with a forbidden scheme exists. Observation (A-5): `HTTPS://EXAMPLE.TEST/UP` linked or not | E | DOM query count 0 |
| AC4-06 | **XSS (body, subject, to_address):** `<script>window.__xss=1</script>`, `<img src=x onerror="window.__xss=1">`, `<svg onload="window.__xss=1">`, `"><b>x</b>`. All appear as visible text; `window.__xss` is undefined; no dialog; no `script`, `img`, `svg`, `b` element created inside the list; raw HTML contains the escaped form; `dangerouslySetInnerHTML` appears nowhere (`react/no-danger` already an error) | E + U | DOM, grep |
| AC4-07 | Attribute breakout via URL: `https://example.test/"onmouseover="window.__xss=1` and `https://example.test/'><script>`: the anchor (if one is made) has only `href`, `rel` (and style classes), no `on*` attribute, and no extra element | E | Attribute list |
| AC4-08 | Long content: a 5,000 character URL, a 100,000 character word with no spaces, a 254 character address, a 1 MB body: no horizontal scroll of the page at 360 px (`documentElement.scrollWidth <= clientWidth`; long tokens wrap or scroll inside their own wrapper), page responds, text is not clipped without a way to read it | E | Metrics |
| AC4-09 | Whitespace: line breaks in the body are shown as line breaks (a multi-line verification mail stays readable); `\r\n` handled; leading spaces kept | E | Rendered text lines |
| AC4-10 | **Row cap (PO 12-04): at most the newest 100 rows are shown and the page says so.** With 0, 1, 99, 100, 101 and 10,000 rows (`generate_series`) the rendered row count is `min(n, 100)`; the rows shown are the 100 newest (the 100th newest is present, the 101st is absent); newest at top. When rows are cut off the page states the cap in an `en.json` text containing `100`; whether the note also shows at 100 or fewer rows is recorded (A-2, the text must be true). With 10,000 rows the page returns within 1.5 s on a warm local build (ASSUMPTION, record p95 over 10 loads) and the list query uses the `created_at` index: `EXPLAIN` with `enable_seqscan=off` shows an index scan with a limit and no `Sort` node | I + E | Counts, timing, plan |
| AC4-11 | Gate open under D1, D2, D3, D6 (decision table); the same page text in each | E | Four green runs |
| AC4-12 | **Dynamic, not frozen at build:** build with an empty table, start, insert a row, reload: row appears; response `Cache-Control` is not publicly cacheable; HTML is not prerendered (no `.next/server/app/dev/outbox.html`) | E + S | Two responses, file absence |
| AC4-13 | DB unreachable while the gate is open: generic error (HTTP 500 or the app error page), no connection string, host, `P1001`, stack or driver text in the body, within 5 s | E | Body grep |
| AC4-14 | **Time zone:** server started with `TZ=UTC` and with `TZ=Asia/Kolkata`: the displayed time is the same instant (either identical text or the zone is stated); no `Invalid Date`; no hydration warning | E | Two renders |
| AC4-15 | Strings (NFR-10): `npm run lint` passes with `i18next/no-literal-string` on the page; every visible label equals an `en.json` value (change one value in the scratch clone and the page follows) | S | Lint, scratch diff |
| AC4-16 | Built from the NUT-14 base components (Card, Alert, tokens) and a **semantic table** (PO 12-04): `<table>` with a `<caption>`, `<th scope="col">` headers for to, subject, created and message, data in `<td>`; tokens only, no hex (the NUT-14 hex scan passes), no new literal colours; the empty state uses Card or Alert as in the NUT-14 gallery | U + E | DOM structure, scan |
| AC4-17 | Console and network: no console error or warning, no CSP violation (`securitypolicyviolation`), no request to any origin but the app's own; NUT-11 security headers present on the page; no `x-nonce` response header | E | Event log, header dump |
| AC4-18 | Layering note: the page reads data through the repository (the story lists no service); `npm run lint` layering zones pass. Observation for reviewer-standards if the layering rule had to be loosened | S | Config diff |
| AC4-19 | **`noindex` and the route comment (PO 12-04):** on the open page the HTML head holds `<meta name="robots">` whose content includes `noindex`; the route file carries a one-line comment saying the route exists only for `outbox` and `preview` (grep). The closed-gate 404 is the shared not-found page and does not carry an outbox-specific tag | E + S | Meta tag, grep |
| AC4-20 | **Table provenance (PO 12-04):** `src/components/ui/table.tsx` exists and is the shadcn-generated component (the same `data-slot` and `cn` import style as the NUT-14 components, no hand-written variants, no literal colours). `git diff --stat origin/master` shows no change to any other file in `src/components/ui` (the CLI did not overwrite NUT-14's button, card, alert, input), `components.json` is unchanged, and no dependency was added for it. The NUT-14 acceptance tests (four Button variants, hex scan) stay green | S + U | Diff stat, test run |
| AC4-21 | **Entities and escaping:** a body with `a < b && c > d`, `&amp;`, `&lt;script&gt;`, `%3Cscript%3E` and the URL `https://example.test/x?a=1&b=2` shows the characters literally; the `href` is exactly the original URL with a real `&`; no double escaping in the text; the link text equals the URL | E | Text and href |
| AC4-22 | **Data minimisation:** the page shows only to, subject, created time and body (no id, no hidden element holding other fields); the RSC payload and the HTML hold no more than the 100 displayed rows even with 10,000 stored (the limit is applied in the query, not after loading everything) | E | Payload row count |

## 7. AC-5 Gate closed: 404, no leak, no row (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | D4 and D5: `GET /dev/outbox` returns **404** on the first response (read with the request API, no redirect following, so a streamed 200 carrying not-found markup fails), and the response is indistinguishable from an unknown URL (`/qa-no-such-page`): same status, same `Content-Type`, same visible title, `h1` and body text after removing nonces; **no redirect**; no custom header such as `x-outbox`; the 404 renders the normal not-found page | E | Side-by-side comparison |
| AC5-02 | Variants stay 404 when closed: `/dev/outbox/`, `/dev/outbox/x`, `/dev/outbox?x=1`, `/dev/outbox.json`, `/DEV/OUTBOX`, `/dev//outbox`, and the RSC form (`GET /dev/outbox` with header `RSC: 1`, and `?_rsc=abc`); `HEAD`, `OPTIONS`; `POST` with a `Next-Action` header. None returns 200, none contains a row | E | Status table |
| AC5-03 | **No outbox row in resend mode off preview:** D4 and D5: after a successful send the row count is unchanged; after a failing send (provider error) it is also unchanged; the repository is not called (spy); a DB outage does not affect the send. Positive twin: D6 in the same run writes one row | I | Counts, spy |
| AC5-04 | **Existing data stays hidden:** with rows present in the database (inserted by the helper with sentinel strings `SENTINEL_ROW_ADDR`, `SENTINEL_ROW_BODY`) and D4/D5 running, neither the 404 HTML, the RSC payload, `/` nor `/_next` assets contain a sentinel | E | Grep |
| AC5-05 | **Gate check precedes the database:** D4/D5 with `DATABASE_URL` unreachable still return 404 immediately (not 500, no query attempted) | E | Status, timing |
| AC5-06 | **Request data cannot open the gate:** D5 with `?env=preview`, headers `x-app-env: preview`, `x-forwarded-host: preview.example.test`, `x-vercel-env: preview`, cookie `APP_ENV=preview`: still 404 | E | Status table |
| AC5-07 | **Two different gates:** `/dev/components` (NUT-14) is open for `local`, `ci` and `preview` whatever the transport; `/dev/outbox` is open only for `outbox` or `preview`. D4 (`resend`, `local`) and D5 (`resend`, `ci`): `/dev/components` 200 and `/dev/outbox` 404 in the same run; D1 (`outbox`, `local`): both 200. A shared helper must not mix the two | E | Status table |
| AC5-08 | **Decided at request time from the validated env, not baked into the build:** one `next build` (made with `EMAIL_TRANSPORT=outbox`, `APP_ENV=ci`) served as D1 gives 200 and served as D5 gives 404, and the reverse pair; no prerendered `.next/server/app/dev/outbox.html` exists. This is also how Vercel promotes one build to an environment | E + S | Status per server, file absence |
| AC5-09 | AC wording is settled (PO 2026-12-04): AC-5 is tested with a valid `APP_ENV` only; an unset or invalid value is a boot refusal (AC-9), never a 404. QA keeps the two halves in separate specs so a pass of one cannot hide a failure of the other | none | Note in report |
| AC5-10 | Not discoverable: no link to `/dev/outbox` in any page, nav or sitemap; no `robots.txt` entry advertising it; the 404 page does not mention the outbox. The `noindex` check on the open page is AC4-19 | S | Grep |
| AC5-11 | Future-story guard (note for NUT-17/18): when `proxy.ts` gets the auth redirect, `/dev/outbox` must keep its 404 when closed and stay public when open on the preview (it is unauthenticated by design, PO note on NUT-13). QA re-runs AC5-01 and AC4-11 in those stories | none | Regression note |

## 8. AC-6 Failure handling: typed Result, never throws, no PII in logs (negative, P1)

Stub the SDK per case. Capture **everything** that could be a log: `console.*`, `process.stdout.write`,
`process.stderr.write`, and any logger module present. Sentinels: address `sentinel.addr@example.test`, subject
`SENTINEL_SUBJECT_91c2`, body `SENTINEL_BODY_5d7e https://example.test/verify?token=SENTINEL_TOKEN_0b13`, key
`FAKE_KEY_SENTINEL_a4f8`. Each stubbed error message and each thrown error (message, `cause`, `stack`) **contains** the
address, the subject and the key, which is how real providers and HTTP libraries behave.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | **No false success, fixed mapping (PO 12-04).** The SDK does not throw for API errors, it resolves to `{ data: null, error: { name, message, statusCode }, headers }` (`statusCode` is `null` for SDK-generated errors such as a network failure). Stub each: `statusCode` 429 with `name` `rate_limit_exceeded`, `daily_quota_exceeded` and `monthly_quota_exceeded` gives `ok: false`, code `RATE_LIMITED` and a `retryAfter`; 400, 401 (`invalid_api_key`, `missing_api_key`, `restricted_api_key`), 403 (`invalid_from_address`, the sender or recipient restriction expected with the shared test sender), 404, 422 (`validation_error`), 500, 502, 503 and `statusCode: null` all give `ok: false`, code `INTERNAL` (with a `requestId`, architecture §6). Every `message` is safe display text from `en.json`, never the provider's text. An adapter that only wraps `try/catch` reports `ok` here and fails. If the developer used a different existing code, the PR must say so (Dev Context (2)) and QA records it | U | Table of results |
| AC6-02 | **Thrown and rejected:** SDK throws synchronously, rejects with `Error("ECONNRESET")`, `TypeError("fetch failed")`, a string, `undefined`, a plain object carrying a `request` with an Authorization header: `send` always resolves to `ok: false`; it never rejects or throws; no `unhandledRejection` is raised during the whole run | U | Resolves, unhandled count 0 |
| AC6-03 | **Timeout (PO 12-04: at most 10 s):** the stub never settles. With fake timers advanced by 10,000 ms, `send` has resolved with `ok: false` (A-4: code `INTERNAL`); no timer is left running; a late resolution or rejection of the stub produces no second result, no unhandled rejection and no second log line. In D6 the outbox copy is still written (AC3-05). NFR-16 expects about 0.3 s normally | U | Timer count, log count |
| AC6-04 | Malformed SDK results: `{ data: null, error: null }`, `undefined`, `{}`, `{ data: {} }`: treated as failure (ASSUMPTION: success needs `error` null and a `data` object). Record what the developer chose | U | Table |
| AC6-05 | **Log content, positive:** on every failure above exactly the documented minimum is logged: an error code and a static message (the story: until STORY-01.08, "log only a code and a static message"); at least one log entry exists (so the next case is not vacuous) | U | Captured entries |
| AC6-06 | **Log content, negative:** across all captured output and a `JSON.stringify` of every logged argument: none of the address (or its local part or domain), subject, body text, URL or token in the body, API key, `EMAIL_FROM`, the provider's raw message, `cause`, or stack text. Same for the outbox transport failures (AC1-07, AC1-10) and the preview-copy failure (AC3-06) | U + I | Grep over capture |
| AC6-07 | Success path logs nothing sensitive: no address, subject, body or key in any output, in D1..D6 | U + I | Grep |
| AC6-08 | **Result content:** `JSON.stringify(result)` of every failure holds none of the sentinels; the Result is serialisable (it is returned from Server Actions in S2); `requestId`, `retryAfter` (when 429 maps to `RATE_LIMITED`) are the only extras | U | Serialised text |
| AC6-09 | **Caller can retry:** sequence fail, fail, success from the stub gives `false, false, true`; no sticky failure state, no latch, no module-level flag; concurrent sends do not interfere. (The 60 s resend cooldown is S2's rule, not tested here) | U | Result sequence |
| AC6-10 | Defensive: adapter built with a missing key at runtime (cannot happen after boot validation) returns `ok: false` with `INTERNAL` rather than throwing at call time | U | Result |
| AC6-11 | Observation: a provider that accepted the mail but lost the response makes a retry send twice; the SDK supports an idempotency key. Suggest to the developer/architect for S2; not a requirement here | none | Note |
| AC6-12 | Observation: when STORY-01.08 delivers the redacting logger, AC6-05..07 are re-run against it (allow-list), and Sentry (STORY-13.x) must not receive the provider error text | none | Re-test note |
| AC6-13 | **`retryAfter` (A-1):** it comes from a `retry-after` header in `headers` when present (`"30"` gives 30); `"abc"`, `""`, `"-5"`, `"0"`, a fraction and a missing or `null` `headers` give the documented default (record it); always a positive finite integer number of seconds, never `NaN`, never the provider's text. `retryAfter` is absent from every non-429 result; `requestId` is absent from the 429 result | U | Table |

## 9. AC-7 Boot validation by transport (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | `resend` with `RESEND_API_KEY` and `EMAIL_FROM` set: `parseEnv` succeeds and returns both values | U | Pass |
| AC7-02 | `resend` with `RESEND_API_KEY` missing: `EnvValidationError`, `variables` is `["RESEND_API_KEY"]`, message contains `RESEND_API_KEY` and "missing"; with `EMAIL_FROM` missing: names `EMAIL_FROM`; both missing: both named, one error, deterministic order | U | Named assertions |
| AC7-03 | An empty string (a copied but unfilled `.env.example` line) counts as missing, as `parseEnv` already does. **Whitespace-only counts as missing too (PO 12-04):** `"   "`, a tab, `"\n"` and `" \t "` for `RESEND_API_KEY` and for `EMAIL_FROM` with `resend` give `EnvValidationError` naming the variable as **missing**, value never echoed. The existing filter drops only `""`, so this is new code and a likely first-pass miss. A value with real text and surrounding spaces (`" abc "`) is accepted (record whether trimmed). With `outbox`, whitespace values are ignored | U | Table |
| AC7-04 | `outbox` with both variables missing: boots; `outbox` with both present: boots; with `outbox` a malformed `EMAIL_FROM` does not block boot (ASSUMPTION: values ignored when not needed; record the developer's choice) | U | Table |
| AC7-05 | **No provider-prefix check (PO 12-04):** `RESEND_API_KEY` is checked for presence only, never against a provider prefix or pattern. `FAKE_KEY_NOT_REAL_0000`, `x` and a 300 character value pass. (The project also forbids provider-style keys in tests, so a prefix check would break the suite.) A prefix check is a defect against AC-7 | U | Pass with placeholder |
| AC7-06 | `EMAIL_FROM` shape is not part of AC-7 (presence only). Recorded as observations, not failures: `Nutrelia <noreply@example.test>` and a bare address pass; `Nutrelia`, `<>`, CR or LF inside the value and a value over 320 characters are accepted or rejected (note which). CR or LF in `EMAIL_FROM` reaching the provider is an observation for reviewer-security (owner-controlled value, low risk) | U | Table |
| AC7-07 | **No leak:** each invalid case above with sentinels in every variable: the message, `variables`, `stack` and `cause` of the error hold no sentinel; only names and missing/invalid flags | U | Grep |
| AC7-08 | Real boot: `next start` with `EMAIL_TRANSPORT=resend`, `APP_ENV=ci`, `RESEND_API_KEY` unset: exit code 1 within 30 s, stderr names `RESEND_API_KEY`, no sentinel from `DATABASE_URL`; with only `EMAIL_FROM` missing names `EMAIL_FROM`; with `outbox` and neither set: serves `/` | E | Exit code, stderr |
| AC7-09 | `.env.example` (names only, NUT-11 AC6-10 still holds): contains `RESEND_API_KEY` and `EMAIL_FROM`; key set equals the env schema keys (no drift); values empty or obviously fake; documents `EMAIL_TRANSPORT=outbox` as the local default; no key-shaped value | U | Parsed file |
| AC7-10 | Server-only: `RESEND_API_KEY` and `EMAIL_FROM` are not `NEXT_PUBLIC_*`, and a sentinel set for them at build and run time does not appear in any file under `.next/static` | S | Grep |
| AC7-11 | Regression: the NUT-11 env tests and `e2e/env-fail-fast.spec.ts` pass without edits that weaken them; the only unavoidable change is test environment fixtures (database URLs added by NUT-12). Preview of the human mistake that matters: Santhosh sets `EMAIL_TRANSPORT=resend` (H3, before S2) but forgets `EMAIL_FROM`: the build log names it (AC7-02) | U + S | Diff of test files |
| AC7-12 | **The Vercel build refuses on the same rule:** `runVercelBuild` with `EMAIL_TRANSPORT=resend` and `EMAIL_FROM` missing or whitespace-only logs "vercel-build stopped before touching the database" with `EMAIL_FROM` named, runs no step (executor spy 0) and returns 1; with `outbox` and neither variable set it proceeds. This is the H-05 mistake caught in the Vercel log. The NUT-12 vercel-build acceptance tests (`tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts`) pass unedited | U | Spy counts, log text |

## 10. AC-8 `deleteOutboxOlderThan(days, now = new Date())` retention (P1 for over-deletion)

Timestamps are moved, never slept (architecture §13). Rows are inserted with `created_at = now() - interval '...'`
computed by the database. Ages used: 8 days, 7 days + 1 minute, 7 days - 1 minute, 6 days, now, now + 1 hour (clock skew).
With the injectable clock (PO 12-04) the boundary cases use a fixed `now` and explicit `created_at` values instead of database arithmetic.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | `deleteOutboxOlderThan(7)` (no `now`, real clock): the rows aged 8 days and 7 days + 1 minute are removed; the 7 days - 1 minute, 6 days, now and future (+1 hour) rows are kept; the function **returns the deleted count** as a number (here 2; not a bigint, not an object) | I | Surviving ids, return value |
| AC8-02 | **Exact boundary (PO 12-04, Dev Context (3)):** `deleteOutboxOlderThan(7, now)` with the fixed `now = 2026-12-11T12:00:00.000Z`, so the cutoff is 2026-12-04T12:00:00.000Z. A row at exactly the cutoff is **kept** (returns 0), a row at cutoff - 1 ms is deleted (returns 1), a row at cutoff + 1 ms is kept (returns 0). A `<=` implementation fails the first case. The same fixed `now` with `days = 1` and `days = 365`. The column must hold milliseconds exactly (AC1-03) | I | Return values, survivors |
| AC8-03 | Only `email_outbox` is touched: row counts and a content hash of every other table (enumerated from `pg_tables`, so S2 tables are covered) are identical before and after | I | Hashes |
| AC8-04 | Idempotent and empty-safe: second call returns 0 and changes nothing; call on an empty table returns 0 without error | I | Counts |
| AC8-05 | **`days` validation (PO 12-04):** `0`, `-1`, `0.5`, `NaN`, `Infinity`, `-Infinity`, `"7"` (string), `null`, `undefined`, `true`, `1e9`, `2**31` and `Number.MAX_SAFE_INTEGER` are each rejected (a typed error or a failure Result, A-3) and **no row is deleted**, proved by row counts before and after on a populated table. Valid: `1`, `7`, `365`. Huge values make an invalid JS date: rejected, never a database error text. Emptying the table with a bad `days` is a Sev-2 defect (AC-8 fails with data loss); a database error text reaching the caller is Sev-3 | I | Row counts per input |
| AC8-06 | SQL safety: a value like `"7 days'; DROP TABLE email_outbox; --"` forced through the type system is rejected or bound as a parameter; the table is intact; no string concatenation into SQL (grep, `Prisma.sql`) | I + U | Table intact, grep |
| AC8-07 | Scale and concurrency: 10,000 rows with 9,000 old: one call completes within 2 s (record), uses the `created_at` index (plan), a concurrent insert during the delete is neither lost nor deleted | I | Timing, counts |
| AC8-08 | Session time zone independence: run with `SET TIME ZONE 'Asia/Kolkata'` and `'UTC'`: same deleted set | I | Two result sets |
| AC8-09 | **Not wired yet:** no `src/app/api/cron/daily`, no `crons` entry in `vercel.json` (NUT-12 AC8-01 requires `vercel.json` to hold the region only, and cron runs on production deployments only); the function has no caller except tests | S | Grep, file content |
| AC8-10 | Cross-user rule: the repository function takes no `userId` because outbox rows are not user-owned (story Dev Context, architecture §5.2 "Internal"); justified, no cross-user test required. Record for reviewer-standards | none | Note |
| AC8-11 | **Clock parameter:** an invalid `now` (`new Date(NaN)`, a string, `null`) is rejected and deletes nothing; omitting `now` uses the real clock (AC8-01); a `now` in year 9999 with `days = 7` deletes every row older than that cutoff (valid) and returns the exact count; passing `now` does not change any other clock use (`created_at` defaults stay on the database clock) | I | Counts |

## 11. AC-9 Boot refusal on an unset or invalid `APP_ENV` (negative, P1)

The rule already exists on master (NUT-11: `APP_ENV` is a required Zod enum, `src/instrumentation.ts` exits 1, `e2e/env-fail-fast.spec.ts` covers one unset case). AC-9 therefore passes trivially unless the new conditional validation weakens it, so each case below is built to catch a regression, and AC9-08 proves it can fail. Boot specs spawn `next start` from one build with an explicit `env` object, no shell, on their own port (not 3199, which `env-fail-fast.spec.ts` uses).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC9-01 | `parseEnv` table, for both transports (`outbox`; `resend` with key and from set): `APP_ENV` unset, `""`, whitespace-only, `production`, `prod`, `staging`, `test`, `development`, `Preview`, `PREVIEW`, ` preview`, `preview `, `ci2`, `local,ci`: each throws `EnvValidationError` whose `variables` contains `APP_ENV`, flagged **missing** for unset or empty and **invalid** otherwise; `local`, `ci`, `preview` pass | U | 2 x 15 results |
| AC9-02 | No value is ever printed: with sentinels in `APP_ENV` (`SENTINEL_APP_ENV_6e1d`), `RESEND_API_KEY`, `EMAIL_FROM` and `DATABASE_URL`, the error `message`, `variables`, `stack` and `cause` hold none of them; only variable names and missing or invalid flags appear | U | Grep over the error fields |
| AC9-03 | Real boot: `next start` with `EMAIL_TRANSPORT=outbox` and `APP_ENV` unset exits with code 1 within 30 s; stderr contains `APP_ENV`; the sentinels of the other variables are absent from stdout and stderr. Same for `EMAIL_TRANSPORT=resend` (key and from set), for `APP_ENV=production` and for `APP_ENV=Preview` | E (Chromium) | Exit codes, output |
| AC9-04 | **No page is served:** after the failed boot the port accepts no connection; `GET /dev/outbox` and `GET /` fail to connect (not 404, not 500), checked at once and again after the exit. So `/dev/outbox` cannot be reached in an unconfigured deployment | E (Chromium) | Connection refused |
| AC9-05 | Several faults at once: invalid `APP_ENV` together with an invalid `EMAIL_TRANSPORT` (`smtp`, `Outbox`, empty), or with `resend` and `RESEND_API_KEY` missing: one error naming every offending variable, in a deterministic order, with no value | U + E | Names list |
| AC9-06 | `APP_ENV` is required whatever the transport: invalid `APP_ENV` with `outbox` and neither Resend variable set still refuses, and valid `APP_ENV` with an invalid `EMAIL_TRANSPORT` refuses naming `EMAIL_TRANSPORT` | U | Throws |
| AC9-07 | The Vercel build uses the same schema: `runVercelBuild` with a valid preview target but `APP_ENV` unset or `production` logs "vercel-build stopped before touching the database", names `APP_ENV`, runs no step (executor spy 0) and returns 1 | U | Spy, log text |
| AC9-08 | **Sensitivity (the check can fail):** in a scratch clone replace the `APP_ENV` enum with `z.string()`, then (second run) give it a default of `"preview"`: AC9-01, AC9-03 and AC9-04 fail in both runs. Record the failing IDs | S | Failing IDs |
| AC9-09 | **Test hygiene:** Next.js loads `.env`, `.env.local` and `.env.production(.local)` from the project root on `next start`, which would hide a missing `APP_ENV`. The spec first asserts none of them exists and fails with a clear message otherwise, so a developer's local file cannot produce a false pass or a false failure | E | Precondition assertion |
| AC9-10 | Message quality: stderr is the one-line `Invalid environment configuration: APP_ENV (missing). See .env.example for the expected names.` form (no stack dump with values), the exit code is exactly 1 (not 0, not a signal), and the process does not stay running | E | Text, code |

## 12. Cross-cutting checks

### 12.1 Regression, harness and data hygiene

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | Full regression on an LF checkout: `npm test` (0 skipped in `tests/integration` and `tests/acceptance`), `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e`; NUT-11 and NUT-12 specs present and unchanged in meaning | S + CI | Command output |
| X-02 | **Confirmation only (0.2):** the NUT-12 acceptance tests are data-driven (`declaredTables()` reads `prisma/schema.prisma`, `migrationFolders()` lists the folder, `PINNED_0001_SHA256` pins only the first migration), so adding `email_outbox` and its migration needs no edit. QA confirms the NUT-12 suite (`tests/acceptance/nut-12`, `tests/integration`) is green with `git diff origin/master -- tests/acceptance/nut-12` empty. The title text "none at STORY-01.02" in AC1-05 is stale but harmless. If a NUT-12 test does need an edit, it is a test defect that QA fixes before the merge | S | Green run, empty diff |
| X-03 | Harness safety (NUT-12 X-01) still refuses a non-local host; NUT-13 integration tests use their own database and leave the developer's local data untouched | U + I | Abort message, counts |
| X-04 | Seed-data scan (NUT-12 AC7): any helper or fixture that inserts outbox rows and lives under `tests/fixtures`, `tests/factories` or `prisma/seed` uses only `example.test` (and `resend.dev` test recipients). `prisma/seed/preview.ts` does not insert outbox rows (preview starts empty, sprint plan "No messages yet") | U | Scan result |
| X-05 | Privacy grep: `to_address`, `toAddress`, `bodyText` appear only in the schema, the repository, the adapters and the page; no `console.*` call anywhere in `src/server/email`, the repository or the page that takes address, subject or body | S | Grep table |
| X-06 | Secrets: Gitleaks green; `git grep` finds no key-shaped value, no real provider host in config; docs and tests use `example.test` | CI + S | Scan output |
| X-07 | Docs as test: README or `.env.example` comments tell how to choose the transport and where the mailbox is; every command copied literally works (local `EMAIL_TRANSPORT=outbox`, open `/dev/outbox`) | S | Terminal log |
| X-08 | Coverage gate (NUT-11 AC5) unchanged: email code lives in `src/server`, outside the `src/lib/**` gate; if the developer places pure helpers in `src/lib` (link detection, address validation) they carry tests at 80 % per file | S | Coverage table |
| X-09 | PR scope (the D-017 rule): `git diff --stat origin/master...HEAD` lists only the story's files: `src/server/email/*`, `src/server/repositories/email-outbox.ts`, `src/app/dev/outbox/*`, `src/components/ui/table.tsx`, `prisma/schema.prisma` plus one new migration folder, `src/server/config/env*.ts` and their tests, `.env.example`, `src/messages/en.json`, `package.json` and the lockfile (`resend` only), tests. No ledger or governance file. A breach is a Minor scope observation for reviewer-standards, not a QA failure | S | Diff stat |
| X-10 | Env fixtures: `playwright.config.ts`, `.github/workflows/ci.yml` and the Vitest env keep `EMAIL_TRANSPORT=outbox` with no Resend variable; if the developer changes them the diff is reviewed so nothing weakens the NUT-11 and NUT-12 specs | S | Diff |

### 12.2 Security and non-functional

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

## 13. Checks only Santhosh can do on the Vercel preview (NUT-12 is merged; after the fork is synced)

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

## 14. Test data and environment

- Node 24, Windows 11 Git Bash locally; `ubuntu-latest` and the `postgres:17` service container in CI. Ports for extra
  server processes: free ports other than 3000-3010, 3100, 3199, the developer's compose port and 55460.
- Execution runs under the shared build lock named in the orchestrator brief of 2026-12-11: `npm run build` and `npm run test:e2e` for this story only while holding it. Every spawned server gets a clean `env` object, and no `.env*` file may exist in the project root (AC9-09).
- Addresses: `example.test` only (plus `delivered@resend.dev`, `delivered+tester1@resend.dev`, `bounced@resend.dev` where
  the story names them). Sentinels `SENTINEL_*` sit inside otherwise plausible values. Fake secrets are assembled at
  runtime so no committed test text trips Gitleaks and none looks like a provider key.
- Tools to check at execution: Docker Desktop and `docker compose`, `psql` via `docker exec`, Playwright Chromium,
  `@axe-core/playwright` 4.14.1 (installed by NUT-14), `gitleaks` (else CI evidence). Missing tools are reported as tooling gaps.

## 15. Evidence expected in the test report

AC matrix (AC ID, test IDs above, Pass/Fail, evidence); the decision table D1..D7 with measured counts (D7 is AC-9); full `npm test`
(integration run counts, skipped = 0) and `npm run test:e2e` output; terminal logs for AC5-01, AC9-03, AC6-06, AC7-08 and the AC9-08 sensitivity run;
the log-capture proof for AC6-05 (non-empty) next to AC6-06 (clean); the unedited NUT-12 acceptance run (X-02); axe results;
defect list (Jira Bug plus GitHub issue); the section 13 table with "run by Santhosh / not run" per row.

## 16. Open questions and issues for other roles

All eleven questions of 0.1 were answered by the product-owner on 2026-12-04 (Jira comment 13965) and are folded into the cases above. **No question is open and none blocks the story.**

| 0.1 | Answer | Applied in |
|-----|--------|------------|
| OQ-1 | AC-5 split; AC-9 added for the unset or invalid `APP_ENV` (exit-code check, not a 404 check) | sections 7 and 11 |
| OQ-2 | Provider failure on preview still writes the copy; copy failure after provider success is `ok`, logged by code only | AC3-05, AC3-06, AC3-09 |
| OQ-3 | Newest 100 rows, and the page says so | AC4-10, AC4-22 |
| OQ-4 | Timeout 10 s; 429 gives `RATE_LIMITED` with `retryAfter`, everything else `INTERNAL` | AC6-01, AC6-03, AC6-13 |
| OQ-5 | This story adds `table` with the shadcn CLI; NUT-14 gets none | AC4-16, AC4-20 |
| OQ-6 | Only `http` and `https` are linked | AC4-05 |
| OQ-7 | Empty or whitespace-only is missing; no provider-prefix check | AC7-03, AC7-05 |
| OQ-8 | Injectable clock, deleted count returned, positive integer only | AC8-01, AC8-02, AC8-05, AC8-11 |
| OQ-9 | `@axe-core/playwright` comes from NUT-14 (installed) | NFR-02 |
| OQ-10 | NUT-12 acceptance tests are already data-driven; nothing to change | X-02 |
| OQ-11 | `noindex` metadata and a code comment on the route | AC4-19 |

### Assumptions made by this design (none blocking; each is confirmed or corrected when the code lands)

| ID | Assumption | Cases |
|----|------------|-------|
| A-1 | `retryAfter` comes from the provider's `retry-after` header when present, otherwise a documented default; positive integer seconds. The story says only "with `retryAfter`" | AC6-13 |
| A-2 | The cap note may show always or only when rows are cut off; the text must be true | AC4-10 |
| A-3 | Whether a bad `days` or `now` throws a typed error or returns a failure Result is the developer's choice; either passes if nothing is deleted | AC8-05, AC8-11 |
| A-4 | A provider timeout maps to `INTERNAL` (the decision names only 429 and "everything else") | AC6-03 |
| A-5 | Upper-case `HTTPS://` and trailing punctuation in URLs are the developer's choice inside the AC; recorded | AC4-04, AC4-05 |
| A-6 | Subject and text length caps and the `EMAIL_FROM` shape are unspecified; recorded as observations | AC1-08, AC7-06 |

### Issues for other roles

| To | Item |
|----|------|
| developer | Four risk signals from the design: (1) Prisma's default `DateTime` is `timestamp(3)` without zone, so use `@db.Timestamptz` (AC1-03, AC8-08); (2) the whitespace rule is new code, the existing filter drops only `""` (AC7-03); (3) `/dev/outbox` must be dynamic and answer 404 on the first response, not a streamed 200 (AC4-12, AC5-01); (4) do not reuse the `/dev/components` gate for the outbox, the two differ (AC5-07). The e2e specs of NUT-11 to NUT-15 are never edited by QA, and QA never edits the developer's tests |
| solution-architect | None. Architecture §4 C14, §5.1, §10 and D-016 match the story. Note for S2: AC6-11 (idempotency key for a lost provider response) is an observation, not a requirement here |
