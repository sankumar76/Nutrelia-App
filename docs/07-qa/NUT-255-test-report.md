# Test Report: NUT-255 (DEF-045) with NUT-96 (DEF-023), heavy-loop e2e specs time out at 30 s

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | Changed-spec runs and mutants: `7eafbf7`. Full regression and `npm test`: `f54b6ff` (`7eafbf7` plus `origin/master` `9d2909d`, NUT-256). Branch `fix/NUT-255-NUT-96-heavy-loop-timeouts`, PR #165. The five changed specs are identical on both |
| Environment | Windows 11 Pro, `next build` and `next start`, `APP_ENV=ci`, private database on `nutrelia-db`, Playwright Chromium, Firefox and WebKit, `--retries=0`, no `--timeout`, team lock `build-lock-3` |
| Date | 2026-12-27 |
| Test design | `docs/07-qa/NUT-255-test-cases.md` (commit `d3376de`, branch `qa/S3-defects-test-design`); margin assumption A-1 confirmed by the product owner (consistency report 8.24) |
| **Recommendation** | **ACCEPT** (NUT-255 and NUT-96). One new pre-existing Sev-4 test defect, DEF-047, is left open |

## Summary

The fix works. The heavy-loop tests no longer time out on any engine, at one or two workers or over three WebKit repeats, and the slowest used 52 % of the new timeout. The change is test-only, loses no assertion or data, and each family still catches a seeded fault. The full three-engine regression passed with 0 failures, as did `npm test`. One single-worker run had one failure that is not a timeout; it fails at the same rate without this change and is filed as DEF-047.

## Verification matrix

The two defects have no AC IDs; their "Expected Result" is the acceptance condition, broken into PC-1 to PC-8 by the test design.

| Pass criterion | Result | Evidence |
|----------------|--------|----------|
| PC-1 margin: every test in F1 to F5 at most two thirds of its effective timeout (60 s of 90 s) | Pass | Slowest in any run: 46.8 s of 90 s (52 %), WebKit AC9-03. No test over two thirds in B1, B3, B6 or B5 (B5: at most 20.8 s) |
| PC-2 three engines, two workers, two consecutive runs, 0 failed | Pass | B1a and B1b: 280 passed, 11 engine skips, 0 failed each |
| PC-3 three engines, one worker | Pass for timeouts; 1 other failure, not caused by this change | B3: 279 passed, 11 skipped, 1 failed: WebKit AC10 / G-02 page error, 6.6 s, no timeout. Same rate on the base spec (DEF-047) |
| PC-4 assertions unchanged, same data | Pass | A1, A2, A3 |
| PC-5 no global timeout change | Pass | A4 |
| PC-6 test-only diff | Pass | Against `origin/master` the only non-document changes are the 5 specs under `e2e/` |
| PC-7 CI | Pass for the PR jobs; three-engine part due on `master` | Run 52175045093 on `f54b6ff`: quality, security, Chromium 1/2 and 2/2 green, 1582 passed, 11 skipped, 0 failed, no flaky mark. Pull request CI runs Chromium only; the three browser jobs run on the push to `master` |
| PC-8 no regression, three engines | Pass | B5 |

| Defect | Expected result | Result |
|--------|-----------------|--------|
| DEF-045 (NUT-255): axe loop well inside the timeout, also with one worker | F1 passes on WebKit with margin | Pass: WebKit F1 at most 20.0 s of 90 s with two workers, 8.4 s with one |
| DEF-023 (NUT-96): heavy-loop specs green with two workers in every engine | F2 to F5 pass, no load timeout | Pass, with the `nut-19-age-gate` ruling under I-02 |

## Static checks (A1 to A5, A7)

| ID | Result |
|----|--------|
| A1 assertions | Pass. No line holding an assertion, axe filter or tag list is removed or changed. The only moved code is the AC10 loop body, identical after the split |
| A2 data | Pass. AC10: 2 themes x 3 paths x 9 boundary widths, 54 page loads per engine, as before. F1, F4 and F5 bodies are unchanged |
| A3 inventory | Pass. `--list` over the five files, three engines: base 279, head 291. The only titles that differ are the 2 AC10 tests per engine, each replaced by 3 (`light` or `dark` x Diary, not-found, unknown URL). No `skip`, `fixme` or `test.fail` added; the DEF-012 `test.fail` is unchanged |
| A4 no global timeout | Pass. No config, workflow, script or shared helper changes; no `timeout` option added. `test.slow()` appears in five places, each with a DEF comment |
| A5 gates | Pass on `f54b6ff`: `npm run lint` exit 0, `npx tsc --noEmit` exit 0, `npm run build` exit 0 |
| A7 wrong-password submits | Pass. Test bodies of F1 and F4 are unchanged, so the count is the same as on the base. No login or sign-up throttle event in any run of the five changed specs (B1, B3, B6) |

