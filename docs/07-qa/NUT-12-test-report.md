# Test Report: NUT-12 (STORY-01.02) Prisma, Neon, first migration and vercel-build

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `06ae229` (developer head) plus QA tests; PR [#24](https://github.com/sankumar76/Nutrelia-App/pull/24) on `feat/NUT-12-prisma-neon-vercel-build` |
| Environment | Windows 11, Git Bash, Node 24.19.0, project container `nutrelia-db` (Postgres 17, `127.0.0.1:55432`); Linux checks in `node:24` Docker; CI run 47364092538 (green) as developer evidence. No hosted database, no Vercel, no other project's database (`accucut-demo-db` untouched). |
| Date | 2026-12-04 |
| Design | [NUT-12-test-cases.md](NUT-12-test-cases.md) (automated and executed as designed, deviations in section "Deviations") |
| **Recommendation** | Round 1: **REJECT** (AC-3 fails on a clean checkout: DEF-002, Sev-2). **Round 2 (code head `7f5f71b`, test head `b1dfc37`): ACCEPT**, see section "Round 2" at the end. |

## Summary
Seven of eight acceptance criteria pass with automated, data-driven evidence (migrations, drift, production guard, seed, health, seed scan, region and connection config). **AC-3 fails on the target environment**: on a clean checkout (what Vercel builds) `npm run vercel-build` applies the migration and then dies at `prisma db seed` because nothing generates the gitignored Prisma client (`ERR_MODULE_NOT_FOUND`); CI never sees it because its jobs generate the client first. The fix is small and already ruled in architecture v1.0.4 (`postinstall: prisma generate`), but a Sev-2 on the story's main purpose ("so that the preview build can run") stops the gate. Everything else is green: full `npm test` three times (383 passed), lint, `tsc`, build, 48 e2e tests. C18 (NUT-11 DEF-001) is verified and closed.

## AC Verification Matrix
| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 migration 0001 on empty PG 17, `pg_trgm`, 2nd run changes nothing | AC1-01..06, 08, 09, 10, 11, 12 (`ac1-migrations.test.ts`, 13 tests); developer `migrations.test.ts` | EP, state, error guessing, mutation | ✅ Pass | One finished row per migration folder (data-driven), stored checksum = SHA-256 of the file; `pg_trgm` in `public`, operators work; schema fingerprint (columns, indexes, triggers, extension versions, bookkeeping rows) identical after run 2 and **changes** when a further migration is applied (not vacuous); tables = `_prisma_migrations` + models in `schema.prisma`; non-superuser owner applies it (Neon-like, AC1-08); two simultaneous builds end with one row per migration; unreachable DB fails non-zero within 30 s, no password in output; LF pinned by `.gitattributes` (`* text=auto eol=lf`) |
| AC-2 drift 0; negative fails | AC2-01, 02, 04, 05a, 05b, 07, 08, 09, 10 (`ac2-drift.test.ts`, 12 tests) | Boundary, negative, decision on exit codes | ✅ Pass (CI-red probe not run, see Deviations) | The exact `db:drift` script: clean tree exit 0; model without migration **exit 2** ("Added tables: QaProbe"), not 1; revert is green; comment/whitespace-only schema change is not drift; migration SQL the schema does not describe is exit 2; `prisma generate` needs no DB variable; `migrate deploy` without `DATABASE_URL_UNPOOLED` fails and does not use another URL; workflow: no `continue-on-error`/`\|\| true` in any job or step, drift step after `tsc` and before `npm test`, shadow DB created first and separate, only `GITHUB_TOKEN` secret, all DB URLs `localhost`; CI step "Migration drift check" green in run 47364092538 |
| AC-3 order migrate, seed, build over the unpooled URL | AC3-01..13 (`ac3-ac4-vercel-build.test.ts`, 47 tests); developer `vercel-build.test.ts`; one real chain by hand | Decision table, error guessing, injection | ❌ **Fail** (DEF-002) | Logic passes: guard table (23 rows incl. unknown values, zero-width and full-width look-alikes), missing/empty/whitespace `DATABASE_URL_UNPOOLED` named and stops before any step, unpooled-only (unpooled dead + pooled valid fails at migrate and leaves the valid DB untouched; pooled dead + unpooled valid migrates, seeds and builds), no secret or URL in the build log, 6 injection payloads create no file and the code never uses a shell, seed and migrate leave 0 sessions. **But** on a clean clone of `06ae229` the real chain stops at the seed step: `ERR_MODULE_NOT_FOUND src/generated/prisma/client.ts`, exit 1. After `npx prisma generate` the same clone passes migrate, seed and `next build` (exit 0) |
| AC-4 production refused before any step | AC4-01..07, AC3-08 (same file); L-level container run | Negative, decision table | ✅ Pass | Real script, DB inspected afterwards: `production`, `Production`, ` production`, `PRODUCTION\n` and unknown values (`staging`, `prod`, `Preview2`) exit 1, no `_prisma_migrations`, no extension; one or two readable lines, no stack, no URL; production message comes first even with missing variables; no other variable (`APP_ENV`, `CI`, `VERCEL`, `VERCEL_TARGET_ENV`) lifts it; repo-wide scan: only the guarded script, `db:*` shortcuts and the CI e2e job run migrate or seed. **AC3-08: unknown `VERCEL_ENV` is refused** (fail closed, value never echoed). Linux (`node:24`): production, unknown and missing-env paths exit 1 with the same messages |
| AC-5 seed idempotent | AC5-01..09 (`ac5-seed.test.ts`, 8 tests) | Mutation, concurrency | ✅ Pass | `prisma db seed` finds the command in `prisma.config.ts` (not "No seed command"); run twice: rows, hashes and schema fingerprint equal; two seeds at once end in the same state; seeding an unmigrated DB creates nothing; **mutation proof** through the real runner from a scratch copy with a probe table: a blind-insert seed makes run 2 differ, an `ON CONFLICT DO NOTHING` seed does not; a seed that throws exits 1, closes its connection in under 15 s and prints no secret even when the error text contains the URL; no phone numbers, national ids or reference-data names in seed code |
| AC-6 `/api/health` | AC6-01..14 (`ac6-health.test.ts` 15 tests, `e2e/nut-12-ac6-health.spec.ts` 11 tests); developer `health.test.ts`, `health.spec.ts` | Error guessing, fault injection | ✅ Pass | 200 with exactly `{status, db}`; 503 with the fixed body for closed port, unresolvable host, wrong password, nonexistent database and TLS-required-but-not-offered, and **no** sentinel, host, `postgresql://`, `P1001`, `ECONNREFUSED`, `Prisma`, `FATAL` etc. in body, headers or logs (the only log line is `health: database check failed`); hanging DB answered 503 in under 5 s (3 s probe budget) on the route and on the built app; built app: DB dropped then recreated gives 503 then 200 within 2 calls, `pg_terminate_backend` of all sessions (Neon-style idle disconnect) survived, process alive; not prerendered, `no-store`, no cookie, security headers present, no `x-nonce`, HEAD ok, POST/PUT/DELETE/PATCH 405, query string not reflected; 100 sequential calls identical (p50 18 ms, p95 33 ms), 30 parallel all 200; pool never above 5 sessions under 30 concurrent 0.3 s queries; client is a singleton, also across a module reload; creating it never connects (dead DB, no throw) |
| AC-7 seed-data scan | AC7-01..13 (`ac7-seed-scan.test.ts`, 23 tests); developer `seed-scan.test.ts` | Boundary, equivalence | ✅ Pass | Allowed set is exactly `example.test` and `resend.dev` (case-insensitive); look-alikes, trailing punctuation, CRLF, unicode and percent-encoded local parts, several per line all caught; bad address found in `.ts/.json/.csv/.sql/.md` and extensionless files three levels deep; `docs/`, `node_modules`, lock file and `src/` not scanned; report carries file and address only; scan is not vacuous (seed files and every scanned directory examined); negative fixtures live outside scanned directories; `npm test` pattern covers the test |
| AC-8 region and connections | AC8-01..09 (`ac8-config.test.ts`, 10 tests, plus AC6-10, AC8-05, AC8-06 above); developer `nut-12-config.test.ts` | Static analysis | ✅ Pass | `vercel.json` tracked at root, not ignored, exactly `{"regions":["sin1"]}`; every tracked file that names `DATABASE_URL_UNPOOLED` or the bare `DATABASE_URL` (comments excluded) is on an allow-list by role, so a new reader fails the test until classified (table printed in the test output); runtime modules never name the unpooled URL, `prisma.config.ts` and the seed never read the pooled one; runtime packages are exact-pinned production dependencies; no hosted host or Neon-style credential anywhere outside docs; compose file loopback-only, project-named, not port 55460, no trust auth, `docker compose config` valid |

**AC pass count: 7 of 8.**

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| QA acceptance (NUT-12) | `npx vitest run tests/acceptance/nut-12` | 147 | 139 | 0 | 0 (7 `todo`, 1 expected fail = DEF-003) | 120 s |
| QA e2e (NUT-12) | `npm run test:e2e` (new spec) | 11 (of 48) | 11 | 0 | 0 | included below |
| Full regression run 1 | `npm test` | 391 | 383 | 0 | 0 (7 todo, 1 expected fail) | 133.9 s |
| Full regression run 2 | `npm test -- --sequence.shuffle.files` | 391 | 383 | 0 | 0 | 143.1 s |
| Full regression run 3 (machine loaded: lint and tsc started alongside) | `npm test` | 391 | 383 | 0 | 0 | 206.6 s |
| Coverage gate | (inside `npm test`) | `src/lib/**` | 100% lines (21/21) | n/a | n/a | n/a |
| Lint | `npm run lint` (ESLint + Prettier) | | 0 errors | | | green |
| Types | `npx tsc --noEmit` | | 0 errors | | | green |
| Build | `npm run build` | | success; routes `/`, `/_not-found`, `/api/health` (dynamic) | | | green |
| E2E | `npm run test:e2e` (Chromium) | 48 | 48 | 0 | 0 | 38.5 s |
| Dependency audit | `npm audit --audit-level=high` | | 0 vulnerabilities | | | green |

Baseline before QA's tests: 244 passed in 69 s (20 files). QA adds 139 vitest tests in 8 files and 11 e2e tests; one more file (7 `todo`) is dormant until the developer pass. Within-file test order is significant in the integration files (developer's and QA's): `--sequence.shuffle` of **tests** breaks them by design (observation OBS-4); shuffling **files** and parallel runs are stable. The databases created by the suite are all dropped (checked: no `nutrelia_test_*` left on `nutrelia-db` after the runs).

## Regression and review items on QA's list
- **Developer edits to QA's NUT-11 tests, `ac1`, `ac3`, `ac6`: intent kept, nothing weakened.** `ac1` quality-step list gains the shadow-DB step and `db:drift` in the place where the file already said they would arrive; `ac3` AC3-07 changes "no `DATABASE_URL` in the workflow" to "both URLs exist and point at the job's own `localhost:5432` container", which is stricter about the real risk (a hosted URL); QA's `ac2-drift`/`ac8` tests add the "no `neon.tech`, only `GITHUB_TOKEN`" rule on top; `ac6` and `instrumentation.test.ts` only add the two now-required URLs to valid fixtures and key-set assertions. No `it` was removed or skipped.
- **C18, DEF-001 (NUT-11), fix `81b1173` (on master through squash `45bc8c8`): verified, closed.** Developer's edit to `ac4-lint-violations.test.ts` moves the ESLint setup, warm-up and helper into `tests/lint/eslint-probe.ts` and adds a timeout budget; no `it` body or `expect` changed (diff read line by line). Three full `npm test` runs under load were green (table in the DEF-001 file); no `TestTimeoutError` in any run. Jira NUT-73 and GitHub #15 closed.
- **PRF-02 / QLT-01 (reviewers) confirmed by QA as DEF-002 (Sev-2).** Sent to the requesting reviewer; the developer pass is expected to add `postinstall: prisma generate`.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Performance | NFR-01/12 context | `/api/health` 100 sequential calls local | p50 18 ms, p95 33 ms, max 43 ms; hanging DB answered in under 5 s (3 s budget); `migrate deploy` + seed on a fresh DB a few seconds; full real chain incl. `next build` about 26 s second run (no pending migration) |
| Security smoke | NFR-03/04/20 | Sentinel secrets in every failure path (health, seed, build log, env errors), 6 command-injection payloads, no shell in spawn, repo-wide grep for hosted hosts, CI secret scan of the workflow, `npm audit` | No leak of password, URL or driver error text; one observation: Prisma itself prints the database name and `host:port` of the unpooled URL in the build log (OBS-3); harness gap DEF-003 (Sev-4); guard hole SEC-01 raised by reviewer-security stays open (below) |
| Data safety | NFR-04, D-005 | Seed scan, no PII patterns in seed, no reference data | Pass |
| Linux behaviour | | `node:24` container, repo mounted read-only: production, unknown and missing-env paths of `scripts/vercel-build.ts` | exit 1 with the expected messages on Linux |
| Accessibility | NFR-02 | Not applicable: machine-facing route, no UI | n/a |

## Exploratory Testing
- **EXP-1 "Break the build chain" (about 40 min, executed through the tests above plus manual runs):** clean clone (found DEF-002), second run on a migrated DB (no pending migrations, seed idempotent, build passes once generated), dead pooled URL, dead unpooled URL, injection payloads, missing and whitespace variables, unknown `VERCEL_ENV` values including look-alike Unicode. One defect, one observation (OBS-3). Not done: kill during a long migration (AC3-12, `pg_sleep` migration), left for the next story that adds a real migration.
- **EXP-2 "Break the health route" (about 30 min):** server-side session kill, database dropped and recreated under a running server, hanging TCP peer, wrong password, 100 sequential and 30 parallel calls, HEAD and other methods, query string with markup. No defect.
- **EXP-3 "Developer experience":** the README sequence (compose, URLs, `npm ci`, migrate, seed, `vercel-build`) worked on the clean clone once the client was generated; the missing step is exactly DEF-002. A full fresh-clone timing was not taken.
- **Probe of the harness:** found DEF-003 (`?host=` override).

## Pending re-verification after the developer pass (architecture v1.0.4)
Written as `it.todo` in `tests/acceptance/nut-12/architecture-v104.test.ts`; each group **runs for real automatically** once its feature exists (the file checks for the route, the guard rows and `postinstall`), so re-verification needs no further edit. Their logic is not yet proven against the real implementation (risk: a first-run adjustment may be needed).
| Ref | Condition | Becomes active when |
|-----|-----------|---------------------|
| PRF-01 | `GET /api/live`: 200, body exactly `{"status":"ok"}`, `no-store`, no cookie, never imports the db or health module, 200 with unreachable DB variables; e2e case "live stays 200 while `/api/health` is 503" still to be added by QA with the route | `src/app/api/live/route.ts` exists |
| SEC-01 | Real script refuses `VERCEL=1` with `VERCEL_ENV` unset, empty or blank, and `VERCEL_TARGET_ENV=production` (any case) or any value other than preview/development, before any step and with the DB untouched; unset, empty, `preview`, `development` have no effect | `scripts/vercel-build.ts` mentions `VERCEL_TARGET_ENV` |
| PRF-02 | `postinstall` is `prisma generate`; CI `quality` has no explicit generate step; no `--ignore-scripts`; clean-clone re-run of DEF-002's steps reaches `next build` | `package.json` has `postinstall` |
| SEC-01 today | Observed on `06ae229`: `VERCEL=1` with empty `VERCEL_ENV` runs the chain (no guard row yet): consistent with reviewer-security's finding, no separate defect raised | n/a |

## Defects
| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-002 ([NUT-74](https://sankumar76.atlassian.net/browse/NUT-74), [#26](https://github.com/sankumar76/Nutrelia-App/issues/26)) | `vercel-build` fails on a clean checkout (Prisma client never generated) | Sev-2 Major | New | AC-3 |
| DEF-003 ([NUT-75](https://sankumar76.atlassian.net/browse/NUT-75), [#27](https://github.com/sankumar76/Nutrelia-App/issues/27)) | Harness local-host check bypassable with a `host` query parameter | Sev-4 Minor | New | X-01 |
| DEF-001 (NUT-73, #15, NUT-11) | `guards.test.ts` timeout on a loaded machine | Sev-3 | **Closed (verified)** | NUT-11 AC-1 |

Open by severity: Sev-1 0, Sev-2 1, Sev-3 0, Sev-4 1.

## Observations (no defect raised)
- **OBS-1 (AC4-08)** `prisma db seed` and `prisma migrate deploy` run by hand are outside the `vercel-build` guard; architecture v1.0.4 rule 4 already schedules a seed environment guard for STORY-02.02.
- **OBS-2 (AC6-16)** swapping the two Neon URLs would not be detected (the schema accepts any valid URL in either variable). Optional cheap check: the unpooled host must not contain `-pooler`.
- **OBS-3 (AC3-10)** with a failing connection Prisma prints `Datasource "db": PostgreSQL database "<name>", schema "public" at "<host>:<port>"` and `P1001 Can't reach database server at <host>:<port>` in the Vercel build log. No password, but the Neon endpoint host will be visible to anyone with project access.
- **OBS-4** integration test files rely on in-file test order (state shared by sequential `it`s); `--sequence.shuffle` of tests fails, file shuffle passes.
- **OBS-5** `next build` prints a Turbopack warning for `src/instrumentation.ts` (`process.exit` in the Edge runtime analysis). From NUT-11, not a NUT-12 change; the build succeeds.
- **OBS-6 (AC2-06)** nothing in `migrate deploy` detects an edited merged migration; QA added a SHA-256 pin of migration 0001 as a tripwire. Later migrations need their own pins, or an architect decision on a generic check.
- Not reproducible on this machine (Docker Desktop, no Neon, no Vercel): H-01..H-09 (section 12 of the design) remain **not run**, to be done by Santhosh on the hosted preview after H1/H2; they do not block the story gate.

## Deviations from the design
- **AC2-03 (CI red run on a throwaway branch)** not run: the brief limits pushes to the feature branch. Covered by the local run of the exact script (exit 2, not 1), the workflow-wiring assertions and the green CI step. Recommend running it once the developer pass is merged, if Santhosh wants the red-run URL.
- **AC1-13/14, AC3-12, AC3-07, AC8-10 (PgBouncer):** timing recorded informally, README followed once on the clean clone, interrupt test and pooler simulation not run (no real migration yet to interrupt; no PgBouncer image).
- Tests that need a stopped database use a QA-owned database that is dropped and recreated, never the shared container being stopped, so other agents' runs were not disturbed.

## Residual Risks / Notes
- **Re-verification needed after the developer pass:** DEF-002, PRF-01, SEC-01, plus the whole suite again (the `ci.yml` and `package.json` changes touch QA's NUT-11 tests `ac1` and the NUT-12 config tests; QA will confirm they still hold their intent and update only mechanical expectations).
- First real Vercel build is still unproven (H1/H2); DEF-002 is exactly the kind of failure that only a clean install shows, so CI proof after the fix (quality job without the explicit generate step) is the right gate.
- New file `tests/acceptance/nut-12/helpers.ts` creates scratch folders under `.claude/tmp` (git-ignored); the housekeeper can empty them.

---

# Round 2 (re-verification after the developer fix pass)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Date | 2026-12-05 |
| Code under test | `7f5f71b` (developer fix pass plus round-2 reviews). No file under `src/`, `scripts/`, `prisma/`, `.github/`, `package.json`, `vercel.json` or `docker-compose.yml` changed after it (checked with `git diff 7f5f71b HEAD`); later commits are docs, QA tests and the master merge (`78691ce`). Test head: `b1dfc37` (adds the e2e spec only). |
| Environment | Windows 11, Git Bash, Node 24.19.0, `nutrelia-db` (Postgres 17, `127.0.0.1:55432`); production build of the head (`npm run build`) served by Playwright's web server. No hosted DB, no Vercel. `accucut-demo-db` untouched. |
| **Recommendation** | **ACCEPT**: 8 of 8 ACs pass, full regression green, no open defect of any severity. |

## Regression (run one at a time on the head, logs in `.claude/tmp/r2-*.log`)
| Suite | Command | Result | Counts | Exit |
|-------|---------|--------|--------|------|
| New e2e spec alone | `CI=1 npx playwright test e2e/nut-12-ac6-health.spec.ts` | Pass | 14 of 14 (incl. LIVE-01..03, AC6-09), 53.4 s | 0 |
| Unit and integration, all | `npm test` (Vitest with coverage) | Pass | 31 files, **517 of 517** passed, 0 failed, 0 skipped, 0 todo, 0 expected-fail; 154.6 s; `src/lib/**` coverage 100 % (22/22 statements, 6/6 branches, 9/9 functions, 21/21 lines) | 0 |
| NUT-12 subset (JSON report) | `npx vitest run tests/acceptance/nut-12 tests/integration tests/config` | Pass | 280 of 280 | 0 |
| Lint | `npm run lint` (ESLint + Prettier) | Pass | 0 errors, Prettier clean | 0 |
| Types | `npx tsc --noEmit` | Pass | 0 errors | 0 |
| Build | `npm run build` (`prisma generate && next build`) | Pass | routes `/`, `/_not-found`, `/api/health`, `/api/live` (all dynamic); only the known OBS-5 Turbopack warning | 0 |
| End-to-end, all | `CI=1 npm run test:e2e` (Chromium) | Pass | **52 of 52**, 0 failed, 0 flaky, 1.8 min | 0 |
| Dependency audit | `npm audit --audit-level=high` | Pass | 0 vulnerabilities | 0 |
| Clean-clone chain | fresh clone of `7f5f71b`, `npm ci`, `npm run vercel-build` twice (earlier round-2 run, code unchanged since) | Pass | exit 0 both; migration applied, `pg_trgm` present | 0 |

Change since round 1: 391 to 517 vitest tests (the developer's round-1 tests, QA's 73 round-2 re-verification tests, and the 7 formerly `todo` v1.0.4 rows, which now run for real); e2e 48 to 52. The `it.fails` pin for DEF-003 was turned into a normal passing test by the developer (B3) and still passes (`x-harness-safety.test.ts` 17 of 17). CI run 47493949402 on `78691ce` = success (2 m 48 s).

## Per-AC re-verification
| AC | Round 1 | Round 2 | Evidence on the head |
|----|---------|---------|----------------------|
| AC-1 migration 0001, `pg_trgm`, second run changes nothing | Pass | **Pass** | `ac1-migrations.test.ts` 13/13, developer `migrations.test.ts` 7/7 in the green `npm test`; B10 (no "exactly one migration" assertions) did not weaken them: schema fingerprint still changes when a further migration is applied |
| AC-2 drift 0, negative fails (exit 2) | Pass | **Pass** | `ac2-drift.test.ts` 12/12, `drift.test.ts` 3/3; CI step "Migration drift check" green in run 47493949402; `ci.yml` assertions (no `continue-on-error`, drift step after `tsc`) still pass after the A2 edits |
| AC-3 order migrate, seed, build over the unpooled URL | **Fail (DEF-002)** | **Pass** | Clean clone of `7f5f71b`: `npm ci` runs `postinstall: prisma generate`, `vercel-build` exit 0 twice. `ac3-ac4-vercel-build.test.ts` 47/47; `architecture-v104.test.ts` PRF-02 rows active and green (`postinstall` is `prisma generate`, CI `quality` has no explicit generate step, no `--ignore-scripts`); CI e2e job now runs `vercel-build` and is green |
| AC-4 production refused before any step | Pass | **Pass** | Same file 47/47 incl. AC3-08; SEC-01 rows verified in `round2-reverify.test.ts` 73/73: `VERCEL=1` with `VERCEL_ENV` unset, empty or blank refused; `VERCEL_TARGET_ENV=production` in any case and any value other than empty, `preview`, `development` refused; zero steps run and DB untouched; unset, empty, `preview`, `development` have no effect |
| AC-5 seed idempotent | Pass | **Pass** | `ac5-seed.test.ts` 8/8, `seed.test.ts` 5/5; mutation proof (blind insert fails, `ON CONFLICT DO NOTHING` passes) unchanged; B7 constants did not change behaviour |
| AC-6 `/api/health` | Pass | **Pass** | `ac6-health.test.ts` 15/15, `health.test.ts` 6/6, `e2e/nut-12-ac6-health.spec.ts` 14/14. B6 (503 log carries error class only) and B11 (pool timeouts) hold: fixed 503 body, no secret/host/URL in body, headers or log, hanging DB answered within the 3 s budget on the built app, DB dropped and recreated gives 503 then 200, server-side session kill survived. AC6-14: p50 34 ms, p95 66 ms, max 1.66 s (first call of the parallel burst, machine loaded by the build) |
| AC-6 addition, PRF-01 `GET /api/live` (architecture v1.0.4) | todo | **Pass** | `architecture-v104.test.ts` 15/15: 200 `{"status":"ok"}`, `no-store`, never imports db/health/Prisma, 200 with unreachable DB variables. E2E on the built app: LIVE-01 HEAD empty body, POST/PUT/DELETE/PATCH 405, query string not reflected; LIVE-02 not in `prerender-manifest.json`, no `live.body`, `no-store`, `nosniff`, `Referrer-Policy`, no `x-nonce`; LIVE-03 30 parallel calls 200 and identical body; AC6-09 case: `/api/live` stays 200 while the QA-owned DB is dropped and `/api/health` answers 503 |
| AC-7 seed-data scan | Pass | **Pass** | `ac7-seed-scan.test.ts` 23/23, developer `seed-scan.test.ts` in `npm test` |
| AC-8 region and connections | Pass | **Pass** | `ac8-config.test.ts` 10/10, `nut-12-config.test.ts` 26/26 (B5 raw-SQL rule, B4 digest pin, allow-list of `DATABASE_URL*` readers still enforced; `vercel.json` `{"regions":["sin1"]}`) |

**AC pass count: 8 of 8.**

## Defects (round 2)
| ID | Title | Severity | Round-2 status | Evidence |
|----|-------|----------|----------------|----------|
| DEF-002 ([NUT-74](https://sankumar76.atlassian.net/browse/NUT-74), [#26](https://github.com/sankumar76/Nutrelia-App/issues/26)) | `vercel-build` fails on a clean checkout | Sev-2 | **Verified fixed, closed** | Clean clone of `7f5f71b`, `npm ci` then `vercel-build` twice exit 0; CI quality job without the explicit generate step green |
| DEF-003 ([NUT-75](https://sankumar76.atlassian.net/browse/NUT-75), [#27](https://github.com/sankumar76/Nutrelia-App/issues/27)) | Harness host check bypassable with `?host=` | Sev-4 | **Verified fixed, closed** | `x-harness-safety.test.ts` 17/17 incl. the former `it.fails` case now a plain passing test; 73/73 in `round2-reverify.test.ts` |
| SEC-01 (reviewer-security, no defect id) | `VERCEL_ENV` unset/empty and `VERCEL_TARGET_ENV` not guarded | Minor (rule) | **Verified fixed** | See AC-4 row |

New defects in round 2: **none** (Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0). Open defects: 0.

## Non-functional and exploratory (round 2)
- **Security smoke:** `/api/live` reflects nothing from the query string, sets no cookie, exposes no nonce header, and carries no host or driver text; SEC-01 guard cases refuse before any step with the database untouched; `npm audit` 0 high or critical. No finding.
- **Performance:** see AC-6 row; `/api/live` has no DB access by test, so it cannot hang on a cold Neon.
- **Accessibility:** not applicable (machine-facing routes).
- **Exploratory session EXP-4 (about 15 min, charter "break the new guard rows and the liveness route"):** `VERCEL_ENV` with zero-width and full-width look-alikes, blank and whitespace, `VERCEL_TARGET_ENV=PRODUCTION`, HEAD and verb mix, markup in the query string, 30 parallel calls, live during a DB drop. No defect.

## Observations carried forward (unchanged, no defect)
OBS-1, OBS-2, OBS-3, OBS-4, OBS-5 (Turbopack warning still printed by `next build`, from NUT-11) and OBS-6 stand as in round 1. H-01..H-09 (hosted preview, PgBouncer, real Neon and Vercel behaviour) remain not run on this machine; they are Santhosh's checks after H1/H2 and do not block the story gate. Deviation unchanged: AC2-03 (red CI run on a throwaway branch) not run.

## Housekeeping notes
- The scratch clone `.claude/tmp/qa-r2-clone` (about 1 GB, git-ignored) still exists; QA's delete was refused by the permission system. Housekeeper or Santhosh removes it.
- Uncommitted files belonging to the user (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`) were not touched.
