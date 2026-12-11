# Test Cases: NUT-18 / STORY-02.02 Log in by User ID or email, log out, case-insensitive User IDs (AUTH-10, AUTH-11)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-11, design only: no code was written and nothing was run; every case is a plan) |
| Story | NUT-18, ACs AC-1..AC-9 (Jira is the source of the ACs; PO-amended 2026-12-03, AC-3 reworded), Sprint 1, 5 points; blocked by NUT-17 (Ready For Dev; and through it NUT-15, In Review as PR #46); blocks NUT-16 and NUT-19. Branch of the developer: `feat/NUT-18-login-logout`; this branch (`qa/NUT-18-test-design`) holds documents only |
| Based on | Jira NUT-18 description and Dev Context including the architecture §9.2 rule 4 seed guard (scrum-master comment 13987, gate condition **C24**: "quote §9.2 rule 4 as an AC of STORY-02.02"; at the time of writing it is a Dev Context bullet, so its cases are in section 12 as **C24-xx** and renumber to AC-10 if the scrum-master adds it); PO DoR comment 13871; UX spec **0.8** (§4.2 user card, §4.3 shell, §6 global rules, SCR-04, SCR-27, §8 forms and auth rows, Q29); architecture **v1.0.6** (§6 actions and error codes, §8 AuthN/AuthZ, cookie inventory, redirect rule, boundary table B1, §9.2 rules 1 and 4, §9.5 seed, §10, §13 data rules and SEC-09); ADR-002 (identifier routing, Argon2id, cookies); `docs/07-qa/NUT-17-test-cases.md` (sibling plan on branch `qa/NUT-17-test-design`); `docs/07-qa/NUT-15-test-cases.md` (shell cases that flip here); Better Auth documentation via Context7 (rate limiter, username plugin, origin check; **verified against the pinned version at execution**) |
| Builds on | NUT-12 harness (`tests/integration/setup.ts`: throwaway database per file, `runSeed`, `snapshotDatabase`; `tests/integration/seed.test.ts` method; `tests/scripts/vercel-build.test.ts`), NUT-15 first-frame sampler and shell fixtures, NUT-17 plan (oracle, seams, data generator, cookie and origin helpers) |
| Next step | Execution phase after the developer's G5 and after NUT-17 is merged (this story needs its registration, guards and cookie configuration): automate exactly these cases, re-run the NUT-17 suite on top, run the full regression on three browsers (D-022), write `docs/07-qa/NUT-18-test-report.md`, raise defects |

## 0. Risk signals up front

| # | Signal | Why it matters | Cases |
|---|--------|----------------|-------|
| R-1 | **"One password verification" depends on the library path.** For an unknown account Better Auth's own sign-in code hashes the supplied password once (to equalise cost) instead of calling `verify`. AC-3 asks for a test that counts **verification** calls. If the dummy work is a `hash`, the literal count is 0 verifications on that path. Equal cost matters, not the verb | Test could pass or fail on wording, and an unknown-account path with no Argon2 work at all would be a timing oracle | AC3-02, AC3-03, OQ-1 |
| R-2 | **`/api/auth/sign-in/*` is a second front door** that bypasses `loginAction` (identifier routing, our message, our redirect rule, our logging). Its answers must be as uniform as ours, and its limiter applies (3 requests per 10 s per IP by default in production) | Enumeration, brute-force statement AS-SM-04 inaccurate, flaky e2e | AC3-04, SEC-01, SEC-02 |
| R-3 | **Open redirect parsing differs per browser and per layer.** Tab and newline characters are stripped by browsers inside URLs (`/<TAB>/evil.example` becomes `//evil.example`), `\` is read as `/`, encoded slashes decode late. A string check that looks right can still navigate away | Phishing via a trusted login link | AC5-01 to AC5-07 |
| R-4 | **Back button and bfcache after logout.** A restored page from the back/forward cache shows the Diary without asking the server; the AC says the guard redirects | Privacy on shared computers | AC6-03 |
| R-5 | **The seed is the first code that writes accounts outside registration.** It must be idempotent down to the hash string, must not touch a real tester's account, must not fail the CI job that has no secret (SEC-09), must refuse every environment but the allow-list **before it connects**, and must never print the password | Pipeline break, account takeover on the preview, secret leak | AC8-xx, C24-xx |
| R-6 | **Pre-hydration submit.** The login form submitted before hydration (or with JS off) can become a `GET` that puts the identifier and password in the URL (same finding as NUT-17 R-3, here with a real credential) | Credential leak | SEC-03 |
| R-7 | **Unicode and case folding.** The Kelvin sign (U+212A) lower-cases to `k`; `İ` and `ı` are traps for locale-dependent lower-casing; a login that folds with `toLowerCase()` on a non-ASCII identifier can match an account the user never typed | Wrong account match, AUTH-10 | AC1-05, AC2-05 |
| R-8 | **Shell flips (NUT-15):** the bottom bar goes from one tab to two (Diary, More); the user card gains Log out in the side menu and the 64 px rail; `/more` is new. Existing shell specs and the QA fixture change | Regression noise, weakened specs | AC7-xx, X-02 |
| R-9 | **Logout must be a POST.** A `GET` logout link is triggered by prefetch, link previews and cross-site images | Forced logout, broken bfcache | AC6-05 |

## 1. Approach (shared with the NUT-17 plan, restated because the branches are separate)

- **Oracle and levels.** QA keeps `tests/acceptance/nut-18/login-oracle.ts` (identifier tables, `next` table, exact messages typed from UX SCR-04 and the story, cookie facts, Argon2id parameters `m=19456,t=2,p=1`); it imports nothing from `src`. Levels: A = Vitest acceptance (pure functions, schemas, source scans, built output); I = Vitest integration on real Postgres 17 through the NUT-12 harness (`tests/acceptance/nut-18/helpers.ts` reuses it); E = Playwright on `next build && next start` (`APP_ENV=ci`); V = variant server spawned by the spec (captured stdout and stderr, other `APP_ENV`, seeded database); S = scratch clone of the story head under the scratchpad, never committed; X = a child process (`node prisma/seed/index.ts`, `node -e`) with a controlled environment; AX = axe; M = QA visual review; H = a check only Santhosh can do on the preview.
- **Seams.** (1) Call `loginAction` and `logoutAction` in Vitest with `next/headers` and `next/navigation` mocked (read the cookie jar and the recorded redirect): no IP, no rate limit. (2) `auth.handler(new Request(...))` for `/api/auth/*`, origin and cookie cases (also with an `https://` base URL). (3) **Argon2 counter:** `vi.mock("@node-rs/argon2", ...)` that calls through to the real module and counts `hash` and `verify` calls (AC3-02). (4) Capture and replay of the browser's server-action request (`Next-Action` header) with changed values.
- **Users for login tests** are created through the NUT-17 service or `auth.api.signUpEmail` in the harness (not through the browser) unless the test is the registration journey; browser journeys that need a signed-in state use the `storageState` setup of NUT-17 (`e2e/support/auth.ts`). Better Auth's limiter (R-2) paces any e2e that logs in repeatedly from one IP.
- **Test data (D-005, SEC-09).** `qa_<8 hex>` User IDs (some with mixed case, for example `Qa_AbC123x`), `qa_<hex>@example.test`, passwords generated per run (16+ characters, never on the list, never in the repo). The repository is public and traces upload typed input: **no `PREVIEW_DEMO_PASSWORD`, no real secret, no hosted credential in any browser test**. Seed tests pass a generated throwaway `PREVIEW_DEMO_PASSWORD` to the child process only, against a throwaway database.
- **Priority.** P1 = AC-1, AC-3, AC-5, AC-6, AC-8 and C24, R-1 to R-6. P2 = AC-2 (already enforced by NUT-17's index), AC-4, AC-7, AC-9. P3 = cross-engine pixel detail, exotic Unicode, forced colours.
- **Browsers (D-022, D-023).** All UI cases in Chromium, Firefox and WebKit; one local `E2E_ALL_BROWSERS=true npm run test:e2e` before ACCEPT; no `skip`, `fixme` or `test.fail`; a case failing twice in a row or at 10 % per attempt is a known failure. Engine risks: URL parsing of `next` (AC5), bfcache (AC6-03), focus after redirect.
- **Width and theme matrix** (UI cases): 320, 360, 767, 768, 1023, 1024, 1440, 1920; light and dark; 200 % and 400 % zoom. Heights 800 and 400 for the pinned user card.
- **Dormant cases** are `it.todo` and switch on from file or schema content (listed in the report as pending).
- **Regression on top of NUT-17.** This story edits `src/actions/auth.ts` and `src/server/auth/auth.ts`, so the whole NUT-17 plan is re-run after the merge, in particular NUT-17 AC9-01 (cookie facts), AC9-04 (origins) and SEC-02 (the `/api/auth/*` bypass matrix).

## 2. What needs which environment

| Check | Vitest (node) | Integration (Postgres) | Playwright `APP_ENV=ci` | Variant server (V) / child process (X) | Scratch clone (S) | Preview (Santhosh) |
|-------|---------------|------------------------|-------------------------|-----------------------------------------|-------------------|--------------------|
| Identifier router, `safeRedirect`, Zod login schema, nav config, source scans | yes | no | no | no | mutation proofs | no |
| Login outcomes, Argon2 call counts, sessions, logout rows, direct API, seed rows, hash cross-verify | no | yes | no | seed child process | no | no |
| Forms, focus, keyboard, widths, axe, redirects in a real browser, Back button, bottom bar, More page | no | DB for the server | yes | no | no | look only |
| Captured logs, seed refusal with a counting TCP listener, `APP_ENV` variants | no | no | no | yes | no | no |
| Stopped database during login or logout, shared-guard mutation | no | no | no | no | yes | no |
| Real demo accounts, iPhone Back button, `Secure` cookie, password manager | no | no | no | no | no | yes |

## 3. AC-1 Log in by User ID or email, any case (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | **Matrix, right password.** Account `SanKumar` with email `qa@example.test`: logging in with `SanKumar`, `sankumar`, `SANKUMAR`, `sAnKuMaR`, ` sankumar ` (outer spaces trimmed), `qa@example.test`, `QA@EXAMPLE.TEST`, ` qa@example.test ` succeeds each time: the user lands on `/diary/<today in Asia/Kolkata>` (through the `/diary` hop), the user card shows `SanKumar` as typed at registration, one new `auth_session` row per login, the cookie has the NUT-17 flags (HttpOnly, SameSite=Lax, Path=/, Max-Age 86,400 within 60 s, `Secure` over HTTPS) | I + E | Final URL, rows, cookie |
| AC1-02 | **Identifier routing (pure function and a spy on the Better Auth calls):** an identifier that contains `@` goes to email sign-in; every other goes to username sign-in. Table: `a@b.c`, `@`, `a@`, `@b`, `A@B.C`, `a+tag@example.test`, `user@name@x`, `abc`, `ABC_1`, `a b` (inner space is kept, no match, generic failure), `a.b` (not a valid User ID, username path, generic failure), `  abc  ` (trimmed), empty and whitespace-only (AC4). The router never lower-cases or rewrites the value it sends beyond the trim | A + I | Table, call counts |
| AC1-03 | **Passwords stay case-sensitive (AUTH-10):** `Password`-style variants of the right password fail with the AC-3 message; a password with a leading or trailing space is matched exactly (as typed, never trimmed); a 100-character password and its first 72 characters are different (no bcrypt-style truncation): only the full one signs in | I | Results |
| AC1-04 | **`next` target:** `/login?next=/diary/2026-11-18` lands there after a successful login; `next=/more`; without `next` the landing is `/diary/<today>`; `next` survives a failed attempt (wrong password, then right) and a validation error, and is not duplicated on the way (`next=/diary&next=/diary`); a same-origin path that does not exist lands on the not-found page of the app (no existence leak, NUT-15 SCR-24) | E | Final URL |
| AC1-05 | **Case folding traps (R-7, error guessing):** `Kumar` (Kelvin sign) must not sign in as `kumar`; `İSTANBUL_1` and `ıstanbul_1` do not match `istanbul_1`; fullwidth `ＳａｎＫｕｍａｒ`; `ſ` (long s); a zero-width space inside; decomposed versus composed `é` in an email. All end in the AC-3 generic failure and no session row. Source scan: no `toLocaleLowerCase`, `toLocaleUpperCase`, `localeCompare` or `Intl` in auth code; lowercasing is `toLowerCase()` on validated ASCII or an explicit ASCII fold | A + I | Results, scan |
| AC1-06 | **Email accounts and state:** an account with `email_verified = false` can sign in (`requireEmailVerification: false`) and lands on the Diary; flipping the flag to `true` by SQL changes nothing; an email with plus-addressing signs in only with the exact mailbox; the stored email is lowercase and the match is case-insensitive | I | Results |
| AC1-07 | **Sessions:** two logins of the same user give two session rows and different tokens (never reused); the old session stays valid; logging in while a cookie of another user is present replaces the cookie (record what happens to the old row); an attacker-chosen cookie value present before login is replaced | I + E | Rows, tokens |
| AC1-08 | **Account status (dormant until S8, AUTH-09):** a user with `status` `DELETION_SCHEDULED` or `DEACTIVATED` cannot sign in; in S1 the case records the observed behaviour and the report says it is pending | I | `it.todo` |
| AC1-09 | **Double submit and slow server:** double click and Enter twice with the response delayed 2 s: one request, one Argon2 operation (counter), one session row, the user lands once on the Diary with no error flash | E + I | Counts |

## 4. AC-2 Case-insensitive User IDs at registration (P2)

The rule is already enforced by NUT-17 (lowercase `username` with a unique index and a CHECK); this story adds the explicit tests the AC names. Cross-reference: NUT-17 AC5-02.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | **Both orders:** with `sankumar` registered, `SanKumar` (the AC), `SANKUMAR` and `sAnKuMaR` are refused with "That User ID is taken. Try another."; with `SanKumar` registered first, `sankumar` and `SANKUMAR` are refused likewise. Each time exactly one row exists for that lowercase value, the stored `display_username` is the first one as typed, no cookie is set for the refused attempt, and the first account is unchanged (row id, hash, timestamps) | I + E | Rows, text |
| AC2-02 | **Index and constraint on the lowercase value (catalogue and SQL):** a unique index on `username`; CHECK `username = lower(username)`; direct inserts of `SANKUMAR` (SQLSTATE 23514) and of a second `sankumar` (23505) fail | I | `pg_indexes`, SQLSTATE |
| AC2-03 | **Race:** 10 parallel registrations of case variants of one User ID give one account and nine "taken" results, no 500, no orphan rows | I | Counts |
| AC2-04 | **Displayed as typed:** the user card (at 1024), the More page and the Diary show `SanKumar`, never the lowercase form; logging in with another case does not change `display_username` | E + I | Text, row |
| AC2-05 | **Locale independence:** the lowercase function run in a child process with `LC_ALL=tr_TR.UTF-8` and `LANG=tr_TR` returns `istanbul_1` for `ISTANBUL_1` (never a dotless `ı`); characters outside `[A-Za-z0-9_]` are refused before any folding | X | Child output |

## 5. AC-3 Same failure everywhere (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | **Uniform result:** unknown User ID, unknown email, known account with a wrong password (by User ID and by email), a known account with a wrong-case password, and an unknown account with a very long (128) password all give the **same** `Result` (`code`, message, no `fieldErrors`), the same HTTP status of the action response, the same rendered DOM of the alert region and the same focus target. The message equals "That ID or password is not right. Check both and try again." from `en.json` and the UX §6 text (QA compares with a fixture typed from the spec). Neither field is marked `aria-invalid` alone; no `Set-Cookie`; the session count is unchanged | A + I + E | Equal objects, text |
| AC3-02 | **Counting the work (the AC's test):** with the Argon2 counter (call-through mock), each of {unknown username, unknown email, known user wrong password} records exactly **one** `verify` call, a successful login one, and a validation failure (AC-4), an over-length input and a request refused by origin check **zero**. If the implementation (or Better Auth) does the dummy work with `hash` instead, QA records `{hash, verify}` per path and judges it passes when every outcome path does exactly one Argon2 operation of the same parameters and none does zero; the wording mismatch goes to the PO (R-1, OQ-1). A path with zero Argon2 work is a defect (Sev-2, enumeration by timing) | I | Counter table |
| AC3-03 | **Dummy hash is real:** the constant used for unknown accounts is a well-formed Argon2id string with the same `m`, `t`, `p` as stored hashes, produced by the same module (`argon2.ts`); it is not a bcrypt or scrypt string, not empty, and verifying against it is never "true". **Timing is recorded, not asserted** (AC-3 forbids a wall-clock assertion): medians of 20 runs for unknown versus known-wrong are in the report; a ratio above 1.5 is a Sev-4 note for reviewer-security | I | Numbers |
| AC3-04 | **Direct routes answer the same (R-2):** `/api/auth/sign-in/email` and `/api/auth/sign-in/username` with an unknown account and with a wrong password return the same status, the same error `code` and the same body; no `Set-Cookie`; an email sent to the username route and a User ID sent to the email route fail generically. Any difference between "unknown" and "wrong password" on either route is Sev-2 | I | Response diff |
| AC3-05 | **No other channel:** response headers, cookies, body size, redirect behaviour, DOM and focus are equal for unknown and wrong; the database snapshot is unchanged (no attempt table exists before S2); status of the account (unverified, verified) does not change the failure | I + E | Diff |
| AC3-06 | **Throttle interplay (records the truth about AS-SM-04):** after N rapid failures the limiter (if on, R-2) answers 429 for unknown and known accounts alike; the user sees a calm plain message, never `INTERNAL`, JSON, or a stack; the copy found is recorded for the UX owner (OQ-4). No account lock exists in S1 (AUTH-06 is S2) | E + I | Status table |
| AC3-07 | **A fault is not a wrong password:** with the database stopped (S), the form shows the generic INTERNAL message ("Something went wrong...", not the credential message), no SQL, host or stack, and the form works again after recovery | S | Text, headers |

## 6. AC-4 Empty fields (negative, P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | **Messages and focus:** both empty: "Enter your User ID or email." and "Enter your password." (UX §6 verbatim), focus on the identifier; only the password empty: its message and focus on the password; only the identifier empty: its message and focus on it; summary container `role="alert"` lists them; no request leaves the browser (request log empty) | E | Text, active element |
| AC4-02 | **Whitespace:** an identifier of spaces only gives the identifier message (trimmed); a password of spaces only counts as typed (never trimmed) and ends in the AC-3 generic failure (observation: such a password cannot exist, because NUT-17 requires a letter and a number) | E + A | Text |
| AC4-03 | **Server repeats it (crafted call):** `loginAction` with empty, missing, `null`, numeric and array values returns `VALIDATION` with the same copy, makes **no database lookup and no Argon2 operation** (spy and counter) | A + I | Result, counts |
| AC4-04 | **Caps (Testing Notes "cap length with Zod"):** identifier 254 characters is accepted for processing, 255 refused; password 128 accepted, 129 refused; 10 KB and 1 MB inputs are refused in under 200 ms without hashing and without a 500. The copy for an over-cap value must not reveal anything about accounts (AC-3 message or a neutral validation line; record which, OQ-4) | A + I | Timing, text |
| AC4-05 | **Control characters:** NUL, CR, LF, tab inside the identifier or password: no 500, no header injection, no log injection (captured log has no forged line), generic failure or validation | I + V | Results, log |
| AC4-06 | **When it shows:** on blur (first time) and on submit; errors are linked to inputs with `aria-describedby`; the first invalid field has focus; after a failed credential attempt record where focus goes (summary or field) and whether the password is cleared (observation for UX) | E | Event log |

## 7. AC-5 No open redirect (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **`safeRedirect` table.** Accepted unchanged: `/diary`, `/diary/2026-11-18`, `/more`; (record: `/diary?x=1`, `/diary#a`). Everything else returns the default `/diary`: `https://evil.example`, `http://evil.example`, `//evil.example`, `///evil.example`, `/\evil.example`, `\\evil.example`, `\/evil.example`, `/%2Fevil.example`, `/%5Cevil.example`, `%2F%2Fevil.example`, `/..//evil.example`, `/./\evil.example`, `javascript:alert(1)`, `JaVaScRiPt:alert(1)`, `data:text/html,x`, `vbscript:x`, `mailto:a@b.c`, `http:evil.example`, `http:/evil.example`, a leading space, a leading tab, `/<TAB>/evil.example`, `/<LF>/evil.example`, `/<CR>/evil.example`, `/<U+2028>/evil.example`, fullwidth `／／evil.example`, `//`, `/` alone (record), `/login`, `/register` (no loop), `/api/auth/sign-out`, `/api/anything`, empty, `undefined`, `null`, an array (`next=a&next=b`), a number, a 5 KB and a 100 KB string, a NUL | A | Table |
| AC5-02 | **Property oracle over the whole function (fuzz):** 50,000 random strings from the alphabet `/ \ % . : @ a 0 TAB LF space ?` up to 12 characters, plus every row above: for **every** output, `new URL(output, "https://app.test").origin === "https://app.test"`; the output starts with exactly one `/` followed by neither `/` nor `\`; it holds no control character, no `\`, no scheme; the function is total (never throws) and fast (100 KB input under 50 ms). A false accept fails the case, never a false reject | A | Zero violations |
| AC5-03 | **In three browsers:** for each dangerous row log in (valid credentials): `page.url()` has the app origin and the path is `/diary/<today>`; a route handler on `**://evil.example/**` and on `**://127.0.0.2/**` records zero requests; the redirect header of the action response (`x-action-redirect` or `Location`) is a relative path | E | URL, request log |
| AC5-04 | **Server re-validates (crafted call):** `loginAction` called directly with `next` set to an evil value returns the safe default; a hidden form field is not trusted. `next` is never echoed raw into HTML (hostile value `"><script>x</script>` gives no unescaped output, no CSP violation) | A + E | Result, body scan |
| AC5-05 | **Signed-in visitor on `/login`:** the page records what happens with `?next=//evil.example` while signed in (redirect or render); whichever, no navigation leaves the origin (OQ-4 asks UX for the rule) | E | URL |
| AC5-06 | **Source rules:** one function (`src/lib/safe-redirect.ts`) builds every auth redirect target; no `redirect(` or `NextResponse.redirect(` in `src/actions`, `src/app/(auth)` or `proxy.ts` takes a request-derived value except through it; no use of `Referer`; `next.config.ts` has no `redirects()`; logout goes to a fixed `/login`; line coverage of the file at least 80 % (NUT-09 gate) | A | Scan |
| AC5-07 | **Guard to login to target round trip (with NUT-17 AC8-01):** a guest opening `/diary/2026-11-18` is sent to `/login?next=/diary/2026-11-18`, logs in and lands on the original page; a guest opening a hostile path (`//evil.example/x`) never produces a `Location` off the origin | E | URL chain |

## 8. AC-6 Log out (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | **Effects of the action (all three entry points):** from the user card at 1440 and in the rail at 1023 and from `/more` at 360: one click ends with the `auth_session` row for that cookie deleted (count by token is 0), the response clearing the cookie (same name and attributes with `Max-Age=0` or an expiry in the past), the user on `/login` with no `next`, and the login page visible. Other sessions of the same user and sessions of other users remain | I + E | Rows, `Set-Cookie`, URL |
| AC6-02 | **Old cookie is dead (server-side):** replaying the previous cookie after logout gets the 307 to `/login?next=...` for `/diary` and `/more`, and `get-session` returns null; deleting only the cookie in the browser is not what is being proven | I + E | Status |
| AC6-03 | **Back and Forward (three engines, R-4):** after logout press Back: the browser ends on the login page or is redirected there, and **no Diary text, user name or shell is visible in the restored page at any moment** (sample at `pageshow` with `event.persisted` recorded, and after 500 ms); if `persisted` is true and the Diary is shown, Sev-3 (privacy on a shared computer). Authenticated pages carry `Cache-Control: no-store` (or `private, no-cache, max-age=0`) so that the guard runs again (the header is checked on `/diary/<date>` and `/more`); Forward after Back does not resurrect the session; Back twice | E | Event log, headers |
| AC6-04 | **Two tabs and stale pages:** tab A logs out, tab B (stale page) follows a link or presses Log out: tab B lands on `/login` with no error page, no 500, no console error; logging out twice in a row is harmless | E | URL, console |
| AC6-05 | **POST only, CSRF-safe (R-9):** the Log out control is a `button` in a form (server action) and not a link: no `a[href]` that logs out (scan and DOM), `GET /api/auth/sign-out` and any GET logout path answer 404 or 405 and leave the session intact, Next link prefetch and hover cause no logout (request log); a cross-origin POST (Origin `https://evil.example`) to the logout action and to `/api/auth/sign-out`, and an auto-submitted cross-site form, are refused or carry no cookie and leave the session row in place | E + I | Request log, rows |
| AC6-06 | **Client leftovers:** after logout no token or user data is in `localStorage`, `sessionStorage`, an in-memory cache or the DOM of the login page; the shell (menu, bar, user card) is not rendered on `/login`; the login page title and H1 are read from `en.json` and focus lands on the H1 (record) | E | Storage dump |
| AC6-07 | **Fail-safe (S):** with the database stopped, the logout action shows a calm error and does not claim success; record whether the cookie is still cleared. A page that says "logged out" while the session row and cookie both remain is Sev-3 | S | Text, cookie |
| AC6-08 | **Logging (AC "security events"):** any log line for login success, failure or logout carries a request id and the internal user id only: no identifier, email, password, token or hash (captured output of a variant server over all login and logout cases). Absence of such lines in S1 is recorded, not failed (the audit trail arrives with STORY-01.08) | V | grep = 0 |

## 9. AC-7 More tab, `/more`, user-card Log out (P1 for the bar, P2 for the rest)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | **Bottom bar with two tabs (flips NUT-15 AC3-05, AC3-06, AC3-12):** below 768 the `nav` named "Main" holds exactly Diary and More; More is enabled and links to `/more`; icon 20 px above a 12 px label "More" (accessible name "More"); `aria-current="page"` on More at `/more` and on Diary elsewhere, never both, present in the **server HTML**; the active pill is 56 x 32 px with `--nav-active-bg`; two equal cells, each at most 120 px wide and 64 px high, centred as a group (centre within 1 px of the viewport centre) at 320, 360 and 767; labels untruncated at 320; the 3 px focus ring is not clipped | E + PX | Rectangles, attributes |
| AC7-02 | **`/more` content:** one `h1` "More" (value in `en.json`), one `main`, skip link first; a list with exactly **Log out** (text equals `["Log out"]`): Friends, Progress, Settings and Admin are absent, no disabled or placeholder item (they appear only when their features exist); Log out is a 44 px high button; title `More \| Nutrelia` (OQ-4); focus moves to the H1 on a client navigation from the bar; no `main` content hidden behind the bar (bottom padding and scroll padding of NUT-15 AC3-08 hold) | E | Text, rectangles |
| AC7-03 | **Config (source):** `src/config/nav.ts` enables More for the phone bar only; the side menu text list stays `["Nutrelia","Track","Diary", user card text]` and the card now also holds **Log out** (flips NUT-15 AC1-04: the card is allowed to contain it, nothing else is added); `label` keys exist in `en.json`; no feature item is named outside `nav.ts` | A | Parsed config |
| AC7-04 | **Side menu user card at 768 and wider:** at 1024 and up the card shows the name, "Signed in" and a **Log out** control (32 px high or more, label visible); at 768 to 1023 (the 64 px rail, and the pushed 224 px state) Log out stays reachable: focusable, accessible name "Log out" announced **once**, at least 24 px target (2.5.8), 3 px ring not clipped by the rail, a tooltip with the same text, nothing overflows 64 px; at viewport height 400 the card is pinned and Log out is visible (NUT-15 AC1-08, AC2-10) | E | Rectangles, tree |
| AC7-05 | **One Log out in the tree:** on `/more` at 360 exactly one; on the Diary at 360 none; at 768 and wider exactly one, in the card; never two with the same name in the accessibility tree | E | Role count |
| AC7-06 | **`/more` at 768 and wider (observation, OQ-4):** direct visit renders or redirects; the page does not break, no bar is shown, More is not in the side menu | E | Screenshot, text |
| AC7-07 | **Guard:** a guest requesting `/more` gets the 307 to `/login?next=/more` (extends NUT-17 AC8-01); the page does a session check before any content | E | Status, header |
| AC7-08 | **Keyboard, axe, reflow:** Tab order on `/more` is skip link, (header), Log out, bar tabs last (visual order equals Tab order, 3 engines); axe 0 serious or critical at 360 and 1440 in both themes; 200 % and 400 % zoom, text spacing and landscape 740 x 360 keep Log out reachable; reduced motion stops the pill transition | E + AX | Results |
| AC7-09 | **Fixture changes:** the QA fixture `tests/acceptance/nut-15/ux-shell.ts` (tab count, card text) is updated deliberately for this story; the diff of every changed NUT-15 spec is reviewed for strictness (X-02) | A | Diff review |

## 10. AC-8 Preview demo accounts and seed (P1)

Method: the NUT-12 harness creates a throwaway migrated database; the seed is run as a child process (`node prisma/seed/index.ts` through the harness `runSeed`) with a controlled environment and a generated `PREVIEW_DEMO_PASSWORD`; snapshots use `snapshotDatabase` (all tables, all columns).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | **First run (`APP_ENV` = `preview`, `local`, `ci`, variable set):** exactly two accounts: `demo_one` and `demo_two` (`username` and `display_username` as given), emails `demo1@example.test` and `demo2@example.test`, role `USER`, status `ACTIVE`; one credential account each whose hash is `$argon2id$v=19$m=19456,t=2,p=1$...`, verifies with the generated password through an independent `@node-rs/argon2`, and differs between the two accounts (salt); no profile, no other table gains rows. **Record `email_verified`:** AC-8 is silent; S5 diary writes need `requireVerifiedUser()`, so demo accounts left unverified would block Santhosh from logging food (OQ-3: QA default is that `true` is wanted; a `false` is reported as a finding) | X + I | Row dump |
| AC8-02 | **Seeded twice changes nothing:** second run as a child process and a second call in the same process: the full snapshot (every column, including `updated_at` and the hash strings) is identical, the exit code is 0 both times, the output says it finished. A seed that re-hashes on every run (new salt) fails here. Sensitivity: the NUT-12 blind-insert probe is detected | X + I | Equal snapshots |
| AC8-03 | **Never takes over a real account:** if a user with the lowercase username `demo_one` already exists with a **different** email (a tester registered it first), the seed neither changes that user's password nor its email: it leaves it untouched or stops with a clear message (record which); the other account is still created or the run stops as documented | I | Snapshot, output |
| AC8-04 | **Password rotation (OQ-3):** running again with a different `PREVIEW_DEMO_PASSWORD` is recorded: either the hash is updated and the new password works, or it is unchanged and the old one works; the behaviour is written in the PR or README. A seed that leaves both passwords failing is a defect | X + I | Sign-in results |
| AC8-05 | **Demo accounts can log in:** against a variant server on the seeded database: `demo_one`, `DEMO_ONE`, `demo1@example.test`, `Demo2@Example.Test` sign in with the throwaway password and land on the Diary; a wrong password fails with the AC-3 message; the two accounts have independent sessions | V + E | Final URL |
| AC8-06 | **Variable missing:** on `APP_ENV=preview` with the variable unset, empty or whitespace only: exit code 1, a message that names `PREVIEW_DEMO_PASSWORD` (never a value) and says to set it in the Preview environment, **no account written** (snapshot unchanged). On `local` and `ci` the AC is silent: **the CI e2e job has no secret by design (architecture §13, SEC-09) and runs the seed**, so a failing seed there breaks the pipeline (Sev-1 for CI); QA default is "skip the demo accounts with a notice, exit 0" and the case judges the developer's stated rule against the CI job (OQ-3) | X | Exit code, output |
| AC8-07 | **The password is never logged:** stdout and stderr of success, missing variable, guard refusal and a broken database URL (wrong port) contain neither the password nor a hash; error output is "name and code only" like the existing seed; the password is passed in the environment, never in `argv`; no `console.log` of `process.env` or of objects in `prisma/seed`; `.env.example` lists `PREVIEW_DEMO_PASSWORD` with an empty value; no literal password in `prisma/seed`, tests, docs or the lockfile (Gitleaks, plus a QA scan) | X + A | grep = 0 |
| AC8-08 | **Same hasher as registration:** the seed imports the hashing function from `src/server/auth/argon2.ts`; a hash made by the seed verifies with registration's verify and a registered user's hash verifies with the seed's module (cross-verify); parameters identical | A + I | Imports, results |
| AC8-09 | **Synthetic data (NFR-04, D-005):** every address in `prisma/seed` is on `example.test` (`tests/seed-scan.test.ts` passes); no real name; no password-like literal | A | Scan |
| AC8-10 | **Weak value (observation):** `PREVIEW_DEMO_PASSWORD` shorter than 8 characters or on the common list is accepted or refused (record); a guessable value on a preview behind Vercel Authentication is a Sev-4 note (same rules as AC-2/AC-3 would be the safe default) | X | Output |
| AC8-11 | **Vercel build chain unchanged:** `BUILD_STEPS` is still migrate, seed, build; the NUT-12 tests of `vercel-build` and of the seed still pass; a preview build runs the seed with the variable available and a second build leaves the data as it is | A | Test output |

## 11. AC-9 Login form: keyboard, screen reader, copy (P1 for keyboard, labels and `next`)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC9-01 | **Labels and copy:** visible labels above the inputs, "User ID or email" and "Password" (values in `en.json`), no placeholder-only label, clicking a label focuses its input; every string and accessible name is in `en.json` (unmatched list empty, NUT-15 X-04 method); the wrong-credentials sentence equals UX §6 verbatim | E | Text, rectangles |
| AC9-02 | **Attributes:** identifier `autocomplete="username"`, `type="text"` (it may be a User ID), `autocapitalize="none"`, `autocorrect="off"`, `spellcheck="false"`; password `autocomplete="current-password"`, `type="password"` by default; never `autocomplete="off"`; the fields sit in one real `<form>` with a submit button and stable `name`s (password managers detect the submit) | E | Attribute dump |
| AC9-03 | **Show/hide button:** `button type="button"` after the password field, `aria-pressed` toggles; the accessible name does not flip together with `aria-pressed` (NUT-17 AC10-03 rule, Sev-4 if it does); Enter, Space, click and tap toggle; it never submits; value and focus stay; hidden again after a failed attempt (record) | E | Attributes |
| AC9-04 | **Error summary and spinner:** `role="alert"` summary on failure (at most one `role="alert"` element present), the spinner inside the button (`aria-hidden`), the button keeps its name, is disabled or `aria-disabled` while submitting, enabled again after an error; no layout shift | E | Role count, rectangles |
| AC9-05 | **Keyboard only (three engines):** Tab order skip link, identifier, password, show/hide, Log in; Enter in either field submits; 3 px `--brand-ink` ring with 2 px offset on every stop (NUT-14 AC7-01 technique); no trap; login completes by keyboard alone | E | Per stop values |
| AC9-06 | **Paste and managers (WCAG 3.3.8):** paste works in both fields; no `onpaste` or `ondrop` handler prevents it; no `maxlength` below 128 on the password; no second password field | E | Interaction log |
| AC9-07 | **Layout and size:** column at most 400 px and centred from 768; 16 px padding below 768 and 24 px from 768; no sideways scroll across the width matrix; inputs 44 px high below 768 and 40 px from 768, radius 12, border `--field-border`, 14 px text (**Q29:** if Santhosh approves 16 px, 16 px below 768 and 14 px from 768, height unchanged; until then 14 px); viewport meta has no `maximum-scale` and no `user-scalable=no` | E | Rectangles, computed |
| AC9-08 | **Contrast, zoom, axe:** label, hint and error text 4.5:1, input border and ring 3:1 in both themes; 200 %, 400 % and the 1.4.12 overrides clip nothing; axe 0 serious or critical at 360 and 1440 in default, empty-error, wrong-credentials, submitting and password-visible states, and in the preview-banner variant | E + AX | Ratios, results |
| AC9-09 | **Features that are not here yet (negative; each flips when its story lands):** no "Keep me signed in" checkbox (`input[type=checkbox]` and `[role=checkbox]` count 0; AUTH-07 is v1.1), no Locked state or countdown (AUTH-06, S2), no "Forgot password" link or `a[href*="forgot"]` (AUTH-04, S2: the link target does not exist), cookie lifetime stays 24 h. The report marks them "absent as designed" | E | Counts |
| AC9-10 | **Page structure:** one `h1` (value in `en.json`), one `main`, skip link as the first Tab stop, `lang="en"`, a unique title `Log in \| Nutrelia` from `en.json` (UX gives none: OQ-4), no side menu or bottom bar on the page, the test-version banner above on the preview variant, no whole `en.json` in the HTML or RSC payload, a link to `/register` and from `/register` to `/login` (SCR-01 has both; SCR-02 and SCR-04 do not: Sev-4 observation, OQ-4) | E | Role counts |
| AC9-11 | **Pre-hydration submit (R-6, SEC-03):** with the page's JS aborted or delayed 2 s, typing and Enter must not navigate to a URL containing the identifier or password (the form is `method="post"` or a server-action form); Sev-2 if it does | E | URL |
| AC9-12 | **Visual review (M):** SCR-04 and SCR-27 against `docs/03-ux/wireframes/nutrelia-screens.html` in light and dark at 360 and 1440 | M | Screenshots |

## 12. C24: seed environment guard (architecture §9.2 rule 4; gate condition C24; AC-10 if the scrum-master adds it)

Rule quoted from the story: the seed reuses the guard function that `vercel-build` uses (not a copy), calls it first in `prisma/seed/index.ts`, requires an `APP_ENV` from the allow-list (`local`, `ci`, `preview`), and **exits 1 before it opens a database connection**. "Today's seed writes nothing, which is why NUT-12 needed no change"; this story is the first that writes accounts.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| C24-01 | **Refusal before any connection, proven with a counting listener:** the test starts a TCP server on a free port, sets `DATABASE_URL_UNPOOLED` to it (and a valid `PREVIEW_DEMO_PASSWORD`), runs the seed as a child process and counts accepted connections. For each refused environment: exit code 1, a message naming the problem, **0 connections**. Environments: `APP_ENV` unset, empty, spaces, `production`, `Production`, `prod`, `PREVIEW`, ` preview`, `preview ` (trailing space), `staging`, `development`, `test`, `local,ci`, `*`, a 10 KB value; and `APP_ENV=preview` with `VERCEL_ENV=production`, with `VERCEL_TARGET_ENV=production`, and with `VERCEL=1` and an empty `VERCEL_ENV` (the rule 1 refusals of `decideBuild`, which the seed must apply too). Each refusal is checked again with a real throwaway database: the snapshot is unchanged and no demo account exists | X + I | Exit code, connection count |
| C24-02 | **Not vacuous:** for `local`, `ci`, `preview` with the listener the seed **does** connect (count at least 1) and fails afterwards on the closed socket with a connection message that differs from the refusal message; so a zero count means "refused", not "never tried" | X | Counts, messages |
| C24-03 | **One guard, not a copy:** `prisma/seed/index.ts` imports the decision from the module `scripts/vercel-build.ts` uses (or a shared module both import); the allow-list literals and the refusal text exist once (the list comes from `APP_ENVS` of the env schema); a scan finds no second definition of `"production"` refusal logic in `prisma/seed`; **mutation (S):** changing the shared function to refuse `ci` makes both the `vercel-build` test and the seed refusal test fail | A + S | Scan, mutation |
| C24-04 | **Called first:** in `main()` the guard runs before `DATABASE_URL_UNPOOLED` is read and before any `PrismaPg` or `PrismaClient` is constructed (source order scan plus C24-01); importing `index.ts` for `runSeed` has no side effect (`import.meta.main` only) | A | Source-order result |
| C24-05 | **Real entry points:** `npm run db:seed` (the `prisma db seed` command in `prisma.config.ts`) with `APP_ENV=production` exits non-zero and shows the refusal text; with an allow-listed value and the variable set it seeds | X | Exit code, output |
| C24-06 | **No weakened tests:** the NUT-12 seed tests (`tests/integration/seed.test.ts`, `tests/acceptance/nut-12/ac5-seed.test.ts`) pass with `APP_ENV` supplied by the harness; QA reviews the diff for loosened assertions and lists it in the report; the refusal test sits next to the seed-twice test (the story asks for it) | A | Diff review |
| C24-07 | **Where it is written down:** `.env.example` names `APP_ENV` and `PREVIEW_DEMO_PASSWORD`; the guard's message tells the user what to set; architecture §9.2 rule 4 and the story text agree with the code (any drift goes to the architect) | A | Doc scan |

## 13. Security checks that cross the ACs

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| SEC-01 | **Direct sign-in routes (R-2):** `POST /api/auth/sign-in/email` and `/sign-in/username`: failure uniformity (AC3-04), the cookie set on success has the NUT-17 flags, identifiers are normalised the same way as in the action (case, trim), over-long bodies are refused before hashing, and the routes answer correctly to origin rules (NUT-17 AC9-04). Reconcile the route table of NUT-17 SEC-01 after this story's changes to `auth.ts` | I | Route results |
| SEC-02 | **Brute force, recorded (AS-SM-04):** 30 wrong attempts against one account (paced through seam 1, then raw against the route): record limiter behaviour, status codes, `Retry-After`, what is logged, and that nothing locks the account (AUTH-06 is S2). The report states the accepted exposure and the closing story (STORY-02.05) | I + E | Status table |
| SEC-03 | **Credentials never in a URL:** the server HTML of `/login` has `method="post"` or a server-action form; with JS aborted, with JS delayed 2 s, and with Enter pressed before hydration the resulting URL, history entry and the variant server's request log contain neither identifier nor password (same technique as NUT-17 SEC-03) | E + V | URL, log |
| SEC-04 | **Login CSRF:** an attacker page on another local origin auto-submits a form to the login action with the attacker's credentials: no session cookie reaches the victim browser and no session row is created; the same for a cross-origin POST to `/api/auth/sign-in/*` (Origin `https://evil.example`, with and without cookies) | E + I | Rows, cookie jar |
| SEC-05 | **Stale and foreign cookies:** the cookie of a **deleted user** (cascade), of an expired session (move `expires_at` into the past), of a revoked session, a tampered signature and garbage: `/diary`, `/more` and the logout action all end on `/login` without a 500; the logout action with such a cookie still lands on `/login` and the stale cookie is cleared; user B's cookie cannot see or revoke A's sessions | I + E | Status per case |
| SEC-06 | **Password handling:** Argon2id only; no 72-byte truncation (AC1-03); no Unicode normalisation of passwords (a password typed with a composed `é` does not match one registered decomposed; recorded as a Sev-4 observation because mobile keyboards can differ, OQ-5); password never in logs, URLs, HTML, storage or `Result`; failure messages never echo input | I | Results, grep |
| SEC-07 | **Headers and caching on the new surface:** `/login`, `/more`, the action responses, the 307 redirects and `/api/auth/*` carry HSTS, `nosniff`, `X-Frame-Options` or `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy` and a nonce CSP on HTML; responses that set or clear the session cookie are `no-store`/`private`; `/login` is dynamic and not publicly cacheable; no `X-Powered-By`; neither page can be framed from another origin | E | Header dump |
| SEC-08 | **Seed and secrets (SEC-09):** the e2e job and `nfr.yml` stay secret-free; no workflow uses `PREVIEW_DEMO_PASSWORD`; the seed's password never reaches an artifact, trace or screenshot; the demo accounts exist only where the guard allows; they carry made-up data (D-005). Note for reviewer-security: two accounts with one shared password on a preview behind Vercel Authentication is the accepted S1 posture | A | Workflow scan |
| SEC-09 | **Error leakage:** every failure branch (validation, wrong credentials, limiter, stopped database, malformed action body, wrong action id, 2 MB body) returns a plain message or a generic error with security headers and no stack, SQL, host or library text; the `Result` shape is `{ ok: false, error: { code, message, fieldErrors? } }` with codes `VALIDATION`, `UNAUTHENTICATED`, `INTERNAL` only | E + I | Body scan |

## 14. Gate conditions and non-functional checks

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| G-01 | **CSP, zero violations (C30, ADR-007):** no `securitypolicyviolation`, console error or warning on `/login` (all states, three engines, both themes), on `/more`, and on the Diary after the user card gained a Log out form; `style="..."` attributes in the served HTML of `/login` and `/more` match the allow-list (custom properties and numbers only) | E | Event log |
| G-02 | **No Checkbox in a production form (C30 gate rule):** none under `src/app/(auth)`, `src/components/auth` or the shell (the "Keep me signed in" checkbox is not built, AC9-09). Dormant: if a consent or disclaimer field ever appears in `src/lib/contracts/*.ts`, the `z.literal(true)` server check of NUT-17 G-03 applies | A | Scan |
| G-03 | **JS budget (C31, PRF-01):** first-load JS (architecture §7 method, gzip level 9, two ways within 5 %) for `/login`, `/more` and **`/diary/[date]`** (199.0 KB at NUT-15; a client Log out button or `useFormStatus` in the shell layout must not push it over 200 KB); the `(auth)` layout does not pull the shell; strings reach the client as props or a namespace-picked provider | A + E | Per-route table |
| G-04 | **CLS, LCP, server response (C32, local DevTools run, median of 5):** `/login` and `/more` mobile (360, 4x CPU, Fast 4G) and desktop: CLS at most 0.1, LCP at most 2.0 s, server response at most 600 ms; no layout shift when the error summary appears. QA proposes adding `/login` to the `nfr.yml` URL list at the next dispatch | E (Chromium) | Numbers |
| G-05 | **Login cost (record):** median and p95 of a successful and a failed login over 20 runs; 10 parallel logins (wall time, peak memory of the server process). A p95 above 1 s locally goes to reviewer-performance as Major, above 500 ms as Minor; the unknown-account path costs the same as the known one (AC3-03) | I | Numbers |
| G-06 | **Clean checkout (DEF-002 rule):** a clean `git clone`, `npm ci`, `npm run build`, migrate, seed with a throwaway variable and one login pass outside the working copy | S + CI | Output |
| G-07 | **Dependencies:** no new package beyond architecture §11 (this story adds none); `npm audit --audit-level=high` clean; the lockfile diff is empty or explained | A | Lockfile diff |

## 15. Cross-cutting checks

### 15.1 Regression and structure

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | **Full regression, three engines (D-022):** `npm test` (coverage gate), `npx prettier --check .`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e`, then `E2E_ALL_BROWSERS=true npm run test:e2e` locally on an LF checkout, with the whole NUT-17 suite included. No new `skip`, `fixme` or `test.fail`; DEF-005 marker unchanged | S + CI | Output |
| X-02 | **Existing specs whose subject changes (reviewed for strictness, never weakened):** NUT-17 AC8-01 and AC8-03 (the `/login` page now renders: the 307 assertions stay, a landing test is added); NUT-15 cases AC1-04, AC1-08, AC2-10 (user card and rail), AC3-05, AC3-06, AC3-12 (two tabs), AC7-04 and AC7-07 (Tab order includes Log out and the More tab), AC10-01 (matrix gains `/more` and `/login`); NUT-15 X-09 is closed; NUT-12 seed tests (C24-06). QA lists each changed spec in the report | E + A | Diff review |
| X-03 | **Structure:** the files named in the Dev Context exist (`src/app/(auth)/login/page.tsx`, `components/auth/{login-form,logout-button}.tsx`, `app/(app)/more/page.tsx`, `lib/contracts/login.ts`, `lib/safe-redirect.ts` and its test, `tests/integration/auth-login.test.ts`, `prisma/seed/{index,preview}.ts`), kebab-case, named exports except route files; layers hold (`components` import no `server/*`); no `any` | A | Scan |
| X-04 | **No change to the cookie or origin configuration** beyond what the story needs: the NUT-17 cases AC9-01, AC9-04 and AC9-06 are re-run unchanged and pass | I + E | Results |
| X-05 | **PR scope (D-017):** the PR carries only this story; LF endings; no secret, `.env`, build output or screenshot committed; `.env.example` gains the name `PREVIEW_DEMO_PASSWORD` with no value | S | Diff |

### 15.2 Exploratory charters (time-boxed)

| ID | Charter |
|----|---------|
| EXP-1 | 45 min, "Break login": identifiers with spaces, dots, `@@`, emoji, right-to-left text, a 1 MB paste, autofill, two tabs, Back and Forward at every step, a session that expires by SQL while a page is open |
| EXP-2 | 30 min, "Break logout and More": rapid taps, logout in two tabs, airplane mode, rotation, 200 % zoom, More at 320, the bfcache after logout on an emulated phone |
| EXP-3 | 45 min, "Break `next`": hand-built redirect targets in Chromium, Firefox and WebKit (backslashes, tabs, encoded slashes, `%0d%0a`, very long), through the guard, the form and the direct URL |
| EXP-4 | 30 min, "Seed": odd environments, a deleted demo row, a registered `Demo_One`, rotating the password, running while a build runs, two seeds at once |
| EXP-5 | 30 min, "Look and feel": SCR-04 and SCR-27 beside the wireframe, copy read aloud (no blame), More list at 360 and the card in the rail at 768 |

## 16. Checks only Santhosh can do on the Vercel preview (after the fork is synced)

Agents cannot open the protected preview and the preview needs `PREVIEW_DEMO_PASSWORD` set by him (H2); QA runs the same steps on a local build of the named `master` commit.

| ID | What Santhosh does | What he should see | AC |
|----|--------------------|--------------------|----|
| H-01 | Open `/login` and sign in as `demo_one` with the demo password, then as `DEMO_TWO` and as `demo2@example.test` | Each lands on today's Diary; the box at the bottom of the menu shows `demo_one` or `demo_two`; two different people | AC-1, AC-8 |
| H-02 | Type a wrong password, then an ID that does not exist | The same kind sentence both times ("That ID or password is not right. Check both and try again."); it never says which part was wrong | AC-3 |
| H-03 | Press the buttons with both boxes empty | "Enter your User ID or email." and "Enter your password.", the cursor in the first box | AC-4 |
| H-04 | Open `/login?next=//evil.example` and sign in | He ends on his Diary, never on another website | AC-5 |
| H-05 | On the laptop press Log out in the menu box, then press the browser Back button | The log in page; the Back button does not bring the Diary back | AC-6 |
| H-06 | On the phone open the bottom bar, tap More, then Log out; then press Back; repeat in portrait and landscape | A short page with Log out only; the log in page after tapping; Back does not show the Diary | AC-6, AC-7 |
| H-07 | Browser developer tools, Application tab, Cookies, before and after Log out | One session cookie before (HttpOnly, Secure, SameSite Lax); gone after | AC-6 |
| H-08 | Tap into the User ID box on the iPhone; let the phone fill the saved password | Whether the page zooms on focus (Q29 input); the phone offers to save or fill | AC-9, Q29 |
| H-09 | After the fork sync, check the Vercel build log of a preview build | The seed step finished without printing a password; demo accounts still log in after a second build | AC-8, C24 |

## 17. Planned automation map (execution phase)

Vitest, `tests/acceptance/nut-18/` (unit and integration through the NUT-12 harness):

| File | Cases |
|------|-------|
| `login-oracle.ts`, `helpers.ts` | fixture and glue, not tests |
| `ac1-login-matrix.test.ts` | AC1-01 (rows), AC1-02, AC1-03, AC1-05, AC1-06, AC1-07, AC1-08 (dormant), AC4-03 to AC4-05, SEC-05, SEC-06 |
| `ac2-case-rules.test.ts` | AC2-01 to AC2-03, AC2-05 |
| `ac3-uniform-failure.test.ts` | AC3-01 to AC3-05, SEC-01, SEC-02, SEC-09 (rows) |
| `ac5-safe-redirect.test.ts` | AC5-01, AC5-02, AC5-04, AC5-06 |
| `ac6-logout-rows.test.ts` | AC6-01 (rows), AC6-02, AC6-05 (origin and GET), AC6-08, SEC-04 (handler half) |
| `ac8-seed.test.ts` | AC8-01 to AC8-04, AC8-07 to AC8-11 (child processes, own database per file) |
| `c24-seed-guard.test.ts` | C24-01 to C24-07 (counting TCP listener, child processes, source-order scan) |
| `source-scans.test.ts` | AC1-05 (scan), AC5-06, AC7-03, G-02, G-07, X-03, X-05, dormant list |

Playwright, `e2e/nut-18-qa-*.spec.ts`:

| File | Cases |
|------|-------|
| `nut-18-qa-login-journey.spec.ts` | AC1-01, AC1-04, AC1-09, AC3-01, AC3-06, AC4-01, AC4-02, AC4-06, AC9-01 to AC9-10, AC9-11, SEC-03 |
| `nut-18-qa-redirect.spec.ts` | AC5-03, AC5-05, AC5-07 |
| `nut-18-qa-logout-more.spec.ts` | AC6-01 to AC6-06, AC7-01, AC7-02, AC7-04 to AC7-08, SEC-04 (browser half), SEC-07 |
| `nut-18-qa-demo-accounts.spec.ts` | AC8-05 (variant server on a seeded database) |
| `nut-18-qa-csp-budget.spec.ts` | G-01, G-03 (second method) |
| `nut-18-qa-variant.spec.ts` | AC6-08 (captured logs), AC4-05 (log injection), banner variant of AC9-08 |
| `perf/nut-18-qa-cls-lcp.spec.ts` | G-04 (behind `E2E_PERF=true`) |

Phase 2 only (scratch clone, DevTools, manual): AC3-07, AC6-07, C24-03 (mutation), G-04 (DevTools run), G-05, G-06, X-01, X-02 (diff review), EXP-1 to EXP-5, H-01 to H-09, a screen-reader pass (tooling gap: NVDA and VoiceOver are not available to agents; added to Santhosh's phone check).

## 18. Evidence expected in the test report

AC matrix (AC ID, case IDs, Pass/Fail, evidence); the three-engine run table with commands and counts; login matrix results per identifier; the Argon2 counter table per outcome path (AC3-02) with the timing medians (record only); the `next` fuzz summary and the browser results for the dangerous rows; logout evidence (rows before and after, `Set-Cookie`, Back-button record with `pageshow.persisted`); seed row dump and the two-run snapshot comparison; the C24 refusal table with connection counts; captured-log grep results; first-load JS and CLS/LCP tables; axe results per state; diff review of changed specs (X-02); dormant cases; defect list (Jira Bug plus GitHub issue); section 16 marked "run by Santhosh / not run".

## 19. Open questions and assumptions

### 19.1 Open (non-blocking; QA proceeds with the stated default)

| # | To | Item and QA default |
|---|----|---------------------|
| OQ-1 | product-owner | AC-3 says "a dummy Argon2id hash is **verified**" and "counts verification calls". Better Auth may do the dummy work as a `hash`. Default: pass when each outcome path does exactly one Argon2 operation with the same parameters (AC3-02), and record which primitive; zero operations on any path fails |
| OQ-2 | solution-architect, product-owner | Better Auth's own limiter (default 3 requests per 10 s on `/sign-in/*` and `/sign-up/*` in production) versus AS-SM-04 "no throttle in S1", and what the user should read on a 429. Default: record what exists (SEC-02, AC3-06); an unfriendly or `INTERNAL`-looking answer is a Sev-3 finding |
| OQ-3 | product-owner, developer | Seed rules the AC leaves open: (a) `email_verified` of demo accounts (QA default: `true`, because S5 `requireVerifiedUser()` would otherwise block Santhosh from logging food); (b) variable missing on `local` or `ci` (default: skip with a notice, exit 0, because the CI e2e job has no secret); (c) behaviour when `PREVIEW_DEMO_PASSWORD` changes; (d) a real user already named `demo_one`. Defaults as written in AC8-01, AC8-03, AC8-04, AC8-06 |
| OQ-4 | ux-expert | Copy and behaviour not in UX: copy for over-length input and for a limiter 429; where focus goes after a failed login; titles of `/login` and `/more`; links between `/login` and `/register`; what a signed-in visitor sees on `/login` and what `/more` shows at 768 and wider; how Log out appears in the 64 px rail card. Defaults: record the text found; a missing link or title is a Sev-4 observation |
| OQ-5 | developer | No Unicode normalisation of passwords and ASCII-only identifier folding (AUTH-10 says "case"; Unicode is out). Default as written (AC1-05, SEC-06) |
| OQ-6 | scrum-master | If C24 becomes AC-10 of this story, section 12 renumbers C24-01..07 to AC10-01..07 with no change of content |
| OQ-7 | product-owner | Behaviour of a `DELETION_SCHEDULED` or `DEACTIVATED` user at login belongs to S8; AC1-08 stays dormant until a story states it |

### 19.2 Assumptions (labelled, not inventions)

| # | Assumption |
|---|-----------|
| AS-QA-01 | The `next` query parameter is named `next` (the guard of NUT-17 writes `/login?next=...`); the default landing is `/diary`, which the NUT-15 redirect turns into `/diary/<today>` |
| AS-QA-02 | Logout ends on `/login` without a `next` parameter and without a toast |
| AS-QA-03 | Users for most login tests come from the NUT-17 service or `auth.api`, so these tests do not depend on the browser registration journey |
| AS-QA-04 | Better Auth behaviours quoted here (default limiter, username normalisation, origin check, cookie defaults) come from its documentation through Context7 and are verified against the version the developer pins |
| AS-QA-05 | The seed is invoked as `node prisma/seed/index.ts` by the harness and as `npm run db:seed` by Prisma; both must behave the same |
| AS-QA-06 | Throwaway passwords in e2e traces are acceptable (synthetic, generated per run); `PREVIEW_DEMO_PASSWORD` and any real secret never enter a browser test (architecture §13, SEC-09) |
