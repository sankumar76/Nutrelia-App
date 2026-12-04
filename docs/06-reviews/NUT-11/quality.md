# Review Report — NUT-11 (STORY-01.01) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 (final; resumed from the committed draft in fdeece5) |
| Base…branch | `master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | 74bd5f59ada08b998993bc726780bc5daccb0dc9 (fdeece5 adds WIP docs only) |
| Date | 2026-12-03 |
| **Verdict** | **REQUEST CHANGES** (1 Critical, 1 Major) |

## Summary
The scaffold is clean and small. `Result`/`AppError` match architecture §6. The CSP builder is pure and well tested,
and the env schema never echoes values. The blocking problem is AC-6. An invalid environment does not stop the server.
`next start` stays up and returns HTTP 500 on every request, which is not "fails fast" (QLT-01). No automated test
covers the boot wiring, so removing the `getEnv()` call would go unnoticed (QLT-02). The README already says "The
server refuses to start". That is false today and becomes true once QLT-01 is fixed. The lint guards work as intended,
including on JSX attributes, but they miss template literals (QLT-09). The config-only ACs (AC-2, AC-4, AC-7) rely on
one-time evidence, which the story's Testing Notes allow.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 1 |
| Major | 1 |
| Minor | 4 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff master...74bd5f5` (36 files) | All non-lockfile source, config, test, CI files, `README.md`, `.prettierrc`, `.prettierignore` and `.gitattributes` read. `.env.example` is blocked to agents by a deny rule; its AC-6 content check is QA's AC6-10 |
| Unit tests + coverage | `npm test` (main checkout, 74bd5f5 code) | **PASS**: 4 files, 31 tests. Coverage on `src/lib/**`: 100% lines (21/21), 100% branches (6/6), 100% functions |
| Type check | `npx tsc --noEmit` | PASS (exit 0) |
| ESLint | `npx eslint .` | PASS (exit 0). The Prettier half of `npm run lint` is left to STD-01 (CRLF on Windows) |
| CI run | `gh run view 47157209776` | success on head `74bd5f5`: `quality`, `e2e`, `security` all success |
| Lint-guard probe | ESLint API `lintText` with the real project config on fixtures (scratchpad, nothing written to the repo) | See QLT-10 and QLT-09 |
| QLT-02 test prototype | Vitest with a scratchpad config against `src/instrumentation.ts` | 3 of 3 passed: `vi.resetModules()`, `vi.stubEnv` and dynamic import work with the project aliases. The proposed test is feasible as written |
| Next.js boot path | Read `node_modules/next/dist/server/next-server.js:607-614` and `.../router-utils/instrumentation-globals.external.js` (16.5.0) | Confirms QLT-01 root cause (below) |
| E2E | `npm run test:e2e` | Not run by me (QA runs build and e2e in parallel, on instruction). CI e2e green |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Critical | `src/instrumentation.ts:5-10` | AC-6 | An invalid env throws inside `register()`. Next 16.5 calls `register()` once at server start (`NextNodeServer.prepareImpl` → `ensureInstrumentationRegistered`). It caches the **rejected** promise and re-awaits it on every request, so the process stays up and answers 500 forever. A live process that returns 500s is a degraded server, not a failed boot. | Process supervisors, `next start` scripts and health checks that only see a running process treat a misconfigured deploy as healthy. Playwright's `webServer` waits the full 120 s instead of failing at once. On a preview, users get 500s instead of a visible failure. The README promise is false. | Catch `EnvValidationError` in `register()`, write its message (names only) to stderr and `process.exit(1)`. Re-throw any other error unchanged. Exact code is in the notes below. |
| QLT-02 | Major | `src/instrumentation.ts` (no test) | AC-6, checklist 7 | Unit tests cover `parseEnv` only. Nothing checks that the env is validated at boot. If someone deletes `getEnv()` from `register()`, every test stays green. The AC-6 boot evidence was produced by hand once. | A regression would silently bring back "fails on the first request that reads a variable", which is the behaviour AC-6 exists to prevent. | Add `src/instrumentation.test.ts` (unit, 5 cases) **and** `e2e/env-fail-fast.spec.ts` (real `next start` boot). Exact cases are in the notes below. |
| QLT-03 | Minor | `src/proxy.ts:14`, `src/lib/security-headers.ts` | Maintainability | `headers["Content-Security-Policy"] ?? ""` falls back to an empty request CSP if the key is ever renamed in `buildSecurityHeaders`. `Readonly<Record<string,string>>` hides the known keys from the type checker. | A silent empty request CSP, so Next.js stops applying the nonce to its scripts. The e2e nonce test would catch it late; `tsc` could catch it at once. | Make `buildSecurityHeaders` return a typed object with literal keys (`{ readonly "Content-Security-Policy": string; ... }`) and drop the `?? ""`. |
| QLT-04 | Minor | `eslint.config.mjs:16-43, 135-151` (no test) | AC-4, NFR-10 | The lint guards were proven once on throwaway PR #10. No test fails if the config is weakened later. | A later config edit can turn off a guard unnoticed. | Add `tests/lint/guards.test.ts`: `new ESLint({ cwd })` with the real config and `lintText(code, { filePath: "<root>/src/app/page.tsx" })` (an existing file, so the type-aware rules work, as verified in the probe). Assert the rule IDs for: JSX text, `aria-label`/`alt`/`placeholder`/`title` literals, `{"Save"}`, a template literal (after QLT-09), and `src/lib` → `@/server/...` (`import/no-restricted-paths`). Also assert no finding for `className`/`data-testid`. |
| QLT-05 | Minor | `src/lib/result.ts:3-7` vs architecture §6 | Architecture §6 | §6 says `RATE_LIMITED` comes "with `retryAfter`", `INTERNAL` carries a "request ID", and "Messages come from `en.json`". `ResultError` has no `retryAfter` or `requestId`, and `message` is free text while `FieldErrors` values are message keys. | No break today: the producers arrive in AUTH-06 and STORY-01.08. Without a written decision, later stories may each extend the type differently. | Either add optional `retryAfter?: number` and `requestId?: string` now, or record in the PR Dev Record that STORY-01.08 and AUTH-06 extend `ResultError`. Document whether `message` is a message key or display text. |
| QLT-09 | Minor | `eslint.config.mjs:141-149` | NFR-10, AC-4 | `i18next/no-literal-string` (jsx-only) does **not** flag template literals: `` <p>{`Save`}</p> `` and `` title={`Hi`} `` pass lint (probe). The plugin defaults `should-validate-template` to `false`. | Hard-coded user-visible text can enter `src/app`/`src/components` through a template literal, against NFR-10 ("0 hard-coded strings"). | Add `"should-validate-template": true` to the rule options. Verified with the real config: both cases are then reported and `` className={`p-4`} `` still passes. Cover it in the QLT-04 test. |
| QLT-06 | Info | `src/server/config/env.ts:40-57` | Correctness | Checked: an empty string counts as missing, issues are de-duplicated by top-level key, values never reach the message, and a failed parse is not cached (it is re-thrown on every call). Correct. | — | — |
| QLT-07 | Info | `src/lib/errors.ts`, `src/lib/result.ts` | Architecture §6 | The `Result<T>` shape and the nine codes with HTTP statuses match §6 exactly. `fail()` returning `Result<never>` is assignable to any `Result<T>`. Good. | — | — |
| QLT-08 | Info | `src/app/layout.tsx:14` | — | `await connection()` makes every route dynamic so the nonce can be applied. This is a deliberate trade-off; its performance cost belongs to reviewer-performance. | — | Cross-reference reviewer-performance. |
| QLT-10 | Info | `eslint.config.mjs:135-151` | NFR-10 (QA question AC4-04) | **QA question answered, verified by lint probe with the real config:** `mode: "jsx-only"` **does** flag JSX attribute literals. `aria-label="Close"`, `alt="Logo"`, `placeholder="Search"`, `title="Hello"`, JSX text and `{"Save"}` are all reported as `i18next/no-literal-string`. `className="p-4"` and `data-testid` are not. `src/lib` importing `@/server/config/env` is reported as `import/no-restricted-paths`. Only gap: template literals (QLT-09). | — | — |
| QLT-11 | Info | `src/instrumentation.ts` | AC-6 scope | Next skips `register()` during `next build` (`NEXT_PHASE === "phase-production-build"`). So on Vercel a Preview with a bad env still **deploys**. After QLT-01 each function instance exits on cold start (a visible function error) rather than serving 500s. AC-6 says "when the app boots", so QLT-01 meets it. Failing the deploy itself would need a build-time check. | — | Issue for solution-architect (below), not for this story. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01 — exact fix
**Current**
```ts
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { getEnv } = await import("@/server/config/env");
    getEnv();
  }
}
```
**Required**
```ts
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] !== "nodejs") return;
  const { getEnv, EnvValidationError } = await import("@/server/config/env");
  try {
    getEnv();
  } catch (error) {
    if (!(error instanceof EnvValidationError)) throw error;
    // Names only, never values (EnvValidationError guarantees it). The redacting logger arrives in STORY-01.08.
    console.error(error.message);
    process.exit(1); // AC-6 fail fast: never serve requests with a bad configuration
  }
}
```
Rules for the fix:
- Exit code **1**. Write to stderr (`console.error`), never stdout. Print `error.message` only, never `error`, `error.stack` or `process.env`.
- Re-throw anything that is not an `EnvValidationError`, so unrelated bugs keep Next's normal error path.
- Keep the `NEXT_RUNTIME` guard. The edge runtime has no `process.exit`, and the env module is `server-only`.
- No other file changes. The README line "The server refuses to start..." becomes true. No new dependency.

