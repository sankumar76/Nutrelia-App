# Review Report — NUT-255 (with NUT-96) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `01f4dcf...fix/NUT-255-NUT-96-heavy-loop-timeouts` (PR #165) |
| Commit reviewed | `4bf4290` |
| Date | 2026-12-24 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint and format | `npm run lint` | Not completed by this reviewer (stopped, low memory). Orchestrator's G5 rerun reports exit 0 on `4bf4290`. |
| Type-check | `npx tsc --noEmit` | Not run by this reviewer. The PR Dev Record reports it clean (not verified here). |
| Build, tests, e2e | not run (outside this brief) | n/a |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | branch `fix/NUT-255-NUT-96-heavy-loop-timeouts` | Coding Standards §9; D-051; architecture §10 | The PR changes only `e2e/**`, so the branch prefix must be `test/`, not `fix/`. The commit subjects (`test(e2e): ... [NUT-255]`) are correct. | Breaks the branch convention for test-only PRs. | Use `test/NUT-255-heavy-loop-timeouts` if it is cheap to reopen the PR; otherwise record the deviation. In both cases squash with a `test(e2e): ... [NUT-255]` title. |
| STD-02 | Minor | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:23`; also `e2e/nut-15-qa-banner-cookie.spec.ts:196` | Coding Standards §8 | "Every test here loads 9 to 45 pages or viewports" is not true: AC10-04 loads 1 page, AC10-07 loads 4, and the fluid sweep uses 49 widths. The AC9 comment likewise gives reload, second page or 20 clicks as the reason for a describe that also holds single-flow tests. | The stated reason for the longer timeout is wrong for some of the tests it covers. | "The heavy tests here load up to 16 pages or 49 viewports; the light ones share the describe-level `slow()`." Adjust the AC9 comment in the same way ("Several of these flows ..."). |
| STD-03 | Info | `e2e/nut-19-qa-age-gate.spec.ts:31-33` | Coding Standards §1 (smallest suitable scope) | `test.slow()` covers the whole file. The other specs scope it to a describe or a test, and DEF-023 (C110) names its failing cases in two describes of this file. | A new slowness in an unrelated case stays hidden until 90 s. | Optional: move the `beforeEach` into the `AC2-01` and `AC8-07` describes. Keeping it is acceptable, as the comment explains why. |
| STD-04 | Info | `e2e/nut-19-qa-age-gate.spec.ts` (501 lines) | Coding Standards §1 (files ≤ 400 lines) | Over the limit. It was already 494 lines at `01f4dcf`. | The file keeps growing. | No change in this PR. Split by AC group when the file is next extended. |
| STD-05 | Info | `docs/07-qa/test-plan.md:71` (issue for qa-engineer) | Test plan; DEF-023 and DEF-045 remedies | The test plan says "Never raise timeouts to get green". `test.slow()` is the remedy named in both defect files, but the plan does not record that exception. | A later reviewer may read these lines as a breach of the plan. | QA adds: per-test or per-describe `test.slow()` is allowed with a defect ID in the comment and unchanged assertions. |
| STD-06 | Info | `e2e/nut-19-age-gate.spec.ts:188` (not in the diff) | DEF-023, "Further evidence, NUT-225 QA run" | DEF-023 lists this test among its 8 Firefox failures. The PR neither changes it nor says why. It failed on the 5 s `expect` timeout, which `test.slow()` would not change. | NUT-96 could be closed with one listed case not addressed. | State it in the PR, or keep it open in DEF-023. Cross-reference: reviewer-quality and qa-engineer. |

Good practice: every `test.slow()` carries its defect ID and reason, the AC10 split keeps theme, path and width coverage with readable test titles, and neither the global nor the config timeout changed.
