# Review Report — NUT-256 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master (01f4dcf)...fix/NUT-256-field-text-tablet-keyboard` (PR #164) |
| Commit reviewed | 53e1713 |
| Date | 2026-12-24 |
| **Verdict** | **APPROVE** |

## Summary
The runtime change is one extra media condition in one CSS block. It adds no script and no dependency, and it
removes a style recalculation on tablets when the on-screen keyboard opens or closes. The PR adds 8 e2e tests per
engine; every e2e job stays in the Green band.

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
| Diff read | `git diff 01f4dcf...53e1713` | 8 files, +179 / -19; only runtime file is `src/app/globals.css` |
| Changed unit files | `npx vitest run` on the 4 changed test files | 72 passed, 22.3 s wall |
| E2E test count (list only, nothing run) | `npx playwright test e2e/nut-115-field-text-landscape.spec.ts --list` | 17 per engine, 51 for 3 engines (was 9 and 27: +8 per engine) |
| Stylesheet size | `wc -c` base and head | source 17,549 to 18,008 bytes (+459, almost all comments) |
| CI timings | `gh run view 51319540024`, `gh pr checks 164` | see the table below |
| Build, e2e | not run (brief) | |

A memory warning arrived during the review; no further lint, test, build or npm command was run after it.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `tests/acceptance/nut-115/field-text-cascade.test.ts:49-87`, `:207` | none | `rootTokens` and `fieldIn` each call `parseBlocks(source)` for every window cell, and every mutant re-checks every cell: O(mutants x cells) parses of an 18 KB stylesheet. This PR adds about 25 cells and 6 mutants. | Test-only, cold path. The 4 changed files ran in 22 s together; no CI band is at risk (`quality` job 5m19s on this PR, Green up to 9 min). | Optional, any later change: parse once per `problems(source)` call and pass the blocks to `fieldIn`. No change needed for this PR. |

## Layout, reflow and CSS size
- **Reflow:** before, a touch tablet 1024 px wide or more that dropped to 500 px high or less changed `--fs-input`
  and `--field-py` on `:root`. That forces a style recalculation of the document (custom properties inherit) and a
  relayout of the fields, once on keyboard open and once on close. With the width bound (`src/app/globals.css:229`)
  nothing flips on those devices. This is a small improvement (from reading the CSS; not profiled).
- **Phones:** same behaviour as before.
- **CSS size:** the shipped delta is the text `and (max-width: 1023px)`, under 30 bytes before compression
  (estimate; no build run). No effect on the 200 KB per-route JavaScript budget: no script changed.

## E2E suite time and CI time budget (architecture §9.2)
Latest green `master` push run: 51319540024 on `01f4dcf`. Projection = slowest job + 8 tests x the §9.2 wall per
executed test / shard count.

| Engine | Shards | Slowest job on `master` | Projected after this PR | Band (Green up to 12 min) |
|--------|--------|-------------------------|-------------------------|---------------------------|
| Chromium | 2 | 6m04s | 6m05s | Green |
| WebKit | 3 | 7m12s | 7m14s | Green |
| Firefox | 4 | 4m57s | 4m59s | Green |

The new tests are heavier than the suite average (two forms per situation test). A pessimistic estimate, all 8 on
one shard at 4 s each with 2 workers, adds about 16 s to that job: still Green. The PR's own Chromium jobs ran
6m22s and 5m41s. With NUT-255 also merged (+4 tests per engine, no extra page loads) the figures do not move
materially.

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, search latency) | None: no server, data or script change | none |
| Coding standards §7 (LCP, INP, CLS, initial JS) | None; one fewer recalculation on tablets with a keyboard | none |
| NFR-05, NFR-06 | Not a performance matter; see the quality review and QA | none |
| CI time budget (architecture §9.2, RISK-014) | Low; all engines Green | PRF-01 (unit test, not e2e) |

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-256/performance.md`
- Jira / GitHub updates: comment on NUT-256; no PR comment (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate the four reviews and QA
