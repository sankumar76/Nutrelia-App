# Review Report — NUT-18 (STORY-02.02) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `ac9c5b4...5dccd71` (`feat/NUT-18-login-logout`, stacked on NUT-17 PR #63) |
| Commit reviewed | 5dccd71 |
| Date | 2026-12-13 |
| **Verdict** | **REQUEST CHANGES.** SEC-02 (Major) is an open redirect that defeats AC-5 and needs a small code fix in this PR. SEC-01 (Major, login brute force) needs no code change here, but master must accept it explicitly under D-013 (b) with the condition below. Once SEC-02 is fixed and master accepts SEC-01, my verdict becomes APPROVE WITH COMMENTS. The lean auto-pass rule does not apply. |

## Summary
I checked the login and logout core against the installed library source (better-auth 1.7.30, next 16.5.0), not only the docs. It is sound:
- Login and logout are Server Actions only, and no Better Auth HTTP handler is mounted.
- Both outcomes use the same text and code, `UNAUTHENTICATED`.
- Every path that reaches the credential check does exactly one Argon2id operation, at the production parameters.
- Every login issues a new random session token, so there is no session fixation.
- Logout deletes the session row and expires the cookie.
- The log lines carry no identifier and no password.
- The seed guard (C24, AC-10) runs before any connection and reuses `decideBuild`.

