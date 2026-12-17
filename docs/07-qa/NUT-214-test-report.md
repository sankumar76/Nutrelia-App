# Test Report: NUT-214 C83: Sentry tripwire residual gaps, test-only (PR #127)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #127 head `7895979` on `test/NUT-214-c83-tripwire-v1023` (code `103e774`; CI run 49813472186 green on `103e774`: quality, security, e2e chromium 1/2 and 2/2). `7895979` adds only QA files (`tests/acceptance/nut-214/`, this report, DEF-037, DEF-038); the final QA commit adds DEF-039 and this update |
| Environment | Windows 11, Node 24, Vitest 5.1.2; worktree `wt-s2-dev1`; one worker; in-memory synthetic fixtures only (no DSN, key or personal data). No build and no browser run (test-only change; the developer's build and CI e2e ran on this head) |
| Date | 2026-12-16 (design, targeted runs); 2026-12-17 (locked full run, verdict) |
| **Recommendation** | **ACCEPT.** AC-1, AC-2 and AC-4 pass. AC-3 passes except 2 reason assertions (318 of 320, product-owner ruling in Jira comment 15455), which make it a full Pass when DEF-038 is fixed. 0 Sev-1 and 0 Sev-2 open; DEF-037 (Sev-3) and DEF-038 (Sev-4) go to the developer pass. Full regression: 4,841 passed, 1 failed (`nut-12` AC3-04, a 60 s timeout under load, unrelated, passes alone, DEF-039 Sev-4); see the regression note at the end. The mutation run was waived by the user (decision 2) |

## Summary
Black-box verification of the C83 rules in the Sentry boot tripwire (`sentryContractProblems`, architecture section 8 T4 v1.0.23). I wrote `tests/acceptance/nut-214/c83-qa.test.ts` (85 tests, 311 lines) from the ACs and architecture section 8 T4, not from the developer's tables. Each must-fail case asserts that the set of T4 reason labels for `src/instrumentation.ts` is exactly the expected one, so no other rule can be the reason (the developer's helper asserts that the label is present). 82 pass; 3 are `it.fails` cases that document DEF-037. I also re-counted the AC-3 evidence from the test listing and by reading the tables (318 confirmed on the developer's scope).

## AC Verification Matrix
| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 `const`-only destructuring | Dev `sentry-contract-const.test.ts`: 3 pass, 14 must-fail rows (`let` + reassignment, `let`, `var`, `let` + destructuring assignment, `using`, `await using`, `let` under the then-branch guard, 7 assignment variants over `const` and a static import) + 1 line/cite test. QA `c83-qa` "AC-1" (10 + 1 + 1 + 1 must-fail, 6 pass): `let` with `??=`, `getEnv++`, `(getEnv) = ...`, `({ getEnv = x } = {})`, `for (getEnv in {})`, `var` beside another name, `let` with a string-literal key, `const` plus a reassignment in a never-called function, `const` plus a shadowing `let` in another function, `getEnv! = ...`, static import plus `getEnv++`; plus pass cases (plain `const`, `{ getEnv: getEnv }`, `await getEnv()`, then-branch guard, `holder.getEnv = 2`, a read of `getEnv`) | Equivalence partitioning on declaration kind x assignment kind; error guessing | Pass | Every must-fail yields exactly `["UNBOUND"]`; the line of the init-file import is named; no false positive on a property named `getEnv` |
| AC-2 no binding named `process` | Dev `sentry-contract-process.test.ts`: 7 pass (real `src/instrumentation.ts` plus the import after its `try`; property, method, renamed destructuring, `globalThis.process` read, `process.exit` call; non-boot module) and 65 must-fail (about 60 table rows at module level and in `register()`, plus the file/line/cite test, the one-per-binding count, and the "fails first" test). QA "AC-2" (46 must-fail rows: `for-of`/`for-in`/`for` bindings, single-parameter arrow, rest parameter and rest elements, nested and defaulted patterns, destructured catch variable, method and setter parameters, `let` with no initialiser, generator, async function, `using`, `const enum`, `export const/function/class`, `export default function`, `declare function/namespace/var`, default + named import, string-named import, a binding in a block and in a function the boot path never reaches; 9 pass cases: type alias, interface, `import("node:process")`, `typeof process`, `holder.process = 2`, a string and a comment that say `const process`, a class method, a `process.exit`/`process.env` read; PROCESS beside a `let` getEnv; line number; non-boot module) | Equivalence partitioning on declaration kind x scope, boundary (reaches or not), error guessing | Pass, with DEF-037 | Every must-fail yields exactly `["PROCESS"]` and cites "architecture section 8 T4 (v1.0.23)". The real file shape passes. DEF-037: a cast, `!` or `satisfies` around `globalThis` evades the listed `globalThis.process = ...` shape (3 `it.fails` cases) |
| AC-3 reasons asserted; R3e local arrow | R3e: dev `sentry-contract-env.test.ts` line 266 now puts the call and the import in one block and asserts `REASON.unbound`; QA "AC-3 R3e" (2): UNBOUND only when the block encloses the import, and MISSING for the old fixture's shape, which shows that the old fixture failed on placement. Count: see below. QA "AC-3 reasons" (2): the escaped importers fail with NOT_BOOT | Review of the tables, listing count, targeted run | Pass for R3e; reason part 318 of 320 (DEF-038) | Product-owner ruling (Jira comment 15455): AC-3 covers every T4 boot-order must-fail case in the named files, so the 2 NOT_BOOT cases in `sentry-contract-boot.test.ts` count. AC-3 becomes a full Pass when they assert NOT_BOOT (consolidated item 2, QLT-02) |
| AC-4 scope and no regression | `git diff --name-only 27111fd 103e774`: 15 files, all under `tests/`; none under `src/`; no `package.json` or lockfile change; no deleted file; no `.skip`, `.only`, `.todo` added; the only removed `it` lines are the 2 table rows re-written with a reason. Test files: largest 352 lines (dev), 311 (QA); all under 400. Test count in the tripwire folders 1,356 on master code to 1,446 (dev) to 1,531 with QA's 85. Mutation check per rule: waived by the user (decision 2); not run | Inspection and counting | Pass (mutation waived) | Commands below |

### AC-3 count, re-derived without mutation
`vitest run --reporter=json` over `tests/acceptance/nut-214`, `tests/config/sentry-contract*`, `tests/acceptance/nut-211` and `tests/acceptance/nut-19` (1 worker): 1,527 tests at that moment (1,446 + 81 of mine at the time), 1,526 passed, 1 todo, 0 failed. The C82 files hold 422 tests (matches the PR). Reading each describe and table:

| File | Tests | Not must-fail | Must-fail |
|------|------:|--------------:|----------:|
| `sentry-contract-boot` (T4 dynamic-import group; the 9 escaped-specifier tests are separate) | 19 | 3 pass | 16 |
| `sentry-contract-const` | 18 | 3 pass | 15 |
| `sentry-contract-env` (AC-4 10, AC-5 30, AC-6 19, AC-10 1) | 60 | 10 + 4 pass | 46 |
| `sentry-contract-guard` (12 + 23 + 1 + the real-file test) | 36 | 12 pass | 24 |
| `sentry-contract-process` | 72 | 7 pass | 65 |
| `nut-211/c82-boot-modules` (17 + 2) | 21 | 2 | 19 |
| `nut-211/c82-getenv` (AC-4 24, AC-5 70, AC-6 26) | 120 | 24 + 6 pass | 90 |
| `nut-211/c82-guard` (AC-1 14, AC-2 33, AC-3 10, error guessing 10) | 67 | 24 pass (14 + 3 + 7) | 43 |
| **Total** | | | **318** |

(The "Not must-fail" cells are the pass cases; 16 + 15 + 46 + 24 + 65 + 19 + 90 + 43 = 318, which matches the PR.) Every table row goes through `expectEveryBootCaseToFail` (`reason` is a required tuple member, so a row without a reason does not compile) or `expectFailsClosed(booted, reason)`. The tests with their own regex carry the label in the pattern (`MISSING:`, `GUARD:`, `NOT_BOOT:`, `PROCESS: `, `UNBOUND: `). **Not counted by the developer, and without a reason assertion:** the 8 must-fail cases of "T4 and T7 see through escaped specifiers" (`sentry-contract-boot.test.ts`), of which 2 are T4 NOT_BOOT cases (DEF-038), 6 are second-init, T5 and T7 rules; and the C73 files (`sentry-contract-init`, `-names`, `-options`, `tests/acceptance/nut-19/`), which were not touched by C82. I take the developer's scope (T4 boot-order cases of the C82 files) as the right reading of AC-3, since the AC names GUARD, MISSING and UNBOUND; the exact scope of "every must-fail case in `sentry-contract-*.test.ts`" is a wording question for the product-owner.

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| New QA acceptance | `npx vitest run --maxWorkers=1 --coverage.enabled=false tests/acceptance/nut-214` | 85 | 82 + 3 expected-fail (DEF-037) | 0 | 0 | 4 s |
| Targeted regression | `npx vitest run --maxWorkers=1 --coverage.enabled=false tests/acceptance/nut-214 tests/config/sentry-contract tests/acceptance/nut-211 tests/acceptance/nut-19` | 1,527 | 1,526 | 0 | 1 todo (pre-existing) | exit 0; `nut-19/ac3-age-rules` passed (no 60 s timeout) |
| Full unit suite, locked | `bash .claude/tmp/locked3.sh qa-nut214-unit <wt-s2-dev1> .claude/tmp/qa-nut214-unit.log npm test -- --maxWorkers=1` at head `7895979` (01:09:56 to 01:55:01, 2,704.67 s, exit 1) | 4,846 | 4,841 + 3 expected fail (DEF-037) | 1: `tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts` > AC3-04, 65,071 ms against the 60,000 ms limit (DEF-039) | 1 todo (pre-existing) | 169 files: 168 passed, 1 failed |
| Rerun of the failed test only (not a locked full run) | `npx vitest run --maxWorkers=1 --coverage.enabled=false tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts -t AC3-04` | 2 matched (47 in file) | 2 | 0 | 45 filtered out | 60 s; passes alone |
| Prettier, ESLint, tsc | `npx prettier --write` and `npx eslint tests/acceptance/nut-214`; `npx tsc --noEmit` | clean, clean, exit 0 | | | | |
| Developer's own runs (reference) | locked full run 4,760 passed, 1 todo (4,761 + my 85 = 4,846, matches my run's total); `npm run build` exit 0; CI 49813472186 green on `103e774` | | | | | |

