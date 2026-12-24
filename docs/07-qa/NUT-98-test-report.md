# Test Report — NUT-98 / STORY-02.11: Preview outbox hardening (C45, C42, C46, D-030)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #138, `feat/NUT-98-preview-outbox-hardening`, final head `b8eff11`. Full Vitest and build ran at `f5cf36b`, full Firefox and WebKit e2e at `b8dba23`; the commits after `f5cf36b` change only e2e specs and docs (`b8dba23` QA a11y spec, `b8eff11` developer guard for DEF-041), so `src/` is identical across all three (`git diff f5cf36b HEAD -- src` is empty). Fix pass `708f761`, `48d8c00`, `e453c9f`; QA test-only commits `9e43dc8`, `f5cf36b`, `b8dba23` |
| Environment | Windows 11, Node 24, Docker PostgreSQL 17 (`nutrelia-db`, port 55432; private database `nutrelia_e2e_qa98`, per-file `nutrelia_test_<hex>` for Vitest), `next build` + `next start` on port 3198 (`APP_ENV=ci`) and variant servers on 3500 to 3660 (`APP_ENV=preview`), Playwright Chromium, Firefox, WebKit. Every build and e2e run held build-lock-3 through `locked3.sh`, one at a time, 1 worker, `--retries=0`. No shared or hosted environment was used |
| Date | 2026-12-21 |
| **Recommendation** | ACCEPT (all 7 ACs verified; no open Sev-1/Sev-2; two Sev-3 defects found and both closed; regression green apart from two pre-existing WebKit load flakes outside this story, see below) |

