# Review Report — NUT-11 (STORY-01.01) — Quality

> **DRAFT - paused, review incomplete.** Paused at the orchestrator's request (delivery lead rebooting).
> Findings below come from reading the code. The test suite has **not** been run and the open points under
> "Remaining work" are not done. Severities and the verdict are provisional.

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 (draft) |
| Base…branch | `origin/master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | 74bd5f59ada08b998993bc726780bc5daccb0dc9 |
| Date | 2026-12-03 |
| **Verdict** | **REQUEST CHANGES (provisional)** |

## Summary
The scaffold is clean and small. `Result`/`AppError` match architecture §6. The CSP builder is pure and well tested,
and the env schema never echoes values. The main problem is AC-6. An invalid environment does not stop the server:
`next start` stays up and returns HTTP 500 on every request. That is not "fail fast". No automated test covers the
boot wiring, so removing the `getEnv()` call would go unnoticed. The config-only ACs (AC-2, AC-4, AC-7) rely on
one-time evidence, which the story's Testing Notes allow.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 1 |
| Major | 1 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...74bd5f5` (36 files) | All non-lockfile source, config, test and CI files read |
| Unit tests + coverage | `npm test` | **NOT RUN** (paused). Dev Record claims 31 passed, 100% lines on `src/lib/**` |
| E2E | `npm run test:e2e` | NOT RUN (paused). Dev Record claims 7 passed; CI run 47157209776 green per the PR |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Critical | `src/instrumentation.ts:5-9` | AC-6 | An invalid env throws inside `register()`. Next.js logs the error, keeps the process alive and answers every request with 500 (Dev Record point 5). The AC asks for "fails fast". A live process returning 500s is a degraded server, not a failed boot. | Process supervisors, `next start` scripts and deploy health checks that only see a running process treat a misconfigured deploy as healthy. Playwright `webServer` waits the full 120 s timeout instead of failing at once. On a preview, users get 500s instead of the deploy failing visibly. | Catch `EnvValidationError` in `register()`, log `error.message` (names only), then `process.exit(1)` on the Node runtime. Optionally re-throw any other error. See notes. |
| QLT-02 | Major | `src/instrumentation.ts` (no test) | AC-6, checklist 7 | Unit tests cover `parseEnv` only. Nothing checks that the env is validated at boot. If someone deletes or breaks `getEnv()` in `register()`, every test stays green. The AC-6 boot evidence was produced by hand once. | A regression would silently bring back the "fails on first request that reads a variable" behaviour that AC-6 exists to prevent. | Add a test that starts the built server with `APP_ENV` unset and asserts a non-zero exit, a stderr line naming `APP_ENV`, and no echoed value. Use a Vitest test with `child_process.spawn("npx", ["next","start"])` after the build, or a Playwright spec with its own `webServer`-less spawn. At minimum, add a unit test of `register()` with `NEXT_RUNTIME=nodejs` and an empty env that asserts it throws or exits. |
| QLT-03 | Minor | `src/proxy.ts:14` | Maintainability | `headers["Content-Security-Policy"] ?? ""` falls back to an empty CSP on the request if the key is ever renamed in `buildSecurityHeaders`. `Readonly<Record<string,string>>` hides the known keys. | A silent empty request CSP, so Next.js stops applying the nonce to its scripts. The e2e nonce test would catch it later, but the type checker could catch it at once. | Make `buildSecurityHeaders` return a typed object with literal keys (`{ readonly "Content-Security-Policy": string; ... }`) and drop the `?? ""`. |
| QLT-04 | Minor | `eslint.config.mjs:135-151`; no test | AC-4, NFR-10 | The lint guards (`i18next/no-literal-string`, `import/no-restricted-paths`) were proven once on throwaway PR #10. No regression test fails if the config is weakened later. | A later config edit can turn off a guard unnoticed. | Add a Vitest test that runs the `ESLint` API (`lintText`) on fixture snippets: a JSX text literal, a literal `aria-label`/`alt`/`placeholder`, and a `src/lib` → `src/server` import. Assert the expected rule IDs. This also answers the QA question below for good. |
| QLT-05 | Minor | `src/lib/result.ts:3-7` vs architecture §6 | Architecture §6 | Architecture §6 says `RATE_LIMITED` comes "with `retryAfter`", `INTERNAL` carries a "request ID", and "Messages come from `en.json`". `ResultError` has no `retryAfter` or `requestId`, and `message` is free text while `FieldErrors` values are message keys. | No break today: those producers arrive in AUTH-06 and STORY-01.08. Without a written decision, later stories may each extend the type differently. | Either add optional `retryAfter?: number` and `requestId?: string` now, or record in the Dev Record that STORY-01.08 and AUTH-06 extend `ResultError`. Document whether `message` is a message key or display text. |
| QLT-06 | Info | `src/server/config/env.ts:40-49` | Correctness | Checked: an empty string counts as missing, issues are de-duplicated by top-level key, values are never put in the message, and a failed parse is not cached, so it is re-thrown on every call. Correct. | — | — |
| QLT-07 | Info | `src/lib/errors.ts`, `src/lib/result.ts` | Architecture §6 | The `Result<T>` shape and the nine codes with HTTP statuses match §6 exactly. `fail()` returning `Result<never>` is assignable to any `Result<T>`. Good. | — | — |
| QLT-08 | Info | `src/app/layout.tsx:14` | — | `await connection()` makes every route dynamic so the nonce can be applied. This is a deliberate trade-off. Its performance cost belongs to reviewer-performance. | — | Cross-reference reviewer-performance. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current**
```ts
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { getEnv } = await import("@/server/config/env");
    getEnv();
  }
}
```
**Suggested**
```ts
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] !== "nodejs") return;
  const { getEnv, EnvValidationError } = await import("@/server/config/env");
  try {
    getEnv();
  } catch (error) {
    if (!(error instanceof EnvValidationError)) throw error;
    console.error(error.message); // names only, never values
    process.exit(1); // fail fast (AC-6): never serve with a bad configuration
  }
}
```
Test that would catch it: QLT-02's spawn test (exit code 1, stderr contains `APP_ENV (missing)`).

