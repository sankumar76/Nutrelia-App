# Review Report — NUT-97 (STORY-02.05) — Security, round 3 (delta ruling: cross-spelling enumeration)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 3 (delta ruling on one reported finding, after the merge) |
| Base…branch | `origin/master` at `08eb44b` (PR #100 squash, NUT-97 merged under CONDITIONAL GO D-056) |
| Commit reviewed | 08eb44b (read with `git show origin/master:<path>`, after `git fetch origin` on 2026-12-21) |
| Date | 2026-12-21 |
| Trigger | Automated push security review: `src/server/services/throttle.ts` MEDIUM, "possible account-enumeration oracle" |
| **Verdict** | **APPROVE WITH COMMENTS**. The oracle is real. It is the same issue as **SEC-08** of the NUT-118 design review, which D-040 (1)(c) already accepted behind the HS-6 perimeter. It is raised from Info to **Minor (SEC-12)** with a hard expiry. No fix-forward now. |

## Summary

The report is correct. A real account's `ACCOUNT` bucket is shared by its email and its User ID. An unknown
identifier's bucket belongs to that one spelling only. An attacker who already holds an (email, User ID) pair can use
two IP addresses to learn whether both belong to one account. A yes also proves that the email is registered. The code
does exactly what AC-3 requires, so this is a design trade-off in the ACs, not an implementation defect. It is not
exploitable by anyone today: the preview is behind Vercel Authentication (HS-6) and nothing is in production before
G8. Two points from earlier rounds were wrong. My round-1 SEC-06 and D-040 (1)(c) both say "no existence oracle". That
holds for one spelling, but not across spellings. Also, NUT-117 will make sign-up answer the same for a known and an
unknown email. After that, this pair test is the cheapest way left to check whether an email is registered. So the item
gets an owner and an expiry. The fix belongs with the C72 lockout redesign. A per-account key that clients can see
across IPs (SEC-01 (3)) would open this oracle again unless it is built as described under Remedy below.

| Severity | Count (new this round) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (SEC-12) |
| Info | 0 |

## Checks Run

| Check | Command / method | Result |
|-------|------------------|--------|
| Code trace | `git show origin/master:` `throttle.ts`, `rate-limit/keys.ts`, `config/rate-limits.ts`, `services/login-service.ts`, `actions/auth.ts`, `repositories/user-repository.ts`, `lib/login-identifier.ts`, `services/auth-service.ts`, `auth/auth.ts`, `messages/en.json` | Oracle confirmed by reading the code (below) |
| Existing tests | `throttle-login.test.ts` test names read | AC-3 test (`:77`) pins the shared key; no test covers the cross-spelling answer across 2 IPs |
| Requirements | Jira NUT-97 AC-3, AC-4, AC-8; architecture §8 "Login throttle order", §8 "Reset-request throttle", threat row B1, §15 targeted-lockout row; D-040, D-056; NUT-118-design SEC-07, SEC-08; my security.md SEC-06, security-r2.md | AC-3 requires the shared key, and D-040 (1)(c) accepts the side effect |
| Live probe | None. No server was started and no deployed preview was touched. The behaviour is derived from the code and the existing unit tests | — |
| Dependency audit / secret scan | Not run. This ruling adds no code or dependency, and the committed file is review prose only | n/a |

## Is the oracle real? Code trace

**Keying.** `throttle.ts:276-279`: after the `IP` row (`:273`), `findAccountId` runs (`:276`; one `findUnique` on
`email` or `username`, `user-repository.ts:21-30`), then the `ACCOUNT` row is keyed on
`accountKey(accountId)` (space `account-id`, `keys.ts:28-30`) when an account matches, else on
`unknownIdentifierKey(identifier)` (space `identifier`, `keys.ts:33-35`, trimmed and lower-cased). Limits: `ACCOUNT`
and `IP` are each 5 failures per 15 min, refused when the count including this attempt is > 5
(`rate-limits.ts:47-53`, `throttle.ts:233`). A refused row stays a failure, so it counts too.

**Spellings.** `login-identifier.ts:24-28` routes on `@`: an email path or a User ID path. Case and surrounding spaces
fold in both the lookup and the unknown key. So a real account has **exactly two** spellings that share one bucket:
its email and its User ID. An unknown identifier has one.

**What the client sees** (`login-service.ts:91-94`, `actions/auth.ts:120-125`, `en.json:113-114`):

| Case | Probe answer |
|------|--------------|
| Same spelling, after 5 failures (known or unknown) | `RATE_LIMITED`, `retryAfter` 900, "Too many tries. For your safety, log in is paused for 15 minutes." The same for both (AC-4 holds) |
| **Real account**: 5 failures via the email from IP1, then 1 probe via its **User ID** from IP2 | **`RATE_LIMITED`** (account bucket at 6) |
| **Not the same account**: 5 failures via email E from IP1 (E unknown, or E belongs to another account), then 1 probe via User ID U from IP2 | **`UNAUTHENTICATED`**, "That ID or password is not right." (U's bucket at 1), after one Argon2id operation |
| SEC-08 variant: 3 + 3 alternating from 2 IPs, no IP over its limit | The 6th answer is `RATE_LIMITED` if E and U are one account, `UNAUTHENTICATED` otherwise |

**Distinguishers.** The result code (`RATE_LIMITED` vs `UNAUTHENTICATED`), the text, the `retryAfter` field (present
only on a lock) and the locked form state (password input disabled, AC-1) all differ. Timing differs too (no Argon2id
on a lock, one on a refusal), but the code already gives the answer away, so timing adds nothing. Within one answer
class, known and unknown identifiers share one timing class (`throttle.ts:270-287`, AC-4/AC-5). No timing oracle was
found on the same spelling. One IP is not enough: the attacker's own `IP` key reaches 6 with the same attempt and
hides the result (`throttle.ts:280`). That is why the attack needs 2 addresses (2 IPv6 /64s are enough).

**What it reveals.** Given a pair (E, U): whether they are the same account. A yes proves that E is registered, and
says which User ID it belongs to. A no says nothing about whether E exists. It is not a free email-enumeration oracle.
It is a pair-confirmation oracle whose positive answer shows that the account exists. The "no existence oracle"
statement in D-040 (1)(c) and in my round-1 SEC-06 is therefore too broad. It holds per spelling only.

## Exploitability against the threat model and the ACs

| Factor | Assessment |
|--------|-----------|
| Reachability today | **None from outside.** Login, reset request and sign-up are reachable only through Vercel Authentication (HS-6, D-040 (2)/(3), D-056 (2)/(3)). Only invited team members get through, and the data is synthetic (D-005). No production deployment exists before G8 (HS-4). |
| Preconditions | (1) Both halves of a pair. User IDs are discoverable by design: sign-up answers `username_taken` (`auth-service.ts:148`). Many people choose a User ID close to their email's local part, so a short guess list is realistic. (2) Two network origins (two IPv4 addresses or two IPv6 /64s), which is cheap. |
| Rate | Each origin gets 5 failures per 15 min on its `IP` key. Locking one email takes 5 attempts from one origin. Each further origin can then test 5 candidate User IDs against that email per 15 min. The 3 + 3 variant tests one pair per 2 origins without locking either IP. This scales linearly with origins (a /48 holds 65,536 /64s). There is no global cap on login. |
| Cost and noise | Every positive test locks the victim's login for 15 minutes (the SEC-01 / D-040 availability residual). It leaves `auth.login.throttled key_type=ACCOUNT` log lines, but nothing alerts on them yet (D-040 (3)(ii) suggests alerting). Negative tests against another real account add one failure to that account. |
| Comparison with other oracles | **Today**, sign-up answers `CONFLICT` for a registered email (`actions/auth.ts:52-55`, `autoSignIn: true` in `auth.ts:88`). That is a direct email-existence oracle, bounded by the sign-up throttle and the hosted 30-per-day `GLOBAL` cap. **After NUT-117** (architecture v1.0.18: `autoSignIn: false`, the same answer for a known and an unknown email), that oracle closes. The login pair test then becomes the cheapest remaining check of whether an email is registered. The reset request was designed so that its throttle cannot become this oracle (§8 "Reset-request throttle": `EMAIL` key = the submitted email, never an account id). Login made the opposite choice for AC-3. |
| AC conformance | **AC-3** requires one `ACCOUNT` key per account across case variants and email, which creates exactly this linkage. **AC-4** ("existence cannot be inferred") is met per identifier, and its tests check one spelling at a time. **AC-8** (same answer whichever key tripped) is met. The code matches the ACs. The gap is between AC-3 and the purpose of AC-4, and D-040 (1)(c) accepted it before the merge. |
| Impact if exposed | Confidentiality only: it confirms that an email is registered on a health-diary service (personal data, linked to the User ID). No takeover, no read of diary data, no change to the brute-force bound (still 5 per account per 15 min). |

## Findings

| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-12 (supersedes NUT-118-design SEC-08, Info) | **Minor** (becomes **Major** and blocks the HS-6 lift and G8 if it is still open at either) | `src/server/services/throttle.ts:276-281`; `src/server/rate-limit/keys.ts:27-35`; `src/server/services/login-service.ts:91-94` | OWASP A04 Insecure Design / A07; CWE-204 (Observable Response Discrepancy); NUT-97 AC-3 vs AC-4; threat B1 | The account bucket is shared by a real account's two spellings, while an unknown identifier's bucket is per spelling. From 2 origins, an attacker can test whether an (email, User ID) pair is one account. A yes proves the email is registered. | Pair-confirmation and existence oracle with linear scaling and no global cap. Each positive test also locks the victim for 15 min. Not reachable today (HS-6). | See Remedy: make the visible lock per spelling, and make the per-account cap silent. Decide it together with C72 (the pair-key option), not as a separate fix-forward. |

### Why Minor and not Major

- **Not reachable** by any party outside the trusted perimeter until HS-6 lifts. Data is synthetic. G8 has not happened.
- **Needs both halves of a pair** and 2 origins. It confirms a guess; it does not list accounts.
- **Already accepted.** D-040 (1)(c) accepted it as SEC-08 before the merge, and the code implements the ACs as written.
- **Why it is not Info any more.** The accepted wording understates it ("no existence oracle"). NUT-117 will remove the
  sign-up oracle that made it look redundant. And the planned SEC-01 (3) per-account key across IPs would carry the
  oracle forward. It therefore needs an owner, a test and an expiry, not just a note.

## Remedy (recommended)

**Decision: accept for now with an expiry. Do not open a `fix/` branch for NUT-97.** A fix now would change AC-3 and
the C72 lockout redesign twice. Recorded expiry: **resolved before the earlier of (i) any HS-6 trigger** (login, reset
request or sign-up reachable without Vercel Authentication; D-040 (3) as amended by D-056 (3)) **and (ii) the G8
decision**. It is also re-checked when NUT-117 merges, because the sign-up email oracle closes then. Owner:
solution-architect designs it within C72 (the pair-key decision, due before the Sprint 3 plan is Ready). The
product-owner amends AC-3. Master corrects the D-040 (1)(c) wording.

**Design that closes the oracle and keeps the 5-per-account bound** (preferred; option (b) of the report, in a form
that cannot leak):

1. **Visible key, per spelling.** The lock that clients can see (`RATE_LIMITED`) is keyed on the normalised identifier
   as typed, in one key space for known and unknown identifiers (today's `unknownIdentifierKey` form for both). A
   spelling's lock then depends only on that spelling's own failures, the same for every account state.
2. **Silent per-account key.** Keep an account-id key with the AC-3 limit (5 per 15 min across both spellings). When
   it is over its limit and the visible keys are not, refuse **as an unknown identifier would**: one Argon2id `hash`
   (rule 4 timing class), no Better Auth verify, no session, `UNAUTHENTICATED` with the invalid-credentials text. No
   password is tested, so the brute-force bound holds, and the answer looks exactly like the one for a pair that does
   not match.
3. **Equal work.** For an unknown identifier, insert and count a decoy row on a separate space (for example the HMAC of
   the identifier under `account-absent`). Every attempt then makes the same number of statements whether or not an
   account matches.
4. **Pair-key option (C72 / SEC-01 (3)).** If the `ACCOUNT_IP` pair key and a higher per-account key across IPs
   (for example 20) are built, that per-account key must follow rule 2 (silent), never `RATE_LIMITED`. Otherwise an
   attacker fills it from about 4 origins through one spelling and probes the other spelling from a 5th.
5. **UX cost to decide (product-owner, ux-expert).** While an attacker holds the silent cap through one spelling, the
   owner who types the other spelling with the right password is told "That ID or password is not right." SCR-04
   copy may need a hint that points to "Reset my password" (STORY-02.04).

**Simpler alternative (option (a) of the report).** Key the account bucket on the spelling as typed and drop the
account-id key. This closes the oracle with a small code change, but the allowance doubles to 10 failures per account
per 15 min (2 spellings × 5), which contradicts AC-3. It needs a product-owner AC-3 change and a decision-log entry.
Acceptable only if the product-owner accepts the doubling. With Argon2id and the common-password check at sign-up, the
online-guessing risk stays low.

**Not sufficient.** "Keep the lock reply identical whatever the spelling" with the current single account-id key. The
lock reply is already identical. The leak is *whether* a lock answer appears for a spelling that was never attempted.

### Tests that prove the remedy (integration, real Postgres, moved timestamps, no sleeps)

| ID | Given / When | Then |
|----|--------------|------|
| T-ENUM-1 | Account A (email `e`, User ID `u`). 5 failures via `e` from IP1. Probe via `u` (wrong password) from IP2. Control: 5 failures via unknown `e2` from IP3, probe via unknown `u2` from IP4 | Both probes give the same `Result` (`UNAUTHENTICATED`, same text, no `retryAfter`), 1 Argon2id op each, the same number of `auth_attempt` rows and statements |
| T-ENUM-2 (SEC-08 case) | 3 + 3 alternating attempts via `e` and `u` from 2 IPs, vs the same against an unrelated (email, User ID) pair | The 6th answer is identical in both runs |
| T-ENUM-3 (bound holds) | 5 failures via `e` from IP1. Attempt via `u` with the **correct** password from IP2 | No session; `UNAUTHENTICATED`; 0 verify calls, 1 hash (spy); then after the window slides, login works (AC-6) |
| T-ENUM-4 (AC-1 regression) | 5 failures via `e` from IP1. 6th via `e` from IP2 | `RATE_LIMITED`, `retryAfter` 900, locked form state, 0 Argon2id |
| T-ENUM-5 (pair-key, if built) | Fill the per-account key across IPs from 4 origins via `e`. Probe via `u` from a 5th | Same answer as the unknown-pair control (T-ENUM-1) |
| T-ENUM-6 (unit, keys) | Visible key of a known account vs `unknownIdentifierKey` for the same string | Same digest space and input. The decoy row exists for unknown identifiers |

**Now (no code change):** QA adds T-ENUM-2 in its current form as a **characterisation test of the accepted residual**
(it asserts today's differing answers), marked to flip when SEC-12 is fixed, the same way AC5-06 is marked to flip in
02.04. Then a later fix of this behaviour has to change the test on purpose.

## Previous Findings (re-review)

| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| NUT-97 security.md SEC-06 | Info | **Corrected** | "No new oracle" stands for one spelling. Across spellings, SEC-12 applies. |
| NUT-118-design SEC-08 | Info | **Superseded by SEC-12 (Minor)** | Same mechanism. Raised for the reasons above. |

## Issues for other roles

| Role | Item |
|------|------|
| master | Correct D-040 (1)(c): "no existence oracle" holds per spelling. A positive pair test proves that the email is registered. Record the SEC-12 expiry (HS-6 trigger or G8, whichever is earlier) under RISK-022 and the HS-6 re-review list. |
| solution-architect | Design SEC-12 into C72: a visible per-spelling key, a silent per-account key, a decoy row, and the rule that no per-account key across IPs may answer `RATE_LIMITED`. Update §8 "Login throttle order", threat row B1 and §15. |
| product-owner | AC-3 amendment for whichever remedy is chosen (silent cap keeps "5 per account"; option (a) doubles it). Re-check when NUT-117 merges (the sign-up email oracle closes then). |
| ux-expert | The SCR-04 copy for the silent-cap case (the right password answered as "not right" during an attack). |
| qa-engineer | Add T-ENUM-2 now as a characterisation test of the accepted residual, marked to flip. T-ENUM-1..6 arrive with the fix. |
