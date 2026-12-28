# Cross-artefact Consistency Report (PRD v0.6, UX v0.7, Architecture v1.0.1, Epics, Sprint 1)

| Field | Value |
|-------|-------|
| Author | product-owner |
| Date | 2026-12-03 (first issue and update 2 the same day) |
| Scope | PRD v0.6 · release plan v0.6 · UX spec v0.7 · architecture v1.0.1 + ADR-001..006 · EPIC-01..08, 13 · Sprint 1 stories NUT-11..NUT-19 (DoR) |
| Evidence | Node scripts in `.claude/tmp/po/` (`parse.js`, `map.js`, `ux.js`): PRD §4 parsed (131 FRs, 59 v1.0); epics parsed from "Requirements Covered"; UX §9 and architecture §14/§7 matched by ID |
| Result | **0 Critical, 0 Major open.** F-01 and F-04 (both Major) are closed. Open: Minor items only (F-05..F-09, F-15, F-16; F-14 accepted), none blocks a sprint. Update 2 re-ran checks 2, 5 and 6 against UX 0.7 and architecture 1.0.1: results unchanged or better (below) |

## 1. Results by check

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Every Must FR covered by an epic | PASS | v1.0: **59/59 FRs mapped to exactly one epic**, 0 missing, 0 duplicate, 0 extra (EPIC-01 4, 02 10, 03 9, 04 7, 05 1, 06 17, 07 10, 08 1, 13 0 = 59). Enablers (9 stories): EPIC-01 4, EPIC-02 1, EPIC-03 1, EPIC-05 0.5 (a licence story), EPIC-13 2.5 (incl. the S6 backup job, update 2). v1.1 (72 FRs, 35 Must) are not detailed by design; PRD §7 per-epic v1.1 counts sum to 72 (F-08) |
| 2 | Every user-facing FR has a UX screen | PASS | Update 2: UX 0.7 section 9 now names all 11 missing IDs (AUTH-12, PROF-05, TGT-06, TGT-07, FDB-09, 11, 13, LOG-17, 18, 20, DS-01; grep count 1 each in section 9) and designs the TGT-07 states in 6.T. 59 of 59 |
| 3 | Every FR/NFR in the architecture coverage matrix | PASS | Script: 59/59 v1.0 FRs present in §14 with matching sprint; NFR-01..20 each have a §7 row. Enablers listed in §14 |
| 4 | Terminology consistent | PASS with minor conflicts | F-06, F-07 |
| 5 | UX and architecture agree | PASS | Architecture §12 rows 10, 11, 13, 14, 15 are acknowledged in UX 0.7 section 9.1 (F-03 closed). TGT-07: architecture 1.0.1 confirms A-29 (no surplus while the rule applies) and names the error `CALORIES_BELOW_MAINTENANCE`, which UX A-31 accepts. No real-time vs batch conflict (search is live in both; external search is v1.1). One open UX note: Water and Sharing tabs of SCR-21 are v1.1 (F-15) |
| 6 | Sequencing | PASS | Update 2 adds Sprint 1 and S6: see §3. See also §3: foundation (EPIC-01, 02) precedes dependent stories; no story needs a later sprint's work except where noted and handled |
| 7 | NFRs allocated | PASS | §4. Three NFRs have no single story and are owned by a process or enabler (NFR-12, 19, 20) |

### UX §9 gap detail (check 2; all closed in UX 0.7)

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
| F-01 | Major | UX has no design for the TGT-07 states (Lose disabled with reason, banner for BMI < 18.5 and for the conditions, SCR-07 and SCR-20 banner, wording) | ux-expert | Tue 15 Dec | **Closed (update 2)**: UX 0.7 section 6.T designs all states with copy and accessibility; assumptions A-28..A-31 raised. PO decisions: A-30 **accepted** (see below), Water and Sharing tabs not rendered in v1.0 (F-15). EPIC-03 EAC-3 now lists SCR-21 and its dependency note is replaced |
| F-04 | Major | No story built the daily backup job (`backup.yml`); H6 was due 13 Jan, leaving two days for a backup and the restore drill (NFR-08, G8) | solution-architect, product-owner, scrum-master, orchestrator | Thu 17 Dec re-forecast | **Closed (update 2)**: architecture 1.0.1 section 9.7 designs it (0.5 story, S6) and splits H6 into H6a Wed 6 Jan / H6b Wed 13 Jan / H6c 12 or 13 Jan. PO side done: EPIC-13 now has STORY-13.03 (S6) with six ACs, STORY-13.02 loses the backup job, EAC-1 names the H6c report and RPO evidence, enabler count 8.5 to 9, sprints S6 and S8, `backlog.md` updated. `docs/project-state.md` already shows H6a/b/c. Remaining routine step (not a blocker): scrum-master creates the story at S6 planning and confirms the S6 slot (10 stories, fallback S7) at the 17 Dec re-forecast |
| F-02 | Minor | UX §9 table lacked the IDs | ux-expert | before S2 review | **Closed**: added in UX 0.7 |
| F-03 | Minor | UX had not acknowledged architecture §12 rows 10, 11, 13, 14, 15 | ux-expert | before S2 | **Closed**: UX 0.7 section 9.1. AS-SM-01 (nav items appear as features ship) is consistent with it and accepted |
| F-05 | Minor | PRD wording: PROF-05 fit criterion says "all REQ 3.2 fields" but photo is deferred (A-ARCH-05); AUTH-01 "reach targets in 2 min" can only be measured in S3 (wizard); TGT-07 "targets equal maintenance" is read as "never below maintenance" (A-ARCH-09); LOG-10 and LOG-SRC-04 fit text say S7/S8 but storage starts in S5 (C12) | product-manager | G4 or next PRD edit | Open |
| F-06 | Minor | Glossary lacks mappings: User ID = `username`; My Foods = personal foods = `food.catalog = PERSONAL`; reference food (INDB/IFCT); diary entry = snapshot; Quick-add (+) | business-analyst | next brief edit | Open |
| F-07 | Minor | `coding-standards.md` §10 is stale (D-012). Also D-012 says "no glass/gradient" but UX §7 keeps one subtle glass card style and a decorative gradient (logo, rings); only buttons are solid. Epic EAC-3 follows UX §7 | master (D-012 wording), standards owner (update §10 before S1) | before S1 (Tue 8 Dec) | Open |
| F-08 | Minor | PRD §7 gives v1.1 FR counts per epic, not IDs, and some do not reconcile by ID (e.g. EPIC-03 shows 1 but PROF-02, TGT-03, TGT-04 are all deferred). Total 72 matches | product-manager | v1.1 planning | Open |
| F-09 | Minor | Load: S5 is at 10 stories and C12 adds about +0.5 (S7 about -0.5, S8 about -0.25). S2 has 12 candidate rows because several are 0.5-story FRs: combine (AUTH-06 + AUTH-12; PROF-01 + PROF-03). No sprint may exceed 10 | scrum-master | S5 planning, 17 Dec re-forecast | Open |
| F-10 | Minor | Entries added from S5 cannot be edited or deleted until S7 (LOG-04); only Undo works. Preview data is synthetic, so accepted | scrum-master | n/a | Accepted |
| F-11 | Minor | Consent notice and privacy draft (S2, EPIC-02) vs attribution and privacy pages (S8, EPIC-13) overlap in name | product-owner | n/a | **Resolved**: S2 = draft text, sign-up consent, route; S8 = final page text, processors list, attribution |
| F-12 | Minor | Cross-cutting rule: AUTH-09 export and purge ships in S8 but tables appear from S1 | product-owner | n/a | **Resolved**: EPIC-02 EAC-7 (each story that adds a user-owned table adds export and purge with a test) |
| F-13 | Minor | PROF-01 (S2) has no inputs until PROF-05 (S3) | product-owner | n/a | **Resolved**: S2 delivers function and golden tests, display in S3 (EPIC-03 story 3) |
| F-14 | Minor | Sprint 1 only: duplicate-email sign-up returns a generic failure, but success redirects, so existence of an email can still be inferred until AUTH-03 (S2) makes the response uniform (architecture §8 B1, AS-SM-02). Preview data is synthetic (D-005) and the test banner shows | product-owner (accepted), reviewer-security (note), solution-architect (informed) | closes with STORY-02.03 (S2) | **Accepted**, recorded in NUT-17 AC-6 |
| F-15 | Minor | Architecture section 12 and UX 9.1 do not say that the Water and Sharing tabs of SCR-21 are not rendered in v1.0. PO decision: not rendered (WAT-02 and SHR-03 are v1.1; Diary columns tab already hidden, row 15). UX to add one line to 9.1 | ux-expert | before S3 stories are Ready (Tue 15 Dec) | Open |
| F-16 | Minor | Release plan v0.6 shows S6 at 9.5 stories and no H6a/b/c dates; now S6 = 10 and H6 split (architecture 1.0.1) | product-manager | next release-plan edit (before 17 Dec re-forecast) | Open |
| F-17 | Minor | Sprint 1 DoR: five AC defects fixed by PO in Jira: NUT-17 (11 ACs, AC-8 pointed at a page not yet built, AC-6 and AC-3 untestable), NUT-18 AC-3 (timing), NUT-19 AC-3 (29 Feb rule, assumption AS-PO-02), NUT-13 AC-5 (undefined production env). All nine S1 stories are READY | product-owner | n/a | **Resolved** (update 2) |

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

## 4a. Update 2: Sprint 1 and S6 checks

| Check | Result |
|-------|--------|
| S1 stories trace to an epic and an FR or NFR | PASS: all nine carry epic, FR/NFR and BR lines (enablers cite NFRs) |
| S1 sequencing (Jira links vs sprint plan) | PASS: links match (11 -> 12, 14; 12 -> 13, 17; 14 -> 13, 15, 17; 15 -> 16, 17, 19; 17 -> 18, 19; 18 -> 16, 19; 19 -> 16). One forward reference fixed: NUT-17 AC-8 redirects to `/login` before STORY-02.02 exists (now asserted at HTTP level) |
| S1 NFR allocation | PASS: NFR-03 headers in 01.01 AC-8 (was unowned), NFR-05/06 in 01.04, 01.05, 01.06, NFR-04 and 08 in 01.01 and 01.02 |
| DoR 3 to 10 ACs | PASS after fix (NUT-17 had 11) |
| S1 assumptions | AS-SM-01 acknowledged, AS-SM-02 accepted (F-14), AS-SM-03 accepted, AS-SM-04 accepted (synthetic data, closes in STORY-02.05), AS-SM-05 acknowledged; new AS-PO-02 (29 Feb counts on 1 Mar) |
| Architecture 1.0.1 vs EPIC-13 and EPIC-03 | PASS after edits: H6a/b/c dates, enabler count 9, TGT-07 error code `CALORIES_BELOW_MAINTENANCE`, A-29 confirmed |
| A-30 (UX): advice banner on SCR-21 | **Accepted**: same component, no new story; EPIC-03 EAC-3 lists SCR-21 |
| Remaining open: F-05, F-06, F-07 (coding-standards §10 and D-012 wording; due Tue 8 Dec, stories cite D-012 and UX §7 meanwhile), F-08, F-09, F-15, F-16 | all Minor |

## 5. Issues for other roles
See the Open rows in §2 (ux-expert F-15, product-manager F-05, F-08, F-16, business-analyst F-06, master F-07, scrum-master F-09 and the S6 slot for STORY-13.03). Nothing in other roles' files was edited.

## 6. Sprint 2 wave 1 (update 3, 2026-12-15)

| Field | Value |
|-------|-------|
| Scope | NUT-114, NUT-97, NUT-98, NUT-107 (+ sub-task NUT-108), NUT-115 (21 points). Inputs: PRD 0.9, UX 0.9.4 (sections 4.5 to 4.7), architecture 1.0.13, `sprint-02-plan.md`, conditions C42, C45, C46, C48, C49, C54, C59, C60, C62 |
| Result | **0 Critical.** 2 Major found and fixed in the stories by the PO (G-1, G-2); 1 Major open with an owner (G-3, gates NUT-97 T7 only); Minors open. **All five stories READY**; one DoR exception (NUT-97 AC count) for master at G4 |

### 6.1 Cross-artefact checks for the wave

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Must FRs covered | PASS | AUTH-06 (Must) in NUT-97. No FR, scope or date change in PRD 0.8/0.9, UX 0.9.1 to 0.9.4 or architecture 1.0.10 to 1.0.13, so the v1.0 map (59/59) is unchanged. Enablers NUT-114 and NUT-98 trace to NFRs, not FRs |
| 2 | User-facing FR has a UX screen | PASS with one gap | SCR-04 locked state and SCR-02 form exist. **G-3:** no copy for the SCR-02 sign-up throttle refusal (the ux-spec 4.4 "a few seconds" line is for the disabled library limiter, not our 60-minute throttle) |
| 3 | Architecture coverage | PASS | `auth_attempt` (5.1), throttle (section 8), CI time budget (9.2), C45/C46/C42 (section 8) present; NFR-07 row names the sharding |
| 4 | Terminology | PASS, 1 Minor | EPIC-02 still called OQ-ARCH-13 the limits blocker (it is A-ARCH-13; OQ-ARCH-13 was closed by D-030). **Fixed** in EPIC-02 |
| 5 | UX and architecture agree | 1 Major fixed | **G-1** below. The `registerAction` order is now one sentence across UX 4.7.1, architecture section 8, NUT-97 AC-14 and NUT-98 AC-4: Zod, throttle, preview address check, common-password, lookups, hash. Architecture rule 3 (Better Auth `rateLimit` off) leaves UX 4.4's "library limiter 429" row without a producer once NUT-97 lands (G-4) |
| 6 | Sequencing | PASS, 1 Minor | Jira links: 114 blocks 97 and 107; 97 blocks 98, 02.03, 02.07; 115 blocks 107; 107 blocks 02.07; 98 blocks 02.03. Matches the plan. G-5: the plan table ranks 02.12 (2) before 01.10 (3) while Jira and plan rule 2 run 01.10 first |
| 7 | NFR allocation | PASS | NFR-03 and 04 (NUT-97), NFR-04 and 20 (NUT-98), NFR-05 (NUT-115, NUT-107), NFR-07 (NUT-114), NFR-10 (en.json strings), each with measurable ACs |

### 6.2 Findings

| ID | Sev | Finding | Owner | Needed by | Status |
|----|-----|---------|-------|-----------|--------|
| G-1 | Major | NUT-97 AC-3 (email and User ID share ONE account key) cannot hold with AC-4 and AC-5 ("counted before any account lookup"): the account must be resolved to share a key | product-owner (fixed), solution-architect (confirm) | before NUT-97 T4 | **Fixed in Jira**: one indexed account read without hashing; IP attempt before it, account attempt after it, both before any password verification; unknown identifier keyed on its normalised form. Architect confirmation requested (informational) |
| G-2 | Major | NUT-97 AC-1 promised a "Reset my password" button whose page (STORY-02.04, first cut candidate) may not exist | ux-expert (ruled), product-owner (fixed) | before T7 | **Fixed**: AC-1 is text only (ux-spec 4.7.2); the button and the "Forgot your password?" link are NUT-118 AC-A to AC-C |
| G-3 | Major | SCR-02 refused text for the sign-up throttle (NUT-97 AC-15) is not in the UX spec | ux-expert | before NUT-97 T7 (NUT-128) | Open; working copy in AC-15; does not block Ready |
| G-4 | Minor | UX 4.4 "429 from the library limiter" row is dead once the throttle is ours | ux-expert | with G-3 | Open |
| G-5 | Minor | Plan rank order vs execution order of 02.12 and 01.10 | scrum-master | next plan edit | Open (Jira links govern) |
| G-6 | Minor | Duplicate sub-tasks: NUT-99..106 repeat NUT-131..138 (NUT-98); NUT-109 and NUT-110 repeat NUT-139 and NUT-140 (NUT-107) | scrum-master | before Ready | Open |
| G-7 | Minor | NUT-97 has 20 ACs (DoR allows 3 to 10) | product-owner (exception), master (confirm) | G4 | Exception requested: grouped A, B, C; the split rule is the fallback |
| G-8 | Minor | NUT-115 AC-8 (real iPhone) cannot run at a story gate | product-owner, master | G4 | Ruled: checked at the customer review; the gate passes on AC-1..7, 9, 10 |
| G-9 | Minor | Stories carried no MoSCoW and, for NUT-114 and NUT-107, no NFR ID | product-owner | now | **Fixed** (NUT-97, NUT-98 in the description; NUT-114, NUT-107, NUT-115 by binding comment) |