### QA question — does `mode: "jsx-only"` catch JSX attribute strings (NFR-10)?
**Not yet verified (review paused).** With eslint-plugin-i18next v6, `jsx-only` is meant to check JSX text and JSX
attribute values. The `jsx-attributes.exclude` list (`lang`, `className`, `id`, `type`, `href`, `name`, `role`,
`data-testid`) then whitelists the non-user-facing ones, so `aria-label`, `alt`, `title` and `placeholder` should be
flagged. This must be confirmed by linting a fixture before the answer is final (see QLT-04).
</details>

## Reviewer-specific tables
**AC conformance**

| AC | Implemented in | Tested by | Would a test fail if broken? | Result |
|----|----------------|-----------|------------------------------|--------|
| AC-1 | `package.json` scripts, `.github/workflows/ci.yml` (`quality`, `security`) | CI run 47157209776 (per PR) | Yes, CI itself | Met (CI run not re-checked by me) |
| AC-2 | `ci.yml:5-16` `paths-ignore`, `concurrency` | Config review only | No (config) | Met by config; observe on the next docs-only PR |
| AC-3 | `ci.yml` `e2e` `needs: quality`; `playwright.config.ts` | `e2e/smoke.spec.ts` | Yes | Met |
| AC-4 | `eslint.config.mjs:16-43, 135-151`; Gitleaks | One-time red PR #10 | No regression test (QLT-04) | Met (evidence), attribute coverage unverified |
| AC-5 | `vitest.config.ts:17-24` (`lines: 80`, `perFile`) | `errors.test.ts`, `result.test.ts`, `security-headers.test.ts`; negative run in the Dev Record | Yes (per-file gate fails if a test is removed) | Met (not re-run by me) |
| AC-6 | `src/server/config/env.ts`, `src/instrumentation.ts`, `.env.example` | `env.test.ts` (parse only) | Parse: yes. Boot wiring: no (QLT-02) | **Partially met**: names only OK; "fails fast" not met (QLT-01) |
| AC-7 | `.husky/pre-commit`, `package.json` `lint-staged` | Manual evidence in the Dev Record | No (hook) | Met (evidence) |
| AC-8 | `src/proxy.ts`, `src/lib/security-headers.ts` | `security-headers.test.ts`, `e2e/security-headers.spec.ts` (`/` and 404, unique nonce, nonce in HTML, no CSP console errors) | Yes | Met |

## Remaining work (not done because of the pause)
1. Run `npm test` (with coverage) and, if practical, `npm run test:e2e`; record the results in Checks Run.
2. Confirm the i18next attribute behaviour empirically (lint a fixture in `.claude/tmp/`) and finalise the QA answer.
3. Read `docs/07-qa/NUT-11-test-cases.md`. It was not found in this worktree; the lookup in the main checkout was still running.
4. Finish reading the remaining minor files: `README.md`, `.prettierrc`, `.prettierignore`, `.gitattributes`.
5. Post the Jira hand-off comment on NUT-11. It was withheld on instruction.
6. Confirm the severities and the verdict.
