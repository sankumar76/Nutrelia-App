# NUT-12 (STORY-01.02) — Consolidated review and QA findings, round 1

Code reviewed: `06ae229` (QA tests added in `e978236`). PR #24. Sources: [standards](standards.md),
[quality](quality.md), [performance](performance.md), [security](security.md),
[QA report](../../07-qa/NUT-12-test-report.md). Rulings: architecture v1.0.4 (`af15b26`,
branch `docs/NUT-1-status-sprint-01-b`; Jira NUT-12 comment 13977).

| Area | Verdict | Blocker | Critical | Major | Minor | Info |
|------|---------|---------|----------|-------|-------|------|
| Standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 10 | 7 |
| Quality | REQUEST CHANGES | 1 | 0 | 1 | 2 | 4 |
| Performance | REQUEST CHANGES | 0 | 0 | 2 | 2 | 3 |
| Security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 5 | 3 |
| QA | REJECT (7/8 ACs; AC-3 fails) | — | — | — | — | — |

Defects: DEF-002 Sev-2 (= QLT-01 = PRF-02; Jira NUT-74, GitHub #26), DEF-003 Sev-4 (= SEC-03; NUT-75, #27).
NUT-11 condition C18 closed by QA (NUT-73 Done, #15 closed).

## A. Must fix (blocking the story gate)

| # | ID(s) | Sev | Location | Fix |
|---|-------|-----|----------|-----|
| A1 | QLT-01 = PRF-02 = DEF-002 | Blocker / Sev-2 | `package.json`, `scripts/vercel-build.ts:44-48` | Add `"postinstall": "prisma generate"` (architecture v1.0.4 item 3). `BUILD_STEPS` stays migrate → seed → build. QA's clean-clone check must pass. |
| A2 | QLT-02 | Major | `.github/workflows/ci.yml` | Prove A1 in CI from a clean tree: remove the explicit `npx prisma generate` step from the quality job (v1.0.4 item 4; never `--ignore-scripts`), and have the e2e job run `npm run vercel-build` in place of its separate build / migrate / seed steps (closes the CI part of #25). |
| A3 | PRF-01 | Major | new `src/app/api/live/route.ts`; `src/app/api/health/route.ts`; `README.md` | v1.0.4 items 1–2: DB-free `GET /api/live` → 200 `{ "status": "ok" }`, `Cache-Control: no-store`, `force-dynamic`, no import of `@/server/db`, `@/server/health` or the Prisma client; unit test proves no DB call. `/api/health` behaviour unchanged; comment and README say it is a deep check that is never monitored or scheduled. |
| A4 | SEC-01 | Minor (architecture rule, §9.2 rule 1) | `scripts/vercel-build.ts:18-28` | v1.0.4 item 5: refuse when `VERCEL=1` and `VERCEL_ENV` unset/empty; `VERCEL_TARGET_ENV=production` refused with the AC-4 message; any `VERCEL_TARGET_ENV` other than empty, `preview`, `development` refused. One unit test per case showing zero executor calls. Turn QA's `it.todo` rows in `tests/acceptance/nut-12/architecture-v104.test.ts` on. |

## B. Fix in the same pass (Minor; cheap)

| # | ID(s) | Location | Fix |
|---|-------|----------|-----|
| B1 | QLT-03 = STD-03 | `scripts/vercel-build.ts:85-99` | `spawnStep` names the missing binary/entry and exits non-zero with a message; resolve tool entry points via package `bin` rather than hard-coded internal paths. |
| B2 | QLT-04 | `tests/acceptance/nut-11/ac3-e2e-job.test.ts:50-57` | Restore AC3-07's breadth: any `DATABASE_URL*` set at workflow, job or step level must point at `localhost`/`127.0.0.1`. |
| B3 | SEC-03 = DEF-003 | `tests/integration/setup.ts:25-37` | Check the host the driver actually resolves (parse with `pg-connection-string`, honour `?host=`); flip QA's `it.fails` pin to a passing test. |
| B4 | SEC-04 | `docker-compose.yml:7`, `ci.yml:42`, `:84` | Pin `postgres:17` by digest (same digest in both). |
| B5 | SEC-05 | `tests/config/nut-12-config.test.ts` | Static test also forbids `Prisma.raw` / `$queryRawUnsafe` / `$executeRawUnsafe` outside the test helper. |
| B6 | STD-01 | `src/server/health.ts` | 503 log line adds the error class/code only (never message, host or URL). |
| B7 | STD-02 | `prisma/seed/index.ts` | Named constants for the seed pool settings. |
| B8 | STD-04 | `ci.yml` | `PGPASSWORD` on the one step that needs it, not workflow-wide. |
| B9 | STD-06, STD-07 | tests | Validate parsed JSON/YAML before use instead of `as`; move copied helpers into one shared test helper. |
| B10 | STD-08 | developer's NUT-12 tests | No "exactly one migration / no tables" assertions; assert on the migrations and objects that must exist (QA already did this in its own suite). |
| B11 | PRF-03 | `src/server/db.ts` | Pool `statement_timeout` / `query_timeout` and `connectionTimeoutMillis` (documented values; keep the 3 s health probe bound). |
| B12 | STD-10 | `.prettierignore` | Stop excluding `scripts/` (file already passes) — closes that part of #25. |
| B13 | QLT-06, PRF-05 | tests, `README.md` | Test: health with invalid env returns 503 with fixed body. README: note `connect_timeout=15` for slow Neon resume. |

## C. Accepted / deferred (no code change in this story)

| ID(s) | Decision | Owner |
|-------|----------|-------|
| SEC-02 | Seed environment guard ships with STORY-02.02 (architecture §9.2 rule 4); scrum-master quotes it in that story's Dev Context. | scrum-master, developer (S2) |
| PRF-04 | Seed batching / hash short-circuit when reference data arrives (S5). | developer (S5) |
| STD-05 | Raw `SELECT 1` in the health probe: propose master records the exception to coding-standards §10 at the story gate. | master |
| STD-09, QLT-07 | Architecture §10 tree (test paths, `src/server/health.ts`) and §5.3 wording. | solution-architect |
| PRD NFR-08 measurement wording (monitor now on `/api/live`) | Restate measurement column; no target change. | product-manager |
| OQ-ARCH-12 | Monitor through Vercel Authentication bypass; needed by H6b (13 Jan). | Santhosh / architect |
| SEC-06, SEC-07, SEC-08, PRF-06, PRF-07, QLT-05, QLT-08, other Info | No change in this story. | — |

## Re-review plan
After the developer pass: reviewer-quality and reviewer-performance (requested changes) re-review A1–A3 and their items;
reviewer-security delta pass on A4, B3–B5; reviewer-standards delta on B1, B6–B12; QA re-verifies AC-3 with a
clean-clone `vercel-build`, turns on the v1.0.4 rows (`/api/live`, guard cases), and runs full regression.

---

# Round 2 summary (orchestrator, 2026-12-05)

Code head `7f5f71b` (no production code change since); test head `b1dfc37`; final head `017b956`; CI run 47534952561 green.

| Area | Round 2 verdict | Open B / C / M | Open Minor / Info | Report |
|------|-----------------|----------------|-------------------|--------|
| Standards | APPROVE WITH COMMENTS | 0 / 0 / 0 | 5 / 5 | `standards.md` (Round 2) |
| Quality | APPROVE WITH COMMENTS | 0 / 0 / 0 | 1 (QLT-09) / 2 (QLT-10, QLT-11) | `quality.md` (Round 2) |
| Performance | APPROVE WITH COMMENTS | 0 / 0 / 0 | see report | `performance.md` (Round 2); B11 / PRF-03 partial rebuttal accepted |
| Security | APPROVE WITH COMMENTS | 0 / 0 / 0 | 2 / 6 | `security.md` (Round 2) |
| QA | ACCEPT, 8 of 8 ACs | DEF-002 (Sev-2) and DEF-003 (Sev-4) verified fixed and closed; 0 new | — | `docs/07-qa/NUT-12-test-report.md` (Round 2) |

Regression on the head: unit 517/517, lint 0, tsc 0, build 0, e2e 52/52, npm audit (high) 0.

**Items for the story gate (master):** STD-05 coding-standards §10 exception for the raw `SELECT 1` health probe (section C).
Section C deferrals with owners: SEC-02 → S2, PRF-04 → S5, STD-09/QLT-07 → architect, NFR-08 wording → PM, OQ-ARCH-12 → H6b.
QA did not run hosted-preview checks H-01..H-09 (they need Santhosh's Neon/Vercel set-up) or AC2-03 (a deliberately red CI run on a throwaway branch).
