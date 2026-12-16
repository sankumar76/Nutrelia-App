# Review Report — NUT-211 (C82, Sentry tripwire v1.0.21 rules) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...test/NUT-211-c82-tripwire-v1021` (PR [#120](https://github.com/sankumar76/Nutrelia-App/pull/120)) |
| Commit reviewed | `dbb2166`; CI run 49746594702 green |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE** |

## Summary
Test-only change (12 files under `tests/`, +1191 / -274; no `src`, no dependency, no workflow). The new guard and
`getEnv()` recognisers run only for a file that references `src/sentry.server.config.ts`. No file in the repository does
today, so on the real repository they run zero times and the repository check keeps the cost PRF-01 of PR #110 recorded
(this run: 494 ms cold, the whole "any Sentry in the repository" test; 1.2 s for the real-repository activation test).
The snapshot walk, the read filter and the `worthParsing` pre-filter are untouched by this diff. The added cost sits in
124 new fixture cases (about 0.73 s of test time, 3 new files). In CI the `quality` job took 226 s (25% of its 15 min
timeout, Green) and `npm test` took 118 s, inside the 106 to 134 s band of the four most recent runs on other branches
and on `master`. No finding touches an NFR target. One Info item only.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff and both recognisers read in full | `git diff origin/master...dbb2166`; `tests/support/sentry-boot-guard.ts`, `sentry-boot-env.ts`, `sentry-boot.ts`, `sentry-contract-core.ts`, `sentry-fixtures.ts` | 12 files; the walk (`sentry-snapshot.ts`), `scanSources` and `worthParsing` are not in the diff |
| Call path | `importerProblems` (`sentry-boot.ts:62`) filters with `referencesTo(..., INIT_FILE)` first; the guard and env recognisers run only inside `badReference`, for a reference in a boot module | zero references in the repository today, so zero executions on the real repo |
| One serial timing run (local Windows, cold) | `npx vitest run tests/config/sentry tests/config/age-gate-redaction tests/acceptance/nut-19 --maxWorkers=1` (JSON reporter) | 19 files, 1262 tests: 1261 passed, 1 todo (pre-existing), 0 failed; wall 52.4 s, of which 23.5 s is `ac3-age-rules.test.ts` (unrelated, date sweeps) |
| CI figures | `gh run view 49746594702`, `49745081137`, `49741197491`, `49738684675`, `49710150398` (job and step timestamps) | table below |
| Not run (per brief) | build, e2e, full ESLint, full suite | CI run 49746594702 is the evidence |

Per-file test time on this machine, serial, for the files this PR adds or changes (estimates for CI, which has more cores):

| File | Tests | Test time |
|------|-------|-----------|
| `tests/config/sentry-contract-env.test.ts` (new) | 60 | 373 ms |
| `tests/config/sentry-contract-boot.test.ts` (new, moved from init) | 28 | 195 ms |
| `tests/config/sentry-contract-guard.test.ts` (new) | 36 | 162 ms |
| `tests/config/sentry-contract-init.test.ts` (shrunk, 465 to 306 lines) | 74 | 322 ms |
| `tests/acceptance/nut-19/c73-boot.test.ts` | 42 | 253 ms |
| Real-repository check (`any Sentry in the repository ... T1 to T8`) | 1 | 494 ms (cold, includes first `typescript` load) |

Each fixture case runs the full contract over a handful of in-memory files, about 3 to 6 ms a case. No test touches the
disk except one read of `src/instrumentation.ts` in the guard file (AC-3) and the repository check.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `tests/config/sentry-contract-{guard,env,boot}.test.ts` (3 new files) | CI time budget §9.2 (`quality`, RISK-014) | The split adds 3 test files that each import the detector and `typescript`; vitest isolates modules per file, so each pays that import. Local estimate: wall time minus test time is about 19 s over 19 files, roughly 0.8 s of import per file, so about +2 to 3 s of worker time for the 3 files, plus about 0.7 s of new case time (some of it offset by the cases that left `sentry-contract-init.test.ts`). | None measurable. `quality` 226 s (Green, 25% of the 15 min timeout); `npm test` 118 s against 106 to 134 s on four other recent runs, which is larger run-to-run noise than this delta. | No action. If `quality` ever passes 9 min (Warn), the first cut is one shared fixture module per file group, not fewer cases. The standing Info on a timing guard (C54 (a) PRF-02) is unchanged. |

