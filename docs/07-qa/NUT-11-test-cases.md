# Test Cases: NUT-11 / STORY-01.01 Project setup and CI (incl. security headers)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (design only, no code; written while the developer builds) |
| Story | NUT-11, branch `feat/NUT-11-project-setup-ci`, ACs AC-1..AC-8 (Jira is the source of the ACs) |
| Based on | architecture.md §8 (security), §9.2 (CI), §13 (test strategy); PRD NFR-03, 04, 09, 10, 18, 19 |
| Next step | Automate and execute in the review wave; results go to `docs/07-qa/NUT-11-test-report.md` |

## 1. Approach

- **Levels:** U = Vitest unit (`tests/acceptance/nut-11/*.test.ts`, named with the AC ID); E = Playwright (`e2e/`; QA adds
  specs named `nut-11-ac<n>-*.spec.ts` and never edits the developer's `smoke.spec.ts` / `security-headers.spec.ts`);
  CI = evidence from GitHub Actions runs (run URLs, logs, job graph); S = scripted check in a **scratch clone** under
  the scratchpad (never in the working copy, never `git add/commit` on the developer's branch).
- **Rule for destructive negatives** (remove a test, add a bad file, make a bad commit): done only in a scratch clone
  of the branch head. Nothing is weakened or deleted in the real repo.
- **Priority** (impact x likelihood): P1 = AC-8, AC-4, AC-6, AC-1/AC-2 workflow config (a silent hole here lets every
  later story ship unguarded). P2 = AC-3, AC-5, AC-7.
- **Data:** none from the product (no DB). Synthetic and fake values only (section 10).

## 2. AC-1 Quality loop and security scans on a PR (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | Fresh clone of the branch head: `npm ci`, then `npx prettier --check .`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` in CI order, all exit 0 | S + CI | Terminal log with exit codes; green PR run URL |
| AC1-02 | Script names exist exactly: `test`, `test:e2e`, `lint`, `build` (= `prisma generate && next build`); `npm test` runs with coverage and the threshold (a bare `vitest run` skips thresholds) | U | `package.json` assertions |
| AC1-03 | `prettier --check .` passes on a fresh clone although the repo holds `docs/**`, `.claude/**`, `claude-agent-team-kit/`, `*.docx/.pdf`, `Setup-Update.txt`; `.prettierignore` and ESLint ignores cover non-app paths and do not hide `src/`, `tests/`, `e2e/` | S | Log; list of ignored globs reviewed |
| AC1-04 | `npm run lint` includes the Prettier check (CLAUDE.md §1: ESLint + Prettier) and exits non-zero on one unformatted file in the scratch clone | S | Exit code before/after |
| AC1-05 | `ci.yml` structure: triggers `pull_request` and `push` to `master`; jobs `quality`, `e2e`, `security`; steps in architecture §9.2 order (`npm ci` cached, `prisma generate`, prettier, lint, tsc, test, build); Node 24; `npm ci` not `npm install`; `permissions` least privilege (`contents: read`); no `pull_request_target`; third-party actions pinned (tag or SHA); no Vercel/Neon secrets | U (YAML parse) | Assertion output |
| AC1-06 | Security job runs Gitleaks, `npm audit --audit-level=high` (exact flag) and Semgrep; none has `continue-on-error: true`, `\|\| true`, or `exit 0`. Gitleaks checkout has `fetch-depth: 0` (history, not only HEAD) | U + CI | Parsed workflow; job log shows all three tools ran |
| AC1-07 | Negative: a moderate vs a high advisory. `npm audit` fails only at high+ (no false green: check the command really executes, not skipped by cache) | CI | Log line with audit result |
| AC1-08 | `package-lock.json` committed and in sync (`npm ci` succeeds; fails if `package.json` is edited in the scratch clone); `engines.node` or `.nvmrc` = 24; exact versions recorded in the PR; every top-level dependency is in architecture §11 (anything else needs architect sign-off) | S | `npm ls --depth=0` compared with §11 |
| AC1-09 | `prisma generate` succeeds on the minimal schema (no models). If it fails, the developer's recorded deviation must exist in the PR | S | Log or deviation note |
| AC1-10 | `dependabot.yml` valid: ecosystems `npm` and `github-actions`, weekly | U | Parsed file |
| AC1-11 | Timing for RISK-014: record `quality`, `e2e`, `security` durations and whether the second run hits the npm cache | CI | Run URLs and durations |
| AC1-12 | Supplementary (Dev Context): tsconfig has `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; ESLint forbids `any`; `.gitignore` adds `node_modules`, `.next`, `coverage`, `playwright-report`, `data/reference/incoming/` and allows `!.env.example`; `.github/pull_request_template.md` unchanged; README lists the commands and layout | U + S | Assertions; `git diff master -- .github/pull_request_template.md` empty |

## 3. AC-2 Docs-only skip and cancel-in-progress (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | `paths-ignore: ['docs/**']` is present under **both** `pull_request` and `push` | U | Parsed workflow |
| AC2-02 | Docs-only PR (change one file in `docs/`) produces no `CI` run | CI | Actions run list / PR checks screen |
| AC2-03 | Mixed PR (`docs/x.md` + `src/y.ts`) **does** run (ignore applies only when all paths match) | CI | Run URL |
| AC2-04 | Boundary: a root `README.md`, `.github/workflows/ci.yml`, or `docs-notes.md` change triggers CI (only `docs/**` is ignored); deeply nested `docs/a/b/c.md` is ignored | CI | Run list per probe |
| AC2-05 | Two quick pushes to the same PR: the first run ends `cancelled`, the second completes | CI | Run statuses |
| AC2-06 | Negative: concurrency group is per ref/PR (for example `ci-${{ github.workflow }}-${{ github.ref }}`), not a constant; two different PRs do not cancel each other | U + CI | Group expression; both runs complete |
| AC2-07 | Observation: a push to `master` should not be cancelled by a newer push if the group is shared (note, not a fail: AC only requires cancel-in-progress) | U | Note in report |
| AC2-08 | Interaction risk: with branch protection that requires the CI checks, a skipped (never created) check leaves a docs-only PR stuck "Expected". Verify against the real docs PR flow; if blocked, raise to orchestrator (docs-auto merge relies on it) | CI | Behaviour of one real docs-only PR |

CI probes (AC2-02..06, AC1-01 red run, AC3 gating, AC4 red run) use **one throwaway branch and PR**, closed and deleted
afterwards, with the bad files built at runtime and never merged.

## 4. AC-3 e2e job against the built app (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | `e2e` has `needs: quality`; red `quality` (throwaway branch: a lint error) makes `e2e` **skipped**, not run | CI | Job graph screenshot or API status |
| AC3-02 | Smoke spec: `page.goto('/')` response status is exactly 200 and the page contains the app name read from `src/messages/en.json` (not a duplicated literal) | E | Playwright report |
| AC3-03 | The server under test is the production build (`next build` then `next start`, not `next dev`); the config has no `reuseExistingServer` in CI; the job waits for readiness (webServer URL) | U + CI | `playwright.config.ts` assertion; log shows "next start" |
| AC3-04 | Non-vacuous: pointing `baseURL` at a closed port, or at a server returning 500, fails the spec | S | Failing output captured |
| AC3-05 | PRs run Chromium only; a push to `master` runs Chromium + Firefox + WebKit (project selection via event or env) | U + CI | Config assertion; PR job log lists one project |
| AC3-06 | Stability: smoke and header specs pass three runs in a row locally and in CI (no retries needed); report/trace uploaded as an artifact on failure | E + CI | Three green runs |
| AC3-07 | `next start` receives the required S1 env vars from the workflow (nothing real), so the app boots in CI | CI | Job env block reviewed |

## 5. AC-4 Negative: lint, layering and secret violations (P1)

Method: write each bad file into the scratch clone at its real path (type-aware ESLint rules need files inside the
tsconfig project; `lintText` or stdin on a non-existent file may fail, so decide at automation time) and run the real
`npm run lint` / ESLint CLI with JSON output. Each case asserts the **rule id**, not just a non-zero exit.

| ID | Bad input | Expected | Lvl |
|----|-----------|----------|-----|
| AC4-01 | `src/components/Bad.tsx`: `<button>Save</button>` (JSX text) | `i18next/no-literal-string` reported; exit 1 | S |
| AC4-02 | Same with `{'Save'}` and a template literal inside JSX; and a literal in `src/app/**` | Reported | S |
| AC4-03 | Allowed (no false positive): `t('save')` via next-intl, `className="p-4"`, `"use client"`, import paths, `data-testid`, tests (`*.test.ts`), `e2e/`, `src/lib/**` | No i18next finding | S |
| AC4-04 | Observation to quality reviewer: attribute literals (`aria-label="Close"`, `placeholder="Search"`, `alt`, `title`) under jsx-text-only mode. NFR-10 says 0 hard-coded strings; record whether the rule mode covers them | none | S |
| AC4-05 | `src/lib/bad.ts` imports `../server/config/env` | `import/no-restricted-paths` reported; exit 1 | S |
| AC4-06 | Same import using the alias form (`@/server/...`), `import type`, a re-export (`export * from`), a dynamic `import()`, and `require` | Reported for each form (alias and dynamic are the usual escape hatches) | S |
| AC4-07 | `src/lib` importing `src/app`, `src/components`, `src/actions` | Reported | S |
| AC4-08 | `src/components/**` importing `src/server/repositories/**` (if the directory does not exist yet, assert the zone is configured and re-test after STORY-01.02) | Reported or zone present | S |
| AC4-09 | Allowed direction: `src/server/**` imports `src/lib/**`; `src/app/**` imports `src/server/services` or `src/actions` | Not reported (no over-blocking) | S |
| AC4-10 | `src/server/**` files start with `import "server-only"`; a client component importing `env.ts` fails the build or lint | Evidence of failure | S |
| AC4-11 | Gitleaks: a fake provider-format key in `src/lib/fake.ts`, one in `tests/`, one in a `.env`-like tracked file, and one in a commit that a later commit removes (history) | Gitleaks exit non-zero with rule name for each; the history case needs `fetch-depth: 0` | S + CI |
| AC4-12 | Gitleaks config (`.gitleaks.toml`) must not allowlist `src/**`, `tests/**` or `*.test.ts` wholesale; any allowlist is narrow and justified | Config reviewed | U |
| AC4-13 | Red CI run on the throwaway branch: lint step fails with the two ESLint rules and the security job fails on Gitleaks, **independently** (a failing Gitleaks does not hide behind a cancelled job) | CI | Red run URLs go to the test report and the Dev Record |
| AC4-14 | Nothing fake remains: the throwaway branch is deleted, and a final Gitleaks run on `master`-bound history is clean. Fake keys are assembled at runtime (concatenation) so the committed test code itself never trips Gitleaks or GitHub push protection | S | Clean scan output |

## 6. AC-5 Coverage gate on `src/lib/**` (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | Config: line threshold = 80 scoped to `src/lib/**` (per-glob or `include`), `include` counts untested files, `*.test.ts` excluded from the measure | U | Parsed `vitest.config.ts` |
| AC5-02 | Green: `npm test` exits 0 with `result` and `errors` tests; the coverage table shows `src/lib` lines >= 80 (record the actual %) | S + CI | Coverage summary |
| AC5-03 | Red (scratch clone): delete `src/lib/errors.test.ts` (or `result.test.ts`) and rerun: `npm test` exits non-zero citing the threshold | S | Exit code and message |
| AC5-04 | Boundary: add an untested function to a lib file so lines fall just under 80 (for example 79.x): fails; at 80.0: passes (inclusive) | S | Two coverage numbers |
| AC5-05 | Non-vacuous: high coverage in `src/server/**` does not satisfy a failing `src/lib/**` (the gate is not a global average) | S | Failing run with server tests present |
| AC5-06 | `result.ts` shape matches architecture §6: `{ ok: true, data } \| { ok: false, error: { code, message, fieldErrors? } }`; narrowing works; tests assert shape (not only that lines execute) | U | Named tests |
| AC5-07 | `errors.ts` has exactly the nine codes (`VALIDATION`, `UNAUTHENTICATED`, `EMAIL_UNVERIFIED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `RATE_LIMITED`, `INTERNAL`); typed error is `instanceof` its class; `fieldErrors` optional (exactOptionalPropertyTypes) | U | Named tests |
| AC5-08 | `src/lib/**` is pure: no `node:*`, `fs`, `fetch`, `process.env`, or imports of `server/app/components` (the lint rule covers imports; this checks I/O) | U | Grep assertion |

## 7. AC-6 Env validation fails fast and never leaks a value (P1)

Sentinel values: `SENTINEL_SECRET_7f3a9c` embedded inside malformed values, for example
`DATABASE_URL=not-a-url-SENTINEL_SECRET_7f3a9c`, `APP_ENV=prod-SENTINEL_SECRET_7f3a9c`.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | All S1 variables valid (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `APP_ENV` in `local\|ci\|preview`, `EMAIL_TRANSPORT` in `outbox\|resend`): parses, returns typed object | U | Pass |
| AC6-02 | Each required variable missing in turn: throws; message names that variable | U | One assertion per variable |
| AC6-03 | Several missing/malformed at once: all names are reported in one error (not only the first) | U | Assertion |
| AC6-04 | Malformed values: non-URL `DATABASE_URL`, wrong scheme (`http://`), `APP_ENV=prod`, `EMAIL_TRANSPORT=smtp`, empty string, whitespace only. Empty/whitespace is treated as missing | U | Per-case assertion |
| AC6-05 | **No leakage:** for every failing case the sentinel is absent from `error.message`, `String(error)`, `JSON.stringify(error)`, `error.stack`, `error.cause`, any Zod `issues[].message/input/received`, and from everything written to `console.*`, `process.stdout` and `process.stderr` while the failure is handled | U | Spy-based assertion (Zod 3-style "received ..." text would fail this) |
| AC6-06 | Valid secret-like values (a long fake `DATABASE_URL` with password) never appear in logs on success either; no `console.log(env)` | U | Spy assertion |
| AC6-07 | Optional non-S1 variables (`BETTER_AUTH_SECRET`, `RATE_LIMIT_HMAC_SECRET`, `PREVIEW_DEMO_PASSWORD`, `RESEND_API_KEY`, `EMAIL_FROM`) absent: no failure. Present but malformed: either rejected without leaking, or documented as unchecked until their story | U | Assertions |
| AC6-08 | **Boot behaviour:** start the built app (`next start`) with `DATABASE_URL` missing/malformed. AC says "when the app boots" fails fast. Confirm `env.ts` is actually evaluated at startup or build (for example `instrumentation.ts` or an import on the root layout) and not only when a future module first imports it. Capture exit code and stderr; stderr names the variable, never the sentinel | S | Process exit code != 0 plus stderr excerpt. If the app boots fine, report as a defect against AC-6 |
| AC6-09 | Reverse risk: with the CI env set, `next build` and `next start` in CI succeed (validation does not break the build because CI lacks a value) | CI | Green run |
| AC6-10 | `.env.example`: names only (each line `NAME=` with an empty value, or comments); key set equals the schema keys (no drift in either direction); contains no real-looking URL, password, key or token | U | Parsed file |
| AC6-11 | Repo hygiene: `git check-ignore` ignores `.env`, `.env.local`, `.env.production`; does **not** ignore `.env.example`; `git ls-files` contains no `.env*` except the example | S | Output |
| AC6-12 | `env.ts` is server-only (`import "server-only"`), so client bundles cannot include it; the `.next` client chunks contain none of the variable values (grep the sentinel after a build with sentinel env, `next build` with `NEXT_PUBLIC_` unused) | S | Grep result: no hits |

## 8. AC-7 Husky and lint-staged pre-commit (P2)

Run in a scratch clone with a throwaway git identity; never push; run once under Windows Git Bash (this machine) and
read the CI log for Linux behaviour.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | `.husky/pre-commit` exists, tracked with mode 100755 (`git ls-files -s`), LF line endings (CRLF breaks it on Linux), calls `lint-staged`; `package.json` has `prepare` (husky) and a `lint-staged` config | U | Assertions |
| AC7-02 | After `npm ci` in the scratch clone the hook is installed (`core.hooksPath` = `.husky/_` or equivalent) | S | `git config core.hooksPath` |
| AC7-03 | Stage a mis-formatted `.ts` file, commit: Prettier rewrites it and the commit contains the formatted version | S | `git show` diff |
| AC7-04 | Stage a `.tsx` with a literal string (ESLint error): commit is rejected, exit non-zero, **no commit created** (`git log` unchanged) | S | Output |
| AC7-05 | Clean staged file: commit succeeds | S | Commit hash |
| AC7-06 | Only staged files are processed: an unstaged bad file is not linted and not modified; partial staging (`git add -p`) keeps the unstaged hunk after the commit | S | Working tree compared before/after |
| AC7-07 | File-type mapping: `.ts/.tsx` get ESLint + Prettier; `.json/.md/.css/.yml` get Prettier only (no ESLint crash on non-JS files) | S | Commit with each type |
| AC7-08 | `npm ci` in CI and on Vercel (no git hooks needed) does not fail because of `prepare` (husky tolerates `HUSKY=0` or missing `.git`) | CI | Green `npm ci` step |
| AC7-09 | Note: `git commit --no-verify` bypasses the hook by design; CI is the backstop (AC-1) | none | Note |

## 9. AC-8 Security headers and per-request CSP nonce (P1)

Targets: `/`, a missing route (`/qa-missing-<random>`, 404), and `/_next/static/...` (record only whether the matcher
covers it). Run against `next build && next start` (not dev: dev adds `unsafe-eval`).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | Header builder (pure function, fixed nonce) returns a CSP containing `script-src 'self' 'nonce-<n>'` (or equivalent with `'strict-dynamic'`), and **no** `'unsafe-inline'` and no `'unsafe-eval'` in `script-src` (production mode) | U | Parsed directive assertions (split by `;`, check the directive, not a substring of the whole string) |
| AC8-02 | CSP also contains `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` | U | Assertions |
| AC8-03 | No third-party origin: no `http:`/`https:`/`*` host sources and no wildcard in any directive; only `'self'`, `'nonce-...'`, `data:`/`blob:` if justified (NFR-04) | U + E | Directive scan |
| AC8-04 | `/`: response has `Content-Security-Policy` (enforcing, **not** `-Report-Only`; if the developer ships report-only per the Jira fallback, raise to product-owner because AC-8 says enforced), `Strict-Transport-Security` (max-age >= 31536000, includeSubDomains), `X-Content-Type-Options: nosniff`, a strict `Referrer-Policy` (`no-referrer`, `same-origin`, `strict-origin` or `strict-origin-when-cross-origin`; not `unsafe-url`, `origin-when-cross-origin`, `no-referrer-when-downgrade`) | E | Playwright header assertions |
| AC8-05 | **404:** the same set of headers, and a fresh CSP, on a 404 response (status asserted 404 so the test is not testing a redirect); the 404 body shows no stack trace or framework internals | E | Spec output |
| AC8-06 | **Nonce uniqueness:** N=20 sequential and 20 parallel requests to `/` give 20 distinct nonces; the nonce is non-empty, base64/URL-safe, >= 16 random bytes decoded (record if it is only about 122 bits from `randomUUID`); not derived from time/URL | E + U | Set size equals N |
| AC8-07 | Nonce differs between `/` and the 404 path and between two consecutive 404s | E | Assertion |
| AC8-08 | **Nonce actually used:** the nonce in the header equals the `nonce` attribute on the framework `<script>` tags in the HTML of the same response; every inline `<script>` carries it; no script tag carries a stale nonce | E | HTML parse vs header |
| AC8-09 | **Works under enforcement:** load `/` in Chromium, listen for console and `securitypolicyviolation`; zero CSP violations; the page hydrates (a client-side effect or hydration marker is present). Risk: a statically prerendered page has no per-request nonce, so scripts would be blocked, so the route must render dynamically | E | Console log empty of "Refused to ..." |
| AC8-10 | Negative control: add a script without the nonce in a scratch page (or `page.addScriptTag` inline): it is blocked and a violation fires, proving the policy is enforced and not only declared | E | Violation event |
| AC8-11 | No duplicate or conflicting headers (for example a second CSP or HSTS from `next.config.ts` `headers()`): each security header appears once; no `X-Powered-By` (observation: `poweredByHeader: false`); the nonce is not exposed in a response header such as `x-nonce` | E | Header list |
| AC8-12 | Other methods and shapes: `HEAD /`, a trailing-slash path, a path with query string and an encoded path (`/%2e%2e/`), `GET /robots.txt` or other metadata routes still carry the headers if the matcher covers them; matcher excludes only `_next/static`, `_next/image`, favicon (document what is excluded) | E | Table of path vs headers |
| AC8-13 | Network check (NFR-04): all requests made while loading `/` are same-origin; zero third-party hosts; no analytics | E | Request list from Playwright |
| AC8-14 | Later stories keep headers green: the header spec stays in the suite, runs in the CI `e2e` job (check it is not excluded by `testMatch`/`grep`) | CI | Job log lists the spec |
| AC8-15 | Optional: ZAP baseline or an online scanner is not required in S1 (ZAP is `nfr.yml` before G8); QA records a manual `curl -sI` of `/` and a 404 in the report | S | Output |

## 10. Test data and environment

- Node 24, Windows 11 Git Bash locally; ubuntu-latest in CI. Local ports 3000-3010 free; no database needed in S1.
- Scratch clone of the branch head under the scratchpad (`git clone --local`, then checkout the branch). Throwaway
  commit identity. Never push from it, except the single throwaway CI branch that is deleted after the probes.
- Sentinels: `SENTINEL_SECRET_7f3a9c`. Fake secrets: constructed at runtime from fragments (a Gitleaks-detectable
  provider pattern and a generic high-entropy `api_key = "..."`), never committed to a tracked branch other than the
  throwaway one, and not real credentials.
- Tools to check at execution: `gitleaks` binary (else rely on CI evidence), `semgrep` (CI only), `actionlint` if
  present, Playwright Chromium. Missing tools are reported as tooling gaps, not skipped silently.

## 11. Evidence expected in the test report

AC matrix (AC ID, test IDs above, Pass/Fail, evidence), full `npm test` + `npm run test:e2e` output with coverage
percentages, CI run URLs (green run, red run, docs-only run, cancel run), the `curl -sI` header dump for `/` and a 404,
a list of defects (DEF-NNN as Jira Bug plus GitHub issue), and the observations (AC4-04, AC2-07, AC8-06, AC8-11).

## 12. Open questions and issues for other roles

| # | To | Item |
|---|----|------|
| 1 | developer / architect | AC-6 says "when the app boots": define where `env.ts` is evaluated (for example `instrumentation.ts`). If it is only imported lazily, S1 never validates. QA tests AC6-08 as written. |
| 2 | developer | AC-8 needs dynamic rendering for the nonce to reach framework scripts; confirm `/` is not statically prerendered, and that the 404 path also goes through `proxy.ts` (matcher). |
| 3 | orchestrator | Paths-ignored workflow plus required status checks can block docs-only PRs (AC2-08); decide how docs PRs merge (admin merge, or a tiny always-run job). |
| 4 | product-owner | If the CSP ships report-only (Jira fallback), AC-8 as written ("Content-Security-Policy ... no unsafe-inline") is not met; needs an explicit AC change. |
| 5 | reviewer-quality | `i18next/no-literal-string` mode vs NFR-10 (attribute strings), see AC4-04. |
| 6 | all | ASSUMPTION: `style-src` may keep `'unsafe-inline'` (Tailwind/Next), because AC-8 restricts only scripts. QA records it as an observation, not a failure. |
