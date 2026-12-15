# Test Report: NUT-19 C54 (a): Sentry request-data tripwire (PR #95, GitHub #82)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `8af7a04` on `test/NUT-19-c54a-sentry-tripwire` (one file: `tests/config/age-gate-redaction.test.ts`) |
| Environment | Windows 11, Node 24, Vitest 5.1.2; worktree `wt-s2-dev1`; synthetic placeholders only; no build, no e2e (test-only change, memory guard) |
| Date | 2026-12-15 |
| **Recommendation** | **REJECT** (2 open defects: DEF-027 Sev-2, DEF-028 Sev-4). Fix is small; re-verify with the same probes |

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
