# Sprint 2 regression (NUT-1, package NUT-148, QA Part B evidence)

| Field | Value |
|-------|-------|
| Scope | The Sprint 2 increment as integrated on `master`: NUT-97, NUT-98, NUT-107 (with sub-task NUT-108), NUT-114, NUT-115, NUT-149, NUT-211, NUT-214, plus the fixes NUT-223, NUT-224 and NUT-225. **NUT-116 is not merged and is not part of the increment.** |
| Commit under test | `23556ab70fbf839efacd75f54fe324f8a15a9438` (`master`, PR #150, NUT-224). Tree `e9b904abe98e5e4dd7fd560d4cdbdf5bb8d58c6b`. Master push run 51166787858 on the same commit: green in all 11 jobs |
| Run by / date | qa-engineer, 2026-12-22 (local chain 16:11 to 18:21) |
| Environment | Fresh detached worktree `wt-qa-s2reg` of `23556ab` (clean at start, 0 changed files), `npm ci`, Windows 11, Node 24, local Postgres 17 container (private database `nutrelia_e2e_s2reg`, re-created per engine), port 3340, `APP_ENV=ci`. One `locked3.sh` hold (tag `s2reg`, 16:11:04 to 18:21:10). Logs: `.claude/tmp/s2reg-chain.log`, `s2reg-{chromium,firefox,webkit}.json` (git-ignored) |
| Result | **PARTIAL, not yet a verdict.** lint, type-check, unit and build are green, Firefox is green with 0 failures, and CI on the same commit is green in all 11 jobs. **Four local e2e cases failed (2 Chromium, 2 WebKit). Their quiet re-runs (section 4) have not run: the command that starts the first re-run was refused by the permission system and is waiting for the user.** No defect is filed yet, because none of the four has failed twice |

## 1. CI on `23556ab`: master push run 51166787858 (three engines)

Source: `gh run view 51166787858`, read 2026-12-22. Created 20:51:40Z, finished 21:01:50Z, event `push`, head `23556ab`.

| Job | Result |
|-----|--------|
| `quality` (lint, `tsc`, unit and acceptance with coverage, build, audit) | success (20:51:47Z to 20:55:02Z) |
| `security` (Gitleaks) | success |
| `e2e (chromium 1/2)`, `e2e (chromium 2/2)` | success, success |
| `e2e (firefox 1/4)` to `(firefox 4/4)` | success x 4 |
| `e2e (webkit 1/3)` to `(webkit 3/3)` | success x 3 |

11 of 11 jobs succeeded. This is the CI-representative run (D-024 (6)). The local run below is the independent second source and the Firefox and WebKit evidence that D-022 (1) and D-055 (3) require locally.

## 2. Local run at `23556ab`

All commands ran inside one `locked3.sh` hold, in this order, `--retries=0` for e2e (Playwright JSON checked: `config.workers` 2, `retries` 0 on every project, 78 spec files per engine, 1,470 planned tests per engine, no test with `retry > 0`, `errors: []`).

| Step | Command | Result |
|------|---------|--------|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` (ESLint, Prettier check) | exit 0, "All matched files use Prettier code style" |
| Type check | `npx tsc --noEmit` | exit 0 |
| Unit, integration, acceptance | `npm test -- --maxWorkers=2` (coverage gate on) | **202 of 202 files, 6,025 passed, 1 todo (6,026), 0 failed**, 752 s. Coverage: statements 98.46 %, branches 94.08 %, functions 100 %, lines 99.27 % |
| Build | `npm run build` | exit 0 (the existing Turbopack warning about `process.exit` in `src/instrumentation.ts` line 20 is by design, AC-6 fail fast) |
| e2e Chromium | `E2E_ALL_BROWSERS=true E2E_BROWSER=chromium npx playwright test --retries=0 --workers=2` | 1,470 tests: **1,457 passed, 2 failed, 11 skipped**, 21.9 min |
| e2e Firefox | same, `firefox` | 1,470 tests: **1,246 passed, 0 failed, 224 skipped**, 42.7 min |
| e2e WebKit | same, `webkit` | 1,470 tests: **1,213 passed, 2 failed, 255 skipped**, 47.5 min |

Comparison with the last full local run (NUT-225 report, head `61b6073`): Chromium 1,459 passed (here 1,457 plus the 2 below, so the same 1,459 once those are accounted for), Firefox 1,246 passed (there 1,238 plus 8 load timeouts that passed alone), WebKit 1,215 passed (here 1,213 plus the 2 below). The same 78 files and 1,470 tests per engine.

"Passed" counts expected results. The `test.fail` waivers that are still in force and pass by failing as designed: Chromium 4 files (DEF-016 nut-13-qa-gate, DEF-005 nut-14-qa-toast, DEF-012 nut-15-qa-no-sideways-scroll, DEF-011 nut-15-qa-routes), Firefox 2 (DEF-005, DEF-012), WebKit 2 (DEF-005, DEF-012).

Skips are by design: 10 timing checks that need `E2E_PERF=true` on every engine, request-level checks that run on one engine only (67 + 28 + 13 on Firefox and WebKit), build facts (7), and on WebKit 18 cases because WebKit does not Tab to links unless a system setting is on. A skipped case counts as not verified for that engine.

## 3. The four local failures (not yet classified as defects)

| # | Engine | Test | What happened | Working classification |
|---|--------|------|---------------|------------------------|
| 1 | Chromium | `e2e/nut-17-qa-variant.spec.ts` AC9-09, "a server with a **missing** signing key exits with code 1 and names the variable" | The variant `next start` died with `EADDRINUSE :::3340`, so its output did not name `BETTER_AUTH_SECRET` | **Environment, caused by QA.** QA set `E2E_PORT=3340` for this run and this spec hard-codes `BASE_PORT = 3340` (plus `parallelIndex`) for its variant servers, so it collided with the main server. The "too short" case at the other port passed. CI uses 3100 and passes. Not a product defect |
| 2 | Chromium | same spec, the **empty** signing key case | same `EADDRINUSE :::3340` | same |
| 3 | WebKit | `e2e/nut-18-qa-shell.spec.ts:231` "axe, light, 1440 px: default, empty errors, wrong credentials, password shown" | Test timeout of 30,000 ms exceeded (32.7 s) under 2 workers | **Expected: DEF-023 family** (load timeouts at 30 s in Firefox and WebKit with two workers, Sev-4 test, Jira NUT-96, GitHub #75). The test plan (section 10) requires a quiet re-run before it is classified |
| 4 | WebKit | same, "axe, dark, 1440 px" | Test timeout of 30,000 ms exceeded (32.7 s) | same |

Observation for the developer (not a defect): the fixed base port 3340 in `nut-17-qa-variant.spec.ts` can collide with a developer's `E2E_PORT`. It is harmless at the default 3100.

## 4. Re-runs still to do (pending, held for the user's decision)

Each is one short `locked3.sh` hold, one at a time, memory checked first, servers and browsers stopped afterwards:

| Re-run | Command | Closes |
|--------|---------|--------|
| (a) | `E2E_ALL_BROWSERS=true E2E_BROWSER=chromium E2E_PORT=3345 npx playwright test e2e/nut-17-qa-variant.spec.ts --retries=0 --workers=2` (private database, port 3345) | failures 1 and 2: expected to pass; if not, a defect |
| (b) | `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit E2E_PORT=3346 npx playwright test e2e/nut-18-qa-shell.spec.ts --retries=0 --workers=1` | failures 3 and 4: expected to pass alone; if they fail again, a defect linked to DEF-023 / #75 |
| (c) | NUT-115 exploratory session EXP-1..6 (`.claude/tmp/s2reg-exp/`), see the NUT-115 test report | C86 |

Status on 2026-12-22 18:30: the command that would have started (a) was refused by the permission system, so none of (a), (b), (c) has run. No verdict is given on the four failures until they have.

## 5. Preview commit SHA (C69)

What CI and GitHub publish for `23556ab` (read-only, `gh api`, 2026-12-22):

| Source | Result |
|--------|--------|
| `commits/23556ab/status` (commit statuses) | state `pending`, 0 statuses |
| `commits/23556ab/check-suites`, app `vercel` | suite 138245449550, status `queued`, conclusion null, **0 check runs** |
| `deployments?sha=23556ab` and the repository's `deployments` list | none |
| Fork `sanprojects76/Nutrelia-App` (the repository Santhosh's Vercel project builds from, D-016), default branch tip | `fa4ef99af43892f3314529a599cb76c98b3a660d` (the Sprint 1 sync). No deployments are readable through the API |

**Result: no preview commit SHA can be recorded for `23556ab`.** CI publishes no Vercel preview check or deployment for it, and the fork has not been synced to it: the fork's tip is still `fa4ef99`. The hosted preview is behind Vercel Authentication and has no agent access (test plan section 1), and agents never deploy. The SHA for C69 is therefore Santhosh's to record when he syncs the fork: the Vercel deployment's commit must equal `23556ab` (or the final merged `master` commit at that time) before the AC-8 iPhone and Android steps. Until then the package must say "preview not yet synced; build to try is `master` at `23556ab`" (as Sprint 1 did with `e3c4df7` and `fa4ef99`).

## 6. Open defects by severity (Jira, not Done, read 2026-12-22)

| Sev | ID | Title (short) | Type | Jira | Condition |
|-----|----|---------------|------|------|-----------|
| Sev-1 | none | | | | |
| Sev-2 | none | | | | |
| Sev-3 | DEF-005 | Toast timer not paused by keyboard focus | Product | NUT-77 | Deferred, C29 |
| Sev-3 | DEF-011 | Bad-date 404 page empty in the server HTML | Product | NUT-84 | Deferred, C36, blocks G8 |
| Sev-3 | DEF-016 | Closed `/dev/outbox` answers 200 to an RSC request | Product | NUT-87 | Deferred, C40 |
| Sev-4 | DEF-012 | Long unbroken text widens the page | Product (latent) | NUT-85 | Deferred, C37, blocks G8 |
| Sev-4 | DEF-018 | G-02 console check fails on a Firefox script warning | Test | NUT-91 | not seen in this run |
| Sev-4 | DEF-020 | NUT-14 theme-switch spec toggles the class before hydration | Test | NUT-93 | fix on `master`, not closed in Jira |
| Sev-4 | DEF-023 | 30 s load timeouts under two workers | Test | NUT-96 | **the two WebKit failures above are in this family, pending re-run (b)** |
| Sev-4 | DEF-039 | nut-12 AC3-04 build-script test exceeds 60 s under load | Test | NUT-218 | did not recur: unit run green |

Housekeeping, not QA's to change here: the defect files `DEF-030`, `DEF-031` and `DEF-032` still say "New", but their Jira items are not in the open list, and `DEF-020` is open in Jira although its fix is on `master`.

Defects closed earlier whose specs run in this full run with no failure on any engine: DEF-025, DEF-026 (Sprint 1 carry), DEF-034, DEF-035, DEF-036, DEF-037, DEF-038, DEF-041, DEF-043 and DEF-044. The specs changed by NUT-224 and NUT-225 show no failure on Firefox, and none on Chromium or WebKit apart from the four cases in section 3.

## 7. Still not verified by automation (owner actions, unchanged)

- **C69 / AC-8**: real iPhone, portrait and landscape, plus the Android-tablet keyboard step (Santhosh, NUT-115 report script). Never a pass from automation.
- **NUT-98**: any check that needs a hosted preview.
- **C23 hosted checks H-02..H-08**, owner checklist lines, and the Safari Date of birth ring (D-036).
- **C86 exploratory charters EXP-1..6**: not yet run, see the NUT-115 report.

## 8. Recommendation

**Do not call this regression complete yet.** The evidence supports ACCEPT for the code (lint, type-check, 6,025 unit tests, build, Firefox 0 failures, CI 11 of 11 on the same commit), but two things must close first: re-runs (a) and (b) for the four local failures, and the C86 session. Everything that was run and passed is recorded above. If (a) and (b) pass, the regression is green on `23556ab` with no Sev-1 or Sev-2 open.