Two Majors:
- **SEC-01: login has no throttle.** It is already accepted for S1 under D-013 (b) / AS-SM-04, and master must record the exposure condition.
- **SEC-02: the `next` check can be bypassed with dot segments.** `safeNextPath` accepts `/.//evil.example`. The URL parser turns it into the path `//evil.example`, and Next.js's client then treats that as protocol-relative after the Server Action redirect.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 (SEC-01 for master's acceptance under D-013; SEC-02 to fix) |
| Minor | 3 (SEC-03, SEC-04, SEC-05) |
| Info | 5 (SEC-06 to SEC-10) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit | `npm audit` and `npm audit --omit=dev` (worktree) | **0 vulnerabilities** (both). The diff changes no `package.json` or lockfile, so there are no new dependencies. |
| Secret scan | gitleaks, trufflehog and semgrep are **not installed** locally. Instead I grepped the added diff lines for secret, password assignment, key, token, connection-string and private-key patterns. There is **no CI run for `feat/NUT-18-login-logout` yet** (`gh run list` is empty; the PR opens after #63). | No real secret. The hits are: `.env.example` `PREVIEW_DEMO_PASSWORD=` (empty); generated test values (`Dm-<randomBytes>`, `Tst-<random>-9x`); labelled fixtures (`Tr0ub4dor&3 horse`, `" abc-12345 "`, `"short1"`); and QA design text. The CI `security` job (Gitleaks, Semgrep, `npm audit --audit-level=high`) must pass on the PR head before the gate. |
| Library behaviour (read-only source) | `better-auth/dist/plugins/username/index.mjs:166-224`; `api/routes/sign-in.mjs:243-372`; `api/routes/sign-out.mjs:41-90`; `db/internal-adapter.mjs:652-669`; `next/dist/server/app-render/action-handler.js:239-336`; `next/dist/client/components/router-reducer/reducers/server-action-reducer.js:109-293`; `app-router-state.js:405-416`; `app-router.js:103-110,243-261`; `client/assign-location.js` | See the SEC-02 analysis and the SEC-10 verified list. |
| URL parser probe | `node -e` on `new URL(v, "http://same-origin.invalid")` | `/.//evil.com`, `/..//evil.com` and `/%2e//evil.com` all keep the probe origin and resolve to pathname `//evil.com`. `/./login` resolves to `/login`, and `/diary/../api/x` resolves to `/api/x`. |
| Tests read (not run) | `tests/integration/auth-login.test.ts`, `seed-demo.test.ts`, `seed-guard.test.ts`, `src/lib/safe-next.test.ts`, `src/actions/auth.test.ts`, `e2e/nut-18-login-logout.spec.ts`, `tests/acceptance/nut-17/source-scans.test.ts` | They cover the AC-3 counting spy (zero on a path fails), no identifier or password in logs, logout deleting only the current row, the cookie attributes (e2e), the AC-5 table, the seed guard as a child process, and the seed never logging the password. **Gaps:** no dot-segment `next` case (SEC-02); no cross-origin replay of the login and logout actions (SEC-07). No build or e2e was run, per the brief. |

## Findings
| ID | Severity | OWASP / CWE | File:line | Issue | Suggested fix |
|----|----------|-------------|-----------|-------|---------------|
| SEC-01 | **Major** (accepted-risk candidate, D-013 (b)) | A07, A04; CWE-307, CWE-799 | `src/server/services/login-service.ts:47-81`; `src/actions/auth.ts:98-114`; `src/server/auth/auth.ts:49` | Nothing throttles login, per identifier or per IP. The demo IDs `demo_one` and `demo_two` are public (README, public repo), and they share one password. | No code change in this PR. Master records the condition below; AUTH-06 (STORY-02.05) closes it. |
| SEC-02 | **Major** | A01; CWE-601 | `src/lib/safe-next.ts:31-41` (also `:44`, `:63`, `:71-76`); used at `src/actions/auth.ts:113` | `safeNextPath` checks the raw value but returns it unnormalised. `/.//evil.example`, `/..//evil.example` and `/%2e//evil.example` pass, and their resolved path is `//evil.example`. After the action's `redirect`, Next.js builds the client URL from that path. A hard navigation does `location.assign("//evil.example")`, which is an off-site redirect after login (AC-5). The same dot segments also get past the `AUTH_PAGE` and `API_PATH` checks. | Resolve, normalise, re-check the normalised value, and return it (snippet below). Add the three values to `safe-next.test.ts` and to the e2e AC-5 table. |
| SEC-03 | Minor | A09; CWE-778 | `src/server/services/login-service.ts:62-80, 88-90` | Login success, login failure and logout write no security event. Architecture §8 ("Audit logging") and the story's coding-standards emphasis (§4) ask for them. With no throttle (SEC-01), a log is the only way to see an attack. | Log fixed-word events with no identifier: `auth.login.succeeded`, `auth.login.failed` `{reason: "invalid_credentials" \| "malformed"}`, `auth.logout`. Add a `logInfo`/`logWarn` sibling to `logError`. The user ID and request ID join when STORY-01.08 lands. If this is deferred, make it an explicit AUTH-06 / STORY-01.08 AC. |
| SEC-04 | Minor | A07; CWE-521 | `prisma/seed/demo-accounts.ts:19-21, 48-56` | The demo password is checked for length only (8 to 128). The comment says "the password rules of sign-up", but there is no letter-or-digit check and no common-password check. A weak value on public IDs, with no throttle, is the cheapest target on the preview. | Apply the sign-up password rule (the `registerSchema` password part, plus the common list from `data/auth/common-passwords.txt`), or require at least 16 characters. The README and §9.5 should say "generate it in the password manager". |
| SEC-05 | Minor | A07, A09; CWE-613 | `src/server/services/login-service.ts:88-90`; better-auth `sign-out.mjs:49-54` | `signOut` swallows a failed `deleteSession`, and the library logger is off (`auth.ts:52`). The cookie is cleared and the person sees `/login`, but the session row can stay valid for up to 24 h, and nobody knows. | After `signOut`, check that the row for the token is gone, and if it is not, `logError("logout.failed", { reason: "session_not_deleted" })`. Alternatively, delete the row through Prisma first and let a failure surface. Test: stub the delete so it fails, and assert the log line. |
| SEC-06 | Info | A07; CWE-384 (checked, not present) | `src/actions/auth.ts:98-114`; better-auth `sign-in.mjs:113`, `username/index.mjs:212` | Each login creates a new random token, so there is no fixation. `loginAction` does not refuse a signed-in caller (the page does), so a repeat login leaves the earlier session valid until it expires. This is the same as NUT-17 SEC-06. Low impact. | Optional: at the top of `loginAction`, if `getSessionUser()` is not null, `redirect(postLoginPath(next))`. |
| SEC-07 | Info | A01 (CSRF); CWE-352 | `src/components/auth/logout-button.tsx:24`; `src/actions/auth.ts:98,121` | CSRF control for login (login CSRF) and logout: Next.js's Server Action Origin/Host check, plus `SameSite=Lax`. Logout is a POST form and cannot be triggered by GET, prefetch or a link (the e2e test proves GET returns 404). No test replays **these** actions from another origin. NUT-17 had one for sign-up. | QA test idea: replay the login and logout action POSTs with `Origin: https://evil.example`. Expect: refused, no `Set-Cookie`, the session row untouched. |
| SEC-08 | Info | A07; CWE-208 | better-auth `username/index.mjs:174-193` | Timing: a known User ID costs one more DB query (`findCredentialAccount`) than an unknown one. The Argon2 cost is equal (one `verify` against one `hash`). The email path is one joined query either way. User IDs are public by design (NUT-17 AC-5), so this reveals nothing new. AC-3 holds. | None. |
| SEC-09 | Info | A08 (test integrity) | `tests/acceptance/nut-17/source-scans.test.ts:242-249` (5dccd71) | The relaxed scan is narrow: three named files, and only the name rule is lifted. But its value regex only catches `PREVIEW_DEMO_PASSWORD: "…"`. The tests reach the variable through a `PASSWORD_VARIABLE` constant, so `[PASSWORD_VARIABLE]: "literal"` would pass the scan. The tests today use generated values only. It is not a real weakening, because Gitleaks in CI is the control and the real value is never known to agents. | Optional: in those three files, also forbid a string literal after `[PASSWORD_VARIABLE]:`. |
| SEC-10 | Info (verified) | — | see notes | Verified against source: no handler; `rateLimit` off; logger off; the one-Argon2-operation rule on every credential path; uniform refusal; no log of the identifier or password; cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, 24 h, `Secure`/`__Secure-` on preview (NUT-17 SEC-02 fix at `origins.ts:184`); logout deletes the row and expires the cookie, and is harmless with no or a stale cookie; `/more` is guarded by `requireUser()`; seed guard C24 / AC-10. | — |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01 — Login brute force (Major, accepted-risk candidate under D-013 (b))
**Attack scenario.** Someone who can reach `/login` replays the `loginAction` POST in a loop. The Origin check does not stop this, because a script sends a matching Origin or none. The targets are the public demo IDs `demo_one`/`demo_two`, or IDs found through the register "taken" answer (NUT-17 AC-5).

Each guess costs the attacker nothing and the server one Argon2id operation (19 MiB, about 50–100 ms). Nothing in the stack limits the rate:
- `rateLimit.enabled: false` (correct, because the library limiter never runs for `auth.api`);
- no WAF rule;
- AUTH-06 is in S2.

The result is account takeover once the password is guessed. Many parallel guesses also add Argon2 memory and CPU pressure (DoS).

**Why this is not a Blocker in S1:**
- D-013 (b) already accepts AS-SM-04 for the synthetic preview only.
- D-031 confirms the preview sits behind Vercel Authentication (Standard Protection) with no bypass, Shareable Link or Exception.
- HS-4 keeps Production (and any custom domain) empty until G8.
- No real user may register before the S2 closures (D-013).

**Proposed condition for master** (the same shape as NUT-17 SEC-01, so one condition can cover both):
> Until the AUTH-06 login throttle (STORY-02.05) **and** the sign-up throttle (NUT-17 SEC-01) are both on `master`, no deployment that runs this login code may be reachable without Vercel Authentication. Specifically:
> 1. **HS-4 holds:** no Production or `release` deployment and no custom domain before G8 GO (D-031 (4)).
> 2. **No opening on the preview:** no Protection Bypass for Automation, no Shareable Link, no Deployment Protection Exception, and no change of the protection scope.
>    - If the H6b monitor bypass must exist before the throttles land, it is created only after C46, and only the uptime monitor holds it.
>    - Any leak or opening counts as "reachable". The perimeter is then restored and `PREVIEW_DEMO_PASSWORD` is rotated.
> 3. **Re-confirmation:** Santhosh re-confirms the C47 perimeter line in each sprint review package before every fork sync that carries this code.
> 4. **Demo password:** `PREVIEW_DEMO_PASSWORD` is a password-manager-generated value of at least 16 characters that is not used anywhere else (see SEC-04).
> 5. **Exit criterion:** AUTH-06 is merged, and its throttle:
>    - is checked before any lookup;
>    - counts per **resolved account**, not per typed string, so `SanKumar`, `sankumar` and the account's email share one counter (otherwise case-insensitive IDs and the two sign-in paths multiply an attacker's attempts);
>    - also counts per IP (HMAC key, §8 sign-up throttle pattern) and per normalised unknown identifier;
>    - keeps exactly one Argon2 operation on the locked path (architecture §8 rule 4).
>
>    If STORY-02.05 slips out of S2, D-013 makes this a blocking finding on the next story gate.

