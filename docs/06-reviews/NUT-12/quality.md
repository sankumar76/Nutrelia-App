# Review Report — NUT-12 (STORY-01.02) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-12-prisma-neon-vercel-build` (PR #24) |
| Commit reviewed | `06ae229` |
| Date | 2026-12-04 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
This is a careful, well-tested enabler. The guard and env check follow architecture §9.2 rules 1–2. Migration and seed idempotency are proven on real Postgres, with sensitivity checks that stop the tests passing vacuously. The 503 path drops the cause, and sentinels prove nothing leaks. One defect stops the merge: `vercel-build` never runs `prisma generate`, and `src/generated` is gitignored. On a fresh Vercel checkout, `prisma db seed` and `next build` therefore cannot load the Prisma client, so the preview build fails. That is the build this story exists to make work. CI, the local run and the "real chain" evidence all had a client generated earlier, so they could not show the problem. The CI step that would have caught it (QA OQ-3) was deferred.

| Severity | Count |
|----------|-------|
| Blocker | 1 |
| Critical | 0 |
| Major | 1 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Full test suite | `npx vitest run --coverage --coverage.reportsDirectory=<scratchpad>` (the same as `npm test`; a separate reports dir was needed because QA's parallel run held `coverage/`) | **20 files, 244 passed, 0 failed**; `src/lib` gate 100% lines (21/21) |
| Changed-code coverage (review target ≥ 80%, arch §13) | Vitest v8 with `include` widened to `scripts/**`, `src/server/**`, `prisma/seed/**` | `env-schema.ts` 100% lines; `vercel-build.ts` 85.7% in-process (`spawnStep` and `import.meta.main` run only in the child-process tests, which are not instrumented); seed and health run in child processes or integration tests, so v8 does not attribute them in-process |
| Prisma client install hook | `grep postinstall node_modules/@prisma/client/package.json` | none (Prisma 7.10.1 does not generate on install) |
| Generated client tracked? | `git ls-tree -r 06ae229 \| grep ^src/generated/`; `git check-ignore -v src/generated/prisma/client.ts` | 0 files; ignored by `.gitignore:22` |
| `process.loadEnvFile` precedence (prisma.config.ts comment) | Node 24.19 probe | Variables already set win (comment is correct) |
| Clean-checkout repro of QLT-01 | export of `06ae229` with linked `node_modules` | **Not run**: the scratch export was denied by the permission system. QLT-01 rests on the static evidence above. |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Blocker** | `scripts/vercel-build.ts:44-48`; `package.json:21`; `prisma/seed/index.ts:2`; `src/server/db.ts:3` | AC-3, arch §9.2 | `BUILD_STEPS` is migrate → seed → `next build` with no `prisma generate`. `src/generated` is gitignored, and Prisma 7's `@prisma/client` has no postinstall that generates. On Vercel (fresh clone + `npm install`), `node prisma/seed/index.ts` fails with `ERR_MODULE_NOT_FOUND` for `../../src/generated/prisma/client.ts`, and `next build` cannot resolve `@/generated/prisma/client` either. The README fresh-clone flow (`npm ci` → `db:deploy` → `db:seed` → `dev`) breaks the same way. | Every preview build fails at the seed step, so Santhosh's Sprint 1 review (H1/H2, RISK-008) gets no preview. The developer's "real chain" run and CI passed only because an earlier `prisma generate` / `npm run build` had already created the client. | Add a generate step after the guard and env check and before migrate (it needs no database). Keep AC-3's DB order migrate → seed → build. Alternatively add `"postinstall": "prisma generate"`, which also fixes the README flow. The `AC-4 no install hook` test only forbids `migrate deploy` / `db seed`, so it allows this. Preferred: do both, or the step plus a README line. **Test that catches it:** update `tests/scripts/vercel-build.test.ts` "AC-3 runs migrate, then seed…" and "step list" so `prisma generate` comes before `prisma db seed` and `next build`; plus QLT-02. |
| QLT-02 | **Major** | `.github/workflows/ci.yml:107-113`; PR deviation 11; follow-up #25 | AC-3, arch §9.2 rule 1 ("so QA and the **OQ-3 CI step** exercise the real script"), §13 | No automated check runs the real `vercel-build` chain on a clean checkout against Postgres. The e2e job copies the chain by hand (`npm run build`, then `prisma migrate deploy`, then `prisma db seed`), and `npm run build` generates the client, which hides QLT-01. The stated reason for deferring ("would repeat `next build` and conflicts with the e2e order") does not hold if the step **replaces** those three lines: e2e only needs the build, migrations and seed done before `next start`, in any order. | AC-3 (order, unpooled URL, seed inside the build) is proven only with a fake executor. A regression in the real chain (missing generate, wrong bin path, type-stripping break in the generated client, seed exit codes) reaches Vercel unseen, and the preview is outside CI by design (arch §9.2). | In the `e2e` job replace `npm run build` + "Apply migrations" + "Seed synthetic data" with `- name: Preview build chain (vercel-build)` / `run: npm run vercel-build` (VERCEL_ENV unset, so it runs). Update `tests/config/nut-12-config.test.ts` "AC-5 the e2e job migrates and seeds…" to assert this step instead. Close #25 in this story. Today this step fails (no client), which proves it catches QLT-01; after the fix it is green. |
| QLT-03 | Minor | `scripts/vercel-build.ts:85-99` | Maintainability, error paths | `spawnStep` returns `1` with no message when the bin file is missing, so the log only says `"prisma migrate deploy" failed, stopping.` It also hard-codes package-internal entry points (`prisma/build/index.js`, `next/dist/bin/next`), which a minor Prisma or Next upgrade can move. `spawnSync` errors (`result.error`, e.g. EACCES) are also dropped. It is not tested in-process. | Someone debugging a failed preview build cannot see the cause; a dependency bump can silently break the build. | Log the reason without values: `if (!existsSync(script)) { console.error(\`vercel-build: ${step.bin} entry point not found (node_modules/${BIN_PATHS[step.bin].slice(1).join("/")}); run npm install.\`); return 1; }`, and log `result.error?.code` when it is set. Better: resolve through the package `bin` field (`createRequire(import.meta.url).resolve("prisma/package.json")` + `bin`). **Test:** unit test with a temp cwd that has no `node_modules`, asserting exit 1 and the "entry point not found" message. |
| QLT-04 | Minor | `tests/acceptance/nut-11/ac3-e2e-job.test.ts:50-57`; `tests/config/nut-12-config.test.ts:168-173` | NUT-11 AC-3 (AC3-07), arch §9.2 "no Vercel or Neon secret in CI", §13 SEC-09 | AC3-07 used to forbid `DATABASE_URL` anywhere in the workflow. It now checks only the **workflow-level** `env`. A job- or step-level `env: { DATABASE_URL: ${{ secrets.NEON_URL }} }` would override the top-level value and still pass AC3-07 and the NUT-12 placeholder test. The other three NUT-11 edits (ac1 exact step list extended; ac6 and `instrumentation.test` fixtures and exact key sets extended; AC6-03 still proves missing and invalid reported apart) do **not** weaken anything. | A hosted credential could be added to CI without a failing test, against the "CI never depends on the hosted preview" rule. | Walk every env map: `const envs = [workflow.env, ...Object.values(jobs).flatMap(j => [j.env, ...(j.steps ?? []).map(s => s.env)])].filter(Boolean)`. For every key matching `/DATABASE_URL/`, assert that the value contains `@localhost:5432/`. Also assert `JSON.stringify(workflow)` matches no `secrets\.(?!GITHUB_TOKEN)`. |
| QLT-05 | Info | `scripts/vercel-build.ts:59-72` vs `prisma.config.ts:6`; README "Database" | Consistency | `prisma.config.ts` loads `.env.local`, but `scripts/vercel-build.ts` validates `process.env` without loading it. A local `npm run vercel-build` therefore fails the env check unless the variables are exported, even though the README tells developers to put them in `.env.local`. The behaviour on Vercel is correct. | Developer friction only. | Add one README line ("`vercel-build` reads only the process environment, as on Vercel; export the variables to run it locally"), or load `.env.local` in the `import.meta.main` block only when `VERCEL` is unset. |
| QLT-06 | Info | `tests/integration/health.test.ts` | AC-6 edge case | No test covers the health route when `getEnv()` throws (for example `DATABASE_URL` missing at runtime). The code does the right thing: the synchronous throw inside `try` gives 503 with no detail. | None today; protects a future refactor. | Add a case: `loadRoute("")` (or unset `DATABASE_URL`) → 503 `BODY_DOWN`, and the body contains no variable name. |
| QLT-07 | Info | `docs/04-architecture/architecture.md` §5.3 (master) | Issues for other roles | §5.3 says migration 0001 also creates "the reference read-only trigger and partial indexes". The story (Dev Context) defers them to the `food` table in S4/S5, and the implementation follows the story. Already listed in follow-up #25. | Traceability drift between architecture and code. | solution-architect: amend §5.3 wording. |
| QLT-08 | Info | `prisma/schema.prisma:10`; `tsconfig.json` (`allowImportingTsExtensions`) | Design note | The seed and build script rely on Node 24 type stripping of the **generated** client. This works today (proven by `tests/integration/seed.test.ts` child process and the CI seed step), but a future generator output with non-erasable TypeScript (runtime `namespace`, `enum`, parameter properties) would break only at seed time. | Low; once QLT-02 is in place, CI catches it. | No change now; QLT-02 is the guard. |

**Good practice worth keeping:**
- Sensitivity tests ("the snapshot can fail", "a blind insert seed is detected") make sure the idempotency tests can fail.
- A recording executor proves zero steps start on guard or env failure.
- Sentinel-based no-leak assertions cover responses, headers and logs.
- The harness refuses non-local hosts and drops its own databases with `WITH (FORCE)`.
- The drift negative test asserts exit **2** rather than any non-zero code.

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`scripts/vercel-build.ts:44-48`)
```ts
export const BUILD_STEPS: readonly BuildStep[] = [
  { label: "prisma migrate deploy", bin: "prisma", args: ["migrate", "deploy"] },
  { label: "prisma db seed", bin: "prisma", args: ["db", "seed"] },
  { label: "next build", bin: "next", args: ["build"] },
];
```
**Suggested**
```ts
/** generate (no DB) → migrate → seed → build. src/generated is gitignored and Prisma 7 has no install hook. */
export const BUILD_STEPS: readonly BuildStep[] = [
  { label: "prisma generate", bin: "prisma", args: ["generate"] },
  { label: "prisma migrate deploy", bin: "prisma", args: ["migrate", "deploy"] },
  { label: "prisma db seed", bin: "prisma", args: ["db", "seed"] },
  { label: "next build", bin: "next", args: ["build"] },
];
```
Optionally also `"postinstall": "prisma generate"` in `package.json`, so that `npm ci` → `db:seed` / `dev` works on a fresh clone (README flow).

