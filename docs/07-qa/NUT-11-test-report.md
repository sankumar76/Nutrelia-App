# Test Report: NUT-11 / STORY-01.01 Project setup and CI (incl. security headers)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `fdeece5` on `feat/NUT-11-project-setup-ci` (code at `74bd5f5`), [PR #9](https://github.com/sankumar76/Nutrelia-App/pull/9) |
| Environment | Windows 11 Git Bash, Node 24.19.0 (working copy, `core.autocrlf=true`); a scratch clone with LF endings as the Linux-equivalent; GitHub Actions `ubuntu-latest`. No shared or production environment used. |
| Date | 2026-12-04 |
| **Recommendation** | **REJECT** (7 of 8 ACs pass; AC-6 fails its boot clause, review item QLT-01). No new QA defect raised. |

## Summary
Seven of eight ACs are verified with evidence. AC-6 passes everything except "fails fast": with an invalid environment
`next start` logs an error that names the variable (never the value) and then keeps running, answering **HTTP 500 to
every request** with exit code 0. That is the reviewer's QLT-01 (Critical), which QA reproduced independently; it is not
duplicated as a defect. The same applies to STD-01: AC-1 passes in CI and on an LF checkout, but `npm run lint` exits 1
on the Windows working copy (29 files, CRLF only). Regression is green except that known CRLF failure. After the
developer's fix pass (STD-01, QLT-01, QLT-02) QA re-runs AC-1 on Windows and AC-6 boot, and expects ACCEPT.