**Fix owner:** solution-architect and product-owner add the item 5 keying rule to the STORY-02.05 Dev Context. Until then, a Vercel WAF rate-limit rule on `POST /login` is an acceptable interim compensating control.

**Test idea for QA (S2):**
- N+1 wrong passwords for one account, split across `demo_one`, `DEMO_ONE` and `demo1@example.test`. The (N+1)th is throttled.
- The same from one IP across different accounts.
- The Argon2 spy still counts exactly 1 on the throttled path.

### SEC-02 — Open redirect through dot segments in `next` (Major)
**Where.** `safeNextPath` (`src/lib/safe-next.ts:31-41`) checks the **raw** string (single leading `/`, no backslash, no control characters, the same origin once resolved), then returns the raw string. The WHATWG URL parser removes dot segments, including `%2e`. So:

| `next` | Passes today | Resolved pathname |
|--------|--------------|-------------------|
| `/.//evil.example` | yes | `//evil.example` |
| `/..//evil.example` | yes | `//evil.example` |
| `/%2e//evil.example` | yes | `//evil.example` |
| `/./login` | yes (`AUTH_PAGE` misses it) | `/login` |
| `/diary/../api/auth/x` | yes (`API_PATH` misses it) | `/api/auth/x` |

**How it leaves the site.** `loginAction` calls `redirect("/.//evil.example")`:
1. The server sends `x-action-redirect: /.//evil.example` and tries to stream the target through an internal fetch of `${origin}//evil.example` (`action-handler.js:271-336`).
2. When that fetch gives no RSC body, the response is `EMPTY`. That happens on a protected Vercel deployment, where the function's own fetch meets Vercel Authentication, or on any fetch error. The client then takes `completeHardNavigation` (`server-action-reducer.js:283-288`).
3. The redirect URL is same-origin (`https://app//evil.example`), so `canonicalUrl` becomes `createHrefFromUrl(url)` = `"//evil.example"` (`app-router-state.js:411`).
4. The router runs `location.assign("//evil.example")` (`app-router.js:254-259`), and the browser reads that as protocol-relative: `https://evil.example/`.

