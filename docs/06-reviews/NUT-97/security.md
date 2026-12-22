# Review Report — NUT-97 (STORY-02.05) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-97-login-lockout-signup-throttle` (PR #100) |
| Commit reviewed | bd16fd0 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary

The throttle does what architecture v1.0.17 §8 asks for, and I found no way around it. Better Auth has no HTTP handler (only `src/app/api/{health,live}`), so the Server Actions are the only way into sign-in and sign-up, and both run the throttle before any lookup or hash. Insert-then-count can over-count but never under-count. Every store failure fails closed to `INTERNAL` with 0 Argon2id. Known and unknown identifiers take the same steps and get the same answer. The digest matches the QA-OQ-3 contract, and `RATE_LIMIT_HMAC_SECRET` is required and kept separate from `BETTER_AUTH_SECRET`. No secret is committed.

Two Minor hardening items:
- **SEC-01:** the environment policy is "preview, else relaxed". The fix is to invert it so it is deny-by-default before `production` joins `APP_ENVS`.
- **SEC-02:** a blank or trivially weak HMAC secret passes validation.

The RISK-022 / D-040 lockout residual is present exactly as D-040 (1)(a) describes, and HS-6 must hold.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 (SEC-01, SEC-02) |
| Info | 6 (SEC-03 to SEC-08) |

## Checks Run

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff read by SHA | `git diff origin/master...bd16fd0` (86 files); full reads of `keys.ts`, `client-ip.ts`, `request-ip.ts`, `throttle.ts`, `rate-limits.ts`, `auth-attempt-repository.ts`, `login-service.ts`, `auth-service.ts`, `env-schema.ts`, `log-event.ts`, `e2e/support/db.ts` | Findings below |
| Throttle bypass surface | `git ls-tree bd16fd0 -- src/app` for `route.ts`; `git grep toNextJsHandler\|api/auth` | No Better Auth HTTP handler. Only `loginAction` and `registerAction` reach `signIn*`/`signUp`, and both go through the throttle |
| `x-forwarded-for` on Vercel | Context7 `/websites/vercel` (request-headers docs), 2026-12-15 | Confirmed: Vercel overwrites the header and does not forward external IPs, "to prevent IP spoofing". The first-value rule is safe. A proxy in front of Vercel would need `x-vercel-forwarded-for` (see SEC-07 of the NUT-118 design review) |
| IP parsing edge cases | Scratch copy of `client-ip.ts` run under Node 24 (scratchpad, not a shared worktree) | `::ffff:7f00:1` and `::ffff:127.0.0.1` both give 127.0.0.1. `::1`, `::` and `0::1` give `0:0:0:0::/64`, which is loopback on local/ci and a **normal key on preview**. `01.2.3.4`, `""` and `unknown` count as missing, which is the shared key on preview. `fe80::1%eth0` gives a /64. Only the first value is read. Upper-case hex is normalised |
| HMAC encoding vs QA-OQ-3 | Same scratch run: a string key and message against explicit UTF-8 `Buffer`s | Identical: `createHmac("sha256", secret).update(msg)` is UTF-8 for both, with lower-case hex output (`keys.ts:60-67`). The `\0` separators cannot collide, because `keyType` and `space` come from fixed sets without NUL and the value is the last field |
| Dependency audit | `git diff --name-only` for `package*.json` | No manifest or lockfile change, so the audit is not needed for this PR (not run) |
| Secret scan | gitleaks, trufflehog and semgrep are **not installed**. Instead I grepped the added lines for key, token, password, connection-string and PEM patterns, with values redacted in the output | 7 hits, all labelled test fixtures (`*-not-a-real-secret-*`, test passwords). No real secret. CI keys are `openssl rand` per job and masked. `.env.example` could not be read (deny rule, see Hand-off), so it is not covered by this scan |
| Full suite, build, e2e | Not run (brief constraint) | Relied on the PR Dev Record and CI |

## Findings

