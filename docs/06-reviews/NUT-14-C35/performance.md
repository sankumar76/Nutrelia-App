# Review Report — NUT-14-C35 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master (731cac8)...fix/NUT-14-c35-e2e-networkidle` (PR #44, GitHub #42) |
| Commit reviewed | ee13f16 |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change (4 files under `e2e/`, no `src/` change), so there is no product runtime, database or bundle impact. It replaces 4 `networkidle` waits with `load` plus a readiness poll (`waitForAppReady`) and guards the NUT-12 AC6 teardown. Net effect on e2e duration is neutral to slightly faster: it drops the fixed 500 ms quiet period at each call site and removes the Firefox case where `networkidle` waited out the whole test timeout. One Minor finding: the new poll has no explicit timeout of its own.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 2 |

## Checks Run
Read-only review; no suites or builds run (as briefed).

| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff origin/master...ee13f16` | 4 files, +48/-8, all under `e2e/` |
| CI on PR head | `gh run view 48775546465` | success; e2e job 11:43:57 to 11:46:23 (2 m 26 s), step `npm run test:e2e` 1 m 19 s. Event is `pull_request`, so Chromium only (`E2E_ALL_BROWSERS=false`) |
| Baseline on master | `gh run view 48760655660` (push, 731cac8) | success; e2e job 6 m 32 s, step `npm run test:e2e` 5 m 19 s, three browsers |
| Remaining `networkidle` use | grep over `e2e`, `tests`, `src` | none left (only the explanatory comment in `app-ready.ts`) |
| Playwright semantics | Context7 `/microsoft/playwright` | `page.waitForFunction` timeout defaults to 0 (none) unless `actionTimeout` or `setDefaultTimeout` is set; default polling is `requestAnimationFrame` |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `e2e/support/app-ready.ts:15-22` | CI job budget (20 min); C35 goal "no flake" | `waitForFunction` is called with no `timeout`. `playwright.config.ts` sets no `actionTimeout`, so the poll has no limit of its own and ends only when the test timeout (30 s default) fires. | Failure path only. If the app never boots (or `window.next.version` / `__reactFiber$` changes in a Next or React upgrade), each affected test waits the full 30 s, then CI retries once (`retries: 1`) for about 60 s. There are 5 call sites, so about 5 min of wasted time per browser, plus a generic "Test timeout of 30000ms exceeded" that does not say readiness was the cause. Estimate; well inside the 20 min job limit. | Pass a bounded timeout, for example `waitForFunction(fn, undefined, { timeout: 10_000 })`, so the failure is fast and names the readiness wait. Optional; not a merge condition. |
| PRF-02 | Info | `.github/workflows/ci.yml` (e2e job), PR run 48775546465 | CI duration | The CI run for this PR is Chromium only. The Firefox and WebKit results (0 failures in 165 runs each, 697 passed on all browsers with retries 0) are the developer's local measurements. The first CI run on three browsers will be the push to master after merge. | Cannot confirm from CI that the cross-browser time is no worse. Estimate: 5 call sites x 3 browsers = 15 navigations lose at least 500 ms each (about 7.5 s serial, a few seconds of wall time across workers). Hydration adds tens of ms. Firefox `networkidle` failures were 7 of 330 on the NUT-14 head; each cost at least one 30 s timeout plus a retry. Master baseline is 5 m 19 s for the test step (6 m 32 s job), about 3x headroom under the 20 min limit. | No change. After merge, compare the master push run with 5 m 19 s and confirm no flaky entries. |
| PRF-03 | Info | `e2e/support/app-ready.ts:17-21` | none | The readiness predicate scans `document.body.querySelectorAll("*")` with `Object.keys` per node on every animation frame until it succeeds. `.some()` stops at the first hydrated node, and the home and 404 pages have small DOM trees. | Not measurable (well under 1 ms per frame on these pages). Recorded only so nobody "optimises" it. | None. |

## Notes (no finding)
- `afterAll` in `nut-12-ac6-health.spec.ts` now tears down in a `try/finally` (`app?.stop()` then `database?.drop()`). This also stops a leaked Postgres test database when `app.stop()` fails or `beforeAll` fails half way. It is a small resource-hygiene gain, not a cost.
- The AC8-13 window now ends at "app booted" rather than "network quiet". That is a coverage question (later prefetch requests are not observed), so it belongs to `reviewer-quality`. It shortens the wait; the performance impact is nil.
- `tests/acceptance/nut-14/browser.ts` already has `waitForHydration` (button-based). The new helper is the 404-safe variant. Merging the two would be a maintainability point for `reviewer-quality`, not a performance one.

## NFR / budget impact
| NFR / budget | Risk | Findings |
|--------------|------|----------|
| NFR-01 (page LCP, search p95) | None. No `src/` change. | none |
| Coding standards §7 budgets (API p95, LCP, INP, CLS, JS size, memory) | None. Test-only. | none |
| NFR-07 / NFR-09 (cross-browser e2e) | Low. Faster, less flaky Firefox runs. Coverage confirmed locally, not yet in CI. | PRF-02 |
| CI e2e job limit (20 min) and RISK-014 Actions minutes | Low. Baseline 6 m 32 s. Worst-case failure cost is about 5 min extra per browser. | PRF-01, PRF-02 |

## Previous Findings (re-review only)
n/a (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 1, Info 2)
- Artefacts written/updated: `docs/06-reviews/NUT-14-C35/performance.md`
- Jira / GitHub updates: Jira comment on NUT-14 (see the hand-off note in the reviewer's final message); no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator. Consolidate with the other three reviews. PRF-01 is optional for the developer. After merge, check the first three-browser master run against the 5 m 19 s baseline.
