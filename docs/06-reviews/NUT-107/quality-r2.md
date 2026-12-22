# Review Report — NUT-107 (STORY-02.12) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 |
| Base…branch | delta `13daf60..79c3a05` on `feat/NUT-107-required-field-convention` (PR #136) |
| Commit reviewed | `79c3a05` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
Round 1 raised two Minors, and both are fixed.
- **QLT-01:** the README no longer describes or allows the waiver.
- **QLT-02:** the pin test now also forbids:
  - a second `test.skip`;
  - a path filter in the R-1 spec or in `forms.ts`;
  - any extra import from `./routes`.

The STD-02 split of the `forms.ts` helper behaves the same as before. The `register/page.tsx` refactor is behaviour-neutral. C60 still holds at `79c3a05`. There is one new Info item (QLT-07), a narrower leftover of QLT-02. It does not block the merge.

| Severity | Count (new or open) |
|----------|---------------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 (QLT-07 new; QLT-04 and QLT-05 carried, both optional or owned by QA) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta read | `git diff 13daf60 79c3a05` (6 files: README, 2 e2e, 2 pages, pin test) | Read in full |
| Pin test | `npx vitest run tests/e2e-harness/routes.test.ts --maxWorkers=1` at `79c3a05` | **19 passed, 0 failed** |
| C60 scan | `git grep -E "R1_\w*GAP\|KNOWN GAP" 79c3a05 -- e2e tests src README.md` | Matches are only the pin test's own pattern and its self-check strings (`routes.test.ts:88,97,100`). README is clean |
| R-1 markers | `git grep -E "test\.(fail\|fixme)\s*\(" 79c3a05 -- e2e/required-fields.spec.ts e2e/routes.ts e2e/support` | none |
| Spec shape | `git show 79c3a05:e2e/required-fields.spec.ts` | One `test.skip` (`:42`, the ruled `allFieldsRequired` skip); imports only `ROUTES` and `RouteEntry` from `./routes`; no `route.path` |
| Bypass probe | the new `PATH_FILTER` regex against an amended ruled skip (node) | Not caught (QLT-07) |
| CI on 79c3a05 | PR #136 check runs, run 50805521274 | quality, security, e2e chromium 1/2 and 2/2: **success** |
| Developer evidence | PR / brief (not re-run here) | locked lint, tsc, full unit 5379/0, build; own Chromium specs 28 passed |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 | Minor | **Fixed** | `README.md:181`: R-1 is met since NUT-107 and NUT-108 (C60), with no marker and no skip keyed on a path, pinned by `routes.test.ts`. It adds the `required` prop, `AllFieldsRequired`, the mixed-form rule and the `sr-only` rejection. `README.md:195`: the "except the one named gap" clause is gone. |
| QLT-02 | Minor | **Fixed** | `routes.test.ts:103-129` adds three guards: exactly one `test.skip(` and it is the ruled one; the exact `./routes` import line; and `PATH_FILTER` (`route.path`, or `path ===` / `!==` with a `/` literal) over the spec and `forms.ts`. A self-check proves the regex on a path-keyed skip, a renamed set, and helper filters in both forms, and that the ruled skip does not match. The developer also showed it red with a `test.skip` on `/login`. Residual: QLT-07. |
| QLT-03 | Info | **Fixed** | `nut-107-required-fields.spec.ts:23-31` now passes `LINE` from `en.json` into `evaluate`. |
| QLT-04 | Info | Open (QA) | Run the clip rule on WebKit and Firefox. It is not in the delta and is owned by QA under D-022 (1). |
| QLT-05 | Info | Open (optional) | The colour of the line is still not asserted. Optional; no action required for the gate. |
| QLT-06 | Info | Closed | Verification note only. |

## Findings (new)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-07 | Info | `tests/e2e-harness/routes.test.ts:106,111-112` | AC-6, D-035 | The pin test checks that the spec contains the *start* of the ruled skip (`test.skip(route.allFieldsRequired !== true`). Extending that one call still passes all three guards: one skip, prefix present, no path. Example: `test.skip(route.allFieldsRequired !== true \|\| route.name === "Log in", …)` (probed: not caught). | This only matters for a deliberate edit to the ruled line. The line test on Log in would go silent. The `aria-required` test is fully pinned, since it has no skip at all. Low probability, and a diff reviewer would see it. | Pin the whole statement: `expect(spec).toContain('test.skip(route.allFieldsRequired !== true, "the form has optional fields");')`. Or also forbid `route.name` in the spec outside `test.describe`. Can ride with any later touch of this file. |

## Delta checks
- **STD-02 split of `allRequiredLineProblems` (`e2e/support/forms.ts:41-107`): behaviour is unchanged.**
  - The old one-pass `evaluate` is now `lineReadabilityProblems` and `linePlacementProblems`, concatenated in the same order with the same `the all-required line …` prefix.
  - Readability: the box-of-1-px rule, the clip or clip-path rule on the line and its ancestors, and the clipping-ancestor rule are the same as before. The old `node !== element && some(v !== "visible")` is now `continue` when `node === element || every(v === "visible")`, which is logically the same. Each rule still reports at most one problem.
  - Placement problems are still added after a readability problem, as before, so the round-1 fixtures (`toHaveLength(1)`) keep their meaning.
  - The cost is one extra `evaluate` round trip, which is negligible.
- **`register/page.tsx`:** the `loadStrengthText()` extraction uses the same keys (`strength.prefix` with `{ level }`, and empty, weak, fair, good, strong) and the same return type. The behaviour is unchanged.
- **`login/page.tsx`:** the change is a rename (`shared` → `auth`) and nothing else.
- **C60:** still met at `79c3a05`. The pin is stronger than in round 1.
- **Untracked QA files** in the worktree (`e2e/nut-107-*qa*.spec.ts`, `tests/acceptance/nut-107/`) are not in the PR, so they are not reviewed here.

## AC conformance (round 2)
AC-1 to AC-7 stay **Met**, as in `quality.md`. AC-6 is strengthened by the QLT-02 guards. The delta does not touch AC-1 to AC-5 code paths: the page refactor is neutral and the helper split keeps the same behaviour.