### QLT-02
**Current** (`.github/workflows/ci.yml` e2e job)
```yaml
      - run: npm run build
      - name: Apply migrations
        run: npx prisma migrate deploy
      - name: Seed synthetic data
        run: npx prisma db seed
```
**Suggested**
```yaml
      # The real preview chain (architecture 9.2 rule 1, OQ-3): guard, env check, generate,
      # migrate, seed, next build. VERCEL_ENV is unset in CI, so it runs.
      - name: Preview build chain (vercel-build)
        run: npm run vercel-build
```
</details>

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 migration 0001, `pg_trgm`, rerun changes nothing | `prisma/migrations/20261204120000_enable_pg_trgm/migration.sql`, `docker-compose.yml`, CI service containers | `tests/integration/migrations.test.ts` (apply, `similarity()` probe, rerun snapshot equal, no tables, sensitivity, pre-existing extension, file shape); `tests/config/nut-12-config.test.ts` | **Met** |
| AC-2 0 drift; negative fails | `package.json` `db:drift`, `ci.yml:69-72`, `prisma.config.ts` shadow URL | `tests/integration/drift.test.ts` (exit 0; exit 2 with `DriftProbe`); config test (order, no soft-fail, separate shadow DB) | **Met** |
| AC-3 order migrate (unpooled) → seed → `next build`, when not production | `scripts/vercel-build.ts`, `package.json:21`, `prisma.config.ts:18` | `tests/scripts/vercel-build.test.ts` (fake executor order, fail-fast, signal, env check, child process guard/env paths only) | **Not met in its target environment**: the chain fails on a clean checkout (QLT-01); no automated real-chain run (QLT-02) |
| AC-4 production refused before any step | `shouldRunBuild`, `runVercelBuild:60-64` | unit (case and whitespace variants, unknown values fail closed without echo, production wins over missing vars, no bypass); child process exit 1, no step | **Met** |
| AC-5 seed idempotent | `prisma/seed/index.ts`, `prisma/seed/preview.ts` | `tests/integration/seed.test.ts` (twice via entry point, twice in-process, sensitivity, missing URL named, failure leaks nothing) | **Met** (seed is empty by design; the tests compare whole-database snapshots, so future seed steps are covered) |
| AC-6 health 200 / 503, no leak | `src/app/api/health/route.ts`, `src/server/health.ts`, `src/server/db.ts` | `tests/integration/health.test.ts` (200, `force-dynamic`, 503 unreachable with sentinel and host checks, 503 wrong credentials, hang bounded); `e2e/health.spec.ts` | **Met** (QLT-06 optional extra case) |
| AC-7 seed-data scan | `tests/support/seed-scan.ts` | `tests/seed-scan.test.ts` (allowed domains, look-alikes including homoglyph and trailing dot, formats, non-addresses, real scan not vacuous, negative per directory kept in-test) | **Met** |
| AC-8 `sin1`; adapter-pg over pooled URL; migrations unpooled | `vercel.json`, `src/server/db.ts:18-26`, `prisma.config.ts:18`, `prisma/seed/index.ts:15` | `tests/config/nut-12-config.test.ts` (region exact, static reader scan of both variables, runtime deps) | **Met** |