Owner inputs, not defects: A-ARCH-13 sign-up limits (product-manager, Thu 17 Dec, config only); `RATE_LIMIT_HMAC_SECRET` (NUT-97) and `DEV_PAGES_KEY` (NUT-98) in Preview before the first sync with the code that requires them (Santhosh; the env schema requires both on preview, so the preview does not start without them); C54 (a) on `master` before the first S2 branch (developer, #82).

### 6.3 DoR per story (Y = pass, X to Y = failed, fixed by the PO amendment)

| DoR item | NUT-114 | NUT-97 | NUT-98 | NUT-107 (+108) | NUT-115 |
|----------|---------|--------|--------|----------------|---------|
| Story form | Y | Y | Y | Y | Y |
| FR/NFR and epic trace | X to Y: NFR-07, NFR-18 | Y (AUTH-06, NFR-03, 04) | Y (NFR-04, 20) | X to Y: NFR-05, AUTH-01/10 | Y (DS-01, NFR-05) |
| Value and MoSCoW | X to Y: Must | X to Y: Must | X to Y: Must | X to Y: Must (G8) | X to Y: Must (CR) |
| BR-IDs | n/a | n/a (D-013, D-032) | D-002, D-005 | n/a | n/a |
| 3 to 10 ACs with IDs | Y (5) | **X: 20, exception G-7** | Y (7) | Y (5, +2 added) | Y (10) |
| Given/When/Then, testable | Y | Y | Y | Y | X to Y: criteria measurable; QA writes G/W/T |
| Negative paths | Y (failing shard) | Y | Y | Y | X to Y: disabled and error states added |
| NFRs measurable | Y (12 min band) | Y (AC-17, 19) | Y | Y (axe 0 serious) | Y |
| Dev Context cites sections and files | Y | Y | Y | X to Y: tactic 2 added | Y |
| Data model / API change | none | Y (`auth_attempt`) | Y (no schema) | none | token only |
| Dependencies | Y | Y | Y (97 then 98) | Y (114, 115) | Y |
| No blocking open question | Y | Y (A-ARCH-13, secret; G-3 gates T7 only) | Y (copy final; `DEV_PAGES_KEY` input) | Y | Y |
| UX link, states, a11y | n/a | Y (4.7.2) | Y (4.7.1) | Y | Y |
| Sized and tasks | Y (1, 3) | Y (8, 9) | Y (8, 8) | Y (2) | Y (2, 5) |
| **Verdict** | **READY** | **READY (exception G-7)** | **READY** | **READY** | **READY** |

### 6.4 Carried conditions in the stories

| Condition | Where | Check |
|-----------|-------|-------|
| C49, C48/HS-5 exit | NUT-97 AC-1..AC-20, exit AC-20, PRF-02 `transaction: true`, #74 list-size in Dev Context and T9 | present |
| C45 | NUT-98 AC-1 to AC-3, AC-7 | present |
| C42 purge | NUT-98 AC-5 | present |
| C46 | NUT-98 AC-6, T7, T8 | present |
| C59 | NUT-98 Dev Context (exit), sprint plan | added |
| C60 | NUT-107 and NUT-108 DoD; NUT-107 AC-6, AC-7 | added as ACs |
| C62, D-038 | NUT-115 AC-1..AC-10 (= Q29-AC-1..10 of ux-spec 4.6) | present |
| NUT-114 architect AC1 to AC4 | NUT-114 AC-1 to AC-4 (+ AC-5 per-shard artifact) | match architecture 9.2 |
| C54 (a) | not a story: on `master` before the first S2 branch | open (developer, #82) |

### 6.5 Issues for other roles
solution-architect: confirm the G-1 ruling. ux-expert: G-3, G-4. scrum-master: G-5, G-6; transition the five stories after master G4; NUT-118 now carries AC-A to AC-C and still needs its full AC set and DoR. master: confirm G-7 and G-8.

## 7. Sprint 2 pre-start: C63 to C65 (product-owner, 2026-12-15)

Closes the three product-owner conditions of the Sprint 2 G4 CONDITIONAL GO (D-039). Source of every rule: architecture v1.0.14 (section 5.3 "Database time zone", section 6 "Setting the optional fields", section 8, section 16 "Issues for other roles"), ux-spec 0.9.4 section 4.7.3, D-039. The scrum-master pastes the text below into Jira (NUT-97, NUT-98, the new enabler) and posts the DoR comment. **No new AC IDs; NUT-97 stays at 20 ACs (cap, D-039 (1)).** Text that was not touched stays as it is in Jira. "Replace" means: delete the old sentence, insert the new one.

### 7.1 C63: NUT-97 (STORY-02.05) replacement text

**Header paragraph, "Config values live in ..." line.** Replace with: "Config values live in `src/config/rate-limits.ts`, including `retryAfter` per action (`LOGIN` 900, `SIGNUP` 3600) as named constants. Keys are HMAC-SHA256 with `RATE_LIMIT_HMAC_SECRET`; no raw IP, email or User ID is stored or logged. Table `auth_attempt` (action LOGIN/SIGNUP, key_type ACCOUNT/EMAIL/USERNAME/IP/GLOBAL, key_hash, success, attempted_at)."

**Scope note (add under "Condition lifted ..."):** "The C41 database-time-zone work is **not** in this story. It is the separate 1-point enabler STORY-01.12 (section 7.3, D-039 (4)), which must be on `master` before this story's story gate. This story's `ErrorDetails` refactor (AC-18) stays here."

| AC | Replacement text (the rest of the AC is unchanged) |
|----|----------------------------------------------------|
| AC-1 | Replace "the response is `RATE_LIMITED` with `retryAfter`" with "the response is `RATE_LIMITED` with `retryAfter` 900". The locked-state text, disabled controls, no countdown and focus rule stay. |
| AC-2 | Append: "The answer, including `retryAfter` 900, is identical to AC-1." |
| AC-8 | Replace the last clause with: "and the same answer is returned whichever key tripped (ACCOUNT, IP or the unknown-identifier key), including `retryAfter` 900; the tests assert the exact value for each key." |
| AC-9 | Replace "with `retryAfter` in whole seconds rounded up to the next minute" with "with `retryAfter` 3600, identical whichever key tripped". Delete "rounded up to the next minute" everywhere in this story (also in the Dev Context bullet "Architecture section 8"). |
| AC-10, AC-11 | "refused the same way" now includes `retryAfter` 3600. No text change. |
| AC-12 | Append: "When the GLOBAL key trips, `retryAfter` is still 3600 (the action's window, never the 24 h value; architecture section 8 Response)." |
| AC-13 | Replace with: "Given the client IP, then the first value of `x-forwarded-for` is trimmed and parsed with `node:net` `isIP`; `::ffff:a.b.c.d` counts as IPv4; IPv6 is cut to /64; a value that is not an IP counts as missing. On `preview` a missing IP falls into one shared IP key (fail closed); on `local`/`ci` a missing IP yields no IP key and IP-limit e2e specs send their own header." |
| AC-14 | No change (order is already Zod, throttle, preview address check, common-password, lookups, hash; confirmed by the architect in v1.0.14 section 8). |
| AC-15 | Replace the copy sentences (from "The copy comes from `en.json`" to the end) with: "The copy comes from `en.json` and is final (ux-spec 4.7.3): **\"Too many sign-up attempts for now. We have not created an account. Please wait a while and try again.\"** It is used for every `RATE_LIMITED` result of the register action, whichever key tripped. It names no duration, `retryAfter` is not shown, no countdown. Place: form-level Alert at the top of the form (`role=\"alert\"`, icon plus text, announced once), never a field error or toast; the button is enabled again at once, typed values are kept, focus stays on Create account. Precedence: Zod errors (the under-18 block wins alone) first, then this text, which wins over the preview address message of NUT-98 AC-4. **Library-limiter string removed (G-4):** the old en.json string \"Too many tries in a short time. Wait a few seconds and try again.\" and every test or e2e spec that asserts it are deleted in this story (verify with a search of `src/` and `e2e/`); a 429 that is not one of our results shows the 500 text of ux-spec 4.4, never JSON or a code. The G-3 working copy and the note about T7 waiting on NUT-128 are void." |
| AC-17 | Replace the first sentence with: "Rows older than 24 h are deleted on write by the shared helper through the Prisma query builder with a `Date` cutoff computed from an injectable `now` (no raw SQL, no raw `timestamptz` SQL); `attempted_at` defaults to `now()`. This is correct only because database sessions are UTC (C41, STORY-01.12), which must be on `master` first." The rest (no scheduler, no raw IP/email/User ID, DB test) stays. |
| AC-18 | Replace with: "(a) The `auth_attempt` table (new: not in `prisma/schema.prisma` at e3c4df7) and its enums are added by this story's migration, following coding-standards section 10 SQL (D-018). (b) `RATE_LIMIT_HMAC_SECRET` is in the **base** env schema, required on **every** `APP_ENV`, at least `MIN_AUTH_SECRET_LENGTH` (32) characters, refused when equal to `BETTER_AUTH_SECRET` with a message that names both variables and never a value; `env.test.ts` changes its missing-variable list on purpose; CI creates a throwaway value per job as `ci.yml` and `nfr.yml` do for `BETTER_AUTH_SECRET`; Playwright, `e2e/support/next-server.ts` and Vitest use labelled non-secret constants (as `tests/support/auth-secret.ts`). (c) `src/lib/result.ts` exports `ErrorDetails = { fieldErrors?, reason?, retryAfter?, requestId? }`; `fail(code, message, details?)` and `AppError` take it, copy only keys that are set (no `undefined` keys, existing `toEqual` stays valid), and the about six call sites in `src/actions/auth.ts` and `src/server/email/email-sender.ts` change to `{ fieldErrors: { ... } }`; `reason` may be left out of the type (NUT-119 adds it); `result.test.ts` pins each field. (d) `retryAfter` is a constant per action in `src/config/rate-limits.ts`, a positive whole number, set only with `RATE_LIMITED`, never computed from the tripped key's rows." |
| AC-19, AC-20 | No change. |

**Dev Context replacements (architecture section 16, v1.0.14):**
1. Replace the "Timestamps" bullet with: "Purge and window counts use the query builder with a `Date` cutoff from an injectable `now`. Correct because the C41 migration (STORY-01.12) is on `master` first. No raw SQL."
2. Replace the "Verified in the repo" sentence about `ResultError` having no `retryAfter` with: "`ResultError` already declares `retryAfter?` and `requestId?`; what is missing is a way to set them: AC-18 (c)." Replace the `RATE_LIMIT_HMAC_SECRET` clause "required on `preview` and `ci`, minimum length like `BETTER_AUTH_SECRET`" with "AC-18 (b)".
3. Delete "section 8 'Sign-up throttle' (v1.0.9)" wording about rounding up to the next minute; cite v1.0.14 ("retryAfter fixed per action").
4. Dependencies line: add "STORY-01.12 (C41 enabler) on `master` before the story gate; A-ARCH-13 is decided (v1.0.14), values are config, no product-manager confirmation is needed for Ready (replaces the Thu 17 Dec confirmation wording)". Open items line: remove the SCR-02 copy item (G-3 closed by ux-spec 0.9.4 4.7.3).
5. Tasks: T1 stays `auth_attempt` migration only (AC-18 (a)); the time-zone migration is not a NUT-97 task. T3 adds `retryAfter` constants (AC-1, AC-9, AC-18 (d)); T2 adds the env-schema, `.env.example` and CI wiring of AC-18 (b); T3 also carries the `ErrorDetails` refactor and call-site updates (AC-18 (c)); T7 deletes the library-limiter string and its tests (AC-15). T7 no longer waits for NUT-128. T6 asserts the exact `retryAfter` for every key.
6. Add the C41 ordering rule: NUT-97 may start; T6 (integration tests) starts only when STORY-01.12 is Ready; the story gate needs it on `master` (C64).

**Closed by this text:** G-3, G-4 (UX 0.9.4), the Dev Context gaps of architecture section 16 (items 2 to 7 of its NUT-97 list; item 1 moves to STORY-01.12).

### 7.2 C65: NUT-98 (STORY-02.11) replacement text

| Where | Replacement text |
|-------|------------------|
| Dev Context "Sources" line | Replace "architecture v1.0.13 ... unchanged since v1.0.10 for this story" with "architecture v1.0.14 (section 5.3 'Database time zone' point 5 and section 8 'Sign-up throttle' order changed for this story; C45 and C46 unchanged)". |
| AC-5 (C42 purge) | Replace the first sentence with: "Given a send on the preview, when `OutboxStore.add` (`src/server/services/email.ts`) inserts a row, then it calls `deleteOutboxOlderThan(7)` afterwards, and `deleteOutboxOlderThan` in `src/server/repositories/email-outbox.ts` is rewritten with the query builder: `emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })`, returning `count`, with the existing `days` and `now` validation kept and no raw SQL." Rest of AC-5 (failure logged, never fails the send; README and `.env.example` SEC-05 line; `proxy.ts` option withdrawn) unchanged. |
| AC-7 (tests), **DEF-015 contract change (recorded)** | Add: "In `tests/integration/email-outbox.test.ts` the three-zone DEF-015 case (`America/Los_Angeles`, `Asia/Kolkata`, UTC) is **replaced**, not deleted, by the same boundary rows under the enforced default: a row exactly at the cutoff is kept and a row 1 ms older is deleted. The root cause (a non-UTC session) is guarded by the C41 invariant test `tests/integration/database-timezone.test.ts` in STORY-01.12, so the contract of the DEF-015 test changes from 'correct in every zone' to 'correct because sessions are UTC'. QA records this change in the NUT-98 test design and test report; it is not a weakened assertion." |
| D-025 (2) (d) | Add to Dev Context: "The D-025 (2) exception (d) (the outbox retention raw `DELETE`) **lapses when this story merges** (architecture section 5.3 point 5). No raw `timestamptz` SQL remains in `src/`." |
| C44 allow-list | Add to Dev Context: "After this story merges, the C44 raw-SQL call-site allow-list is exactly `src/server/health.ts` and `prisma/seed/preview.ts`. In the same PR remove `src/server/repositories/email-outbox.ts` from it, if the C44 guard is already on `master`; if it is not, the guard is written with these two files only." The standards text change (delete clause (d), add the query-builder and UTC sentence) is Santhosh's, requested by the orchestrator (architecture section 16). |
| Register order (AC-4 order bullet) | Already reads Zod, throttle, preview address check, common-password, lookups, hash; add: "Confirmed by the architect (v1.0.14 section 8). The attempt row holds only HMACs, so a refused preview address is still 'not saved' (D-030)." |
| Sequencing | T4 (NUT-134, purge rewrite) starts only after STORY-01.12 and NUT-97 are on `master` (the query-builder `lt` filter is only right under UTC sessions). Dependencies line: "Blocked by NUT-97 (same `registerAction`), STORY-01.12 (C41, for T4) and NUT-114." T1 to T3 and T5 to T8 are not held by STORY-01.12. |

No AC IDs added; 7 ACs. Points stay 8 (the rewrite replaces a raw statement and a test case, no net growth).

### 7.3 C64: new enabler story STORY-01.12

| Field | Value |
|-------|-------|
| Title | **STORY-01.12 Database sessions are UTC, enforced (C41, enabler)** |
| Epic | EPIC-01 Foundation and design system (database migrations are in its goal) |
| Points | 1 |
| Sprint, lane | Sprint 2, lane A, rank before NUT-97's T6 (order: after #95 is merged in, in parallel with NUT-97 T1 to T5) |
| MoSCoW, trace | Must (enabler). NFR-04 (data integrity of time-based retention and throttle windows), NFR-20; C41, QLT-R2-03, DEF-015, GitHub #61; D-025 (2), D-039 (4); architecture section 5.3 "Database time zone". No FR |
| Splitting pattern | Enabler split out of NUT-97 (D-039 (4)), by data variation: one migration plus its test and guard; isolates the A-ARCH-14 failure mode (Neon owner rights) from the throttle story |
| Labels | `ai-delivery`, `aiid-STORY-01.12`, `sprint-02`, `agent-product-owner` |

**Story:** As the delivery lead, I want every database session to start in UTC on every environment, enforced by a migration and a test, so that every query-builder `timestamptz` window, expiry and purge compares the instant it means to, and a wrong server or restore zone cannot silently shift data.

**Acceptance criteria**

* **AC-1 Migration.** Given a migrated database, when `prisma migrate deploy` has run, then `prisma/migrations/<timestamp>_database_timezone_utc/migration.sql` holds only the statement `DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;`, follows coding-standards section 10 SQL (D-018), and `prisma migrate diff --exit-code` shows no drift. A role that does not own the database makes `migrate deploy` fail, so the preview build fails closed and the previous deployment keeps running (A-ARCH-14); the fallback (Santhosh runs the statement once as owner, the developer runs `prisma migrate resolve --applied`) is written in the story's Dev Record.
* **AC-2 `database-timezone` integration test.** Given a database migrated by `createMigratedDatabase`, when `tests/integration/database-timezone.test.ts` runs, then `SHOW TIME ZONE` through `getDb()` returns exactly `UTC`, the same through a second direct connection, and `pg_db_role_setting` for `current_database()` holds `timezone=UTC` (so a server that is merely UTC by default does not pass by accident).
* **AC-3 Round trip and boundary.** Given the same test, when a `Date` is written through the query builder into a `timestamptz` column, then it reads back as the same instant (`to_char(col AT TIME ZONE 'UTC', ...)` equals the ISO text), and a query-builder `lt` filter on that column keeps the exact boundary row (equal kept, 1 ms older deleted).
* **AC-4 Session-zone guard.** Given `tests/config/` (next to the C44 raw-SQL guard), when the guard runs, then it fails if any file in `src/`, `prisma/` or `scripts/` contains `SET TIME ZONE`, `SET timezone`, `set_config('timezone'`, or a `TimeZone` or `options=` connection parameter; tests may still open a zoned session on purpose (the guard's own failing example is proved by a fixture string, not by editing source).
* **AC-5 Local and CI.** Given the CI and local Docker databases, when the full suite runs, then AC-2 and AC-3 pass on both, and no existing test changes behaviour (DEF-015's three-zone case in `email-outbox.test.ts` is left alone until NUT-98 replaces it, section 7.2).

**Dev Context (quote, do not re-derive):** architecture v1.0.14 section 5.3 "Database time zone" points 1 to 4 and section 16 NUT-97 item 1 (which named this scope under NUT-97 T1; D-039 (4) moves it here). Neon's pooler cannot take a connection-string option and `ALTER ROLE` differs per environment, so both are rejected. Files: new migration, `tests/integration/database-timezone.test.ts`, one guard file in `tests/config/`. No `src/` change. The C54 (a) rule applies (merge `origin/master` containing #95 before the PR merges).

**Out of scope, noted for STORY-13.03 (S6 backup enabler):** `restore.sh` sets the database time zone before `pg_restore`, and `verify.sh` fails unless `SHOW TIME ZONE` = `UTC` (architecture section 16, product-owner item). The scrum-master adds these two ACs to the STORY-13.03 notes.

**Tasks:** T1 migration (AC-1); T2 integration test (AC-2, AC-3, AC-5); T3 guard and fixture (AC-4).

**Dependencies:** needs #95 (C54 (a)) merged for its PR; no story dependency otherwise. Blocks: NUT-97 story gate, NUT-98 T4, STORY-02.03 (NUT-117). Risk: A-ARCH-14 (owner rights on Neon; C67 note for Santhosh).

**DoR (product-owner, self-validated 2026-12-15):** story form Y; epic and NFR trace Y; value and MoSCoW Y; 5 ACs with IDs (3 to 10) Y; Given/When/Then and testable Y; negative path (non-owner role fails closed, guard failure) Y; NFR measurable (exact `UTC`, exact boundary) Y; Dev Context cites sections and files Y; data model change: migration only, no table Y; dependencies Y; no blocking open question Y (A-ARCH-14 has a written fallback); UX n/a (no user-facing change); sized (1) and tasked (3 tasks) Y. **Verdict: READY**, subject to the scrum-master creating the Jira story, linking "blocks" NUT-97 (gate), NUT-98 and NUT-117, and adding it to Jira Sprint 2 (id 71). Sprint capacity moves from 41 to 42 points (C68).

### 7.4 Issues for other roles
- **scrum-master:** paste 7.1 to 7.3 into Jira; create STORY-01.12; C68; update `sprint-02-plan.md` (42 points) and the board.
- **solution-architect:** architecture section 16 still says the C41 migration "lands in NUT-97" and the v1.0.14 version line says "It lands in NUT-97 (STORY-02.05)". D-039 (4) overrules this: the migration, test and guard land in STORY-01.12. Please correct the wording in the next edit (Minor, not blocking: D-039 is the later ruling).
- **qa-engineer:** NUT-98 test design records the DEF-015 contract change (7.2); NUT-97 test design asserts the exact `retryAfter` per key (900 login, 3600 sign-up for all four keys including GLOBAL).
- **master:** nothing new; G-7 stays within D-039 (1) (20 ACs, no new IDs).

## 8. NUT-97 rulings (QA-OQ-1, OQ-ARCH-15) (product-owner, 2026-12-15)

Answers the product questions in the QA test design of NUT-97 (`qa/NUT-97-test-design`, `docs/07-qa/NUT-97-test-cases.md` v0.1, section 2). **No new AC IDs; NUT-97 stays at 20 ACs (D-039 (1)).** Each ruling is a clarification of the AC text named in it. The scrum-master transcribes 8.1 and 8.2 into the NUT-97 description and posts the DoR note; QA-OQ-2, QA-OQ-3 and QA-OQ-4 belong to the architect and developer and are not decided here (8.3).

### 8.1 QA-OQ-1: what counts toward each limit (clarifies AC-1, AC-2, AC-5, AC-6, AC-8)

**Ruling: QA's assumption A-1 is adopted. Failures only, no reset, on every key.**

| # | Rule | Reason |
|---|------|--------|
| 1 | **Counted rows.** For a given action, key type and key hash, the rows counted are those inside the window whose `success` is **not true**: earlier failures, refused attempts, rows still unresolved from requests in flight, and the attempt being decided (the row just inserted). A row with `success = true` is never counted. | AUTH-06 is "5 failures". Unresolved rows are counted so that parallel requests over-count and never under-count (insert-then-count, architecture section 8). |
| 2 | **The limit.** An attempt is refused when that count is **greater than 5** for the `ACCOUNT` key or for the `IP` key (login), so the 6th failure-class attempt in the window is refused and the 5th is still verified. `F` = failure, `S` = success: `F F F F` then a correct password succeeds; `F F F F F` then a correct password is refused; `F F F F S F` verifies the 6th attempt. | AC-1, AC-2, AC-6 |
| 3 | **A success never resets, removes or discounts anything**, on the `ACCOUNT` key and on the `IP` key. Ten correct log-ins in a row never lock anyone. | A reset on the `IP` key would let a person with one account of their own interleave a success between guesses and try other people's accounts without limit. A reset on the `ACCOUNT` key is not needed (only the account holder can succeed) and would add a rule that AUTH-06 does not ask for. The window is the only thing that ends a lock. |
| 4 | **A refused attempt stays a non-success row.** Its row is written as AC-5 requires and counts in later decisions. A correct password sent while locked is refused and is not a success. | Sliding-window behaviour of the design (QA AC6-07). Hammering keeps a lock alive; this is accepted for NUT-97 and is the effect OQ-ARCH-15 (8.4) addresses. |
| 5 | **Sign-up.** AC-9 to AC-12 are unchanged: they count as written there, and only the `GLOBAL` key counts successful sign-ups (AC-12). The exact race-safe mechanism for `GLOBAL` is QA-OQ-2 (architect). | Out of scope for this ruling. |

**Defect classes for QA (confirming the two traps):** counting successes toward the limit (every attempt row counted, so ten correct log-ins lock a person) = **Sev-2**. Any reset or removal on the `IP` key after a success = **Sev-2 (security)**. A reset of the `ACCOUNT` key only = **Sev-3**, a behaviour outside the ACs, raised to the product-owner. Tests AC1-02 and AC6-03 assert rules 1 to 3; AC6-07 stays record-only for hammering (rule 4).

### 8.2 Product questions in QA-OQ-6 to QA-OQ-9

| QA question | Ruling (product view) |
|-------------|----------------------|
| **QA-OQ-6** exactly 900 s (3600 s) old | **A row exactly one window old is outside the window.** A row counts only while its age is strictly less than the window (900 s login, 3600 s sign-up). Reason: `retryAfter` promises a wait of that many seconds; someone who waits exactly that long must be able to try again. 899 s inside, 901 s outside, exactly 900 s (3600 s) outside. A mismatch at the exact second is a **Sev-4** note, not a blocker. Developer: record the comparison operator in the Dev Record. |
| **QA-OQ-7** refused before the throttle | **Agreed with QA: not counted and not hashed.** Empty fields, over-length identifier or password and whitespace-only input are refused at the Zod step, which AC-14 puts before the throttle, so they write no row and make no Argon2id call. The key derivation never receives a string longer than `IDENTIFIER_MAX_LENGTH`. The #74 list-size decision stays in the Dev Record. |
| **QA-OQ-8** "429 semantics", `Retry-After` | **Typed code and result only.** `RATE_LIMITED` maps to 429 in `src/lib/errors.ts` and `retryAfter` is a field of the result. **No HTTP `Retry-After` header is delivered or tested in NUT-97**, because Server Actions cannot set one. The wording "result and header" in ux-spec 4.7.3 is not a requirement of this story (ux-expert to correct, Minor, section 8.5). If a later story adds a route handler that can set the header, it gets its own AC. |
| **QA-OQ-9** `retryAfter` only with `RATE_LIMITED` | **Not a product question, passed to the developer and architect.** Product need: no other result carries `retryAfter` (AC-18 (d)). Enforcing it by type or by convention plus a test over every result is their call; QA's AC18-18 test stands either way. |
| QA-OQ-2 (`GLOBAL` race), QA-OQ-4 (store failure) | Architect. Product view for the record: a store failure must not turn the throttle off silently, so fail closed with the generic `INTERNAL` result is acceptable to product. The architect rules. |
| QA-OQ-3 (HMAC input), QA-OQ-5 (User ID field when locked) | Developer Dev Record and ux-expert; no product impact. Product accepts QA's proposed handling (property tests; record the field state). |

### 8.3 AC text clarifications for NUT-97 (no new IDs)

- **AC-6** append: "A request counts toward a limit only if its row's `success` is not true; a successful log-in never counts and never resets or removes any row, on the account key or the IP key (consistency-report 8.1). A row exactly one window old is outside the window."
- **AC-1** append: "The limit is exceeded when the count, including the attempt being decided, is greater than 5; the 5th failure is still verified."
- **AC-9** append the same boundary rule: "A sign-up row exactly 3600 s old is outside the window."
- **AC-18 (d)** append: "No HTTP `Retry-After` header is set by this story; `RATE_LIMITED` maps to 429 in `errors.ts` only."
- Dev Context: add "Pre-throttle refusals (Zod) write no row (AC-14)."

### 8.4 OQ-ARCH-15 (lockout denial of service): decided

**Decision: adopt the architect's recommendation. An `IP` key that is already over its limit is refused before the account read, so a locked IP adds no further `ACCOUNT` rows. Target story: STORY-02.04 "Forgot and reset password" (NUT-118, Sprint 2 lane B). NUT-97 ships as written; no AC is added to it.**

Rules for the STORY-02.04 text (the scrum-master turns them into ACs and re-sizes; ACs in that story are not under the NUT-97 cap):
1. Login order becomes: Zod, record and count the `IP` attempt, **if the IP is over the limit refuse at once** (`RATE_LIMITED`, `retryAfter` 900, same answer and same text as today), otherwise read the account, record and count the `ACCOUNT` attempt, decide. The refused attempt still writes its `IP` row (so hammering keeps the IP locked) but writes **no** `ACCOUNT` row and makes no account read and no Argon2id call.
2. It reveals nothing about whether an account exists, because no account has been read when the IP is refused (architecture section 8, OQ-ARCH-15 text).
3. The shared helper applies the same order to the reset-request action, so the new flow does not start with the weakness.
4. The NUT-97 tests that pin the old order (QA AC5-06 and the AC-4/AC-8 timing-class tests for an IP trip) are rewritten in the same story. Their change is the expected result of this decision, not a regression. The answers stay identical across keys; only the internal path of an IP trip changes.

**Why STORY-02.04:** it is the story that reuses the helper and adds the "Reset my password" path next to the locked state, so the lockout and its recovery are decided together; it comes after NUT-97 in the sprint order; it is not blocked by NUT-97's 20-AC cap. A follow-up story would delay the fix and leave the reset flow exposed. **Cost note for the scrum-master:** the change is small (one early return and test updates), but 02.04 is 3 points, so re-size it (expected +1) before it is marked Ready.

**Security view (updated C71, 2026-12-15).** reviewer-security's NUT-118 design review (`docs/06-reviews/NUT-118-design/security.md`, 5181c46) confirmed rules 1 to 4 with conditions, which architecture v1.0.16 (c0282d4) and D-040 apply. They replace the earlier text of this section (a residual of "5 or more IPs, reviewed before any public launch" was wrong and is withdrawn).

**Rule 5: `RESET_REQUEST` counting (SEC-03, architecture section 8 "Reset-request throttle").** For the reset-request action (rule 3), the order is Zod, `IP` row recorded and counted, refuse if over (no `EMAIL` row, no read, no mail), `EMAIL` row recorded and counted, refuse if over, and only then the `app_user` read and the mail. The `EMAIL` key is the HMAC of the submitted email, trimmed and lower-cased, never an account id. Every request that passed Zod counts on each key it reaches, whether or not the email exists or the mail was sent: the count is every row of the action and key in the sliding 60-minute window, **`success` is not read** (unlike `LOGIN`, which counts `success` not true only, 8.1 rule 1). Limit 5 per key, refused when the count is greater than 5; the refusal is the identical `RATE_LIMITED` with `retryAfter` 3600 whichever key tripped, and an accepted request answers the same for a known and an unknown email. A row exactly 3600 s old is outside the window (8.2).

**Residual risk (binding wording, D-040 (1), RISK-022; architecture v1.0.16):**
- **Until NUT-118 AC-D is on `master`** (from the merge of NUT-97): every attempt writes its `ACCOUNT` row, so one IP can keep the login of **any number** of known accounts locked for as long as it keeps sending.
- **After AC-D:** one IP can lock at most **one** account per window, but it can keep that one known account's **login (5 per 15 min) and its reset request (5 per hour, `RESET_REQUEST`) locked indefinitely**. The victim's own refused attempts extend the lock (8.1 rule 4). **k IPs or IPv6 /64 ranges lock k accounts**; one /56 or /48 makes k cheap.
- Related, pre-existing (SEC-08): with 2 IPs, alternating attempts can show that a User ID and an email belong to one account, at the cost of locking it.
- The effect is availability only: no read, no takeover, no existence oracle (SEC-07). A lock ends only when the window slides after the attack stops.
- **Accepted for v1.0 only while every deployment that runs login or reset request is reachable only through Vercel Authentication** (Standard Protection, no bypass, Shareable Link or Exception; D-031; today the preview only, production has no deployment, HS-4). **HS-6** is the hard stop: before any such deployment becomes reachable without Vercel Authentication (production or custom domain, Shareable Link, Exception, scope change, protection off), reviewer-security re-reviews this residual and master re-rules. "Public launch" is not the trigger. **HS-6 does not lift with C48.**

**C72 (b), open decision (owner product-owner):** whether the account+IP pair-key design (architecture section 16 `ACCOUNT_IP` option) enters v1.0 is decided **before the Sprint 3 plan is Ready**; any date effect goes to Santhosh. No decision is needed now. C72 (c): if NUT-118 is cut, AC-D becomes a 1-point enabler and is never dropped.

### 8.5 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master | Transcribe 8.3 into NUT-97; post the DoR note; put 8.4 into STORY-02.04 (NUT-118), re-size it, and add "reviewer-security confirmation of OQ-ARCH-15 rules" to its DoR. | Major (before 02.04 Ready) |
| solution-architect | Close OQ-ARCH-15 in section 16 with "decided: STORY-02.04, rules in consistency-report 8.4" and change "the architecture default is NUT-97 as written" to the decided order for 02.04. Rule QA-OQ-2 and QA-OQ-4. Confirm 8.1 rule 1 counts unresolved in-flight rows. | Major |
| reviewer-security | Confirm the OQ-ARCH-15 rules (8.4) when 02.04 is refined. | Major (gate for 02.04 Ready) |
| ux-expert | ux-spec 4.7.3 "result and header": no `Retry-After` header is delivered; reword. | Minor |
| qa-engineer | Update QA-OQ-1, 6, 7, 8 to "answered by consistency-report 8"; Sev-2/Sev-2/Sev-3 classes as in 8.1; exact-boundary expectation = outside; keep section 9 (OQ-ARCH-15) out of NUT-97 tests, with AC5-06 flagged to flip in 02.04. | Minor |
| master | Add the OQ-ARCH-15 residual risk and the decision to the registers. | Minor |

### 8.6 NUT-149 (STORY-01.12) rulings: QA OQ-1, OQ-2 (product side), OQ-4 (product-owner, 2026-12-15)

Source: `docs/07-qa/NUT-149-test-cases.md` section 11 (branch `qa/NUT-149-test-design`). Jira NUT-149 AC-4 and AC-5 are clarified in place (see "Jira edit").

1. **OQ-1 (comment lines): allowed.** "Holds only the statement" (AC-1) means no other SQL: no second statement, no `SET LOCAL`, no `ALTER ROLE`. `--` comment lines are not statements. After removing `--` lines and normalising whitespace, the file must equal the expected `DO` block exactly. A short comment saying why (A-ARCH-14: owner rights, the fallback in the Dev Record) is welcome (coding-standards: comments explain why). A migration with no comments also passes; the developer's assumption is allowed, not required. LF only, final newline.
2. **OQ-2 (guard coverage): yes, extend AC-4.** The product intent of AC-4 is "nothing in `src/`, `prisma/` or `scripts/` can change the session zone away from the database default". The guard therefore also fails on `SET LOCAL` / `SET SESSION` forms of `TIME ZONE` and `timezone`, `RESET TIME ZONE`, `RESET timezone`, and the environment forms `PGTZ` and `PGOPTIONS` (and `-c TimeZone` in an `options` value). Tests stay exempt. The migration itself contains `SET timezone`, so the guard needs an allow-list for exactly that file; whether the allow-list compares path only or also content (QA OQ-3) is a technical form left to solution-architect, with my preference for content (an edit of the allowed migration must not carry a second zone statement). A miss on a pattern outside the five named in the original AC-4 is a Sev-4 observation, not a failed AC; the listed patterns are AC-4 itself.
3. **OQ-4 (nut-19 AC9-04): confirmed with one condition.** AC9-04 asserts `_profile` is the newest migration (`migrations.at(-1)`), which is red by construction after any later migration. Finding `_profile` by name, with the same assertions, is a necessary adaptation, not a behaviour change, and is compatible with AC-5. Condition: no assertion is dropped or loosened (QA verifies the same four assertions). Ownership: whichever of NUT-97 and NUT-149 merges second resolves the conflict, keeping the by-name form; if NUT-97 merges first its version stands and NUT-149 drops its edit. Neither PR may merge with a red AC9-04. Merge order is the orchestrator's call; no product preference.
4. **Migration timestamp (QA OQ-6):** unique 14 digits, different from NUT-97's `20261215180000_auth_attempt`; either order deploys. No product rule beyond AC1-01.

**Jira edit (NUT-149):** AC-4 gains the extra patterns and the migration allow-list; AC-5 gains "except the by-name adaptation of nut-19 AC9-04 (same assertions)". AC-1 unchanged (comments allowed per 1).

| Owner | Issue | Severity |
|-------|-------|----------|
| solution-architect | Fix the technical form of the AC-4 guard regexes and the allow-list (path plus content, QA OQ-3). | Minor |
| developer | Implement per 1 to 4; keep AC9-04 assertions intact. | Minor |
| qa-engineer | Mark OQ-1, OQ-2, OQ-4 answered by 8.6; verify AC9-04 not weakened. | Minor |

## 8.7 NUT-116 (STORY-01.08) DoR and split (product-owner, 2026-12-15)

Sources: Jira NUT-116 (full write-up), ux-spec 0.9.7 section 4.8.1 (61070e5, Jira 15274), architecture v1.0.17 section 8, sprint-02-plan "Wave 2 readiness".

### 8.7.1 DoR result

| DoR item | Original NUT-116 (10 ACs) | After the split and PO amendments |
|----------|---------------------------|-----------------------------------|
| Story form, FR/NFR and epic trace, MoSCoW | Y (NFR-13, 04, 03; EPIC-01; Must) | Y (both parts) |
| BR-IDs | n/a (D-033 (1), D-005) | n/a |
| 3 to 10 ACs with IDs, Given/When/Then, testable | Y at the limit (10); AC-10 bundled two unrelated checks | Y: 01.08a 6 ACs, 01.08b 5 ACs (AC-10 split into AC-10 and AC-11) |
| Negative paths | Y (client-supplied ID, `SENTRY_*` refusals, closed gates) | Y |
| NFRs measurable | Y (axe, 44 px, first-load JS figure) | Y |
| Dev Context cites sections and files | Y | Y |
| Dependencies identified and unblocked | X: NUT-97 missing (AC-1 `ErrorDetails.requestId`, AC-2 `key_type`, AC-3 four event names); the Jira links for NUT-19 and NUT-97 did not exist | Y: links created (NUT-19 and NUT-97 block NUT-116; NUT-116 and NUT-98 block 01.08b). Gates are start or merge gates owned and scheduled, as for NUT-98 after NUT-97: **NUT-97 merged before T1; #101 (C73) merged before T6 (the `@sentry/*` pin)** |
| No blocking open question | Y: both UX questions answered (4.8.1); A-01 is non-blocking, architect confirms in the PR | Y |
| UX link, states, accessibility | X: AC-8 lacked the UX rulings | Y: AC-8 (01.08b) now carries reload button, no request ID in the DOM, one source for strings, dark mode statement; AC-1 (01.08a) carries "request ID never shown" |
| Sized and tasks | X: 10 ACs, 13 tasks, 5 points, no headroom | Y: 01.08a 8 tasks, 01.08b 6 tasks; scrum-master sets points and creates sub-tasks |
| **Verdict** | not Ready | **01.08a (NUT-116): READY. 01.08b (NUT-153): READY.** Start order: 01.08a first |

### 8.7.2 Split decision (pattern: dependency order, with a pre-agreed cut line)

Split yes: ten ACs over thirteen tasks with no sprint headroom cannot be cut cleanly inside one story. Result:
* **STORY-01.08a = NUT-116:** AC-1 to AC-6 (request ID, redacting logger, auth event names C53, Sentry contract C54 (b) and (c), env S6). Must for the sprint.
* **STORY-01.08b = NUT-153** (labels `ai-delivery`, `aiid-STORY-01.08b`, `sprint-02`; searched first, none existed; parent NUT-2): AC-7 `/dev/fail`, AC-8 `global-error`, AC-9 closed pages (C36, C40), AC-10 boot-check warning (C21), AC-11 WebKit banner checks (C52). AC IDs are kept so existing references hold ("no production `APP_ENV` before C40 = AC-9").
* **Cut line (amends sprint-02-plan cut-order item 3):** the original "AC-7 and AC-8 move to Sprint 3" stands, but AC-9, AC-10 and AC-11 stay in Sprint 2 (C36 and C40 were already "stay"; C21 and C52 are small debt). Build order inside 01.08b: AC-9, AC-10, AC-11, then AC-7, AC-8. If the midpoint (Mon 21 Dec) shows a slip, AC-7 and AC-8 become STORY-01.08c in Sprint 3, logged by the product-owner (D-021). Rank: 01.08b directly after 01.08a. Note: AC-7 needs AC-9's behaviour for the closed gate and 01.08a for Sentry, hence the order.
* **Points:** the scrum-master sets them; the sum of the two parts should stay within the original 5. Jira sub-tasks for both stories are the scrum-master's.
* One mechanical overlap: 01.08a puts the S6 boot check in `register()` as it stands; 01.08b (AC-10) later moves the boot check into `src/instrumentation-node.ts`.

### 8.7.3 NUT-117 (STORY-02.03) assumption A-02: confirmed

No diary-writing action exists in Sprint 2, so 02.03 AC-7 delivers only `requireVerifiedUser` with unit and integration tests and a documentation line. **New condition C75:** the first story that adds a diary-writing action carries an AC that it calls `requireVerifiedUser` plus the end-to-end `EMAIL_UNVERIFIED` test. NUT-117 remains Draft until the architect rules OQ-1, OQ-2 and Q30 and NUT-149, NUT-97, NUT-98 are merged; its AC-8 drops "Open my email app" (ux-spec 4.8.2).

### 8.7.4 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master | Transition NUT-116 and NUT-153 to Ready for Dev; set points; create sub-tasks (T numbers in each description); rank NUT-153 after NUT-116; update sprint-02-plan row 5 and the cut order (8.7.2); copy C75 into the first diary-writing story | Major |
| solution-architect | Confirm A-01 (request ID format) in the 01.08a PR; confirm if AC-9 needs a `src/proxy.ts` rewrite; OQ-1, OQ-2, Q30 for NUT-117 | Minor (A-01); Major (NUT-117 rulings) |
| developer | #101 (C73) on `master` before 01.08a T6; NUT-97 merged before 01.08a T1 | Major (gate) |
| master | Add C75 to the conditions register | Minor |

## 8.8 NUT-115 (STORY-01.10): QA OQ-1 and the landscape ruling (product-owner, 2026-12-15)

1. **AC-10 two-half reading (QA OQ-1): confirmed.** Half A at NUT-115's own head (no touch to `aria-required`, the line or R-1; R-1 tests green; no cross-asserting) is PASS or FAIL on its own. Half B (`aria-required="true"`, the line present, not live) is "pending combined run" until NUT-107/108 land. Same for the "All fields are required." check in AC-5 (AC5-04). Jira text edited minimally, IDs unchanged.
2. **Landscape (QA OQ-2; ux-spec 0.9.8 section 4.6.1): AC-11 and AC-12 added, AC-8 gains a landscape pass criterion.** `--fs-input` is also 16 px under `(pointer: coarse) and (max-height: 500px)`; tablets and desktops stay 14 px. **Assumption A-PO-115:** this widens Santhosh's Q29 Option A by one condition, so it is an ASSUMPTION until he confirms (at the Sprint 2 review or sooner). Fallback: drop AC-11 and AC-12, landscape stays 14 px, AC-8 portrait only, zoom in landscape accepted as a known limit. Points stay 2 (one media condition, two test rows); scrum-master may re-size.
3. NUT-107: UX found no axe conflict; R-1 stands (no AC change).

| Owner | Issue | Severity |
|-------|-------|----------|
| master | Record A-PO-115 in the decision log and conditions register (rule 6; the product-owner cannot write there) | Minor |
| product-manager / delivery lead | Santhosh to confirm or decline the landscape condition | Minor |
| qa-engineer | Mark OQ-1 and OQ-2 answered by 8.8; add AC-11 and AC-12 cases; landscape step becomes a pass criterion in section 8 | Minor |
| solution-architect | None | n/a |

## 8.9 NUT-117 (STORY-02.03) after architecture v1.0.18 and ux-spec 0.9.9 (product-owner, 2026-12-15)

1. **ACs reworded in Jira (NUT-117):** AC-1 (no session cookie because `autoSignIn: false`; one constant `Result`; hash on both paths), AC-2 ("issuing and using a link writes no `auth_verification` row"; `storeIdentifier: "hashed"` still set; fake timers; `after()`), AC-3 (token in the URL fragment, `verifyEmailAction` without headers, "Checking your link..." state, "Go to my diary" or "Log in"), AC-6 (no "one live link": earlier links still verify the same address; no text says only the newest works), AC-7 (a real unverified sign-in replaces the fixture, EAC-1 is a live state), AC-8 (ux-spec 4.8.2 controls), new **AC-10** (unverified banner and disabled Add food on the Diary, EAC-1 live state). 10 ACs.
2. **Q30 step: split out as STORY-02.03b (NUT-171, parent NUT-3, labels `ai-delivery`, `aiid-STORY-02.03b`, `sprint-03`; searched first, none existed).** Pattern: workflow step. Reasons: an action, a form step and their tests (login path reuse, two throttles, taken-address equality) would push 02.03 well past 5 points in the sprint's critical lane; it is not needed for the sprint goal (workaround: register again with another User ID); it can ship alone once 02.03a has merged. Until it ships, "Wrong email? Change it" is not rendered (ux-spec 4.8.2). NUT-117 blocks NUT-171 (link created). **Proposed for Sprint 3; the sprint choice goes to the C8 re-forecast on Thu 17 Dec.**
3. **(b) purge never-verified accounts: not added to Sprint 2.** The change-email step removes the squat motive for honest users, a purge needs a retention number and an export/purge test (EAC-7), and no Sprint 2 story needs it. **Backlog candidate C76** (EPIC-02, data-rights wave): "unverified accounts are deleted after N days with their profile rows". Owner product-manager (N and the privacy page line), then a story. Not created in Jira until N is decided (no silent drop, D-021).
4. **Re-size (scrum-master sets the points).** PO view: 02.03a stays near 5 only if the Diary banner reuses existing shell components; it gained the fragment client page, the Checking state and the banner. 02.03b is small (about 2). **Schedule risk for C8 (Thu 17 Dec):** with 02.03b in Sprint 3 the sprint total is unchanged except the banner growth (0 to 1 point); with 02.03b in Sprint 2 the sprint is over the proven 43.
5. **DoR for NUT-117 (after UX 0.9.9):** all items Y except **UX states for AC-10**: ux-spec has only "Warning banner; Add food disabled with hint 'Confirm your email first'" (SCR-09, SCR-28); no banner copy, role, focus or resend text. **Verdict: NOT READY on that one item (owner ux-expert).** Fallback decided now: if it is not ruled by Thu 17 Dec, AC-10 splits out as STORY-02.03c and 02.03a is validated without it (EAC-1 stays guarded by AC-7). Start gates (NUT-149, NUT-97, NUT-98 merged) are scheduled as for NUT-98.

## 8.10 NUT-115: landscape box height (QA R-13 / OQ-8) (product-owner, 2026-12-15)

At 844 x 390 with touch, 16 px text has a 24 px line; with `py-2` the box is 42 px (44 invalid) against the 40 px width-rule height. **Decision: reduce the vertical padding under the same `(pointer: coarse) and (max-height: 500px)` condition so the box equals the width-rule height; AC-6's height clause is not relaxed.** It follows ux-spec 4.6 ("vertical padding is reduced to fit, never added") and 4.6.1 ("the 24 px text line fits in 40 px"), so no new UX ruling. AC-11 now checks box height at 844x390, 932x430 (40 px) and 667x375 (44 px); AC-12 checks heights at its three contexts. Noted under A-PO-115. The invalid-state baseline difference (QA F-2 / OQ-7) stays a pre-existing observation. Master records it with A-PO-115.

## 8.11 NUT-119 and NUT-120 DoR; NUT-118 AC count (product-owner, 2026-12-15)

| DoR item | NUT-119 (02.07, 5 pts) | NUT-120 (03.02, 2 pts) |
|----------|------------------------|-------------------------|
| Story form, trace, MoSCoW, BR | Y (NFR-14, D-010, C55, C57) | Y (PROF-03, BR-013 fixed) |
| 3 to 10 ACs, G/W/T, negative paths, NFRs | Y (9 ACs; AC-1 refactor, AC-4 crafted request, AC-8 budget) | Y (7 ACs) |
| Dev Context, data model | Y (no migration: columns exist) | Y |
| Dependencies | Y: NUT-97, NUT-107, NUT-115 merged; #83 first; start gates | Y: NUT-119, NUT-107 merged |
| No blocking open question | **X: (1) privacy policy draft text has no owner; (2) UX copy for the consent label, link, error line and `/privacy` structure missing** | **X: (1) disclaimer wording owner (health and safety content); (2) UX label, text and placement with 119's consent block missing** |
| UX link, states, a11y | **X: no consent notice or privacy page in ux-spec** (a11y rules stated in ACs) | **X: only the field row exists** (default error line and "text above the checkbox" proposed) |
| Sized, tasks | Y | Y |
| **Verdict** | **NOT READY** (2 items) | **NOT READY** (2 items) |

Owners and dates: product-manager decides who drafts the privacy text and the disclaimer wording (D-010 says the team drafts; the developer must not invent legal text); ux-expert supplies copy and layout for both in one pass (they share the register form: one block or two). Needed by **Thu 17 Dec** so lane B (01.08, then 02.07) is not blocked. Dependent ACs to mark pending copy: NUT-119 AC-3, AC-6, AC-7; NUT-120 AC-1, AC-2, AC-6. AC-1, AC-2 (C55), AC-4, AC-5, AC-8, AC-9 of NUT-119 and AC-3, AC-4, AC-5, AC-7 of NUT-120 can proceed.

**NUT-118 (02.04): 12 ACs (A to L) against the DoR limit of 10. Decision: no split now; merge to 9 ACs.** Merge AC-A, AC-B, AC-C into one AC "entry points" (link on the log-in form, locked-state button, both open `/forgot-password`; keyboard, 44/40 px, focus unchanged) and fold AC-J (`outputFileTracingIncludes` and the `.nft.json` test) into AC-G (set a new password). AC-D (cases a to d), AC-E, AC-F, AC-H, AC-I, AC-K, AC-L stay. Reason for not splitting: AC-D rule 3 and cases (d) are shared with the reset action, and at 4 points one story is cheaper than two. **Pre-agreed cut line (no silent drop, D-021):** if 02.04 is cut at the midpoint, the login half of AC-D (cases a to c, `auth.throttle.ip_fallback` for `LOGIN`, the rewritten NUT-97 tests) is carved out as STORY-02.04a and stays in Sprint 2 because it needs only NUT-97, closing the "one IP locks any number of accounts" window; the reset flow becomes 02.04b in Sprint 3. DoR validation waits for: architect (reset link shape and `revokeSessionsOnPasswordReset` in 1.7.30), ux-expert (SCR-05 copy, the C29 toast conflict), my re-acceptance of the corrected residual in 8.4 (done at DoR), C56 (confirmed by scope in AC-L). Jira description fold of comment 15294 happens at that DoR.

### 8.11.1 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| ux-expert | Unverified banner copy, role, focus, resend text and disabled Add food hint (NUT-117 AC-10); consent and disclaimer copy and layout (NUT-119, NUT-120); SCR-05 copy and the toast conflict (NUT-118) | Major (blocks three Ready checks) |
| product-manager | Owner and text of the privacy draft and the disclaimer wording; retention N for C76 | Major (blocks NUT-119 and NUT-120 Ready) |
| scrum-master | Re-size NUT-117 and NUT-171, sub-tasks, plan rows, cut line for 02.04a; fix links NUT-171 | Minor |
| master | Add C76, A-PO-115 height note and the 02.04a cut line to the registers; C8 inputs: schedule risk in 8.9 point 4 | Minor |

## 8.12 Re-validation after ux-spec 0.9.10 and PRD v0.10 (product-owner, 2026-12-15)

Inputs: ux-spec 0.9.10 (f1df40f) sections 4.9.1 to 4.9.3; PRD v0.10 section 12.1 (31de5ae: Santhosh owns legal and health wording; placeholders merge for the preview only, new G8 condition). Both items that failed in 8.9 and 8.11 are closed.

| DoR item | NUT-117 (02.03a) | NUT-119 (02.07, 5 pts) | NUT-120 (03.02, 2 pts) |
|----------|------------------|------------------------|-------------------------|
| No blocking open question | Y (banner copy ruled) | Y (owner named, PRD 12.1) | Y |
| UX link, states, a11y | Y (4.9.1; AC-10 now quotes copy, role, blocked controls) | Y (4.9.2, 4.9.3, SCR-32) | Y (4.9.2) |
| All other items | Y (unchanged from 8.9) | Y | Y |
| **Verdict** | **READY** | **READY** | **READY** |

Changes made to the stories: NUT-117 AC-10 rewritten to the ruled copy; NUT-119 ACs 3, 6, 7 and a new AC-9 (placeholder guard: one `en.json` group, a unit test listing PLACEHOLDER strings, so the G8 review sees them); NUT-120 ACs 1, 2, 8 likewise (two separate checkboxes, own errors, placeholder group). NUT-119 now has 10 ACs (the DoR limit).

**NUT-118:** the architect ruled in v1.0.19 (5a211d0: fragment, `after()`, `revokeSessionsOnPasswordReset` true), but the description in Jira is still the one-line entry (not yet folded). DoR is deferred until the scrum-master folds it (9 merged ACs per 8.11) and SCR-05 per ux-spec 4.9.4 is cited.

**Follow-up C77 (backlog candidate, Should):** no "Change my email" in the unverified banner (ux-spec 4.9.1 gap); a person who mistyped and reloaded cannot fix it. Proposed home: NUT-171 or a Settings item. Raised on NUT-171.

Start-gate reminder: legal wording is a G8 and production blocker (PRD 12.1), not a Sprint 2 blocker.

## 8.13 NUT-118 (02.04) DoR after architecture v1.0.19 and ux-spec 0.9.10 (product-owner, 2026-12-15)

**Residual re-accepted.** The corrected OQ-ARCH-15 residual in 8.4 (D-040 (1), RISK-022) is accepted by the PO: one IP keeps one known account's login and reset locked indefinitely; k IPs lock k accounts; accepted only behind Vercel Authentication, with the HS-6 re-review trigger. The pair-key option (C72) is not needed for this story.

**AC-G aligned with ux-spec 4.9.4:** in-place "Your password is changed" page with a Log in link; no toast, no redirect, no session. The earlier "lands on Log in with a line" wording is withdrawn. Architecture v1.0.19 rule 3 says "the person lands on Log in (AC-G)"; read it as "reaches Log in from the success page" (architect to tidy the wording; Minor).

**AC fold:** 9 ACs, lettering kept for QA (AC-A holds old A, B, C; AC-G holds old AC-J; no AC-B, C, J). Description in Jira is now the full PO text; comment 15294 is superseded.

| DoR item | Result |
|----------|--------|
| Form, trace, MoSCoW | Y |
| 3 to 10 ACs, G/W/T, negatives, NFRs | Y (9) |
| Dev Context, data model | Y (no migration; v1.0.19 quoted) |
| Dependencies and start gates | Y (NUT-97, NUT-117 merged; NUT-98) |
| C56 | Y (AC-L, by scope) |
| Security design review | Y (5181c46, D-040: no second pass) |
| Sized, tasks | Y (4 points; 5 if NUT-117's hook is not reusable) |
| **UX copy and states** | **X: SCR-05 step 1 to 3 strings are not written** (step 2 neutral confirmation, `RATE_LIMITED` text, step 3 labels, hints, strength text). Owner ux-expert, by Thu 17 Dec. |
| **Verdict** | **NOT READY (one item)** |

If the strings are ruled the story is READY with no further PO work. Fallback if not by Thu 17 Dec: the story is first in the cut order anyway; the 02.04a carve-out (login half of AC-D) needs no SCR-05 copy and stays in Sprint 2.

## 8.14 NUT-118 (02.04) re-validation: READY (product-owner, 2026-12-15)

ux-spec 0.9.11 section 4.9.4 (c325a9c) supplies the SCR-05 step 1 to 3 strings, states and testable list. The only failing item of 8.13 is closed: **NUT-118 is READY** (all other items passed in 8.13). Decision recorded: the reset password schema sets the same maximum as Register (`PASSWORD_MAX_LENGTH` 128), so "Use 128 characters or fewer." applies; the success text gains "For your safety, we have signed you out on every device." (matches AC-I). The amendments are in Jira comment on NUT-118 and read with the description (AC-G, AC-E, AC-H).

## 8.15 NUT-116 AC-3 aligned to the architecture 9.3 auth-event catalogue (product-owner, 2026-12-15)

Architecture v1.0.22 (a453a55) adds section 9.3 "Auth log events" (13 events). AC-3 now says the constant set equals that catalogue exactly, including the two new members `auth.throttle.fault` (fields `{ key_type }` or `{}`, never the caught error) and `auth.throttle.ip_fallback` (constant only; NUT-118 builds the emission). The source-scan test also fails when a catalogue name is missing or the set holds an unlisted name; a new auth event goes into 9.3 first. Only `login.failed` and `logout.failed` are renamed; `register.failed` keeps its catalogue name. No size change (3 points: one more constant and a stricter scan); T3 and the testing notes updated. DoR re-confirmed: **NUT-116 stays READY / Ready For Dev.** Minor for the architect: `register.failed` is the one catalogue name without an `auth.` prefix; no change asked.

## 8.16 NUT-211 (C82) DoR and Sprint 2 capacity (product-owner, 2026-12-16)

### 8.16.1 DoR result: READY (after two AC corrections)

NUT-211 (Sentry tripwire v1.0.21 rules, test-only, 3 points, blocks NUT-116 T6) passes every DoR item. Two defects in the scrum-master's draft were fixed on the issue:

| Item | Result | Note |
|------|--------|------|
| Story form, FR/NFR + epic trace, MoSCoW | Pass | NFR-04, architecture 8 S6/T4, C54 (c), D-046 (2); Must (hard stop); parent NUT-2 (EPIC-01) |
| BR-IDs | Pass | None apply (enabler); the issue now says so |
| 3 to 10 ACs, IDs, Given/When/Then | Pass after fix | The draft had 11 ACs. Old AC-9 (split) and AC-10 (scope) merged into AC-9 (a to d); old AC-11 is now AC-10. Trace to architecture v1.0.21 checked line by line against 8 T4 (guard shapes, getEnv statement, binding, instrumentation-node) and section 16 v1.0.21 (must-fail list R3d to R3g, `if (false)`, comma guard, `!== "edge"`) |
| Negative paths, NFR | Pass | AC-2, AC-5, AC-7 are must-fail; fail-closed messages in AC-10; mutation check in Dev Context |
| Dev Context, contract changes, dependencies | Pass after fix | Files re-verified on `master` 3def068; no API or data change; blocked by nothing (architecture 1.0.21 on `master`, #118) |
| UX | n/a | Test-only, no screen |
| Sizing, tasks | Pass | 3 points, T1 to T9 mapped to ACs (T7, T8, T9 re-pointed to the new AC-9 and AC-10) |

**Defect 1 (wrong file).** The draft said `c73-boot.test.ts` has 465 lines. On `master` it has 186. The 465-line file is `tests/config/sentry-contract-init.test.ts` (standards-r2 STD-C73-13); the two describes to move start at lines 287 and 395. AC-9, the Files list and T7 now name it, so the developer does not split a file that is already under the limit.

**Defect 2 (untestable "the four tests").** AC-8 did not name the four `c73-boot` node-module tests. It now names them: "accepts src/instrumentation-node.ts as the one boot module (NUT-116 AC-10 layout)" and the three "fails %s in src/instrumentation-node.ts" cases (QA report `NUT-19-c73-test-report.md` line 127). The "two boot modules" test must keep passing with a stated reason.

**Issue for scrum-master:** NUT-211 is in Sprint 71 and Ready For Dev; no change needed beyond the plan edits in 8.16.2. **Issue for solution-architect:** none; v1.0.21 text is consistent with the ACs.

### 8.16.2 Capacity recommendation: accept the overrun, no pre-emptive cut

Facts: the plan is 43 points, 12 items (the 42 in the C68 note is the ten stories; plus the C41 enabler STORY-01.12 at 1 point = 43). NUT-211 makes it **46 points, 13 items**, 7 % over the 43 that S1 delivered with 4 days lost. If C8 (Thu 17 Dec) pulls NUT-171 (2 points) in, it is 48.

**Recommendation (decision for the product-owner, logged here, D-021):**
1. **Accept the +3 for now; do not move NUT-153 AC-7 and AC-8 today.** Reasons: (a) NUT-211 is a hard stop (C54 (c), G8) and not cuttable, so it enters the "Not cuttable" list; (b) it is test-only, has no dependency and runs in the free slot B while NUT-116 does T1 to T5, so it adds parallel work, not a new critical-path link (critical path stays 02.03 -> 02.04, about 25 points); (c) cutting AC-7 and AC-8 recovers about 1 point, not 3 (NUT-153 is 2 points and AC-9 to AC-11 stay), so it would not offset the addition and would defer the `/dev/fail` and `global-error` surfaces for no net capacity; (d) the cut order already holds the buffer, and its first item is bigger.
2. **Keep the cut order, with a trigger.** At the midpoint check (Mon 21 Dec), if NUT-211 is not merged or the forecast is below 46 points, cut in the written order: STORY-02.04 / NUT-118 (4 points, which alone covers the +3) first, then STORY-03.02, then NUT-153 AC-7 and AC-8 as STORY-01.08c. Do not skip item 1 to protect NUT-118: the 02.03 -> 02.04 chain is the likeliest slip already.
3. **Sequencing:** C82 starts in the next free developer slot and must be merged before NUT-116 T6; if slot B is blocked past Fri 18 Dec, NUT-116 T6 moves behind NUT-153 AC-9 to AC-11 (no stall).
4. **Effect on the dates (estimate, not a commitment):** about 0.6 day by points (3 of 4.8 per effective day) to 1 day by items; the proven-rate outer limit moves from Sat 26 Dec to about Sun 27 Dec. The Jira sprint ends 23 Dec 12:30; the plan's own caveat (target Wed 23 Dec, outer limit after it) stands.

**For scrum-master (plan edits, not made here):** `sprint-02-plan.md` header and totals 43 -> 46 and 12 -> 13 items; add NUT-211 to slot B order before NUT-116 T6; add NUT-211 to "Not cuttable"; fix the risk-table line "42 points ... (43 with 01.12)" to read 43 + 3.

## 8.17 NUT-214 (C83) DoR, NUT-215 refinement and Sprint 2 capacity at 48 points (product-owner, 2026-12-16)

### 8.17.1 NUT-214 (C83, test-only, 2 points): READY, with one explicit dependency

Passes every DoR item. Wording fixes made on the issue: AC-1 now states the `const` pass case; AC-2 names file and line in the failure, one must-fail case per declaration kind, and carries the v1.0.23 dependency inside the AC; AC-3 names the test files in scope and requires the count of must-fail cases to equal the count that assert a reason (the reason set GUARD, MISSING, UNBOUND is for the developer to re-verify); AC-4 adds the 400-line limit and a per-rule mutation record. BR-IDs "none" and the 2-point estimate (confirmed) are now stated. Trace NFR-04, architecture 8 T4, C54 (c), D-047; no UX (test-only).

**Dependency (not a DoR failure, D-047 (1)):** AC-2 needs architecture v1.0.23 section 8 T4 (the `process` binding rule) on `master`. Checked today: `master` and the ledger both show 1.0.22, so v1.0.23 is not in yet. T1 and T3 can start without it; the PR must not merge until it is on `master`. Owner: solution-architect. Fallback already in the plan: if it is not on `master` by Fri 18 Dec, NUT-116 T6 moves behind NUT-153 AC-9 to AC-11.

### 8.17.2 NUT-215 (Q29 ellipsis follow-up, 1 point): refined, NOT Ready

ACs reworded from ux-spec 4.6.2 as AC-1 to AC-4 (= Q29-AC-13, 14, excluded controls, 15). Changes: AC-2 says how it is verified (class plus the utility's CSS declaration in a unit test, because jsdom does not compute Tailwind, plus one Playwright computed-style check); new AC-3 covers the negative paths (Textarea, labels, helper and error text, `type=date`, focused field); AC-4 adds a 200-character value test and axe (NFR-05). Trace NFR-05, NFR-06, NFR-10; MoSCoW Should; screens SCR-02, 04, 05. It is not Ready because NUT-115 (In Review) must be merged first so the `field-text` utility is on `master`. **Recommended sprint: Sprint 3, first week.** It stays outside the 48 points.

### 8.17.3 Capacity: accept 48 points, 14 items; no cut today

Facts: 43 (S1 delivered 43 with 4 days lost) + NUT-211 (3, already merged, #120) + NUT-214 (2) = 48 points, 14 items, 12 % over the S1 rate. If C8 (Thu 17 Dec) also pulls in NUT-171 (2 points), the total would be 50 (the 48 in 8.16.2 counted that case, not C83).

Ruling (D-021, logged here): **accept 48, name no cut now.** Reasons: (a) NUT-214 is a hard stop (C54 (c), C83) and joins the "Not cuttable" list; (b) it is test-only, has no dependency except the architect's text, and runs in slot B before NUT-116 T6, so it adds parallel work and not a critical-path link (critical path stays 02.03 -> 02.04, about 25 points); (c) NUT-211 (3 of the 5 added points) is already merged, so the added work still to do is 2 points; (d) the written cut order still holds a larger buffer than the addition.

**Cut order stays as in 8.16.2** and is triggered at the Mon 21 Dec midpoint check if NUT-214 is not merged, the forecast is below 48, or NUT-171 is pulled in: (1) STORY-02.04 / NUT-118 (4 points, alone covers +2 or +4), (2) STORY-03.02, (3) NUT-153 AC-7 and AC-8 as STORY-01.08c. Never cut NUT-214, NUT-116 or NUT-153 AC-9 to AC-11. Date effect: about 0.4 day (2 of 4.8 points per effective day); the target Wed 23 Dec and the outer limit near Sun 27 Dec stand as estimates, not commitments. The Jira sprint ends 23 Dec 12:30.

**Issues for other roles:** solution-architect: land architecture v1.0.23 section 8 T4 on `master` by Fri 18 Dec (blocks NUT-214 merge). scrum-master: set NUT-214 Ready; add NUT-214 to "Not cuttable" and the NUT-215 Sprint 3 note in `sprint-02-plan.md`.

## 8.18 Sprint 2 close-out rulings: sizing, goal, overflow, review package (product-owner, 2026-12-22)

Answers items 6 and 7 of `sprint-02-reforecast.md` (72eb099; Jira NUT-1 15652). Docs and Jira only. No scope, date or quality-bar change; the date effect goes to master and the product-manager.

### 8.18.1 Sizing of the two new stories (points set in Jira, field "Story point estimate")

Basis: delivered rate about 4 points per story (S1 43 / 9, S2 19 / 7 = 62 / 16); reference stories NUT-118 = 4 (reset flow), NUT-116 = 3, NUT-153 = 2. The scrum-master and team may re-size at Sprint 3 planning; these are the PO's figures for the re-forecast.

| Story | Points | In stories | Reason | Difference to SM assumption |
|-------|--------|-----------|--------|------------------------------|
| NUT-219 STORY-02.13 login lockout redesign | **5** | 1.25 | 10 ACs; changes the login keying and the visible-versus-silent decision in `throttle.ts`; one additive enum migration; NUT-97 tests rewritten on purpose (never loosened); decoy-row equal-work path; reset clear (AC-7) touches NUT-118; three-engine e2e plus axe; ux-spec 4.7.2 correction. Smaller than NUT-97 (8) because the table and UI exist | +0.25 (assumed 1.0) |
| NUT-220 STORY-01.08c log fields | **3** | 0.75 | AC-3 asks for one completion line per request, which needs a real producer and the architect has not named it (open question on the issue); first user-linked value in a log, so a full security review; the NUT-19 redaction pin changes. If the architect names the NUT-153 error boundary only, AC-3 must be reworded and the story may drop to 2 | +0.25 (assumed 0.5) |

Effect on the re-forecast: new load 2.25 becomes about 2.75 stories; remaining after S2 about **73.25 stories (72.25 if NUT-98 closes on 23 Dec)**. At 1.0 per calendar day from Thu 24 Dec that is about Sat 6 to Sun 7 Mar, roughly half a day later than the re-forecast's Sat 6 Mar; buffer to Mon 8 Mar about 1.5 to 2.5 days. RISK-001 is already triggered (re-forecast section 5, item 1); this adds no new trigger. Reading and any message to Santhosh: master. S3 placement of NUT-220 (Low): product-manager (re-forecast item 5); the PO agrees it can wait beside its producer.

### 8.18.2 Sprint 2 goal as reviewed (reworded)

The goal committed in `sprint-02-plan.md` stays as written. For the review the PO reports it as **partly met (the throttle clause only)** and states the goal in plain language as:

> **Sprint 2 as reviewed:** Make sign-in and sign-up safe and the test mail harmless before testers arrive. Log-in and sign-up now stop repeated guessing (NUT-97). The preview sends mail to test addresses only (NUT-98; pending one final check if the open defect is not closed by 23 Dec 18:00). Forms follow one required-field rule and use readable text on phones (NUT-107, 108, 115), and the build checks are faster and stricter (NUT-114, 149, 211, 214). **Registering with consent, email verification, password reset and the health disclaimer were not reached;** they lead Sprint 3.

Each claim maps to a Done story; nothing is claimed for NUT-98 beyond what QA has recorded on the day.

### 8.18.3 Overflow beyond the logged cut order: ratified (D-021 record)

The logged cut order (sprint-02-plan, "Cut order") was: 1 NUT-118, 2 NUT-120, 3 NUT-153 AC-7 and AC-8 only. What actually carries or is open differs, so each item is ruled here:

| Item | Cut order said | Ruling | Reason |
|------|----------------|--------|--------|
| NUT-118, NUT-120 | cut 1 and 2 | **Ratified as logged** | As planned |
| NUT-117, NUT-119 | not on the list | **Ratified as overflow** | Both are goal stories. Capacity lost to the two pauses (about 8 days, RISK-023) and the serial NUT-98, NUT-116 gate chain removed the room. NUT-117 also needs NUT-98 and NUT-97 on `master`. No value is cut; both lead Sprint 3 |
| NUT-153 (whole story) | AC-9 to AC-11 stay in S2 | **Ratified as overflow; the AC-7 / AC-8 split is no longer needed** | Jira shows it blocked by NUT-116 and NUT-98, so it could not start. It stays one story, with AC-9 to AC-11 built first. The hard stop (no `production` `APP_ENV` before AC-9 is on `master`) is unchanged and holds, because no production deployment exists |
| NUT-116 | stays in S2 | **Ratified as carry, an exception** | Built, reviewed and CONDITIONAL GO (D-064); only the P3 second merge is open, not rework. Its points are not credited to S2 |
| NUT-98 | not cuttable | **Not carried; stays a Sprint 2 story** | Merged, not Done until the AC6-06 defect is closed and master is green (D-023 (1), M4, M5). If QA closes it after 23 Dec 18:00 it is reported as built and awaiting its final check; it does not move into Sprint 3 points |

Rules: this is a re-order inside v1.0, not a cut to v1.1; any cut to v1.1 still needs Santhosh (D-021). Sprint 3 starts with changes and defects (AC6-06 fix and NUT-98 close, NUT-116 second merge), then the carried stories, as in re-forecast section 3. The "Not cuttable" list stands.

### 8.18.4 S2 review package (NUT-148): decision and prerequisites

**Decision.** Send the package **with what is Done**, the goal stated as partly met and the overflow listed plainly. Do not hold it for the Sprint 3 overflow: the customer review is non-blocking (D-003), holding would delay the first customer view of the log-in lock and the preview mail by a sprint, and the customer steers better with an honest partial increment. **The date is not a commitment.** D-063 (3) and D-064 (3) make #94 and C101 conditions that rank above the 23 Dec date; the PO does not waive them. Target: **Wed 23 Dec evening if everything below is met by 16:00; otherwise Thu 24 Dec.** A one-day slip does not stop Sprint 3, which starts Thu 24 Dec regardless (D-003).

**Prerequisites before the package is written** (the PO writes it only after a dated go from the orchestrator):

| # | Prerequisite | Source | Owner | Earliest |
|---|--------------|--------|-------|----------|
| 1 | Docs PR **#94** marked ready, checks green, squash-merged (docs-only; carries STD-01, SEC-I2 wording). It does not wait for NUT-116 (T10, D-065 (3)). The ledger continues on a successor branch | D-063 (3), D-064, D-065 | orchestrator | Wed 23 Dec, morning, after this commit |
| 2 | AC6-06 Bug filed, fix merged, `master` push run green in all jobs, master rules, QA moves **NUT-98 to Done** | D-023 (1), M4, M5 | developer, QA, master | Wed 23 Dec about midday if the fix lands first |
| 3 | **C101 / DEF-043** (NUT-224, #147): WebKit race in NUT-17 AC2-07 and NUT-14 AC3-12 fixed and on `master`. It changes e2e specs, so D-022 (1) needs one locked three-engine run (about 1.5 to 2 h of the single lock) and CI. It cannot merge until prerequisite 2 is green (no merges to a red master). Recommend it takes the lock before the NUT-116 P3 overlap run | D-064 (3) | developer, QA | Wed 23 Dec afternoon at best; Thu 24 Dec likely |
| 4 | QA full regression on the integrated increment and a recorded preview commit SHA (C69); QA evidence for Part B | delivery method, C69 | QA, orchestrator | After 2 and 3 |
| 5 | C86: exploratory charters EXP-1..6 recorded in the NUT-115 test report | D-052 (5) | QA | Before the package |
| 6 | The scrum-master's 18:00 addendum with the final S2 numbers | re-forecast section 1 | scrum-master | Wed 23 Dec 18:00 |

**With the package (owner actions, not blockers to writing it):** NUT-148 (T5) iPhone check and the C69 Android step, run by Santhosh on the preview, steps written by the PO from NUT-115 AC-8 and the result recorded in the CR record (C62 closes only on pass); C23 hosted checks H-02..H-08 (about 10 minutes, Santhosh; due with this package at the latest); owner-checklist lines C47 re-confirmation, "no READY Production deployment", C59, and the HS-6 line (C70 (c)); the reworded refusal row. The orchestrator publishes the preview link; agents never deploy.

**Timeline.** Tue 22 Dec: this ruling; ledger commit. Wed 23 Dec morning: #94 merges; AC6-06 fix in flight. About midday: fix merged, master green, NUT-98 closed. Afternoon: C101 locked run and merge. 16:00: go or no-go for an evening send, decided by the orchestrator with master. 18:00: SM addendum. Evening, if go: PO writes the package, QA attaches evidence, orchestrator posts the CR request and stops at the CR gate. If no-go: same steps Thu 24 Dec. If C101 is still open at 16:00 Thu 24 Dec, master decides between a further day and sending with DEF-043 listed under "Known issues"; that is master's call, not the PO's.

**Issues for other roles.** master: record the sizing effect and the package conditions (RISK-001 reading). orchestrator: merge #94; Jira sprint 71 carry-over labels; lock order C101 before NUT-116 P3. product-manager: S3 to S9 re-dating with 2.75 new stories. scrum-master: record NUT-219 = 5 and NUT-220 = 3 in the S3 plan.

## 8.19 Sprint 3 wave: DoR, S10 order, STORY-13.03, NUT-98 reporting (product-owner, 2026-12-22)

Answers the scrum-master hand-off on Jira NUT-1 comment 15666 (`sprint-03-plan.md`, `sprint-10-split.md`, f285cd1) for C107 under D-066 (6) and D-068. Inputs read: `definition-of-ready.md`; Jira state of the 12 items and sprint 72 on 2026-12-22; 8.7 to 8.18 of this report; `epics/EPIC-13-release-readiness.md`; `pending-story-notes.md` (C41 additions). Docs and Jira comments only. No scope, date or quality-bar change.

### 8.19.1 DoR per item

Columns follow the DoR sections: B business clarity, A acceptance criteria, T technical clarity, U UX clarity, S sizing and tasks. Y = pass, X = fail, n/a = not applicable. "Unblocked" means the dependency is scheduled inside the sprint order and is not a DoR failure (D-047 (1)).

| Item | B | A | T | U | S | Verdict | Basis |
|------|---|---|---|---|---|---------|-------|
| NUT-116 STORY-01.08a (3) | Y | Y | Y | n/a | Y* | **READY** (built, In Review, second merge open) | 8.7, 8.15; D-064 |
| NUT-153 STORY-01.08b (2) | Y | Y | Y | n/a | Y* | **READY** (Ready For Dev) | 8.7; after NUT-116, AC-9 to AC-11 first |
| NUT-117 STORY-02.03a (5) | Y | Y (10) | Y | Y | Y* | **READY** | 8.9, 8.12; needs NUT-98 closed and NUT-97 on `master` |
| NUT-118 STORY-02.04 (4) | Y | Y (9) | Y | Y | Y* | **READY** | 8.13, 8.14; after NUT-117 |
| NUT-119 STORY-02.07 (5) | Y | Y (10) | Y | Y | Y* | **READY** | 8.11, 8.12; legal wording is a G8 condition (PRD 12.1), not an S3 blocker |
| NUT-120 STORY-03.02 (2) | Y | Y (7) | Y | Y | Y* | **READY** | 8.11, 8.12; first S3 slip (cut order) |
| NUT-215 Q29 ellipsis (1) | Y | Y (4) | Y | Y | Y | **READY** (new) | The one open item of 8.17.2 is closed: NUT-115 is Done and `field-text` is on `master` (79e1209). T1 to T5 are in the description |
| **NUT-171 STORY-02.03b (2)** | Y | Y (6) | Y | Y | **X** | **NOT READY (1 item)** | No points in Jira, no sub-tasks (T1 to T4 only listed in text); status is still Draft. Everything else passes (UX 4.8.3 exists; Q30 closed). Owner: scrum-master. Becomes READY when points (plan: 2) and sub-tasks exist |
| **NUT-219 STORY-02.13 (5)** | Y | Y (10) | Y | Y | **X** | **NOT READY (1 item)** | Points are set (5, 8.18.1) but the description has no Tasks or sub-tasks. Dependency NUT-118 on `master` is scheduled (see 8.19.2 order fix). AC-9 is a documentation correction by ux-expert (ux-spec 4.7.2 line 343 still says "the lock is per account"): it must land before the story gate. Owner: scrum-master (tasks), ux-expert (AC-9). Becomes READY when tasks exist |
| NUT-98 STORY-02.11 (8, S2) | n/a | n/a | n/a | n/a | n/a | not a DoR subject | Merged (#138, 66fddf9); open only for DEF-044. See 8.19.4 |
| NUT-225 DEF-044, NUT-224 DEF-043 | n/a | n/a | n/a | n/a | n/a | defects | Have repro and expected or actual; fix terms are D-067 (2). No story DoR. NUT-224 carries Sev-4 with priority High: scrum-master to align (Minor) |

\* Y for sizing in the plan and in 8.7 to 8.17, but the Jira "Story point estimate" field is empty on NUT-98, 116, 117, 118, 119, 120, 153 and 171 (set only on NUT-215 and NUT-219). Minor: the DoR is met by the sizes in `sprint-03-plan.md` (3, 2, 5, 4, 5, 2, 2), but the Jira sprint 72 report will show no points. Owner: scrum-master.

**Result: 7 of 9 stories READY; NUT-171 and NUT-219 each fail one item, both in the scrum-master's lane.** Only READY stories may be moved to Ready For Dev. Neither failure affects the first week: neither starts before NUT-117 and NUT-118 merge.

### 8.19.2 Findings on the S3 plan

| ID | Severity | Finding | Owner |
|----|----------|---------|-------|
| S3-1 | **Major** | Order table puts NUT-219 (row 9) before NUT-118 (row 10). NUT-219 depends on NUT-118 on `master` (AC-D `IP` short-circuit; reset action for AC-7). The critical-path line says "98 -> 117 -> 118". Fix: execute 117 -> 118 -> 219, and make row 9 and 10 read that way; row 9's note "after or with it" becomes "after" | scrum-master |
| S3-2 | Minor | The plan's rows sum to 8.75 stories (0.5 + 0.25 + 1 + 0.5 + 0.5 + 1.25 + 1.25 + 1.25 + 1 + 0.5 + 0.5 + 0.25), not the 9.5 stated as "fixed" in the capacity line. Either 0.75 is unexplained slack (then the Diary room is 1.25, not 0.5) or a row is under-sized. State which | scrum-master |
| S3-3 | Minor | S3 holds 10 stories (116, 153, 117, 119, 219, 118, 120, 171, 215 and STORY-13.03) which is the `STORIES_PER_SPRINT` cap. The Diary start must be a partial story and may not be pulled into sprint 72 as an eleventh | scrum-master |
| S3-4 | Minor | STORY-13.03 is missing from Jira sprint 72 (no issue). See 8.19.3 | scrum-master |

Sequencing otherwise holds: green `master` and NUT-225 first; NUT-116 then NUT-153; 117 -> 171; 119 and 120 in parallel after NUT-97 and NUT-116 (both on or near `master`). Slip order in the plan (Diary, 215, 171, 120, then master) is accepted; it is a re-order inside v1.0, not a cut (D-021).

### 8.19.3 STORY-13.03 (backup job): ruling and request

- **Jira search:** label `aiid-STORY-13.03`, summary `13.03` and `backup` in project NUT: **no issue exists** (searched 2026-12-22 with the scrum-master's result).
- **Epic and ACs exist:** `docs/05-backlog/epics/EPIC-13-release-readiness.md` (v1.1; candidate row 3 and "STORY-13.03 acceptance criteria", AC-1 to AC-6, from architecture section 9.7) and the C41 additions in `pending-story-notes.md` (from 7.3, D-039 (4)).
- **PO validation of the content:** 6 ACs plus the two C41 ACs = **8 ACs** (within 3 to 10), Given/When/Then, negatives AC-2 and AC-4, security AC-6, NFR-08 and NFR-17 traced. Trace: no FR; enabler, EPIC-13; MoSCoW Must for G8 (NFR-08); no BR. UX n/a (no screen). Dev Context: architecture 9.2, 9.3, 9.7. Dependencies: S1 enablers are Done (CI, Prisma, Docker Compose, synthetic seed); AC-3 and AC-5 can be proven against Neon only after H6a (Wed 6 Jan), so the gate rests on the self-test and Compose runs, as architecture 9.7 states; no agent holds Neon credentials (D-002). **Content verdict: READY once the four items below exist; they are the scrum-master's.**
- **Request to the scrum-master (owner of story creation):**
  1. Create the Jira Story under the EPIC-13 Epic (create the Epic first if `aiid-EPIC-13` does not exist; search `aiid-EPIC-13` first). Summary: `STORY-13.03 Daily encrypted backup job and restore tooling (enabler)`. Labels `ai-delivery`, `aiid-STORY-13.03`, `enabler`, `sprint-03`, `agent-scrum-master`. Put it in sprint 72. Link "relates to" NUT-1.
  2. Description from the template: Story line (suggested: "As the operator of Nutrelia, I want an encrypted backup of the database taken every day and a one-command restore drill, so that I can recover from data loss within RPO 24 h and RTO 8 h"); ACs AC-1 to AC-6 copied from the epic; **AC-7** `restore.sh` sets the database time zone to UTC (`ALTER DATABASE ... SET timezone TO 'UTC'`, architecture 5.3) before `pg_restore`; **AC-8 (negative)** `verify.sh` fails unless `SHOW TIME ZONE` is `UTC` (C41); Dev Context (architecture 9.2, 9.3, 9.7; files `.github/workflows/backup.yml`, `ops/backup/{backup,restore,verify,restore-drill}.sh`; no app code); testing notes (self-test on synthetic data, throwaway `age` key, Docker Compose); dependencies and the H6a note above.
  3. Points: PO figure **2** (0.5 story at about 4 points a story); sub-tasks one per script and one for the workflow with AC IDs in the summary.
  4. Then post the DoR request to me; I confirm the same day. Status to Ready For Dev must be set **by Sat 2 Jan** (the plan's check) and the story must hold the first developer slot on **Fri 1 Jan**. Without the issue today, the Fri 1 Jan start has no ticket for a branch (`feat/<KEY>-<slug>`) or PR title; creating it needs no date change.
- **Anchors unchanged:** Fri 1 Jan first slot, on `master` by Tue 5 Jan, H6a Wed 6 Jan (D-068 (2)(c), (3)(e)). A red `master` on 1 Jan puts the fix first, then this story.

### 8.19.4 NUT-98: how to report Sprint 2

Ruling 8.18.3 stands: NUT-98 is a Sprint 2 story (8 points, built and merged, #138) even though Jira sprint 72 holds it so it is not lost. Reporting rules:

1. **Sprint 2 as of the 23 Dec 18:00 addendum:** count what is Done on that clock. If NUT-98 is not Done then, report "7 stories, 19 points Done; NUT-98 (8 points) built and merged, awaiting its final check (DEF-044)".
2. **When QA closes it (any date):** Sprint 2 becomes **8 stories, 27 points**, reported once as "closed on <date>, after the sprint end". Do not reopen the 23 Dec numbers; append a line.
3. **Sprint 3 numbers exclude it:** not in the S3 delivered count, S3 points, or the S3 raw rate (0.8 per calendar day). Its closing does lower the **remaining** load by one (73.25 to 72.25, D-068 (1)); that is a remaining-work change, not S3 throughput.
4. **Source of truth:** the Done list in `docs/project-state.md` and the plan, not the Jira sprint report. The sprint 72 Jira report will show NUT-98 as an S3 item and sprint 71 will show it as incomplete; the scrum-master notes this on the 2 Jan check so nobody reads the Jira velocity chart as S3 velocity.
5. **Reporting S3 against the cap:** S3's 10 stories do not include NUT-98 or the two defects.

### 8.19.5 S10 order: confirmed

**Confirmed as proposed: LOG-UI-09, LOG-UI-05, LOG-UI-08, CAL-05, CAL-06.** Reasons: (1) LOG-UI-09 has the least user consequence of the D-011 four and is the only non-L1 item, so it goes first; (2) the L1 items follow by size and dependency: LOG-UI-05 and LOG-UI-08 are small, independent presentation changes; CAL-05 needs CAL-01 (S9, so it can start the day S10 opens); (3) CAL-06 is last because it is the largest L1 item and carries the axe gate (0 serious), which needs the most elapsed time, and the sprint has no buffer inside it; (4) it matches D-068 (2)(b)/(c): L1 last, buffer clear, order only, no cut.
- **NUT-98 branch confirmed:** if NUT-98 closes (72.25 stories), **LOG-UI-09 stays in S9** and S10 is the four L1 items in the same order.
- **One rule added:** if CAL-06 is not green by the end of Wed 24 Mar, that is a date or scope question for master (D-021), not a move into the buffer Fri 26 to Sun 28 Mar. CAL-06 is the item master would look at first, because the keyboard and bottom-sheet picker carries accessibility value that LOG-UI-05 and LOG-UI-08 do not; the order itself does not change.
- Story entries and Jira sprint 79 are created at the S9 plan, per the scrum-master. No FR in S10 has a Jira story yet; each needs its ACs and UX link before its sprint, with the same DoR as above.

### 8.19.6 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master | Create STORY-13.03 in Jira per 8.19.3 (with AC-7, AC-8) and set Ready For Dev by Sat 2 Jan | Major (anchor D-068 (2)(c)) |
| scrum-master | Reorder S3 rows to 117 -> 118 -> 219 (S3-1); explain the 0.75 gap (S3-2); add NUT-171 points and sub-tasks; add NUT-219 tasks; fill the Jira points field on the eight stories; align NUT-224 severity and priority | Major (S3-1), Minor (rest) |
| ux-expert | Correct ux-spec 4.7.2 line 343 ("the lock is per account") before the NUT-219 story gate (its AC-9) | Minor |
| master | Record the NUT-98 reporting rule (8.19.4) with the S2 close-out; read 8.19.2 S3-3 as the cap note | Minor |
| product-owner (me) | Re-validate NUT-171, NUT-219 and STORY-13.03 within the day the scrum-master reports the gaps closed | n/a |

### 8.19.7 Re-validation: NUT-171, NUT-219, NUT-226 (product-owner, 2026-12-22, after scrum-master NUT-1 15677)

Checked in Jira and in `sprint-03-plan.md` (b5ba158).

| DoR item | NUT-171 (2) | NUT-219 (5) | NUT-226 STORY-13.03 (2) |
|----------|-------------|-------------|-------------------------|
| Business clarity (form, trace, MoSCoW, BR) | Y | Y | Y (operator story; NFR-08, NFR-17; no FR, no BR stated) |
| ACs: 3 to 10, G/W/T, negatives, NFRs | Y (6) | Y (10) | Y (8: negatives AC-2, AC-4, AC-8; security AC-6) |
| Technical: Dev Context, data, dependencies, no open question | Y | Y (NUT-118 on master is T1's first step, NUT-236) | Y (architecture 9.2, 9.3, 9.7; S1 enablers Done; H6a noted) |
| UX | Y (ux-spec 4.8.3) | Y (4.7.4; AC-9 correction tracked in NUT-244) | n/a |
| Sizing and tasks | Y (2 points; NUT-232 to 235 cover T1 to T4 and AC-1 to AC-6) | Y (5 points; NUT-236 to 245 cover T1 to T10, AC-1 to AC-10) | Y (2 points; NUT-227 to 231 cover AC-1 to AC-8) |
| **Verdict** | **READY** | **READY** | **READY** |

**Stale "Draft" text in the descriptions does not block the DoR.** The DoR tests content (ACs, Dev Context, tasks), not the wording of a status line. The sub-tasks now exist and map to the ACs, so the "tasks pending" sentence is out of date, not a missing item. It is a Minor hygiene point: the scrum-master replaces the status line in NUT-171, NUT-219 and NUT-226 with "Ready For Dev" when it transitions them, so nobody reads "Draft" as the state. NUT-219 stays gated by order (after NUT-118 on master) and by NUT-244 (ux-expert) before its story gate; neither is a DoR failure.

**NUT-226 confirmed.** The scrum-master may set it to Ready For Dev now, well before the Sat 2 Jan check. Fixed first slot Fri 1 Jan, on `master` by Tue 5 Jan. AC-3, AC-5 and the failure-mail half of AC-4 can be proven against Neon only after H6a, so the story gate rests on the self-test and Compose runs (Testing Notes say so).

**S3-1 closed** (plan order is now 117, 118, 219; the 219 note says "after NUT-118 on master"). **S3-2 accepted from my side:** treating the 0.75 as unallocated room is correct and conservative (Diary room 1.25, never an eleventh story); the 9.5 figure is routed to the product-manager. **S3-3** is stated in the plan row 14. The Jira points field is filled.

**NUT-224 priority ruling: leave High, no change.** The playbook maps severity to priority (Sev-4 to Low) for defects, but this defect also gates the S2 review package: D-064 (3) and C101 rank it above the 23 Dec date. Jira priority is the backlog-order signal the product-owner sets (duty E), and High reflects that order; the Sev-4 severity stays on the `sev-4` label and in the defect text, so QA's severity record is intact. When C101 closes (merged, or the package sent with DEF-043 listed as known), the defect is not an ordering question any more and the priority should drop to Low if it is still open. Owner: scrum-master on the 2 Jan check. This is a recorded, time-boxed deviation from the playbook mapping, not a reclassification of severity.

## 8.20 NUT-226 QA open questions, EPIC-13 file, NUT-246 DoR, story cap (product-owner, 2026-12-22)

Inputs: `docs/07-qa/NUT-226-test-cases.md` (25606f1) section 16; Jira NUT-226 (AC-1 to AC-8, sub-tasks NUT-227 to NUT-231, comments 15678, 15707); architecture 5.3 rule 2 and 9.7; GitHub #106; NUT-246 (scrum-master comment 15708).

### 8.20.1 Rulings on QA's open questions

| QA OQ | Ruling | Effect |
|-------|--------|--------|
| **OQ-2** (AC-5 gap above 24 h, fewer than 14 runs) | **A gap above 24 h changes the verdict to FAIL; fewer than 14 runs does not.** The report ends in PASS only when (1) the restore and `verify.sh` pass, (2) at least 2 successful runs exist (one gap), (3) the largest gap is at most 24 h 00 min. Otherwise FAIL, naming the reason: restore, verify, gap over 24 h, or fewer than 2 runs. 24 h 00 min passes; 24 h 01 min fails. Reason: architecture 9.7 step 5 says the largest gap "must be at most 24 h, which is the RPO evidence", and EAC-1 needs one honest verdict at S8. The report shows "N of 14". | **AC-5 text changed** (Jira) |
| **OQ-3** (is a drill on about 10 runs EAC-1 evidence) | **Yes, when N is at least 8.** About 10 runs exist at the start of S8 by design (EAC-6), so demanding 14 would fail the plan. 8 runs at 12 h span 3.5 days and tolerate two missed runs. With fewer than 8, re-drill before G8 or record an exception at G8. Master may tighten this at G8; it is a PO ruling on the epic's own AC, not a PRD change (NFR-08 says RPO at most 24 h, unchanged). | **EAC-1 changed** (EPIC-13 v1.2) |
| **OQ-4** (session-zone guard extension) | **In scope for NUT-226. New AC-9.** Architecture 5.3 rule 2 says "by STORY-13.03 at the latest, not in NUT-149", #106 says the same, and no earlier S3 story edits the guard. Both halves belong here: (a) `ops/backup/` joins the scan and `restore.sh`'s `ALTER` becomes the second allow-list entry (a direct consequence of AC-7); (b) the root config inputs of #106 (`package.json` scripts, root `*.config.*`, `.env.example`, `docker-compose.yml`, `docker/postgres-init/`, `vercel.json`, `.github/workflows/*.yml`), one flagged fixture per kind, scan floor counts them. Closes #106. Test-only change in `tests/config/session-zone-guard.test.ts`. **Sequencing:** built last, in the same PR. If 5 Jan is at risk the solution-architect re-rules #106 (the "at the latest" is theirs); it is never dropped silently. | **AC-9 added** (Jira); sub-task T6 requested; re-point requested |
| **OQ-1** (self-test must poison the second database's zone) | **Agreed; AC-7 amended** to say the second database's zone is first set to a non-UTC value, so AC-7 is not vacuous. QA's default (a non-poisoned self-test means AC-7 not met) becomes the AC. The mechanism is the architect's (OQ-9). | **AC-7 text changed** |
| **OQ-9 (new, from OQ-1 and OQ-4)** | Poisoning the zone in `backup.yml` or an `ops/backup/` script (a `-c timezone=` option, `ALTER DATABASE ... SET timezone TO 'Asia/Kolkata'`) is exactly what the AC-9 guard flags, and rule 2 has no allow-list entry for it. **Route to solution-architect, due Wed 30 Dec** (before the 1 Jan slot): choose one of (i) a third path-and-content allow-list entry for the named self-test poison step, (ii) poison from a place the guard does not scan, (iii) another way. PO position: (i) keeps the guard strict and the self-test non-vacuous. | architect |
| **OQ-5** (counts and dump from one snapshot) | **Route to solution-architect.** Without one snapshot a write between the dump and the count query makes a permanent false mismatch on that backup, found only at drill time. PO position: AC-1 and AC-5 require counts that match the dump, so the manifest counts must come from the dump's own snapshot. Method (exported snapshot, or count in a repeatable-read transaction) is the architect's; due with OQ-9. | architect |
| **OQ-6** (5 MB) | Warning only, not an AC. Developer picks 5,242,880 or 5,000,000 bytes, states the constant in the README; QA tests outside both. | none |
| **OQ-7** (running the self-test locally) | Developer documents the one command (Compose service, image, `age` source) in `ops/backup/README.md`; covered by NUT-231 and the Testing Notes. No AC change. | none |
| **OQ-8** (refuse a pooled host) | **Route to solution-architect**, non-blocking. Architecture 9.7 already requires the direct (non-pooled) URL and H6a names it. PO position: a refusal is a cheap safeguard but not an AC; default is a README warning, no guard. | architect |

QA's non-blocking note on `selftest` triggers: written into the Dev Context (`pull_request` only, never `schedule` or `workflow_dispatch`).

### 8.20.2 NUT-226 AC changes and DoR

Jira description edited (AC-5 verdict rule, AC-7 non-vacuous clause, AC-9 added, Dev Context and Testing Notes updated; 9 ACs, within 3 to 10; all Given/When/Then; negatives AC-2, AC-4, AC-8, AC-9 (d)).

| DoR item | Result |
|----------|--------|
| Business clarity, trace | Yes (NFR-08, NFR-17, EAC-1, EAC-6, C41, #106) |
| ACs: 3 to 10, G/W/T, negatives, NFRs | Yes (9) |
| Technical: Dev Context, dependencies, no open question | **Open items route to the architect (OQ-9, OQ-5, OQ-8); none blocks the start**: OQ-5 and OQ-9 are due Wed 30 Dec, before the Fri 1 Jan slot |
| UX | n/a |
| Sizing and tasks | **No: AC-9 has no sub-task.** NUT-227 to 231 cover AC-1 to AC-8. T6 is needed, and the points figure (2) was for 8 ACs; PO expects +1, the scrum-master confirms |

**Verdict: NOT READY on one item (sub-task for AC-9) until the scrum-master adds T6 and re-points; I re-confirm READY the same day.** The story stays at Ready For Dev in Jira (no content gap blocks an early start; the slot is 1 Jan); the scrum-master need not move it back.

### 8.20.3 EPIC-13 file

`docs/05-backlog/epics/EPIC-13-release-readiness.md` v1.2 now matches Jira: STORY-13.03 is NUT-226 in Sprint 3 (S6 text removed from release, status, scope, story table, EAC-6, load), AC list is AC-1 to AC-9 as a summary table (Jira is the source), EAC-1 carries the OQ-2 and OQ-3 rulings, EAC-6 says on `master` by Tue 5 Jan.

### 8.20.4 NUT-246 (C109 enabler, EPIC-01 NUT-2, sprint 72) DoR, requested by the architect's session

Checked in Jira (6 ACs, sub-tasks NUT-247 to NUT-253) against architecture v1.0.31 section 9.2 "Setup-step bound".

| DoR item | Result |
|----------|--------|
| Business clarity (form, trace, MoSCoW, BR) | Yes: enabler story form; trace D-070 (3), C109, #156, RISK-018; no FR, BR or UX |
| ACs: 3 to 10, G/W/T, negatives, NFRs | Yes in substance (6; AC-1 to AC-6 are the architect's six acceptance checks; negative path is AC-5, the retry run; the time bound is the NFR). **Minor:** AC-1 to AC-4 and AC-6 state Given and Then with the action implied; I do not rewrite architect-authored checks |
| Technical: Dev Context, data, dependencies, no open question | Yes: rules 1 to 7 quoted, files and lines named, security paragraph, no dependency |
| UX | n/a |
| Sizing and tasks | Yes: 1 point (0.25 story); T1 to T7 cover AC-1 to AC-6 (T7 is AC-6) |
| **Verdict** | **READY** |

Two notes for the scrum-master and QA: (1) **AC-6 is after the merge** and does not block it (the story itself says so); NUT-246 is Done only when T7 (NUT-253) records the first and next `master` push runs, so the board must not show Done at merge. (2) The "Status: Draft" line in the description should read Ready For Dev when moved (hygiene, as in 8.19.7). Order rule: it merges before every other S3 story (D-070 (3)); it edits `ci.yml`, which AC-9 of NUT-226 will scan, and adds no session-zone pattern, so the two do not conflict. EPIC-01's file does not list it; I add it at the next EPIC-01 pass (Minor).

### 8.20.5 Ruling: story cap and NUT-246

**NUT-246 is inside the cap; no exemption is created.** `STORIES_PER_SPRINT = 10` is a capacity limit, and capacity in this project is counted in story units (D-068 (1): 0.8 stories per calendar day, 4 points = 1 story; STORY-13.03 already counts 0.5). NUT-246 is 1 point = 0.25. Counting it "outside, like defects" would set a precedent that any fixed-deadline enabler is free, and it is not needed: the sprint is inside the cap in the unit that defines it.

| | Story units |
|---|---|
| Plan rows (sprint-03-plan, line 9) | 8.75 |
| + NUT-246 | 0.25 |
| + NUT-226 AC-9 (PO expects +1 point, scrum-master confirms) | 0.25 |
| **Committed** | **9.25 of 10** |
| Room left for the Diary start | **0.75** (down from 1.25; the earlier 0.75 gap is still unallocated, so it is not extra) |

What changes: the Jira count is 11 stories in sprint 72, which is not a breach because the cap is in units. The Diary start stays a partial story, now at most 0.75, never a whole one. If the scrum-master or the team re-points NUT-226 above 3, the room shrinks by the difference.

**Escalated to master for a one-line decision-log entry** (not a PO call to record, and it fixes a reading of a CLAUDE.md setting for every sprint): "the cap `STORIES_PER_SPRINT` is measured in story units (4 points = 1 story), not in Jira item count; defects and enablers count at their points". If master prefers an item count, then NUT-246 is the eleventh item and the Diary start moves out of S3.

### 8.20.6 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master | Add sub-task T6 (AC-9 session-zone guard) under NUT-226, re-point (PO expects 3), update NUT-231's AC range in the summary to AC-1 to AC-9, then ask me to re-confirm | Major (blocks DoR re-confirmation, due before 1 Jan) |
| solution-architect | OQ-9 (poison mechanism vs the AC-9 guard) and OQ-5 (one snapshot) by Wed 30 Dec; OQ-8 non-blocking | Major (OQ-9, OQ-5), Minor (OQ-8) |
| master | Decision-log line on how the story cap is counted (8.20.5) | Minor |
| scrum-master | NUT-246 status line text and "Done only after T7" on the board; sprint-03-plan room figure 1.25 to 0.75 | Minor |
| qa-engineer | Update AC5-06 cases for the PASS/FAIL rule (FAIL at 24 h 01 min, PASS at 24 h 00 min, PASS at 8 to 13 runs, FAIL at 1 run), AC7-12 as a firm AC, AC7-14 as AC-9 cases | Minor |
| product-manager | Release plan S3 figure (already routed by the architect's session) | Minor |

### 8.20.7 NUT-226 DoR re-confirmed after T6 and the re-point (product-owner, 2026-12-22)

Checked in Jira (description updated 15:37, NUT-254, points field) and `sprint-03-plan.md` (6207f7c).

| DoR item | Result |
|----------|--------|
| Business clarity, trace | Yes (NFR-08, NFR-17, EAC-1, EAC-6, C41, #106) |
| ACs: 3 to 10, G/W/T, negatives, NFRs | Yes (9; AC-5 verdict, AC-7 non-vacuous clause and AC-9 match 8.20.1; negatives AC-2, AC-4, AC-8, AC-9 (d)) |
| Technical: Dev Context, dependencies, open questions | Yes. OQ-5, OQ-8, OQ-9 are with the architect (due Wed 30 Dec) and are not DoR gaps: they change how, not whether, an AC is met |
| UX | n/a |
| Sizing and tasks | Yes: 3 points (0.75 story); NUT-227 to NUT-231 and NUT-254 cover AC-1 to AC-9 (NUT-254 = AC-9; NUT-231 now reads AC-1 to AC-9) |
| **Verdict** | **READY** |

**Cap holds.** 8.75 (plan rows, NUT-226 at 0.5) + 0.25 (NUT-246) + 0.25 (NUT-226 2 to 3 points) = **9.25 of 10**; Diary room 0.75. The plan (6207f7c) says the same; no double count. The decision-log line on story units is still pending with master.

**Condition:** if the architect's OQ-9 or OQ-5 ruling changes AC-7, AC-9 or another AC, that returns to me and I re-confirm before 1 Jan.

### 8.20.8 Addendum: NUT-226 re-confirmed after the architect's rulings (product-owner, 2026-12-22)

Inputs: architecture v1.0.32 (section 9.7 "NUT-226 rulings", section 16), Jira NUT-226 comment 15718.

The architect ruled OQ-5 (one snapshot), OQ-8 (refuse a pooled host) and OQ-9 (server-default `TZ` poison, no third allow-list entry). All three are the routes opened in 8.20.1 and all three are closed. The Jira description now carries the architect's exact text for **AC-1, AC-4, AC-7 and AC-9**; AC-2, AC-3, AC-5, AC-6 and AC-8 are unchanged. The count stays at 9.

| AC | Change | Source |
|----|--------|--------|
| AC-1 | Adds: manifest counts and latest migration are read in the dump's snapshot (`pg_dump --snapshot`), so writes during the backup never cause a mismatch | OQ-5 |
| AC-4 | Adds a third failing input: a pooled `BACKUP_DATABASE_URL` (`-pooler.`); refusal comes before any connection and never prints the value | OQ-8 |
| AC-7 | Replaces the "architect ruling pending" clause: service container starts with `TZ: Asia/Kolkata`; the job fails unless the source is `UTC` and the new second database is not | OQ-9 |
| AC-9 | `restore.sh` is the second and last entry; `lib.sh` joins the clean files; new case `TZ: Asia/Kolkata` clean and `PGTZ: Asia/Kolkata` flagged | OQ-9 |

Also edited in Jira, not an AC: Dev Context (new bullet "NUT-226 rulings", `lib.sh` in the Create list, service container `TZ`), Testing Notes (pooled URL, write during dump, `TZ` versus `PGTZ`), Dependencies / Risks (Neon may refuse the snapshot import; fallback decided in advance, no AC change), status line.

**DoR re-check.** Business clarity and trace: yes. ACs: 9, all Given/When/Then, negatives AC-2, AC-4, AC-8, AC-9 (d), no AC added. Technical: yes, no open question (OQ-5, OQ-8, OQ-9 closed; the Neon snapshot fallback is decided and needs no AC change). UX: n/a. Sizing: 3 points holds. The architect estimates under 1 point of added work and the sub-task summaries NUT-227 to NUT-230 and NUT-254 take wording additions only; no new sub-task is needed. The scrum-master owns those summary edits, and I did not touch them. Cap unchanged: 9.25 of 10, Diary room 0.75.

**Verdict: READY (re-confirmed).** The condition in 8.20.7 is met and cleared. Story stays at Ready For Dev.

Notes for others: scrum-master, confirm the 3 points and the sub-task summary text (architecture section 16, v1.0.32). qa-engineer, update AC1-12, AC3-13, AC7-12 and AC7-14 and add the static `--snapshot` and `REPEATABLE READ` cases as the architect lists. EPIC-13's AC summary table gets the same four wording changes at the next EPIC-13 pass (Minor).

### 8.20.9 Ruling: how NUT-116, NUT-224 and NUT-225 count under D-071 (1) (product-owner, 2026-12-22)

Numbered 8.20.9 because 8.20.8 is the NUT-226 re-confirmation (the Jira description of NUT-226 cites it). Inputs: `sprint-03-plan.md` (line 13, line 45), D-071 (1), Jira NUT-116, NUT-224, NUT-225 (read 22 Dec), `gh pr view 150` (OPEN).

D-071 (1) says every item in the sprint counts at its points, no item is exempt, an unpointed item counts 0.25 until pointed, and an item Done before the sprint starts leaves the count. It has no "conservative figure" clause, so the plan's own override of NUT-116 is not allowed.

| Item | Jira | Plan has | Ruling | Reason |
|------|------|----------|--------|--------|
| NUT-116 (STORY-01.08a, In Review) | 3 points | 1 | **0.75** | Counts at its points (D-071 (1)). Jira is the source for points. If the team thinks the second merge is bigger than 3, that is a re-point by the scrum-master and the plan updates the same day (D-071 (1)(b)); the PO does not estimate it. |
| NUT-224 (DEF-043, To Do) | unpointed | 0.25 | **0.25 stays** | Unpointed counts 0.25. PR #150 is still OPEN (checked 22 Dec), so it is counted. It leaves on merge, before Thu 24 Dec (D-071 (1)(a)). |
| NUT-225 (DEF-044, Done 22 Dec) | unpointed | out | **0, correct as is** | Done before the sprint starts, so it left the count. Its unpointed status does not matter. |

**Figures.** Rows now sum to **8.5 units** (8.75 minus 0.25 for NUT-116), room **1.5**. After NUT-224 leaves on merge: **8.25 units, room 1.75**. The Diary start stays a partial story inside that room, never a whole eleventh story, and the freed units are room, not new commitment (D-071 (1)(a)). NUT-226 stays 0.75.

**Issues for other roles**

| Owner | Exact plan edit | Severity |
|-------|-----------------|----------|
| scrum-master | `sprint-03-plan.md` row 4 (NUT-116): units column 1 to **0.75**. Line 13: row list "NUT-116 1" to "NUT-116 0.75"; **8.75 units** to **8.5 units**; "1.25 of room today, 1.5 once NUT-224 is out" to "**1.5 of room today, 1.75 once NUT-224 is out**"; "After it leaves: 8.5 units" to "**8.25 units**". Line 43 (load): same totals, **room 1.5 (1.75 after NUT-224)**. Line 45: delete the sentence "NUT-116 is counted at 1 although Jira holds 3 points (0.75) ... flagged for the product-owner" and replace with "NUT-116 counts at its 3 points, 0.75 (PO ruling, consistency-report 8.20.9)". The Diary-start sizing line "0.5 to 1.25 as planned" stays; the ceiling may rise to 1.5. | Minor |
| scrum-master | When #150 merges, remove NUT-224 from the count and the room goes to 1.75 (D-071 (1)(a)); point NUT-224 at 1 if you want it to count at a figure other than the default | Minor |

### 8.20.10 NUT-246 re-confirmed after architecture v1.0.33 (product-owner, 2026-12-22)

Inputs: architecture v1.0.33 (8074071), section 9.2 "Setup-step bound" rules 3, 4 and 5, section 16 v1.0.33; Jira NUT-246 comments 15727, 15728. Amends 8.20.4.

The architect amended the C109 attempt bound (D-071 (2) Minor): both attempts share one 260 s budget (attempt 1 at most 130 s, attempt 2 the rest), the archive delete runs once per step, and the log line gains `limit`. No re-point, no AC added; the count stays at 6.

| Change in the Jira description | Source |
|--------------------------------|--------|
| AC-2: "the per-attempt `timeout --kill-after=10s 130s`" replaced by the attempt bounds, the 260 s shared budget, and "the delete runs once before the attempts and not inside the retry" (exact §16 text) | v1.0.33 |
| AC-5: appended "attempt 2's log line shows a `limit` above 130" | v1.0.33 |
| Dev Context: rules 3, 4 (network path) and 5 re-quoted from §9.2 v1.0.33; Source, Why, Decision lines, Testing Notes (new edge cases, `limit`, 270 s) and Risks (mirror slower than about 91 kB/s) updated | v1.0.33 |
| Sub-tasks line in the description: T2 wording aligned to the architect's NUT-248 summary. The NUT-248 and NUT-250 issues themselves are the scrum-master's and were not touched | v1.0.33 |

AC-1, AC-3, AC-4 and AC-6 and the other rules are unchanged.

**DoR re-check.** Business clarity and trace: yes (adds D-071 (2)). ACs: 6, 3 to 10; the two edited checks stay testable (AC-2 by shape test, AC-5 by a run log value). The negative path is still AC-5. NFR: setup-step time bound, 5 min step, 20 min job. Technical: yes, no open question; no dependency. UX: n/a. Sizing: 1 point (0.25) holds, as the architect states; the change swaps constants and adds one shape-test assertion. Cap unchanged.

**Verdict: READY (re-confirmed) at 1 point.** The "Done waits for T7" rule from 8.20.4 stands.

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master | NUT-248 summary and description and NUT-250 description to the §16 v1.0.33 wording (in progress). Check that the Sub-tasks line in the NUT-246 description still matches the final NUT-248 summary | Minor |

### 8.20.11 NUT-226 AC-6 wording: QA OQ-10 (product-owner, 2026-12-22)

Inputs: `docs/07-qa/NUT-226-test-cases.md` v0.2 (38d7f18) OQ-10, AC1-03, AC6-03; architecture 4.x trust boundary B4 ("the secret is used only in the `backup` job, never on `pull_request`") and the S6 reviewer-security line; Jira comment 15731.

**Ruling: the intent of AC-6 is the secret, not the name. No architecture ruling is needed.** Architecture B4 states the control as "the secret", the `selftest` runs on `pull_request`, and `backup.sh` reads the variable `BACKUP_DATABASE_URL`, so the self-test must set that name to its own service container's loopback URL. A literal loopback URL is not a secret and exposes nothing. The control that matters is that no `secrets.*` reaches a `pull_request` run and that the secret is not inlined into a script.

**AC-6 text now** (Jira; wording only; 9 ACs): "... `permissions: contents: read`; actions pinned to commit SHAs; the secret `secrets.BACKUP_DATABASE_URL` (and any other `secrets.*`) is referenced only in the `backup` job, passed through a step's `env:` and never written into a `run:` text; no step prints it. The `selftest` job may set the variable name `BACKUP_DATABASE_URL` as an `env:` key whose value is its own service container's loopback URL (a literal, not a secret), because `backup.sh` reads that name."

This matches QA's reading in AC6-03 and AC1-03 (a literal loopback value in `selftest` is allowed; any `secrets.*` outside `jobs.backup` fails). The `selftest` still holds no `secrets.*` and no `vars.*`. The Dev Context bullet on the self-test now says so. AC-1 to AC-5 and AC-7 to AC-9 are unchanged; points stay 3. DoR stays **READY**.

| Owner | Issue | Severity |
|-------|-------|----------|
| qa-engineer | Close OQ-10 in the test cases: AC1-03 and AC6-03 stand as written (the clarification is now the AC) | Minor |
| solution-architect | None for OQ-10. OQ-11 (guard list misses `*.yaml`, `compose.yaml`, `*.config.cjs`; zero-offset `GMT`) is still open with the architect | Minor |

### 8.20.12 NUT-226 re-confirmed after architecture v1.0.34, QA OQ-11 (product-owner, 2026-12-22)

Inputs: architecture v1.0.34 (6a985d0), section 9.7 "NUT-226 rulings" OQ-11, section 5.3 rule 2, section 16 v1.0.34; Jira NUT-226 comments 15731, 15733. Follows 8.20.8 and 8.20.11.

The architect ruled QA's OQ-11: the second-database precondition is an exact match, and the guard's input list is wider. The Jira description now carries the architect's exact text for two ACs; the count stays at 9 and the points at 3.

| AC | Change | Source |
|----|--------|--------|
| AC-7 | "a value other than `UTC`" replaced by "exactly `Asia/Kolkata` (the service container's `TZ`) for the newly created second database, so a zero-offset value such as `GMT` or `Etc/UTC` fails it" | OQ-11 |
| AC-9 (b) | Input list widened: root `*.config.{ts,mts,cts,js,mjs,cjs}`, root Compose files `{docker-,}compose*.{yml,yaml}`, and every non-Markdown file under `.github/` (recursive), with the exclusions restated. (c) stays as written; its "one fixture per new input kind" now covers the `.github/` and Compose kinds | OQ-11 |

Also edited in Jira, not ACs: status line, Source line, Dev Context (OQ-11; the alias rule: if the image reports `Asia/Calcutta`, the developer uses the reported name in both the `TZ` value and the check and tells the architect) and Testing Notes (a second database reporting `GMT` or `Etc/UTC` must fail). The sub-task issues and the Sub-tasks line are the scrum-master's and were not touched.

**DoR re-check.** Business clarity and trace: yes. ACs: 9, G/W/T, negatives AC-2, AC-4, AC-8, AC-9 (d), both edited ACs still testable (AC-7 by the precondition step, AC-9 by fixtures). Technical: yes, no open question; the alias case has a decided handling. UX: n/a. Sizing: 3 points holds; the architect's estimate is no re-point (one `-e` flag, one exact check, a wider glob and more fixtures inside T6). Cap unchanged. Minor: the AC-9 (a) parenthesis still says "non-UTC zone"; it describes the container's `TZ` and stays true, so I left the architect's text as is.

**Verdict: READY (re-confirmed).** Story stays at Ready For Dev.

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master | Sub-task summaries: NUT-229 "exactly `Asia/Kolkata`", NUT-230 "exact `Asia/Kolkata` check", NUT-254 add "`.github/` recursive, root Compose glob, `.cts`/`.cjs` configs" (architecture section 16 v1.0.34); then refresh the Sub-tasks line in the description | Minor |
| qa-engineer | Turn the OQ-11 boundaries of AC9-07, AC9-08, EX-6 into assertions; AC7-17 S2 adds `GMT` and `Etc/UTC` (must exit non-zero); AC7-18 stays the pre-build check | Minor |

### 8.20.13 NUT-246 AC-6 reworded for the dpkg-state variants, PRF-01 (product-owner, 2026-12-23)

Inputs: `docs/06-reviews/NUT-246/performance.md` PRF-01 and PRF-04/05; `docs/07-qa/NUT-246-test-report.md` residual risk 1; architecture §9.2 "Setup-step bound" rule 4 (exact key) and "After C109 lands"; Jira NUT-246 comment 15792; GitHub #161.

| Story | AC | Change | Reason | Source |
|-------|----|--------|--------|--------|
| NUT-246 | AC-6 only (AC-1 to AC-5 unchanged; 6 ACs; 1 point; still closes C109 and still post-merge, not blocking the merge) | "The next `master` push shows the hit path on every job" replaced. First `master` push: all 9 jobs green, every setup step 5 min or less, network path expected. Later pushes: every job whose key (engine and dpkg state) an earlier `master` push saved must show `path=cache attempt=1 result=ok`; a job with an unsaved key takes the network path (not a failure, still 5 min or less). Up to 3 further `master` pushes (4 in all) for each engine and key to warm. Met when every engine (Chromium, Firefox, WebKit) shows the hit path on at least one job and no job with an already saved key took the network path (that is a cache defect, to solution-architect, QLT-01). D-070 evidence term kept: reviewer-performance records setup-step time and path per job for one PR run and one `master` push run; QA carries it into the Sprint 3 regression | The key follows the cloud (AWS and Azure jobs get different keys), so "every job hits on the next push" passes by chance about 42% of the time; Firefox and WebKit have never run with the change. The "up to 3 further pushes" is my assumption: with p(AWS) about 0.4 an engine's variant is still unsaved after 3 more pushes with a chance under 5% for the rarer variant (estimate); the architect may rule a different count | PRF-01 (Minor, owner product-owner); QA residual risk 1; GitHub #161 |

Not changed here: PRF-02 (fallback-trigger count) and PRF-03 (browser step wording) stay with solution-architect. Issue for scrum-master (Minor): NUT-253 summary says "first and next `master` push runs"; align it to the new AC-6 ("first push, then up to 3 further pushes").

## 8.21 Package wording: pre-sync, post-sync and removal lines (product-owner, 2026-12-23, D-076, D-078, NUT-148)

Applied in `docs/08-sprint-reviews/sprint-02-review.md` (docs only; nobody touches Vercel).

| Line | Wording now |
|------|-------------|
| Pre-sync check | Branch Tracking says `release`; Ignored Build Step says "Only build pre-production"; never delete a Canceled or Error deployment, never empty the Deployments list |
| Post-sync check | The new deployment is Preview, and Production has no Ready deployment |
| C59 (d), amended | Remove only a READY Production deployment, after noting its time and commit. Never delete a Canceled or Error one |
| Line 38 ("Before you sync") | Now says first that no fork sync is made now (D-074, D-078) and that the one allowed test sync has its own steps; the C67 variable-name check applies "before any sync" |

Also aligned: owner-checklist "no READY Production deployment" line and P-9 carry the same removal rule.

### 8.21.1 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master / orchestrator | `docs/templates/sprint-review-package.md` pre-sync line has no owner and still carries the old wording; templates are copied, never edited in place. Update the template to the lines above before the Sprint 3 package is copied | Minor |
| solution-architect | Architecture §9.5 action 6 step 0 still needs the extended pre-sync line (gate-log D-076 condition table) | Minor |

## 8.22 Package lines per D-079 (product-owner, 2026-12-23, NUT-148)

Supersedes the `release` and pre-sync wording of 8.21 (commit `eb7e8ca`). Applied in `docs/08-sprint-reviews/sprint-02-review.md` (P-10 and owner-checklist lines 1, 3 and 4). Docs only.

| Line | Wording now |
|------|-------------|
| `release` | Exists on the fork at `23556ab`, locked. Never pushed to, synced, merged into, renamed, deleted or Promoted; not built READY in Production until G8 GO and the delivery lead's approval |
| Pre-sync check | Branch Tracking says `release`; Ignored Build Step says "Only build pre-production"; `release` is listed at `23556ab` and locked. Never touch `release`, never Promote, never delete a Canceled or Error deployment |
| Post-sync check | Unchanged: the new deployment is Preview, and Production has no Ready deployment |

### 8.22.1 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| scrum-master / orchestrator | `docs/templates/sprint-review-package.md` still carries the pre-D-079 pre-sync and "no `release` branch" wording; update before the Sprint 3 package is copied (templates are not edited by product-owner) | Minor |

## 8.23 Package per D-081 ruling 3 (product-owner, 2026-12-23, NUT-148)

| Line | Wording now |
|------|-------------|
| `sprint-02-review.md` "Build to try", P-5, P-6, P-8 to P-12, C59 line | Increment stays `23556ab` (D-075); hosted and device checks use the Preview at `01f4dcf`, which also carries NUT-246 and NUT-116 (not in this review); device results stand for `23556ab`; P-5 and P-6 point to the D-081 gate-log record; C112 and C59 shown closed; fork syncs allowed again under the standing checks. Docs only; no Critical or Major issue |

## 8.24 QA answers for NUT-255 / NUT-96 and NUT-256, and the review-template note (product-owner, 2026-12-23, NUT-255, NUT-256)

Read: QA test design `d3376de` (`NUT-255-test-cases.md`, `NUT-256-test-cases.md`), UX 4.6.1 v0.9.15 (`c82ff89`), D-082 (`d3ff9c2`), template sync note (`a296e05`). Docs only; no Critical or Major issue. QA's and UX's files are not edited.

| Ref | Question | Answer |
|-----|----------|--------|
| A-1 (NUT-255 / NUT-96) | Is "well inside 30 s" two thirds of the effective timeout? | **Confirmed.** PC-1 stands: at most 20 s at the default 30 s, 60 s under `test.slow()` (90 s), 80 s at a scoped 120 s. The 60 to 67 % band is a report note, not a fail. Keep the rule "no global timeout raise" (PC-5). No PO change to the number |
| OQ-2 (NUT-256 / DEF-046) | Wording for "tablet, keyboard open" | **No new AC ID.** The criterion is the NUT-115 AC-12 extension that UX 4.6.1 v0.9.15 already carries (Q29-AC-12 and Q29-AC-11 gain the boundary cases). QA traces N-cases to `Q29-AC-12 (as extended, DEF-046)`. Wording below. QA's suggested "14 px at every height from 300 px up" is **too wide**: it contradicts the ruled gray zone (touch, 933 to 1023 px wide, at most 500 px high is 16 px). It must carry the width condition |
| Template | Is the sync note in `docs/templates/sprint-review-package.md` (`a296e05`) wanted? | **Yes, keep as is.** It matches 8.22 and D-079 / D-081 (one sync at a time, only when the orchestrator asks; pre-sync checks named, never valued; post-sync Preview and no READY Production entry; agents never deploy). This closes the 8.22.1 issue to scrum-master / orchestrator. No change requested |

### 8.24.1 Acceptance criterion wording for DEF-046 (extends Q29-AC-12 and Q29-AC-11)

- **AC-12a (tablet, keyboard open).** Given a touch device whose viewport is **1024 px wide or more**, when the viewport is any height from 300 px up (including 500 px or less, as with a soft keyboard or a short split-screen window), then every in-scope field control computes `font-size: 14px`, line height 21 px and box height 40 px, with 8 px padding.
- **AC-12b (tablet, narrower).** Given a touch device 768 to 932 px wide and **taller than 500 px**, the same control computes 14 px.
- **AC-11a (phones keep 16 px).** Given a touch device at most **1023 px wide** and at most 500 px high (for example 844 x 390, 932 x 430, 956 x 440), then the control computes 16 px, 24 px line, 40 px box, unchanged from NUT-115 AC-11.
- **Boundary and accepted gray zone (UX W = 1023).** 1023 x 500 is 16 px; 1024 x 500 is 14 px; 1023 x 501 is 14 px. A touch viewport 933 to 1023 px wide and at most 500 px high stays 16 px by ruling; it is accepted, not a defect.
- **Negative.** No other size, line height, box height or padding changes in any cell; the 500 px height bound is unchanged.

### 8.24.2 Issues for other roles

| Owner | Issue | Severity |
|-------|-------|----------|
| qa-engineer | Reword OQ-2 in `NUT-256-test-cases.md` to trace to Q29-AC-12 / Q29-AC-11 as extended; drop "from 300 px up" without the 1024 px width condition. Add a TB cell for 933 to 1023 px wide at most 500 px high expecting 16 px if not present | Minor |

## 8.25 Sprint 2 package row 53: no mail is sent in this build (product-owner, 2026-12-24, NUT-148)

`getEmailSender()` (`src/server/services/email.ts:41`) has no caller in `src/`, so registration sends no mail and `/dev/outbox` is empty. Santhosh's D-081 B2 check passed (relayed by the coordinator). This is expected, not a defect. The first story that wires a mail is **NUT-117** (STORY-02.03a, AC-1 and AC-2; Sprint 3 plan rank 7, ahead of NUT-118).

| Line | Issue | Severity | Ruling |
|------|-------|----------|--------|
| `sprint-02-review.md`: row NUT-98 AC-3, 5 and "How to try it" step 3 | Expected a message in the test mailbox, which cannot appear before NUT-117 | Major (package wording; fixed) | Santhosh checks refusal and acceptance now. **Deferred check P-13:** mailbox contents and the 7-day listing move to the NUT-117 review (product-owner adds it to the Sprint 3 package). No AC, scope or defect change |

## 8.26 Sync checks and C23 owner line per D-083, C118 (product-owner, 2026-12-24, NUT-148)

| Line | Issue | Severity | Ruling |
|------|-------|----------|--------|
| `sprint-02-review.md` owner checklist and C23 section; `sprint-review-package.md` "How to try it" | The sync checks did not cover a variable scoped to Production (D-081 A7, SEC-01, SEC-06) | Major (package wording; fixed) | Added: the standing pre-sync line (until G8, no variable shows Production), the one-time after-sync line (Preview Ready, `/api/health` `db ok`) and the SEC-06 C23 owner line. Both new checklist items are unticked. The no-sync hold stays until QA records Part 1 Pass (D-083 (4)). No AC, scope or story change |

## 8.27 GitHub #167, account enumeration through a second sign-up or log-in (product-owner, 2026-12-27, NUT-117, NUT-257)

Read: security pre-review `pre-review-167-security.md` (branch `docs/NUT-117-167-assessment`, `7ef8d7e`), #167, NUT-117.

**Decision.** NUT-117 scope and ACs are unchanged. #167 is accepted as a Minor residual (CWE-204) while HS-6 holds, to be decided again before HS-6 is lifted and at G8. Follow-up **NUT-257** (STORY-02.14, notice mail to the existing address; EPIC-02; not planned; Done before G8) replaces one NUT-117 AC-1 clause ("no mail is sent to the existing address by this path") when it merges. It does not close the oracle. Fully uniform answers (option A) are not chosen, because they reverse OQ-1. C76 stays separate and has no Jira story (D-044 (2)).

| Owner | Issue | Severity |
|-------|-------|----------|
| product-manager | C76 retention N and privacy-page line were due at Sprint 3 planning and are not set; hard limit G8. NUT-257 is also new work against the D-068 date | Major (blocks the C76 story) |
| master | Log the acceptance of #167 (security SEC-01) under HS-6 | Minor |
| solution-architect | Add SEC-01 to threat row B1 and section 15. The SEC-12 row calls itself "the cheapest existence check left" after NUT-117; #167 needs one origin, so re-check that line. Confirm the NUT-257 wiring | Minor |
| ux-expert | Notice mail copy for NUT-257 (before Ready) | Minor |
| scrum-master | Place NUT-257 after NUT-117 and NUT-118, before G8; set points | Minor |

## 8.28 C76 story written and C120 drafted (product-owner, 2026-12-27, NUT-258, NUT-1)

Read: PRD v0.15 NFR-17, architecture v1.0.44 section 5.2, gate-log D-081 to D-084. No master record of the C76 scope at the time of writing.

**Done.** **NUT-258** (STORY-02.15, never-verified accounts deleted after 7 days; EPIC-02; 10 ACs; not planned; Done before G8), blocked by NUT-117 and NUT-119, linked to #167. It answers the 8.27 product-manager row on N and the privacy line. **C120** drafted in `c120-sync-request-draft.md`; not to be relayed before PR #164 merges and M4 is green.

| Owner | Issue | Severity |
|-------|-------|----------|
| product-manager | Accept or reject the preview limit (architecture 5.2 rule 6): a quiet preview can keep a never-verified account past day 8, while NFR-17 says every deployment that keeps accounts | Major |
| scrum-master | Place NUT-258 after NUT-117 and NUT-119, before G8; set points. The C16 daily job route was not on `master` at `01f4dcf`, so it may add to the estimate | Minor |
| scrum-master | The NUT-119 privacy draft must not include the C76 line; it ships with the purge (NUT-258 AC-10) | Minor |
| master | Log the C76 scope (about 0.5 story outside the D-068 count) | Minor |
| product-owner | C120: fill the range, migrations and new commit from git before relay | Minor |

**Update, same day (PRD v0.16, `b26bab4`).** The preview-limit row (Major) is closed: the product-manager accepted it. NUT-258 now has AC-11 (accounts made before the purge are not exempt, A-17) and the preview text on AC-5. The pre-sync line to Santhosh belongs in the first sync request that carries NUT-258, not in C120; it is noted in the C120 draft file.

## 8.29 D-085 follow-ups and DoR gaps for NUT-257 and NUT-258 (product-owner, 2026-12-27, NUT-257, NUT-258)

Read: gate-log D-085 (`1c0d179`), `sprint-03-plan.md` "Sprint 4 candidates" (`d0adcdd`), definition-of-ready.

**Done.** NUT-257: the #167 characterisation test is mandatory (new AC-7, D-085 (3)); the "C76 has no story" text is replaced by NUT-258. Points (2 and 5) are on both descriptions. C124 is recorded as product-owner's, with the D-085 (7) stop rule, on NUT-258 and in the C120 draft. The 8.28 master row is closed by D-085. **Both stories stay Draft, NOT READY.**

| DoR item not met | NUT-257 | NUT-258 | Owner |
|------------------|---------|---------|-------|
| MoSCoW priority stated | Missing | Missing | product-owner |
| Business rules (BR-IDs) listed, or "none apply" | Missing | Missing | product-owner |
| 3 to 10 ACs | Met (7) | **11**: fold AC-11 into AC-3, or a master-ruled exception. AC-10 keeps its number (D-085, C121) | product-owner |
| ACs in Given/When/Then | Met | AC-9 is not in that form | product-owner |
| Measurable NFR criteria | No time or accessibility figure for the mail path | No figure for the cost of the purge at sign-up and log-in | product-owner, solution-architect |
| Dev Context with architecture sections and source-tree locations | **No Dev Context** | Cites 5.2 only; no source-tree paths, C16 or section 8 | product-owner, solution-architect |
| Data model and API changes | Not stated (expected: none) | Met (one index migration; the cron route) | product-owner |
| Dependencies unblocked | NUT-117 (In Progress), NUT-118 | NUT-117 (In Progress), NUT-119 | delivery order |
| No blocking open question | `onExistingUserSignUp` and `after()` wiring unconfirmed | Met | solution-architect |
| UX screen or journey link, states, accessibility | Notice mail copy, UX reference and accessibility notes missing | Links SCR-32; states and accessibility notes for the added line and the log-in answer not stated | ux-expert, product-owner |
| Sub-tasks listed | Missing | Missing | scrum-master |
| Estimated | Met (2) | Met (5) | - |

## 8.30 Link to `/dev/outbox` versus the NUT-13 discoverability guard (product-owner, 2026-12-27, NUT-117, NUT-13)

**Conflict.** The NUT-13 static guard (test condition AC5-10) says nothing in `src/` links to `/dev/outbox`. ux-spec
4.8.2 and 4.9.1 require a test-mailbox note with that link while the outbox transport is active.

**Ruling: option A** (NUT-117 comment 16054). Only `src/components/auth/test-mailbox-note.tsx` may link, next to the
mailbox page itself. Conditions, checked at the NUT-117 gate: (1) exact-path exemption that fails if the file no longer
holds the link; (2) rendered tests, flag on and off, for `CheckEmail` and `UnverifiedBanner`, with the flag taken from
`isTestMailboxActive()`; (3) a plain `<a>`; (4) later screens reuse the component, and another linking file needs a new
ruling. The path string in the client bundle is accepted: the `DEV_PAGES_KEY` gate and the mailbox gate protect the
page, not the secrecy of its name. No Jira AC changes. No security view was posted before the ruling.

| Issue | Severity | Owner |
|-------|----------|-------|
| ux-spec 4.8.2 says a closed developer-key gate leads to the unknown-URL page; architecture section 8 says 401 with a password prompt | Minor | ux-expert |
| `docs/07-qa/NUT-13-test-cases.md` AC5-10 still says no link in any page; add the one exemption | Minor | qa-engineer |

## 8.31 D-086 backlog items: #172 story, C126, AC-1 note, reset limits (product-owner, 2026-12-27, NUT-260, NUT-117, NUT-1)

Read: D-086, architecture v1.0.45 section 8 "Email verification" rules 6 and 7 and section 6 "Rate limits", GitHub #172
and #173.

**Done.** **NUT-260** (STORY-02.16, #172, C125; EPIC-02; 8 ACs from the seven test cases of rule 6; Draft, unplanned,
NOT READY) is blocked by NUT-117. NUT-117 carries the non-normative AC-1 note; no AC changed. **C126 is not decided:**
the decision request to the product-manager is on #173 and NUT-1. Product-owner view: (b) "log in to finish" with
NUT-257, NUT-118 and NUT-258 (changes NUT-117 AC-3 only). No follow-up story exists yet.

**Open question (master and product-owner, needed by Tue 5 Jan):** should NUT-260 also cover `RESET_REQUEST` daily
limits (architect's numbers: `EMAIL` 10 per 24 h, hosted `GLOBAL` 20 per 24 h)? Until ruled, NUT-260 covers the resend
only.

| Issue | Severity | Owner |
|-------|----------|-------|
| `RESET_REQUEST` has hourly limits only: up to 120 reset mails a day to one address, and the mail quota can be used up | Minor (not in C125) | master, product-owner |
| Rule 6 counts refused requests, so repeated asking can keep a known address's resend refused (up to the 24 h window). Confirm it is accepted | Minor | solution-architect, reviewer-security |
| NUT-260, and a C126 follow-up story if (b) is chosen, are estimate additions not yet in the C123 count | Minor | scrum-master |

## 8.32 D-087 follow-ups: C127 story, reset limits, review line (product-owner, 2026-12-27, NUT-261, NUT-260, NUT-1)

**Done.** **NUT-261** (STORY-02.17, C127, #173; EPIC-02; Must; 9 ACs; Draft, unplanned, NOT READY) is blocked by NUT-117
and NUT-118. It supersedes NUT-117 AC-3 when merged and must be on `master` before HS-6 lifts or G8, whichever comes
first. **NUT-260** now has 10 ACs (AC-9 and AC-10: `RESET_REQUEST` `EMAIL` 10 per 24 h, hosted `GLOBAL` 20 per 24 h), is
also blocked by NUT-118, and records the D-087 (3) residual. No split now; if NUT-118 is late, AC-9 and AC-10 become
STORY-02.16b with the same C125 hard stop. The Sprint 3 review package does not exist yet; its line is in
`pending-story-notes.md`. This closes the open question of 8.31.

| Issue | Severity | Owner |
|-------|----------|-------|
| NUT-261 has no log-in step copy, including the "Forgot your password?" help line | Major (blocks Ready) | ux-expert |
| Reset numbers, notice-mail share, cap signal and residual line are not yet in the architecture (D-087 (2), (3)) | Major (blocks NUT-260 Ready) | solution-architect |
| NUT-261 and the NUT-260 reset ACs are not sized or in the C123 count | Minor | scrum-master |

## 8.33 QA-OQ-2 and the OQ-2 reload wording (product-owner, 2026-12-27, NUT-117)

**QA-OQ-2 answered:** the blocked-control rule of ux-spec 4.9.1 travels by the C75 note in `pending-story-notes.md`,
extended with its own trigger (the first story that renders any "Add food" control). For NUT-117 that clause of AC-10 is
**verified by absence** (AC10-08) plus the carried note; the banner parts of AC-10 are tested as written. **Wording:** in
NUT-117 "Rulings applied", OQ-2, "after a reload" now means a reload of `/verify-email` only (ux-spec 0.9.15, commit
`e5fc0d8`). No AC or scope change. The same correction in the architecture OQ-2 note stays with the solution-architect.

## 8.34 Architecture v1.0.46 follow-ups (product-owner, 2026-12-28, NUT-153, NUT-260, NUT-1)

- **#178 (bad Diary day, 404 on the preview):** the two owner checks and both fallbacks are on the H6b check list in
  `pending-story-notes.md`. They need NUT-153 on the preview by Wed 13 Jan. No AC or scope change.
- **NUT-260 reset limits:** the Dev Context now quotes the "Daily keys" rule (EMAIL 10 and hosted GLOBAL 20 per 24 h;
  AC-9 and AC-10 agree with it). Its mail-budget line is brought up to v1.0.46 (notice mail 10, total 90, alarm at 80 or
  more), and the architect open item is marked done. The 8.32 issue "reset numbers, notice-mail share, cap signal and
  residual line are not yet in the architecture" is closed. NUT-260 stays Draft: sizing and DoR validation are still open.
