# Review Report — NUT-117 — Security (pre-review assessment of GitHub #167)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | Pre-review (this is not the NUT-117 G6 review) |
| Base…branch | `origin/master` (01f4dcf) `...` `feat/NUT-117-email-verification` |
| Commit reviewed | 92c957d |
| Date | 2026-12-27 |
| **Recommendation** | **Not in NUT-117. Accept as a Minor residual under HS-6, and add a small follow-up story before G8 (notice mail to the existing address, plus C76).** Product owner and architect decide. |

## Summary
#167 is real. After NUT-117, the sign-up answer is the same for a new and a registered email (AC-1 is met). But a new
email creates an account under the chosen User ID, and a registered email creates nothing. A second request that uses
the same User ID therefore shows which case it was. The same thing happens on `master` today, where it does not matter,
because the `master` sign-up answer already says it directly in one request. NUT-117 does not make anything worse. It
turns a one-request oracle that leaves no trace into a two-request oracle that is throttled and leaves a trace. Severity is
**Minor** (CWE-204), the same class as SEC-12.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...origin/feat/NUT-117-email-verification` (auth-service, registration, auth config, actions, throttle, rate limits) | Read-only. The worktree was not touched |
| `master` behaviour | `git show origin/master:<file>` for the same files plus `login-service.ts` | Pre-existing behaviour confirmed (table below) |
| Library behaviour | Read `better-auth@1.7.30` `dist/api/routes/sign-up.mjs:155-209` (installed copy in wt-s3-dev117, read only) | Duplicate path: hash, no write, synthetic success; `onExistingUserSignUp` hook exists (lines 201-207) |
| ASVS wording | OWASP ASVS 5.0.0 V6 (fetched from the OWASP GitHub repository) | 6.3.8 is **Level 3**. 6.1.1 and 6.3.1 (L1, anti-automation) are met by the sign-up throttle |
| Dependency audit, SAST, secret scan | Not run | Out of scope for this assessment, and heavy runs are reserved under build-lock-3. No dependency or secret changes are involved |

## Where it leaks (branch at 92c957d)

| Path | File:line | Behaviour |
|------|-----------|-----------|
| (a) **Sign-up probe** | `src/server/services/auth-service.ts:183` (User ID lookup before the email); `src/actions/auth.ts:73-75` (`username_taken` field error) | Second sign-up with User ID `U` answers "That User ID is taken" if and only if the first one created an account, which means the email was new |
| Existing-email path that leaves `U` free | `src/server/services/auth-service.ts:95`, `:208`; library `sign-up.mjs:192-208` | Registered email: Argon2id hash, no row, synthetic success (`autoSignIn: false`, `src/server/auth/auth.ts:95`) |
| Race path | `src/server/services/auth-service.ts:82-84` | Same as above (`ACCEPTED`) |
| (b) **Log-in probe** | `src/server/services/login-service.ts:144-156` (unchanged by NUT-117); `src/server/auth/auth.ts:92` (`requireEmailVerification: false`, OQ-1) | Log-in with `U` (or the email) and the password the attacker chose succeeds if and only if the email was new. The attacker then holds a session on an unverified account that carries the victim's email |

Cost and limits of the probe: two requests per email. Sign-up is throttled per IP (10/h), per email (5/h) and per User
ID (5/h). On hosted environments, the `GLOBAL` cap of 30 created accounts per day limits "not registered" answers to 30 a
day across the whole site. Every "not registered" answer also creates a real account and mails a verification link to
that address, so the probe is noisy. Today every hosted deployment is behind Vercel Authentication and holds synthetic
data only (HS-6, D-013).

## Pre-existing or new

| | `master` (01f4dcf) | NUT-117 (92c957d) |
|---|---|---|
| Sign-up answer, registered vs new email | **Differs in one request**: `CONFLICT` "We could not create your account…" (`src/actions/auth.ts:69-72`) vs redirect to the Diary with a session (`:134`, `autoSignIn: true` at `src/server/auth/auth.ts:88`). This is F-14, accepted under D-013 | Identical (AC-1) |
| User ID left free after a registered-email attempt | Yes (the duplicate path writes nothing) | Yes |
| Log-in with the chosen User ID and password | Not needed: the sign-up already signed the attacker in | Works (path b) |

**Verdict: the mechanism is pre-existing.** It is not a regression in NUT-117. NUT-117 removes the direct oracle (D-013's
closure condition), and #167 is what is left on the sign-up side.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `auth-service.ts:183`, `actions/auth.ts:73-75`, `login-service.ts:144-156` | OWASP A07:2021, CWE-204; ASVS 5.0 6.3.8 (L3); architecture threat row B1 | Two-step existence oracle through the User ID that the sign-up does or does not create (paths a and b) | Confirms that an email is registered on a health-diary service (same impact as SEC-12). No takeover and no data read. Throttled, noisy, and unreachable by outsiders while HS-6 holds | Options A to C below; recommendation C plus B |
| SEC-02 | Info | `auth.ts:92`, `auth-service.ts:208` | B1 squatting row; C76 | A "new email" probe leaves an unverified account with the attacker's password on the victim's email. When the real owner signs up later, they get the uniform success and no mail (AC-1). The way out is NUT-118 reset, which revokes sessions (`revokeSessionsOnPasswordReset`) | Confusion for the owner, and the email stays squatted until it is reset or purged. Same on `master`, where it was worse because of the auto sign-in | C76 purge of never-verified accounts; notice mail (option B) |
| SEC-03 | Info | `auth-service.ts:189-208` | B1, AC-1 note | Row-write timing gap between a new and a registered email | Already accepted behind the sign-up throttle (architecture §8 "Email verification" rule 1) | None |
| SEC-04 | Info | library `sign-up.mjs:194`; `auth.ts:60` | NFR-04 | The library logs "Sign-up attempt for existing email: <address>" at info level | None: `logger: { disabled: true }` is set. **Keep it disabled.** | None (checked) |

## Options

**A. Uniform responses (closes the oracle).** This needs **both** of the following:
1. The User ID must be used up on the registered-email path too. That means a reservation row (for example a TTL of
   24 h, matching the link life, plus a migration), so the second sign-up answers `username_taken` in both cases.
2. Nobody may hold a working credential before proving they own the mailbox. Either refuse sign-in for unverified
   accounts and map the refusal to the same `invalid_credentials` answer (timing stays one Argon2id), or create the
   account only when the link is opened (a "pending registration" model).

Part 1 alone does not close path (b). Part 2 reverses OQ-1 (unverified users may sign in) and the SCR-09 banner, UJ-01
and the AC-7 / AC-10 design. It also leaves User IDs open to squatting through reservations. This is a large change for the
product owner and the architect.

**B. Delayed notice by email to the existing address.** Use `emailAndPassword.onExistingUserSignUp`, which is present in
1.7.30 (`sign-up.mjs:201-207`). The mail says: "Someone tried to create an account with this address. If it was you, log
in or reset your password." This does **not** close the oracle. It tells the owner that someone is probing, and it gives a
real user who forgot their account a way back. It needs these things:
- an AC-1 amendment (AC-1 says no mail goes to the existing address on this path);
- sending through `sendAfterResponse` / `after()`, so the registered-email branch gains no latency (one timing class);
- the C43 idempotency key and the C45 recipient rule;
- a cap from the existing sign-up `EMAIL` key (5/h), so it cannot be used to flood a mailbox.

The effort is small: one callback, one template and tests.

**C. Accept as a residual.** Record SEC-01 in architecture B1 and §15 next to SEC-12, under the same HS-6 re-review
trigger (D-040 (3) / D-056 (3)). Master logs the acceptance.

## Recommendation
1. **Do not fix it in NUT-117.** AC-1 is met. A fix needs changed ACs and design decisions (option A), and NUT-117
   leaves this weaker than `master` is today.
2. **Accept SEC-01 as a Minor residual (option C)** while HS-6 holds. Unlike SEC-12, there is no hard Major expiry,
   because no complete fix exists inside OQ-1 and the oracle is throttled, capped and noisy. It is still re-reviewed at
   the HS-6 trigger and at G8.
3. **Follow-up story before G8 (product owner schedules it):** option B (notice mail, AC-1 amendment) together with C76
   (purge never-verified accounts after the link life, which also frees squatted emails and User IDs). Choose option A
   only if the product owner decides to reverse OQ-1.

Test idea for QA (characterisation, no attack tooling): with synthetic addresses, sign up a registered email with a
fresh User ID `U`, then sign up again with `U` and another synthetic email. Expect accepted. Repeat with a new email in
the first step and expect `username_taken`. Mark the test to flip if option A is chosen.

## Issues for other roles
- **solution-architect:** add SEC-01 to threat row B1 and §15 (next to SEC-12). If B is chosen, rule on
  `onExistingUserSignUp` timing (wrap in `after()`).
- **product-owner:** choose between B and A. B needs an AC-1 amendment. Schedule C76.
- **master:** record the residual acceptance under HS-6.
