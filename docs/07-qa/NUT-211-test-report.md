# Test Report: NUT-211 C82: Sentry tripwire v1.0.21 rules, test-only (PR #120)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `dbb2166` on `test/NUT-211-c82-tripwire-v1021` (PR #120; CI run 49746594702 green on that head). QA adds `tests/acceptance/nut-211/` and this report on top |
| Environment | Windows 11, Node 24, Vitest 5.1.2; worktree `wt-s2-dev1`; one worker; synthetic in-memory fixtures only (no DSN, key or personal data). No build, no e2e (test-only change; CI ran both) |
| Date | 2026-12-16 |
| **Recommendation** | **ACCEPT.** All 10 ACs verified; 0 defects; 0 open Sev-1/2/3/4. See "Limits" for what was not run |

## Summary
Black-box verification of the v1.0.21 boot-order rules in the Sentry tripwire (`sentryContractProblems`, architecture section 8 T4). I wrote 208 new tests from the ten ACs and architecture section 8 T4 / 16 v1.0.21, not from the developer's fixtures: 14 pass cases and 33 must-fail guard shapes (AC-1, AC-2), the real `src/instrumentation.ts` read from disk with the import added and 7 single-fault mutants of it (AC-3), 2 x 12 pass and 2 x 35 must-fail `getEnv()` placements and catches (AC-4, AC-5), 6 pass and 20 must-fail bindings (AC-6), `instrumentation-node.ts` in 6 reference forms x 2 layouts plus 4 other path variants (AC-7). Every must-fail asserts that a T4 problem names the file, the import's line and "architecture section 8 T4 (v1.0.21)" (AC-10). All pass at `dbb2166`; the developer's tests and every earlier tripwire test still pass.

## AC Verification Matrix
Test files: `tests/acceptance/nut-211/c82-guard.test.ts` (guard), `c82-getenv.test.ts` (getEnv), `c82-boot-modules.test.ts` (node module, messages), helper `c82-fixtures.ts`. Developer tests: `tests/config/sentry-contract-{guard,env,boot}.test.ts`.

| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 shapes (a) and (b) accepted | `c82-guard` "AC-1" (14): (a) `===`, `==`, literal first both ways, bracket access, import in a nested block; (b) `!==`, `!=`, literal first both ways, bracket access, `{ return; }` block, guard not first in the body, statements between guard and import; error guessing (+5): single quotes (3), (a) with an else that holds no import, `getEnv()` before the early return; arrow `register` in both shapes | Equivalence partitioning, operator and operand-order combinations | Pass | 14 + 7 tests green (the 7 are in the 10 "error guessing" tests, 3 of which are must-fail) |
| AC-2 guard must-fail | `c82-guard` "AC-2" (33): comma guard (x2), `!== "edge"`, `!= "edge"`, `=== "edge"` return, `!== "edge"` return, guard that logs, empty, throws, returns a value, returns `undefined`, block with more than a return, with `else`, in a nested block (x2), import before the guard, R through a variable (x2), destructuring, alias of `process.env`, import in the else, `!(R === ...)`, other operand `"node"`, `"Nodejs"`, `"nodejs "`, template literal, constant; `process.env?.`, `as string`, wrong name, computed name, `&&` with another test, no guard. Error guessing: expression-bodied arrow, arrow with no guard, CRLF line numbers | Error guessing, boundary on the literal and the operator | Pass | Each: `^T4 .* src/instrumentation.ts:<import line>: ... section 8 T4 (v1.0.21)` |
| AC-3 real file passes | `c82-guard` "AC-3" (10): real file read from disk, import added before the closing brace of `register()` (after its `try`), clean; shape asserted (`!== "nodejs") return;`, destructured `getEnv`, `try` after the import); 7 mutants of the real file must fail: early return removed, `"edge"`, `getEnv();` removed, `process.exit(1);` removed (R3d), env module path changed, import moved before the `try`, import moved into the `catch`; the real file with no import reports nothing | Mutation of a known-good oracle | Pass | The real file is not edited: `git diff origin/master...HEAD -- src` is empty. Every mutant asserts the replaced text exists, so none is vacuous |
| AC-4 getEnv statement | `c82-getenv` "AC-4" (12 x 2 guard shapes = 24): `getEnv();`, `await getEnv();`, `const x = getEnv();`, statements between, call in an enclosing block and import in a nested block, import in a `try` after the call, call and import in one `try`, catch ending in `throw`, catch ending in `process.exit(1)`, catch with an inner `if (...) throw` then exit, `finally` that does not jump, nested `try` statements | Equivalence partitioning x guard shape | Pass | 24 green |
| AC-5 getEnv must-fail | `c82-getenv` "AC-5" (35 x 2 = 70): R3d (logs only, empty catch, `catch {}`, catch that returns, throw plus return, exit plus return, exit not last, `try` with only `finally`, `finally` that returns); R3f (immediately invoked arrow, arrow variable, callback, awaited async arrow, function expression, nested declaration); R3g (call in one branch and import in the other, call in a branch, `if (false) getEnv();`, `if (false) { }`, `switch`, `?:`, `&&`, `\|\|`, `??`, `for`, `while`, `do`, sibling block, `finally` of an earlier try); call after the import, no call, `getEnv;`, `getEnv?.()`, `.call`, `const x = ready() \|\| getEnv()` | Decision table on boundary kind x guard shape, error guessing | Pass | 70 green; R3e is in AC-6 |
| AC-6 getEnv binding | `c82-getenv` "AC-6": pass (6): named import, beside other names, shape (b), destructured from `await import()` before the call, as the real file does, in the call's enclosing block; fail (18 + 2): R3e local function (alone and beside a valid import), local arrow constant (alone and beside), other module, near-miss path, `.ts` suffix, default import, namespace import, type-only import, renamed other export, `require` binding, no binding, destructured from the wrong module, from `require`, after the call, in a sibling block, renamed key; parameter named `getEnv` (with and without import) | Equivalence partitioning on binding form | Pass | 26 green |
| AC-7 instrumentation-node | `c82-boot-modules` "AC-7" (19): 6 reference forms (guarded dynamic import after `getEnv()`, static, `require`, `export *`, named re-export, unguarded dynamic) x 2 layouts (compliant `register()` alone; NUT-116 layout where `register()` imports `./instrumentation-node`) each fail with `src/instrumentation-node.ts:<line>: ... not a boot module ... section 8 T4 (v1.0.21)`; the compliant register plus a compliant node module gives exactly one problem, naming the node module; a node module that does not reach the init file is quiet; 4 path variants (`.tsx`, `src/server/`, `-nodejs`, `src/boot.ts`) also fail; compliant `register()` alone is clean | State table (boot module or not) x reference form | Pass | 19 green |
| AC-8 four QA T-2 tests | Inspection of `git diff` of `c73-boot.test.ts`, plus the file's 42 tests running green (regression run below) | Review of the diff against the AC text | Pass | See "AC-8 check" below |
| AC-9 split and scope | (a) both describes are in `tests/config/sentry-contract-boot.test.ts` (lines 13 and 133) and gone from `sentry-contract-init.test.ts`; (b) largest touched test file 319 lines, `c73-boot` 212, largest support file 234; (c) 20 `it` blocks before (init file on master) and 5 + 15 now; CI count 4,365 -> 4,461 passed (see below); (d) `git diff --name-only origin/master...HEAD` lists 12 files, all under `tests/`; no `src/`, `package.json` or lockfile change; no `src/sentry.server.config.ts`, no `src/instrumentation-node.ts`, 0 matches for `@sentry` in `package.json` | Inspection and counting | Pass | Commands in "AC-9 check" |
| AC-10 messages | Every must-fail above asserts file, line and "architecture section 8 T4 (v1.0.21)" (every must-fail row in the tables above, 150 or so assertions); `c82-boot-modules` "AC-10" (2): not-a-boot-module message names file, line, the section and the allowed boot module; a getEnv failure names the import's line, not the call's. The doc text exists: `docs/04-architecture/architecture.md` lines 1123 to 1146 and 2683 (v1.0.21, on `master` via #118) | Equivalence partitioning on failure kind | Pass | One exception, by design: the older catch-clause rule (v1.0.20 SEC-03) does not cite v1.0.21, and it is not a new failure; that test (`c82-guard`, import in the catch) asserts file and line only |

### AC-8 check (QA T-2)
The four tests I named in `docs/07-qa/NUT-19-c73-test-report.md` section 6 are flipped as I intended:
- "accepts src/instrumentation-node.ts as the one boot module (NUT-116 AC-10 layout)" is now "fails src/instrumentation-node.ts as the one importer: it is not a boot module until its own PR (NUT-116 AC-10 layout, v1.0.21)", with a comment saying why (SEC-R2-02). It asserts both the T4 problem on the node path and the "is not a boot module ... section 8 T4 (v1.0.21)" text.
- The three "fails %s in src/instrumentation-node.ts" cases (static import, require, re-export) keep their fixtures and are tightened to require the "not a boot module" reason, not only any T4 problem. Their title says "as a non-boot module (v1.0.21)".
- "fails when two boot modules both reach the init file" is kept with its fixtures; its name now carries the reason ("the second is a non-boot module (v1.0.21)") and it asserts the node-module problem. Under v1.0.21 it fails on the rule "not a boot module", not on a count; that is the correct reading.
- None deleted or weakened: `c73-boot` has 7 `it` blocks on master (3def068) and 7 now; every fixture got `getEnv` bound (`GET_ENV_IMPORT`), which the v1.0.21 binding rule needs. The only non-listed flip is the developer's "accepts the node-only boot module when it is the only importer" in the moved describe (now "fails the node-only module as the only importer"), the same rule and the same direction.

### AC-9 check
```
git diff origin/master...HEAD --name-only        -> 12 files, all tests/**
git diff origin/master...HEAD --name-only -- src package.json package-lock.json   -> (empty)
ls src/sentry.server.config.ts src/instrumentation-node.ts   -> No such file (both)
grep -c "@sentry" package.json                   -> 0
wc -l of the 12 touched files                    -> max 319 (sentry-contract-env.test.ts); c73-boot 212; sentry-boot-env.ts 234
```
Test count: CI run 49746594702 at `dbb2166`: 4,461 passed, 1 skipped, 1 todo (4,463). CI on PR #110's final head (run 49710150398, `8ca1193`, squash-merged as `3def068`): 4,365 passed, 1 skipped, 1 todo (4,367). The count rose by 96; it did not fall. The move changed no `it` count (20 in the old file; 5 in the new plus 15 left).

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New QA acceptance (NUT-211) | `npx vitest run tests/acceptance/nut-211 --maxWorkers=1 --no-file-parallelism` | 208 (3 files) | 208 | 0 | 0 | 5 s |
| Regression: config + acceptance | `npx vitest run tests/config tests/acceptance --maxWorkers=1 --no-file-parallelism` | 2,950 (73 files; includes the 208 QA tests, the 748 in `nut-19` and 604 in `tests/config`) | 2,949 | 0 | 1 todo (pre-existing) | 746 s |
| Developer's tripwire tests (reference, by the developer) | `tests/config` + `tests/acceptance/nut-19`, one worker | 1,351 | 1,351 | 0 | 0 | |
| Full unit suite | Not run locally (low-memory guard). CI run 49746594702, same head `dbb2166` | 4,463 | 4,461 | 0 | 1 skipped, 1 todo (pre-existing) | |
| Prettier, ESLint, tsc on the new files | `npx prettier --check tests/acceptance/nut-211`; `npx eslint tests/acceptance/nut-211`; `npx tsc --noEmit` | clean, clean (after fixing 6 template-literal findings in my own files), exit 0 | | | | |
| CI on the QA head `0310bc4` | Run 49753914066: quality (lint, prettier, `npm test`: 166 files, 4,669 passed, 1 skipped, 1 todo, which is 4,461 + my 208), security, e2e chromium 1/2 and 2/2 | 4 jobs | 4 success | 0 | | |

The commit that adds this line changes only this report (docs are outside Prettier and outside the test run); its CI run is named in the PR comment with the verdict.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Performance | n/a | The 208 new tests, including 7 real-file mutants, run in 5 s with one worker; no growth of the tripwire's cost is visible | Pass |
| Security smoke | NFR-04 (privacy), SEC-R2-01/02 | Boot-order: no way found, in the guard and getEnv shapes tried, for `@sentry/*` init to be reached before the S6 check or on Edge; the node module cannot reach the init file | Pass, see exploratory limits |
| Accessibility | n/a | No UI | n/a |

## Mutation probes: what ran and what did not
- **Not run:** mutants of the detector source (`tests/support/sentry-boot*.ts`) in a scratch copy. The developer's attempt under `.claude/tmp` was denied by the permission system, so I did not make a copy anywhere else and did not retry. The red-before-green on the old detector is the developer's (33 red of 241 in the first run, per the Jira hand-off); I did not reproduce it because it needs the old detector copy.
- **Run, equivalent evidence:** 7 single-fault mutants of the real `src/instrumentation.ts` (AC-3 table above), applied in memory to the fixture string, each killed; and "pair" design: every must-fail table sits beside a pass table that uses the same wrapper, so a failing fixture is not failing for a stray reason. Each rule in the story has a fixture that fails when the rule is absent: guard shapes (33 plus 3 error-guessing), `getEnv` placement and catch fall-through (70, R3d among them), binding (R3e, 20), node module (16). A detector with any of those rules removed would pass the corresponding must-fail fixture, so one of my tests would fail. I did not run that removal, so this is a design argument, not a measured kill rate.

## Exploratory Testing
Charter: break the v1.0.21 rules with spellings the ACs allow or forbid by implication; 40 minutes; in-memory fixtures. Probes added as tests (all behave as the contract says): single-quoted literals and keys; `register` as an arrow function with a block body (both shapes) and with an expression body (fails, no guard); `getEnv()` before the early return (passes: spec only requires it before the import); shape (a) with an `else` that holds no import (passes); CRLF line endings (same line number); optional chaining, `as string`, computed key, a constant for `"nodejs"`, a negated test, and `R === "nodejs" && flag` (all fail, as "every other shape fails"); a module `src/server/instrumentation-node.ts` and `.tsx` variants (fail as non-boot).
Observations, not defects (no AC says otherwise):
1. A local variable named `process` that shadows the global (`const process = { env: { NEXT_RUNTIME: "nodejs" } }`) would satisfy a textual guard. The contract is a static text rule; shadowing `process` is deliberate sabotage, not an accident, and it is not in the v1.0.21 shape list. Not tested.
2. `const x = await getEnv();`, `let x = getEnv();` and `const { a } = getEnv();` are not in the AC-4 list of statement forms and are refused by the detector (fail closed). NUT-116 should write the call as `getEnv();` or `const env = getEnv();`.
3. A `try` with `finally` only (no `catch`) is refused, as the code header says; the ACs do not list it. Fail-closed, consistent with the section 8 text.

## Defects
None. 0 Sev-1, 0 Sev-2, 0 Sev-3, 0 Sev-4.

## Issues for other roles
- architect: list the new support files (`sentry-boot-env.ts`, `sentry-boot-guard.ts`), the three new config tests, and `tests/acceptance/nut-211/` in the section 10 tests tree (already noted by the developer).
- NUT-116: add `src/instrumentation-node.ts` to `BOOT_MODULES` in the PR that creates it, with its own checks (SEC-R2-02); the real `register()` is not rewritten, and passes with the import added after its `try` (AC-3).

## Permission denials
None in this run. One note: I created a scratch helper `ed1.mjs` in `wt-s2-dev1/.claude/tmp` (not the developer's files), then a `rm` of it was refused by the permission system. I did not retry. It is untracked and not staged; the housekeeper can remove it.

## Residual Risks / Notes
- The detector's own mutants were not re-run by QA (see above). The developer's red-before-green and my real-file mutants are the evidence.
- The tripwire stays dormant on today's repository (no `@sentry/*`); the first live use is NUT-116.
