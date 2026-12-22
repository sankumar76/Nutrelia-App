# Review Report — NUT-225 (DEF-044) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...fix/NUT-225-outbox-spec-isolation` (PR [#152](https://github.com/sankumar76/Nutrelia-App/pull/152)) |
| Commit reviewed | `61b607308ca238f911ab2e55c677898fadbf4f93` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE** |

## Summary
Test-only change. Two NUT-98 QA specs (`nut-98-qa-dev-gate`, `nut-98-qa-dev-render`) each create a migrated scratch
database in `beforeAll` and drop it in `afterAll`, instead of clearing and seeding the one shared `email_outbox` table.
A guard test is added in the unit job. The added cost is small (estimated 3 to 5 s of worker time per `beforeAll`, at
most 16 `beforeAll` runs per master push and 8 per PR), well inside the CI time budget (architecture §9.2). Cleanup
is correct on every path I traced. The guard test reads about 78 small files and is negligible. No Blocker, Critical or
Major finding. Two Info items.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff and helpers read in full | `git diff origin/master...origin/fix/NUT-225-outbox-spec-isolation`; `e2e/support/qa-nut13.ts`, `tests/integration/setup.ts`, `e2e/support/variant-server.ts`, `playwright.config.ts`, `.github/workflows/ci.yml` at the head | Done |
| CI time budget text | `docs/04-architecture/architecture.md` §9.2 "CI time budget" (v1.0.13, #88) | Green ≤ 12 min e2e, ≤ 9 min `quality`/`security`; Warn > 60%; Act > 70% |
| CI evidence, this PR | `gh api .../actions/runs/51124160365/jobs` | `quality` 3m25s; `security` 38 s; `e2e (chromium 1/2)` 5m01s (test step 3m59s) all green. `e2e (chromium 2/2)` still running when I stopped (about 5 min in), so **its final time is not verified** |
| CI baseline, master push | same API, run 50946859646 (`0ef617f`) | `quality` 4m48s; chromium 4m46s / 5m10s; firefox 4m39s to 5m17s; webkit 5m33s to 6m44s (worst) |
| Guard-test cost | node script, same walk and regex as the guard, on a local checkout (24 spec files) | 24 to 35 ms. Scaled to 78 files / 745 KB: estimate under 0.2 s |
| Not run (by brief) | e2e, build | n/a |

## Cost analysis (estimates unless marked measured)

**What each `beforeAll` now does.** `createScratch()` runs `CREATE DATABASE` (PG 17, small template), then
`prisma migrate deploy` as a child process (6 migrations: `pg_trgm`, outbox, auth tables, profile, auth attempt,
timezone), then opens a pool of 2. The spec then boots its own `next start` with the scratch URL. That server boot
already existed and is the dominant cost (tens of seconds budget, 90 s deadline). The old `clearOutbox` + `seedOutbox`
(two short-lived Prisma clients on the shared database) is replaced by `scratch.seed`, a similar cost.
Estimate for the added work: `CREATE DATABASE` 0.1 to 0.5 s, Prisma CLI start + 6 migrations 2 to 4 s on a 4-vCPU runner
(more under load, since two workers, a browser and two Next servers share it), client connect 0.3 s, drop 0.2 to 0.5 s.
**About 3 to 5 s per `beforeAll`/`afterAll` pair, estimated.**

**How often it runs.** `fullyParallel: true` and the default 2 workers per job: a worker that runs any test of a file
runs that file's hooks once. The sharding is at test level (`--shard`), so a file's tests can land in both shards.

| Spec | Tests | Engines | Max `beforeAll` per engine | Per master push | Per PR |
|------|-------|---------|----------------------------|-----------------|--------|
| `nut-98-qa-dev-gate` | 9 | Chromium only (file `test.skip`s others; hooks do not run on a skipped file) | 4 (2 shards × 2 workers) | 4 | 4 |
| `nut-98-qa-dev-render` | 4 | Chromium, WebKit, Firefox | 4 (bounded by the 4 tests) | 12 | 4 |
| **Total** | | | | **≤ 16** | **≤ 8** |

Retries (`retries: 1` in CI) add one more hook run per failed test, bounded by the same counts.

**Effect on job wall time.** The two workers of a job run in parallel and each does its own scratch set-up, so the job
wall grows by at most one worker's share: ≤ 2 files × 3 to 5 s, **≤ about 10 s per e2e job**, against jobs of about
4.5 to 6.7 min (measured baseline). Runner time: ≤ 16 × 4 s ≈ 1 min per master push, ≈ 0.5 min per PR. Budget
position is unchanged: baseline worst job is webkit 1/3 at 6m44s, 56% of the 12 min Green line; a +10 s shift is under
2.5% of that line. The §9.2 forecast for the end of Sprint 2 (Chromium 7.5 to 9.7 min, WebKit up to 10.0, Firefox up to
11.1) stays Green with this change. Two of the four specs that now use `createScratch` (`nut-13-qa-gate`,
`nut-13-qa-page`) already did so before this PR; the pattern is proven in CI, and those two are serial per project.

**Contention.** Prisma's migration advisory lock is per database, so concurrent workers do not queue on each other.
Concurrent `CREATE DATABASE` from `template1` is routine on PG 17 (default `WAL_LOG` strategy, no forced checkpoint;
from the PostgreSQL docs as I know them, not measured). Peak connections per job (estimate): main server pool 5 +
helper clients, plus per worker 2 (scratch) + 5 (variant server `POOL_MAX`) = about 15 to 25 from the nut-98 specs and
the same again from the two nut-13 specs when they overlap, against the default `max_connections` of 100. Safe.

**Cleanup traced.**
- `afterAll` sets a 120 s timeout, stops the server (`VariantServer | undefined` cast covers the skipped-file case) and
  calls `scratch?.drop()`, which disconnects the scratch client then runs `DROP DATABASE IF EXISTS ... WITH (FORCE)`.
  `FORCE` also removes any connection the just-killed Next server still holds, so a slow process exit cannot block the drop.
- `beforeAll` fails after `createScratch()` returned (server did not boot): `scratch` is already assigned, `afterAll`
  still runs, the database is dropped. `createScratch()` itself drops on a failed migrate (`createMigratedDatabase`).
- Worker restart after a failing test: Playwright runs `afterAll` for the old worker before the new worker's
  `beforeAll`, so scratch databases do not pile up within a run.
- In CI the Postgres service container is discarded with the job, so a leak cannot outlive the job.

**Guard test (unit job).** `tests/config/e2e-outbox-isolation-guard.test.ts` walks `e2e/` once (`readdirSync` +
`statSync`, 78 spec files, 745 KB) and runs one linear regex per file; the per-spec test reads two more files. Pure
filesystem, no database, no process. Estimate under 0.2 s, plus the ordinary per-file vitest start-up that every test
file pays. Measured proxy: 24 to 35 ms for 24 files locally. The `quality` job was 3m25s on this PR against a 9 min
Green line (38%); its `npm test` step ran 1m51s, below the 2m42s of the 01:42 master run, so the guard is not visible
in the noise.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `e2e/nut-98-qa-dev-gate.spec.ts:29`, `e2e/nut-98-qa-dev-render.spec.ts:25` | §9.2 CI time budget, RISK-014 | `createScratch()` runs per worker, not per file: up to 16 extra create + migrate + drop cycles per master push (8 per PR). `prisma migrate deploy` runs through `spawnSync`, which blocks that worker's event loop for its duration | Estimated +3 to 5 s per hook run, ≤ about 10 s per e2e job, ≈ 1 runner-minute per master push. Within every band; hook timeout is 120 s, so a slow migrate under load cannot fail the hook | None needed. If a later story adds more scratch-database specs and a job reaches Warn, the cheaper option is one migrated template database per job (`CREATE DATABASE ... TEMPLATE`) created in `globalSetup`, which removes the Prisma CLI start from every `beforeAll`. Not worth doing now |
| PRF-02 | Info | `e2e/support/qa-nut13.ts:95`, `tests/integration/setup.ts:98` | Local-only hygiene | A worker killed hard (Ctrl-C mid-run, machine sleep) leaves a `nutrelia_test_<hex>` database on the local docker-compose server; nothing sweeps them. Same exposure as the existing nut-13 specs and the integration tests | About 8 MB per orphan on a developer machine; CI is unaffected (container discarded) | Optional follow-up: have `npm run db:up` / housekeeping drop `nutrelia_test_%` databases older than a day. Owner would be developer; no change to this PR |

## NFR impact
| NFR / budget | Risk from this change | Findings |
|--------------|-----------------------|----------|
| §9.2 CI time budget (e2e ≤ 12 min Green, `quality` ≤ 9 min; #88) | Low. Added ≤ about 10 s per e2e job and ≈ 0 in `quality`. Chromium 1/2 on this PR is 5m01s and `quality` 3m25s (measured). Chromium 2/2 not yet finished when I looked | PRF-01 |
| RISK-014 (GitHub Actions minutes) | Negligible (≈ 1 runner-minute per master push; the repository is public, so the 2,000-minute cap does not bind) | PRF-01 |
| NFR-07 (browser matrix on every master push) | None. No engine, viewport, assertion or test is removed; the gate spec's Chromium-only `skip` is unchanged | none |
| NFR-12 (DB connection limits) | None for the product (test-only code; the app's `POOL_MAX` is untouched). Test-time connections stay far below 100 | none |

## Other-role notes
- Not performance, for reviewer-quality: the guard's pattern is a plain word match over the whole file, so a comment that
  names `clearOutbox` in a spec would trip it; the allow-list reason is the intended escape.
- Scratch seeding inserts rows one at a time (≤ 7 rows per spec); not flagged, no measurable effect.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE. Findings: Blocker 0, Critical 0, Major 0, Minor 0, Info 2 (PRF-01, PRF-02)
- Open item: `e2e (chromium 2/2)` on run 51124160365 had not finished when I stopped; the orchestrator should confirm it is green and under 12 min before the story gate. I expect it to be, given shard 1/2 at 5m01s.
- Artefacts written: `docs/06-reviews/NUT-225/performance.md`
- Recommended next agent: orchestrator, to consolidate with the other reviews and QA
