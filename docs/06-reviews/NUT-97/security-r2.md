# Review Report — NUT-97 (STORY-02.05) — Security, round 2 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (delta re-review) |
| Base…branch | `34ea7a6..075bebe` on `feat/NUT-97-login-lockout-signup-throttle` (PR #100) |
| Commit reviewed | 075bebe (CI 49706162937 green) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary

All four round-1 items are fixed, and each fix is tested. DEF-030 and DEF-032 are fixed without weakening any
control. The DEF-030 cap does not change the enumeration or timing posture: the refusal depends only on the
submitted string, and no account can hold such a value. The new event `auth.throttle.fault` carries `key_type`
or nothing. The `.gitleaksignore` entry is one exact fingerprint of a synthetic fixture. It matches the file's own
rule, and the fixture is now low-entropy. I found no new Blocker, Critical, Major or Minor issue. There are three
new Info items. My position on SEC-05: no code change in this PR, but master should name sign-up explicitly in
the HS-6 scope at the gate (C70).

| Severity | Count (new this round) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 (SEC-09, SEC-10, SEC-11) |

## Checks Run

| Check | Command / source | Result |
|-------|------------------|--------|
| Delta read by SHA | `git log --graph 34ea7a6..075bebe`; `git show` of 4edf0c7, 64963bc, b3242bf, 2b7e0b6 and 075bebe; full reads at 075bebe of `throttle.ts`, `keys.ts`, `login-service.ts` (head), `env-schema.ts` (changed parts), `log-event.ts`, and the new tests | Findings below |
| Merge commits | `git show --cc 45bb760`, `git show --cc b44ad00` | The only hand resolution is one test import (`ac6-health.test.ts`). The rest is master content already reviewed in #102, #113 and #115 |
| `client-ip.ts` refactor (`mappedIpv4`, `isHostedEnv`) | Scratch copies of the file at 34ea7a6 and at 075bebe (`.claude/tmp/sec-nut97-r2/`), Node 24; 21 header forms × 3 environments | **0 differences in 63 cases** (mapped dotted and hex, `::1`, `::`, scoped, multi-value, upper-case, `::ffff:0:a.b.c.d`, `::fffe:`) |
| Case-folding growth (DEF-030) | Every code point through `String.prototype.toLowerCase` | Only **U+0130** grows (1 → 2 units), so the folded-length check covers every case |
| Sign-up email / User ID cannot reach the `hashKey` guard | `z.email()` from the worktree's zod 4.6.7; `USERNAME_PATTERN` = `/^[A-Za-z0-9_]+$/` | `z.email()` refuses `İ@…`, `é@…`, `K@…` and an `İ` in the domain. Sign-up keys are ASCII ≤ 254, so the `RangeError` guard (`keys.ts:61`) cannot be reached from any input. It stays as defence in depth |
| PRF-02 count cap (security side) | `auth-attempt-repository.ts:44` `take: cap`; `rate-limit.test.ts:148-169` on real Postgres (CI) | `min(n, limit+1) > limit` ⇔ `n > limit`, so the decision is exact and the cap cannot under-count below the limit |
| SEC-02 rule | Copy of `isStrongSecret` in the scratch probe | Refused: 32 spaces, `a`×32, `abcdefg`×6, the 31-character fixture. Accepted: `abcdefgh`×4, hex alphabet ×2, the 32-character fixture (see SEC-10) |
| SEC-04 vector | Independent HMAC in the probe: the message built byte by byte (`ACCOUNT`, 0x00, `account-id`, 0x00, `acct-0001`), the key as UTF-8 bytes | `9ac0ebef…481315a`, equal to the literal in `keys.test.ts` |
| Secret scan | gitleaks, trufflehog and semgrep are **not installed** locally. CI job `security` (Gitleaks action v3.0.0, npm audit, Semgrep) **passed** on 075bebe. Local check: a grep of the lines added by the 5 fix commits for secret/token/password/key/PEM/connection-string patterns, with values redacted | No real secret. Hits are labelled fixtures (`keys-test-only-secret-not-a-real-secret-0000`, `"abcdefgh"` repeats), `CURRENT_PASSWORD = "current-password"` (an `autocomplete` token), and the `.gitleaksignore` line |
| `.gitleaksignore` entry | `git show 4edf0c7:tests/acceptance/nut-97/ac18-env-result-config.test.ts` lines 82-86; `git show 075bebe:.gitleaksignore` | See "Gitleaks entry" below: confirmed |
| Dependency audit | `git diff --stat 34ea7a6 075bebe` | No `package.json` or lockfile change. Audit not needed (CI npm audit green) |
| Docs | wt-status: architecture v1.0.22 §9.3 catalogue, §8 fail closed; D-040; gate-log C70; RISK-022 | `auth.throttle.fault` is catalogued. Sign-up griefing (round-1 SEC-05) is **not yet** in §15, RISK-022 or the HS-6 wording |
| Full suite, build, e2e | Not run (brief constraint) | Relied on the PR Dev Record and CI 49706162937 |

## Previous Findings (re-review)

| ID | Prior severity | Status | Evidence |
|----|----------------|--------|----------|
| SEC-01 (= QLT-04) | Minor | **Fixed** | `env-schema.ts:16` `HOSTED: Readonly<Record<AppEnv, boolean>>` with every key listed, so a new `APP_ENV` fails to compile until it is classified. Both throttle sites use it: `client-ip.ts:94` and `throttle.ts:294-297` (`recordDailyCap`). No `"preview"` literal is left in the throttle (QA AC12-05 pins this). `throttle-login.test.ts:173-180` loops over `APP_ENVS` and asserts that exactly `["local","ci"]` are relaxed. Runtime residual: SEC-09 (Info) |
| SEC-02 | Minor | **Fixed** | `env-schema.ts:41-46, 87, 93`: trimmed length ≥ 32 and ≥ 8 different characters, for both secrets. The issue reports the variable name only. `env.test.ts` covers blank, spaces in the middle, `a`×40, `ab`×20 and `abcdefg`×6 for both names, and asserts the value is not in the message. Floor note: SEC-10 (Info) |
| SEC-03 (= QLT-02) | Info | **Fixed** | `throttle.ts:275` sets `progress.keyType = "ACCOUNT"` before `findAccountId`. `throttle-login.test.ts:225-232` asserts exactly `{ key_type: "ACCOUNT" }`. On sign-up the step is set per key inside `recordAndCount`, so a `GLOBAL` failure is logged as `GLOBAL` (`throttle-signup.test.ts:48-58`) |
| SEC-04 | Info | **Fixed** | `keys.test.ts`: the literal digest is checked against `hashKey` and against an inline `createHmac` over UTF-8 `Buffer`s. I reproduced it independently (Checks Run) |
| SEC-05 | Info | **Open, routed (no code change)** | Position below |
| SEC-06 to SEC-08 | Info | Accepted (unchanged) | The delta does not touch the enumeration paths, `e2e/support/db.ts` reachability (`withDb` refactor only) or the redaction pin |

## Specific checks requested

**DEF-030 (folded-length cap, `login-service.ts:130-131`): the enumeration and timing posture is unchanged, and
the cap is an improvement.**
- *Oracle:* the refusal is a pure function of the submitted string. No account can have a folded identifier over
  254: User IDs match `/^[A-Za-z0-9_]+$/`, and `z.email()` accepts ASCII only (probed). So the answer can say
  nothing about any account. The answer is `invalid_credentials`, the same as for a wrong password, and the log
  line is the same `auth.login.failed {reason: "malformed"}` as the existing over-length refusal (#74).
- *Timing:* this is the fast path (no row, no read, no Argon2id). It is the same class as the raw over-length
  refusal that already existed, and it is told apart by input shape only, never by account state.
- *Throttle bypass:* none. A refused request never reaches a password check, so writing no row gives an
  attacker no guesses.
- *Before the fix:* the same input threw `RangeError` → `INTERNAL` plus an error-level event. Anyone could
  trigger that cheaply to make noise in error alerts. That path is now closed. The `hashKey` guard can no longer
  be reached from login or sign-up (Checks Run), and if it ever is, it fails closed as `auth.throttle.fault`.

**DEF-032 (reservation release, `throttle.ts:192-207`).** When the `GLOBAL` count throws after the insert,
`countWithinLimit` releases that row through `settleAttempts` (whose own failure is caught and logged as
`auth.throttle.bookkeeping_failed`). It then rethrows the original error, so the request still fails closed
with one `auth.throttle.failed {key_type: "GLOBAL"}`. Only the hosted-cap row is passed as a reservation
(`reservation ? id : undefined`). An identifier count that throws reserves nothing (test at
`throttle-signup.test.ts` "does not touch a reservation…"). If the release also fails, the row stays `true`,
which over-counts. That is fail closed, and it needs a store fault (tested). This narrows SEC-05's `GLOBAL`
exposure, because transient faults no longer use up daily sign-ups.

**`auth.throttle.fault` (`throttle.ts:88-110`).** It is emitted from the same `failClosed` call as
`auth.throttle.failed`, with `{ key_type }` or `{}`. The caught error object, its message and its stack are
never logged: the test passes a `RangeError("secret-detail-203.0.113.9")` and asserts the exact field set.
`key_type` is typed as the Prisma enum through `LogFields`, so no free text fits in it. The `LogFields` pin
(`code, key_type, reason, status`) is unchanged. The fault-or-store split carries no personal data. The
architecture accepts it as a diagnostic hint only (v1.0.22 §9.3: a driver `TypeError` may log `fault` for an
outage, with the same fail-closed outcome). I agree.

**Gitleaks entry (075bebe).**
- *Synthetic, opens nothing:* the value flagged at `4edf0c7:tests/acceptance/nut-97/ac18-env-result-config.test.ts:84`
  is `"0123456789abcdef".repeat(8).slice(0, length)`, the hex alphabet in order, built inside a boundary test. It
  is not used as a key in any workflow, script or `src/` file (`git grep` at 075bebe: the same alphabet appears
  only in `env.test.ts` `VARIED_32` and a QA junk-alphabet helper, both test-only). No rotation is needed.
- *Exact fingerprint:* `4edf0c7e08853c66fd4d85516d6da6167bbe6622:tests/acceptance/nut-97/ac18-env-result-config.test.ts:generic-api-key:84`.
  That is the full commit SHA, the path, the rule ID and the line. Line 84 is the flagged line (checked by
  `git show`). There is no glob, no path-only entry and no rule-wide entry, as the file's header requires ("Do not
  add a pattern or a path here"), and it has the same form as the two earlier entries.
- *Fixture now low-entropy:* `"abcdefgh".repeat(8).slice(0, length)` has Shannon entropy 3.00 bits per
  character, against 4.00 before and the generic-api-key threshold of 3.5. The CI Gitleaks step passed on
  075bebe. The test keeps its meaning: 31 characters are refused and 32 accepted, with SEC-02's 8-character
  floor exactly met.

**SEC-05 (sign-up griefing), position for master / C70.** This is not a defect of this PR and needs no code
change (D-039 (1), D-040 (4)). The exposure is unchanged by the delta (DEF-032 slightly narrows `GLOBAL`). It
is acceptable for v1.0 **only** behind the Vercel Authentication perimeter, on the same basis as RISK-022.

The gap is in the wording. D-040 (3) and architecture §15 name "login or reset request" as the routes HS-6
covers. They do not name sign-up. Without sign-up in that list, a deployment that exposes only `/register`
could arguably pass the HS-6 trigger. Two attacks would then be open:
- 5 attempts lock a victim's email or User ID out of sign-up for 60 min.
- Anyone able to submit 30 valid sign-ups a day (3 IPs × 10) blocks **all** sign-ups for 24 h.

I recommend that the gate record:
- **(a)** HS-6 continues after the C48 lift (C70 (a)).
- **(b)** The HS-6 trigger and its re-review scope read "login, reset request **or sign-up**", and cover the
  `EMAIL`/`USERNAME` 60-min lock and the `GLOBAL` 24-h cap.
- **(c)** RISK-022, or a sibling risk, carries the sign-up items.

This report cites RISK-022 / D-040 for the login hammering lockout, as C70 (b) asks, and raises no new finding
for it.

**HS-6 continues (C70): confirmed from the code.** The delta changes neither the account-lock arithmetic
(`IP` = `ACCOUNT` = 5 per 15 min, `rate-limits.ts`) nor the insert-every-`ACCOUNT`-row behaviour
(`throttle.ts:270-284`, `ip.tripped ?? account.tripped` after both steps). So D-040 (1)(a) still holds as
written until NUT-118 AC-D: one IP can keep any number of known accounts locked. The C48 lift must not lift
HS-6.

## Findings (new this round)

| ID | Severity | OWASP / CWE | File:line | Issue | Fix |
|----|----------|-------------|-----------|-------|-----|
| SEC-09 | Info | A05; CWE-1188 | `src/server/config/env-schema.ts:19`; `src/server/auth/origins.ts:46,51`; `src/server/email/email-policy.ts:24,33` | `isHostedEnv` returns `HOSTED[appEnv]`. For a value outside the map that is `undefined`, which reads as falsy, so the environment is treated as relaxed. This is safe because `getEnv()` parses `APP_ENV` with `z.enum(APP_ENVS)`, so no such value reaches the function. Outside the throttle, `origins.ts` (`LOCAL_ORIGINS` trusted unless `"preview"`) and `email-policy.ts` keep the round-1 pattern "`preview`, otherwise relaxed". These lines predate this PR and none is reachable today. | Optional, for this PR: `return HOSTED[appEnv] !== false;` (deny by default at runtime too). Architect: when `production` joins `APP_ENVS`, put `origins.ts` and `email-policy.ts` on the same exhaustive map, and add this to the §8 or §9.5 checklist for the HS-4 lift. |
| SEC-10 | Info | A02; CWE-521 | `src/server/config/env-schema.ts:41-46` | The SEC-02 rule guards against typos and placeholders. It is not an entropy check: `"abcdefgh".repeat(4)` passes, and the boundary fixture relies on that. Real strength still depends on the human step C67: a fresh `openssl rand` value in Vercel Preview, different from `BETTER_AUTH_SECRET`. | None in code. C67 stays with Santhosh. |
| SEC-11 | Info | — | PR #100 body | The "QA and existing tests edited" paragraph still says the AC18-05 fixture "has 16 different characters". Since 075bebe it has 8. Row 21 of the table is correct. | Developer: correct that sentence in the PR body. No code change. |

## Issues for other roles

| Owner | Item |
|-------|------|
| master (NUT-97 gate, C70) | Record that HS-6 continues after the C48 lift. Extend the HS-6 trigger and re-review scope to sign-up (`EMAIL`/`USERNAME` 60 min, `GLOBAL` 24 h): SEC-05 position (b), (c) |
| solution-architect | SEC-05: add the sign-up griefing items to the §15 residual row and HS-6 wording, next to RISK-022 (round-1 request, still open). SEC-09: the exhaustive-map rule for `origins.ts` and `email-policy.ts` when `production` is added |
| developer | SEC-11 PR-body sentence. SEC-09 one-line hardening (optional) |
| Santhosh | C67 unchanged: fresh random `RATE_LIMIT_HMAC_SECRET` in Vercel Preview before the first sync. Note that a weak or blank value now stops the app at boot (fail closed) |
