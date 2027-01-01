# ADR-002: Authentication with Better Auth (database sessions, Argon2id, own login throttle)

| Field | Value |
|-------|-------|
| Status | Accepted |
| Date | 2026-12-03 |
| Deciders | solution-architect |
| Related | AUTH-01..06, AUTH-09..12, PROF-04; NFR-03, NFR-04, NFR-16; REQUIREMENTS §2.3 (recommends Auth.js) |

## Context
v1.0 needs email + password sign-up with a user ID that is case-insensitive but displayed as typed
(AUTH-10), login by user ID **or** email (AUTH-11), email verification within 24 h where an unverified user
may sign in and browse but not log food (AUTH-03, UX UJ-01), single-use 30-min reset links with a uniform
response (AUTH-04), sign-out of other sessions on password change (AUTH-05), a lockout after 5 failures per
15 min per account **and** per IP (AUTH-06), session revocation on account deletion (AUTH-09), Argon2id and
HttpOnly/Secure/SameSite cookies (NFR-03). v1.1 adds "remember me" (AUTH-07) and an admin role (ADM-05).

REQUIREMENTS §2.3 recommends Auth.js. Since September 2025 Auth.js is maintained by the Better Auth team,
which recommends Better Auth for new projects; Auth.js v5 never left beta. Auth.js's credentials provider
supports only JWT sessions, so session revocation (AUTH-05, AUTH-09) would need a hand-built check on every request.

## Decision Drivers
- Security correctness with the least custom security code (NFR-03); every line of auth code is reviewed by reviewer-security.
- Server-side revocable sessions (AUTH-05, AUTH-09).
- Built-in verification and reset flows with configurable expiry (AUTH-03/04), saving S2 stories.
- Prisma adapter and our own table names (coding standards SQL naming).
- Licence MIT, active maintenance.

## Considered Options
### Option A — Better Auth 1.x (chosen)
- Pros: database sessions in Postgres via the Prisma adapter; email/password with `requireEmailVerification`
  optional, verification `expiresIn`, `resetPasswordTokenExpiresIn`, `revokeSessionsOnPasswordReset`,
  `changePassword({ revokeOtherSessions })`; `username` plugin stores a normalised lowercase username plus
  `displayUsername` (exactly AUTH-10); custom `password.hash/verify` hooks for Argon2id; origin checks against
  trusted origins (CSRF); MIT.
- Cons: younger library (pin the version, watch advisories); its rate limiter is per IP and path, so AUTH-06's
  per-account rule needs our own table.
- Cost / effort: ~1 enabler story in S1 (config, schema, guards), flows in AUTH stories.

### Option B — Auth.js v5 (beta) credentials provider
- Pros: owner's original recommendation; widely known.
- Cons: maintenance mode; credentials = JWT only; verification, reset, revocation, username rules all hand-built.
- Cost / effort: +2–3 stories of custom security code.

### Option C — Hand-rolled sessions (Oslo-style, as the retired Lucia guide teaches)
- Pros: full control, no dependency.
- Cons: most custom security code of all options; highest review and defect risk on an 8-sprint plan.

## Decision
Use **Better Auth** (pinned 1.x, latest at S1 setup) with:
- Prisma adapter; tables mapped to `app_user`, `auth_session`, `auth_account`, `auth_verification` (snake_case, singular).
- Email + password, `requireEmailVerification: false` (sign-in allowed) — food logging is blocked by our
  `requireVerifiedUser()` guard on every diary write, returning `EMAIL_UNVERIFIED`.
- Verification link 24 h; reset link 30 min, single use, sessions revoked on reset; uniform responses wrapped by our actions.
- `username` plugin: 3–20 chars `[A-Za-z0-9_]`, stored lowercased with a unique index, displayed as typed;
  reserved IDs (AUTH-12) and the common-password list (AUTH-02, a bundled list, no external call) are checked in our Zod schema before Better Auth is called.
- Login action decides the identifier: contains `@` → email sign-in, else username sign-in (AUTH-11).
- Passwords hashed with **Argon2id** via `@node-rs/argon2` (MIT) at OWASP minimum m = 19 MiB, t = 2, p = 1.
- Session cookie HttpOnly, Secure, SameSite=Lax, 24 h lifetime (AUTH-07 "remember me" in v1.1 is a config flag).
- Trusted origins built from Vercel system variables (`VERCEL_URL`, `VERCEL_BRANCH_URL`,
  `VERCEL_PROJECT_PRODUCTION_URL`), never a `*.vercel.app` wildcard. *(Corrected 2027-01-01: v1.0 environments never
  read `VERCEL_PROJECT_PRODUCTION_URL`; see the amendment of that date.)*
- **Login throttle (AUTH-06)** in our own `auth_attempt` table: keys are HMAC-SHA256 of the normalised account
  identifier and of the client IP (secret `RATE_LIMIT_HMAC_SECRET`, so raw IPs are not stored); 5 failures in a
  sliding 15 min per key → locked; rows older than 24 h purged by the daily job.
- Role field (`USER` | `ADMIN`) present from S1, unused until v1.1.

## Consequences
- Positive: revocable sessions, verification and reset with little custom code; AUTH-10 handled by the plugin.
- Negative / trade-offs accepted: deviation from REQUIREMENTS §2.3 (recorded here and flagged to the owner);
  one DB read per authenticated request for the session (cookie cache may be enabled later if NFR-01 needs it).
- Follow-up actions: S1 setup story spikes the config in the first day and records the pinned version
  (developer); reviewer-security checks cookie flags, origin list and throttle tests (each story).

