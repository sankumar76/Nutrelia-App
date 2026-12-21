# Test Cases: NUT-98 / STORY-02.11 Preview outbox hardening (enabler: C45, C42, C46, D-030)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-21, design only: no code, no builds, no servers and no tests were run for this document) |
| Story | NUT-98, 7 ACs (AC-1..AC-7), Sprint 2 lane A rank 4, 8 points, Jira status Ready For Dev, sub-tasks NUT-131..138 (T1..T8; NUT-99..106 are closed duplicates). Developer branch will be `feat/NUT-98-...`; this branch (`qa/NUT-98-test-design`) holds documents only |
| Sources read | Jira NUT-98 (ACs, Dev Context, comments to 2026-12-21); architecture sections 4 (C14), 5.3 "Database time zone", 8 "Sign-up throttle", "Preview outbox: synthetic recipients only", "Outbox retention without a scheduler", "Developer pages", 13 test strategy (v1.0.24 on `master` at `08eb44b`); ux-spec 4.7.1 and 4.6; `docs/07-qa/test-plan.md` v0.3 and `NUT-97-test-cases.md` (style, shared helpers); repo at `08eb44b` (`src/server/email/*`, `src/server/services/{email,outbox,auth-service,throttle}.ts`, `src/server/repositories/email-outbox.ts`, `src/actions/auth.ts`, `src/proxy.ts`, `src/server/config/env-schema.ts`, `src/app/dev/outbox/page.tsx`, `tests/integration/email-outbox.test.ts`, `tests/acceptance/nut-13/db-outbox.test.ts`, the preview-variant e2e specs). `.env*` files were not read (project rule); the `.env.example` conditions below are verified by a Vitest static test at execution |
| Depends on | NUT-97 (merged, `08eb44b`), NUT-149 / C41 UTC sessions (Done), NUT-17, NUT-13 (done). Gates that affect testing: section 4 |
| Levels | U = unit (Vitest, node), I = integration (Vitest + real PostgreSQL 17, no DB mocks), A = acceptance / static scan (Vitest, node), E = e2e (Playwright). Engines: `node`, `C` = Chromium once, `3E` = Chromium, Firefox, WebKit (architecture 9.2 tactic 2: request-only and header-only specs run once on Chromium; the register message and `/dev` rendering run on all three) |

Priority: P1 = must pass for ACCEPT, P2 = should pass, P3 = informative. Conditions per AC are numbered `ACn-nn`; cross-cutting ones `X-nn`.

## 0. Risk signals up front (what I expect to fail first)

| # | Signal | Why | Where tested |
|---|--------|-----|--------------|
| R1 | **Making `DEV_PAGES_KEY` required on `preview` breaks every existing preview fixture.** Many tests build a preview env without it: `tests/acceptance/nut-11/ac6`, `nut-12/{ac3-ac4-vercel-build,architecture-v104,round2-reverify}`, `nut-13/{ac7-ac9-env,round2,static-checks,ac1-ac3-ac6-sender,db-outbox}`, `nut-14/ac7-ac8-ac9-source`, `nut-149/ac1-migration`, `nut-17/ac2-ac3-ac4-rules`, `nut-18/{ac8-seed,c24-seed-guard}`, `nut-97/{ac13,source-scans}`, `tests/integration/{auth-harness,qa-nut-97-signup-*,rate-limit-signup,seed-demo,seed-guard}`, `tests/scripts/vercel-build.test.ts`, `tests/support/qa-app.ts`; and every e2e spec that starts a `preview` variant server and then reads `/dev/*` (`nut-13-dev-outbox`, `nut-13-qa-gate` D3/D6, `nut-14-qa-components`, `nut-15-app-shell-preview`, `nut-15-qa-banner-cookie`) now gets 401 | AC-6 (T7) | X-01 |
| R2 | **Leaked `GLOBAL` reservation on a refused preview address = denial of registration.** On a hosted env the `GLOBAL` row is inserted as `success: true` before the preview check. If the new check returns before the `finally { settle(false) }` path, 30 refused attempts in 24 h block every real sign-up (strict cap, architecture 8) | AC-4 order | AC4-17, AC4-18 |
| R3 | **Order leaks enumeration.** A lookup (`emailExists`, `usernameExists`, common-password list) before the preview check would let `taken@gmail.com` and `new@gmail.com` differ | AC-4, NFR-20 | AC4-09..AC4-12 |
| R4 | **Predicate bypass classes:** suffix tricks (`example.com.evil.io`), prefix tricks (`notexample.com`), trailing dot, case, Unicode look-alikes, two `@`, comma or space lists, `+label` spellings, `resend.dev` look-alikes (`myresend.dev`, `resend.dev.evil.io`), bare TLD | AC-1 | AC1-xx, differential fuzz AC1-60 |
| R5 | **Proxy gate bypass or fail-open:** encoded first segment (`/%64ev`), case (`/DEV`), malformed percent-encoding making `decodeURIComponent` throw (500 or fall-through), RSC / prefetch / Server Action / HEAD / OPTIONS, `x-middleware-subrequest` spoof, header over 1 KiB, gate placed after the CSP step so a 401 lacks CSP and security headers, `/dev-tools` or `/developer` wrongly gated (prefix trap) | AC-6 | AC6-xx |
| R6 | **Purge on write deletes what other tests expect, or fails the send.** Old-row fixtures in `tests/integration/email-outbox.test.ts` and `tests/acceptance/nut-13/db-outbox.test.ts` (rows 8 d old) followed by a send; a purge error that turns an accepted send into a failure; a purge that runs before the insert | AC-5 | AC5-xx, X-02 |
| R7 | **DEF-015 contract change reaches more than the one file the story names.** QA's own `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08 has four zone cases (UTC, Kolkata, Los Angeles, Kiritimati) that set the zone through the connection URL. After the query-builder rewrite the three non-UTC cases will fail, correctly | AC-5, AC-7 | section 6 |
| R8 | **PII in logs and files:** an address, domain or subject in the refused-send log, in a new register log event, in the purge-failure line, in `auth_attempt` (HMAC only), or in the Basic credential echo of a 401 | AC-2, AC-4, AC-6, NFR-04, NFR-20 | PV-xx |
| R9 | **Hosted-throttle side effects in the preview e2e.** The variant server is hosted (`isHostedEnv`): a missing `x-forwarded-for` falls into one shared `IP` key (10 per hour) and `GLOBAL` caps successes at 30 per 24 h, so three engines with several registrations each can trip the throttle and show the throttle copy instead of the preview message | AC-4 e2e, AC-7 | section 3 data, AC4-30 |
| R10 | **Read filter runs after the newest-100 query by design.** 100 recent real-looking rows hide older synthetic ones. Documented, not a defect; recorded so nobody "fixes" it into a second query | AC-3 | AC3-07 |
| R11 | **Same-file overlap:** `src/proxy.ts` (NUT-116), `src/messages/en.json`, `src/actions/auth.ts`. A merge that keeps both edits can still reorder the gate relative to the percent-encoding rewrite | AC-6 | AC6-14 |
| R12 | The `fieldErrors.to` value `Email.recipientNotAllowed` is a message key; existing precedent `Email.fieldInvalid` has a text in `en.json`. A key with no text is an i18n defect when 02.03 shows it | AC-2 | AC2-18 |

## 1. Approach

- **Techniques:** equivalence partitioning and boundary values (domain classes, header length 1024/1025, key length 42/43, retention cutoff -1 ms / 0 / +1 ms, 100/101 rows); decision tables (transport x recipient class, `APP_ENV` x key set x credentials, `APP_ENV` x address class); error guessing (encodings, headers, Unicode, parser differentials); a differential check of the predicate against an independent QA oracle written from the AC text.
- **Own oracle.** `tests/acceptance/nut-98/oracle.ts` (QA, imports nothing from `src/server/email/`): a label-splitting reference implementation of the AC-1 rule plus a seeded generator of addresses. A wrong predicate cannot make both sides agree.
- **Black-box sender level** (test plan section 11): `createEmailSender` with the real adapters, `vi.mock("resend")` and the real PostgreSQL outbox; capture of console, stdout and stderr with `tests/acceptance/nut-13/capture.ts`. No test calls the live provider or the Resend connector.
- **Register action:** `registerAction` called in Vitest with `next/headers`, `next/navigation` mocked, on a real database per file (NUT-17 / NUT-97 harness `tests/integration/auth-harness.ts`), with the statement recorder `tests/support/sql-recorder.ts` and the Argon2 counter of NUT-97 for order evidence, plus the real wire in Playwright on a `preview` variant server (`e2e/support/variant-server.ts`).
- **Time is moved, never slept:** rows are created with explicit `createdAt`; the read filter and purge use `vi.useFakeTimers` or an injected `now` where the unit takes one.
- **Request-level gate tests** use `node:http` for raw request targets (`//dev`, `/./dev`), Playwright `request` for the rest (test plan section 13: Playwright resolves `//host/x` as a URL).
- **Developer tests are not rewritten.** QA files (section 7) cover the same ACs from the outside plus the cross-cutting checks. QA edits only QA-owned specs; developer-owned specs that the change breaks go back to the developer as a fix item.

## 2. Open questions and assumptions

Questions go to `product-owner` (PO) unless named. None blocks the developer from starting; each says which tests are tagged `PENDING-OQ-n` until ruled. No answer is invented.

