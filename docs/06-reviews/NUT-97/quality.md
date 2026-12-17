# Review Report — NUT-97 (STORY-02.05) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-97-login-lockout-signup-throttle` (PR #100) |
| Commit reviewed | `bd16fd0` |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** (1 Major) |

## Summary
The throttle core is correct against every binding ruling, and it is well built:
- **Counting.** Login counts only rows whose `success` is not true. In-flight and refused rows count. A request is refused when the count is greater than 5 (`throttle.ts:145`). A success marks only its own rows, by id, and never resets or deletes anything.
- **Window.** The boundary is exclusive (`gt`, `auth-attempt-repository.ts:41`).
- **Response.** `RATE_LIMITED` is 429 in `errors.ts`, with a fixed `retryAfter` of 900 or 3600 and no header.
- **GLOBAL.** The reservation is inserted as `true`, counted including itself, and released on every outcome that is not a created user, including an over-cap refusal.
- **Fail closed.** A failed insert, count, account read or reservation gives one `auth.throttle.failed`, then `INTERNAL`, with 0 Argon2 operations. Bookkeeping failures log `auth.throttle.bookkeeping_failed` and never change the answer.

The locked UI follows the 4.7.2 field table: the User ID stays editable, the password is natively `disabled` with its value kept, the button is `aria-disabled` and focusable, and a locked form sends nothing.

