# Test Cases: NUT-19 / STORY-03.01 18+ gate on date of birth (PROF-04)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-11, design only: no code, no suite or build was run; every case is a plan) |
| Story | NUT-19, ACs AC-1..AC-9 (Jira is the source of the ACs; AC-3 was amended by the PO on 2026-12-03), Sprint 1, 3 points; blocked by NUT-15 (In Review), NUT-17 and NUT-18 (Ready For Dev); blocks NUT-16 and S2 PROF-03. Developer branch: `feat/NUT-19-age-gate` (per the story: `feat/<JIRA-KEY>-age-gate`). This branch (`qa/NUT-19-test-design`) holds documents only |
| Based on | Jira NUT-19 description, Dev Context and PO comment 13872; Jira NUT-17 and NUT-18 (the register form, `registerAction`, the Better Auth tables, the demo seed this story extends); architecture v1.0.6 §5.1 (`app_user`, `profile`), §5.2 (Restricted class), §5.3 (expand to contract), §6 (error codes), §8 (validation, cookies), §9.3 (logging), §13 (test strategy, D-005); UX spec 0.8 §6 SCR-02 (field "Date of birth", state "Under 18"), §8 (Forms, 3.3.7, 3.3.8); `docs/07-qa/test-plan.md` (§9 integration level); `docs/07-qa/NUT-15-test-cases.md` (date and time-zone techniques AC4-01..AC4-06 are re-used, not repeated) |
| Next step | Execution phase (after the developer's G5): automate exactly these cases, add what the code reveals, run the full regression on all three browsers (D-022), write `docs/07-qa/NUT-19-test-report.md`, raise defects |

Note: the code does not exist yet (NUT-17 and NUT-18 are not built). Names of fields, actions and files come from the Jira Dev Context; selectors and the exact `Result` shape are confirmed at execution (assumption AS-QA-01).

## 1. Approach

- **Independent oracle.** The developer's golden tests are reviewed, not trusted. QA writes its own age rule in `tests/acceptance/nut-19/age-oracle.ts`, in two forms that cross-check each other (so an error in the oracle shows up as a disagreement, not as a wrong pass): **O1** compares tuples: adult if `today.year - dob.year > 18`, or equal to 18 and `(today.month, today.day) >= (dob.month, dob.day)`, where a 29 Feb birth date is counted as `(3, 1)` when the year of the 18th birthday is not a leap year (AS-PO-02). **O2** "cutoff": adult if `dob <= cutoff(today)`, where `cutoff` is today's month and day 18 years earlier and **29 Feb becomes 28 Feb** (string comparison, no calendar arithmetic). Both agree on every case below; QA runs them against each other over about 2 million (dob, today) pairs before using them.
- **Levels:** A = Vitest acceptance (`tests/acceptance/nut-19/`; pure functions, source scans, SQL catalogue checks); I = Vitest integration against real PostgreSQL 17 using the existing harness `tests/integration/setup.ts` (one throwaway database per file, no mocks) calling `registerAction` in process; E = Playwright on `next build && next start` (`APP_ENV=ci`) with the real register form; V = variant server (second `next start` with another `TZ` or captured stdout, as `env-fail-fast.spec.ts` does); S = scratch clone of the story head under the scratchpad (mutations, failure injection, never committed on the developer's branch); AX = axe; M = QA visual and keyboard review; H = a check only Santhosh can do on the preview.
- **The clock.** Production code takes "today" from `todayInZone(now, DEFAULT_TIME_ZONE)` (Asia/Kolkata, AS-SM-03). Tests that need a chosen instant (I level) fake **only `Date`** (`vi.useFakeTimers({ toFake: ["Date"] })`): faking timers wholesale hangs the Postgres pool and Argon2. E tests cannot move the server clock, so they compute the target date with QA's oracle `new Date(Date.now() + 19_800_000)` (IST) before and after the action and repeat once if the day changed in between (IST midnight race). The browser clock and time zone are set to extremes (`Pacific/Kiritimati` +14, `Pacific/Pago_Pago` -11) to prove the browser never decides.
- **Data.** Synthetic only (D-005): `qa19_<random>` User IDs, `*@qa19.example.test` emails, generated throwaway passwords (never logged, never from `PREVIEW_DEMO_PASSWORD`, SEC-09). Birth dates are **computed from the oracle's today, never typed as years** (Testing Notes). Each E case creates its own users so cases do not depend on each other; the local database is cleaned by a QA global teardown that deletes only `qa19_` rows.
- **Priority (impact x likelihood).** P1 = AC-2 and AC-5 zero rows and no cookie, AC-3 boundaries including the IST day change and 29 Feb, AC-6 order of checks, AC-1 atomicity with failure injection, **every path that can create an account (the Better Auth HTTP endpoint, AC5-05)**, AC-7 no date of birth in logs or responses. P2 = AC-4, AC-8, AC-9. P3 = observations.
- **Browsers (D-022, D-023).** E cases run on Chromium, Firefox and WebKit. Date inputs differ per engine (segments, picker, accepted `fill` format): QA sets values with `fill("YYYY-MM-DD")` and types by keyboard in a pinned locale (`en-GB`, then `en-US`) for the keyboard cases. No `skip`, `fixme` or `test.fail`; a flake is a failure that happens twice in a row or at 10 % per attempt.
- **Known risk signals.** (1) Better Auth exposes its own sign-up endpoint (`/api/auth/*`, NUT-17), which does not pass through `registerAction`; (2) the age check, the write and the uniqueness lookup are three steps that can be reordered; (3) `new Date("YYYY-MM-DD")` is UTC midnight and shifts a day in negative-offset zones; (4) UTC date against IST date disagree for 5 h 30 min every day (18:30 to 24:00 UTC); (5) Prisma validation errors can print the query arguments, which would carry the date of birth into a log; (6) users registered by NUT-17 before this migration have no `profile` row.

## 2. Decision table (the rule every case below applies)

| Class of `dateOfBirth` (today = IST date) | Example (relative to today) | Result | Message | Stored |
|---|---|---|---|---|
| Empty, whitespace, wrong type, malformed text | `""`, `2008-1-5`, `05/01/2008`, `20080105` | refused | "Enter a valid date of birth." | nothing |
| Not a real calendar date | `2009-02-29`, `2026-04-31`, `2026-13-01` | refused | same | nothing |
| Before 1900-01-01 | `1899-12-31` | refused | same | nothing |
| After today | today + 1 day | refused | same | nothing |
| Today up to 17 years 364 days ago | today, today - 17y, today - 18y + 1 day | blocked | "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details." | nothing |
| Exactly 18 years ago today, or older, from 1900-01-01 | today - 18y, today - 18y - 1 day, `1900-01-01` | accepted | none | `app_user` + `profile` in one transaction |

## 3. Date anchors used by the A and I levels (fixed `today` passed in, no real clock)

| ID | Date of birth | `today` | Expected | Why |
|----|---------------|---------|----------|-----|
| D-01 | 2008-12-18 | 2026-12-18 | allowed | 18th birthday today (AC-3a) |
| D-02 | 2008-12-19 | 2026-12-18 | blocked | one day later (AC-3b, AC-2 example 17y 364d) |
| D-03 | 2008-12-17 | 2026-12-18 | allowed | turned 18 yesterday |
| D-04 | 2008-02-29 | 2026-02-28 | blocked | AC-3c |
| D-05 | 2008-02-29 | 2026-03-01 | allowed | AC-3d |
| D-06 | 2008-02-29 | 2026-02-27, 2026-03-02 | blocked, allowed | either side of D-04 and D-05 |
| D-07 | 2008-03-01 | 2026-02-28, 2026-03-01 | blocked, allowed | a 1 March birth date turns 18 on the same day as D-05 |
| D-08 | 2000-02-29 | 2018-02-28, 2018-03-01 | blocked, allowed | leap year divisible by 400 |
| D-09 | 2004-02-29 / 2012-02-29 | 2022-02-28 / 2030-02-28 | blocked | other leap birth years |
| D-10 | 2008-02-29 | 2028-02-29 | allowed | today is a leap day, age 20 |
| D-11 | 2010-03-01 / 2010-02-28 | 2028-02-29 | blocked / allowed | today is a leap day, 18th birthday not yet reached / reached |
| D-12 | 2010-02-28 | 2028-02-27, 2028-02-28 | blocked, allowed | 28 Feb birth date, target year is a leap year |
| D-13 | 2009-12-31, 2009-01-01 | 2027-12-31, 2027-01-01 | allowed (both on the day); the day before blocked | year ends |
| D-14 | 2009-04-30 | 2027-04-30 | allowed | month end (30 days) |
| D-15 | 1900-01-01 | any | allowed (no upper age limit in the AC) | lower bound |
| D-16 | 1899-12-31, 1900-02-29, 2100-02-29, 2009-02-29, 0000-01-01, 10000-01-01 | any | invalid | before 1900, not a date, out of range |
| D-17 | today + 1 day, today + 1 year, 9999-12-31 | any | invalid | future |
| D-18 | today | any | blocked (not invalid) | age 0 |

Instants for the clock cases (I level, `now` is faked, DOB is the **IST** 18th birthday on 18 Dec 2026):

| ID | `now` (UTC) | IST date then | DOB `2008-12-18` | DOB `2008-12-19` | What it catches |
|----|-------------|---------------|-------------------|-------------------|-----------------|
| T-01 | 2026-12-17T18:29:59.999Z | 17 Dec 23:59:59 | blocked | blocked | boundary just before IST midnight |
| T-02 | 2026-12-17T18:30:00.000Z | 18 Dec 00:00:00 | **allowed** | blocked | a UTC-date implementation says blocked here |
| T-03 | 2026-12-17T23:59:59.000Z | 18 Dec 05:29 | allowed | blocked | UTC-date bug window (18:30 to 24:00 UTC) |
| T-04 | 2026-12-18T18:29:59.999Z | 18 Dec 23:59:59 | allowed | blocked | still the birthday |
| T-05 | 2026-12-18T18:30:00.000Z | 19 Dec 00:00:00 | allowed | **allowed** | next IST day |
| T-06 | 2026-12-17T18:31:00Z with DOB = IST today | 18 Dec 00:01 | block message (age 0) | n/a | a UTC-date implementation answers "Enter a valid date" (future) |

## 4. AC-1 Adult accepted, account and `profile` in one transaction (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | **Adult path:** valid User ID, email, password and a DOB of 30 years ago: one `app_user`, one `profile` with the same `user_id`, `auth_account` with an Argon2id hash, one `auth_session`, session cookie set, user lands on `/diary` (NUT-17 AC-1) | I + E | Row counts, URL |
| AC1-02 | **Stored value equals typed value:** `profile.date_of_birth::text` equals the submitted string exactly, with the process running under `TZ=UTC`, `TZ=Pacific/Kiritimati` and `TZ=America/Los_Angeles` (child processes), and from a browser in `America/Los_Angeles` and `Pacific/Kiritimati`; the column type is `date` (no time part; a `timestamp` column would shift the birthday in a zone and is raised to the architect) | I + V | Equal strings, `information_schema` type |
| AC1-03 | **Boundary adult, end to end:** DOB = IST today minus 18 years (D-01 shape) is accepted and lands on `/diary`; DOB of 18 years ago + 1 day is blocked (AC-2) | E | URL, message |
| AC1-04 | **One transaction, proved from the database:** `app_user.xmin = profile.xmin` for the new pair (rows written in one transaction share the transaction id). Equal: pass. Different: the spike used the compensating-delete fallback; QA then requires the PR to record the choice and the tech-debt issue (Dev Context) and reports AC-1's wording "one transaction" to the product-owner as a deviation, not as a QA failure (OQ-3). If Better Auth later `UPDATE`s the `app_user` row (its `xmin` changes), QA compares `profile.xmin` with `auth_account.xmin` instead | I | Query result |
| AC1-05 | **Fault after the user row (failure injection with real SQL, not a mock):** in the per-file database add a trigger that raises on `INSERT INTO profile`; register an adult: the call returns `INTERNAL` (generic message, no SQL text, no DOB), **zero rows** in `app_user`, `profile`, `auth_account`, `auth_session`, `auth_verification`, no `Set-Cookie`; drop the trigger and the same registration then works (no half-state left that blocks the User ID or email) | I | Counts, Result |
| AC1-06 | **Fault in the other direction:** a trigger that raises on `INSERT INTO auth_account` (and one on `auth_session`) leaves no `app_user` and no `profile` row | I | Counts |
| AC1-07 | **Concurrency:** two registrations at once with the same User ID, and a double submit of the same form: exactly one `app_user` and one `profile`; the loser leaves no `profile` row and no orphan; the winner's `profile.user_id` matches its own user | I | Counts, join check |
| AC1-08 | **Invariant sweep:** after every I and E case a query proves no `app_user` created after the migration lacks a `profile` row and no `profile` row lacks an `app_user` (users that existed before the migration are excluded by `created_at`) | I | Query result |
| AC1-09 | **Mass assignment:** a crafted payload with `role: "ADMIN"`, `status`, `emailVerified: true`, `consentVersion` and any `profile` column (`height_cm`, `onboarding_completed_at`) stores none of them: role `USER`, status `ACTIVE`, `email_verified` false, those `profile` columns null | I | Stored row |
| AC1-10 | **No date of birth in the session or client payload:** the session cookie value, `/api/auth/get-session` and the RSC payload of `/diary` do not contain the DOB in any format (Restricted class, §5.2) | E | Body scan |

## 5. AC-2 Under 18 is blocked politely and nothing is stored (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | **Message and zero rows (UI):** DOB of 17 years 364 days (D-02 shape) with a fresh User ID and email: the page shows the block message **verbatim** (the text exists as a value in `en.json`, is not hard-coded in the `.tsx`, plain apostrophes and quotes, no trailing edits); row counts of `app_user`, `profile`, `auth_session`, `auth_account` (and `auth_verification`) before and after are equal; **content** of existing rows unchanged (a hash of every row, not only counts); no `Set-Cookie` on any response of the attempt; `document.cookie` has no session cookie; URL unchanged | E + I | Counts, row hash, cookie jar |
| AC2-02 | **Age sweep through the real action:** ages 0, 1, 10, 16, 17, 17 years 364 days (all blocked, nothing stored) and 18 years 0 days, 18 years 1 day, 40, 100 (accepted) | I | Table |
| AC2-03 | **Truthfulness of "We have not saved any of your details":** after the block, nothing about the attempt is in the database (full-table scan for the User ID and email text), in `localStorage`, `sessionStorage`, IndexedDB, cookies, or the URL (no query string, no hash) | E | Scan results |
| AC2-04 | **Repeat attempts:** five blocked attempts in a row, then an adult attempt with the same User ID and email succeeds (the block left no reservation of the User ID or email) | I + E | Counts |
| AC2-05 | **Response is the same whether the email exists or not (no enumeration oracle):** under-18 with an existing email, an existing User ID, both, and neither gives the identical `Result` (deep equal) and the identical visible message | I | Deep equal |
| AC2-06 | **Browser clock and time zone do not decide:** with the browser in `Pacific/Kiritimati` and `Pacific/Pago_Pago`, the boundary DOBs (18th birthday today in IST; tomorrow in IST) give the same outcome as in `Asia/Kolkata`; the date input carries no `min` or `max` computed from the browser clock (if present, the values equal what the server rendered) | E | Outcomes, attributes |
| AC2-07 | **Blur and submit agree:** if the form validates the date on blur (UX §6 "Errors beside fields appear on blur"), the blur message and the server message for the same value are the same, and a client check never lets through a value the server blocks or blocks one the server allows | E | Message pairs |

## 6. AC-3 The boundaries (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | **Golden table:** every row of section 3 (D-01 to D-18) against `isAdult` and `parseDateOfBirth` with the expected result; the four AC-3 cases (a) to (d) are D-01, D-02, D-04, D-05 and named as such in the test titles | A | Table |
| AC3-02 | **Oracle cross-check and exhaustive property:** for the anchors 2026-02-28, 2026-03-01, 2027-02-28, 2027-03-01, 2028-02-28, 2028-02-29, 2028-03-01, 2000-02-29, 2100-02-28, 2100-03-01, 2024-02-29 and for 300 pseudo-random `today` values (fixed seed) between 2026 and 2100, every DOB from 1900-01-01 to today + 2 days gives the same verdict from the developer's `isAdult` and from O1 and O2 (zero mismatches; if the run takes more than 30 s, DOBs outside +/- 3 years of the 18th birthday are sampled at month edges). Also: the verdict is monotonic (if DOB x is adult, every earlier DOB is adult) | A | Zero mismatches |
| AC3-03 | **Clock cases:** T-01 to T-06 through `registerAction` with a faked `Date` | I | Table |
| AC3-04 | **Process time zone does not matter:** D-01 to D-12 and T-02 evaluated in child processes with `TZ=UTC`, `TZ=Pacific/Kiritimati`, `TZ=America/Los_Angeles`, `TZ=Asia/Kolkata` give identical results (Linux and CI; Windows is best effort and recorded). Sentinel: `parseDateOfBirth("2008-12-18")` is never computed through `new Date("2008-12-18")` and then formatted in the local zone | A | Equal results |
| AC3-05 | **Source rules:** `src/lib/age.ts` imports nothing from `server`, `app`, `components`; no `toISOString().slice`, `getTimezoneOffset`, `toLocaleDateString()` without a zone, `Date.UTC` of a two-digit year, `getFullYear`/`getMonth`/`getDate` (local-zone getters) on a parsed date of birth; `isAdult` receives `today` as an argument (no hidden `new Date()` inside); the literal `Asia/Kolkata` still lives only in `src/config/app.ts`; per-file coverage at least 80 % | A | Scan |
| AC3-06 | **Wiring:** the action calls `todayInZone(now, DEFAULT_TIME_ZONE)` once per request on the server; a client component never calls `isAdult` with a browser date | A | Source scan |
| AC3-07 | **Boundary through the browser:** DOB = IST today - 18 years (allowed), IST today - 18 years + 1 day (blocked), IST today - 18 years - 1 day (allowed) submitted in the real form on all three engines; midnight race guard as in section 1 | E | Outcomes |
| AC3-08 | **29 Feb in the browser:** E cannot move the server date, so AC-3 (c) and (d) are proven at A and I level (D-04, D-05, D-06). E submits `2008-02-29` once; the outcome is whatever O1 predicts for the real IST date (allowed on any date after 1 March 2026), so the case proves a leap-day value passes the form, the action and the database column | E | Outcome, stored value |

## 7. AC-4 Invalid dates (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | **Equivalence and boundary table for `parseDateOfBirth` (invalid):** `""`, `" "`, `"2008-1-5"`, `"05/01/2008"`, `"2008/01/05"`, `"20080105"`, `"2008-01-05T00:00:00Z"`, `" 2008-01-05"`, `"2008-01-05 "`, `"2008-01-05\n"`, `"2008-13-01"`, `"2008-00-10"`, `"2008-02-30"`, `"2009-02-29"`, `"1900-02-29"`, `"2100-02-29"`, `"1899-12-31"`, `"0000-01-01"`, `"10000-01-01"`, `"+2008-01-05"`, full-width digits, Arabic-Indic digits, `"NaN-NaN-NaN"`, `"2008-01-05%00"`, today + 1 day, `"9999-12-31"`; non-strings: `null`, `undefined`, `0`, `20080105`, `true`, `[]`, `["1990-01-01"]`, `{}`, `new Date()`, `{ toString() { return "1990-01-01"; } }`, `"__proto__"`. Valid: `1900-01-01`, `1990-06-15`, `2000-02-29`, `2024-02-29`. All invalid ones return the one "Enter a valid date of birth." outcome; none throws; a 1 MB string answers in under 50 ms | A | Table, timing |
| AC4-02 | **In the UI:** empty (required), tomorrow in IST, 1899-12-31 each show "Enter a valid date of birth." in the field error area linked with `aria-describedby`; nothing stored; row counts unchanged. A 31 February cannot be typed in a native date input in Chromium and Firefox: that value goes through AC4-01 and AC5 | E | Message, counts |
| AC4-03 | **Valid-but-young is not "invalid":** today and yesterday show the block message, never "Enter a valid date of birth." (decision table, section 2) | E + I | Message per class |
| AC4-04 | **Message copy:** exactly "Enter a valid date of birth." (value in `en.json`); not shown when the field is valid; cleared when the user corrects the value | E | Text |

## 8. AC-5 Crafted requests (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **`registerAction` called directly** (in process, no browser) with an under-18 DOB: `{ ok: false, error: { code: "VALIDATION" } }` with the block message in `message` or in `fieldErrors.dateOfBirth` (QA accepts either place, AS-QA-02), and **zero rows** in all five auth and profile tables; no session created | I | Result, counts |
| AC5-02 | **Hostile values of `dateOfBirth` through the action:** everything in AC4-01 plus a `Date` object, a number, a BigInt, an array of two strings (adult second), an object with `valueOf`, a 10 000-character string, `null`, a missing key: always `VALIDATION`, never `INTERNAL`, never an exception, nothing written | I | Result table |
| AC5-03 | **Check and write use the same value (no time-of-check gap):** a form body with the key `dateOfBirth` twice (under-18 first, adult second and the reverse), a JSON body with duplicate keys, a field named `date_of_birth` or `profile.dateOfBirth` next to a valid `dateOfBirth`: whatever is stored (if an account is created) equals a date that passed `isAdult`, and an under-18 value is never stored | I + E | Stored value |
| AC5-04 | **Over HTTP, no UI:** read the register page, take the hidden Server Action id from the form, `POST` it with `request.post` and the same-origin `Origin` header, an under-18 DOB: response carries the block text, no `Set-Cookie`, zero rows. A request with a foreign `Origin` is refused (NUT-17 AC-9) and writes nothing | E | Response, counts |
| AC5-05 | **The other door (P1): Better Auth's own endpoint.** `POST /api/auth/sign-up/email` with a valid adult body **without** a DOB, with an under-18 DOB in extra fields, and with a valid adult DOB in an extra field. Expected (QA default, OQ-2): no `app_user` row exists afterwards without a validated adult `profile` row, i.e. the request is refused (or runs through the same check) and nothing is written for the first two. If the endpoint creates an account with no age check, that is a defect: severity Sev-2, because it defeats the legal purpose of the story (AC-5 "a crafted request that bypasses the UI") | E + I | Status, counts |
| AC5-06 | **No other creating path:** a scan of `src` and `prisma/seed` finds no other `app_user` insert (`user.create`, `createMany`, `auth.api.signUpEmail`, raw SQL) outside the register service and the seed (the seed adds an adult `profile`, AC9-07) | A | Scan list |
| AC5-07 | **Direct profile writes:** no server action or route lets a signed-in user write or change `date_of_birth` in this story (an adult changing it to under 18 later belongs to PROF-05, which must run the same rule; recorded for the S3 plan) | A | Scan |

## 9. AC-6 Order of checks (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | **Under-18 with a taken User ID and email:** the response is the block message, not "That User ID is taken. Try another." and not NUT-17's generic failure text; nothing written; the existing user's row is unchanged | I + E | Message, row hash |
| AC6-02 | **Proof that no table is touched (lock technique):** in a second connection take `LOCK TABLE app_user, profile, auth_account, auth_verification IN ACCESS EXCLUSIVE MODE`; an under-18 call (no session cookie) still answers the block message inside 3 s, which is only possible if it neither read nor wrote those tables; **sensitivity:** an adult call under the same lock does not finish in 3 s (so the technique can see a table access). The test releases the lock in `finally` | I | Race result |
| AC6-03 | **Order against other failures:** under-18 DOB combined with a weak password, a common password, a malformed email, a bad User ID: nothing is stored and the block message is shown (QA default, OQ-5: the age block takes precedence and is not hidden behind a field error); with an **invalid** DOB and other bad fields every field error is shown together | I + E | Messages |
| AC6-04 | **Invalid-date path is also before any write:** the same lock proof with DOB `2009-02-29` and with an empty DOB | I | Race result |
| AC6-05 | **Adult with a taken email or User ID still behaves as NUT-17 defines** (AC-5, AC-6 there): no regression from the new order, and no profile row for the loser | I | Message, counts |

## 10. AC-7 The date of birth is not logged, reported or echoed (NFR-04, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | **Logs, in process:** capture `console.*`, `process.stdout.write` and `process.stderr.write` while running under-18, invalid, hostile and failure-injected (AC1-05) registrations; search for the DOB in `YYYY-MM-DD`, `DD/MM/YYYY`, `D/M/YYYY`, `Mon D, YYYY`, `D Mon YYYY`, `Date.toString()` and ISO timestamp forms (the date part). Use a distinctive canary DOB (for example today - 17y - 123d) so a match is not a coincidence | I | Zero matches |
| AC7-02 | **Logs, running server:** spawn `next start` from the same build with stdout and stderr captured, run the E cases against it, search the whole output as above, also for the password and email | V | Zero matches |
| AC7-03 | **Responses:** every response of an under-18 or invalid attempt (the action reply, the RSC payload, headers, the HTML re-render when JavaScript is off) does not contain the submitted DOB in any format; the form field itself is client state (AC8-05) | E | Body and header scan |
| AC7-04 | **Error responses and prisma leakage:** the `INTERNAL` result of AC1-05 and a `PrismaClientValidationError` provoked by a crafted type contain no argument values, no SQL, no stack, no file path; the log line for it holds the request id and a code only (architecture §9.3) | I | Substring scan |
| AC7-05 | **Sentry and the logger:** `@sentry/nextjs` and `src/server/log` do not exist on `master` (they arrive with STORY-01.08, S2). Until then QA scans for any `captureException`, `Sentry.` or custom reporter in the register path; the `beforeSend` check of "no request bodies" becomes an `it.todo` that switches on when the dependency exists, and is listed as pending in the report (OQ-7) | A | Scan, todo |
| AC7-06 | **URL, referrer, history:** the DOB never appears in the URL, in `document.referrer` of the next page, in the browser history entries, or in `<title>` | E | Values |
| AC7-07 | **Traces:** the e2e config keeps `trace: "retain-on-failure"` (public artifacts); these cases use synthetic canary dates only, and QA states in the report that a failing trace shows a synthetic DOB, never a real one (SEC-09) | A | Config scan |

## 11. AC-8 Block state: accessibility and recovery (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | **Alert and focus:** the block message sits in an element with `role="alert"`; after submit `document.activeElement` is that element (it has `tabindex="-1"`) or its heading; also on the **second** identical blocked submit (focus returns although the text did not change); one alert element only | E | Role query, active element |
| AC8-02 | **Not by colour alone:** the message is text; any icon is `aria-hidden`; the DOB field has `aria-invalid="true"` and `aria-describedby` pointing at the message while blocked; message contrast at least 4.5:1 in light and dark (QA calculator, as NUT-14 `colour.ts`) | E | Attributes, ratios |
| AC8-03 | **Keyboard recovery:** from the alert, Tab reaches the DOB field in at most 3 presses, the date can be typed in the pinned locale (`en-GB` day, month, year; `en-US` month, day, year; both submit the same ISO value), Enter submits, an adult value then succeeds and lands on `/diary`; Shift+Tab from the alert leaves cleanly (no trap) | E | Key log |
| AC8-04 | **Other values kept (WCAG 3.3.7):** after the block the User ID and email inputs still hold what the user typed and the DOB field keeps its value for editing; the password field behaviour is recorded (kept or cleared) as an observation (OQ-4) | E | Values |
| AC8-05 | **Back and fix:** change the DOB to an adult value, submit: the alert disappears, the account is created, and the database holds one user with the corrected DOB and no trace of the first attempt | E + I | Counts, stored value |
| AC8-06 | **Label, hint, purpose:** visible label "Date of birth" above the input (not placeholder-only); the rule "18 or older" is visible and linked with `aria-describedby` (UX §6; QA records the exact hint text, AS-QA-03); type is a native date input; `autocomplete="bday"` is present (WCAG 1.3.5, AA; the NUT-17 list of autocomplete values does not include it: recommendation, Minor if absent); required is announced; the control is at least 44 px high below 768 and 40 px from 768 (UX §8) | E + A | Attributes, rectangles |
| AC8-07 | **axe and widths:** the Register page in the block state, the invalid-date state and the default state at 360 and 1440, light and dark: 0 serious or critical (the dark error summary contrast is the named edge case in NUT-16); no sideways scroll at 320, 360, 768, 1024, 1440; the alert text wraps at 320 without clipping (the sentence is 120 characters). These are the cases NUT-16 re-runs through the registry | E + AX | Results |
| AC8-08 | **Picker and typing both work (UX §8):** typing in the pinned locale on three engines (above); the native picker is a manual check on a phone (H-02: **Pass**, 2026-12-15) | E + H | Notes |
| AC8-09 | **No cognitive test (3.3.8):** the date field allows paste and does not use a date-of-birth "picker puzzle" (dropdown year list of 100 items is acceptable only if typing also works) | M | Note |
| AC8-10 | **JavaScript off (observation, P3):** the block message still appears when the form is posted without JavaScript, if the form supports that at all; if the form needs JavaScript to submit, QA records it as a limitation, not a defect | E | Note |

## 12. AC-9 Database (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC9-01 | **Catalogue facts from `information_schema` and `pg_constraint`:** table `profile` (snake_case, `@@map`); columns exactly those of architecture §5.1 (first and last name, `date_of_birth`, sex, country, guideline, height_cm, current_weight_kg, goal_weight_kg, goal, weekly_rate_kg, activity_level, diet_preference, allergies text[], conditions text[], units, time_zone, onboarding_step, onboarding_completed_at; extra audit columns are noted); `user_id` is the primary key and a foreign key named `fk_profile_app_user` with `ON DELETE CASCADE`; `date_of_birth` is `NOT NULL`, type `date`; every other column is nullable or has a default | A + I | Catalogue dump |
| AC9-02 | **Minimal insert proves "no breaking migration later":** `INSERT INTO profile (user_id, date_of_birth) VALUES (...)` succeeds with nothing else; without `date_of_birth` or `user_id` it fails; a second `profile` for the same user fails; a profile for a non-existent user fails | I | SQL results |
| AC9-03 | **Cascade:** deleting an `app_user` that has a `profile`, a session, an account and a verification row removes all of them (zero rows left for that id in every table); other users' rows are untouched | I | Counts |
| AC9-04 | **Migration quality:** one new folder `prisma/migrations/<ts>_profile`, timestamp after the last existing one; SQL contains only `CREATE TABLE`, `CREATE INDEX`, `CREATE TYPE` and `ADD CONSTRAINT` (no `DROP`, `RENAME`, or `ALTER ... SET NOT NULL` on an existing table: expand step, architecture §5.3); the existing drift and migration tests (data-driven) still pass without edit; `prisma migrate diff` shows no drift; the migration is not edited by hand after generation | A + I | Scan, drift test |
| AC9-05 | **Migration on a database that already has users:** apply migrations up to the last NUT-18 one, insert users through the register path, then apply `profile`: it succeeds, the old users keep working (login succeeds and `/diary` renders with no `profile` row, no 500: OQ-10), and no code reads a missing `profile` as an error | I + E | Result |
| AC9-06 | **Prisma model matches:** `prisma/schema.prisma` and the generated client expose the same fields and the relation; `npm run build` after `prisma generate` is green on a clean clone (DEF-002 rule) | S | Build output |
| AC9-07 | **Seed:** `prisma/seed/preview.ts` gives the demo accounts an adult `profile` with a **constant** date of birth (no `new Date()` or "years ago" in the file); seeded twice the row counts and values are identical; faking the date between two runs changes nothing; a user who already has a profile is not overwritten; the seed still refuses a non-allow-listed `APP_ENV` before connecting (NUT-18); `seed-scan.test.ts` stays green (synthetic data only); the demo accounts still log in | I + A | Counts, scan |
| AC9-08 | **No second access path to the DOB:** no `select` of `date_of_birth` in any query that feeds a page, route or action result in this story (it is write-only here; PROF-03 reads it in S2) | A | Scan |

## 13. Cross-cutting

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | **Full regression, three engines (D-022):** `npm test` (coverage gate), `npx prettier --check .`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e`, then `E2E_ALL_BROWSERS=true npm run test:e2e`; on an LF checkout. No new `skip`, `fixme`, `test.fail` | S + CI | Command output |
| X-02 | **Existing specs whose subject changes (reviewed, never weakened):** the NUT-17 register specs and integration tests and NUT-18 login specs now have to supply a DOB; the NUT-16 auth helper does the same. QA reviews each diff: the DOB is added, nothing is relaxed, counts are not loosened | A | Diff review |
| X-03 | **i18n (NFR-10):** both messages and the label and hint are `en.json` values; `i18next/no-literal-string` clean on `register-form.tsx`; no message text in `age.ts` | A | Lint, scan |
| X-04 | **Security headers and CSP** on the register page and the failed-action response unchanged (NUT-11 helper); zero CSP violations and console errors on the block state; a date input adds no inline style or script | E | Header dump, violation log |
| X-05 | **Layering:** `src/lib/age.ts` pure; the service in `src/server/services`; the action thin (guard, Zod, service, `Result`); `components` import no `server/*` (architecture §10) | A | Scan |
| X-06 | **Dependencies:** no new npm package for date handling (no `date-fns`, `dayjs`, `moment`, `luxon`) without architect approval (coding standards §5) | A | Lockfile diff |
| X-07 | **Time zone of the user card and Diary:** unchanged by this story (`DEFAULT_TIME_ZONE` still decides "today" for the Diary; the DOB rule uses the same value, AS-SM-03) | E | Existing NUT-15 cases |

### Exploratory charters (time-boxed)

| ID | Charter |
|----|---------|
| EXP-1 | 30 min, "Be a 17 year old": try every way to get an account (typed date, picker, different time zones, `?dob=` in the URL, browser back and forward, autofill, devtools edit of the input value, disabling the `required`, replaying the request with a changed body, the Better Auth endpoint, two tabs); watch the database after each |
| EXP-2 | 30 min, "Dates": leap-day birthdays around the real 28 Feb and 1 Mar if the calendar allows, a laptop set to another zone and locale, a date typed in the wrong order for the locale, year 0001 and 9999 in the field, pasting `2008-01-05` into a segmented control |
| EXP-3 | 20 min, "Look and words": the block state against the wireframe SCR-02, in light and dark, at 360 and 1440; read the sentence aloud (tone, no blame) |

### Checks only Santhosh can do on the preview

| ID | What he does | What he should see | AC |
|----|--------------|--------------------|----|
| H-01 | On the preview, create an account with a made-up name and a birth date that makes the person 17 | A polite message "Nutrelia is for people aged 18 and over ..." and no account; trying to log in with that name says it is not right | AC-2 |
| H-02 | On a phone, type the birth date, then use the picker | Both work; the date you choose is the date shown; an adult date creates the account | AC-1, AC-8 |
| H-03 | Create an account with a birth date exactly 18 years ago today | The account is created | AC-3 |

**H-02 status: Pass** (Santhosh, 2026-12-15). Real phone over Wi-Fi, against a local `next start` build of `master` `fa4ef99` (not the Vercel preview). Phone model and OS were not given, so they are not recorded. Reported by Santhosh, relayed by the main session. H-01 and H-03: no result relayed.

## 14. Test data and environment

Node 24; Windows 11 Git Bash locally (QA runs on an LF checkout) and `ubuntu-latest` in CI; Chromium, Firefox, WebKit; real PostgreSQL 17 (`nutrelia-db` locally, service container in CI; the harness refuses any non-local host); `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`. No hosted environment is touched. The faked-`Date` I cases need Argon2 and `@node-rs/argon2` from NUT-17; until then the clock cases call `isAdult` and the age service directly.

## 15. Planned automation map (execution phase)

Vitest `tests/acceptance/nut-19/`:

| File | Cases |
|------|-------|
| `age-oracle.ts` | fixture (O1, O2), not a test |
| `ac3-age-rules.test.ts` | AC3-01, AC3-02, AC3-04 (child processes), AC3-05, AC4-01 |
| `ac9-catalogue.test.ts` | AC9-01, AC9-02, AC9-03, AC9-04 (uses the integration harness) |
| `source-scans.test.ts` | AC3-06, AC5-06, AC5-07, AC7-05, AC7-07, AC9-07 (seed source), AC9-08, X-03, X-05, X-06 |

Vitest integration `tests/integration/qa-nut-19-*.test.ts` (QA files, separate from the developer's `age-gate.test.ts`):

| File | Cases |
|------|-------|
| `qa-nut-19-register.test.ts` | AC1-01, AC1-02, AC1-04 to AC1-09, AC2-02, AC2-04, AC2-05, AC3-03, AC5-01 to AC5-03, AC6-01 to AC6-05, AC8-05 |
| `qa-nut-19-logs.test.ts` | AC7-01, AC7-04 |
| `qa-nut-19-migration.test.ts` | AC9-05, AC9-07 |

Playwright `e2e/nut-19-qa-*.spec.ts` (Chromium in PRs; three engines with `E2E_ALL_BROWSERS=true`):

| File | Cases |
|------|-------|
| `nut-19-qa-age-gate.spec.ts` | AC1-01, AC1-03, AC1-10, AC2-01, AC2-03, AC2-06, AC2-07, AC3-07, AC3-08, AC4-02 to AC4-04, AC5-04, AC5-05, AC6-01, AC7-06 |
| `nut-19-qa-block-a11y.spec.ts` | AC8-01 to AC8-09, AC4-02 (axe part), X-04 |
| `nut-19-qa-server-logs.spec.ts` | AC7-02, AC7-03 (variant server with captured output) |

Phase 2 only: scratch-clone cases (AC1-04 fallback branch, AC9-06 clean-clone build), X-01, X-02 (diff review), EXP-1 to EXP-3, H-01 to H-03.

## 16. Evidence expected in the test report

AC matrix (AC ID, case IDs, Pass/Fail, evidence); the three-engine run table with commands and counts; the date table D-01 to D-18 and the clock table T-01 to T-06 with actual results; oracle cross-check count (O1 against O2); row-count and row-hash dumps for the zero-write cases; the lock-technique result with its sensitivity run; the catalogue dump of `profile`; the `xmin` result and which spike branch the developer took; captured server log search results (no match, with the canary DOB shown as a synthetic value); axe results for the three Register states in both themes; the diff review of changed NUT-17, NUT-18 and NUT-16 tests; defects (Jira Bug plus GitHub issue); the Santhosh checks with "run by Santhosh / not run".

## 17. Open questions and assumptions

### 17.1 Open (non-blocking; QA proceeds with the stated default)

| # | To | Item and QA default |
|---|----|---------------------|
| OQ-1 | product-owner | **AC-3 last clause cannot happen.** "A 29 Feb birth date in a leap year turning 18 on 29 Feb is allowed on that day": a person born on 29 Feb Y (Y a leap year) turns 18 in Y + 18, and Y + 18 is never a leap year (it is Y + 2 modulo 4), so this day does not exist. QA default: it is covered by D-10 and D-11 (today is a leap day) and by the O1 and O2 property. Please confirm or reword |
| OQ-2 | product-owner, architect | **Does AC-5 cover Better Auth's own `/api/auth/sign-up/email`?** It bypasses `registerAction`. QA default: yes (AC5-05, Sev-2 if it creates an account without the age check). Possible fixes are the architect's call (a `databaseHooks.user.create.before` check, or no public sign-up route). Needed before the developer builds the spike |
| OQ-3 | product-owner | **AC-1 says "one transaction", the Dev Context allows a compensating delete.** QA default: with the fallback, AC1-04 reports a deviation for the PO to accept or reject; AC1-05 to AC1-08 still must pass (no orphan, no half-state) |
| OQ-4 | product-owner, ux-expert | **AC-7 "not echoed in any response" and AC-8 "other values kept".** QA default: kept values live in client state only (the server never returns the DOB); the DOB field keeps its typed value for editing; password handling is an observation |
| OQ-5 | product-owner | **Precedence** when an under-18 DOB comes with other invalid fields. QA default: the block message is shown (and nothing stored); with an invalid DOB all field errors show together |
| OQ-6 | ux-expert | **Hint text and input purpose.** UX §6 gives the validation rule "18 or older"; QA treats it as the visible hint. `autocomplete="bday"` is recommended (WCAG 1.3.5) and is not in NUT-17's autocomplete list |
| OQ-7 | solution-architect | **AC-7 names Sentry.** Sentry arrives with STORY-01.08 (S2). QA default: the Sentry half is a dormant check (`it.todo`) in this story and is carried into STORY-01.08's plan |
| OQ-8 | developer | **Where the block message lives** (form-level alert or field error) and the `Result` shape: QA accepts either place and asserts the exact text |
| OQ-9 | product-owner | **No upper age limit** and 1900-01-01 as the lower bound: a 126-year-old date is accepted. QA default: as written in AC-4 |
| OQ-10 | scrum-master, architect | **Users created by NUT-17 and NUT-18 before this migration have no `profile` row** (preview database, demo accounts before the seed update). QA default: acceptable (synthetic data), login and the Diary must not need a profile; S3 PROF-03 must handle a missing row |

### 17.2 Assumptions (labelled, not inventions)

| # | Assumption |
|---|-----------|
| AS-QA-01 | `isAdult(dateOfBirth, today)` and `parseDateOfBirth` take and return `YYYY-MM-DD` strings (as `todayInZone` does); if they use another type, the tables are adapted, not the cases |
| AS-QA-02 | `registerAction` returns the architecture `Result`; the block message is in `error.message` or `error.fieldErrors` |
| AS-QA-03 | The visible hint of the date field is "18 or older" or a close variant; the fixture changes with the UX wording |
| AS-QA-04 | The server date is the IST date from `todayInZone` (AS-SM-03, AS-PO-02); legal review before any public launch is outside QA |
| AS-QA-05 | The register page is `/register` and its fields are labelled "User ID", "Email", "Date of birth", "Password" (UX SCR-02); the disclaimer and consent checkbox are absent until S2 |
