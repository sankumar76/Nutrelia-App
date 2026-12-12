# Review Report — NUT-17 (STORY-02.01) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-17-register` (PR #63) |
| Commit reviewed | a0380cd |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS, on one condition: master explicitly accepts SEC-01 (Major) under D-013.** This PR needs no code change for SEC-01. If master does not accept it, the verdict becomes REQUEST CHANGES. The lean auto-pass rule does not apply, because a Major finding is open. |

## Summary
The authentication core is sound, and I checked it against the installed library source, not only the docs:
- Argon2id runs at exactly the OWASP minimum.
- No Better Auth HTTP handler is mounted.
- The library rate limiter and logger are off.
- `nextCookies()` is the last plugin.
- Privileged fields have `input: false`, and the service builds the sign-up body field by field.
- No IP address or user agent is stored.
- The Server Action validates every field again with Zod, so the client schema failing open (`zod-form-resolver.ts:51`) does no harm.

The session cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=86400` and HMAC-signed. It is `Secure` with the `__Secure-` prefix whenever the base URL is HTTPS.

The one significant gap is abuse of registration (SEC-01). Nothing throttles sign-up, and AUTH-06 as scoped is a **login-failure** throttle, so it will not close this gap. The S1 risk is acceptable on the synthetic preview behind Vercel Authentication. My answer to the orchestrator's question: **yes, the "not on any reachable deployment until AUTH-06" condition must also cover `/register`. Its exit criterion must also be widened from "AUTH-06" to "a sign-up throttle exists".**

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 (SEC-01, needs master's acceptance under D-013) |
| Minor | 3 (SEC-02, SEC-03, SEC-04) |
| Info | 5 (SEC-05 to SEC-09) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit | `npm audit` and `npm audit --omit=dev` in the worktree | **0 vulnerabilities** (both) |
| New dependencies | `package-lock.json` diff | `better-auth` 1.7.30 and `@node-rs/argon2` 2.2.2 are pinned exactly. Both are MIT and both are approved in architecture §11. New transitive packages: `@better-auth/*` 1.7.30, `better-call` 1.4.6, `jose` 6.3.1, `kysely` 0.29.9, `@noble/*`, `nanostores`, `rou3`, `set-cookie-parser`, and the `@node-rs/argon2-<platform>` prebuilt binaries. All are MIT, resolve from registry.npmjs.org and carry integrity hashes. **No new install scripts** (both `hasInstallScript` entries in the diff are context lines: the root package and `fsevents`). Telemetry is off (`auth.ts:49`). |
| Secret scan | gitleaks, trufflehog and semgrep are **not installed** locally. Instead I grepped the added diff lines (excluding the lockfile and the password list) for key, token, password and connection-string patterns. CI ran the `security` job on a0380cd (Gitleaks v3.0.0, `npm audit --audit-level=high`, Semgrep 1.188.0 with p/typescript, p/react and p/nextjs). | Grep hits are labelled test fixtures only: `TEST_AUTH_SECRET`, `E2E_AUTH_SECRET` ("…-not-a-real-secret-0000"), and the e2e and unit passwords `Tr0ub4dor&3 horse` and `Password1`. No real secret. CI `security` job **pass** (run 49008328967, head a0380cd). CI generates `BETTER_AUTH_SECRET` per job with `openssl rand`, masked (`ci.yml` e2e job). |
| `.env.example` | not inspected | A local permission deny rule blocks reading `.env*` paths. Gitleaks in CI covers it. |
| Library behaviour (read-only source check) | `node_modules/better-auth/dist/cookies/index.mjs:20-51,169-185`; `api/routes/sign-up.mjs:150-222`; `next/dist/server/app-render/action-handler.js:425-470` | The cookie defaults and our overrides combine as stated above. Sign-up skips the Argon2 hash when the email exists (SEC-05). Next.js's Server Action origin check aborts on an Origin/Host mismatch and lets a request with no Origin through (SEC-07). |
| Existing tests read | `tests/integration/auth-register.test.ts`, `src/actions/auth.test.ts`, `argon2.test.ts`, `origins.test.ts`, `e2e/nut-17-auth-surface.spec.ts` | These cover: privileged fields `role: "ADMIN"` and `emailVerified: true` are ignored; the stored hash string is Argon2id; no IP or user agent is stored; no PII in logs; `/api/auth/*` returns 404 with no `Set-Cookie`; a cross-origin replay is refused; a forged or garbage cookie is treated as a guest. I did not run any build or e2e (per the brief). |

## Findings
| ID | Severity | OWASP / CWE | File:line | Issue | Suggested fix |
|----|----------|-------------|-----------|-------|---------------|
| SEC-01 | **Major** (accepted-risk candidate, D-013) | A04 Insecure design, A07; CWE-770, CWE-799 | `src/server/auth/auth.ts:45`; `src/actions/auth.ts:53-64`; `src/server/services/auth-service.ts:76-104`; architecture `§8:612` (threat table) | Registration has no throttle of any kind, and AUTH-06 (STORY-02.05) as designed counts **login failures** only. Nothing in the backlog closes sign-up abuse. | No change in this PR. Master records a condition (see notes), and the architect extends AUTH-06 or adds a story for a per-IP sign-up throttle. |
| SEC-02 | Minor | A05, A02; CWE-614 | `src/server/auth/origins.ts:46-47`; `src/server/config/env-schema.ts:31-33` | On `APP_ENV=preview` with no usable `VERCEL_*` host, `baseURL` falls back to `http://localhost:3000`. `secureCookies` then becomes `false`, so the preview's session cookie loses `Secure` and the `__Secure-` prefix. The fallback fails open on cookie security. The test at `origins.test.ts:49` only asserts the empty trusted-origin list. | Derive `secureCookies` from the environment (`appEnv === "preview"` means always secure), or refuse to boot on a preview without `VERCEL_URL` (env-schema `superRefine`). Add a test. |
| SEC-03 | Minor | A02; CWE-312 | `prisma/migrations/20261212120000_auth_tables/migration.sql` (`auth_session.token`, `auth_verification.identifier`); architecture `§8:467` | Architecture §8 says "tokens stored hashed by Better Auth". That is not true. Session tokens are stored in plain text, which the signed cookie partly mitigates. `verification.storeIdentifier` defaults to `"plain"`, so S2 reset and verify tokens would also be stored in plain text, and a database or backup read would give a working reset link. | Correct the architecture sentence now. Make `verification: { storeIdentifier: "hashed" }` a binding Dev Context line for STORY-02.03 and the reset story. |
| SEC-04 | Minor | A07; CWE-521 | `data/auth/common-passwords.txt` (2,087 entries); `src/server/auth/common-passwords.ts:48-50` | The blocklist is the 10k SecLists list cut to entries of 8 or more characters: about 2k entries, matched exactly and case-insensitively. It meets AC-3, but the coverage is thin against stuffing lists (NIST 800-63B expects "previously breached" values). | Hardening for the S2 throttle story or later: a larger permissively licensed list (for example 100k entries filtered to 8 or more characters, about 1 MB, still loaded once per process). No change needed for AC-3. |
| SEC-05 | Info | A07; CWE-204, CWE-208 | `src/server/services/auth-service.ts:88,95-103`; better-auth `sign-up.mjs:192-210` | Email existence can still be inferred, both from redirect versus CONFLICT and from timing: the existing-email path skips Argon2. This is accepted under **D-013 (a)** / AS-SM-02 and closed by STORY-02.03. User ID existence is public by design (AC-5). | For STORY-02.03: with `requireEmailVerification: true`, Better Auth hashes on the duplicate path and returns a **synthetic success with `token: null`**. The service must not treat that as "signed in", and must answer both cases the same way. |
| SEC-06 | Info | A01; CWE-841 | `src/actions/auth.ts:53` | The page sends a signed-in visitor away (`register/page.tsx:67-70`), but the action does not. A signed-in browser that calls `registerAction` gets a second account and a new cookie, and the old session stays valid in the database until it expires. Low impact (the same capability a guest has). | Optional: `if ((await getSessionUser()) !== null) return redirect("/diary")` at the top of the action. |
| SEC-07 | Info | A01 (CSRF); CWE-352 | `src/server/auth/origins.ts:36,43`; `auth.ts:38` | For `auth.api.*` calls made without a request, Better Auth's `trustedOrigins` is never consulted. The CSRF control in S1 is **Next.js's Server Action Origin/Host check**. It aborts on a mismatch (e2e "replayed sign-up … from another origin" proves this). It lets a request with no Origin through, which only a handcrafted, credential-less request sends, so it is acceptable. The origins.ts comment "fails closed" refers to a control that is not active in S1. | No code change. When a story mounts an allow-listed handler, re-verify `trustedOrigins`. Optionally reword the comment. |
| SEC-08 | Info | A01; CWE-285 | `src/server/auth/guards.ts:39-51` | `getSessionUser` ignores `app_user.status`. Nothing sets a non-ACTIVE status in S1. | Forward note for the deletion and deactivation stories (S8): the guard denies `DEACTIVATED` (and whatever the grace-period rule says for `DELETION_SCHEDULED`) and revokes sessions. |
| SEC-09 | Info (good practice) | — | see notes | Verified correct: Argon2id parameters; no handler; `nextCookies()` last; limiter and logger off; `input: false`; body built field by field; full server re-validation; fail-closed list loading; no-PII `logError`; `reactMaxHeadersLength: 0` removes the CSP nonce leak in `Link` headers; `x-pathname` is always overwritten by the proxy and passed through `safeNextPath`; C30 does not apply. | — |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01 — Registration abuse and brute force (Major, accepted-risk candidate)
**Attack scenario (in words only).** An unauthenticated client that can reach `/register` replays the Server Action POST in a loop, varying the User ID and email. The Origin check does not stop it, because the client sends a matching Origin or none. Each accepted call does the following:
- runs one Argon2id hash: 19 MiB of memory and about 50-100 ms of CPU. At tens of concurrent calls on one Fluid-compute instance, that is hundreds of MiB, risking OOM and function-time cost;
- writes three rows (`app_user`, `auth_account`, `auth_session`). Unbounded sign-ups fill the Neon free-tier storage (§9.4), which is a denial of service for every user;
- can squat any User ID, and any email address, because verification does not exist until S2.

AC-5 makes User IDs enumerable by design. Combined with no login throttle (NUT-18, AS-SM-04), the attacker gets a ready target list for credential stuffing. Nothing in the stack limits any of this: `rateLimit.enabled: false` is correct but has no effect, because the library limiter never runs for `auth.api` calls. There is no WAF rule, and AUTH-06 only counts failed logins.

**Why it is not a Blocker in S1.** The preview holds synthetic data only (D-005). It sits behind Vercel Authentication (D-002a, §9.5 action 5). D-013 already rules that no invited real user may register before the S2 closures. Production is not part of v1.0.

**Answer to the orchestrator: should the NUT-18 condition cover `/register`?** Yes. I propose that master records the condition as:
> *Until a sign-up throttle **and** the AUTH-06 login throttle are both merged, no deployment that runs this code may be reachable without Vercel Authentication. The Protection Bypass for Automation secret (H6b, planned 13 Jan) stays only in the uptime monitor, which calls `/api/live` only. If it leaks, the preview counts as reachable.*

The exit criterion must name a **sign-up** throttle, because STORY-02.05 as written (AUTH-06: 5 failures per 15 minutes per account and per IP) cannot lift it.

**Fix (owner: solution-architect, then product-owner and scrum-master).** Extend STORY-02.05, or add an S2 story, with a sign-up throttle in the same `auth_attempt` table: an HMAC-SHA256 IP key (`RATE_LIMIT_HMAC_SECRET`) and N successful plus failed sign-ups per IP per hour, checked in `registerUser` **before** the common-password check and Argon2. Add a sign-up row to the §8 threat table (B1, D: "mass registration / resource exhaustion"). A Vercel WAF rate-limit rule on `POST /register` is an acceptable interim compensating control. Sketch:
```ts
// src/server/services/auth-service.ts (S2), first statement of registerUser
if (await isSignUpThrottled(clientIpKey)) return REFUSED.throttled; // maps to RATE_LIMITED 429, AUTH-06 copy
```
**Test idea for QA (S2):** from one IP, N+1 sign-up submits within the window; the (N+1)th returns 429 and creates no row. Rows created stay ≤ N.

### SEC-02 — Preview fallback drops `Secure`
**Current** (`origins.ts:46-47`)
```ts
const baseURL = hosted[0] ?? LOCAL_ORIGINS[0];
return { baseURL, trustedOrigins, secureCookies: baseURL.startsWith("https://") };
```
**Suggested**
```ts
const baseURL = hosted[0] ?? LOCAL_ORIGINS[0];
// A hosted environment is always HTTPS: never let a missing Vercel variable downgrade the cookie.
const secureCookies = input.appEnv === "preview" || baseURL.startsWith("https://");
return { baseURL, trustedOrigins, secureCookies };
```
Alternatively, add an env-schema `superRefine` that fails `APP_ENV=preview` without `VERCEL_URL`, which fails closed at boot. Add an `origins.test.ts` case: `buildAuthOrigins({ appEnv: "preview" }).secureCookies === true`. Vercel always sets `VERCEL_URL`, so this does not trigger today. That is why it is Minor.

### SEC-03 — "Tokens stored hashed" is inaccurate
- `auth_session.token` holds the raw `generateId(32)` value (`better-auth/dist/db/internal-adapter.mjs:343`). The cookie is `token.HMAC(BETTER_AUTH_SECRET)` (`cookies/index.mjs:175`), so a database or backup leak alone cannot forge a cookie. The attacker also needs the secret. That is acceptable for sessions.
- `verification.storeIdentifier` defaults to `"plain"` (`@better-auth/core/dist/types/init-options.d.mts:1224-1230`). For S2 reset and verification links, a read-only database or backup leak then yields a live reset token, which means account takeover within 30 minutes. Set `verification: { storeIdentifier: "hashed" }` in the story that first issues a token.
- Architecture `§8:467`: replace with "password hashes Argon2id; session tokens are random and the cookie is HMAC-signed with `BETTER_AUTH_SECRET`; verification and reset identifiers are stored as SHA-256 (`storeIdentifier: "hashed"`, from S2)".

### SEC-05 — Note for STORY-02.03
When `requireEmailVerification` is `true` (or `autoSignIn` is `false`), `signUpEmail` stops throwing `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`. It hashes the password and returns a synthetic user with `token: null`. `registerUser` currently returns `{ ok: true }` for any non-throwing call, so that story must give the new and duplicate cases one and the same "check your email" answer. The existing AC-6 integration test (`auth-register.test.ts:244`) will need to change with it.

### SEC-09 — Verified items (evidence)
- **Argon2id** (`argon2.ts:10`): `memoryCost: 19_456` KiB, `timeCost: 2`, `parallelism: 1`, with the library default Argon2id. The test asserts `$argon2id$v=19$m=19456,t=2,p=1$`. `verify` errors map to `false`. The 128-character maximum is enforced by Zod and by Better Auth before hashing.
- **Cookie** (library source plus `auth.ts:93-94` plus e2e): name `better-auth.session_token` (`__Secure-` on HTTPS), HttpOnly, SameSite=Lax, Path=/, Max-Age 86,400, HMAC-signed, `disableSessionRefresh`. No `session_data` cookie (cookie cache is off) and no `dont_remember` cookie. It matches the §8 cookie inventory row.
- **No handler:** there is no `src/app/api/auth/**`. The e2e test asserts 404 and no `Set-Cookie` on 6 paths.
- **Server validation** (`actions/auth.ts:55-58`): `registerSchema.safeParse(unknown)` runs on every call. `z.object` strips unknown keys. The regex is `^[A-Za-z0-9_]{3,20}$`. The email is checked by `z.email()`, ≤ 254 characters, local part ≤ 64. Password: 8-128 characters with a letter and a digit. The `username` plugin repeats the 3-20 and `[A-Za-z0-9_]` rule. The database adds CHECK lower() constraints and unique indexes.
- **Logging:** `logError` accepts only `code`, `reason` and `status` (`log-event.ts:8-14`). Better Auth's logger, which would print the email on a duplicate sign-up (`sign-up.mjs:193`), is disabled. The integration test asserts that no email, User ID or password appears in the logs.
- **Headers and CSP:** `security-headers.ts` is unchanged. `reactMaxHeadersLength: 0` stops React's `Link` preload header from carrying the nonce (NUT-11 AC8-11). The e2e test asserts the CSP and `nosniff` on the guard's 307 response. No `redirects()` entry was added (C20 respected).
- **C30:** there is no checkbox and no consent field in `registerSchema`, so the rule does not apply to this story (architecture §8, "Consent integrity"). It stays binding on the first S2 story that adds a checkbox.
- **Open redirect:** `safeNextPath` (`safe-next.ts:20-31`) refuses `//`, `/\`, control characters, backslashes and any value that resolves to another origin. The action itself always redirects to the fixed `/diary`.
</details>

## Issues for other roles
- **solution-architect:** SEC-01 (add a sign-up throttle to the design and a sign-up row to the §8 threat table; AUTH-06 covers login only). SEC-03 (correct §8 line 467; make `storeIdentifier: "hashed"` binding for S2). SEC-02 (decide between the fail-closed boot check and forcing Secure on preview).
- **master:** record SEC-01 as accepted under D-013 with the condition text above. It is the same condition as for NUT-18, extended to `/register`, with the exit criterion "sign-up throttle and AUTH-06 merged".
- **product-owner / scrum-master:** the STORY-02.05 scope (or a new S2 story) must include the sign-up throttle. Otherwise the D-013 condition never lifts. SEC-05 is a note for the STORY-02.03 Dev Context.
- **developer (optional, this PR or S2):** SEC-02, SEC-06.

## Previous Findings (re-review only)
Not applicable (round 1).