| ID | Severity | OWASP / CWE | File:line | Issue and attack scenario | Fix |
|----|----------|-------------|-----------|---------------------------|-----|
| SEC-01 | Minor | A05, A04; CWE-1188 (insecure default), CWE-636 | `src/server/rate-limit/client-ip.ts:84-86`; `src/server/services/throttle.ts:246`; `scripts/vercel-build.ts` (no `APP_ENV` check) | **The environment policy allows by default.** `clientIpKeyInput` treats every `APP_ENV` other than `"preview"` as local/ci. On those values loopback becomes no key and a missing header becomes no `IP` key. `hosted = APP_ENV === "preview"` also switches the `GLOBAL` cap off for every other value. AC-12 and architecture §8 say the cap applies on "preview, and production later". When `production` joins `APP_ENVS`, both branches would silently give production the relaxed rules (cap off; header-less requests not IP-limited), and nothing fails to compile. A misconfigured `APP_ENV=ci` on a Vercel preview has the same effect today, because `vercel-build` does not cross-check `APP_ENV` against `VERCEL=1`. **Not exploitable today:** the env schema refuses any value outside local/ci/preview at boot, and the preview has `APP_ENV=preview`. | Name the relaxed environments explicitly, so a new value gets the hosted behaviour. Use an exhaustive map that fails to compile when a value is added: `const THROTTLE_POLICY = { local: { relaxed: true }, ci: { relaxed: true }, preview: { relaxed: false } } satisfies Record<AppEnv, { relaxed: boolean }>;`. Then use `if (!THROTTLE_POLICY[appEnv].relaxed) return parsed ?? MISSING_IP_KEY_INPUT;` and `const hosted = !THROTTLE_POLICY[getEnv().APP_ENV].relaxed;`. Add a unit test that loops over `APP_ENVS` and asserts that only `local` and `ci` are relaxed. Architect (optional, §9.2): `vercel-build` refuses `APP_ENV` in {local, ci} when `VERCEL=1`. |
| SEC-02 | Minor | A02, A05; CWE-1391 (weak credential), CWE-521 | `src/server/config/env-schema.ts:64` (and `:58`, pre-existing) | **A blank or trivially weak secret passes.** `z.string().min(32)` accepts 32 spaces or `"a".repeat(32)`. `isBlank` trims only the Resend keys (`BLANK_IS_MISSING`), not this one. With a guessable key, anyone who reads `auth_attempt` (a backup or DB read, threat B2) could confirm which IPs and emails tried to sign up, by brute-forcing HMAC inputs over the small IPv4 space and candidate emails. That defeats the "only HMACs stored" minimisation (NFR-04, ADR-002). The same applies to `BETTER_AUTH_SECRET`. | Use a shared `secretSchema` for both: `z.string().min(MIN_AUTH_SECRET_LENGTH).refine((v) => v.trim().length >= MIN_AUTH_SECRET_LENGTH && new Set(v).size >= 8)`. The issue reports the name only, never the value, as today. Add `env.test.ts` cases for 32 spaces and 32 × `a`. Can ride with this PR or go to a follow-up; not a gate item. |
| SEC-03 | Info | A09; CWE-778 | `src/server/services/throttle.ts:136, 205-206` | `progress.keyType` is set before each insert and is not cleared after the `IP` step. When the account read (`findAccountId`) throws, `auth.throttle.failed` is therefore logged with `key_type: "IP"`, even though the `IP` step succeeded. The control still fails closed. Only the triage signal is misleading. | Set `progress.keyType = undefined` after each completed step, or record a fixed `reason: "account_read"` for the read. Cross-ref reviewer-quality. |
| SEC-04 | Info | A02 | `src/server/rate-limit/keys.test.ts:18-22` | QA-OQ-3 fixes the exact digest input, but no test pins a known-answer vector. A change to the separator, field order or encoding would pass every current test and silently reset all counters (no security loss, but a broken contract). | Add one known-answer test that computes the expected digest independently in the test (`createHmac` over a literal `"ACCOUNT\u0000account-id\u0000<id>"` with `Buffer.from(..., "utf8")`) and compares it with `hashKey`. QA to pick up. |
| SEC-05 | Info | A04, A07; CWE-645 | `src/server/services/throttle.ts:205-211` | **RISK-022 / D-040 residual confirmed in code.** The `ACCOUNT` row is inserted and counted even when the `IP` key has already tripped (`ip.tripped ?? account.tripped` after both steps). So from this merge until NUT-118 AC-D, one IP can keep **any number** of known accounts locked, as D-040 (1)(a) states. The arithmetic matches: `IP` = `ACCOUNT` = 5 per 15 min, refused at > 5 (`rate-limits.ts:46-52`). The same perimeter dependency covers the sign-up keys (outside RISK-022's wording): 5 attempts lock a victim's email or User ID out of sign-up for 60 min, and the `GLOBAL` cap lets anyone who can submit 30 valid sign-ups a day (3 IPs × 10) block **all** sign-ups for 24 h. | No change in this PR (D-039 (1), D-040 (4)). **HS-6 must not lift with C48 (AC-20):** master's C48 ruling should restate that login (and reset, from 02.04) stay behind Vercel Authentication. Architect and master: add the sign-up griefing items (`EMAIL`/`USERNAME` 60 min, `GLOBAL` 24 h) to the HS-6 re-review scope and RISK-022, so the production-domain review covers them. C71 and C72 stay open. |
| SEC-06 | Info | A07; CWE-204 | `src/server/rate-limit/keys.ts:27-35`; `login-service.ts:103-123` | **Enumeration: no new oracle.** Known and unknown well-formed identifiers make the same `IP` insert and count, one `findUnique`, the same `ACCOUNT` insert and count, and the same answer (`RATE_LIMITED` with `retryAfter` 900, or one Argon2id). The two key spaces stop an unknown identifier from colliding with an account id. Malformed values skip the read, but format is public. On sign-up, the throttle runs before the User ID lookup and the hash, and `retryAfter` is fixed per action. The pre-existing SEC-08 (User ID and email linkage with 2 IPs, at the cost of locking the account) is present as accepted in D-040 (1)(c). | None. |
| SEC-07 | Info | A05 | `e2e/support/db.ts:58-81` | **`clearLoginAttemptsOf` cannot be reached outside tests.** It is imported only by five `e2e/*.spec.ts` files. Nothing under `src/`, `scripts/` or `next.config.ts` imports `e2e/`, and Next bundles only reachable modules. It needs direct DB credentials (`DATABASE_URL`), which are already beyond any throttle. It finds the row by HMAC of the account id, the same way the server does, and its fallback key is the labelled e2e constant. | Optional: add a source-scan test that fails if any file under `src/` or `scripts/` imports from `e2e/`. |
| SEC-08 | Info | A05, A09 | `client-ip.ts:85`; `throttle.ts:183-186` | **Verified as requested:** the loopback-as-missing rule applies on `local`/`ci` only. On preview, loopback is a normal key and a missing or invalid header falls into the shared `missing-client-ip` key, which fails closed (`client-ip.test.ts` "keeps a loopback address as a normal key on the preview"). **NUL fix:** a malformed identifier (NUL, control characters, look-alikes) skips the `app_user` read, so Postgres no longer raises a 500. The attempt is still recorded and hashed with no DB contact, and it still costs one Argon2id when allowed, so the timing class matches unknown accounts (`login-service.test.ts:103-114`). **Log redaction:** `LogFields` is pinned to exactly `code, key_type, reason, status` (`tests/config/age-gate-redaction.test.ts:51`). `key_type` is typed as the enum, and throttle events carry no IP, identifier or hash. **Env:** the separation refinement names both variables and never echoes a value; CI, Playwright and Vitest use separate labelled values. **Still open from the NUT-118 design review:** SEC-05 (no `auth.throttle.ip_fallback` event when the preview falls back) is a STORY-02.04 Dev Context item. | None for NUT-97. |

<details><summary>SEC-01 suggested shape</summary>

**Current** (`client-ip.ts:84-86`, `throttle.ts:246`)
```ts
if (appEnv === "preview") return parsed ?? MISSING_IP_KEY_INPUT;
return parsed === undefined || isLoopback(parsed) ? undefined : parsed;
// …
const hosted = getEnv().APP_ENV === "preview";
```
**Suggested**
```ts
/** Environments nobody else can reach; every other value gets the hosted rules. */
export const RELAXED_THROTTLE_ENV = {
  local: true,
  ci: true,
  preview: false,
} as const satisfies Record<AppEnv, boolean>;

export function clientIpKeyInput(parsed: string | undefined, appEnv: AppEnv): string | undefined {
  if (!RELAXED_THROTTLE_ENV[appEnv]) return parsed ?? MISSING_IP_KEY_INPUT;
  return parsed === undefined || isLoopback(parsed) ? undefined : parsed;
}
// throttle.ts
const hosted = !RELAXED_THROTTLE_ENV[getEnv().APP_ENV];
```
</details>

## Issues for other roles

| Owner | Item |
|-------|------|
| developer | SEC-01 and SEC-02 (Minor: fix in this PR or open a follow-up issue); SEC-03 optional |
| solution-architect | SEC-01: optional `vercel-build` guard (`APP_ENV` must not be local/ci when `VERCEL=1`); state in §8 that the throttle environment policy is deny-by-default when `production` is added. SEC-05: add sign-up griefing (`EMAIL`/`USERNAME`, `GLOBAL`) to the §15 residual row next to RISK-022 |
| master | SEC-05: at the C48 / AC-20 ruling, restate that HS-6 continues for login and reset; add the sign-up griefing items to the HS-6 re-review scope (RISK-022 note) |
| qa-engineer | SEC-04 known-answer digest test; SEC-02 env cases if the developer takes them |
| Santhosh | C67: confirm `RATE_LIMIT_HMAC_SECRET` is set in Vercel Preview with a fresh random value different from `BETTER_AUTH_SECRET`, before the first sync |
