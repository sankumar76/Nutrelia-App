# Review Report — NUT-16 (STORY-01.06) — Standards, round 3

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 3 (re-review, fix-pass delta only) |
| Base...branch | `454b2b5...f78e81b` on `feat/NUT-16-four-width-a11y` (PR #71) |
| Commit reviewed | `f78e81b` (fix commit `ed2d212`; `fa4ef99` master merge and its files excluded per brief) |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All four round 2 items for this lane (STD-10, STD-11, STD-12, STD-13 b) are fixed, and I checked each in the code. NUT-107 and
NUT-108 are named in the spec, `routes.ts`, the unit test and the README; `registryProblems` is now a list of small named rules
(`ROW_RULES`) plus one `duplicates` helper; the README counts six specs and lists `guest`. The new `R1_*_GAP_PATHS` sets are
documented and pinned by a unit test. Lint, Prettier and `tsc` are green. One new Minor: a header comment in
`tests/e2e-harness/routes.test.ts` still says "four e2e specs". No Blocker, Critical or Major.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (new) |
| Info | 2 (carried: STD-07, STD-13 a) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | `npm run lint` (`eslint . && prettier --check .`) at `f78e81b` | pass, "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit` | pass, exit 0 (`Stop.multiPart` added; no fixture broke) |
| Leftover names | grep `R1_GAP_OPEN`, `expectRequiredConvention`, `MAX_PRESSES_PER_STOP`, "separate Sev-4" over `e2e/`, `tests/`, `README.md` | none left |
| Dead code / suppressions | read of the delta: no `console.`, `debugger`, `TODO`, `eslint-disable`, `@ts-`, `any`, `!`, secrets | none |
| Scope | `git diff --stat 454b2b5 f78e81b` with the exclusions | 7 files, all `e2e/`, `tests/e2e-harness/`, `README.md`; no `src/`, no `package.json` or lockfile |
| Size | `wc -l`; function spans read by hand | `routes.ts` 174, `forms.ts` 81, `keyboard.ts` 259, `required-fields.spec.ts` 138 lines; longest new function `allRequiredLineProblems` about 30 lines, complexity about 8 |
| Not run (per brief) | `npm run build`, `npm run test:e2e`; Vitest not run by me | the developer's Dev Record carries the unit and e2e evidence |

## Previous Findings (round 2)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-10 | Minor | **Fixed** | NUT-107 and NUT-108 are named in `required-fields.spec.ts:18,41,51`, `routes.ts:93` and the unit test title. The README item says "the one named exception" and the closing paragraph now reads "except the one named gap `R1_ARIA_GAP_PATHS` / `R1_LINE_GAP_PATHS` (NUT-107, NUT-108)", so it no longer contradicts the `test.fail`. The "separate Sev-4 follow-up" wording is gone. (Adding "remove the paths from both sets" to NUT-107's ACs stays a scrum-master item, outside this diff.) |
| STD-11 | Minor | **Fixed** | `routes.ts:101-174`: `RouteRule` type, five named rules, `ROW_RULES` list with a doc comment, `duplicates(kind, values)` helper, `registryProblems` is 12 lines. Highest complexity now about 6 (`statusProblems`). Message text and order are unchanged for the existing `routes.test.ts` cases (name then path duplicates). |
| STD-12 | Minor | **Fixed** | README: "six Playwright specs", `signed-out.spec.ts` and `required-fields.spec.ts` rows added to the table, `guest` added to the helper list. |
| STD-13 (a) | Info | Not fixed, no action required | `ALL_REQUIRED_LINE` is still a literal copy of the future `src/messages/en.json` string; read it from the catalogue once NUT-107 adds the key. |
| STD-13 (b) | Info | **Fixed** | Two tests with two sets: `R1_ARIA_GAP_PATHS` and `R1_LINE_GAP_PATHS`, so partial progress on NUT-107 or NUT-108 flips only its own test. |
| STD-07 | Info | Not fixed, no action required | 100 ms settle in `overflow.ts`, documented. |
| STD-08 | Info | Merged into STD-13 (a) | |

Other fix-list items touching my lane: R2-1 (narrow waiver, unit test pinning the sets, split tests) is done in the form I
asked for in STD-13; the quality items R2-3 and R2-4 are reviewer-quality's, but I read the code and have no standards objection
(`MAX_PRESSES_ON_MULTI_PART_STOP` is named and documented, `multiPart` has a doc comment, `pressTab` has a doc comment that says
why and when it throws).

## New Findings (delta since round 2)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-14 | Minor | `tests/e2e-harness/routes.test.ts:12` | Coding Standards §8 (comments are accurate; docs updated when behaviour changes) | The header comment says "the route registry that drives the four e2e specs". Six specs read the registry since SEC-02 and R-1 (the README now says six). The same stale count is in the QA test titles `tests/acceptance/nut-16/registry-coverage.test.ts:113,148` ("the four specs"). | A reader checking which specs a new row affects gets the wrong number; small, but this is the same drift STD-12 fixed in the README. | Reword the header to "drives the Playwright specs" (no count), so it cannot go stale again. The two acceptance-test titles are qa-engineer's file: tell them, or leave if the test also checks only four specs. |

### Good practice noted (Info, praise)
- The waiver is an explicit path set with a unit test that pins it to the two forms and checks every waived path is a form row; the doc comment says "Never add one". This is the narrowest form of the exception.
- `ROW_RULES` makes "one rule, one problem list" real and gives the next rule a place to go without touching `registryProblems`.
- `allRequiredLineProblems` is now exported with a negative test per failure (hidden, outside the form, after the first field, inside an alert, missing), and the swallowed-Tab fixture in `keyboard.spec.ts` proves the per-stop budget can fail.
- Conventional Commit with `[NUT-16]` on the fix commit; the diff beyond the master merge touches only this story's files.

## Cross-references
- Test adequacy of the new `forms.ts` checks and the Tab budget: reviewer-quality (QLT-12, QLT-13, QLT-14).
- No security hygiene issue in the delta: no secrets, no string-built queries or commands, no new dependency.
- No performance concern from this lane; the Tab budget reduction (1 press per ordinary stop) can only shorten the walk.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-16/standards-r3.md` (wt-status worktree, not committed)
- Jira / GitHub updates: one summary comment on PR #71
- Open questions: none
- Risks raised: none
- Verdict: **APPROVE WITH COMMENTS**: Blocker 0, Critical 0, Major 0, Minor 1 (STD-14, text-only), Info 2 (STD-07, STD-13 a; both carried, no action)
- Recommended next agent: orchestrator. Consolidate with quality round 3; STD-14 is a one-line comment edit and may ride in the next commit or be waived.
