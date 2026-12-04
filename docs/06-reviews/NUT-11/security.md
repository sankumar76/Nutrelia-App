# Review Report — NUT-11 (STORY-01.01) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 (complete; resumed from the paused draft committed in `fdeece5`) |
| Base…branch | `master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | 74bd5f59ada08b998993bc726780bc5daccb0dc9 (`fdeece5` only adds WIP docs) |
| Date | 2026-12-03 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The security baseline is strong. The production CSP uses a nonce and `'strict-dynamic'`, with no
`unsafe-inline` or `unsafe-eval` for scripts. It also sets `object-src 'none'`, `base-uri 'self'`,
`form-action 'self'` and `frame-ancestors 'none'`, and lists no third-party origin (NFR-04). The
development-mode check is fail-secure: any `NODE_ENV` other than `development` gets the strict policy.
CI is least-privilege (`contents: read`). Every action is pinned to a commit SHA, and this review confirmed
that each SHA matches its tag. CI also sets `persist-credentials: false`, triggers on `pull_request` (not
`pull_request_target`) and puts no untrusted event data into `run:` scripts. `env.ts` reports variable
names only, never values. The dependency audit is clean and the `effect` override resolves from the npm
registry with an integrity hash. The secret scan found no real secret. No Blocker, Critical or Major
finding. The four Minor findings are defence-in-depth or supply-chain hardening and do not block the
story gate.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 5 |

Changes from the draft: SEC-04 is now **Info** (was Minor). The lockfile shows `@prisma/config` is the only
package that depends on `effect`, so the global override changes nothing else today. SEC-08 is confirmed
fake. SEC-09 is new (Info).

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff inventory | `git diff --stat master...74bd5f5` | 36 files, +11 326. Security-relevant files read in full: `src/proxy.ts`, `src/lib/security-headers.ts`, `src/server/config/env.ts`, `src/instrumentation.ts`, `src/app/layout.tsx`, `next.config.ts`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `package.json`, `eslint.config.mjs`, `playwright.config.ts`, `.gitignore`, `.env.example`, `prisma/*`, `.husky/pre-commit`, `e2e/security-headers.spec.ts` |
| Dependency audit (local) | `npm audit --audit-level=high` and `npm audit --json` | **0 vulnerabilities** (info 0, low 0, moderate 0, high 0, critical 0) |
| Dependency audit (CI) | CI run 47157209776 at `74bd5f5`, `security` job | `found 0 vulnerabilities` |
| Dependency pinning | `package.json` | All direct dependencies use exact versions (no `^` or `~`). `package-lock.json` is committed and CI installs with `npm ci` |
| `effect` override | `npm ls effect --all`, lockfile inspection | `prisma@7.10.1 → @prisma/config@7.10.1 → effect@3.22.1 overridden`. Only one dependent (`@prisma/config`, which asks for 3.20.0). Resolved from `registry.npmjs.org` with a `sha512` integrity hash. Every `resolved` URL in the lockfile points to `registry.npmjs.org`, with no git, `http:` or `file:` sources |
| Secret scan (local) | gitleaks, trufflehog and semgrep are **not installed**. Instead, a regex grep of the added lines in the diff (lockfile excluded) for GitHub, AWS, Stripe, OpenAI, Resend and Slack token formats, PEM headers, `password=`, `secret=`, `api_key=` and credentials in Postgres URLs | 0 real secrets. 3 hits, all obvious test placeholders in `src/server/config/env.test.ts` (`user:pw@localhost`) |
| Secret scan (CI) | Gitleaks in CI run 47157209776 | `8 commits scanned. no leaks found` |
| SAST (CI) | Semgrep `p/typescript p/react p/nextjs` in CI run 47157209776 | `Ran 74 rules on 16 files: 0 findings` |
| Action SHA ↔ tag | `gh api repos/<owner>/<action>/git/ref/tags/<tag>` (annotated tags dereferenced) | All 4 match: `actions/checkout` v7.0.1 `3d3c42e…`, `actions/setup-node` v7.2.0 `8fccf15…`, `actions/upload-artifact` v7.0.2 `cf430e0…`, `gitleaks/gitleaks-action` v3.0.0 `e0c47f4…` |
| Fake token on PR #10 (SEC-08) | `gh api …/contents/src/lib/bad-secret.ts?ref=ceb3868`. The value was checked in memory and never printed | `ghp_` prefix and the right length, but the CRC32 checksum is **invalid**, so GitHub could never have issued it. The file comment labels it deliberately fake. PR #10 is closed and unmerged. The branch still exists (the housekeeper deletes it in this run) |
| Repository visibility | `gh api repos/sankumar76/Nutrelia-App` | **public**. This matters for SEC-08 (the PR ref is publicly readable) and SEC-09 (anyone signed in to GitHub can download workflow artifacts) |
| Runtime headers | Not run locally. The brief allows no build, and QA is building in parallel, so `.next` is in flux. Evidence used instead: CI e2e at `74bd5f5` (`7 passed`), with `e2e/security-headers.spec.ts` checking the CSP nonce, no `unsafe-inline`, `frame-ancestors 'none'`, no third-party origin, enforced (not report-only) CSP, HSTS, `nosniff`, referrer policy, a fresh nonce per request and the nonce applied to inline scripts, on `/` and on a 404 | Headers verified on HTML pages. Static assets and prefetch responses are excluded by the matcher (`src/proxy.ts:26-35`, see SEC-01). QA test idea below |
| 500 body with an invalid environment | Code reading: `EnvValidationError` (`env.ts:22-34`) carries names only. Production Next.js renders a generic 500 page with no message or stack | No leak path found in code. Not checked at runtime. QA test idea below. The availability side of this case is QLT-01 (reviewer-quality) |
| CI workflow hygiene | Reading `ci.yml` | `permissions: contents: read`; `persist-credentials: false` on all three checkouts; no `pull_request_target`; no `${{ github.event.* }}` in `run:`; `GITHUB_TOKEN` passed only to Gitleaks; the `security` job does not run `npm ci`, so install scripts never run next to the token |

## Findings
| ID | Severity | OWASP / CWE | File:line | Issue | Impact | Suggested fix |
|----|----------|-------------|-----------|-------|--------|---------------|
| SEC-01 | Minor | A05 / CWE-693 | `src/proxy.ts:26-35` | The fixed headers (HSTS, `nosniff`, Referrer-Policy, Permissions-Policy, and frame protection, which lives only in the CSP `frame-ancestors`) are set only where the proxy runs. The matcher skips `_next/static`, `_next/image`, `favicon.ico` and prefetch requests, so those responses carry none of these headers. There is no `X-Frame-Options` fallback for browsers without CSP Level 2. | Low. These are non-HTML assets and RSC payloads. Vercel adds HSTS itself. Missing `nosniff` on assets is a defence-in-depth gap only. | Set the static headers for every path in `next.config.ts` `headers()` (`source: "/:path*"`), adding `X-Frame-Options: DENY`. Keep only the per-request CSP and nonce in the proxy. |
| SEC-02 | Minor | A08 / CWE-494, CWE-1357 | `.github/workflows/ci.yml:103` | `python3 -m pip install --user semgrep` is not pinned, while everything else in the pipeline is (exact npm versions, action SHAs). | A broken or compromised Semgrep release could change or silence the security gate. The step holds no secret, so the impact is limited to the integrity of the check. | Pin the version (`semgrep==<x.y.z>`), ideally with `--require-hashes`, or run the `semgrep/semgrep` container image pinned by digest. Dependabot can then raise update PRs. |
| SEC-03 | Minor | A06 / A08 / CWE-1357 | `.github/dependabot.yml:3-14` | No `cooldown` is set. Dependabot proposes a release on the day it is published, which is when hijacked npm releases are usually still live. | With `MERGE_POLICY = all-auto`, a malicious same-day release has a shorter route to the base branch. | Add `cooldown: { default-days: 5 }` (or similar) to both ecosystems. Security updates are not delayed by cooldown. |
| SEC-04 | Info (was Minor) | A06 | `package.json:58-60` | `overrides.effect` is global, so it replaces every copy of `effect` in the tree. Verified: today the only dependent is `@prisma/config`, and the package comes from the registry with an integrity hash. Moving to 3.22.1 fixes the ReDoS advisory instead of lowering the audit level, which is the right approach. | None today. A future package that depends on `effect` would be forced to 3.22.1 without any warning. | Optional: scope it as `"overrides": { "@prisma/config": { "effect": "3.22.1" } }`. Track its removal for when Prisma updates its pin (the PR already lists this follow-up). |
| SEC-05 | Minor | A03 / CWE-79 | `eslint.config.mjs:72-78` | Architecture §8 says "no `dangerouslySetInnerHTML`", but no lint rule enforces it. `no-restricted-syntax` bans only enums, and `react/no-danger` is not enabled. | Later stories could add raw-HTML sinks that are caught only by Semgrep's audit rules in CI, if at all, and never at commit time. | Add `"react/no-danger": "error"` for `**/*.tsx`, so the architecture rule holds from the first UI story on. |
| SEC-06 | Info | A02 / CWE-330 | `src/lib/security-headers.ts:52-54` | `btoa(crypto.randomUUID())` gives 122 random bits from a CSPRNG, new for every request. That is effectively unguessable, but just under the CSP3 recommendation of at least 128 bits. | None in practice. | Optional: `btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))`. |
| SEC-07 | Info | A09 | `src/lib/security-headers.ts:20-31` | No CSP violation reporting (`report-to`) and no Trusted Types. | CSP regressions in the preview go unnoticed until an e2e test fails. | Later story: a same-origin report endpoint (no third-party origin, NFR-04). Consider `require-trusted-types-for 'script'` once the UI stack is settled. |
| SEC-08 | Info | A02 / CWE-798 | PR #10, `src/lib/bad-secret.ts` on branch `tmp/NUT-11-ac4-violations` | Confirmed fake: the `ghp_` checksum is invalid, so it is not a GitHub-issued token. It is not in PR #9. Deleting the branch leaves `refs/pull/10/head` behind, which GitHub keeps and which is publicly readable because the repository is public. | No credential exposure. Residual: third-party secret scanners may raise false alerts on the public PR ref. | Housekeeper deletes the branch (this run). No rotation needed. Purging `refs/pull/10/head` needs GitHub Support and is optional. **For later AC-4-style runs:** build fake tokens from obviously invalid strings (for example the Gitleaks test fixtures) and use a local-only branch where possible, so nothing reaches a public PR ref. |
| SEC-09 | Info | A01 / A02 / CWE-200 | `.github/workflows/ci.yml:75-80`, `playwright.config.ts:15-16` | When a run fails, the Playwright HTML report and traces (`trace: "retain-on-failure"`, which records network traffic, DOM snapshots and typed input) are uploaded as artifacts kept for 7 days. In a **public** repository anyone signed in to GitHub can download them. | None today. The e2e job uses only synthetic data and holds no secret. The risk starts if a later story passes preview credentials (for example `PREVIEW_DEMO_PASSWORD`) or non-synthetic data into e2e. | Keep the e2e job secret-free and data-synthetic (NFR-04). If a later story needs a credential in e2e, switch traces off for that spec or drop the artifact upload. Note this in the test strategy. |

<details><summary>Detailed notes and code suggestions</summary>

### SEC-01
**Suggested** (`next.config.ts`)
```ts
const staticSecurityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: staticSecurityHeaders }],
};
```
The proxy then sets only `Content-Security-Policy` (and `x-nonce` on the request). Keep the existing
`buildSecurityHeaders` unit test as the single source of the values (import the constants in both places).

### SEC-02
**Suggested** (`ci.yml`)
```yaml
      - name: Semgrep
        run: |
          python3 -m pip install --user "semgrep==<pinned version>"
