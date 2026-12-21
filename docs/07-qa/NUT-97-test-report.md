# Test Report: NUT-97 / STORY-02.05 Login lockout and sign-up throttle (AUTH-06, NUT-17 SEC-01)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #100, branch `feat/NUT-97-login-lockout-signup-throttle`. Developer head `bd16fd0` (production code unchanged since); QA commits on top, **final head is the commit that adds this report** (tests, docs and defect records only; `git diff bd16fd0 HEAD -- src prisma` is empty). Base `master` was `ae95a6a` when the branch was cut; `master` is now `1e312b5` (PR #98 sharding and C74 are not in this branch) |
| Environment | Windows 11, Node 24, Docker PostgreSQL 17 (`nutrelia-db`, port 55432; private databases `nutrelia_e2e_nut97` and per-file `nutrelia_test_<hex>`), `npm run build` + `next start` on port 3197 (`APP_ENV=ci`), Playwright Chromium, Firefox and WebKit, 2 workers, one engine at a time, `--retries=0`. No shared or hosted environment was used |
| Date | 2026-12-15 |
| **Recommendation** | **REJECT** (1 open Sev-2, 2 open Sev-3; no Sev-1). Every AC that can be verified here passes except the three defect areas below. Re-test is cheap: the QA cases that expose them are already in the branch and turn green with the fixes |

## 1. Summary

The throttle is sound where it matters most: on every refused path (known, unknown and malformed identifier, ACCOUNT and IP key) the service makes **zero Argon2 calls**, the answer, `retryAfter` (fixed 900 / 3600) and the single log line are identical whichever key tripped, rows hold only 64-character HMAC hashes, the window slides exactly (899 s refused, 900 s and 901 s allowed; 3599 s refused, 3600 s allowed), a success never counts and never resets anything, and the storage failure policy is fail closed with bookkeeping failures that never change an outcome. An independent oracle (own HMAC and IPv6 /64 code, written from the architecture text and not from the source) agrees with the implementation on 46 IP-parsing cases and on the key layout.

Three defects stop the story: **DEF-030 (Sev-2)** a 128-character `U+0130` identifier makes the log-in answer INTERNAL instead of invalid credentials (reviewer-quality QLT-01, reproduced independently); **DEF-031 (Sev-3)** the Show password control stays enabled while the log-in is locked and a shown password stays shown after a lock or a sign-up refusal (QLT-05, QLT-06, ux-spec 0.9.6); **DEF-032 (Sev-3)** a failed count after the hosted `GLOBAL` reservation insert leaves the reservation `true` for 24 h (QLT-03). Reviewer finding PRF-02 (uncapped count read) did **not** reproduce as a measurable cost at 20 000 rows (section 6); it stays a reviewer recommendation, not a QA defect.

## 2. Rulings and conditions applied at execution

- Consistency-report section 8 (QA-OQ-1, 6, 7, 8, 9, OQ-ARCH-15 to NUT-118), architecture v1.0.15 to 17 (GLOBAL reservation, fail closed, zero Argon2), ux-spec 0.9.5 / 0.9.6 section 4.7.2 and 4.7.3 (focus follows where focus was when the lock engaged; Show password disabled while locked; a shown password is hidden again after a lock or a refusal), D-040 / HS-6.
- **Same-input ordering:** the IP-trip path still reads the account and writes an ACCOUNT row. Tagged `FLIPS-IN-NUT-118` in the tests; expected until NUT-118 (OQ-ARCH-15).
- **AC1-13 (b) design-text inconsistency (QA).** v0.2 of the test design said a correct log-in after five held verifications is allowed. Under the counting rule (5 failures in flight plus itself = 6) it is refused; the test asserts refused and the five held ones then complete as failures and the account stays locked. No product defect; the design text is corrected in this report.
- **X-01 (g) sign-up variant.** Held creations cannot be used for sign-up: Better Auth hashes inside its database transaction and the runtime pool is 5 connections, so ten held creations would starve the 11th request of a connection. The in-flight rule is verified with ten un-settled rows instead; the pool exhaustion itself is recorded in section 6 (not a defect of this story).
- **C41 / NUT-149 is moot for the window comparison:** `attempted_at` is `TIMESTAMPTZ(3)` and the client supplies the instant, so the comparison does not depend on the session zone. NUT-149 is **not** in `prisma/migrations` on this branch (last migration `20261215180000_auth_attempt`) and not on `master` (`git log origin/master`, head `1e312b5`). See AC-20.

