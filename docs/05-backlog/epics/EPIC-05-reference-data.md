# EPIC-05: Reference data (INDB and IFCT)

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S3 enabler, S5); OFF and USDA live search (FDB-16) is v1.1 |
| Priority | 5 (RICE 3.56) |
| Status | Draft |

## Goal & User Value
Indian foods are searchable from day one: INDB and IFCT 2017 rows load as read-only reference tables and appear in one search with source badges, so the user rarely types a food from scratch.

## Requirements Covered
- Functional (1): FDB-08
- Enabler (0.5): INDB/IFCT licence and attribution record (D-010, architecture §9.6, issue #4), S3
- Non-functional owned here: NFR-01 (local search p95 ≤ 300 ms at 20,000 rows), NFR-14 (licence checked and recorded)
- Business rules: BR-006 (reference foods read-only; copied when chosen, delivered in EPIC-07)

## Scope
**In:** loader scripts, idempotent read-only load, reference trigger, search API with counts per source and tab, synthetic reference CSV (~60 rows) and 20,000-row generator for tests.
**Out:** OFF/USDA, barcode, admin editing of reference rows. Real INDB/IFCT data loads only after human action H4 (files and licence evidence by 22 Dec); until then S5 runs on synthetic data (ADR-006, RISK-005).

## UX & Architecture References
- Screens: SCR-10 / SCR-13 (source filter, badges); UJ-05. Components: C07, C08; ADR-003, ADR-006; architecture §9.6

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-05.01 Licence and attribution record (enabler) | `data/reference/README.md` records terms and evidence; gate for real data | Enabler (legal gate) | H4 | S3 |
| 2 | STORY-05.02 Load reference tables (FDB-08 part 1) | Idempotent seed, read-only trigger, `reference_dataset` row | Data variation (source) | 04.01, 05.01 | S5 |
| 3 | STORY-05.03 Search across tiers with source counts (FDB-08 part 2) | One query over personal, INDB, IFCT; used by EPIC-07 Add food page | Workflow step | 05.02 | S5 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given the load is run twice, then row counts are unchanged and `file_sha256` is recorded (idempotent).
- [ ] EAC-2: Given any UPDATE or DELETE on an INDB/IFCT row outside the seed, then the database rejects it.
- [ ] EAC-3: Given a search for `dal`, then INDB, IFCT and personal results appear together, each with its source badge, in p95 ≤ 300 ms at 20,000 rows (NFR-01).
- [ ] EAC-4: Given real data has not been approved (no H4 evidence on record), then the build contains only synthetic rows and the README says so.

## Dependencies & Risks
H4 by 22 Dec (RISK-005, RISK-011); if late, S5 runs on synthetic data and the swap is a data-only change. Depends on EPIC-04 `food` migration.
