# ADR-006: INDB and IFCT 2017 ingestion through a canonical CSV, with licence and attribution controls

| Field | Value |
|-------|-------|
| Status | Accepted (licence evidence pending: OQ-04) |
| Date | 2026-12-03 |
| Deciders | solution-architect |
| Related | FDB-04, FDB-08, LOG-SRC-01, LOG-10; NFR-14, NFR-20; OQ-04, OQ-09, A-13; RISK-005, RISK-011; gate condition C5 (c), (d) |

## Context
FDB-08 (S5) loads INDB and IFCT 2017 as read-only, searchable reference data; neither has an API. The files
come from Santhosh by 22 Dec (OQ-09). Facts found on 2026-12-03:
- **INDB** (Anuvaad Solutions, Vijayakumar et al. 2024, *Current Developments in Nutrition*): one Excel workbook
  (`Anuvaad_INDB_2024.11.xlsx`) with 1,095 raw food items and 1,014 recipes, nutrients per 100 g and per serving.
  Described as "open-access" for research, government, private and third sectors; **no formal data licence is
  stated** on the download page. The article is CC BY 4.0. INDB's raw items come mainly from IFCT 2017 (528) and IFCT 2004 (369), gaps filled from UK CoFID.
- **IFCT 2017** (ICMR-NIN): published as a book/PDF, values per 100 g edible portion, energy in kJ. Its front
  matter is reported to forbid storing or reproducing the tables electronically to create a product **without
  NIN's prior written permission**. REQUIREMENTS FDB-08 says the owner "has confirmed both may be used"; no written
  permission is on file in the repo.

## Decision Drivers
- Read-only, traceable reference rows (FDB-04, BR-006) and source badges/attribution (LOG-SRC-01, NFR-14).
- A load format fixed now so the files can be checked on arrival (C5 (d), RISK-011).
- No licence-restricted data committed or deployed before OQ-04 is answered.
- Idempotent, re-runnable seed (coding standards SQL rules).

## Considered Options
### Option A — Per-source converter to one canonical CSV, then one generic loader (chosen)
- Pros: the loader and its tests never change when a source file layout changes; CSV diffs are reviewable; works in CI with a synthetic CSV.
- Cons: a converter per source.

### Option B — Load the source workbooks directly in the seed
- Pros: one step.
- Cons: Excel parsing in the build path, layout changes break the deploy, tests need the real (licence-restricted) file.

### Option C — Parse IFCT from the PDF
- Pros: uses the official publication.
- Cons: fragile table extraction; effort out of proportion for 528 rows. Rejected unless no tabular copy exists.

## Decision
**Inputs Santhosh supplies (OQ-09)** into `data/reference/incoming/` (gitignored):
1. INDB: the workbook exactly as downloaded from Anuvaad (no edits), file name with its version date.
2. IFCT 2017: a tabular file (`.xlsx` or `.csv`, UTF-8) with one row per food: IFCT food code, food name, food
   group, and per-100 g edible-portion values (energy kJ or kcal, protein, total fat, total dietary fibre,
   carbohydrate, free/total sugars, saturated fat, cholesterol, sodium, potassium, calcium, iron, vitamin C).
   **ASSUMPTION A-ARCH-01:** if no separate IFCT table is available, IFCT 2017 rows are taken from INDB's raw-food
   sheet where the source is IFCT 2017 (528 items); no PDF parsing.
3. The written permission or terms for each source (OQ-04), stored outside the repo by Santhosh; its reference is recorded in `data/reference/README.md`.

**Canonical CSV** `data/reference/<source>-<version>.csv` (UTF-8, comma, header row, `.` decimals, empty cell = not
recorded = null, never 0): `source` (INDB | IFCT2017), `source_id`, `name`, `food_group`, `item_type` (raw | recipe),
`base_qty` (100), `base_unit` (g), `base_grams` (100), `energy_kcal`, `carbs_g`, `fat_g`, `protein_g`, `fiber_g`,
`sugar_g`, `sat_fat_g`, `sodium_mg`, `cholesterol_mg`, `potassium_mg`, `calcium_mg`, `iron_mg`, `vitamin_c_mg`,
`serving_label`, `serving_grams` (optional household serving, e.g. INDB recipe serving). Energy in kJ is converted
÷ 4.184 by the converter; names pass through `toTitleCase()`.

**Pipeline**: `scripts/reference/convert-indb.ts` and `convert-ifct.ts` (dev-only, `exceljs`, MIT) write the canonical CSV
and a row-count/rejects report; `prisma/seed/reference.ts` validates every row with Zod, upserts on
`(catalog, origin_record_id)` with the reference-write setting, records `reference_dataset` (source, version,
SHA-256, row count, loaded at, attribution text). Re-running is a no-op for unchanged files.

**Licence gate**: canonical CSVs are committed to the private repo and loaded on the preview **only after OQ-04
records that the use is permitted** (INDB: Anuvaad's terms; IFCT 2017: NIN written permission or confirmation that
the owner's permission covers app use). Until then CI, e2e and the preview use a **synthetic reference CSV** (~60
invented Indian-style rows in the same format, marked as synthetic) so S5 can still be built and demonstrated.

**Attribution (NFR-14)**: an Attributions page lists INDB (citation of Vijayakumar et al. 2024, Anuvaad), IFCT 2017
(Longvah et al., ICMR-NIN, 2017) and the dataset version loaded; every reference food shows its source badge and
record ID (LOG-SRC-01); copies into My Foods keep `INDB → Personal` / `IFCT 2017 → Personal` (LOG-10). Raw
datasets are never offered for download or exposed through a bulk API; search returns at most 20 rows per page.

## Consequences
- Positive: the S5 slice is buildable even if files or permission are late; one tested loader; clear audit of what was loaded.
- Negative / trade-offs accepted: until OQ-04 is answered the preview shows synthetic reference foods (Santhosh is told in the review package).
- Follow-up actions: Santhosh supplies files and licence evidence (by 22 Dec, OQ-04/OQ-09); developer writes converters
  in the FDB-08 story; master updates RISK-005 with the IFCT permission finding.

## Verification
Seed test: second run changes 0 rows; every loaded row has source + source ID (FDB-04); null nutrients stay null;
kJ→kcal golden values; search shows INDB and IFCT results with badges (FDB-08 fit criterion); attribution page e2e (NFR-14).