```

### SEC-03
**Suggested** (`dependabot.yml`, both entries)
```yaml
    cooldown:
      default-days: 5
```

### SEC-05
**Suggested** (`eslint.config.mjs`, in a `**/*.tsx` block)
```js
rules: { "react/no-danger": "error" },
```
</details>

### QA test ideas (for qa-engineer, no build run by this reviewer)
- SEC-01: `GET` one `_next/static/...` asset and one request with header `next-router-prefetch: 1`. Today
  both are expected to have **no** `x-content-type-options` or HSTS. After the SEC-01 fix, both should have them.
- Invalid environment: start the production build with `APP_ENV=bogus` and `DATABASE_URL` set to a
  recognisable placeholder URL. Request `/` and assert that the response body contains neither the value nor
  the word `DATABASE_URL`, and that the server log names the variables without their values.

### Praise (verified)
- `proxy.ts:17-19` overwrites any `x-nonce` or `Content-Security-Policy` request header the client sends,
  so a client cannot inject the nonce.
- `env.ts` builds its error from schema key names only and keeps no Zod message or `cause`. The tests prove
  that values are never echoed. The `server-only` import keeps the module out of client bundles. `APP_ENV`
  has no `production` value, so the app refuses to boot as production (v1.0 is preview-only, D-010).
- Exact versions for every direct dependency, a registry-only lockfile, and action SHAs checked against
  their tags. The supply chain is in good shape for a first story.
- `.gitignore` ignores `.env` and `.env.*` and allows only the names-only `.env.example`. Personal
  MyFitnessPal exports and licence-restricted reference data are also excluded.
- The strict production `style-src` (nonce, no `unsafe-inline`) is a good default. Any later relaxation
  through `style-src-attr` must be a logged decision, as the PR says.

## Issues for other roles
- **solution-architect:** decide whether the fixed headers move to `next.config.ts` with only the CSP left in
  the proxy (SEC-01). Decide whether `env.ts` should enforce NFR-04 `sslmode=require` once STORY-01.02 makes
  `DATABASE_URL` required. Add to the test strategy the rule that e2e stays secret-free and synthetic,
  because CI artifacts in this public repository can be downloaded (SEC-09).
- **reviewer-quality:** the availability side of an invalid environment (500s instead of exit) is QLT-01.
  This review only checked that nothing leaks.
- **housekeeper:** delete `tmp/NUT-11-ac4-violations`. `refs/pull/10/head` stays and is accepted (SEC-08,
  fake value confirmed).

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Blocker 0, Critical 0, Major 0, Minor 4, Info 5
- Artefacts written/updated: `docs/06-reviews/NUT-11/security.md`
- Jira / GitHub updates: Jira NUT-11 hand-off comment 13913. No GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (supply-chain items SEC-02 and SEC-03 sit under the existing B4 threat-model row)
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally (CI runs them; a local grep was
  used instead). Runtime header check not run locally (no build allowed, so CI e2e evidence was used)
- Recommended next agent: orchestrator. Consolidate SEC-01, SEC-02, SEC-03 and SEC-05 (Minor, quick fixes)
  into `consolidated.md` with STD-01, QLT-01 and QLT-02

---

## Round 2 (e8a21ca)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (delta: `git diff 0a5117a..e8a21ca`) |
| Scope | B2, B10, B11, B13, A1 (no-leak side), the B10 gap ruling (issue #14), plus security-relevant new lines in the fix diff (`actions/cache`, CI expressions) |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | Open count |
|----------|-----------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (SEC-11, new) |
| Info | 7 (SEC-04, 06, 07 carried; SEC-10, 12, 13 new; SEC-01 residual = SEC-10) |

### Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| CI at head | `gh run view 47343314349` | head `e8a21ca`; `quality`, `e2e`, `security` all **success** |
| Secret scan (CI) | Gitleaks log, run 47343314349 | `13 commits scanned. no leaks found` |
| Secret scan (local) | Regex grep of the added lines in `0a5117a..e8a21ca` (same patterns as round 1; gitleaks/trufflehog not installed) | 0 real secrets. 2 hits, both `u:p@` placeholders in `docs/07-qa/NUT-12-test-cases.md` (QA test design, not code) |
| Dependency audit (CI) | `npm audit --audit-level=high`, run 47343314349 | `found 0 vulnerabilities`. Only dependency change: `yaml` 2.9.1 (dev, exact pin, B17) |
| SAST (CI) | Semgrep `1.188.0` (`p/typescript p/react p/nextjs`), run 47343314349 | Installed at the pinned version, job green |
| Semgrep pin | PyPI JSON API for `semgrep` | `1.188.0` exists, not yanked, published 2026-12-02 23:44 UTC (latest) |
| `actions/cache` SHA ↔ tag (new action) | `gh api repos/actions/cache/git/ref/tags/v6.1.0` | `55cc834…` matches the SHA pinned in `ci.yml` |
| Next.js routing order (B10 gap) | Read `node_modules/next/dist/server/lib/router-utils/resolve-routes.js` (Next 16.5.0) | Route order: `headers` → `redirects` (incl. the internal trailing-slash redirect) → proxy. `headers()` entries collect into `resHeaders`, but a config-level redirect returns `resHeaders: null` (l. 567-573), so **every** `next.config` redirect drops them, not only the trailing-slash 308. A proxy redirect keeps `resHeaders` (l. 515-527) |
| Unit and lint-guard tests | `npx vitest run tests/lint/guards.test.ts src/instrumentation.test.ts src/lib/security-headers.test.ts tests/acceptance/nut-11/ac6-env-validation.test.ts tests/acceptance/nut-11/ac8-security-header-builder.test.ts` | 55/56 on the first run. The one failure was a QLT-09 guard case that hit the default 5 s timeout while other agents loaded the machine (170 s run). Re-run of `guards.test.ts` with `--testTimeout=120000`: **6/6 passed**, including the SEC-05 `react/no-danger` case |
| Runtime headers | Not run locally (other agents share `.next`). Evidence: CI e2e green at `e8a21ca`, which asserts the static headers on `/`, a 404 and a built `/_next/static` script, plus the developer's `curl -I` measurement of the 308 | Covered by CI. The 308 gap is confirmed by the Next.js source above |
| Throwaway branch (SEC-08) | `gh api …/branches/tmp/NUT-11-ac4-violations` | 404, deleted (housekeeping log 2026-12-04) |

### Status of round-1 items in scope
| Item | Round-1 ID | Status | Evidence |
|------|-----------|--------|----------|
| B2 | SEC-02 (Minor) | **Fixed** | `ci.yml:119` `semgrep==1.188.0`; CI installs that exact version. Hash pinning was declined with a stated reason (pip hash mode needs the whole transitive tree; CI-only tool holding no secret). Accepted. Residual is SEC-12 (Info) |
| B10 | SEC-01 (Minor) | **Fixed**, residual gap ruled below as SEC-10 (Info) | `next.config.ts:10-18` sends `STATIC_SECURITY_HEADERS` (HSTS, nosniff, Referrer-Policy, Permissions-Policy, `X-Frame-Options: DENY`) on `/:path*`; `src/proxy.ts:21-22` sets only the CSP, and the request-side `x-nonce`/CSP overwrite is unchanged (still non-injectable). Single source of values in `src/lib/security-headers.ts:43-50`. e2e covers `/`, 404 and a static asset. CSP values unchanged from round 1 |
| B11 | SEC-03 (Minor) | **Fixed** | `.github/dependabot.yml`: `cooldown.default-days: 5` on both `npm` and `github-actions`. Security updates are not delayed by cooldown. The new `groups` (B12) keeps majors and security updates in their own PRs |
| B13 | SEC-05 (Minor) | **Fixed** | `eslint.config.mjs`: `react/no-danger: error` on `**/*.tsx`; `tests/lint/guards.test.ts:64-73` proves `dangerouslySetInnerHTML` is rejected; no raw-HTML sink anywhere in `src/` or `e2e/` |
| A1 (no-leak side) | QLT-01 (quality owns availability) | **Verified, no leak** | `src/instrumentation.ts:10-21` logs only `error.message` of `EnvValidationError`, which `env.ts:26-31` builds from schema key names and a missing/invalid flag; `z.object` strips unknown keys, so no other name or value can appear. Other errors are re-thrown (normal Next.js path, nothing env-specific). `process.exit(1)` stops the server before it listens, so it can no longer serve 500s. The unit test (`instrumentation.test.ts:36-46`) and the real-`next start` e2e (`e2e/env-fail-fast.spec.ts`) both assert that a sentinel value never reaches stdout or stderr; e2e is green in CI at `e8a21ca`. The e2e spawns `next` without a shell and with fixed arguments |
| — | SEC-09 (Info) | **Closed** | Architecture §13 now has the "e2e stays secret-free and synthetic" rule (v1.0.2) |
| — | SEC-08 (Info) | **Closed** | Remote branch deleted. `refs/pull/10/head` remains, accepted (fake value) |
| — | SEC-04, SEC-06, SEC-07 (Info) | Unchanged, optional | Not in scope of the fix pass |

### B10 gap ruling (issue #14): trailing-slash 308 without security headers
**Ruling: acceptable for this story. Severity Info (SEC-10). No code change required before merge.**

Why it is Info rather than Minor:
- The 308 has no body, so `nosniff` and Permissions-Policy have nothing to apply to. Framing is decided by
  the headers of the final document, which carries both `frame-ancestors 'none'` and `X-Frame-Options: DENY`.
  A redirect response cannot be rendered in a frame.
- Referrer-Policy on a redirect only changes the referrer sent to the redirect target. The target is the
  same origin, and the policy we send is the browser default anyway.
- HSTS: the redirect is served over HTTPS and the browser follows it at once to a 200 that does carry
  HSTS. So the only effect is that the policy is recorded one response later. The real first-visit
  exposure (an `http://` request before any HSTS is seen) is the same with or without this header. It is
  closed only by HSTS preload, which architecture already records as a domain-owner decision.