On the soft-navigation branch, `history.pushState(…, "//evil.example")` throws a cross-origin `SecurityError` instead, so login appears to hang. Both outcomes are wrong.

Confidence: high, from reading the source. **Not executed** (no build or e2e in this review); the QA test below proves it.

**Attack scenario.** A phisher sends `https://<app>/login?next=/.//evil.example`. The victim sees the genuine login page and signs in successfully. They then land on a look-alike "session expired, log in again" page that collects their credentials (CWE-601). This is exactly what AC-5 forbids.

The server-side 307 paths (`/login` for a signed-in visitor, `/register`) are not affected: a browser resolves a `Location` header as a path on the same origin. Only the Server Action redirect is.

**Fix** (`src/lib/safe-next.ts`): return the normalised path and re-check it. Then every later check (`AUTH_PAGE`, `API_PATH`) sees what the browser will see.
```ts
export function safeNextPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_NEXT_LENGTH) {
    return undefined;
  }
  if (!isSingleSlashPath(value) || CONTROL_CHARACTERS.test(value)) return undefined;
  try {
    const url = new URL(value, PROBE_ORIGIN);
    if (url.origin !== PROBE_ORIGIN) return undefined;
    // Dot segments (`/.//x`, `/%2e//x`) collapse in the parser: re-check what the browser will use.
    const normalised = `${url.pathname}${url.search}${url.hash}`;
    return isSingleSlashPath(normalised) ? normalised : undefined;
  } catch {
    return undefined;
  }
}
```
**Tests:**
- Unit (`safe-next.test.ts`): `safeNextPath` returns `undefined` for `/.//evil.example`, `/..//evil.example`, `/%2e//evil.example` and `/%2E%2E//evil.example`.
- Unit: `signedInTarget("/./login")` and `postLoginPath("/diary/../api/x")` both give the Diary.
- e2e: add `["dot segments", "/.//evil.example", DIARY_URL]` and `["encoded dot", "/%2e//evil.example", DIARY_URL]` to the AC-5 table. The existing `strangers` route trap already asserts that nothing leaves the site.