## 3. AC Verification Matrix

Files (all in the branch): `tests/acceptance/nut-97/{ac13-ip-parsing,ac18-env-result-config,source-scans}.test.ts`; `tests/integration/qa-nut-97-{login-throttle,signup-throttle,signup-hosted,concurrency-failure}.test.ts` (real actions and services on a real migrated PostgreSQL, no database mocks); `e2e/nut-97-qa-{login-locked,signup-refused,a11y,direct-routes}.spec.ts`; helpers `tests/support/{qa-app,qa-argon,qa-logs,qa-metrics,rate-limit-oracle,sql-recorder,qa-hmac-secret}.ts`, `e2e/support/auth-attempts.ts`. "Dev" = developer's own tests that QA executed unchanged: `tests/integration/rate-limit.test.ts` (21), `e2e/nut-97-login-lockout.spec.ts` (20), unit tests in `src/`.

| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 lock per account, locked state | AC1-01..04, AC1-13 (a)(b); AC1-05, 06, 08, 09, 11, 12 (Dev e2e, 3 engines); AC1-07 (QA e2e click and Space); AC1-10 (Dev unit `auth-outcome`); AC1-14 | Boundary table (F x4 S, F x5 S, F x4 S F, ...) in three key modes, state transition, parallel, e2e | **Pass** except AC1-14 | AC1-14 **Fail**: Show password still enabled and a shown password stays `type=text` after the lock (DEF-031). Focus after click, Space and Enter passes (AC1-07, Dev) |
| AC-2 lock per IP | AC2-01..04, AC2-05 (Dev e2e) | EP: 5 accounts one header, other header unaffected, IPv6 | **Pass** | login-throttle suite; Dev e2e "IP key locks six different unknown IDs" on 3 engines |
| AC-3 one ACCOUNT key per account | AC3-01..03, 05..08 | Key-space collision, case and e-mail forms of one account | **Pass** | An unknown identifier equal to a real account id does not feed that account's key (R5); AC3-04 (plan on `app_user`, P3 informative) not run |
| AC-4 unknown identifier indistinguishable | AC4-01, 03, 04, **AC4-06**; AC4-02 via Dev / NUT-18 suites; AC4-05 recorded | Result diff, wall-clock medians | **Fail** (one case) | AC4-06 **Fail**: `"İ".repeat(128)` gives `INTERNAL` plus `auth.throttle.failed` (DEF-030). Timing medians recorded in section 6 (no usable difference at stand-in cost) |
| AC-5 order and zero Argon2 on refusal | AC5-01/02, 03, 05, 07, 08; AC5-04 NUT-18 suites unchanged | Statement trace through the pg client; operation counters | **Pass** | Trace per allowed log-in (10 statements incl. purge): `DELETE`, `INSERT IP`, `SELECT count`, `SELECT app_user`, `INSERT ACCOUNT`, `SELECT count`, then Argon2; autocommit (no `BEGIN` before the decision); refused: 0 hash, 0 verify for ACCOUNT known/unknown/malformed and IP trips; AC5-06 recorded (same shape for IP-trip and ACCOUNT-trip: the IP-trip path still reads the account, tagged for NUT-118) |
| AC-6 window slides | AC6-01..04, 07..09; helper-level exact seconds with injected `now`; AC6-05 (Dev unit); AC6-06 (QA e2e) | Boundary 899 / 900 / 901 s | **Pass** | 899 s refused, 900 s and 901 s allowed (a row exactly one window old is outside); only the oldest rows age out, the lock lifts in the browser after rows are 930 s old |
| AC-7 isolation | AC7-01, 02, 03 | Success never counts, never resets | **Pass** | `F x4 S F` verified (4 + itself = 5); success rows flagged true; no deletion of ACCOUNT or IP rows by a success |
| AC-8 same answer, one log event | AC8-01..06 | Result and log diff per key | **Pass** | `retryAfter` fixed 900 for ACCOUNT, IP, unknown; one `auth.login.throttled` with `key_type` only; rows aged 14 min 59 s vs fresh give the same answer; 14 min 30 s used at action level, exact seconds at helper level |
| AC-9 sign-up IP key | AC9-01..07 | EP per key | **Pass** | 10 per 3600 s, counts all rows (successes too); 11th refused with 0 Argon2 and no user |
| AC-10 EMAIL / AC-11 USERNAME | AC10-01..03, AC11-01, 03; AC11-02 via AC9 matrix | EP per key | **Pass** | 5 per 3600 s each, e-mail normalised, refusal text generic |
| AC-12 GLOBAL daily cap (hosted only) | AC12-01..06, 08..12; AC12-07 and 13 via X-01 (e); AC12-04 on ci | Reservation insert true then released; fault injection; parallel | **Pass** except 12-09 variant | 30 per 86400 s counting `success=true` only; released on every outcome except a created user (conflict, validation, common password, throttle refusal, throw); a failed release keeps the outcome and logs `bookkeeping_failed`; ci/local never touch it; 40 parallel sign-ups never create more than 30. **QLT-03 / DEF-032:** a throw after the insert keeps the reservation `true` (Fail) |
| AC-13 client IP | AC13-01..09 (46 cases, independent oracle); AC13-10, 11, 12 (integration per env); AC13-13 recorded | Decision table | **Pass** | first `x-forwarded-for` value, `isIP`, IPv4-mapped IPv6 to IPv4, IPv6 to /64, junk is missing; preview: missing is the shared key `missing-client-ip`; ci/local: missing or loopback has no IP key |
| AC-14 order in `registerUser`; over-count allowed | AC14-01..04, AC14-05 via X-01 | Statement trace; parallel | **Pass** | age check, throttle, common-password, username lookup, then hash inside the Better Auth transaction; throttle refusal makes 0 Argon2 and 0 `app_user` reads |
| AC-15 refusal copy, no enumeration, library string gone | AC15-01, 06, 07; AC15-02, 03 (QA e2e); AC15-04; AC15-05; AC15-08 recorded | Source scan, result diff, e2e | **Pass** except AC15-04 | exact en.json text; library "rate limit" strings absent; one alert, values kept, Create account enabled and focused. AC15-04 **Fail**: shown password stays shown after the refusal (DEF-031) |
| AC-16 window slides (sign-up) | AC16-01..03 (exact 3599 / 3600 / 3601 s at helper level), AC16-04 (QA e2e) | Boundary | **Pass** | after the hour the same e-mail is processed again (generic conflict, never the rate-limit text) |
| AC-17 purge on write, no raw data, timestamps | AC17-01, 02, 04, 05, 06, 07; AC17-03 via AC17-01 (no cron route called) | Row inspection, source scan, fault injection | **Pass** | rows older than 24 h removed on the next write (`lt` cutoff), fresh ones kept; only query-builder code in the throttle (no raw SQL); 64-hex hashes; no user id, e-mail or address in any row, log line or result; a failing purge logs `bookkeeping_failed` once and changes no outcome |
| AC-18 migration, secret, `ErrorDetails`, constants | AC18-02 (static), 04..07, 09, 11, 12, 15, 16, 17, 18; AC18-18 (b) QA e2e; AC18-10 partly via `e2e/env-fail-fast.spec.ts` (green; it boots with an invalid `APP_ENV`, the missing-secret refusal is the unit boundary in AC18-04..07); AC18-14 via full regression; AC18-01 Dev and existing `drift`/`migrations` tests | Static scan, env boundary 31 / 32 / 33, type test, header check | **Pass** | secret length boundary 31 refused, 32 and 33 accepted, equal-to-auth-secret refused; unknown `APP_ENV` refused; `retryAfter` only on RATE_LIMITED; no `Retry-After` HTTP header on any response of the lock; CI workflows wire a masked throwaway value (`.env.example` was not opened: read denied by policy; reviewers cover it) |
| AC-19 accessibility | AC19-01 (Dev axe 360 / 1440, QA axe refused sign-up 360 / 1440, QA axe locked 320 / 768 / 1024 light and dark), AC19-03, 05, 06 (QA a11y spec), AC19-04 | axe wcag2a/aa/21/22, reflow, semantics, reduced motion | **Pass** except AC19-04 | AC19-04 **Fail**: Tab goes `Show password`, `Log in`, link; UX 4.7.2 requires User ID, Log in, link (DEF-031). AC19-02 computed contrast: not run separately (axe contrast rule is green on both schemes) |
| AC-20 exit criterion (process) | AC20-01, 02 | Traceability | **Open (process)** | NUT-149 is **not** on `master` (head `1e312b5`) nor in this branch's migrations; PR #95 / C54 (a) (`5bcd06d`) is on `master` but the branch is behind `master` (`git merge-base --is-ancestor origin/master HEAD` is false), so rebase is needed before merge; product-owner / master to confirm the condition at the gate. Traceability: NUT-17 SEC-01 closes through AC-9..16, NUT-18 SEC-01 through AC-1..8 once DEF-030..032 are fixed |