**Blocking issue (QLT-01):** case folding can make a malformed identifier longer than the cap. `"İ".toLowerCase()` is 2 UTF-16 units. A 128 to 254 character identifier of `U+0130` passes the over-length check, then makes `hashKey` throw, so the throttle fails closed. Anyone can therefore turn a log-in into the 500 text and an error-level `auth.throttle.failed` line. Before this PR that input got the invalid-credentials answer (NUT-18 AC-3, NUT-97 AC-4). I reproduced it in a scratch copy of the PR head.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 6 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read by SHA | `git -C wt-s2-dev3 diff origin/master...bd16fd0` (86 files) | Full read of `throttle.ts`, the repository, `keys.ts`, `client-ip.ts`, `request-ip.ts`, the login and auth services, `actions/auth.ts`, `result.ts`, `errors.ts`, the migration and the UI (`use-login-form`, `password-field`, `auth-submit-button`, `auth-outcome`); test lists of the unit, integration and e2e files |
| Targeted unit tests, PR head | scratch copy (`git archive bd16fd0`, copied `src/generated`, `node_modules` junction, own Vite cache dir), `vitest run --maxWorkers=1` on `throttle`, `login-service`, `auth-service`, `rate-limit/*`, `rate-limits`, `result`, `errors`, `auth-lock`, `auth-outcome`, `actions/auth` + 1 repro test | **12 files, 242 passed, 0 failed** (vitest 5.1.2). No integration, e2e, coverage or full suite (brief) |
| QLT-01 repro | scratch `qlt-repro.test.ts`: `throttleLogin({ identifier: "İ".repeat(128), findAccountId: nobody })` | **Rejects with `ThrottleUnavailableError`**; `logError("auth.throttle.failed", { key_type: "ACCOUNT" })` called. `node -e`: `"İ".repeat(254)` is 254 characters, 508 after `toLowerCase()` |
| Library-limiter string (AC-15) | `git grep "Too many tries in a short time" origin/master / bd16fd0 -- src e2e tests` | Absent on both, so the Dev Record's "nothing to delete" is confirmed |
| Sign-up keys cannot grow | `registerSchema`: `z.email()` (ASCII), username `USERNAME_PATTERN`, max 20 | Safe: QLT-01 affects only the login unknown-identifier key |
| Full suite, coverage, e2e | not run (brief) | PR Dev Record: 3440 passed, coverage thresholds met, e2e green after fixes (developer's evidence, not re-verified) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `src/server/services/login-service.ts:96` with `src/server/rate-limit/keys.ts:34`, `:61` | NUT-97 AC-4, QA-OQ-7 ("the key derivation never receives a string longer than `IDENTIFIER_MAX_LENGTH`"), NUT-18 AC-3 | `isOverLimit` measures the raw identifier, but `unknownIdentifierKey` hashes `trim().toLowerCase()`, which is longer for `U+0130` (1 to 2 units). An identifier of 128 to 254 `İ` passes the check. `hashKey` then throws `RangeError` inside `failClosed`, so the answer is `INTERNAL`. The IP row is already written | Any visitor can get the 500 text instead of the invalid-credentials answer for a malformed value (a regression of NUT-18 AC-3 and the AC-4 "identical response"). Each such request also writes an error-level `auth.throttle.failed`, the "throttle is down" signal, so monitoring can be flooded with false alarms. Fails closed: no bypass | Check the normalised form before the throttle. Fold once in `loginUser` and refuse over-length as `malformed` (no row, no hash, as QA-OQ-7 says), then pass the folded value on. **Test:** `loginUser({ identifier: "İ".repeat(128), password })` gives `invalid_credentials`, writes no `auth_attempt` row and no `auth.throttle.failed` (unit and `auth-login.test.ts`) |
| QLT-02 | Minor | `src/server/services/throttle.ts:136`, `:206` | QA-OQ-4 ("`key_type` when known") | `progress.keyType` is still `IP` (from the previous step) when `findAccountId` throws, so `auth.throttle.failed` blames the `IP` key for a failed account read. On `ci` and `local` it carries no key | Misleading triage: an `app_user` read failure looks like a throttle-table failure on the IP key | Clear the field before the read: `context.progress.keyType = undefined;` before `input.findAccountId()` (or record a fixed `reason: "account_read"`). Assert the logged fields in "fails closed when the account read throws" (`throttle.test.ts:283`) |
| QLT-03 | Minor | `src/server/services/throttle.ts:247-249` | Architecture v1.0.15 §8 ("every later outcome other than a created user ... thrown error ... sets it to `false`") | If the `GLOBAL` insert succeeds and its count then throws, `failClosed` answers `INTERNAL` but never releases the reservation. It stays `true` for 24 h | Each transient database error at that point uses up one of the 30 daily sign-ups for a day. Fails closed and is rare, but the architecture text asks for a release | In `throttleSignup`, wrap the `GLOBAL` step. On a throw after the insert, `await settleAttempts({ kept: [], reservations: ids }, false)` and rethrow. `recordStep` needs to return the ids it inserted before the failure. **Test:** count rejects after insert on `preview`, then the row is `false` and the answer is `INTERNAL` |
| QLT-04 | Minor | `src/server/services/throttle.ts:246`, `src/server/rate-limit/client-ip.ts:85` | AC-12 ("`APP_ENV=preview`, later production"), AC-13, architecture §8 table | "Hosted" is written as `APP_ENV === "preview"` in two places. When a `production` value joins `APP_ENVS`, the `GLOBAL` cap turns **off**, a missing IP gets **no** key, and loopback becomes exempt. The default is fail open | A latent trap: adding production silently disables two security controls, and no test would fail | One predicate in one place, fail closed for any environment that is not explicitly local: `export const isHostedEnv = (e: AppEnv) => e !== "local" && e !== "ci";`. Use it in both places, and test it with every `APP_ENVS` member |
| QLT-05 | Minor | `src/components/auth/password-field.tsx:81-91` | AC-1 (ux-spec 0.9.5 §4.7.2 Tab order: "User ID, then (password skipped while disabled), then Log in button") | The show-password toggle stays enabled while the field is locked. Tab therefore goes User ID, then "Show password", then Log in, and the toggle still reveals the disabled field's value | QA AC1-14 and AC19-04 assert the 4.7.2 tab sequence and will fail. A control with no purpose sits in the tab order | `disabled={lockedBy !== undefined}` on the toggle button, and reset `visible` to `false` when locked. Add it to `auth-lock.test.tsx` |
| QLT-06 | Minor | `src/components/auth/use-register-form.ts` (refusal path), `password-field.tsx:53` | AC-15 (ux-spec §4.7.3 Behaviour: "password in client state only; toggle back to hidden") | After a `RATE_LIMITED` sign-up, a password that was shown stays shown. Nothing resets the field's internal `visible` state | QA AC15-03 expects the type to be `password` with the toggle hidden after the refusal | Let `PasswordField` take a reset signal (for example a `hideSignal` key or prop) that the register form changes on every server refusal, or lift `visible` into the form hook |
| QLT-07 | Minor | `tests/integration/rate-limit.test.ts:79`, `:239-253` | Test adequacy (AC-5, AC-13) | (a) `expect(operations()).toEqual([operations()[0], before])` compares the hash count with itself, so a `hash` call on the refused attempt would pass. (b) "an IPv6 address is one key per /64" passes already-parsed, **different** `/64` strings (`2001:db8:1:2:0::/64`, `…:1::/64`, …), so every attempt has its own key and the test expects `FAILED`. It would pass if /64 reduction were removed. /64 is covered only by unit tests | Two assertions that cannot fail give false confidence on the "0 Argon2" and "/64" rules | (a) Capture `const [hashes, verifies] = operations()` before the 6th attempt and assert both are unchanged. (b) Send raw addresses through `parseClientIp` (or the `request-ip` seam): 5 hosts in one /64, then a 6th host in the same /64 is `LIMITED` and a host in another /64 is `FAILED` |
| QLT-08 | Info | `src/components/auth/use-login-form.ts:49-54` with `keep-focus-on-press.ts` | ux-spec 4.7.2 Testable ("after click on the button, it is the button"), QA AC1-07 | `keepFocusOnPress` (DEF-019) stops a mouse press from moving focus. A mouse click on Log in while typing the password therefore leaves focus in the password input, and the lock moves it to User ID, not the button. AC-1 is met as worded (it is phrased by where focus is), and the e2e test checks only `focus()` + Enter | QA's click path in AC1-07 will see User ID, not the button | Issue for ux-expert and QA: decide whether the click path follows DEF-019 (the current behaviour, focus never lost) or 4.7.2. No code change proposed |
| QLT-09 | Info | `tests/integration/rate-limit.test.ts:121`, `:134`, `:144`; PR #100 AC table | Traceability (CLAUDE.md §6 rule 3) | Some test names cite the wrong ACs: the window tests say "AC-7" (it is AC-6), and the parallel test says "AC-2" (AC-5 / AC-14). The PR table puts the locked UI under "AC-18, AC-19" and the env secret under "AC-20" (they are AC-1, AC-19 and AC-18 (b)) | Misleads the QA mapping and the gate evidence | Cross-ref reviewer-standards. Rename them when the developer next touches the code |
| QLT-10 | Info | `src/server/services/throttle.ts:104`, migration `attempted_at DEFAULT CURRENT_TIMESTAMP` | QA-OQ-6 (exact boundary, Sev-4 class) | The window cut-off comes from the Node clock (`new Date()`), while `attempted_at` comes from the database clock. The "exactly 900 s is outside" rule holds only to within the skew between the two clocks | Only at the boundary second (Sev-4 per the ruling). Recorded so that QA does not chase a flaky exact-second test on hosted environments | No change needed. If ever wanted, count with `since` from the database (`now() - interval`), which needs raw SQL and is out of scope under D-018 |
| QLT-11 | Info | whole throttle | — | Good practice: the decision is generic in action and limits (ready for `VERIFY_RESEND` and `RESET_REQUEST`), `success` is settled by row id and never by key, the decision and the bookkeeping are separated, the fail-closed wrapper logs a single line, the key spaces stop an unknown identifier from colliding with an account id, and there are real-Postgres race tests for the 30-user cap (36 parallel sign-ups) | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`login-service.ts:96`, `keys.ts:34`)
```ts
if (isOverLimit(input)) return refused("malformed");          // raw length
const routed = routeIdentifier(input.identifier);             // trimmed, not folded
...
unknownIdentifierKey(input.identifier)  // value: identifier.trim().toLowerCase()  -> may exceed 254
hashKey(...)                            // throws RangeError -> failClosed -> INTERNAL
```
**Suggested**
```ts
const routed = routeIdentifier(input.identifier);
const folded = routed.value.toLowerCase();
// The key is derived from the folded form, so the cap applies to it (QA-OQ-7, #74).
if (isOverLimit(input) || folded.length > IDENTIFIER_MAX_LENGTH) return refused("malformed");
```
Repro (scratch, PR head): `throttleLogin({ identifier: "İ".repeat(128), findAccountId: () => Promise.resolve(undefined), ... })` rejects with `ThrottleUnavailableError` and logs `auth.throttle.failed { key_type: "ACCOUNT" }`.