### SEC-03 — Security events
Today `logError` only fires on `INTERNAL`. Architecture §8 lists "login success/failure, lockout" as security events. Suggested change in `login-service.ts`:
```ts
// after the success
logEvent("auth.login.succeeded");
// on the INVALID paths (no identifier, no password, fixed words only)
logEvent("auth.login.failed", { reason: routed.wellFormed ? "invalid_credentials" : "malformed" });
// logoutUser
logEvent("auth.logout");
```
`LogFields` already blocks free text. The user ID and request ID come with the STORY-01.08 logger. Make sure the "no identifier or password in any log line" integration test (`auth-login.test.ts:284`) still covers the new lines.

### SEC-05 — Silent logout failure
`sign-out.mjs:49-54` catches a failed `deleteSession`, logs it through the disabled logger, and still expires the cookie. Suggested change:
```ts
export async function logoutUser(): Promise<void> {
  const requestHeaders = await headers();
  const current = await getAuth().api.getSession({ headers: requestHeaders });
  await getAuth().api.signOut({ headers: requestHeaders });
  if (current !== null && (await sessionStillExists(current.session.token))) {
    logError("logout.failed", { reason: "session_not_deleted" });
  }
}
```
(`sessionStillExists` is a one-line Prisma `count` by token in a repository.) This costs one extra read per logout, which is negligible.

### SEC-10 — Verified items (evidence)
- **Surface:** there is no `src/app/api/auth/**`. The e2e test (`nut-18-login-logout.spec.ts:376-399`) asserts 404 on GET and on cross-origin POST for the sign-in and sign-out paths. `auth.ts` is unchanged by this diff.
- **AC-3:**
  - The service caps the identifier at 254 and the password at 128 before any lookup (no work for an over-length value; validation path).
  - A malformed identifier makes the service run one `hash` itself (`login-service.ts:63-66`), because Better Auth would refuse it before hashing (`username/index.mjs:171-172`, `sign-in.mjs:76`).
  - Better Auth `hash`es an unknown well-formed identifier and `verify`s a known one. Both go through `src/server/auth/argon2.ts`.
  - Our `isValidEmail` uses the same `zod` 4.6.7 `z.email()` that Better Auth uses (no nested copy), so a value we call well formed is never refused by Better Auth before hashing.
  - The refusal is one `fail("UNAUTHENTICATED", …)` with no field. An `APIError` below 500 maps to `invalid_credentials`, except `FAILED_TO_CREATE_SESSION`, which maps to `internal` and is logged with its code only.
