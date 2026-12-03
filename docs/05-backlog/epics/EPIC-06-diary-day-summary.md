# EPIC-06: Diary and day summary

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S2, S5, S7, S8, S9); water, activity, copy-day, calendar drill-down, notes are v1.1 (EPIC-08/10) |
| Priority | 6 (RICE 0.89; largest epic, ~16.5 stories) |
| Status | Draft |

## Goal & User Value
The Diary is the home screen: four meal cards for any day, items with numbers, edit and delete with Undo, and a summary showing Totals, Goal and Remaining so the user knows how much they can still eat. It works on a phone, shows where each number came from, and has a calendar to jump days.

## Requirements Covered
- Functional (17): LOG-01, LOG-02, LOG-03, LOG-04, CAL-01, CAL-05, CAL-06, LOG-SRC-01, LOG-SRC-04, LOG-UI-01, LOG-UI-03, LOG-UI-04, LOG-UI-05, LOG-UI-07, LOG-UI-08, LOG-UI-09, LOG-UI-13
- Non-functional owned here: NFR-01 (Diary LCP p75 ≤ 2.0 s), NFR-05 (colour never the only cue), NFR-06 (360 px), NFR-19
- Business rules: BR-005 (immutable snapshot, source path)

## Scope
**In:** Diary page and meal cards, date navigation, 7 fixed columns, subtotals, Clear meal, edit, delete, Undo, summary rows (Exercise shows 0 until v1.1), phone layout, source badge, calendar picker, calorie ring and macro bars.
**Out:** water card (LOG-UI-12), slim phone bar (LOG-UI-14), column chooser, donut, all-nutrients panel, notes, Recent/Frequent, Dashboard (all v1.1). v1.0 lands on the Diary, not SCR-08 (architecture §12 row 10).

## UX & Architecture References
- Screens / journeys: SCR-09, SCR-11, SCR-31 banner on Diary; UJ-03; UX §6 SCR-09
- Components: C11, C01 (Calendar), `DateNav`; ADR-003 snapshot; architecture §12 rows 5, 10, 11

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-06.01 Diary page with four empty meal cards (LOG-01 part 1) | `/diary/[date]`, today default | Workflow step | 01.05 | S2 |
| 2 | STORY-06.02 Meal subtotals (LOG-01 part 2) | Subtotal = row sum | Workflow step | 06.01 | S2 |
| 3 | STORY-06.03 Date arrows, Today, basic picker (LOG-03) | URL-driven day | Workflow step | 06.01 | S5 |
| 4 | STORY-06.04 Meal tables with 7 columns, added items appear (LOG-UI-01) | Calories, Carbs, Fat, Protein, Fiber, Sugar, Sodium | Workflow step | 06.02, 07.04 | S5 |
| 5 | STORY-06.05 Edit quantity, change meal, delete with 5 s Undo (LOG-04, LOG-UI-04) | Totals update at once | CRUD (update/delete) | 06.04 | S7 |
| 6 | STORY-06.06 Subtotal row, Add food and Clear meal (LOG-UI-03) | Quick tools | CRUD | 06.05 | S7 |
| 7 | STORY-06.07 Day summary Totals / Goal / Exercise / Remaining (LOG-02, LOG-UI-07) | Remaining = goal + exercise - food | Workflow step | 03.07, 06.04 | S7 |
| 8 | STORY-06.08 Remaining colour with words, tabular numbers (LOG-UI-08, 05) | "Goal met" for protein, fiber | Business-rule variation | 06.07 | S7 |
| 9 | STORY-06.09 Phone stacked rows (LOG-UI-13) | Works at 360 px, tap to expand | Data variation (device) | 06.05 | S8 |
| 10 | STORY-06.10 Source badge with tooltip; label immutability tests (LOG-SRC-01, 04) | Visible half of C12; storage already done in S5 | Workflow step | 07.04 | S8 |
| 11 | STORY-06.11 Calendar picker: opens on today, Today, keyboard, phone sheet (CAL-01, 05, 06) | Completes `DateNav` | Workflow step | 06.03 | S8 |
| 12 | STORY-06.12 Calorie ring and macro bars (LOG-UI-09) | `motion-safe`, reduced motion honoured | Workflow step | 06.07 | S9 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given a day with entries, then each meal subtotal equals the sum of its rows and Remaining = goal + exercise - food, with Exercise 0 in v1.0.
- [ ] EAC-2: Given a delete, then the row disappears, an Undo toast shows for 5 s (pauses on hover and focus) and Undo restores it; no confirm dialog (LOG-UI-04).
- [ ] EAC-3: Given an entry logged earlier, when its source food is later edited or deleted, then the entry keeps its numbers, name and source label (LOG-SRC-04, BR-005). The snapshot is stored from S5 (C12); this epic proves and shows it.
- [ ] EAC-4: Given 360 px, then no horizontal page scroll, rows show kcal, C, F, P and expand on tap (LOG-UI-13, NFR-06).
- [ ] EAC-5: Given Remaining is over or under, then the state is always stated in words as well as colour; axe reports 0 serious violations (NFR-05).
- [ ] EAC-6: Given an unverified user, then Add food is disabled with a banner and the server rejects writes (`EMAIL_UNVERIFIED`).
- [ ] EAC-7: Diary LCP p75 ≤ 2.0 s on throttled 4G with a warm database (NFR-01), measured on a local build.

## Dependencies & Risks
Needs EPIC-03 (targets), EPIC-07 (entries, from S5). Edit and delete arrive only in S7, so entries added in S5-S6 cannot be removed except by Undo (accepted; preview data is synthetic). Calendar and date arrows share one component to avoid rework (architecture §12 row 5).
