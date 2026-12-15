# Test Cases: NUT-97 / STORY-02.05 Login lockout and sign-up throttle (AUTH-06, NUT-17 SEC-01)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-15, design only: no code, no builds, no servers were run for this document) |
| Story | NUT-97, 20 ACs (AC-1..AC-20, cap granted by master at G4, D-039 (1)), Sprint 2 lane A, 8 points, Jira status Ready For Dev, sub-tasks NUT-122..NUT-130 (T1..T9). Developer branch `feat/NUT-97-login-lockout-signup-throttle`; this branch (`qa/NUT-97-test-design`) holds documents only |
| Sources read | Jira NUT-97 as updated 2026-12-15 11:58 (ACs with the PO C63 text, Dev Context, orchestrator brief); architecture v1.0.14 at `cb04022` (section 5.3, 6 "Setting the optional fields" and "Rate limits", 8 rule 3 and rule 4, "Login throttle order", "Sign-up throttle", 16 incl. OQ-ARCH-15); ux-spec 0.9.4 section 4.7.2 and 4.7.3; `docs/07-qa/test-plan.md` v0.3; repo at `ae95a6a` (`src/actions/auth.ts`, `src/server/services/login-service.ts`, `src/lib/result.ts`, `src/server/log/log-event.ts`, `src/server/config/env-schema.ts`, the NUT-17/NUT-18 test harnesses) |
| Depends on | NUT-17, NUT-18 (Done). Gate conditions that affect testing: **NUT-149 (C41, UTC sessions) on `master` before T6 can run and before the story gate**; PR #95 (C54 (a)) merged into the developer's branch before T3; `RATE_LIMIT_HMAC_SECRET` present in Preview (C67, Santhosh) |
| Out of scope for this story's tests | OQ-ARCH-15 (section 9), the "Reset my password" button (STORY-02.04 / NUT-118), the NUT-98 preview address check (NUT-98), the C41 migration and its guard (NUT-149), hosted-preview behaviour (section 8, Santhosh only) |

Levels: **U** unit (Vitest, no database), **I** integration (Vitest on a real, migrated PostgreSQL 17 database through the NUT-18 harness `tests/integration/auth-harness.ts`; no database mocks), **A** acceptance/source scan (Vitest, `tests/acceptance/nut-97/`), **E** end to end (Playwright). Engines: **C** Chromium only (header, request and database-state specs, architecture 9.2 tactic 2, with `test.skip(({ browserName }) => browserName !== "chromium")`), **3** Chromium + Firefox + WebKit (locked and refused rendering, focus, axe). Priority: **P1** security or AC-defining, **P2** important, **P3** informative.

## 0. Risk signals up front (what I expect to fail first)

| # | Signal | Why | Where tested |
|---|--------|-----|--------------|
| R1 | **Existing e2e and integration specs will trip the new limits.** The NUT-17/18/16 specs submit wrong credentials and duplicate registrations repeatedly with the same identifiers (`qa16_nobody_here`, the demo accounts, `nut-18-qa-shell` runs wrong credentials at several widths x 2 colour schemes x 3 engines; `auth-login.test.ts` loops 20 wrong logins on one account for its timing median). `ACCOUNT`/`EMAIL`/`USERNAME` keys apply on `ci` and `local` too (AC-12, AC-13), so the 6th attempt on a shared identifier inside 15/60 minutes is refused and the old spec fails for a reason that has nothing to do with its AC | the developer must give every such spec a unique identifier or clear/age the rows; QA will not weaken any of them | X-07 |
| R2 | The counting rule is not spelled out: do successful attempts count, does a success reset anything? Two readings give different 6th-attempt results (section 2, QA-OQ-1) | AC-1, AC-6 | AC1-02, AC6-03, AC6-07 |
| R3 | Zero Argon2id on every refused path, for known and unknown identifiers, including the malformed-identifier branch of `login-service.ts` that today runs its own `hashPassword` | rule 4 amended in v1.0.14 | AC5-03 |
| R4 | `retryAfter` computed from rows (the original A-ARCH-13 defect) instead of the fixed constant, which would reveal which key tripped | AC-8, AC-9..AC-12, AC-18 (d) | AC8-01/02, AC12-01, X-02 |
| R5 | Key collisions across key spaces: an **unknown identifier whose text equals a real account id** must not feed that account's `ACCOUNT` key; `LOGIN` rows must not count for `SIGNUP` and the reverse | AC-3, AC-4, "generic in action" | AC3-07, X-06 |
| R6 | Race: counts under-reported when requests run in parallel (insert-then-count must over-count, never under-count); the `GLOBAL` key counts only successes, which makes "insert-then-count" ambiguous (QA-OQ-2) | AC-5, AC-14, AC-12 | X-01 |
| R7 | Throttle storage failure silently turns the throttle off (fail open) | not specified (QA-OQ-4) | X-04 |
| R8 | Timestamps: DB `now()` default versus a JS `Date` cutoff only agree because sessions are UTC (C41) | AC-17 | AC17-04, X-00 |
| R9 | A success flag written by key instead of by row id flags other people's rows | AC-5 ("set `success` after the outcome") | AC5-07 |
| R10 | PII in `auth_attempt` or logs: raw IP, email, User ID, account id, or an unkeyed hash | AC-8, AC-15, AC-17, NFR-04 | AC17-05, AC8-04 |

## 1. Approach

- **Techniques:** equivalence partitioning and boundary values on the counters (N-1, N, N+1) and windows (899/900/901 s, 3599/3600/3601 s, 24 h); decision tables (key x answer, APP_ENV x key set, header form x key); state transitions (open, counting, locked, window slid); error guessing (aliases, case, Unicode, header junk, DB failure, concurrency); structural equivalence for timing (same ordered statement kinds) instead of wall-clock asserts.
- **Time is moved, never slept.** Rows are aged with the Prisma query builder (`updateMany` on `attemptedAt`), the helper's injectable `now` is used where the unit under test takes one, and Playwright's `page.clock` moves browser time. No `waitForTimeout`, no `sleep`.
- **Argon2 counter:** the NUT-18 pattern, a call-through `vi.mock("@node-rs/argon2")` that counts `hash` and `verify` one level below `src/server/auth/argon2.ts` (`tests/acceptance/nut-18/ac1-ac6-login-logout.test.ts`). A refusal must show 0 `hash` and 0 `verify`.
- **Statement recorder (new, QA helper):** records every SQL statement the services send, classified as `INSERT|SELECT|UPDATE|DELETE|BEGIN|COMMIT` + table, in one monotonic sequence together with the Argon2 counter, the common-password loader and Better Auth calls. Preferred seam: a spy on the `pg` pool/client `query` method under `@prisma/adapter-pg`; fallback: Prisma query events on a client the harness builds. Used for order (AC-5, AC-14), autocommit (no `BEGIN` before a throttle insert) and "same timing class" (X-02).
- **Own oracle.** `tests/support/rate-limit-oracle.ts` (QA, imports nothing from `src/server/rate-limit/`): HMAC-SHA256 recompute when the Dev Record states the exact input and encoding (QA-OQ-3), IPv6 /64 membership through `node:net` `BlockList`, a seeded generator for junk headers. So a wrong helper cannot make both sides agree.
- **Real database, real services, real Argon2id** (the NUT-18 harness). Synthetic data only (D-005): documentation IP ranges, `example.test`/`example.com`, the harness password constant.
- **Dev tests are not rewritten.** The developer owns unit tests next to the code (`src/server/rate-limit/*.test.ts`, `result.test.ts`, `env.test.ts`, `src/actions/auth.test.ts`) and `tests/integration/rate-limit.test.ts` (T6). QA adds independent acceptance and integration files (section 7) that cover the same ACs from the outside, plus the cross-cutting checks the developer's list does not carry.

