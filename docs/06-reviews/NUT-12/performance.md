# Review Report — NUT-12 (STORY-01.02) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-12-prisma-neon-vercel-build` (PR #24) |
| Commit reviewed | 06ae229 |
| Date | 2026-12-04 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The runtime database path is sound for the stated scale: one lazy `PrismaPg` pool per process (max 5, 5 s connect timeout, 30 s idle), pooled URL at runtime, unpooled for migrate and seed, region `sin1`, and a health probe that is hard-bounded at 3 s and cannot leak a timer or an unhandled rejection. Two Major findings stop the story. (1) `GET /api/health` queries Neon on every call, and the architecture's own uptime monitor (3 to 5 min) would turn it into the keep-warm pinger that §9.4 forbids, burning about 182 CU-h against a 100 CU-h free allowance and suspending the database. (2) `vercel-build` never runs `prisma generate`, while `src/generated` is gitignored, so the seed and `next build` cannot load the client on a clean Vercel checkout. CI cost added by the Postgres service is small and measured (about +25 s on `quality`, +15 s on `e2e`).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff and source read | `git diff --stat origin/master...06ae229`; read `db.ts`, `health.ts`, `route.ts`, `vercel-build.ts`, `prisma.config.ts`, seed, CI, integration harness | 40 files, 2,053 additions; no `src/lib` code changed |
| Adapter behaviour | read `node_modules/@prisma/adapter-pg/dist/index.mjs` (v7.10.1, pg 8.23.1) | Pool built from the config object as given; adapter registers an idle-client `error` listener (an idle socket drop cannot crash the process) |
| CI timings | `gh run view 47364092538 --json jobs` and baseline runs 47350754497, 47352403989 (read-only) | See PRF-06 |
| Generated client in clean checkout | `git ls-files src/generated` (empty); `.gitignore:22`; `grep postinstall` in `@prisma/client`, `prisma`, `adapter-pg` (none) | Supports PRF-02. A scratch clean-checkout run was not possible in this session (command refused), so PRF-02 rests on static evidence |
| Query plans, load or benchmark runs | n/a | No tables or queries exist yet (migration 0001 only creates `pg_trgm`); nothing to plan. NFR numbers below are estimates from the architecture's own figures |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Major | `src/app/api/health/route.ts:9-10`, `src/server/health.ts:21` | NFR-12, NFR-08, architecture §9.3 and §9.4, AC-6 | The public, unauthenticated route runs `SELECT 1` on Neon on every call, `force-dynamic`, no memo. Architecture §9.3 / NFR-08 put the uptime monitor on `/api/health` at a 3 to 5 min interval, and §9.4 says a keep-warm pinger is not allowed. Neon suspends after 5 min idle, so any poll interval at or under 5 min keeps compute awake 24/7. | Estimate from §9.4's figures: 0.25 CU x 730 h = about 182 CU-h/month against the 100 CU-h free allowance, then Neon suspends compute until next month (an outage), before any real user traffic. A 10 min interval still costs about 90 CU-h (each poll holds compute up for the 5 min idle window); 30 min about 30 CU-h. Any third party can also wake Neon with one request every 4 min. No breach in this PR alone (no monitor exists yet, and the preview sits behind Vercel Authentication, §15), but it becomes Critical the moment the monitor is set up as specified. | Decide before merge (owner: solution-architect, with product-manager for the NFR-08 wording): keep AC-6 behaviour on `/api/health` for QA, CI and manual checks, and point the uptime monitor at a DB-free liveness path (for example `/api/live`, or `/api/health?probe=live` that skips the query), or accept a 30 min or longer DB-probing interval and record the 30 CU-h cost in §9.4. If the route stays public, add a note in README and the route comment that it must not be polled at 10 min or less. Developer adds the DB-free path in this PR if the architect chooses it. |
| PRF-02 | Major | `scripts/vercel-build.ts:44-48`, `.gitignore:22`, `package.json:12,21` | NFR-19, NFR-20, AC-3, architecture §9.2 | `BUILD_STEPS` is migrate, seed, `next build`. `src/generated` is gitignored and no `postinstall` runs `prisma generate` (checked in `@prisma/client`, `prisma`, `adapter-pg`). `prisma/seed/index.ts:2` imports `../../src/generated/prisma/client.ts` and the app imports `@/generated/prisma/client`. The README says `build` is `prisma generate && next build`, but Vercel runs `vercel-build` instead, so generate never runs. The developer's real-chain run and CI `e2e` both ran with a generated client present (`npm run build` or an earlier local build). Cross-reference: reviewer-quality (functional defect, found through the build-duration focus). | Estimate, high confidence, not executed on a clean checkout: on Vercel `prisma migrate deploy` succeeds, then `prisma db seed` fails with module-not-found, exit 1, so every preview build fails after the migration step and the preview never updates (NFR-19, NFR-20). Generate costs about 1 s (CI step `prisma generate`, 15:23:00 to 15:23:01), so the fix is free. | Add `"postinstall": "prisma generate"` (Vercel's documented pattern; keeps the AC-3 order exactly migrate, seed, build), or add a `prisma generate` step first in `BUILD_STEPS`. Add a test or CI step that runs the chain from a tree without `src/generated` (follow-up #25 is the natural home; remove the generated folder in that job first). QA to verify on a clean clone. |
| PRF-03 | Minor | `src/server/db.ts:19-24`, `src/server/health.ts:21` | NFR-12, NFR-01 (p95 ≤ 300 ms), coding standards §7 | The pool has `max`, connect and idle timeouts but no `query_timeout` or `statement_timeout`, and no TCP keep-alive. The probe's `Promise.race` abandons the query on timeout but does not cancel it, so a query that hangs after connecting keeps its connection checked out until the OS gives up. | If five connections hang on one instance, every request on that instance waits the 5 s connect timeout and fails (all routes, not only health). Low probability (the pooler normally answers or resets), no measured breach; it matters once real queries exist (S2 onward). | Add `query_timeout: 10_000`, `statement_timeout: 10_000` and `keepAlive: true` to the `PrismaPg` config (all supported by pg 8.23). Keep the probe at 3 s. |
| PRF-04 | Minor | `prisma/seed/preview.ts:1-13`, `prisma/seed/index.ts:15-17` | NFR-20, NFR-19, architecture §9.2 | The seed runs on every Vercel build, from the build machine to the Singapore database. Vercel builds run in one build region (assumed US East; the architecture itself notes about 200 ms per query across that link). Today the seed is one `SELECT 1`; the comment only demands idempotency, not batching. | Estimate: current chain adds about 4 to 6 s (migrate about 3 s, seed about 1 s, optional Neon resume 0.5 to 1 s at about 230 ms RTT), negligible. When STORY-05.xx seeds the INDB (about 2,100 rows) and IFCT (528 rows) reference data, a row-by-row upsert is about 2,630 round trips x 0.23 s = about 10 min on every build. | Add to the `preview.ts` / seed comment and the story-05 Dev Context: reference seeding must use one multi-row `INSERT ... ON CONFLICT DO NOTHING` (or `createMany` with `skipDuplicates`) per table, or short-circuit on a stored content hash, so a no-change build costs one round trip. No change needed in this PR beyond the note. |
| PRF-05 | Info | `prisma.config.ts:18`, README preview section | NFR-20, ADR-001 | Prisma's schema engine uses a 5 s connect timeout by default. A Neon resume is usually under 1 s (ADR-001), but a slow resume would fail `migrate deploy` and therefore the build. | Rare; a retry (redeploy) fixes it. | In the README setup steps note that `connect_timeout=15` may be appended to `DATABASE_URL_UNPOOLED` if builds fail on a cold database. |
| PRF-06 | Info | `.github/workflows/ci.yml:42,84` | RISK-014 (CI minutes), architecture §9.4 | Measured cost of the Postgres service (run 47364092538 against NUT-11 runs 47350754497 and 47352403989). `Initialize containers`: 12 s (quality), 15 s (e2e), nearly all the `postgres:17` image pull. Drift check: 1 s shadow database + 1 s diff. `npm test`: about 10 s (was 4 to 5 s) with 4 integration files, each starting the Prisma CLI. Migrate + seed before e2e: 2 s. | Added wall time per push: about +25 s `quality` (71 s total, was 37 to 49 s) and about +15 s `e2e` (the 58 s Playwright browser install in that run was a cache miss unrelated to this change). Billed minutes round up per job: roughly +1 to +2 min per push. At about 60 runs a month that is +60 to +120 min, 3 to 6 % of the 2,000 min allowance, far below the 1,500 min trigger. No action required. | Optional: `postgres:17-alpine` (same server, smaller image) would save an estimated 10 s per job; not worth diverging from the "PostgreSQL 17 to match Neon" wording unless minutes get tight. Re-measure when STORY-02.01 adds tables and more integration files. |
| PRF-07 | Info | `src/server/health.ts:13-28`, `src/server/db.ts:33-36` | architecture §9.3, NFR-12, coding standards §7 | (a) The probe records no duration, so the "cold start, tracked separately (target 3 s or less)" figure cannot be read from logs or a header. (b) On Fluid compute, Vercel recommends `attachDatabasePool` from `@vercel/functions` so idle pool sockets are closed before an instance is suspended. | (a) QA has no per-sprint cold-start number to track. (b) With Neon's pooler in front, a leaked idle socket is cheap; no measured impact. | (a) Add `Server-Timing: db;dur=<ms>` to the health response (a header, so AC-6's "body carries no data" still holds) and log the duration, an allow-listed field, on failure. (b) Evaluate `attachDatabasePool` when the NFR-12 k6 run at 50 VUs is done; no change needed now. |

