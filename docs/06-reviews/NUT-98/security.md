# Review Report — NUT-98 (STORY-02.11 Preview outbox hardening) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-98-preview-outbox-hardening` (PR [#138](https://github.com/sankumar76/Nutrelia-App/pull/138)) |
| Commit reviewed | `92bc4ab` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change does what C45, C42 and C46 ask, and it fails closed where it matters. I found no way past the `/dev/*`
gate on any route Next.js would serve. The key compare hashes both values with SHA-256 and then uses
`timingSafeEqual`. The predicate cannot be fooled by case, Unicode look-alikes (the Kelvin sign), plus-tags,
whitespace, more than one `@`, IP literals or length. The sign-up refusal runs inside the throttle's `try/finally`,
so the `GLOBAL` reservation is released. The retention delete uses the query builder, which is safe because C41 is
on `master`. There are two Minor defence-in-depth gaps: the gate trusts the schema for key length, and "hosted"
depends on `APP_ENV` alone. Neither can be exploited while the build and boot checks run.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff review | `git diff origin/master...92bc4ab` (52 files), changed security files read in full at `92bc4ab` | done |
| Dependency audit | `npm audit --omit=dev --json` (worktree at `92bc4ab`) | 0 vulnerabilities (info/low/moderate/high/critical all 0). `package.json` and `package-lock.json` are unchanged in the diff |
| Secret scan | gitleaks, trufflehog and semgrep are **not installed**. Instead I ran a pattern grep over every added line in `src/`, `e2e/`, `tests/` and `README.md` (API key, secret, token, `re_…`, `sk_…`, private-key blocks, credentialed `postgres://` URLs, 40+ character base64) | No real secret. The only key-like values are the labelled fixtures `TEST_DEV_PAGES_KEY` (`tests/support/auth-secret.ts:18`) and `E2E_DEV_PAGES_KEY` (`e2e/support/dev-pages-key.ts:7`), both named "not-a-real-key" |
| `.env.example` (3e107df) | not read: a permission deny rule blocks the path | **Not reviewed.** I did not work around the denial; see "Issues for other roles" |
| Targeted unit tests | `npx vitest run src/server/security/dev-pages-gate.test.ts src/server/email/email-policy.test.ts src/proxy.test.ts --maxWorkers=1 --coverage.enabled=false` | 3 files, 254 passed |
| Adversarial probe (scratch copy of the pure gate and predicate, run with Node type-stripping outside the repo) | 42 addresses, 17 paths, 7 credential cases | Results below; every result is fail-closed or harmless |
| C41 precondition | `git grep` at `92bc4ab` | `prisma/migrations/20261215190000_database_timezone_utc` and `tests/integration/database-timezone.test.ts` present; no `SET TIME ZONE` in `src/`; the only raw SQL left in `src/` is `src/server/health.ts:67` (`SELECT 1`) |
| Better Auth HTTP surface | `git ls-tree src/app` | No `/api/auth/*` handler is mounted, so `createAccount` (Server Action) is the only sign-up path, and the preview check cannot be bypassed through a direct library endpoint |

**Probe results (key points).**
- *Predicate:* these are false: `a@gmail.com`, `a@ex\u0430mple.test` (Cyrillic а), `\u212Aelivered@resend.dev` (Kelvin), `a@example.com@gmail.com`,
  `"a@gmail.com"@example.test`, `a@[127.0.0.1]`, `a@1.2.3.4`, a trailing `\n`, a leading space, `a@example.test.`, `a@test`,
  `delivered+@resend.dev`, `delivered+.x@resend.dev`, `delivered+a..b@resend.dev`, `delivered+x@sub.resend.dev`,
  `delivered+x%gmail.com@resend.dev`, a 55-character label after `delivered+`, a 257-character address, and `null`, `123` and `{}`.
  These are true: `A@EXAMPLE.TEST`, `DELIVERED@RESEND.DEV`, `delivered++x@resend.dev`, `delivered+a.b@resend.dev`, a 54-character label, `a@foo.localhost`.
  Only an address that passes `isResendTestSink` reaches Resend (`create-email-sender.ts:58`), and that pattern is
  anchored and allows no `%`, `!` or quoted form.
