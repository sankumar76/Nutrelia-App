# Test Report: NUT-225 (DEF-044) NUT-98 QA outbox specs isolated per worker

| Field | Value |
|-------|-------|
| Tester | qa-engineer (independent check; the fix was written by the developer) |
| Build / commit | PR #152, head `61b607308ca238f911ab2e55c677898fadbf4f93` on `fix/NUT-225-outbox-spec-isolation`: one commit on `66fddf9`, three files (`e2e/nut-98-qa-dev-gate.spec.ts`, `e2e/nut-98-qa-dev-render.spec.ts`, new `tests/config/e2e-outbox-isolation-guard.test.ts`), no `src/`. `origin/master` is `92e683b`, which differs from `66fddf9` by docs only |
| Environment | Fresh detached worktree `wt-qa225` at the head (tree `23ed4321...`, `git status` clean at chain start), `npm ci`, one `locked3.sh` hold (12:49:59 to 15:07:04), private database `nutrelia_e2e_qa225` (re-created per engine), port 3325, `APP_ENV=ci`, `--workers=2 --retries=0`, Windows 11, local Postgres 17 container |
| Date | 2026-12-22 |
| **Recommendation** | **ACCEPT.** All three D-067 (2) proofs hold. No open Sev-1 or Sev-2. No new defect. One Firefox load-timeout cluster in NUT-19 specs (existing DEF-023 family) passed on re-run at one worker (section 5) |

## 1. D-067 (2) terms, one by one
| Term | Requirement | Result | Evidence |
|------|-------------|--------|----------|
| (a) Scope | `e2e/` and `tests/config/` only, no `src/` | Met | `git diff --stat 66fddf9 HEAD`: 3 files, +95 / -10, all under `e2e/` and `tests/config/` |
| (b) Nothing weakened | No assertion removed or weakened; no `skip`, `fixme`, `fail` added | Met | `git diff 66fddf9 HEAD -- e2e \| grep -E "^[-+].*(expect\(\|skip\|fixme\|\.fail\|waitForTimeout\|retries\|timeout)"` returns only `test.setTimeout(120_000)` (added in each `afterAll`, which now drops a database) and comment lines. No `expect(` line is added, removed or changed. The changes are imports, `createScratch()`, two `DATABASE_URL*` overrides, `scratch.seed`, `scratch?.drop()` |
| (c) Guard test, red then green | Fails on the pre-fix specs, passes on the fix; `nut-13-dev-outbox.spec.ts` alone on the allow-list; its cross-file race becomes a `follow-up` issue (QA) | Met | Section 2. Follow-up issue filed: **#155** |
| (d) Proof | Two specs pass `--repeat-each=10 --workers=2` on Chromium twice in a row, under the lock | Met by the developer's runs, checked below; not repeated by QA (section 3) | `fix225-chain.log` |
| (e) Three engines | Full e2e suite on all three engines, `--retries=0`, on the fix head | Met with one classified cluster | Section 4 and 5 |
| (f) Gate | Four reviews plus QA | QA part: this report | Reviews are by others |
| (g) CI | M1: PR CI green on the exact head | Met: run 51124160365 on `61b6073`: `quality`, `security`, `e2e (chromium 1/2)` and `e2e (chromium 2/2)` all `pass` (2/2 is the shard that failed on `master`). M4 (first `master` push run after the merge, 11 jobs) is still to come | `gh pr checks 152` |

## 2. Guard test: red, then green (scratch only, nothing committed)
| Tree | Command | Result |
|------|---------|--------|
| Head `61b6073` | `npx vitest run tests/config/e2e-outbox-isolation-guard.test.ts --coverage.enabled=false` | 1 file, **10 of 10 passed** |
| Head with the two NUT-98 specs replaced by `git show 66fddf9:<path>` (scratch edit in `wt-qa225`, then `git checkout HEAD -- e2e`; `git status` clean again) | same | **3 failed, 7 passed**: (1) "only the listed specs use the shared-database outbox helpers" (received also `nut-98-qa-dev-gate.spec.ts` and `nut-98-qa-dev-render.spec.ts`); (2) and (3) "owns a scratch database for its server and its rows" for each spec (`createScratch()` not found) |

The 7 sensitivity cases (the pattern flags `clearOutbox`, `seedOutbox`, `withOutboxDb`, and leaves `scratch.clear` / `scratch.seed` and `recentUtc` imports alone) pass in both states, so the guard is not vacuous. It is a source-text guard: it proves the pattern is present, not that the data are isolated at run time. The run-time proof is section 3 and 4.