## 2. Open questions and assumptions (raised, QA proceeds with the default)

| ID | Question | Owner / needed by | Default QA uses |
|----|----------|-------------------|-----------------|
| QA-OQ-1 | **What counts toward the limit.** AUTH-06 says "5 failures". Insert-then-count counts rows. Are the counted rows (a) rows whose `success` is not true, including the in-flight row, or (b) every attempt row? Does a successful log-in reset or remove rows (account key, IP key)? AC-6 only says "a successful log-in below the limit does not lock the user" | product-owner with architect, before T6 | **A-1 = (a), no reset.** Locked when the count of non-success rows in the window, including the attempt being decided, is greater than 5. A success is never counted and never clears anything. If the developer implements (b), ten correct log-ins in a row would lock a person: Sev-2. If the developer resets the `IP` key on success, an attacker with one account of their own could interleave a success to brute-force others without limit: Sev-2 (security). A reset of the `ACCOUNT` key only is recorded and sent to product-owner as a Sev-3 behaviour not in the ACs |
| QA-OQ-2 | `GLOBAL` counts **successful** sign-ups only (30 per 24 h). A success is known only after the hash. How is that race-safe, and is "never under-count" still true? | architect / developer, in the Dev Record | Strict: never more than 30 sign-ups succeed in a 24 h window, even with parallel submits (X-01). If the design allows a bounded overshoot, the case turns into a recorded measurement and goes to the architect |
| QA-OQ-3 | Exact HMAC input and output encoding per key type (domain separation prefix, hex or base64) | developer, Dev Record | Property tests only (deterministic, keyed, key-type separated, fixed length); exact recompute only if stated |
| QA-OQ-4 | What happens when the `auth_attempt` insert or count fails (table missing, permission, timeout)? | architect | **Fail closed:** generic `INTERNAL`, 0 Argon2id, no session, no user row. Fail open is a Sev-2 (the control silently off) |
| QA-OQ-5 | In the locked state UX 4.7.2 says "password input and Log in button disabled"; the Jira UX line says "inputs and button disabled". Is the User ID field disabled too? | ux-expert | Assert what AC-1 says (password input and button disabled); **record** the User ID field state, no pass/fail on it |
| QA-OQ-6 | Is a row exactly 900 s (3600 s) old inside or outside the window? | developer | Record only; 899 s must be inside and 901 s outside. A mismatch at exactly 900 is a Sev-4 note |
| QA-OQ-7 | Attempts refused before the throttle (over-length identifier or password, empty fields): counted or not? #74 list-size decision stays in the Dev Record | developer | **Not counted, not hashed**, and the HMAC never receives an input longer than `IDENTIFIER_MAX_LENGTH` |
| QA-OQ-8 | "429 semantics" and the `Retry-After` header: only the typed code (`RATE_LIMITED` -> 429 in `errors.ts`) and the result's `retryAfter`, or a real HTTP header? Server Actions cannot set a status | product-owner | Code mapping only; no HTTP header asserted. The ux-spec phrase "result and header" is noted for NUT-98/02.04 |
| QA-OQ-9 | Is "`retryAfter` set only with `RATE_LIMITED`" enforced by the type or only by convention? | developer | Convention: asserted on every result the actions can return (AC18-18) |

Assumptions: **A-2** the decision (allow/refuse) is taken after both attempt rows are written and the account read has run (architecture 8). **A-3** QA test helpers may delete or age `auth_attempt` rows through their own Prisma client (tests only). **A-4** `ci` e2e requests carry no `x-forwarded-for` unless the spec sets one. **A-5** hosted preview is never touched by agents.

## 3. Test data (placeholders only)

| Item | Value |
|------|-------|
| Accounts | `qa97_alice` (display `Qa97_Alice`), `qa97.alice@example.test`; `qa97_bob`, `qa97.bob@example.test`; `qa97_victim`, `qa97.victim@example.test`. Password: the harness constant `PASSWORD` (synthetic); wrong password `Wrong-Pass-97-not-real` |
| Unknown identifiers | well-formed User ID `qa97_ghost`; email form `qa97.ghost@example.test`; schema-valid but malformed `qa97 ghost!` (space and `!`); an unknown identifier equal to the victim's internal account id (read from the row in the test) |
| Sign-up identities | `qa97_u01`..`qa97_u40` with `qa97.u01@example.test`..; shared-key sets reuse one email or one User ID with the others varied; adult date of birth from `tests/support/adult-registration.ts`; synthetic passwords generated per test, never real |
| IPv4 / IPv6 | documentation ranges only: `203.0.113.0/24`, `198.51.100.0/24`, `192.0.2.0/24`, `2001:db8::/32`. Leak markers: IPv4 `203.0.113.97`, IPv6 `2001:db8:97:1::97`, identifier `qa97_leakmarker`, email `qa97.leak@example.test` |
| Secrets | `RATE_LIMIT_HMAC_SECRET` for tests = the developer's labelled constant in `tests/support/` (not a secret), **different** from `TEST_AUTH_SECRET`; QA adds a second constant `QA_OTHER_HMAC_SECRET` (32+ characters, labelled non-secret) to prove keys change with the secret. Env-schema cases use generated strings of exact length, never real values |
| Time | a fixed `NOW` per test; rows aged relative to it. Three base offsets (0, 7 and 14 minutes into a quarter hour) for the sliding-window cases so a fixed-bucket implementation cannot pass by luck |
| State between tests | each test file owns a migrated throwaway database; `beforeEach` empties `auth_attempt` with the test client. Rows of one test never reach another |

## 4. Preconditions and readiness gates (when each group can run)

| ID | Check | Needs |
|----|-------|-------|
| X-00 | `SHOW TIME ZONE` through `getDb()` is `UTC`; the DB default `attempted_at` and `new Date()` of the test process agree within 5 s (catches the C41 drift whatever its mechanism). Report **BLOCKED** (not fail) for AC-17 and T6-type cases if NUT-149 is not on the branch | NUT-149 |
| X-00b | `origin/master` of the branch contains PR #95 (the `tests/config/age-gate-redaction.test.ts` pin edit) before the `key_type` pin change; the pin is extended, never loosened | PR #95 |
| X-00c | Unit-level groups (AC13, AC18 b/c/d, AC8-05/06) can run as soon as T2/T3 land; I-level groups need T1 (migration) + T3..T5; E groups need T7 | T1..T7 |

## 5. Test conditions per AC

### A. Login throttle

