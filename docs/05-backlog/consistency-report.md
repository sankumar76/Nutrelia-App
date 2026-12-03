# Cross-artefact Consistency Report (PRD v0.6, UX v0.6, Architecture v1.0, Epics)

| Field | Value |
|-------|-------|
| Author | product-owner |
| Date | 2026-12-03 |
| Scope | PRD v0.6 · release plan v0.6 · UX spec v0.6 · architecture v1.0 + ADR-001..006 · EPIC-01..08, 13 |
| Evidence | Node scripts in `.claude/tmp/po/` (`parse.js`, `map.js`, `ux.js`): PRD §4 parsed (131 FRs, 59 v1.0); epics parsed from "Requirements Covered"; UX §9 and architecture §14/§7 matched by ID |
| Result | **0 Critical.** 2 Major open (both owned by others, neither blocks G4). All issues in product-owner artefacts resolved |

## 1. Results by check

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Every Must FR covered by an epic | PASS | v1.0: **59/59 FRs mapped to exactly one epic**, 0 missing, 0 duplicate, 0 extra (EPIC-01 4, 02 10, 03 9, 04 7, 05 1, 06 17, 07 10, 08 1, 13 0 = 59). Enablers (8.5 stories): EPIC-01 4, EPIC-02 1, EPIC-03 1, EPIC-05 0.5 (a licence story), EPIC-13 2. v1.1 (72 FRs, 35 Must) are not detailed by design; PRD §7 per-epic v1.1 counts sum to 72 (F-08) |
| 2 | Every user-facing FR has a UX screen | PASS with gaps | 48 of 59 are named in UX §9. 11 are not named by ID, but their behaviour is designed (table below). Only TGT-07 has no designed state (F-01) |
| 3 | Every FR/NFR in the architecture coverage matrix | PASS | Script: 59/59 v1.0 FRs present in §14 with matching sprint; NFR-01..20 each have a §7 row. Enablers listed in §14 |
| 4 | Terminology consistent | PASS with minor conflicts | F-06, F-07 |
| 5 | UX and architecture agree | PASS with acknowledgements due | Architecture §12 rows 10, 11, 13, 14, 15 change UX presentation for v1.0 (Diary as landing, 3-item bottom bar, 2 tabs, initials avatar, fixed columns). No real-time vs batch conflict found (search is live in both; external search is v1.1). PO accepts the scope side; UX must annotate (F-03) |
| 6 | Sequencing | PASS | See §3: foundation (EPIC-01, 02) precedes dependent stories; no story needs a later sprint's work except where noted and handled |
| 7 | NFRs allocated | PASS | §4. Three NFRs have no single story and are owned by a process or enabler (NFR-12, 19, 20) |

### UX §9 gap detail (check 2)

| FR | UX behaviour that exists | Gap |
|----|--------------------------|-----|
| AUTH-12 | SCR-02 error `"admin" is reserved` | ID missing in §9 |
| FDB-09, FDB-11, FDB-13 | SCR-14, SCR-15 | IDs missing |
| PROF-05, TGT-06 | SCR-06 steps 1-3, SCR-20 guideline select | IDs missing |
| LOG-17, 18, 20 | SCR-10 (search, quick add), SCR-28 (Q23c) | IDs missing |
| DS-01 | UX §7 and §4.1 | ID missing |
| **TGT-07** | SCR-06 step 3 "advice banner if any condition chosen" only | **No designed state for disabled Lose, BMI < 18.5 banner, SCR-07/SCR-20 banner** |

## 2. Findings

Severity: Critical blocks G4; Major must be fixed before the affected sprint's stories are Ready; Minor is housekeeping.

