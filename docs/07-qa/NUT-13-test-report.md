# Test Report — NUT-13 / STORY-01.03: Email transport config (outbox, Resend adapter, `/dev/outbox`)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #48, developer code at `a1ae841` on `feat/NUT-13-email-transport` (QA tests on top: `e644c41`, `e8efcf0` and the commit that adds this report) |
| Environment | Local: Windows 11, Node 24, Postgres 17 container `nutrelia-db` (UTC), `next build` + `next start`, Playwright Chromium, Firefox, WebKit. Resend SDK stubbed; the live provider was never called |
| Date | 2026-12-12 |
| Test design | `docs/07-qa/NUT-13-test-cases.md` v0.2 (128 conditions) |
| **Recommendation** | **ACCEPT** (round 1; superseded by the round 2 addendum at the end: DEF-015 closed; no open Sev-1 or Sev-2; two Sev-3 defects, DEF-015 and DEF-016, are latent or status-only and are on the developer's fix list) |

## Summary

All nine acceptance criteria are verified by automated tests that run against the real adapters, a real Postgres and a real
production build. The full three-browser regression ended with 779 passed, 4 failed, 115 skipped by design and 17 not run
after a serial-mode failure; all 4 failures were QA test defects or a browser crash under load and are fixed or re-run green
(section "Automated Test Results"). Two product defects were found, both Sev-3: the 7-day retention delete follows the database
session time zone (DEF-015, latent: every supported database runs in UTC) and a closed `/dev/outbox` answers a React
Server Component request with 200 instead of 404 (DEF-016, status only, no data). Follow-up #49 does not break AC-5.

Note for the fix pass: the developer's list (B1 to B5, A3) changes behaviour that this suite pins as observations (see
"Pinned observations"). Those cases will fail by design after the fix and must be updated by QA, not weakened.

## AC Verification Matrix

Test file keys: S = `tests/acceptance/nut-13/ac1-ac3-ac6-sender.test.ts`, E = `ac7-ac9-env.test.ts`, ST = `static-checks.test.ts`,
DB = `db-outbox.test.ts`, PG = `e2e/nut-13-qa-page.spec.ts` (3 browsers), GT = `e2e/nut-13-qa-gate.spec.ts` (Chromium, own
servers), DEV = developer's `src/**/*.test.ts(x)`, `tests/integration/email-outbox.test.ts`, `e2e/nut-13-dev-outbox.spec.ts`,
`e2e/nut-13-boot-refusal.spec.ts`. IDs are those of the test design.

| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 Outbox transport writes one row, nothing leaves | AC1-01..11 (S, DB, ST), D1..D3 | Decision table, boundary (254/320 chars, control characters, empty), black box with spy on the SDK | Pass | Outbox: exactly 1 row, 0 SDK calls in D1, D2, D3; invalid address, subject or text gives `VALIDATION` with no row and no SDK call; `timestamptz(3)` and the `created_at DESC, id DESC` index confirmed in `information_schema` and `pg_indexes`; migration is expand-only and upgrades from the first migration (AC1-04) |
| AC-2 Resend adapter (stubbed SDK) | AC2-01..08 (S, GT bundle scan, ST) | Black box, error guessing | Pass | One SDK call per send with `from`, `to`, `subject`, `text`; `{ data, error }` with an error is a failure; key and sender never in the client bundle (AC2-08, AC7-10); `resend` exact-pinned 6.43.2 and imported only by the adapter |
| AC-3 Preview copy, exactly one per message | AC3-01..09 (S, DB), D3, D6 | Decision table, state | Pass | D3: 1 row (not 2); D6: 1 SDK call and 1 row; provider failure on preview still writes the copy; a copy failure after provider success is `ok` and logged by code only; no retry |
| AC-4 `/dev/outbox` page | AC4-01..22 (PG x3 browsers, GT, DEV), SEC-01, NFR-01, NFR-02 | Boundary, equivalence, exploratory | Pass | Newest first with stable tie order; semantic table with caption and `th scope=col`; only http/https linked, `rel="noopener noreferrer"`, trailing punctuation excluded; `<script>`, `javascript:` and entities render as text (SEC-01); 320/360 px: no page-level horizontal scroll; cap exactly 100 rows with the note; dynamic (a row inserted after start shows on reload); noindex header and meta, CSP clean, no console problem; DB down answers 500 in 571 ms with no leak (AC4-13); UTC timestamps for TZ UTC, Asia/Kolkata and America/Los_Angeles (AC4-14) |
| AC-5 Gate closed gives 404, no leak, no row | AC5-01..08 (GT, DEV), D4, D5 | Decision table, error guessing | Pass (one Sev-3 side finding, DEF-016) | First response is 404, same content type, no `location`, no outbox header, same visible title, heading and text as an unknown URL (AC5-01). `Accept` and RSC variants carry no row, address or page text. **DEF-016:** the RSC form answers 200 (4,270 bytes) where an unknown URL answers 404 (3,752 bytes). Status only, so AC-5 "no leak of content" holds; see "Follow-up #49" |
| AC-6 Failures: typed `Result`, never throws, no PII in logs | AC6-01..13 (S) | Error guessing, fault injection | Pass | 429 gives `RATE_LIMITED` with `retryAfter` (default 60, max 3600); every other failure gives the fixed `INTERNAL` message; timeout at 10 s; log capture is non-empty for the failure and contains no sentinel address, subject, body, token or key (log lines hold the HTTP status only); no `requestId` (no request-ID layer exists yet, observation O-1) |
| AC-7 Boot validation by transport | AC7-01..12 (E, GT) | Equivalence partitioning, decision table | Pass | `resend` needs `RESEND_API_KEY` and `EMAIL_FROM`; whitespace-only counts as missing; no key-prefix check; sender shape checked; multi-fault order `["APP_ENV","RESEND_API_KEY","EMAIL_FROM"]`; messages name variables, never values; `runVercelBuild` refuses with the executor never called (AC7-12); `outbox` needs neither variable |
| AC-8 `deleteOutboxOlderThan(days, now)` retention | AC8-01..11 (DB), NFR timing | Boundary-value analysis | Pass in UTC; **DEF-015** for other session zones | Exact 7-day boundary (strictly older deleted, equal kept), returns the count; days 0, -1, 1.5, NaN, 36501 rejected with `VALIDATION` and nothing deleted; days 1 and 36500 accepted; 9,000-row delete 61 ms. `it.fails` pins DEF-015 for Kolkata (deletes 1, expected 2) and Los Angeles (deletes 4, expected 2) |
| AC-9 Boot refusal on unset or invalid `APP_ENV` | AC9-01..10 (E, GT, DEV) | Equivalence partitioning, boundary | Pass | 15 bad values (unset, empty, whitespace, `production`, `Preview`, ` preview`, `staging`, and others) for both transports: exit code 1, one-line message naming `APP_ENV`, nothing listening, no sentinel in output; `.env*` files absent (AC9-09); `vercel-build` refuses before touching the database (AC9-07) |

### Decision table D1..D7 (measured)

| # | `EMAIL_TRANSPORT` | `APP_ENV` | SDK calls per send | Outbox rows per send | `/dev/outbox` | Where measured |
|---|---|---|---|---|---|---|
| D1 | outbox | local | 0 | 1 | 200 | S, GT |
| D2 | outbox | ci | 0 | 1 | 200 | S, PG (3 browsers) |
| D3 | outbox | preview | 0 | 1 (not 2) | 200 | S, GT |
| D4 | resend | local | 1 | 0 | 404 (RSC form 200, DEF-016) | S, GT |
| D5 | resend | ci | 1 | 0 | 404 (RSC form 200, DEF-016) | S, GT |
| D6 | resend | preview | 1 | 1 | 200 | S, GT |
| D7 | any | unset, empty, whitespace, `production`, `Preview`, ` preview`, `staging` | app does not boot (exit 1) | n/a | n/a | E, GT |