| ID | Question | Owner | Needed by | QA assumption until ruled | Tagged cases |
|----|----------|-------|-----------|---------------------------|--------------|
| QA-OQ-1 | **Precedence with other field errors.** ux-spec 4.7.1 says the preview message "appears together with the other field errors of the same submit". AC-4 says the check runs after Zod and the throttle and **before** the common-password check and every lookup, and (architecture 8) a failing Zod parse returns first. Under that order the preview message can never appear with a Zod error (short password, bad User ID), a common-password error or a taken-User-ID error. Which wins? | PO + ux-expert | Before T5 (about day 7) | The AC order is binding: gmail address plus a short password shows only the Zod errors (not the preview message); gmail address plus a common password or a taken User ID shows only the preview message. The AC order also keeps the User ID lookup unreachable for a refused address (no enumeration) | AC4-13, AC4-14, AC4-15 |
| QA-OQ-2 | **Where does the preview check live?** AC-4 says "in the register action", but the NUT-97 throttle (step 2 of the order) runs inside `registerUser` (`auth-service.ts`), after the age check. Between the throttle and the common-password check there is only `createAccount`. Placement decides whether the check is inside the `try / finally { decision.settle(created) }` (R2). Not a product question | solution-architect / developer (Dev Record) | T5 start | Tests act at `registerAction` with a real database, so they hold wherever it lives; AC4-17 / AC4-18 fail if the `GLOBAL` reservation is not released | AC4-17, AC4-18 |
| QA-OQ-3 | **Scope and boundary of the 7-day rules.** AC-3 and AC-5 are phrased "on the preview". The architecture says: purge on write and the 7-day read filter apply wherever `OutboxStore.add` / `listOutboxMessages` run (no env branch), and only the **synthetic-address** filter is preview-only. Is a row exactly 7 days old listed (retention is "strictly older" in the purge)? | PO | T3 / T4 | Architecture wins: the 7-day filter and the purge apply on `local`, `ci` and `preview`; the synthetic filter on `preview` only; a row exactly at the cutoff is listed and kept | AC3-05, AC3-06, AC3-08, AC5-02 |
| QA-OQ-4 | **AC-1 gaps (fail closed unless ruled).** (a) a bare reserved name with no dot (`a@test`, `a@localhost`, `a@example`): "under `.test`" or not? (b) `delivered+@resend.dev` (empty label) and the label alphabet and length (`delivered+a.b-c_d`, 200-char label); (c) non-string input to the exported function; (d) leading or trailing whitespace on the address | PO (a, b, d), developer (c) | T1 | (a) false, (b) empty label false, any other label up to the 254-char address limit true if it has no `@`, whitespace or control characters, (c) false and never throws, (d) false (the predicate does not trim; Zod trims before) | AC1-33, AC1-37, AC1-38, AC1-41, AC1-42 |

Assumptions (recorded, not questions):
- **A-1** `APP_ENVS` is `local | ci | preview`; there is no `production` value yet (HS-4: no Production before G8). "Not preview" is therefore tested on `local` and `ci`; a source scan proves the check is `=== "preview"`, so a later `production` value stays unaffected.
- **A-2** The 401 of AC-6 follows architecture "Developer pages: Behaviour" exactly (status, `WWW-Authenticate` text, `Cache-Control: no-store`, CSP and fixed headers, empty body, header limit 1 KiB, user part ignored). AC-6 says only "access is refused".
- **A-3** The purge-failure line (AC-5) has no stated text; the developer fixes it and names it in the Dev Record. QA asserts: exactly one line, constant (identical for two different failures), no address, subject, row, SQL, connection string or error text.
- **A-4** `DEV_PAGES_KEY` on `local` / `ci` is optional but, when set, must satisfy the same 43-character minimum (the natural reading of "optional").
- **A-5** The AC-2 failure is built on the existing key pattern (`Email.fieldInvalid` has its text in `en.json`): `Email.recipientNotAllowed` must also resolve to a text. The calling flows that map it (reset request AUTH-04, resend AUTH-03) belong to STORY-02.03 / 02.04; this story tests the sender's result only.
- **A-6** The C44 guard (QA-owned, gate-log C44) is not on `master` at `08eb44b`, so QA writes it in the execution phase with exactly two allowed files (`src/server/health.ts`, `prisma/seed/preview.ts`), ignoring `*.test.ts(x)` files (`src/app/api/live/route.test.ts` uses raw SQL in a test).

## 3. Test data (synthetic only, D-005)

| Name | Value | Use |
|------|-------|-----|
| Synthetic recipients (true) | `a@example.test`, `A@Sub.Example.ORG`, `n@example.com`, `n@example.net`, `n@example.org`, `n@deep.sub.example.com`, `n@x.invalid`, `n@x.example`, `n@x.localhost`, `delivered@resend.dev`, `bounced+t1@resend.dev`, `Complained+X@Resend.DEV`, `suppressed+a+b@resend.dev` | Routing, predicate, register |
| Real-looking (false) | `a@gmail.com`, `name@gmail.com`, `a@example.co.uk`, `a@testing.com`, `a@resend.dev`, `x@notexample.com`, `a@example.com.evil.io`, `a@example.test.`, `a@myresend.dev`, `a@resend.dev.evil.io`, `delivered@sub.resend.dev`, `deliveredx@resend.dev`, `delivered.x@resend.dev`, `a@exаmple.com` (Cyrillic a), `a@example.com` written with fullwidth letters | Refusal paths. Only reserved names and the provider's test sinks are used as "real-looking" stand-ins; `gmail.com` and `testing.com` appear only inside strings and are never sent to |
| Parser tricks (false) | `a@example.com@gmail.com`, `a@gmail.com@example.com`, `"a@example.com"@gmail.com`, `a@example.com,b@gmail.com`, `a@example.com;b@gmail.com`, `a@example.com b@gmail.com`, `<a@example.com>`, `Name <a@gmail.com>`, `a@example.com\n`, ` a@example.com`, `a@example.com\u0000` | Predicate and sender |
| Subjects and bodies | `Verify your email`, body with `https://example.test/verify?t=SENTINEL_LINK_1`; marker strings `QA98_ADDR_SENTINEL`, `QA98_SUBJ_SENTINEL` for log scans | Routing, logs |
| Sign-up data | harness constants from `tests/integration/auth-harness.ts` (User IDs `qa98_<n>`, password constant, adult date of birth), under-18 date of birth for the precedence cases, common password from the repository's list for AC4-13 | Register |
| Client IPs | RFC 5737 / 3849 documentation ranges (`192.0.2.x`, `198.51.100.x`, `203.0.113.x`, `2001:db8::/32`), a different value per test in the e2e `x-forwarded-for` header | Hosted throttle isolation (R9) |
| Key | throwaway `DEV_PAGES_KEY` built at run time (43+ random base64 chars, `crypto.randomBytes(32)`), second throwaway as the "wrong" key, sentinel `QA98_KEY_SENTINEL` suffix test: never committed, never in a fixture file | C46 |
| Row ages | `now - 7 d - 1 min`, `now - 7 d - 1 ms`, `now - 7 d`, `now - 7 d + 1 ms`, `now - 8 d`, `now - 1 h` | AC-3, AC-5 |

## 4. Preconditions and readiness gates (when each group can run)

| ID | Check | Needs | Status at design time |
|----|-------|-------|-----------------------|
| G-1 | NUT-97 on `master` (shared `registerAction`, throttle, harness helpers) | `git log origin/master` | **Met** (`08eb44b`) |
| G-2 | NUT-149 / C41 on `master` (UTC sessions) before AC5-03..AC5-10 and AC7-06 | `tests/integration/database-timezone.test.ts`, `tests/config/session-zone-guard.test.ts` green | **Met** (NUT-149 Done) |
| G-3 | C65 (PO text of section 7.2 transcribed) before NUT-98 goes In Progress | Jira | Met per story text (2026-12-15); the orchestrator holds the transition |
| G-4 | PR #95 (C54 (a)) on `master` / in the branch before any merge (D-039 (3)) | `git log` | Not checked here; checked at the story gate |
| G-5 | `DEV_PAGES_KEY` set in Vercel Preview before the first sync with this code (C67, Santhosh) | Santhosh | Open, outside CI; build fails closed if missing |
| G-6 | NUT-116 (`src/proxy.ts` overlap): whichever merges second merges `origin/master` first | git | Open; AC6-14 re-run after the merge |
| G-7 | Local database `nutrelia-db` migrated (`npx prisma migrate deploy`), shared build lock held for build and e2e runs | test plan sections 9, 10 | Per run |

## 5. Test conditions per AC

### A. Sender and read path (C45)

#### AC-1 `isSyntheticRecipient` (T1, P1). Decision table, unit, `node`

Each group below is one table-driven `it.each` named with its ID. Expected result in the last column.

