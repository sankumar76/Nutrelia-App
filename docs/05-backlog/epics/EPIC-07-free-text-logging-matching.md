# EPIC-07: Free-text logging and matching

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S5, S6, S7, S9); select several (LOG-19), Recent/Frequent (LOG-05), OFF/USDA copy (FDB-16) are v1.1 |
| Priority | 7 (RICE 1.26; the primary outcome, GOAL-01) |
| Status | Draft |

## Goal & User Value
The user types `Chapathi 2, Dal 1 cup`, reviews what was understood and saves it in one go, in about 20 seconds. They can also search, tap + to add one food, and pick the right food when several match. Indian foods from INDB and IFCT are logged without extra steps.

## Requirements Covered
- Functional (10): LOG-07, LOG-08, LOG-09, LOG-10, LOG-11, LOG-12, LOG-13, LOG-17, LOG-18, LOG-20
- Non-functional owned here: NFR-11 (≥ 95% of ≥ 100 test meals parsed correctly, D-006; parser p95 ≤ 20 ms; parse + match ≤ 5 items p95 ≤ 500 ms), NFR-01 (search; partial results at 3 s), NFR-15 (scaling), NFR-05
- Business rules: BR-005, BR-006, BR-007

## Scope
**In:** Add food page (live search, tabs All / My Foods, source filter), quick-add + with Undo, gram scaling, parser, tiers, picker with remembered choice, custom food prefill, review list, meal chooser.
**Out:** Select several, Recent, Frequent, Meals, Recipes tabs, external search (v1.1). Table names per ADR-003 (D-012).

## UX & Architecture References
- Screens / journeys: SCR-10, SCR-13, SCR-28, SCR-09; UJ-02, UJ-05
- Components: C08, C09, C10, C11, C12; ADR-003, ADR-004; architecture §5.3

## C12 decision (G2 condition, decided by product-owner 2026-12-03): full approach from the first S5 diary-writing story
Adopted: the architecture §5.3 recommendation. **No interim behaviour and no retrofit.** In S5, STORY-07.03 (LOG-18) is the first story that writes diary rows, and it:
1. creates `diary_entry` with **all** snapshot columns (`food_name`, `serving_label`, quantity, unit, grams, 13 nutrient values for the amount, `source_path`, `origin_record_id`), so BR-005 holds from the first entry and LOG-SRC-04 (S8) only shows and tests it;
2. when the chosen food is INDB or IFCT, copies it to the user's My Foods inside the same transaction (BR-006) with `copied_from_food_id`, reusing the existing copy if there is one (unique `(owner_id, copied_from_food_id)`), and points the entry's `food_id` at the copy;
3. is idempotent (client-generated UUIDs) and supports Undo, which removes the entry but keeps the copy.
LOG-10 (S7) then delivers what the user sees: the copy in My Foods with its source path, no duplicate on repeat, and the free-text path using the same service. Effort moves: S5 about +0.5 story, S7 about -0.5, S8 about -0.25 (net zero; inside the ±30% rounding; scrum-master rebalances at sprint planning and the 17 Dec re-forecast; no sprint is enlarged). FR sprint labels in the PRD stay valid ("complete in").

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-07.01 Add food page with live search (LOG-17 part 1) | 300 ms debounce, no Search button, tabs All / My Foods | Workflow step | 05.03 | S5 |
| 2 | STORY-07.02 Source filter, counts, 3 s partial results notice (LOG-17 part 2) | Personal, INDB, IFCT filter; notice UI built now | Business-rule variation | 07.01 | S5 |
| 3 | STORY-07.03 Gram-scaled amounts in rows (LOG-12) | Servings and size recompute in the browser, same lib as server | Data variation | 04.02 | S5 |
| 4 | STORY-07.04 Quick-add (+) writes the full snapshot and copies INDB/IFCT food to My Foods (LOG-18; C12) | Toast, 5 s Undo | Happy path first | 06.02, 07.03, 04.01 | S5 |
| 5 | STORY-07.05 Parser forms, units, fractions (LOG-07, 3 stories) | All REQ §6.2 forms | Business-rule variation | 01.01 | S6 |
| 6 | STORY-07.06 Parser tuning to the 95% phrase set (LOG-07 tuning) | ≥ 100 meals / ≥ 300 items | Learning story | 07.05, 07.07 | S6 |
| 7 | STORY-07.07 Matching tiers personal, public, reference (LOG-08) | First tier with results wins | Business rule | 05.03 | S6 |
| 8 | STORY-07.08 Picker with remembered choice (LOG-09) | Same text auto-matches next time | Happy / unhappy path | 07.07 | S6 |
| 9 | STORY-07.09 No match: create custom food prefilled (LOG-11) | Opens shared editor | Unhappy path | 04.03 | S6 |
| 10 | STORY-07.10 Review list, "Add N foods" (LOG-13) | Waits for all items; ghost "Add only matched foods" | Workflow step | 07.05, 07.07 | S7 |
| 11 | STORY-07.11 Reference food in My Foods with source path (LOG-10) | Visible copy, no duplicates, free-text path reuses service | Business rule (copy) | 07.04 | S7 |
| 12 | STORY-07.12 Meal chooser for Add food (LOG-20) | Time-of-day meal highlighted, not chosen | Workflow step | 07.01 | S9 |

## Epic Acceptance Criteria
- [ ] EAC-1 (C12): Given an INDB or IFCT food quick-added in S5, then one `diary_entry` exists with name, serving label, 13 nutrient values, `source_path` and `origin_record_id` all set, one copy exists in My Foods with `copied_from_food_id`, and `diary_entry.food_id` points at the copy.
- [ ] EAC-2 (C12): Given the same reference food added twice or by two entries, then My Foods holds one copy.
- [ ] EAC-3 (C12): Given Undo within 5 s, then the entry is removed, the copy stays, and a repeated Undo or add request changes nothing (idempotent).
- [ ] EAC-4 (C12): Given the source or the copy is later edited or deleted, then earlier entries keep their numbers and label (BR-005).
- [ ] EAC-5: Given `Chapathi 2, Dal 1 cup`, then two items are matched and saved after review; all 8 REQ §6.2 examples parse; ≥ 95% of the ≥ 100-meal set is parsed correctly, where "please choose" and "not found" count as correct when right (D-006, NFR-11).
- [ ] EAC-6: Given matches in several tiers, then only the first tier with results is used (BR-007); given several matches, the picker shows and remembers the choice.
- [ ] EAC-7: Given a search that takes over 3 s, then partial results and a non-blocking notice show; given 10 tbsp flax, then 370 kcal (LOG-12).
- [ ] EAC-8: Given an unverified user or a request without ownership, then the server refuses; a cross-user test covers every diary endpoint (NFR-03).

## Dependencies & Risks
Needs EPIC-04 (units, editor, copy constraint), EPIC-05 (search), EPIC-06 diary (rows to write into). Parser 95% is the biggest technical risk (RISK-013); ADR-004 re-open trigger. The phrase set must exist before S6 (qa-engineer). H4 licence gate for real reference data. Mark risk: S5 is the heaviest sprint for this epic (LOG-17 3 + LOG-12 + LOG-18 + C12).