Cross-cutting (section 6 of the design): X-01 concurrency pass; X-02 same answer pass; X-04 failure policy pass (5 login and 6 sign-up injection points, 2 hosted GLOBAL points, failed purge on log-in and sign-up, failed success update, failed release); X-06 key-space separation pass; X-08 figures recorded; X-10 pass (`/api/auth/*` answers 404, no cookie).

## 4. Automated Test Results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| QA suites, 7 files (3 acceptance in `tests/acceptance/nut-97`, 4 integration `tests/integration/qa-nut-97-*`) | included in the full run below (239 tests = 3680 minus the 3441 of the G5 baseline) | 237 | 2 (AC4-06 = DEF-030, QLT-03 case = DEF-032; both deliberate) | 0 | |
| QA integration with real Argon2id (`QA_REAL_ARGON=1`; login, sign-up, concurrency/failure files) | `QA_REAL_ARGON=1 npx vitest run tests/integration/qa-nut-97-{login,signup,concurrency}*` | 113 | 112 | 1 (AC4-06) | 0 | 115 s |
| Full regression before QA files (G5 log, `7109b35` minus QA tests) | `npm test` | 3441 | 3440 | 0 | 1 todo | |
| **Full regression with QA files (final head `9d47be5`)** | `npx vitest run --coverage` (dev worktree) | 3680 | 3677 | 2 (the two QA cases above) | 1 todo | 631 s |
| Playwright Chromium (all 1272; the a11y spec, 9 tests, was run separately afterwards: 9 of 9 pass) | `npx playwright test --project=chromium --workers=2 --retries=0` | 1272 | 1258 | 3 (DEF-031) | 11 | 25.7 min |
| Playwright Firefox | same, `--project=firefox` (run before the a11y spec existed) | 1272 | 1077 | 4 (2 DEF-031; 2 `nut-15-qa-no-sideways-scroll` AC10 timeouts at 30 s, known DEF-023 / NUT-96, Sev-4 test defect, not this story) | 191 | 47.6 min |
| Playwright WebKit | same, `--project=webkit` (includes the a11y spec) | 1281 | 1057 | 2 (DEF-031) | 222 | 39.0 min |
| CI on head `9d47be5` (the last commit with test code) | GitHub Actions run 49684291782 | quality: 157 files, 2 failed (the same two QA cases, identical to local); security: pass; e2e jobs skipped because they need `quality` | | | | |

