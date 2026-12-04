# NUT-11 (STORY-01.01) — Consolidated review and QA findings, round 1

Code reviewed: `74bd5f5` (QA tests added in `303ae42`). PR #9. Sources: [standards](standards.md),
[quality](quality.md), [performance](performance.md), [security](security.md),
[QA report](../../07-qa/NUT-11-test-report.md).

| Area | Verdict | Blocker | Critical | Major | Minor | Info |
|------|---------|---------|----------|-------|-------|------|
| Standards | REQUEST CHANGES | 0 | 0 | 1 | 6 | 5 |
| Quality | REQUEST CHANGES | 0 | 1 | 1 | 4 | 5 |
| Performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 4 | 4 |
| Security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 4 | 5 |
| QA | REJECT (7/8 ACs; AC-6 fails) | — | — | — | — | — |

Defects: none new (QA references QLT-01, STD-01, QLT-02, QLT-09, SEC-01, PRF-01).

## A. Must fix (blocking the story gate)

| # | ID(s) | Sev | Location | Fix |
|---|-------|-----|----------|-----|
| A1 | QLT-01 (= QA AC-6 fail; closes STD-03) | Critical | `src/instrumentation.ts:5-10` | Catch `EnvValidationError` in `register()`, write its message (names only) to stderr, `process.exit(1)`; re-throw other errors; keep the `NEXT_RUNTIME === "nodejs"` guard. Exact code in quality.md notes. README/.env.example "refuses to start" then becomes true (STD-03). |
| A2 | QLT-02 | Major | `src/instrumentation.ts` (no test) | Add `src/instrumentation.test.ts` (5 cases in quality.md) and `e2e/env-fail-fast.spec.ts` (real `next start`, exit 1 within 30 s, variable name on stderr, sentinel value absent). QA's AC6-08 covers the same ground: one spec, owned by the developer; QA re-verifies. |
| A3 | STD-01 (= G5-OBS-1) | Major | `.gitattributes` | Add `* text=auto eol=lf` as the first rule; keep `*.ps1 text eol=crlf` after it. No `endOfLine: auto`. Verify `npm run lint` exits 0 on the Windows working copy after re-checkout. |

## B. Fix in the same pass (Minor; cheap)

| # | ID(s) | Location | Fix |
|---|-------|----------|-----|
| B1 | STD-04 | `eslint.config.mjs:161` | Remove `src/proxy.ts` from the default-export override. |
| B2 | STD-05 = SEC-02 | `.github/workflows/ci.yml:103` | Pin `semgrep==<x.y.z>` (hashes if practical). |
| B3 | STD-06 | `.github/dependabot.yml`, `scripts/setup-github-labels*` | Add the `dependencies` label to the label script and create it on the repo, or drop it from dependabot.yml. |
| B4 | STD-07 | `src/lib/result.ts`, `src/lib/errors.ts` | One-line doc comments on `ok`, `fail`, `isAppError`. |
| B5 | STD-12 | `eslint.config.mjs:144-148` | Repeat the plugin's default `jsx-attributes.exclude` entries plus the project ones; comment why. |
| B6 | QLT-09 | `eslint.config.mjs:141-149` | `"should-validate-template": true`. |
| B7 | QLT-04 | new `tests/lint/guards.test.ts` | ESLint API test of the guards (incl. B5, B6); see quality.md. Reuse QA's `tests/acceptance/nut-11` where it already covers a case. |
| B8 | QLT-03 = STD-09 | `src/lib/security-headers.ts`, `src/proxy.ts:14` | Typed literal header keys; drop `?? ""`. |
| B9 | QLT-05 | `src/lib/result.ts` | Add optional `retryAfter?: number`, `requestId?: string`; document whether `message` is a key or display text. |
| B10 | SEC-01 | `next.config.ts`, `src/proxy.ts` | Static headers (HSTS, nosniff, Referrer-Policy, Permissions-Policy, `X-Frame-Options: DENY`) for `/:path*` in `headers()`; keep only CSP + nonce in the proxy. Also covers QA's 308-redirect observation. |
| B11 | SEC-03 | `.github/dependabot.yml` | `cooldown: { default-days: 5 }` on both ecosystems. |
| B12 | PRF-02 | `.github/dependabot.yml` | `groups` (minor+patch) for npm; monthly for `github-actions`. |
| B13 | SEC-05 | `eslint.config.mjs` | `"react/no-danger": "error"` for `**/*.tsx`. |
| B14 | PRF-01 | `.github/workflows/ci.yml` e2e | Cache `~/.cache/ms-playwright` keyed on the Playwright version. |
| B15 | PRF-06 (a, b) | `.github/workflows/ci.yml` | `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`; drop unused `cache: npm` from `security`. |
| B16 | PRF-07 | `src/app/layout.tsx:19` | Remove `NextIntlClientProvider` from the root layout until a Client Component needs it, or pass picked messages. |
| B17 | QA risk | `package.json` | Add `yaml` as an exact-pinned devDependency (QA tests import it). |

