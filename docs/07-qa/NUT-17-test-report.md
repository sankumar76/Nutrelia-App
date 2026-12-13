# Test Report: NUT-17 (STORY-02.01) Register with password rules and strength meter (AUTH-01, AUTH-02)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | Round 1: `a0380cd`. **Round 2 (final): `ac9c5b4`** on `feat/NUT-17-register` (PR #63); QA specs and docs on `qa/NUT-17-automation` (contains `ac9c5b4`). Sections 1 to 13 are the round 1 record; the verdict of record is the last section |
| Environment | Windows 11 workstation (shared with other agents), Node 24, `npm run build` then `next start` with `APP_ENV=ci` on port 3100, PostgreSQL 17 in the project container `nutrelia-db` (localhost:55432), a QA-owned scratch database `nutrelia_e2e_qa17`; Playwright Chromium, Firefox and WebKit (`E2E_ALL_BROWSERS=true`, 2 workers, no retries) |
| Date | 2026-12-12 (round 1), 2026-12-13 (round 2) |
| **Recommendation** | **ACCEPT (round 2, with conditions for master)**: all 10 ACs verified at `ac9c5b4`; no open Sev-1, Sev-2 or Sev-3 defect; DEF-019 verified and closed; one open Sev-4 product defect (DEF-021, test marked `test.fail`). See the last section |

## Summary

All ten acceptance criteria hold on the production build in three engines. The account row, the Argon2id hash, the 24 h session, the cookie flags, the uniform refusal, the server-side re-validation, the page-level guards and the 404 on every `/api/auth/*` path were each checked against an independent oracle (nothing imported from `src` for the expected values), on real PostgreSQL 17 and on the wire. QA found **one product defect** (DEF-019, Sev-3: the first mouse click on "Create account" is lost when leaving the last field makes a message appear under it and the button moves) and **one test defect** in an earlier story's QA spec (DEF-020, fixed here). GitHub #64 is the same Firefox race as DEF-018 and is handled in this branch (section 9). The two budgets that were the highest risk both hold: `/register` is 196.39 KiB first-load JS by the architecture method (reviewer-performance and QA agree to the byte), and no secret, list entry or Argon2 code is in anything the browser downloads.

## 1. AC Verification Matrix

Result key: Pass = every case for the AC passed on the runs listed in section 2. Test IDs are the case IDs of `docs/07-qa/NUT-17-test-cases.md`; each appears in a test title.

| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 account created, session, `/diary`, cascade | AC1-02..AC1-11, SEC-06, SEC-08, SEC-11 (`ac1-ac9-integration.test.ts`); AC1-01, AC1-10 (`nut-17-qa-journey.spec.ts`, 3 engines) | Row-level checks on real Postgres, independent Argon2 verify, concurrency (10 parallel same User ID, same email, `SanKumar` vs `sankumar`), constraint probes, double click / Enter twice / 2 s slow server | **Pass** | `app_user` row: lowercase `username`, `display_username` as typed, `email_verified=false`, role `USER`, status `ACTIVE`; hash starts `$argon2id$v=19$m=19456,t=2,p=1$` and verifies with `@node-rs/argon2` only for the right password; no plaintext in any table (`rowsContaining`); session 86,400 s; `role: "ADMIN"` and `emailVerified: true` in the input are ignored; no IP or user agent stored; deleting `app_user` removes its `auth_session` and `auth_account` rows; `auth_verification` has no user FK by design (PO 14741), so the cascade clause is verified for the two tables it names; 10 parallel registrations leave exactly one account; a double click sends exactly one Server Action POST and ends on `/diary/<today>` with no error flash |
| AC-2 password rules, inline message, nothing created, focus | AC2-01..AC2-07 (`ac2-ac3-ac4-rules.test.ts` 86 tests; `ac1-ac9-integration.test.ts`; `nut-17-qa-journey.spec.ts`) | Equivalence classes and boundaries (7/8, 128/129, letters only, numbers only, symbols only, spaces, Unicode), decision table, event log, focus order | **Pass** (DEF-019 on the pointer path fixed and verified in round 2) | The one message "Use at least 8 characters with a letter and a number." for the three rule failures, inline, `aria-describedby`, `aria-invalid`, also in the summary; no message while typing, one on blur; nothing created and no request sent when client validation fails; Enter in the last field focuses the first invalid field (User ID when empty, only-password, only-email, only-User-ID each focus themselves). **The same steps with a mouse click lose the first click (DEF-019)** |
| AC-3 common-password list, bundled, server-side | AC3-01..AC3-09, SEC-04 (`ac2-ac3-ac4-rules`, `source-scans`, `nut-17-qa-csp-budget.spec.ts`) | File facts, exhaustive lookup, case variants, fail closed, network scan, build-trace check | **Pass** | `data/auth/common-passwords.txt` has 2,087 entries (SecLists 10k filtered to 8 characters or more, MIT) and `data/auth/README.md` records source and licence; every entry is refused with the exact copy; upper, lower and mixed case are refused; a rule failure wins over the list message; fail closed with `INTERNAL` and an error log when the file is missing; the module is `server-only` with no `fetch`; the route's `.nft.json` lists the file; no entry, no list text and no Argon2 code is in `.next/static` or in the register HTML |
| AC-4 live strength meter, text, name/value/max | AC4-01..AC4-08 (`ac2-ac3-ac4-rules`, `nut-17-qa-journey.spec.ts`) | Property oracle over generated passwords (monotone, class-count never lowers, linear time: 100,000 characters in under 500 ms), accessibility tree | **Pass** | `role="meter"` named "Password strength" with min 0, max and now; text "Strength: Weak / Fair / Good / Strong" is visible text (not colour only); nothing is `aria-live="assertive"` and 20 keystrokes add no alert; the password goes into no request, console line, storage or attribute other than its own field; empty and filled meter take the same room (no layout shift while typing) |
| AC-5 User ID taken, same case | AC5-01..AC5-04 (`ac1-ac9-integration`, `nut-17-register.spec.ts` of the developer) | Case variants (`SANKUMAR`, `sankumar`), decision table, DB fingerprint | **Pass** | "That User ID is taken. Try another." as a field error on User ID, focus on the field, database fingerprint unchanged |
| AC-6 email already registered, uniform refusal | AC6-01..AC6-06 (`ac1-ac9-integration`, `nut-17-qa-replay.spec.ts`) | Result equality against the other generic refusal, DB fingerprint, timing | **Pass** | Existing email returns `CONFLICT` 409 with the same message as any other non-field refusal, no `fieldErrors`, no row changed, the message never says the email exists; concurrent unique-key violation on email gives the same result. Timing differs (O-4) |
| AC-7 server validates again | AC7-01..AC7-06 (`ac2-ac3-ac4-rules`, `ac1-ac9-integration`, `nut-17-qa-replay.spec.ts`) | Crafted payloads: wrong types, extra keys, `__proto__`, arrays, `null`, 2 MB body, swapped fields; replay of the captured browser request with an altered body | **Pass** | `VALIDATION` with `fieldErrors` keyed by field only (root issues dropped); same rules as the client; extras ignored; replays through the wire with a too-short User ID, a listed password, a bad email and swapped fields are all refused and create nothing. A body Next.js cannot parse and one over its 1 MB limit are answered by the framework with a bare 500 (O-3) |
| AC-8 guard, `/login?next=/diary`, no placeholder | AC8-01..AC8-10 (`ac1-ac9-integration`, `nut-17-qa-guard-cookies.spec.ts`, `source-scans.test.ts`) | HTTP assertions without following redirects, real sessions (valid, expired, revoked, deleted user), source scans for every page, layout and route under `(app)` | **Pass** | `GET /diary` as a guest: 307, `Location: /login?next=%2Fdiary`, full security headers and a nonce CSP, nothing cacheable by a shared cache; open-redirect probes (`//evil.example`, `/\evil.example`, encoded variants) never leave the origin; every `(app)` page, layout and route calls a guard; `requireVerifiedUser` denies an unverified user; the session is not refreshed on use (no sliding); a session deleted under an open page and a cookie for a deleted user both end on the login redirect; a signed-in visitor on `/register` is redirected before the form renders; `PLACEHOLDER_USER` is gone. A client navigation (RSC request) as a guest gets a 307 to Next's own `_rsc` value, then a flight stream that holds `NEXT_REDIRECT` to `/login` and no Diary content (a prefetch gets an empty shell); a router-state header Next cannot use gets the framework's bare 500 (O-3). |
| AC-9 cookies, origin, logging | AC9-01..AC9-10, SEC-01, SEC-03, SEC-05, SEC-12 (`ac1-ac9-integration`, `nut-17-qa-guard-cookies.spec.ts`, `nut-17-qa-replay.spec.ts`, `nut-17-qa-variant.spec.ts`) | Cookie attributes over http and over an https module graph, replay with a foreign `Origin`, variant servers, captured stdout and stderr | **Pass** | One cookie, `better-auth.session_token`, HttpOnly, `SameSite=Lax`, `Max-Age=86400`, `Secure` and the `__Secure-` prefix only on https; a foreign `Origin` with the real Host creates nothing and sets no cookie while the same call from our origin works; 24 `/api/auth/*` paths answer 404 to GET and POST, set no cookie and create nothing; boot without `BETTER_AUTH_SECRET` (missing, empty, 5 characters) exits 1, names the variable and never prints a value; the server's own output after a happy path, a taken User ID, an existing email, a common password and a refused body contains no password, email, User ID, token, secret or `$argon2` |
| AC-10 form, keyboard, screen reader | AC10-01..AC10-14, G-01 (`nut-17-qa-journey.spec.ts`, 3 engines; `nut-17-register.spec.ts`) | Accessibility tree, attribute checks, keyboard-only completion, axe (wcag2a, 2aa, 21aa, 22aa) in each state | **Pass** | Label above each input and a real `<label for>`; `autocomplete` `username`, `email`, `new-password`; show/hide button with `aria-pressed`; one `role="alert"` summary; spinner `aria-hidden`, button `aria-busy` and disabled while submitting, usable again after an error; paste allowed, no `maxlength`, no repeat field; one H1, one `main`, skip link first Tab stop (WebKit does not Tab to links, same documented skip as NUT-15); axe zero serious or critical in light and dark at 360 and 1440 px for default, errors, visible password and each of the four meter levels; no CSP violation, console error or warning in any state. **Screen-reader pass not done (tooling gap)** |

