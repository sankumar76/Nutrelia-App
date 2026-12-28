# Review Report — NUT-117 — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-117-email-verification` (PR #171) |
| Commit reviewed | `277080706000fda417e618714a1f87a8fb710c81` |
| Date | 2026-12-27 |
| **Verdict** | **REQUEST CHANGES** (QLT-01 only) |

## Summary
The change is correct where it matters most. Sign-up never creates a session. A new and an existing email get one
constant `Result`, and the wire test compares status, headers and body. `verifyEmail` is called without headers, so
the AC-3 signed-in case cannot change the outcome or touch the session. The resend order is Zod, then the throttle
(IP, then EMAIL), then the library. Every library fault is rethrown with a fixed text. The `profile.written` →
`onCreated` signal counts a user only when `signUpEmail` returned without an error, so a rolled-back transaction
can never be settled as a success. One AC-10 deviation needs a fix or a ruling: the banner's rate-limit and failure
texts are in a separate `role="alert"`, not in the banner's one polite status region (QLT-01). The rest are test
gaps and one misleading screen in an edge case. I do not repeat the security findings (SEC-01, SEC-02 with the
`recordAndCount` defect, SEC-07). QLT-04 adds the test that would have caught that defect.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...HEAD` in `wt-s3-dev117` (93 files); full content of the changed server, action and client files, plus callers `throttle.ts`, `auth-attempt-repository.ts`, `rate-limit/keys.ts`, `guards.ts` | Reviewed. Untracked `e2e/zz-ff-diag.spec.ts` ignored |
| Library behaviour | Read `node_modules/better-auth/dist/api/routes/{email-verification,sign-up}.mjs` (1.7.30) | Duplicate email (`autoSignIn: false`): hash, no write, no mail, synthetic answer. Sign-up mail via `queueAfterTransactionHook`, so it is queued only after commit. No-session resend: 500 ms floor, sends only for an unverified account. `verifyEmail` checks `userId` against the current account. `logger: { disabled: true }` silences the library's "existing email" log line, which contains the address |
| Unit tests of the story (targeted) | `bash .claude/tmp/locked3.sh rev117-qlt <wt-s3-dev117> … npx vitest run <14 NUT-117 unit files>` | **Not run.** Queued at 18:19. build-lock-3 was still held by `qa255-b5` (since 17:53) with `g5-117`, `reviewer-security-117` and `rev117-perf` ahead of it at 19:23, so I withdrew it. See "Test run" below |
| Full suite, e2e, coverage | Not re-run (build-lock-3 is shared by the whole team; the reviewer brief asks for reading first) | Developer evidence on `2770807`: `npm test` 239 files, 6655 passed; e2e on 3 engines 2462 passed, 0 failed (filtered set, not the whole suite); `src/lib` coverage 98.5% statements. Changed `src/components` and `src/server` files have no coverage figure in the Dev Record |
| Approved deviations, test adequacy | Read the tests named in the Dev Record | All four adequate; see the table at the end |

### Test run
**I did not run any test in this review** (build-lock-3 queue, above). The verdict rests on reading the code and
the tests. For the test result it relies on the developer's quality-loop evidence on `2770807`, which I could not
reproduce, and on the G5 run (`g5-117`, queued on the same lock) that the orchestrator records. None of my findings
depends on a test result: each one is a code or test gap visible in the diff.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `src/components/auth/resend-link.tsx:35-42`, `:72-74`; used by `src/components/auth/unverified-banner.tsx:34` | AC-10; ux-spec 4.9.1 "Messages" row | AC-10 and ux 4.9.1 say the banner holds **one** polite status region (`role="status"`) with four texts: link on its way, can send again, the rate-limit text and "Something went wrong…". `ResendLink` puts only the first two in the status region. The rate-limit and failure texts go into a shadcn `Alert`, which has `role="alert"` (`components/ui/alert.tsx:28`). That is right for SCR-03 (4.8.2 asks for an alert there) but not for the banner. The banner e2e test checks for "no `role=alert` in the banner" only before any press, so this case is untested. | The banner then holds an assertive live region, the thing AC-10 rules out ("not `role="alert"`… announcing would be noise"). Screen-reader users hear the refusal assertively and in a second region. It shows when a person has two tabs open or the server refuses. AC-10 is implemented differently from its text. | Add a `messages: "alert" \| "status"` prop to `ResendLink` (default `"alert"` for SCR-03). The banner passes `"status"`, and the refusal and failure texts then go into the existing `<p role="status">` with no `Alert`. Add a test: mock `resendVerificationAction` to answer `RATE_LIMITED` (and to throw), press the banner button, and assert the status text and that the banner has no `[role="alert"]`. **If the product owner and ux-expert rule that the 4.8.2 alert is intended in the banner**, record the ruling and reword AC-10. Either way, add the test. |
| QLT-02 | Minor | `src/components/auth/use-verify-link.ts:47-58`; `src/components/auth/use-fragment-token.ts:28-35`; `src/components/auth/verify-email-screen.tsx:62-71`, `:94-107` | AC-3 (300 ms, "Checking your link...", focus on the result H1); test adequacy | No automated test covers: the 300 ms with nothing shown, the "Checking your link..." state with its spinner, the `failed` state and its retry, the guard that drops a stale answer (`own !== attempt.current`), and the `hashchange` path for a link pasted into the same tab. The unit tests render only the first state (`renderToStaticMarkup`) and the pure `viewAfterVerify`. The e2e specs assert only final states, because the action answers in under 300 ms. | A regression in the AC-3 loading rule, in the stale-answer guard or in the retry would pass CI. Example: "Checking" flashes on every link, or an old answer overwrites a newer link. | Add a hook test with Testing Library and fake timers. Use a deferred `verifyEmailAction`: assert nothing at 299 ms, `checking` at 300 ms, then `confirmed`. A rejected call gives `failed`, and `retry` calls again. A second token while the first call is in flight makes the first answer ignored. Optionally add one e2e that delays the action POST with `page.route` and asserts the Checking H1 and then focus on the result H1. QA can own the e2e. |
| QLT-03 | Minor | `tests/integration/email-verification.test.ts:131-140`; `tests/integration/auth-register.test.ts:276-289` | AC-1 ("the Argon2id hash runs on both paths") | The duplicate-email tests prove the same bytes, no second user and no mail. Nothing proves that the password is hashed on the duplicate path. That is the library's behaviour under `autoSignIn: false` (only the config value is pinned, in `verification-config.test.ts`). | If a library upgrade or an option change (for example `customSyntheticUser`, or `requireEmailVerification` with `autoSignIn` back on) drops the hash, the NUT-17 SEC-05 timing gap comes back silently. Every response test still passes. | In the integration test, spy on the Argon2 `hashPassword` used by `auth.ts` (`vi.spyOn` on `src/server/auth/argon2`) and assert one call for a new-email sign-up and one for a duplicate-email sign-up. |
| QLT-04 | Minor | `src/config/rate-limits.test.ts:65-69`; `src/server/services/throttle.ts:220` | AC-6, NUT-97 AC-17; test adequacy (cross-ref SEC-02) | The retention invariant ("rows kept 24 h ≥ the longest window") still checks only `LOGIN_LIMITS` and `SIGNUP_LIMITS`; `VERIFY_RESEND_LIMITS` was not added. No test asserts that an action has at most one rule per key type. That is exactly the case `recordAndCount` gets wrong (`keys.find` by key type, the defect in SEC-02). | The long windows that SEC-02 proposes (EMAIL per hour or per day) would be silently ignored by `recordAndCount`, and no test would fail. A window longer than 24 h would be purged early, also with no test failing. | Export the action map (or list the three limits) and test every action: `Math.max(windows) ≤ ATTEMPT_RETENTION_SECONDS`, and either "key types are unique per action" or, after the SEC-02 fix, a `throttle` test with two EMAIL windows where the second one trips. Do the fix and the test in the same change as SEC-02. |
| QLT-05 | Minor | `src/components/auth/send-new-link-form.tsx:62-66`; `src/actions/auth.ts:170-172`; `src/app/(auth)/verify-email/page.tsx:19-27` | AC-6 (session-email rule), ux-spec 4.8.2 "Send a new link" | On `/verify-email` with no fragment, a signed-in unverified visitor types an address. The action ignores it (correct, AC-6) and mails the **session** address. The form then calls `onSent(email)` with the **typed** address, so Check your email says "we have sent a link to {typed address}". The page knows about the session (`getSessionUser()`) but passes only a boolean. | The screen names an address that got no mail. The person waits for a mail that never arrives at that address. Edge case: a signed-in person on this page who types another address. | Pass the session address to the page for an unverified session (`sessionEmail?: string`). When it is set, `SendNewLinkForm` shows "We will send a new link to {sessionEmail}" with no field (or a read-only field) and calls `onSent(sessionEmail)`. A guest keeps today's form. Test: signed-in unverified render shows the session address; e2e or unit checks that Check your email names the session address. |
| QLT-06 | Info | `src/config/rate-limits.ts:75-81` (`EMAIL`, `counts: "all"`); `src/components/auth/use-resend.ts:79-89` | AC-6 | A refused press is also recorded and counted, so with a rolling 60 s window every press during the lockout moves its end. The client starts no cooldown on `RATE_LIMITED`, as ux 4.8.2 asks ("enabled again at once"). With two tabs, a person who presses again within each minute is refused every time. `retryAfter: 60` is still true from the **last** press. | Low: only with two tabs or a script, and the text says "wait a while". | No change for this story. When the architect sets the SEC-02 long windows, decide whether the EMAIL key should count only allowed attempts (`counts: "successes"` with a settle step). |
| QLT-07 | Info | `src/server/services/verification-service.ts:33-40`; `tests/integration/email-verification.test.ts:255-267`; `e2e/nut-117-banner.spec.ts:59-66`, `e2e/nut-117-verification.spec.ts:85-93` | AC-3 signed-in case | Confirmed correct. The library is called with `{ query: { token } }` only, which the unit test pins. The integration test verifies with a real session cookie on the request and the guard flips at once. The banner e2e confirms in a second tab of the same signed-in context. Not asserted: that the session row and the cookie are unchanged after a signed-in verification. The code guarantees this (no headers, `autoSignInAfterVerification: false`). A visitor signed in as **another** user sees "Go to my diary"; the spec allows it. | — | Optional: in the AC-7 integration test, assert `nextState().jar.size === 0` and the session count unchanged after `verifyEmailAction`. |
| QLT-08 | Info (praise) | `src/server/services/auth-service.ts:137-147`, `:187-207`; `src/server/auth/registration.ts:84-88`; `src/components/auth/use-resend.ts:73-104`; `src/components/auth/resend-state.ts:13-15` | — | Good practice. A new user is counted only after `signUpEmail` returns, so the hosted daily cap stays exact under rollback and races. The 5-way same-email race test now expects one answer for all and no orphan user. The resend has a double-press guard (a ref as well as state). The countdown is computed from an end time. Faults are rethrown with fixed text and no `cause`. The tests that changed under "sign-up does not sign in" were changed, not weakened. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`resend-link.tsx`)
```tsx
{error === null ? null : (
  <Alert variant="destructive">…{error === "rateLimited" ? labels.rateLimited : labels.internal}…</Alert>
)}
…
<p role="status" className="text-sm">{statusText(notice, labels)}</p>
```
**Suggested**
```tsx
interface ResendLinkProps { …; readonly messages?: "alert" | "status" }