## C. Accepted / deferred (no code change in this story)

| ID(s) | Decision | Owner |
|-------|----------|-------|
| STD-02 | Accepted: ESLint 9.x until plugins support 10. Architecture §11 to be updated. | solution-architect |
| PRF-04, PRF-07 rule, QLT-11, SEC-09, PRF-08 | Architecture notes: dynamic-render trade-off (§7), message-subset rule, deploy-time env check question, e2e secret-free rule, required-check gate job when branch protection lands. | solution-architect |
| SEC-04, SEC-06, STD-08, PRF-03, SEC-07, QLT-06/07/08/10, STD-11, PRF-05 | Info; optional or for a later story. | — |
| STD-10 = SEC-08 | Delete remote branch `tmp/NUT-11-ac4-violations`. | housekeeper |

## Re-review plan
Re-run `reviewer-standards` and `reviewer-quality` (requested changes), and `reviewer-security` and `reviewer-performance` for B-items in their areas (light delta pass), plus QA re-verification of AC-1 (Windows), AC-6 and full regression.

---

# Round 2 — head `e8a21ca` (QA report `6b51e5b`)

| Area | Verdict | Blocker | Critical | Major | Minor | Info |
|------|---------|---------|----------|-------|-------|------|
| Standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 3 |
| Quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 2 | 5 |
| Performance | APPROVE | 0 | 0 | 0 | 0 | 5 |
| Security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 7 |
| QA | ACCEPT (8/8 ACs; regression 132 unit, 90 acceptance, 35 e2e; CI 47343314349 green) | — | — | — | — | — |

All round-1 A items (QLT-01, QLT-02, STD-01) and B1–B17 are verified fixed or accepted (B10 partly: see SEC-10).
Defects: DEF-001 (Sev-3, flaky lint-guard test timeout) = QLT-13 — Jira NUT-73, GitHub #15.

## Fix pass round 2 (short, before the story gate)

| # | ID(s) | Sev | Location | Fix |
|---|-------|-----|----------|-----|
| R1 | QLT-13 = DEF-001 | Minor / Sev-3 | `tests/lint/guards.test.ts:19-28`, `tests/acceptance/nut-11/ac4-lint-violations.test.ts:13-23` | Warm up with a `.tsx` file, explicit per-test timeout, one shared helper; no assertion weakened. |
| R2 | SEC-11 | Minor | `next.config.ts:10`, `src/lib/security-headers.ts:40` | Correct the comments: `headers()` does not cover `redirects()`/trailing-slash 308s (see #14). |
| R3 | QLT-14 | Info | PR #9 body | Update the description (exit 1, not 500) and the test-count table. |

## Deferred / accepted (for master at the story gate)

| ID(s) | Proposal | Owner |
|-------|----------|-------|
| SEC-10 (B10 remainder) | Accept: 308 redirect lacks static headers (no body; next 200 carries them). QA checks `curl -sI /abc/` on first Vercel preview; architecture §8 rule "no `redirects()` in next.config.ts". Issue #14. | qa-engineer, solution-architect |
| QLT-12 | Accept for now: Turbopack Edge warning on `process.exit` (behind nodejs guard); move to `instrumentation-node.ts` under #14. | developer (later story) |
| STD-13 | Squash-merge title `feat(platform): project setup and CI quality loop [NUT-11]`. | orchestrator |
| STD-14, STD-15, SEC-12, PRF-09, PRF-10, others Info | No change in this story. | — |
