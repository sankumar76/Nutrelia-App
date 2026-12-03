# EPIC-08: Reuse and speed

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S9, one FR); LOG-05, LOG-06, LOG-14, LOG-16, LOG-19, FDB-12 are v1.1 |
| Priority | 8 (RICE 0.75) |
| Status | Draft |

## Goal & User Value
Eating similar meals each day should not mean retyping them. In v1.0 the user can copy yesterday's meal into today with one tap. Wider reuse (copy from any date, Recent and Frequent, recipes) comes in v1.1.

## Requirements Covered
- Functional (1): LOG-15
- Non-functional: NFR-05 (keyboard, labelled), NFR-03 (own data only)
- Business rules: BR-005 (copied entries are new snapshots of the old numbers)

## Scope
**In:** "Copy yesterday" per meal on the Diary.
**Out:** copy from any date or friend (LOG-14, LOG-16), Recent / Frequent (LOG-05), notes, recipes (v1.1).

## UX & Architecture References
- Screens: SCR-12 (Quick tools), SCR-09; UJ-04. Component: C11

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-08.01 Copy yesterday per meal (LOG-15) | One tap copies yesterday's items of that meal; empty-state message when none | Happy / unhappy path | 06.05, 07.04 | S9 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given yesterday's Lunch has 3 items, when "Copy yesterday" is tapped on today's Lunch, then 3 new entries with the same quantities appear in one tap and totals update.
- [ ] EAC-2: Given yesterday's meal is empty, then a friendly message shows and nothing is written.
- [ ] EAC-3: Given the copy is undone within 5 s, then all copied rows are removed together.

## Dependencies & Risks
S9 only; first candidate to defer if S9 is at risk, but that reverses D-011 and needs Santhosh.
