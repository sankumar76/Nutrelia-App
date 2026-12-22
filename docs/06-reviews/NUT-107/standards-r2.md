# Review Report — NUT-107 (STORY-02.12) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (new diff only: `13daf60..79c3a05`, 1 commit, 6 files, +99 / -54) |
| Base…branch | `origin/master...feat/NUT-107-required-field-convention` (PR #136) |
| Commit reviewed | `79c3a05` (worktree clean apart from two untracked QA specs, which are not in the PR and were not read) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 0 Minor open, 1 Info new) |

## Summary
STD-01 (Major) is fixed: the README now describes R-1 as built (no gap, no sets, no marker, the `required` prop, `AllFieldsRequired`, the readability rule) and the exception in the "never silence a violation" sentence is gone. STD-02, STD-03 and STD-04 are fixed. STD-05 was a history note with no rewrite requested and stays as an accepted Info. The helper split keeps behaviour: the old `clipsChildren` condition is the negation of the new `every(... === "visible")` skip, and each branch returned one problem before, as it does now. No new standards issue beyond one Info on a brittle pin.

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint (changed files) | `npx eslint --no-warn-ignored <changed .ts/.tsx>` | no output, 0 errors, 0 warnings |
| Format | `npx prettier --check <6 changed files>` | all matched files use Prettier code style |
| Type-check | `npx tsc --noEmit --incremental false` | exit 0 |
| Targeted test | `npx vitest run tests/e2e-harness/routes.test.ts --no-coverage` | 1 file, 19 passed |
| CI on the head | `gh pr view 136` status checks | quality, security, e2e (chromium 1/2, 2/2): SUCCESS |
| Size by hand | `allRequiredLineProblems` about 14 lines; `lineReadabilityProblems` callback about 22 lines, complexity 10; `linePlacementProblems` about 17 lines; `register/page.tsx` `loadLabels` 39 lines | within §1 |
| Not run | full tests, build, e2e | n/a (G5 and the developer's locked runs) |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-01 | Major | **Fixed** | `README.md:181` rewritten (Register and Log in meet R-1 since NUT-107 / NUT-108, condition C60; no expected-failure marker and no path-keyed skip without a master ruling, D-035; pinned by `tests/e2e-harness/routes.test.ts`); `README.md:195` no longer names the sets. A grep for `R1_ARIA_GAP`, `R1_LINE_GAP` and `KNOWN GAP` at `79c3a05` leaves only the pin test and governance history. |
| STD-02 | Minor | **Fixed** | `e2e/support/forms.ts`: readability and placement are two helpers with a doc comment saying why each browser callback stays in one piece (§8). Early returns replace the `break` flags; complexity of the readability callback is exactly 10. |
| STD-03 | Minor | **Fixed** | `e2e/nut-107-required-fields.spec.ts:21-31`: `LINE` is passed as the second `evaluate` argument; the literal is gone. |
| STD-04 | Minor | **Fixed** | `shared` renamed to `auth` in both pages. `loadStrengthText()` extracted in `register/page.tsx:21-32`, so `loadLabels` is 39 lines (was 45), under the §1 limit that NUT-97 STD-03 had recorded as exceeded. |
| STD-05 | Minor | Accepted (no rewrite) | The three `feat(auth)` test-only commits stay; the new commit `79c3a05` mixes README, source and test fixes under `feat(auth)`, which is correct for a fix-round commit on a `feat/` branch. Use the squash title below. |
| STD-06 | Info | Noted | Third copy of the test block comes with NUT-118. |
| STD-07 | Info | Noted | Good practice stands. |

## Findings (new)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-08 | Info | `tests/e2e-harness/routes.test.ts:103-116` (`RULED_SKIP`, `expect(spec).toContain('import { ROUTES, type RouteEntry } from "./routes";')`) | Coding Standards §6 (tests are deterministic and test behaviour, not formatting) | The new pin asserts exact source text: the skip call `test.skip(route.allFieldsRequired !== true` and the full import line. A harmless reformat or an added named import (for example a type) fails the test with a message that does not say the waiver came back. The `PATH_FILTER` check next to it is the real guard and does not have this problem. | Occasional false alarm for the next person who edits the spec. | Optional: keep the single-skip count and the `PATH_FILTER` assertion; replace the two `toContain` checks with `expect(spec).not.toMatch(/\bR1_\w*GAP/)` and a regex for the skip such as `/test\.skip\(\s*route\.allFieldsRequired !== true/`. No change needed to merge. |

## Squash title
`feat(auth): required-field convention on Register and Log in [NUT-107]` (NUT-108 and C60 in the body)

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-107/standards-r2.md` (wt-status)
- Jira / GitHub updates: comments on NUT-107 and PR #136 (summary style)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — standards is clear; collect the other reviewers and QA for the story gate. Close C60 at the gate.