## Non-Functional Checks
| Check | Method | Result |
|-------|--------|--------|
| Security smoke | Test-only change; in-memory fixtures; the only product-relevant question is whether the detector can be bypassed by a deliberate rewrite. Probed about 60 spellings of the `process` rule and 12 of the `getEnv` rule | One bypass class found: DEF-037. Not covered by C83 by design (architecture "Not covered"): `Object.defineProperty(globalThis, "process", ...)`, `Object.assign(globalThis, { process })`, `Reflect.set`, `globalThis["pro" + "cess"]`, writes to members of the real global. They stay report-only residuals, caught by the C54 (b) run-time case |
| Performance | Added 85 tests run in about 2 to 4 s; the tripwire folders run in the same time as before | No regression |
| Accessibility, UX | No screen | n/a |
| Observation (no defect) | `processProblems` runs only for a boot module that reaches the init file (developer decision 3), so a boot module with `const process = ...` and no init import passes today. Same dormancy as every other T4 boot rule; it fires in the PR that adds the import. Architecture's "Required pass case" is the real file plus the import | Accepted |

## Exploratory Session
Charter: break the C83 rules with spellings the developer's tables do not list. Areas: TypeScript declaration forms (for-of/in, rest, nested patterns, accessors, `using`, `declare`, `export`), wrapped assignment targets, non-boot and non-reaching modules, false-positive guards (property names, strings, comments, types). Findings: DEF-037 (wrapped `globalThis`), DEF-038 (2 NOT_BOOT cases without a reason), plus the dormancy observation above. No false positive found.