#### AC-1 Lock per account, locked state (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC1-01 | Account `qa97_alice` has 5 wrong-password log-ins in 15 min; the **6th with the correct password** returns `RATE_LIMITED`, `retryAfter` exactly 900 (a number), the en.json lock message, no `fieldErrors`; **no `auth_session` row**, no session cookie in the jar; the 6th makes **0** Argon2 `hash` and 0 `verify` calls; attempts 1..5 made exactly 1 operation each (the NUT-18 one-operation rule stays) | I | node | Result, counts, rows |
| AC1-02 | Boundary table (A-1): `F x4, correct` -> the correct one succeeds; `F x5, correct` -> refused; `F x4, S, F` -> the 6th attempt is verified (4 failures + itself = 5, not over); `F x5, wrong` -> the 6th refused; `F x4, S, F, F` -> refused. Attempt 5 (still verified) returns the ordinary invalid-credentials result, never `RATE_LIMITED` | I | node | Table of outcomes |
| AC1-03 | `retryAfter` is the number `900` for ACCOUNT, IP and unknown-identifier refusals (typeof number, integer, equals the exported constant and the literal) | U + I | node | Assertion |
| AC1-04 | An already open session of the locked account keeps working (the lock only refuses new attempts); records the behaviour, no session is revoked or created by the lock | I | node | Session rows |
| AC1-05 | **UI locked state:** after the 6th submit the SCR-04 Alert has `role="alert"` and exactly "Too many tries. For your safety, log in is paused for 15 minutes." (compared with `en.json`, not a copy); the password input and the Log in button are disabled; there is no countdown (page clock moved +20 min: text unchanged, controls still disabled, no timer-driven change); exactly one `role="alert"` element | E | 3, widths 360, 768, 1024, 1440 + 320 | Text, attributes |
| AC1-06 | **No reset control:** no element named "Reset my password" and no link to `/forgot-password` anywhere in the locked state or on the page. The test carries a comment that STORY-02.04 (NUT-118) inverts it | E | 3 | Locator count 0 |
| AC1-07 | **Focus is kept:** after the lock, `document.activeElement` is neither `body` nor `html`; it is the Alert (tabindex -1) or the retained control (aria-disabled), inside the form region (ux-spec 4.5 R-2). Engines differ on a focused element that becomes `disabled`, so this runs on all three | E | 3 | Active element |
| AC1-08 | Reload of the page: the form is enabled again (the lock is not stored in the browser: no cookie, `localStorage` or `sessionStorage` entry added by the throttle; cookie inventory unchanged from NUT-18); the first submit is refused again at once | E | C | Storage dump |
| AC1-09 | Double click and Enter twice on a locked submit: one request, one Alert, no error flash | E | C | Request count |
| AC1-10 | `auth-outcome.ts` mapping (render helper `tests/support/render.tsx`): `RATE_LIMITED` -> locked state; invalid credentials -> inline error and password cleared; `INTERNAL` -> generic; any other code -> the 4.4 500 text, never JSON or a code | U | node | Component assertions |

#### AC-2 Lock per IP (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC2-01 | 5 failures from IP `203.0.113.10` against a **mix** (known User ID, known email, unknown User ID, unknown email, malformed) then the 6th from that IP for `qa97_bob` with the correct password: refused, `retryAfter` 900, the result deep-equals the AC1-01 result, 0 Argon2 | I | node | `toEqual` |
| AC2-02 | Boundary: the 5th failure is verified, the 6th refused, whichever identifiers were used; the same 6th from `203.0.113.11` is not refused | I | node | Table |
| AC2-03 | The ACCOUNT key works across IPs: 3 failures for alice from IP-A + 3 from IP-B -> the 6th (from IP-B, correct password) is refused by the ACCOUNT key although each IP count is 3 | I | node | Outcome |
| AC2-04 | On `ci`/`local` without a header there is **no IP key**: no `IP` row is written; 6 failures against 6 different identifiers are never refused; 6 against one identifier are (ACCOUNT) | I | node | Rows by `key_type` |
| AC2-05 | E2E: the IP limit with the spec's own header (`context.setExtraHTTPHeaders({"x-forwarded-for": "203.0.113.20"})`): 5 failures over different identifiers, the 6th shows the locked state; a context with another header is unaffected | E | C | UI |

#### AC-3 One ACCOUNT key per account (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC3-01 | Variants `qa97_alice`, `QA97_ALICE`, `Qa97_Alice`, ` qa97_alice ` (padded), `qa97.alice@example.test`, `QA97.ALICE@EXAMPLE.TEST` produce **one** distinct `ACCOUNT` `key_hash` in `auth_attempt` (select distinct); alice and bob produce two different ones | I | node | Distinct count |
| AC3-02 | Allowance cannot be multiplied: 2 failures by User ID, 1 by upper case, 2 by email (5 in total) -> the 6th by any variant (User ID, other case, email) is refused | I | node | Outcome |
| AC3-03 | The lookup is **one** indexed read of `app_user` per attempt, for known and unknown identifiers (statement recorder: exactly one `SELECT app_user`), with 0 Argon2 calls before it and none caused by it | I | node | Recorder |
| AC3-04 | Lookup uses the unique indexes: with 10 000 synthetic `app_user` rows the read plan is an Index Scan on `uq_app_user_username` / `uq_app_user_email`, not a Seq Scan (informative, P3) | I | node | `EXPLAIN` |
| AC3-05 | Case folding is locale independent: in a child process with `LC_ALL=tr_TR.UTF-8` and `LANG=tr_TR`, `QA97_ISTANBUL` normalises to `qa97_istanbul` (no dotless i); `toLocaleLowerCase` does not appear in `src/server/rate-limit/` or the login service (scan) | I + A | node | Child output, scan |
| AC3-06 | Non-ASCII input (`QA97_İSTANBUL`, full-width letters) is treated as an unknown identifier on its own normalised key, never merged with a real account | I | node | Rows |
| AC3-07 | **Key-space collision (P1):** an unknown identifier whose text equals the victim's internal account id, sent 5 times, does **not** increment the victim's `ACCOUNT` key; the victim then logs in with the correct password and succeeds. (Domain separation between "account id" and "normalised identifier" inputs) | I | node | Outcome, rows |
| AC3-08 | Registering `qa97_ghost` after it was locked as unknown gives a fresh account key (account id): the new owner can log in at once; nothing is inherited | I | node | Outcome |

#### AC-4 Unknown identifier is indistinguishable (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC4-01 | For each of `qa97_ghost`, `qa97.ghost@example.test`, `qa97 ghost!`: 5 failures, then the 6th is `RATE_LIMITED` with `retryAfter` 900, deep-equal to the real-account refusal (AC1-01) and to the IP refusal (AC2-01) | I | node | `toEqual` |
| AC4-02 | Attempts 1..5 on an unknown identifier return exactly the result a known account with a wrong password returns (unchanged NUT-18 AC-3 parity), same fields, same text | I | node | `toEqual` |
| AC4-03 | **Structural timing class:** the ordered statement kinds of an attempt are equal for known and unknown identifiers, below the limit and when refused: insert IP row, count, one read of `app_user`, insert ACCOUNT row, count, then (allowed only) Argon2 and the success update. Allowed unknown: 1 Argon2 operation; refused: 0 | I | node | Recorder diff |
| AC4-04 | Unknown identifier is keyed on its trimmed, lower-cased form: `Qa97_Ghost`, `qa97_ghost`, `  QA97_GHOST ` share one key (one distinct hash); a different spelling does not | I | node | Distinct count |
| AC4-05 | Wall clock is **recorded, not asserted** (medians of 20 runs, locked known vs locked unknown, and allowed known-wrong vs unknown); a ratio above 1.5 is a Sev-4 note to reviewer-security, as in NUT-18 AC3-03 | I | node | Numbers in the report |