- Vercel runs Next.js in minimal mode, where its edge router, not `resolve-routes.js`, applies headers and
  redirects. The production-like behaviour may therefore differ from `next start`.

What must follow (none of it blocks NUT-11):
1. **QA, on the first Vercel preview (NUT-12 or the next story with a preview URL):** `curl -sI https://<preview>/abc/`
   and record whether the 308 has HSTS. If it does, close issue #14 as "Vercel covers it". Test idea only, no exploit.
2. **solution-architect, architecture §8 (one line):** the source shows that *every* `next.config.ts`
   `redirects()` entry drops the `headers()` values on `next start`, not only the trailing-slash 308. Rule: an
   application redirect is issued from `src/proxy.ts` (`NextResponse.redirect`, which keeps the headers) or from
   a route handler or server action, not from `redirects()` in `next.config.ts`. Revisit issue #14 (option
   `skipTrailingSlashRedirect` plus a proxy redirect) only if the preview check fails **and** the HSTS preload
   decision is made, because only then does the gap matter.
3. Keep issue #14 open with label `follow-up` and add the finding that it applies to all config redirects (item 1 of #14).

### New findings (round 2)
| ID | Severity | OWASP / CWE | File:line | Issue | Impact | Suggested fix |
|----|----------|-------------|-----------|-------|--------|---------------|
| SEC-10 | Info | A05 / CWE-693 | `next.config.ts:13-18` (Next.js `resolve-routes.js:567-573`) | On `next start`, config-level redirects (the trailing-slash 308 today, any `redirects()` entry later) carry none of the static security headers. | None measurable (ruling above). | Follow-ups 1-3 above. No change in this story. |
| SEC-11 | Minor | A05 / CWE-1059 (inaccurate documentation) | `next.config.ts:10`, `src/lib/security-headers.ts:40` | Both comments state the static headers are sent "including static assets **and redirects**". The Next.js source and the developer's own measurement show redirects are excluded. | A later developer may trust the comment and add a `redirects()` entry, or remove a proxy-side header, assuming coverage that does not exist. | Comment-only change, e.g. `next.config.ts`: `// Fixed security headers on every page, 404 and static asset (SEC-01). Next.js does not apply headers() to config-level redirects, including the trailing-slash 308 (issue #14, SEC-10).` and the same wording in `security-headers.ts`. Fix in this PR if another developer pass happens; otherwise with issue #14. Does not block the gate. |
| SEC-12 | Info | A08 / CWE-1357 | `.github/workflows/ci.yml:119` | The Semgrep pin sits in a `run:` line, which Dependabot does not read, so it will never get an update PR and will silently go stale. It was pinned one day after release (2026-12-02), inside the 5-day cooldown this PR adopts for everything else. Transitive Python dependencies float (`certifi>=…`, `click~=…`). | Integrity of the SAST check only; the step holds no secret. No advisory against 1.188.0 known. | Later (optional): move the pin to `.github/ci-requirements/semgrep.txt` (`semgrep==x.y.z`), install with `pip install -r`, and add a `pip` ecosystem entry for that directory to `dependabot.yml` with the same cooldown. Or run the `semgrep/semgrep` image pinned by digest. |
| SEC-13 | Info (praise) | A08 | `.github/workflows/ci.yml:73-90` | New `actions/cache` pinned to a SHA that matches `v6.1.0`. `cache-hit` reaches the script through `env:` (`CACHE_HIT`), not by `${{ }}` interpolation in `run:`, so there is no expression injection. `$browsers` comes from constants only. Cache scopes stop a fork PR from writing to the `master` cache, so poisoning the cached browsers needs write access to the repository. | None. | None. |

### Issues for other roles (round 2)
- **solution-architect:** architecture §8 line on redirects (B10 ruling, follow-up 2). Optional: SEC-12 approach for CI tool pins.
- **qa-engineer:** preview check of the 308 headers (follow-up 1), to be run on the first story with a preview URL.
- **reviewer-quality / reviewer-performance:** `tests/lint/guards.test.ts` runs ESLint through the API. Under
  load a QLT-09 case passed only with a longer timeout (default 5 s exceeded). Consider a per-file
  `testTimeout` so the suite does not flake on busy runners. Not a security issue.
- **developer:** SEC-11 comment wording (optional in this PR).

### Hand-off (round 2)
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Open: Blocker 0, Critical 0, Major 0, Minor 1 (SEC-11), Info 7
- B2, B10, B11, B13 fixed; A1 verified to leak no value; B10 gap ruled Info and accepted for this story
- Tooling gaps: gitleaks, trufflehog and semgrep are still not installed locally (CI evidence used); no local runtime header check (shared `.next`)