## A6: mutants (scratch worktree, never committed; Chromium, 5 specs, 97 tests)

| Mutant | Family | Result |
|--------|--------|--------|
| A: unnamed button while a form has field errors | F1 `/login` empty-errors state | Killed: 4 of 4 axe tests fail at the second axe run (line 247) |
| A | F4 login axe | Killed: fails at the errors axe run (line 153) |
| A | F5 register, `invalid` state | Killed: 6 of 6 AC8-07 tests fail with `button-name` |
| A: 2000 px body on pages with no password box | F2 no sideways scroll | Killed: 6 of 6 split tests and the fluid sweep fail |
| B: unnamed button only after a server refusal | F1 wrong-credentials state | Killed: 4 of 4 fail at the third axe run (line 255); the first two states pass |
| B | F4 login axe | Killed: fails at the wrong-credentials axe run (line 157) |
| C: wrong menu cookie on the second toggle | F3 remembered menu state | Killed: AC9-03 fails after the reload (width 64, expected 224); 96 other tests pass |

Totals: A 24 failed, 73 passed; B 5 failed, 92 passed; C 1 failed, 96 passed. Mutant C was added because in mutant A the wide body failed AC9-03 before the cookie was reached. Each mutant was restored after its run.

## B runs (five changed specs, three engines unless stated)

| Run | Condition | Passed | Failed | Skipped | Duration |
|-----|-----------|--------|--------|---------|----------|
| B1a | 2 workers | 280 | 0 | 11 | 11.6 min |
| B1b | 2 workers, consecutive | 280 | 0 | 11 | 15.6 min |
| B3 | 1 worker | 279 | 1 (DEF-047) | 11 | 16.8 min |
| B6 | WebKit only, 2 workers, `--repeat-each=3` | 261 | 0 | 30 | 12.3 min |

The expected failures marked `test.fail` in the specs (DEF-012 and others) count as passed.

### Margin (PC-1): slowest changed test per engine, seconds of the 90 s slow timeout

| Engine | B1a | B1b | B3 | B6 |
|--------|-----|-----|----|----|
| Chromium | 9.0 | 10.1 | 9.2 | not run |
| Firefox | 19.4 | 25.5 | 13.2 | not run |
| WebKit | 22.9 | 46.8 | 15.7 | 19.2 |

WebKit AC9-03 took 46.8 s in B1b, so it would have timed out at the old 30 s: the `test.slow()` on that describe is needed. The optional base "before" run (B4) and the four-worker run (B7) were not done.

## B5: full regression, three engines, 2 workers, `--retries=0`

Run on `f54b6ff` (with `origin/master` NUT-256 merged), `npm run test:e2e -- --workers=2 --retries=0`, 4,779 tests, 1 h 55 min: **4,225 passed, 0 failed, 0 flaky, 554 skipped** (in-code engine and opt-in skips).

| Engine | Passed | Failed | Skipped |
|--------|--------|--------|---------|
| Chromium | 1,582 | 0 | 11 |
| Firefox | 1,337 | 0 | 256 |
| WebKit | 1,306 | 0 | 287 |

The count agrees with CI on the same head (1,593 per engine; Chromium 1,582 passed, 11 skipped). No base run of the whole suite was made on this day; with 0 failures there is nothing to compare. The split adds 4 tests per engine (12 in all), as counted in A3.

Slowest changed test in this run: WebKit AC8-07, 20.8 s of 90 s. Two tests outside this change used more than two thirds of the default 30 s and are worth watching: `keyboard.spec.ts:26` "Not found" at 360 px (Firefox, 21.7 s) and `nut-18-logout-more.spec.ts:73` (WebKit, 21.2 s).

## `npm test`

On `f54b6ff`: 229 test files passed; **6,517 tests passed, 0 failed, 1 todo**; 7.7 min. Coverage: statements 98.48 %, branches 94.14 %, functions 100 %, lines 99.28 %.

## Review items

- **C-01** (file-wide `test.slow()` in `nut-19-qa-age-gate`): accepted with the reason recorded. In the five changed-spec and regression runs, only AC8-07 cases passed 20 s (two thirds of the default 30 s), up to 26.1 s on WebKit; no other case of the file did. History still justifies the file scope: in the NUT-225 Firefox run the AC2-01 "taken email and User ID" case, outside AC8-07, timed out at 33.5 s. Narrowing it to two describes is optional.
- **C-02, C-04** (CI time budget for hung slow tests; comment wording): no QA evidence against them; follow-up issues as the consolidated review says.
- **I-01** (test plan): done, the scoped `test.slow()` exception is recorded in `docs/07-qa/test-plan.md` section 10.
- **I-02** (`nut-19-age-gate.spec.ts:188`): **settled, no change needed for this fix.**