## Summary
All seven ACs are verified (AC-4 against the text amended by the product-owner on 2026-12-21). The predicate, the sender routing, the read filter, the purge, the `/dev/*` gate and the preview register check do what the ACs say, and the QA probes found no bypass of the gate and no leak of an address, domain, key or subject. The developer's fix pass closed SEC-01, SEC-02 and PRF-01 and my cases for them pass. Two Sev-3 defects were found and are closed: DEF-041 (NUT-222, #144), a test defect in the developer's dev-gate spec that failed the full Firefox run, fixed at `b8eff11`; and DEF-040 (NUT-221, #143) as works as designed: the register refusal's summary entry names the field but is not a link, which the original AC and ux-spec 4.7.1 wording asked for; the product-owner amended AC-4. Regression: full Vitest is green (6,015 passed); full Firefox has no failure except DEF-041; full WebKit has two misses in older specs (nut-14 AC3-12, nut-15 AC9-03) that are load flakes, pre-existing and unrelated to this story (DEF-023). `.env.example` could not be verified by QA (a permission rule denies the read; not worked around).

## AC Verification Matrix
| AC | Test ID(s) (QA unless marked dev) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 predicate | `tests/acceptance/nut-98/ac1-predicate.test.ts` (AC1-01..AC1-42, AC1-60: 119 table cases plus four seeded differential runs of 6,000 addresses each against the independent oracle `oracle.ts`, plus a 4,000-address sink-implies-synthetic check); dev `email-policy.test.ts` (143) | decision table, boundary values, error guessing, differential oracle | Pass | 0 disagreements in 24,000 generated addresses; the generator reaches both outcomes in volume (more than 300 true, more than 3,000 false per run); the three AC "true" and seven AC "false" examples, the PO rulings (bare `a@test`, empty `+` label, no trim, non-string never throws) and the architect's sink-label rule (dots, 54/55-character label, Kelvin sign, é) all hold; a 300,000-character input is false and fast |
| AC-2 routing, both transports | `tests/integration/qa-nut-98-sender.test.ts` AC2-02, AC2-04, AC2-05, AC2-09, AC2-12; dev `create-email-sender.test.ts`, `tests/integration/email-outbox.test.ts` | decision table (transport x recipient x env), concurrency, privacy marker scan | Pass | 17 hostile spellings on `outbox` and `resend`: every one fails (`VALIDATION`), 0 rows, 0 SDK calls; the failure carries only `Email.recipientNotAllowed`; a 60-send mixed run leaves no address, domain, subject, link or key in any console line; 20 concurrent mixed sends give 10 refusals and 10 rows with no SDK call on a reserved domain; `local` and `ci` unchanged |
| AC-3 read path | QA sender AC3-03..AC3-05; e2e `nut-98-qa-dev-render.spec.ts` AC3-11, AC3-12 (3 engines); dev integration cases | boundary values (7 d exactly, 1 ms older), state per env | Pass | a hand-seeded real-looking row is never listed on the preview, and its address never reaches the page data; a row exactly 7 days old is listed and 1 ms older is not, on `local`, `ci` and `preview` (QA-OQ-3); in a browser with the key the page lists the synthetic and sink rows and hides the real-looking and the 8-day row on Chromium, Firefox and WebKit |
| AC-4 preview sign-up | `tests/integration/qa-nut-98-register-preview.test.ts` (AC4-03, 09, 11, 12, 14, 17, 18, 19, 20); e2e `nut-98-qa-a11y.spec.ts` (AC4-29, 3 engines); dev `nut-98-register-preview.test.ts`, `e2e/nut-98-preview-register.spec.ts` (3 engines) | order evidence (statement trace), equivalence classes, state, a11y | **Pass** (against the amended AC-4) | refusal writes only `auth_attempt` rows and runs no Argon2 and no `app_user`, session or consent statement; a full row-count snapshot of every other table is unchanged; a taken User ID with a real-looking address shows the preview message alone; same answer for existing and new User IDs; 40 refusals leave `GLOBAL success=true` at 0 and a real sign-up still works; `ci` and `local` accept `someone@gmail.com`; exact copy and no HTML; axe (WCAG 2.2 AA) clean in light and dark, 320 px wraps in full with no sideways scroll, focus on Email, one alert with one entry. The summary entry names the field and is not a link, as the amended AC says (DEF-040 closed, AC amended) |
| AC-5 purge and docs | QA sender AC5-02, 06, 07, 09, 11, 12; `source-scans.test.ts` AC5-08, AC5-10, AC5-14, AC5-18; `tests/config/c44-raw-sql-guard.test.ts` | boundary, failure injection, concurrency, static scan | Pass for code and README; `.env.example` not verified | purge on write on `local`, `ci` and `preview` removes rows older than 7 days and keeps one exactly 7 days old; a refused send purges nothing; a throwing purge leaves the send ok with one constant line (no message, address, SQL or connection text); 10 parallel sends with 25 old rows end with exactly the 10 new rows; 10,000 old rows are deleted in one statement under 5 s; `deleteMany` with a strict `lt`, no raw SQL (C44 guard: allow-list is exactly `src/server/health.ts` and `prisma/seed/preview.ts`, with a sensitivity table of 9 spellings); README has the SEC-05 line and the `DEV_PAGES_KEY` section. The `.env.example` lines (AC-5, AC-6) were **not** read: the permission system denies the path and I did not work around it. A person must confirm the SEC-05 comment and a blank `DEV_PAGES_KEY=` |
| AC-6 `/dev/*` key gate | `tests/acceptance/nut-98/c46-gate.test.ts` (106 cases), `source-scans.test.ts`; e2e `nut-98-qa-dev-gate.spec.ts` (hosted preview server, Chromium), `nut-98-qa-dev-render.spec.ts` (3 engines); dev `dev-pages-gate.test.ts`, `proxy.test.ts`, `env.test.ts`, `e2e/nut-98-dev-gate.spec.ts`, `tests/config/dev-routes-guard.test.ts` | decision table, security smoke, boundary (header 1,024), error guessing | Pass | 25 spellings of `/dev/outbox` (case, `%64`, `//`, dot segments, `%2F`, `%00`, `;`, `.rsc`, trailing slash, query) never return 200 and never carry a mailbox marker; 7 methods, 17 spoofed header sets (`x-middleware-subrequest` variants, forwarded host, rewrite, method override) all 401; header over 1 KiB refused even with the right key; 40 wrong keys never lock the right key out and set no cookie; the 401 is identical for none, wrong and garbage, empty, `no-store`, CSP and `nosniff`; `/developer`, `/dev-tools`, `/login` not gated; preview without a key, or with 42 characters, does not boot; the gate is first in the proxy and reads `APP_ENV` and the key only through `devPagesGateConfig` |
| AC-7 tests, DEF-015 contract change | all of the above; `tests/integration/email-outbox.test.ts` (dev), `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08 | diff review, sensitivity run | Pass | see "DEF-015 contract change" below |

### Security-review items asked of QA
| Item | Test | Result |
|------|------|--------|
| SEC-01 key under 43 characters | `c46-gate.test.ts` "SEC-01 ..." (3 cases) | Failed as `it.fails` at `92bc4ab` (gate accepted a 42-character key and the key `a`); passes since the fix `708f761`: a short key counts as unset and a hosted gate refuses; local stays open; 43 characters works |
| SEC-02 hosted by `VERCEL` | `c46-gate.test.ts` "SEC-02 ..." (10 cases + boot refusal) | Pass at `48d8c00`: `VERCEL` set and `VERCEL_ENV` not `development` is hosted whatever `APP_ENV` says; `local` or `ci` on Vercel does not boot and the message names variables only |
| SEC-03 `/_next/image?url=/dev/outbox` | `nut-98-qa-dev-gate.spec.ts` "SEC-03 ..." (5 URL forms: encoded, plain, double-encoded, absolute, components) on a hosted preview server with the mailbox seeded | Pass: no 200, no `text/html`, no mailbox subject, body, link or address in any response body |
| PRF-01 path-walk cost | `c46-gate.test.ts` "PRF-01 ..." | Pass: 11 spellings still gated, 5 non-pages not gated, 200,000 slashes, 60,000 `%2F` or `%ZZ` segments and a 500,000-character segment are decided together in under 1 s |

### DEF-015 contract change (AC-7, recorded as the AC asks)
1. `tests/integration/email-outbox.test.ts`: the three-zone `it.each` is gone and replaced, not deleted, by "AC-8 deletes exactly the rows older than the cutoff under the enforced UTC session": the same four boundary rows, delete count 2, kept `["at", "plus 1 ms"]`, and `SHOW TIME ZONE` is asserted `UTC` so it cannot pass in another zone by accident.
2. QA's `tests/acceptance/nut-13/db-outbox.test.ts` AC8-08: the three non-UTC cases are retired with a dated comment (not skipped); the UTC case stays.
3. The root cause is guarded by C41: `tests/integration/database-timezone.test.ts` and `tests/config/session-zone-guard.test.ts` are green in the same full run.
4. Sensitivity: `qa-nut-98-sender.test.ts` "SENSITIVITY" runs the same delete in a session forced to `Asia/Kolkata`; it does not give the UTC answer (2 deleted, `at` and `plus 1 ms` kept). So the replacement test and the C41 guard matter, and the change is a contract change, not a weaker assertion. No `it.skip`, `it.todo` or `it.fails` was added to any existing test.
5. `docs/07-qa/defects/DEF-015-...md` has a status note.

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New QA Vitest files (5 + 1 guard) | `npx vitest run tests/acceptance/nut-98 tests/config/c44-raw-sql-guard.test.ts tests/integration/qa-nut-98-*.test.ts --maxWorkers=1` | 290 (119 predicate + 106 gate + 17 source scans + 15 raw-SQL guard + 21 sender + 12 register) | 290 | 0 | 0 | the 4 acceptance and guard files re-run at `b8eff11`: 257 passed |
| Full Vitest at `f5cf36b` (locked) | `npm test -- --maxWorkers=2` (coverage gate on) | 201 files, 6,016 tests | **6,015** | **0** | 1 todo | 1,090 s, exit 0 |
| QA e2e specs, Chromium + Firefox + WebKit | `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-98-qa-*.spec.ts --retries=0 --workers=1` | 42 (gate 9 on Chromium; render 4 and a11y 5 on 3 engines; the gate spec skips Firefox and WebKit by design) | 24 + 18 skipped in the last run | 0 | 18 (by design) | 1.3 min |
| Full e2e Firefox, `b8dba23` | `E2E_ALL_BROWSERS=true npx playwright test --project=firefox --retries=0 --workers=1 --reporter=list,json` | 1,470 | 1,246 (incl. 2 known `test.fail` waivers) | 1 (DEF-041, fixed at `b8eff11`) | 223 | 1.3 h |
| Full e2e WebKit, `b8dba23` | same with `--project=webkit` | 1,470 | 1,213 (incl. 2 known `test.fail` waivers) | 2 (both pre-existing WebKit load flakes, see below) | 255 | 1.1 h |
| Full e2e Chromium | from CI on the final head (not run locally, as agreed) | CI | green | 0 | | CI on `b8eff11` (relayed by the orchestrator): quality, security, Chromium 1/2 and 2/2 all green; also green on `b8dba23` |
| DEF-041 re-verification at `b8eff11` | `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-98-dev-gate.spec.ts e2e/nut-98-qa-dev-gate.spec.ts --project=firefox --project=webkit --retries=0 --workers=1` | 56 | 0 | 0 | 56 (both specs skip by design off Chromium) | the afterAll error is gone; exit 0 |
| Alone-rerun of the 2 WebKit misses at `b8eff11` | `... --project=webkit --repeat-each=3 -g "AC3-12\|AC9-03"` | 12 | 11 | 1 (AC9-03, 30 s timeout) | 0 | 2.2 min |
| Lint, type-check | `npx eslint` on every QA file, `npx tsc --noEmit`, `npx prettier --check tests e2e docs/07-qa/defects` | | clean | 0 | | |

**Firefox:** the one failure was `e2e/nut-98-dev-gate.spec.ts:107`, reported at 0 ms: the developer's `afterAll` called `server.stop()` where the file skips, so `server` was undefined (DEF-041, test defect). It is fixed at `b8eff11` and verified by the rerun above. The two crosses in the list reporter (nut-14 toast AC3-14 for DEF-005, nut-15 no-sideways-scroll AC10-04 for DEF-012) are `test.fail` waivers and are counted as passed in the JSON (`expected`).

**WebKit:** two misses, neither in a spec touched by NUT-98 and neither on a code path it changes (`APP_ENV=ci` in those runs): `nut-14-qa-components` AC3-12 "autocomplete attributes and no placeholder-only labels" (three id-less aria-hidden bubble inputs seen before hydration) and `nut-15-qa-banner-cookie` AC9-03 (a 5 s predicate in a six-navigation test). Alone, 1 worker, three repeats: AC3-12 passed 3 of 3; AC9-03 passed 2 of 3 and timed out once at 30 s (the passes took 27 s, close to the timeout). This matches the earlier NUT-15 and NUT-17 reports (D-023/D-024 (3), environment load) and the open DEF-023 (Jira NUT-96, GitHub #75, Sev-4, timing margin of an existing spec). I classify both as pre-existing load flakes, not NUT-98 regressions, and I did not weaken or skip either test; AC9-03 stays under DEF-023 and its timing margin is a recommendation for that defect. Under D-058 (1) the full-run counts are results-complete (1,470 of 1,470 accounted for) and the processes exited normally.

Servers and browsers started by these runs were stopped by the wrapper; a later check found only another team member's `next start` on port 3516.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Security smoke of the key gate (authZ bypass, spoofed headers, encodings, methods, header limit, brute force, error leakage) | NFR-04, NFR-20, C46 | e2e on a hosted preview server, 25 paths, 7 methods, 17 header sets, 40 wrong keys, image-optimizer probe | Pass, no 200 and no body byte without the key |
| Privacy: no address, domain, subject, link, key or IP in logs, rows or responses after a refusal | NFR-04, NFR-20, D-005 | marker scan over 60 mixed sends, refusal dumps of every table, the 401 and the key-echo check | Pass |
| No enumeration on the preview refusal | NFR-20 | identical answer for existing and new User IDs and addresses; throttle still counts the attempt | Pass (timing class not measured separately; no lookup runs before the check, shown by the statement trace) |
| Performance, informative | NFR-01 | gate path walk bounded (under 1 s for hostile 500,000-character paths); refusal makes no Argon2 hash (0 hash events in 10 refusals); purge of 10,000 rows in one statement under 5 s | Pass; no new baseline taken (no preview timing was available) |
| Accessibility of the refusal state | NFR-05 (WCAG 2.2 AA) | axe on 3 engines, light and dark; 320 px reflow, no clipping, no sideways scroll; focus on Email; one alert | Pass (axe covers contrast; ratios not measured by hand). A screen-reader pass was not done |
| No new dependency | | `git diff origin/master...HEAD -- package.json package-lock.json` | Empty: no change |

## Exploratory Testing
Charters from the test design, time-boxed by the speed of the probes (no 30-minute manual sessions; not a human screen-reader pass).
- **E2 Gate breaker (executed as the e2e gate spec):** raw `node:http` targets, spoofed headers, 1 KiB header, 40 wrong keys, image optimizer. Findings: none; every non-key request got the same empty 401.
- **E1 Tester at the form (partly):** real-looking spellings through the action (case, trailing dot, `.co.uk`, look-alike domains): all refused with the one message; a trailing-dot address gets the format message first, as the UX rule says. Not done: copy-paste with trailing space in a browser, screen-reader read-out.
- **E3 Mailbox archaeologist:** hand-seeded old, real-looking and hostile-string rows read through the page data and the browser; nothing hidden is visible in the HTML.
- **E4 Data hygiene:** log and row scans above.
Observations (not defects): the read filter runs after the newest-100 query by design, so a mailbox full of hidden rows shows fewer than 100 or none (QLT-09); a reserved-domain address may carry `%` or `!` in its local part (SEC-04, outbox only); the 401 reveals that `/dev/*` exists (design); the key schema checks length, not entropy.

## Defects
| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-040 (Jira NUT-221, GitHub #143) | Register refusal: the error-summary entry names the field but is not a link | Sev-3 | Closed: works as designed, AC amended (PO 2026-12-21); re-verified by QA | AC-4 |
| DEF-041 (Jira NUT-222, GitHub #144) | `e2e/nut-98-dev-gate.spec.ts` afterAll calls `server.stop()` on engines where the file skips; the full Firefox run fails | Sev-3 (test) | Closed: fixed at `b8eff11` (`afterAll` guarded by `browserName`), verified on Firefox and WebKit | AC-6, AC-7 |
| DEF-023 (existing, Jira NUT-96, GitHub #75) | WebKit load timeouts of existing nut-15 and nut-14 specs; this run adds one more occurrence (AC9-03, 1 of 3 alone) | Sev-4 (test) | Open, pre-existing, not a NUT-98 defect | none |

No Sev-1 or Sev-2 defect. Both defects raised by QA for this story are closed (DEF-040 by the AC amendment, DEF-041 by the guard). SEC-01 (Minor in the security review) was a real failing QA case at `92bc4ab` and is fixed at `708f761`; it was not logged separately because the developer fixed it in the same pass before QA reported it.

## Residual Risks / Notes
- **`.env.example` not verified.** Read access is denied by the permission system and was not worked around. Someone with access must confirm `DEV_PAGES_KEY=` is blank (or an obvious placeholder) and the SEC-05 comment names `RESEND_DEBUG` and `RESEND_BASE_URL`. If a real value is there, it must be rotated.
- **Preview checks only Santhosh can do** (test design section 9): `DEV_PAGES_KEY` set in Vercel Preview (C67, user-confirmed per the Dev Record); the browser prompt on `/dev/outbox`; `name@gmail.com` refused and `name@example.com` accepted on the real preview; `EMAIL_TRANSPORT` stays `outbox` until this story is synced (C59 exit); never set `RESEND_DEBUG` or `RESEND_BASE_URL` on the preview.
- A permission denial stopped one attempt of mine (a helper script that chained build, unit and both browser runs unattended). I did not retry that script; I ran each locked command separately, as the brief says.
- Builds, Vitest and e2e used a private database; stop-state: servers and browsers stopped, lock released by the wrapper; database `nutrelia_e2e_qa98` can be dropped by the housekeeper.
- Story status is not changed by QA; it moves after the story gate.

## Addendum 2026-12-24: hosted checks B1 (C46) and B2 (C45), D-081 Part B

Recorded by qa-engineer. Owner-reported by Santhosh on Vercel Preview `01f4dcf`, relayed by the coordinator; agents did not see Vercel (D-002a) and nothing was run.

| Check | Expected | Reported | Result |
|-------|----------|----------|--------|
| B1 (C46) `/dev/outbox` | Refused without the key; opens with the key | Refused without the key; opened with Santhosh's own `DEV_PAGES_KEY` | **PASS** |
| B2 (C45) refusal | `name@gmail.com` refused with the test-version message | Refused with that message | **PASS** |
| B2 (C45) acceptance | `name@example.com` accepted | Accepted | **PASS** |
| B2 outbox contents | Any message is addressed to `name@example.com` only | The outbox was **empty** | **Deferred**, not checked |

- **Why the outbox is empty (expected):** at `01f4dcf`, `getEmailSender()` is defined in `src/server/services/email.ts` and no code calls it (checked by QA with `git grep`). An empty outbox is therefore no evidence for or against the recipient rule on stored mail. That part stays covered by the automated tests above only.
- **Deferred to:** NUT-117 (STORY-02.03a), the first story that wires an email, as named by the product-owner (check P-13 in `sprint-02-review.md`, `e702795`). P-13 covers the mail showing in `/dev/outbox` and the 7-day listing limit. The NUT-117 test report should also record on the Preview that the outbox shows `name@example.com` only.
- **C46:** its closing condition (B1 Pass, D-081 ruling 6) is met. This also meets the precondition for the H6b monitor bypass (monitor only, `/api/live` only). Status changes are for master and the orchestrator to record.