## 3. D-067 (2)(d): do the developer's two passes meet it?
Yes. From `.claude/tmp/fix225-chain.log` and the worktree state:
- Command: `npx playwright test e2e/nut-98-qa-dev-gate.spec.ts e2e/nut-98-qa-dev-render.spec.ts --project=chromium --workers=2 --repeat-each=10`, Chromium, 2 workers.
- Under the lock: the log starts `[locked3] fix225 start 11:58:32`.
- Twice in a row: `after1` 12:17:04 `130 passed (5.2m)`, `after2` 12:22:17 `130 passed (4.6m)`, both exit 0, 0 failed.
- On the head's code: the two specs were restored at 12:17:04 (file mtime) just before `after1`; the commit was made at 12:31:51; `wt-s2-fix225` is clean and its `HEAD^{tree}` equals `23ed4321...`, the same tree as the head QA tested. The build was made from the same `src` (equal to `66fddf9`).
- The race reproduced before the fix: the `BEFORE` step on the unfixed specs gave 9 failed, 121 passed (AC6-06 x8, AC3-11 x1). So 130 of 130 twice is a real change, not a quiet run.
QA did not repeat it. In addition, the QA three-engine run below ran both specs once each on all engines with 2 workers: gate 9 of 9 on Chromium, render 4 of 4 on Chromium, Firefox and WebKit (the gate spec skips Firefox and WebKit by design, 9 skipped each).

## 4. Automated results (QA, one locked chain, head `61b6073`)
| Suite | Command | Total | Passed | Failed | Flaky / retried | Skipped | Duration |
|-------|---------|-------|--------|--------|-----------------|---------|----------|
| Lint | `npm run lint` | | exit 0 | 0 | | | 2.5 min |
| Type-check | `npx tsc --noEmit` | | exit 0 | 0 | | | 0.5 min |
| Vitest, full | `npm test -- --maxWorkers=2` (coverage gate on) | 202 files, 6,026 tests | **6,025** | **0** | | 1 todo | 770 s |
| Build | `npm run build` | | exit 0 | | | | |
| e2e **Chromium**, full | `E2E_ALL_BROWSERS=true E2E_BROWSER=chromium npx playwright test --retries=0 --workers=2` | 1,470 | **1,459** | **0** | 0 / 0 | 11 | 21.1 min |
| e2e **Firefox**, full | same, `firefox` | 1,470 | **1,238** | **8 (classified in section 5)** | 0 / 0 | 224 | 52.0 min |
| e2e **WebKit**, full | same, `webkit` | 1,470 | **1,215** | **0** | 0 / 0 | 255 | 46.2 min |
| Firefox re-run of the 8 failures' two files | `E2E_BROWSER=firefox npx playwright test e2e/nut-19-age-gate.spec.ts e2e/nut-19-qa-age-gate.spec.ts --retries=0 --workers=1` | 40 | **40** | **0** | 0 / 0 | 0 | 2.2 min |

Raw JSON checked, not only the console: `config.workers` is 2 and `retries` is 0 on every project; 78 spec files per engine; no test with `retry > 0`; `errors: []`. "Passed" counts the expected results, which include the known `test.fail` waivers (they print as a cross in the list reporter): Chromium 5 (nut-13-qa-gate AC5-02 x2 DEF-016, nut-14-qa-toast AC3-14 DEF-005, nut-15-qa-no-sideways-scroll AC10-04, nut-15-qa-routes `/diary/not-a-date`), Firefox 2 and WebKit 2 (DEF-005 and AC10-04). All are existing waivers under D-022 (1), none added by this PR. Skips are by design (engine-specific specs).

Regression against the developer's record: the two files that timed out under load in the developer's `npm test` (`tests/integration/auth-login.test.ts`, `tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts`) both passed here in the full run, so the developer's open question is closed.

## 5. The 8 Firefox failures (not caused by this change)
All 8 are in two NUT-19 specs and none touches the outbox, the NUT-98 specs, `qa-nut13.ts` or `outbox-db.ts`. The PR changes no `src/` and no file those specs import.
| Test | Result in the full run | Error |
|------|------------------------|-------|
| `e2e/nut-19-age-gate.spec.ts` AC-2, AC-8 "a minor is blocked, politely, with nothing stored > fixing the date and submitting again creates the account" | failed, 24.8 s | `expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/)` timed out at 5 s; received `http://localhost:3325/diary` |
| `e2e/nut-19-qa-age-gate.spec.ts` AC2-01, AC2-03, AC7-03 "the block is the same sentence for a taken email and User ID (AC-6, no enumeration)" | timed out, 33.5 s | `Test timeout of 30000ms exceeded.` |
| `e2e/nut-19-qa-age-gate.spec.ts` AC8-07, X-04 "axe, widths and CSP in the three Register states": light 320, light 360, light 1440, dark 320, dark 360, dark 1440 px (6 tests) | timed out, 34.2 to 37.9 s | `Test timeout of 30000ms exceeded.` |

