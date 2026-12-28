# DEF-044: master e2e (chromium 2/2) red: nut-98-qa-dev-gate AC6-06 loses its mailbox row because nut-98-qa-dev-render clears the shared `email_outbox` table in another worker

| Field | Value |
|-------|-------|
| Story / AC | NUT-98 / AC-6 (C46, the `/dev/outbox` key gate) and AC-3 (recent rows only) |
| Severity | Sev-2 Major (M4 default; the evidence supports it on delivery impact, not on product risk, see "Severity") |
| Priority | P1 until `master` push CI is green |
| Type | Test (two QA specs share mutable state; no product defect) |
| Status | Verified (fixed by NUT-225, M4 green, 2026-12-22) |
| Found by / date | qa-engineer, 2026-12-22 |
| Build / commit | `master` `66fddf9` (NUT-98 squash, PR #138); PR head `989efa9` has the same tree |
| Environment | GitHub Actions, push run 50957458704, job `e2e (chromium 2/2)`, Ubuntu runner, Postgres 17 service container, `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`, 2 workers, `--shard=2/2`, `E2E_ALL_BROWSERS=true` with `E2E_BROWSER=chromium` |
| Links | Jira NUT-225 (relates to NUT-98), GitHub issue #149 |

## Steps to Reproduce
1. Build the app, start a Postgres, and run `npx playwright test e2e/nut-98-qa-dev-gate.spec.ts e2e/nut-98-qa-dev-render.spec.ts --project=chromium --workers=2 --repeat-each=10`. (Not run locally for this report: the CI evidence below identifies the cause. The command is the proposed reproduction and fix proof.)
2. Whenever the render spec's `beforeAll` (clear and seed) or `afterAll` (clear) lands between the gate spec's `beforeAll` seed and its last test, AC6-06 fails.
3. In CI the order is fixed by the shard's test list and two workers, so the same tree failed on all three attempts of the push run (attempt 1, attempt 2, and attempt 2's own retry #1) and passed in PR run 50949835655.

## Expected Result
`GET /dev/outbox` with the right key answers 200 and lists the gate spec's row `QA98_MAILBOX_SUBJECT_MARKER` (AC6-06).

## Actual Result
`e2e/nut-98-qa-dev-gate.spec.ts:226-231`: status is 200, `expect(answer.body).toContain(SUBJECT_MARKER)` fails at line 229. The page is the correct page for the rows that were in the table at that moment.

## Evidence
- CI log, job 157320456775 (attempt 2): line 1856 `03:12:32.61 ✘ 627 AC6-06 ... (144ms)`, line 1869 `03:12:34.66 ✘ 630 AC6-06 ... (retry #1) (401ms)`; the render spec's tests ran at 03:12:32.43 (AC6-18), 03:12:33.75 (AC3-11, passed) and 03:12:34.47 (AC3-12). Attempt 1 (job 157313352514, 02:53 to 03:00 UTC) failed the same way.
- Error context in report artifact `playwright-report-chromium-2`, initial attempt: the 200 page has a table with exactly two rows, `QA98 shown sink recent` (`2026-12-22T04:00:00Z`) and `QA98 shown synthetic recent` (`2026-12-22T02:00:00Z`). Those are the render spec's rows (`e2e/nut-98-qa-dev-render.spec.ts:27-40`). The gate row (`recentUtc(0, 1)`, 01:00 UTC) is gone.
- Same artifact, retry #1: the page is `No messages yet`. The retry runs in a new worker, so its `beforeAll` seeded again; the render spec's `afterAll` `clearOutbox()` ran after that seed.
- PR run 50949835655 (same tree), job `e2e (chromium 2/2)`: AC6-06 finished at `02:08:49.43`, 0.3 s before the render spec's first test finished (`02:08:49.74`). In the push run it finished 0.2 s after (`03:12:32.61` against `03:12:32.43`). The margin is a few hundred milliseconds, so the outcome follows runner speed, not the tree.

## Root cause
Two spec files write one mutable table, from different workers, in one database.
- `playwright.config.ts` sets `fullyParallel: true`; CI runs 2 workers. Under `fullyParallel` every worker that runs a test of a file runs that file's `beforeAll` and `afterAll` (`e2e/support/variant-server.ts:24-26` says so for the ports).
- `e2e/nut-98-qa-dev-gate.spec.ts:28-33` (`clearOutbox()` then `seedOutbox([...])`), `:41-43` (`clearOutbox()` in `afterAll`), and `e2e/nut-98-qa-dev-render.spec.ts:24-41` and `:44-46` do the same, through `e2e/support/outbox-db.ts:27-29` (`db.emailOutbox.deleteMany()`) on `process.env.DATABASE_URL`, the one CI database.
- Each spec starts its own server (`startVariantServer`, `e2e/support/variant-server.ts:34-61`), but `mainServerEnv()` gives every server the same `DATABASE_URL`, so every server reads the same `email_outbox`. The page lists whatever rows exist (`src/server/services/outbox.ts:23-31`; `src/server/repositories/email-outbox.ts:51-57`).
- The `file`-level `describe.configure({ mode: "serial" })` that `e2e/nut-13-dev-outbox.spec.ts:14` uses does not help: it orders tests inside one file, not across files, and the two NUT-98 QA specs do not set it.

Ruled out (checked against the evidence):
- Time of day, the 7-day window and the seed hours: the page lists rows stamped 02:00 and 04:00 UTC (04:00 is later than the run time), and the window in `listOutboxMessages` has no upper bound and a correct lower one. Both failing runs starting after 02:59 UTC is a coincidence of when the merge happened.
- A push-run or PR-run environment difference: `APP_ENV`, `EMAIL_TRANSPORT`, the shard, the worker count and the test list are the same in both. The only matrix difference is `E2E_ALL_BROWSERS`, and `E2E_BROWSER=chromium` makes the project list the same.
- The newest-100 cut in `listNewestOutboxMessages`: the table held two rows, not 100.
- A product defect: the gate answered 200 behind the key, and the page rendered the rows that were present.

## Severity
Sev-2 is supported, on delivery impact only. It is deterministic on the push tree (3 of 3 attempts), so it is a known failure under D-023 and blocks the next merge to `master`. `master` has been red since the NUT-98 merge, and M4 names a red engine job caused by the change as Sev-2 against NUT-98. It is not a reason to revert NUT-98: the product behaviour is correct and the fix is test-only. User impact: none. Master decides whether to keep Sev-2 or record Sev-3 with the D-023 block.

## Suspected Area
`e2e/nut-98-qa-dev-gate.spec.ts`, `e2e/nut-98-qa-dev-render.spec.ts`, `e2e/support/outbox-db.ts`. Cousins on the shared database: `e2e/nut-13-dev-outbox.spec.ts` (serial in itself, but across files it races with the NUT-98 specs, and with any registration test that writes an outbox row on the main server).

## Proposed fix (test files only, no assertion weakened)
1. **Isolate the data.** In both NUT-98 QA specs give each worker its own database, as NUT-13 QA already does (`e2e/support/qa-nut13.ts` `createScratch()`, which uses `createMigratedDatabase()` from `tests/integration/setup.ts` and a random `nutrelia_test_<hex>` name):
   - `beforeAll`: create the scratch database; pass `DATABASE_URL` and `DATABASE_URL_UNPOOLED` set to its URL in the overrides of `startVariantServer` (the overrides are spread after `mainServerEnv()`, so they win); clear and seed through the scratch client (`scratch.clear()` and `scratch.seed()`, or an optional `db` argument on `clearOutbox` and `seedOutbox` in `outbox-db.ts`).
   - `afterAll`: stop the server, then `scratch.drop()`. Keep the skipped-engine guard of DEF-041 (`(server as VariantServer | undefined)?.stop()`).
   - Keep every assertion as it is: AC6-06, AC3-11 and the rest. The fixtures already use `recentUtc()`, so no clock pinning is needed.
2. **Stop it coming back.** Add a config test in `tests/config/` in the style of `c44-raw-sql-guard.test.ts`: any `e2e/**/*.spec.ts` that imports `clearOutbox` or `seedOutbox` and starts a server against `DATABASE_URL` fails the guard unless it is on an explicit list. The list holds `nut-13-dev-outbox.spec.ts` only (serial, and the one place the main server's own database is the subject). Alternatively move that spec to the scratch pattern too, which also removes its race with registration rows.
3. **Prove it.**
   - Before the fix: `npx playwright test e2e/nut-98-qa-dev-gate.spec.ts e2e/nut-98-qa-dev-render.spec.ts --project=chromium --workers=2 --repeat-each=10` shows failures of AC6-06 or AC3-11 (the race is timing, so repeat it; it is not guaranteed on a fast machine). The new guard test fails on the pre-fix specs.
   - After the fix: the same command passes 10 of 10 on two consecutive runs; the guard test passes; the full `chromium 2/2` shard is green in a PR run and in a `master` push run (M4). All of it goes through the shared lock (`locked3.sh`) and needs `npm run build` first.
4. Review scope: `e2e/` and `tests/config/` only. No change to `src/`.

## Fix & Verification
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-22 | `61b6073` (PR #152, squash `cbda769` on `master`): each NUT-98 QA spec owns a scratch database, its server on it, seeds through it and drops it in `afterAll`; no `expect(` changed. Proof (D-067 (2)(d)): 130 of 130 passed twice, Chromium, `--repeat-each=10 --workers=2`; the unfixed specs gave 9 failed of 130 |
| Regression test added (guard) | developer | 2026-12-22 | `tests/config/e2e-outbox-isolation-guard.test.ts`, 10 cases; QA check: 10 of 10 on the fix, 3 failed and 7 passed on the pre-fix specs (NUT-225 report section 2) |
| Verified | qa-engineer | 2026-12-22 | PR level: NUT-225 report `docs/07-qa/NUT-225-test-report.md`, full 3-engine run `--retries=0 --workers=2` on `61b6073`, 0 NUT-98 failures. **M4 (D-070 (5)): master push run 51160736873 on `cbda769` is green in all 11 jobs** (quality, security, chromium 1/2 and 2/2, firefox 1/4 to 4/4, webkit 1/3 to 3/3). Chromium 2/2, the job that failed in run 50957458704: AC6-06 (`nut-98-qa-dev-gate.spec.ts:208` and `:233`), AC6-18 (`nut-98-qa-dev-render.spec.ts:56`, `:69`), AC3-11 (`:84`), AC3-12 (`:104`) all passed, 730 passed in the job, no flaky, no retry. Firefox 4/4 and WebKit 3/3: the render cases passed, the gate spec skipped by design (DEF-041). Status set to Verified and closed |
