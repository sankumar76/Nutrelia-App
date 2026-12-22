# Review Report — NUT-224 (DEF-043, C101) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...fix/NUT-224-webkit-race-specs` (PR #150) |
| Commit reviewed | b0cfd97d794521fe9ce5bb28215f4c55c170f44f |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE** |

## Summary
Test-only change to two e2e specs; no product code, no runtime, DB or bundle effect. Every wait added is bounded
(10 s cap on `waitForAppReady`, 5 s default on each retrying assertion and on `expect.poll`) and costs one immediate
check on the happy path. Estimated suite-time effect is under 0.2 s per browser per run (estimate, not measured: e2e
was out of scope for this review). The change should shorten CI, because a WebKit flake at about 1 run in 5 costs a
full retry (`retries: 1` in CI) and can fail the master run.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git fetch -q origin && git diff origin/master...origin/fix/NUT-224-webkit-race-specs` | 2 files, test code only |
| Helper and config read at PR head | `git show` of `e2e/support/app-ready.ts`, `playwright.config.ts`, `tests/acceptance/nut-14/browser.ts` | No `timeout`/`expect.timeout`/`workers` override, so Playwright defaults apply (test 30 s, expect 5 s) |
| CI job limits | read `.github/workflows/ci.yml` | e2e job `timeout-minutes: 20`; Chromium only on PRs, three browsers on push to master |
| E2E / build | not run | Out of scope by constraint |

## Wait and poll inventory (added by this PR)
| Where | Wait | Bound | Happy-path cost | Worst case |
|-------|------|-------|-----------------|------------|
| `nut-14-qa-components.spec.ts:271` | `waitForAppReady` (`load`, then `waitForFunction` per animation frame) | 10 s (`READY_TIMEOUT_MS`) | `load` is already reached after `goto`; the predicate reads one `Object.keys(document)` and a few property reads per frame, so tens of ms | 10 s, only when the page never commits (genuine failure) |
| `nut-14-qa-components.spec.ts:278-286` | `expect.poll(...).toEqual([])` | 5 s default expect timeout, default back-off 100/250/500/1000 ms | One `page.evaluate` over the `main input` elements on the gallery (tens of nodes), a few ms | 5 s on a real failure; the poll cannot succeed on a wrong page |
| `nut-17-qa-journey.spec.ts:131` | `toHaveAttribute("aria-invalid","true")` | 5 s | Immediate | 5 s |
| `nut-17-qa-journey.spec.ts:133` | `toHaveCount(2)` | 5 s | Immediate | 5 s |
| `nut-17-qa-journey.spec.ts:139` | `toHaveAttribute("type","text")` | 5 s | Immediate | 5 s |
| `nut-17-qa-journey.spec.ts:140` | `toHaveCount(before)` | 5 s | Immediate (see PRF-02) | 5 s |

- **Unbounded polling: none.** Each wait has a finite timeout, and the test timeout (30 s) bounds the whole test as a
  backstop. The four assertions in nut-17 run in sequence, but the first to fail throws, so a failing test spends about
  5 s there, not 20 s.
- **Fixed sleeps added: none.** The change replaces a one-shot read with retrying assertions, so no time is added
  when the page is already settled.
- **Cost of `waitForAppReady`:** called once in the nut-14 spec (one test, one browser project on PRs, three on master).
  Estimate +50 to +150 ms per run. The nut-17 spec already used it at lines 592 and 611, unchanged by this PR.
- **CI runtime at 2 workers:** the added waits sit inside single tests and use no shared resource, so the worker count
  does not change the effect. Total added time is bounded by the sum above, about 0.2 s on a green run. A failing test
  can add up to 10 s or 5 s per attempt, times 2 attempts with `retries: 1`, still far below the 30 s test timeout and the
  20 min job limit.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `e2e/nut-14-qa-components.spec.ts:271-272` | CI runtime | `waitForHydration` right after `waitForAppReady` is now redundant: a committed root implies that a button has `__reactProps$`. `waitForHydration` also passes no explicit timeout, so it is bounded only by the Playwright default and the 30 s test timeout. | One extra animation-frame poll (about 16 ms) on the happy path. No measurable effect. | Optional: keep as belt and braces, or drop it in a later cleanup. No action needed. |
| PRF-02 | Info | `e2e/nut-17-qa-journey.spec.ts:140` | Test quality (cross-reference to reviewer-quality) | `toHaveCount(before)` succeeds on its first read, so it adds no wait and no quiet window. A message that appears a few frames after the toggle would not be caught. This is a detection-strength question, not a cost. | None for performance. | If a stronger "no change" check is wanted, use `waitForRequestQuiet` or `expect(...).toHaveCount(2, { timeout: ... })` held over a short window. Owner: reviewer-quality. |
| PRF-03 | Info | `playwright.config.ts` (no `workers` key) | CI runtime | The config does not set `workers`. The brief assumes 2 workers; Playwright's default is half the logical cores, which may be 1 on a 2-vCPU `ubuntu-latest` runner (unverified here). | None for this PR, since the added waits do not depend on it. It matters only for CI duration planning. | Pin `workers` in CI if the suite duration needs to be predictable. Owner: developer or qa-engineer, separate item. |

Pre-existing and not in the diff, noted only for completeness: fixed sleeps of 2 s and 0.8 s at
`e2e/nut-17-qa-journey.spec.ts:51` and `:368`, and a 30 s URL wait at `:60`. They are not changed by this PR.

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| All product NFRs (latency, throughput, data volume) | None. No product code, query, bundle or runtime path changed. | none |
| CI duration (e2e job limit 20 min; no quantified NFR in the PRD) | Negligible. About +0.2 s on a green run; net saving when WebKit flakes stop triggering retries. | PRF-01, PRF-03 |

The PRD has no quantified NFR for CI or e2e duration; the 20 min job limit in `ci.yml` was used as the budget.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE. Blocker 0, Critical 0, Major 0, Minor 0, Info 3
- Artefacts written/updated: `docs/06-reviews/NUT-224/performance.md`
- Jira / GitHub updates: Jira NUT-224 comment (see the orchestrator hand-off); no PR comment (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate the four reviews and run the story gate