## Verification
Integration tests: case-insensitive register/login (AUTH-10/11), reserved IDs, 6th failed login locked for both
keys (AUTH-06), reset link dead at 31 min and on second use (AUTH-04), other sessions rejected after password
change (AUTH-05), unverified user gets `EMAIL_UNVERIFIED` on diary write (AUTH-03). Playwright checks cookie
flags. ZAP baseline before G8: 0 High (NFR-03).

## Amendment 2026-12-11 (architecture v1.0.7; NUT-17, NUT-18, NUT-19 QA questions)
Decision unchanged; it is made precise as follows (full rules in architecture §8 "Sign-up and sign-in surface" and §5.1
"Sign-up writes"):
- Register, log in and log out call `auth.api.*` from our Server Actions (`nextCookies()` last plugin). No Better Auth
  HTTP handler is mounted by default; a later story that needs one forwards an explicit allow-list of paths (fail
  closed). Better Auth's own `/sign-up/email` is therefore unreachable, so it cannot bypass the 18+ check, the
  common-password list, the User ID rule or the uniform responses.
- Defence in depth: `databaseHooks.user.create.before` requires a server-verified adult registration context (NUT-19);
  privileged user fields are `additionalFields` with `input: false`; the `username` plugin is set to 3-20 characters of
  `[A-Za-z0-9_]`.
- Prisma adapter `transaction: true` (its default is `false`).
- Better Auth's rate limiter is turned off (`rateLimit.enabled: false`); it never applies to `auth.api` calls, and
  AUTH-06's `auth_attempt` throttle is the only throttle.
- No IP address or user agent on `auth_session` (`disableIpTracking` plus a `session.create.before` hook).
- Login timing: exactly one Argon2id operation with the production parameters on every outcome path.

## Amendment 2027-01-01 (architecture v1.0.47; DEF-050, Jira NUT-264, GitHub #183, D-093)
Decision unchanged: exact origins from Vercel system variables, never a wildcard. One line of it is **corrected**: the
Decision listed `VERCEL_PROJECT_PRODUCTION_URL` among the trusted origins, and `src/server/auth/origins.ts` also put it
first for `baseURL`. Vercel sets that variable "always, even in preview deployments" (Vercel docs, System Environment
Variables, read through Context7 `/websites/vercel` on 2027-01-01), and nothing is deployed to Production (HS-4). So on
a Preview every mailed link pointed at an empty, public Production address.

**Drivers:** a link sent from a Preview opens that same Preview (AUTH-03 AC-2 and AC-3, AUTH-04); least privilege on
trusted origins (NFR-03); HS-6 (every hosted deployment stays behind Vercel Authentication).

**Options for the Preview `baseURL`:**
- **A. Branch alias (`VERCEL_BRANCH_URL`) first, then the deployment URL (`VERCEL_URL`) (chosen).** The alias is the
  stable host of the fork's `master` Preview. A link opened later, after another fork sync, opens the newest deployment
  of the same branch: the same Neon branch `preview/master` and the same Preview `BETTER_AUTH_SECRET`, so the token
  still verifies, and the code is the one that matches the migrated database (migrations run forward only, in
  `vercel-build`). Con: the link may open newer code than the code that sent it. Accepted: the token is bound to the
  account and address, not to a deployment, and a link path is a contract for the life of the link (below).
- **B. Deployment URL first.** The link always opens the exact deployment that sent it. Con: after a sync that
  deployment runs old code against a database that newer migrations have changed, so a late click can fail in ways no
  test covers. Rejected as the first choice; kept as the fallback, because Vercel sets `VERCEL_URL` on every
  deployment and `VERCEL_BRANCH_URL` only for a Git branch URL.
- **C. The host of the incoming request.** Exactly the host the person used. Con: a `Host`-derived link is the
  password-reset poisoning class; it needs an allow-list check in every link builder, and the mail is sent inside
  `after()`, away from the request. More moving parts for no gain on a one-branch Preview. Rejected.

Vercel Authentication does not separate A from B: Standard Protection covers both generated URLs (D-031). It does
**not** cover a production domain, which is public, so a Preview link to the Production alias would also take the
token outside the protected hosts once anything is deployed there. That is a second reason for the rule below.

**Decision (binding on the DEF-050 fix and on every later absolute link):**
1. In every v1.0 environment (`local`, `ci`, `preview`), `buildAuthOrigins` never reads
   `VERCEL_PROJECT_PRODUCTION_URL`: not for `baseURL`, not for `trustedOrigins`. The hosted origins, in order, are the
   branch alias, then the deployment URL. `baseURL` is the first of them, else `http://localhost:3000` (unchanged
   fail-closed fallback). `trustedOrigins` is those hosted origins plus, outside `preview`, the two localhost origins.
   `secureCookies` is unchanged.
2. The order is an exhaustive `Readonly<Record<AppEnv, …>>` map, so adding `production` to `APP_ENVS` fails to compile
   until the production row is written (architecture §9.5 HS-4 lift checklist item 1 and new item 5).
3. **Production (not in v1.0; written with the story that adds `production`):** `baseURL` and `trustedOrigins` are the
   Production alias only (plus any custom domain through a variable that story names); never a branch or deployment
   URL, which sit behind Vercel Authentication; no usable Production host refuses boot, with no localhost fallback.
4. Every absolute link in a mail (verification now, reset in NUT-118, notices in NUT-257) takes its origin from
   `origins.baseURL` and from nothing else. Only `auth.ts` maps the `VERCEL_*URL` variables into `buildAuthOrigins`.
5. A link path and its token format stay accepted for the link's whole lifetime (24 h verification, 30 min reset)
   after any change, so option A cannot strand a link that was sent before a sync.

Exact behaviour and the test rows: architecture §8 "Auth base URL and link origin". Reversal cost is one pure
function and its tests, so this is an amendment, not a new ADR.