### QLT-03
**Suggested** (sketch)
```ts
const global = hosted ? await recordReservation(context) : { ids: [], tripped: undefined };
// recordReservation: insert; then try { count } catch (e) { await settleAttempts({ kept: [], reservations: [id] }, false); throw e; }
```

### QLT-04
```ts
// src/server/config/env-schema.ts
/** Every environment except the two nobody else can reach is hosted (fail closed for new ones). */
export function isHostedEnv(appEnv: AppEnv): boolean {
  return appEnv !== "local" && appEnv !== "ci";
}
```
</details>

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 6th attempt refused, `retryAfter` 900, no session, locked UI per 4.7.2 | `rate-limits.ts:49` (limit 5, `failures`), `throttle.ts:145` (`> limit`), `login-service.ts:121-124`, `actions/auth.ts:123-125`, `use-login-form.ts`, `password-field.tsx`, `auth-submit-button.tsx`, `en.json` | `rate-limit.test.ts:72`, `throttle.test.ts:128`, `actions/auth.test.ts:420`, `auth-lock.test.tsx`, `auth-outcome.test.ts`, e2e `nut-97-login-lockout.spec.ts` (fields, no request, focus, reload) | **Met.** UI nuances: QLT-05 (tab order), QLT-08 (click focus) |
| AC-2 per-IP key, same answer | `throttle.ts:205`, `ipKeys` | `rate-limit.test.ts:221`, `throttle.test.ts:134` | **Met** |
| AC-3 one `ACCOUNT` key per account, one indexed read | `keys.ts:28`, `user-repository.ts:21` (`findUnique`), `login-service.ts:110-113` | `rate-limit.test.ts:94`, `:104`, `throttle.test.ts:146`, `login-service.test.ts:90` | **Met** |
| AC-4 unknown identifier keyed on its normalised form, same answer | `keys.ts:33`, separate key space `identifier` | `rate-limit.test.ts:94`, `throttle.test.ts:161`, `:171` | **Met, except QLT-01** (a malformed identifier whose case fold is over 254 gives `INTERNAL`) |
| AC-5 IP, then read, then ACCOUNT; insert-then-count; 0 Argon2 on refusal | `throttle.ts:204-211`, repository autocommit statements | `throttle.test.ts:177`, `:189`, `login-service.test.ts:55`, `rate-limit.test.ts:72` (verify only, QLT-07a), `:144` | **Met** |
| AC-6 window slides; success never counts or resets; boundary exclusive | `auth-attempt-repository.ts:41` (`gt`), `:42` (`success: false` filter), `settleAttempts` by id | `rate-limit.test.ts:83`, `:121`, `:134`, `throttle.test.ts:200`, `:212`, `:257` | **Met** (QLT-10 note) |
| AC-7 isolation | per-key hash | `rate-limit.test.ts:112`, `throttle.test.ts:220` | **Met** |
| AC-8 `auth.login.throttled` with `key_type` only; same answer per key, 900 | `login-service.ts:122`, `log-event.ts` `key_type` typed as the enum | `login-service.test.ts:65`, `:74`, `actions/auth.test.ts:420` | **Met** |
| AC-9 IP 10/60 min, 3600, no user, 0 Argon2, exclusive boundary | `rate-limits.ts:61`, `throttle.ts:236-243` | `rate-limit.test.ts:301`, `throttle.test.ts:306`, `:321`, `actions/auth.test.ts:162` | **Met** |
| AC-10 / AC-11 EMAIL / USERNAME 5/60 min | `rate-limits.ts:62-63`, `keys.ts:37-43` | `rate-limit.test.ts:273`, `:288`, `throttle.test.ts:335`, `:348` | **Met** |
| AC-12 GLOBAL 30/24 h, hosted only, reservation, 3600 | `throttle.ts:246-258`, `repository insertAttempt(…, true)`, `markAttemptsFailed` | `rate-limit.test.ts:348` (36 parallel, ≤ 30, kept = created), `:363` (release), `throttle.test.ts:402`-`:475` | **Met.** QLT-03 (no release on a count throw), QLT-04 (`=== "preview"`) |
| AC-13 client IP parsing; preview shared key; local/ci no key | `client-ip.ts`, `request-ip.ts` | `client-ip.test.ts`, `throttle.test.ts:230`, `:241`, `rate-limit.test.ts:377` | **Met.** Loopback exemption on local and ci only (Dev Record 2) is a reasonable test-infrastructure rule. The integration /64 test is vacuous (QLT-07b) |
| AC-14 register order; throttle before every lookup and hash | `auth-service.ts:71-96` (age check, which is Zod-class per AC-15 precedence, then throttle, then `createAccount`) | `auth-service.test.ts:72`, `:149`, `throttle.test.ts:484` | **Met** |
| AC-15 same answer, final copy, one log event, no email, library string removed | `actions/auth.ts:55-58`, `en.json` (exact string), `auth-service.ts:86` | `auth-service.test.ts:86`, `:104`, `rate-limit.test.ts:315`, e2e register block | **Met** (string absence verified on `origin/master`). QLT-06 (toggle not reset) |
| AC-16 sign-up window slides | as AC-9 | `throttle.test.ts:379` | **Met** |
| AC-17 purge on write via query builder, `Date` cutoff, no raw data stored | `throttle.ts:102-111`, `auth-attempt-repository.ts:66` | `rate-limit.test.ts:159`, `:180`, `throttle.test.ts:266`, `:294` | **Met** (a purge failure is logged and does not refuse) |
| AC-18 (a) migration; (b) secret in base schema, ≥ 32, ≠ `BETTER_AUTH_SECRET`; (c) `ErrorDetails`; (d) constants, no header | migration `20261215180000_auth_attempt`, `env-schema.ts:64`, `:72`, `errors.ts:24-67`, `result.ts:29-47`, `rate-limits.ts:40-43`, no `Retry-After` anywhere in `src/` (grep) | `env.test.ts`, `result.test.ts`, `errors.test.ts`, `rate-limits.test.ts`, `actions/auth.test.ts:189`, `:434` | **Met** (`reason` left out, as allowed) |
| AC-19 a11y | UI above | e2e axe light and dark (developer); QA AC19-* | **Not verified by me** (QA's lane); QLT-05 affects the tab order |
| AC-20 exit criterion | process | — | n/a (master) |

## Issues for other roles
- **ux-expert / qa-engineer:** QLT-08. Should a mouse click count as "focus on the button", given DEF-019 `keepFocusOnPress`? 4.7.2's Testable row and the DEF-019 behaviour disagree.
- **reviewer-standards:** QLT-09 (AC numbering in test names and the PR table).
- **solution-architect:** QLT-04. Please define "hosted" once (fail closed for any future `APP_ENV`), so production cannot inherit fail-open defaults.

## Previous Findings (re-review only)
n/a (round 1).
