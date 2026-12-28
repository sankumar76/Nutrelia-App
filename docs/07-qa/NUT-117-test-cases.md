# Test Cases: NUT-117 / STORY-02.03a Email verification (AUTH-03)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-27). Design only: no code, builds, servers or test runs |
| Story | [NUT-117](https://sankumar76.atlassian.net/browse/NUT-117), AC-1 to AC-10, PR [#171](https://github.com/sankumar76/Nutrelia-App/pull/171) |
| Designed against | Head `2770807` (review round 1). Execution is on the fix-pass head named in the execution brief |
| Sources | Jira NUT-117 (ACs, comments to 16068), PR #171 Dev Record, `docs/06-reviews/NUT-117/consolidated.md` (F1 to F14) and the four reports, test plan 0.3, ux-spec 4.8.2 and 4.9.1, architecture §8 "Email verification", NUT-98 AC-3 and AC-5 (check P-13) |
| Template | `docs/templates/` has no test-case template; the layout follows `NUT-97-test-cases.md` |

Levels: **U** unit, **I** integration (Vitest on real PostgreSQL), **A** acceptance or source scan, **E** Playwright.
Engines: **C** Chromium only (request, header, database state), **3** all three. Priority: **P1** security or AC-defining,
**P2** important, **P3** informative. "NEW" = QA writes it at execution. "DEV" = the developer adds it in the fix pass.

**Existing tests, short names**

| Name | File |
|------|------|
| INT | `tests/integration/email-verification.test.ts` |
| ACT | `src/actions/auth-verification.test.ts` |
| SVC / THR | `src/server/services/verification-service.test.ts` / `throttle-verify-resend.test.ts` |
| MAIL / DEL / CFG | `src/server/email/verification-mail.test.ts` / `src/server/services/mail-delivery.test.ts` / `src/server/auth/verification-config.test.ts` |
| CON | `src/lib/contracts/verification.test.ts`, `src/lib/fragment-token.test.ts` |
| SCR / DIARY / GUARD | `src/components/auth/verification-screens.test.tsx` / `src/app/(app)/diary/[date]/page.test.tsx` / `src/server/auth/guards.test.ts` |
| E-VER / E-BAN / E-ANS | `e2e/nut-117-verification.spec.ts` / `nut-117-banner.spec.ts` / `nut-117-answers-a11y.spec.ts` |

**New QA files:** `tests/integration/qa-nut-117-verification.test.ts`, `tests/acceptance/nut-117/static-guards.test.ts`,
`e2e/nut-117-qa-link-states.spec.ts`, `e2e/nut-117-qa-resend-banner.spec.ts`, `e2e/nut-117-qa-preview.spec.ts`.
Developer specs are not edited.

## 0. Risk signals

| # | Signal | Tested by |
|---|--------|-----------|
| R1 | `/register` first load was 203,089 B at `2770807`, 1,711 B under the 204,800 B budget. F2, F6 and F8 all change client code that it may pull in | F14, step 4 |
| R2 | F2 and F8 change `ResendLink`, shared by SCR-03 (alert) and the banner (status). A fix for one can break the other | AC8-05, AC10-04 |
| R3 | F10 refactors `createAccount`: the uniform answer and the `onCreated` settle (hosted daily cap) can regress | AC1-02, AC1-07, step 3 |
| R4 | `VERIFY_RESEND` allows 5 per 60 s per IP. A spec without its own client address fails at random in the parallel suite | All QA specs use `useOwnClientIp` |
| R5 | Every sign-up mails into the shared `email_outbox`. QA specs read by their own address, never clear or count the table | Isolation guard |
| R6 | `verifyEmail` turns some faults into `APIError`. A server fault must not be shown as "This link has expired" | AC3-15 |

## 1. AC-1 Uniform sign-up answer

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC1-01 | New email, valid form: constant `ok(null)`, `emailVerified` false, no session row, no cookie, one `after()` task, one mail, Check your email | I, E | 3 | P1 | INT, E-VER |
| AC1-02 | Existing email, new User ID: byte-equal `Result`, no user, account or profile row, no task, no mail to that address | I | C | P1 | INT; NEW account and profile row counts |
| AC1-03 | Wire: equal status, body and headers apart from `date`, `x-request-id` and the CSP nonce; no `Set-Cookie`. NEW: the two CSP values are equal once the nonce is replaced (E-ANS drops the whole header) | E | C | P1 | E-ANS; NEW |
| AC1-04 | Screen: duplicate sign-up shows the same `main` text (address replaced), title, H1 focus and cooldown | E | 3 | P1 | SCR (render); NEW |
| AC1-05 | Existing email in upper case or with surrounding spaces: same answer, no second user | I | C | P1 | NEW |
| AC1-06 | **F5:** the password is hashed exactly once on the new path and once on the duplicate path. QA check: the spy is on the function bound into the auth config, and the count is exactly 1 | I | C | P1 | DEV |
| AC1-07 | Decision table User ID (free, taken) x email (new, existing): free gives success for both emails; taken gives "User ID is taken" for both | I | C | P1 | `auth-register.test.ts`, `auth-service.test.ts`; NEW for any missing cell |
| AC1-08 | Five concurrent sign-ups with one new email: one answer, one user, one mail | I | C | P2 | `auth-register.test.ts`; NEW mail count |
| AC1-09 | Refused sign-ups schedule no mail: under 18, Zod error, common password, throttled, preview non-test address | I | C | P2 | NEW |
| AC1-10 | After success: form unmounted, address in no URL, cookie, `localStorage` or `sessionStorage`; reload shows an empty form (QA-OQ-1) | E | 3 | P2 | E-VER (partial); NEW |
| AC1-11 | The sender answers an error: the sign-up answer does not change | I | C | P2 | NEW |

The two-request User ID check (#167) is an accepted residual (D-085, AC-1 note), not a defect.

## 2. AC-2 The mail, with check P-13 (NUT-98 AC-3, AC-5)

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC2-01 | Boundary: accepted at 23 h 59 m, refused at 24 h 01 m (fake `Date`) | I | C | P1 | INT |
| AC2-02 | Issued on a whole second: accepted at +86,399 s, refused at +86,400 s | I | C | P3 | NEW |
| AC2-03 | Body at most 20,000 bytes with a 2,048-character token | U | C | P1 | MAIL |
| AC2-04 | Longest address (254 characters, 64 local, under `example.test`): real token at most 2,048 characters, mail builds, link verifies | I | C | P2 | NEW |
| AC2-05 | Idempotency key stable and opaque; retry reuses it; a 409 conflict is an error `Result` | U | C | P1 | MAIL |
| AC2-06 | Hostile `Host` and `x-forwarded-host` on sign-up and resend: the link origin stays the configured base URL | I | C | P1 | NEW |
| AC2-07 | `after()` on sign-up and resend: no outbox row before the task runs | I, U | C | P1 | INT, CFG, DEL; NEW resend assertion |
| AC2-08 | `APP_ENV=preview`, seeded unverified `@gmail.com` account, resend: same accepted answer, no row, no provider call, the fixed refusal line without address | I | C | P1 | NEW |
| AC2-09 | Options: `autoSignIn` false, `requireEmailVerification` false, `sendOnSignUp`, `expiresIn` 86400, `autoSignInAfterVerification` false, `storeIdentifier` hashed | U | C | P1 | CFG |
| AC2-10 | No `auth_verification` row after sign-up, resend and use | I | C | P1 | INT; NEW after resend |
| P13-01 | The verification mail is listed in `/dev/outbox`, addressed to the account, with the link | E | 3 | P1 | E-VER |
| P13-02 | A mail aged 8 days is not listed; exactly 7 days is listed | E, I | 3 | P1 | E-VER (8 days); `email-outbox.test.ts` (purge boundary); NEW exact 7-day listing if the NUT-98 read-filter cases lack it |
| P13-03 | Purge on write by a real verification mail: age a row 8 days, sign up someone else, the old row is gone from `email_outbox` | I | C | P1 | NEW |
| P13-04 | A failing purge never fails the send or the sign-up | U | C | P2 | `email-outbox.test.ts`, `qa-nut-98-sender.test.ts` |
| P13-05 | Preview build (variant server, developer key): `name@example.com` sign-up gives one mail to that address only; `name@gmail.com` is refused and writes nothing | E | C | P1 | NEW (local emulation); hosted check in section 13 |

## 3. AC-3 A valid link verifies

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC3-01 | Guest, fresh context: "Your email is confirmed", title, H1 focus, "Log in", `emailVerified` true, no cookie | E, I | 3 | P1 | E-VER, INT |
| AC3-02 | Signed in as the same person: "Go to my diary"; session row and cookie unchanged | E, I | 3 | P1 | E-VER; NEW session assertion |
| AC3-03 | Signed in as **another** person: only the token's account is verified; the viewer's account and session do not change | I, E | 3 | P1 | NEW |
| AC3-04 | Second use of the link: same page, nothing changes | I, E | 3 | P1 | INT, E-VER |
| AC3-05 | Fragment removed with `replaceState`; Back does not bring the token; reload shows "Send a new link" | E | 3 | P1 | E-VER (URL); NEW |
| AC3-06 | Token and address in no request line, header or log line | E, I | 3 | P1 | E-VER, INT |
| AC3-07 | Shape boundaries: 2,048 accepted, 2,049 refused; 2 or 4 parts, empty part, padding, `+`, space, non-string | U | C | P2 | CON, ACT |
| AC3-08 | `verifyEmail` is called with the token only, no request headers | U | C | P1 | SVC |
| AC3-09 | **F4:** nothing at 299 ms, "Checking your link..." with spinner at 300 ms, never shown when the answer is faster | U | C | P1 | DEV |
| AC3-10 | **F4:** action POST held with `page.route`: blank, then Checking H1, then the result H1 **focused** | E | 3 | P1 | NEW |
| AC3-11 | **F4:** POST aborted: retry state (not "expired"); after unroute, retry posts the same token and confirms; H1 focused again | U, E | 3 | P1 | DEV; NEW |
| AC3-12 | **F4:** stale answer: link A held, link B pasted, A answers last with "expired": the view shows B's result only | U, E | 3 | P1 | DEV; NEW |
| AC3-13 | **F4:** link pasted into the same tab (`hashchange`) is processed; `#main-content` is kept and posts nothing | U, E | 3 | P2 | DEV; NEW |
| AC3-14 | `#token=` empty, `#abc`, `?token=...` in the query: "Send a new link", no POST; a query token is never used | E | 3 | P2 | CON (partial); NEW |
| AC3-15 | Database fault while verifying a good token: retry state or `INTERNAL` with request ID, never "This link has expired", no token in the log (R6) | I or E | C | P1 | NEW (QA-owned database, test plan §9) |
| AC3-16 | `/verify-email` carries the standard security headers and CSP nonce; no console or CSP error | E | 3 | P2 | NEW |

## 4. AC-4 and AC-5 Expired and bad links

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC4-01 | Token older than 24 h: same refusal, not verified | I | C | P1 | INT |
| AC4-02 | Browser with a correctly signed **expired** token (minted with the e2e test secret): "This link has expired", "Send me a new link" opens "Send a new link" with H1 focus | E | C | P1 | E-VER (tampered only); NEW |
| AC4-03 | After expiry, a resend mails a link that works | I | C | P2 | NEW |
| AC5-01 | Decision table: malformed, bad signature, payload swapped to another email, `alg: none`, wrong secret, deleted user, expired: identical `Result`, nothing verified, no session | I | C | P1 | INT, ACT (part); NEW forgeries |
| AC5-02 | Wire: equal status and body across tampered, unknown and expired | E | C | P1 | NEW |
| AC5-03 | No fragment (scanner prefetch): no POST, "Send a new link", status 200, nothing verified | E | 3 | P1 | E-VER |
| AC5-04 | Logs hold at most the event name and request ID: no token, address, `TOKEN_EXPIRED`, `INVALID_TOKEN` or `USER_NOT_FOUND` | U, I | C | P1 | SVC, INT; NEW code strings |
| AC5-05 | No text says which cause; no test-mailbox note on the expired page | E | 3 | P2 | E-VER |

## 5. AC-6 Resend and cooldown

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC6-01 | State: arrival cooldown, `aria-disabled`, hidden countdown, press does nothing, focus kept, status unchanged for 3 s | E | 3 | P1 | E-VER, SCR |
| AC6-02 | After 60 s: "You can send the link again.", press sends, new cooldown, 2 mails | E | 3 | P1 | E-VER |
| AC6-03 | Second request inside 60 s: `RATE_LIMITED`, `retryAfter` 60, nothing sent | I, U | C | P1 | INT, ACT |
| AC6-04 | Boundary with injected clock: refused at +59,999 ms, allowed at +60,000 ms | U | C | P2 | THR (59 s, 120 s); NEW |
| AC6-05 | A refused press is counted: press at +30 s refused, +61 s still refused. Expected behaviour (D-087 (3)), not a defect | U | C | P3 | NEW |
| AC6-06 | IP key: 5 per 60 s across addresses, 6th refused; IP recorded before EMAIL | U | C | P1 | THR |
| AC6-07 | Order Zod, throttle, library: invalid input writes no `auth_attempt` row; refused key sends nothing | U, I | C | P1 | SVC, ACT; NEW row count |
| AC6-08 | Unknown, verified, unverified address: identical answer; mails 0, 0, 1 | I | C | P1 | INT |
| AC6-09 | Signed-in unverified person posting another address: mail goes to the session address only | I, U | C | P1 | INT, ACT |
| AC6-10 | Earlier unexpired links still verify after a resend | I | C | P1 | INT |
| AC6-11 | Case and surrounding spaces give one EMAIL key | U, I | C | P2 | INT, THR, CON |
| AC6-12 | `VERIFY_RESEND` rows hold no raw email, IP or account id | I | C | P1 | NEW |
| AC6-13 | Throttle storage fails: `INTERNAL`, nothing sent (fail closed) | U | C | P1 | SVC, THR |
| AC6-14 | Two fast presses before the answer: one POST, one mail | E | 3 | P2 | NEW |
| AC6-15 | POST aborted: failure text, button enabled and focused, no cooldown | E | 3 | P2 | NEW |
| AC6-16 | No string in `en.json` says only the newest link works | A | C | P2 | NEW |
| AC6-17 | **F3:** the guard fails when any exported `ActionLimits` has two rules with one `keyType`; retention invariant includes the resend limits; `recordAndCount` unchanged and no daily cap added. QA check: in a scratch copy, add a duplicate rule (also to a new export) and see it fail | U | C | P1 | DEV |
| AC6-18 | Resend action replayed with a foreign `Origin`: refused, nothing sent | E | C | P2 | NEW |

## 6. AC-7 Unverified accounts cannot save diary rows

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC7-01 | Real unverified sign-in: signed-in guard passes, `requireVerifiedUser` rejects with `EMAIL_UNVERIFIED` and the `en.json` message; after verification the same session passes | I | C | P1 | INT |
| AC7-02 | `EMAIL_UNVERIFIED` maps to 403 | U | C | P1 | GUARD, `errors.test.ts` |
| AC7-03 | State table: guest `UNAUTHENTICATED`, unverified refused, verified passes | U | C | P1 | GUARD |
| AC7-04 | Guard documentation says every diary-writing action calls it; no diary write action exists; end-to-end test carried by C75 | A | C | P2 | NEW (scan) |
| AC7-05 | An unverified account signs in by email and by User ID | I, E | 3 | P1 | INT, E-BAN |

## 7. AC-8 SCR-03 states and accessibility

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC8-01 | Exact content; one control; no "Open my email app", no "Wrong email? Change it" | U, E | 3 | P1 | SCR, E-VER |
| AC8-02 | Paragraph byte-identical for new and existing address | U | C | P1 | SCR |
| AC8-03 | H1 focus on in-place arrival (Check your email, Send a new link); no scripted focus on a full load of `/verify-email` | E | 3 | P1 | E-VER; NEW |
| AC8-04 | Sending: "Sending...", `aria-busy`, focus stays, second press ignored | E | 3 | P1 | NEW |
| AC8-05 | **F2, F8:** rate limit on the SCR-03 button (second tab) stays a `role="alert"` with the 4.8.2 text; button enabled, focused | U, E | 3 | P1 | DEV; NEW |
| AC8-06 | Error state on SCR-03 and on "Send a new link": 4.4 text | E | 3 | P1 | NEW |
| AC8-07 | "Send a new link": blur and submit validation, login link, unknown address gives Check your email | E | 3 | P1 | E-VER; NEW unknown address |
| AC8-08 | One `role="status"` region; nothing announced at the 1 s ticks | U, E | 3 | P1 | SCR, E-VER |
| AC8-09 | Mailbox note only with the outbox transport; none with `resend` or a closed mailbox | U | C | P1 | DEL, SCR, `register/page.test.tsx` |
| AC8-10 | Targets at least 44 px at 360 px and 40 px at 1440 px on every state | E | 3 | P2 | NEW |
| AC8-11 | 254-character address at 320 px: wraps, no sideways scroll | E | 3 | P2 | NEW |
| AC8-12 | axe, light and dark: Check your email, confirmed, expired, send new, banner; plus sending, rate limited, error, cooldown ended, retry | E | 3 | P1 | E-ANS; NEW states |
| AC8-13 | `--fs-input`, R-1 and tab order on `/verify-email` (route registry) | E | 3 | P1 | `required-fields`, `nut-115-qa-field-text`, `keyboard` specs |
| AC8-14 | Four widths and reduced motion, including the Checking spinner. NEW: add the `/verify-email` states to the QA screen list in `e2e/support/nut-16-qa.ts` (test plan §12) | E | 3 | P2 | `viewport-matrix`, `reduced-motion`; NEW |
| AC8-15 | Title per state: Check your email, Send a new link, Email confirmed, This link has expired, retry state | E | 3 | P2 | E-VER; NEW retry |
| AC8-16 | **F6:** signed-in unverified visitor on "Send a new link" types another address: the next screen names the **session** address and the mail goes there. Controls: a guest and a signed-in verified person see the typed address | U, E | 3 | P1 | DEV; NEW |
| AC8-17 | **F7:** email field focused and invalid, mouse held 150 ms on "Log in": the first click navigates (DEF-021) | E | 3 | P2 | NEW |

## 8. AC-9 Time and SQL rules

| ID | Condition, data, technique | Lvl | P | Coverage |
|----|----------------------------|-----|---|----------|
| AC9-01 | Raw SQL only in `src/server/health.ts` and `prisma/seed/preview.ts` (C44) | A | P1 | `tests/config/c44-raw-sql-guard.test.ts` |
| AC9-02 | Throttle filters use the query builder with `Date`; no session-zone change in the diff | A | P1 | diff review, `session-zone-guard`, `database-timezone` |
| AC9-03 | Expiry follows the JWT `exp` only; no database timestamp involved | I | P2 | AC2-01 |
| AC9-04 | No Prisma schema or migration change | A | P2 | diff of `prisma/` |

## 9. AC-10 Unverified banner and blocked controls

| ID | Condition, data, technique | Lvl | Eng | P | Coverage |
|----|----------------------------|-----|-----|---|----------|
| AC10-01 | Unverified Diary: under the header and before the content, `section` named by its title, not `role="alert"`, session email, one secondary button, not dismissible | U, E | 3 | P1 | DIARY, SCR, E-BAN |
| AC10-02 | Cooldown starts only after a press | U, E | 3 | P1 | SCR, E-BAN |
| AC10-03 | Status: "A new link is on its way to {email}.", then "You can send the link again." | E | 3 | P1 | E-BAN (sent); NEW (clock, ready) |
| AC10-04 | **F2:** real refusal (press, reload, press inside 60 s): text in the banner's one `role="status"`, no `[role="alert"]` in the banner, nothing sent, button enabled and focused | U, E | 3 | P1 | DEV; NEW |
| AC10-05 | **F2:** POST aborted: "Something went wrong on our side. Please try again in a moment." in the status region, no alert | U, E | 3 | P1 | DEV; NEW |
| AC10-06 | **F2:** a second refusal clears and sets the text again (re-announced); a later success replaces it | E | 3 | P2 | NEW |
| AC10-07 | Mailbox note only when the outbox is active | U | C | P1 | SCR, DIARY |
| AC10-08 | No "Add food" control exists in the shell at 360 or 1440 px, so the blocked treatment has nothing to apply to (QA-OQ-2) | E | 3 | P2 | NEW |
| AC10-09 | Verified person: no banner | U, E | 3 | P1 | DIARY, E-BAN |
| AC10-10 | Confirmed in another tab: status text stays until reload, gone on the next load; a press before reload sends nothing (accepted, 4.9.1) | E | 3 | P1 | E-BAN; NEW press |
| AC10-11 | Not on `/more` or the in-shell not-found page. Settings and Friends do not exist yet | E | 3 | P2 | E-BAN; NEW |
| AC10-12 | Banner on `/diary`, a fixed date and after client-side date navigation | E | 3 | P3 | NEW |
| AC10-13 | 320 px with a 254-character address: wraps, button full width; 44 px there and 40 px from 768 px | E | 3 | P2 | E-BAN (short address); NEW |
| AC10-14 | axe, light and dark, with the banner in default and refused state | E | 3 | P1 | E-ANS; NEW refused |

## 10. Review fix list, F1 to F14: how QA verifies

| Fix | Verification |
|-----|--------------|
| F1 | PR checks on the fixed head: Gitleaks, npm audit and Semgrep all **ran** (not skipped) and passed; fixture not JWT-shaped; `.gitleaksignore` gains exactly the one fingerprint, no pattern |
| F2 | AC10-04 to AC10-06, AC8-05 |
| F3 | AC6-17 |
| F4 | AC3-09 to AC3-13 |
| F5 | AC1-06 |
| F6 | AC8-16 |
| F7 | AC8-17 |
| F8 | AC8-05, AC8-06; one shared component used by both files |
| F9, F11, F13 | Read the diff; covered by lint, type-check and build |
| F10 | No behaviour change: full regression (R3) |
| F12 | Read README lines for the key format and the e2e session |
| F14 | G-03 in `nut-18-qa-shell.spec.ts` lists `/verify-email`; record bytes for every route, each under 204,800 B (R1) |

**Changed-test audit:** diff every existing test file from `master` to the fixed head against the Dev Record list
"Changes to existing tests". A removed or loosened assertion without a reason there is a finding.

## 11. Named specs for the targeted 3-engine run

Run first, to fail fast. `E2E_ALL_BROWSERS=true`, `--retries=0 --workers=2`, under the shared build lock, own database
and port.

- Story: `e2e/nut-117-verification.spec.ts`, `e2e/nut-117-banner.spec.ts`, `e2e/nut-117-answers-a11y.spec.ts`, `e2e/nut-117-qa-link-states.spec.ts`, `e2e/nut-117-qa-resend-banner.spec.ts`, `e2e/nut-117-qa-preview.spec.ts`
- Mailbox (P-13) and dev gate: `e2e/nut-13-dev-outbox.spec.ts`, `e2e/nut-98-qa-dev-gate.spec.ts`, `e2e/nut-98-qa-dev-render.spec.ts`, `e2e/nut-98-preview-register.spec.ts`
- Route registry (`/verify-email` row): `e2e/a11y.spec.ts`, `e2e/keyboard.spec.ts`, `e2e/viewport-matrix.spec.ts`, `e2e/reduced-motion.spec.ts`, `e2e/required-fields.spec.ts`, `e2e/signed-out.spec.ts`, `e2e/nut-115-qa-field-text.spec.ts`, `e2e/nut-116-qa-request-id.spec.ts`
- Sign-up changed: `e2e/nut-16-qa-keyboard.spec.ts`, `e2e/nut-17-register.spec.ts`, `e2e/nut-17-register-a11y.spec.ts`, `e2e/nut-17-qa-journey.spec.ts`, `e2e/nut-17-qa-replay.spec.ts`, `e2e/nut-17-qa-round2.spec.ts`, `e2e/nut-17-qa-variant.spec.ts`, `e2e/nut-17-auth-surface.spec.ts`, `e2e/nut-19-age-gate.spec.ts`, `e2e/nut-19-qa-age-gate.spec.ts`, `e2e/nut-97-login-lockout.spec.ts`, `e2e/nut-97-qa-signup-refused.spec.ts`
- Budget (F14): `e2e/nut-18-qa-shell.spec.ts`

Request-only cases skip on Firefox and WebKit by design (column "Eng").

## 12. Full regression plan (kept: all specs, three engines)

Preconditions: fix head pushed, CI green, Dev Record lists F1 to F14. Work in a fresh worktree at that head, so no
untracked file is picked up. One heavy run at a time, under the lock, watching commit memory.

| Step | What | Pass |
|------|------|------|
| 1 | Diff `2770807`..fixed head; changed-test audit | No unexplained change |
| 2 | `npm run lint`, `npx tsc --noEmit`, `npm run build` (LF checkout) | All pass |
| 3 | `npx vitest run` on the NUT-117 files, then `npm test` (unit, integration, acceptance, coverage) | 0 failed; baseline `2770807`: 239 files, 6655 passed, 1 todo |
| 4 | Targeted 3-engine run, section 11 | 0 failed |
| 5 | Full 3-engine run, list below | 0 failed; every skip is an expected engine or flag skip |

The 86 spec files tracked at `2770807`, named explicitly, plus the three new QA specs. Before running, compare with
`git ls-files "e2e/*.spec.ts"` at the fixed head and add any new file by name. Never run an untracked spec.

```bash
E2E_ALL_BROWSERS=true npx playwright test --retries=0 --workers=2 \
  e2e/a11y.spec.ts e2e/env-fail-fast.spec.ts e2e/health.spec.ts e2e/keyboard.spec.ts \
  e2e/reduced-motion.spec.ts e2e/required-fields.spec.ts e2e/security-headers.spec.ts \
  e2e/signed-out.spec.ts e2e/smoke.spec.ts e2e/viewport-matrix.spec.ts \
  e2e/nut-107-115-qa-combined.spec.ts e2e/nut-107-qa-forms.spec.ts e2e/nut-107-qa-line-check.spec.ts \
  e2e/nut-107-required-fields.spec.ts e2e/nut-11-a11y-basics.spec.ts e2e/nut-11-ac8-headers-extended.spec.ts \
  e2e/nut-115-field-text-landscape.spec.ts e2e/nut-115-field-text.spec.ts e2e/nut-115-qa-field-text.spec.ts \
  e2e/nut-116-qa-request-id.spec.ts e2e/nut-116-qa-server.spec.ts e2e/nut-116-request-id.spec.ts \
  e2e/nut-117-answers-a11y.spec.ts e2e/nut-117-banner.spec.ts e2e/nut-117-verification.spec.ts \
  e2e/nut-117-qa-link-states.spec.ts e2e/nut-117-qa-resend-banner.spec.ts e2e/nut-117-qa-preview.spec.ts \
  e2e/nut-12-ac6-health.spec.ts e2e/nut-13-boot-refusal.spec.ts e2e/nut-13-dev-outbox.spec.ts \
  e2e/nut-13-qa-gate.spec.ts e2e/nut-13-qa-page.spec.ts e2e/nut-14-design-tokens.spec.ts \
  e2e/nut-14-qa-components.spec.ts e2e/nut-14-qa-contrast-a11y.spec.ts e2e/nut-14-qa-focus-motion.spec.ts \
  e2e/nut-14-qa-toast.spec.ts e2e/nut-14-qa-tokens-theme.spec.ts e2e/nut-14-toast.spec.ts \
  e2e/nut-15-app-shell-layout.spec.ts e2e/nut-15-app-shell-pages.spec.ts e2e/nut-15-app-shell-preview.spec.ts \
  e2e/nut-15-qa-banner-cookie.spec.ts e2e/nut-15-qa-csp-render.spec.ts e2e/nut-15-qa-keyboard-a11y.spec.ts \
  e2e/nut-15-qa-no-sideways-scroll.spec.ts e2e/nut-15-qa-routes.spec.ts e2e/nut-15-qa-shell-layout.spec.ts \
  e2e/nut-16-qa-axe.spec.ts e2e/nut-16-qa-explore.spec.ts e2e/nut-16-qa-harness.spec.ts \
  e2e/nut-16-qa-keyboard.spec.ts e2e/nut-16-qa-matrix.spec.ts e2e/nut-16-qa-motion.spec.ts \
  e2e/nut-16-qa-wcag22.spec.ts e2e/nut-17-auth-surface.spec.ts e2e/nut-17-qa-csp-budget.spec.ts \
  e2e/nut-17-qa-guard-cookies.spec.ts e2e/nut-17-qa-journey.spec.ts e2e/nut-17-qa-pointer-shift-links.spec.ts \
  e2e/nut-17-qa-pointer-shift.spec.ts e2e/nut-17-qa-replay.spec.ts e2e/nut-17-qa-round2.spec.ts \
  e2e/nut-17-qa-variant.spec.ts e2e/nut-17-register-a11y.spec.ts e2e/nut-17-register.spec.ts \
  e2e/nut-18-login-a11y.spec.ts e2e/nut-18-login.spec.ts e2e/nut-18-logout-more.spec.ts \
  e2e/nut-18-qa-demo-accounts.spec.ts e2e/nut-18-qa-journey.spec.ts e2e/nut-18-qa-shell.spec.ts \
  e2e/nut-19-age-gate.spec.ts e2e/nut-19-qa-age-gate.spec.ts e2e/nut-256-qa-cells.spec.ts \
  e2e/nut-256-qa-keyboard.spec.ts e2e/nut-97-login-lockout.spec.ts e2e/nut-97-qa-a11y.spec.ts \
  e2e/nut-97-qa-direct-routes.spec.ts e2e/nut-97-qa-login-locked.spec.ts e2e/nut-97-qa-signup-refused.spec.ts \
  e2e/nut-98-dev-gate.spec.ts e2e/nut-98-preview-register.spec.ts e2e/nut-98-qa-a11y.spec.ts \
  e2e/nut-98-qa-dev-gate.spec.ts e2e/nut-98-qa-dev-render.spec.ts \
  e2e/perf/nut-15-qa-cls-lcp.spec.ts e2e/perf/nut-18-qa-cls-lcp.spec.ts
```

**Triage:** re-run a failure alone at `--workers=1` before classifying it; never raise a timeout or add a retry to get
green. A flaky test is a defect of type test. Known items to match by name before filing: DEF-023 (WebKit load
timeouts), #169 (Firefox crash in an axe and role query sequence).

## 13. Non-functional, exploratory and hosted checks

- **Performance:** F14 budget. NFR-16 (mail within 60 s, p95) cannot be measured with the outbox: record as residual
  until the Resend transport is on. Unknown versus unverified resend time: record medians of 10, no wall-clock assertion.
- **Security and privacy:** AC2-06, AC3-03, AC5-01, AC6-12, AC6-18, AC3-06, AC3-16.
- **Exploratory charter (45 min):** find a screen that says something false after two tabs, slow or offline network,
  Back and Forward, paste into the same tab, or a session change mid-way; check the screen reader order; check that no
  browser-side reporter reads the address before the fragment is removed.
- **Hosted checks for Santhosh** (Sprint 3 review package; agents do not use the preview): register
  `name@example.com`, open `/dev/outbox` with the developer key, confirm one mail addressed to `name@example.com`
  only, open its link and see "Your email is confirmed" (P-13).

## 14. Not defects, and exit rule

Accepted and recorded, not to be filed: the #167 User ID check (D-085); account pre-hijacking, #173 (D-086, D-087);
no cumulative resend cap, #172 (D-086, D-087); refused presses counted (D-087 (3)); no log event for a refused link or
throttled resend (#166).

**ACCEPT** needs every AC passed, F1 to F14 verified, no open Sev-1 or Sev-2 and the full regression green.

## 15. Open questions

| ID | Question | Owner | Assumption until answered |
|----|----------|-------|---------------------------|
| QA-OQ-1 | ux-spec 4.8.2, architecture §8 rule 3 and OQ-2 say a reload gives "Send a new link". A reload at `/register` shows the register form (nothing is stored to tell them apart), and no screen except the expired page links to "Send a new link" | product-owner, ux-expert | ACs govern: the form after reload passes; recorded, not failed. Needed by the G7 verdict |
| QA-OQ-2 | AC-10's blocked "Add food" controls have no control to apply to. The C75 carry note names the guard and its end-to-end test, not the blocked controls and hint of ux 4.9.1 | product-owner | Not applicable for NUT-117; ask the PO to add the 4.9.1 rule to C75 |
| QA-OQ-3 | The link page's retry state (server or network fault) has no row in ux-spec 4.8.2 | ux-expert | The `en.json` text is accepted |