**Expected-failure markers.** All figures above were taken with the four defect-exposing cases failing for real. After those runs, and as the project convention requires (test-plan section 13: `test.fail(true, "DEF-NNN ...")` in Playwright, `it.fails` in Vitest, removed in the fix commit), I marked them: AC4-06 `it.fails` (DEF-030), the QLT-03 case `it.fails` (DEF-032), and AC1-14, AC19-04, AC15-04 `test.fail` (DEF-031). CI is therefore green on the final head while the story stays REJECTED on the three open defects; the developer removes each marker in the fix commit and the case then has to pass. **CI on the final head could not run:** `master` moved (NUT-19 tripwire hardening, `6f273c4`) and PR #100 now conflicts with it in `tests/acceptance/nut-19/source-scans.test.ts` (`mergeStateStatus DIRTY`), so GitHub starts no pull-request run. The developer must rebase on `master`; the markers make the QA cases pass as expected failures, and the three-engine e2e numbers above were taken locally. The last CI evidence is run 49684291782 on `9d47be5`.

Notes on the regression: in the first full run on `7109b35` four tests failed: AC4-06 (the QA case that exposes DEF-030); two **QA test defects of mine** (my plan check used the unsafe raw SQL calls and my source scan spelled their names, which tripped the coding-standards-section-10 scans in `nut-12-config` and `nut-13/static-checks`; fixed in `bf2b7ab` and `93a9ca5`, both scans green on re-run, 67 of 67); and one NUT-12 test (`AC1-11` two simultaneous builds) that timed out at 61 s while my ESLint run shared the machine; it passed alone. No existing test was edited, weakened or skipped.