### QLT-02 — tests that must prove it
**A. Unit test `src/instrumentation.test.ts` (mandatory; runs in `npm test`).** The pattern is prototyped and works with
this repo's Vitest config. Per test: `vi.resetModules()` (clears the `getEnv()` cache), `vi.stubEnv("NEXT_RUNTIME",
"nodejs")`, then a valid base env with `APP_ENV=ci` and `EMAIL_TRANSPORT=outbox`. Then
`vi.spyOn(process, "exit").mockImplementation(() => { throw new ExitCalled(); })` (a local `class ExitCalled extends Error {}`,
so execution stops as a real exit would), `vi.spyOn(console, "error").mockImplementation(() => {})`, and `await import("./instrumentation")`.
In `afterEach`: `vi.unstubAllEnvs(); vi.restoreAllMocks();`.

| # | Setup | Assert |
|---|-------|--------|
| 1 | `APP_ENV = "prod-SENTINEL_SECRET_7f3a9c"` | `register()` rejects with `ExitCalled`. `process.exit` called once with `1`. `console.error` called once; its text contains `APP_ENV (invalid)`. No `console.error` argument contains `SENTINEL_SECRET_7f3a9c` |
| 2 | `EMAIL_TRANSPORT = ""` | exit `1`; message contains `EMAIL_TRANSPORT (missing)` |
| 3 | valid env | resolves `undefined`; `process.exit` not called; `console.error` not called |
| 4 | `NEXT_RUNTIME = "edge"` and `APP_ENV = ""` | resolves; `process.exit` not called (guard works) |
| 5 | `vi.doMock("@/server/config/env", ...)` so `getEnv` throws `new TypeError("boom")` | `register()` rejects with that `TypeError`; `process.exit` not called (non-env errors are re-thrown) |

Removing `getEnv()` fails cases 1 and 2. Removing the catch fails 1 and 2 (the rejection is not `ExitCalled`).
Swallowing every error fails 5.

**B. Boot spec `e2e/env-fail-fast.spec.ts` (mandatory; proves the real `next start` exits; runs in the CI `e2e` job after
the build).** It needs no `page`. Add `test.skip(({ browserName }) => browserName !== "chromium")` so it runs once.
Spawn without a shell: `spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "3199"],
{ env: { ...process.env, APP_ENV: "prod-SENTINEL_SECRET_7f3a9c", EMAIL_TRANSPORT: "outbox" } })`. Use an explicit
**invalid** value, not an unset one: Next's `.env*` loading never overrides an existing variable, but a developer's
`.env.local` could fill an unset one. Collect stdout and stderr. Await the `exit` event with a 30 s timeout (kill the
child and fail on timeout). Assert:
- exit code `1`;
- stderr contains `APP_ENV (invalid)`;
- the sentinel occurs in neither stdout nor stderr.

Without the QLT-01 fix this spec times out, so it fails, which is the regression proof. QA's AC6-08 covers the same
condition. QA and the developer should agree on one owner for this spec so it is not duplicated.

### QLT-09 — exact change
```js
"i18next/no-literal-string": ["error", {
  mode: "jsx-only",
  "should-validate-template": true,
  "jsx-attributes": { exclude: ["lang", "className", "id", "type", "href", "name", "role", "data-testid"] },
}],
```
</details>

## Reviewer-specific tables
**AC conformance**

| AC | Implemented in | Tested by | Would a test fail if broken? | Result |
|----|----------------|-----------|------------------------------|--------|
| AC-1 | `package.json` scripts, `.github/workflows/ci.yml` (`quality`, `security`) | CI run 47157209776: all 3 jobs success on 74bd5f5 (re-checked with `gh`) | Yes, CI itself | Met |
| AC-2 | `ci.yml:5-16` `paths-ignore`, `concurrency` | Config review only | No (config) | Met by config; observe on the next docs-only PR (QA AC2-02..05) |
| AC-3 | `ci.yml` `e2e` `needs: quality`; `playwright.config.ts` | `e2e/smoke.spec.ts`; CI e2e success | Yes | Met |
| AC-4 | `eslint.config.mjs:16-43, 135-151`; Gitleaks | Red PR #10 (one-time) + my lint probe (QLT-10) | No regression test (QLT-04) | Met; template-literal gap (QLT-09) |
| AC-5 | `vitest.config.ts:17-24` (`lines: 80`, `perFile`) | `errors.test.ts`, `result.test.ts`, `security-headers.test.ts`; re-run: 100% lines | Yes (per-file gate fails if a test is removed) | Met |
| AC-6 | `src/server/config/env.ts`, `src/instrumentation.ts`, `.env.example` | `env.test.ts` (parse only) | Parse: yes. Boot wiring: no (QLT-02) | **Partially met**: naming variables without values is OK; "fails fast" not met (QLT-01) |
| AC-7 | `.husky/pre-commit`, `package.json` `lint-staged` | Manual evidence in the Dev Record | No (hook) | Met (evidence); CRLF interplay is STD-01 |
| AC-8 | `src/proxy.ts`, `src/lib/security-headers.ts` | `security-headers.test.ts`, `e2e/security-headers.spec.ts` (`/` and 404, unique nonce, nonce in HTML, no CSP console errors) | Yes | Met (type-safety nit QLT-03) |

## Re-review checklist (round 2)
- QLT-01: `register()` matches the required code; `next start` with a bad env exits 1 (spec B output).
- QLT-02: both tests present and green; temporarily removing `getEnv()` in a scratch copy makes them fail.
- QLT-03, QLT-04, QLT-05, QLT-09: fixed, or deferral recorded in the PR with a follow-up issue.

## Issues for other roles
- **solution-architect:** QLT-11. Should a bad Preview env fail the Vercel **deploy** (a build-time env check, e.g. in
  `next.config.ts` or a `prebuild` script), and not only the runtime boot? Not required by AC-6; decide before STORY-01.02 wires Neon.
- **qa-engineer:** AC4-04 is answered (QLT-10). AC6-08: agree with the developer who owns `e2e/env-fail-fast.spec.ts`.
- **reviewer-standards:** `npm run lint` fails locally on Windows because of CRLF; already STD-01, not duplicated here.

---

## Round 2 (e8a21ca)

| Field | Value |
|-------|-------|
| Review round | 2 (re-review of round-1 findings + fix diff) |
| Fix diff | `git diff 0a5117a..e8a21ca` (28 files; code part: `src/instrumentation.ts` + test, `src/lib/security-headers.ts`, `src/proxy.ts`, `next.config.ts`, `src/lib/result.ts`, `src/lib/errors.ts`, `src/app/layout.tsx`, `eslint.config.mjs`, `tests/lint/guards.test.ts`, `e2e/env-fail-fast.spec.ts`, `e2e/security-headers.spec.ts`, CI/Dependabot, QA acceptance tests) |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major open) |

### Checks run (round 2)
| Check | Command / source | Result |
|-------|------------------|--------|
| CI on head | `gh run view 47343314349` (head `e8a21ca`) | **success**: `quality`, `e2e`, `security`. e2e: `env-fail-fast.spec.ts` passed (511 ms), 35 passed |
| Unit tests + coverage (local) | `npm test`, 3 runs, Windows, while about 23 other Node processes from parallel agents were running | Runs 1 and 3: **128/132 and 130/132 passed**. Every failure is a `TestTimeoutError` (5,000 ms) on the **first `.tsx` lint** in `tests/lint/guards.test.ts` and `tests/acceptance/nut-11/ac4-lint-violations.test.ts` (run 1 named 3 failing files; my captured output showed only these two). Isolated rerun of those two files: AC4-01 timed out at 5,280 ms. On CI the same tests take 321 ms (each file about 2.3 s), so they pass there. See QLT-13 |
| Type check, lint, build | CI `quality` job on `e8a21ca` | Pass (I did not re-run them locally because the machine is shared) |
| Edge-runtime warning | CI build log, `quality` › `npm run build` | Confirmed: `./src/instrumentation.ts:20:5 Warning: A Node.js API is used (process.exit at line: 20) which is not supported in the Edge Runtime.` Build exits 0. See QLT-12 |
| Regression proof for QLT-02 | Read the test against the code (no mutation run, to keep the shared working copy untouched) | Removing `getEnv()` makes cases 1–2 resolve instead of rejecting with `ExitCalled`, so they fail. Removing the catch makes them reject with `EnvValidationError`, so they fail. Swallowing every error fails case 5. The e2e spec would time out without the exit. Proof is sound |

### Round-1 findings
| ID | Sev (r1) | Status | Evidence |
|----|----------|--------|----------|
| QLT-01 | Critical | **Fixed** | `src/instrumentation.ts:5-22` matches the required code: `NEXT_RUNTIME` guard kept; only `EnvValidationError` is caught; `console.error(error.message)` (names only); `process.exit(1)`; other errors re-thrown. Real `next start` exits 1 with `APP_ENV (invalid)` on stderr and no sentinel value (CI e2e). The README line "refuses to start" is now true |
| QLT-02 | Major | **Fixed** | `src/instrumentation.test.ts` has the 5 specified cases: invalid exits 1, sentinel absent; missing exits 1; valid neither exits nor logs; edge guard; non-env error re-thrown and no exit. Cleanup is correct (`unstubAllEnvs`, `restoreAllMocks`, `doUnmock`). `e2e/env-fail-fast.spec.ts` matches spec B: no shell, explicit invalid value, 30 s kill timeout, Chromium only. QA's AC6-08 acceptance test is updated to the new behaviour |
| QLT-03 | Minor | **Fixed** | `STATIC_SECURITY_HEADERS` is `as const`, so `tsc` sees literal keys. `src/proxy.ts:15-22` builds the CSP directly; the `?? ""` fallback is gone. The static headers move to `next.config.ts` `headers()` (SEC-01), with unit and e2e assertions (including a built asset) |
| QLT-04 | Minor | **Fixed** | `tests/lint/guards.test.ts` covers template literals, default and project attribute excludes, `react/no-danger`, and the default-export guard on `src/proxy.ts`. QA's `ac4-lint-violations.test.ts` covers JSX text, attribute literals and layering. Robustness gap: QLT-13 |
| QLT-05 | Minor | **Fixed** | `src/lib/result.ts:5-12`: optional `retryAfter` and `requestId`; `message` documented as display text, while the `fieldErrors` values are message keys |
| QLT-09 | Minor | **Fixed** | `eslint.config.mjs:146-147` `"should-validate-template": true`; tested in `guards.test.ts:41-48`, and `` className={`p-4`} `` still passes (`:56-60`) |
| QLT-06, QLT-07, QLT-10 | Info | Unchanged; still correct | — |
| QLT-08 | Info | Unchanged | `await connection()` stays; the trade-off is recorded in architecture v1.0.2 §7 (PRF-04) |
| QLT-11 | Info | **Accepted / resolved by the architect** | Architecture v1.0.2 §9.2: a bad Preview env fails `vercel-build` (follow-up issue #13). The runtime exit stays as defence in depth |

### New findings (round 2)
| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-------|--------|---------------|----------------------|
| QLT-12 | Minor (deferral to issue #14 acceptable) | `src/instrumentation.ts:7, 20` | **The Turbopack Edge warning.** Next.js compiles `instrumentation.ts` for the Edge runtime too, and its static check flags `process.exit`, because the Node-only code sits in the same module after an early return. **Does it matter?** Not at runtime. On Edge, `register()` returns at line 7 before it reaches `process.exit`. Next 16 runs `proxy.ts` on Node, and the app has no Edge routes. On Node, `process.exit` exists. Behaviour is verified by CI e2e. | The cost is noise, not a defect: every build prints a warning that the team must learn to ignore. A future **real** Edge-incompatibility warning (for example when a later story adds an Edge route) would be easy to miss among warnings people already ignore. | Use the pattern from the Next.js docs (already proposed in #14). Move the try/catch to `src/instrumentation-node.ts` (`export function validateEnvAtBoot(): void`), and keep `instrumentation.ts` to: `if (process.env.NEXT_RUNTIME === "nodejs") { const { validateEnvAtBoot } = await import("./instrumentation-node"); validateEnvAtBoot(); }`. Use the documented dot-notation form so the bundler can drop the branch from the Edge bundle. Existing unit cases and the e2e spec stay valid; point the unit test's `doMock` at the same env module. Fix it in this story if another fix pass happens; otherwise #14 before the next story touches instrumentation. | Optional: a CI step that fails when the `next build` output contains `Edge Runtime`, so warnings cannot pile up again |
| QLT-13 | Minor | `tests/lint/guards.test.ts:19-28` (new in this diff). Same pattern in QA's `tests/acceptance/nut-11/ac4-lint-violations.test.ts:13-23` | **Timing-dependent lint tests.** The `beforeAll` warm-up (180 s budget) lints only a `.ts` file. The **first `.tsx`** lint then still pays a large cold-start cost (JSX parse path and the first run of the i18next, react and jsx-a11y rules) inside the default **5 s** per-test timeout. It took 5.3–11 s here in 3 of 3 local runs on Windows under parallel-agent load, against 321 ms on CI. | `npm test`, the G5 command the orchestrator runs locally, can go red on a busy Windows machine although nothing is wrong. Spurious failures teach people to re-run until green. CI is unaffected today (15× margin), so this is not a product or CI defect. | 1) Warm up with JSX too, in the same `beforeAll`: `await eslint.lintText('export function W() { return <p>{"x"}</p>; }\n', { filePath: "src/components/guard-warm-up.tsx" });`. 2) Give the lint suites an explicit budget: `describe("…", { timeout: 30_000 }, () => { … })`. 3) Remove the copy-pasted ESLint setup and `rulesReported` (identical in both files): extract `tests/lint/eslint-probe.ts` (`createProbe(): Promise<(filePath, code) => Promise<string[]>>`) and use it in both. Owner: developer for `guards.test.ts`, QA for `ac4-*` (or developer with QA's agreement). | Re-run `npm test` locally while other processes are busy: the lint tests should no longer time out |
| QLT-14 | Info | PR #9 description (Dev Record) | Two stale passages remain. "Evidence for the negative ACs → AC-6" still says "`GET /` returns 500", which describes the round-0 behaviour that QLT-01 removed. A second quality-loop table at the end still reports round-0 numbers ("4 files, 31 tests", "7 passed"). | A reader of the PR (or the Jira dev panel) sees evidence that contradicts the fix. | Update the AC-6 evidence line to the exit-1 behaviour and the e2e spec, and drop or relabel the round-0 table as "initial submission". Cross-reference: reviewer-standards (documentation). | — |

### Open findings after round 2
| Severity | Count | IDs |
|----------|-------|-----|
| Blocker | 0 | — |
| Critical | 0 | — |
| Major | 0 | — |
| Minor | 2 | QLT-12 (deferral to #14 acceptable), QLT-13 |
| Info | 5 | QLT-06, QLT-07, QLT-08, QLT-10, QLT-14 |

**Verdict: APPROVE WITH COMMENTS.** QLT-01 and QLT-02, the round-1 blockers, are fixed and proven end to end in CI. All
round-1 Minors are fixed. Neither new Minor affects product behaviour or CI. The story gate should note that QLT-13
can make a **local** `npm test` time out while other processes load the machine; CI is the reliable signal until it is fixed.

### AC conformance (round 2 delta)
| AC | Change since round 1 | Result |
|----|----------------------|--------|
| AC-6 | `register()` exits 1; unit (5 cases) and e2e boot tests | **Met** (was Partially met) |
| AC-8 | Static headers moved to `next.config.ts` and also asserted on a built asset; CSP only in the proxy | Met (the trailing-slash 308 gap is in #14, security's area) |
| AC-1, AC-2 | CI and Dependabot config changes, with acceptance assertions updated (AC1-05, AC1-10, AC2-06) | Met |
| AC-4 | Template literals now covered; guards regression test added | Met (QLT-13 robustness) |
| AC-3, AC-5, AC-7 | No change | Met |

### Issues for other roles (round 2)
- **developer:** QLT-13 (cheap; best done in any further pass), QLT-12 via #14, QLT-14 in the PR body.
- **qa-engineer:** QLT-13 also applies to `ac4-lint-violations.test.ts` (JSX warm-up and an explicit timeout); agree on the shared helper.
- **orchestrator:** at G5/story gate, a local `npm test` failure that is only a `TestTimeoutError` in the two lint files is QLT-13, not a regression; CI run 47343314349 is green.
