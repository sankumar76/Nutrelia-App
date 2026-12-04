# Review Report — NUT-11 (STORY-01.01) — Security

> **DRAFT - paused, review incomplete.** Paused on the orchestrator's instruction (delivery lead rebooting).
> Findings below come from reading the code and have not been checked by any tool yet. They may change
> when the review resumes. **There is no verdict yet.**

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 (draft, paused) |
| Base…branch | `origin/master...feat/NUT-11-project-setup-ci` |
| Commit reviewed | 74bd5f59ada08b998993bc726780bc5daccb0dc9 |
| Date | 2026-12-03 |
| **Verdict** | PENDING. So far: no Blocker, Critical or Major. Leaning towards APPROVE WITH COMMENTS |

## Summary (preliminary)
The security baseline is strong. The production CSP uses a nonce and `'strict-dynamic'`, with no
`unsafe-inline` or `unsafe-eval` for scripts. It also sets `object-src 'none'`, `base-uri 'self'`,
`form-action 'self'` and `frame-ancestors 'none'`. The development mode check is fail-secure: any
`NODE_ENV` other than `development` gets the strict policy. In CI, permissions are least-privilege
(`contents: read`), every action is pinned to a commit SHA, `persist-credentials: false` is set, the
workflow uses `pull_request` (not `pull_request_target`), and no untrusted event data is placed into
`run:` scripts. `env.ts` reports variable names only, never values. The gaps found so far are only for
defence in depth and hardening.

| Severity | Count (so far) |
|----------|----------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff inventory | `git diff --stat origin/master...74bd5f5` | 36 files, read the security-relevant ones in full |
| Dependency audit | `npm audit --audit-level=high` | **NOT YET RUN** (developer and CI run 47157209776 report 0 vulnerabilities; not independently verified) |
| `effect` override in lockfile | `npm ls effect`, lockfile inspection | **started, interrupted by the pause** |
| Secret scan | gitleaks / trufflehog / semgrep not installed locally | **NOT YET RUN**. Still to do: grep the diff for key, token and password patterns. CI Gitleaks passed per PR body |
| Action SHA ↔ tag verification | `gh api` on each action's tag | **NOT YET RUN** |
| Runtime header check | `next build && next start` + curl | **NOT YET RUN** |

## Findings (preliminary)
| ID | Severity | OWASP / CWE | File:line | Issue | Suggested fix |
|----|----------|-------------|-----------|-------|---------------|
| SEC-01 | Minor | A05 / CWE-693 | `src/proxy.ts:26-35` | The fixed headers (HSTS, `nosniff`, Referrer-Policy, Permissions-Policy, and frame protection, which lives only inside the CSP) are set only where the proxy runs. The matcher skips `_next/static`, `_next/image`, `favicon.ico` and prefetch requests, so those responses carry none of these headers. | Set the static headers for every path, including `X-Frame-Options: DENY` as a fallback for old browsers, in `next.config.ts` `headers()` (`source: "/:path*"`). Keep only the per-request CSP in the proxy. |
| SEC-02 | Minor | A08 / CWE-1357, CWE-494 | `.github/workflows/ci.yml:103` | `pip install --user semgrep` is not pinned. A bad or compromised release could change the result of the security gate (supply-chain risk). The step has no secrets, so the impact is limited to the integrity of the check. | Pin the version (`semgrep==<x.y.z>`), ideally with `--require-hashes`, or use the pinned `semgrep/semgrep` container image by digest. |
| SEC-03 | Minor | A06 / A08 / CWE-1357 | `.github/dependabot.yml:3-14` | There is no `cooldown`. Dependabot proposes a release on the day it is published, which is when hijacked npm releases are most often caught and pulled. | Add `cooldown: { default-days: 5 }` (or similar) to both ecosystems. Security updates are not delayed by cooldown. |
| SEC-04 | Minor | A06 | `package.json:58-60` | `overrides.effect` is global, so it replaces every copy of `effect` in the tree, not only the one pinned by `@prisma/config`. The move from 3.20.0 to 3.22.1 is a compatible minor bump, and it fixes the advisory instead of lowering the audit level. That is the right approach. **Still to check:** that the lockfile resolves the package from `registry.npmjs.org` with an integrity hash, and that no other package depends on `effect`. | Prefer a scoped override, `"overrides": { "@prisma/config": { "effect": "3.22.1" } }`, and raise the follow-up issue to remove it when Prisma updates its pin (already listed in the PR). |
| SEC-05 | Minor | A03 / CWE-79 | `eslint.config.mjs` | Architecture §8 says "no `dangerouslySetInnerHTML`", but no lint rule enforces it: no `react/no-danger`, and no `no-restricted-syntax` entry was found by grep. | Add `"react/no-danger": "error"` so the rule holds for every later story. |
| SEC-06 | Info | A02 / CWE-330 | `src/lib/security-headers.ts:52-54` | `btoa(crypto.randomUUID())` gives 122 random bits from a cryptographically secure generator, a new value per request. That is effectively unguessable, but it is just under the CSP3 "at least 128 bits" recommendation. | Optional: `btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))`. |
| SEC-07 | Info | A09 | `src/lib/security-headers.ts:20-31` | There is no CSP violation reporting (`report-to`) and no Trusted Types. Both are reasonable to defer. | Later story: a same-origin report endpoint (there must be no third-party origin, NFR-04). Consider `require-trusted-types-for 'script'` when the UI stack is settled. |
| SEC-08 | Info | A02 | throwaway branch `tmp/NUT-11-ac4-violations`, PR #10 | The fake token is not in this PR. Deleting the branch does not remove `refs/pull/10/head`, which GitHub keeps. **Still to do:** confirm the value is plainly fake, i.e. fails the `ghp_` checksum. | Housekeeper deletes the branch. If the value is not plainly fake, treat it as a real secret: revoke it and ask GitHub support to purge the PR ref. |

### Praise (verified by reading)
- `proxy.ts:17-19` overwrites any `x-nonce` or `Content-Security-Policy` request header the client sends, so the nonce cannot be injected.
- `env.ts` builds its error from schema key names only and keeps no Zod message or `cause`. The tests prove that values are never echoed. The `server-only` import keeps the module out of client bundles. `APP_ENV` has no `production` value, so the app refuses to boot as production.
- The `security` job does not run `npm ci`, so install scripts never run next to `GITHUB_TOKEN`. The token is passed only to the Gitleaks step.
- The strict production `style-src` (nonce, no `unsafe-inline`) is a good default. Any later relaxation through `style-src-attr` must be a logged decision, as the PR says.

## Remaining work when the review resumes
1. Run `npm audit --audit-level=high` and record the result.
2. Finish the `effect` checks: `npm ls effect`, lockfile `resolved` and `integrity`, other dependents. Confirm or close SEC-04.
3. Secret scan of the diff (grep for key, token and password patterns, since no scanner is installed) and confirm SEC-08.
4. Check that the pinned action SHAs match their tags (`actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, `gitleaks/gitleaks-action`).
5. Runtime check on a production build: real headers on `/`, on a 404, on `_next/static` and on a prefetch request (SEC-01). Also check that the 500 body leaks nothing when the environment is invalid.
6. Check repository visibility for the `playwright-report` artifact exposure, then set the final verdict and post the Jira NUT-11 hand-off comment.

## Issues for other roles
- solution-architect: decide whether the fixed headers belong in `next.config.ts` and CSP in the proxy (SEC-01). Decide whether NFR-04 `sslmode=require` should be checked by `env.ts` when STORY-01.02 makes `DATABASE_URL` required.