## Defects
| ID | Severity | Title | Status |
|----|----------|-------|--------|
| DEF-037 | Sev-3 | T4 `process` rule misses `globalThis.process = ...` when `globalThis` is wrapped in a cast, `!` or `satisfies` | New (Jira NUT-216, GitHub #132) |
| DEF-038 | Sev-4 | Two NOT_BOOT must-fail cases in `sentry-contract-boot.test.ts` assert only "T4 + file" (AC-3 count 318 of 320) | New (Jira NUT-217, GitHub #133) |
| DEF-039 | Sev-4 (test, flaky; pre-existing, not caused by this PR) | `nut-12` AC3-04 exceeds its 60 s timeout on a loaded full run; passes alone | New (Jira NUT-218, GitHub #135) |

Counts: Sev-1 0, Sev-2 0, Sev-3 1, Sev-4 2 (DEF-038, DEF-039).

## Limits
- Mutation (rule removed, fixture fails): not run, waived by the user (decision 2). AC-4's mutation clause is therefore verified by reading, not by running.
- No browser, build or e2e run: test-only change; CI e2e green on the head.
- Issues for other roles: product-owner ruled on the AC-3 scope (Jira comment 15455; open question to product-manager on non-T4 cases); solution-architect, the three extra labels (STATIC, PLACEMENT, NOT_BOOT) and the four new files for the section 10 tree (developer's follow-up).

## Recommendation
**ACCEPT.** Every AC is verified; AC-3's reason count is 318 of 320 until DEF-038 is fixed (product-owner ruling, Jira comment 15455). No Sev-1 or Sev-2 is open. Conditions for the developer pass (consolidated items 1 and 2): fix DEF-037 (then remove `.fails` from the 3 cases in `c83-qa.test.ts`, which turn red once the rule catches the spelling) and DEF-038 (the 2 NOT_BOOT cases assert their reason). QA then re-verifies both and re-runs the regression.

**Regression note for the gate.** The locked full run is not strictly green: 1 failed, `nut-12` AC3-04, a 60 s timeout (65 s) in a 45-minute run on a shared, loaded machine. No file under `tests/acceptance/nut-12`, `scripts/` or `src/` is in this PR, the case passes alone, and the developer's locked run at `103e774` passed it. I filed it as DEF-039 (Sev-4, test) and do not count it against NUT-214. The lean auto-pass rule needs "full regression green", so the orchestrator should accept the rerun-alone evidence explicitly or call master for this one condition.
