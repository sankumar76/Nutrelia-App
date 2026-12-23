# Review Report — NUT-214 (C83) — Quality, re-review round 3

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 3 (delta, limited to QLT-R2-01 and QLT-R2-02) |
| Diff reviewed | `a11a93a..5a37e7c` on `test/NUT-214-c83-tripwire-v1023` (PR #127): 4 test files, +25 lines. `a11a93a` is a plain master merge (NUT-97) and was not reviewed |
| Commit reviewed | `5a37e7c` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
Both round-2 Minor findings are resolved. **QLT-R2-02:** two self-tests now pin the `expectProblem` guard in both directions, and a comment records why it checks every match (QLT-R2-I1). **QLT-R2-01:** the PR #127 Dev Record now has the corrected Decision 6, AC-3 at 320 of 320 (enforced by the helper and pinned by the self-tests), fix rows for every round-1 and round-2 item, and the CI evidence at `5a37e7c`. The developer hand-off for the pass is on Jira (comment 15548). There are no new Blocker, Critical, Major or Minor findings, only three Info notes.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Targeted unit run at `5a37e7c` | `npx vitest run tests/config/sentry-contract-boot.test.ts` (wt-s2-dev1, read only, working tree clean before and after) | **1 file, 30 passed** (28 in round 2, plus the 2 self-tests) |
| CI at head `5a37e7c` | PR #127 check runs, run 50779013586 | quality (prettier, lint, tsc, `npm test`, build), security, e2e chromium 1/2 and 2/2: all **success** |
| Developer evidence (reported, not re-run) | Locked lint, `tsc --noEmit`, `npm test` | lint 0, tsc 0, 186 files, 5,277 passed, 0 failed (includes NUT-97 tests from the master merge) |
| Not run | Full suite, lint, build, e2e | Excluded by the brief; covered by the CI run above |

## Round-2 findings
| ID | Round-2 issue | Status | Evidence |
|----|---------------|--------|----------|
| QLT-R2-02 | Nothing tested the `expectProblem` guard | **Resolved** | `tests/config/sentry-contract-boot.test.ts:205-210`: the escaped alias import of the init file (a NOT_BOOT problem) given to `expectProblem(…, "T4", "src/lib/x.ts")` must throw `/expectBootProblem/`. The regex matches only the guard's message (`tests/support/sentry-assertions.ts:27-29`), not the `not.toEqual([])` failure at `:24`, so a fixture that stopped producing T4 would not satisfy it by accident. Removing the guard, or breaking `REASON_LABELS` (`:13`) so that NOT_BOOT no longer matches, turns this test red. `:212-218`: an unescaped second `init` in `src/lib/other.ts` (an unlabelled T4 problem) must pass, which pins the guard against over-blocking (for example a guard that throws whenever there is any match). Comment added at `sentry-assertions.ts:25` (QLT-R2-I1). Both tests pass locally |
| QLT-R2-01 | PR Dev Record not updated: Decision 6 wrong, AC-3 at 318/318, no fix rows, no hand-off | **Resolved** | PR #127 body (updated 2026-12-21 11:13Z): Decision 6 now puts the 2 escaped-importer NOT_BOOT cases in scope per PO ruling 15455, keeps the other 7 out, and notes the 10 C73 conversions. The AC-3 row says **320 of 320** (318 + 2), "enforced by the helper and pinned by two self-tests". The fix table maps SEC-01/QLT-01/DEF-037, QLT-02/DEF-038, STD-03…08, SEC-R2-01, QLT-R2-02 and QLT-R2-01 to commits `e7df906`, `ca4937c`, `5a37e7c` and their tests. The quality loop at `5a37e7c` and CI run 50779013586 are recorded. The squash subject replaces the WIP titles (STD-09). Developer hand-off: Jira NUT-214 comment 15548 |

## AC conformance (delta)
| AC | Status | Evidence |
|----|--------|----------|
| AC-1 | Met (unchanged) | Not touched by this delta |
| AC-2 | Met | +2 must-fail PROCESS pairs for `<T>` casts on the write side (`tests/config/sentry-contract-process.test.ts:158-163`, `tests/support/sentry-boot-names.ts:38`). This is SEC-R2-01, owned by reviewer-security. Checked by reading only: without the new `PASS_THROUGH` entry, `writtenThrough` stops at the `TypeAssertionExpression`, so both new cases would be CLEAN and turn red |
| AC-3 | **Met: 320 of 320**, enforced by `expectProblem` and now pinned by tests | QLT-R2-02 row |
| AC-4 | Met | Delta is `tests/` only, +25 / -0 lines. No test removed or weakened |

## New findings (delta only)
| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-------|--------|---------------|----------------------|
| QLT-R3-I1 | Info | `tests/config/sentry-contract-boot.test.ts:212-218` | The "accepts" self-test uses a file with only an unlabelled T4 problem. So a later change from `every` to `some` at `sentry-assertions.ts:26` would still pass it. The new comment at `:25` documents the choice, which was the fix round 2 asked for. | None today | Optional: add a fixture that has both a labelled and an unlabelled T4 problem in one file, and assert that `expectProblem` accepts it | That fixture |
| QLT-R3-I2 | Info | `tests/config/sentry-contract-boot.test.ts:213-216` | The "accepts" fixture is built with the `escaped()` helper but contains no escape. `escaped` is only a builder, so the test works, but the name reads oddly in the "escaped specifiers" describe block. | Readability only | Optional: use `addFiles(makeFile(…))` directly | — |
| QLT-R3-I3 | Info | PR #127 body, Decision 6 | "The other 7 escaped-specifier cases … are other rules (second `init`, T5, T7)" is close but not exact. The 7 are 6 must-fail cases and 1 clean case, and one must-fail case is the T4 outside-src capture, not a second `init`. This matches the wording I suggested in round 2, so it is my imprecision, and none of the 7 carries a boot-order label. | None: the count and the scope ruling are correct | Optional: write "(second `init`, outside-src capture, T5, T7, and one clean case)" | — |

## Issues for other roles
- **orchestrator:** quality has no open findings for NUT-214. The story gate can count quality as APPROVE. Unit evidence at `5a37e7c` is CI run 50779013586.
- **reviewer-security:** SEC-R2-01 cases at `sentry-contract-process.test.ts:158-163` were read here, not verified. Verdict is yours.