- *Gate:* refused without credentials on a hosted server: `/dev/outbox`, `/DEV/outbox`, `/%64ev/outbox`, `//dev/x`, `/dev%2Fx`, `/\dev/x`, `/dev`, `/dev/`.
  Not gated: `/developer`, `/%2564ev/x`, `/dev%20/x`, `/dev%00/x`, `/Dev;x`, `/dev.rsc`. None of these reaches a
  `src/app/dev/*` route, because Next.js decodes once and matches the `dev` segment exactly. `nextUrl.pathname` has
  dot segments already resolved, so `/x/../dev` arrives as `/dev`. A lower-case `basic` scheme with the right key is
  allowed (RFC 7235 says the scheme is case-insensitive). A wrong key is refused, and so is a blank key on a hosted server.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `src/server/security/dev-pages-gate.ts:90-95` | OWASP A07 / A05; CWE-1390 (weak authentication); AC-6, arch §8 "Developer pages" | The gate accepts any non-blank key. The 43-character minimum and the "required on preview" rule exist only in the env schema (`env-schema.ts:129`, `:136`), which runs at `vercel-build` and at boot (`instrumentation.ts`). The proxy reads `process.env` without validating it. | If a deployment ever runs with a key that skipped the schema (a runtime variable change without a rebuild, or a proxy bundle where `register()` did not run), a short key such as `a` opens `/dev/outbox`, which holds live reset links (RISK-020). Today the build and boot checks block this, so it is not exploitable. | Enforce the minimum in the gate as well. Treat a key under `MIN_DEV_PAGES_KEY_LENGTH` as unset, so it is refused on a hosted server. See the notes below. Unit case: `key: "a"`, `hosted: true` gives `refused`. |
| SEC-02 | Minor | `src/server/config/env-schema.ts:25-27` (`isHostedEnv`), used by `devPagesGateConfig` | OWASP A05; CWE-1188 (insecure default); arch §8 C46 "Key unset" | "Hosted" depends on `APP_ENV` alone. If a Vercel deployment is given `APP_ENV=local` or `ci` by mistake (for example a copied env block) and no `DEV_PAGES_KEY`, the schema accepts it, `/dev/*` is open, and the throttle is relaxed (NUT-97). The schema never compares `APP_ENV` with `VERCEL`. | Needs an operator error, but then the gate opens without any warning. The pattern existed before (NUT-97 SEC-09); this story extends what depends on it. | Design item for the solution-architect. Either count `VERCEL === "1"` as hosted in `isHostedEnv`, or have the schema refuse `APP_ENV` `local` or `ci` when `VERCEL` is set. Not required for this PR. |
| SEC-03 | Info | `src/proxy.ts:84` (matcher excludes `_next/image`) | OWASP A01 (verification note) | `/_next/image` skips the proxy, and with no `images` config every local path is allowed. A request such as `/_next/image?url=%2Fdev%2Foutbox&w=64&q=75` makes the optimizer fetch a `/dev/*` page internally, and that internal fetch may not run the gate. Next.js rejects a non-image body with a 400 and no content, so I expect no leak, but I have not verified it here (no server run, memory cap). On Vercel the optimizer fetches through the edge, where the gate runs. | Expected none, unverified. | QA test idea: with a key set on a `ci` server, request the URL above without credentials. Expect a status other than 200, and no outbox subject or link in the body. Optional hardening: an `images.localPatterns` allow-list that leaves out `/dev/**`. |
| SEC-04 | Info | `src/server/email/email-policy.ts:102-112` | NFR-20, C45 | Only the domain decides, so `name%gmail.com@example.test` is accepted, which percent-hack routing allows. It never leaves the outbox (`isResendTestSink` is false), so nothing is delivered. A tester can still type a string that looks like a real address into `app_user`, just as they could in the User ID. | None for delivery. The data hygiene still relies on the testers, which is acceptable under D-030. | None required. If wanted, refuse `%` and `!` in the local part of reserved-domain addresses too. |
| SEC-05 | Info (good practice) | `dev-pages-gate.ts:56-61`, `:63-95`; `email-policy.ts:61`, `:75-77`; `auth-service.ts:149-154`, `:138`; `create-email-sender.ts:23`; `services/email.ts` purge catch | — | Good practice. The gate compares 32-byte digests with `timingSafeEqual`, so the key length does not leak. It over-matches the `dev` segment in decoded and case-folded form (backslash, `%2F`, double slash). It caps the header at 1 KiB and anchors the Basic regex. The 401 has no body and sends `no-store`. The predicate checks ASCII before it lower-cases. Every log line is fixed text, with no address, subject, key or SQL. The preview refusal sits inside the throttle's `try/finally`, so `settle(false)` releases `GLOBAL`; `tests/integration/nut-98-register-preview.test.ts:119` asserts this. The answer depends on the domain only, so it reveals no account. The query-builder `lt` delete is correct under C41. | — | — |

