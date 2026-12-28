# Review Report — NUT-117 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (round 1 below; round 2 in the section "Round 2" at the end) |
| Base…branch | `origin/master...feat/NUT-117-email-verification` (PR #171) |
| Commit reviewed | Round 1: `277080706000fda417e618714a1f87a8fb710c81` · Round 2: `e07cdd467b1152c050bda67c3c04821b1673ea75` (delta `2770807..e07cdd4`) |
| Date | 2026-12-27 (both rounds) |
| **Verdict** | **Round 2: APPROVE WITH COMMENTS** (SEC-01 closed) · Round 1: REQUEST CHANGES (SEC-01 only) |

## Summary
The verification design is sound and matches architecture §8 "Email verification". The token travels only in
the URL fragment and is removed with `replaceState`. `verifyEmail` is called without headers. The resend throttle
runs and fails closed before any account read, and every address gets one answer. No Better Auth HTTP route is
mounted. The link origin comes from Vercel variables, not the `Host` header. The one change needed before merge is
**SEC-01**: the CI Gitleaks step fails on a synthetic JWT test fixture. That keeps the `security` job red, and its
`npm audit` and Semgrep steps never ran on this PR. It is **not a real secret**, so no rotation is needed. SEC-02
(resend has no daily cap, so the mail quota can be exhausted) and SEC-07 (account pre-hijacking through
verification) are Minor while HS-6 holds. Each needs a recorded master ruling to go to a follow-up, and each
turns Major at a named trigger. The automated scan of this push raised 3 MEDIUM findings; each one is mapped to a
finding here (see "Automated scan findings").

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| CI Gitleaks (PR #171, run 52184147986, job `security`) | SARIF artifact `gitleaks-results.sarif` (gitleaks-action v3.0.0, output redacted); only rule, file, line and commit were read | **1 finding**: rule `jwt`, `src/server/email/verification-mail.test.ts:12`, commit `92c957d`. Classified as a **synthetic fixture**: the header decodes to `{"alg":"HS256"}`, the payload holds one 4-letter placeholder claim (not an address), and the signature segment decodes to the literal word "signature". It cannot pass verification under any key. → SEC-01 |
| CI steps after Gitleaks | `gh api .../actions/jobs/161368357669` | `npm audit` and Semgrep **skipped** (the step before them failed). Neither ran on this head in CI |
| Local secret scan | gitleaks, trufflehog and semgrep are **not installed** locally. I grepped the added diff lines for key, secret, password, bearer, private-key, Resend-key and JWT patterns | One JWT-shaped string (the SEC-01 line). Other hits are synthetic: `TEST_AUTH_SECRET` (shared low-entropy helper), `apiKey: "test-key"`, password variables from test fixtures |
| Dependency audit | `package.json` / `package-lock.json` not in the diff (`git diff --stat`). `npm audit --audit-level=high` run locally under build-lock-3 at `2770807` | **Pass:** `found 0 vulnerabilities`, exit 0 (2026-12-27 19:56, under build-lock-3, in the review worktree at `2770807`). No new or updated dependency, so this PR cannot add a dependency finding. The CI `npm audit` step still has to run once SEC-01 is fixed |
| Library behaviour | Read `node_modules/better-auth/dist/api/routes/email-verification.mjs` (1.7.30, the lockfile pin) | No-session resend pads every answer to 500 ms and sends only for an unverified account. `verifyEmail` checks HS256, `exp`, and the bound `userId` against the current email. With no `callbackURL`, every refusal is an `APIError` 401, which `verifyEmailToken` maps to `bad_link` |
| Route surface | `git ls-files src/app`; grep for `toNextJsHandler` / `.handler(` | No `/api/auth/*` handler, so the throttle and the fragment design cannot be bypassed through a library route |
| /dev/outbox conditions (Jira 16054, 16055) | Read `test-mailbox-note.tsx`, `static-checks.test.ts`, `mail-delivery.ts`/`.test.ts`, `verification-screens.test.tsx`, the three pages | All met; table below |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | **Major** | `src/server/email/verification-mail.test.ts:12` (introduced in `92c957d`) | Secret scanning / CI gate · CWE-798 pattern (false positive, test only) | A JWT-shaped fixture (`INPUT.token`) matches the Gitleaks `jwt` rule. It is synthetic and grants nothing. | The `security` job is red, so the PR cannot pass the story gate. `npm audit` and Semgrep were skipped, so this PR has no CI dependency or SAST evidence. After a squash merge the same line would fail on `master` (precedent DEF-024, Sev-2). | (1) Replace the fixture with a low-entropy value that is not shaped like a JWT. (2) Add the exact fingerprint of `92c957d` to `.gitleaksignore`, following the file's convention (details below). Then re-run CI and confirm that Gitleaks, `npm audit` and Semgrep all pass. |
| SEC-02 | Minor (**Major** and blocking at the earliest of: any environment with `EMAIL_TRANSPORT=resend` reachable past HS-6, HS-6 lifted, or G8) | `src/config/rate-limits.ts:75-81` | A04 Insecure design · CWE-770 / CWE-799 · NFR-16, capacity row "Resend free 100 / day" | `VERIFY_RESEND_LIMITS` has only 60-second windows (IP 5/min, EMAIL 1/min) and no daily or global cap. Sign-up has a hosted `GLOBAL` cap of 30 a day, but resend has none. | An attacker who owns or knows one unverified address can ask for 1 mail a minute from any IP. That is up to 1,440 mails a day to one inbox (flooding). With 5 unverified addresses on one IP, the Resend free quota of 100 a day runs out in about 20 minutes. After that, no verification mail and, from NUT-118, no reset mail is delivered to anyone for the rest of the day. Today the preview uses the outbox and sits behind HS-6, so an outsider cannot exploit this yet. The developer's 5-per-60-s IP value is a reasonable short-window value; the gap is the missing long window. | For the solution-architect: add long windows to §8 rule 3, for example `EMAIL` 5 an hour and 10 a day, `IP` 20 an hour, and a hosted-only `GLOBAL` key of about 80 a day (below the capacity alarm). The `GLOBAL` key is counted only when a mail is actually scheduled, so an attacker cannot use up the cap with unknown addresses. **Latent defect to fix in the same change:** `recordAndCount` picks the rule with `limits.keys.find(...)` by key type (`throttle.ts:220`). A second window for the same key type would be **silently ignored**: only the first rule applies. Either evaluate every rule of a key type (one row, one count per window), or reject a duplicate key type when the limits are loaded and test that. No config has a duplicate today, so nothing is broken yet. **Where it is fixed:** a follow-up is allowed only with a master ruling that records the trigger above. If the architect sets the numbers before the SEC-01 fix pass, it is small enough to do in NUT-117. |
| SEC-03 | Minor | `src/server/services/verification-service.ts:38`, `:54` | A09 Logging & monitoring · CWE-778 · GitHub #166 | A refused link and a throttled resend write no log event (AC-5 allows this; the event catalogue is pinned). | Nobody can see abuse such as SEC-02 flooding or link guessing, and nothing could raise an alert. | Already tracked in #166. Add `auth.verify_resend.throttled` and `auth.verify.refused` (event name and request ID only) before HS-6 is lifted, together with SEC-02. No change in this PR. |
| SEC-04 | Info | `src/server/services/auth-service.ts:84`, `:95`, `:208`; `src/actions/auth.ts:170-196` | A07 / B1 · CWE-204 · #167, D-085 | Scan finding 2 ("uniform-response bypass"). The `username_taken` refusal comes before the email path (`auth-service.ts` `resolveWriteFailure`, `classifyFailure`). That is by design: a User ID in use is a field error and reveals a User ID, not an email. The email oracle is the follow-up step: after a duplicate-email sign-up the User ID stays free, so a second sign-up or a log-in with it tells the states apart. This is **exactly the #167 path**, which D-085 (1) accepts as a Minor residual (CWE-204) while HS-6 holds, with re-review trigger C122 (before HS-6 lifts, and at G8) and NUT-257 and NUT-258 as the conditions. A log-in of a never-verified account needs its password, so it is no oracle without the credential. NUT-117 does not widen the residual. Sign-up and resend answer every address alike in a single response. Resend reaches the library's no-session path, which pads to 500 ms, and our callback returns at once (`after()`), so no provider timing leaks. | None new; covered by D-085 | No NUT-117 code change. **AC-1 wording (product-owner):** "uniform response" holds per single response. Add one line that the two-request User-ID oracle is the D-085 residual, so the claim is not overstated. |
| SEC-05 | Info | `src/server/auth/auth.ts:104-118`; architecture §8 rule 2 | A07 · CWE-294 (accepted by design) | Verification JWTs are stateless and reusable for 24 h, and several can be live at once. Each is bound to `userId` and the current email by the library. `verifyEmailAction` has no throttle, but a forged token fails at the HS256 check before any database read. On the preview, everyone who holds `DEV_PAGES_KEY` can read every live link in `/dev/outbox` (16055 operational note: keep the key to named testers and rotate it if it leaks). | Low; accepted | None for this PR. |
| SEC-06 | Info (praise) | `src/lib/fragment-token.ts`, `use-fragment-token.ts:25`, `verification-service.ts:33-64`, `throttle.ts:341-357`, `origins.ts`, `verification-mail.ts:31` | A01–A10 | Good practice: the token is in the fragment and removed from history at once. `verifyEmail` is called without headers. The throttle runs before the account read and fails closed. Keys are normalised (`trim().toLowerCase()`). Library and database errors are rethrown with a fixed message and no `cause`, so no address reaches the logs or Sentry. The mail body is plain text, so no HTML can be injected. The link origin comes from environment variables, not `Host`, so no link poisoning (CWE-640). The idempotency key is a SHA-256 digest. A signed-in unverified user can resend only to their own address (`actions/auth.ts:170-172`). `autoSignIn` and `autoSignInAfterVerification` are both `false`. | — | — |
| SEC-07 | Minor (**Major** and blocking at the C122 triggers: before HS-6 lifts or at G8, whichever comes first, unless master has ruled a fix or an acceptance) | `src/server/services/auth-service.ts:95`, `:208`; `src/server/auth/auth.ts:104-118`; `src/actions/auth.ts:170-196` | A07 Authentication · CWE-287 (account pre-hijacking, "unexpired session" variant) · scan finding 1 | An attacker signs up first with the victim's address and the attacker's own password and User ID, and stays signed in (an unverified user may sign in, OQ-1). The victim's later sign-up gets the uniform success, and no account or mail is created for them. The victim then uses "Send the link again" or "Send a new link", receives a link **for the attacker's account** and opens it. The account becomes verified. Verification touches no session and no password, so the attacker's sessions and password survive. Note: `profile.written` → `onCreated` only feeds the throttle's settle step and is not a weakness on its own. | The attacker holds an account verified to the victim's address and can write diary rows once those exist. The victim cannot log in. Recovery is a password reset (NUT-118, not merged yet) with `revokeSessionsOnPasswordReset: true` (architecture §8), which ends the attacker's access. No victim data enters the account before that reset. Today all hosted deployments are behind HS-6 with synthetic data only (D-005), so an outsider cannot exploit this. NUT-117 adds the step where the victim confirms the attacker's account; the squatting itself exists on `master` already. | **Follow-up with a master ruling; does not block NUT-117.** D-085 covers enumeration (CWE-204), not this issue, so master must record it explicitly, ideally under C122. Options for the solution-architect and product-owner: (a) in `emailVerification.afterEmailVerification`, revoke every session of a never-verified account (`internalAdapter.deleteSessions`). This is cheap, but it signs out a real user who signed in before verifying, so it changes the AC-3 "Go to my diary" case. (b) Bind verification of a never-verified account to the credential: the link leads to "log in to finish" or "set your password". This conflicts with OQ-1 and AC-3, so it needs a ruling. (c) NUT-257: a notice mail on a duplicate sign-up, so the victim learns and resets. (d) NUT-258: purge never-verified accounts after 7 days, which shortens the window. Recommended: (a) plus (c) plus (d) before HS-6 lifts; (b) only if (a) is refused. |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01: fixture and fingerprint
Never put a value in this report or in a comment; the line is referred to by file, line and rule only.

**Current** (`src/server/email/verification-mail.test.ts:12`)
```ts
  token: "<JWT-shaped synthetic value: HS256 header . placeholder payload . 'signature'>",
```
**Suggested**: the mail builder does not parse the token, and the other tests already use `a.b.ccc…`:
```ts
  // Synthetic and not JWT-shaped, so secret scanners stay quiet; the builder never parses the token.
  token: "header.payload.signature",
```
**`.gitleaksignore`**: add at the end, in the same style as the existing entries (exact fingerprint, no pattern
or path):
```
# NUT-117 security review SEC-01: one finding of commit 92c957d (PR #171): a synthetic JWT-shaped fixture in a
# unit test (placeholder payload, signature segment is the word "signature"; it opens nothing). Fixed in the next
# commit with a fixture that is not JWT-shaped; the commit stays in the PR history, so its exact fingerprint is
# listed. Do not add a pattern or a path here.
92c957df9eb3dcbb16137183d6d98251e3d06c46:src/server/email/verification-mail.test.ts:jwt:12
```
Do not use an inline `gitleaks:allow` comment. It would leave a JWT-shaped string in `master` for other scanners
(GitHub secret scanning, trufflehog) to flag, and it goes against the file's rule of exact fingerprints only.
**Test idea for QA:** after the fix, the CI `security` job is green on the new head, and the job summary shows that
the `npm audit` and Semgrep steps ran (not skipped).

### SEC-02: abuse case for QA (no payload)
A test sets up one unverified account, posts `resendVerificationAction` for it once a minute with the clock
advanced and a different client IP each time, and counts the mails scheduled in a day. With today's limits nothing
is refused, and the count grows without bound. After the fix, the count stops at the agreed cap and the next request
answers `RATE_LIMITED`.

### /dev/outbox conditions (Jira 16054 product owner, 16055 security)
| Condition | Evidence | Result |
|-----------|----------|--------|
| 16054-1 / 16055-1: exact exemption, not stale, comment names the ruling, sitemap and robots unchanged | `tests/acceptance/nut-13/static-checks.test.ts:255-262`: `toEqual(["src/components/auth/test-mailbox-note.tsx"])`. The filter requires the literal, so a removed link fails too. The comment cites consistency report 8.30 | Met |
| 16054-2: rendered tests of both users, flag false and true; flag only from `isTestMailboxActive()` | `verification-screens.test.tsx:65-70` (CheckEmail) and `:102-108` (UnverifiedBanner). Register, verify-email and diary pages pass `isTestMailboxActive()` (`register/page.tsx:102`, `verify-email/page.tsx:25`, `diary/[date]/page.tsx:56`); no other source | Met |
| 16054-3 / 16055-2: plain `<a>`, guarded | `test-mailbox-note.tsx:18`; guard `static-checks.test.ts:266-270` | Met |
| 16055-3: fail-closed flag | `mail-delivery.ts:27-30`: `isMailboxOpen(env) && EMAIL_TRANSPORT === "outbox"`; tests for production, staging and empty give `false` (`mail-delivery.test.ts:48-54`) | Met |
| 16055-4: HS-6 and `DEV_PAGES_KEY` stay on for every outbox preview | Operational, not in code | For the delivery lead |
| 16054-4: NUT-118 reuses the component | Future story | Carried |

</details>

## Automated scan findings (3 MEDIUM, relayed by the coordinator)
| Scan finding | Mapped to | My severity | Fix in NUT-117, or follow-up? |
|--------------|-----------|-------------|-------------------------------|
| 1. Account pre-hijacking (`auth-service.ts`: `EMAIL_EXISTS_CODES` → `ACCEPTED`, `profile.written` → `onCreated`) | SEC-07 | Minor (Major at C122 triggers) | Follow-up, **only with an explicit master ruling** (D-085 does not cover it). Recommended mitigations (a)+(c)+(d) before HS-6 lifts |
| 2. Enumeration, uniform-response bypass (`usernameExists` → `username_taken` first; later sign-up or log-in tells states apart) | SEC-04 | Info (the residual itself is the accepted Minor of D-085) | No code change: D-085 (1) covers this exact path. The product-owner adds a clarifying line to AC-1 |
| 3. No cumulative rate limit on resend; `recordAndCount` uses one rule per key type | SEC-02 | Minor (Major at the SEC-02 trigger) | Follow-up allowed **only with a master ruling** that records the trigger. Can be done in NUT-117 if the architect sets the numbers in time. The `find`-by-key-type defect must be fixed in the same change that adds a second window |

## Issues for other roles
- **master:** rule on SEC-02 and SEC-07 (follow-up with triggers, or fix in NUT-117). Neither is covered by an
  existing decision. Suggested: add both to C122.
- **solution-architect:** SEC-02 (no long-window or global cap on `VERIFY_RESEND`; §8 rule 3 and the B-row of the
  threat model need an abuse case for mail-quota exhaustion, plus the one-rule-per-key-type limit of `recordAndCount`).
  SEC-07 (pre-hijacking is a new threat-model row; options (a) and (b) touch OQ-1 and AC-3). SEC-03 with #166.
- **product-owner:** AC-1 "uniform response" clarifying line (SEC-04). SEC-07 option (a) changes the AC-3 signed-in
  case.
- **developer:** SEC-01 (fixture plus `.gitleaksignore` fingerprint, then a CI re-run).
- **qa-engineer:** confirm that the CI `security` job is green with `npm audit` and Semgrep executed. SEC-02 test
  idea once the architect sets the cap.
- **reviewer-standards:** cross-reference only; the fixture style is SEC-01.

---

## Round 2 — re-review of the fix delta

| Field | Value |
|-------|-------|
| Delta reviewed | `git diff 2770807..e07cdd4` (32 files): `eaaaba7` (F1–F14), `e68bf8a`, `831515e` (axe `test.slow()`), `e07cdd4` (AC1-07 test) |
| Head | `e07cdd467b1152c050bda67c3c04821b1673ea75` (PR #171 head confirmed with `gh pr view`) |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | Open | Change since round 1 |
|----------|------|----------------------|
| Blocker | 0 | — |
| Critical | 0 | — |
| Major | 0 | SEC-01 **closed** |
| Minor | 3 | SEC-02, SEC-03, SEC-07 unchanged, routed as ruled (D-086 / D-087; #172 / NUT-260, #166, #173 / NUT-261) |
| Info | 4 | SEC-04, SEC-05, SEC-06 unchanged; **SEC-08 new** (Info, no action required) |

### Prior findings
| ID | Round-2 status | Evidence |
|----|----------------|----------|
| SEC-01 | **Fixed** | (1) `src/server/email/verification-mail.test.ts:12-13`: the fixture is now `"header.payload.signature"` with a comment; no `eyJ` prefix, so it cannot match the Gitleaks `jwt` rule. No inline `gitleaks:allow`. (2) `.gitleaksignore:25-29`: one new entry `92c957df9eb3dcbb16137183d6d98251e3d06c46:src/server/email/verification-mail.test.ts:jwt:12`. `git rev-parse 92c957d` gives that exact full SHA; file, rule and line match the round-1 SARIF finding. It is an exact fingerprint (commit + file + rule + line): no pattern, no path, no allowlist; the same string in any other commit or line would still be reported. The comment follows the file's convention. (3) CI `security` job 161440370166 on `e07cdd4`: Gitleaks scanned `92c957d^..e07cdd4` (6 commits, so the old commit was in range), read `.gitleaksignore`, "no leaks found"; `npm audit` "found 0 vulnerabilities"; Semgrep "Ran 74 rules on 401 files: 0 findings". All three steps **ran** (none skipped). After the squash merge the old line is not in the merged tree, so `master` stays clean |
| SEC-02 | As ruled (D-086 / D-087) | F3 guard present: `src/config/rate-limits.test.ts:12-16` collects every exported `ActionLimits` by shape; `:81-89` asserts that `LOGIN_LIMITS`, `SIGNUP_LIMITS` and `VERIFY_RESEND_LIMITS` are in the set and that each has one rule per `keyType` (D-086 tripwire for the `throttle.ts` `keys.find` defect). `:72-78` extends the 24-hour retention invariant to every action, resend included. `rate-limits.ts` and `throttle.ts` are not changed, as the fix list required. The daily cap stays with #172 / NUT-260 (hard stop C125) |
| SEC-03 | As ruled | No change; #166 |
| SEC-04 | As ruled (D-085) | No change in the delta. F5 adds a test that the existing-email path runs the password hash (`tests/integration/email-verification.test.ts`), which supports the uniform-response timing claim |
| SEC-05, SEC-06 | Unchanged | No change to token handling: the fragment reader, `verifyEmail` call and `verifyEmailAction` are untouched |
| SEC-07 | As ruled (D-086 / D-087) | No change; #173 / NUT-261, C122 trigger |

### New-issue check of the delta
| Area | What changed | Result |
|------|--------------|--------|
| F6 session address (`verify-email/page.tsx:20-27`, `send-new-link-form.tsx`) | The page passes the signed-in unverified user's own `email` to the client, which shows it and skips the client resolver | No new exposure: the address is the session user's own, on a page rendered per request from the session cookie. The server stays authoritative: `resendAddress` in `src/actions/auth.ts` returns `user.email` for a signed-in unverified user whatever the body says (unchanged), so skipping the client check cannot redirect a mail. Rendered as React text through `SentenceWithEmail` (`split("{email}")`, no `dangerouslySetInnerHTML`), so no XSS |
| `use-verify-link.ts` refactor (F4) | Logic moved into `createLinkVerifier`; the retry keeps the token in memory | No token goes to storage, the URL, logs or history (grep of the added lines for storage, `location`, `history`, `console`, logging and Sentry: no hits). Stale-answer guard kept |
| `auth-service.ts` split (F10) | `createAccount` split into `refusalBeforeSignUp` and `signUpAccount` | Same order (preview refusal, User-ID lookup, then sign-up), same `try`/`classifyFailure` cover, same `onCreated` only when a profile was written. No behaviour change |
| UI components (F2, F7, F8) | `SendErrorAlert`, `ResendView`, `RegisterLoginLink` reuse, banner `messages="status"` | Static labels only; the login link is the fixed `LOGIN_PATH`. No user input in an `href` |
| `use-document-title.ts` | `observer.takeRecords()` after its own write | No security impact |
| Tests and e2e | New cases, `isVerified` moved to `e2e/support/db.ts` (Prisma `findUniqueOrThrow`, parameterised) | No credentials, keys or `DEV_PAGES_KEY` values added; the e2e link uses the non-JWT `header.payload.signature` |
| Dependencies | `package.json` / lockfile not in the delta | No dependency change; CI `npm audit` 0 |
| Secrets | Grep of all added lines for JWT, key, secret, password and token literals | No JWT-shaped string added; password hits are test-helper variables |

### New finding
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| SEC-08 | Info | `src/lib/contracts/verification.test.ts:10` (from `92c957d`, not changed in the delta) | Secret-scanning hygiene · CWE-798 pattern (false positive, test only) | A second synthetic JWT-shaped fixture (`eyJ` prefix, segments of 8, 11 and 6 characters). My round-1 grep missed it. It is below the Gitleaks `jwt` rule's segment lengths, and CI Gitleaks did not report it. It opens nothing. | None today. A stricter scanner rule (GitHub secret scanning, trufflehog, a later Gitleaks version) could flag it after the merge and turn `master` red, as DEF-024 did. | Optional; no action needed for the gate. The next time the file is touched, use a three-part base64url value without the `eyJ` prefix (for example `"header.payload.signature"`); `JWT_SHAPE` accepts it. |

### Checks run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Delta read | `git log` / `git diff --stat` / `git diff 2770807..e07cdd4` on the security-relevant files; `git show e07cdd4:<file>` for `.gitleaksignore`, `sentence-with-email.tsx`, `actions/auth.ts`, `contracts/verification.ts` | As above |
| Fingerprint | `git rev-parse 92c957d` | `92c957df9eb3dcbb16137183d6d98251e3d06c46`, the same as the `.gitleaksignore` entry |
| CI `security` job | `gh api .../actions/jobs/161440370166` (steps) and `gh run view 52206581091 --job 161440370166 --log` (result lines only) | Head SHA `e07cdd4`; Gitleaks, npm audit and Semgrep `completed/success`; results quoted in the SEC-01 row. `gh pr checks 171`: 4/4 pass |
| Local scanners | gitleaks, trufflehog and semgrep are not installed locally | Grep of added lines instead (above). No heavy run needed; no build-lock used |

### Issues for other roles (round 2)
- **developer (optional, any later touch):** SEC-08 fixture.
- **orchestrator:** security has no open Blocker, Critical or Major. SEC-02 and SEC-07 keep their D-086 / D-087 triggers (C125, C122).
</content>
</invoke>