## 5. Non-Functional Checks

| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Security: zero Argon2 on refusal | AUTH-06, threat B1 | operation counters through a recording Argon2 module | Pass on all refused paths (login ACCOUNT known, unknown, malformed; IP; sign-up IP, EMAIL, USERNAME, GLOBAL) |
| Security: enumeration | AUTH-06, AC-4, AC-8, AC-15 | result and log diff across keys | Pass: identical text and `retryAfter`; one log line with `key_type` only; no header differences |
| Security: no PII in rows, logs, results | AC-17 | row and output inspection with the synthetic marker values | Pass (64-hex only) |
| Security: error leakage | X-04 | injected `ECONNREFUSED 203.0.113.99:5432` | Pass: never in result, rows or logs; generic INTERNAL text |
| Security: direct auth routes | X-10 | POST to `/api/auth/sign-in/email`, `.../username`, `/api/auth/sign-up/email`, `/api/auth/get-session` | Pass: 404, no `set-cookie`; nothing to bypass the action throttle |
| Security: forged `x-forwarded-for` | AC-13 | junk, oversized, IPv6, mapped, duplicated headers | Pass at the parser; note that a spoofable header is only as strong as the platform proxy (architecture B1, HS-6 behind Vercel Authentication) |
| Accessibility | NFR a11y | axe (wcag2a/aa/21aa/22aa) light and dark; reflow 320; keyboard; semantics; reduced motion | Pass except the Show password / Tab-order item (DEF-031) |
| Performance | NFR-12 | statements and wall clock; see section 6 | Recorded; no target exists for the actions (PRF-08) |

## 6. Recorded Figures (X-08, AC4-05) and Observations

Stand-in Argon2 in the matrices (real Argon2id re-run: section 4). Local PostgreSQL, one connection pool of 5 as in production code.