| ID | Group and inputs | Lvl | Result |
|----|------------------|-----|--------|
| AC1-01 | The three AC "true" examples: `a@example.test`, `A@Sub.Example.ORG`, `delivered+t1@resend.dev` | U | true |
| AC1-02 | The seven AC "false" examples: `a@gmail.com`, `a@example.co.uk`, `a@testing.com`, `a@resend.dev`, `x@notexample.com`, `a@example.com.evil.io`, `a@example.test.` | U | false |
| AC1-03 | `example.com`, `example.net`, `example.org` exactly, with local parts `a`, `A`, `a.b`, `a+b`, `a_b`, `a-b`, 64 chars | U | true |
| AC1-04 | Subdomains of the three: `a@x.example.com`, `a@a.b.c.example.net`, `a@WWW.EXAMPLE.ORG` | U | true |
| AC1-05 | Reserved TLDs, any depth: `a@x.test`, `a@x.y.test`, `a@x.example`, `a@x.invalid`, `a@x.localhost`, `a@example.test`, `a@EXAMPLE.TEST` | U | true |
| AC1-06 | Case folding: every spelling `Example.COM`, `eXaMpLe.NeT`, `X.TEST`, `DELIVERED@RESEND.DEV`, `Bounced@Resend.Dev` | U | true |
| AC1-07 | The four sinks `delivered`, `bounced`, `complained`, `suppressed` at `resend.dev`, bare and with `+t1`, `+label.with.dots`, `+a+b` | U | true |
| AC1-08 | Registrable look-alikes of example: `a@example.co.uk`, `a@example.com.au`, `a@example.co`, `a@example.de`, `a@example.io`, `a@example.org.uk` | U | false |
| AC1-09 | Prefix and suffix tricks: `a@notexample.com`, `a@myexample.org`, `a@example-com.net`, `a@examplecom.net`, `a@xexample.net`, `a@example.comm`, `a@example.net.evil.io`, `a@example.org.evil.test.io`, `a@evil.io.example.com.io` | U | false |
| AC1-10 | Reserved-TLD look-alikes: `a@testing.com`, `a@x.tests`, `a@x.testx`, `a@x.test.com`, `a@x.examples`, `a@x.invalids`, `a@x.localhosts`, `a@x.localhost.com`, `a@test.com`, `a@invalid.com`, `a@localhost.com` | U | false |
| AC1-11 | Trailing dot (fail closed) on every class: `a@example.com.`, `a@x.test.`, `a@x.invalid.`, `delivered@resend.dev.` | U | false |
| AC1-12 | Leading dot and empty labels: `a@.example.com`, `a@example..com`, `a@..test`, `a@x..test`, `a@.test` | U | false |
| AC1-13 | `resend.dev` is only the four sinks: `a@resend.dev`, `info@resend.dev`, `delivered2@resend.dev`, `xdelivered@resend.dev`, `delivered.x@resend.dev`, `delivered-x@resend.dev`, `a@sub.resend.dev`, `delivered@sub.resend.dev`, `delivered@myresend.dev`, `delivered@resend.dev.evil.io`, `delivered@resend.devx`, `delivered@resend.de` | U | false |
| AC1-14 | The sink local part is case folded and `+` splits only at the first `+`: `DELIVERED+X@resend.dev` true; `delivered++x@resend.dev` per QA-OQ-4 (b) | U | true / pending |
| AC1-15 | Sink local part on a reserved domain is just a domain match: `delivered+t1@example.test` | U | true |
| AC1-16 | Two or more `@`: `a@example.com@gmail.com`, `a@gmail.com@example.com`, `@@example.com`, `a@@example.com` | U | false |
| AC1-17 | No `@`, empty local part, empty domain: `example.com`, `@example.com`, `a@`, `` (empty string), `@` | U | false |
| AC1-18 | Quoted and display forms: `"a@example.com"@gmail.com`, `"a b"@example.com`, `<a@example.com>`, `Name <a@gmail.com>`, `a@example.com>` | U | false |
| AC1-19 | Lists: `a@example.com,b@gmail.com`, `a@example.com;b@gmail.com`, `a@example.com b@gmail.com`, `b@gmail.com,a@example.com` | U | false |
| AC1-20 | Whitespace and control characters at either end or inside: space, tab, `\n`, `\r\n`, NUL, DEL, `\u2028`, NBSP (`\u00a0`) | U | false (QA-OQ-4 (d)) |
| AC1-21 | Unicode look-alikes in the domain: Cyrillic `а`/`е`/`о`, Greek omicron, fullwidth `example.com` letters, dotless i, Kelvin sign `K`, ligature `ﬁ`, combining marks, right-to-left override | U | false for every non-ASCII domain |
| AC1-22 | IDN and punycode: `a@xn--exmple-cua.com`, `a@xn--example.test` (ASCII, reserved TLD, accepted as a domain match) , `a@example.xn--p1ai` | U | false, true, false |
| AC1-23 | Non-ASCII local part on a synthetic domain: `é@example.com`, `用户@example.test` | U | true (the domain decides; the local part is not part of the rule). Recorded as an observation if the developer rejects: either is acceptable if consistent and fail closed |
| AC1-24 | IP-literal and numeric domains: `a@[192.0.2.1]`, `a@192.0.2.1`, `a@[IPv6:2001:db8::1]` | U | false |
| AC1-25 | Pure function: same input twice gives the same output; the input string is not mutated; no network, no file, no clock, no env read (spy on `fetch`, `fs`, `process.env` access in a scoped test) | U | holds |
| AC1-26 | Maximum length: 254-character address on `example.com` (true), 255 characters (still decided by the domain rule, no throw), a 100,000-character string of `a` and a 100,000-character string of `.a` repeated (finishes in under 50 ms each: no catastrophic backtracking) | U | no throw, fast |
| AC1-27 | Non-string input from untyped callers: `undefined`, `null`, `42`, `{}`, `[]`, `Symbol()` (cast through `unknown`) | U | false, never throws (QA-OQ-4 (c)) |
| AC1-28 | Embedded NUL and CRLF header injection forms: `a@example.com\r\nBcc: x@gmail.com`, `a@example.com%0d%0a` | U | false |
| AC1-29 | Prototype and locale traps: `__proto__@example.com`, `constructor@example.com` (true, ordinary local parts), run under `LANG=tr_TR` and `LC_ALL=tr_TR.UTF-8` in a child process: `I` lower-cases to dotless `ı`, so `DELIVERED@RESEND.DEV` must still be true and `EXAMPLE.COM` true (the function must not depend on the process locale) | U | true |
| AC1-30 | Sub-lists of the AC prose: for `.test`, `.example`, `.invalid`, `.localhost` one address each at depth 1 and 3 | U | true |
| AC1-31 | The bare reserved TLD as a whole domain (`a@test`, `a@example`, `a@invalid`, `a@localhost`) | U | false (QA-OQ-4 (a), `PENDING-OQ-4`) |
| AC1-32 | `example` as a TLD versus `example` as a label: `a@example.example` true (TLD rule), `a@example.test` true, `a@example` false | U | per above |
| AC1-33 | The three AC-1 domains with a port or path: `a@example.com:25`, `a@example.com/x`, `a@example.com?x`, `a@example.com#x` | U | false |
| AC1-34 | Local part boundary: 64-char local part true, 65 per sender validation not the predicate (predicate returns by domain only) | U | true |
| AC1-35 | `toLowerCase` once, not `toLocaleLowerCase`: source scan of `email-policy.ts` | A | no `toLocale*` |
| AC1-36 | Module hygiene: file starts with `import "server-only"` like the rest of `src/server/email/`; no other file under `src/components/**` or a `"use client"` file imports it (extends the client-boundary lint check); no domain literal of this predicate in any file under `src/components/` | A | holds |
| AC1-37 | Sink label edge cases per QA-OQ-4 (b): `delivered+@resend.dev` (empty), 200-char label, label with `@`-free punctuation `+a.b-c_d`, label with a space | U | pending, see OQ |
| AC1-38 | Single source: `git grep` for the strings `"example.net"`, `"resend.dev"`, `".invalid"`, `"localhost"` in `src/` finds them only in `email-policy.ts` (and en.json copy if any); the register action and the sender import the function, no second list (AC-4 "one function, no second domain list") | A | holds |
| AC1-39 | Not a pattern: `example.*` never appears as a regex or `startsWith("example.")` in `email-policy.ts` | A | holds |
| AC1-40 | The `server-only` import does not stop the unit test from running under Vitest (the existing `email-policy.test.ts` pattern) | U | runs |
| AC1-41 | `a@test.` , `a@localhost.`, `a@.test` (bare names with dots) | U | false |
| AC1-42 | Input is exactly one `+` before the sink domain separator in odd places: `+delivered@resend.dev`, `delivered@+resend.dev` | U | false |
| AC1-60 | **Differential fuzz (P1).** 20,000 addresses built from a seeded generator (labels from `example, com, net, org, test, invalid, localhost, resend, dev, evil, io, co, uk, notexample, testing, delivered, bounced, complained, suppressed, xn--a`, random case, random trailing dot, optional `+label`, optional second `@`, optional leading or trailing space) compared with the QA oracle. Any disagreement is reported with the shrunk input. A second pass asserts: whenever the function returns true, the QA oracle finds exactly one `@` and a domain from the allowed set | U | 0 disagreements |

#### AC-2 `createEmailSender` routing (T2, P1)

