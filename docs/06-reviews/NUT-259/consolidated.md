# Consolidated review: NUT-259 (DEF-047, C128), PR #175

- PR head: `4cd934e73deb3437e839079ded892875083c79db`, with master `fc49def` merged in
- Change: test-only. `e2e/nut-15-qa-no-sideways-scroll.spec.ts` gains 6 lines: `waitForRequestQuiet` after `open()` in G-02. No filter is added and no assertion changes.
- CI: run 53073116059, 4/4 green (full Chromium suite, security job fully green)
- QA: `docs/07-qa/NUT-259-test-report.md` (203287b), recommendation **ACCEPT** (pre-merge)
- Compiled by: orchestrator, 2027-01-01

## Verdicts

| Reviewer | Verdict | Blocker | Critical | Major | Minor | Info | Commit |
|----------|---------|---------|----------|-------|-------|------|--------|
| quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 2 | 3 | b495602 |
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 0 | 3 | 44e2703 |
| performance | APPROVE | 0 | 0 | 0 | 0 | 2 | 08059cb |
| security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 (pre-existing) | 4 | 9d42b77 |

## Findings needing action (sorted by severity)

| ID | Severity | Where | Finding | Action |
|----|----------|-------|---------|--------|
| QLT-01 | Minor | `e2e/support/app-ready.ts:57-71` | The quiet window counts only request starts, so a slow first prefetch can still let a second one race the next `goto`. The race is much less likely, and it would show as a failure, not a false pass | No change now. The D-090 (4) push run checks it; the DEF-047 file holds the fallback |
| QLT-02 | Minor | PR #175 body | The body was stale (27 Dec) | Done: QA updated the body before marking the PR ready |
| SEC-01 | Minor (pre-existing, not in this diff) | `tests/acceptance/nut-14/browser.ts:58-59, 90` | `watch.violations()` reads CSP events from the last document only (1 of 16 loads in G-02, 1 of 9 in csp-render) | Follow-up on #174 (comment posted). Not a merge condition |
| STD-01 | Info | PR #175 title | The PR title is not a Conventional Commit | Orchestrator sets the squash title at M3 |
| PRF-01 | Info | G-02 | Runtime is 3 to 4 times longer (CI Chromium 3.8 s → 10.8 s; local WebKit about 7 s → 22.6 s). There is 3.4× headroom against the 90 s limit. CI Firefox and WebKit times are not measured yet | Read them on the first master push run (M4). G-02 runs in `webkit 2/3` and `firefox 2/4` |
| QLT-04 | Info | `e2e/support/app-ready.ts:19, 64-67` | Worst case 16 × 5 s = 80 s of the 90 s limit | Watch at M4; covered by #174 C-02 (globalTimeout) |
| SEC-05 | Info | `e2e/nut-15-qa-csp-render.spec.ts` | Same missing quiet wait in its G-02 cases | Follow-up on #174 (QA and orchestrator comments) |
| SEC-04 | Info | CI security job | 7 moderate advisories (build-time, pre-existing) | Tracked with #182 |

Positive or no-action findings: QLT-03, QLT-05, STD-02 (the test is 46 raw lines, 14 of them comments), STD-03, PRF-02 (a cheaper wait is possible but not recommended), SEC-02 (the "wait, don't filter" choice is the secure option), SEC-03.

## Fix list for the developer

None. No Blocker, Critical or Major findings, and no change to the PR is required.

## Story gate readiness

All four reviewers give APPROVE or APPROVE WITH COMMENTS, with 0 Blocker, Critical or Major findings. QA recommends ACCEPT. No rebuttal is pending.

The regression evidence is the changed spec on three engines (30/30), G-02 ×20 on WebKit (20/20), the M1–M3 mutants (all fail as required) and the full Chromium suite in CI. No full local three-engine regression was run, so the story gate goes to master rather than auto-pass.
