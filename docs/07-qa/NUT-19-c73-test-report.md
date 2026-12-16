# Test Report: NUT-19 C73: Sentry tripwire hardening (PR #110, GitHub #101)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `f99460c` on `test/NUT-19-c73-tripwire-hardening` (PR #110, CI run 49675114772 green). QA adds tests and this report on top; `origin/master` is already merged (0 commits behind) |
| Environment | Windows 11, Node 24, Vitest 5.1.2; worktree `wt-s2-dev1`; synthetic fixtures only (no DSN, key or personal data). No build, no e2e (test-only change; CI ran e2e) |
| Date | 2026-12-15 |
| **Recommendation** | **ACCEPT.** F1, F2, F3, F5, F6 and amended T1 to T8 are enforced and the tripwire is dormant on today's repository. 0 open Sev-1/Sev-2/Sev-3. One Sev-4 (DEF-033, NUT-198, #111) and one test-quality finding, neither blocks. F4's `parseEnv` check is NUT-116 scope and was not run |

## Summary
Black-box verification of the hardened tripwire (`sentryContractProblems`, `readRepository`). I wrote 508 new tests from architecture v1.0.17 section 8 and issue #101, not from the developer's fixtures: mostly must-fail cases (one per indirect shape, rule branch and scan-scope path) plus must-pass cases (compliant spellings, look-alikes, documented exclusions). All 508 pass against `f99460c`. To show they test something, I applied 47 mutants to the detector in a scratch copy; 47 of 47 are killed (3 survived the first round, were closed by new cases, and were re-run). On the real repository the check reports no activation reason and no problem (dormant), and reads 155 source files and 698 paths in 162 ms.

## Verification Matrix
Basis: issue #101 F1 to F6, architecture section 8 S2/S6 and T1 to T8 (v1.0.17). Test files are in `tests/acceptance/nut-19/` (`c73-*.test.ts`); counts are tests, all passing.