Setup: the real adapters, `vi.mock("resend")` counting SDK constructions and `emails.send` calls, in-memory and PostgreSQL outbox variants, `APP_ENV` and `EMAIL_TRANSPORT` stubbed per case. A "pass" always checks four things: result, SDK calls, rows written, captured log lines.

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC2-01 | **Decision table (P1).** `APP_ENV=preview`, both transports, each recipient class: sink, reserved domain, real-looking, malformed, parser trick. Expected per architecture table: sink + outbox = 1 row, `ok`; sink + resend = 1 SDK call + 1 row, result is Resend's; reserved + outbox = 1 row, `ok`; reserved + resend = **1 row, 0 SDK calls**, `ok`; real-looking (either transport) = 0 rows, 0 SDK calls, `VALIDATION` | I | node | 10-cell table with counts |
| AC2-02 | Real-looking recipient, `EMAIL_TRANSPORT=outbox`: result is `{ ok: false, error: { code: "VALIDATION", fieldErrors: { to: ["Email.recipientNotAllowed"] } } }`, never `ok: true`; `email_outbox` count unchanged | I | node | Result, row count |
| AC2-03 | Same with `resend`: the SDK `send` is never called, even when `vi.mock("resend")` is set to succeed; row count unchanged | I | node | Mock counters |
| AC2-04 | **One fixed log line.** Exactly one captured line equals `email: preview recipient refused`, in any stream; it contains no address, local part, domain, subject, body, idempotency key, or request data (sentinel scan with `QA98_ADDR_SENTINEL` in the local part and subject) | I | node | Capture, sentinel scan |
| AC2-05 | The refused result and every serialised form of it (`JSON.stringify`, `String(error)`, `error.cause` if any) hold no address or domain | I | node | Scan |
| AC2-06 | Reserved domain + `resend` on the real database: one row with `to_address` as given (case preserved), zero SDK calls, result `ok`, no refused line | I | node | Row, mock counters |
| AC2-07 | Sink + `resend`: one SDK call with the original message and idempotency key unchanged, one outbox copy; when the SDK reports an error the result is that error and the copy is still written (NUT-13 AC-3 behaviour retained) | I | node | Mock, row |
| AC2-08 | Sink + `outbox`: exactly one row (the transport row; no second copy writer) | I | node | Row count |
| AC2-09 | Order: a message that fails `validateMessage` (bad address, CRLF in subject, 20,001-char body) gets its existing validation result (`fieldErrors` with `Email.fieldInvalid` for the failing field), no refused-recipient line, no row, no SDK call. A real-looking address with a bad subject reports the subject field only | I | node | Result, capture |
| AC2-10 | Local and CI unchanged (`APP_ENV=local`, `ci`, both transports): a real-looking recipient is delivered as before (outbox row; SDK called once; no copy; no refused line). Includes `a@example.co.uk` and `a@gmail.com` | I | node | Counts |
| AC2-11 | The predicate is applied once per send, after `validateMessage` and around both transports: spy shows one call per `send`; a source scan shows `isSyntheticRecipient` imported by `create-email-sender.ts`, not by `outbox-adapter.ts` or `resend-adapter.ts` | U / A | node | Spy, scan |
| AC2-12 | Refusal is final: no retry, no queue, no row in any table. Row counts of every table before and after a refused send are equal (enumerate `pg_tables`, count each) | I | node | Table snapshot |
| AC2-13 | 50 parallel sends (25 synthetic, 25 real-looking, mixed transport cases) on preview: rows equal the synthetic count, SDK calls equal the sink count, every refused result is `VALIDATION`, nothing throws | I | node | Counts |
| AC2-14 | Database unreachable and a real-looking recipient: the refusal is returned from the predicate without touching the database (still `VALIDATION` within 1 s), not `INTERNAL` | I | node | Result, time |
| AC2-15 | Database unreachable and a synthetic recipient: `INTERNAL` as before (NUT-13 AC-1), log holds no address | I | node | Capture |
| AC2-16 | Mixed-case synthetic recipient `A@Example.ORG` is accepted and stored unchanged (the repository does not lower-case) | I | node | Row |
| AC2-17 | The predicate result does not depend on the idempotency key, subject or body (property over 200 random values) | U | node | Property |
| AC2-18 | `Email.recipientNotAllowed` resolves to a non-empty text in `src/messages/en.json` under `Email` (A-5); no other new key lacks a text (the existing message-file test passes) | A | node | `tests/config/message-files.test.ts` + QA check |
| AC2-19 | Preview environment decided from the validated env passed to `createEmailSender`, not from request data: a request header or cookie named `APP_ENV` / `x-app-env` has no effect on a `ci` sender (e2e variant server, real wire, Chromium) | E | C | Request pair |

#### AC-3 `listOutboxMessages` read path (T3, P1)

Setup: real database, rows inserted with the query builder and explicit `createdAt`; `APP_ENV` stubbed per case.

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC3-01 | Preview: a hand-seeded row to `a@gmail.com` (subject and body with sentinels) is never in the result | I | node | Result |
| AC3-02 | Preview: rows to synthetic addresses are listed, newest first, equal timestamps by id descending (existing ordering kept) | I | node | Order |
| AC3-03 | Preview: mixed set of 10 real-looking and 10 synthetic rows (interleaved, same minute): exactly the 10 synthetic rows, nothing else | I | node | Set equality |
| AC3-04 | Preview: stored uppercase `A@Sub.Example.ORG` and `Delivered+T1@Resend.DEV` are listed (the filter lower-cases); stored `a@example.test.` and `a@example.com.evil.io` are not | I | node | Result |
| AC3-05 | Retention filter boundary (per QA-OQ-3): rows at 7 d + 1 min and 8 d old are not listed; 7 d - 1 min and 1 h are listed; exactly 7 d (fake clock) is listed | I | node | Result |
| AC3-06 | The 7-day filter does not depend on the purge: an 8-day-old row is still physically in the table (no send happened) and is not listed | I | node | Count and result |
| AC3-07 | **Filter after the newest-100 query (architecture, R10).** 100 newest real-looking rows plus 5 older synthetic rows: the page lists 0 rows (documented behaviour). 101 synthetic rows: 100 listed. 99 real-looking newest plus 3 older synthetic: 1 listed. Recorded as design-conforming; no defect if it holds | I | node | Counts |
| AC3-08 | Non-preview (`local`, `ci`): a real-looking row is listed (the synthetic filter is preview-only); a row older than 7 d is not (QA-OQ-3, `PENDING-OQ-3`) | I | node | Result |
| AC3-09 | No raw SQL added: statement recorder shows one `SELECT` on `email_outbox` with `ORDER BY created_at DESC, id DESC LIMIT 100` and no `timestamptz` cast or text in the statement; source scan of `outbox.ts` and the repository has no `$queryRaw` | I / A | node | Recorder |
| AC3-10 | Hand-seeded hostile `to_address` values (1,000-char string, `\u0000`-free control characters, 100,000 chars if the column allows) do not throw or slow the call (under 100 ms) | I | node | Time |
| AC3-11 | Page level on a preview variant server with the key gate satisfied: seeded real-looking row is absent from the HTML, the RSC payload (`RSC: 1`), the document title and `/dev/outbox?_rsc=x`; synthetic rows are present; the "newest 100" note appears only when rows are listed | E | C | Response text scan |
| AC3-12 | Page empty state (all rows filtered) shows the existing empty text, status 200, no error | E | C | Page |
| AC3-13 | Existing rendering specs (`nut-13-dev-outbox`, `nut-13-qa-page`) stay green on all engines after the developer adds credentials to the preview-variant ones (R1) | E | 3E | Regression |

#### AC-4 Preview sign-up accepts test and reserved domains only (T5, T6, P1)

