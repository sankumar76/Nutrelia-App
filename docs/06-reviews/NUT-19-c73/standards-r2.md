# Review Report — NUT-19 (C73 Sentry tripwire hardening, PR #110) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta review of the fix pass) |
| Base…branch | `f99460c..e274c0a` on `test/NUT-19-c73-tripwire-hardening` (PR #110); PR head 52de70b adds only master merges and an unrelated NUT-210 test |
| Commit reviewed | e274c0a (code), head 52de70b |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix pass closes STD-C73-01 (function size) and STD-C73-04 (duplicate name), and mostly closes STD-C73-03 (repeated body). It also incidentally splits two of the multi-behaviour tests of STD-C73-05. It adds one support module, `tests/support/sentry-boot.ts` (130 lines, largest function 33 lines, exported function and the one constant documented), plus new rules (boot function, escaped specifiers, stray module names, init key allow-list) with must-fail cases. No Blocker, Critical or Major finding. The developer deferred STD-C73-02, 05 and 06 to 11; that is acceptable (see below). Two new Minor findings come from the new tests: one test file grew past 400 lines, and some new fixture helpers repeat the naming and duplication patterns of round 1.

| Severity | Count (new) |
|----------|-------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | not run by me (orchestrator asked me not to). CI run 49701932174 on head 52de70b | `quality` pass (3m6s, runs lint and Prettier), `security` pass, `e2e (chromium 1/2, 2/2)` pass. The orchestrator's G5 lint result was not yet available when this was written |
| Earlier lint error | `tests/acceptance/nut-19/c73-snapshot.test.ts` (round 1 cross-reference) | now tracked in the PR; CI `quality` passes with it, so the unused variable is gone |
| File size (§1, 400) | `wc -l` | **`tests/config/sentry-contract-init.test.ts` 465** (STD-C73-13). Others: `sentry-contract-init.ts` 354, `sentry-source.ts` 338, `sentry-contract.test.ts` 348, `sentry-boot.ts` 130 |
| Function size (§1, 40) | TypeScript AST script (scratch) over `tests/support/sentry-*.ts`, then read | longest: `importProblems` 39 lines (`sentry-contract-names.ts:52`), `importerProblems` 33, `beforeSendProblems` 33, `blockProblems` 35. None over 40 |
| Casts / escapes | grep of the delta | none in code (hits are fixture strings) |
| Secrets / dependencies | read of the delta | none; `example.invalid` URL and `127.0.0.1` placeholders only; no `package.json` or lock change |
| Docs | read | new exported function `importerProblems` and constant `BOOT_MODULES` have doc comments; `strayModuleNames`, `referencesTo`, `COMPLIANT_BODY`, `COMPLIANT_CALL`, `BOOT_BODY` too. The module header of `sentry-boot.ts` states the rule and that it is test-only |
| Commit | `git show e274c0a` | `test(security): ... [NUT-19]`, Conventional Commits, story ID, finding IDs in the body, attribution line present |

## Findings (new in round 2)
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-C73-13 | Minor | `tests/config/sentry-contract-init.test.ts` (465 lines; new describes from line 286) | §1 (files ≤ 400, justify exceptions inline) | The file grew from 294 to 465 lines with the two new describes ("the init file is reached only by a dynamic import in the boot function" and "T4 and T7 see through escaped specifiers"). Round 1 had every Sentry file under 400 (largest 348), which was the point of the split. No inline justification. | The one test file that carries all of T4 is again the long one; boot-function cases are about 110 lines on their own. | Move the two new describes to `tests/config/sentry-contract-boot.test.ts` (it mirrors `tests/support/sentry-boot.ts`); `sentry-contract-init.test.ts` falls to about 290 lines. |
| STD-C73-14 | Minor | `tests/config/sentry-contract-init.test.ts:288-294,396-397`; `tests/config/sentry-contract-options.test.ts:118,231`; `tests/config/sentry-contract-names.test.ts:182` | §2 (casing and verb names), §1 (DRY) | (a) `REGISTER` is a function (`(inner) => string`) written in SCREAMING_CASE like a constant; `IMPORT` and `BARE` are constants but read as keywords. `boot`, `escaped`, `extra`, `withSource` are new nouns for builders (STD-C73-02 again). (b) `const WITH = ...` is declared twice in one file (`options.test.ts:118` and `:231`) even though `COMPLIANT_BODY` is now exported from the fixtures; the inline copies at `options.test.ts:57,108` and `names.test.ts:66,156` remain, so STD-C73-03 is only closed for `init.test.ts` and the fixtures. | Two `WITH` constants in one file invite one to be edited and not the other. A function named like a constant breaks the casing rule the repo follows. | `REGISTER` to `registerWith`, `IMPORT` to `DYNAMIC_IMPORT_LINE`, `boot` to `repositoryWithBootFile`, `escaped` to `repositoryWithFile`; delete both `WITH` and import `COMPLIANT_BODY`; use it at the four inline sites. |
| STD-C73-15 | Info | `tests/support/sentry-boot.ts:61,66,78,105,123`; `tests/support/sentry-contract-core.ts:44-47` | §2 (names reveal intent; predicates read as predicates), §1 (no magic strings) | `badReference` returns a reason or `undefined` (a name like `rejectionReason` says so); `calledBefore` is a predicate that really means "an `getEnv()` call precedes the reference outside a catch clause" (`hasEnvCheckBefore`); `const [, ...extra] = [...found]` is a terse way to say "every boot module after the first" and has no comment; the 150-character message at `:80` is an inline literal while the other messages are short template strings; `"src/instrumentation-node.ts"` is a literal inside `BOOT_MODULES` while its sibling has a named constant, and the same path is repeated in the tests. | Readability only. | Rename the two functions, add `INSTRUMENTATION_NODE_FILE`, name the long message `STATIC_IMPORT_MESSAGE`, comment the `extra` line. All optional. |
| STD-C73-16 | Info | `tests/support/sentry-contract-init.ts:293-294`; `tests/support/sentry-source.ts:109,117-126` | §1 (consistency), §8 | `keyProblems` has one braceless `if` with a wrapped `return` while the rest of the file uses braces; `SENTRY_NAME` (new regex) overlaps the existing `SENTRY_MODULE` regex; the doc line of `isReportedElsewhere` is hard to parse ("True when `literal` is the module name of a static `import`, or one that the reference kinds already report"). | None; Prettier and ESLint pass. | Add the braces; derive `SENTRY_NAME` from `SENTRY_MODULE.source` or note why a separate pattern is needed; split the doc sentence in two. |

## Previous Findings (round 1, `standards.md`)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-C73-01 | Minor | Fixed | `dataCollectionProblems` is now small; the extracted `blockProblems` is 35 lines (`sentry-contract-init.ts:200`). |
| STD-C73-02 | Minor | Not fixed, deferral accepted | Local builder names unchanged; new ones added (STD-C73-14). See the judgement below. |
| STD-C73-03 | Minor | Partly fixed | `COMPLIANT_BODY` and `COMPLIANT_CALL` exist, `slice(3)` is gone, `BODY` is gone from `init.test.ts`. Not done: `WITH` x2 in `options.test.ts`, inline copies in `options.test.ts` and `names.test.ts`, no shared `buildWithFile`. Remainder rolled into STD-C73-14. |
| STD-C73-04 | Minor | Fixed | `INSTRUMENTATION_SOURCE` (a `SourceFile`) and `INSTRUMENTATION_PATH` (a string) in the fixtures; the detector core keeps `INSTRUMENTATION_FILE`. |
| STD-C73-05 | Minor | Partly done, remainder deferral accepted | The static-or-dynamic test in `init.test.ts` is now one behaviour; the snapshot tests for the included paths, the hidden folders and the T4 failures are `it.each` rows. Still multi-assertion: `sentry-snapshot.test.ts:94-98` (three look-alike paths) and `sentry-contract-options.test.ts:60-68` (same Arrange, two phrases). |
| STD-C73-06 | Minor | Not fixable | Branch name stays; accepted in round 1 (no rename). |
| STD-C73-07 | Info | Not fixed | Probe numbers remain in titles. |
| STD-C73-08 | Info | Not fixed | Message phrases are still literals in the tests, and the new tests add more (`a static import, re-export or require runs init at module load`, `may be named only in a static import`, `"transport" is not an allowed init option`). |
| STD-C73-09 | Info | Not fixed | Six exports still without a doc line. |
| STD-C73-10 | Info | Not fixed | Mutable constant arrays remain; the new `BOOT_MODULES`, `ROOT_EXCLUDED` and `NOT_APP_CODE` are `ReadonlyArray<string>`, which is the better pattern. |
| STD-C73-11 | Info | Open (architect) | Architecture v1.0.20 is in the PR merge; the tests tree still needs the new support files (now also `sentry-boot.ts`). |
| STD-C73-12 | Info | Carried | Good practice retained. |

## Judgement on the deferred findings
Accepted. STD-C73-02, 05 and 07 to 10 are Minor or Info items that the round 1 verdict already marked optional; none breaks a rule that blocks merge. The reason given (about 400 changed lines, no behaviour change) is fair: the same test files changed in behaviour in this pass (about 765 inserted lines), and a mechanical rename across five files in the same commit would make the behavioural diff harder for the quality and security reviewers to re-check. Two conditions: (1) the debt grew in this round (STD-C73-13, 14), so I recommend the orchestrator or master record it in one GitHub `tech-debt` issue ("tests/config/sentry-*: verb names for builders, one-behaviour tests, shared compliant body, doc lines"), picked up the next time these files change (the F4 env check in NUT-116 will touch the proof test and probably these fixtures); (2) STD-C73-13 (a file over 400 lines, which the first round's restructuring had removed) is cheap enough to fix in this PR if another change is pushed anyway, but it does not block.

## Other things checked in the new code (no finding)
- `sentry-boot.ts`: 130 lines; seven functions, all under 35 lines, cyclomatic complexity about 9 at most (`badReference`: five early returns, each a distinct rule); one exported function with a doc line; a header comment states the rule and S2/S6; constants for `register`, `NEXT_RUNTIME`, `nodejs` and `getEnv`; no `any`, `!` or cast; `ts.findAncestor` and `ts.isFunctionLike` used instead of manual parent loops where possible.
- `ALLOWED_KEYS` is an allow-list, in line with S4 and S6; `keyProblems` leaves spreads and computed keys to `bypassProblems`, so no duplicate messages (comment says so).
- `worthParsing` now always parses a file with a backslash; the doc comment states why (QLT-02).
- `ROOT_EXCLUDED` holds exact top-level names only, with a doc comment; `isEntered` and `isScannedSource` stay pure and tested apart from the disk walk.
- Untracked files in the dev worktree (`tests/acceptance/nut-19/c73-boot.test.ts`, `c73-keys.test.ts`) are QA's and not in the PR.

## Cross-references (not standards findings)
- reviewer-quality / reviewer-security: the substance of the new T4 boot-function rule, the `ALLOWED_KEYS` list (`environment`, `release` allowed) and `strayModuleNames` against architecture v1.0.20.
- solution-architect: tests tree in §10 (STD-C73-11).

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (new: Blocker 0, Critical 0, Major 0, Minor 2, Info 2; open from round 1: Minor 4 (02, 03 remainder, 05 remainder, 06), Info 5)
- Artefacts written/updated: `docs/06-reviews/NUT-19-c73/standards-r2.md` (branch `docs/NUT-1-status-sprint-02`)
- Jira / GitHub updates: summary comment posted on PR #110; no Jira comment this round
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator. Standards does not block the story gate; the deferral is accepted. Suggest one `tech-debt` issue for the remaining Minor test-naming and size items.