- Statements per allowed correct log-in with a header: **10** (purge, 2 inserts, 2 counts, 1 account read, Better Auth reads, success update); per refused log-in (ACCOUNT key only): **4**.
- Count plan at 50 000 `auth_attempt` rows: **Index Scan** on `idx_auth_attempt_action_key_type_key_hash_attempted_at`, filter `NOT success`; no sequential scan.
- Flood of 1 000 refused log-ins against one locked account: **+1 000 rows** (every refused attempt inserts, by ruling QA-OQ-1), 24 ms per request on an idle machine.
- **PRF-02:** one refusal with **20 000** counted rows on the key took **25 ms** on an idle machine (24 ms per request in the 1 000-row flood), and 78 ms against 36 ms per request in the real-Argon2 run taken while another agent's e2e was running; the full-regression runs (machine saturated) gave 175 to 190 ms against 82 to 155 ms for the flood. So the cost per refusal grows at most about two-fold at 20 000 rows and is dominated by machine load, well below the reviewer's 50 to 100 ms at 10 000 rows on an idle machine. Not a defect; capping the read at `limit + 1` stays a sound, cheap recommendation (PRF-02, Major in the review).
- **AC4-05 timing (stand-in, idle machine):** allowed known-wrong 39.6 ms, allowed unknown 30.0 ms, locked known 26.9 ms, locked unknown 30.2 ms. A refusal is cheaper than an allowed attempt, as designed; the known/unknown difference is within noise at stand-in cost. Real Argon2id medians: allowed known-wrong 84.6 ms, allowed unknown 76.1 ms, locked known 37.3 ms, locked unknown 36.7 ms (the remaining 37 ms is the throttle statements, identical for known and unknown).
- **X-01 (e):** 40 parallel valid hosted sign-ups from an empty cap: outcomes recorded in two runs: 1 created and 39 refused (machine under load), and **0 created and 40 refused** (final run). When more requests than the cap arrive in the same instant, every one inserts its true reservation before any counts, so all of them can see more than 30 and all are refused, including the first 30. This is the over-count the design accepts (R6; strict cap, never an overshoot) but it means a burst of 31 or more simultaneous sign-ups on the hosted preview creates nobody until the released rows slide out of the count (they are `false` at once, so the next request succeeds). Not a defect against the rulings; recorded for the architect (liveness under burst, RISK-P3). The cap holds (never more than 30 users, true GLOBAL rows settle at the number created); a poller saw up to 40 `true` rows transiently (reservations of the refused are released immediately). With a pool of 5 and hashing inside the Better Auth transaction, a burst larger than the pool queues behind the 5 s connect timeout and some requests answer INTERNAL: a capacity observation for NFR-12 / RISK-P3, not a defect of this story.
- **Reviewer finding QLT-04 (latent):** "hosted" is written as `APP_ENV === "preview"` in two places; a future `production` value would turn the GLOBAL cap off and give missing IPs no key. Not testable today; recommended as a one-line predicate with a test over every `APP_ENVS` member.

## 7. Exploratory Testing

Charters (30 min each, local build): **E1** abuse of identifiers (very long, `U+0130`, NUL, mixed case, e-mail look-alikes): produced DEF-030 and confirmed that other malformed inputs write no row. **E2** parallel and held requests (five held verifications, 20 parallel wrong passwords, 8 accounts one IP, 40 hosted sign-ups): over-count only, never under-count; the held-creation limit is the 5-connection pool (section 2). **E3** locked-state UI by mouse, keyboard and show-password: produced DEF-031 (Show password enabled, tab order, shown password stays shown); focus rules of 0.9.6 hold for mouse click (focus to User ID) and for Enter and Space on the button (focus stays). **E4** failure injection at every statement of both flows: produced DEF-032; every other point fails closed with one `auth.throttle.failed` and no leaked text. No other findings.