<details><summary>Detailed notes & code suggestions</summary>

### PRF-01
Arithmetic (from architecture §9.4: 100 CU-h/month at 0.25 CU = 400 active hours; suspend after 5 min idle):
| Poll interval | Compute up per day | Monthly CU-h at 0.25 CU |
|---|---|---|
| 3 or 5 min | 24 h (never suspends) | about 182 |
| 10 min | about 12 h (each poll adds 5 min) | about 90 |
| 30 min | about 4 h | about 30 |

Real user traffic (preview, 30 to 50 DAU) comes on top. The route is correct for QA and for a human check; the problem is only which URL the monitor targets.

**Suggested (one option)**
```ts
// route.ts: shallow liveness for monitors, deep check for people and tests
export async function GET(request: Request): Promise<Response> {
  const deep = new URL(request.url).searchParams.get("probe") !== "live";
  if (!deep || (await isDatabaseUp())) { /* 200 body as today */ }
  ...
}
```
AC-6 as written (no query string) is unchanged. The architect may prefer a separate `/api/live` route; either is a one-line monitor setting for Santhosh.

### PRF-02
**Suggested**
```json
"postinstall": "prisma generate"
```
`prisma.config.ts` already tolerates missing database URLs, so generate works at install time on Vercel and CI. `npm run build` can keep its explicit `prisma generate` (idempotent).