- **Kelvin sign / look-alikes:** `routeIdentifier` (`login-identifier.ts:24-28`) sends only ASCII-rule values on, so `toLowerCase()` folding cannot merge two accounts.
- **Session:**
  - Better Auth issues a new token on every login.
  - It is 24 h with `disableSessionRefresh`.
  - IP and user agent are nulled (`auth.ts:101-108`).
  - The cookie is HMAC-signed.
  - e2e checks `HttpOnly`, `Lax`, `Path=/` and 24 h (`:81-98`). `Secure` cannot be asserted on http localhost; on preview it is forced by `origins.ts:184` (NUT-17 SEC-02 fix).
  - No cookie cache, so there is no stale `session_data` after logout.
- **Logout:**
  - It is a POST form to a Server Action (`logout-button.tsx:24`), so there is no GET/prefetch trigger.
  - `signOut` deletes only the current row and expires the cookie. With no cookie or a stale one it is a no-op plus cookie expiry (integration `:330-351`).
  - Back after logout re-runs the guard: e2e "an authenticated page is not cacheable" (`:488`).
- **Enumeration:**
  - One message and one code for an unknown ID, an unknown email, a wrong password and a malformed value.
  - The form clears the password and marks no field.
  - Server Actions answer 200 in every case.
  - With JS off, the credentials never reach the URL (e2e `:595`).
- **Seed (C24 / AC-10):**
  - `assertSeedAllowed` (`prisma/seed/guard.ts:18-36`) calls the shared `decideBuild`, not a copy, and requires `APP_ENV` exactly from `APP_ENVS`.
  - `main()` (`prisma/seed/index.ts:25-46`) runs it before `DATABASE_URL_UNPOOLED` is read and before `new PrismaClient`.
  - Messages name the variable only.
  - `preview.ts` and `demo-accounts.ts` have no entry point, so there is no other way to start a seed. A missing password fails on `preview` and skips on `local`/`ci`.
  - The password is never printed (`seed-demo.test.ts:187`).
  - Rule (d) leaves a real account alone unless both the User ID and the email belong to it.
  - Residual risk, accepted by design: the guard cannot tell what database `DATABASE_URL_UNPOOLED` points at. A person who sets `APP_ENV=local` against a production database by hand would seed it. There is no production database before G8 (HS-4).
- **Commit 5dccd71:** the rename-only edit (`auth-text-field.tsx`) keeps the same assertions. The demo-password relaxation is limited as described in SEC-09.
</details>

## Issues for other roles
- **master:** decide SEC-01 under D-013 (b) with the condition above. It can be merged with the NUT-17 SEC-01 condition into one gate condition with a shared exit criterion ("AUTH-06 and the sign-up throttle on `master`"). Confirm that SEC-02 is fixed in this PR, not deferred: it breaks AC-5.
- **solution-architect / product-owner:** add the SEC-01 item 5 keying rule (per resolved account, case-insensitive, across both paths) to the STORY-02.05 Dev Context. Make the SEC-03 auth events an explicit AC of STORY-02.05 or STORY-01.08 if they are not added here.
- **developer:** SEC-02 (required). SEC-03, SEC-04 and SEC-05 (recommended in the same fix pass; small). SEC-06 is optional.
- **qa-engineer:** add the dot-segment cases to the AC-5 e2e table and the unit tests (SEC-02). Add a cross-origin replay test for the login and logout actions (SEC-07).
- **Santhosh (human):** make sure `PREVIEW_DEMO_PASSWORD` is a generated value of at least 16 characters, used nowhere else (SEC-01 item 4, SEC-04).

## Previous Findings (re-review only)
Not applicable (round 1).

**Tooling gaps:** gitleaks, trufflehog and semgrep are not installed locally, so I relied on the CI `security` job, which has not yet run on this branch. No browser run was done to confirm SEC-02 dynamically (no build or e2e in this review).

## Round 2 (3e5b53e, PR #76)