Error paths requested in the brief:
- `DATABASE_URL_UNPOOLED` missing during `vercel-build`: fails before any step, names the variable (unit and child process). **OK**
- Missing in the seed: named, exit 1. **OK**
- DB down: 503 with a fixed body and a fixed log line, no host, URL, code or sentinel. **OK**

## Previous Findings (re-review only)
n/a (round 1)

## Hand-off
- Status: COMPLETE
- Verdict: **REQUEST CHANGES**. Blocker 1 (QLT-01), Critical 0, Major 1 (QLT-02), Minor 2 (QLT-03, QLT-04), Info 4 (QLT-05..08)
- Artefacts written/updated: `docs/06-reviews/NUT-12/quality.md`
- Jira / GitHub updates: hand-off comment on NUT-12; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: QLT-01 blocks the Sprint 1 preview (links to RISK-008) until fixed
- Issues for other roles: solution-architect: arch §5.3 wording (QLT-07); qa-engineer: OQ-3 real-chain step becomes QLT-02
- Recommended next agent: developer, to fix QLT-01..04 in one pass via `consolidated.md`, then re-review by reviewer-quality

---

# Round 2 (d6ef1b5)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (re-review of the fix diff `0e7033b..d6ef1b5`, 6 commits, 29 files) |
| Rulings applied | architecture v1.0.4 §6 probe rule, §9.2 rules 1–3; `consolidated.md` A1–A3 |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity (open) | Count |
|-----------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (QLT-09, new) |
| Info | 2 (QLT-10, QLT-11, new) |

