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