## AC Verification Matrix
| AC | Test ID(s) (`docs/07-qa/NUT-11-test-cases.md`) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 | AC1-01..12 | Fresh LF clone, config assertions, CI run logs | Pass (in CI and on an LF checkout); see STD-01 for Windows | Fresh clone with `core.autocrlf=false`, `npm ci`, then `prisma generate`, `prettier --check .`, `npm run lint`, `tsc --noEmit`, `npm test`, `npm run build` all exit 0. [CI run 47262949520](https://github.com/sankumar76/Nutrelia-App/actions/runs/47262949520): `quality`, `security`, `e2e` green; Gitleaks "no leaks found", `npm audit` "found 0 vulnerabilities", Semgrep "74 rules on 16 files: 0 findings". One unformatted file makes `npm run lint` exit 1 and names the file (AC1-04). Tests `ac1-ci-quality-loop.test.ts` (17, incl. the AC-2 group). |
| AC-2 | AC2-01..06, 08 | Parsed workflow + throwaway PRs | Pass | `paths-ignore: docs/**` under both triggers (unit). Docs-only PR [#11](https://github.com/sankumar76/Nutrelia-App/pull/11) (`docs/qa-probe/a/b/c.md`, base = story branch): **0 runs**. Root `docs-notes.md` PR [#12](https://github.com/sankumar76/Nutrelia-App/pull/12): run 47277117522 started, so only `docs/**` is ignored. A second push 40 s later: first run `cancelled`, second run 47277271818 `success` (also the mixed docs + root-file case). Run 47262949520 on the story branch was not cancelled by them (group includes `github.ref`). |
| AC-3 | AC3-01..07 | Config assertions, CI evidence, non-vacuous check | Pass | `e2e` has `needs: quality`; red run 47156735115: `quality` failure, `e2e` **skipped**. `next start` after `npm run build`, no `next dev`, `reuseExistingServer: !CI`, readiness by URL. Non-vacuous: with `APP_ENV` invalid the server answers 500 and the Playwright `webServer` times out (`Timed out waiting 120000ms from config.webServer`), the spec never passes. Smoke spec asserts 200 and takes the name from `en.json`. Tests `ac3-e2e-job.test.ts` (8). |
| AC-4 | AC4-01..14 | Negative: lint API, real CLI, Gitleaks | Pass | ESLint API at real paths (`ac4-lint-violations.test.ts`, 15): JSX text, `{'Save'}`, `aria-label`/`title`/`placeholder` give `i18next/no-literal-string`; `src/lib` importing `src/server` via relative, alias, type-only, re-export, dynamic and `require` forms, and `src/lib` -> `src/app`, give `import/no-restricted-paths`; no false positives for allowed directions or attributes. Real CLI in the scratch clone: `QaBad.tsx` -> `i18next/no-literal-string`, `qa-bad.ts` -> `import/no-restricted-paths`, and `components` -> an existing `src/server/repositories/food.ts` -> `import/no-restricted-paths`; `npm run lint` exit 1. Red CI run [47156735115](https://github.com/sankumar76/Nutrelia-App/actions/runs/47156735115) (PR #10): the two ESLint rules, and Gitleaks rule `github-pat` in `src/lib/bad-secret.ts`, **independently** (`security` failed on Gitleaks, `quality` on lint). Gitleaks 8.30.1 locally with a non-live fake token: detected in `src/lib`, `tests/`, a `.env`-style file, and in history after the file was removed; no `.gitleaks.toml`, so nothing is allowlisted. A client component importing `env.ts` fails `next build` ("importing a module that depends on server-only into a React Client Component"). Gaps: see QLT-09 (template literals) and the repositories zone (re-test in STORY-01.02, now only proven with a stand-in file). |
| AC-5 | AC5-01..08 | Boundary, negative, config | Pass | `npm test`: `src/lib` 100% lines (21/21). Scratch clone: deleting `errors.test.ts` -> exit 1, "Coverage for lines (75%) does not meet global threshold (80%) for src/lib/errors.ts"; deleting `result.test.ts` -> exit 1 (0%). Boundary on `result.ts` (4 lines): one extra uncovered line = **80%, exit 0 (inclusive)**; two = 66.66%, exit 1. The gate is per file and scoped to `src/lib/**`. `result` shape, `errors` codes (9) and `src/lib` purity asserted (`ac5-coverage-gate.test.ts`, 7). |
| AC-6 | AC6-01..12 | Equivalence classes, sentinel leak tests, boot test | **Fail** (boot clause only) | Passes: required variables, wrong values, empty value, wrong DB scheme, all names reported together; sentinel `SENTINEL_SECRET_7f3a9c` never in `message`, `String(error)`, JSON, stack, own properties, `cause`, `console.*`, stdout or stderr; `.env.example` is names only; `.env*` not tracked, ignored except the example; no sentinel in `.next` after a build with sentinel values; `env.ts` starts with `import "server-only"` (`ac6-env-validation.test.ts`, 30 incl. 3 for `instrumentation.ts`). **Fails:** `next start` with `APP_ENV=prod-<sentinel>` or empty `EMAIL_TRANSPORT`: stderr shows `EnvValidationError ... APP_ENV (invalid)` (no sentinel), but the process stays up and `GET /` returns **500**, exit code stays 0 (valid env: 200). Test design AC6-08 says this is a failure. Reference: **QLT-01** (Critical). The README line "The server refuses to start" is false until fixed. |
| AC-7 | AC7-01..09 | Scripted commits in scratch clone | Pass | `core.hooksPath=.husky/_` after `npm ci`. Mis-formatted `.ts` committed as `export const formatted = 1;`. `.tsx` with a literal string: commit exit 1, **HEAD unchanged**, rule named. Clean file commits. Unstaged bad file untouched; partial staging keeps the unstaged line. `.json/.md/.css/.yml` commit with Prettier only (`{"a":   1}` -> `{ "a": 1 }`). `--no-verify` bypasses by design. `ac7-husky.test.ts` (5). Note: `.husky/pre-commit` is mode 100644 in git, which works through Husky's wrapper. |
| AC-8 | AC8-01..15 | Header scan, nonce statistics, negative controls, browser | Pass | Production CSP: `script-src 'self' 'nonce-…' 'strict-dynamic'`, no `unsafe-inline` or `unsafe-eval`; `default-src 'self'`, `object-src 'none'`, `base-uri`, `form-action`, `frame-ancestors 'none'`; no origin or wildcard in any directive; `style-src` uses the nonce; enforcing (no report-only); HSTS 63 072 000 s with `includeSubDomains`; `nosniff`; `strict-origin-when-cross-origin`; each header once; no `X-Powered-By`, no `x-nonce` or `x-middleware-*` response header, nonce not echoed. Same headers on `/`, a 404, query string, encoded `/%2e%2e/`, 2 000-character path, `/robots.txt`, `HEAD /`, POST/PUT/DELETE. 40 requests (20 sequential, 20 parallel): 40 distinct nonces, >= 16 bytes decoded (36-character UUID base64: 122 random bits). Nonce differs between `/`, 404 and repeated 404. Every `<script>` tag carries the header's nonce. Chromium: zero `securitypolicyviolation` events, `window.next` defined (scripts ran). Negative controls: an inline `onerror` handler and a parser-inserted inline `<script>` without a nonce (served through `page.route` on a real response) are blocked and raise a `script-src` violation. All requests same-origin. `curl -sI` dump below. Tests: `ac8-security-header-builder.test.ts` (8), `nut-11-ac8-headers-extended.spec.ts` (22). |

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New acceptance (Vitest) | `npx vitest run tests/acceptance` | 90 | 90 | 0 | 0 | about 25 s (first ESLint load is about 20-30 s) |
| New e2e (Playwright) | `npx playwright test e2e/nut-11-*.spec.ts` | 26 | 26 | 0 | 0 | about 15 s |
| Full unit regression, working copy | `npm test` | 121 (31 dev + 90 QA) | 121 | 0 | 0 | 16 s; `src/lib` 100% lines, threshold met |
| Full unit regression, LF clone | `npm test` | 121 | 121 | 0 | 0 | 16 s |
| Lint, working copy | `npm run lint` | | **exit 1** | | | `eslint .` exit 0; `prettier --check .` flags 29 files (CRLF only); `prettier --check --end-of-line auto .` exit 0. STD-01, known. |
| Lint, LF clone | `npm run lint`, `npx prettier --check .` | | exit 0 | | | |
| Types | `npx tsc --noEmit` | | exit 0 | | | working copy and LF clone |
| Build | `npm run build` (`APP_ENV=ci EMAIL_TRANSPORT=outbox`) | | exit 0 | | | `/` and `/_not-found` are dynamic (needed for the nonce), proxy listed |
| E2E regression | `npm run test:e2e` | 33 (7 dev + 26 QA) | 33 | 0 | 0 | 15 s, no retries; `--repeat-each=3` earlier: 87/87 (before the 4 a11y tests were added); LF clone: 33/33 |

Not run: Firefox and WebKit (CI runs them on `master` pushes only; none has happened yet), Semgrep locally (not installed; CI result used), `actionlint` (not installed).

`curl -sI`-equivalent (Playwright request, `next start`, production build):
```
GET /                    200  content-security-policy: default-src 'self'; script-src 'self' 'nonce-<random>' 'strict-dynamic'; style-src 'self' 'nonce-<random>'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
                              strict-transport-security: max-age=63072000; includeSubDomains
                              x-content-type-options: nosniff
                              referrer-policy: strict-origin-when-cross-origin
                              permissions-policy: camera=(), microphone=(), geolocation=()
GET /qa-missing-<random> 404  same set, different nonce
```

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| CI duration (RISK-014) | NFR-19 | `gh run view` | Warm runs: `security` 19-24 s, `quality` 33-42 s, `e2e` about 94 s (Playwright install 50 s). **Outlier:** run 47262949520 `e2e` took 9 min 39 s because "Install Playwright browsers" took 9 min (browsers are not cached). Same as PRF-01. `npm test` now also runs the 90 acceptance tests: +about 15-25 s locally. |
| Security smoke: headers, nonce, secrets, error leakage | NFR-03, NFR-04 | See AC-8, AC-4, AC-6 | Pass. 404 body: no stack trace or framework internals. No third-party host contacted. |
| Dependencies | NFR-04 | CI `npm audit --audit-level=high` | Red then green: run 47156521521 failed on `effect <=3.22.0` (high, ReDoS); fixed by the override; run 47262949520 "found 0 vulnerabilities". A moderate-only advisory (should stay green) was not testable (none exists). |
| Accessibility (structural; axe is not installed yet, it comes with STORY-01.04) | NFR-05 | `nut-11-a11y-basics.spec.ts` (4) | Pass on `/` and the 404: `lang="en"`, non-empty title, one `main`, one `h1`, no unnamed focusable element, keyboard Tab/Shift+Tab without a trap. |
| Performance timing of `/` | NFR-01 | Not measured | No performance target applies to a placeholder page; reviewer-performance covers the design. |

## Exploratory Testing
Charter: break the header and env guarantees from the outside. Time-box about 40 min. Areas: odd request shapes (long path,
encoded dot-dot, trailing slash, other methods), page-load network traffic, injected markup, failing-env boot.
Observations (all already in the review reports, evidence added here):
- **SEC-01 confirmed:** the trailing-slash 308 redirect carries no CSP and no HSTS; `/_next/static/*` assets carry no `nosniff` (the proxy matcher excludes them). Neither is a page response, so AC-8 is met as written.
- **QLT-09 confirmed:** `<p>{`Save`}</p>` is not reported by `i18next/no-literal-string`; attribute literals are reported.
- **By design:** with `'strict-dynamic'` a script created by already-trusted page code runs without a nonce (CSP3 behaviour). XSS that can only inject markup is blocked (tested).
- `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are optional in S1 (the test design assumed required). This matches the Dev Context rule that CI has no database; they become required in STORY-01.02.
- A whitespace-only value (`"   "`) is reported as `(invalid)`, not `(missing)`; both name the variable.
- The 120 s Playwright `webServer` timeout is what makes a broken boot visible today (QLT-01).

## Defects
No new defects. Everything QA found is already raised by a reviewer, so none is duplicated (per brief).

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| QLT-01 (review) | Env failure keeps serving 500s instead of exiting | Critical (review); Sev-2 equivalent | Open, reproduced by QA | AC-6 |
| STD-01 (review) | CRLF makes `npm run lint` fail on Windows checkouts | Major | Open, reproduced by QA | AC-1 |
| QLT-02 (review) | No test fails if the boot-time env check is removed | Major | Open. QA added 3 `register()` unit tests in `ac6-env-validation.test.ts`; they would fail if the call is removed. The developer's own `src/instrumentation.test.ts` and boot e2e are still wanted. | AC-6 |
| QLT-09, SEC-01, PRF-01 (review) | Template literals unflagged; no headers on redirect/static; no Playwright browser cache | Minor | Open, evidence added above | AC-4, AC-8, AC-1/RISK-014 |

## Issues for other roles
- **orchestrator:** AC2-08: `master` has **no branch protection** (API 404), so a skipped docs-only check cannot block a merge today. When required checks are added, the `paths-ignore` workflow leaves docs-only PRs "Expected" forever; decide then (admin merge or an always-run job). Housekeeping: `tmp/NUT-11-ac4-violations` still holds a fake token (SEC-08); my two probe branches are already deleted.
- **developer:** after QLT-01 is fixed, my `ac6-env-validation.test.ts` boot cases still pass; add the boot e2e from QLT-02 so a real `next start` exit is covered. The acceptance tests import `yaml`, which is only a transitive dependency (via `lint-staged` and `vitest`); add it as a devDependency or tell QA to parse differently.
- **solution-architect:** `permissions`/Playwright cache and the `eslint@9` deviation are already with you (PRF-01, STD-02).

## Residual Risks / Notes
- Not independently run: Semgrep locally, Firefox/WebKit, the `master` push path, the Gitleaks PR-range behaviour (CI scans only the PR's commits with `--first-parent`, so a secret in a merge-parent history is not covered).
- The repositories layering zone is proven only against a stand-in file; re-test when STORY-01.02 adds real repositories.
- Axe is not set up, so accessibility is structural only until STORY-01.04/05.
- QA tests added: `tests/acceptance/nut-11/*.test.ts` (7 files plus `helpers.ts`), `e2e/nut-11-ac8-headers-extended.spec.ts`, `e2e/nut-11-a11y-basics.spec.ts`. No existing test, config or production file was changed.
- Fixture hygiene: fake secrets were built at runtime and used only in a throwaway local clone (including one `sk_live_`-prefixed string that should have been a non-live pattern); nothing containing one was committed to this repository or pushed anywhere, and the clone is deleted.