## Automated Test Results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| QA Vitest acceptance (4 files) | `npx vitest run tests/acceptance/nut-13` | 230 | 228 + 2 expected failures (DEF-015) | 0 | 0 | not timed |
| Full Vitest regression (once) | `npm test` | 1,200 | 1,195 + 2 expected failures | 3, see below | 0 | 342 s |
| Re-run of the 3 failed files | `npx vitest run` on the 3 files | 86 | 86 | 0 | 0 | 101 s |
| Lint | `npm run lint` | whole repo | clean | 0 | n/a | n/a |
| Type check | `npx tsc --noEmit` | whole repo | clean | 0 | n/a | n/a |
| Build | `npm run build` (under the build lock) | n/a | rc 0 | 0 | n/a | n/a |
| Full e2e, 3 browsers | `E2E_ALL_BROWSERS=true npx playwright test --retries=0 --workers=3` | 915 | 779 (chromium 304, firefox 246, webkit 229) | 4, see below | 132 (115 skipped by design, 17 not run after a serial failure) | 18.0 min |
| Re-run: gate, page and NUT-14 contrast specs, Firefox and WebKit | `playwright test ... --project=firefox --project=webkit` | 124 | 67 | 1 (WebKit AC4-08, QA test sizing, see below) | 44 skipped by design, 12 not run after that failure | 4.3 min |
| Re-run: page spec, all three browsers | `playwright test e2e/nut-13-qa-page.spec.ts` | 60 | 60 (20 per browser) | 0 | 0 | 2.4 min |