### I-02 ruling

The failure in the NUT-225 Firefox run (2026-12-22) was the 5 s `toHaveURL` wait after the second submit, which received the intermediate `/diary`. It was not the 30 s test timeout (the test ran 24.8 s), so `test.slow()` could not change it, and it is not part of the heavy-loop timeout family.

| Evidence (2 workers, three engines) | Result |
|-------------------------------------|--------|
| The real test, `--repeat-each=15` | 45 of 45 passed |
| A scratch probe with the same steps that times that wait, 15 per engine | 45 of 45 passed |
| Wait from submit to the dated Diary, median / maximum, against the 5,000 ms limit | Chromium 1,724 / 3,318 ms; Firefox 2,317 / 3,108 ms; WebKit 1,120 / 1,620 ms |
| Full regression B5 | Passed in all three engines (3.8 s, 4.6 s, 3.5 s for the whole test) |

The one failure is put down to a loaded machine (that run was a 2 h 17 min chain under the low-memory warning) and it passed alone on the same head. NUT-96 may close with this case recorded as not reproduced. The wait has less than 2 s spare on Chromium and Firefox here, so a heavily loaded machine can still exceed it; if it recurs, raise a new defect against that URL wait.

## Non-functional checks

| Check | Method | Result |
|-------|--------|--------|
| Performance timing | No product code changes; test durations above | Not applicable to the product |
| Security smoke | Diff review (no `src/`, config, dependency or secret change); CI security job | Pass |
| Accessibility | The axe assertions of F1, F4 and F5 are unchanged and catch a seeded violation (mutants A and B) | Pass |

## Exploratory notes

Charter: find out whether the one non-timeout failure belongs to this change (about 20 minutes). The saved trace shows a `/diary?_rsc=` router prefetch, answered 200, cancelled by the test's next `goto`; WebKit reports the cancelled fetch as a page error. Run alone 20 times each on one build, the head spec and the base spec both failed 5 times. It is a separate, older test race: DEF-047.

## Defects

| ID | Title | Severity | Status |
|----|-------|----------|--------|
| DEF-045 (NUT-255, #157) | `nut-18-qa-shell` axe loop times out on WebKit | Sev-4 (test) | Recommend **Verified**; close after merge and a clean three-engine run on `master` |
| DEF-023 (NUT-96, #75) | Heavy-loop specs time out with two workers | Sev-4 (test) | Recommend **Verified**; close after merge and a clean three-engine run on `master` |
| DEF-047 (NUT-259, #170) | New: AC10 / G-02 page error on WebKit when a prefetch is cancelled by navigation | Sev-4 (test) | Open; pre-existing, not a blocker for this story |

## Residual risks and notes

- **DEF-047 on `master`:** the three-engine push run can show it on WebKit (CI retries once, so a flaky mark is more likely than a red job; the Linux rate is not measured). It does not count against the timeout fix.
- **PC-3 wording:** "0 failed" was not met literally in B3. QA accepts it for the reason above; the gate owner should see this, and DEF-047 is a Sev-4 being deferred, so the lean auto-pass rule does not apply on its own.
- **PC-7:** the Firefox and WebKit CI jobs have not run; they run on the push to `master`.
- **Masked slowness:** a slowdown of up to about three times in these flows would no longer fail the specs (review I-06), and a hung slow test holds a worker longer (C-02).
- **Shared machine:** durations of the same test differed by up to two times between runs.
- **Not run:** B4 (base "before" picture) and B7 (four workers), both information only.
- **Housekeeping:** the scratch worktree `wt-s3-qa255-scratch` is still there with two untracked probe specs under `e2e/`; removing them was refused by the permission system.

### Proposed defect file updates (the current DEF-023 and DEF-045 files are on `docs/NUT-1-status-sprint-02`)

| Defect | Fixed | Verified | Note to add |
|--------|-------|----------|-------------|
| DEF-045 | developer, 2026-12-23, `d531117` | qa-engineer, 2026-12-27, `f54b6ff` | Existing test, same assertions; WebKit at most 20.0 s of 90 s |
| DEF-023 | developer, 2026-12-23, `d531117` and `4bf4290` | qa-engineer, 2026-12-27, `f54b6ff` | File-wide `test.slow()` in `nut-19-qa-age-gate` because AC2-01 also hit 30 s (C-01). `nut-19-age-gate.spec.ts:188` was a 5 s URL wait, not reproduced in 45 runs or the full regression (I-02). The two cases of NUT-16 round 2 were never identified (OP-1); the whole file is covered |