<details><summary>Detailed notes and code suggestions</summary>

### SEC-01
**Current** (`src/server/security/dev-pages-gate.ts:90-92`)
```ts
const key = request.key?.trim() === "" ? undefined : request.key;
// No key: off where nobody else can reach the app (local, CI), closed everywhere else.
if (key === undefined) return request.hosted ? "refused" : "allowed";
```
**Suggested**: import the constant from the schema file (pure, no `node:*`), or pass it in through `devPagesGateConfig`
```ts
// A key the schema would refuse is treated as unset: closed on a hosted server even if boot validation never ran.
const usable = request.key !== undefined && request.key.trim().length >= MIN_DEV_PAGES_KEY_LENGTH;
const key = usable ? request.key : undefined;
if (key === undefined) return request.hosted ? "refused" : "allowed";
```
Locally, a short key would then leave the gate off, as no key does today. If the team wants a short local key to
refuse instead, return `"refused"` whenever a key is set but too short. Either way the decision stays fail-closed on a
hosted server.

### SEC-02
Suggested shape (architect to decide):
```ts
export function isHostedEnv(appEnv: string | undefined, vercel?: string): boolean {
  if (vercel === "1") return true; // any Vercel deployment is reachable by others
  ...
}
```
Alternatively, add a `superRefine` rule that refuses `APP_ENV` in (`local`, `ci`) when `VERCEL` is set, naming
the variables only.
</details>

## Issues for other roles
- **solution-architect:** SEC-02. Decide whether `VERCEL=1` forces hosted, or the schema refuses a local or CI
  `APP_ENV` on Vercel. This covers the throttle (NUT-97) as well as the C46 gate.
- **qa-engineer:** the SEC-03 test idea (`/_next/image?url=/dev/outbox` with a key set). SEC-01 unit case once fixed.
- **orchestrator / delivery lead:** I could not review `.env.example` (3e107df). A permission deny rule blocks every
  read of that path, including `git diff -- .env.example`. A person, or an agent whose permission allows it, should
  confirm that the file holds key names and comments only (`DEV_PAGES_KEY=` empty, the SEC-05 line) and no real
  value. If any real value is there, it must be rotated, not just removed.
- **reviewer-quality / reviewer-standards:** nothing routed. Placing the check in the service layer (QA-OQ-2) is
  right for security: the throttle settles there.

## Hand-off
- Status: COMPLETE (with one check not done: `.env.example`, blocked by a permission rule)
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 2, Info 3
- Recommended next agent: orchestrator. Consolidate; SEC-01 is a cheap fix for the developer's pass, and SEC-02 goes to the solution-architect.