const errorText = error === null ? "" : error === "rateLimited" ? labels.rateLimited : labels.internal;
{messages === "alert" && error !== null ? <Alert variant="destructive">…{errorText}…</Alert> : null}
…
<p role="status" className="text-sm">
  {messages === "status" && error !== null ? errorText : statusText(notice, labels)}
</p>
// unverified-banner.tsx
<ResendLink email={email} labels={labels.resend} messages="status" />
```
**Test that catches it:** a component test with Testing Library: `resendVerificationAction` resolves
`{ ok: false, error: { code: "RATE_LIMITED", … } }`; click the banner button; expect
`within(banner).getByRole("status")` to have the rate-limit text, and `banner.querySelector('[role="alert"]')` to be
`null`. Repeat with a rejected promise and the failure text.

### QLT-02
A sketch with `@testing-library/react` `renderHook`, `vi.useFakeTimers()`, and a deferred `verifyEmailAction`
mock. Set `location.hash = "#token=a.b.c"`, render `useVerifyLink`, `advanceTimersByTime(0)` (the fragment read),
then `299` (expect `reading`), then `1` (expect `checking`), then resolve with `ok` (expect `confirmed`). Second
case: dispatch `hashchange` with a second token before the first call resolves, resolve the first with
`VALIDATION`, and expect the view to stay `checking` until the second call settles.

### QLT-04
```ts
it("keeps every window within the retention, one rule per key type (NUT-97 AC-17, SEC-02)", () => {
  for (const limits of [LOGIN_LIMITS, SIGNUP_LIMITS, VERIFY_RESEND_LIMITS]) {
    const types = limits.keys.map((key) => key.keyType);
    expect(new Set(types).size).toBe(types.length); // drop once recordAndCount evaluates every rule
    expect(Math.max(...limits.keys.map((key) => key.windowSeconds))).toBeLessThanOrEqual(ATTEMPT_RETENTION_SECONDS);
  }
});
```
</details>

## Reviewer-specific tables

### AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 uniform sign-up | `auth.ts` (`autoSignIn: false`), `auth-service.ts` (`ACCEPTED` for `EMAIL_EXISTS_CODES` and a lost race), `registration.ts` (`onProfileWritten`), `actions/auth.ts` `ok(null)` | `email-verification.test.ts` (no session or cookie, one mail, duplicate: same bytes, no user, no mail), `auth-register.test.ts` (race), `auth-service.test.ts`, e2e `nut-117-answers-a11y` (status, headers and body byte-equal) | **Pass**. Hash on both paths is the library's behaviour and has no test (QLT-03) |
| AC-2 the mail | `verification-mail.ts`, `fragment-token.ts`, `mail-delivery.ts` (`after()`), `auth.ts` (`expiresIn`, `storeIdentifier: "hashed"`) | `verification-mail.test.ts` (fragment, 20,000 B with a 2,048-character token, key stable and opaque, retry reuses it, 409 is an error `Result`), `verification-config.test.ts`, integration (23 h 59 m / 24 h 01 m with fake `Date`; no `auth_verification` row) | **Pass** |
| AC-3 valid link | `verify-email/page.tsx`, `verify-email-screen.tsx`, `use-verify-link.ts`, `use-fragment-token.ts`, `verification-service.ts` (no headers), `contracts/verification.ts` | integration (verify twice, no session, no row, no token or address in logs), unit (no headers), e2e (fragment removed, focus, title, no token in any request, second use, Diary for a session) | **Pass**. Signed-in case correct (QLT-07). The Checking state and retry have no test (QLT-02) |
| AC-4 expired | same; `viewAfterVerify` → `expired` | integration 24 h 01 m; e2e tampered → expired → Send a new link | **Pass** |
| AC-5 no oracle | `badLink()` one `VALIDATION` result; no fragment → no POST | `auth-verification.test.ts`, `verification-service.test.ts` (three codes, nothing logged), integration (tampered, `a.b.c`, deleted user), e2e (no-fragment visit makes no POST) | **Pass**. Nothing is logged at all (decision 1; #166) |
| AC-6 resend, 60 s | `actions/auth.ts` `resendAddress`/`resend`, `verification-service.ts`, `throttle.ts` `throttleVerifyResend`, `rate-limits.ts`, `resend-link.tsx`, `use-resend.ts` | `throttle-verify-resend.test.ts` (order IP→EMAIL, case-folded, 5/min IP, fail closed), `verification-service.test.ts` (throttle before library), integration (`RATE_LIMITED` with `retryAfter` 60, nothing sent, old link still verifies, unknown and verified answered alike, session email wins), e2e (cooldown inert and focusable, status unchanged for 3 s, rate-limit alert) | **Pass**, with QLT-05 (a misleading screen in an edge case) and QLT-06 (note) |
| AC-7 guard | `guards.ts` `requireVerifiedUser` (message from `en.json`, 403) | `guards.test.ts`, integration with a real sign-in | **Pass**. The end-to-end test is due with the first diary write (C75) |
| AC-8 SCR-03 | `check-email.tsx`, `register-screen.tsx`, `send-new-link-form.tsx`, `resend-link.tsx`, `test-mailbox-note.tsx` | `verification-screens.test.tsx` (byte-identical paragraph, no mail-app button), e2e (focus, `aria-disabled`, countdown hidden, axe light and dark, 3 engines) | **Pass** |
| AC-9 time and SQL | query builder `Date` filters (`countAttempts` `gt: since`); expiry is the JWT `exp` | existing raw-SQL guard; QA allow-list check at the gate | **Pass** (QA owns the C44 guard) |
| AC-10 banner | `unverified-banner.tsx`, `diary/[date]/page.tsx`, `resend-link.tsx` | `page.test.tsx`, `verification-screens.test.tsx`, e2e `nut-117-banner` (section by title, 44 px, 320 px, sent text, gone after confirmation, not on More) | **Deviation (QLT-01)**: rate-limit and failure texts are not in the one status region. No Add food control exists yet (accepted in the Dev Record) |

### Approved deviations: test adequacy (not re-opened)
| Deviation | Adequate? | Evidence |
|-----------|-----------|----------|
| Firefox locator swap (#169) | Yes | The CSS locator is used only between axe scans. Role and name of the region are asserted on all three engines in `nut-117-banner.spec.ts:15,34`, and the `section` by the Diary unit test |
| Redirect test moved to `loginAction` | Yes | `auth-request-id.test.ts` still proves that a redirect survives the boundary. The no-redirect answer of `registerAction` is asserted in `auth.test.ts` and integration |
| Mail-delivery mock with both flag values | Yes | `register/page.test.tsx` tests both branches through the real `CheckEmail`. `mail-delivery.test.ts` tests the flag in open and closed environments and the transport |
| `/dev/outbox` exact one-file guard | Yes | `static-checks.test.ts` uses an exact list (fails for a second file and for a removed link). The `next/link` check is pinned. `MAILBOX_PATH` is module-private, so the regex cannot be bypassed by importing it |

## Issues for other roles
- **product-owner / ux-expert:** QLT-01. Confirm whether the banner's refusal text belongs in the status region (AC-10 and 4.9.1 as written) or in the 4.8.2 alert, and reword AC-10 if the alert is intended.
- **solution-architect:** QLT-06 together with SEC-02. If the EMAIL key gets long windows, decide whether refused attempts count.
- **qa-engineer:** QLT-02. The Checking state and the `failed` retry are not in any automated test yet; include them in `NUT-117-test-cases.md` if your design does not cover them already.

---

## Round 2 (re-review of the fix delta)

| Field | Value |
|-------|-------|
| Review round | 2 |
| Delta reviewed | `git diff 2770807..e07cdd4` (32 files; commits `eaaaba7`, `e68bf8a`, `831515e`, `e07cdd4`) |
| Commit reviewed | `e07cdd467b1152c050bda67c3c04821b1673ea75` |
| Date | 2026-12-27 |
| **Verdict** | **APPROVE** (Info notes only) |

| Severity | Count (new in round 2) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

All five round-1 findings that needed work are closed (QLT-01 to QLT-05). QLT-06 is accepted (D-087 (3)). QLT-07 and QLT-08 needed no action. F7 to F14 bring no regression. Both test deviations are sound.

### Checks run (round 2)
| Check | Command / source | Result |
|-------|------------------|--------|
| Delta read | `git diff 2770807..e07cdd4`, `git show` of each commit; full content at `e07cdd4` of `use-resend.ts`, `use-fragment-token.ts`, `mail-delivery.ts`, `actions/auth.ts` `resendAddress`, `qa-nut-19-register.test.ts` helpers | Reviewed |
| CI on `e07cdd4` | GitHub MCP `pull_request_read get_check_runs` on PR #171 (run 52206581091) | 4/4 success: `quality` (lint, `npm test` incl. integration, build), `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` |
| Tests run by me | none | **Not run.** CI covers the exact head, and the brief allows heavy runs only when really needed. 3-engine evidence for the new browser cases is the developer's local run on `eaaaba7` (146 passed; the only 2 failures were the axe time-outs, then 588 passed on `831515e`). I did not reproduce it |

### Prior findings: verification
| ID | Round 1 | Fix | Status | Evidence |
|----|---------|-----|--------|----------|
| QLT-01 | Major | F2 | **Closed** | `resend-view.tsx:51-71`: with `messages="status"` there is no `SendErrorAlert`, and the refusal or failure text goes into the one `<p role="status">` (`sendErrorText`). `unverified-banner.tsx:34` passes `"status"`. Check your email keeps the default `"alert"` (4.8.2). `use-resend.ts` `press` clears `error` and `notice` first, so a repeated refusal empties the region and fills it again, and it is announced again. Tests: `verification-screens.test.tsx:116-152` covers both modes × both errors (one status region, no `role="alert"` in banner mode, no double text in alert mode). `nut-117-banner.spec.ts:70-110` (describe "a send that does not happen") covers a real rate limit from a second tab, then an aborted POST, with `[role="alert"]` count 0 and one status region. AC-10 not reworded |
| QLT-02 | Minor | F4 | **Closed** | `createLinkVerifier` (`use-verify-link.ts:36-58`) is a faithful extraction: the attempt counter, the `clearTimeout` on a new token, the stale-answer `return` before `cancel()`, and the unmount cleanup (now `useEffect(() => verifier.cancel, [verifier])`) all behave as before. `use-verify-link.test.ts` uses fake timers: nothing at 299 ms, Checking at 300 ms; no Checking when the answer is first; cancel drops the Checking; fault → `failed` → retry → `confirmed`; an older answer is ignored and does not cancel the newer timer. The e2e `nut-117-verification.spec.ts:107-161` holds the POST and covers the Checking H1, then focus on the result H1, the abort → retry → confirmed path (with `isVerified` false then true), and a link pasted into the same tab (`hashchange`, fragment removed) |
| QLT-03 | Minor | F5 | **Closed** | `email-verification.test.ts:33-36` wraps the real `hashPassword` in a spy. The test at `:139-145` asserts 1 call after a new-address sign-up and 2 after an existing-address one. It cannot pass vacuously: an unwired spy gives 0 |
| QLT-04 | Minor | F3 | **Closed** | `rate-limits.test.ts:13-16` collects every exported `ActionLimits`. The retention invariant now covers all of them (`:72-78`). The D-086 guard (`:81-89`) checks unique key types per action, and its `arrayContaining` of the three known names stops it from passing on an empty list. As ruled, no cap and no `recordAndCount` change (#172 / NUT-260) |
| QLT-05 | Minor | F6 | **Closed** | `verify-email/page.tsx:27` passes `sessionEmail` under the same condition the action uses (`actions/auth.ts:172`: `user !== null && !user.emailVerified`), so the screen and the server cannot disagree. `send-new-link-form.tsx` shows "We will send a new link to {email}" with no field and no resolver, and `defaultValues` carries the session address to `onSent`. If the session changes in another tab before the press, the body address is the session address, which is still the right recipient. Tests: unit `verification-screens.test.tsx:154-178` (guest has the field; signed-in has no `<input>` and names the address), e2e `nut-117-verification.spec.ts:163-180` (Check your email names the session address; `mailCount` reaches 2) |

### Test deviations
| Deviation | Ruling | Reason |
|-----------|--------|--------|
| `test.slow()` on the axe walk in `e2e/nut-117-answers-a11y.spec.ts:84-85` (one test, run for light and dark = two tests) | **Accepted** | Scoped to that one test, with a cited reason. This is what architecture T3 allows ("`test.slow()` only with a reason", `architecture.md:2279`), and it matches the precedent (`e2e/a11y.spec.ts:21-22`, `nut-16-qa-axe.spec.ts:64`). No scan, theme, engine or assertion was removed, and no global or file-level timeout changed. The Dev Record trace shows a 32.3 s finish against 30 s, with every step done, so this is a budget problem, not a hidden hang. See QLT-09 |
| AC1-07 in `tests/integration/qa-nut-19-register.test.ts:257-275` (`it` block; mocks at `:15-28`) | **Accepted (correct, not weakened); QA to confirm as owner** | Under AC-1 the losing concurrent submit gets one of two answers. It is "User ID taken" if it loses the write, or the uniform success if Better Auth finds the email first (CI run 52205634622 saw both submits `accepted`). So "exactly one accepted" was a timing bet, not a rule. The new test holds the real invariant, more tightly than before: at least one success, every other answer exactly the `username` field error (an `INTERNAL` or any other code still fails), exactly one user **by that email**, one profile, **exactly one verification mail** (the queued `after()` tasks run in the test; a duplicate send gives 2), and no orphans. The `next/server` mock replaces `after` alone; nothing else in this file's import graph needs that module, as the green `quality` job shows. See QLT-10 |

### F7 to F14 and the rest of the delta: regression check
| Item | Result |
|------|--------|
| F7 `RegisterLoginLink` in `send-new-link-form.tsx` | Same `LOGIN_PATH` and classes, and now `keepFocusOnPress` (DEF-021). No regression |
| F8 `SendErrorAlert` | Same `Alert`/`AlertDescription` markup and text choice as both old copies. Used by both paths |
| F9 `MS_PER_SECOND` | Value unchanged (1000) |
| F10 splits | `auth-service.ts`: `refusalBeforeSignUp` returns the same early outcomes, and `signUpAccount` returns `profile.written` only when `signUpEmail` did not throw, so `onCreated` still counts only a completed sign-up (QLT-08 kept). `verify-email-screen.tsx`: `ResultState`/`RequestState` render the same elements per view kind; the exhaustive `never` switch is kept. `resend-link.tsx` → `ResendView`: same DOM in alert mode |
| F11 rename | Both importers updated; tsc and build green |
| F12 README, F13 `isVerified` move | Text only / same query through `withDb` |
| F14 `/verify-email` budget row | Present; 201,903 B of 204,800 (Dev Record). Budget headroom is for performance to judge |
| PRF-06 `use-document-title.ts` | `apply()` now runs after the observer exists, and `takeRecords()` drops the observer's own write, so a title read back differently cannot loop. No TDZ issue |
| F1 fixture | Token is still opaque to the builder. Security owns the rest |

### New findings (round 2)
| ID | Severity | File:line | Issue | Impact | Suggested fix |
|----|----------|-----------|-------|--------|---------------|
| QLT-09 | Info | `e2e/nut-117-answers-a11y.spec.ts:85` | `test.slow()` with no condition triples the budget on all three engines, but only Firefox needed it. | Low. A real slowdown or hang on Chromium or WebKit takes up to 90 s to show. | Optional: `test.slow(browserName === "firefox", "DEF-045, NUT-255: ~32 s with two workers")`. Unconditional matches the existing precedent, so this is not required |
| QLT-10 | Info | `tests/integration/qa-nut-19-register.test.ts:257-275` | The test no longer forces the "User ID taken" branch of a lost race, because timing decides which branch runs. | None for AC1-07. That branch is still covered by the username-taken tests of the same file and by `auth-register.test.ts`. | QA, as owner, confirms the change at verification (Dev Record deviation 2). No code change |
| QLT-11 | Info (praise) | `use-verify-link.ts:36-58`; `resend-view.tsx`; `rate-limits.test.ts:13-16` | The timing logic was moved into a pure, injectable `createLinkVerifier` and tested with fake timers, with no React harness. `ResendView` separates the view from the hook, so both message modes are tested as static markup. The guard tests find exported limits by shape, so a new action is covered without editing the test. | — | — |

### AC conformance: changes since round 1
| AC | Round 1 | Round 2 |
|----|---------|---------|
| AC-1 | Pass (hash untested) | **Pass**. Hash on both paths tested (QLT-03 closed). AC1-07 invariant kept |
| AC-3 | Pass (Checking, retry, stale answer untested) | **Pass**. All tested at unit and e2e level (QLT-02 closed) |
| AC-6 | Pass with QLT-05 | **Pass**. The screen names the address the mail goes to (QLT-05 closed). Guard test added (QLT-04 closed) |
| AC-10 | **Deviation (QLT-01)** | **Pass**. Every banner message is in the one polite status region; no alert in the banner |
| AC-2, AC-4, AC-5, AC-7, AC-8, AC-9 | Pass | Pass (unchanged by the delta, apart from the F1 fixture and F8/F10 refactors with identical output) |

### Issues for other roles (round 2)
- **qa-engineer:** confirm the AC1-07 change (QLT-10) at NUT-117 verification.
- **ux-expert:** new copy `Auth.verification.sendNew.toOwn` = "We will send a new link to {email}." (F6) is not in ux-spec 4.8.2 yet. Add it, or reword it.
- **reviewer-performance (FYI):** F6 added `usePreloadCheckEmail()` to `SendNewLinkForm` (PRF-05). `/register` is at 203,124 of 204,800 B.
