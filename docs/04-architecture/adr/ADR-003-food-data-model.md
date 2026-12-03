# ADR-003: One food catalogue table, snapshot diary entries, de-duplication key from day one

| Field | Value |
|-------|-------|
| Status | Accepted |
| Date | 2026-12-03 |
| Deciders | solution-architect |
| Related | FDB-01..04, FDB-08, FDB-09, FDB-11, FDB-13, LOG-08, LOG-10, LOG-12, LOG-SRC-01/04; v1.1: FDB-05/06, FDB-10, FDB-12, FDB-16/17, ADM-02/03, IMP-05; BR-004, BR-005, BR-006; UX Q27; NFR-01, NFR-11, NFR-12 |

## Context
REQUIREMENTS §10 lists `PublicFood`, `PersonalFood` and one table per reference source. v1.0 uses personal
foods plus INDB and IFCT 2017 (read-only); v1.1 adds the public database with de-duplication, admin merge
that repoints diary entries, user submissions, recipes, and OFF/USDA copies. Search (NFR-01: p95 ≤ 300 ms at
20,000 rows) and matching (NFR-11) must query all tiers quickly, and every diary row must keep its numbers and
source label when a food later changes (LOG-SRC-04, BR-005). Changing this model after v1.0 data exists would
be expensive.

## Decision Drivers
- One search/match query over every tier with one trigram index (NFR-01, NFR-11).
- v1.1 public DB, merge, recipes and external copies are additive (no table split or data move later).
- Past diary days never change (LOG-SRC-04, Q27).
- Reference data stays read-only and traceable to its published record (FDB-04, FDB-08).

## Considered Options
### Option A — One `food` table with a `catalog` column (chosen)
- Pros: one FK target for diary entries, serving units, aliases, match memory and (v1.1) recipe ingredients;
  one GIN trigram index; merge = status change + FK repoint; copy-to-personal = insert with `copied_from_food_id`.
- Cons: per-catalog rules (owner required only for PERSONAL, read-only for reference) enforced by constraints and a trigger instead of by table shape.

### Option B — Separate tables per catalogue (REQUIREMENTS §10 literally)
- Pros: each table's rules are structural.
- Cons: polymorphic FKs from diary, units, aliases (or 4 nullable FKs); UNION search across 4 tables and 4 indexes; merge across tables is complex.

### Option C — Diary entries reference foods live (no snapshot)
- Pros: smaller rows.
- Cons: violates LOG-SRC-04 and Q27; any edit rewrites history. Rejected.

## Decision
- **`food`**: `catalog` ∈ `PERSONAL | PUBLIC | INDB | IFCT2017` (v1.0 writes PERSONAL only; PUBLIC rows come in v1.1;
  OFF/USDA results are never stored except as PERSONAL copies), `owner_id` (required iff PERSONAL, CHECK),
  `kind` ∈ `FOOD | RECIPE` (RECIPE used in v1.1), name (Title Case, UI-CAP-03), `normalized_name`, brand,
  `normalized_key` (= normalised name + "|" + normalised brand), category, diet tag, base serving
  (`base_qty`, `base_unit`, `base_grams`), 13 nutrient columns per base serving as `numeric(10,2)` **nullable
  (null ≠ 0)**, `origin` ∈ `USER | ADMIN | MFP | INDB | IFCT2017 | OFF | USDA`, `origin_record_id`,
  `copied_from_food_id`, `status` ∈ `ACTIVE | PENDING_REVIEW | MERGED | DELETED`, `merged_into_id`, `is_verified`,
  `edited_at`, `edited_by_id`, timestamps.
- **Constraints and indexes created in v1.0** so v1.1 needs no rework: unique `(catalog, origin_record_id)` for
  reference rows (idempotent seed); unique `(owner_id, copied_from_food_id)` (a reference food is copied once per user, LOG-10);
  **partial unique `(normalized_key)` where `catalog = 'PUBLIC' and status = 'ACTIVE'`** (FDB-05, empty in v1.0);
  GIN `gin_trgm_ops` on `normalized_name` and on `food_alias.normalized_alias`; btree `(owner_id)`, `(catalog, status)`.
- **Read-only reference rows**: a trigger rejects UPDATE/DELETE on INDB/IFCT2017 rows unless the seed sets the
  transaction-local setting `app.reference_write = 'on'`.
- **`food_serving_unit`** (food, unit key, label, grams) and **`food_alias`** (FDB-11); **`user_food_unit`** stores a
  user's remembered grams for a unit on a food they do not own (UX "We will remember it").
- **`diary_entry`** stores a **snapshot**: food name, serving label, quantity, unit, grams, the 13 nutrient values
  **for the logged amount**, `source_path` label (e.g. `INDB → Personal`) and `origin_record_id`; `food_id` is a
  nullable FK (`ON DELETE SET NULL`) used only for "log again" and v1.1 merge repointing.
- Nutrition for any amount = per-base-serving value × grams ÷ `base_grams` (LOG-12) in one shared pure module
  (`src/lib/nutrition`), used by the server and by the browser for live row recalculation.

## Consequences
- Positive: v1.1 public DB, de-dup (FDB-05/06), merge (ADM-03: set MERGED + repoint `food_id`; snapshots untouched),
  recipes (`kind = RECIPE` + additive `recipe_ingredient` table, totals recomputed from ingredients, Q27) and
  OFF/USDA copies are additive migrations.
- Negative / trade-offs accepted: catalogue rules live in CHECK constraints, a trigger and repository code
  (each has a test); diary rows are ~0.5 KB (validated against NFR-12 in architecture.md §9.4).
- Follow-up actions: developer adds `pg_trgm` in the first migration; QA seeds 20,000 synthetic rows for the k6 test.

## Verification
Repository tests: a user never reads or changes another user's PERSONAL food; reference rows reject updates;
copying the same INDB food twice yields one personal copy; a diary entry keeps its numbers and label after the
source food is edited or deleted. k6 search p95 ≤ 300 ms at 20,000 rows (NFR-01).