### PRF-03
**Suggested**
```ts
const adapter = new PrismaPg({
  connectionString: getEnv().DATABASE_URL,
  max: POOL_MAX,
  connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
  idleTimeoutMillis: IDLE_TIMEOUT_MS,
  query_timeout: QUERY_TIMEOUT_MS,       // client side, 10_000
  statement_timeout: QUERY_TIMEOUT_MS,   // server side, 10_000
  keepAlive: true,
});
```
</details>

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-12 (1,000 registered / 100 DAU / 50 concurrent; Neon free compute) | **High** if the monitor is set up as specified; pool sizing itself is fine (5 connections x about 15 ms per query is over 300 queries/s per instance against about 20 queries/s at 50 concurrent users; at most 5 per instance through Neon's pooler) | PRF-01, PRF-03, PRF-07 |
| NFR-01 (diary LCP, search p95 ≤ 300 ms) | Low. `sin1` plus pooled URL keeps one round trip at a few ms; no query code yet. Timeouts protect the tail | PRF-03 |
| NFR-11 (parse and match p95) | None in this story | n/a |
| NFR-08 (uptime monitor, 0 drift, backups) | Medium: the monitor target conflicts with NFR-12. Drift check costs about 2 s in CI, fine | PRF-01 |
| NFR-19 / NFR-20 (usable preview each sprint, preview DB) | **High**: the preview build likely fails until generate is wired in. Build overhead otherwise about 5 s | PRF-02, PRF-04, PRF-05 |
| Cold start target 3 s or less (coding standards §7) | Low: probe budget 3 s against an expected Neon resume under 1 s; measurement not yet available | PRF-07 |
| RISK-014 (CI minutes, 2,000/month) | Low: about +1 to +2 billed min per push | PRF-06 |

**Verified good practice (no action):** client created lazily so `next build` needs no database; `globalThis` singleton prevents a pool per hot reload and per request; probe clears its timer in `finally` and the race handles the late rejection of the abandoned query; failure path logs a fixed line only; connect timeout (5 s) bounds queueing when all 5 slots are busy; seed uses its own `max: 2` pool and disconnects in `finally`; integration harness uses one small pool per test file and drops its database; `region sin1` matches ADR-001 and the Neon region.

## Issues for other roles
- **solution-architect:** architecture §9.3 / NFR-08 (uptime monitor on `/api/health`, 3 to 5 min) contradicts §9.4 (keep-warm pinger not allowed). Needs one decision (PRF-01). Architecture 5.3 also still says migration 0001 creates triggers and partial indexes (already in follow-up #25).
- **product-manager:** PRD NFR-08 "3 to 5 min monitor interval accepted" has to be restated once the monitor target is decided.
- **reviewer-quality / reviewer-security:** PRF-02 is a functional build defect; PRF-01 is also an unauthenticated endpoint that wakes the database (amplification).
- **orchestrator:** follow-up #25 should remove `src/generated` before running `vercel-build` in CI, or it will not catch PRF-02.

## Previous Findings (re-review only)
n/a (round 1).

---

# Round 2 (d6ef1b5)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (delta `0e7033b..d6ef1b5`, 6 commits, 29 files) |
| Date | 2026-12-04 |
| CI evidence | run 47419560266 (green), read-only via `gh run view` |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Both Major findings are closed and the developer's rebuttal on PRF-03 is accepted. `GET /api/live` is database-free by construction (no imports, a unit test that fails if either module loads, an e2e check that it stays 200 while the database is down) and nothing in the repo (workflow, `vercel.json`, README) schedules a call to `/api/health`. `postinstall: prisma generate` is proven from a clean tree in CI: `npm ci` prints `Generated Prisma Client` in the `quality` job, there is no other generate step in either job, and the `e2e` job runs the real `vercel-build` (migrate, seed, `next build`) on that install. The pool now has a 10 s `query_timeout`, which I traced to a real slot release. No new Blocker, Critical or Major finding. The CI cost of the new chain is measured below and is acceptable.

## Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Fix diff | `git diff 0e7033b..d6ef1b5` (`package.json`, `src/`, `ci.yml`, `vercel-build.ts`, seed, README, e2e, harness) | Read in full; no new query code, no new dependency in `dependencies` (`pg-connection-string` is a devDependency, test harness only) |
| Clean-checkout generate | CI log run 47419560266, `quality` job `Run npm ci` | `> prisma generate`, `Generated Prisma Client (7.10.1)` in 7 ms; no separate generate step in the job |
| Preview chain from clean install | same run, `e2e` job, step `Preview build chain (vercel-build)` | `migrate deploy` applied 1 migration, `db seed` finished, then `next build`; whole step 8 s |
| `query_timeout` semantics | read `node_modules/pg/lib/client.js:702-730` (pg 8.23.1), `pg-pool/index.js:436-490`, `@prisma/adapter-pg/dist/index.mjs:776-799` | See PRF-03 below |
| Scheduled callers of `/api/health` | `grep api/health` in workflows, `vercel.json`, config; `grep cron\|schedule` in `.github/workflows` | None. `vercel.json` has only `regions: ["sin1"]` |
| CI timing | `gh run view 47419560266 --json jobs` | See PRF-06 below |
| Benchmarks, query plans, live Neon | n/a | No tables or queries yet; `statement_timeout` through the Neon pooler could not be tested (no shared environment access, by rule) |

## Previous Findings
| ID | Round-1 severity | Status | Evidence |
|----|------------------|--------|----------|
| PRF-01 | Major | **Fixed** | `src/app/api/live/route.ts`: synchronous `GET`, `dynamic = "force-dynamic"`, `Cache-Control: no-store`, body `{ "status": "ok" }`, zero imports. `route.test.ts` proves (a) 200 and body, (b) neither `@/server/db` nor `@/server/health` factory runs, (c) the source has no import or Prisma token. `e2e/health.spec.ts` checks headers on a live server; `nut-12-ac6-health.spec.ts:213-216` asserts `/api/live` is 200 while `/api/health` is 503 with the database gone. `/api/health` keeps AC-6 behaviour; its route comment and README (lines 50-57) say it must never be monitored, polled or scheduled. Architecture v1.0.4 §6, §9.3, §9.4 and §9.5 (8b) now agree with each other. Residual, accepted by the architecture: `/api/health` is still public, so a third party could wake Neon; on the preview it sits behind Vercel Authentication (§15). Cross-reference: reviewer-security. No new action in this story |
| PRF-02 | Major | **Fixed** | `package.json:20` `"postinstall": "prisma generate"`; `ci.yml` drops the explicit generate step with a comment forbidding `--ignore-scripts`. CI evidence above. `BUILD_STEPS` order is unchanged (migrate, seed, build). Cost at install: about 1 s on a cache-warm runner (`npm ci` 11 s in both jobs). The `prisma generate needs no database variable` test (AC2-09) still covers the Vercel case where no database URL is present at install |
| PRF-03 / B11 | Minor | **Fixed (rebuttal accepted)** | See below |
| PRF-04 | Minor | **Deferred, accepted** (consolidated C: seed batching with the S5 reference data) | Seed constants are now named (`SEED_POOL_MAX`, `SEED_CONNECT_TIMEOUT_MS`, behaviour unchanged). The batching note for story-05 Dev Context is still owed by the scrum-master; no code change here. Stays open as a tracked Minor |
| PRF-05 | Info | **Closed** | README (lines 67-70) documents `connect_timeout=15` on `DATABASE_URL_UNPOOLED` for a slow Neon resume (B13) |
| PRF-06 | Info | **Re-measured**, no action | Below |
| PRF-07 | Info | **Open, no change needed** | No `Server-Timing` or probe duration yet; the new failure log carries a coarse reason (`timeout`, `unreachable`, `authentication`, `error`), which is enough to tell a slow database from a broken one. Cold-start measurement stays a QA / S2 item |

### PRF-03 / B11 detail: `query_timeout` instead of `statement_timeout`
- **Rebuttal.** node-postgres sends `statement_timeout` in the connection startup packet, and Neon's pooled endpoint (PgBouncer) refuses startup parameters it does not track. The developer's reasoning is consistent with Neon's published pooler limitations, which I know from vendor documentation but could not re-check against a live pooled endpoint in this session, so the claim itself is unverified here. The decision is safe either way: sending the parameter risks failing every pooled connection (an outage), while omitting it only loses a server-side backstop. Accepted.
- **Does the client-side timeout free the slot?** Yes, on the path the app uses. `adapter-pg` runs non-transaction queries through `pool.query`, and `pg-pool` calls `client.release(err)` on the callback. `query_timeout` fires `queryCallback(new Error("Query read timeout"))` (`client.js:707-713`), so the pool receives an error and `_release` removes and ends that connection (`pg-pool:392`) instead of returning it. A hung query therefore holds its slot at most 10 s, then the connection is closed and a fresh one is opened on demand. This also bounds the abandoned query behind the 3 s health probe, which is the exact leak raised in round 1.
- **Interactive transactions** (`$transaction(async tx => ...)`, `startTransaction` holds a checked-out client): the timeout still returns an error to the caller, but slot release depends on Prisma rolling back and releasing. Not used in this story. Record for the first story that opens an interactive transaction (Info, below).
- **Sizing.** 10 s is above the NFR-01 p95 (300 ms), the parse and match budgets and the 3 s probe, so it cannot clip a healthy query, and short enough that 5 stuck slots clear in 10 s rather than starving the instance.
- **Residual.** `keepAlive` (suggested in round 1) was not added. With `query_timeout` the practical effect is covered; I do not require it.

## New Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-08 | Info | `src/server/db.ts:15-23,32`, `tests/` | NFR-12, coding standards §7 | Nothing asserts that the pool is built with `query_timeout`. `grep query_timeout tests e2e src` finds only `db.ts`. A later refactor of `createClient` could drop the guard silently. | No measured impact today; it protects against a hung-query pool starvation that only shows up under real load (S2 onward). | One unit test that mocks `PrismaPg` and checks the constructor receives `max`, `connectionTimeoutMillis` and `query_timeout` (or add the check to the existing config test). Optional, when STORY-02.01 first adds real queries: set `ALTER ROLE <app role> SET statement_timeout = '10s'` on the Neon role, which works through the pooler where a startup parameter does not (vendor behaviour, unverified here), to get the server-side backstop. When the first interactive transaction appears, check that a timed-out statement releases its client |
| PRF-09 | Info | `.github/workflows/ci.yml:60-62,108-115` | RISK-014 (CI minutes), architecture §9.4 | Cost of the round-2 CI changes, measured on run 47419560266. `quality` 92 s (round 1: 71 s): `npm test` 24.6 s (round 1: about 10 s) because the suite grew to 30 files, of which `ac3-ac4-vercel-build.test.ts` alone takes 13.8 s running the real script. `e2e` 82 s: the new `vercel-build` step takes 8 s and replaces the separate build, migrate and seed steps, so the move to the real chain is cost-neutral. `security` 25 s. The two long jobs run one after the other (`e2e` needs `quality`), so wall time per push is about 3 min (2 min 57 s measured). `quality` still runs `npm run build` (6 s) and `e2e` builds again inside `vercel-build`. | Billed minutes round up per job: about 2 + 2 + 1 = 5 min per push, about the same as round 1. At about 60 pushes a month that is about 300 min, 15 % of a 2,000 min allowance and far below the 1,500 min trigger. Digest-pinned `postgres:17` did not change the 14 to 16 s `Initialize containers` step (image pull). | No action. Watch `npm test` as the acceptance suites grow (it roughly doubled in one story); if it passes about 45 s, move the three real-script acceptance files to the `e2e` job or shard them. The duplicate `next build` is the cheap thing to drop (about 6 s) if minutes get tight, but the `quality` build is also the coverage and type gate, so leave it |

No Blocker, Critical or Major finding was found in the delta. Items checked and judged fine: `spawnStep` now resolves the `prisma` and `next` entry points through each package's `bin` field once per step (two small file reads, no measurable cost); the `isDatabaseUp` classifier is a handful of `Set` lookups on the failure path only; `getDb()` is still lazy and a `globalThis` singleton; the seed pool is still `max: 2` and disconnects in `finally`; `assertLocalDatabase` parses one URL per test file; `pg-connection-string` is a devDependency and adds nothing to the Vercel function bundle.

## NFR impact (round 2)
| NFR | Risk now | Findings |
|-----|----------|----------|
| NFR-12 (1,000 registered / 100 DAU / 50 concurrent; Neon free compute) | **Low** (was High): no scheduled caller reaches the database; the probe path that did is no longer a monitor target; pool slots recover in 10 s from a hung query | PRF-01 (fixed), PRF-03 (fixed), PRF-08 |
| NFR-08 (uptime monitor) | Low: the monitor goes to `/api/live`. Note the figure it reports measures app and platform availability, not the database (architecture §16, PRD wording owed by product-manager) | PRF-01 (fixed) |
| NFR-19 / NFR-20 (usable preview each sprint, preview DB) | Low (was High): generate runs at install; chain proven from a clean tree in CI; `vercel-build` step 8 s | PRF-02 (fixed), PRF-05 (closed) |
| NFR-01 (p95 ≤ 300 ms) | Low: no query code; timeouts bound the tail | PRF-03, PRF-08 |
| Cold start target 3 s or less | Low: still unmeasured | PRF-07 |
| RISK-014 (CI minutes) | Low: about 5 billed min per push, 15 % of the allowance at 60 pushes | PRF-09 |

## Open findings after round 2
| Severity | Count | IDs |
|----------|-------|-----|
| Blocker | 0 | |
| Critical | 0 | |
| Major | 0 | |
| Minor | 1 | PRF-04 (deferred to S5, accepted by consolidated section C) |
| Info | 3 | PRF-07, PRF-08, PRF-09 |

**Verdict: APPROVE WITH COMMENTS.** G6 performance criteria (zero open Blocker, Critical or Major) are met.

## Issues for other roles (round 2)
- **scrum-master:** quote the PRF-04 batching rule (one multi-row `INSERT ... ON CONFLICT DO NOTHING` or `createMany skipDuplicates` per table, or a content-hash short-circuit) in the STORY-05.xx Dev Context.
- **product-manager:** restate PRD NFR-08's measurement column (monitor on `/api/live`, app and platform availability), as already listed in consolidated section C.
- **developer (S2):** PRF-08 test and the optional role-level `statement_timeout` belong with the first story that adds real queries.
