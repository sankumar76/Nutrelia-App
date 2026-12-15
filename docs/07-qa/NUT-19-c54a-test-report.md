# Test Report: NUT-19 C54 (a): Sentry request-data tripwire (PR #95, GitHub #82)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `8af7a04` on `test/NUT-19-c54a-sentry-tripwire` (one file: `tests/config/age-gate-redaction.test.ts`) |
| Environment | Windows 11, Node 24, Vitest 5.1.2; worktree `wt-s2-dev1`; synthetic placeholders only; no build, no e2e (test-only change, memory guard) |
| Date | 2026-12-15 |
| **Recommendation** | Round 1 (`8af7a04`): REJECT (DEF-027 Sev-2, DEF-028 Sev-4). **Round 2 (`ffdad2c`): ACCEPT**, 0 open defects (see "Round 2" at the end) |

## Summary
The tripwire does what the PR claims in the simple shapes: green on the real repository (no `@sentry/*` exists), red when a dependency or a Sentry import appears without scrubbing, green for a compliant init, and the 11 detector tests catch every mutation of the detector I tried except one. It does not yet meet the acceptance condition of D-033 (1) ("fails as soon as a Sentry dependency is added without that scrubbing"): a fully scrubbed init plus a bare init in another file passes, and `delete event.request?.data` is counted as dropping the whole request. Both gaps were also found by reviewer-quality (QLT-01, QLT-02); I reproduced them with probes. The first is the standard Next.js layout (client, server, edge inits), so it is not exotic.

## Acceptance condition verification
Condition source: GitHub #82 item 1, C54 row, D-033 (1), D-039 (3). Probes are uncommitted local edits, reverted after each run (`git status` empty and `git diff --quiet` true after every probe; checked again at the end).

| ID | Condition | Probe / test | Expected | Result |
|----|-----------|--------------|----------|--------|
| C54a-1 | Dormant while no `@sentry/*` exists | `npx vitest run tests/config/age-gate-redaction.test.ts` on 8af7a04 | green | Pass: 1 file, 39 passed (the `it.todo` is gone; 27 earlier tests unchanged) |
| C54a-2 | Red when a dependency lands unscrubbed | P1: `"@sentry/nextjs": "^11.0.0"` added to `package.json` | red | Pass: 1 failed / 38 passed; problems `no beforeSend hook`, `sendDefaultPii is not false`; message "Sentry is present without request-data scrubbing ..." |
| C54a-3 | Red when a leaking init exists | P2: `src/zz-probe.ts`, `sendDefaultPii: false`, `beforeSend` that adds placeholder `dateOfBirth` and `password` to the event and keeps the request, no dependency | red | Pass: 1 failed (one problem: beforeSend does not drop request data) |
| C54a-4 | Red for a root config file | P4: root `sentry.server.config.ts`, `sendDefaultPii: true`, `beforeSend: (e) => e` | red | Pass: 1 failed, 2 problems |
| C54a-5 | Green for the compliant shape | P3: dependency plus `src/zz-probe.ts` with `sendDefaultPii: false` and `delete event.request` | green | Pass: 39 passed |
| C54a-6 | Dependency plus bare second init | P8: P3 shape plus root `sentry.server.config.ts` `Sentry.init({ dsn })` | red | **Fail**: 39 passed (DEF-027) |
| C54a-7 | Partial scrub | P9: `delete event.request?.data` only | red | **Fail**: 39 passed (DEF-027) |
| C54a-8 | Two inits in one file, second bare | P7: compliant init plus `Sentry.init({ sendDefaultPii: false })` | red | **Fail**: 39 passed (same cause as P8, DEF-027) |
| C54a-9 | Aliased package | P5: `"errs": "npm:@sentry/nextjs@^11.0.0"` | red | **Fail**: 39 passed (DEF-028) |
| C54a-10 | Init outside `src/` and root files | P6: `scripts/zz-probe.ts` imports `@sentry/node`, `sendDefaultPii: true` | n/a | Passes, by design (scripts are not app code; noted as residual, not a defect) |

