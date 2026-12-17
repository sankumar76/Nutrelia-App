# Review Report — NUT-214 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...test/NUT-214-c83-tripwire-v1023` (PR #127) |
| Commit reviewed | 103e774 |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE** |

## Summary
NUT-214 is test-only (15 files under `tests/`; no `src/`, CI, config or dependency change). The new AST work is
cheap and correctly gated: `processProblems` runs only for a boot module that references the init file (one file
in the repository), reuses the tree that `scanSources` already parsed, and costs about 0.1 ms per call on the real
`src/instrumentation.ts`. The two new test files add about 1.2 s of test time (single worker), which is inside the
noise of the `quality` job. No finding needs a change before merge; two Info notes are recorded.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
Worktree `wt-s2-dev1` at 103e774, 1 worker (`--maxWorkers=1 --no-file-parallelism`), no coverage, no DB, no full run.

| Check | Command | Result |
|-------|---------|--------|
| Per-file wall, new files | `npx vitest run tests/config/sentry-contract-process.test.ts` (and `-const`) | process: 72 tests, 1.67 s total (tests 0.94 s); const: 18 tests, 2.54 s total (tests 0.23 s) |
| Per-file wall, changed files | same for `-boot`, `-env`, `-guard` | 1.25 s / 2.38 s / 2.84 s total; tests 0.20 / 0.81 / 0.24 s |
| Per-test distribution (JSON reporter, 11 sentry files, 635 tests) | `vitest run tests/config/sentry-contract- tests/acceptance/nut-211 --reporter=json` | median per case: process 9.1 ms, const 9.6 ms, peers 4.1 to 10.1 ms; slowest case 194 ms (first test of `process`, reads the real file, cold JIT) |
| Real-repo scan unchanged | `sentry-contract.test.ts`, `sentry-snapshot.test.ts` | 63 and 85 tests pass, 3.24 s and 2.20 s total |
| AST micro-benchmark (read-only, node + `typescript`) | `createSourceFile` and `[...descendants()]` on `src/instrumentation.ts` (23 lines, 63 nodes), 500 runs warm | parse 0.37 ms; 30-line fixture parse 0.12 ms; `descendants` walk 0.10 ms |
| CI evidence, PR run 49813472186 vs master runs 49765981314 and 49738684675 | `gh run view` | `quality` job 3m21s vs 3m26s and 4m07s; `Run npm test` step 1m44s vs 1m45s and 2m13s. Inside run-to-run variation |

## Cost analysis
Estimates are marked; measured figures are from the table above.

1. **AST passes per boot module.** `importerProblems` (`tests/support/sentry-boot.ts:81-96`) calls `processProblems`
   only when `isBootModule && references.length > 0`. `BOOT_MODULES` holds one path, so in the real-repo scan it is one
   walk of one 23-line file: 63 nodes, about 0.1 ms measured. Cost is O(n) in the file's nodes (plus O(depth) per
   `isAssignedTo` climb, bounded by `writtenThrough`); no cost scales with repository size. `isAssignedTo` was added
   to the `getEnv` loop in `isBoundFromEnvModule` (`sentry-boot-env.ts:198`) but runs only on identifiers named `getEnv`.
2. **AST passes per test.** Each must-fail case runs `sentryContractProblems` once on a 2-file fixture (compliant init
   file plus a boot file). Parsing both is about 0.2 to 0.5 ms (measured, warm). The 9 ms median per case is vitest
   per-test overhead, `expect(...).toContainEqual(stringMatching)` and cold JIT, not AST work (estimate: AST under 10%
   of the case time). About 86 new cases (72 process, 14 const must-fail) therefore add roughly 40 ms of AST work in
   total (estimate) inside 1.17 s of measured test time.
3. **Duplicated parsing.** None in the new rule code: `processProblems` receives `entry.tree` from `scanSources`; it does
   not re-read or re-parse. In tests, the compliant init file is re-parsed per case because `makeRepository` builds a
   fresh snapshot; at 0.12 ms that is not worth a cache. The two "names the line" tests call `sentryContractProblems`
   twice on one fixture (`sentry-contract-process.test.ts:151-160`, `-const.test.ts:140-148`), about 20 ms in all, fine.
   Case tables are lazy (`boot(...)` returns a closure), so nothing is built at collection time.
4. **Memory.** About 100 short-lived ASTs per file, none retained; no module-level caches, listeners or timers added.
5. **`npm test` wall time.** Added work is about 1.2 s of test time plus the per-file import and transform cost of
   two more files (each loads `typescript`; 0.7 to 1.5 s in the single-worker runs, estimate 1.5 to 3 s together). On the
   4-vCPU runner this overlaps with other workers. Worst case if fully serial: about 3 to 4 s on a 105 to 133 s
   `npm test` step, under 4%. Observed on PR run 49813472186: no measurable change (104 s vs 105 s and 133 s on master).
   Coverage is unaffected: the v8 `include` is `src/lib/**`, so `tests/support/**` is not instrumented.

## NFR impact
| NFR / budget | Risk | Findings |
|--------------|------|----------|
| Architecture §9.2 CI time budget, `quality` job (timeout 15 min; Green ≤ 9 min, Warn > 9, Act > 10.5) | None. Latest PR run 3m21s = 22% of the timeout, well inside Green. Added cost under 1% of the job (estimate) | PRF-01 (Info) |
| Architecture §9.2 e2e jobs (Green ≤ 12 min, Warn > 12, Act > 14) | None. The story adds no Playwright test and changes no CI file, so the e2e shard check does not apply | none |
| NFR-09 coverage gate (≥ 80% lines on `src/lib/**`, per file) | None. No `src/lib` change, no change to the coverage config | none |
| NFR-01 / NFR-02 runtime latency and resilience | Not applicable. Test-only; nothing ships to the runtime bundle | none |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `tests/config/sentry-contract-process.test.ts`, `tests/config/sentry-contract-const.test.ts` (new files) | §9.2 CI budget (`quality`) | Each new test file pays the per-file import and transform cost of `typescript` (vitest isolates modules per file), about 0.7 to 1.5 s of worker CPU each, more than the const file's own 0.23 s of tests | About 1.5 to 3 s of worker CPU (estimate); not visible in the CI run (`npm test` 104 s vs 105 s / 133 s) | None required. The split is driven by the 400-line limit. For the next Sentry contract story: add cases to an existing file where it stays under 400 lines rather than opening a new file for under 20 cases. Watch the `quality` band at the sprint regression as usual |
| PRF-02 | Info | `tests/support/sentry-boot-process.ts:41` | none (cold path) | `bindings()` materialises every node into an array (`[...descendants(tree)].filter(...)`), and `descendants` is a recursive generator with `yield*` (O(n x depth) delegation) | 0.10 ms for the real 63-node file; bounded to one boot module. No measurable effect | None needed. If the file ever grows, replace the spread with a `for...of` that collects matches, so no intermediate array is built |

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- reviewer-quality (observation, not a performance matter): `importerProblems` runs `processProblems` only when the
  boot module references the init file (`sentry-boot.ts:86`). A boot module that binds `process` but has no reference
  to the init file is not reported with PROCESS. Confirm that this matches the T4 v1.0.23 wording.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE (Blocker 0, Critical 0, Major 0, Minor 0, Info 2)
- Artefacts written/updated: `docs/06-reviews/NUT-214/performance.md`
- Jira / GitHub updates: summary comment on NUT-214 (no PR comment; `PR_REVIEW_STYLE = summary`, the orchestrator consolidates)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate the four reviews for the story gate