| Field | Value |
|-------|-------|
| Delta reviewed | Fix commits only: `2e64285` (`next` normalisation), `6e38510` (form refactor), `70381e6` (security events, checked log out, demo password), `e6ab98e` (tests). Merged master and QA content not reviewed. |
| Date | 2026-12-13 |
| **Verdict** | **APPROVE WITH COMMENTS.** SEC-02 is fixed. SEC-01 is accepted by master under D-013 with condition C48 / HS-5 (D-032, gate-log `e8d854e`, Jira NUT-18 14942). No Blocker, Critical or Major is open. |

### Checks run (round 2)
| Check | Result |
|-------|--------|
| CI on PR #76, head 3e5b53e (run 49199440686) | `security` **pass** (Gitleaks, Semgrep, `npm audit --audit-level=high`) and `quality` **pass**. `e2e` was still pending when I read it. |
| Bypass attempts on `safeNextPath` | I ran a verbatim copy of the new function under Node 24 against 35 inputs, then resolved each accepted value against an `https://app.example` base. Script: `scratchpad/fuzz-next.mjs` (session scratchpad, not in the repo). |
| Source reading | `src/lib/safe-next.ts` at 3e5b53e (all of it); the `login-service.ts`, `log-event.ts`, `session-repository.ts`, `demo-accounts.ts`, `index.ts` and `auth-fields.ts` diffs; new tests in `safe-next.test.ts`, `auth-login.test.ts`, `auth-session.test.ts`, `seed-demo.test.ts`, `source-scans.test.ts` and `e2e/nut-18-login.spec.ts`. |