| ID | Requirement | Test ID(s) | Technique | Result | Evidence |
|----|-------------|-----------|-----------|--------|----------|
| F1 | `init` only as the direct callee; indirect shapes fail with file and line | `c73-init` "C73-F1 / T4" (109): 36 indirect shapes in the init file and again in another src file (alias, namespace and bracket alias, `.call` `.apply` `.bind`, `Reflect.apply`, `(0, init)`, `(0, S.init)`, cast and `satisfies` callee, `?:` `\|\|` `??` callee, array and object holders, class static, default param, `boot(init)`, `.then(init)`, `setTimeout(S.init)`, `new`, tagged template, `export { init }`, `export { init as x }`, `export default init`); 12 fail-closed forms (re-exports, namespace copy, destructure, dynamic import, require, `import =`); 9 compliant spellings pass; 3 false-positive guards | Equivalence classes of call shapes, error guessing | Pass | 109/109; mutants M01 to M05, M02 killed |
| F2 | Scan skips only `src/generated` and `node_modules`; T3 name check repo-wide | `c73-snapshot` (45): 25 paths scanned (incl. look-alikes `src/generated-x`, `src/generatedfoo.ts`, nested `generated`, `src/coverage`, `src/.claude`, nested `.next`, `tests-extra`, `e2ee`, `src/tests`, `src/e2e`, `.mjs/.cjs/.mts/.cts/.jsx`); 14 listed exclusions not scanned; names seen in `tests/`, `e2e/`, `scripts/`, `src/generated`; compliant install read from disk is clean; same install fails with a look-alike directory. `c73-scope` T3 (113): 8 names x 12 places | Boundary values on paths, equivalence partitioning | Pass, with DEF-033 (Sev-4) for `*.test.*` and escaped specifiers | 158/158; mutants M30, M40 to M45 killed |
| F3 | Must-fail for a forbidden name in an init file outside `src/`, plus the negative side | `c73-names` "F3": 4 init paths fail T7; 4 non-init paths outside `src/` stay green; same name inside `src/` fails | Decision table (in src / has init) | Pass | 9 tests; mutants M25, M26 killed |
| F4 | Env allow-list (`parseEnv`) and startup check | Tripwire share only: T5 `spotlight`/`debug`, T8 S6 variable names (see below) | n/a | **Not run: NUT-116 scope** (`src/server/config/env-schema.ts`, not in this PR, as the developer and issue #101 state) | Issue stays open for it |
| F5 | `withSentryConfig` vs T7; init location and count; support files in tests tree | T7 refuses `withSentryConfig` (named, namespace, default call, `require`, `.mjs`, re-export); T4 location and count in `c73-init` "T4: where" (36) | Decision table | Pass for tests. Tests-tree line in architecture section 10 lists 2 of the 9 support files that now exist (see Issues for other roles) | Mutants M09 to M13, M27 killed |
| F6 | Optional: module sizes, verb names, one proof-path constant, lazy fixtures | Read of `tests/support/*` and `tests/config/sentry-*.test.ts` | Inspection | Pass: largest support file 321 lines, largest test file 348; names `makeFile`, `makeRepository`, `repositoryWith`, `addFiles`, `formatProblem`; `RUNTIME_PROOF_PATH` exported once | `wc -l` |
| T1 | Dormant unless a trace of Sentry exists; every trace activates | `c73-scope` dormant (2): real repo, and a Sentry-free repo full of look-alike text; T1 (15): 5 manifest sections, nested override, two alias values, 2 lock keys, 5 source forms | Equivalence partitioning | Pass | `activationReasons(readRepository(ROOT))` is `[]`; mutants M37 to M39 killed |
| T2 | Major 11, exact pin, only `@sentry/nextjs` | `c73-scope` T2 (17): 8 bad specs fail, 3 exact accepted, 3 bad majors, 3 other packages, lock-only, `@sentry/node` import | Boundary values | Pass | Mutants M35, M36 killed |
| T3 | No client/Edge file names, no Sentry import in browser code | `c73-scope` T3 (113) as F2, plus 9 look-alike names not refused, 6 browser-code imports | Equivalence partitioning | Pass | Mutants M30, M31, M46 killed |
| T4 | One init call, in `src/sentry.server.config.ts`, imported only by `src/instrumentation.ts`; no `@sentry/` import outside `src/`; direct callee | `c73-init` (145 with F1): zero init, second init (3 forms), init in 9 other files, 5 files outside `src/`, 14 importer forms (static, dynamic, `require`, `export *`, alias, `.ts`/`.js`, template literal, from scripts), instrumentation allowed in 4 forms, 3 look-alike names allowed | State and location table | Pass | Mutants M06 to M13 killed |
| T5 | S3 block entry by entry; no spread, cast, computed key; `spotlight: false` and `debug: false` | `c73-options` T5 (53): 13 flipped entries, 4 missing entries, extra entry, no `satisfies`, wrong type origin, 2 spreads, cast, computed key, 13 spotlight and 8 debug failure forms, 4 bad arguments, 2 acceptance tests | Boundary values, error guessing | Pass | Mutants M14 to M18, M22, M23 killed |
| T6 | `beforeSend: scrubSentryEvent` from the allow-list module | `c73-options` T6 (24): 9 wiring failures, 10 import failures (incl. relative look-alikes), 4 accepted paths, bare second init in another file | Equivalence partitioning | Pass | Mutants M19 to M21 killed |
| T7 | Forbidden names, import allow-list, `withSentryConfig`, `spotlightIntegration` | `c73-names` T7 (72): 10 names x 3 spellings, 14 refused imports, 7 namespace members x 2, 8 `withSentryConfig`/`spotlightIntegration` placements, comment-only ignored, QLT-03/SEC-05 string shapes (4), allowed imports pass | Error guessing | Pass | Mutants M24 to M29, M47 killed |
| T8 | Runtime proof exists and references `registerAction`, a stub transport, `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_SPOTLIGHT` | `c73-names` T8 (18): missing, empty, 10 partial or comment-only or string-only proofs, 4 accepted spellings, dormant needs no proof | Equivalence partitioning | Pass | Mutants M32 to M34 killed |
| S2/S6 messages | Message names rule, file, line, points to section 8, never `sendDefaultPii` | `c73-names` "failure messages" (4) | Format check on every problem of a broken fixture | Pass | |
| Dormancy | Tripwire dormant on today's repo | `c73-scope` "dormant" and `tests/config/age-gate-redaction.test.ts` | | Pass | no `@sentry` in `package.json` or `package-lock.json` (grep count 0) |

## Test-case design notes
Techniques: equivalence partitioning of call shapes (direct, held, passed, exported, re-exported) and of repository paths (scanned, excluded, look-alike); boundary values on exclusion paths (`src/generated` vs `src/generated-x` vs `src/generatedfoo.ts`) and on version specs; decision tables for T7 scope (inside `src/` x has an init call) and T5 entries; error guessing for obfuscation (escapes, computed specifiers, CRLF and BOM, shadowing parameters). The 8 old test titles that no longer exist verbatim were traced: 6 were renamed, 2 were dropped (finding T-1).

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| QA acceptance (new) | `npx vitest run tests/acceptance/nut-19/c73- --maxWorkers=2` | 508 | 508 | 0 | 0 | 17 s |
| Developer tripwire files (reference) | `npx vitest run tests/config/sentry-*.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=1` | 315 | 315 | 0 | 0 | |
| Old tripwire tests on `origin/master` detector (baseline, scratch) | `vitest run` in scratch | 131 | 131 | 0 | 0 | |
| Full unit regression | `npx vitest run --maxWorkers=1` through `locked3.sh` | 3,957 (151 files) | 3,955 | 1 (see below) | 1 todo (pre-existing) | 1,361 s |
| Type-check | `npx tsc --noEmit` | exit 0 | | | | 43 s |
| Lint + format | `npm run lint` through `locked3.sh` | exit 0 (ESLint, Prettier clean; second run 20:39 after the last file edit) | | | | |
| CI (not re-run) | run 49675114772: quality, security, e2e chromium 1/2 and 2/2 | 4 jobs | 4 success | 0 | | |

Mutation probes (scratch copy only, never in the shared worktree): 47 mutants of `sentry-init.ts`, `sentry-source.ts`, `sentry-contract-init.ts`, `sentry-contract-names.ts`, `sentry-contract.ts`, `sentry-snapshot.ts`; the QA tests run with `--bail=1`. First round: 44 killed, 3 survived (M02 export-alias special case, M19 relative look-alike scrubber path, M34 string-literal env names in the T8 proof). New cases were added for each and all three re-run killed: **47 of 47**. The developer's own 24 mutants overlap on purpose; none of mine reuses their fixtures.

## Non-Functional Checks
| Check | Method | Result |
|-------|--------|--------|
| Performance | `readRepository` plus `sentryContractProblems` on the real worktree; on 3,300 in-memory files (300 import Sentry) | Real repo: 155 source files, 698 paths, read 162 ms, check 29 ms. Synthetic: check 2.8 s. The old walk skipped any `generated` directory; the new walk reads every directory outside the exclusions (docs, prisma, scripts), still well inside the unit-test timeout |
| Security smoke | Tripwire is a control, not a runtime path. Obfuscation and layout probes P1 to P37 (below) | One Sev-4 gap (DEF-033); everything else detected or fails closed |
| Dormancy | Tripwire on today's repo | Pass, see matrix |
| Accessibility | n/a (no UI) | n/a |

## Exploratory Notes
Charter: break the new detector with realistic and adversarial Sentry layouts, 45 minutes, scratch copy. Probes run (result in brackets): second init in `*.test.ts`/`*.test.tsx` imported by app code (undetected, DEF-033); same in `*.spec.ts` (detected); escaped specifier `"@sentry/nextjs"` and `"../sentry.server.config"` (undetected, DEF-033); computed or concatenated dynamic import of the init file (undetected, a limit the developer states); init in `sentry.server.config.js/.mjs/.tsx` (detected, T4); CRLF plus BOM compliant init (clean, correct); shadowing parameter named `init` in the init file (detected, fail closed); subpath import `@sentry/nextjs/server` (detected, T2); `import "@sentry/nextjs"` side-effect import (not flagged: allowed package, no binding; harmless); `.d.ts` module declaration (not flagged, no import); namespace copy, computed key `S[k]`, `globalThis` holder (detected by T7); `<init />` JSX name (detected); barrel `export * from "../sentry.server.config"` (detected).
Observations that are not defects: the walk never enters `.claude`, `claude-agent-team-kit`, `coverage` and `.next`, so the T3 name check does not see client or Edge names there (architecture T3 says "outside `node_modules`"); a symlink to a directory would make `readRepository` throw (`EISDIR`), which fails loudly and not silently.

## Findings
| ID | Finding | Severity | Status |
|----|---------|----------|--------|
| DEF-033 (NUT-198, #111) | T4 scan skips every `*.test.*` file in `src/` (not on the architecture's exclusion list) and any file with an escaped Sentry specifier; hides a second init from T1, T4, T7 | Sev-4 | Open: needs an architect ruling (add the exclusion to section 8, or drop it); not a blocker, must be settled before NUT-116 |
| T-1 (test quality, no ticket) | The refactor dropped two QLT-03/SEC-05 regression tests ("comment opener inside a string", "`//` inside a URL string"). The AST reader makes the bug class unlikely, but the guard was lost | Sev-4 | Closed in this run: QA restored both plus two more shapes in `c73-names` (4 tests) |

## Issues for other roles
- solution-architect: section 8 (line "Tripwire rules") names `sentry-contract.test.ts` and `sentry-contract.ts`; section 10 tests tree lists 2 support files, the code now has 9 (`sentry-contract-core`, `-init`, `-names`, `sentry-init`, `-snapshot`, `-fixtures`, `-assertions`) and 6 test files. Update the tree and decide DEF-033.
- developer (NUT-116): F4 `parseEnv` allow-list and its unit tests remain; the T8 proof must set both S6 variables (the tripwire now requires it).

## Residual Risks / Notes
- The tripwire is a source-level backstop. The C54 (b) runtime proof (STORY-01.08) and the env allow-list (F4) are what stop `SENTRY_TRACES_SAMPLE_RATE` and `SENTRY_SPOTLIGHT`; nothing in this PR can see them at runtime.
- Dynamic or computed specifiers cannot be read from source (developer's note, confirmed by probe P3, P32).
- Not run, by instruction: build, e2e (CI run 49675114772 covers them). One compound shell command was refused by the permission system (a `sed` plus run on a scratch file); I did not retry that command and redid the edit with the edit tool inside the scratch directory.
- Scratch copies live in `.claude/tmp/qa-nut19-c73/` (mutation copy, old-detector baseline, logs). Housekeeper may remove them.

## Regression note (full unit suite, 19:37 to 19:59, `--maxWorkers=1`, through `locked3.sh`)
150 of 151 files passed (3,955 tests). One failure: `tests/acceptance/nut-12/ac1-migrations.test.ts` "AC1-11 two builds at the same moment end with one bookkeeping row per migration and one extension", `TestTimeoutError: Test timed out in 60000ms`. This branch changes only files under `tests/` that no NUT-12 test imports (`tests/support/sentry-*.ts` and `tests/config/sentry-*`), so it cannot cause the failure. The test starts two concurrent builds against a real PostgreSQL; other agents were running browsers and servers on the machine during this window, and the suite is already known to time out under load (GitHub #99, AC6-10). The same file is re-run alone (below) and CI run 49675114772 is green on the same code, which includes this test. RERUN_RESULT
