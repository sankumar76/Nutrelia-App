# Review Report — NUT-117 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-117-email-verification` (PR #171) |
| Commit reviewed | `277080706000fda417e618714a1f87a8fb710c81` |
| Date | 2026-12-27 |
| **Verdict** | **REQUEST CHANGES** (SEC-01 only) |

## Summary
The verification design is sound and matches architecture §8 "Email verification". The token travels only in
the URL fragment and is removed with `replaceState`. `verifyEmail` is called without headers. The resend throttle
runs and fails closed before any account read, and every address gets one answer. No Better Auth HTTP route is
mounted. The link origin comes from Vercel variables, not the `Host` header. The one change needed before merge is
**SEC-01**: the CI Gitleaks step fails on a synthetic JWT test fixture. That keeps the `security` job red, and its
`npm audit` and Semgrep steps never ran on this PR. It is **not a real secret**, so no rotation is needed. SEC-02
(resend has no daily cap, so the mail quota can be exhausted) is Minor while HS-6 holds and goes to the architect.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| CI Gitleaks (PR #171, run 52184147986, job `security`) | SARIF artifact `gitleaks-results.sarif` (gitleaks-action v3.0.0, output redacted); only rule, file, line and commit were read | **1 finding**: rule `jwt`, `src/server/email/verification-mail.test.ts:12`, commit `92c957d`. Classified as a **synthetic fixture**: the header decodes to `{"alg":"HS256"}`, the payload holds one 4-letter placeholder claim (not an address), and the signature segment decodes to the literal word "signature". It cannot pass verification under any key. → SEC-01 |
| CI steps after Gitleaks | `gh api .../actions/jobs/161368357669` | `npm audit` and Semgrep **skipped** (the step before them failed). Neither ran on this head in CI |
| Local secret scan | gitleaks, trufflehog and semgrep are **not installed** locally. I grepped the added diff lines for key, secret, password, bearer, private-key, Resend-key and JWT patterns | One JWT-shaped string (the SEC-01 line). Other hits are synthetic: `TEST_AUTH_SECRET` (shared low-entropy helper), `apiKey: "test-key"`, password variables from test fixtures |
| Dependency audit | `package.json` / `package-lock.json` not in the diff (`git diff --stat`). `npm audit --audit-level=high` run locally under build-lock-3 at `2770807` | **Pending:** queued on build-lock-3 behind QA and G5 runs; the result follows in a later commit to this file. No new or updated dependency, so no new-component finding is possible from this PR |
| Library behaviour | Read `node_modules/better-auth/dist/api/routes/email-verification.mjs` (1.7.30, the lockfile pin) | No-session resend pads every answer to 500 ms and sends only for an unverified account. `verifyEmail` checks HS256, `exp`, and the bound `userId` against the current email. With no `callbackURL`, every refusal is an `APIError` 401, which `verifyEmailToken` maps to `bad_link` |
| Route surface | `git ls-files src/app`; grep for `toNextJsHandler` / `.handler(` | No `/api/auth/*` handler, so the throttle and the fragment design cannot be bypassed through a library route |
| /dev/outbox conditions (Jira 16054, 16055) | Read `test-mailbox-note.tsx`, `static-checks.test.ts`, `mail-delivery.ts`/`.test.ts`, `verification-screens.test.tsx`, the three pages | All met; table below |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | **Major** | `src/server/email/verification-mail.test.ts:12` (introduced in `92c957d`) | Secret scanning / CI gate · CWE-798 pattern (false positive, test only) | A JWT-shaped fixture (`INPUT.token`) matches the Gitleaks `jwt` rule. It is synthetic and grants nothing. | The `security` job is red, so the PR cannot pass the story gate. `npm audit` and Semgrep were skipped, so this PR has no CI dependency or SAST evidence. After a squash merge the same line would fail on `master` (precedent DEF-024, Sev-2). | (1) Replace the fixture with a low-entropy value that is not shaped like a JWT. (2) Add the exact fingerprint of `92c957d` to `.gitleaksignore`, following the file's convention (details below). Then re-run CI and confirm that Gitleaks, `npm audit` and Semgrep all pass. |
| SEC-02 | Minor (**Major** and blocking at the earliest of: any environment with `EMAIL_TRANSPORT=resend` reachable past HS-6, HS-6 lifted, or G8) | `src/config/rate-limits.ts:75-81` | A04 Insecure design · CWE-770 / CWE-799 · NFR-16, capacity row "Resend free 100 / day" | `VERIFY_RESEND_LIMITS` has only 60-second windows (IP 5/min, EMAIL 1/min) and no daily or global cap. Sign-up has a hosted `GLOBAL` cap of 30 a day, but resend has none. | An attacker who owns or knows one unverified address can ask for 1 mail a minute from any IP. That is up to 1,440 mails a day to one inbox (flooding). With 5 unverified addresses on one IP, the Resend free quota of 100 a day runs out in about 20 minutes. After that, no verification mail and, from NUT-118, no reset mail is delivered to anyone for the rest of the day. Today the preview uses the outbox and sits behind HS-6, so an outsider cannot exploit this yet. The developer's 5-per-60-s IP value is a reasonable short-window value; the gap is the missing long window. | For the solution-architect: add a long window to §8 rule 3. The throttle allows one rule per key type (`throttle.ts:220`), so either (a) add a hosted-only `GLOBAL` key for `VERIFY_RESEND` (for example 80 a day, below the capacity alarm), counted only when a mail is actually scheduled, or (b) widen the `EMAIL` window (for example 5 an hour) and keep the 60 s cooldown on the client only. Either way, decide before the trigger above. |
| SEC-03 | Minor | `src/server/services/verification-service.ts:38`, `:54` | A09 Logging & monitoring · CWE-778 · GitHub #166 | A refused link and a throttled resend write no log event (AC-5 allows this; the event catalogue is pinned). | Nobody can see abuse such as SEC-02 flooding or link guessing, and nothing could raise an alert. | Already tracked in #166. Add `auth.verify_resend.throttled` and `auth.verify.refused` (event name and request ID only) before HS-6 is lifted, together with SEC-02. No change in this PR. |
| SEC-04 | Info | `src/server/services/auth-service.ts:84`, `:95`, `:208`; `src/actions/auth.ts:170-196` | A07 / B1 · CWE-204 · #167, D-085 | The two-request User-ID oracle (#167) stays the accepted Minor residual (product owner ruling, Jira 16036; follow-up NUT-257). NUT-117 does not widen it. Sign-up and resend answer every address alike. Resend reaches the library's no-session path, which pads to 500 ms, and our `sendVerificationEmail` callback returns at once (`after()`), so no provider timing leaks. | None new | Re-review when HS-6 is lifted and at G8, as recorded. |
| SEC-05 | Info | `src/server/auth/auth.ts:104-118`; architecture §8 rule 2 | A07 · CWE-294 (accepted by design) | Verification JWTs are stateless and reusable for 24 h, and several can be live at once. Each is bound to `userId` and the current email by the library. `verifyEmailAction` has no throttle, but a forged token fails at the HS256 check before any database read. On the preview, everyone who holds `DEV_PAGES_KEY` can read every live link in `/dev/outbox` (16055 operational note: keep the key to named testers and rotate it if it leaks). | Low; accepted | None for this PR. |
| SEC-06 | Info (praise) | `src/lib/fragment-token.ts`, `use-fragment-token.ts:25`, `verification-service.ts:33-64`, `throttle.ts:341-357`, `origins.ts`, `verification-mail.ts:31` | A01–A10 | Good practice: the token is in the fragment and removed from history at once. `verifyEmail` is called without headers. The throttle runs before the account read and fails closed. Keys are normalised (`trim().toLowerCase()`). Library and database errors are rethrown with a fixed message and no `cause`, so no address reaches the logs or Sentry. The mail body is plain text, so no HTML can be injected. The link origin comes from environment variables, not `Host`, so no link poisoning (CWE-640). The idempotency key is a SHA-256 digest. A signed-in unverified user can resend only to their own address (`actions/auth.ts:170-172`). `autoSignIn` and `autoSignInAfterVerification` are both `false`. | — | — |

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

## Issues for other roles
- **solution-architect:** SEC-02 (no long-window or global cap on `VERIFY_RESEND`; §8 rule 3 and the B-row of the
  threat model need an abuse case for mail-quota exhaustion). SEC-03 with #166.
- **developer:** SEC-01 (fixture plus `.gitleaksignore` fingerprint, then a CI re-run).
- **qa-engineer:** confirm that the CI `security` job is green with `npm audit` and Semgrep executed. SEC-02 test
  idea once the architect sets the cap.
- **reviewer-standards:** cross-reference only; the fixture style is SEC-01.
</content>
</invoke>