Setup (I): `registerAction` with real database and the NUT-97 harness, `APP_ENV=preview`, `EMAIL_TRANSPORT=outbox`, hosted throttle rules, a distinct documentation IP per test, `auth_attempt` cleared before each file. Setup (E): a `preview` variant server (own database, `DEV_PAGES_KEY` throwaway), `x-forwarded-for` set per test.

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC4-01 | **Refusal result.** Well-formed `name@gmail.com`, valid other fields: `VALIDATION` with `fieldErrors.email = [<exact AC-4 string>]`, taken from `src/messages/en.json` and compared with the literal in the AC (both, so a changed key text is caught): "This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address." No other field has an error | I | node | Result |
| AC4-02 | **Nothing written.** Row counts of every table (enumerated from `pg_tables`) are unchanged by the refusal except `auth_attempt`, which gains only the rows of the three identifier keys (and the `GLOBAL` row, released); no `app_user`, session, account, consent, date-of-birth or `email_outbox` row; no cookie set | I | node | Table snapshot |
| AC4-03 | No email is sent: outbox count 0, SDK mock (if `resend`) 0 calls | I | node | Counts |
| AC4-04 | No hash and no lookup: Argon2 counter 0 `hash` and 0 `verify`; statement recorder shows no `SELECT` on `app_user` / `account`, no read of the common-password file; sequence is the age check, the `auth_attempt` statements, then the result | I | node | Recorder |
| AC4-05 | `auth_attempt` rows from the refusal hold only keyed hashes (no column contains the address, its domain, the User ID, the IP); the three identifier keys each count one (`IP`, `EMAIL`, `USERNAME`) | I | node | Row scan |
| AC4-06 | **Accepted addresses proceed exactly as in STORY-02.01.** `name@example.com`, `name@example.org`, `n@example.net`, `tester@example.test`, `delivered+t1@resend.dev`, `N@Sub.Example.ORG`: user created, session cookie set with the NUT-17 attributes, redirect `/diary`, one `app_user` row with the address stored as the existing rules store it | I | node | Result, row |
| AC4-07 | 18+ gate and password rules still apply to accepted addresses: under-18 date of birth with `n@example.com` gets the block message alone; a 7-character password gets the Zod password error; a common password gets the common-password error; a taken User ID gets the taken error | I | node | Results |
| AC4-08 | Malformed addresses (`name@gmail`, `name@`, `@gmail.com`, `name gmail.com`) get the existing format message and never the preview message, with no `auth_attempt` row (refused before the throttle, as in NUT-97 QA-OQ-7) | I | node | Result, rows |
| AC4-09 | **No enumeration, by structure.** A hand-seeded `app_user` row for `taken@gmail.com` (as if created before) and a fresh `new@gmail.com` give byte-identical `Result` objects, and the same ordered list of statement kinds and tables | I | node | Result diff, recorder |
| AC4-10 | Same for a preview-accepted pair (`taken@example.com` registered, `new@example.com` fresh): unchanged NUT-17 behaviour (the generic conflict for the taken one); the preview check does not alter it | I | node | Results |
| AC4-11 | Status and timing class: refused vs accepted-domain-but-taken addresses are not compared (different paths by design); refused registered-looking vs refused fresh are compared by statement sequence (above) and by median server time over 30 runs each (informational, recorded in the report) | I | node | Medians |
| AC4-12 | Same refusal text for different domains (`gmail.com`, `example.co.uk`, `testing.com`, `resend.dev`, `example.test.`) and for a User ID that is also taken: the message never depends on anything except the domain | I | node | Results |
| AC4-13 | Precedence 1: under-18 date of birth with `name@gmail.com` shows the block message alone, no preview message, and (as in NUT-97) writes no `auth_attempt` row | I | node | Result, rows |
| AC4-14 | Precedence 2 (`PENDING-OQ-1`): `name@gmail.com` with a 7-character password: assumed result is the Zod password error only (the preview check never runs); no `auth_attempt` row. If the PO rules "together", this row flips and the order in the AC changes | I | node | Result |
| AC4-15 | Precedence 3 (`PENDING-OQ-1`): `name@gmail.com` with a common password, and with a taken User ID: assumed result is the preview message only; no `username` or `password` error, no lookup | I | node | Result, recorder |
| AC4-16 | Throttle wins: after the `IP` key is over its limit (10 attempts/60 min, mix of refused and accepted addresses), an 11th gmail attempt returns `RATE_LIMITED` with the fixed `retryAfter` and the throttle text, not the preview message. Same for `EMAIL` (6th attempt on one address, distinct IPs and User IDs) and `USERNAME` (6th on one User ID). Each refusal wrote its three identifier rows | I | node | Results, rows |
| AC4-17 | **R2: the `GLOBAL` reservation is released on a preview refusal.** On the hosted env, 35 refused gmail attempts from 35 distinct IPs, emails and User IDs: `GLOBAL` rows with `success = true` is 0 afterwards, and a valid `n@example.com` registration still succeeds | I | node | Row counts |
| AC4-18 | A refused preview attempt interleaved with 29 successful registrations does not move the `GLOBAL` count (30th success allowed, 31st `RATE_LIMITED`, as in NUT-97 AC12) | I | node | Counts |
| AC4-19 | Order in `registerUser` (statement recorder): age check, `auth_attempt` inserts and counts, preview check, then (accepted only) common-password read, User ID lookup, hash, Better Auth writes. The preview check is between the throttle decision and the common-password check, whichever file holds it (QA-OQ-2) | I | node | Sequence |
| AC4-20 | **Non-preview unchanged.** `APP_ENV=local` and `ci`: `name@gmail.com`, `a@example.co.uk`, `a@testing.com` register successfully; the message never appears; predicate not called (spy) | I | node | Result, spy |
| AC4-21 | Source scan: the check is gated on `env.APP_ENV === "preview"` (not `!== "production"`, not a cookie, header or query value), reads the validated env, and calls `isSyntheticRecipient` (no second list, AC1-38) | A | node | Scan |
| AC4-22 | Message text lives in `src/messages/en.json` as one plain string with no HTML (`<`, `&lt;`, `{`) and no placeholder, under the register errors namespace; `src/` has no other copy of the sentence; the message-files test passes | A | node | Scan |
| AC4-23 | The refusal adds no new log line that includes an address, domain or User ID; if a new event is added (for example `auth.signup.preview_address_refused`) its fields are fixed text and counts only. Marker scan over 60 mixed attempts (stdout, stderr, console) | I | node | Marker scan |
| AC4-24 | **e2e, exact copy and semantics.** Preview variant, `name@gmail.com`: after submit the Email field shows the exact string; `aria-invalid="true"` on the input; `aria-describedby` resolves to the element with that text; the error summary (`role="alert"`) has one entry with that text whose link moves focus to the Email input; the summary is announced once (one alert region, text present once outside the field error); no navigation (URL stays `/register`); no toast | E | 3E | Spec |
| AC4-25 | Focus lands on the Email field after the refusal (lone error); typed Name/User ID, email and date of birth are kept; the password is kept in the input and the show/hide toggle returns to hidden (`type="password"`) | E | 3E | Spec |
| AC4-26 | `name@example.com` on the preview variant: registration proceeds to `/diary/<date>`; `n@example.test` and `delivered+t1@resend.dev` also proceed (at most 6 successful sign-ups per engine per run, section 0 R9) | E | 3E | Spec |
| AC4-27 | Same input on a `ci` server: no such message (registers). One request pair, Chromium | E | C | Spec |
| AC4-28 | On submit only: typing `name@gmail.com` and blurring the field shows no preview message and sends no request (network log has no Server Action POST before submit); the client bundle holds no predicate or domain list (scan of `.next/static` chunks for `resend.dev`, `complained`, `suppressed`, `example.net`, `.invalid` finds nothing from this feature) | E / A | C | Network log, chunk scan |
| AC4-29 | **Accessibility and layout of the message.** axe: 0 violations on the refused state at 320, 360 and 1440 px, light and dark; message text contrast at least 4.5:1 on `--bg` and `--surface` in both themes (computed from the rendered colours); at 320 px the message wraps, is not clipped (`scrollWidth <= clientWidth`, no `text-overflow: ellipsis`, element rect inside the viewport) and the page has no sideways scroll; field text size follows 4.6 (16 px below 768 px, 14 px from 768 px) | E | 3E (a11y: C + one other; layout: 3E) | axe JSON, measures |
| AC4-30 | Keyboard: submit by Enter in the last field, Tab order after the refusal (summary link, fields, Create account), the summary link activates with Enter and Space and focuses Email; no focus trap; works in WebKit with the documented fall-back (test plan section 15) | E | 3E | Spec |
| AC4-31 | Real wire: replay the captured Server Action request with `email` changed to `name@gmail.com`, `NAME@GMAIL.COM`, `name@gmail.com ` and `name%40gmail.com`: always the same refusal (or the format message for the malformed forms); no 5xx | E | C | Replay |
| AC4-32 | The refusal copy is in the browser only as the server answer: the page HTML before submit does not contain the sentence outside `en.json` messages shipped for other reasons (informational; not a defect if next-intl ships the namespace) | E | C | Scan |

### B. Retention (C42)

