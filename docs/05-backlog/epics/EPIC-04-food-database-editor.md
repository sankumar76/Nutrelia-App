# EPIC-04: Food database and editor

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S4, S5); public-DB curation, duplicates, audit log, recipes are v1.1 |
| Priority | 4 (RICE 1.69) |
| Status | Draft |

## Goal & User Value
A user keeps their own foods, with the serving units they actually use (katori, piece, tbsp), nutrients entered from a label, and aliases so "Roti" finds "Chapati". This is the personal tier that free-text matching searches first.

## Requirements Covered
- Functional (7): FDB-01, FDB-02, FDB-03, FDB-04, FDB-09, FDB-11, FDB-13
- Non-functional owned here: NFR-03 (a user never reads or changes another user's foods, test per endpoint), NFR-12, NFR-15 (nutrition scaling ≤ 0.5 kcal)
- Business rules: BR-004 (v1.0 part: normalised key and indexes exist, empty PUBLIC tier), BR-005, BR-006 (copy support: unique `(owner_id, copied_from_food_id)`)

## Scope
**In:** `food` table per ADR-003 (all catalogues, constraints, trigram indexes created now), serving units, personal CRUD, shared editor (search-first, label layout, 15% calorie warning, copy-from), My Foods list, aliases.
**Out:** FDB-05/06/10/12/14/15/16/17 (v1.1 public DB, recipes, bulk, external). Table names follow ADR-003 (`food`, `diary_entry`), not coding-standards §10 (D-012).

## UX & Architecture References
- Screens / journeys: SCR-14 My Foods, SCR-15 Create/edit food; UJ-05
- Components: C06, C12; ADR-003; architecture §5.1

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-04.01 Create a personal food and see it in My Foods (FDB-01, 02, 04, 09 create/read) | First migration of `food`; name, base serving, 9 core nutrients, source | CRUD (create/read) | EPIC-01 | S4 |
| 2 | STORY-04.02 Serving units with gram weights (FDB-03) | `1 tbsp flax = 7 g`; conversion lib | Data variation | 04.01 | S4 |
| 3 | STORY-04.03 Shared food editor (FDB-13) | Label layout, search-first, copy-from, >15% kcal warning allows save | Workflow step | 04.01, 04.02 | S4 |
| 4 | STORY-04.04 Edit and delete personal foods (FDB-09 update/delete) | Owner-only; past diary entries unchanged | CRUD (update/delete) | 04.03 | S4 |
| 5 | STORY-04.05 Aliases (FDB-11) | Roti = Chapati = Phulka resolves to one food | Data variation | 04.01 | S5 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given user A and user B, when B requests A's food by id on any endpoint, then 403/404 and 0 rows leak (cross-user test per endpoint, NFR-03).
- [ ] EAC-2: Given a food with a null nutrient, then null is stored and shown as "not available", never 0 (FDB-02).
- [ ] EAC-3: Given `10 tbsp flax`, then scaling gives 370 kcal and error vs hand calculation ≤ 0.5 kcal (FDB-03, NFR-15).
- [ ] EAC-4: Given a label with kcal differing > 15% from the macros, then a warning shows and save is still allowed (FDB-13).
- [ ] EAC-5: Given a personal food edited or deleted after it was logged, then past diary entries keep their numbers and label (BR-005).
- [ ] EAC-6: Given the migration, then unique `(owner_id, copied_from_food_id)` and the reference read-only trigger exist, so EPIC-07 copy-on-log (C12) needs no later retrofit.
- [ ] EAC-7: Given aliases `Roti` and `Chapati`, when either is searched, then one food returns (FDB-11).

## Dependencies & Risks
Builds on EPIC-01 (migrations). Feeds EPIC-05, 06, 07. New user-owned tables join export and purge (EPIC-02 EAC-7).