| ID | Sev | Finding | Owner | Needed by | Status |
|----|-----|---------|-------|-----------|--------|
| C12 | (G2 condition) | S5 data sequencing (BR-005, BR-006) | product-owner | G4 | **Resolved**: full approach from first S5 diary-writing story. EPIC-07 "C12 decision" and EAC-1..4; EPIC-04 EAC-6; EPIC-06 EAC-3 |
| A-ARCH-09 | (confirmation) | Custom calories below maintenance while TGT-07 applies | product-owner | G4 | **Confirmed**: EPIC-03 EAC-5 and EAC-6 (below) |
| D-012 | (application) | UX §7 / ADR-003 over coding-standards §10 | product-owner | G4 | **Applied**: EPIC-01 EAC-3, EPIC-04 scope, EPIC-07 scope; standing rule in `backlog.md` |
| F-01 | Major | UX has no design for the TGT-07 states: Lose disabled with reason, banner for BMI < 18.5 and for the conditions on SCR-07 and SCR-20, wording. Architecture §4 defines behaviour; PO ACs set the minimum | ux-expert | Tue 15 Dec (before S3 stories are Ready) | Open |
| F-04 | Major | No story builds the daily backup job (`backup.yml`); H6 (backup role, `age` key) is due 13 Jan, leaving two days to run a backup and pass the restore drill (NFR-08, G8). PO placed the job in STORY-13.02 (S8) but its size is unconfirmed and a 2-day window is too tight | solution-architect (size), orchestrator / Santhosh (ask H6 backup role and key by Fri 9 Jan or earlier), scrum-master (earlier story if capacity) | Thu 17 Dec re-forecast | Open |
| F-02 | Minor | UX §9 table lacks the IDs above | ux-expert | before S2 review | Open |
| F-03 | Minor | UX has not acknowledged architecture §12 rows 10, 11, 13, 14, 15. PO acknowledges: v1.0 lands on the Diary (DASH-01 is v1.1); bottom bar Diary / Foods / More; Add food tabs All / My Foods; initials avatar; fixed 7 columns | ux-expert | before S2 | Open |
| F-05 | Minor | PRD wording: PROF-05 fit criterion says "all REQ 3.2 fields" but photo is deferred (A-ARCH-05); AUTH-01 "reach targets in 2 min" can only be measured in S3 (wizard); TGT-07 "targets equal maintenance" is read as "never below maintenance" (A-ARCH-09); LOG-10 and LOG-SRC-04 fit text say S7/S8 but storage starts in S5 (C12) | product-manager | G4 or next PRD edit | Open |
| F-06 | Minor | Glossary lacks mappings: User ID = `username`; My Foods = personal foods = `food.catalog = PERSONAL`; reference food (INDB/IFCT); diary entry = snapshot; Quick-add (+) | business-analyst | next brief edit | Open |
| F-07 | Minor | `coding-standards.md` §10 is stale (D-012). Also D-012 says "no glass/gradient" but UX §7 keeps one subtle glass card style and a decorative gradient (logo, rings); only buttons are solid. Epic EAC-3 follows UX §7 | master (D-012 wording), standards owner (update §10 before S1) | before S1 (Tue 8 Dec) | Open |
| F-08 | Minor | PRD §7 gives v1.1 FR counts per epic, not IDs, and some do not reconcile by ID (e.g. EPIC-03 shows 1 but PROF-02, TGT-03, TGT-04 are all deferred). Total 72 matches | product-manager | v1.1 planning | Open |
| F-09 | Minor | Load: S5 is at 10 stories and C12 adds about +0.5 (S7 about -0.5, S8 about -0.25). S2 has 12 candidate rows because several are 0.5-story FRs: combine (AUTH-06 + AUTH-12; PROF-01 + PROF-03). No sprint may exceed 10 | scrum-master | S5 planning, 17 Dec re-forecast | Open |
| F-10 | Minor | Entries added from S5 cannot be edited or deleted until S7 (LOG-04); only Undo works. Preview data is synthetic, so accepted | scrum-master | n/a | Accepted |
| F-11 | Minor | Consent notice and privacy draft (S2, EPIC-02) vs attribution and privacy pages (S8, EPIC-13) overlap in name | product-owner | n/a | **Resolved**: S2 = draft text, sign-up consent, route; S8 = final page text, processors list, attribution |
| F-12 | Minor | Cross-cutting rule: AUTH-09 export and purge ships in S8 but tables appear from S1 | product-owner | n/a | **Resolved**: EPIC-02 EAC-7 (each story that adds a user-owned table adds export and purge with a test) |
| F-13 | Minor | PROF-01 (S2) has no inputs until PROF-05 (S3) | product-owner | n/a | **Resolved**: S2 delivers function and golden tests, display in S3 (EPIC-03 story 3) |

## 3. Sequencing check (check 6)

| Dependency | Order in plan | Verdict |
|------------|---------------|---------|
| Setup, CI, DB, email → auth | S1 enablers → AUTH S1/S2 | OK |
| Verified email before writes | AUTH-03 S2; first diary write S5 | OK |
| Profile fields → BMI → TGT-07 | PROF-05, PROF-01 display S3, TGT-07 S3 (same sprint, ordered) | OK |
| Food table (S4) → reference load, search, quick-add (S5) | S4 before S5 | OK; EPIC-04 EAC-6 adds constraints now |
| Diary page (S2) → entries (S5) → edit/delete (S7) → summary (S7) | OK | F-10 noted |
| Targets (S3) → Goal and Remaining (S7) | OK | |
| Create custom food (LOG-11, S6) → shared editor (FDB-13, S4) | OK | |
| Parser (S6) → review list (S7); meal chooser (S9) after Add food (S5) | OK | |
| Snapshot (BR-005) and copy (BR-006) from S5, labels S7/S8 | | Resolved by C12 |
| Export and deletion (S8) after all data tables | | OK with EPIC-02 EAC-7 |
| Real data (H4, 22 Dec) before S5 | Synthetic fallback in S5 | OK, RISK-005 |

## 4. NFR allocation (check 7)

| NFR | Allocated to |
|-----|--------------|
| 01 | EPIC-05 (search), EPIC-06 (Diary LCP), EPIC-07 (3 s partial results) |
| 02 | v1.1 (external sources); v1.0 builds the per-source status UI in EPIC-07 |
| 03 | EPIC-02 (auth), per-endpoint cross-user ACs in EPIC-04/06/07, ZAP in EPIC-13 |
| 04 | EPIC-01 (secret scan, log redaction), EPIC-02 |
| 05, 06 | EPIC-01 (axe, viewport matrix in CI) and every UI story's ACs |
| 07, 08, 09 (journey) | EPIC-13; NFR-09 coverage gate and NFR-08 drift check in EPIC-01 |
| 10 | EPIC-01 (ESLint rule) |
| 11 | EPIC-07 (parser tuning story) |
| 12 | EPIC-13 (capacity note), Santhosh reads Neon usage per review (no story) |
| 13 | EPIC-01 observability |
| 14 | EPIC-02 (consent), EPIC-05 (licence record), EPIC-13 (pages) |
| 15 | EPIC-03 (targets, H5 G8 condition), EPIC-04 (scaling) |
| 16 | EPIC-01 (email config), EPIC-02 |
| 17 | EPIC-02 (export, deletion) |
| 18 | EPIC-01 (lint, tsc), EPIC-03 (config grep test) |
| 19, 20 | Sprint review package (product-owner) and preview setup (H1-H3); no story |

## 5. Issues for other roles
See F-01..F-09 above (ux-expert, solution-architect, product-manager, business-analyst, master, scrum-master, orchestrator). Nothing in other roles' files was edited.
