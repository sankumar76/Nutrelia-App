# Review Report — NUT-19 (C54 (a), PR #95) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...test/NUT-19-c54a-sentry-tripwire` |
| Commit reviewed | 8af7a04 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change to one file, `tests/config/age-gate-redaction.test.ts`. No runtime code, no new dependency, no e2e test, no CI workflow change. The one costly part is the new repository check, which walks and reads all of `src` once and took about 2.7 s on a local run. That adds roughly 3 to 5 s to a `quality` job of about 3 min (CI run 49563538892), which is negligible against the §9.2 CI time budget. The two findings below are cold-path observations and neither blocks.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...HEAD` | One file, +205/-3 lines, test code only |
| Test file timing (3 runs) | `npx vitest run tests/config/age-gate-redaction.test.ts` in wt-s2-dev1 | 39 passed. Wall time 9.6 s, 10.4 s, 17.0 s (the 17 s run is noise). About 3 s of each is vitest startup and import |
| Per-test timing | same, `--reporter=verbose` | Repository check 2,692 ms. All 11 detector tests 1 to 41 ms each. Pre-existing tests 7 to 61 ms each |
| CI impact | CI run 49563538892 (reported by the orchestrator, not re-fetched) | `quality` job, which runs the unit tests, took 14:29:55 to 14:32:53 UTC, about 3 min |

## CI time budget (architecture §9.2, v1.0.13)
- The budget bands are Green up to 60% of a job's `timeout-minutes`, Warn above 60% and Act above 70%.
- The change touches no e2e job, so the Firefox, WebKit and Chromium budgets and the sharding enabler (GitHub #88) are unaffected.
- The addition is about 3 to 5 s on a `quality` job of about 3 min. Budget impact: negligible.
- The `quality` job's `timeout-minutes` as a percentage was **not checked**. `.github/workflows/ci.yml` was not read in this review.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | tests/config/age-gate-redaction.test.ts:148-154 | §9.2 CI time budget (T3, per-test cost hygiene) | `sentryCandidateFiles()` calls `filesUnder("src")`, which runs `statSync` on every entry, including the 14 files (517 KB) in `src/generated` that the filter drops only after the walk. It then reads every remaining file synchronously (about 195 of 209) with `readFileSync`. The result is O(files in `src`), a single pass of sequential blocking I/O. | The check took 2.7 s locally and is the slowest test in the file by about 40x. Estimate: it grows linearly with `src` and would reach about 10 s at about 1,000 files. Cold path, no memory concern. Still negligible against a roughly 3 min `quality` job. | Optional. (a) Skip `src/generated` during the walk (a local walker, or filter before `statSync`). (b) Pre-filter by size or extension before reading. (c) Run a cheap `@sentry/` substring test per file and keep sources only for files that match. Do this only if the check passes about 5 s in CI. |
| PRF-02 | Info | tests/config/age-gate-redaction.test.ts:148-154 | §9.2 CI time budget (who checks) | The tripwire has no timing guard. Its cost scales with the size of `src`, which grows through every sprint. | None now. | QA's per-sprint regression figures already track `quality` job time. Re-check this file's duration if the `quality` job moves into the Warn band. |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| CI time budget (§9.2, v1.0.13; RISK-014) | Negligible: about 3 to 5 s added to a job of about 3 min. The `timeout-minutes` percentage was not checked | PRF-01, PRF-02 |
| NFR-04 (privacy) | Out of scope for performance. This is the privacy tripwire itself, covered by the security and quality reviews | none |
| Runtime latency and throughput NFRs | None. Test-only change with no runtime code path | none |

## Previous Findings (re-review only)
Not applicable. This is round 1.