## Checks run (round 2)
| Check | Command / source | Result |
|-------|------------------|--------|
| Full suite at `d6ef1b5` | `npx vitest run --coverage` (reports dir in the scratchpad, text summary only; QA's `coverage/` untouched) | **30 files, 444 passed, 0 failed, 0 skipped**; `src/lib` gate 100% lines (21/21). QA's uncommitted `round2-reverify.test.ts` appeared after the run began and is not in this count |
| CI on the head | `gh run view 47419560266` | head `d6ef1b5`, all three jobs green. **quality** steps: `npm ci` → prettier → lint → tsc → shadow DB → drift → `npm test` → build, with **no** `prisma generate` step. **e2e**: `npm ci` → "Preview build chain (vercel-build)" → Playwright |
| Clean install generates the client (A1) | e2e job log | `> nutrelia@0.1.0 postinstall` / `> prisma generate` / `Generated Prisma Client (7.10.1) to ./src/generated/prisma` during `npm ci` |
| Real chain from a clean checkout (A2) | e2e job log | `vercel-build: prisma migrate deploy` (applied `20261204120000_enable_pg_trgm`) → `vercel-build: prisma db seed` (`Seed finished.`) → `vercel-build: next build` (`Compiled successfully`; `ƒ /api/health`, `ƒ /api/live`) |
| Developer clean-clone run | PR #24 Dev Record | fresh clone, `npm ci`, `vercel-build` twice → exit 0 both times; the same steps on `06ae229` failed with `ERR_MODULE_NOT_FOUND` (reproduces QLT-01 and shows the fix). Not repeated here because the C: drive is ~98% full |
| `query_timeout` semantics (B11) | `node_modules/pg/lib/client.js:702-731`, `pg-pool/index.js:350` | On timeout the query errors and pg-pool releases the client with the error, which destroys it, so the pool slot is freed. The `db.ts` comment is accurate |

## Previous findings
| ID | Round-1 severity | Status | Evidence |
|----|------------------|--------|----------|
| QLT-01 (= A1, PRF-02, DEF-002) | Blocker | **Fixed** | `package.json:20` `"postinstall": "prisma generate"`. `BUILD_STEPS` is still migrate → seed → build (AC-3, arch §9.2 rule 3). The regression guard works three ways: the CI quality job has no generate step, so `tsc` and the integration tests fail without the client; `tests/config/nut-12-config.test.ts:97-99,175-181` checks the hook and forbids a generate step and `--ignore-scripts`; QA's `architecture-v104` PRF-02 rows pass. The README fresh-clone flow is fixed by the same hook. |
| QLT-02 (= A2) | Major | **Fixed** | `ci.yml` e2e job: `npm run vercel-build` replaces build + migrate + seed. `nut-12-config.test.ts:164-173` asserts the step comes before Playwright and that no hand-written copy remains. NUT-11 `ac3` AC3-03 follows. CI run 47419560266 shows the real chain green from a clean checkout. |
| QLT-03 (= B1, STD-03) | Minor | **Fixed** (follow-on gap QLT-09) | `scripts/vercel-build.ts:116-181`: entry points are resolved through each package's `bin` field from the script's location; spawn errors are logged by code; there are unit tests for a missing package, no bin, a missing bin file, string and object bin, and a real exit code. The reason it finds is then discarded; see QLT-09. |
| QLT-04 (= B2) | Minor | **Fixed** | New `ac3-e2e-job.test.ts:59-79` walks the workflow, job and step `env` maps (and requires at least 3 URLs, so it cannot pass vacuously). `secrets.` other than `GITHUB_TOKEN` is forbidden in `ac1-ci-quality-loop.test.ts:83`, `nut-12-config.test.ts:196` and `ac2-drift.test.ts:163`. A small residual gap is noted in QLT-11. |
| QLT-05 | Info | **Fixed** | README "Preview build": "reads only the process environment, as on Vercel: export the variables to run it locally". |
| QLT-06 (= B13) | Info | **Fixed** | `tests/integration/health.test.ts`: an empty URL gives 503 with the fixed body, and the body and log name no variable. |
| QLT-07 | Info | **Accepted / deferred** | Arch §5.3 wording. solution-architect owns it (consolidated C). |
| QLT-08 | Info | **Closed** | The guard I asked for now exists: the e2e real chain runs the seed on the generated client under Node type stripping. |
| A3 (PRF-01, cross-check) | Major (performance) | **Fixed** (quality view; reviewer-performance decides) | `src/app/api/live/route.ts`: 200 `{status:"ok"}`, `no-store`, `force-dynamic`, no imports at all. `route.test.ts` proves with module mocks that neither the db nor the health module loads, and checks the source. `e2e/nut-12-ac6-health.spec.ts` shows `/api/live` stays 200 while `/api/health` is 503. The `/api/health` comment and README say it is never polled. Matches arch §6. |

**Deviations and rebuttals checked:**
- **B6 (STD-01) deviation: accepted.** `isDatabaseUp` now returns `{ up, reason }` with one of four fixed words (`timeout | unreachable | authentication | error`). Reasons are drawn from codes and driver-adapter kinds read as identifiers, and the message is never read. This is safer than logging a raw code and is consistent with QA's leak checks. Integration tests assert the exact log lines for unreachable, authentication and timeout. A timeout is identified by object identity (`error === timeout`), which cannot be confused with a driver error. The 503 for an invalid env goes through `classify` → `"error"`, which is correct.
- **B11 (PRF-03) partial rebuttal: no quality objection.** The client-side `query_timeout` frees the slot (see Checks). Leaving out `statement_timeout` because the Neon pooler rejects startup parameters is a performance decision; reviewer-performance rules on it.
- **B3 `pg-connection-string` devDependency: no quality objection.** It is exact-pinned and was already in the lockfile through `pg`. `targetHosts` uses the driver's own parser, requires *every* resolved host to be local, and refuses when no host is found. The architect decides whether to sign off the dependency, as the developer flagged.
- **B4 digest pin: fine.** The same digest is asserted in all three places (`nut-12-config.test.ts:199-205`). The manual-bump follow-up is noted in the Dev Record.
- **Edits to other roles' tests** (NUT-11 `ac1`, `ac3`; QA `ac2-drift`, `ac6-health`, `x-harness-safety`, `nut-12-ac6-health.spec.ts`): none of them weakens a test. In `ac6-health`, an exact line became a four-word allow-list regex anchored at both ends, and the leak loops are unchanged. The `ac1` `vercel|neon` scan drops only the literal `vercel-build`. The DEF-003 `it.fails` became `it`, with four more negative cases.

## New findings (round 2)
| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-------|--------|---------------|----------------------|
| QLT-09 | Minor | `scripts/vercel-build.ts:163-171` | `spawnStep` catches every `resolveBinEntry` failure and always logs `cannot find the <bin> command in node_modules (run npm ci ...)`. The specific fixed reasons that `resolveBinEntry` builds (`declares no <bin> command`, `entry point is missing`) are thrown away, and so is a resolver `code` such as `ERR_PACKAGE_PATH_NOT_EXPORTED`. Those are exactly the "a Prisma/Next upgrade moved or hid the entry" cases that B1 was meant to make diagnosable, and for them "run npm ci" is the wrong advice. | A failed preview build after a dependency bump says to reinstall, which does not help; the cause is found only by reading code. It does not affect correctness. | Keep the generic line and add the reason, using fixed text or a code only (no paths or values): `catch (error) { const why = error instanceof BinResolutionError ? error.message : (field(error,"code") ?? "unresolved"); log.error(\`vercel-build: cannot find the ${step.bin} command (${why}); run npm ci from the repository root.\`); }`, with `resolveBinEntry` throwing a small `BinResolutionError` class for its two fixed messages. | Extend "rejects a package that declares no such command…": `spawnStep(probe, () => noBin, log)` → `messages[0]` contains `declares no prisma command`; and a resolver that throws `Object.assign(new Error("x /secret/path"), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" })` → the message contains the code and not `/secret/path`. |
| QLT-10 | Info | CI log, job e2e, step `npm ci` (run 47419560266) | The runner's npm prints `install-scripts … not yet covered by allowScripts` and lists `@prisma/engines`, `prisma` (preinstall), `@swc/core` and `@parcel/watcher`: their install scripts did not run. The **root** `postinstall` did run, and A1 depends on it. If a future npm (on GitHub runners or on Vercel's build image) also gates root lifecycle scripts, the client is no longer generated. | Today: none; the chain is green. Later: QLT-01 could come back silently on Vercel only. CI would catch it, because the quality job's `tsc` and integration tests need the client. | No code change. QA's preview H-checks (H1/H2) should confirm `Generated Prisma Client` in the **Vercel** build log. Record the npm `allowScripts` change as a watch item for the architect (§9.2 rule 3). | Existing: quality job `tsc` and `npm test` fail without the client. |
| QLT-11 | Info | `tests/acceptance/nut-11/ac3-e2e-job.test.ts:71` | The AC3-07 "local" regex checks only the URL authority, so `postgresql://u:p@localhost:5432/db?host=ep-x.neon.tech` passes. This is the DEF-003 pattern that the harness now rejects. | Low: a real hosted URL would come from `secrets.*`, which three tests forbid. | Optional: also assert that `new URL(value).searchParams` has no `host`/`hostaddr`, or reuse the harness's `assertLocalDatabase`. | Add a fixture row with `?host=` and expect the test to fail. |