Per-browser totals of the full e2e run: **Chromium** 304 passed, 0 failed, 1 skipped; **Firefox** 246 passed, 2 failed, 57
skipped; **WebKit** 229 passed, 2 failed, 74 skipped. The skipped counts are specs that skip by design outside Chromium
(developer's NUT-13 specs, NUT-14 server specs, my gate spec) plus the tests that did not run after a serial-mode failure.
Expected failures (`test.fail()`: DEF-016 twice, NUT-14 DEF-005 once per browser) show as an x in the list reporter and count
as passed.

Note: the full 3-browser run is the orchestrator's G5 e2e evidence for this branch. The last two spec edits (below) were
verified by the re-runs in the table, not by a second full run, because each full run holds the shared build lock for 18
minutes.

### Failures and what they were

| # | Where | Cause | Type | Resolution |
|---|-------|-------|------|------------|
| 1 | Full Vitest: `tests/config/nut-12-config.test.ts` (no raw SQL) | My time-zone case used `Prisma.raw` | Test defect (QA) | Fixed in `e8efcf0` (zone set through the connection URL); passes |
| 2 | Full Vitest: NUT-12 `ac1-migrations` AC1-11, `ac3-ac4-vercel-build` AC3-04 | 60 s timeouts while other agents ran e2e on the same machine | Environment (load) | Re-run alone: pass. Pre-existing tests, not touched by NUT-13 |
| 3 | e2e Firefox and WebKit: `nut-13-qa-gate.spec.ts` AC9-06 (0 ms) | `afterAll` dropped a scratch database that the Chromium-only spec never created | Test defect (QA) | `afterAll` runs only in Chromium; re-run: skipped by design, no failure |
| 4 | e2e WebKit: `nut-13-qa-page.spec.ts` AC4-04 | WebKit does not Tab to links (engine behaviour, same as NUT-14) | Test defect (QA) | Same handling as NUT-14: key press, then programmatic focus; re-run: pass |
| 5 | e2e WebKit: AC4-08 in the re-run (first run did not reach it) | A single unbroken run of 1,000,000 characters takes more than 90 s to lay out in WebKit | Engine behaviour, see O-7 | Run is 100,000 characters in WebKit and 1,000,000 elsewhere; 60 of 60 pass |
| 6 | e2e Firefox: NUT-14 `AC8-07 / EXP-3 evidence ... dark at 1440 px` | Firefox protocol error while closing (`nsIRemoteDebuggingPipe.sendMessage`) after 34.6 s under load | Environment (load) | Re-run alone in Firefox and WebKit: pass |

## Non-Functional Checks

| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Performance, list page | NFR-01 | 10,000-row table, `next start`, repeated requests | Page over HTTP: median 66 ms, p95 122 ms. Repository list query: p95 63 ms, plan is an index scan with no Sort. Cap holds: 101 rows seeded, 100 returned |
| Performance, retention delete | NFR-01 | 9,000 rows older than the cutoff | 61 ms |
| Security smoke: injection and XSS | NFR-04 | `<script>`, `javascript:`, `JaVaScRiPt:`, `data:`, `vbscript:`, entities, in address, subject and body | Rendered as text; no schemes linked except http/https; no console error, no CSP violation |
| Security smoke: gate, leakage | NFR-04 | D4/D5 plain, `Accept`, RSC requests; DB down; client bundle scan; HTML scan for key and sender | Closed gate answers 404 with no row, address or page text (RSC status differs: DEF-016); DB down answers 500 in 571 ms with no leak; key and sender not in any client bundle or HTML |
| Security smoke: secrets and logs | NFR-04, NFR-20 | Log capture with sentinel address, subject, body, token, key; static scan for key-shaped strings; CI and playwright config | Logs hold fixed text and the HTTP status only; no key-shaped string committed; CI sets no Resend variable |
| Dependencies | NFR-04 | `npm audit --audit-level=high`; license; diff | 0 vulnerabilities; `resend` 6.43.2 MIT, exact-pinned; 4 new transitive packages (`@stablelib/base64`, `fast-sha256`, `postal-mime`, `standardwebhooks`); only dependency added. `gitleaks` is not installed locally (CI runs it; my own scan is clean) |
| Accessibility | NFR-02 | axe (`@axe-core/playwright`) at 360 and 1440 px x light and dark x empty and populated, in 3 browsers | 0 serious or critical violations in all 8 states in each browser; table has a caption and column headers; links reachable by keyboard with a visible ring; no keyboard trap |
| Scope | n/a | Diff against `master` | Within the story's files; NUT-12 acceptance diff empty; first migration byte-identical; `components.json` unchanged; `src/components/ui` gains only `table.tsx`; the developer's NUT-11/NUT-14 test edits only update expectations |

## Follow-up #49 (page-level `notFound()` answers with the client error shell)

Judgement: **it does not break AC-5, and it is not a blocker.** AC-5 and AC5-01 require a 404 on the first response with
no content leak. Measured: the first response is 404, same content type, no redirect, no outbox-specific header, and after
hydration the visible title, heading and text equal those of an unknown URL. What differs is the raw HTML (7,082 bytes with
`<html id="__next_error__">` for the closed route, against 8,186 bytes for an unknown URL), which only a client without
JavaScript or a script comparing bytes can see. No row, address or outbox text is in it. The sibling finding on the RSC
request form is a status difference (200 against 404) and is logged as DEF-016, Sev-3, with the same root cause as #49 and
NUT-15 DEF-011 (#52). One fix for the shared cause (decide the gate before the response streams, or answer the closed gate
from a route handler or `proxy.ts` rewrite to the unknown-URL page) should close #49, DEF-016 and DEF-011 together; remove
the two `test.fail()` markers with it.

## Exploratory Testing

- Charter: break the gate and the page with hostile and oversized content, and watch what a script can learn from a closed route. Time-boxed, across the three engines.
- EXP-1 rapid reloads while rows are inserted: always 200, never an error page, no stale list.
- Upper-case scheme `HTTPS://EXAMPLE.TEST/UP` is linked (browsers treat schemes case-insensitively): accepted, O-5.
- Two seeded rows with the same timestamp keep a stable order (newest id first) across reloads.
- Found DEF-015 by isolating the delete path with SQL inserts under three session zones, and DEF-016 by comparing the RSC form of a closed route with that of an unknown URL.
- WebKit performance cliff for one very long unbroken run: O-7.

### Pinned observations (not defects; behaviour as built, tests pin it so a change is noticed)

| # | Observation | Related review item |
|---|-------------|---------------------|
| O-1 | `INTERNAL` Results carry no `requestId` (no request-ID layer exists yet) | n/a |
| O-2 | `email-policy.ts` has no `server-only` import (it is pure and documented as such) | STD-06 / B9: test will change with the fix |
| O-3 | Address is stored exactly as given (not trimmed or lower-cased); `RESEND_API_KEY` and `EMAIL_FROM` are not trimmed | SEC-02 / B1: tests will change with the fix |
| O-4 | An invalid `now` throws a `PrismaClientValidationError` and deletes nothing | QLT-02 / B3: test will change with the fix |
| O-5 | Upper-case `HTTPS://` is linked | none |
| O-6 | The cap note ("Shows the newest 100 messages at most.") shows only when rows exist; empty shows "No messages yet" | none |
| O-7 | WebKit lays out one unbroken run in super-linear time: 100,000 characters 124 ms, 300,000 characters 1.5 s, 1,000,000 characters more than 90 s (Chromium: 56 to 84 ms at every size). `text` has no length limit at the sender. Dev-only page, so Sev-4 at most; reviewers' A3 (maximum `text` length at the send boundary) removes the risk | PRF-01, PRF-02 / A3 |
| O-8 | `retryAfter` defaults to 60 and falls back to 60 when the header is above 3600 | QLT-04 / B5: test will change with the fix |
| O-9 | Sender shapes `"Nutrelia"`, `"<>"` and values with CR/LF are rejected | none |

## Defects

| ID | Title | Severity | Status | Linked AC | Jira / GitHub |
|----|-------|----------|--------|-----------|---------------|
| DEF-015 | `deleteOutboxOlderThan` follows the database session time zone (wrong rows deleted when the zone is not UTC); latent, all supported databases run in UTC | Sev-3, P3 | Closed in round 2 (verified) | AC-8 | NUT-86, #55 |
| DEF-016 | Closed `/dev/outbox` answers an RSC request with 200 where an unknown URL gets 404 (status only, no data); same root cause as #49 and NUT-15 DEF-011 | Sev-3, P3 | Open | AC-5 | NUT-87, #56 |

Numbering: these were first filed as DEF-013 and DEF-014, then renumbered twice because NUT-15 QA and master took DEF-013
(Lighthouse LCP) and DEF-014 (nfr.yml, AC8-04) on their branches. Jira (NUT-86, NUT-87) and GitHub (#55, #56) titles, labels
and the defect files carry the final IDs DEF-015 and DEF-016.

Open by severity: Sev-1 0, Sev-2 0, Sev-3 2, Sev-4 0.

## Checks only Santhosh can do on the Vercel preview (not run by QA)

| ID | What Santhosh does | Status |
|----|--------------------|--------|
| H-01 | Open `<preview-url>/dev/outbox` while logged in to Vercel (laptop, then phone): the teal page with "No messages yet" | Not run |
| H-02 | Same page in dark mode | Not run |
| H-03 | Neon console: table `email_outbox` exists and is empty; two migrations listed | Not run |
| H-04 | Vercel preview variables: `EMAIL_TRANSPORT=outbox`, `APP_ENV=preview` present | Not run |
| H-05 | Later, with H3 (Resend account): set `resend`, add key and sender, redeploy | Not run (H3 open, D-016) |
| H-06 | A real send | Not run (verified in S2) |

## Residual Risks / Notes

- DEF-015 is invisible while every database runs in UTC; it matters if a database is ever created with another zone. It is on the fix list as B11.
- No live provider is exercised: the Resend adapter is verified against a stub of SDK 6.43.2 only. The first real send is an S2 check (H-06).
- The developer's fix pass (A1 to A3, B1 to B11) changes behaviour pinned by O-2, O-3, O-4, O-8 and by the sender's maximum-length rule; QA updates those cases after the fix and re-runs the three-browser regression. The two `it.fails` and two `test.fail()` markers must be removed with their fixes.
- The full e2e run took 18 minutes with `--workers=3` while other agents shared the machine; load timeouts appeared in 3 of the 6 failures above. CI (one job, clean machine) ran green on `a1ae841`.
- Build-lock note: `build-lock-2` was left stranded by a reviewer, so this run used `build-lock-3` on the orchestrator's instruction.
- Tooling gaps: `gitleaks` is not installed locally (CI covers it).

---

# Round 2 addendum: re-verification of the fix pass (head `f082aef`)

| Field | Value |
|-------|-------|
| Date | 2026-12-12 |
| Build / commit | PR #48 head `f082aef` (developer round 2 `4acb885`, round 3 `25fcf09`; QA tests `64f6d96`; this addendum adds the commit that follows) |
| Environment | Same as above; machine shared with other agents' e2e runs (see "Load note") |
| Reviews | All four round-2 delta reviews are APPROVE or APPROVE WITH COMMENTS (0 open Blocker, Critical, Major) |
| **Recommendation** | **ACCEPT.** No open Sev-1 or Sev-2. DEF-015 is verified and closed. DEF-016 stays open (Sev-3, status only) for master's deferral ruling with #49 and NUT-15 DEF-011. DEF-017 (Sev-4, test) is fixed and verified. This supersedes the round-1 recommendation line |

## What changed since round 1 and how QA covered it

| Fix (consolidated list) | QA coverage | Result |
|---|---|---|
| A1 index `idx_email_outbox_created_at_id` | `db-outbox.test.ts` AC1-03 asserts the name from `pg_indexes`; migration upgrade path AC1-04 | Pass |
| A3 body limit 20,000 (typed `VALIDATION`, no row, no SDK call) | `round2.test.ts` R2-01 at 1, 19,999, 20,000 and 20,001; AC1-05 and AC3-04 now use the new limit; 20,000 emoji are accepted (the limit counts code points, so QLT-R2-04(a) is disproved) | Pass |
| B1 trim `EMAIL_FROM` and `RESEND_API_KEY` | AC7-03 now expects trimmed values; whitespace-only still counts as missing | Pass |
| B2 `/dev/outbox` allow-list on `APP_ENV` | `round2.test.ts` R2-05 including `production`; D1..D7 re-run in `nut-13-qa-gate.spec.ts` | Pass |
| B3 invalid `now` gives `VALIDATION` | AC8-11 for Invalid Date, string, null, object, number, year 10000, year before 0000: typed error, nothing deleted | Pass |
| B4 abort at the deadline, idempotency key | R2-02 (key in the SDK options, never in the payload), R2-03 (signal not aborted at 9,999 ms, aborted at 10,000 ms, not aborted after a normal answer) | Pass |
| B5 429 by status or by error name, `retry-after` capped at 3,600 | R2-04: 3,600, 3,601 and 999,999 give 3,600; the three quota names without a status give `RATE_LIMITED`; 422 gives `INTERNAL`; O-8 retired | Pass |
| B6..B10 (adapter length, one DB URL constant, " UTC" from `en.json`, `server-only`, comments) | `static-checks.test.ts`, NUT-12 config test (26 of 26), `format-utc-timestamp` unit test, AC4-14 timestamps in three zones | Pass |
| B11 / DEF-015 retention independent of the session zone | AC8-08 in UTC, Asia/Kolkata, America/Los_Angeles and Pacific/Kiritimati (UTC+14); the two `it.fails` markers are gone | **Pass, DEF-015 closed** |
| B12 / DEF-016 | Not fixed by design (same root cause as #49 and DEF-011). The two `test.fail()` markers stay and still fail as expected (D4, D5), so the fix will be noticed | **Open, for master** |
| PRF-01 / QLT-R2-02 linear link trimming | `round2.test.ts` R2-06 (nine 2,026-character `)` runs under both caps) plus the developer's 50 ms bound test | Pass |
| SEC-08 / SEC-09 comments and README | Comment and README wording only; no behaviour change; read in the diff | Pass |

Pinned observations O-2, O-3, O-4 and O-8 are retired: the tests now assert the new behaviour. O-1, O-5, O-6, O-7 and O-9 are unchanged. O-7 (WebKit layout of one unbroken 300,000-character run) can no longer be reached from `send`, because the 20,000 body limit holds first.

## Results at `f082aef`

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Full Vitest, once | `npm test -- --maxWorkers=2` | 1,296 | 1,247 | 3, load timeouts, see below | 46 (the files whose set-up timed out) | 1,554 s |
| Re-run of the five failing files | `npx vitest run <files> --maxWorkers=1`, two runs | 79 | 79 (email-outbox 41, migrations 7, harness-safety 17, ac5-seed 8, health 6) | 0 | 0 | 410 s and 182 s |
| QA acceptance, NUT-13 | `npx vitest run tests/acceptance/nut-13` | 282 | 282 | 0 | 0 | not timed |
| Type check, lint | `npx tsc --noEmit`, `npm run lint` | whole repo | clean | 0 | n/a | n/a |
| Build, under `build-lock-3` | `npm run build` | n/a | rc 0 (the known Edge-runtime `process.exit` warning for `instrumentation.ts`, unchanged from NUT-12) | 0 | n/a | n/a |
| Full e2e, 3 browsers, under `build-lock-3` | `E2E_ALL_BROWSERS=true npm run test:e2e -- --workers=2 --retries=0` | 915 | 797 (chromium 304, firefox 246, webkit 247, including 5 expected failures) | 1 (DEF-017, a test defect) | 117 skipped by design | 30.0 min |
| Re-run of the failed case | `playwright test e2e/nut-14-qa-components.spec.ts -g AC3-12`, 3 repeats x 3 browsers | 18 | 18 | 0 | 0 | 1.2 min |
| Re-run after the DEF-017 fix | same file, `-g "AC3-12 an invalid field" --repeat-each=10`, 3 browsers | 30 | 30 | 0 | 0 | 2.6 min |

Expected failures counted as passed: DEF-016 `test.fail()` in D4 and D5 (Chromium only), NUT-14 DEF-005 once per browser. NUT-13 e2e specs: 98 results, 2 of them the expected DEF-016 failures, no real failure.

**Load note.** Other agents ran e2e and builds during the full Vitest run, which took 1,554 s against 342 s in round 1. Five database-backed files timed out at 60 s (three tests, plus the set-up of `health.test.ts` and `tests/integration/email-outbox.test.ts`, which skipped 5 and 41 tests). NUT-12's `ac5-seed` AC5-02 (64 s) failed again in the four-file re-run and passed in the next run (14 of 14, with `health.test.ts`). NUT-13 does not touch any of those NUT-12 files (diff against `master` is empty), so this is machine load, not a regression. `email-outbox.test.ts`, which holds the DEF-015 zone cases, passed 41 of 41 on its own.

**CI.** PR #48 CI is green on the final head `f082aef`: run [48972703237](https://github.com/sankumar76/Nutrelia-App/actions/runs/48972703237) (success). The run on `64f6d96` (48972061275) is also green. The runs on `4acb885` and `25fcf09` failed on QA acceptance tests that still pinned the old behaviour (for example AC3-04, the 100,000-character body); `64f6d96` updated them, and those two runs are superseded.

## Defects after round 2

| ID | Title | Severity | Status | Jira / GitHub |
|----|-------|----------|--------|---------------|
| DEF-015 | `deleteOutboxOlderThan` followed the database session time zone | Sev-3, P3 | **Closed (verified)** | NUT-86 Done, #55 closed |
| DEF-016 | Closed `/dev/outbox` answers an RSC request with 200, an unknown URL with 404 | Sev-3, P3 | **Open**, for master's ruling together with #49 and NUT-15 DEF-011 (#52). Reviewer-quality's condition: fix before any public environment where the gate is closed exists (before a `production` `APP_ENV`) | NUT-87, #56 |
| DEF-017 | NUT-14 spec AC3-12 read `aria-describedby` once and raced the re-render in Firefox under load (test defect) | Sev-4, P3 | **Fixed and verified** (retrying assertion, 30 of 30 plus 18 of 18). The race did not reproduce on demand, so the proof is the code reading plus the repeats, as for DEF-008 | NUT-90, #60 |

Open by severity: Sev-1 0, Sev-2 0, Sev-3 1 (DEF-016), Sev-4 0.

## Deferred items QA agrees with

- QLT-R2-03 (database sessions must be UTC before STORY-02.03 adds `expires_at`): solution-architect.
- QLT-R2-01 (stable `idempotencyKey` per logical message in STORY-02.03): scrum-master and product-owner.
- Raw `DELETE` in a repository (outside the raw-SQL list in `coding-standards.md:92`): record as an exception or extend the rule, master.

## Verdict

**ACCEPT.** All nine ACs are verified at `f082aef`: the AC matrix above holds, with AC-8 now exact in every session zone and AC-5 unchanged (404, no leak, no row; only the RSC status differs, DEF-016). Full regression is green after re-running the files that timed out under load, CI is green on the head, and there is no open Sev-1 or Sev-2. Master's story gate decides DEF-016 and QLT-05 / #49.

---

# P1 / P2 addendum: merge of `master` (NUT-15) and re-verification (D-025 pre-merge conditions)

| Field | Value |
|-------|-------|
| Date | 2026-12-12 |
| Heads | P1 `ee941f2`; merge commit `b016d92` (`origin/master` c979b6c, NUT-15, merged with no rebase or force push); developer fix `d56f324`; reviewer-standards P2 delta `8b90261` (docs only). Code and tests verified on `d56f324`; `8b90261` adds only `docs/06-reviews/NUT-13/standards.md` |
| **Recommendation** | **ACCEPT.** The two failures the merge caused are fixed and green; no open Sev-1 or Sev-2; the one red e2e case that remains is a tracked, unrelated NUT-15 test defect (DEF-018) |

## P1 and the merge

- **P1 (`ee941f2`):** the DEF-016 `test.fail` in `e2e/nut-13-qa-gate.spec.ts` now carries a reason naming DEF-016 / NUT-87 and C40. No other change.
- **Merge `b016d92`, three conflicts, none under `src/`:** `docs/07-qa/test-plan.md` keeps both sections (NUT-15 as section 10, NUT-13 renumbered 11); `playwright.config.ts` keeps the single `LOCAL_DATABASE_URL` in `e2e/support/local-database.ts` (the NUT-12 config test pins it) and re-exports it so the NUT-15 preview spec still imports it from the config; `tests/acceptance/nut-14/ac3-components.test.ts` expects both `table` and `sidebar`.
- **What the merge broke (CI run 49001767279, red, Chromium: 493 passed, 2 failed).** The NUT-15 shell changed the unknown-URL page, so two NUT-13 cases saw it:
  1. AC5-01 (D4): the closed `/dev/outbox` had the title "Nutrelia", an unknown URL now has "Page not found | Nutrelia". Product fix by the developer in `d56f324`: `generateMetadata` returns `getNotFoundMetadata()` when the gate is closed (unit test updated). The assertion is unchanged. **This was a real AC-5 regression that the merge exposed; the fix restores "indistinguishable".**
  2. AC-4 link count (developer spec): the shell adds a link, so the count is scoped to the table, same assertion.

## Results on `d56f324` (under `build-lock-3`, one hold)

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Type check, lint | `npx tsc --noEmit`, `npm run lint` | whole repo | clean | 0 | n/a | n/a |
| Full Vitest | `npm test -- --maxWorkers=2` | 1,653 (88 files) | 1,653 | 0 | 0 | about 13 min |
| Build | `npm run build` | n/a | rc 0 | 0 | n/a | 28 s |
| Full e2e, 3 browsers | `E2E_ALL_BROWSERS=true npm run test:e2e -- --workers=2 --retries=0` | 1,581 | 1,281 (chromium 520, firefox 390, webkit 371, each including its expected failures) | 4, classified below | 296 skipped by design | 40.8 min |
| Re-run of the 4 failed cases, Firefox and WebKit, 2 workers | `playwright test ... -g <the four titles>` | 10 | 9 | 1 (DEF-018) | 0 | 44 s |

Expected failures counted as passed (9): DEF-016 `test.fail` in D4 and D5 (Chromium), NUT-14 DEF-005 once per browser (3), NUT-15 AC10-04 once per browser (3), NUT-15 AC5-02 `/diary/not-a-date` in Chromium. The NUT-13 e2e specs have no real failure; AC5-01 for D4 and D5 and the AC-4 link case now pass.

| # | Failed case (first run) | Cause | Re-run |
|---|---|---|---|
| 1 | Firefox NUT-14 AC3-12 autocomplete attributes (55 s) | Firefox protocol crash in `browserContext.close` after a set-up timeout (load; same family as round 1, item 6) | Pass |
| 2 | Firefox NUT-14 AC5-04 destructive button text, dark (38 s) | Set-up timeout (load) | Pass |
| 3 | WebKit NUT-14 AC1-08 / AC8-03 theme switch | Poll for the dark background timed out under load | Pass |
| 4 | Firefox NUT-15 AC10 / G-02 no console warning | Firefox logs "Loading failed for the `<script>`" for a chunk request aborted by the spec's own next navigation. **Known and tracked: DEF-018 (NUT-91, #62; also #64), Sev-4, test defect.** The same case failed on its first attempt in the `master` CI run 48999081055 on c979b6c and passed on the retry, so it is not caused by NUT-13 | Fails again at 2 workers (same chunk `3dhurzcqmzx6x.js`); not fixed here because it is a NUT-15 spec with its own defect owner |

**CI.** PR #48 CI is green on the head `8b90261`: run [49005278180](https://github.com/sankumar76/Nutrelia-App/actions/runs/49005278180) (quality, security and e2e all success). The run on `d56f324` (49004812804) was cancelled by the next push; the run on the merge commit `b016d92` (49001767279) was red for the two reasons above.

## Defects after P2

| ID | Status |
|----|--------|
| DEF-015 | Closed (round 2) |
| DEF-016 | Open, deferred by master (D-025 (1), C40), `test.fail` reason names it |
| DEF-017 | Fixed, verified (round 2) |
| DEF-018 (NUT-15) | Open, Sev-4, test, owned by NUT-15 QA; it makes the all-browser e2e show 1 red case until fixed. It is not a NUT-13 defect |

Open by severity: Sev-1 0, Sev-2 0, Sev-3 1 (DEF-016), Sev-4 1 (DEF-018, not NUT-13).

## Verdict

**ACCEPT** on the merged code. All nine ACs still pass after the merge (AC-5 restored by `d56f324`), full Vitest is 1,653 of 1,653, build and lint and type check are clean, the e2e has no NUT-13 failure and one red case that is a known NUT-15 test defect, and PR CI is green.