#### AC-5 Purge on write, query-builder rewrite, documentation (T4, P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC5-01 | **Purge runs after the insert.** Send on preview with `outbox`: statement recorder shows `INSERT INTO email_outbox` then `DELETE FROM email_outbox`; a spy on `deleteOutboxOlderThan` sees one call with the argument `7` | I | node | Sequence, spy |
| AC5-02 | **Old rows go, new row stays (P1).** Seed rows aged 8 d, 7 d + 1 min, 7 d - 1 min, 1 h; send once: the 8 d and 7 d + 1 min rows are gone, the other two and the new row remain (3 rows); runs on `preview`; and on `ci` and `local` (QA-OQ-3, `PENDING-OQ-3`) | I | node | Row set |
| AC5-03 | **Boundary under UTC (replaces the DEF-015 zone cases).** Exact cutoff via the injectable `now`: row at the cutoff is kept, row 1 ms older is deleted, row 1 ms newer is kept; returns a number equal to the deleted count | I | node | Row set |
| AC5-04 | The purge never deletes the row just inserted, even with a clock skew of a few seconds (row `createdAt` from the database clock, cutoff from the app clock) | I | node | Row present |
| AC5-05 | **Purge failure never fails the send (P1).** Force the delete to fail (statement hook or a spy that rejects with an error whose message contains `QA98_ADDR_SENTINEL` and a fake connection string): the send returns `ok`, the row is present, exactly one fixed log line is written (A-3), the line is the same for two different failures and contains no address, subject, row, SQL, URL or error text | I | node | Result, capture |
| AC5-06 | An insert failure (database down) writes no purge attempt and keeps today's `INTERNAL` result and fixed `email: outbox write failed` line | I | node | Recorder, capture |
| AC5-07 | Resend transport on preview with a synthetic recipient (outbox copy path) also purges after the copy insert; resend on `ci` (no copy, no row) runs no purge | I | node | Recorder |
| AC5-08 | **Repository rewrite.** `deleteOutboxOlderThan` uses `emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })` and returns `count`: source scan finds `deleteMany`, `createdAt`, `lt`, and no `$executeRaw`, `$queryRaw`, `Prisma.sql`, `Prisma.raw`, no `::timestamptz`, no `isoInstant` string cast in `src/server/repositories/email-outbox.ts` | A | node | Scan |
| AC5-09 | Validation kept (P1): `days` of `0`, `-1`, `1.5`, `NaN`, `Infinity`, `"7"`, `36501`, `Number.MAX_SAFE_INTEGER + 1`, and `now` of `new Date("x")`, `undefined`-as-bad, a non-Date, year 9999 and year 0001 behave as in the current tests (AC-8 of NUT-13): `VALIDATION` before the database is touched (recorder shows 0 statements), table unchanged; year 9999 deletes every older row with the exact count | I | node | Results, recorder |
| AC5-10 | Only `email_outbox` changes: every other table keeps its row count and content hash (existing check retained) | I | node | Hashes |
| AC5-11 | 10,000 rows with 9,000 old: one send purges them in under 2 s, exact count, the 1,000 recent rows remain; the delete uses the `created_at` index (`EXPLAIN` shows an index or bitmap scan on `created_at`, informational) | I | node | Time, plan |
| AC5-12 | Concurrency: 20 parallel sends each run the purge; no deadlock, no error, all 20 new rows present, old rows gone once | I | node | Counts |
| AC5-13 | A concurrent insert during the delete is neither lost nor deleted (existing NUT-13 check retained) | I | node | Row |
| AC5-14 | Docs: README and `.env.example` each carry one line saying never to set `RESEND_DEBUG` or `RESEND_BASE_URL` on the preview (both names and the word "preview" in the same sentence); neither variable is assigned a value in `.env.example` (no uncommented line). The Vitest static test reads the files; the QA agent cannot read `.env.example` itself (permission rule), so evidence is the test output | A | node | Test output |
| AC5-15 | The `proxy.ts` refusal option is withdrawn: `src/proxy.ts` contains no read of `x-vercel-protection-bypass`, `x-vercel-set-bypass-cookie`, or any "bypass refusal" code | A | node | Scan |
| AC5-16 | No raw `timestamptz` SQL remains in `src/` (D-025 (2) exception (d) lapses): scan for `::timestamptz`, `timestamptz` inside `` Prisma.sql` `` or any `$executeRaw` outside `src/server/health.ts` | A | node | Scan |
| AC5-17 | **C44 guard (QA-owned, A-6).** `tests/config/c44-raw-sql-guard.test.ts`: the call sites of `$queryRaw`, `$executeRaw` (and the Unsafe variants) in `src/`, `prisma/`, `scripts/`, excluding test files, are exactly `src/server/health.ts` and `prisma/seed/preview.ts`; the allow-list names real files (a rename cannot widen it); sensitivity: a scratch copy with a third file using `$executeRaw` fails the guard, and one that removes `health.ts` fails the "real files" check | A | node | Guard + mutation |
| AC5-18 | The coding-standards text change (delete clause (d), add the query-builder and UTC sentence) is Santhosh's: QA only records whether `docs/standards/coding-standards.md` section 10 still names clause (d) at the story gate; not a pass/fail condition of this story | A | node | Report line |

### C. `/dev` key gate (C46)

#### AC-6 `DEV_PAGES_KEY` gate (T7, T8, P1)

Unit tests call `proxy()` with a built `NextRequest` and a stubbed env; e2e tests use a `ci` variant server with a throwaway key (and a second with `APP_ENV=preview` where a database is needed), Chromium once unless stated.

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC6-01 | **Decision table (P1).** `APP_ENV` (`preview`, `ci`, `local`) x key (set, unset) x credentials (none, wrong, right). Key set: none and wrong = 401, right = passes to the page. Key unset on `ci` / `local`: gate off, today's behaviour (page answers by its own `APP_ENV` gate). Key unset on `preview` (unreachable past the schema; unit level only): 401 even with a plausible credential (fail closed) | U | node | Table |
| AC6-02 | **401 shape (A-2).** Status 401; `WWW-Authenticate: Basic realm="Nutrelia dev pages", charset="UTF-8"` exactly; `Cache-Control: no-store`; `Content-Security-Policy` with a nonce; the fixed security headers of `next.config.ts` (HSTS where applicable, `X-Content-Type-Options`, frame and referrer rules) present; body empty; no `Set-Cookie`; no `Location` | E | C | Header assertions on the real wire |
| AC6-03 | The page never renders and the database is never touched: with `DATABASE_URL` pointing at a closed port, an unauthenticated `/dev/outbox` still answers 401 within 1 s; with the right key it answers (the page's own error handling decides) | E | C | Status, time |
| AC6-04 | Right key (the user part ignored): `Authorization: Basic base64("x:KEY")`, `base64(":KEY")`, `base64("anything at all:KEY")`, `base64("KEY:KEY")` all pass; scheme spelled `basic` and `BASIC` per RFC 7235 (case-insensitive) passes; the key may contain `+`, `/`, `=` and `:` (everything after the first colon is the password) | U / E | node + C | Table |
| AC6-05 | Wrong or malformed credentials give 401: no header; `Authorization: Bearer KEY`; `Basic` with no value; `Basic !!!`; base64 of text with no colon; key with one character changed (first, middle, last); key plus one extra character; key minus the last character; key in another case; key with a NUL; Unicode-normalised variant; two `Authorization` headers; a header with a trailing space | U / E | node + C | Table |
| AC6-06 | **Header length (boundary).** A valid credential in a header of exactly 1,024 characters (long ignored user part) passes; 1,025 characters is 401; 4,000 and 15,000 characters are 401 or the server's own 431, never 5xx and never a pass | E | C | Boundary |
| AC6-07 | **Path variants, no credentials (P1).** Each is 401 or, where Next.js itself never routes it, 404; none ever returns `/dev` page content: `/dev`, `/dev/`, `/dev/outbox`, `/dev/outbox/` (follow the 308: final answer 401), `/DEV/outbox`, `/Dev/Components`, `/%64ev/outbox`, `/%44EV/outbox`, `/d%65v/outbox`, `/dev/%6Futbox`, `/dev//outbox`, `//dev/outbox`, `/./dev/outbox`, `/x/../dev/outbox`, `/dev/../dev/outbox`, `/dev;x=1/outbox`, `/dev%2Foutbox`, `/dev%00`, `/dev%20`, `/dev.`, `/dev/outbox.json`, `/dev/outbox?x=1`, `/dev/outbox#frag` (client side only), `/dev/does-not-exist` (401, not 404: the route's existence is not revealed) | E | C | Raw request table |
| AC6-08 | The same with the **right** key: `/dev/outbox` and `/dev/components` follow their own `APP_ENV` gates (200 where open, the unknown-URL 404 where closed); `/dev/does-not-exist` is the normal 404 page; the gate never turns a closed page into an open one | E | C | Table |
| AC6-09 | **No prefix trap.** Not gated: `/developer`, `/dev-tools`, `/devices`, `/dev_x`, `/de`, `/d`, `/api/live`, `/login`, `/register`, `/`, `/qa-missing` (all behave exactly as before, with and without a key set) | E | C | Table |
| AC6-10 | **Method and request-kind coverage (P1).** Without credentials, 401 for `GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` on `/dev/outbox`; for an RSC request (`RSC: 1`, `?_rsc=abc`, `Next-Router-State-Tree`), a prefetch (`Next-Router-Prefetch: 1`, `Purpose: prefetch`), and a Server Action post (`Next-Action: <any id>`, `Content-Type: multipart/form-data` and `text/plain`): 401 and no action executed. HEAD has no body | E | C | Table |
| AC6-11 | **Header spoofing does not bypass (P1).** With no credentials and each header or cookie set: `x-middleware-subrequest` (values `middleware`, `proxy`, `src/proxy`, `middleware:middleware:middleware:middleware:middleware`, `proxy:proxy:proxy:proxy:proxy`), `x-forwarded-host: localhost`, `x-forwarded-proto: https`, `x-original-url: /login`, `x-rewrite-url`, `x-nextjs-data: 1`, `x-app-env: ci`, `Cookie: APP_ENV=ci`, `Host: localhost:3000`, `X-HTTP-Method-Override`: still 401 | E | C | Table |
| AC6-12 | **Fail closed on bad encodings.** `/dev/%E0%A4%A`, `/dev/%zz`, `/%64ev/%zz`, `/%zz/dev/outbox`, `/dev/%ff%fe`: never 500, never page content; first segment decoding to `dev` is 401, a first segment that does not decode (malformed) takes the existing 404 rewrite, never the page. The gate does not throw when `decodeURIComponent` would (unit: no exception for 1,000 random percent strings) | U / E | node + C | Table, fuzz |
| AC6-13 | **Comparison method.** Source scan of the gate: `createHash("sha256")` on both sides and `timingSafeEqual` on the two 32-byte buffers; no `===`, `==`, `startsWith`, `includes`, `localeCompare` on the supplied password or the key; behaviourally a spy on `crypto.timingSafeEqual` records two buffers of length 32 for every attempt, including a 1-character and a 1,000-character credential (so the key's length does not leak); the key's digest is computed once per process (spy count does not grow with requests, informational). **No wall-clock timing assertion** (flaky; design review and spy instead) | U / A | node | Spy, scan |
| AC6-14 | **Placement.** The gate runs at the start of `proxy()` for every request, before the percent-encoding rewrite and before any CSP work that depends on the page; it coexists with the NUT-116 changes to the same file (re-run after the second of the two merges: G-6). A request that fails the gate and a request that passes it both carry a CSP nonce that differs between requests | U / E | node + C | Spec |
| AC6-15 | **Never logged or echoed (P1).** With a sentinel key and a wrong credential that contains the sentinel: stdout, stderr, console, response headers and bodies of every 401, the `WWW-Authenticate` value, and the boot / `vercel-build` refusal output contain neither the key nor the supplied password; an env error about `DEV_PAGES_KEY` names the variable only | I / E | node + C | Marker scan |
| AC6-16 | **Env schema.** `APP_ENV=preview` without the key: `parseEnv` throws `EnvValidationError` naming `DEV_PAGES_KEY (missing)` and no value; a 42-character key is invalid, 43 valid, 44 valid, 10,000 characters valid; blank or spaces-only counts as missing; on `local` and `ci` the key is optional (absent valid) and, when set, follows the same minimum (A-4). A low-entropy 43-character key (all `a`) is accepted (the schema checks length only, observation for reviewer-security) | U | node | Table |
| AC6-17 | **Boot and build refusal.** `scripts/vercel-build.ts` guard refuses a preview env with no key, naming only the variable and exiting non-zero before `migrate deploy`; `next start` with `APP_ENV=preview` and no key exits with the one-line message (own server, Chromium-independent, captured output); with the key it boots | I / E | node + C | Exit codes, output |
| AC6-18 | `ci` server without the key stays as today: every existing `nut-13-dev-outbox`, `nut-14-qa-components`, `nut-15-qa-routes` spec passes unchanged, with no credentials | E | 3E | Regression |
| AC6-19 | **No lock-out, no state.** 300 wrong attempts followed by the right key: the right key passes (the gate is stateless; no throttle row is written; `auth_attempt` unchanged) | E | C | Counts |
| AC6-20 | Real browsers with credentials: Playwright `httpCredentials` on a context makes the first request answer 401, the browser retries with Basic and `/dev/outbox` renders (rows visible) on Chromium, Firefox and WebKit; client-side navigation and the page's own RSC fetches stay authorised; the 401 challenge text is accepted by all three engines | E | 3E | Spec |
| AC6-21 | **Route-list guard (AC-7).** The guard test lists every directory under `src/app/dev/` (today `components`, `outbox`) and fails when one is missing from the e2e route list; sensitivity (scratch clone, never pushed): adding `src/app/dev/qa-extra/page.tsx`, a nested `src/app/dev/a/b/page.tsx`, a route group `(g)`, a dynamic `[id]` and a `route.ts` handler each makes it fail; a private `_x` folder does not | A | node | Guard + mutation |
| AC6-22 | Every `/dev/*` route on the list gets the three-step e2e (no credentials 401, wrong key 401, right key passes the gate) on a `ci` server with the throwaway key, plus `/%64ev/outbox` and `/DEV/outbox` | E | C | Spec |
| AC6-23 | `/dev/*` documents, RSC and prefetch requests share one code path: a future route added under `src/app/dev/` is gated with no per-page code (the guard in AC6-21 plus a scan that no page under `src/app/dev/` imports the key or the header parser) | A | node | Scan |
| AC6-24 | The existing per-page `APP_ENV` gate (C40) still decides after the key passes; `DEF-016` (closed RSC request answers 200) status is unchanged by this story (its `test.fail` marker keeps its own deferred condition) | E | C | Regression |
| AC6-25 | The test mailbox link text and the preview banner keep working for a signed-in tester: a prompt appears once per browser session when the link is followed (informational for Santhosh's preview check, section 8) | E | C | Note |

### D. Tests required by the story

#### AC-7 Tests (all tasks, P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC7-01 | Unit cases of AC-1 exist and are named with the AC ID: the three true and seven false rows from the AC text appear literally in the developer's `email-policy.test.ts` (QA greps for each string) | A | node | Scan |
| AC7-02 | `preview` integration tests per transport exist: a send to `a@gmail.com` returns `VALIDATION`, leaves `email_outbox` unchanged and calls no SDK; `a@example.test` with `resend` calls no SDK and writes one row (QA runs them and also AC2-01) | I | node | Developer test + QA |
| AC7-03 | Register-action tests for AC-4 exist in both `preview` and non-preview, in `src/actions/auth.test.ts` (QA cases AC4-01..AC4-23 cover the same ground independently) | I | node | Developer test + QA |
| AC7-04 | e2e register-form message on the preview build with the exact string (AC4-24, AC4-25) | E | 3E | Spec |
| AC7-05 | C46 unit and e2e per architecture "Developer pages: Tests", including the route-list guard (AC6-01..AC6-22) | U / E | node + C | Specs |
| AC7-06 | **DEF-015 contract change, verified not weakened.** See section 6 for the checklist | A / I | node | Section 6 |
| AC7-07 | **No test is skipped, weakened or deleted** by the diff: `git diff origin/master -- tests e2e src '**/*.test.*'` lists no removed `it(` / `test(` without a replacement of equal or stronger assertion; no new `.skip`, `.only`, `.todo` or `test.fail` without a DEF ID; the QA list in section 7 names every replaced case | A | node | Diff review |
| AC7-08 | Test names carry the AC ID (`AC-1`..`AC-7`) so traceability scripts find them | A | node | Scan |
| AC7-09 | Coverage: `src/server/email/email-policy.ts` and the gate helper meet the 80 % line coverage gate if they sit under `src/lib/**`; changed code at least 80 % (review) | A | node | Coverage report |

## 6. DEF-015 contract change (recorded as AC-7 requires)

**What changes.** Today the retention delete binds an explicit UTC string (`::timestamptz`), so it is right in any session time zone (DEF-015 fix, NUT-86). After AC-5 it is `deleteMany({ createdAt: { lt: cutoff } })`, which `@prisma/adapter-pg` sends without an offset, so PostgreSQL reads it in the **session** zone. That is only correct because C41 (NUT-149) makes every session UTC. The contract of the test therefore changes from "correct in every zone" to "correct because sessions are UTC". This is a recorded change of contract, not a weakened assertion.

**Files in scope (QA verifies all of them, not only the one the story names).**

| File | Owner | Today | Required after the change |
|------|-------|-------|---------------------------|
| `tests/integration/email-outbox.test.ts` ("AC-8 deletes the same rows whatever the session time zone (%s)", `it.each` over UTC, Kolkata, Los Angeles) | developer | three-zone case | **Replaced, not deleted:** the same four rows (`oldest`, `minus 1 ms`, `at`, `plus 1 ms`) under the enforced default session; the delete count is 2 and the kept subjects are exactly `["at", "plus 1 ms"]`; a row exactly at the cutoff is kept, one 1 ms older is deleted. The test also asserts the premise (`SHOW TIME ZONE` through `getDb()` is `UTC`) so it cannot pass in a non-UTC session by accident |
| `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08 (UTC, Kolkata, Los Angeles, Kiritimati via `zoneCheck`) | **QA** | four-zone case, URL option `-c TimeZone=...` | QA replaces the three non-UTC cases in the execution phase with the same boundary rows under the enforced UTC default (kept: `at`, `plus1`; deleted: `oldest`, `minus1`), keeps the UTC case, and cites this section in a comment. The three removed zone cases are not skipped: they are retired with this record |
| `tests/integration/database-timezone.test.ts` and `tests/config/session-zone-guard.test.ts` (C41) | NUT-149 | green on `master` | Must be green in the same run; QA re-runs them and names them in the report as the guard of the root cause |
| `tests/acceptance/nut-149/*` | QA | UTC invariant, round trip | Unchanged; must stay green |

**Checks (AC7-06).**
1. The three-zone `it.each` is gone from `tests/integration/email-outbox.test.ts`; the replacement has the four rows and the exact expectations above (diff review, not weaker).
2. QA's AC8-08 cases are rewritten the same way; the report lists both replacements and the reason.
3. `database-timezone.test.ts` and `session-zone-guard.test.ts` are on `master` and pass in the same run (G-2).
4. **Sensitivity (QA scratch, never committed):** run the replacement boundary test with a session forced to `Asia/Kolkata` through the connection URL option. It must fail; this proves that the test is sensitive to the zone and that the C41 guard is what protects production. Result recorded in the report as evidence, not as a defect.
5. DEF-015 file `docs/07-qa/defects/DEF-015-retention-follows-session-time-zone.md` gets a status note (Closed, root cause now guarded by C41 / NUT-149, contract change in NUT-98) by QA at the story gate.
6. No `it.skip`, `it.todo`, `it.fails` is introduced to get green.

## 7. Planned automation map (execution phase)

| File (QA) | Covers | Level |
|-----------|--------|-------|
| `tests/acceptance/nut-98/oracle.ts` | independent AC-1 reference and seeded generator | helper |
| `tests/acceptance/nut-98/ac1-predicate.test.ts` | AC1-01..AC1-34, AC1-37, AC1-40..42, AC1-60 | U |
| `tests/acceptance/nut-98/ac1-ac2-ac4-source-scans.test.ts` | AC1-35, AC1-36, AC1-38, AC1-39, AC2-11 (scan), AC4-21, AC4-22, AC5-08, AC5-15, AC5-16, AC6-13 (scan), AC6-23, AC7-01, AC7-07, AC7-08, X-06 | A |
| `tests/acceptance/nut-98/ac2-routing.test.ts` | AC2-01..AC2-17 on the in-memory outbox with captured logs | I (memory) |
| `tests/integration/qa-nut-98-routing-db.test.ts` | AC2-01..AC2-16 on PostgreSQL (rows, tables snapshot, parallel) | I |
| `tests/integration/qa-nut-98-read-path.test.ts` | AC3-01..AC3-10 | I |
| `tests/integration/qa-nut-98-register-preview.test.ts` | AC4-01..AC4-20, AC4-23 (statement recorder, Argon2 counter, hosted throttle) | I |
| `tests/integration/qa-nut-98-purge.test.ts` | AC5-01..AC5-07, AC5-09..AC5-13 | I |
| `tests/acceptance/nut-98/c46-gate.test.ts` | AC6-01, AC6-04, AC6-05, AC6-12 (unit), AC6-13, AC6-14, AC6-16 | U |
| `tests/scripts/vercel-build.test.ts` (developer) + `tests/acceptance/nut-98/c46-boot.test.ts` (QA) | AC6-17, AC6-15 (env part) | I |
| `tests/config/c44-raw-sql-guard.test.ts` | AC5-17 (QA-owned) | A |
| `tests/acceptance/nut-98/docs-lines.test.ts` | AC5-14, AC5-18 | A |
| `tests/acceptance/nut-98/dev-route-guard.test.ts` (QA twin of the developer's guard, own enumeration) | AC6-21 | A |
| `e2e/support/nut-98.ts` | variant server with the key, raw request helper (`node:http`), per-test `x-forwarded-for`, `clearAuthAttempts` use | helper |
| `e2e/nut-98-qa-dev-gate.spec.ts` | AC6-02, AC6-03, AC6-06..AC6-12, AC6-15, AC6-19, AC6-22, AC6-24 | E, Chromium |
| `e2e/nut-98-qa-dev-render.spec.ts` | AC3-11, AC3-12, AC6-18, AC6-20 | E, 3 engines |
| `e2e/nut-98-qa-preview-register.spec.ts` | AC4-24..AC4-28, AC4-30..AC4-32, AC2-19 | E, 3 engines (AC4-27, AC4-28, AC4-31, AC2-19 Chromium only) |
| `e2e/nut-98-qa-a11y.spec.ts` | AC4-29 | E, a11y 2 engines, layout 3 |
| QA edits (own files) | `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08 (section 6); `e2e/nut-13-qa-gate.spec.ts`, `e2e/nut-15-qa-banner-cookie.spec.ts`, `e2e/nut-14-qa-components.spec.ts` preview variants get credentials (X-01) | I / E |
| Developer-owned, fixed by the developer (never weakened) | `tests/integration/email-outbox.test.ts`, `e2e/nut-13-dev-outbox.spec.ts`, `e2e/nut-15-app-shell-preview.spec.ts`, every fixture in R1 | I / E |

Execution rules (test plan): `npm test` and e2e hold the shared build lock; e2e with `E2E_ALL_BROWSERS=true --retries=0`, re-run failures at `--workers=2` before classifying; never count table-wide rows in a shared e2e database (count the test's own identifiers); the specs that start a `next start` use `variantPort`; a flaky test is a defect of type test.

## 8. Cross-cutting checks (regression, security, privacy, performance)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| X-01 | **Regression of existing preview fixtures (R1, P1).** Full `npm test` and e2e on three engines with `--retries=0`. Every spec listed in R1 either gets a labelled throwaway `DEV_PAGES_KEY` constant (in `tests/support/`, like `TEST_RATE_LIMIT_SECRET`, and in `e2e/support/next-server.ts` for the main server) or the `Authorization` header. QA asks for these fixes, never for a weaker assertion; lists the changed specs in the report. `nut-13-qa-gate` D3 and D6 and `nut-15-*-preview` must still assert their original facts after credentials are added | I / E | node + 3E | Full runs |
| X-02 | **Old-row fixtures vs purge on write (R6).** Specs that insert rows older than 7 days and then send or list (`tests/integration/email-outbox.test.ts` AC-4 mailbox query, `tests/acceptance/nut-13/db-outbox.test.ts`, `tests/acceptance/nut-149/ac3-roundtrip.test.ts` (4 outbox rows), `e2e/nut-13-dev-outbox.spec.ts`) are checked one by one; a vanished row means the fixture is aged inside the window, not that the assertion is relaxed | I / E | node | Run list |
| X-03 | **Security smoke of the key gate** (summary of AC6-07, 10, 11, 12, 15, 19): authentication bypass, header spoof, method override, encoding, server action, error leakage, no lock-out. Any 200 or page content without the key is Sev-1 | E | C | Report |
| X-04 | **Purge correctness** (AC5-02..AC5-13): exact set, boundary, no over-delete of other tables, failure isolation, concurrency, validation before the database | I | node | Report |
| X-05 | **Privacy (NFR-04, NFR-20, D-005).** After a run of 60 mixed attempts (refused and accepted addresses, wrong keys, failing purge): marker scan of stdout, stderr, console, response bodies and headers, `auth_attempt` columns and `email_outbox` rows for the address sentinels, key sentinels, domains of refused addresses and IPs; the refused-send line, the purge line and any new register log line are constant text. A refused preview address is never present in the database in plain or reversible form | I | node | Marker scan |
| X-06 | **Dependencies and bundle:** no new runtime dependency (`package.json` diff); no `src/components/**` or client file imports `server-only` modules touched here (client-boundary lint passes); the register page JS stays within the NUT-17/18 budgets (C31/C32 CI checks) | A | node | Diff, CI |
| X-07 | **Performance (informative).** Statements per send on preview (expected: validate, one insert, one delete; refused: zero); median `registerAction` time for a refused preview address (30 runs, expected well under an accepted sign-up because no Argon2); proxy overhead of the gate on a non-`/dev` request (unchanged within noise, 200 requests before and after, informational); purge delete at 10,000 old rows (AC5-11) | I / E | node + C | Medians |
| X-08 | **Observation list for reviewer-security (not defects).** (a) `DEV_PAGES_KEY` accepts a low-entropy 43-char value; (b) `RESEND_DEBUG` and `RESEND_BASE_URL` are documented, not guarded in code, so a mis-set variable on the preview would redirect traffic; (c) the 401 reveals that `/dev/*` exists as a protected area (by design, even for unknown subpaths); (d) read filter after newest-100 can hide valid rows (R10); (e) a refused preview address is counted by the throttle (design) so a tester who mistypes ten times in an hour is throttled | A | node | Report |
| X-09 | **Local and CI stay usable:** a developer on `local` with no key can open `/dev/outbox` and `/dev/components`; `README.md` and `.env.example` explain the key without an example value that looks real (static test reads the files; the QA agent does not read `.env*`) | A | node | Test output |
| X-10 | Full regression green on an LF checkout: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e` on three engines (test plan section 7); per-engine CI time recorded for the sprint forecast (architecture 13 CI budget) | all | all | Report |

## 9. Checks only Santhosh can do on the Vercel preview (no agent access; synthetic data only)

1. Before the first sync with this code: `DEV_PAGES_KEY` (43 or more characters) is in Vercel Preview (C67); if it is missing the build fails closed and the previous deployment keeps serving. The browser asks once per session for `/dev/outbox`: any user name, the key as password.
2. Without the key, `/dev/outbox` and `/dev/components` give a plain prompt and no page; with a wrong key the prompt repeats.
3. On the register form, `name@gmail.com` shows the exact test-version message under Email and creates nothing; `name@example.com` registers.
4. `EMAIL_TRANSPORT` stays `outbox` until this story is on `master` and synced (C59 exit); then Santhosh switches it. C47 (protection line) is re-confirmed per sync and ticked in the review package.
5. Never set `RESEND_DEBUG` or `RESEND_BASE_URL` in Preview.

## 10. Exploratory charters (time-boxed, 30 min each, in execution)

- **E1 Tester at the form:** type real-looking addresses in every plausible spelling (case, spaces, plus tags, subdomains, `.co.uk`, Unicode, copy-paste with trailing space); read the message aloud with a screen reader; note whether the page ever hints at why. Keyboard only.
- **E2 Gate breaker:** raw requests against `/dev/*` with encodings, double slashes, headers, methods, long and malformed credentials, HTTP/1.1 pipelining; look for any status other than 401/404 and any body byte.
- **E3 Mailbox archaeologist:** hand-seed odd rows (old, real-looking, hostile strings, huge bodies), send a few synthetic messages, and read the page, the RSC payload and the database after each step.
- **E4 Data hygiene:** read every log line, response, header and database column produced during E1..E3 for addresses, domains, keys and IPs.

## 11. Evidence expected in the test report

AC verification matrix (AC-1..AC-7 to case IDs, pass/fail, file and line); the 10-cell routing table of AC2-01; the order evidence of AC4-19 (statement sequence); `GLOBAL` counts of AC4-17; the 401 header dump of AC6-02; the path and spoof tables of AC6-07, 11, 12 with statuses; the section 6 checklist with the sensitivity run; the R1 and X-02 list of changed specs; the C44 guard and its mutation; full regression (before and after the developer's fixture fixes); axe JSON and contrast ratios for AC4-29; marker-scan outputs (X-05); medians (X-07); observation list (X-08); defects by severity and the ACCEPT or REJECT recommendation.

## 12. Counts

169 numbered test conditions: AC-1 43, AC-2 19, AC-3 13, AC-4 32, AC-5 18, AC-6 25, AC-7 9, cross-cutting X-01..X-10 10. Each row is one condition; table-driven rows run as several cases. Open questions: QA-OQ-1..4.
