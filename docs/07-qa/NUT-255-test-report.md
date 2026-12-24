# Test Report: NUT-255 (DEF-045) with NUT-96 (DEF-023), heavy-loop e2e specs time out at 30 s

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `4bf4290` on `fix/NUT-255-NUT-96-heavy-loop-timeouts` (PR #165), base `01f4dcf` |
| Environment | Windows 11 Pro, `next build` and `next start`, `APP_ENV=ci`, private database on `nutrelia-db`, Playwright Chromium, Firefox and WebKit, `--retries=0`, no `--timeout`, team lock `build-lock-3` |
| Date | 2026-12-24 |
| Test design | `docs/07-qa/NUT-255-test-cases.md` (commit `d3376de`); margin assumption A-1 confirmed by the product owner (consistency report 8.24) |
| **Recommendation** | **NONE YET: interim report.** Only the static checks are done. Do not use this file for the story gate |

## Summary

Interim. The static checks pass: the change is test-only, no assertion or data is lost and no global timeout changes. No B run, mutant or regression of mine has run on this head yet; verification paused at 10:51 on 2026-12-24 for critically low memory.

## Verification matrix

| Pass criterion | Result | Evidence |
|----------------|--------|----------|
| PC-1 margin: every test in F1 to F5 at most two thirds of its effective timeout (60 s of 90 s) | Not run yet | B1 JSON durations, table below |
| PC-2 three engines, two workers, two consecutive runs, 0 failed | Not run yet | B1 |
| PC-3 three engines, one worker | Not run yet | B3 |
| PC-4 assertions unchanged, same data | Pass | A1, A2, A3 |
| PC-5 no global timeout change | Pass | A4 |
| PC-6 test-only diff | Pass | 5 files under `e2e/`; `git diff --stat 01f4dcf...4bf4290` |
| PC-7 CI | Partly | PR CI on `4bf4290` (run 51551157689): quality, security, Chromium 1/2 and 2/2 green, 1498 passed, no flaky mark. Pull request CI runs Chromium only, so the three browser jobs of PC-7 run only on the push to `master` |
| PC-8 no regression, three engines | Not run yet | B5 |

## Static checks (A1 to A5, A7)

| ID | Result |
|----|--------|
| A1 assertions | Pass. No line holding an assertion, axe filter or tag list is removed or changed. The only moved code is the AC10 loop body, identical after the split |
| A2 data | Pass. AC10: 2 themes x 3 paths x 9 boundary widths, 54 page loads per engine, as before. F1, F4 and F5 bodies are unchanged |
| A3 inventory | Pass. `--list` over the five files, three engines: base 279, head 291. The only titles that differ are the 2 AC10 tests per engine, each replaced by 3 (`light` or `dark` x Diary, not-found, unknown URL). No `skip`, `fixme` or `test.fail` added; the DEF-012 `test.fail` is unchanged |
| A4 no global timeout | Pass. No config, workflow, script or shared helper changes; no `timeout` option added. `test.slow()` appears in five places, each with a DEF comment |
| A5 gates | Lint and `tsc` exit 0 at G5 (orchestrator, `4bf4290`); QA re-run pending |
| A7 wrong-password submits | Pass. Test bodies of F1 and F4 are unchanged, so the count is the same as on the base |

## A6: mutants (scratch worktree, never committed; Chromium)

| Mutant | Family | Result |
|--------|--------|--------|
| Not run yet | | |

## B runs

Not run yet.

### Margin (PC-1): slowest tests per engine

Not measured yet.

## Review items

- C-01 (file-wide `test.slow()` in `nut-19-qa-age-gate`): timing evidence pending.
- I-01 (test plan line 71): done, the scoped `test.slow()` exception is recorded in `docs/07-qa/test-plan.md` section 10.
- I-02 (`nut-19-age-gate.spec.ts:188`): that failure was a 5 s `toHaveURL` wait, not the 30 s test timeout, so `test.slow()` cannot affect it. Ruling on NUT-96 pending run evidence.

## Defects

| ID | Title | Severity | Status |
|----|-------|----------|--------|
| DEF-045 | nut-18-qa-shell axe loop times out on WebKit | Sev-4 (test) | Open (verification not finished) |
| DEF-023 | Heavy-loop specs time out with two workers | Sev-4 (test) | Open (verification not finished) |

New defects: none so far.

## Residual risks and notes

- To be completed with the run results.
