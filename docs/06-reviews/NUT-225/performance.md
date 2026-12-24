# Review Report — NUT-225 (DEF-044) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 (revised 2026-12-22 after the chromium 2/2 time of 19m45s was measured) |
| Base…branch | `master...fix/NUT-225-outbox-spec-isolation` (PR [#152](https://github.com/sankumar76/Nutrelia-App/pull/152)) |
| Commit reviewed | `61b607308ca238f911ab2e55c677898fadbf4f93` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE WITH COMMENTS** (the diff is approved; PRF-03 is a Major finding on the CI workflow that this PR did not cause, for master to rule on, see below) |

## Summary
Test-only change. Two NUT-98 QA specs (`nut-98-qa-dev-gate`, `nut-98-qa-dev-render`) each create a migrated scratch
database in `beforeAll` and drop it in `afterAll`, instead of clearing and seeding the one shared `email_outbox` table.
A guard test is added in the unit job. The added cost is small (estimated 3 to 5 s of worker time per `beforeAll`, at
most 16 `beforeAll` runs per master push and 8 per PR), well inside the CI time budget (architecture §9.2). Cleanup
is correct on every path I traced. The guard test reads about 78 small files and is negligible. No finding against
the diff above Info.

**Update, same day: `e2e (chromium 2/2)` on run 51124160365 took 19m45s** (Green line 12 min, kill at 20). I traced it
in the job log: **it is not this PR.** 13m21s of it is the step "Install Playwright browsers" (`playwright install-deps`,
an `apt-get` download from the Ubuntu mirror: "Fetched 22.2 MB in 12min 37s (29.3 kB/s)"). The same step took 8 s on
shard 1/2 of the same run and 22 s on the master baseline. Details and numbers under "Chromium 2/2 investigation".
PRF-03 records the CI weakness; it is Major because the job passed the Act line of §9.2, but it belongs to the
workflow, not to NUT-225.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 (PRF-03, CI workflow, not caused by this PR) |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff and helpers read in full | `git diff origin/master...origin/fix/NUT-225-outbox-spec-isolation`; `e2e/support/qa-nut13.ts`, `tests/integration/setup.ts`, `e2e/support/variant-server.ts`, `playwright.config.ts`, `.github/workflows/ci.yml` at the head | Done |
| CI time budget text | `docs/04-architecture/architecture.md` §9.2 "CI time budget" (v1.0.13, #88) | Green ≤ 12 min e2e, ≤ 9 min `quality`/`security`; Warn > 60%; Act > 70% |
| CI evidence, this PR | `gh api .../actions/runs/51124160365/jobs` | `quality` 3m25s; `security` 38 s; `e2e (chromium 1/2)` 5m01s (test step 3m59s) all green. `e2e (chromium 2/2)` finished green at **19m45s** (measured later; see PRF-03 and the investigation section) |
| Chromium 2/2 investigation | `gh run view 51124160365 --job 157880117723 --log`, step timings from `gh api .../jobs`, per-test durations from the Playwright list output, compared with master run 50946859646 and with shard 1/2 | See "Chromium 2/2 investigation" |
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

## Chromium 2/2 investigation (measured, run 51124160365, head 61b6073)

| Job | Wall | Install Playwright browsers | `npm run test:e2e` | Tests |
|-----|------|-----------------------------|--------------------|-------|
| PR chromium 2/2 (job 157880117723) | **19m45s** | **13m21s** (17:37:28 to 17:50:49) | 5m15s (5.2 min) | 730 passed, 10 skipped |
| PR chromium 1/2, same run, same minute | 5m01s | **8 s** | 3m59s | 729 passed, 1 skipped |
| Master baseline chromium 2/2 (run 50946859646) | 5m10s | 22 s | 3m44s | 710 passed, 10 skipped |

1. **Where the 14 extra minutes went.** The install step on a cache hit runs `npx playwright install-deps chromium`,
   which does `apt-get update` and installs the missing system packages from `azure.archive.ubuntu.com` (the runner
   image is Ubuntu "resolute"). On this runner the log ends: "Fetched 22.2 MB in 12min 37s (29.3 kB/s)". One 3.7 MB font
   package alone took 3m09s (17:38:09 to 17:41:18). Shard 1/2 started the same minute and finished the same step in 8 s,
   so the cause is that one runner's route to the mirror, not the workflow change. Nothing in the diff touches
   packages, caches or the workflow. **Attributed to a slow runner / mirror: measured.**
2. **Is this PR's scratch database in it?** No. (a) The scratch databases are created in the test step, which ran 5m15s,
   not in the install step. (b) Both NUT-98 QA specs ran at the very end of the job and the log shows no stall: the
   developer's `nut-98-dev-gate` spec ends at 17:55:34.6 and the last test of `nut-98-qa-dev-render` ends at 17:55:47.3,
   so both QA specs' hooks, `next start` boots, drops and all 13 tests, across the two workers, fit in about 13 s of
   wall time, interleaved with other specs' tests. The first `nut-98-qa-dev-gate` test completes at 17:55:41.6, so the
   gate hook (scratch database plus server boot) took at most about 5 to 7 s. (c) The nut-98 QA tests themselves sum to about 2 s. (d) The 120 s `beforeAll` limit
   (QLT-03) was not approached: no hook failure, no retry, no flaky test in the summary.
3. **Was the test step slower?** Yes, modestly, and also not this PR. Summed per-test time on shard 2 is 287 s against
   240 s on the master baseline (+47 s, +20%) for 20 more tests. The increase is spread over unrelated browser-heavy
   specs (`nut-16-qa-matrix` +26 s, `viewport-matrix` +5.7 s, `nut-18-qa-journey` +5.1 s, `nut-18-login` +4.4 s), none of
   which this PR touches, so this runner was also slower on CPU. The two nut-98 specs add about 2 s of test time. Added
   hook cost stays at the PRF-01 estimate (≤ 10 s of wall time).
4. **Not re-run.** I did not re-run the job (it is a write on shared CI). Re-running chromium 2/2 would give a clean
   figure; I expect about 5.5 to 6 min (install 10 to 25 s + 5 min of tests).

**Reading of §9.2.** On a pull request the figure is "the slowest Chromium job of that PR's run": 19m45s is above the
14 min Act line, and the rule says a Major finding is recorded on the story that crosses Act. I record it as PRF-03,
but against the workflow, because the story did not cause it. Whether it stops the line for NUT-225 or other e2e stories
is for master to rule (the rule's own purpose is test growth, which this is not). My recommendation is no block on
PR #152.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `e2e/nut-98-qa-dev-gate.spec.ts:29`, `e2e/nut-98-qa-dev-render.spec.ts:25` | §9.2 CI time budget, RISK-014 | `createScratch()` runs per worker, not per file: up to 16 extra create + migrate + drop cycles per master push (8 per PR). `prisma migrate deploy` runs through `spawnSync`, which blocks that worker's event loop for its duration | Estimated +3 to 5 s per hook run, ≤ about 10 s per e2e job, ≈ 1 runner-minute per master push. Within every band; hook timeout is 120 s, so a slow migrate under load cannot fail the hook | None needed. If a later story adds more scratch-database specs and a job reaches Warn, the cheaper option is one migrated template database per job (`CREATE DATABASE ... TEMPLATE`) created in `globalSetup`, which removes the Prisma CLI start from every `beforeAll`. Not worth doing now |
| PRF-02 | Info | `e2e/support/qa-nut13.ts:95`, `tests/integration/setup.ts:98` | Local-only hygiene | A worker killed hard (Ctrl-C mid-run, machine sleep) leaves a `nutrelia_test_<hex>` database on the local docker-compose server; nothing sweeps them. Same exposure as the existing nut-13 specs and the integration tests | About 8 MB per orphan on a developer machine; CI is unaffected (container discarded) | Optional follow-up: have `npm run db:up` / housekeeping drop `nutrelia_test_%` databases older than a day. Owner would be developer; no change to this PR |
| PRF-03 | **Major** (CI workflow; **not caused by NUT-225**) | `.github/workflows/ci.yml`, step "Install Playwright browsers" (the `playwright install-deps` branch taken on a cache hit) | §9.2 CI time budget (Act > 14 min, kill 20 min), RISK-014 | The step has no time limit of its own and depends on an `apt-get update` + download from the Ubuntu mirror on every e2e job, even when the browser is cached. On one runner it took 13m21s (22.2 MB at 29.3 kB/s) and the job ended at 19m45s, 15 s short of the 20 min kill, while its twin shard finished in 5m01s | A repeat on a master push would be a timed-out job and a red `master` (RISK-018 rule). It can recur on any e2e job, any engine, without any code change. 9 jobs on a push, so the chance per push is 9 times that of one job | Owner: solution-architect (rule) then developer (change), as a follow-up chore, not part of PR #152. In order of effort: (1) `timeout-minutes: 5` on that step, so a stall fails or retries early instead of eating the job budget; (2) one retry of the step (a shell loop with `timeout 300`, no new action), since a second attempt usually gets a different mirror route; (3) cache the downloaded `.deb` files, or run the e2e job in the Playwright container image so no `apt-get` is needed (the Postgres service container is compatible). Do not raise the job `timeout-minutes` |

## NFR impact
| NFR / budget | Risk from this change | Findings |
|--------------|-----------------------|----------|
| §9.2 CI time budget (e2e ≤ 12 min Green, `quality` ≤ 9 min; #88) | From this change: low. Added ≤ about 10 s per e2e job and ≈ 0 in `quality`. Chromium 1/2 on this PR is 5m01s and `quality` 3m25s (measured). Observed: chromium 2/2 took 19m45s (Act band, near kill), caused by a 13m21s apt download in the install step, not by this change (measured). Risk of recurrence from the workflow: **high until the step is bounded** | PRF-01 (this change), PRF-03 (workflow) |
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
- Verdict: APPROVE WITH COMMENTS (revised; was APPROVE). Findings: Blocker 0, Critical 0, Major 1 (PRF-03, CI workflow, not caused by this PR), Minor 0, Info 2 (PRF-01, PRF-02)
- For master: PRF-03 is a Major by the letter of §9.2 (job above 14 min) but is not caused by NUT-225; rule whether it blocks the story gate (I recommend not) and who owns the follow-up chore. The orchestrator may re-run chromium 2/2 for a clean figure.
- Artefacts written: `docs/06-reviews/NUT-225/performance.md`
- Recommended next agent: orchestrator, to consolidate with the other reviews and QA