Mutation check on the placeholder leak (the brief's check): P2 turns the repository test red (`expected [ Array(1) ] to deeply equal []`), the revert returns it to green (39 passed), `git diff` clean.

## Mutation check of the detector itself (kills the detector tests?)
Each edit applied to the test file, run, reverted with `git checkout`.

| Mutant | Killed by | Result |
|--------|-----------|--------|
| D1 `dropsRequestData` always true | "fails a beforeSend that never touches the request", "accepts deleting ... one by one, but not only some" | Killed (2 failed) |
| D2 `stripComments` returns source unchanged | "does not count a beforeSend ... only in a comment" | Killed (1 failed) |
| D3 `sentryScrubbingProblems` always `[]` | 7 detector tests; repository check stays green (dormant) | Killed (7 failed). Shows the repository check alone cannot catch a broken detector |
| D4 `(?=\S)` guard removed | 5 tests | Killed (5 failed) |
| D5 `peerDependencies` removed | "finds Sentry packages in every dependency section" | Killed |
| D6 `-internal` alternative removed | same test | Killed |
| D7 config-file-name branch (`sentry.*.config.*`, `instrumentation*`) removed from the file filter | none | **Survived** (39 passed): no test covers a Sentry init file that has no `@sentry/` text. Minor, folded into the DEF-027 fix |

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Target file (this QA run) | `npx vitest run tests/config/age-gate-redaction.test.ts` | 39 | 39 | 0 | 0 | 10 s |
| Full unit suite, orchestrator G5 on 8af7a04 (not re-run by QA, see Notes) | `npm test` | 3,167 | 3,167 | 0 | 1 todo (pre-existing) | 141 files |
| CI run 49563538892 on 8af7a04 | quality, security, e2e (chromium) | 3 jobs | 3 success | 0 | | quality 2m58s, security 21s, e2e 8m7s |
| Lint, type-check | G5 (orchestrator): lint exit 0, `tsc --noEmit` exit 0 | | | | | |

## Non-Functional Checks
| Check | Result |
|-------|--------|
| Security smoke | Test-only change: no route, input or runtime path. The tripwire is the security control; its gaps are DEF-027 and DEF-028. No secret or personal data in the diff (placeholders: `example.invalid`, `1900-01-01`, `placeholder-password` used only in uncommitted probes) |
| Performance | The repository check reads `package.json` and scans `src/**` plus root files; it ran inside the 10 s file run (check 599 ms to 1.6 s) |
| Accessibility | n/a (no UI) |

## Exploratory Notes
Charter: break the detector with realistic Sentry setups, 30 minutes. Found: the per-run joined-text design (P7, P8), optional chaining (P9), alias (P5). Not found: comment and `//` URL handling is safe in the failing direction (a `//` inside a string can only hide text, which makes the check fail, not pass). Limit stated by the developer and confirmed: source-level only; it does not prove the hook runs. STORY-01.08 owns the runtime test (C54 (b)).

## Defects
| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-027 (NUT-150, #96) | Tripwire passes a bare second init and a partial delete via optional chaining (= QLT-01, QLT-02) | Sev-2 | Open | AC-7 Sentry half, C54 (a) |
| DEF-028 (NUT-151, #97) | Tripwire misses an npm-aliased `@sentry` package | Sev-4 | Open | AC-7 Sentry half |

## Residual Risks / Notes
- Full `npm test` not re-run by QA: the orchestrator reported low commit memory (3.5 GB, below the 4 GB guard) and asked for single-file runs. Basis for regression: G5 run (3,167 passed) and CI run 49563538892, both on 8af7a04; the change is one test file, whose 39 tests QA ran.
- Even after the fix the tripwire is a backstop. D-033 (1) still needs the STORY-01.08 runtime test and the reviewer-security `package.json` check before any `@sentry/*` PR merges.
- To accept after fix: rerun P8, P9, P7, P5 (expect red), P3 (green), the target file and CI on the new head.

---

# Round 2: re-verification on `ffdad2c` (2026-12-15)

| Field | Value |
|-------|-------|
| Build / commit | `ffdad2c` on `test/NUT-19-c54a-sentry-tripwire` (tests only: `tests/config/sentry-contract.test.ts`, `tests/support/sentry-contract.ts`, `tests/support/sentry-source.ts`, `tests/config/age-gate-redaction.test.ts`) |
| Contract | architecture v1.0.15 section 8 "Sentry contract", rules T1 to T8 |
| Method | Probes re-verified through the committed in-memory fixtures (no scratch files). Repo-level check: one uncommitted edit to the tracked `package.json`, reverted with `git checkout -- package.json`. Nothing created in `src/` or the repo root |
| **Recommendation** | **ACCEPT** (DEF-027 and DEF-028 verified fixed; 0 open defects; regression green) |

## Probe re-verification
Each fixture asserts the rule and the file named in the problem (`expectProblem`), so a red result for another reason does not count.

| Probe | Round 1 | Fixture in `tests/config/sentry-contract.test.ts` | Asserts | Round 2 |
|-------|---------|-------------------------------------------------|---------|---------|
| P3 compliant, expect green | green | T1 "stays green on the compliant repository (probe P3)": `@sentry/nextjs` 11.27.0 pinned, lock 11.27.0, init with the S3 block `satisfies ExhaustiveDataCollection` and `beforeSend: scrubSentryEvent`, runtime proof present; also the T2, T6 and T7 "accepts" tests | `sentryContractProblems(...)` equals `[]` | Pass |
| P7 compliant init plus bare second init in one file | green (DEF-027) | T4 "a compliant init plus a bare second init in one file (QLT-01, P7)" | T5 problem on that file | Pass (red) |
| P8 compliant file plus bare init in root `sentry.server.config.ts` | green (DEF-027) | T4 "a compliant init file plus a bare init in another file (P8)" | T5 problem on `sentry.server.config.ts` | Pass (red) |
| P9 `delete event.request?.data` | green (DEF-027) | T6 "a partial delete with optional chaining (probe P9)"; also "a v10 style beforeSend that deletes event.request" | T6 problem (only `beforeSend: scrubSentryEvent` imported from the allow-list module passes) | Pass (red) |
| P5 `"errs": "npm:@sentry/nextjs@^11.0.0"` | green (DEF-028) | T1 "activates on an npm: alias value (probe P5)" and "an npm: alias in overrides"; T2 "an alias of @sentry/nextjs under another name (probe P5)" and the spec `npm:@sentry/nextjs@11.27.0` | Tripwire activates; T2 problem on `package.json` | Pass (red) |

Also present and checked by name: aliased init (`import { init as start }`), bracket init (`S["init"]`), non-literal init argument, comment-only `beforeSend`, SEC-01 spread plus `as` cast, T3 client and Edge files, T7 names and namespace members, T8 proof cases, and failure messages that never name `sendDefaultPii` as the fix.

**Repo-level check of P5** (real `package.json`, `errs` added, then reverted): `npx vitest run tests/config/age-gate-redaction.test.ts --maxWorkers=1` gave 1 failed / 28 passed with three problems: `T2 ... dependencies has "errs": "npm:@sentry/nextjs@^11.0.0"; @sentry/nextjs is the only direct Sentry dependency`, `T2 ... @sentry/nextjs is not a direct dependency`, `T8 ... tests/integration/sentry-envelope.test.ts: the file does not exist`. After `git checkout -- package.json`: `git status` empty, `git diff --quiet` true.

**Mutation check** (edits to the tracked support file, each reverted with `git checkout`): an alias regex that never matches kills 2 tests (the T1 alias activation tests); analysing only the first `init` per file kills the P7 fixture. Observation, not a defect: the T2 alias fixture alone does not discriminate, because it also fails on "no direct @sentry/nextjs dependency"; the T1 fixtures and the repo-level run above carry the alias coverage.

## Results
| Suite | Command | Total | Passed | Failed |
|-------|---------|-------|--------|--------|
| Tripwire files (QA) | `npx vitest run tests/config/sentry-contract.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=1` | 160 (131 + 29) | 160 | 0 |
| Full unit suite (orchestrator G5, not re-run by QA) | `npm test` | 3,288 in 142 files | 3,288 | 0 |
| Lint, type-check (G5) | `npm run lint`, `npx tsc --noEmit` | | exit 0, exit 0 | |
| CI run 49620068209 on `ffdad2c` | quality, security, e2e | green | | AC6-10 pool-size test failed on the first run and passed on re-run |

Regression basis is the G5 run plus CI, as instructed (no full suite, build or e2e by QA). The AC6-10 pool-size intermittent failure is outside this PR's diff (tests only, no src change) and is tracked as follow-up #99. It is not a defect of this PR: nothing links it to the tripwire files.

## Defects
| ID | Status |
|----|--------|
| DEF-027 (NUT-150, #96) | Verified fixed, closed |
| DEF-028 (NUT-151, #97) | Verified fixed, closed |

Open defects: 0 (Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0).

## Residual risks
- Still a source-level tripwire. The runtime proof (C54 (b)/(c), `tests/integration/sentry-envelope.test.ts`, STORY-01.08) is required by T8 once Sentry appears; T8 fails closed until it exists.
- Files outside `src/` and root source files (for example `scripts/`) are not scanned (round 1 P6; by design). Test files (`*.test.*`) are excluded from the scan.