**Bypass results.** Every value that could reach another site is refused or stays on the same origin.
- **Refused** (dot segments collapse to `//host`, or raw `\` and control characters):
  - `/.//evil.example`, `/..//evil.example`
  - `/%2e//`, `/%2E//`, `/.%2e//`, `/%2e%2E//`, `/%2e%2e/%2e%2e//`
  - `/a/../..//evil`, `/./../.././/evil`, `/diary/./..//evil`
  - `/\evil`, `/\\evil`, and a literal tab or newline
- **Accepted, but resolved on the same origin as a plain path:**
  - Encoded slash or backslash: `/%2f/…`, `/%2F%2F…`, `/%5c…`, `/%5C%5C…`
  - Double encoding: `/%252e//…`, `/%252f%252f…`
  - Encoded control characters: `/%09/…`, `/%0a/…`
  - Unicode look-alikes, which are percent-encoded by the parser: U+3000, U+FF0E, U+FF0F, U+2215, U+2028
  - Other: `/x/..%2f/…`, `/@evil.example`, `/#//evil`, `/?//evil`, `/;//evil`, `/..;//evil`, `/ /evil`
- **Why the accepted values are safe:** normalising is idempotent (a second parse gives the same value), and the function returns the normalised value. So Next.js's `assignLocation` and `createHrefFromUrl` and the server's `getAppRelativeRedirectUrl` all see a path that starts with exactly one `/`.

### Previous findings
| ID | Severity | Status | Evidence |
|----|----------|--------|----------|
| SEC-01 | Major | **Accepted** (master, D-013 / D-032, condition C48 / HS-5) | No code change was expected. `rateLimit: { enabled: false }` is unchanged. The README now tells Santhosh to use a generated 16+ character demo password, and the seed enforces it (SEC-04). The condition binds until AUTH-06 and the sign-up throttle are on `master`. |
| SEC-02 | Major | **Fixed** | `safe-next.ts:40-46` returns `pathname + search + hash` and checks it again with `isSingleSlashPath`. The `isAuthPage` and `API_ROOT` checks (`:53-62`, `:88`) now run on the normalised value, so `/./login`, `/%2e/register` and `/diary/../api/auth/x` go to the Diary. Unit cases: six dot-segment refusals, four normalised returns, the auth-page and API cases, and the property-test alphabet extended with `2` and `e`. e2e AC-5 table: `/.//evil.example` and `/%2e//evil.example` (`e2e/nut-18-login.spec.ts:253-255`). The QA journey spec adds 15 more hostile values. Bypass results above. |
| SEC-03 | Minor | **Fixed** | `log-event.ts` adds `logInfo` and `logWarn`, with the same closed `LogFields` type as `logError`. `login-service.ts` writes `auth.login.succeeded` (info) and `auth.login.failed` with reason `malformed` or `invalid_credentials` (warn), plus `auth.logout` (info), `auth.logout.repaired` (warn) and `logout.failed` (error). Every value is a fixed word. There is no identifier, password, user ID or token, so the logs can carry no personal data and cannot be injected into. Tests: `auth-login.test.ts:273-288` asserts the exact event objects, and `auth-session.test.ts:111` covers `auth.logout`. The user ID and request ID come with STORY-01.08, as planned. |
| SEC-04 | Minor | **Fixed** | `demo-accounts.ts` requires at least 16 characters and `meetsPasswordRules` (8 to 128 characters, a letter, a digit; it is now in `auth-fields.ts` and shared with `registerSchema`). The failure message names the variable and the rule, never the value. The common-password list is not applied. That is acceptable at 16+ characters, and I had offered it only as an alternative. The README is updated to match. |
| SEC-05 | Minor | **Fixed** | `logoutUser` reads the session first, calls `signOut`, then `ensureSessionEnded(id)` runs `deleteMany` by session ID (`session-repository.ts`). Outcomes: 0 rows means normal; 1 or more means the library left the row, it is deleted now and `auth.logout.repaired` is written; a throw means `logout.failed` is written and the error is rethrown, so the person is never told they are signed out when they are not. Tests: `auth-session.test.ts:122-160` covers both injected faults. |
| SEC-06 | Info | Open (optional) | `loginAction` still does not refuse a caller who is already signed in. Low impact, as in NUT-17 SEC-06. |
| SEC-07 | Info | Open (QA idea) | No spec replays the login or logout Server Action from another origin. `e2e/nut-18-logout-more.spec.ts:104` covers `/api/auth/*` only. The CSRF control is Next.js's own Origin/Host check, proven for sign-up in NUT-17. Recommended, not required. |
| SEC-08 | Info | No change needed | Timing note only. |
| SEC-09 | Info | **Fixed** | `source-scans.test.ts` restores the strict name rule for every test file: the seed tests now take the name from `DEMO_PASSWORD_VARIABLE`. A second rule refuses any written-out value of 8 or more characters behind `[PASSWORD_VARIABLE]:` or `[DEMO_PASSWORD_VARIABLE]:`. The literals that remain are invalid-length cases or empty strings. |
| SEC-10 | Info | Still holds | The refactor in `6e38510` keeps `next` coming only from the page's sanitised prop (`use-login-form.ts:62`). Autocomplete is unchanged. There is no `dangerouslySetInnerHTML`. |

### New findings (round 2)
| ID | Severity | OWASP / CWE | File:line | Issue | Suggested fix |
|----|----------|-------------|-----------|-------|---------------|
| SEC-11 | Info | A09; CWE-779 | `src/server/services/login-service.ts` (`refused`) | Each refused login now writes one warn line. With no throttle until AUTH-06, a scripted attacker can produce one line per request. Only fixed words are written, so this costs log volume and nothing else. It does not apply while the preview stays behind Vercel Authentication (C48). | None now. AUTH-06 should log a throttled attempt once per window, not once per request. |
| SEC-12 | Info | A07 | `src/server/services/login-service.ts` (`logoutUser`) | `getSession` now runs before `signOut`. If the database is down, log out fails with an error page and the cookie stays, where before the cookie was cleared and the row was silently left. The new behaviour is the honest one and I accept it: the person can see they are still signed in, and the server-side row decides access either way. | None. |

### Counts (open after round 2)
| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 open (SEC-01 accepted by master, condition C48 / HS-5) |
| Minor | 0 open |
| Info | 4 open (SEC-06, SEC-07, SEC-11, SEC-12) |