#### AC-5 Order and zero Argon2 on refusal (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC5-01 | Sequence for an allowed wrong-password attempt: `INSERT auth_attempt (IP)` < `SELECT app_user` < `INSERT auth_attempt (ACCOUNT)` < first Argon2 call < `UPDATE auth_attempt` (success flags). Both inserts precede verification. Count statements for each key run after its insert | I | node | Sequence log |
| AC5-02 | Insert-then-count and autocommit: the first `auth_attempt` statement of a request is an INSERT (never a count first); the throttle inserts are **not** inside `BEGIN`..`COMMIT` (the recorder shows no transaction around them); the count after an insert includes the new row (a fresh key counts 1) | I | node | Recorder |
| AC5-03 | **0 Argon2 on refusal**, for each trip: ACCOUNT known, ACCOUNT unknown (3 forms), IP, both at once. `hash` = 0 and `verify` = 0 on `@node-rs/argon2`, 0 calls into `getAuth().api.signIn*`, 0 `auth_session` rows, 0 `Set-Cookie` | I | node | Counters |
| AC5-04 | Every allowed outcome still makes exactly 1 operation (known wrong, known correct, unknown, malformed identifier): the existing NUT-18 tests are re-run unchanged and must stay green | I | node | Suite result |
| AC5-05 | Both rows are written before verification even when verification throws (Better Auth mocked to throw): the IP and ACCOUNT rows exist, `success` is not true, the result is the generic `INTERNAL` | I | node | Rows |
| AC5-06 | A refusal by the IP key takes the same three steps as every other attempt (one statement shape for IP-trip, ACCOUNT-trip, below limit): the architecture's stated reason (one timing class, AC-4/AC-8). **This pins the architecture default; it flips with the OQ-ARCH-15 decision in a later story and is not a defect now** | I | node | Recorder diff |
| AC5-07 | `success` lifecycle: correct log-in -> the attempt's own two rows `success = true`; wrong -> not true. The update targets the **row ids it inserted**: a correct and a wrong log-in of the same account run in parallel leave exactly one success row per key type (the wrong attempt's row is not flipped) | I | node | Rows |
| AC5-08 | Inputs refused before the throttle (empty ID, empty password, whitespace-only ID, ID over `IDENTIFIER_MAX_LENGTH`, password over `LOGIN_PASSWORD_MAX_LENGTH`) write **0** rows and make 0 Argon2 calls; 50 of them in a row do not lock anyone. A spy on the key derivation proves it never receives a string longer than `IDENTIFIER_MAX_LENGTH` (feed a 1 MB identifier) (#74, QA-OQ-7) | I | node | Rows, spy |

#### AC-6 Window slides (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC6-01 | After a lock, age **all** the key's rows to 899 s: still refused; to 901 s: the correct password logs in and a session is created. 900 s recorded (QA-OQ-6) | I | node | Outcome |
| AC6-02 | **Sliding, not bucketed:** failures aged 16, 8, 6, 4, 2 min -> the oldest is out, 4 in window: the next attempt (4 + itself = 5) is verified; the one after is refused. Repeat from the three base offsets. A fixed 15-minute bucket implementation fails at least one offset | I | node | Table |
| AC6-03 | **Successes do not lock (A-1):** 10 correct log-ins in a row from one account and one IP all succeed; `F x4, S x3, F` -> verified; no row of a success is ever counted | I | node | Outcome |
| AC6-04 | Counting is by window, not by purge: rows aged 16..23 h are still in the table (not purged) and not counted | I | node | Count |
| AC6-05 | `now` injection: the helper called with a `now` in the future treats rows as aged; no `Date.now()` read inside the counting path (spy) | U | node | Assertion |
| AC6-06 | UI after the window slid (rows aged through `e2e/support/auth-attempts.ts`): the next submit logs in; no stale locked state; no sleep | E | C | UI |
| AC6-07 | **Hammering keeps the lock:** refused attempts also write rows (needed for AC-5 order); 6 attempts spread inside one window keep the lock alive after the first five have aged out. Recorded for the report (it is the sliding behaviour of the design; product-owner informed), not asserted as pass/fail beyond "refused attempts write rows" | I | node | Rows |

#### AC-7 Isolation (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC7-01 | 2 x 2 matrix. alice locked from IP-A: bob from IP-B succeeds; bob from IP-A is refused (IP key); alice from IP-B is refused (ACCOUNT key); bob from IP-B still succeeds afterwards. Then lock IP-A only by failures spread over unknown identifiers: alice from IP-B succeeds | I | node | Matrix |
| AC7-02 | A login lock never affects sign-up and a sign-up lock never affects login for the same IP (the `action` column separates them): 5 login failures from IP-A, then 10 sign-ups from IP-A succeed; 10 sign-ups then 5 log-ins succeed | I | node | Outcome |
| AC7-03 | E2E: user A locked in one browser context, user B logs in from a context with another `x-forwarded-for` and succeeds | E | C | UI |

#### AC-8 Same answer, one log event (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC8-01 | **Answer matrix:** the refusal from ACCOUNT (known), ACCOUNT (unknown, 3 forms), IP, and both at once is `{ ok: false, error: { code: "RATE_LIMITED", message: <en.json>, retryAfter: 900 } }`; `toEqual` and equal JSON strings across all of them; own keys are exactly `code`, `message`, `retryAfter` (no `fieldErrors`, `reason`, `requestId`). The test names the exact `retryAfter` per key | I | node | Matrix |
| AC8-02 | `retryAfter` does not depend on rows: ACCOUNT rows aged 14 min 59 s versus just now, IP rows likewise, give 900 each time | I | node | Values |
| AC8-03 | One `auth.login.throttled` event per refused attempt (captured from the logger sink and console), fields = `key_type` plus the logger's fixed base fields only; `key_type` in `ACCOUNT, IP`; ACCOUNT trip -> `ACCOUNT` (known and unknown), IP trip -> `IP`; when both trip the value is recorded. No `auth.login.succeeded`; whether `auth.login.failed` is also written is recorded | I | node | Log capture |
| AC8-04 | Privacy of that event and of every other line the request prints: the marker IP, its IPv6 expansions, identifier, email, account id, the HMAC hex and the password never appear in stdout, stderr, thrown errors or the Result | I | node | Marker scan |
| AC8-05 | `LogFields` pin: `key_type` is added as the union `"ACCOUNT" \| "EMAIL" \| "USERNAME" \| "IP" \| "GLOBAL"` (a type test with `@ts-expect-error` for `key_type: "x"`); the changed `tests/config/age-gate-redaction.test.ts` expects exactly `["code", "key_type", "reason", "status"]`; the diff of that file only adds the new name (reviewed in the PR diff, never loosened) | A | node | Test + diff |
| AC8-06 | No Sentry or `console.*` call in `src/server/rate-limit/` and the throttle path of the actions (extends the existing source scan); a refusal is expected traffic, not an exception | A | node | Scan |

### B. Sign-up throttle

#### AC-9 IP key (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC9-01 | 10 valid sign-ups from IP-A (`qa97_u01`..`u10`, distinct emails) succeed; the 11th valid one returns `RATE_LIMITED`, `retryAfter` exactly 3600, **no `app_user` row** for its User ID or email, `hash` = 0 and `verify` = 0 for it, no session, no cookie | I | node | Result, rows, counters |
| AC9-02 | Counted whether or not they succeed: 4 successes + 3 taken User ID + 3 common-password results = 10, the 11th is refused (a good password and a free name) | I | node | Outcome |
| AC9-03 | **Not counted:** 30 submissions that fail Zod (bad email format, short password, illegal User ID character), 5 under-18 blocks, 5 future dates produce **no** rows and no refusal; then 10 valid sign-ups all succeed | I | node | Rows |
| AC9-04 | IPv6 and mapped forms feed one key: 6 attempts from `203.0.113.30` and 5 from `::ffff:203.0.113.30` -> the 11th is refused; 10 from different hosts of one `/64`, the 11th from the same `/64` refused, the same from a neighbouring `/64` allowed | I | node | Outcome |
| AC9-05 | No side effects on refusal: 0 `email_outbox` rows added, email sender spy 0, no `auth_account`, `profile` or `auth_session` row | I | node | Row counts |
| AC9-06 | A refused sign-up writes its attempt rows (the 11th, 12th ... are rows too): recorded for storage and lock-extension observations (R-3) | I | node | Rows |

#### AC-10 EMAIL key and AC-11 USERNAME key (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC10-01 | One email (`qa97.shared@example.test`) with a different IP (`203.0.113.41..46`) and User ID each time: attempts 1..5 are processed (the first creates the account, the others get the unchanged generic conflict result), the 6th is `RATE_LIMITED` / 3600 and deep-equals the AC9-01 refusal | I | node | `toEqual` |
| AC10-02 | Email normalisation: `QA97.Shared@Example.TEST`, ` qa97.shared@example.test ` and the plain form share the key; `qa97.shared+1@example.test` does not (plus-alias separate key, recorded as R6: the IP and GLOBAL keys still apply) | I | node | Distinct hashes |
| AC10-03 | No existence signal: the 6th refusal is identical whether the email has an account or never did (run both) | I | node | `toEqual` |
| AC11-01 | One User ID with different IPs and emails: the 6th is refused the same way (3600) | I | node | `toEqual` |
| AC11-02 | `Qa97_Dup`, `QA97_DUP` and `qa97_dup` share one key; no existence signal (an existing User ID and a free one give the same 6th answer) | I | node | Distinct hashes, `toEqual` |
| AC11-03 | `EMAIL` and `USERNAME` keys are independent of `IP`: a refusal by one key does not need the others over their limit; the answer is the same for each | I | node | Matrix |

#### AC-12 GLOBAL key (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC12-01 | `APP_ENV=preview`: 30 sign-ups succeed in 24 h (rotating IPs so no IP limit trips); the 31st valid one is refused, `retryAfter` **3600, not 86 400**, no user row, 0 Argon2, same result as AC9-01 | I | node | `toEqual` |
| AC12-02 | Boundary: the 30th succeeds, the 31st is refused; 29 successes + any number of failures (taken, common password) never refuses: only successes count | I | node | Table |
| AC12-03 | Window is 24 h, not 60 min: successes aged 2 h and 23 h 59 min still count; aged 24 h 01 min are out (and purged) | I | node | Outcome |
| AC12-04 | `ci` and `local`: 31 sign-ups all succeed, **no `GLOBAL` row is ever written**; identifier keys still apply there (6th attempt for one email refused) | I | node | Rows, outcome |
| AC12-05 | The on/off decision depends on `APP_ENV` only: run APP_ENV x NODE_ENV (`test`, `production`, `development`) and with `VERCEL=1`; only `preview` turns `GLOBAL` on; no `NODE_ENV` or `VERCEL` read in `src/server/rate-limit/` (scan). An unknown `APP_ENV` is refused by the env schema, never treated as hosted-off | I + A | node | Table, scan |
| AC12-06 | `GLOBAL` input is the constant `signup` (one key hash for every request) and a different secret gives a different hash | I | node | Rows |
| AC12-07 | Parallel (see X-01): 12 parallel sign-ups at count 29 never end with more than 30 successes (QA-OQ-2) | I | node | Count |

#### AC-13 Client IP parsing (P1) - decision table, unit level with the QA oracle

| ID | Header value (`x-forwarded-for`) | Expected key | Lvl |
|----|----------------------------------|--------------|-----|
| AC13-01 | `203.0.113.7` | IPv4 key; same as `  203.0.113.7  ` (trimmed) | U |
| AC13-02 | `203.0.113.7, 198.51.100.1, 192.0.2.1` | the first value only | U |
| AC13-03 | `::ffff:203.0.113.7`, `::FFFF:203.0.113.7` | **the same key** as `203.0.113.7` | U |
| AC13-04 | `0:0:0:0:0:ffff:203.0.113.7` (long form), `::ffff:cb00:7107` (hex form) | recorded; must not throw; hex form note for R4 | U |
| AC13-05 | `2001:db8:1:2:3:4:5:6` and `2001:db8:1:2:ffff:ffff:ffff:ffff` and `2001:db8:1:2::` | one key (same /64, BlockList oracle); `2001:db8:1:3::1` a different key; compressed, expanded and upper-case spellings of one address give one key | U |
| AC13-06 | not IPs: empty, `unknown`, `999.1.1.1`, `1.2.3`, `203.0.113.7:8080`, `[2001:db8::1]`, `203.0.113.7;x`, `<script>`, `, 203.0.113.9` (empty first value: no fall-through to the second) | counts as **missing** | U |
| AC13-07 | `fe80::1%eth0` (zone id), `010.000.000.001`, `64:ff9b::203.0.113.7` (NAT64) | recorded, no throw; NAT64 shares its /64 (R4) | U |
| AC13-08 | 8 KB header, 1 000 comma separated values, repeated header lines | no throw, first value rules, parse time measured (informative) | U |
| AC13-09 | seeded fuzz of 2 000 strings | never throws; the returned key never contains the input; deterministic across runs | U |
| AC13-10 | `preview`, header missing or garbage -> **one shared `IP` key** (same hash for missing and garbage, different from a real address); 10 requests without the header then the 11th refused | I | node |
| AC13-11 | `local`/`ci`, header missing or garbage -> no `IP` row at all; headers `x-real-ip`, `forwarded`, `x-vercel-forwarded-for`, `cf-connecting-ip` are ignored whatever they contain | I | node |
| AC13-12 | Spoofing on `ci` (trusted as sent): rotating the header per attempt cannot dodge the ACCOUNT lock (AC2-03 variant) or the EMAIL/USERNAME keys | I | node |
| AC13-13 | Header names are case-insensitive and a duplicated `x-forwarded-for` line is handled as the platform joins it; the e2e `request` fixture shows the same lock with `X-Forwarded-For` | I + E | node, C |

#### AC-14 Order in `registerUser` (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC14-01 | Allowed sign-up sequence from the recorder: schema parse (no DB) < `INSERT auth_attempt` x3 (IP, EMAIL, USERNAME) < common-password check < User ID lookup < Argon2 `hash` < Better Auth create. (NUT-98 inserts the preview address check after the throttle; this case is re-run for it) | I | node | Sequence log |
| AC14-02 | **Refused sign-up does nothing later:** common-password list not loaded, **no `SELECT` on `app_user`/`auth_account`**, 0 Argon2, 0 inserts besides the attempt rows. A common password and a taken User ID submitted while a key is over its limit both return `RATE_LIMITED`, not the field errors (nothing leaks) | I | node | Sequence log |
| AC14-03 | Zod failure, under-18 and future date: 0 attempt rows (they come before the throttle; the age check order of NUT-19 is unchanged) | I | node | Rows |
| AC14-04 | Concurrency is insert-then-count: the throttle INSERT is its own autocommit statement (not within the Better Auth transaction); `transaction: true` of the Better Auth Prisma adapter is unchanged (PRF-02; scan of `src/server/auth/auth.ts`) | I + A | node | Recorder, scan |
| AC14-05 | Over-count allowed, under-count never: see X-01 | I | node | Counts |

#### AC-15 Refusal copy, no enumeration, library string gone (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC15-01 | `en.json` holds exactly "Too many sign-up attempts for now. We have not created an account. Please wait a while and try again." and the register action uses that key for every `RATE_LIMITED`. **Library string:** a search of `src/`, `e2e/` and `tests/` for "Too many tries in a short time" and "Wait a few seconds" returns **0** (at `ae95a6a` it is already absent from the code, so this scan guards it stays absent; the ux-spec row is documentation) | A | node | Scan |
| AC15-02 | UI refused state (IP key via header, then email key, then User ID key; `GLOBAL` by the integration level): the Alert is at the top of the form, `role="alert"`, icon + text, exactly the string above; **no field has `aria-invalid`**, no toast appears, no `app_user` row exists; no digit, "minute", "hour" or "second" in the text; the same string for each key | E | C (3 for the rendering case) | Text |
| AC15-03 | Behaviour: the Create account button is enabled again at once; every typed value is kept (User ID, email, date of birth; the password is still in the field, type `password`, toggle hidden); **focus stays on Create account**; the Alert is announced once (MutationObserver sees one insertion) | E | 3 | State dump |
| AC15-04 | Precedence: with the IP over its limit, a form with a Zod error shows only the field errors; an under-18 submission shows only the block message; a valid form shows the throttle Alert, never both, never the NUT-98 preview text (re-run for NUT-98) | E | C | UI |
| AC15-05 | A 429 that is not ours (Playwright `page.route` fulfils the action request with status 429 and a JSON body) shows the 500 text of ux-spec 4.4 on **Register and Log in**, never the JSON, a code or a stack | E | C | Text |
| AC15-06 | Same answer whichever key tripped: result deep-equal for IP, EMAIL, USERNAME, GLOBAL; and identical whether the email or User ID was tried before or never (pairs of runs) | I | node | `toEqual` |
| AC15-07 | One `auth.signup.throttled` per refusal, fields = `key_type` only (IP, EMAIL, USERNAME, GLOBAL each checked); marker scan as AC8-04 | I | node | Log capture |
| AC15-08 | A sign-up RATE_LIMITED from another source (the email sender's provider 429, `Email.rateLimited`) is a different message; the register mapping is by the action's own throttle result. Recorded as a note for STORY-02.03 QA (the verification mail arrives there) | U | node | Note |

#### AC-16 Window slides (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC16-01 | After the 11th is refused, age all rows to 3599 s: refused; 3601 s: a valid sign-up works. 3600 recorded (QA-OQ-6) | I | node | Outcome |
| AC16-02 | Each key slides on its own: EMAIL rows aged 61 min are out while IP rows aged 59 min are still counted (and the reverse); `GLOBAL` is not freed by a 60 min slide | I | node | Table |
| AC16-03 | Sliding, not bucketed (as AC6-02, three base offsets) for the 10 and 5 limits | I | node | Table |
| AC16-04 | UI after aging rows: the next submit succeeds, no stale Alert | E | C | UI |

### C. Shared

#### AC-17 Purge on write, no raw data, timestamps (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC17-01 | Purge on write with injected `now`: seed rows aged 24 h 01 min and 23 h 59 min for LOGIN, SIGNUP and `GLOBAL`; one throttle write deletes the first set and keeps the second. Refused writes purge too | I | node | Rows |
| AC17-02 | Query builder only: `deleteMany` is called with `where.attemptedAt.lt` an instance of `Date` equal to `now` minus 24 h (spy on the delegate); no `$queryRaw`, `$executeRaw`, `$queryRawUnsafe`, `Prisma.sql` or SQL text in `src/server/rate-limit/` (scan) | I + A | node | Spy, scan |
| AC17-03 | No scheduler: the purge happens without `/api/cron/daily` being called | I | node | Rows |
| AC17-04 | **Timestamps (R8):** a row inserted through the Prisma default gets `attempted_at` from the database `now()`; it agrees with the JS clock within 5 s; the window counts of AC6/AC16 pass with the session zone UTC. X-00 holds the C41 precondition | I | node | Delta |
| AC17-05 | **No raw IP, email, User ID or account id** in `auth_attempt`: after a mixed run with the markers, every column of every row is scanned (JSON of the row, lower-cased, URL-decoded) for the IPv4/IPv6 markers and expansions, the email, local part, User ID, normalised identifier, account id and password; none present. `key_hash` has a fixed length and character set; it is **not** the unkeyed SHA-256 of any input; it differs when the secret differs (`QA_OTHER_HMAC_SECRET`) | I | node | Scan |
| AC17-06 | Columns are exactly `id` (if any), `action`, `key_type`, `key_hash`, `success`, `attempted_at` (information schema); no `ip`, `identifier`, `user_agent`, `user_id` column and no foreign key (rows are not tied to an account, so account deletion needs no cleanup within 24 h) | I | node | Catalogue |
| AC17-07 | A purge failure (the `deleteMany` mock rejects): recorded; the attempt is still decided and the result is not a 500 (or fails closed: QA-OQ-4); the log line is a fixed word | I | node | Behaviour |

#### AC-18 Migration, secret, `ErrorDetails`, constants (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC18-01 | (a) The migration applies on an empty database and on one that holds the Sprint 1 seed; existing rows are untouched; `drift.test.ts` and `migrations.test.ts` stay green (no drift between `schema.prisma` and the migrations) | I | node | Suite |
| AC18-02 | (a) Catalogue per coding-standards section 10: table `auth_attempt` (singular, snake_case, `@@map`), columns snake_case, enums for action (LOGIN, SIGNUP at least) and key type (ACCOUNT, EMAIL, USERNAME, IP, GLOBAL), index `idx_auth_attempt_<columns>` on (action, key_type, key_hash, attempted_at DESC), no FK, folder `prisma/migrations/<timestamp>_auth_attempt/`, no earlier migration file changed (git diff shows added files only) | I + A | node | `pg_indexes`, git diff |
| AC18-03 | (a) When NUT-149 is on the branch: applying all migrations to a fresh database and applying NUT-97's on top of a database already at NUT-149 end with the same catalogue | I | node | Catalogue diff |
| AC18-04 | (b) Env schema, **every `APP_ENV`** (`local`, `ci`, `preview`): `RATE_LIMIT_HMAC_SECRET` missing -> refused, message names the variable; empty string -> refused | U | node | `env.test.ts` + QA copy |
| AC18-05 | (b) Length boundary: 31 characters refused, 32 accepted, 33 accepted (`MIN_AUTH_SECRET_LENGTH`); 32 spaces recorded (same as `BETTER_AUTH_SECRET`) | U | node | Table |
| AC18-06 | (b) Equal to `BETTER_AUTH_SECRET` refused; the message names **both** variable names and contains neither value; values differing only in a trailing character are accepted; `issues`, `message`, `toString`, JSON and the process stderr never contain either value | U | node | String scan |
| AC18-07 | (b) Both variables missing: each reports its own missing error and **no** "equal" message (`undefined === undefined` must not fire); only `BETTER_AUTH_SECRET` missing with a valid HMAC secret: one error for it, no throw in the refinement | U | node | Table |
| AC18-08 | (b) `env.test.ts` changes its missing-variable list on purpose: the diff only adds the new name (and the new cases); no existing expectation is loosened | A | node | PR diff |
| AC18-09 | (b) Wiring scan: `.env.example` holds the name with an **empty** value and the generate command; `ci.yml` and `nfr.yml` set a throwaway value per job, generated like `BETTER_AUTH_SECRET`, masked (`::add-mask::`), different from the auth secret, no literal secret; `e2e/support/next-server.ts` and the Vitest constant are labelled non-secret, long enough, and **not equal** to `TEST_AUTH_SECRET`; no real-looking secret anywhere in the diff | A | node | YAML scan (`yaml` package) |
| AC18-10 | (b) Boot refusal (own `next start`, no variable): non-zero exit, the line names `RATE_LIMIT_HMAC_SECRET`, no value (extends `e2e/env-fail-fast.spec.ts`); the secret value never appears in a built client chunk (extend the env-leak scan to the new name at execution) | E | C | Exit, scan |
| AC18-11 | (c) `fail(code, message)` equals exactly `{ ok: false, error: { code, message } }` (`Object.keys` check, no `undefined` keys); with `{ fieldErrors }`, `{ retryAfter }`, `{ requestId }`, all together, `{}`, and `{ fieldErrors: undefined }` (key omitted) | U | node | `result.test.ts` + QA copy |
| AC18-12 | (c) `failFromError` passes the error's details through unchanged; `AppError` takes details as its third argument and exposes `fieldErrors`, `retryAfter` (and `reason` if present); JSON round trip of every shape is stable | U | node | Assertions |
| AC18-13 | (c) The old positional shape `fail(c, m, { field: [..] })` no longer type-checks (`@ts-expect-error` in a type test that `tsc --noEmit` covers; if `tsconfig` does not include `tests/`, the same test lives under `src/lib/`); no call in `src/` passes a bare field map (scan of the six sites in `src/actions/auth.ts` and `src/server/email/email-sender.ts`) | U + A | node | tsc, scan |
| AC18-14 | (c) Existing `toEqual` expectations in `src/actions/auth.test.ts` and the email sender tests pass **unchanged** (no migration of expectations to hide a changed shape) | A | node | Suite |
| AC18-15 | (d) `src/config/rate-limits.ts` exports named constants, `LOGIN` = 900 and `SIGNUP` = 3600 exactly; every `retryAfter` constant is a positive whole number; limits (5/900 s per account and IP, 10/5/5 per 3600 s, 30 per 86 400 s) are config values with names | U | node | Assertions |
| AC18-16 | (d) No literal `900`, `3600` or `86400` in the helper, the services or the actions (scan); `retryAfter` is never derived from row timestamps (AC8-02) | A + I | node | Scan |
| AC18-17 | (d) `retryAfter` appears only with `RATE_LIMITED`: invalid credentials, `VALIDATION`, `CONFLICT`, `INTERNAL`, `UNAUTHENTICATED` results carry **no** `retryAfter` key (QA-OQ-9) | I | node | Assertions |

#### AC-19 Accessibility (P1)

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| AC19-01 | axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) on the **locked login** and the **refused register** state, light and dark, widths 320, 360, 768, 1024, 1440: zero violations; "incomplete" colour-contrast results are resolved by QA's own computation (next row) | E | 3 | axe JSON |
| AC19-02 | Contrast computed with the NUT-14/16 oracle (`tests/design/contrast.ts` approach) for the Alert text (>= 4.5:1) and its icon and border (>= 3:1) over the real background in both schemes; disabled controls are exempt but remain visible | E | C | Ratios |
| AC19-03 | Reflow at 320 px (no horizontal scroll, nothing clipped, 1.4.10) and with text spacing (1.4.12) on both states | E | 3 | Measurements |
| AC19-04 | Keyboard: Tab from the locked state reaches the remaining links and controls in order, skips disabled controls, is not trapped, the 3 px focus ring is visible and not obscured; Shift+Tab symmetric | E | 3 | Tab sequence |
| AC19-05 | Screen reader semantics: exactly one `role="alert"`, inserted once (not re-announced), disabled controls expose a name and state, the page has one `h1`, labels intact | E | 3 | Tree, observer |
| AC19-06 | `prefers-reduced-motion`: no animation when the Alert appears (existing motion helper) | E | C | Computed style |

#### AC-20 Exit criterion (process, P1)

| ID | Condition | Evidence |
|----|-----------|----------|
| AC20-01 | At the story gate: AC-1..AC-18 each have a passing test in the report; the Dev Record contains the AC-20 note; **NUT-149 is on `master`** (`git log origin/master`); PR #95 is in the branch; product-owner and master record that the SEC-01 perimeter condition may be reviewed. QA does not lift the condition and does not mark AC-20 passed on its own: it reports the evidence list | Report, gate log |
| AC20-02 | Traceability list for the condition: NUT-17 SEC-01 closes through AC-9..AC-16, NUT-18 SEC-01 through AC-1..AC-8; both throttles are on `master` together (split rule: both 02.05a and 02.05b before the condition lifts) | Report |

## 6. Cross-cutting checks

| ID | Condition | Lvl | Eng | Evidence |
|----|-----------|-----|-----|----------|
| X-01 | **Concurrency (P1).** Barrier-started `Promise.all`, repeated 5 times per case, invariants rather than exact interleavings: (a) 20 parallel wrong-password log-ins on one account: at most 5 reach Argon2, the rest `RATE_LIMITED`, then a sequential attempt is refused; (b) 8 parallel attempts from one IP over 8 accounts: at most 5 verified; (c) 15 parallel valid sign-ups from one IP: at most 10 `app_user` rows and at most 10 `hash` calls, the rest refused with 0 Argon2; (d) 8 parallel for one email and for one User ID: at most 5; (e) 12 parallel at `GLOBAL` count 29: at most 30 successes in total (QA-OQ-2); (f) after all settle, the counts equal the number of inserted rows (no lost insert, no duplicate); over-count is allowed, under-count is a Sev-1 | I | node | Counts |
| X-02 | **Enumeration and timing.** Answer equality tables of AC4-01/02, AC8-01, AC10-03, AC11-02, AC15-06; statement-shape equality of AC4-03/AC5-06; wall-clock medians recorded (AC4-05). Residual observation for reviewer-security, not a defect: because a known account's identifiers share **one** allowance (AC-3) while unknown identifiers share one per spelling, an attacker using two IPs can alternate a User ID and an email (3 + 3) and learn from the 6th refusal whether they belong to the **same** account (R1b). The per-IP key masks it for a single IP | I | node | Tables |
| X-03 | **Logs and PII.** Marker scan over every captured output for a run of 60 mixed attempts (AC8-04, AC15-07); `LogFields` change reviewed (AC8-05); no free-text field added | I + A | node | Scan |
| X-04 | **Failure policy (R7, QA-OQ-4).** Make the `auth_attempt` insert, then the count, then the account read throw (mocked delegate) for log-in and for sign-up: expected `INTERNAL` generic text with no SQL, host or stack, 0 Argon2, no session, no user row, and the next request after recovery works. A request that proceeds to verification or creation is a Sev-2 (fail open) | I | node | Behaviour |
| X-05 | **Key separation (R5).** Same input in different `key_type` and `action` gives different hashes or is never matched across them (rows are filtered by action and key type): `LOGIN`/`SIGNUP` for one IP, `EMAIL` versus `USERNAME` for the same string; the count query always filters on `action`, `key_type`, `key_hash`, window | I | node | Rows |
| X-06 | **Secret handling.** `RATE_LIMIT_HMAC_SECRET` is read only on the server (`server-only`, not importable from `src/components/` or a client file: extends the client-boundary lint test), never logged, never in an error, never in a client chunk (execution-time build scan), not in `git grep` of the diff except the labelled test constants | A | node | Scans |
| X-07 | **Regression of the existing suites (R1).** Run the full `npm test` and the e2e suite on all three engines with `--retries=0`. Specs expected to be affected, with the fix QA will ask the developer for (never a weaker assertion): `nut-18-login*.spec.ts`, `nut-18-qa-journey.spec.ts`, `nut-18-qa-shell.spec.ts`, `nut-18-qa-demo-accounts.spec.ts`, `nut-16-qa.ts` states (`qa16_nobody_here`), `nut-17-register*.spec.ts` and `nut-17-qa-*.spec.ts` (duplicate email and User ID cases hit the 5 per hour EMAIL/USERNAME keys), `tests/integration/auth-login.test.ts` and `auth-register.test.ts` (loops on one account), `tests/acceptance/nut-17` and `nut-18`. Remedy: a unique identifier per test, or a QA helper (`clearAuthAttempts()` / `ageAuthAttempts()` in `e2e/support/auth-attempts.ts`, and `beforeEach` row clearing in integration files). Any spec that only passes because the limits are off is a defect | I + E | all | Suite results |
| X-08 | **Performance (informative, no PRD number exists for log-in latency).** Record statements per allowed log-in (expected: 2 inserts, 2 counts, 1 read, a purge delete, 1-2 updates) and per refusal; median server time of the throttle part (before Argon2) on the local database with 50 000 `auth_attempt` rows (index plan: `EXPLAIN` of the count query uses the (action, key_type, key_hash, attempted_at) index); growth of the table under a 1 000-request flood (rows written by refused attempts, R3). Figures go to reviewer-performance | I | node | Numbers |
| X-09 | **Dependency and size:** no new runtime dependency (`package.json` diff); the login page JS budget stays within the NUT-17/18 limits (C31/C32 budget checks in CI); the locked state adds no timer or library | A | node | Diff, CI |
| X-10 | **Error leakage on the direct auth routes.** `/api/auth/sign-in/*` and `/api/auth/sign-up/*` still answer as in NUT-17/18 (the throttle is in the actions; Better Auth `rateLimit.enabled=false`), so a direct call is **not** throttled by this story. Recorded as a known boundary: any caller of `auth.api` routes skips the throttle unless those routes stay unreachable (NUT-17/18 R-2 tests). Existing tests for the routes are re-run; if a route is reachable and accepts credentials, escalate to the architect as a Sev-2 | I | node | Response diff |

## 7. Planned automation map (execution phase)

| File (QA) | Covers | Level |
|-----------|--------|-------|
| `tests/support/rate-limit-oracle.ts`, `tests/support/sql-recorder.ts`, `tests/support/qa-hmac-secret.ts` | oracle, statement recorder, second labelled constant | helper |
| `tests/acceptance/nut-97/ac13-ip-parsing.test.ts` | AC13-01..09 (oracle based) | U |
| `tests/acceptance/nut-97/ac18-env-result-config.test.ts` | AC18-04..09, 11..18 (QA copies of the developer's cases, written from the AC text) | U + A |
| `tests/acceptance/nut-97/source-scans.test.ts` | AC8-05/06, AC12-05, AC14-04, AC15-01, AC17-02, AC18-02/13/16, X-06, X-09 | A |
| `tests/integration/qa-nut-97-login-throttle.test.ts` | AC1-01..04, AC2-01..04, AC3-01..08, AC4-01..05, AC5-01..08, AC6-01..07, AC7-01/02, AC8-01..04 | I |
| `tests/integration/qa-nut-97-signup-throttle.test.ts` | AC9-01..06, AC10, AC11, AC12-01..07, AC13-10..13, AC14-01..03, AC15-06/07, AC16-01..03 | I |
| `tests/integration/qa-nut-97-privacy-schema.test.ts` | AC17-01..07, AC18-01..03, X-00, X-05 | I |
| `tests/integration/qa-nut-97-concurrency-failure.test.ts` | X-01, X-04, X-08, X-10 | I |
| `e2e/support/auth-attempts.ts` | `clearAuthAttempts()`, `ageAuthAttempts(minutes)` through a direct Prisma client (as `e2e/support/db.ts`) | helper |
| `e2e/nut-97-qa-login-locked.spec.ts` | AC1-05..09, AC2-05, AC6-06, AC7-03 | E, 3 engines for the rendering cases, Chromium for header cases |
| `e2e/nut-97-qa-signup-refused.spec.ts` | AC15-02..05, AC16-04 | E |
| `e2e/nut-97-qa-a11y.spec.ts` | AC19-01..06 | E, 3 engines, light and dark |
| `e2e/nut-97-qa-env-boot.spec.ts` | AC18-10 (own server, Chromium) | E |

Execution rules (from the test plan): `npm test` and the e2e run hold the shared build lock; e2e with `E2E_ALL_BROWSERS=true --retries=0`, re-run failures at `--workers=2` before classifying; never share rows between workers (count only the test's own identifiers); a flaky test is a defect of type test.

## 8. Checks only Santhosh can do on the Vercel preview (no agent access; synthetic data only)

1. After `RATE_LIMIT_HMAC_SECRET` is confirmed in Preview (C67) the first deployment builds; if the variable is missing, `vercel-build` fails and names it.
2. From his own machine, with a test address on `example.com`: 6 wrong log-ins for one demo account show the locked text on the real preview; the sixth with the right password is still refused; after 15 minutes it works.
3. Real client IP behaviour: from one network, rotate a client-supplied `X-Forwarded-For` value on the sign-up form requests (curl or browser tooling). The limit must still trip on the real address, because the platform overwrites the header. If it does not, that is a Sev-1 for the IP key on hosted.
4. Eleven sign-up attempts in an hour from one network show the refusal text; a second network is unaffected.
5. Vercel Authentication stays on until the story gate and master's decision (AC-20).

## 9. Known out-of-scope risk: OQ-ARCH-15 (not tested by this story)

AUTH-06 locks per account as well as per IP, and under AC-5 every attempt writes its `ACCOUNT` row even when its IP is already over the limit. One IP can therefore keep a known User ID locked (a lockout denial of service, threat B1). The architecture recommends refusing an over-limit IP before the account read in a later story (STORY-02.04 reuses the helper) and records the default as "NUT-97 as written", so QA writes **no test that demands or forbids** that behaviour here. AC5-06 only pins the single statement shape that the current design needs for one timing class, and carries the note that it flips with the decision. The exploratory charter E2 may demonstrate the effect for the report; it raises no defect. Owner: product-owner with reviewer-security.

## 10. Exploratory charters (time-boxed, 30 min each, in execution)

- **E1 Locked person:** use only a keyboard and a screen reader on the locked state, reload, go back, open a second tab, try the Create an account link; note anything confusing about when the form works again.
- **E2 Attacker shape:** rotate case, padding, email versus User ID, header values, IPv6 neighbours, plus aliases and Unicode against both forms; look for any spelling that gets a fresh allowance or a different answer; watch the table growth.
- **E3 Operator:** clock jumps, a long-lived page, sign-up bursts at the 10/5/5 boundaries, what a tester sees after an hour; misuse of the `/dev/*` pages (they must not list `auth_attempt`).
- **E4 Data hygiene:** read every log line, error body, DB column and response header produced during E1..E3 for identifiers.

## 11. Evidence expected in the test report

AC verification matrix (AC-1..AC-20 to case IDs, pass/fail, file and line), the R-table result, the full regression result (before and after the developer fixes the shared-identifier specs, with the list of changed specs), statement-sequence logs for AC5-01 and AC14-01, timing medians (AC4-05), table-growth and plan figures (X-08), the secret/PII scan outputs, axe JSON and contrast ratios per scheme and width, defect list (Jira Bug + GitHub issue per defect), open questions with their answers, and the AC-20 evidence list for master. Recommendation: ACCEPT only with every AC passed, no open Sev-1/Sev-2, NUT-149 on the branch, regression green on an LF checkout.