## 8. Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-030 (NUT-168, #107) | Identifier whose lower-case form is longer than 254 gives INTERNAL instead of invalid credentials (QLT-01) | Sev-2 | New | AC-4, QA-OQ-7 |
| DEF-031 (NUT-169, #108) | Show password stays enabled when the lock arrives; a shown password stays shown after a lock or a refusal (QLT-05, QLT-06) | Sev-3 | New | AC-1, AC-15, AC-19 |
| DEF-032 (NUT-170, #109) | Hosted reservation stays true when the count after its insert fails (QLT-03) | Sev-3 | New | AC-12 |

Counts: Sev-1 0, Sev-2 1, Sev-3 2, Sev-4 0. Files in `docs/07-qa/defects/DEF-030..032-*.md`.

## 9. Residual Risks / Notes

- **Reviewer findings that QA did not turn into defects** (recommendations for the developer, no QA failing case): PRF-01 merge order (PR #98 sharding is on `master` now; the branch must be rebased and the three-engine time re-read), PRF-03 purge every request, PRF-04 row growth under flood (trigger recorded for any deployment without Vercel Authentication), PRF-05 focus assertions on all engines, QLT-02 (`key_type` blames IP when the account read fails), QLT-04, QLT-07 (two dev assertions that cannot fail), QLT-09 test names citing the wrong AC.
- **Checks only Santhosh can do on the Vercel preview** (design section 8): preview `x-forwarded-for` handling and the shared `missing-client-ip` key, the hosted 30-per-day cap with the real proxy, and the cookie/redirect behaviour behind Vercel Authentication. Not run (no access).
- **Environment note:** a leftover untracked file `tests/integration/qa-probe.test.ts` (my own scratch probe) remains in the detached worktree `wt-s2-qa97`; my attempts to delete it were denied by the permission system, so it was left in place and is **not** committed (explicit `git add` paths only).
- AC1-13 (b) wording in the design is corrected in section 2.

---

## Round 2 (complete)

Status: COMPLETE. Recommendation: **ACCEPT**. All 20 ACs and the three round 1 defects are verified, and the full default-run e2e suite has now run on all three engines at the final head `52cdd01` (D-022 (1)): Chromium via CI, Firefox and WebKit locally, 0 failures on every engine. No open Sev-1 to Sev-4 defect.

Heads: developer 075bebe (round 1 fixes), then 7d553f2 (fixes 21 to 25) merged with master 3def068 as ab95635. QA head cee6011 (adds test changes only; src, config and migrations equal ab95635).
CI on my final head cee6011: run 49810469760, success (security, quality, e2e chromium 1/2 and 2/2). That run is the Chromium leg of the full suite. Earlier runs: 49741197491 on ab95635 and 49765857478 on dd329e7, both success.

### Defects

| Defect | Result | Evidence |
|---|---|---|
| DEF-030 (Sev-2) folded identifier longer than the cap gives 500 | Fixed, verified | AC4-06 passes as a normal test (marker removed): outcome "bad", no auth.throttle.failed event. Re-run in the 26-file targeted set at ab95635, 596 of 596 |
| DEF-031 (Sev-3) Show password not disabled / not re-hidden | Fixed, verified on 3 engines | AC1-14 (with QLT-12 focus assertion), AC1-15 (new), AC19-04, AC15-04 pass without markers. Chromium 47 of 47; Firefox 33 passed, 14 skipped; WebKit see below |
| DEF-032 (Sev-3) hosted GLOBAL reservation stays true when the count fails | Fixed, verified | The QLT-03 case passes as a normal test, in the hosted file (239 of 239 on 075bebe) and in the 596 set |

No new product defect found in round 2.

### Developer edits to my three pins

AC12-05 and AC12-08 (source-scans) follow the renamed code (isHostedEnv, recordAndCount) and still assert that the hosted decision depends on APP_ENV only and that exactly one reservation insert exists (the GLOBAL key). AC18-05 uses an 8-character cycling secret (a repeated single character is refused by SEC-02); the 31/32/33 boundary is unchanged. Intent preserved, nothing weakened. I added a QLT-04 case: every APP_ENV value is classified, only local and ci are not hosted (2a15b28). In 7d553f2 isHostedEnv fails closed for an unknown value (SEC-09); the QLT-04 case still passes.

### Delta check of fixes 21 to 25 (7d553f2)

- password-field.tsx / use-login-form.ts: focus on the Show password button counts as "in the password field", so after the lock focus moves to the User ID field (QLT-12). Verified by AC1-15 (new) and the developer spec, on all three engines; AC1-14 also asserts a disabled Show button never keeps focus.
- auth-attempt-repository.ts: the capped count is ordered newest-first to match the key index (PRF-02). Covered by the concurrency file (index use at 50 000 rows) and rate-limit tests: pass.
- login-service.ts: sign-in and failure outcome split into functions; behaviour covered by login-service, rate-limit and QA login files: pass.
- env-schema.ts: invalidNames split, isHostedEnv fail-closed; ac18 file 39 of 39 plus env tests: pass.

### AC verification matrix change

AC-20 (NUT-149 migration present, no conflict): met. The profile migration (20261213051221_profile) is on the branch, PR #100 is MERGEABLE (mergeStateStatus UNSTABLE only while CI ran) and CI runs again on every push. All other ACs are unchanged from round 1 (pass); AC-1, AC-15 and AC-19 now pass without expected-failure markers.

### Regression and e2e results (round 2)

| Run | Head | Result |
|---|---|---|
| QA files + acceptance nut-97 (7 files), 1 worker | 075bebe | 239 of 239 pass, 229.6 s |
| Targeted Vitest set (26 files: QA, rate-limit, src/server), 1 worker | ab95635 | 596 of 596 pass, 243 s |
| Full unit regression, `vitest run --coverage --maxWorkers=1` | cee6011 | 177 files, 4776 passed, 1 todo, 0 failed, 1453.6 s |
| Build (npm run build via locked3.sh) | dd329e7 | exit 0 (src equal to ab95635 and cee6011) |

### Playwright, per engine (round 2, scratch DB nutrelia_e2e_nut97, 2 workers, retries 0)

| Engine | Files run | Head | Result |
|---|---|---|---|
| Chromium | nut-97 specs (login-lockout, qa-login-locked, qa-signup-refused, qa-a11y, qa-direct-routes) | dd329e7 | 47 of 47 pass, 2.2 min |
| Chromium | all default-run e2e files | cee6011 | CI run 49810469760, success |
| Firefox | nut-97 specs | dd329e7 | 33 passed, 14 skipped (the designed Chromium-only database and HTTP checks), 0 failed, 6.5 min |
| Firefox | **full default-run suite, all 1284 tests** (`E2E_ALL_BROWSERS=true`, `--project=firefox`) | 52cdd01 | **1094 passed, 190 skipped, 0 failed**, exit 0, 52.2 min (log `qa97-r4-e2e-firefox-full.log`). The `nut-14-design-tokens:352` gallery axe test that timed out in an aborted earlier attempt passed here; no rerun was needed |
| WebKit | nut-97 specs | dd329e7 | 32 passed, 14 skipped, 1 failed: AC19-04 (test defect, see below), 4.4 min |
| WebKit | nut-97-qa-login-locked after the test fix | cee6011 | 5 passed, 3 skipped, 1.2 min |
| WebKit | **full default-run suite, all 1284 tests** (`--project=webkit`) | 52cdd01 | **1063 passed, 221 skipped, 0 failed**, exit 0, 39.4 min (log `qa97-r4-e2e-webkit-full.log`) |

WebKit AC19-04: first result was a failure. After Log in the second Tab on WebKit leaves the page (BODY), because WebKit does not Tab to links by default (the repository already skips for this reason in nut-15-app-shell-pages). It is a defect in my own test, not in the product: the round 1 expected-failure marker had hidden it. I changed the test (cee6011) to compare only the first stop on WebKit (the second Tab leaving the page is the no-trap proof) and kept both stops on Chromium and Firefox. Re-run alone on WebKit: pass.

Notes on the full runs at `52cdd01` (source, config and migrations equal `cee6011`; the only commit since is this report):

- Chromium leg: GitHub Actions run 49823983772 on the PR head `52cdd01`: security, quality, e2e chromium 1/2 and 2/2, all pass.
- Firefox and WebKit each show the same 6 cases marked with a cross by the list reporter. They are pre-existing `test.fail` expected-failure markers of other stories, counted as passed by Playwright and not NUT-97: `nut-14-qa-toast:336` (DEF-005), `nut-15-qa-no-sideways-scroll:77` (AC10-04), and `required-fields.spec.ts:38` and `:47` for Register and Log in (R-1). None of the NUT-97 markers remain; DEF-030/031/032 cases pass as normal tests.
- Skips are the designed per-engine skips (Chromium-only database and HTTP checks, WebKit link-Tab cases).
- An earlier Firefox attempt (`qa97-r3-e2e-firefox-full.log`) was stopped on purpose by the orchestrator at about test 170 of 1284 on a low-memory pause on 2026-12-17. It produced no summary and does not count; the run above is a complete rerun from scratch.
- Machine: runs were one at a time under the team lock, 2 workers, retries 0, scratch database `nutrelia_e2e_nut97`, port 3197, APP_ENV `ci`.

### Final verdict

**ACCEPT.** 20 of 20 ACs pass; DEF-030, DEF-031 and DEF-032 fixed and verified (Jira NUT-168/169/170, GitHub #107/#108/#109 closed); unit regression 4776 passed, 0 failed (cee6011); full e2e Chromium (CI), Firefox 1094 passed / 0 failed and WebKit 1063 passed / 0 failed at `52cdd01`. Open defects: Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0. Residual risks stay as in section 9 (Vercel preview checks only the delivery lead can run).