## 2. Automated Test Results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New Vitest acceptance (3 suites, `tests/acceptance/nut-17/`) | `npx vitest run tests/acceptance/nut-17 --maxWorkers=2` | 164 | 164 | 0 | 0 | about 2 min on a loaded machine |
| Full Vitest regression | `npm test -- --maxWorkers=2` | 1,545 (94 files) | 1,545 | 0 | 0 | 12.2 min (732 s) |
| Type check | `npx tsc --noEmit` | n/a | exit 0 | 0 | n/a | |
| Lint and format | `npm run lint` (ESLint `--max-warnings=0` and Prettier check) | n/a | exit 0, ESLint clean, Prettier clean | 0 | n/a | |
| Build | `npm run build` (inside the lock, with the e2e run) | n/a | exit 0 | | | |
| Playwright, all three engines, full suite | `E2E_ALL_BROWSERS=true npx playwright test --workers=2` after `npm run build`, one lock hold | 1,719 | 1,430 expected (1,423 passed plus 7 known-defect markers) | 8 (3 are DEF-019 on purpose; 5 classified in section 3) | 281 | 40.2 min |
| Targeted re-runs of every failure after the fixes | same command with the spec path, `--workers=2` (WebKit timeouts: `--workers=1`) | 14 + 10 + 24 + 20 | 14 (guard-cookies, Chromium), 10 (G-02, Firefox x10), 24 (NUT-15 banner and no-sideways, WebKit), 20 (NUT-14 theme, WebKit x5) | 0 | 1 | minutes |

Per browser, last full run (list reporter lines; "known-defect marker" = a `test.fail` for a defect master deferred: DEF-005 NUT-77, DEF-011 NUT-84, DEF-012 NUT-85):

| Browser | Passed | Known-defect markers | Failed | Skipped |
|---------|--------|---------------------|--------|---------|
| Chromium | 561 | 3 | 2 | 7 |
| Firefox | 443 | 2 | 2 | 126 |
| WebKit | 419 | 2 | 4 | 148 |

The skips are by design: the request-level and variant-server specs of this story (`chromiumOnly()`: the csp-budget, replay and variant specs and the request-level half of guard-cookies) run in Chromium only (they test the server, not the engine), and NUT-15's documented WebKit skips (links are not Tab stops, no focus on click).

## 3. Failures of the last full run and their classification