Classification: load timeouts, DEF-023 family (Sev-4, test type, Jira NUT-96, GitHub #75). C61 / D-035 (2) already extend DEF-023 to `nut-19-qa-age-gate`. The pre-recorded rule in the test plan (section "Three engines") says to re-run failures at `--workers=2` or less before classifying. The full run already used 2 workers, so I re-ran both files on Firefox at `--workers=1` under the lock: **40 of 40 passed**. The one case that is not a bare timeout (the `/diary` URL after 24.8 s, first listed) also passed alone, which fits a slow registration on a loaded machine. Free commit memory read about 5.2 GB at 14:10, down from 8.2 GB. Not a new defect, nothing opened, nothing fixed. If it appears on the `master` push matrix it falls under the DEF-023 condition and C61.

## 6. Acceptance verification (DEF-044 "Proposed fix" and D-067 (2))
| Item | Test(s) | Result | Evidence |
|------|---------|--------|----------|
| Each NUT-98 QA spec has its own migrated database, its server on it, seeds through it, drops it in `afterAll`, keeps the DEF-041 skipped-engine guard | Gate spec 9 tests (incl. AC6-06), render spec 4 tests (incl. AC3-11, AC3-12, AC6-18) | Pass | Chromium 13 of 13; Firefox and WebKit render 4 of 4 each, gate 9 skipped by design; developer's 130 of 130 x2 (section 3) |
| No scratch database left behind | `pg_database` list before and after the chain | Pass | Identical 87-name list before and after (`qa225-db-before.txt`, `qa225-db-after.txt`); my private DB dropped |
| It cannot come back unnoticed | Guard test, 10 cases | Pass | Section 2 |
| Nothing weakened | Diff scan | Pass | Section 1 (b) |
| CI on the exact head | PR run 51124160365 | Pass | Section 1 (g) |

## 7. Non-functional and exploratory
- **Security smoke:** test-only change, no route, no data path, no secret. The scratch helper `createMigratedDatabase()` refuses non-local hosts; the changed specs add no credential (the URL is a generated `nutrelia_test_<hex>` database on the server `DATABASE_URL_UNPOOLED` names). The gate spec's wrong-key and no-key cases (AC6-07, AC6-10 to AC6-12, SEC-03) still pass on Chromium.
- **Performance:** each worker now runs `prisma migrate deploy` once per spec file in `beforeAll` (about 6 migrations). Both specs finished inside their 120 s hook budget in every run; the developer measured 130 tests in 4.6 to 5.2 min with 2 workers.
- **Accessibility:** unchanged (no UI). The render spec's axe cases pass on all three engines.
- **Exploratory notes (read-only review of the diff and the runs, no extra session):** the guard matches three helper names only (R1; reasoned from the source, not run). On a skipped engine the gate spec's `afterAll` runs with `scratch` and `server` unset and does not throw: Firefox and WebKit show 9 skipped and no hook error (the DEF-041 case).

## 8. Residual risks
| ID | Risk | Judgement |
|----|------|-----------|
| R1 | The guard is a name match on three helpers. A new helper or a raw `PrismaClient` on `DATABASE_URL` that writes `email_outbox` would pass it | Accepted. Same limit as `c44-raw-sql-guard`. Not a defect |
| R2 | `nut-13-dev-outbox.spec.ts` still clears and reads the main database in one worker while other workers register users | Tracked in **#155** (follow-up, D-067 (2)(c)). It blocks nothing unless it fails (D-023). It did not fail in any of the three full runs |
| R3 | The fix is proven on a local run and on PR CI. The race followed runner speed on CI | M4 is the backstop: the first `master` push run after the merge must be green in all 11 jobs, then NUT-98 closes under D-066 (5) and M5 |
| R4 | DEF-023 timeouts on Firefox under 2 workers recur on this machine | Existing, Sev-4, tracked (#75). Re-run alone passed |

## 9. Defects
None new. Sev-1: 0. Sev-2: 0 open (DEF-044 itself is verified fixed on this head, pending M4 on `master`). Sev-3: 0. Sev-4: 0 new (DEF-023 is existing and was not changed). Follow-up issue: #155.

## 10. Housekeeping
Servers and browsers of the two chains stopped (nothing listening on 3325; the chromium, firefox and webkit processes belong to the Playwright runs and exited with them). Private database `nutrelia_e2e_qa225` dropped. The lock was held only through `locked3.sh` and released by it (`build-lock-3` absent, queue empty). Worktree `wt-qa225` is left in place, clean, for the housekeeper.

## Hand-off
- Recommendation: **ACCEPT**, Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0 new.
- Conditions not QA's to waive: M4 (first `master` push run all green) before NUT-98 moves to Done.