<details><summary>Detailed notes</summary>

### Complexity of the new recognisers (n is realistic: one boot module, a `register()` body of 5 to 30 statements)
- **Guard (`sentry-boot-guard.ts`).** `comparesRuntime`, `isRuntimeRead`, `isNodeLiteral`: O(1). `insideNodeBranch` walks the
  ancestor chain, O(depth). `afterEarlyReturn`: `findAncestor` O(depth), `findIndex` and `slice(...).some(isEarlyReturn)`
  O(s) with s the statements of the body. Per reference: O(depth + s), a few dozen steps.
- **Env (`sentry-boot-env.ts`).** `envCheckProblem` climbs the ancestors once; at each enclosing block it scans the earlier
  statements, and `guaranteedCheck` descends only into `try` blocks. `jumps` is a subtree walk of a `catch` or `finally`
  block, O(size of that block). Worst case is O(depth x s x block size), a few hundred node visits for a real file. Nothing
  grows with repository size.
- **Binding (`isBoundFromEnvModule`).** Calls `descendants(sourceFile)` once, only when a valid check was found, and only
  for the boot module. That helper builds a child array per node (as noted in PR #110), linear in the node count of
  `src/instrumentation.ts` (a few hundred nodes today). Not worth changing: running once per run on one small file is far
  below measurable. I did not flag it as a micro-optimisation.
- **Memory.** No cache, no module-level state; the tree comes from the existing scan and is dropped with it.

### What did not change (and still holds from PR #110, PRF-01 / PRF-02)
- Walk: one synchronous `readdirSync` with `Dirent`, `node_modules` pruned at any depth, root exclusions as before.
- Read set: the same 155 non-test source files (351 KB, estimate unchanged because the diff adds no scanned file under
  `src/`, `scripts/` or the root). The new files are under `tests/`, which the scan skips.
- Parse set: only files whose text matches `worthParsing`, none today.
- The Minor from PR #110 (build and report folders missing from `ROOT_EXCLUDED`) is not touched here. It stays with the
  architect and does not affect this PR.

### CI budget (§9.2, RISK-014)
No workflow change, no e2e test added, so the per-engine e2e table is not needed. `quality`, timeout 15 min, Green up to
9 min, Warn above, Act above 10.5 min.

| Run | Branch | `quality` | `npm test` | Band |
|-----|--------|-----------|------------|------|
| 49746594702 | this PR (`dbb2166`) | 226 s | 118 s | Green (25% of timeout) |
| 49745081137 | `feat/NUT-115` | 249 s | 134 s | Green |
| 49741197491 | `feat/NUT-97` | 199 s | 107 s | Green |
| 49738684675 | `master` push (`3def068`) | 247 s | 133 s | Green |
| 49710150398 | `test/NUT-19-c73` (`8ca1193`) | 208 s | 106 s | Green |

Other `quality` steps on this run: `npm ci` 16 s, prettier 6 s, lint 36 s, `tsc` 9 s, build 16 s. Observation, not a finding
of this PR: `npm test` on `master` went from 86 and 113 s (15 Dec) to 133 s (16 Dec) with no tripwire change, so the drift
comes from tests added elsewhere or runner variance. It is worth a glance at the next sprint review against RISK-014, still
far from the 9 min Warn line.
</details>

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| CI time budget (§9.2, RISK-014) | Negligible; `quality` Green at 25% of timeout; `npm test` inside the recent noise band | PRF-01 |
| NFR-04 (no PII or trackers; tripwire is the control) | None from performance; the recognisers add no read, no walk, no parse on the real repo | none |
| NFR-01, NFR-11 (latency) | None: test-only, no runtime path | none |
| NFR-09 (coverage on `src/lib/**`) | None: changed code is under `tests/`, outside the coverage include | none |

## Issues for other roles
- none

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-211/performance.md`
- Jira / GitHub updates: summary comment on Jira NUT-211 (see the orchestrator for the consolidated PR comment)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate the four reviews for PR #120.
- Verdict: APPROVE. Blocker 0, Critical 0, Major 0, Minor 0, Info 1.
