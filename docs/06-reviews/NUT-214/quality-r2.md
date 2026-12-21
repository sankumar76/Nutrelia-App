# Review Report — NUT-214 (C83) — Quality, re-review

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (fix pass) |
| Diff reviewed | `7895979..ca4937c` on `test/NUT-214-c83-tripwire-v1023` (PR #127), test files only. `a9eba13` (QA docs) and `68d570b` (merge of master: architecture v1.0.24) were read, not reviewed |
| Commit reviewed | `ca4937c` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Both round-1 findings are fixed in code. **QLT-01:** the `process` rule now reads the write target through parentheses, `as` / `satisfies` / `<T>` casts and `!`, and through `globalThis` / `global` chains. There are 8 new must-fail PROCESS cases (16 tests), and QA's 3 DEF-037 cases now run as plain `it`. **QLT-02:** the two escaped-specifier cases assert NOT_BOOT. `expectProblem` now refuses a match when every matching problem carries a boot-order label, so a reason-less T4 boot-order case fails. That guard caught 10 C73 importer cases in `sentry-contract-init.test.ts`, and they moved to NOT_BOOT. Each of the 10 keeps its fixture and file, and its assertion is strictly stronger than before. The rest of the fix pass is mechanical (shared fixtures). I normalised the old files and diffed them with Prettier: no case changed, and no reason was dropped. Two new Minor findings. (1) The PR Dev Record was not updated for the fix pass, and its exclusion note (decision 6) is still the wrong text that QLT-02 asked to correct. (2) Nothing tests the new `expectProblem` guard.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Full unit, lint, type-check, build at `ca4937c` | CI run 50769300800 (`pull_request`, headSha `ca4937c`), job `quality`: `prettier --check`, `npm run lint`, `tsc --noEmit`, `npm test`, `npm run build` | **SUCCESS.** 169 files; 4,860 passed, 1 skipped (`nut-11` `skipIf(!baseBranchReachable)`, environment-only), 1 todo, 0 expected-fail (the 3 DEF-037 `.fails` cases are gone). `sentry-contract-process` 88, `-init` 74, `-boot` 28, `nut-214/c83-qa` 85 tests, all green. e2e 1/2, 2/2 and security: SUCCESS |
| Local test run | Not run: CI already ran the full suite at this SHA, and the brief limits runs to scratch checkouts | — |
| Fixture equivalence (env, guard, const) | Old file with `IMPORT→INIT_IMPORT`, `GUARD→EARLY_RETURN_GUARD`, `instrumentation(→registerFixture(`, both sides formatted with Prettier, then `diff` (scratchpad only) | Only imports, the removed local constants and helpers, and `lineOfText` / `readText` calls differ. `registerFixture` emits byte-identical source to the removed `instrumentation()` and inline builders. `REASON.*` counts are unchanged: env 30 MISSING + 15 UNBOUND, const 15 UNBOUND, guard 23 GUARD |
| Remaining legacy `"T4"` asserts | `git grep '"T4"\|expectProblem('` at `ca4937c` | In `tests/config`, only second-init, outside-src capture and init-file cases remain. CI green proves that none of them is labelled-only, because the guard would have thrown |

## Round-1 findings
| ID | Round-1 issue | Status | Evidence |
|----|---------------|--------|----------|
| QLT-01 (= SEC-01, DEF-037) | `(globalThis as any).process = …`, `(globalThis).process = …` and `globalThis.globalThis.process = …` were CLEAN | **Resolved** | `tests/support/sentry-boot-process.ts:22-31` `stripped()` removes Paren, As, Satisfies, NonNull and TypeAssertion. `:33-41` `isGlobalObject()` accepts `globalThis` / `global` chains through casts. `:44-55` `memberOf()` / `isGlobalMember()`; still ANDed with `isAssignedTo` at `:63`, so reads stay clean. Cases at `tests/config/sentry-contract-process.test.ts:138-162`, one per wrapper kind and per chain head: cast, parenthesised, `!`, `globalThis.globalThis`, `satisfies`, `global.globalThis`, `<T>`, and a cast with `["process"]`, each at module level and in `register()`. They go through `expectEveryBootCaseToFail` (`:163`) with `REASON.process`. Mutation by reading: dropping any one `stripped` kind, the chain branch or the element-access branch turns at least one of these red cases green. `tests/acceptance/nut-214/c83-qa.test.ts:265-276`: `.fails` removed, comment updated, and the 3 cases assert exactly `["PROCESS"]` |
| QLT-02 (DEF-038) (a) | Two escaped-specifier boot-reference cases asserted only "T4 + file" | **Resolved** | `tests/config/sentry-contract-boot.test.ts:187-201`: both cases moved to `expectEveryBootCaseToFail` with `REASON.notBoot` and `src/lib/x.ts`, removed from the `Case` table at `:150-185`. Matches the PO ruling (Jira 15455): these two count toward AC-3, which is now 320 of 320 |
| QLT-02 (b) | Legacy `expectProblem` / `expectEveryCaseToFail` accepted a bare `"T4"` for a boot-order problem | **Resolved in code** | `tests/support/sentry-assertions.ts:13,20-30`: `expectProblem` (also used by `expectEveryCaseToFail` at `:44`) collects the matches, asserts there is at least one, and throws when every match carries a `REASON` label. A must-fail case whose only T4 problem is a boot-order one can no longer pass without its reason. A fixture that also has an unlabelled T4 problem in the same file still passes, and that is correct: the unlabelled problem is what the case asserts (QLT-R2-I1). The PR-description part of the item is open: see QLT-R2-01. No self-test pins the guard: see QLT-R2-02 |

### The 10 C73 importer cases (`tests/config/sentry-contract-init.test.ts:114-170`, `:321`)
| Before | After | Intent kept? | Weaker? |
|--------|-------|--------------|---------|
| `Case` with `"T4"`; file defaulted to `fixture.files.at(-1)` (the importer, since `importer()` = `addFiles(INSTRUMENTATION_SOURCE, makeFile(path, …))`) | `BootCase` with `REASON.notBoot` and the same path given explicitly: `src/app/x.ts`, `src/lib/x.ts` (×5), `src/lib/x.js`, `scripts/boot.ts`, `src/test-support.ts`. All 9 fixtures are unchanged | Yes: the describe is "the init file is imported only by src/instrumentation.ts", and NOT_BOOT is exactly that reason | No. The old pattern `^T4 \(.*\) <file>(:\d+)?: ` is a prefix of the new `^T4 (S2 one init, called directly) <file>(:\d+)?: NOT_BOOT: `, so every fixture the new assert accepts, the old one accepted too |
| `expectProblem(addFiles(loader), "T4", "src/lib/x.ts")` | `expectBootProblem(addFiles(loader), REASON.notBoot, "src/lib/x.ts")` (`:321`) | Yes (a `getEnv()` call does not make a non-boot loader valid) | No. Same fixture, same file, label added |

The PO ruling (15455) lists `sentry-contract-init` as "C73, out of scope", but its first sentence covers every T4 boot-order case in `tests/config/sentry-contract-*.test.ts`. The move matches that sentence and only tightens the cases. It does not widen the story's scope.

## AC conformance (delta)
| AC | Status after fix pass | Evidence |
|----|-----------------------|----------|
| AC-1 | Met (unchanged) | const file: fixture-equivalent, 15 UNBOUND asserts kept |
| AC-2 | **Met**, including the v1.0.24 wrapper text | QLT-01 row above. The `defineProperty` / `Object.assign` / `Reflect.set` residual is accepted in §8 T4 v1.0.24 |
| AC-3 | **Met: 320 of 320** T4 cases in scope assert a reason, enforced by the helper | QLT-02 rows. The PR body still says "318 = 318" (QLT-R2-01) |
| AC-4 | Met | Fix pass touches `tests/` only (plus QA docs and the master merge). No test removed: the 2 moved cases and 10 converted cases keep their titles. CI shows +16 process tests and 0 expected-fail |

## New findings (fix-pass diff only)
| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-------|--------|---------------|----------------------|
| QLT-R2-01 | Minor | PR #127 description (Dev Record), "Decisions & deviations" item 6, the AC table and "Findings / defects addressed" | Not updated for the fix pass. Item 6 still says the escaped-specifier group of 9 cases is out of scope as "T4 second `init`, T5, T7". Consolidated item 2 asked for this note to be corrected: 2 of those cases are NOT_BOOT and now in scope. The AC-3 row still says "318 must-fail … 318 assert a reason". There are no rows for DEF-037 / DEF-038 / STD-03…08, and none for the guard or the 10 C73 conversions. The fix commit `e7df906` is titled "WIP … paused for low memory", and there is no developer hand-off on Jira for the pass. | The Dev Record is the G5 artefact in `jira+github` mode. As it stands it misstates the AC-3 scope and count that the story gate will rely on. It does not affect the code. | **developer:** update the PR body. Correct item 6: 7 escaped-specifier cases are out of scope (second init, T5, T7), and the 2 NOT_BOOT ones moved to a `BootCase` table. Set AC-3 to 320 / 320, enforced by the `expectProblem` guard. Add fix-pass rows (finding → commit → test) and the CI run 50769300800 evidence, then post the hand-off on NUT-214. The squash subject replaces the WIP title (STD-09). | Gate check: the orchestrator verifies the Dev Record at G5 |
| QLT-R2-02 | Minor | `tests/support/sentry-assertions.ts:25-29` | The guard that enforces QLT-02 (b) has no test of its own. Removing it, or breaking `REASON_LABELS` (for example, a new label added to `REASON` in a form the regex does not match), leaves every test green, and reason-less boot-order cases can come back without notice. | The AC-3 "enforced by the helper" guarantee depends on helper code that nothing checks. Low likelihood, but silent. | Add two cases, for example in `sentry-contract-boot.test.ts`: `it("refuses a reason-less T4 assert of a boot-order problem", () => expect(() => expectProblem(<escaped alias fixture>(), "T4", "src/lib/x.ts")).toThrow(/expectBootProblem/))` and `it("accepts a reason-less T4 assert of an unlabelled T4 problem", () => expectProblem(<second-init fixture>, "T4", <file>))`. | The two cases above |
| QLT-R2-I1 | Info | `tests/support/sentry-assertions.ts:25` | `every`, not `some`: a legacy T4 assert passes when the file has at least one unlabelled T4 problem next to a labelled one. This is the correct choice, because the unlabelled problem is the one the case asserts, and `some` would wrongly reject valid second-init cases whose fixture also trips a boot rule. Recorded so a later "tightening" to `some` is not made by mistake. | None | Optional: one comment line in the JSDoc | — |
| QLT-R2-I2 | Info | `tests/acceptance/nut-19/c73-fixtures.ts:119-124` (`expectRuleOn`) and about 20 T4 boot-order asserts in `c73-boot.test.ts`, `c73-round2.test.ts` | A third reason-less helper (QA-owned, C73) is not guarded. Some of its boot-order cases add `expectNotBoot`, and others (STATIC / PLACEMENT / MISSING tables at `c73-boot.test.ts:112,164,210`) assert "T4 + file" only. Outside AC-3 by the PO ruling (nut-19 out of scope) and not in this diff. | None for this story | Fold into the product-manager open question from 15455 (reason asserts beyond C83), or tech-debt #119 | — |
| QLT-R2-I3 | Info | `tests/support/sentry-boot-names.ts:33-42` (`PASS_THROUGH`) | Cross-reference to SEC-R2-01: the write side does not look through `<T>` casts, while the new target side does (`stripped` includes `TypeAssertionExpression`). Not re-raised here: security owns it, and it falls under the accepted residual. If the developer adds it, the same one-line set entry plus two `both(...)` cases fits beside `:138-162` of the process test. | See security-r2.md | — | — |

## Issues for other roles
- **developer:** QLT-R2-01 (PR body and Jira hand-off) before the story gate. QLT-R2-02 and SEC-R2-01 can be done in the same small pass if one happens. Otherwise route them to tech-debt with #119.
- **orchestrator:** the story gate needs a corrected Dev Record (QLT-R2-01). Unit evidence at `ca4937c` is CI run 50769300800 (4,860 passed) if the locked local run is still pending.
- **product-manager:** QLT-R2-I2 belongs to the open non-T4 / C73 reason-assert question (Jira 15455).