| Test | Engine | Cause | Class | Action |
|------|--------|-------|-------|--------|
| `nut-17-qa-pointer-shift` "a message appearing under the last field (blur) does not swallow the click" | 3 | The first mouse click is lost (DEF-019) | **Product defect, Sev-3** | Test stays red until fixed or master defers with a condition (test plan section 10). Passes the day the developer fixes it |
| `nut-17-qa-guard-cookies` "a client navigation (RSC request) as a guest ..." | Chromium | The check was too broad: the pattern `Diary` matched the button text "Back to Diary" of the not-found page that travels in the flight stream beside the redirect; a crafted router-state header also made Next answer 500 (O-3) | **Test defect (QA), fixed** | Pattern narrowed to content markers; redirect asserted as `NEXT_REDIRECT` to `/login`; malformed state header covered by its own case. Re-run: 14 of 14 pass (Chromium) |
| `nut-15-qa-no-sideways-scroll` G-02 console check | Firefox | Firefox logs "Loading failed for the <script>" for a chunk that our own next `goto` cancels (GitHub #64, DEF-018, NUT-91) | **Test defect, known; fix widened (see section 9)** | Firefox, 10 repeats of the G-02 test: 10 of 10 pass after the fix (before it: 4 of 6 failed) |
| `nut-15-qa-banner-cookie` AC9-03, `nut-15-qa-no-sideways-scroll` light and dark boundary widths | WebKit | 30 s test timeouts in `goto` and `waitForAppReady` under a loaded machine; the same tests passed in the first full run of this story | **Environment (load)** | Re-run alone with `--workers=1`: 24 passed, 1 skipped, 0 failed. The developer's own run on the same machine at the same time showed the NUT-15 banner spec red on WebKit too. No product or spec change |

Failures of the first full run (41) were all QA test defects in the new specs, found and fixed before the final run, none a product defect except the click loss: the `nomodule` match was case-sensitive and counted the 38.6 KiB polyfill (React renders `noModule`), a `request` fixture signed in by default measured the Diary instead of `/register`, framework live regions counted as page alerts, the hint and the error share the same words, and every submit through a mouse click hit DEF-019.

## 4. First-load JS per route (G-05, PRF-01, NFR-01)

Two methods, both under the 204,800 B (200 KiB) line. Method A is the architecture section 7 method used by **reviewer-performance** (`docs/06-reviews/NUT-17/performance.md`, gzip level 9 of the route's first-load chunks from the manifests, `nomodule` excluded, 1 KiB = 1,024 B). Method B is QA's: the scripts the served HTML loads, fetched through the running server, gzip level 9, `nomodule` excluded (`nut-17-qa-csp-budget.spec.ts`, printed as `G-05 ...`).

| Route | A: reviewer-performance (bytes) | A (KiB) | B: QA, scripts in the HTML (KiB) | Under 200 KiB |
|-------|--------------------------------|---------|----------------------------------|---------------|
| `/register` | 201,103 | **196.39** | **196.4** (12 scripts) | Yes, 3,697 B (3.61 KiB) left; Info band 190 to 200 (PRF-03) |
| `/diary`, `/diary/[date]` | 183,788 | 179.48 | 176.2 (10 scripts, signed in) | Yes |
| `/`, `/_not-found` | 174,431 | 170.34 | not measured | Yes |
| `/_global-error` | 137,339 | 134.12 | not measured | Yes |
| `/dev/components` | 264,792 | 258.6 | not measured | excluded (dev gallery, not shipped to users) |

Method B agrees with method A on `/register` to 0.01 KiB; method A's Diary figure is higher because it takes the union of every segment's chunks (layout, error, not-found, page). The deferred Zod chunk (30,771 B) is not counted by either method and is requested after hydration (`resolver.preload()`); Zod is in no first-load chunk. QA confirms no `NextIntlClientProvider` with every message, no sidebar, tooltip or toaster code in `/register`. **Headroom warning for S2:** the consent checkbox story starts 3.61 KiB under the Major line; #47 (compiled `cn`) belongs in its Definition of Ready, as reviewer-performance advises.

## 5. Non-Functional Checks

| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Password hashing cost | NFR-03 | Argon2id m=19,456 KiB, t=2, p=1 read from the stored hash string; timing over several runs | Pass. Hash median 39 to 70 ms, verify 39 to 65 ms (machine busy: ranges, not points); 72-byte and 128-character passwords hash and verify |
| Registration latency | NFR-01 | `registerAction` medians (AC6-06 and G-07, 3 runs) | New account 72 to 300 ms; existing email 18 to 93 ms; taken User ID 4 to 29 ms. All far under the 600 ms server response target |
| First-load JS | NFR-01 | section 4 | Pass |
| Security smoke | NFR-03 | `/api/auth/*` 24-path table; mass assignment; SQL, HTML and script text in every field (SEC-09: refused, never run, never reflected); planted session cookie replaced by a fresh signed token (SEC-04); cross-origin POST; open redirect (decoded and raw path probes); error leakage (500 body has no stack, `Error:`, or path); CORS preflight and cross-origin GET get no allowance; JS blocked or delayed submit leaks nothing into the URL (SEC-03) | Pass. Observations O-2, O-3, O-4 below |
| Secrets and privacy | NFR-04 | No IP or user agent stored; no plaintext password or email in any log (captured stdout and stderr of a variant server through a happy path and five refusals); `BETTER_AUTH_SECRET` min 32 characters and never printed; CI generates the secret (no `secrets.` use); `.env.example` has a placeholder only | Pass |
| Accessibility | NFR-05 | axe zero serious or critical, three engines, light and dark, 360 and 1440 px, every state; keyboard-only completion; labels, `aria-*`; reduced motion static spinner | Pass. Screen reader (NVDA, VoiceOver) not run: tooling gap |
| Console and CSP | ADR-007 | `watchPage` on `/register` through load, blur errors, server refusal, visible password, success; style attributes in the served HTML hold custom properties or numbers only | Pass on three engines |
| Dependencies | NFR-03 | Exact pinned versions (no `^`), lockfile holds the linux-x64-gnu and win32 argon2 binaries | Pass |

Cookie facts (AC-9, SEC-12), measured: name `better-auth.session_token` (http) and `__Secure-better-auth.session_token` (https); HttpOnly; `SameSite=Lax`; `Max-Age=86400`; `Secure` only on https; one cookie per registration; no other cookie set by the register response; `Cache-Control` never `public`; `X-Powered-By` and `X-Nonce` absent.

## 6. The `/api/auth/*` front door (R-1, SEC-01, SEC-02)

No Better Auth HTTP handler is mounted (`src/app/api/auth` does not exist, no `toNextJsHandler`, no `.handler(`), so the bypass the design feared (a second public sign-up that skips the Zod rules and the list) does not exist. Wire check, GET and POST, 24 paths (sign-up/email, sign-up/username, sign-in/email, get-session, sign-out, forget-password, reset-password, verify-email, change-email, change-password, update-user, delete-user, set-password, list-sessions, revoke-session, ok, error, unknown/path, `../health`, `%2e%2e/health` and others): every one is 404 (the two folded paths reach the health route), none sets a cookie, none body contains `better-auth`, a session, a token or a `set-cookie`, and `app_user` has the same row count after the loop.

## 7. Review of the developer's changes to existing specs (X-02)

Commit `a0380cd` and its predecessors adapted existing QA specs to run signed in. Diff reviewed line by line. **No assertion was weakened.**

| File | Change | Verdict |
|------|--------|---------|
| `nut-15-qa-banner-cookie.spec.ts` | `expect(await context.cookies()).toEqual([])` became the same check through `withoutSession(...)` (drops only the session cookie); the post-click cookie list the same; `clearCookies()` became `clearCookies({ name: COOKIE_NAME })` | Same strictness for the app's own cookies; narrower clearing keeps the session; the sensitivity check (delete the cookie, the state is forgotten) still holds |
| `nut-15-qa-keyboard-a11y.spec.ts` | `clearCookies({ name: "sidebar_state" })` | Narrower, same intent |
| `nut-15-qa-routes.spec.ts` | `cookieWithSession(...)` adds the session to explicit Cookie headers | Needed to stay signed in; every status and header assertion unchanged |
| NUT-11 `ac6-env-validation` | `BETTER_AUTH_SECRET: "x"` removed from the "later-story variables are ignored" row and added to the required lists | Story-driven (the variable is now required) |
| NUT-11 `ac3-e2e-job` | URL pattern now allows a path (`/api/live`) | Story-driven; note: the regex is looser than before (any path), minor |
| NUT-11 `ac1` | adds the `check-build-trace.ts` step | Strengthens |
| NUT-15 `source-scans` X-09, AC4-21 | X-09 flipped to "placeholder gone"; AC4-21 excludes `src/components/auth/` | Both are what the story rulings require |

One pre-existing pattern to fix (reviewer-quality QLT-04, B2): `nut-15-qa-routes.spec.ts` lines 313 to 327 assert the hostile-cookie behaviour only inside `if (status === 200)`, so the check becomes vacuous if the session were dropped. The developer should assert the status first.

## 8. Findings that are observations, not defects

| ID | Observation | Why not a defect | Owner / next step |
|----|-------------|------------------|-------------------|
| O-1 | After a field shows its message on blur, the message stays while the value becomes valid and goes at the next blur (the form validates on blur only, re-validation starts after the first submit). My case design had assumed it clears on change | UX 4.4 says "on blur and on submit"; the AC does not say when it clears | ux-expert may want "clear as soon as valid" |
| O-2 | `password123` is not in the common list (2,087 entries; `password1`, `12345678`, `qwerty123`, `iloveyou1` are). The H-02 preview check should use `password1` | The AC asks for a bundled list, which exists | Already raised by reviewer-security (SEC-04); product-owner to decide whether the list needs a second source |
| O-3 | A Server Action body that Next.js cannot parse (truncated) or that is over 1 MB is answered with a bare 500 by the framework: no stack, no data, nothing created | Framework behaviour before our code runs | None; recorded so nobody files it as a leak |
| O-4 | Timing: an existing email (18 to 93 ms) and a taken User ID (4 to 29 ms) answer 2 to 5 times faster than a new account (72 to 300 ms, it hashes). A remote attacker can infer existence by timing | AS-SM-02, accepted by product-owner: success already redirects while a refusal does not, so existence can be inferred; closed by STORY-02.03 | None now; hash a dummy password on the refusal path when STORY-02.03 closes the limit |
| O-5 | `auth_verification` has no user foreign key (design, PO 14741) so account deletion in S8 must delete its rows by identifier | Ruled | scrum-master adds the AC to the S8 story |
| O-6 | `nfr.yml` runs Lighthouse against the Diary, which needs a session now (PRF-01 of the review) | Not a story AC | qa-engineer with solution-architect: give the NFR-01 job a signed-in state or point it at `/register`. QA proposes this in the next test-plan review |
| O-7 | A pending dormant check: the consent checkbox rule (C30, `z.literal(true)`) switches on by itself when a Checkbox appears in a production form (scan currently finds none) | Not in S1 (AS-SM-05) | Reported as pending |

## 9. GitHub #64 (Firefox race in the NUT-15 G-02 check)

#64 is the same failure as DEF-018 (Jira NUT-91, GitHub #62): Firefox logs `Loading failed for the <script> with source "..."` when our own next `goto` cancels a chunk that is still downloading. It is a test race, not a product problem (the document, the chunk and the server are fine). The fix in `e2e/nut-15-qa-no-sideways-scroll.spec.ts` tolerates only that line and only for a URL whose request Playwright reported as `requestfailed` with an abort; every other console line, every response of 400 or more, every CSP violation, and a script that fails for any other reason still fails the test. **Finding that goes beyond the brief:** the request log of eight Firefox runs shows the warning in two situations, not one. In some runs our next `goto` cancels the download (`requestfailed`, `NS_BINDING_ABORTED`); in the others the chunk was delivered whole (HTTP 200, request finished) and Firefox still logs the failed script element (the chunk is loaded once; the DOM check found no duplicate of that chunk, but the 404 page does carry the same chunk twice for four others, so a second script element is the likely cause). Tolerating only the abort case would leave the test failing about 2 runs in 3 (4 of 6 before the change), so the tolerance covers both, restricted to a same-origin `/_next/static/chunks/` URL that was either aborted or answered 200. A chunk that is missing (404, 500), unreachable, blocked or never answered has no such record and still fails, together with `subresourceFailures`, every other console line and every CSP violation. Result: 10 of 10 repeats pass on Firefox. The orchestrator can veto the widening by reverting the one hunk; the abort-only variant is the first half of the same condition.

## 10. Exploratory sessions (time-boxed, charters from test cases section 15)

| Charter | Time | Areas | Findings |
|---------|------|-------|----------|
| EXP-1: break the form with the keyboard only | 20 min (automated and manual-by-script) | Tab order, Enter in each field, Escape, Space on show/hide, paste, autofill attributes | Order is skip link, User ID, Email, Password, show/hide, Create account, Log in. Enter submits from any field. No findings |
| EXP-2: pointer and layout | 25 min | Clicking submit and labels right after leaving a field with a message | **DEF-019** |
| EXP-3: hostile input and wire | 30 min | Replayed Server Actions, foreign Origin, JS blocked and delayed, planted cookie, SQL and HTML in every field | None open; O-3 recorded |
| EXP-4: states and widths | 20 min | 360, 768, 1440 px, light and dark, reduced motion, 200 % zoom equivalents by width | None. The two widths either side of 768 px change field height and column as the UX rulings say |

## 11. Not done, dormant or not mine

- **Section 16 H-01..H-06 (the preview checks for Santhosh):** not run by QA; they need the Vercel preview after the fork sync. H-02 should use `password1`, not `password123` (O-2).
- **Screen reader pass (NVDA, VoiceOver):** no tool available to agents. The accessibility tree, names, roles, `aria-pressed`, `aria-busy` and live regions were checked in Playwright; a human pass is advised before release (G8).
- **Playwright MCP and chrome-devtools MCP:** both failed to connect in this session; Playwright through the repository's own runner was used instead. No finding depends on them.
- **Dormant:** C30 consent field (O-7). Cut-line cases: none, D-021 withdrew the cut line, so AC-3 and AC-4 are gate cases and they pass.
- **Perf lab (G-06):** `E2E_PERF=true` run not done for this story (the machine is shared; timings would mislead). The Lighthouse job cannot reach the Diary (O-6).

## 12. Defects

| ID | Title | Severity | Status | Linked AC | Tracking |
|----|-------|----------|--------|-----------|----------|
| DEF-019 | First mouse click on "Create account" is lost when leaving the last field shows a message under it (layout shift between press and release) | Sev-3 Moderate | **Verified, closed in round 2** | AC-2, AC-10 | Jira NUT-92, GitHub #65, `docs/07-qa/defects/DEF-019-first-click-on-create-account-lost-to-layout-shift.md` |
| DEF-020 | NUT-14 QA spec AC1-08 toggles the dark class before hydration; fails on WebKit under load (test defect) | Sev-4 Minor | Fixed in this branch, verified (20 of 20 on WebKit, repeat run) | NUT-14 AC1-08 | Jira NUT-93, GitHub #66 |
| DEF-018 | G-02 Firefox script-load warning (known; #64 is its duplicate) | Sev-4 Minor | Fix in this branch (verified 10 of 10 on Firefox); close after merge | NUT-15 AC10 | Jira NUT-91, GitHub #62 and #64 |

Open by severity: Sev-1 0, Sev-2 0, Sev-3 1 (DEF-019), Sev-4 1 (DEF-018, test defect, fixed in this branch and pending merge). The reviewers' own open findings (standards STD-01 Major, quality QLT-01 and QLT-02 Major, security Major "no sign-up throttle until AUTH-06" with the SEC-01 ruling) are tracked in `docs/06-reviews/NUT-17/consolidated.md` and are not repeated here; QLT-01 (the redirect flashes the error alert) and QLT-02 (focus after a 500) are reviewer findings that the developer is fixing in a parallel pass; QA's own specs did not target them (AC1-10 asserts one request and the Diary), so they are to be re-verified with the developer's updated specs after the fix commit.

## 13. Recommendation

**ACCEPT with conditions.** Every AC passes; no Sev-1 or Sev-2 defect is open; regression is green apart from the intended red test of DEF-019 and the items classified in section 3.

Conditions for master at G7:
1. DEF-019 (Sev-3) is fixed before merge **or** master defers it with a recorded condition (owner, gate) so that the test can be marked `test.fail` as the test plan allows. Until then `nut-17-qa-pointer-shift.spec.ts` stays red in the all-browser run.
2. The reviewers' Major findings are closed or explicitly accepted (consolidated.md).
3. The orchestrator merges `qa/NUT-17-automation` into `feat/NUT-17-register` so that the tests ship with the story; the fix of #64 and DEF-020 are in the same branch.

Residual risks: no sign-up throttle until AUTH-06 (S2); `/register` has 3.61 KiB of JS headroom before a Major (the consent checkbox story must bring #47); timing and list-coverage observations O-2 and O-4; screen reader pass pending; WebKit is slow on this machine and its 30 s timeouts are load-sensitive.

> Round 2 supersedes sections 12 and 13: DEF-019 is closed, DEF-021 (Sev-4) is new, and the recommendation is ACCEPT. See the last section.

## Hand-off notes
Artefacts: `docs/07-qa/NUT-17-test-report.md`, `docs/07-qa/NUT-17-test-cases.md` (design), `docs/07-qa/test-plan.md` (section 11 added), `docs/07-qa/defects/DEF-019-*.md`, `DEF-020-*.md`. Tests: `tests/acceptance/nut-17/*`, `e2e/nut-17-qa-*.spec.ts`; changed: `e2e/nut-15-qa-no-sideways-scroll.spec.ts`, `e2e/nut-14-qa-tokens-theme.spec.ts`.

---

## Round 2 re-verification at `ac9c5b4` (2026-12-13)

**Head tested:** `ac9c5b4` (`feat/NUT-17-register`, PR #63), built into QA branch `qa/NUT-17-automation` (the QA branch contains `ac9c5b4`; QA adds only specs and docs on top). CI on `ac9c5b4`: run 49070920369, **quality, security and e2e all pass** (e2e 5 m 28 s, Chromium).

### R2-1. Automated results at `ac9c5b4`

| Suite | Command | Result |
|-------|---------|--------|
| Unit and acceptance (Vitest) | `npm test -- --maxWorkers=2` | **109 files, 2,128 tests, 2,128 passed, 0 failed** (coverage: 98.57 % statements, 92.35 % branches, 100 % functions, 99.14 % lines) |
| Type check | `npx tsc --noEmit` | exit 0 |
| Lint and format | `npm run lint` (ESLint `--max-warnings=0`, Prettier check) | exit 0, clean |
| Build + Playwright, 3 engines | one locked hold (`qa-NUT-17`): `npm run build`, then `E2E_ALL_BROWSERS=true npx playwright test --workers=2`, scratch database `nutrelia_e2e_qa17` | 1,932 tests run (365 skipped by design): **1,556 passed, 11 failed**, 1.0 h. Classified below: 0 open product failures that block a gate |

Per engine (list reporter; "marker" = a `test.fail` for a known, master-deferred defect, counted as passed by Playwright: DEF-005 NUT-77 x3, DEF-012 NUT-85 x3, DEF-011 NUT-84 x1, DEF-016 x2):

| Engine | Passed (incl. markers) | Markers | Failed | Skipped |
|--------|-----------------------|---------|--------|---------|
| Chromium | 635 | 5 | 2 | 7 |
| Firefox | 473 | 2 | 6 | 165 |
| WebKit | 448 | 2 | 3 | 193 |

Skips are by design: `chromiumOnly()` request-level and variant-server specs; NUT-15's WebKit skips (links are not Tab stops, no focus on click); and the WebKit skips of the signed-in preview-banner checks (QLT-13 / SEC-11, GitHub #69: WebKit does not keep a `Secure` cookie on `http://localhost`, the same assertions run on Chromium and Firefox).

### R2-2. The 11 failures, classified

| # | Test | Engines | Cause | Class | Action / result |
|---|------|---------|-------|-------|-----------------|
| 1 | QLT-12 Log in link, first held press | all 3 | Message under Password moves the link between press and release; the click is lost | **Product defect, Sev-4: DEF-021** (Jira NUT-94, GitHub #72) | Test marked `test.fail` (same convention as DEF-005/011/012/016); turns red when fixed |
| 2 | QLT-11 retry after a conflict, focus while the request runs | all 3 | My locator waited for a button named "Create account"; while busy the name is "Creating account..." | **Test defect (QA), fixed** | Locator matches both names (`e2e/nut-17-qa-round2.spec.ts`); re-run result in R2-3 |
| 3 | NUT-15 no-sideways-scroll (4 tests) | Firefox | 30 s test timeout in `page.goto` / `waitForAppReady` on a loaded machine (other agents' builds and e2e shared the host) | **Environment (load)** | Re-run alone, 1 worker: R2-3 |
| 4 | NUT-15 banner-cookie AC9-03 | WebKit | 30 s timeout, page closed by the timeout | **Environment (load)** | Re-run alone, 1 worker: R2-3 |

Not failures: the `✘` lines of the 9 known-defect markers above are expected failures and are listed as passed by Playwright.

### R2-3. Targeted re-runs (one locked hold, `qa-NUT-17`)

Command (one hold, tag `qa-NUT-17`, same build, `E2E_ALL_BROWSERS=true`, scratch database `nutrelia_e2e_qa17`):

| Part | Files | Workers | Result |
|------|-------|---------|--------|
| A | `nut-17-qa-round2`, `nut-17-qa-pointer-shift-links`, `nut-17-qa-pointer-shift`, after the spec fixes | 2 | **36 passed, 0 failed** (2.8 min): QLT-11 passes on Chromium, Firefox, WebKit; the DEF-021 link test fails as expected on all three (marker); DEF-019's two pointer tests pass on all three |
| B | `nut-15-qa-no-sideways-scroll`, `nut-15-qa-banner-cookie` (the 5 load failures of the full run) | 1 | **68 passed, 7 skipped, 0 failed** (7.2 min); the 7 skips are NUT-15's documented WebKit skips; the 3 DEF-012 markers are among the passed |

Total after the re-runs: every failure of the full run is either fixed (QLT-11 locator), marked (DEF-021) or shown green when run without load (4 Firefox, 1 WebKit). No failure is unexplained and no test was weakened, skipped or deleted.

### R2-4. Review findings re-verified by QA's independent specs

| Finding | Check | Result at `ac9c5b4` |
|---------|-------|--------------------|
| DEF-019 (NUT-92, #65) first click on Create account | `nut-17-qa-pointer-shift.spec.ts`: held 150 ms press with a rule message appearing under the last field; and the summary going away | **Pass on Chromium, Firefox, WebKit. DEF-019 verified and closed** (Fix table filled; Jira Done, GitHub closed) |
| QLT-01 no error alert at any moment of a successful registration | `nut-17-qa-round2.spec.ts`: a MutationObserver installed before first paint sees no alert element until the Diary; and a held click on the button | **Pass x3 engines** (2 tests each) |
| QLT-02 server failure (500, aborted request): message, enabled button, focus on the button, no field flagged, answers kept; a second failure in a row; a retry that then succeeds | `nut-17-qa-round2.spec.ts` | **Pass x3 engines** (4 tests each) |
| QLT-11 focus does not return to the conflict alert while a retry runs | `nut-17-qa-round2.spec.ts` | See R2-3 |
| QLT-12 held first press on other targets | `nut-17-qa-pointer-shift-links.spec.ts` | Labels (User ID, Email): **pass x3** (they sit above the message and do not move). Log in link: **fails x3: new DEF-021** |
| STD-09 residual (password-not-stored check via Prisma, no raw SQL) | Read of `tests/acceptance/nut-17/`, unit suite | Pass (2,128 of 2,128) |
| Re-pointed source scans (`auth-fields.ts`, `use-register-form.ts`) | Read at `8dcf9e3`, unit suite at `ac9c5b4` | Same patterns at the same strength; pass |

### R2-5. Decision on QLT-12

**A new Sev-4 defect, DEF-021, not part of DEF-019.** DEF-019 (Sev-3) was the primary action, fixed and verified through the button. The press-and-release loss on the "Log in" link is a different component and target, a secondary action with a one-click workaround. The labels named in DEF-019's original text are not affected (their held first press passes on three engines), so that sentence is narrowed in the DEF-019 file. The link test is `test.fail`, so CI stays green and the fix cannot be forgotten. master decides at the story gate: fix in this PR (small: the same press-cancel on the link, or reserve the message room, UX to confirm) or defer with an owner.

### R2-6. Verdict

**ACCEPT (with conditions for master's story gate).**

- All 10 ACs pass with evidence (section 1; AC-2 now passes on the pointer path too). Regression: unit 2,128 of 2,128, tsc and lint clean, full 3-browser run with every failure classified (1 product defect Sev-4 marked, the rest QA test defect fixed or load, re-run results in R2-3).
- Open defects: **Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 1 product (DEF-021) + 1 test defect fixed in this branch (DEF-018, close after merge)**. DEF-019 closed, DEF-020 fixed.
- Conditions for master (not QA's to waive): (1) SEC-01 sign-up throttle, accepted only with the reachable-deployment condition (no sign-up reachable on any public deployment, including the Vercel preview with a demo password, until AUTH-06); (2) DEF-021 fix or defer with owner; (3) the WebKit skips (#69), PRF-01 (#70), PRF-02, the DEF-018 tolerance widening and STD-15 (QA suites over 400 lines) are for master as listed in the resume point; (4) merge order: `qa/NUT-17-automation` into `feat/NUT-17-register` so the specs ship with the story.
- Residual risks: `/register` keeps 3.61 KiB of JS headroom; no screen reader pass (tooling gap); WebKit and Firefox 30 s timeouts are load-sensitive on this shared machine (first full run and this one show the same pattern; re-runs alone are green).
