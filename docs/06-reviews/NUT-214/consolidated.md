# NUT-214: consolidated review findings (PR #127, head 103e774)

Story: C83 Sentry boot tripwire rules (test-only). G5 PASS: CI 49813472186 green on 103e774, the developer's locked lint, unit (4760) and build green, no src or package diff. The user waived the mutation run (decision 2, 2026-12-16).

| Reviewer | Verdict | B / C / Ma / Mi / Info | Report |
|---|---|---|---|
| standards | APPROVE WITH COMMENTS | 0 / 0 / 0 / 8 / 4 | standards.md (8c2ecc3) |
| quality | APPROVE WITH COMMENTS | 0 / 0 / 0 / 2 / 4 | quality.md (2222aef) |
| performance | APPROVE | 0 / 0 / 0 / 0 / 2 | performance.md (f69fe30) |
| security | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 3 | security.md (4fa80d2) |
| QA | pending (paused 2026-12-16) | — | docs/07-qa/NUT-214-test-report.md on the PR branch |

## Fix list for the developer (one pass, sorted by severity)

| # | IDs | Severity | Where | Fix |
|---|---|---|---|---|
| 1 | SEC-01 = QLT-01 | Minor | `tests/support/sentry-boot-process.ts:21-37` | Normalise the assignment target before the identifier test: strip parentheses, `as` and `satisfies` casts and `!`, and accept chains of `globalThis` / `global`. Add must-fail PROCESS cases for `(globalThis as unknown as {process: unknown}).process = …`, `(globalThis).process = …`, `globalThis!.process = …` and `globalThis.globalThis.process = …`. |
| 2 | QLT-02 | Minor | `tests/config/sentry-contract-boot.test.ts:176-183`; `tests/support/sentry-assertions.ts:14,25` | Make the two NOT_BOOT cases (escaped alias, relative import) assert their reason. Correct the PR's exclusion note. Stop the legacy `expectEveryCaseToFail` / `expectProblem` from accepting a bare "T4" with no reason for boot-order cases, or limit them to the non-boot-order checks. |
| 3 | STD-03, STD-04, STD-05, STD-08 | Minor | Sentry test files (see standards.md) | Remove duplication. Share the `IMPORT` / `GUARD` constants, the fixture builder and the line-lookup helper. Use the existing `readText` in `process.test.ts:61`. Drop the `REASON` re-export from `c82-fixtures.ts`. |
| 4 | STD-06 | Minor | `writtenThrough`, `destructuring`, `declares` | Add an inline justification for complexity over the limit (as STD-C82-01 did), or simplify. |
| 5 | STD-07 | Minor | `tests/support/sentry-boot.ts:86` | Rename `shadowed` to say it holds problem messages. |

Constraints: tests only, nothing under `src/` or in `package.json`, every file under 400 lines, no mutation run. Then run the quality loop (targeted sets, then locked lint, unit and build), and push.

## Routed elsewhere (not blocking #127)

| IDs | Owner | Item |
|---|---|---|
| STD-01, STD-02, QLT-03, quality "outside §8" note | solution-architect (docs PR) | §8 T4: list the extra reason labels STATIC, PLACEMENT and NOT_BOOT; say that the PROCESS check runs only for boot modules that reach the init file; record that `Object.defineProperty`, `Object.assign` and `Reflect.set` on `globalThis` with `"process"` are outside the rule, or extend it. §10: add the four new test files and correct the file count. |
| SEC-02 | solution-architect, scrum-master, NUT-116 developer | Condition for NUT-116 T7 (C54 (b)): install the `process.exit` stub before importing `src/instrumentation.ts`; after `register()`, assert that `process.exit` is still that stub, was called with `1`, and that no Sentry client exists. Optional hardening: fail writes to `process` members in boot modules, and add `no-eval`. |
| QLT-05 | NUT-19 owner | GitHub #128: the ac3-age-rules sweep exceeds its 60 s timeout under load. |
| STD-09 | orchestrator | The squash commit message must be a Conventional Commit. |
| PRF-01, PRF-02, QLT-04, QLT-06, SEC-03, SEC-04 | none | Info, no action. |

## Re-review after the fix pass
reviewer-security (SEC-01), reviewer-quality (QLT-01, QLT-02) and reviewer-standards (STD-03 to STD-08) check the fixes. QA re-verifies them and the regression. Performance needs no re-review.

## Round 2 (head ca4937c) and round 3 (head 5a37e7c)

| Reviewer | Round 2 | Round 3 | Open B/C/M | Report |
|---|---|---|---|---|
| standards | APPROVE WITH COMMENTS (STD-03 to STD-08 resolved; STD-09 open) | not needed (no new finding in its area) | 0 | standards-r2.md (dbd68c6) |
| quality | APPROVE WITH COMMENTS (QLT-01, QLT-02 resolved; new QLT-R2-01, QLT-R2-02 Minor) | APPROVE (both resolved; Info QLT-R3-I1..I3, optional) | 0 | quality-r2.md (377abe3), quality-r3.md (a733122) |
| performance | not needed | not needed | 0 | performance.md (f69fe30) |
| security | APPROVE WITH COMMENTS (SEC-01 resolved; new SEC-R2-01 Minor) | APPROVE (SEC-R2-01 resolved; Info SEC-R3-01) | 0 | security-r2.md (33591c9), security-r3.md (7c5264b) |

Fix pass 2 (5a37e7c, after merging master a11a93a): SEC-R2-01 (`TypeAssertionExpression` in PASS_THROUGH + must-fail cases), QLT-R2-02 (guard self-tests), QLT-R2-01 (PR description). Locked lint 0, tsc 0, `npm test` 186 files 5277 passed / 0 failed; CI 50779013586 green.

Remaining at merge: STD-09, squash title `test(security): Sentry tripwire C83 rules, reasons asserted on every boot-order case [NUT-214] (#127)`.
