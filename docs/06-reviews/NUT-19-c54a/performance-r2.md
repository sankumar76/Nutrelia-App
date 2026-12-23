# Review Report — NUT-19 (C54 (a), PR #95) — Performance, Round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (new diff only: `0fb3fa2..ffdad2c`) |
| Base…branch | `master...test/NUT-19-c54a-sentry-tripwire` |
| Commit reviewed | ffdad2c |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

## Summary
Round 2 turns the one-file tripwire into a TypeScript-AST detector (`tests/support/sentry-source.ts`, `tests/support/sentry-contract.ts`) with 131 fixture tests in a new file `tests/config/sentry-contract.test.ts`. It is still test-only: no runtime code, no new dependency (`typescript` 6.0.3 is already a devDependency), no CI workflow change. The repository check is now cheaper than in round 1 (0.6 to 1.7 s against 2.7 s) because of PRF-01's fix, and it parses zero ASTs today. The extra cost is the 131 fixture tests and one more import of `typescript` per test file, about 8 to 12 s of worker time. The `quality` job did not get longer in CI. PRF-01 is resolved. Two Info items, no action required.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Round 2 diff read | `git diff 0fb3fa2..ffdad2c` | 4 files, +1,471/-196, all under `tests/`. `.github/` and `package.json` untouched |
| Timing, both files together (5 runs, local, `--maxWorkers=1`) | `npx vitest run tests/config/sentry-contract.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=1` | 160 tests. Vitest Duration 11.99 s, 12.73 s, 13.35 s, 13.45 s (the 4th and 5th with `--reporter=verbose`). Shell wall time 31 to 52 s, almost all `npx` start-up on a busy machine, not test time |
| Timing, each file alone | same, one file | `sentry-contract.test.ts`: 131 tests, 12.44 s (tests 59%, import 30%, transform 10%). `age-gate-redaction.test.ts`: 29 tests, 5.5 s and 8.4 s |
| Per-test timing | `--reporter=verbose` | Repository check 0.6, 1.1, 1.4 and 1.7 s across runs (round 1: 2.7 s). Fixture tests: only 4 of 131 are over 100 ms (124 to 398 ms, the first tests in the file, which pay the one-off `typescript` parse warm-up). The rest are about 10 to 60 ms |
| Scale of the walk | `git ls-files src` and a `@sentry`/forbidden-name search of `src` | 195 tracked files outside `src/generated`. 0 files contain `@sentry` or any name in `WORTH_PARSING`, so 0 files are parsed |
| CI impact | CI run 49620068209 (figures given by the orchestrator; not re-fetched) | `quality` job 18:55:48 to 18:58:30 UTC = 162 s. Round 1 run 49563538892 was 14:29:55 to 14:32:53 = 178 s. No increase visible; the 16 s difference is runner noise |

Caveat on the local numbers: the machine was shared with other agents, so absolute times are inflated and noisy. Also, in two of my combined runs `tests/support/sentry-contract.ts` in the worktree carried an uncommitted one-line edit (`ALIAS_PREFIX = /^\0never$/`), which looks like a mutation probe by another process. It made one test fail in two runs and was gone when the tree was clean again (last two runs: 160 passed). That edit is not part of ffdad2c and does not affect timing. Reviewers and QA sharing one worktree can see flaky failures from this; see Issues for other roles.

## CI time budget (architecture §9.2, v1.0.13)
- `quality` job `timeout-minutes: 15` (`.github/workflows/ci.yml:37`). 162 s is 18% of 900 s. Green band is up to 60%, so there is a lot of headroom. This closes the round 1 gap ("percentage not checked").
- No e2e job touched; the Firefox, WebKit and Chromium budgets and the sharding enabler (GitHub #88) are unaffected.
- Estimated added cost against round 1: the 131 fixture tests plus a second `typescript` import, about 5 to 10 s of one worker (estimate, not isolated; CI runs files in separate workers in parallel so the wall delta is the longer file, not the sum).

## Round 1 findings
| ID | Status | Evidence |
|----|--------|----------|
| PRF-01 (Minor): `src/generated` walked and read | **Resolved** | `tests/config/age-gate-redaction.test.ts:88-102`: `SKIPPED_DIRECTORIES = {"generated", "node_modules"}` is pruned during the walk, using `readdirSync(..., { withFileTypes: true })`, so there is no `statSync` per entry and the 14 generated files (517 KB) are never entered. The extension filter and the `.test.` exclusion also run before any read. Repository check fell from 2.7 s to 0.6 to 1.7 s |
| PRF-02 (Info): no timing guard | **Still open, accepted** | Unchanged and still Info. QA's per-sprint regression figures track `quality` job time; `quality` is at 18% of its timeout |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-R2-01 | Info | tests/support/sentry-contract.ts:110-111, 131-138 | §9.2 CI time budget (scaling with `src`) | Cost model of the new detector. Walk plus read is O(files in `src`) and every candidate file is still read in full (`read(path)` for all 195) before the `WORTH_PARSING` text test decides whether to parse it. Parsing is O(file size) and is bounded to files that mention `@sentry` or one of 10 forbidden names, so it grows with Sentry-related files (a handful), not with `src`. | Today: 0 parses, 0.6 to 1.7 s. Estimate: about 5 to 8 ms per file for walk plus read on this machine, so about 1,000 files is about 5 to 8 s, which stays small against a 900 s timeout. Once Sentry lands, expect roughly 5 to 10 parses of small files (tens of ms each). | None needed. Optional if `src` passes about 1,000 files: skip reading files whose size is above a cap, or read lazily. |
| PRF-R2-02 | Info | tests/support/sentry-source.ts:39-48, 166-170 | §9.2 (hygiene) | `descendants` is a recursive generator that allocates a children array per node and re-yields through `yield*`, which costs O(depth) per node; `initCalls` spreads the whole generator into an array before filtering. Similar full walks are repeated per rule (`sentryReferences`, `nameHits`, `namespaceUses`, `initCalls`). | Roughly 4 to 6 passes over each parsed tree. Only parsed files pay, and for a 500-line file that is a few ms per pass. No measurable effect at current or foreseeable scale. | None needed. Do not optimise unless a parsed file grows into the thousands of lines. |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| CI time budget (§9.2, v1.0.13; RISK-014) | Negligible. `quality` at 18% of its 15-minute timeout (Green). Round 2 adds an estimated 5 to 10 s of one worker; the measured job time did not rise | PRF-R2-01, PRF-02 |
| NFR-04 (privacy) | Out of scope for performance; the tripwire is covered by the security and quality reviews | none |
| Runtime latency and throughput NFRs | None. Test-only change; nothing ships in the bundle (`typescript` is imported only from `tests/`) | none |

## Issues for other roles
- Orchestrator / QA: avoid running mutation probes in the same worktree that reviewers read at the same time. Two of my combined runs failed because of an uncommitted edit to `tests/support/sentry-contract.ts` that was not part of the reviewed commit. Use a separate worktree or restore before handing over.

## Previous Findings
PRF-01 resolved. PRF-02 remains open as Info and is accepted.