## AC conformance (round 2)
| AC | Round 1 | Round 2 | Evidence change |
|----|---------|---------|-----------------|
| AC-1 | Met | Met | Migration tests no longer pin counts (B10). 0001 is found by name and checked to be the oldest |
| AC-2 | Met | Met | Postgres image pinned by digest; drift step unchanged; CI "No difference detected" |
| AC-3 | **Not met in target env** | **Met** | The client is generated at install (QLT-01). The real chain runs from a clean checkout in CI e2e: migrate (unpooled) → seed → `next build` (QLT-02). Order unit tests unchanged |
| AC-4 | Met | Met | Added v1.0.4 rows (`VERCEL=1` + empty `VERCEL_ENV`; `VERCEL_TARGET_ENV` production/unknown), each with zero executor calls; production message wins; unknown values not echoed |
| AC-5 | Met | Met | Seed pool constants named (B7); behaviour unchanged |
| AC-6 | Met | Met | Fixed reason word in the 503 log (B6); invalid-env 503 case (QLT-06); `/api/live` added (arch addition, not an AC) |
| AC-7 | Met | Met | Unchanged |
| AC-8 | Met | Met | `query_timeout` on the pooled client; the static reader scan still passes with the new `/api/live` test (d6ef1b5) |

## Hand-off (round 2)
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Open: Blocker 0, Critical 0, Major 0, Minor 1 (QLT-09), Info 2 (QLT-10, QLT-11). Round-1 QLT-01..06 and 08 closed; QLT-07 deferred to the architect
- Artefacts written/updated: `docs/06-reviews/NUT-12/quality.md` (this section; not committed)
- Jira / GitHub updates: hand-off comment on NUT-12; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: QLT-10 watch item (npm `allowScripts` gating of lifecycle scripts) for solution-architect
- Issues for other roles: qa-engineer, confirm `Generated Prisma Client` in the Vercel preview build log during H1/H2 (QLT-10); solution-architect, §5.3 wording (QLT-07) and the `pg-connection-string` sign-off the developer requested
- Recommended next agent: orchestrator. Quality has no blocking items; QLT-09 and QLT-11 are cheap and can go into the next developer pass or a follow-up. The story gate waits on reviewer-performance (A3, B11) and QA re-verification
