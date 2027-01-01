# Gate Log

> Append-only record of every quality-gate decision. Written by `master`.
> Format: one entry per decision, newest at the bottom, using `docs/templates/gate-record.md`.

---

## G2 – Product Definition (lean: G1 Discovery + G2 Product Definition) — 2026-12-03

- **Decision:** CONDITIONAL GO
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Attempt:** 1
- **Artefacts evaluated:** `docs/01-discovery/project-brief.md` v0.1 · `docs/02-product/prd.md` v0.2 · `docs/02-product/release-plan.md` v0.2 · `REQUIREMENTS.md` v1.0 draft (source catalogue) · `docs/03-ux/ux-spec.md` v0.6 (approved 2026-11-19, input) · Jira NUT-1 comments 13827–13832 · draft PR #1 (branch `docs/NUT-1-inception`)

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G1-1 | Goals are SMART | ✱ | ✅ | Brief §2: GOAL-01..06 each with metric, numeric target and "by" release; time-bound to releases (sprint length deliberately unset, release plan intro). GOAL-03 "by Milestone 4" is stale (see #14) |
| G1-2 | In / out of scope stated | ✱ | ✅ | Brief §4 (in, out, future); PRD §6.1 "Won't have" incl. barcode scanning, OFF text-search only |
| G1-3 | Stakeholders & personas identified | ✱ | ✅ | Brief §3 stakeholder table + roles (REQ §2.4); personas in ux-spec §2 |
| G1-4 | Requirements catalogue has IDs and sources | ✱ | ✅ | REQUIREMENTS.md IDs (owner-authored, §16 dated decisions); brief §8 index; PRD §4 new IDs cite source section ("ID added by PM from REQ §x", ASM-SP-06). Sample: SHR-01a, LOG-UI-14, CAL-07, WAT-07, IMP-06, ACT-05, ADM-04 all present in REQUIREMENTS.md |
| G1-5 | Business rules captured | | ✅ | Brief §5 BR-001..013; PRD §10 maps each BR to FRs |
| G1-6 | Open questions have owners | | ✅ | Brief §9 OQ-01..05, PRD §12 OQ-01..07: owner Santhosh, latest-useful dates, recommendation = working assumption |
| G1-7 | Assumptions labelled | | ⚠️ | Brief §6 ASSUMPTION-01..05, PRD §8 A-01..11 labelled. Brief ASSUMPTION-03 (MFP exports committable) is wrong: exports are personal data and gitignored (PRD §11 row 22, §13) → C3 |
| G2-8 | Every FR traces to a brief goal | ✱ | ✅ | PRD §4: 127 FR rows (counted: 89 Must, 35 Should, 3 Could), each with GOAL-0x; PRD §10 goal → FR → epic table. Trace sample forward: GOAL-01 → LOG-07 → EPIC-07 → S7; GOAL-05 → SHR-03 → EPIC-11 → S15. Backward: LOG-UI-12 → GOAL-04; ADM-05 → GOAL-06/03. Story/AC/test links do not exist yet (G4) |
| G2-9 | NFRs quantified | ✱ | ✅ | PRD §5 NFR-01..20: every row has a numeric threshold and a measurement method (e.g. NFR-01 LCP p75 ≤ 2.0 s, NFR-11 p95 ≤ 500 ms, NFR-17 export ≤ 60 s) |
| G2-10 | MVP scope explicit with MoSCoW | ✱ | ✅ | PRD §4 Pri + Rel·Sprint per FR; §6.1 MVP = S1-S11, v1.0 = S12-S17; ASM-SP-01 |
| G2-10a | Release summary table well formed | | ⚠️ | PRD §6.1 table: rows have 5 cells under a 6-column header, so FR counts sit under the wrong MoSCoW columns (MVP Must shows under "Contents"). Per-FR data is correct; summary is misleading → C2 |
| G2-11 | Success metrics defined | ✱ | ✅ | Brief §2 + PRD §3 (leading/lagging, measured-by) |
| G2-12 | Epics outlined | | ✅ | PRD §7 EPIC-01..13 with FRs, release, ~St, RICE |
| G2-13 | Release plan present | | ✅ | `release-plan.md` v0.2: 17 vertical-slice sprints, screens to try per sprint (D-001), preview dependency (D-002), feedback handling (D-003) |
| G2-14 | No contradiction with the brief | | ⚠️ | Brief not updated after PRD v0.2: ASSUMPTION-03; §3 "approves G2, G4, G8 and every sprint" (superseded by D-003); GOAL-03 "Milestone 4" (milestones are now epic groups, FDB-07 in S13); GOAL-06 WCAG 2.1 AA vs NFR-05 2.2 AA (stricter, UX A-12); §8 gap 4 resolved by PRD → C3 |
| G2-15 | Internal consistency of plan | | ⚠️ | FDB-09 (S4) fit criterion "public edits audit-logged" while ADM-02 audit log ships S5; release plan §3 note says admin public-food editing is built in S4. Public-DB writes without audit log would breach BR-012 on the preview → C4 |
| G2-16 | Source discrepancies reconciled | | ✅ | PRD §11: 24 rows, all resolved except row 12 (30-day deletion grace) → OQ-05 / RISK-009 |
| G2-17 | Plan size vs estimate given to sponsor | | ⚠️ | See note below → RISK-001, C1 |
| G2-18 | Must share of effort | | ⚠️ | PRD §6.1: Must ≈ 87% of MVP effort, 59% of v1.0, vs ≤ ~60% guideline; owner's priorities make 97/127 FRs Must before lowering → RISK-002 |

**Note: 17 sprints against the 8 sprints originally estimated to Santhosh.** The release plan needs 17 sprints (~170 stories at 10 per sprint; MVP alone is S1-S11, ~109 stories). The 8-sprint figure was the estimate originally given to Santhosh (relayed by the orchestrator; it is not recorded in any repo artefact), so the plan is ~2.1× that estimate, and even the MVP (11 sprints) exceeds it. The PRD §6.1 cut ladder (LOG-19, CAL-07, LOG-UI-06, LOG-SRC-05, WAT-06, ACT-04, PWA-02, FDB-12, PRG-01, ADM-04, LOG-UI-11) totals ~13.5 stories, about 1.4 sprints: it protects velocity but **cannot** close the gap. Even dropping every Should FR leaves ~131 stories (~13 sprints), and MVP Musts alone are ~95 stories (~9.5 sprints). Reaching 8 sprints would require cutting Must scope or changing the release definition. That is a scope and timeline decision for Santhosh, not for master (Arbitration rule 4), so no scope is cut here. Velocity of 10 stories per sprint is also unproven. The trade-off goes to Santhosh as condition C1 and is tracked as RISK-001. It does not block G2 because the plan is honest, sized, traceable and ordered by value, with the primary outcome (GOAL-01/02) first.

**Conditions / remediation**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C1 | product-manager | `docs/08-sprint-reviews/sprint-01-review.md` (section supplied to product-owner) + `release-plan.md` | Present the 17-vs-8-sprint trade-off to Santhosh with sized options, e.g. (a) keep 17 sprints; (b) release the MVP (S1-S11) and re-plan v1.0 later; (c) a Must-level cut list to a stated sprint count; plus the cut-ladder effect (~1.4 sprints). Re-baseline the plan with measured velocity after Sprint 2 and record his choice via a decision-log proposal | Sprint 1 review (CR-01); re-baseline by Sprint 2 review |
| C2 | product-manager | `docs/02-product/prd.md` §6.1 | Fix the release summary table so Must / Should / Could / Won't counts sit in the right columns (MVP Must 69 FRs + 9 enablers ~95 st, Should 18 ~14.5 st; v1.0 Must 20 + 3 enablers ~35.5 st, Should 17 ~24.5 st; Later Could 3) | Before G4 |
| C3 | business-analyst | `docs/01-discovery/project-brief.md` | Correct ASSUMPTION-03 (synthetic/anonymised fixtures only); update §3 approval line to D-003; GOAL-03 "by" to v1.0 (S13); GOAL-06 to WCAG 2.2 AA; mark §8 gap 4 resolved | Before G4 |
| C4 | product-owner | Epic EPIC-04 / sprint S4-S5 stories | Ensure no public-DB write path is usable on the preview before the ADM-02 audit log exists: either ship ADM-02 in S4 with FDB-09/FDB-13 public editing, or keep admin public editing disabled until S5 (BR-012) | G4 |
| C5 | solution-architect | `docs/04-architecture/architecture.md` + ADRs | Validate NFR-11, NFR-12 and A-06 against Neon free tier; write the one-time Vercel + Neon preview setup steps (D-002, RISK-008); record hosting and external-data licence constraints for OQ-04 (RISK-005) | G4 |

**Risks registered:** RISK-001 … RISK-009 (`docs/00-governance/risk-register.md`)
**Decisions recorded:** D-001, D-002, D-003, ASM-SP-01 … ASM-SP-07 (`docs/00-governance/decision-log.md`)
**Rationale:** Every mandatory G1 and G2 item passes with file-level evidence: SMART goals, explicit scope, stakeholders and personas, an ID'd catalogue, 127 FRs each traced to a goal, 20 quantified NFRs and an explicit MVP with MoSCoW. The open items are consistency and planning-realism issues, not gaps in definition. They are owned conditions due at G4 or at the first sprint review. The largest is the 17-vs-8-sprint gap, which only the sponsor can resolve.

---

## G2 – Product Definition (lean: G1 Discovery + G2 Product Definition) — re-evaluation after D-004 — 2026-12-03

- **Decision:** CONDITIONAL GO
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Attempt:** 2 (re-confirmation after the scope and date change D-004; supersedes attempt 1's planning items)
- **Artefacts evaluated:** `docs/02-product/prd.md` v0.3 and `docs/02-product/release-plan.md` v0.3 (commit ca95651) · `docs/01-discovery/project-brief.md` with C3 fixes (commit 730e23f) · `REQUIREMENTS.md` v1.0 draft · attempt-1 record above · Jira NUT-1 comments to 13833

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| 1 | Goals SMART | ✱ | ✅ | Brief §2 unchanged in form. Release dates are now set: v1.0 G8-ready 15 Jan 2027 (release plan header) |
| 2 | In / out of scope stated | ✱ | ✅ | PRD §6.1: v1.0 / v1.1 deferred / Later / Won't; release plan §2, §6 |
| 3 | Stakeholders & personas | ✱ | ✅ | Unchanged (brief §3 updated for D-003; ux-spec §2) |
| 4 | Catalogue IDs and sources | ✱ | ✅ | 3 new split IDs cite their parent: FDB-16 (from FDB-08), FDB-17 (from FDB-09), AUTH-13 (from AUTH-09, UX A-27) |
| 5 | Every FR still traced | ✱ | ✅ | Script check: all 130 PRD FR IDs appear in the PRD §10 goal → epic table, each with a GOAL-0x; 0 missing |
| 6 | NFRs quantified and valid for v1.0 | ✱ | ✅ / ⚠️ | All 20 still have numeric thresholds; PRD §5 intro scopes NFR-01/02/13/17 parts to v1.1. **But** NFR-09's CI journey "register → log food → **copy day → share**" uses deferred FRs (LOG-14, SHR-*), so it cannot be met at the v1.0 G8 → C7 |
| 7 | MVP / release scope explicit with MoSCoW | ✱ | ✅ | PRD §4 Rel·Sprint per FR; §6.1 table now well formed (C2 closed) |
| 8 | Success metrics | ✱ | ✅ | PRD §3 states which goals v1.0 serves and that GOAL-04/05 are v1.1 |
| 9 | Kept scope is a coherent, usable app | | ✅ | v1.0 = register/verify/reset → onboarding + editable targets → personal foods + INDB/IFCT search → free-text logging with picker and review → diary with summary, edit/undo, copy yesterday, source badge → phone layout → export/delete. The primary outcome (`Chapathi 2, Dal 1 cup` against personal targets) is complete. Exercise row = 0, public DB read-only (no admin writes, so FDB-05/06, ADM-02 and FDB-17 deferral is consistent; attempt-1 C4 closed by design) |
| 10 | Kept scope internally consistent | | ⚠️ | LOG-10 (v1.0 · S7) fit criterion "USDA-only food appears in My Foods", but USDA/OFF search (FDB-16) is v1.1. In v1.0 the external tier is INDB/IFCT, so the fit criterion must say so → C7 |
| 11 | v1.1 deferred list complete with reasons | | ✅ | Release plan §6 lists 72 FRs; script check: identical to the PRD's non-v1.0 set (0 missing, 0 extra), every row has a reason. Note: 3 are "Later" COULDs, not v1.1 (§6 title says v1.1); cosmetic |
| 12 | D-001 working screens every sprint | | ✅ | Release plan §3: S1–S8 each name SCR screens to try (S1 Register/Log in/shell/empty Diary … S8 phone layout, My data, deletion banner). Sprint FR lists match the PRD's sprint column for all 58 FRs (script grouping) |
| 13 | Plan honestly achievable, not just bigger sprints | | ⚠️ | Sprints hold 9–10 stories (sum 76 = PRD v1.0 ~St). Not bigger sprints, but **shorter** ones: 5 calendar days, including weekends and the Christmas/New Year period, relying on parallel branches that are not yet proven. PM states even odds for the full list (PRD §6.1 "Honest assessment"). Honest and controlled (S2 re-forecast 17 Dec, ladder L1–L3, blocker-level escalation), but not assured → RISK-001 stays 🔴, C8 |
| 14 | Cut ladder respects safety and legal Musts | | ⚠️ | L2 cuts AUTH-09 export/deletion (BR-011, DPDP/GDPR). Master position: the team may not apply L2's AUTH-09 or any L3 item without a recorded Santhosh decision, and AUTH-09 only with OQ-05 answered (RISK-009) → C8 |
| 15 | No contradiction with the brief | | ⚠️ | Brief C3 fixes applied (ASSUMPTION-03, D-003 line, WCAG 2.2, gap 4), but GOAL-03's "by" became "v1.0 release" with FDB-05 = 0 duplicates and the MFP seed of 194 foods. Both are v1.1 under D-004; GOAL-04/05 "v1 release" is now ambiguous → C6 (same stale-brief pattern as attempt 1) |
| 16 | Brief gap 5 (MFP fixtures) settled | | ✅ | PRD §11 row 22 ("Not committed; synthetic fixtures"), ASM-SP-07, IMP-02 fit criterion, brief ASSUMPTION-03, `.gitignore`. Recorded as D-005; REQUIREMENTS.md §5.1 line is superseded (owner to update the text) |
| 17 | Attempt-1 conditions | | ✅ / ⚠️ | C1 closed: the sponsor decided (D-004). C2 closed: table fixed and counts verified. C3 closed, but a new stale item appeared (→ C6). C4 closed: no public-DB writes in v1.0. **C5 open** (architect, G4) |

**Count reconciliation.** v0.2 had 127 FRs; v0.3 has 130. Script diff: 0 removed, 3 added: **FDB-16** (OFF/USDA live search, split from FDB-08), **FDB-17** (admin public-food CRUD, split from FDB-09) and **AUTH-13** (deletion reminder email, split from AUTH-09). All three are deferred to v1.1, and their parents are narrowed in v1.0. This is a split, not new scope. Breakdown: v1.0 58 FRs (56 Must ~68.5 st, 2 Should ~1.5 st) + 6 enablers ≈ 76 stories. v1.1 69 FRs (35 Must ~50 st, 34 Should ~38 st). Later 3 COULDs. 58 + 69 + 3 = 130 ✅. The "72 deferred" figure counts v1.1 and Later together.

**Note: plan size against the sponsor's date.** Attempt 1 recorded 17 sprints against the 8 originally estimated. D-004 is the sponsor's own trade-off: 8 sprints and a smaller v1.0. Master does not re-open that choice. The residual risk is pace, not size. The S2 checkpoint on 17 Dec is the control point: if the re-forecast projects past 15 Jan, it comes to master as a blocker-level item with ladder options, and only Santhosh can choose L2's AUTH-09 or any L3 cut.

**Conditions / remediation** (open after attempt 2; C1–C4 closed)
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C5 | solution-architect | `docs/04-architecture/architecture.md` + ADRs | (carried from attempt 1) Validate NFR-11, NFR-12 and A-06 on the Neon free tier; write the one-time Vercel + Neon preview setup steps (D-002), needed by 12 Dec; record the INDB/IFCT and Vercel licence constraints (OQ-04); define the INDB/IFCT load format early (RISK-011) | G4 |
| C6 | business-analyst | `docs/01-discovery/project-brief.md` §2 | Re-time the goals to D-004: GOAL-03 split into v1.0 (INDB/IFCT loaded, 0 unsourced reference rows, as PRD §3) and v1.1 (FDB-05 0 duplicates, MFP seed 194 foods); GOAL-04 and GOAL-05 "by" → v1.1 | Before G4 |
| C7 | product-manager | `docs/02-product/prd.md` §4.6, §5 | (a) Restate the LOG-10 fit criterion for v1.0: an INDB/IFCT food chosen is copied to My Foods (USDA case moves with FDB-16). (b) Restate the NFR-09 v1.0 CI journey without deferred FRs, e.g. register → onboarding → log by free text → copy yesterday → export; the share/copy-day journey applies from v1.1. (c) Nits: PRD §11 row order (25 before 24); §13 still asks the BA for the ASSUMPTION-03 fix, which is done; release plan §6 title covers 3 Later items | Before G4 |
| C8 | scrum-master | Re-forecast record (sprint-02 review / NUT-1 comment) | On Thu 17 Dec, re-forecast from actual story-gate throughput of S1–S2 and state the projected end date. If it is past 15 Jan, raise it at once to master as a blocker-level item with ladder options. L1 may be applied by the team with a decision-log entry. L2 (AUTH-09) and L3 need a recorded Santhosh decision; AUTH-09 also needs OQ-05 | S2 end (17 Dec 2026) |

**Risks registered / updated:** RISK-001 revised (still 16 🔴, now a pace risk), RISK-002 revised, RISK-005 revised (OFF/USDA out of v1.0), RISK-009 raised to 12 🟡 (G8 date = OQ-05 deadline), new RISK-010 (PM RISK-P9, deferred-goal expectations, 9 🟡), new RISK-011 (INDB/IFCT files, OQ-09, 9 🟡)
**Decisions recorded:** D-004, ASM-OQ-08, OQ-09 (dependency), D-005 (gap 5 arbitration)
**Rationale:** Every mandatory item still passes on v0.3. All 130 FRs are traced, the 3-FR increase is fully explained by splits, the deferred list matches the PRD exactly with reasons, and the kept scope is a coherent app that delivers the primary outcome with working screens every sprint. The open items are two fit criteria that reference deferred features, one stale brief goal, the architect's G4 work and a hard re-forecast control on a schedule the PM honestly rates at even odds.

---

## G2 – Product Definition (lean: G1 Discovery + G2 Product Definition) — re-evaluation after D-006..D-011 — 2026-12-03

- **Decision:** CONDITIONAL GO
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Attempt:** 3 (re-confirmation on PRD and release plan v0.5; supersedes the planning items of attempt 2)
- **Artefacts evaluated:** `docs/02-product/prd.md` v0.5 and `docs/02-product/release-plan.md` v0.5 (commit 1980d00) · `docs/01-discovery/project-brief.md` (commits 33dff33, 0081b70) · `docs/04-architecture/architecture.md` v0.2 + ADR-001..006 (commit 0c20ac4) · GitHub issues #2–#4 (open, `architecture`) · attempt-2 record above

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| 1 | Goals SMART | ✱ | ✅ | Brief §2: GOAL-01 now ≥ 95% / ≤ 20 s (D-006); GOAL-03/04/05 split into v1.0 and v1.1 rows (C6). Dates in the brief still say 15 Jan → #14 |
| 2 | In / out of scope stated | ✱ | ✅ | PRD §6.1 (v1.0 invite-only, D-010), release plan §2, §6 |
| 3 | Stakeholders & personas | ✱ | ✅ | Unchanged |
| 4 | Catalogue IDs and sources | ✱ | ✅ | New TGT-07 cites D-007; BR-014 added to the brief |
| 5 | Every FR traced | ✱ | ✅ | Script check: all 131 PRD FR IDs appear in PRD §10 with a GOAL-0x; 0 untraced |
| 6 | NFRs quantified | ✱ | ✅ | NFR-01..20 numeric. NFR-09 v1.0 journey now uses only v1.0 FRs; NFR-11 95% defined per meal; NFR-15 adds dietitian sign-off (D-008). NFR-12 / A-06 still say 0.5 GB and storage-bound, but architecture §9.4 shows 1 GB and compute-bound (~30–50 DAU) → C10 |
| 7 | Release scope explicit with MoSCoW | ✱ | ✅ | PRD §4 Rel·Sprint; §6.1 table matches the script counts (57 Must + 8.5 enablers ~79 st; 2 Should ~1.5 st) |
| 8 | Success metrics | ✱ | ✅ | PRD §3; D-009 quality-only |
| 9 | Kept scope coherent and usable | | ✅ | v1.0 adds TGT-07 (safety rule) and keeps LOG-20/15, LOG-UI-09, UI-CAP-02 (D-011). Primary outcome intact; export/deletion fixed in scope (L2 removed, D-010) |
| 10 | v1.1 deferred list complete | | ✅ | Release plan §6 (now titled "and Later") = PRD non-v1.0 set: 72 IDs, 0 missing, 0 extra, each with a reason |
| 11 | D-001 working screens every sprint | | ✅ / ⚠️ | S1–S9 each name SCR screens. Sprint FR lists match the PRD for all 59 FRs (script grouping: S1 9.5 … S9 3, total 80.5). **But** the S2 slice and screens still promise "date arrows" and "SCR-11 date picker", while LOG-03 moved to S5 and CAL-01/05/06 to S8 → C10 |
| 12 | Plan honestly achievable, not bigger sprints | | ⚠️ | S1–S8 at 9–10 stories, S9 at 3; no sprint enlarged (release plan rule 5). Honest: PM states about even odds, the S9 buffer, and the parser as the biggest technical risk. Not assured: 5-day sprints through the holidays, parallel branches unproven, ~99% Must → RISK-001 stays 🔴, C8 |
| 13 | Cut ladder respects safety and legal Musts | | ✅ | L2 (cutting AUTH-09) removed by D-010. New L1 cuts CAL-06/LOG-UI-08 as FRs, but NFR-05 (keyboard, no colour-only meaning) still applies to the plain picker and plain-text Remaining. L2 (primary-outcome cuts) and re-deferring the S9 FRs are Santhosh decisions |
| 14 | No contradiction with the brief | | ⚠️ | C6 done (GOAL-03/04/05 split). Brief still dates v1.0 to 15 Jan (GOAL-03 "By" column, the D-004 paragraph, §9 OQ-04 follow-up "before G8 (2027-01-15)"); D-011 moved G8-ready to 19 Jan → C11 (minor) |
| 15 | Architecture alignment (C5) | | ✅ / ⚠️ | C5 met: §9.4 free-tier validation (NFR-11 feasible warm; A-06 storage 2× safe; compute is the limit), §9.5 preview setup matching D-002a, §9.6 licence constraints, ADR-006 load format and licence gate. Architecture v0.2 was written against PRD v0.3: coverage matrix §14 lists 58 FRs, no TGT-07, no S9 → C9 (G4) |
| 16 | Sequencing at the data boundary | | ⚠️ | Foods from INDB/IFCT are logged from S5 (LOG-18, LOG-12), but LOG-10 (copy to personal DB, BR-006) is S7 and LOG-SRC-04 (source snapshot, BR-005) is S8. The first S5 diary entries could break BR-005/BR-006 unless the stories handle it → C12 (G4). This was already present in v0.3; I missed it in attempt 2 |
| 17 | Attempt-2 conditions | | ✅ | C5 closed (#15). C6 closed (brief §2 split). C7 closed (LOG-10 restated for INDB/IFCT; NFR-09 journey; §11 row order; §13; release plan §6 title). C8 kept, re-targeted to 19 Jan |
| 18 | Licence gate for real Indian data | | ⚠️ | D-010 "checked and recorded" must include ICMR-NIN written permission for IFCT 2017 (and INDB, largely IFCT-derived) before real data is loaded (architecture §9.6, ADR-006, issue #4). Until then S5 runs on the synthetic reference CSV → RISK-005, human action H4 |

**Count reconciliation.** v0.3 had 130 FRs; v0.5 has **131**. Script diff: 0 removed, 1 added: **TGT-07** (the D-007 safety rule; ID added by the PM). Breakdown:
- **v1.0:** 59 FRs (57 Must ~70.5 st, 2 Should ~1.5 st) + 8.5 enabler stories = **~80.5 stories** (S1–S8 77.5 + S9 3).
- **v1.1:** 69 FRs (35 Must, 34 Should).
- **Later:** 3 COULDs.

59 + 69 + 3 = 131 ✅. Against v0.2's 127, the 4 extra IDs are the splits FDB-16, FDB-17 and AUTH-13, plus TGT-07. The "58 kept" in earlier messages and in architecture §14 is v0.3's figure and is now stale (C9).

**Note: plan against the sponsor's date.** D-011 is the sponsor's own trade: he kept the scope and moved the date (G8-ready Tue 19 Jan 2027). Master does not re-open it. The plan does not reach the date by enlarging sprints: S1–S8 stay at 9–10 stories and the extra work sits in a short S9, which is also the only slack. The PM's "about even odds" is accepted as an honest judgement, not as assurance. The 17 Dec re-forecast (C8) is the control point. Re-deferring the S9 FRs (reversing D-011) or applying L2 needs a recorded Santhosh decision.

**Conditions / remediation** (open after attempt 3; C1–C7 closed)
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C8 | scrum-master | Re-forecast record (sprint-02 review + NUT-1 comment) | Thu 17 Dec: re-forecast from S1–S2 story-gate throughput and state the projected date against **Tue 19 Jan**. If it is past 19 Jan, or fewer than 8 stories passed the gate in S2, raise it at once to master as a blocker-level item with options. L1 may be applied with a decision-log entry. L2 and re-deferring S9 FRs need a recorded Santhosh decision | S2 end (17 Dec 2026) |
| C9 | solution-architect | `architecture.md` §14 coverage matrix (and §4/§5 where needed) | Bring the architecture to PRD v0.5: add TGT-07 (component and config threshold), map 59 v1.0 FRs, reflect S9 and the moved sprints (AUTH-05 S4; LOG-03 S5; CAL S8) | G4 |
| C10 | product-manager | `prd.md` NFR-12, A-06, NFR-08; `release-plan.md` §3 S2 row | (a) NFR-12 / A-06: Neon Free 1 GB; compute (100 CU-h) is the binding limit; ~30–50 DAU; triggers as architecture §9.4. (b) NFR-08: accept the 3–5 min free monitor interval or budget a 1-min one (architecture §15). (c) S2 slice and screens text: remove the date arrows and SCR-11 picker (now S5/S8) or move LOG-03/CAL back | Before G4 |
| C11 | business-analyst | `project-brief.md` §2, §9 | Replace the v1.0 date 15 Jan with Tue 19 Jan 2027 (D-011) in the GOAL-03 "By" column, the D-004 paragraph and the OQ-04 follow-up; keep 15 Jan only as the dietitian target (D-008) | Before G4 |
| C12 | product-owner | EPIC-06/07 stories for S5 | The first diary entries (S5, LOG-18/LOG-12) must store the nutrient snapshot and source path (BR-005) and copy a chosen INDB/IFCT food to My Foods (BR-006), or the S5 stories must state the interim behaviour and its retrofit explicitly. Apply D-012 (UX §7 / ADR-003 take precedence over coding-standards §10 examples) | G4 |

**Human-pending actions tracked to G8** (owner Santhosh; agents never do them; orchestrator reminds)
| # | Action (architecture §9.5) | Needed by | Risk |
|---|----------------------------|-----------|------|
| H1 | Fork to `sanprojects76/Nutrelia-App`, Vercel project `nutrelia` (Production Branch `release`), Neon native integration (Preview + Development) | Tue 8 Dec | RISK-008 |
| H2 | Preview environment variables; Vercel Authentication on; sign in on phone | Thu 10 Dec | RISK-008 |
| H3 | Resend account and API key in Preview; `EMAIL_TRANSPORT=resend` | Tue 15 Dec | RISK-008 |
| H4 | INDB/IFCT data files (OQ-09) **and** licence evidence: ICMR-NIN written permission for IFCT 2017, Anuvaad terms for INDB (D-010) | Tue 22 Dec | RISK-011, RISK-005 |
| H5 | Dietitian validates the target constants in writing (D-008). **G8 condition** | target Fri 15 Jan; before Tue 19 Jan | RISK-012 |
| H6 | Sentry project, alert test, uptime monitor, read-only backup role + `BACKUP_DATABASE_URL`, `age` key pair (NFR-08/13 evidence for G8) | Wed 13 Jan | RISK-008 |

**G8 notes (carried):**
- v1.0 is personal, non-commercial and invite-only (D-010). A legal review is required before any public launch, and any public or commercial launch reopens hosting, licence and legal decisions.
- H5 must be done, or Santhosh must record a written acceptance of unvalidated targets, before G8 can pass.
- Real reference data ships only with H4 evidence on record.

**Risks registered / updated:**
- **Revised:** RISK-001 (still 16 🔴, now against 19 Jan), RISK-002, RISK-003 (compute-bound, invite-only → 6 🟢), RISK-005 (IFCT/NIN permission, 12 🟡), RISK-007 (→ 8), RISK-008 (H1–H3, H6), RISK-009 (legal before public launch → 8), RISK-010, RISK-011.
- **New:** RISK-012 (dietitian, PM RISK-P10, 12 🟡), RISK-013 (parser 95%, PM RISK-P11, 12 🟡), RISK-014 (CI minutes, issue #3, 9 🟡).

**Decisions recorded:** D-002a, D-006, D-007, D-008, D-009, D-010, D-011 (Santhosh, relayed by the coordinator) and D-012 (master: standards precedence). D-005 is kept.

**Rationale:** All mandatory G1 and G2 items pass on v0.5. The FR count rose by exactly one documented ID (TGT-07), traceability and the deferred list are complete, every sprint delivers screens, and no sprint was enlarged to absorb the sponsor's decisions. The open items are alignment fixes due at G4 (architecture coverage, NFR-12/08 text, the S2 screens text, brief dates, S5 data sequencing), the 17 Dec re-forecast control, and six human actions outside the team's control. Two of the human actions (H4, H5) can decide G8.

---

## G4 – Backlog Ready (lean: G3 Solution Design + G4 Backlog Ready) — 2026-12-03

- **Decision:** CONDITIONAL GO
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Attempt:** 1
- **Artefacts evaluated:** `docs/04-architecture/architecture.md` v1.0.1 (890b398) + ADR-001..006 · `docs/03-ux/ux-spec.md` v0.7 (3850276) · `docs/02-product/prd.md` v0.6 and `release-plan.md` v0.6 (7122a55) · `docs/01-discovery/project-brief.md` (0abb5d7) · `docs/05-backlog/backlog.md`, `consistency-report.md` (update 2), `sprint-01-plan.md`, `epics/EPIC-01..08, 13` (5bda859, 6791ae3) · `docs/standards/definition-of-ready.md`, `coding-standards.md` · Jira NUT-2..NUT-10 (epics), NUT-11..NUT-19 (S1 stories, Ready For Dev, sprint "NUT Sprint 1"), PO DoR verdict comments 13864–13872, NUT-1 comment 13873 · GitHub issues #2–#5, draft PR #1

**Script checks (Node, 2026-12-03):** PRD v0.6 §4 rows marked `v1.0 · S<n>` = 59; architecture §14 lists 59, 0 missing, 0 extra, sprint identical for all 59. Architecture §7 has one row for each of NFR-01..20. UX §9 covers 59/59 v1.0 FRs after expanding ranges. Every risk: P × I = score.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G3-1 | Architecture addresses every FR and NFR (coverage table) | ✱ | ✅ | Architecture §14: 59/59 v1.0 FRs with component and sprint (script above); §7: NFR-01..20 each with tactic, component, verification; enablers mapped incl. the S6 backup job (§9.7) |
| G3-2 | ADRs for significant decisions, alternatives considered | ✱ | ✅ | ADR-001..006 all Accepted, each with Options A–C and consequences (ADR-006 "licence evidence pending", correctly gated by H4). The backup design (§9.7) is reversible and lives in the architecture; no ADR needed |
| G3-3 | Security and data-protection approach defined | ✱ | ✅ | Architecture §8: deny-by-default guards, session-only `userId`, Argon2id, CSP/HSTS, secrets via env + Gitleaks, STRIDE table B1–B5 incl. the backup boundary; DPDP/GDPR baseline (consent, minimisation, export/erasure, breach line); §5.2 classification and retention; ADR-002 |
| G3-4 | UX covers every user-facing FR with all states | ✱ | ✅ | UX §9: 59/59 v1.0 FRs (FDB-08 correctly marked data setup); §6 screen specs; §6.T designs every TGT-07 state with copy and a11y (F-01 closed); stories carry default/loading/empty/error/success (backlog standing rules; NUT-17 "UX References") |
| G3-5 | Accessibility target stated | ✱ | ✅ | UX §8 WCAG 2.2 AA project-wide; NFR-05; architecture §13 axe at 360/1440 px; NUT-16 thresholds (0 serious/critical) |
| G3-6 | Technical risks logged | | ✅ | Architecture §15 (14 rows); GitHub issues #2 (Neon compute), #3 (CI minutes), #4 (licence), #5 (tech-debt); RISK-003, 005, 008, 013, 014 |
| G3-7 | Test strategy present | | ✅ | Architecture §13: unit/integration (real Postgres, cross-user test per repository function)/e2e/non-functional/static levels, synthetic data rules (D-005), coverage targets |
| G3-8 | UX ↔ architecture conflicts resolved | | ✅ / ⚠️ | Architecture §12 (20 rows) and UX §9.1 acknowledge rows 10, 11, 13, 14, 15 (F-03 closed); TGT-07 rulings A-29/A-31 agreed. Open Minor: F-15 (UX §9.1 to state Water and Sharing tabs are not rendered in v1.0; PO decision already taken) → C16 |
| G4-1 | PO consistency report shows no Critical issues | ✱ | ✅ | `consistency-report.md` update 2: 0 Critical, 0 Major open; F-01, F-04 (Major) closed; open Minors F-05..F-09, F-15, F-16 (owned) |
| G4-2 | Every sprint-1 story meets DoR 100 % | ✱ | ✅ | NUT-11..19: PO verdict "READY" on each (comments 13864–13872; AC fixes in NUT-13, 17, 18, 19); all nine in "Ready For Dev". Master sample of NUT-17 against every DoR line: user-story form, trace (AUTH-01/02, NFR-03/04/05/10, BR-010/013, parent NUT-3), Must, 10 ACs in Given/When/Then with 5 negative paths, measurable NFRs (cookie flags, Argon2id params, origin rejection), Dev Context citing ADR-002 and architecture §4/§5.1/§8/§10, data model and files, dependencies as Jira links, UX SCR-02 with states and a11y, 8 points, 6 sub-tasks |
| G4-3 | Stories trace to FRs and epics | ✱ | ✅ | Each S1 story names its FR/NFR and has an epic parent (NUT-2/3/4); consistency report §4a "S1 stories trace to an epic and an FR or NFR: PASS"; epics map 59/59 v1.0 FRs, each to exactly one epic (check 1) |
| G4-4 | Dependencies sequenced | | ✅ | Sprint plan critical path matches the Jira "is blocked by" links (consistency report §4a; NUT-17 links to NUT-12/14/15 and to NUT-18/19 verified). Cross-sprint sequencing table (report §3) has no unresolved forward dependency |
| G4-5 | Sprint goal stated | | ✅ | `sprint-01-plan.md`: tester registers (18+ only), logs in on phone or laptop and lands on the real shell with an empty Diary; screens to try listed (D-001) |
| G4-6 | Capacity plausible | | ⚠️ | 9 stories / 43 points against a 10-story ceiling and no velocity history; 8 of 9 stories on one sequential critical path; two day-one spikes. The scrum-master says so himself and has a cut order (01.03 → S2; 01.06 AC-4/5; 02.01 AC-3/4) that keeps the sprint goal. Plausible only with the cut order used early → C14, RISK-015 |
| G4-7 | G2 conditions C9–C12 closed | | ✅ | See below |
| G4-8 | Standards current with approved artefacts | | ⚠️ | `coding-standards.md` §10 still shows `#22c55e`/`#3b82f6`, "gradient button", `food_log`/`personal_food` (F-07). No agent may write `docs/standards/`; D-012a now states the binding rule and the replacement text → C13 |
| G4-9 | Upstream text current | | ⚠️ | Minor stale lines: brief §2 note "8 sprints (58 FRs …) per release-plan v0.3" (now 59 FRs, S1–S8 + S9, v0.6); UX header Status still reads "Draft … G1/G2 artefacts do not exist yet"; release plan v0.6 shows S6 at 9.5 and no H6a/b/c (F-16); PRD fit-criterion wording F-05. None changes scope, dates or a story → C15–C17 |

**G2 conditions verified**
| # | Result | Evidence |
|---|--------|----------|
| C9 (architecture coverage) | ✅ Closed | Architecture v1.0/v1.0.1 §14: 59 FRs incl. TGT-07 (C05, `TARGET_SAFETY.lowBmiThreshold = 18.5`, `GOAL_LOSE_BLOCKED`), S9 row, moved sprints AUTH-05 S4 / LOG-03 S5 / CAL S8; script match 59/59 with identical sprints |
| C10 (PRD NFR-12/A-06/NFR-08, S2 text) | ✅ Closed | PRD v0.6: NFR-12 and A-06 state Neon Free 1 GB, compute (100 CU-h) binding, ~30–50 DAU, §9.4 triggers; NFR-08 accepts the free 3–5 min monitor; RISK-P3 updated. Release plan v0.6 S2 row has no date arrows or SCR-11; date arrows sit in S5 (LOG-03), SCR-11 calendar in S8 |
| C11 (brief dates) | ✅ Closed | Brief GOAL-03 "By" = "G8-ready Tue 2027-01-19"; D-004 paragraph and OQ-04 follow-up say 19 Jan (D-011); no 15 Jan release date left. Residual stale count in the §2 note → C17 (Minor) |
| C12 (S5 data sequencing) | ✅ Closed | EPIC-07 "C12 decision": STORY-07.04 (S5) writes the full `diary_entry` snapshot incl. `source_path` and `origin_record_id` (BR-005) and copies INDB/IFCT food to My Foods in the same transaction (BR-006); EAC-1..4 testable; EPIC-04 EAC-6 adds the unique `(owner_id, copied_from_food_id)` and read-only trigger in S4; EPIC-06 EAC-3 proves it in S8. D-012 applied in EPIC-01 EAC-3 and `backlog.md` standing rules |
| C8 (re-forecast) | Open | Unchanged: scrum-master, Thu 17 Dec 2026 |

**F-04 (backup) and H6:** closed by architecture v1.0.1 §9.7 and EPIC-13 STORY-13.03 (S6, 0.5 story, six ACs). H6 is now H6a (Wed 6 Jan), H6b (Wed 13 Jan) and H6c (12 or 13 Jan, retry until 15 Jan); `docs/project-state.md` already shows the split, and RISK-008 is revised. The scrum-master still has to create STORY-13.03 in Jira at S6 planning and confirm the S6 slot (10, fallback S7) at the C8 re-forecast.

**Conditions / remediation** (open after G4)
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C8 | scrum-master | Re-forecast record (sprint-02 plan section + NUT-1 comment) | (carried) Re-forecast against Tue 19 Jan from S1–S2 story-gate throughput; blocker-level escalation if projected past 19 Jan or fewer than 8 stories passed the gate in S2 (the sprint plan's "< 16 of 19 over S1+S2" is an additional trigger, not a replacement). Also confirm the S6 slot for STORY-13.03 | Thu 17 Dec 2026 |
| C13 | orchestrator (route to Santhosh or an authorised session; no agent role may write `docs/standards/`) | `docs/standards/coding-standards.md` §10 | Apply the D-012a replacement text (glass/gradient wording, token example, ADR-003 table and index examples). Until applied, D-012a is the binding rule and reviewers follow it | Before the first S1 story gate (NUT-11), target Tue 8 Dec |
| C14 | scrum-master (cut decisions: product-owner) | NUT-1 comment + `sprint-01-plan.md` | Mid-sprint check Thu 10 Dec: stories through the story gate vs plan; apply the agreed cut order as soon as a RISK-015 trigger fires (not at sprint end), each move logged as a product-owner decision; the sprint goal must still hold | Thu 10 Dec 2026 |
| C15 | product-manager | `prd.md` (F-05), `release-plan.md` (F-16) | F-05 fit-criterion wording (PROF-05 photo, AUTH-01 2-min timing from S3, TGT-07 "never below maintenance", LOG-10/LOG-SRC-04 storage from S5); release plan S6 = 10 stories with STORY-13.03, total ~81, H6a/b/c dates | Before the C8 re-forecast, Thu 17 Dec |
| C16 | ux-expert | `ux-spec.md` §9.1 and header | F-15: one line stating SCR-21 Water and Sharing tabs are not rendered in v1.0; update the header Status (approved 2026-11-19, v0.7 additive) | Before S3 stories are Ready, Tue 15 Dec |
| C17 | business-analyst | `project-brief.md` §2 note, glossary | Update the D-004 note to 59 FRs, S1–S8 + short S9, release plan v0.6; add the F-06 glossary mappings (User ID = `username`, My Foods = `catalog = PERSONAL`, reference food, diary entry = snapshot, Quick-add) | Next brief edit, at the latest G8 |

**Risks registered / updated:** RISK-008 revised (H6a/b/c split; drill is G8 evidence → 9 🟡) · RISK-001 note (~81 stories, S6 at cap, score unchanged 16 🔴) · **new RISK-015** (S1 load 43 points / 9 stories, no velocity, sequential critical path, 9 🟡).
**Decisions recorded:** D-012a (refines D-012: binding look-and-feel and naming rule, replacement text for standards §10) · D-013 (S1 enumeration gap F-14 and no-lockout AS-SM-04 accepted for the synthetic preview only; closed in S2, blocking if they slip).
**Orchestrator actions on GO (not conditions):** mark draft PR #1 ready and merge it into `master` (docs-only, MERGE_POLICY all-auto) before the first story branch (IMP-S1-03); remind Santhosh of H1/H2 (8 and 10 Dec) and H3 (15 Dec); update the "Open gate conditions" table in `docs/project-state.md` (C9–C12 closed, C13–C17 added).

**Rationale:** Every mandatory G3 and G4 item passes with script-verified evidence: architecture and UX each cover all 59 v1.0 FRs, all 20 NFRs have tactics, six ADRs record real alternatives, security and privacy are designed down to the backup boundary, and all nine Sprint 1 stories are validated Ready with traceable, testable ACs. G2 conditions C9–C12 are closed. The open items are a heavy first sprint with no velocity data (controlled by an agreed cut order and a 10 Dec check), a standards file no agent can edit (the binding rule is now in D-012a), and minor wording alignments. None of them puts users, data, security or correctness at risk, so a NO-GO would cost a round trip for nothing.

### G4 condition update — 2026-12-03 (after G4 attempt 1)

| # | Status | Evidence |
|---|--------|----------|
| C13 (coding-standards §10) | ✅ Closed 2026-12-03 | `docs/standards/coding-standards.md` §10 now carries the D-012a text, squash-merged to `master` as bed5eb1 (PR #6, approved by Santhosh). Master checked it: tables `food`, `diary_entry` (ADR-003) at line 91, index example `diary_entry(user_id, entry_date)` at line 95, reusable glass surface / source badge "(UX §7, D-012a)" at line 105, look-and-feel rule (solid buttons, gradients only on logo/rings/selected day, one glass style, 12 px radius, reduced motion) at line 107; `#22c55e`, "gradient button", `food_log` and `personal_food` no longer appear. G4-8 is now ✅ |
| F-07 (consistency report, same item) | ✅ Closed | The D-012 wording half was closed by D-012a; the §10 half by bed5eb1. Product-owner marks F-07 Closed in `docs/05-backlog/consistency-report.md` at its next edit |

**Effect on reviews:** reviewers follow coding-standards §10 directly; D-012a stays the authority behind it and settles any reading question. **Still open after G4:** C8, C14, C15 (now also covers the release plan's S1 date, D-014), C16, C17.
**Decisions recorded in the same pass:** D-014 (Sprint 1 starts Thu 3 Dec; G8-ready 19 Jan unchanged) and D-015 (OQ-08 closed: trade-off accepted). Risks: RISK-015 to 6 🟢, RISK-010 to 6 🟢, RISK-008 note only.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.01 · NUT-11 — 2026-12-04

- **Decision:** CONDITIONAL GO
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Attempt:** 1 (round 1 never reached the gate: the orchestrator sent it straight back with the consolidated fix list)
- **Why master and not auto-pass (lean §3.6):** DEF-001 (Sev-3) was fixed in `81b1173` after QA's ACCEPT on `e8a21ca`, and QA has not verified the fix yet. SEC-10 and QLT-12 also need an explicit acceptance.
- **Artefacts evaluated:**
  - Head `81b1173` on `feat/NUT-11-project-setup-ci`, [PR #9](https://github.com/sankumar76/Nutrelia-App/pull/9) (open, ready, `MERGEABLE`/`CLEAN`).
  - `docs/06-reviews/NUT-11/{standards,quality,performance,security}.md` (round 2 sections, on `e8a21ca`) and `consolidated.md` (round 2).
  - `docs/07-qa/NUT-11-test-report.md` (round 2, `6b51e5b`) and `docs/07-qa/defects/DEF-001-guards-test-timeout-flaky.md`.
  - `git diff e8a21ca..81b1173` (5 files), CI runs [47343314349](https://github.com/sankumar76/Nutrelia-App/actions/runs/47343314349) and [47352403989](https://github.com/sankumar76/Nutrelia-App/actions/runs/47352403989).
  - Jira NUT-11 comments 13946–13955; GitHub issues #13, #14, #15.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present (standards, quality, performance, security) | ✱ | ✅ | All four have a round 2 section on `e8a21ca`. Standards: APPROVE WITH COMMENTS (`standards.md` l.116–190). Quality: APPROVE WITH COMMENTS (`quality.md` l.160–223). Performance: APPROVE (`performance.md` l.86–152). Security: APPROVE WITH COMMENTS (`security.md` l.156–248). Jira 13946–13950 |
| G6-2 | Zero open Blocker/Critical findings | ✱ | ✅ | Round 2 totals: 0 Blocker and 0 Critical in all four areas (`consolidated.md` Round 2 table). Round 1 Critical QLT-01 is fixed: `src/instrumentation.ts` exits with code 1, shown by the real `next start` e2e spec in CI and by QA's 5 boot cases (test report AC-6) |
| G6-3 | Major findings fixed or explicitly accepted | | ✅ | No Major is open. Round 1 Majors STD-01 (CRLF) and QLT-02 (boot test) are verified fixed by the reviewers and QA (`standards.md` l.155, `quality.md` round 2 table, test report AC-1/AC-6). None was accepted, so nothing needs logging under DoD §G6 |
| G6-4 | Findings cite file:line | | ✅ | Every round 2 finding has file:line, e.g. STD-13 commit `972c4b7`, QLT-12 `src/instrumentation.ts:7,20`, QLT-13 `tests/lint/guards.test.ts:19-28`, SEC-10 `next.config.ts:13-18` + `resolve-routes.js:567-573`, SEC-11 `next.config.ts:10`, PRF-09 `ci.yml:79` |
| G6-5 | Round 2 fix pass (R1–R3) applied without side effects | | ✅ | Master read `git diff e8a21ca..81b1173`. R1: shared `tests/lint/eslint-probe.ts`, a `.tsx` warm-up and explicit budgets (180 s hook, 30 s per test). Only the import lines changed among lines that mention `expect`/`it`, so **no assertion changed** (grep). R2: comment-only in `next.config.ts:10-11` and `src/lib/security-headers.ts:40-42`, wording as SEC-11 asked. R3: the PR body now says exit 1, not 500, and labels the round-0 table historical. No production logic changed after the reviewed head, so the round 2 reviews still hold |
| G7-1 | Every AC has a verification result with evidence | ✱ | ✅ | QA round 2 passed 8 of 8 on `e8a21ca` (test report l.25–34), including AC-1 on a fresh Windows `autocrlf=true` clone and AC-6 with a real `next start` (exit 1 in 3.1 s, names only, sentinel absent). The delta to `81b1173` is test harness and comments only (G6-5), so the AC evidence carries over |
| G7-2 | No open Sev-1/Sev-2 defects | ✱ | ✅ | The only defect is DEF-001: Sev-3, test-only, fixed in `81b1173` and awaiting QA verification (Jira NUT-73, GitHub #15, `sev-3`) → condition C18 |
| G7-3 | Regression result recorded and green | ✱ | ✅ | QA round 2 (`e8a21ca`): unit 132, acceptance 90, e2e 35; lint, tsc and build exit 0; CI 47343314349 green. At `81b1173`: developer ran `npm test` 3 times in a row, 132/132 each, no timeouts (Jira 13954); the orchestrator ran it once more, 132/132 (13955). CI 47352403989 passed quality, security and e2e: Vitest 131 passed + 1 skipped of 132, Playwright 35 passed. The CI skip is by design: AC1-12 `skipIf(!baseBranchReachable)` in `ac1-ci-quality-loop.test.ts:172` needs `origin/master`, which the shallow checkout lacks. It was skipped the same way in 47343314349, and it runs locally. Master confirmed its subject directly: `git diff origin/master...81b1173 -- .github/pull_request_template.md` is empty |
| G7-4 | Exploratory testing notes present | | ✅ | Test report "Exploratory Testing" (40 min charter: request shapes, network, injected markup, failing-env boot) |
| G7-5 | Accessibility checks for UI stories | | ✅ | Placeholder page only: `nut-11-a11y-basics.spec.ts` (4) checks `lang`, title, one `main`/`h1`, named focusables and no keyboard trap. Axe arrives with STORY-01.04 as planned (test report NFR table) |
| G7-6 | Non-functional checks (security, performance) | | ✅ | Gitleaks: no leaks. `npm audit`: 0 vulnerabilities. Semgrep 1.188.0 green. CSP nonce statistics, headers on `/`, 404 and static assets (AC-8). Proxy cost down 35–45% (PRF). PRF-01's open "hit path" check is now **closed**: run 47352403989 shows `Cache restored from key: playwright-Linux-1.65.2-false` |
| X-1 | Previous decisions applied consistently | | ✅ | D-012a: no UI styling in this story, so nothing to apply. D-013: no auth in this story, so it does not apply. C13 closed before this gate as required |
| X-2 | PR contains only in-scope changes (playbook §5.5) | | ⚠️ | One out-of-scope file: `docs/07-qa/NUT-12-test-cases.md` (STD-14, Info, docs-only, QA's own artefact, CI `paths-ignore`). All other non-code files are NUT-11 reviews, QA artefacts, governance, or the architecture v1.0.2 / ADR-001 changes these reviews asked for. Accepted under **D-017** with a rule for later stories |

**Accepted findings (explicit; reasons in D-017)**
| ID | Sev | Decision | Tracking |
|----|-----|----------|----------|
| SEC-10 | Info | Accepted. The 308 has no body, and its 200 target carries HSTS and the framing headers. The gap applies to every `next.config` redirect | #14 (`follow-up`) + conditions C19, C20 |
| QLT-12 | Minor | Accepted and deferred. The Edge-runtime build warning has no runtime effect because of the `NEXT_RUNTIME` guard | #14, now also labelled `tech-debt` + condition C21 |
| STD-13 | Minor | Resolved at merge, not deferred: the squash title is `feat(platform): project setup and CI quality loop [NUT-11]` and the body summarises fix rounds 1–2 | orchestrator, merge action |
| STD-14 | Info | Accepted for this PR only (D-017 rule) | — |
| STD-15, SEC-12, PRF-09, PRF-10, other Info | Info | No change in this story (reviewer recommendation) | report files |

**Conditions / remediation**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C18 | qa-engineer | DEF-001 (`docs/07-qa/defects/DEF-001-…md` Fix & Verification), Jira NUT-73, GitHub #15 | 1. Verify the `81b1173` fix: run `npm test` while the machine is under load (at least 2 consecutive green runs) and confirm `ac4-lint-violations.test.ts` (a QA-owned file the developer changed under QLT-13) still asserts the same rules (master's diff check found no assertion change). 2. Fill in the Fix & Verification rows. 3. Close NUT-73 and #15 (`state_reason: completed`). If it still times out, raise a new Sev-3 against `master`; NUT-11 is not reopened for a test-harness defect | NUT-12 story gate, at the latest S1 review Sat 12 Dec 2026 |
| C19 | qa-engineer | NUT-12 test report (or the first story with a Vercel preview URL), issue #14 | SEC-10 follow-up 1: `curl -sI https://<preview>/abc/` on the first protected preview. Record whether the 308 carries HSTS, then close #14 item 1 as "Vercel covers it" or keep it open with the evidence | First story gate with a preview URL, at the latest S1 review Sat 12 Dec 2026 |
| C20 | solution-architect | `docs/04-architecture/architecture.md` §8 | SEC-10 follow-up 2, one rule: application redirects come from `src/proxy.ts` (`NextResponse.redirect`), a route handler or a server action, never from `redirects()` in `next.config.ts`, because Next.js drops `headers()` values on config redirects | Before any story adds a redirect, at the latest Thu 17 Dec 2026 (with C8) |
| C21 | developer | `src/instrumentation.ts` → `src/instrumentation-node.ts`, issue #14 item 2 | QLT-12: move the env try/catch and `process.exit(1)` into a Node-only module that is imported behind the `NEXT_RUNTIME === "nodejs"` guard, so `next build` prints no Edge warning. Keep the unit cases and `e2e/env-fail-fast.spec.ts` green | The next story that touches `src/instrumentation.ts`, at the latest STORY-01.08 (redacting logger, which also replaces the boot `console.error`, STD-15) |

**Merge:** allowed now. No condition needs a code change in PR #9, and none blocks the merge. Under MERGE_POLICY all-auto the orchestrator squash-merges PR #9 at `81b1173`. Before merging it:
1. Confirms CI on the head is green (it is: 47352403989).
2. Sets the PR labels to `review:{standards,quality,performance,security}-approved`, `gate:g6-pass` and `gate:g7-pass`, removing the `*-changes-requested` and `gate:g6-changes` labels.
3. Uses the STD-13 squash title.
4. Includes no unrelated local file (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`).

After the merge, qa-engineer sets NUT-11 to Done (CLAUDE.md §4).

**Risks registered:** RISK-016 (new: shared working copy under parallel agents → false-red local runs and skipped local checks, 6 🟢). RISK-014: note only (PRF-09, the first PR run misses the Playwright cache).
**Decisions recorded:** D-017 (NUT-11 story-gate acceptances SEC-10, QLT-12, STD-14, plus a scope rule for QA test-design files).

**Rationale:**
- All four reviewers approve.
- Every round 1 Critical and Major is fixed and proven, in CI and by QA with a real `next start`.
- All eight ACs pass with evidence, and regression is green on the reviewed head and again on the final head.
- The only post-review change is a test harness fix plus comments. Master checked it line by line, and no assertion was changed.

What remains is one Sev-3 test defect that QA still has to verify, two low-impact items accepted with owners, and one out-of-scope docs file. None puts users, data, security or correctness at risk. Holding the merge for them would cost a round trip and gain nothing.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.02 · NUT-12 — 2026-12-05

- **Decision:** CONDITIONAL GO
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Attempt:** 1. Round 1 never reached the gate: QA REJECT on DEF-002 (Sev-2) and two reviewers asked for changes, so the orchestrator sent it back with the consolidated fix list.
- **Why master and not auto-pass (lean §3.6):** the gate has to rule on the STD-05 exception to coding-standards §10, which only master can record. It also has to accept the consolidated section C deferrals and say whether the hosted-preview checks H-01..H-09 and the AC2-03 red CI run block the story.
- **Artefacts evaluated:**
  - [PR #24](https://github.com/sankumar76/Nutrelia-App/pull/24), head `e25ca78`: open, ready, `MERGEABLE`. Code head `7f5f71b`, which matches the reviewed `d6ef1b5` (`git diff d6ef1b5 7f5f71b` touches only the four review files). Test head `b1dfc37`.
  - `docs/06-reviews/NUT-12/{standards,quality,performance,security}.md` (Round 2 sections, on `d6ef1b5`) and `consolidated.md` (round 1 list plus the Round 2 summary).
  - `docs/07-qa/NUT-12-test-report.md` (Round 2, `017b956`), `docs/07-qa/NUT-12-test-cases.md` (H-01..H-09, AC2-03).
  - `docs/standards/coding-standards.md` §10, architecture v1.0.4 (ledger branch), PRD v0.7 (`d990e78`).
  - CI run [47534952561](https://github.com/sankumar76/Nutrelia-App/actions/runs/47534952561) on `017b956`: quality, security and e2e all success. Run 47535510802 on `e25ca78` was queued when this gate was decided.
  - Jira NUT-12 comments 14004–14049; NUT-74 and NUT-75 are Done; GitHub issues #25, #26, #27 (both closed), #29.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present (standards, quality, performance, security) | ✱ | ✅ | Each has a Round 2 section on `d6ef1b5`, and all four say APPROVE WITH COMMENTS: `standards.md` l.118–185, `quality.md` l.125–200, `performance.md` l.114–188, `security.md` l.117–194 |
| G6-2 | Zero open Blocker/Critical findings | ✱ | ✅ | Round 2 open counts are 0 Blocker and 0 Critical in every area (`consolidated.md` Round 2 table). The round 1 Blocker QLT-01 (= PRF-02 = DEF-002) is fixed: `package.json:20` adds `postinstall: prisma generate`, the CI quality job no longer has its own generate step, the e2e job runs the real `vercel-build`, and a clean clone passes twice (QA AC-3) |
| G6-3 | Major findings fixed or explicitly accepted | | ✅ | No Major is open. Round 1 Majors QLT-02 (CI proof from a clean tree), PRF-01 (DB-free `/api/live`) and PRF-02 are each marked Fixed by the reviewer who raised them (`quality.md` R2 table, `performance.md` R2 table). None was accepted unfixed. The PRF-03/B11 partial rebuttal (`query_timeout` in place of `statement_timeout`) is a Minor, and reviewer-performance accepted it after tracing the slot release in `pg`/`pg-pool` |
| G6-4 | Findings cite file:line | | ✅ | Every Round 2 finding has a location, e.g. STD-18 `package.json:51`, STD-20 `scripts/vercel-build.ts:38,62`, QLT-09 `scripts/vercel-build.ts:163-171`, PRF-08 `src/server/db.ts:15-23,32`, SEC-09 `docker-compose.yml:8`/`ci.yml:41,87`, SEC-11 `tests/integration/setup.ts:29-36` |
| G6-5 | Changes after the reviewed head are safe | | ✅ | Master checked `git diff 7f5f71b e25ca78` restricted to `src scripts prisma .github package.json package-lock.json vercel.json docker-compose.yml`: it is empty, so no production code, build or CI change was made after review. Test-only additions: `tests/acceptance/nut-12/round2-reverify.test.ts` (+231) and `e2e/nut-12-ac6-health.spec.ts` (+47). Neither removes a case. The one `Prisma.raw` in the e2e spec quotes a generated database name and the file is on the SEC-05 allow-list (`tests/config/nut-12-config.test.ts:66-70`). Lint is 0 on the head (QA R2) |
| G7-1 | Every AC has a verification result with evidence | ✱ | ✅ | QA Round 2 passes 8 of 8 on `7f5f71b`/`b1dfc37` (per-AC table), with the PRF-01 `/api/live` addition also passing. AC-3, the round 1 failure, now passes: a fresh clone runs `npm ci`, which triggers `postinstall`, then `vercel-build` exits 0 twice, and the CI e2e job runs the same chain. **H-01..H-09** are hosted-preview confirmations that agents cannot run (D-002a: Vercel Authentication, the fork belongs to Santhosh), and the design scopes them to Santhosh after merge. Every AC they touch (1, 3, 4, 5, 6, 8) already has local and CI evidence, so they confirm the environment and add no AC evidence: **condition C23, not blocking** (D-019). **AC2-03** (a deliberately red CI run) is covered by equivalent evidence, so no condition (D-019) |
| G7-2 | No open Sev-1/Sev-2 defects | ✱ | ✅ | DEF-002 (Sev-2, NUT-74, #26) and DEF-003 (Sev-4, NUT-75, #27) are verified fixed and closed (Jira Done, GitHub closed). Round 2 raised no new defect, so 0 are open at any severity |
| G7-3 | Regression result recorded and green | ✱ | ✅ | QA R2 on the head: `npm test` 517/517 (31 files, 0 skipped/todo, `src/lib` coverage 100 %), lint 0, `tsc` 0, build 0, e2e 52/52 with 0 flaky, `npm audit` 0 high. CI 47534952561 succeeded on `017b956`, the last commit that touches code or tests. `e25ca78` changes docs only, but the PR's `paths-ignore` looks at the whole PR, so CI reruns on it (47535510802, queued) → **merge step M3** |
| G7-4 | Exploratory testing notes present | | ✅ | EXP-1..EXP-3 (round 1, about 100 min) found DEF-002 and DEF-003. EXP-4 (round 2, 15 min, guard look-alikes and liveness under DB drop) found no defect |
| G7-5 | Accessibility checks for UI stories | | ✅ | Not applicable: the story has no UI, only machine-facing routes (`/api/health`, `/api/live`). Recorded as n/a in the test report NFR table |
| G7-6 | Non-functional checks | | ✅ | Security smoke (sentinel secrets on every failure path, 6 injection payloads, no shell, guard look-alikes), `/api/health` p50 34 ms / p95 66 ms locally, and the hanging-DB case answered within the 3 s budget. The CI cost of the new chain is about 5 billed minutes per push (PRF-09, RISK-014 unchanged) |
| X-1 | Previous decisions applied consistently | | ✅ | D-002a/D-016: the hosted preview is verified by Santhosh and QA uses local builds, so C23 follows the same pattern as C19. D-013 and D-012a do not apply (no auth, no UI). D-017 scope rule: see X-2 |
| X-2 | PR carries only in-scope changes (playbook §5.5, D-017 rule) | | ⚠️ | `git diff origin/master...e25ca78` contains `docs/project-state.md` (+29/−32: the orchestrator's 2026-12-05 resume note and the NUT-12 board row). The ledger lives on `docs/NUT-1-status-sprint-01-b`, and the ledger itself says "Story PRs do not carry these files". Squashing it in would overwrite master's ledger with a stale resume point and cause the next ledger conflict (the same kind that blocked CI at `af01395`) → **merge step M2**. In scope: `docs/07-qa/test-plan.md` v0.2 (QA practice caused by this story), the DEF-001 file (C18 closure verified in this story), and the NUT-12 reviews, QA files and defects |
| X-3 | STD-05 coding-standards §10 exception | | ✅ | Ruled: **granted, D-018** (see below). Two production uses, both constant `Prisma.sql\`SELECT 1\``: `src/server/health.ts:67` and `prisma/seed/preview.ts:12` |
| X-4 | Consolidated section C deferrals each have an owner and a date | | ✅ | All accepted with owners in D-019: SEC-02 → C24; PRF-04 → C25; STD-09/QLT-07 → C26. NFR-08 wording is **already done** (PRD v0.7, `d990e78`). OQ-ARCH-12 stays tracked in architecture §16 with Santhosh and the architect, needed by H6b on Wed 13 Jan, and needs no new condition. SEC-06/07/08, PRF-06/07, QLT-05/08 and the other Info items need no change. Round 2 Minors: SEC-09 → #29, now also labelled `tech-debt`; QLT-09, STD-19, STD-20, STD-21 → new [#30](https://github.com/sankumar76/Nutrelia-App/issues/30) (`tech-debt`); STD-18 → C26; STD-22 → merge step M1 |

**Rulings**
- **STD-05 (D-018): exception to coding-standards §10 granted, narrowly.** §10 allows raw SQL "only for trigram/full-text food search (`pg_trgm`), always through `Prisma.sql`". There are two allowed uses besides that one:
  1. A constant connectivity probe (`SELECT 1`, no interpolated value) through `Prisma.sql`, in `src/server/health.ts` and the preview seed. Prisma has no model-free round-trip API, there are no tables yet, and a probe that read a table would tie health to the schema.
  2. Test-harness catalogue queries and DDL (`CREATE`/`DROP DATABASE`, role set-up) against local or CI databases only. They go through `Prisma.sql`, plus `Prisma.raw` for self-generated quoted identifiers, but only in files on the SEC-05 allow-list.
  
  `$queryRawUnsafe`, `$executeRawUnsafe` and `Prisma.raw` stay forbidden everywhere else, and the static test enforces this. Proposed standards text is in D-018 (C22, human-owned like C13).
- **H-01..H-09:** not blocking → C23 (Santhosh runs them, QA records them). A failure there is a NUT-12 defect raised against `master`, and RISK-008 goes back to P3 (D-016 trigger).
- **AC2-03:** not run, and accepted as covered with no condition. Three pieces of evidence together show the CI drift step fails the job:
  1. QA ran the exact `db:drift` script locally and it returns exit 2 on drift.
  2. Static assertions show no `continue-on-error` or `|| true` at any level, and the drift step sits between `tsc` and `npm test`.
  3. The step is green in CI.
  
  A red run would add only the GitHub Actions default (a non-zero step fails the job), and it would cost a throwaway branch.

**Accepted findings (explicit; reasons in D-019)**
| ID | Sev | Decision | Tracking |
|----|-----|----------|----------|
| STD-05 | Minor | Exception granted | D-018, C22 |
| SEC-02 | Minor | Deferred to STORY-02.02; it is a precondition for demo accounts | C24 |
| PRF-04 | Minor | Deferred to the S5 reference-data story | C25 |
| STD-09, QLT-07, STD-18, SEC-12, QLT-10 | Minor/Info | Architecture text and approvals | C26 (#25 item 3 for QLT-07) |
| QLT-09, STD-19, STD-20, PRF-08, SEC-11 | Minor/Info | Deferred; no user, data or security impact | #30, C27 |
| SEC-09 | Minor | Deferred; local and CI image only | #29, C27 |
| STD-21, STD-26 | Minor/Info | Deferred (QA-owned tests) | #30, C28 |
| STD-22 | Minor | Fixed before merge (PR body only) | M1 |
| SEC-06/07/08/10, PRF-06/07/09, QLT-05/08/10/11, STD-23..25/27 | Info | No change in this story (reviewer recommendation); STD-23 is folded into QLT-09 | report files |

**Conditions / remediation**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C22 | Santhosh (human: no agent may write `docs/standards/`, as with C13) | `docs/standards/coding-standards.md` §10 SQL | Apply the D-018 text. Until then D-018 binds reviewers | Thu 17 Dec 2026 (with C8); not merge-blocking |
| C23 | Santhosh (runs) · qa-engineer (records) | `docs/07-qa/NUT-12-test-report.md` addendum or the S1 review package evidence; GitHub #14 for C19 | After PR #24 merges and the fork is synced, run H-01..H-09 from `NUT-12-test-cases.md` §12. Also confirm two things: H-01's Vercel log shows `Generated Prisma Client` during install (QLT-10, RISK-017), and §9.5 action 1 "Automatically expose System Environment Variables" is on (SEC-12). Combine with C19 (`curl -sI <preview>/abc/`). QA records pass or fail. A failure is a defect linked to NUT-12 | S1 review, Sat 12 Dec 2026 |
| C24 | scrum-master (Dev Context) → developer (code) | STORY-02.02 (Jira) Dev Context and AC | Quote architecture §9.2 rule 4 (seed environment guard, SEC-02) as an AC of STORY-02.02 so it ships with the demo accounts. If STORY-02.02 slips out of S2, the missing guard becomes a blocking finding on any story gate that adds seed data with accounts | STORY-02.02 Ready, before S2 starts Sun 13 Dec 2026 |
| C25 | scrum-master | The S5 story that loads reference data (STORY-05.xx, FDB-08) Dev Context | Quote the PRF-04 batching rule: one multi-row `INSERT … ON CONFLICT DO NOTHING` / `createMany({ skipDuplicates })` per table, or a content-hash short-circuit | That story's DoR, before S5 |
| C26 | solution-architect | `docs/04-architecture/architecture.md` v1.0.5 | (1) STD-09: add `tests/config`, `tests/scripts`, `tests/support`, `src/server/health.ts` and `src/app/api/live` to the §10 tree. (2) QLT-07: fix the §5.3 migration-0001 wording (#25 item 3). (3) STD-18: approve or decline `pg-connection-string` 2.14.1 (devDependency, already present through `pg`) in §11. If declined, the developer imports it through `pg` (#30). (4) QLT-10: add a watch item in §9.2 rule 3 (npm `allowScripts` gating of lifecycle scripts). (5) SEC-12: in §9.2 rule 1, state which variable the production refusal names | Thu 17 Dec 2026 (with C20) |
| C27 | developer | #30 developer rows; #29 | QLT-09, STD-19, STD-20, PRF-08, optional SEC-11; Dependabot `docker-compose` entry (SEC-09) | Next story that touches `scripts/vercel-build.ts`, `src/server/db.ts` or `tests/config/`, at the latest Thu 17 Dec 2026 |
| C28 | qa-engineer | #30 QA rows | STD-21 casts, STD-26, and the stale DEF-003 line in `test-plan.md` §9 | QA's next edit of the NUT-12 files, at the latest Thu 17 Dec 2026 |

**Merge:** allowed after steps M1–M3. No condition needs a code change in PR #24. Under MERGE_POLICY all-auto the orchestrator squash-merges once these are done:
- **M1 (developer):** edit the PR #24 description (Dev Record) and delete the stale second "Follow-ups" paragraph. Then update the AC-1 test list to match B10 (STD-22). This changes the PR body only, with no commit.
- **M2 (orchestrator):** restore `docs/project-state.md` on the PR branch to `origin/master`, using `git checkout origin/master -- docs/project-state.md` and one docs commit. The ledger stays on `docs/NUT-1-status-sprint-01-b` (D-017 scope rule).
- **M3 (orchestrator):** all required checks are green on the final head, after M2.
- **M4 (orchestrator):** set the labels to `review:{standards,quality,performance,security}-approved`, `gate:g6-pass` and `gate:g7-pass`. Remove `review:quality-changes-requested`, `review:performance-changes-requested`, `gate:g6-changes` and `gate:g7-rejected`.
- **M5 (orchestrator):** use a squash title such as `feat(db): Prisma, Neon, first migration and vercel-build [NUT-12]` and summarise fix round 1 in the body. Include no local user file (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`).
- **M6 (orchestrator or developer):** update #25: items 1 and 2 are done in this PR, and item 3 moves to C26.

After the merge, qa-engineer sets NUT-12 to Done (CLAUDE.md §4).

**Risks registered:** RISK-017 is new: npm lifecycle-script gating could skip `postinstall` on Vercel (QLT-10), scored 6 🟢. RISK-008 gets a note: the first fork build after this merge is its trigger (C23). RISK-014 is unchanged (PRF-09).
**Decisions recorded:** D-018 (STD-05 §10 exception) and D-019 (NUT-12 story-gate acceptances, H-checks, AC2-03, PR-scope step).

**Rationale:**
- All four reviewers approve, and every round 1 Blocker and Major (QLT-01/PRF-02, QLT-02, PRF-01) is fixed and proven from a clean checkout in CI and by QA.
- All eight ACs pass, 0 defects are open, and full regression is green.
- No code changed after the reviewed head.

What remains:
- A narrow standards exception that the reviewers themselves proposed.
- Hosted-preview confirmations that only the sponsor can run.
- Minor items with owners and dates.
- A ledger file that must be dropped from the PR before the squash.

None of these puts users, data, security or correctness at risk. Holding the merge would delay S1's critical path (NUT-14 and NUT-15 depend on this story) and gain nothing.

### NUT-12 condition update — 2026-12-06 (after the NUT-12 story gate)

| # | Status | Evidence |
|---|--------|----------|
| C22 (coding-standards §10 SQL) | ✅ Closed 2026-12-06 | `docs/standards/coding-standards.md` §10 "SQL (PostgreSQL via Prisma)" now carries the D-018 text. It was squash-merged to `master` as f0f33c5 (PR #36, docs-only, MERGE_POLICY all-auto, authorised by Santhosh; CI ignores `docs/**`, so no checks ran, as expected). The diff is one line (line 92). Master compared it with the replacement text proposed in D-018 (`decision-log.md` line 36): the two are byte-identical (481 bytes). They cover (a) pg_trgm search, (b) the constant `SELECT 1` probe in the health check and seed, (c) test-harness catalogue queries and DDL on local/CI only, always through `Prisma.sql`, and `Prisma.raw`/`*Unsafe` only in allow-listed test files for test-generated identifiers. No other line in the file conflicts. §5 line 39 ("parameterised queries only") still holds, because the only non-parameterised form left is a test-generated identifier, with no untrusted input |

**Effect on reviews:** standards and security reviewers apply coding-standards §10 directly. D-018 stays the authority behind it and settles any reading question, with the static allow-list in `tests/config/nut-12-config.test.ts` as the enforced boundary. **Still open from the NUT-12 story gate:** C23, C24, C25, C26, C27, C28. No new decision or risk: the C13 precedent applies (closure recorded here only), and C22 had no risk attached.

### G4 condition update — 2026-12-10 (C14 mid-sprint check)

| # | Status | Evidence |
|---|--------|----------|
| C14 (S1 mid-sprint check) | ✅ Closed 2026-12-10 | `sprint-01-plan.md` §"Mid-sprint check 10 Dec (C14)" (8c62e0d; NUT-1 14658). Trigger fired (2 of 9 through the gate). Cut order presented as proposals only; product-owner and Santhosh decide (NUT-1 14660) |
| C8 (re-forecast) | Open, basis changed | Thu 17 Dec on S1 actuals, repeated at the S2 midpoint (D-020) |

Recorded by master: D-020; RISK-015 → 12 🟡; RISK-001 → 20 🔴 (escalated); RISK-008 note (H2 Done per D-016; C23 still open).

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.04 · NUT-14 — 2026-12-11

- **Decision:** NO-GO for merge (attempt 1), with a short fix list and a recorded conversion rule. When exit criteria E1–E6 below are all met, the gate becomes **CONDITIONAL GO** with conditions C29–C34, and the orchestrator records that without calling master again (see "Conversion").
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** four Sev-3/4 defects are open, standards Minors need a fix-or-defer decision, and QA's cross-browser run is red on the matrix that runs on push to `master`.
- **Artefacts evaluated:**
  - [PR #32](https://github.com/sankumar76/Nutrelia-App/pull/32) at head `b8a7bde`: open, ready, `MERGEABLE`. Code head is `c50c7ec`, the reviewed head. `git diff --stat c50c7ec b8a7bde` over `src scripts prisma .github package*.json eslint.config.mjs next.config.ts playwright.config.ts vitest.config.ts` is empty, so everything after review is tests and docs only.
  - `docs/06-reviews/NUT-14/{standards,quality,security}.md` (round 2 on `c50c7ec`), `performance.md` (round 1 on `2d8960d`, not re-run per lean §3.5) and `consolidated.md`.
  - `docs/07-qa/NUT-14-test-report.md` (ACCEPT, 2026-12-10) and `docs/07-qa/defects/DEF-004..DEF-007`.
  - CI run 48717347070 on `b8a7bde` (pull_request, Chromium only): security, quality and e2e all success. The last two `master` push runs (a0e600f, 45bc8c8) were green on all three browsers. `playwright.config.ts:16` sets `retries: 1` in CI. `.github/workflows/ci.yml:101` sets `E2E_ALL_BROWSERS` only on push.
  - Jira NUT-14 (In Review), NUT-77..NUT-80 (To Do). GitHub #35 and #37–#40. Architecture v1.0.5 (`ec1d1ad`, ledger branch) for C26.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Standards, quality and security give APPROVE WITH COMMENTS in round 2 (`c50c7ec`). Performance gave APPROVE WITH COMMENTS in round 1 and requested no changes, so lean §3.5 does not re-run it |
| G6-2 | Zero open Blocker/Critical findings | ✱ | ✅ | Every round-2 table shows 0 Blocker and 0 Critical. Round-1 QLT-01 (Critical) is fixed and proven by the e2e ring assertions in both themes (`quality.md` previous-findings table) |
| G6-3 | Major findings fixed or explicitly accepted | | ✅ | No Major is open. STD-01 is resolved by the architect's ruling (§11 v1.0.5). QLT-02 and QLT-03 are fixed (`quality.md`, `standards.md`). None was accepted unfixed |
| G6-4 | Findings cite file:line | | ✅ | For example STD-14 `e2e/nut-14-design-tokens.spec.ts` (564 lines), STD-15 `gallery-text-field.tsx:9`, QLT-13 `globals.css:417-421,438-443`, QLT-14 `globals.css:383…439`, SEC-02 `checkbox.tsx:7-27`, PRF-01 `ci.yml`, PRF-03 `layout.tsx:12-20` |
| G6-5 | No code change after the reviewed head | | ✅ | The diff above is empty for code. `e5aaa00`, `b87eaa6`, `daa2548`, `2ac7130`, `3755df4` and `b8a7bde` are QA tests and docs |
| G7-1 | Every AC has a verification result with evidence | ✱ | ⚠️ | AC-1..AC-9 pass in Chromium in both themes, against QA's own oracle and mutation proofs (test report AC matrix). **AC-4 ("no flash") does not hold reliably.** DEF-006: in dark mode the early frame is light in 3 of 4 Firefox runs, and it was also seen once on CI Chromium (run 48715651074). Firefox is a supported browser (NFR-07). The AC has evidence, but the evidence shows an intermittent failure |
| G7-2 | No open Sev-1/Sev-2 defects | ✱ | ✅ | Open: DEF-005, DEF-006 and DEF-007 (Sev-3) and DEF-004 (Sev-4). Sev-1 and Sev-2: 0 |
| G7-3 | Regression result recorded and green | ✱ | ❌ | The PR regression is green: lint, tsc, unit 753 + 1 expected fail, build, e2e Chromium 244 pass / 1 skip, CI 48717347070. **The regression that runs when this merges is not green.** QA's Firefox + WebKit run had 4 failures in 386 tests. DEF-007 is 3 of them and fails every time (developer spec, lines 215, 219 and 553). DEF-006 is the fourth and fails intermittently, about 0.75 per attempt in Firefox, so it would fail about 0.56 of pushes even with 1 retry. `ci.yml:101` runs all three browsers on every push to `master`, so a merge now would almost certainly turn `master` red. `master` has been green on all browsers until now |
| G7-4 | Exploratory testing notes present | | ✅ | EXP-1 and EXP-2 were covered by automation and found DEF-004, DEF-005 and DEF-006. What was not done is listed. Santhosh owns H-01..H-05 and AC8-07 at the sprint review (D-019 pattern) |
| G7-5 | Accessibility checks for UI stories | | ⚠️ | axe found 0 serious or critical issues and 0 `color-contrast` issues. Keyboard, reduced motion, forced colours, reflow and 1.4.12 were checked. Two gaps remain. DEF-005 is WCAG 2.2.1 (Level A): a toast closes while it has keyboard focus. It is gallery-only today, and no product screen raises a toast. DEF-004 is a latent second ring |
| G7-6 | Non-functional checks | | ✅ | NFR-04: no third-party requests. CSP: exactly the 3 ADR-007 `style-src-attr` events. NFR-06: no horizontal scroll from 320 to 1440 px in all three engines. `npm audit`: 0 high. Bundle: `/` is 150.3 KB gzip by the performance review (PRF-01) |
| X-1 | Previous decisions applied consistently | | ✅ | D-012a: the gradient appears only on the logo (AC-8 scan). D-019 pattern: hosted checks H-01..H-05 do not block. D-017 scope rule: the PR carries no `docs/project-state.md` and no out-of-scope docs (`git diff --name-only origin/master...b8a7bde`). The C28 precedent applies to the QA-owned file-length items (C34) |
| X-2 | C26 (NUT-12 gate) verified | | ✅ | All five parts are in architecture v1.0.5 (`ec1d1ad`, ledger branch, PR #31). (1) STD-09: the §10 tree lists `tests/config`, `tests/scripts`, `tests/support`, `server/health.ts` and `api/…live`. (2) QLT-07: the §5.3 migration wording, "Each object that needs raw SQL arrives with the migration that creates its table". (3) STD-18: `pg-connection-string` 2.14.1 is approved in the §11 test dev dependencies. (4) QLT-10: the §9.2 rule 3 watch item covers npm 11 `allow-scripts`. (5) SEC-12: §9.2 rule 1 says "Message names the variable that triggered it". **C26 closed.** The code half of SEC-12 is the developer's, under #30 / C27 |

**Fix before merge: one developer pass (about half a day), then delta re-verification**
| # | Item | Owner | Required change | Re-verified by |
|---|------|-------|-----------------|----------------|
| F1 | DEF-006 (NUT-79/#39) | developer | Make the first frame match the system theme before any app script runs. Options include a nonce'd theme script in `<head>` or a CSS default from `prefers-color-scheme` that the class overrides. The choice is the developer's, within these limits: no `unsafe-inline`, no CSP relaxation, the nonce stays out of response headers (NUT-11 AC8-11), and AC-1 "each token declared once" still holds. If no option meets all of these, **stop and escalate** to solution-architect through the orchestrator. **Do not mark the test `fixme` or `fail`.** QA's AC4-03 case stays as it is | quality; **security as well if** the fix adds or moves any script, nonce or CSP code; QA |
| F2 | DEF-007 (NUT-80/#40) + STD-14 | developer | In `e2e/nut-14-design-tokens.spec.ts`: accept the three engine wordings of the Radix `style-src-attr` violation; assert on `securitypolicyviolation` events, as QA's spec does; count Radix violations per engine with every other violation still fatal (SEC-03 must not weaken); normalise `""`/`"none"` for WebKit `box-shadow`. Move the toast tests (about lines 395–564) to `e2e/nut-14-toast.spec.ts` with shared helpers, so both files are ≤ 400 lines. No assertion may be removed: the test count before and after goes in the PR | standards (split, count), security (SEC-03 strictness), QA |
| F3 | DEF-004 (NUT-78/#38) | developer | `src/components/ui/field.tsx:99`: delete the three `has-[>[data-slot=field]]:has-[:focus-visible]:…` ring/border classes. Change `it.fails` "AC7-02 DEF-004…" to `it` and remove the `field.tsx` allowance. Record the local edit in the PR (ADR-005) | quality, QA |
| F4 | QLT-14 | developer | Change `[data-styled]` to `[data-styled="true"]` in every toast-look selector in `globals.css`. Add a test that `toast.custom(...)` renders with Sonner's unstyled padding | quality, QA |
| F5 | STD-09, STD-15 | developer | Re-wrap at 100 characters: `tests/design/contrast-ac5.test.ts:86`, `src/components/ui/tooltip.tsx:52`, `src/components/dev/gallery-feedback.tsx:33`. Rename `TextFieldProps` to `GalleryTextFieldProps` | standards |
| F6 | STD-16 (developer part), QLT-13 interim | developer | Edit the PR body: deviation 2 becomes "Approved, architecture v1.0.5 §11". Note that `closeButton` is for the gallery only until the C33 ruling. Give the §7 (v1.0.5) first-load JS figure for `/` and `/dev/components` at the new head | standards |
| F7 | Regression | qa-engineer | Verify DEF-004, DEF-006 and DEF-007 fixed and fill in their Fix & Verification rows. Then run: AC4-03 dark `--repeat-each=10 --workers=1` on Firefox **and** Chromium with 0 failures; the **full** e2e suite with `E2E_ALL_BROWSERS=true` on chromium, firefox and webkit with 0 unexpected failures (DEF-005's `test.fail` stays); full unit regression; AC-1..AC-9 re-confirmed. Then add a round-3 addendum to the test report | — |

DEF-005 is **not** in the pass: it is deferred (C29). Performance is not re-run, because nothing in F1–F6 adds client JS beyond an inline script of a few hundred bytes, and F6 reports the figure.

**Exit criteria (all required for the conversion)**
- E1: the orchestrator runs G5 on the new head: lint, tsc, unit and build green.
- E2: reviewer-quality and reviewer-standards each give APPROVE or APPROVE WITH COMMENTS on the delta. reviewer-security does too, if F1 touches script, nonce or CSP code, and always on F2's SEC-03 strictness.
- E3: QA has done everything in F7 and recommends ACCEPT.
- E4: PR CI is green on the final head.
- E5: no new finding of Minor or higher, no new defect, and no test removed or weakened (the test count does not go down).
- E6: the round count stays within the lean loop limit (3).

**Conversion:** if E1–E6 all hold, the orchestrator appends "NUT-14 story gate converted to CONDITIONAL GO per master's 2026-12-11 record" with the evidence links. It then follows M1–M4 below. If anything differs (a fix not achievable, a new Minor, DEF-006 still intermittent, a new defect), master is called.

**Accepted and deferred (reasons in D-022)**
| ID | Sev | Decision | Tracking |
|----|-----|----------|----------|
| DEF-005 (NUT-77/#37) | Sev-3 | Deferred. No product screen raises a toast yet (the gallery is not served in production, AC-9 env gate), and a fix through Sonner internals is uncertain in size | C29 |
| SEC-02 | Minor | Deferred by ruling: ADR-007 `style-src-attr` in NUT-15, server `z.literal(true)` consent in NUT-17 | C30, #41 |
| SEC-07 | Info | First story with Dialog, Sheet, Popover or Select | C30 |
| PRF-01 | Minor | CI budget check | #35, C31 |
| PRF-02 | Minor | Mount or lazy-load `<Toaster>` only where toasts are raised | C31, #41 |
| PRF-03 | Minor | CLS / LCP render-delay assertions when the Diary route exists | C32, #41 |
| QLT-13, QLT-15, deviation (b) | Minor / Info | Needs a ux-expert ruling; `closeButton` is gallery-only until then (F6) | C33, #41 |
| STD-16 (QA part) | Info | QA e2e files over 400 lines (`nut-14-qa-tokens-theme` 676, `nut-14-qa-focus-motion` 421); two lint-rule suites overlap; test-cases file names the removed `tokens.test.ts` | C34 |
| SEC-09, SEC-10 | Info | Optional hardening (dynamic `import()` lint selector; `watchPage` around toast tests). SEC-10 may ride along with F2 | #41 |
| QLT-05 (zod half), STD-12, PRF-04..06, SEC-05, SEC-08, QLT-16, STD-13 | Info | As in consolidated §C; no action here | report files |

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C29 | scrum-master (AC) → developer | Dev Context and AC of the **first story that raises a toast in a user-facing screen** (the LOG Undo story at the latest); NUT-77 / #37 stay open | Add the DEF-005 fix as an AC. A toast must not close while it or a control in it has keyboard focus, and it gets the rest of its 5 s after focus leaves (UX A-07, WCAG 2.2.1). QA switches `test.fail` "AC3-14 DEF-005" to `test`. **That story's gate is blocked without it**, and G8 is blocked if any product toast ships without it | Ready (DoR) of that story; check at its story gate |
| C30 | scrum-master (Dev Context) → developer | NUT-15 and NUT-17 (Jira) Dev Context | Quote SEC-02 in both: NUT-15 relaxes `style-src-attr` per ADR-007; NUT-17 checks consent on the server with `z.literal(true)` and does not trust the hidden Radix input. **Any story gate that puts a Checkbox inside a production `<form>` before both are in place is blocked.** Quote SEC-07 (`get-nonce` `setNonce`) in the first story that uses Dialog, Sheet, Popover or Select | NUT-15 / NUT-17 Ready; checked at their story gates |
| C31 | product-owner (place #35) → developer; scrum-master (PRF-02 in NUT-15) | #35; NUT-15 Dev Context | #35, the CI check for the 200 KB per-route JS budget (method in architecture §7 v1.0.5), lands no later than the first S2 story gate. Until then, reviewer-performance reports the §7 figure for each changed route at every story gate. NUT-15 mounts or lazy-loads `<Toaster>` only where toasts are raised and measures again | #35: first S2 story gate. PRF-02: NUT-15 story gate |
| C32 | qa-engineer | `nfr.yml` Lighthouse run; test plan | Add CLS ≤ 0.1 and an LCP render-delay assertion for `/` and the Diary route (PRF-03, Inter `preload: false`) | Story gate of the first story that renders the Diary route |
| C33 | ux-expert | UX spec §7 | Decide where the toast close button sits and the colour of its ring (QLT-13 and developer deviation (b)), and whether the toaster region gets a ring or the Alt+T hotkey is turned off (QLT-15) | Before any story turns `closeButton` on, and at the latest before the LOG Undo story is Ready |
| C34 | qa-engineer | `e2e/nut-14-qa-tokens-theme.spec.ts`, `e2e/nut-14-qa-focus-motion.spec.ts`, `tests/acceptance/nut-14/lint-guards.test.ts` vs `tests/lint/vendor-imports.test.ts`, `NUT-14-test-cases.md` | Bring the files to ≤ 400 lines (coding-standards §1) or justify them inline. Decide which lint-rule suite stays, with no assertion lost. Correct the stale `tokens.test.ts` reference | QA's next edit of the NUT-14 files, at the latest Thu 17 Dec 2026; not merge-blocking |

**Merge steps (after the conversion; MERGE_POLICY all-auto)**
- **M1 (orchestrator):** all required checks are green on the final head, and the PR still carries no `docs/project-state.md` (D-017 scope rule).
- **M2 (orchestrator):** labels: `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`. Remove `review:standards-changes-requested`, `review:quality-changes-requested` and `gate:g6-changes`.
- **M3 (orchestrator):** squash title `feat(design): design tokens and base components (DS-01) [NUT-14]`. The body summarises fix rounds 1 and 2. Exclude local user files (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`).
- **M4 (orchestrator):** watch the first `master` push run, which covers all browsers. If it is red, raise a Sev-2 defect against NUT-14 at once and fix forward before any other story merges, then inform master (RISK-018). QA sets NUT-14 to Done after the merge; NUT-79, NUT-80 and NUT-78 close with QA's verification.

**Schedule note:** the pass and its re-verification cost about 1 day of the D-021 window (S1 ends 16–21 Dec). The rest of Sprint 1 may continue in parallel. The developer can branch NUT-15 from the NUT-14 head after F1–F6 and rebase once NUT-14 merges. This changes no quality step.

**Risks registered:** RISK-018 is new: PR CI runs Chromium only, so cross-browser failures surface only after the merge (9 🟡). RISK-015 gets a note about this pass's cost. Nothing changes for RISK-016.
**Decisions recorded:** D-022 (NUT-14 story-gate rulings and the no-known-red-merge rule).

**Rationale:**
- The story's design system is sound. All four reviewers approve, every AC passes in Chromium against an independent oracle, and no Blocker, Critical or Major is open.
- A merge now would put a known red, and partly random, cross-browser run on `master`. Every later story would branch from that state, and their CI would hide new regressions.
- DEF-006 also shows that the AC-4 "no flash" promise is not reliable in a supported browser.
- Both problems are small and local (one spec file, one first-frame fix). Fixing them now costs about a day. A red trunk would cost every later story.
- The trivial Minors (DEF-004, QLT-14, STD-09/14/15) ride along at almost no extra review cost.
- Everything with no user exposure today is deferred with an owner and a gate that blocks: the toast focus pause, the Checkbox-in-form gap, the budget check and the close-button ruling.

## Story gate (lean: G6 + G7) — STORY-01.04 · NUT-14 — attempt 2 — 2026-12-11

- **Decision:** **CONDITIONAL GO**. Conditions C29–C35 apply. Merge after pre-merge step P1 and merge steps M1–M4.
- **Decided by:** master. The orchestrator did not self-record the conversion, because E5 does not hold literally.  ·  **Human override:** none
- **Artefacts evaluated:** PR #32, head `4039487`.
  - Code head `c65aa58`. The commits from `c023f80` to `c65aa58` are the F1–F6 fixes. `49a758e` is QA: a test fix and `docs/07-qa`. `4039487` holds the round 3 review reports.
  - Round 3 reviews (`docs/06-reviews/NUT-14/{quality,standards,security}.md`, delta `c337f1e..c65aa58`).
  - The test report's "Round 3 addendum", plus DEF-004, DEF-006, DEF-007 and DEF-008.
  - CI 48738075469 on `c65aa58` and 48757900264 on `49a758e`, both green. CI 48758920286 on `4039487` was in progress when this was decided.
  - GitHub #42 (open, `follow-up`) and #43 (DEF-008, closed).

| # | Exit criterion | Result | Evidence |
|---|----------------|--------|----------|
| E1 | G5 on the new head | ✅ | At `c65aa58`: lint 0, tsc 0, unit 764/764, CI 48738075469 green. At `4039487`: lint 0 and tsc 0, run again by the orchestrator |
| E2 | Delta reviewers approve | ✅ | Quality, standards and security all give APPROVE WITH COMMENTS, with 0 Blocker, Critical or Major. Security signed off F1: the `<head>` script is a fixed string with only a constant interpolated, and there is no CSP, header or dependency change. Security also confirmed F2 keeps SEC-03 at full strength: exactly 3 events on Chromium and WebKit, every other `[csp]` entry fatal, and a 1–3 range on Firefox only (SEC-12, Info) |
| E3 | QA F7 and ACCEPT | ✅ | AC4-03 dark passed 10/10 on Firefox and 10/10 on Chromium. Its sensitivity case still detects the defect in all three browsers. DEF-004, DEF-006 and DEF-007 are verified fixed. AC-1..AC-9 pass. All-browser e2e (`--workers=3`): Chromium 244 pass, 1 fail (DEF-008, since fixed), 1 skip; Firefox 225/2F/19S; WebKit 226/1F/19S. The non-NUT-14 failures are under #42. Recommendation: ACCEPT |
| E4 | PR CI green on the final head | ✅ / M1 | 48757900264 on `49a758e` is green. `4039487` is docs only, but its run is still in progress, and P1 adds one more head anyway → M1 |
| E5 | No new Minor or higher, no new defect, no test weakened | ⚠️ (decided below) | Three deviations: (a) **STD-17**, a new Minor: a 101-character comment at `e2e/nut-14-design-tokens.spec.ts:213`. (b) **DEF-008**, a new Sev-4 test defect in QA's AC3-12, already fixed. (c) **#42**, a Firefox `networkidle` flake. No test was removed or weakened: the split went from 20 to 17 + 3 cases, with the QLT-14 case added (standards); DEF-004's `it.fails` is now `it`; the SEC-03 strength check is above |
| E6 | Within the loop limit | ✅ | Round 3 of 3 |

**Rulings on E5**
1. **STD-17 is fixed before merge (P1).** One comment line is re-wrapped, the same rule applied in STD-09. It costs one CI run and no re-review: the orchestrator confirms the diff touches only that comment. The STD-16 residual (Info, PR wording) is a PR-body edit in the same step.
2. **DEF-008 is accepted without a re-review.** Master read the diff: `49a758e` adds 3 lines to `e2e/nut-14-qa-components.spec.ts` that call the existing `waitForHydration` helper before counting inputs. The helper is already used at lines 261 and 278 and in the contrast spec. The assertion is unchanged, so the test is stricter, not weaker. QA verified 40/40 and the whole file 45/45. It is a QA-owned test defect in QA's own file, and it is closed (NUT-81, #43).
3. **#42 does not block this merge. It blocks the next story merge (C35).** D-022 rule 1 is clarified in D-023: a "known failure" is a case expected to leave the push run red after CI's one retry. That means it is deterministic, or it has failed twice in a row in a measured run, or its measured per-attempt failure rate is ≥ 10 %. For comparison, DEF-006 was about 75 % per attempt, and DEF-007 failed every time. #42 is 7 of 330 attempts (2.1 %) on this machine, with no case failing twice. NUT-12 AC6-05 already shows as "flaky" on `master` itself (run 47537212231), so it is not this story's. QA's estimate that the first post-merge run goes red is under 5 %. The rate difference against `master` (0/330, p ≈ 0.01) is real but has no mechanism, so #42 must be fixed before more code lands on `master`, and M4 still applies.
4. **DEF-005 is deferred by master.** It was deferred at attempt 1 (D-022 (4), condition C29). It stays **Open** (NUT-77, #37), and QA updates the DEF-005 status line to say "Open, deferred by master: D-022 / C29". C29 blocks the first story that raises a toast in a product screen, and G8.
5. **C30 reading confirmed** (scrum-master, NUT-1 14670). NUT-17 has no Checkbox, so its `z.literal(true)` consent rule is a forward rule. C30 still blocks any story gate that puts a Checkbox inside a production `<form>` before both halves are in place. Those halves are ADR-007 `style-src-attr` in NUT-15, and a server-side `z.literal(true)` check that does not trust the hidden Radix input, in that story. The scrum-master quotes the second half in the Dev Context of the first story with a Checkbox in a form.
6. **New Info items, no action before merge.** QLT-17 and QLT-18 = SEC-11: wrap the whole head script in `try` and share the theme settings. They are reachable only once a theme switcher or a corrupt stored value exists, and are done with the theme-switcher story. QLT-19 is praise. STD-18 and STD-19 are Info. SEC-12 is accepted (Firefox count range; CI keeps the exact count). All of these are added to #41.

| # | Check (G6/G7) | Mandatory | Result | Evidence |
|---|---------------|-----------|--------|----------|
| G6-1/2/3 | Four reports, 0 Blocker or Critical, Majors handled | ✱ | ✅ | Round 3 delta reports above. Performance (round 1, approve with comments) needed no re-run: F6 reports 146.9 KB for `/` under the §7 method |
| G7-1 | Every AC verified | ✱ | ✅ | 9/9. AC-4 now holds in all three browsers (DEF-006 verified) |
| G7-2 | No Sev-1/Sev-2 | ✱ | ✅ | Open: DEF-005 (Sev-3, deferred, C29) only |
| G7-3 | Regression green | ✱ | ✅ | PR CI green. All-browser run: DEF-007 fixed, and the remaining first-attempt flakes are below the D-023 threshold and tracked in #42 / C35 |
| G7-5 | Accessibility | | ⚠️ | DEF-005 (WCAG 2.2.1) is deferred under C29; no product toast exists yet |

**Pre-merge step**
- **P1 (developer):**
  - Re-wrap `e2e/nut-14-design-tokens.spec.ts:213` at 100 characters, in a comment-only commit.
  - Edit the PR body for the STD-16 residual (the 4 wording points in `standards.md`).
  - The orchestrator confirms `git diff 4039487..HEAD` changes only that comment, then continues with M1–M4.

**Conditions** (C29–C34 as recorded at attempt 1, now in force)
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C35 | qa-engineer (specs) with developer | #42: `e2e/security-headers*`, `nut-11-ac8-headers-extended`, `nut-11-a11y-basics`, NUT-12 AC6-05 spec | Replace `waitForLoadState("networkidle")` with `load` plus an explicit app-ready signal (e.g. `window.next`). Guard `app?.stop()` in the NUT-12 `afterAll`. **No assertion weakened.** Then repeat QA's Firefox measurement (33 tests × 5 × 2) with 0 failures. Use a separate test-only PR (D-017 scope rule) | Merged **before the next story PR merges to `master`**. That merge waits for it |
| C29–C34 | as at attempt 1 | | Unchanged. C30 is clarified in ruling 5 | as at attempt 1 |

**Merge steps:** M1–M4 as at attempt 1. On M2, the labels are now `review:*-approved`, `gate:g6-pass` and `gate:g7-pass`. M4: if the first `master` push run is red after its retry, raise a Sev-2 defect against NUT-14 and fix forward before any other merge. A "flaky" note for #42 or AC6-05 cases is expected and is not red. After the merge, QA sets NUT-14 to Done.

**Risks:** RISK-018 note: the first measured cross-browser pass worked (DEF-006 and DEF-007 were caught before the merge), and #42 is the residual. The score is unchanged at 9 🟡.
**Decisions recorded:** D-023 (D-022 rule 1, what counts as a "known failure"; E5 rulings).

**Rationale:**
- Every fix from attempt 1 is in and verified. Security signed off the new `<head>` script. All nine ACs hold in every supported browser.
- What is left is small: a one-line comment fix, a QA test defect already fixed by making a test stricter, and a low-rate flake tracked to a deadline.
- Holding the story back for the flake would protect `master` less than C35 and M4 do, and would cost the Sprint 1 critical path (NUT-15 depends on this story).

## Story gate (lean: G6 + G7) — C35 / PR #44 (NUT-14 condition, #42, test-only) — 2026-12-11

**Decision:** GO — auto-pass (lean rule), recorded by orchestrator. **Head:** 8e6696f (code 9aedc13 + QA AC8-13b).

| Check | Result | Evidence |
|---|---|---|
| G5 build/lint/type/unit | Pass | orchestrator at 9aedc13 (lint 0, tsc 0, unit 764/764) |
| 4 reviewer verdicts | standards AWC, quality AWC (round 2), performance AWC, security AWC (round 2) | `docs/06-reviews/NUT-14-C35/*.md` |
| Open Blocker/Critical/Major | 0 (SEC-01, QLT-01 Major closed round 2) | same |
| Security condition (AC8-13b catches late request, 3 browsers, retries 0) | Met: new helper 0/10 misses per browser; old helper misses Chromium 10/10, WebKit 1/40, Firefox 0/40 (control discriminates mainly on Chromium; noted, not blocking) | `docs/07-qa/NUT-14-test-report.md` §"C35 round-2 QA" |
| QA recommendation | ACCEPT; full run 700 passed / 41 designed skips / 0 failed / 0 flaky, retries 0 | same; NUT-14 14704 |
| CI | Green, run 48812865428 at 8e6696f | PR #44 |
| Rebuttal pending | None | — |

**Deferred Minors:** QLT-07, QLT-08 (and SEC-06 residual = QLT-08) → #41 tech debt. Optional: 1 s-delay AC8-13b variant to discriminate on Firefox/WebKit (QA offer) → #41.
**C35:** closed on merge of PR #44.

## Story gate (lean: G6 + G7) — DEF-024 / NUT-111 / PR #85 (Sev-2 fix-forward of NUT-19 M4, test-only) — 2026-12-14

**Decision:** GO — auto-pass (lean rule), recorded by orchestrator. **Head:** 832bd32.

| Check | Result | Evidence |
|---|---|---|
| Defect + root cause | Master push run 49335651201 red: (1) WebKit keyboard-date helper picked one route from a sanitisation probe, Linux WebKit needs `MM/DD/YYYY`; (2) Gitleaks generic-api-key on a synthetic fixture (NUT-19 SEC-06); (3) AC6-05 race found on the PR | `docs/07-qa/defects/DEF-024-*.md`; NUT-111, #84 |
| G5 lint/type/unit + targeted e2e | QA: eslint, prettier, tsc clean; vitest 53 + 7; locked 3-engine QLT-03 6/6 (Windows); Linux Playwright 1.65.2 image probe 3 engines × 4 dates | PR #85 comments |
| 4 reviewer verdicts | standards AWC, quality AWC (QLT-01/02 fixed in 832bd32), performance APPROVE, security AWC | `docs/06-reviews/NUT-111/*.md` |
| Open Blocker/Critical/Major | 0 | same |
| CI | Green, run 49363439462 at 832bd32 (PR CI is chromium-only; Linux WebKit first runs on the master push, QLT-04) | PR #85 |
| Rebuttal pending | None | — |

**Deferred:** STD-02 (named constant for the 750 ms route window) → #83. Security SEC-02 (PR Gitleaks scans first 30 commits) → #86. SEC-01 (quoted value in NUT-19 security report) redacted 3dbbf6b.
**After merge:** the master push run must be green on 3 engines + Gitleaks; that closes NUT-19 M4 and DEF-024. If a QLT-03 WebKit test fails, DEF-024 reopens (Sev-2, no other merge).

## Story gate (lean: G6 + G7) — C51 / PR #78 (NUT-18 gate condition, #70, test/CI-only) — 2026-12-14

**Decision:** GO — auto-pass (lean rule), recorded by orchestrator. **Head:** 0d7eb58.

| Check | Result | Evidence |
|---|---|---|
| G5 lint/type/unit | Pass (QA author: prettier, eslint, tsc clean; vitest `tests/scripts` + nfr-and-csp; quality re-ran 149/149) | PR #78 comment 7702057277 |
| 4 reviewer verdicts | round 2: standards AWC, quality AWC, performance AWC, security APPROVE | `docs/06-reviews/C51-PR78/*-r2.md` |
| Open Blocker/Critical/Major | 0 (STD-01, PRF-01..03 Major closed round 2 per architecture v1.0.11 §7 R1–R6) | same; `consolidated.md` |
| Measurement (C51 widened) | Met: signed-in Diary ends on exactly `/diary/2026-11-18` in 3/3 runs; LCP median 1,338 ms, CLS 0; probes 7–13 ms; mobile `/login` TTFB recorded (563 ms throttled = 562.5 emulated; 12 ms unthrottled) | nfr.yml 49302540226; #70 comment 7702053762 |
| Secret hygiene | Gitleaks hit on synthetic fixture in d391c83: security confirmed synthetic, `.gitleaksignore` exact fingerprints accepted (SEC-07) | security-r2.md |
| CI | Green, run 49305159441 at 0d7eb58 | PR #78 |
| Rebuttal pending | None | — |

**Deferred Minors/Info:** QLT-09 (= PRF-10), STD-14..18, Info items → #81. STD-10 (branch prefix) accepted for this PR.
**C51:** closed on merge of PR #78. **C38:** architect part settled (v1.0.11, no rewrite of `/`, follow-up #79); QA part closes after one green `nfr.yml` dispatch on `master`. **For master:** RISK-019 triggers → 1,620 ms LCP and 200 ms probe warn (architect ruling); DEF-013 closure (QA + master).

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.05 · NUT-15 — 2026-12-12

- **Decision:** **NO-GO for merge (attempt 1)**, with a short fix pass and a recorded conversion. When exit criteria E1–E6 below all hold, the gate becomes **CONDITIONAL GO** with conditions C36–C39. The orchestrator records the conversion without calling master again (the NUT-14 pattern, D-022 (3)).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** QA recommends ACCEPT *with conditions*, and five Sev-3/4 defects need a fix-or-defer ruling.
- **Artefacts evaluated:**
  - [PR #46](https://github.com/sankumar76/Nutrelia-App/pull/46) at head `679b6c1`: open, `MERGEABLE`. Code head `16cb9f3`. `git diff --stat 16cb9f3 679b6c1` over `src scripts prisma .github package*.json *.config.*` shows only `.github/workflows/nfr.yml` (+55) and `.github/lighthouserc.json` (+23), which are QA's C32 files.
  - `docs/06-reviews/NUT-15/{standards,quality,performance,security}.md` (round 1 at `a6b14bf`/`5eb25ce`, round 2 at `9036e58`, committed in `c12adb6`) and `consolidated.md`. The standards "Round 3" check of QA's test delta was still running.
  - `docs/07-qa/NUT-15-test-report.md` and `docs/07-qa/defects/DEF-009..DEF-013` (head `679b6c1`).
  - **CI run 48957310410 on `679b6c1`: FAILED.** `quality` › `npm test`: `tests/acceptance/nut-12/ac8-config.test.ts:75,91`, both AC8-04 cases: `expected [ '.github/workflows/nfr.yml' ] to deeply equal []`. Vitest: 2 failed / 1070 passed / 1 skipped. Build and e2e did not run. CI 48945063911 on `16cb9f3` was green. `master` push runs 48760655660 (`731cac8`) and 48814102429 (`d6727c9`) are green on all three browsers.
  - Jira NUT-15 (hand-offs 14747–14803), NUT-82..85 and NUT-88. GitHub #47 and #50–#53, #57. Architecture v1.0.6/v1.0.7 §7 and §10, and PRD NFR-01 (on the PR branch).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Round 2 verdicts: security APPROVE; standards, quality and performance APPROVE WITH COMMENTS. All four reports are in `docs/06-reviews/NUT-15/` |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Every round-2 summary shows 0 Blocker and 0 Critical |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | QLT-01/02/03 fixed and covered by unit and e2e tests. PRF-01 fixed: `/diary/[date]` 179.39 KiB, 20.6 KiB of headroom. STD-01 was accepted as a recorded exception in architecture v1.0.7 §10 and is guarded by `tests/config/message-files.test.ts`; it is now recorded in D-024 (1) |
| G6-4 | Findings cite file:line | | ✅ | For example STD-14 `src/server/redirect-to-today.ts:1`, QLT-10 `label-tooltip.tsx:41-42`, PRF-03 `src/lib/utils.ts:12-18`, SEC-01 `e2e/nut-15-app-shell-layout.spec.ts:286-334` |
| G6-5 | Post-review code change reviewed | | ⚠️ | `16cb9f3` (QLT-10/PRF-07 focus restore, STD-14 `server-only`) came after the round-2 review at `9036e58`. It is covered by QA's run on `16cb9f3` and by its own new e2e test (3 browsers), but no reviewer has read the diff yet. That review goes into E2 |
| G7-1 | Every AC verified with evidence | ✱ | ⚠️ | AC1–AC10 pass on 3 engines (test-report matrix). Two ACs pass only partly: AC5-06 says hostile paths never 5xx, but `/diary/%…` answers 500 (DEF-009); AC7-09 needs a 24 px skip-link target and it is 21 px (DEF-010). Both are fixed in this pass |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | Open defects: DEF-009, 010, 011 and 013 (Sev-3); DEF-012 (Sev-4); DEF-005 (Sev-3, deferred C29) |
| G7-3 | Regression recorded and green | ✱ | ❌ | **The PR CI is red at the head QA recommends** (run 48957310410, above). The failure is deterministic: QA's `nfr.yml` names `DATABASE_URL` and `DATABASE_URL_UNPOOLED` and is not on the NUT-12 AC8-04 reader allow-list. QA's local Vitest excluded `tests/acceptance/nut-12/**` "for want of a database", but AC8-04 is a static file scan that needs no database. QA's Jira hand-off (14803) said "CI green", but that was true only of `16cb9f3`. The local e2e is otherwise acceptable: run 2 had 1130 passed / 40 failed, all classified (1 environment, about 15 QA spec defects fixed, about 24 load timeouts); runs 3–5 then passed every NUT-14/NUT-15 spec on 3 browsers |
| G7-4 | Exploratory notes | | ✅ | EXP-1, EXP-2 and EXP-4 found DEF-009..011. EXP-3 and the screen-reader pass are Santhosh's (D-019 pattern) |
| G7-5 | Accessibility for UI stories | | ⚠️ | axe found 0 serious or critical issues at 3 widths × 2 themes, and the keyboard walk and route-focus checks pass. DEF-010 (WCAG 2.5.8, AA) is fixed in this pass |
| G7-6 | Non-functional | | ⚠️ | CSP is exact (G-01..G-03). The JS budget passes: `/` 170.34 KiB, Diary 179.39 KiB. CLS is 0. Playwright LCP: `/` 984 ms, Diary 852 ms (mobile). Lighthouse mobile on a loaded machine: Diary 1888 ms (pass), `/` 2644 ms (fails the v1.0.6 error-level assertion) = DEF-013, ruled below |
| X-1 | Previous rulings applied | | ✅ | D-012a: no new gradient or glass. D-017: the PR carries no `project-state.md`. The architecture, ADR and UX changes come from the NUT-15 reviews; the NUT-17/19 prep in v1.0.7 and ADR-002 is accepted in this PR (D-024 (5)). D-022/D-023: all-browser run present. C30 (NUT-15 half): ADR-007 `style-src-attr` landed and was checked in a real browser (G-01) |
| X-2 | A6 (G5, WebKit `nut-14-toast` close button) | | ✅ | This is DEF-005 showing under load, not NUT-15: `master` 9/148 against branch 10/148 under the same load, with the same signature (developer 14752, quality 14757). The `master` push matrix is green on all browsers, and QA's 2-worker run 3 passed every NUT-14 spec. Under D-024 (3) it is not a known failure |

**Fix before merge: one pass, about half a day, then delta re-verification**
| # | Item | Owner | Required change | Re-verified by |
|---|------|-------|-----------------|----------------|
| F1 | **DEF-014 (new; QA-owned; breaks CI)** | qa-engineer | Record DEF-014 (Jira Bug + GitHub `bug`): QA's `nfr.yml` breaks NUT-12 AC8-04. In `tests/acceptance/nut-12/ac8-config.test.ts`, add `".github/workflows/nfr.yml": "migration"` to **both** `UNPOOLED_ALLOWED` and `POOLED_ALLOWED`, the same scope as `ci.yml`. Change nothing else in that file. This is not a weakening: AC8-04 lists CI files as allowed readers, and `nfr.yml` is a CI workflow with placeholder credentials. Also edit the `test.fail` reasons for DEF-011 and DEF-012 so that each names its DEF ID, Jira key and condition (C36, C37); see ruling (b) | Orchestrator: confirm the diff of that file is exactly the 2 added lines. Standards round 3 covers the rest |
| F2 | **DEF-009** (NUT-82 / #50), Sev-3 | developer | `/diary/<malformed percent-encoding>` must answer the same 404 not-found page as every other unknown path. Catch only the decode failure (`URIError`) of the date segment, or validate the raw segment before decoding. Never catch broadly or swallow other errors. Add a unit test for the decode path. QA removes the two `test.fail` markers in `nut-15-qa-routes.spec.ts` AC5-06 | reviewer-security (SEC-05, request-path parsing) and reviewer-quality; QA re-runs all 14 hostile paths |
| F3 | **DEF-010** (NUT-83 / #51), Sev-3 | developer | `src/components/app-shell/skip-link.tsx`: apply the padding in the focus state (`focus:px-4 focus:py-2` or equivalent) so the focused link is at least 24 × 24 px. QA removes the marker in `nut-15-qa-keyboard-a11y.spec.ts:82` | reviewer-quality; QA |
| F4 | DEF-011 (NUT-84 / #52), optional | developer | Fix it in this pass **only if** the F2 change resolves it as a side effect (for example, invalid segments rejected before render, so the not-found page streams like `/diary/2026-11-18/extra`). Otherwise it is deferred under C36. The `test.fail` marker shows which case applies: a passing marked test fails the run, and then QA removes the marker | as F2 |
| F5 | Regression | qa-engineer | Verify DEF-009, DEF-010 and DEF-014 (and DEF-011 if F4 lands). Fill in their Fix & Verification rows. **Before ACCEPT, cite a green PR CI run on the exact head you recommend.** Run Vitest with every suite that can run without a database; suites excluded locally are named in the report together with the CI run that covers them. Run the full e2e suite with `E2E_ALL_BROWSERS=true` and at most 2 workers: 0 unexpected failures, classified per D-023/D-024 (3). Then add a "Round 2 addendum" to the test report | — |

**Exit criteria (all required for the conversion; materiality bar per the NUT-14 lesson)**
- E1: G5 on the new head: lint, tsc, unit and build green (the orchestrator runs them).
- E2: delta reviews give APPROVE or APPROVE WITH COMMENTS with 0 Blocker/Critical/Major. Quality reviews the code delta `9036e58..<new head>` (QLT-10/PRF-07 in `16cb9f3`, F2, F3). Security reviews F2. Standards gives its Round 3 verdict on QA's tests plus F1–F3.
- E3: QA completes F5 and recommends ACCEPT, with every AC passing apart from the deferred DEF-011/DEF-012 parts.
- E4: PR CI is green on the final head: quality, security and e2e.
- E5: no new Major or higher, no new Sev-1/Sev-2 defect, and no test removed or weakened (the count may drop only by the removed `test.fail` markers, which become plain passing tests). A new Minor or Info in comments, docs or test code is fixed in the pass or added to #58 by the orchestrator, without calling master.
- E6: this is round 3 of 3 (lean loop limit).

**Conversion:** if E1–E6 all hold, the orchestrator appends "NUT-15 story gate converted to CONDITIONAL GO per master's 2026-12-12 record" with the evidence links, then follows M1–M4. Anything else goes back to master: a fix that cannot be done, a new Major, a new Sev-1/2, or a red CI.

**Per-defect rulings (reasons in D-024)**
| ID | Sev | Ruling | Owner · due |
|----|-----|--------|-------------|
| DEF-009 (NUT-82/#50) | Sev-3 | **Fix now (F2).** A 5xx on a hostile path breaks AC5-06 and SEC-05, and every hit will be a false error alarm once STORY-01.08 reports 500s. The fix is small | developer · this pass |
| DEF-010 (NUT-83/#51) | Sev-3 | **Fix now (F3).** It is an AA accessibility failure in an explicit AC (AC7-09), and the fix is one class | developer · this pass |
| DEF-011 (NUT-84/#52) | Sev-3 | **Defer (C36)** unless F4 resolves it. Status, title and rendered content are correct in all 3 engines. Only no-JS clients and crawlers see an empty body, the app needs JS, and the size of a fix is uncertain (streaming plus `notFound()`) | developer via scrum-master · STORY-01.08 story gate; blocks G8 |
| DEF-012 (NUT-85/#53) | Sev-4 | **Defer (C37).** It is latent: no user-entered text is rendered in `main` yet, and the 80-character name case passes | developer via scrum-master · gate of the first story that renders user-entered text in `main`; blocks G8 |
| DEF-013 (NUT-88/#57) | Sev-3 | **Defer with a ruling (C38).** NFR-01 measures the Diary document, and the Diary passes. `/` gets an architect decision and a measurement on a GitHub runner | solution-architect · Thu 17 Dec; qa-engineer · runner result before the next story merge |
| DEF-014 (new) | QA, breaks CI | **Fix now (F1)** | qa-engineer · this pass |

**Rulings on the questions put to master**
- **(a) DEF-013 target URL.** The binding NFR-01 target is the **Diary document `/diary/<date>`** (PRD NFR-01: "Diary LCP p75 ≤ 2.0 s"). In-app links already point straight at `/diary/<today>` (PRF-04, built on the server). `/` is a separate figure, an entry point that includes one redirect round trip. Users who type the bare domain do pay that round trip, so it is not waved away. By **Thu 17 Dec**, the architect amends §7 and chooses one of two options: (i) keep `/` at error level and remove the round trip (for example, serve the Diary at `/` through a proxy rewrite); or (ii) assert `/` at warn level with a stated entry-point budget, and say that NUT-17's post-sign-in redirect and any start URL target `/diary/<today>` directly. QA then aligns `.github/lighthouserc.json`. Master recommends (ii) now and (i) only if a runner measurement shows `/` above about 3 s. **Authoritative figure:** within one working day after the merge, QA dispatches `nfr.yml` on a GitHub runner. If the **Diary** median LCP is above 2,000 ms or the server response is above 600 ms, that is an NFR-01 miss (Major per architecture §7). It is raised as Sev-2 against NUT-15 and blocks the next story merge until it is fixed forward. The local figures come from a loaded machine (4 of 6 runs warned of a slow CPU), so they are not authoritative either way.
- **(b) `test.fail` markers and D-022/D-023.** D-022 (1) allows a `test.fail` marker **only** for a deterministic, deferred product defect that has a condition. So: the DEF-009 and DEF-010 markers are removed in this pass, and the PR does not merge while they remain. The DEF-011 marker (C36) and the DEF-012 marker (C37) are allowed: both defects are deterministic, deferred and conditioned. Each reason string must name the DEF ID, the Jira key and the condition (F1). DEF-013 needs no marker, because timing assertions do not run in the default CI (architecture §7). DEF-005 is unchanged (C29). The standards Round 3 check confirms the strings.
- **(c) STD-01 exception:** recorded as D-024 (1), with replacement text for coding-standards §10 (Santhosh, C39).
- **(d) C31 / #35:** the **PRF-02 half of C31 is closed.** `<Toaster>` is not in the root layout (G-06), and Radix Tooltip is lazy-loaded and never reaches phones (PRF-02 verified). **The #35 half stays open, with a tighter due date:** #35 is part of the Definition of Ready of the **first S2 story that adds client code to `/diary/[date]`**, and at the latest the first S2 story gate. Headroom is 20.6 KiB, and the Undo toaster alone is about 10 KiB (PRF-01 round 2). #35 reports in KiB (204,800 B, architecture v1.0.7 §7) and adds an information column for lazy chunks per route (PRF-06 addendum, #58). Until then, reviewer-performance states the §7 figure at every story gate. The coding-standards §7 "200 KB" text goes to Santhosh under C39.

**Conditions (in force on conversion)**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C36 | scrum-master (AC) → developer | STORY-01.08 Dev Context; NUT-84 / #52 stay open | DEF-011: the bad-date not-found page (`/diary/not-a-date`, `/diary/2026-13-45`, `/diary/2026-02-29`) is complete in the server HTML (one `main`, the H1). QA marks all three paths and flips the markers when fixed | STORY-01.08 story gate; blocks G8. Void if F4 fixes it |
| C37 | scrum-master (AC) → developer | Dev Context of the first story that renders user-entered text in `main`; NUT-85 / #53 open | DEF-012: `min-w-0` on the main flex child and `overflow-wrap: anywhere` on user text; the AC10-04 marker flips | That story's DoR, checked at its gate; blocks G8 |
| C38 | solution-architect; qa-engineer | Architecture §7, `.github/lighthouserc.json`; NUT-88 / #57 | Ruling (a): §7 amendment by Thu 17 Dec and QA config alignment. QA dispatches `nfr.yml` on a runner within 1 working day of the merge and records the figures on NUT-88. A Diary miss is Sev-2 and blocks the next merge | Architect: Thu 17 Dec. Runner result: before the next story PR merges |
| C39 | solution-architect; orchestrator → **Santhosh** | Architecture §10; `docs/standards/coding-standards.md` §7 and §10 | Architect (v1.0.8): STD-15 tree lines (`lib/lazy-module.ts`, `lib/route-focus.ts`, `lib/breakpoints.ts`, `components/common/label-tooltip*.tsx`, `server/redirect-to-today.ts`, `e2e/support/*`) and the STD-16 `ui → common` note. Santhosh: apply the D-024 (1) §10 line and the §7 KiB wording | Thu 17 Dec; not merge-blocking |
| C31 (revised) | product-owner → developer | #35 | As in ruling (d) | DoR of the first S2 story that adds client code to the Diary; at the latest the first S2 gate |
| C32 | — | — | **Closed on merge.** `nfr.yml` asserts CLS ≤ 0.1, LCP ≤ 2,000 ms and server response ≤ 600 ms. Render delay is a diagnostic (architecture v1.0.6); the Playwright perf spec is delivered. The LCP result carries on as C38 | — |
| C30 | — | — | NUT-15 half met (ADR-007 at G-01). Still open for the first Checkbox in a production form and the first `react-remove-scroll` component (SEC-03, v1.0.7) | as before |

**Accepted and deferred, no action before merge:** PRF-03 → #47 (now labelled `tech-debt`). STD-17, STD-18, QLT-11, QLT-12, PRF-06 addendum, PRF-08, SEC-06 → [#58](https://github.com/sankumar76/Nutrelia-App/issues/58). STD-09..13, QLT-08/09, PRF-05, SEC-02..05: Info, as in the reports. SEC-04 (sign-in check for `(app)`) → NUT-59.

**Merge steps (after the conversion; MERGE_POLICY all-auto)**
- **M1 (orchestrator):** all required checks are green on the final head, and the PR carries no `docs/project-state.md` and no `docs/00-governance/**`.
- **M2:** labels `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(shell): responsive app shell and empty Diary (DS-01) [NUT-15]`. Exclude local user files (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`). Architecture v1.0.7 lands on `master` with this PR. When ledger PR #31 is next rebased, keep v1.0.7 for `docs/04-architecture/**` (it already carries v1.0.5).
- **M4:** watch the first `master` push run, which covers all browsers. If it is still red after its retry, raise a Sev-2 against NUT-15 and fix forward before any other merge (RISK-018). Then run the C38 runner dispatch. QA sets NUT-15 to Done; NUT-82, NUT-83 and the DEF-014 Bug close with QA's verification.

**Risks:** RISK-019 is new: NFR-01 has thin margins and is measured only by a manual dispatch (9 🟡). RISK-015 gets a note for this pass (about half a day). RISK-018 is unchanged.
**Decisions recorded:** D-024 (STD-01 exception, NUT-15 rulings, the load-measurement clarification of D-023, the QA CI-citation rule).

**Rationale:**
- The story is sound. All four reviewers approve, no Blocker, Critical or Major is open, every AC holds on three engines, and the CSP and JS budget both hold.
- It cannot merge on a red PR CI. The failure is deterministic and costs two lines to fix.
- The pass is needed for DEF-014 anyway, so the two cheap user-facing defects go into it: a 500 on hostile input, and an AA target-size failure.
- Items that are latent, or uncertain in size with no user exposure (DEF-011, DEF-012), are deferred to the stories that make them matter. Both carry blocking conditions.
- The LCP question is settled on the NFR as written, the Diary document, and checked on a runner rather than on a loaded laptop.

### NUT-15 story gate — amendment 1 (2026-12-12, standards Round 3 on QA's delta)

The standards Round 3 verdict arrived after the record above: **REQUEST CHANGES**, Majors STD-22 and STD-23 (`docs/06-reviews/NUT-15/standards.md` Round 3; Jira NUT-15 14805). The decision (NO-GO attempt 1, recorded conversion) is unchanged. The fix pass is extended as follows.

| Finding | Sev | Ruling | Owner · where |
|---------|-----|--------|---------------|
| STD-22 | Major | This is DEF-014 / G7-3. It is fixed by **F1** (the 2 allow-list lines) | qa-engineer · F1 |
| STD-23 | Major | Resolved by ruling (b), with no new deferral. **DEF-009 and DEF-010 are fixed now** (F2, F3), and their markers are removed. Standards' concern about deferring DEF-009 without security does not arise, and security reviews F2 anyway. **DEF-011 is deferred under C36** (fixed in this pass only if F4 fixes it as a side effect). **DEF-012 is deferred under C37.** Their marker reasons name DEF, Jira key and C-number (F1). DEF-011 stays deferred: "cheap" is not shown (streaming plus `notFound()`), and no JS-enabled user is affected. QA also aligns `docs/07-qa/test-plan.md` §10 with D-022 (1) and D-024 (4) | qa-engineer (markers, test plan) · F1; developer · F2, F3 |
| STD-24 | Minor | Fix in this pass: remove the 4 `as` casts in `tests/acceptance/nut-15/ac6-error-page.test.ts` (type guards, as in STD-08) | qa-engineer · F1 |
| STD-25 | Minor | Fix in this pass: add `.lighthouseci/` and `lhci-reports/` to `.gitignore` and `.prettierignore` | qa-engineer · F1 |
| STD-26 | Minor | Fix in this pass: import the shell locators from `e2e/support/qa-shell.ts` instead of re-declaring them | qa-engineer · F1 |
| STD-27, STD-28 | Info | No action; the orchestrator adds them to #58 | orchestrator |

**E2 amended:** reviewer-standards re-reviews F1–F3 (Round 4, delta only) and must give APPROVE or APPROVE WITH COMMENTS with STD-22..26 resolved. All other exit criteria are unchanged. The loop count is unchanged: this is still round 3 of 3 for the code, and the standards Round 3 was the review of QA's delta in the same wave.

### NUT-15 story gate converted to CONDITIONAL GO per master's 2026-12-12 record

- **Recorded by:** orchestrator, 2026-12-12, without a new master call (conversion clause, D-022 (3), D-024). Conditions C36–C39 apply as recorded above.
- **Final head:** `4527b22` (QA docs only on top of code head `b758187`). PR #46 is `MERGEABLE`/`CLEAN` and carries no `docs/project-state.md` and no `docs/00-governance/**`.

| # | Exit criterion | Result | Evidence |
|---|---|---|---|
| E1 | G5 on the new head | ✅ | Orchestrator at `4527b22`: `npm run lint` exit 0 and `npx tsc --noEmit` exit 0. QA at `b758187`: `npm run build` passed; Vitest 1120/1121, and the one miss (nut-12 AC3-04, a 68 s timeout under machine load) passed 47/47 when its file was re-run alone |
| E2 | Delta reviewers approve | ✅ | Standards R4 + addendum AWC (STD-22..26 resolved), quality R3 + addendum AWC, security R3 + addendum APPROVE, performance R3 addendum APPROVE. Reports committed at `b758187` |
| E3 | QA F5 and ACCEPT | ✅ | `docs/07-qa/NUT-15-test-report.md` Round 2 addendum: ACCEPT with conditions. Every AC passes apart from the deferred DEF-011 (C36) and DEF-012 (C37) parts. DEF-009, DEF-010 and DEF-014 verified. All-browser e2e with 2 workers: 1175 passed / 12 failed / 220 skipped. All 12 were 30 s load timeouts and passed on a 1-worker re-run, giving 1187 passed / 0 failed (Jira NUT-15 14839) |
| E4 | PR CI green on the final head | ✅ | 48972778241 on `b758187` (code head) and 48996648133 on `4527b22`: success, covering quality, security and e2e |
| E5 | No new Major+, no new Sev-1/2, no test weakened | ✅ | No new finding at Minor or above; no new defect. No `test.fail` marker was added or removed this round. STD-27/28 are in #58 |
| E6 | Loop limit | ✅ | Round 3 of 3 |

**Next:** M1–M4 as recorded above (squash title `feat(shell): responsive app shell and empty Diary (DS-01) [NUT-15]`).

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.03 · NUT-13 — 2026-12-12

- **Decision:** **CONDITIONAL GO** (attempt 1). Merge after pre-merge steps P1–P3 and merge steps M1–M4. Conditions C40–C44 apply.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** an open Sev-3 (DEF-016) needs a deferral ruling, and the reviewers left a raw-SQL exception, the AC-5 reading (QLT-05) and architect items for master.
- **Artefacts evaluated:**
  - [PR #48](https://github.com/sankumar76/Nutrelia-App/pull/48) at head `78f4a03`: open, not draft. Code head `f082aef`. `git diff --stat f082aef 78f4a03`: QA docs plus 3 lines in `e2e/nut-14-qa-components.spec.ts` (DEF-017). The PR carries no `docs/project-state.md`, no `docs/00-governance/**` and no local user files (checked with `git diff --name-only origin/master...78f4a03`).
  - **CI 48997138937 on `78f4a03`: success** (quality, security, e2e). 48972703237 on `f082aef`: success. Both heads checked with `gh run view`.
  - `docs/06-reviews/NUT-13/{standards,quality,performance,security,consolidated}.md`; `docs/07-qa/NUT-13-test-report.md` (round 2 addendum); `docs/07-qa/defects/DEF-015..017`. Jira NUT-13 14840 (QA hand-off, cites CI on `78f4a03`, D-024 (7) met) and 14841 (brief).
  - **Base moved during the gate:** PR #46 (NUT-15) merged as `c979b6c`, and its `master` push run is still in progress. `git merge-tree origin/master 78f4a03` reports 3 conflicts: `docs/07-qa/test-plan.md`, `playwright.config.ts`, `tests/acceptance/nut-14/ac3-components.test.ts`. This is handled by P2.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Round 2: standards, quality, performance, security all APPROVE WITH COMMENTS; quality round 3 AWC at `25fcf09` |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Each round-2 summary: 0 Blocker, 0 Critical |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | STD-01 (index `map:`), STD-02 (explicit `select`) and PRF-01 (linear trim, 98 s → 0.6 ms) are fixed and verified in round 2. No Major is open. Open Minors: SEC-03, SEC-04 (architect; C42, #61) and QLT-05 (#49; C40) |
| G6-4 | Findings cite file:line | | ✅ | For example STD-02 `email-outbox.ts:29-35`, PRF-01 `linkify.ts:11-24`, SEC-04 `page.tsx:34`, QLT-R2-03 `email-outbox.ts:70-75` |
| G6-5 | Post-review change reviewed | | ✅ | `25fcf09` (comment and test changes) is covered by quality round 3. QA's `78f4a03` changes one assertion in another story's spec. Master read the diff (ruling 5) |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | AC-1..AC-9 pass (test-report matrix and round-2 table). AC-5 passes on the reading in ruling 2. The DEF-016 RSC status is a deferred side finding, not an AC failure: status, content type, headers and visible result match an unknown URL, and no data leaks |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | Open: DEF-016 (Sev-3, deferred C40). DEF-015 closed in 4 session zones; DEF-017 fixed |
| G7-3 | Regression recorded and green | ✱ | ✅ | PR CI green on the exact head. 3-browser e2e at 2 workers on `f082aef`: 797 passed, 1 failed (DEF-017, fixed, 30/30 + 18/18 repeats), 117 skipped by design. Full Vitest: 3 tests and 2 file set-ups hit 60 s timeouts under machine load. They passed 79/79 when re-run alone, and NUT-13 does not touch those files: load sensitivity per D-024 (6), not a failure. The CI quality job ran the full suite green |
| G7-4 | Exploratory notes | | ✅ | Test report §"Exploratory Testing"; observations O-1..O-9 |
| G7-5 | Accessibility (UI) | | ✅ | axe: 0 serious or critical in 8 states × 3 browsers; caption and `th scope=col`; keyboard reachable links; 320/360 px with no page scroll |
| G7-6 | Non-functional | | ✅ | Linkify is linear; body cap 20,000 and URL cap 2,048; 9,000-row delete 61 ms; `/` JS unchanged at 146.9 KB gzip (NUT-14 baseline); no PII in logs (sentinel captures); `npm audit` 0; Gitleaks and Semgrep clean in CI |
| X-1 | Previous rulings applied | | ✅ | D-017: the PR carries only NUT-13 code, tests and artefacts, plus test edits caused by its own behaviour changes (NUT-11 AC6-01, NUT-14 ac3 `table`, NUT-12 config URL constant). All three were reviewed (QLT-08, STD-04), and none is weakened. DEF-017 is ruled in (5). D-022 (1): marker rule, see P1. D-024 (7): QA cites CI on `78f4a03` |
| X-2 | PRF-09 (edited migration reached a shared DB?) | | ✅ | `gh api repos/.../deployments?ref=feat/NUT-13-email-transport` returns 0, and the repo has no deployments at all. The preview builds from the fork's `master` after sync, so no shared database applied the old index name. Closed by evidence |

**Rulings on the questions put to master (reasons in D-025)**
1. **DEF-016 (NUT-87 / #56, Sev-3): defer under C40, together with #49 and DEF-011 (#52, C36), to STORY-01.08.** Nothing leaks except that the route exists, and the public repo and README already say that. `notFound()` runs before any DB read. The closed form exists only on `local` and `ci`, which are not public: the gate is open on the preview, and no `production` `APP_ENV` exists (AC-9). The developer tried a `proxy.ts` rewrite. It still answered 200 and added an `x-middleware-rewrite` header, so the fix needs the shared streaming/`notFound()` rework (PR body, B12). **Hard limit:** fixed before any story adds a `production` `APP_ENV` value or any publicly reachable environment where the gate is closed, whichever comes first. It blocks G8. The fix keeps the per-request decision and the `APP_ENV` allow-list (security's condition 1). The `test.fail` markers are allowed (D-022 (1), D-024 (4)), but their reason must name DEF-016, NUT-87 and C40 (P1).
2. **QLT-05 / #49: the AC-5 reading is accepted.** For AC-5, "the same response as an unknown URL" means the same status, content type and response headers (no `location`, no outbox header), the same visible title, `h1` and text after hydration, and no row or address in any request form. The raw-HTML difference (client error shell compared with a server-rendered 404) is framework behaviour that existed before this PR (`/dev/components` behaves the same). It tells nothing about whether the mailbox is open. It is fixed with DEF-016 under C40. Once fixed, the AC-5 e2e compares the raw HTML without nonces.
3. **Raw `DELETE` in `src/server/repositories/email-outbox.ts:73-75`: a named exception is granted (D-025 (2)), not a general rule extension, and no fix is required.** Returning to the query builder would bring DEF-015 back: verified to delete wrong rows under Los Angeles and Kolkata session zones. Pinning the session zone in the pool is not possible on Neon's pooled connection (QLT-R2-03). The statement is a `Prisma.sql` tagged template, the cutoff is a bound ISO instant cast to `timestamptz`, it uses no identifiers or `Unsafe` forms, and `isoInstant` and the `days` check reject bad input first (SEC-10 (d)). A general clause such as "raw SQL for `timestamptz` comparisons" is rejected: it would invite raw SQL into the S2 auth repositories before the UTC invariant (C41) is decided. **The exception is revisited under C41:** if the architect enforces UTC sessions on the server side, the architect states whether this `DELETE` goes back to the query builder, in which case the exception lapses. The standards text and a static call-site guard go to C44.
4. **Architect and backlog items:** QLT-R2-03 → **C41**. SEC-03, SEC-04 and SEC-05 → **C42** (tech debt [#61](https://github.com/sankumar76/Nutrelia-App/issues/61)). QLT-R2-01 together with SEC-08, PRF-08 and QLT-R3-01 (b) → **C43**. All are due before STORY-02.03, the first story that puts live links in the outbox. None blocks this merge.
5. **DEF-017 fix in this PR (`e2e/nut-14-qa-components.spec.ts:236-237`): accepted, no split.** Master read the diff. A one-shot `getAttribute` read became a retrying `toHaveAttribute("aria-describedby", /^\S+$/)`. The meaning is the same and it is stricter: the old split accepted an empty attribute, the new regex does not. The race was found by this story's mandated all-browser regression, and the fix is 1 line, QA-owned and test-only. This differs from the D-023 C35 case, which redesigned waits in several older specs and needed its own measurement and security review. A split would cost a PR, a CI run and a gate, and it would leave the flake on `master` to block the next merge anyway (D-023 (1)). It is the same treatment as DEF-008 at the NUT-14 gate. The D-017 clarification is in D-025 (5).

**Pre-merge steps (orchestrator coordinates; any deviation goes back to master)**
| # | Owner | Step | Done when |
|---|-------|------|-----------|
| P1 | qa-engineer | `e2e/nut-13-qa-gate.spec.ts:183`: give the DEF-016 marker its reason, for example `test.fail(true, "DEF-016 / NUT-87, deferred under C40 (STORY-01.08)")`, and change nothing else | The orchestrator confirms the diff touches only the marker line(s). No re-review |
| P2 | developer (code/config), qa-engineer (test plan, tests) | Merge `origin/master` (`c979b6c`, NUT-15) into the branch; no rebase, no force push. Resolve the 3 conflicts as the **union** of both sides: (a) `playwright.config.ts` keeps NUT-15's changes and imports `LOCAL_DATABASE_URL` from `e2e/support/local-database.ts`; (b) `ac3-components.test.ts` lists every component from both sides; (c) `test-plan.md` keeps both sections, numbered in sequence. No assertion is dropped or weakened. Then G5 on the merged head (lint, tsc, unit, build under the build lock) and QA's full `E2E_ALL_BROWSERS=true` e2e at 2 workers on the merged head, with 0 unexpected failures, classified per D-023 / D-024 (6) | reviewer-standards checks the merge-resolution diff only (`git diff 78f4a03 <merge> -- playwright.config.ts tests/ docs/07-qa/test-plan.md`) and gives APPROVE/AWC. PR CI is green on the merged head. QA posts the e2e result on NUT-13, citing that CI run (D-024 (7)) |
| P3 | orchestrator | Merge order after NUT-15: (a) the `master` push run on `c979b6c` is green on all browsers (NUT-15 M4, D-022 (1)); (b) **C38: QA's runner `nfr.yml` result is recorded on NUT-88 before this merge**, because NUT-13 is the next story merge. A Diary miss is a Sev-2 against NUT-15 and blocks this merge (D-024 (3)) | Both are recorded on Jira (NUT-15 / NUT-88) |

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** the PR is `MERGEABLE` and every required check is green on the final head (after P1 and P2). The PR carries no `docs/project-state.md`, no `docs/00-governance/**`, no `Setup-Update.txt`, no `.claude/settings.json`, no `.claude/agent-memory/**`, no `.claude/tmp/**` and no `.env*` other than `.env.example`.
- **M2:** labels `review:standards-approved`, `review:quality-approved`, `review:performance-approved`, `review:security-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(email): email transport config, outbox and Resend adapter [NUT-13]`.
- **M4:** watch the first `master` push run (all browsers). If it is still red after its retry, raise a Sev-2 against NUT-13 and fix forward before any other merge (RISK-018). QA then sets NUT-13 to Done. NUT-87 / #56 stays open under C40; NUT-86 / #55 and NUT-90 / #60 are already closed.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C40 | scrum-master (AC) → developer | STORY-01.08 ACs, next to C36. NUT-87 / #56 and #49 stay open | Ruling 1 and ruling 2: a closed `/dev/outbox` answers every request form (document, RSC, prefetch) exactly as an unknown URL does: status, headers and server HTML. The fix keeps the per-request gate and the `APP_ENV` allow-list. The AC-5 e2e compares the raw HTML without nonces, and the DEF-016 markers are removed | STORY-01.08 story gate. **Hard limit: before any `production` `APP_ENV` value or any public environment with the gate closed.** Blocks G8 |
| C41 | solution-architect | Architecture §5 (data) and §9 (runbook); NUT-13 QLT-R2-03; #61 | "Database sessions are UTC" as an enforced invariant: server-side `ALTER DATABASE … SET timezone = 'UTC'` (migration or runbook, valid through PgBouncer), plus an integration or health assertion that `SHOW TIME ZONE` = `UTC` through `getDb()`. Also state whether the D-025 raw `DELETE` stays or returns to the query builder | Thu 17 Dec; **blocks STORY-02.03 Ready** (DoR) |
| C42 | solution-architect (decision) → developer (in STORY-02.03) | Architecture §4 C16, §5.2, §9.5; `src/proxy.ts`; README / `.env.example`; #61 | SEC-03: a purge path that runs on the preview (scheduled Action, purge on write, or backup exclusion). SEC-04: `/dev/*` refuses the Vercel bypass secret, or gets an app-level check on the preview. SEC-05: a "never set `RESEND_DEBUG` / `RESEND_BASE_URL`" line | Decisions by Thu 17 Dec; implemented as ACs of STORY-02.03, **blocking its gate** |
| C43 | scrum-master, product-owner | STORY-02.03 Dev Context (and STORY-02.05 if it sends mail) | QLT-R2-01 / SEC-08 / PRF-08 / QLT-R3-01 (b): a stable, opaque `idempotencyKey` per logical message (`verify/<token row id>`, never the token, address or PII), a new key for a new token or body, and a test that a retry reuses the key. Also note the 20,000 body cap and the provider's conflict answer on a concurrent retry. Optional: quota names without `retry-after` map to the 3,600 s cap (QLT-R2-04 (c)) | STORY-02.03 DoR |
| C44 | orchestrator → **Santhosh** (standards text); qa-engineer (guard) | `docs/standards/coding-standards.md` §10 line 92; `tests/config/` | Santhosh applies the D-025 (2) line. QA adds a static check that the `$queryRaw` / `$executeRaw` call sites in `src/`, `prisma/` and `scripts/` are exactly `src/server/health.ts`, `prisma/seed/preview.ts` and `src/server/repositories/email-outbox.ts` | Standards text Thu 17 Dec, not merge-blocking (with C39). Guard by the STORY-02.03 gate |

**Accepted and deferred, no action before merge:** SEC-03/04/05, QLT-R2-03 → [#61](https://github.com/sankumar76/Nutrelia-App/issues/61) (C41, C42). QLT-05 → #49 (C40). QLT-R3-01 (a, c) → #58. PRF-04 (retention job, EPIC-02/13), PRF-05 (`duration_ms`), QLT-07 (`requestId`, STORY-01.08), PRF-06/07, QLT-R2-04 (a, b), STD-09..14, SEC-06/07/09/10: Info, as in the reports.

**Risks:** RISK-020 (new): the pre-S2 outbox hardening (C40–C43) lands in the same S2 stories as live verification and reset links (9 🟡). RISK-018 applies to M4.
**Decisions recorded:** D-025.

**Rationale:**
- All four reviewers approve, no Blocker, Critical or Major is open, every AC holds, and CI is green on the exact head QA recommends.
- The open Sev-3 changes a status code only, in environments that are not public. Its fix shares a root cause with two deferred items, so all three go to one story with a hard stop before production.
- The raw `DELETE` is the safer of the two options until UTC sessions are enforced. A narrow named exception keeps the rule tight.
- The NUT-15 merge moved the base and created three conflicts in test infrastructure. Those are resolved and re-verified before merge, not after.

### NUT-13 story gate — post-merge addendum 1 (2026-12-13, security scan finding SEC-PM-01 on `/dev/outbox`)

- **Decision:** the NUT-13 **CONDITIONAL GO stands. NUT-13 is not reopened and stays Done** (merged `c58c952`). The finding is handled by conditions: C42 is amended, and C45, C46 and C47 are new. A **preview hard stop** for mail-sending code applies (below). Reasons are in D-026.
- **Decided by:** master (HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Evidence:** `docs/06-reviews/NUT-13/security-post-merge-outbox.md` (reviewer-security, at `origin/master` `c58c952`, committed `2769917`). It confirms SEC-PM-01 (**Major**, A01 / CWE-284, with CWE-640 and CWE-359 as the impact) and SEC-PM-02 (Info). Master checked the cited facts against the code and governance records. `env-schema.ts` has no `production` `APP_ENV`. The report's `git grep` finds no production caller of `getEmailSender()` on `master` or on any open branch, `feat/NUT-17-register` included. The architecture shows the uptime monitor (H6b, Wed 13 Jan) as the planned user of the automation bypass (§9.5 row "Vercel Authentication on", action 8b, OQ-ARCH-12). The C42 and RISK-020 texts cover only the bypass secret. Jira has no STORY-02.03 issue yet (JQL `labels = aiid-STORY-02.03` returns nothing), so the S2 stories are not written yet.

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| PM-1 | Exposure today | ✅ none | Production cannot run (`env-schema.ts:7,40`; `scripts/vercel-build.ts:24-66`). The preview's outbox has no writer, and A-SEC-PM-1 says the preview sits behind Vercel Authentication. Report §1–§2 |
| PM-2 | Exposure from STORY-02.03 | ❌ until fixed | From STORY-02.03 the page lists the newest 100 recipients with live verification and reset links (`outbox-table.tsx:55-65`; `outbox-adapter.ts:26-37` stores a copy even when the send fails). The only control is the Vercel perimeter, which a bypass secret, a Shareable Link, a Protection Exception or protection being off would each open. Nothing limits the outbox to synthetic recipients (NFR-20 is policy only) |
| PM-3 | Existing conditions cover it | ⚠️ partly | C42 covers the purge (SEC-03) and the bypass secret (SEC-04). It does not cover Shareable Links, protection being off, or real recipients. Its `proxy.ts` refusal option is unreliable (SEC-PM-02) |
| PM-4 | Severity and timing | ✅ accepted | Major, effective from STORY-02.03. It is accepted post-merge without reopening NUT-13 because no reachable deployment holds the data class today. The fix lands before the first story that creates the data class (D-026 (1)) |

**Rulings on the remedies**
1. **Remedy (b), synthetic recipients only on the preview, is required (C45).** It removes the high-impact data class from the preview outbox, its database and its backups, and turns NFR-20 into a control.
2. **Remedy (a), a shared-secret gate on `/dev/*` on the preview, is required before any bypass mechanism exists (C46).** At the latest it lands by Wed 13 Jan (H6b). It is recommended in the same S2 story as (b).
3. **Remedy (c), a code check of the deployment's protection, is rejected.** It would need a Vercel API token at runtime or build time, and it still cannot see Shareable Links or bypass use. An owner checklist line in each review package replaces it (C47).
4. **SEC-PM-02:** C42's "`/dev/*` refuses the Vercel bypass secret" option is **withdrawn**. SEC-04 is now closed only by C46.
5. **C42's purge (SEC-03) stays required.** Rows kept under C45 are synthetic, but live links should still not outlive the 7-day rule or sit in backups.

**Preview hard stop (applies now; enforced by Santhosh, who alone syncs the fork; agents never deploy)**
- **HS-1.** Code that sends mail or writes `email_outbox` must not be synced to the preview fork until both conditions below hold. This means any caller of `getEmailSender()`, first STORY-02.03, also AUTH-04 / STORY-02.05 if it sends mail.
  - (i) C45 and the C42 purge are on `master`.
  - (ii) Either C46 is on `master`, or Santhosh has answered OQ-SEC-PM-1 with "confirmed": Vercel Authentication is on, and no Shareable Link, Protection Exception or automation bypass exists.
  - (b) is always required. Santhosh's answer can stand in for (a) only, and only until a bypass mechanism is created.
- **HS-2.** If OQ-SEC-PM-1 shows that any opening exists, mail-sending code is not synced until three things are done: the perimeter is restored, C45 is on `master` and C46 is on `master`.
- **HS-3.** No bypass mechanism is created on the Vercel project while it serves mail-sending code, unless C46 is on `master` and synced. This covers the automation bypass for the H6b monitor, a Shareable Link and a Protection Exception.
- **Today nothing is stopped.** The current `master` (`c58c952` and later Sprint 1 merges) has no outbox writer, so the Sprint 1 review sync is allowed. The orchestrator restates HS-1 to HS-3 in every review package from Sprint 2 on, next to the commit it names.

**Owner of the fix:** a **follow-up enabler story in EPIC-02, "Preview outbox hardening"**. The scrum-master writes it and assigns its ID. It is ordered in S2 before STORY-02.03, and STORY-02.03 is linked as "is blocked by" it. It carries C45, C46, and the C42 purge and SEC-05 line. Folding these into STORY-02.03 as ACs is allowed only if the scrum-master records why. Even then, C46 keeps its own deadline if STORY-02.03 slips. Before the story can be Ready, solution-architect updates architecture §4 C14, §5.1 `email_outbox`, §8 (the `/dev/*` rule) and §9.5 (`DEV_PAGES_KEY`, the bypass order, the checklist line). The architect also closes OQ-ARCH-12 with (a) in mind. GitHub follow-ups: [#67](https://github.com/sankumar76/Nutrelia-App/issues/67) for (b) and [#68](https://github.com/sankumar76/Nutrelia-App/issues/68) for (a). Tech debt [#61](https://github.com/sankumar76/Nutrelia-App/issues/61) is updated.

**Conditions (C42 amended; C45–C47 new)**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C42 (amended) | solution-architect (decision) → developer (in the hardening story) | Architecture §4 C16, §5.2, §9.5; README / `.env.example`; #61 | **SEC-03:** a purge path that runs on the preview (a scheduled Action, purge on write, or backup exclusion). **SEC-05:** a line saying "never set `RESEND_DEBUG` / `RESEND_BASE_URL`". **SEC-04:** the `proxy.ts` bypass-refusal option is withdrawn (SEC-PM-02), and SEC-04 is closed by C46 | Architect's decisions by Thu 17 Dec. The code is on `master` before the STORY-02.03 story gate, as part of the hardening story or of STORY-02.03, and **blocks that gate**. Part of HS-1 (i) |
| C45 | solution-architect with product-manager (decision) → scrum-master (story) → developer; qa-engineer (tests) | Architecture §4 C14 ("copied when the recipient is synthetic") and §5.1 `email_outbox`; `src/server/email/email-policy.ts`, `create-email-sender.ts` (`OutboxStore` wrapper), the outbox read path; #67 | **SEC-PM-01 remedy (b).** When `APP_ENV=preview`, for **both** transports, only synthetic recipients are stored, and the check runs at write time so the row never exists. The allowed recipients are the RFC 2606/6761 reserved names (`example.com`, `example.net` and `example.org`, plus any domain under `.test`, `.example`, `.invalid` or `.localhost`; never `example.*` as a pattern) and Resend's test sinks (`delivered`, `bounced`, `complained` or `suppressed`, with an optional `+label`, `@resend.dev`). The read path also filters, for older rows. Each refusal logs one fixed line with no address. The architect and PM decide what a non-synthetic recipient gets on the preview. Master recommends: refuse it with a typed error on the outbox transport (never return `ok` for a link that was not delivered), and send without a copy, or refuse, on Resend. QA covers the cases in report §4 (b): unit tests for real-looking and synthetic addresses, and a `preview` integration test in which a send to a real-looking address leaves `email_outbox` unchanged and the page never lists it | Architect and PM decision Thu 17 Dec; it **blocks the hardening story's Ready and STORY-02.03's Ready** (DoR). The code is on `master` before, or within, the **STORY-02.03 story gate, which it blocks**. It also blocks the gate of any earlier story that adds an outbox writer. Part of HS-1 (i) |
| C46 | solution-architect (spec) → scrum-master (story) → developer; **Santhosh** (key) | Architecture §8 and §9.5 (new action: `DEV_PAGES_KEY` in Preview); `src/proxy.ts`; `env-schema.ts`; `.env.example`; OQ-ARCH-12; #68 | **SEC-PM-01 remedy (a).** A preview-only `DEV_PAGES_KEY`: at least 32 random bytes, required by the env schema when `APP_ENV=preview`, and never logged. It is checked in `proxy.ts` for every `/dev/*` path with HTTP Basic auth: `401` plus `WWW-Authenticate`, SHA-256 digests compared with `timingSafeEqual`. The per-request `APP_ENV` gate (C40) stays. Santhosh keeps the key in his password manager and sets it in Vercel Preview before the sync that brings this code (§9.5). Tests cover no credentials, a wrong key and the right key, on every `/dev/*` route | On `master` and synced **before any bypass mechanism is created** on the preview: the automation bypass for H6b, a Shareable Link or a Protection Exception. **At the latest Wed 13 Jan (H6b).** It is recommended in the hardening story in S2. It is part of HS-1 (ii) when OQ-SEC-PM-1 is not confirmed |
| C47 | orchestrator → **Santhosh**; product-owner | `docs/project-state.md` OQ-SEC-PM-1; `docs/08-sprint-reviews/sprint-NN-review.md` | Santhosh answers **OQ-SEC-PM-1**: Vercel Authentication is on for all preview deployments of the project, and no Shareable Link, Protection Exception or automation bypass secret exists. From the Sprint 1 package on, the product-owner adds this owner checklist line to every review package: "Vercel Authentication on; no Shareable Links or Protection Exceptions; automation bypass only for the monitor, and only after C46". H6b is done only after C46 (HS-3) | Answer before the first fork sync that contains mail-sending code (HS-1). The checklist line goes in the Sprint 1 review package. If no answer arrives, HS-1 (ii) needs C46 |

**Risks:** RISK-020 widened, now P3 × I4 = 12 🟡. The cause now includes Shareable Links, protection being off and real recipients. Mitigation: C42, C45–C47 and HS-1 to HS-3.
**Decisions recorded:** D-026.
**Effect on schedule:** no scope change. NFR-04 and NFR-20 already require this; the fix makes the policy a control. The hardening story is a small S2 enabler. The scrum-master includes it in the C8 re-forecast (Thu 17 Dec). Sprint 2 has not started, and the D-020 start rule is unchanged.

**Rationale:**
- The finding is real but latent. No reachable deployment holds the data class today, so reopening a Done story would cost a gate cycle and buy no protection.
- The data class arrives with STORY-02.03. Tying (b) to that gate, and HS-1 to the fork sync, means live links for real people never reach a page whose only protection is a perimeter the app cannot observe.
- (a) is defence in depth. Its deadline follows the event that weakens the perimeter, the creation of a bypass. Until then, Santhosh's confirmation of the perimeter can stand in for (a), and only for (a).

### NUT-13 story gate — post-merge addendum 2 (2026-12-13, OQ-SEC-PM-1 answered; D-026 (6) re-ruled)

- **Decision:** the NUT-13 **CONDITIONAL GO stands** and nothing is reopened. HS-1 (ii) is **met** by the delivery lead's OQ-SEC-PM-1 answer. HS-1 (i), HS-2 and HS-3 are **unchanged**, C47 is **amended** and **HS-4 is new**. D-027 is superseded. Reasons are in D-031.
- **Decided by:** master (HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Evidence:** Santhosh's report of 2026-12-13, relayed by the main session: Vercel Authentication on, scope Standard Protection; no Protection Bypass for Automation secret, no Shareable Links, no Deployment Protection Exceptions. Master did not see the Vercel settings first-hand (D-002a). Vercel's Deployment Protection docs (Context7 `/websites/vercel`) say Standard Protection protects every deployment **except production domains**, and that production domains include the `.vercel.app` domains assigned to Production and any custom domain. Architecture §9.5 records the Production Branch `release` as never built.

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| PM-5 | OQ-SEC-PM-1 answered "confirmed" | ✅ as of 2026-12-13 | Delivery lead's report (above). Closes OQ-SEC-PM-1 and meets HS-1 (ii) |
| PM-6 | Perimeter covers the preview | ✅ | Standard Protection covers preview URLs and generated deployment URLs, which is everything the fork's `master` produces (architecture §9.5: every build is a Preview) |
| PM-7 | Perimeter covers production | ❌ by design | Production domains stay public under Standard Protection. No Production deployment exists today (`release` never built; `env-schema.ts` has no `production` `APP_ENV`). Hence HS-4 |
| PM-8 | Answer replaces C45 / C42 purge | ❌ not allowed | D-026 (e): the perimeter does not keep real addresses and live links out of the database and backups |

**Preview hard stop, as it stands now (enforced by Santhosh, who alone syncs the fork; agents never deploy)**
- **HS-1.** Mail-sending code (any caller of `getEmailSender()` or writer of `email_outbox`: STORY-02.03, and AUTH-04 / STORY-02.05 if it sends mail) is synced to the preview only when (i) **C45 and the C42 purge are on `master`** (unchanged) and (ii) C46 is on `master` **or** the C47 line is re-confirmed for that review package. (ii) is met today by the 2026-12-13 answer.
- **HS-2 (unchanged).** If a re-confirmation shows any opening, or protection off, mail-sending code is not synced until the perimeter is restored and C45 and C46 are both on `master`.
- **HS-3 (unchanged).** No automation bypass (the H6b monitor), Shareable Link or Protection Exception is created while the project serves mail-sending code unless C46 is on `master` and synced.
- **HS-4 (new).** Nothing is deployed to Vercel **Production** (the `release` branch) and no custom domain is added to the project until G8 GO and the delivery lead's approval. Production domains are public under Standard Protection. A Production deployment never runs with a non-production `APP_ENV` such as `preview`. The C40 hard limit and the `production` `APP_ENV` hard stop apply to any Production deployment. Changing the scope to "All Deployments" does not lift HS-4.
- **D-030 (unchanged):** the preview sign-up accepts only test domains before any sign-up reaches the preview.

**Conditions (C47 amended; C45, C42 and C46 restated without change)**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C47 (amended) | product-owner (line) → **Santhosh** (re-confirmation); orchestrator (restates HS-1..HS-4) | `docs/08-sprint-reviews/sprint-NN-review.md`; `docs/project-state.md` | OQ-SEC-PM-1 is **closed** (answered 2026-12-13). The owner checklist line in every review package becomes: "Vercel Authentication on (Standard Protection or All Deployments); no Shareable Links or Protection Exceptions; automation bypass only for the monitor, and only after C46; nothing deployed to Production and no custom domain (HS-4)". Santhosh ticks it **before each fork sync that contains mail-sending code**. If it is not ticked, HS-1 (ii) needs C46 | Every review package from Sprint 2 on, before the fork sync |
| C45, C42 purge | as in addendum 1 | as in addendum 1 | No change. Still required before any mail-sending code reaches the preview, and still blocking the STORY-02.03 story gate | STORY-02.03 story gate; HS-1 (i) |
| C46 | as in addendum 1 | as in addendum 1 | No change to the content. It is **no longer needed before the first mail sync** while C47 is re-confirmed. It is still recommended in the EPIC-02 hardening story | Before any bypass mechanism, at the latest **Wed 13 Jan (H6b)**; HS-3 |

**Risks:** RISK-020 revised to P2 × I4 = 8 🟡 (the perimeter is confirmed with no openings; a new trigger covers Production domains).
**Decisions recorded:** D-031 (D-027 superseded; D-026 (6) re-ruled).
**Effect on schedule:** none. The C45 work and the hardening story stay as planned for S2.

### NUT-13 story gate — post-merge addendum 3 (2026-12-15, fork synced to `fa4ef99`; Production Branch corrected)

- **Decision:** the NUT-13 **CONDITIONAL GO stands**; nothing is reopened. The sync is the delivery lead's decision and **breaches no hard stop**. HS-1..HS-5 hold. **C59 (interim preview rule) is new.** Reasons are in D-034.
- **Decided by:** master (HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Evidence:** Santhosh's report of 2026-12-15, relayed by the main session (not seen first-hand, D-002a). `git grep` at `fa4ef99`: `getEmailSender()` defined at `src/server/services/email.ts:23`, imported nowhere else; `scripts/vercel-build.ts` `decideBuild` refuses `VERCEL_ENV` / `VERCEL_TARGET_ENV` = production before any step.

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| PM-9 | HS-1 trigger present at `fa4ef99` | ✅ not present | No caller of `getEmailSender()`, no reachable `email_outbox` writer; addendum 1 allowed the S1 sync on this basis |
| PM-10 | HS-4 (nothing in Production) | ✅ held | The Production build was refused by the guard; Production Branch now `release`, branch not created |
| PM-11 | Production Branch matched §9.5 before 15 Dec | ❌ fact | It was `master`. Whether an earlier sync left a READY Production deployment is not in evidence → C59 (d) |
| PM-12 | C47 re-confirmed for this sync (HS-5, D-032 (1)) | ⚠️ not in evidence | Last confirmation 2026-12-13 → C59 (d) |
| PM-13 | C23 / H-checks | ⚠️ advanced, not closed | Hosted guard refusal = AC-4 evidence; preview READY = part of H-01. H-01 log order, QLT-10, H-02..H-08, SEC-12, C19 still open |

**Conditions (new)**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C59 | **Santhosh** (settings, confirmations); product-owner (package lines); orchestrator (restates) | Vercel project (Preview env); `docs/08-sprint-reviews/sprint-01-review.md` | Interim preview rule: (a) `EMAIL_TRANSPORT=outbox` on Preview; Resend key may be stored, transport not switched; never `RESEND_DEBUG` / `RESEND_BASE_URL`. (b) Synthetic/test addresses only; only Santhosh registers (D-032 (5)). (c) No bypass, Shareable Link, Exception, custom domain or `release` branch. (d) Package ticks: C47 line for the `fa4ef99` sync; D-032 (5) line; "Production environment has no READY deployment" (remove one if found, HS-4) | (d) in the Sprint 1 review package (CR). (a)–(c) end when C45 and the C42 purge are on `master` and synced; HS-1..HS-5 continue after that |

**Risks:** RISK-020 unchanged at P2 × I4 = 8 🟡, note added (Production Branch near-miss; guard held).
**Decisions recorded:** D-034.
**Effect on schedule:** none. H3 still gates Sprint 2 (D-020).

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-02.01 · NUT-17 — 2026-12-13

- **Decision:** **CONDITIONAL GO** (attempt 1). Merge after pre-merge step P1 and merge steps M1–M5. Conditions C48–C52 apply. SEC-01 (Major) is **accepted under D-013 with condition C48** (preview hard stop HS-5). The same ruling covers **NUT-18 SEC-01** (below) for reuse at the NUT-18 gate. Reasons are in D-032.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** an open Major (SEC-01) needs explicit acceptance; a Sev-4 product defect (DEF-021) needs a deferral ruling; three code commits landed after the reviewers' round 2; and QA widened a test tolerance (DEF-018).
- **Artefacts evaluated:**
  - [PR #63](https://github.com/sankumar76/Nutrelia-App/pull/63) at head `32752bb`, `MERGEABLE`. `git diff --stat ac9c5b4 32752bb`: QA docs, the DEF-021 file and two new QA specs only; **no `src/` change after QA's tested head**. The PR carries no `docs/project-state.md`, no `docs/00-governance/**` and no local user files; `.env.example` changes are placeholders (security round 2, check 4).
  - **CI 49070920369 on `ac9c5b4`: success** (quality, security, e2e). **CI 49151559384 on `32752bb`: quality and security success, e2e in progress at decision time** (checked with `gh`). M1 makes green on the final head a merge condition.
  - `docs/06-reviews/NUT-17/{standards,quality,performance,security,consolidated}.md` (round 2 sections; `consolidated.md` holds round 1 only, see ruling 10); `docs/07-qa/NUT-17-test-report.md` (round 2, R2-1..R2-6); `docs/07-qa/defects/DEF-019..021`. Jira NUT-17 14902 (security), 14903 (quality), 14906 (standards), 14939 (QA), 14940 (brief).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Standards, quality and security round 2 at `8dcf9e3`: APPROVE WITH COMMENTS (security only with SEC-01 accepted, which this gate does). Performance round 1: APPROVE WITH COMMENTS (0 Major) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Each round-2 count table: 0 Blocker, 0 Critical |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | STD-01, QLT-01, QLT-02 fixed and verified (standards and quality round 2; QA R2-4). SEC-01 accepted here with C48. No other Major is open |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-01 `src/actions/auth.ts:53-64`, QLT-11 `use-register-form.ts:66`, PRF-02 `auth.ts:51`, STD-14 `register-form.tsx:21-82` |
| G6-5 | Post-review change reviewed | | ✅ | `9f06ebf` (QLT-11), `473bd4a` (STD-14), `ac9c5b4` (STD-09) came after the reviewers' round 2. Master read `git diff 8dcf9e3 ac9c5b4 -- src tests` (ruling 8). QA verified QLT-11 in 3 engines and the unit suite at `ac9c5b4` |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | AC-1..AC-10 pass in Chromium, Firefox and WebKit (report §1, R2-4, R2-6). AC-2 pointer path passes since DEF-019 was fixed |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | Open: DEF-021 Sev-4 (deferred, C50). DEF-019 closed; DEF-020 and DEF-018 fixed in this branch, close after merge |
| G7-3 | Regression recorded and green | ✱ | ✅ | Vitest 2,128 of 2,128; tsc and lint clean; 3-browser Playwright 1,556 passed, 365 skipped by design, 11 failed, all classified (R2-2): 1 Sev-4 marked, 1 QA locator fixed (36 of 36 on re-run), 5 load timeouts green alone (68 passed, 0 failed, 1 worker; D-024 (6)). PR CI green on `ac9c5b4`; `32752bb` per M1 |
| G7-4 | Exploratory notes | | ✅ | Report §10; observations O-1..O-7 |
| G7-5 | Accessibility (UI) | | ⚠️ | axe 0 serious or critical in every state, light and dark, 360 and 1440 px, 3 engines; keyboard-only completion. Screen-reader pass not done (tooling gap); human pass before G8, as for earlier UI stories |
| G7-6 | Non-functional | | ✅ | `/register` 196.39 KiB first-load JS (below 204,800 B; PRF-03 Info); no secret, list entry or Argon2 code in client output; `npm audit` 0; Gitleaks and Semgrep pass in CI. Diary LCP not measurable since this story (PRF-01, C51) |
| X-1 | Previous rulings applied | | ✅ | D-013 (SEC-01, SEC-05); D-022 all-browser run before ACCEPT; D-024 (7) QA cites CI on its head; marker rule (reason names the C-number) applied through P1; D-017 scope: the PR carries only NUT-17 code, tests, artefacts and the v1.0.8 architecture ruling the story needed |

**Rulings on the questions put to master (reasons in D-032)**
1. **SEC-01 (NUT-17, no sign-up throttle) and NUT-18 SEC-01 (no login throttle): accepted under D-013 with C48 (HS-5).** Both are Major and neither needs a code change in its PR. They are accepted because no deployment running this code is reachable without Vercel Authentication (D-031: Standard Protection, no bypass, no Shareable Link, no Exception), the preview holds synthetic data only (D-005), and HS-4 keeps Production empty until G8. The exit criterion names **both** throttles, because AUTH-06 as scoped counts failed logins only. For the NUT-18 gate: this ruling settles SEC-01; it does not decide the NUT-18 gate, where SEC-02, STD-01 and QLT-01 are still open.
2. **DEF-021 (NUT-94 / #72, Sev-4): deferred to STORY-03.01 · NUT-19 (C50), not fixed in this PR.** It is a secondary link with a one-click workaround and no keyboard impact. NUT-19 is in progress on the same register form and already stacked on NUT-17, so the fix lands there without another NUT-17 review and QA round.
3. **PRF-01 (#70): accepted for merge with C51.** The only automated NFR-01 control cannot reach the Diary since the guard (the Lighthouse URLs now redirect). Architecture v1.0.9 §7 designs the signed-in pass. Until C51 is met, QA records the Diary medians as "not measured since NUT-17". RISK-019 is revised.
4. **PRF-02: accepted, no code change.** Keep `transaction: true` (atomic sign-up, §5.1). The resource-exhaustion path is closed by the sign-up throttle (C48, C49). The hash-before-transaction option is a Dev Context note for the throttle story (#74).
5. **WebKit skips (#69): accepted with C52.** They follow from the SEC-02 fix (a preview cookie is always `Secure`; WebKit drops it on `http://localhost`). The same assertions run on Chromium and Firefox. No product defect is hidden (quality round 2), but the coverage gap needs an owner and a date.
6. **DEF-018 tolerance widening: accepted.** Master read the hunk in `e2e/nut-15-qa-no-sideways-scroll.spec.ts`. Only the Firefox wording "Loading failed for the <script> with source …", only for a `/_next/static/chunks/` URL, and only when that request was aborted or answered 200 is ignored. A 404, 500, network error, blocked or unanswered chunk, any other console line and any CSP violation still fail. 10 of 10 Firefox repeats pass. The optional origin check and "any further widening needs master" are on #74.
7. **STD-15 (QA suites over 400 lines): accepted for this merge, deferred to #74** (qa-engineer, at the next QA touch, at the latest Sprint 1 close). It is a convention in test code that the developer must not split, and the NUT-15 precedent split such files at the next touch.
8. **Post-review commits (`9f06ebf`, `473bd4a`, `ac9c5b4`): accepted without another review round.** `focusTargetFor` is a pure function with a table test covering both QLT-02 and QLT-11. `RegisterSubmitButton` moves the DEF-019 button unchanged, and `RegisterForm` carries the inline justification §1 allows. The STD-09 check now reads every row of the four auth tables through Prisma with no `select` (all columns) and asserts the password is absent. It is the same strength without raw SQL. All three close reviewer findings (QLT-11, STD-14, STD-09) and nothing is weakened.
9. **Architecture conflict, PR #31 (v1.0.9) and PR #63 (v1.0.8):** resolve in favour of **v1.0.9**. Master checked that v1.0.9 contains v1.0.8: 111 of the 115 non-empty lines that v1.0.8 adds are byte-identical in v1.0.9. The other 4 are the version row (now the "Previous" row) and two §10 tree lines that STD-07 rewrote. **Who and when:** the orchestrator, after #63 merges and before #31 merges, merges `origin/master` into `docs/NUT-1-status-sprint-01-c` (no rebase, no force push) and takes the #31 side of `docs/04-architecture/architecture.md` whole. The solution-architect confirms, in the #31 hand-off, that the resolved file equals the branch's pre-merge v1.0.9 (`git diff` empty for that file). Other conflicts in #31 are the orchestrator's to resolve as a union.
10. **`consolidated.md` has no round 2 section.** Not blocking: no fix list was needed after round 2 (no Major), and each report carries its round 2. The orchestrator's consolidated PR comment (`PR_REVIEW_STYLE = summary`) records the round 2 verdicts.
11. **D-030 and the Sprint 1 review.** PRD 0.8 places the preview sign-up predicate (test domains only) in the S2 outbox-hardening enabler, not NUT-17. D-030 orders it "before any sign-up reaches the preview", and the Sprint 1 review would sync NUT-17 to the preview first. Merging to `master` deploys nothing, so this does not block the merge. The interim control and Santhosh's confirmation are item 5 of C48.

**Pre-merge step**
| # | Owner | Step | Done when |
|---|-------|------|-----------|
| P1 | qa-engineer | `e2e/nut-17-qa-pointer-shift-links.spec.ts:22`: the DEF-021 marker names its condition, for example `test.fail(true, "DEF-021 / NUT-94, deferred under C50 (STORY-03.01 · NUT-19)")`. Change nothing else | The orchestrator confirms the diff touches only the marker line. No re-review |

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** every required check (quality, security, e2e) is green on the final head after P1, and the PR is `MERGEABLE`. Scope as checked above (no `project-state.md`, `00-governance/**`, `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/**`, `.claude/tmp/**`, `.env*` other than `.env.example`).
- **M2:** labels `review:standards-approved`, `review:quality-approved`, `review:performance-approved`, `review:security-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(auth): register with password rules and strength meter [NUT-17]`.
- **M4:** watch the first `master` push run (all browsers, D-022). If it is still red after its retry, raise a Sev-2 against NUT-17 and fix forward before any other merge (RISK-018). Then QA sets NUT-17 to Done and closes DEF-018 (NUT-91, #62, #64) and DEF-020 (NUT-93, #66). DEF-021 (#72) stays open under C50.
- **M5:** NUT-18 and NUT-19, which are stacked on NUT-17, merge `origin/master` (no rebase, no force push). Then ruling 9 for PR #31.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C48 | **Santhosh** (fork sync, perimeter, demo password); product-owner (review-package line); orchestrator (restates HS-5 with every sync request) | `docs/08-sprint-reviews/sprint-NN-review.md` (C47 line); `docs/project-state.md` | **HS-5.** Until both the sign-up throttle (architecture v1.0.9 §8 "Sign-up throttle") and the AUTH-06 login throttle (STORY-02.05) are on `master` with their story gates passed, no deployment running NUT-17 or NUT-18 code may be reachable without Vercel Authentication. (1) HS-4 holds (D-031 (4)). (2) No opening on the preview: no Protection Bypass for Automation, Shareable Link, Deployment Protection Exception or change of protection scope. If the H6b monitor bypass must exist earlier, it is created only after C46 is on `master` and synced, and only the uptime monitor holds it (`/api/live` only). Any leak or opening counts as reachable: the perimeter is restored and `PREVIEW_DEMO_PASSWORD` is rotated. (3) Santhosh re-confirms the C47 perimeter line in each review package before **every fork sync that carries NUT-17 or NUT-18 code** (C47's scope widens from mail-sending code to auth code). (4) `PREVIEW_DEMO_PASSWORD` is password-manager-generated, at least 16 characters, used nowhere else, set before the first sync that carries NUT-18. (5) Until the D-030 preview sign-up predicate is on `master`, only Santhosh registers on the preview, and only with test addresses (`example.com`, `example.org`, `*.test`). Santhosh confirms this interim control in the Sprint 1 review package. If he declines, NUT-17 code is not synced until the predicate is on `master`. **Exit:** (a) sign-up throttle per §8: `IP`, `EMAIL`, `USERNAME` and hosted `GLOBAL` keys, HMAC-keyed with no raw identifier stored, checked before the common-password check and Argon2; (b) AUTH-06 checked before any lookup, counting per resolved account (User ID case variants and the email share one count), per IP (HMAC key) and per normalised unknown identifier, with exactly one Argon2 operation on the locked path (§8 rule 4) | Standing at every fork sync; master lifts it at the gate of the later of the two throttle stories. **Blocking:** if either throttle slips out of S2, SEC-01 (NUT-17 and NUT-18) becomes a blocking finding on the next story gate and no invited real user may register (D-013) |
| C49 | product-owner → scrum-master | S2 backlog: STORY-02.05 (Jira) or a new S2 story; Dev Context | (a) The sign-up throttle of architecture v1.0.9 §8 enters the S2 backlog with ACs. ACs of STORY-02.05 are preferred, because it uses the same `auth_attempt` table and code path. (b) STORY-02.05's AUTH-06 ACs carry C48 exit criterion (b). (c) Dev Context: PRF-02 (keep `transaction: true`) and the SEC-04 list-size decision (#74). Capacity effect goes into the C8 re-forecast; a projection past 19 Jan goes to Santhosh (D-021). The product-owner does not decide a date or a cut | Thu 17 Dec (with C8); **blocks the S2 plan being Ready** (D-020) |
| C50 | scrum-master (AC) → developer (NUT-19); ux-expert (confirms the approach) | STORY-03.01 · NUT-19; `src/app/(auth)/register/page.tsx`; `e2e/nut-17-qa-pointer-shift-links.spec.ts` | Fix DEF-021: the first held press on the "Log in" link opens `/login` after a field message appears. Use the DEF-019 press-cancel pattern or reserve the message room (UX decides). Remove the `test.fail` marker; the spec then passes in 3 engines. If it is not fixed before the Sprint 1 review package, the package lists it as a known issue | NUT-19 story gate; hard limit G8 |
| C51 | qa-engineer (`nfr.yml`) with solution-architect (v1.0.9 §7 design) | `.github/workflows/nfr.yml`, `.github/lighthouserc.json`; #70 | Signed-in Lighthouse pass that measures the Diary, with the stale "touches no database" comment corrected. Record the Diary LCP and server-response medians on Jira. A Diary miss is a Sev-2 against NUT-17 and blocks the next story merge (C38 rule) | Before the Sprint 1 review package is issued |
| C52 | qa-engineer | `e2e/nut-15-qa-banner-cookie.spec.ts`; #69 | Restore WebKit coverage of the signed-in preview-banner checks (HTTPS variant server, or cookie injection through `route.fetch` / `route.fulfill`) and remove the skips. Until then the H-01..H-06 preview checks include a WebKit (Safari) case where Santhosh has one | STORY-01.08 hardening gate; hard limit G8 |

**Accepted and deferred, no action before merge:** STD-15, PRF-02, SEC-04 (Minor) and SEC-06, SEC-10, QLT-14, STD-16, the DEF-018 origin check (Info) go to tech debt [#74](https://github.com/sankumar76/Nutrelia-App/issues/74). SEC-03 and STD-07 are closed by architecture v1.0.9 (PR #31). SEC-05 is a note for STORY-02.03. SEC-07, SEC-08, SEC-11, QLT-13 (→ C52), PRF-03..08: Info, as in the reports. The screen-reader pass is a human check before G8.

**Risks:** RISK-021 (new): auth endpoints with no throttle sit behind the perimeter until S2 (P2 × I4 = 8 🟡). RISK-019 revised from 9 to 12 🟡 (NFR-01 cannot measure the Diary until C51). RISK-018 applies to M4.
**Decisions recorded:** D-032.

**Rationale:**
- All four reviewers approve, no Blocker or Critical is open, the one Major has a precise, enforceable exposure condition, every AC holds in three engines, and CI is green on the head QA tested. Nothing in `src/` changed after that head.
- The open Sev-4 is cheaper and safer to fix in the story that is already changing the same form.
- The measurement gap (PRF-01) and the WebKit gap (#69) have owners and dates. Neither hides a known product defect.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-02.02 · NUT-18 — 2026-12-14

- **Decision:** **CONDITIONAL GO** (attempt 1). Merge after merge steps M1–M5. Conditions C48 (restated), C51 (widened) and C53 (new) apply. SEC-01 (Major) stays **accepted under D-013 with C48 / HS-5**, as ruled in D-032 for this story.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** an accepted Major (SEC-01) carries a condition, an open Minor (STD-12 = QLT-11) needs a fix-or-defer ruling, a Sev-4 defect (DEF-023) stays open, and CI on the final head was still running.
- **Artefacts evaluated:**
  - [PR #76](https://github.com/sankumar76/Nutrelia-App/pull/76) at head `bcd81a2`, `MERGEABLE`, merge state `UNSTABLE` while e2e runs. `git diff --stat 3e5b53e bcd81a2 -- src prisma` is **empty**: no production code changed after the reviewed fix head. The changes after it are QA specs, the QA report, the defect files and the review reports. PR scope (`git diff --name-only origin/master...bcd81a2`, 88 files): no `project-state.md`, `00-governance/**`, `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/**` or `.claude/tmp/**`. The only `.env*` file is `.env.example`.
  - **CI 49200279963 on `0b5c117`: success** (same `src/` as `bcd81a2`). **CI 49246286525 on `bcd81a2`: `security` success (Gitleaks, Semgrep, `npm audit`), `quality` success, `e2e` in progress at decision time** (checked with `gh`). M1 makes a green `e2e` a merge condition.
  - `docs/06-reviews/NUT-18/{standards,quality,performance,security,consolidated}.md` at `bcd81a2` (round 2 sections committed in `0b5c117`; `consolidated.md` holds round 1 only). `docs/07-qa/NUT-18-test-report.md` (round 2 final, `470e1aa`). `docs/07-qa/defects/DEF-022`, `DEF-023`. Jira NUT-18 14957–14986. PR #76 QA comment (2026-12-14 08:40 UTC).
  - **`.env.example` not inspected by master.** A deny rule on `.env*` paths blocked the read. The orchestrator confirmed that the rule is policy, so master did not try any other route. Master relies on (a) security round 1, check "Secret scan", which read the added line as `PREVIEW_DEMO_PASSWORD=` with an empty value; (b) the developer's 14958 note that the tooling could not edit the file after that; (c) Gitleaks passing on `bcd81a2`. This is the same evidence basis as the NUT-17 gate. It closes STD-10 for this gate.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Standards round 2 at `3e5b53e`: APPROVE WITH COMMENTS (`standards.md` §Round 2). Quality round 2: AWC (`quality.md` §Round 2). Security round 2: AWC, SEC-02 fixed and SEC-01 accepted (`security.md` §Round 2). Performance round 1 at `5dccd71`: AWC, 0 Major. Performance had no change request; its PRF-02 was fixed in the pass (`/login` 201,389 B per the developer, 202,144 B per QA's method) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Every round-2 count table: Blocker 0, Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | STD-01, QLT-01 and SEC-02 (= DEF-022) are fixed and verified (standards, quality and security round 2; QA AC-5 in 3 engines). SEC-01 is accepted under D-013 / D-032 with C48 (restated below). No other Major is open |
| G6-4 | Findings cite file:line | | ✅ | e.g. STD-12 `login-service.ts:22-24,46,89,97,111,114,130`; SEC-02 `safe-next.ts:40-46`; PRF-03 `login-service.ts:57-72`; STD-13 `session-repository.ts:9-11` |
| G6-5 | Post-review change reviewed | | ✅ | After `3e5b53e` the branch got only review reports (`0b5c117`), QA specs (`83ee1d9`) and the QA report (`470e1aa`), merged in `bcd81a2`. `src/` and `prisma/` are unchanged |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | Report §3: AC-1..AC-10 pass. Browser-observable ACs pass in Chromium, Firefox and WebKit. NUT-18 e2e per engine: Chromium 130, Firefox 123, WebKit 121, 0 failed. AC-5: Vitest 68/68, AC5-03 23/23 per engine, no request to an off-site host |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | DEF-022 (Sev-2) closed (NUT-95 Done, #73 closed). Open: DEF-023 Sev-4, test-only, not in this story's files (NUT-96, #75) |
| G7-3 | Regression recorded and green | ✱ | ✅ | Report §4 round 2: Vitest 2,643/2,643. Build exit 0. Chromium 761 passed, 0 unexpected. Firefox + WebKit 1,173 passed, 382 skipped by design, 1 failure (`nut-15-qa-no-sideways-scroll.spec.ts:24`, Firefox, 35.3 s against a 30 s limit, DEF-023 family), which passed 12/12 on a 1-worker re-run (D-024 (6)). CI green on `0b5c117`; `bcd81a2` under M1 |
| G7-4 | Exploratory notes | | ✅ | Report §6: EXP-1, EXP-3 and EXP-4 run (EXP-3 found DEF-022). EXP-2 and EXP-5 not run (no device or screen reader) |
| G7-5 | Accessibility (UI) | | ⚠️ | axe (serious, critical and moderate on `/login`) at 360 and 1440 px, light and dark, in 3 engines; keyboard order, 400 % zoom, focus rings (report §5). No screen-reader pass (tooling gap). A human pass is due before G8, as for earlier UI stories |
| G7-6 | Non-functional | | ✅ | `/login` 202,144 B, under 204,800 B, with 2,656 B headroom (PRF-04 → #47 / S2 Dev Context). CLS 0. LCP within 2,000 ms. Mobile `/login` TTFB 577 ms against 600 ms, measured at 100 % CPU, so the margin is thin; it is re-read under C51. Security smoke passes (§5). Diary NFR-01 is not measurable (PRF-01 → C51) |
| X-1 | Previous rulings applied | | ✅ | D-013 / D-032 (SEC-01, C48). D-022: a 3-engine run before ACCEPT. D-024 (6)/(7): load timeouts re-run alone, CI cited on the QA head. Marker rule: DEF-022 markers removed in the fix commit and the marker diff checked (§4). D-017 scope: PR scope checked above |

**Rulings**
1. **STD-12 = QLT-11 (Minor, log event names): follow-up, not a pre-merge fix.** The names are consumed by nothing yet. No alert rule, dashboard or Sentry filter exists before STORY-01.08 adds them. Fixing now means a code commit, a new CI run (e2e takes about 35 minutes), a standards and quality delta, and a later merge for NUT-19 and NUT-16, which queue behind NUT-18. The rename belongs with the logger story that gives the names their consumers. Tracked in [#77](https://github.com/sankumar76/Nutrelia-App/issues/77) under **C53**, with a hard rule: no alert rule may use these names before the rename.
2. **Chromium evidence from the stopped run: accepted.** `src/` and `prisma/` are identical between the run and `bcd81a2`. Chromium results depend only on code and specs. The QA spec change after it (`83ee1d9`, demo-accounts spec) is test-only. The final-head CI `e2e` run (M1) is the confirming Chromium run on the final specs.
3. **SEC-01 / PRF-03: no change.** Both stay under C48 / HS-5. NUT-18 code joins NUT-17 code under the perimeter rule from this merge on. NUT-97 (STORY-02.05, created 14977) carries the AUTH-06 exit criterion (C49). PRF-03 becomes Major if a reachable deployment exists, which C48 forbids.
4. **PRF-01: C51 widened.** With `/login` in place, `nfr.yml` now ends on a 200 login page and would pass silently. The signed-in pass under C51 must also assert that the final URL starts with `/diary/`, and must re-read the mobile `/login` TTFB on a quiet runner. No result from `nfr.yml` counts as Diary evidence until then.
5. **`consolidated.md` has no round-2 section, and PR #76 has no consolidated review comment yet.** Not blocking (NUT-17 ruling 10 precedent): the round-2 verdicts are in each committed report and on Jira (14961–14963). M2 asks the orchestrator to post the consolidated PR comment.
6. **Info items** (STD-13, STD-14, QLT-12, SEC-06, SEC-07, SEC-11, PRF-06, PRF-07) go to #77 with owners. STD-09 (source-tree rows) goes to the solution-architect with the next architecture touch. QLT-09 is settled by the UX ruling (14921). QLT-10 and SEC-08 need no action, and SEC-12 is accepted (honest failure).

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** every required check (quality, security, e2e) is green on the final head (`bcd81a2`, or any later head, which then needs a scope re-check), and the PR is `MERGEABLE`. If `e2e` fails, fix it before merging. A product failure goes back to the developer and returns to master. A DEF-023-type timeout may be re-run once.
- **M2:** the orchestrator posts the consolidated round-2 PR comment (`PR_REVIEW_STYLE = summary`). Labels: `review:standards-approved`, `review:quality-approved`, `review:performance-approved`, `review:security-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(auth): log in and log out with case-insensitive IDs (AUTH-10/11) [NUT-18]`.
- **M4:** watch the first `master` push run (all browsers, RISK-018). If it is still red after its retry, raise a Sev-2 against NUT-18 and fix forward before any other merge. After that, QA sets NUT-18 to Done. DEF-023 (#75) stays open.
- **M5:** NUT-19, then NUT-16, merge `origin/master` (no rebase, no force push), in the order NUT-18 → NUT-19 → NUT-16.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C48 (restated) | Santhosh; product-owner; orchestrator | Review packages; `docs/project-state.md` | Unchanged from the NUT-17 record (D-032). It now applies to NUT-18 code on `master`. In particular, item (4): `PREVIEW_DEMO_PASSWORD` is generated, at least 16 characters (the seed now enforces this, SEC-04) and unique, and is set **before the first fork sync that carries NUT-18**. The public demo IDs make the demo password the only control on those accounts until AUTH-06 | Every fork sync until the sign-up throttle and AUTH-06 (NUT-97) are on `master`; if either slips out of S2, SEC-01 blocks the next story gate |
| C51 (widened) | qa-engineer with solution-architect | `.github/workflows/nfr.yml`, `.github/lighthouserc.json`, #70 | In addition to the NUT-17 text: assert the final URL starts with `/diary/` (no silent pass on `/login`), and record the mobile `/login` TTFB on the runner (577 ms measured locally under load) | Before the Sprint 1 review package |
| C53 (new) | scrum-master (AC) → developer | STORY-01.08 Dev Context / AC; `src/server/services/login-service.ts`; #77 | STD-12 = QLT-11: one prefixed event-name set, with the faults renamed (`auth.login.error`, `auth.logout.error`) and constants for all names. Update the two test assertions. No alert rule or dashboard filter uses the current names before this lands | STORY-01.08 gate; hard limit before any alert rule on auth events |

**Accepted and deferred, no action before merge:** #77 (STD-13, STD-14, QLT-12, SEC-06, SEC-07, SEC-11, PRF-06, PRF-07). DEF-023 is under #75 (qa-engineer). The screen-reader pass and H-01..H-09 are human checks after the fork sync, before G8.

**Risks:** no new risk. RISK-021 unchanged (P2 × I4 = 8 🟡): NUT-18 code reaches `master` with this merge, but the exposure stays nil while C48 holds. RISK-019 unchanged (12 🟡): C51 is widened. RISK-018 applies to M4. Reviewed 2026-12-14 (note added in the risk register).
**Decisions recorded:** none new (rulings 1–6 above apply D-013, D-022, D-024 and D-032).

**Rationale:**
- All four reviewers approve. No Blocker or Critical is open. The only Major that is not fixed is the throttle gap, already accepted with an enforceable perimeter condition. All ten ACs hold in three engines, and no production code changed after the reviewed and tested head.
- The one open Minor is a naming fix with no consumer yet, so it is cheaper and safer done with the logger story than as an extra round that delays two queued stories.
- The remaining gaps (`.env.example` read, final-head e2e, Diary measurement) are each covered by named evidence or a merge or condition step with an owner.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-03.01 · NUT-19 — 2026-12-14

- **Decision:** **CONDITIONAL GO** (attempt 1). Merge after merge steps M1–M5. New conditions C54–C58. C50 (DEF-021) is met and closes on the merge. C38 closes (QA part met, see "Also recorded").
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** the Sentry half of AC-7 is an `it.todo` with no durable tracker (SEC-01), QLT-02 needs an architect decision, nine Minors needed a fix-or-defer ruling, and `e2e` on the final head was still running.
- **Artefacts evaluated:**
  - [PR #80](https://github.com/sankumar76/Nutrelia-App/pull/80) at story head `13f852e`, `MERGEABLE`, merge state `UNSTABLE` while `e2e` runs. Base on the PR is `6d18ad7`; `master` is now `ea0a44e` (PR #78, test/CI only). `13f852e` is a fast-forward of the reviewed code head `fcf7545`: `git diff --stat fcf7545 13f852e -- src prisma` is **empty**. The eight files after it are QA tests (`tests/acceptance/nut-19/**`, `tests/integration/qa-nut-19-*`, `e2e/nut-19-qa-age-gate.spec.ts`), the QA report and the DEF-021 file. PR scope (`git diff --name-only origin/master...13f852e`, 54 files): no `project-state.md`, `00-governance/**`, `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/**`, `.claude/tmp/**` or `.env*`.
  - **CI 49302406580 on `fcf7545`: success** (quality, security, e2e). **CI 49333365077 on `13f852e`: `quality` success, `security` success, `e2e` in progress at decision time** (checked with `gh run view`). Run 49333266205 (`5286ba1`, an intermediate head) was cancelled. `master` push run 49310160887 on `ea0a44e`: success.
  - `docs/06-reviews/NUT-19/{standards,quality,performance,security,consolidated}.md` (round 1, status branch). `docs/07-qa/NUT-19-test-report.md` at `13f852e`. Jira NUT-19 (In Review). Jira search `labels = "aiid-STORY-01.08"`: **no issue** (confirms SEC-01).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | standards AWC (0/0/0/5/4), quality AWC (0/0/0/3/5), performance AWC (0/0/0/0/3), security AWC (0/0/0/1/6), all at `fcf7545`; `consolidated.md` |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All four count tables: Blocker 0, Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | No Major raised. PRF-01 (`/register` 202,626 B, 2,174 B under the 204,800 B Major line) is Info by the §7 band rule; QA measured 202,625 B independently |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-01 `tests/config/age-gate-redaction.test.ts:79`; QLT-01 `registration.ts:64-69`; QLT-02 `auth-outcome.ts:86`; STD-02 `auth-service.ts:86-127` |
| G6-5 | Post-review change reviewed | | ✅ | After `fcf7545`: tests and docs only (above). QA's QLT-03 test adds keyboard typing in 3 engines; no existing assertion was relaxed (QA report "Items", OBS-3) |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | Report matrix: AC-1..AC-9 pass. AC-7 passes for logs, responses, cookies, URL and storage (canary dates in 9 formats); its Sentry half is dormant because no Sentry SDK exists (security "Checks Run": none installed). Ruled below (ruling 1, C54) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | No defect raised. DEF-021 (Sev-4, NUT-94, #72) verified fixed in Chromium, Firefox, WebKit; `test.fail` marker removed. DEF-023 (Sev-4, test margin, #75) stays open, not in this story's files |
| G7-3 | Regression recorded and green | ✱ | ✅ | Vitest 2,946 pass + 2 todo (131 files), coverage gate met; lint, tsc, build green. e2e 3 engines `--workers=2` locked run: 2,454 tests, 5 failures all in QA's new spec, fixed and re-run 134 pass / 1 skip by design. **No WebKit load timeout in the full run.** D-022 met (all browsers before ACCEPT). PR CI `e2e` on `13f852e` under M1 |
| G7-4 | Exploratory notes | | ✅ | EXP-1..EXP-3 run; gaps stated (two tabs, autofill, JS off; visual wireframe compare) |
| G7-5 | Accessibility (UI) | | ⚠️ | axe 0 serious/critical in default, invalid and block states, light/dark, 320/360/1440 px, 3 engines; focus to the alert on first and second block. No screen-reader pass (tooling gap). **H-02 (real phone date control) not run**: Playwright WebKit has no date control, so Safari's control is unexercised; human check before G8. OBS-1 (required-field marking) → C58 |
| G7-6 | Non-functional | | ✅ | NFR-01 `/register` 197.88 KiB (Info band); NFR-03/04/05 security smoke pass; NFR-10 strings in `en.json`; no hash or query for a minor (lock test) |
| X-1 | Previous rulings applied | | ⚠️ | D-013 / D-032: the gate path adds no new throttle exposure (SEC-05; C48 unchanged). D-017 scope: checked. D-022: 3-engine run. D-023/D-024 (6): the developer's 7 WebKit timeouts passed alone and did not recur in QA's locked run. **D-024 (7) partly:** the QA report predates CI on `13f852e` and cites no run on its head; covered by M1 and the QA relay step |

**Rulings**
1. **SEC-01 (Minor, Sentry half of AC-7): deferred with a durable tracker and a hard stop — C54, [#82](https://github.com/sankumar76/Nutrelia-App/issues/82), D-033 (1).** AC-7 holds today: nothing on the register path can report to Sentry because no Sentry SDK is installed, and the architecture NFR-04 row already prescribes `sendDefaultPii: false` and a `beforeSend` that strips request bodies, cookies and headers. The gap was only that nothing outside a story comment remembered it. A pre-merge tripwire would cost a new head and a full CI run (e2e about 35 min) for a control that cannot fire until a Sentry dependency exists. So: the tripwire test replaces the `it.todo` on `master` before Sprint 2 starts; STORY-01.08 carries the runtime AC; and no PR adding `@sentry/*` merges before both. NUT-19's AC-7 is accepted as passed for this sprint on that basis.
2. **STD-01 (Minor, raw SQL in tests, repeat of NUT-17 STD-09): deferred to [#83](https://github.com/sankumar76/Nutrelia-App/issues/83); §10 is not widened (D-033 (2)).** Row counts and reads have Prisma equivalents, and raw SQL loses `tsc` protection on renames. The tests are `Prisma.sql`-tagged, so there is no injection risk. Because this is a repeat, a third occurrence in a new story is a pre-merge fix, not a deferral.
3. **QLT-01 vs SEC-02 (arbitration): the guard stays fail-closed (D-033 (3)).** Quality proposes skipping the profile write when no registration context exists; security says the throw is correct and must not be loosened. Both agree nothing calls `setPassword` today. The lower long-term risk is to keep failing closed and make any set-password or account-linking flow define its own explicit context; the architect writes that rule (C56). No code change.
4. **QLT-02 (Minor, block detected by message text): architect decision, then implementation with the next change to the form — C55, C57.** Today both sides read one `en.json`, so the texts match; the drift cases (a copy edit while an old page is open, a second locale) degrade AC-8 focus for screen-reader users but never let a minor through (the server gate is independent). Interim rule: the `underAge` text is not edited until C55 is implemented.
5. **STD-02..STD-05, QLT-03 and Info items:** STD-02..04 and the README half of STD-05 → #83. QLT-03 is fixed by QA's keyboard-typing test in 3 engines; the developer's `fill()` test is renamed under #83 (OBS-3). The tree half of STD-05, SEC-02 and SEC-03 → architect (C56). STD-02 must land before the S2 consent checkbox grows the same form (C57). PRF-01 carries to the consent story (C57, with C31 / #47). PRF-02 stays accepted under D-032 / C48. PRF-03: QA found no product cause (DEF-023 margin). OBS-5 / OQ-1 (AC-3 leap-day clause wording) → product-owner corrects the AC text in Jira NUT-19; no behaviour change.
6. **C50 (DEF-021) met.** Root cause fixed (QLT-08), verified in 3 engines, marker removed. C50 closes on the merge. The side effect (no text selection on the link by mouse) is accepted by reviewer-quality; the UX confirmation named in C50 moves to C58.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** `e2e` on `13f852e` completes green in run 49333365077 (`quality` and `security` are already green), and the PR stays `MERGEABLE`. A DEF-023-type load timeout may be re-run once. A product failure goes back to the developer and returns to master. Any later head needs a scope re-check (`src`/`prisma` diff against `fcf7545`).
- **M2:** the orchestrator posts the consolidated PR comment (`PR_REVIEW_STYLE = summary`) and applies `review:standards-approved`, `review:quality-approved`, `review:performance-approved`, `review:security-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(profile): 18+ gate on date of birth (PROF-04) [NUT-19]`; the squash body names the DEF-021 fix (NUT-94) so history shows why `register-login-link.tsx` and `keep-focus-on-press.ts` arrive with this story (STD-07).
- **M4:** the PR's base is `6d18ad7`; `master` is `ea0a44e` (test/CI only, no overlap with this diff). Watch the first `master` push run (all browsers, RISK-018). If it is red after its retry, raise a Sev-2 against NUT-19 and fix forward before any other merge. Then QA sets NUT-19 to Done.
- **M5:** NUT-16 merges `origin/master` after M4 (no rebase, no force push).

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C54 | developer (tripwire); scrum-master (AC); reviewer-security (check) | `tests/config/age-gate-redaction.test.ts`; STORY-01.08; [#82](https://github.com/sankumar76/Nutrelia-App/issues/82) | SEC-01: (a) replace the `it.todo` with a tripwire that fails when a `@sentry/*` dependency exists without a request-data-dropping `beforeSend` or with `sendDefaultPii: true`; (b) STORY-01.08 AC + runtime test: an event from a failing `registerAction` holds no `dateOfBirth`, `password`, `email`, cookies or headers; (c) no PR adding `@sentry/*` or a Sentry init file merges before (a) is on `master` and (b) passes | (a) on `master` before Sprint 2 starts; (b) STORY-01.08 DoR; (c) every story gate; hard limit G8 |
| C55 | solution-architect | architecture §6 (`ResultError` contract) | QLT-02: decide a machine-readable block signal (e.g. `reason?: "UNDERAGE"` keeping `code: "VALIDATION"`, AC-5) or a reserved `fieldErrors` key, and record it. Interim: no edit to the `underAge` text until implemented | Thu 17 Dec (with the C38/C41 batch) |
| C56 | solution-architect | architecture §5.1 rule 2, §8 rule 2, §10 tree | SEC-02 + QLT-01 ruling: credential-account guard stays fail-closed; set-password / account-linking flows get their own explicit context. SEC-03: any write to `profile.date_of_birth` re-runs server `isAdult`; product-owner decides the outcome for an edited date under 18. STD-05: add `lib/age.ts`, `server/auth/registration.ts` to the tree | Next architecture version; hard limit before any story that edits `date_of_birth` or creates a credential account outside sign-up is Ready |
| C57 | scrum-master → developer | S2 consent-checkbox story Dev Context / DoR | Before the consent checkbox is added: STD-02 extractions (`createAccount`, `useUnderageBlock`) and STD-04 renames from #83; C55 implementation if the architect chose a reason field; PRF-01 starting figure 202,626 B on `/register` with #47 in the DoR (continues C31) | That story's DoR (Ready) |
| C58 | ux-expert | `docs/03-ux/ux-spec.md`; NUT-16 registry | OBS-1: rule whether register/login fields need a required indication (WCAG 3.3.2) and add it to the NUT-16 check; confirm the DEF-021 side effect (no mouse text selection on the Log in link) per C50 | NUT-16 story gate |

**Accepted and deferred, no action before merge:** #83 (STD-01..05 minus the C56 parts, QLT-01 note, Info items, OBS-2/3). DEF-023 stays under #75. Human checks before G8: H-01..H-03 (H-02 real-phone date entry and picker), screen-reader pass.

**Also recorded (C51 / PR #78 architect ruling, architecture v1.0.11 §7)**
- **C38 — CLOSED.** Architect part settled in v1.0.11 (no rewrite of `/`, follow-up #79). QA part met: `nfr.yml` run **49310211581** on `master` `ea0a44e` (workflow_dispatch) **success**: signed-in Diary `/diary/2026-11-18` final URL unchanged, LCP min/median/max 1,313 / **1,337** / 1,340 ms (budget 2,000; warn 1,624), CLS 0.000; probes register 7, login 6, not-found 7, diary 10, entry `/` 6 ms (307 to `/diary/2026-12-14`), all under the 200 ms warn; guest `/register` 1,313 ms, `/login` 1,364 ms. No Diary miss, so nothing blocks the next merge.
- **DEF-013 (NUT-88, #57) — CLOSE.** NFR-01 binds the Diary document (D-024 (3)), which passes with 663 ms margin on the runner. The 2.3–2.7 s `/` figures came from a loaded developer machine; `/` is now guarded at error level by the entry checks (307 + hop), and its LCP estimate is information only. The remaining real-browser `/` measurement is tracked as #79 (not a defect). qa-engineer closes the defect file, Jira NUT-88 and #57 on relay.
- **RISK-019 triggers re-derived** (architect, PRF-05): "runner Diary LCP median above 1,620 ms" (was 1,900 ms); "any probe median above the probe warn, 200 ms" (was server response 570 ms); 190 KiB Diary JS unchanged. With the signed-in control restored (C51) and a 663 ms margin, **P 4 → 3, I 3, score 9 🟡** (risk register).

**Risks:** no new risk. RISK-019 revised (above). RISK-021 unchanged (2 × 4 = 8 🟡): NUT-19 adds no new unthrottled path beyond SEC-05's retry, already under C48. RISK-018 applies to M4.
**Decisions recorded:** D-033 (SEC-01 dormant-control rule, §10 SQL not widened, QLT-01 vs SEC-02 arbitration, DEF-013 closure).
**Posted:** Jira NUT-19 comment 15012; PR #80 comment 7706056390; risk update on NUT-1 comment 15013. GitHub issues #82 (`follow-up`, C54) and #83 (`tech-debt`) created.

**Rationale:**
- All four reviewers approve, nothing Major or above is open, all nine ACs pass with independent oracles and 3-engine e2e, and no production code changed after the reviewed head.
- The one control not yet exercised (Sentry scrubbing) cannot act until a dependency that does not exist arrives; a tracked tripwire plus a merge hard stop is the proportionate control, cheaper and safer than another CI round that delays NUT-16.
- The remaining Minors are design and convention items with no user, data or security effect today; each has an owner and a trigger before the code they guard changes again.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.06 · NUT-16 — 2026-12-15

- **Decision:** **CONDITIONAL GO** (attempt 1). **The merge may proceed only once PR CI is green on `c7720da`** (M1; the orchestrator verifies it). New conditions C60, C61. **C58 is met and closes on the merge.**
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** the `test.fail` waiver for the R-1 gap needs a D-022 ruling; the WebKit load timeouts and an unnamed first-run Vitest failure needed a ruling; C58 was due here; PR CI on the final head was still running.
- **Artefacts evaluated:**
  - [PR #71](https://github.com/sankumar76/Nutrelia-App/pull/71) at `c7720da`, `OPEN`, `MERGEABLE`. `c7720da` = `f78e81b` + QA commits `07d8258` and `c7720da`. `git diff f78e81b c7720da -- e2e tests`: two `test.slow()` lines in QA's own sweeps and one test title (STD-14); no assertion changed. `git diff ab170da c7720da -- src .github package.json`: empty, so the performance and security round 2 reviews still cover every non-test file; the PR touches no `src/`.
  - **CI:** run 49437649410 on `f78e81b` **success** (quality, security, e2e chromium). Run 49476610767 on `c7720da`: `security` success, `quality` in progress at decision time (`gh run view`). `master` push run 49425712379 on `fa4ef99` green on 3 engines (2,060 / 0).
  - `docs/06-reviews/NUT-16/{standards-r3,quality-r3,performance-r2,security-r2,consolidated-r2}.md` (status branch). `docs/07-qa/NUT-16-test-report.md` at `c7720da`. Jira NUT-16 (In Review), NUT-107 / NUT-108 (To Do), NUT-96 (DEF-023, To Do). `docs/03-ux/ux-spec.md` §4.5 (0.9.2, `e1fe4ef`).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | standards r3 AWC and quality r3 AWC at `f78e81b`; performance r2 AWC and security r2 APPROVE at `ab170da` (no non-test change since, above) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All four count tables: Blocker 0, Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | QLT-12 (Major, waiver covered all form rows) fixed: two pinned sets `{"/register","/login"}` (`e2e/routes.ts:98-99`, pinned by `tests/e2e-harness/routes.test.ts:91-92`). PRF-01 (Major, CI job timeout) fixed (per-browser matrix, `ci.yml:89-97`) |
| G6-4 | Findings cite file:line | | ✅ | e.g. QLT-18 `e2e/support/forms.ts:49`; STD-14 `tests/e2e-harness/routes.test.ts:12`; PRF-01 `ci.yml:89-97` |
| G6-5 | Post-review change reviewed | | ✅ | After `f78e81b`: QA docs, `test.slow()` ×2 (time budget only) and a title. Materiality bar: no re-review |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | QA report: AC-1..AC-7 pass on 3 engines; mutation set 8/8 caught; AC-6 sample row lists 18 tests; AC-7 CI wiring parsed and probed (PR #87) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | No defect raised. DEF-024 Verified (`fa4ef99`), DEF-013 Closed. DEF-023 (Sev-4) open, not in this story's files |
| G7-3 | Regression recorded and green | ✱ | ✅ with ruling | Round 2 on `f78e81b`: Chromium and Firefox 534/0; WebKit 508 + 6 load timeouts in register/login specs (ruling 2); `npm test` 3,146/0 on the second full run, 1 unnamed file failure on the first (ruling 3); tsc, lint green; developer locked run 1,410/0. CI-representative: `master` 3 engines green; PR CI on `c7720da` = M1 |
| G7-4 | Exploratory notes | | ✅ | Report "Exploratory" and O-1..O-6, gaps stated |
| G7-5 | Accessibility (UI) | | ⚠️ | The story is the a11y baseline: axe 0 serious/critical across the matrix, keyboard walk, reduced motion, R-1 rule. H-05 (high contrast) **passed** (Santhosh, 2026-12-15). H-01..H-04 and the screen-reader pass (AC4-10) have no result: human checks before G8 (same pattern as NUT-17/18/19) |
| X-1 | Previous rulings applied | | ✅ | D-022 (ruling 1), D-023 / D-024 (6) (rulings 2–3), D-017 scope (PR changes only story files plus QA docs), D-012a not affected (no UI code) |
| C58 | Due at this gate | | ✅ met | UX ruling ux-spec §4.5 R-1 / R-2 (`e1fe4ef`); R-1 rule in the registry (`e2e/required-fields.spec.ts`, every form row); R-2 reuse rule in `README.md:179`; DEF-021 side effect confirmed acceptable (R-2 (a)). Closes on the merge |

**Rulings (D-035)**
1. **The R-1 `test.fail` waiver is allowed under D-022 — C60.** D-022 forbids hiding a red result to get a merge through. This gap is deterministic, was ruled before the story (UX §4.5, C58), is owned by named stories (NUT-107 line, NUT-108 `aria-required`, hard limit G8), and is a tripwire: when a form is fixed its test passes unexpectedly and fails the run. Conditions: the two sets stay exactly `{"/register","/login"}` and adding a path needs a master ruling; NUT-107 / NUT-108 DoD removes the paths, updates the pin test and fixes QLT-18; **G8 is blocked while either set is non-empty**. **Not a precedent:** any other expected-failure marker for a non-defect gap needs its own master ruling (the NUT-15 rule — markers only for deferred, conditioned defects naming their condition — otherwise stands).
2. **The WebKit load timeouts are the DEF-023 family (NUT-96, #75, Sev-4, test type), not a known failure under D-023.** All six are 30 s timeouts with no failed assertion, in register/login specs of other stories (`nut-18-login-a11y`, `nut-19-qa-age-gate`) plus QA sweeps that pass with `test.slow()`, on a loaded shared machine; these specs pass in the CI-representative `master` 3-engine run. `test.slow()` extends time only and is accepted. C61: QA adds the two specs to DEF-023's scope. If the M4 push run shows the same timeout twice, D-023 makes it a known failure and D-022 stops further merges.
3. **The first-run Vitest failure is not a known failure (D-023).** It occurred once, is unnamed (output truncated), did not recur in the second full run (140/140 files), and the two suspect files pass alone (60/60). The CI `quality` job runs the suite on `c7720da` and is part of M1. If any Vitest file fails in a CI run, the orchestrator names it and QA raises a defect. Process note for QA: keep the full test output in `.claude/tmp/` so a failure can always be named.
4. **C58 is met** (table). QLT-18 (Minor) and QLT-19 (Info) go to NUT-107 / NUT-108 Dev Context; PRF-02 (Minor) stays with the architect under RISK-014. All three are tracked in [#88](https://github.com/sankumar76/Nutrelia-App/issues/88) (`tech-debt`).

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** PR CI run 49476610767 (or a later run) on **`c7720da`** completes **green** on `quality`, `security` and `e2e (chromium)`, and the PR stays `MERGEABLE`. **No merge before this.** A DEF-023-type load timeout may be re-run once; a product or assertion failure goes back to the developer and returns to master.
- **M2:** consolidated PR comment (`PR_REVIEW_STYLE = summary`); labels `review:standards-approved`, `review:quality-approved`, `review:performance-approved`, `review:security-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `test(a11y): four-width checks and accessibility baseline (DS-01) [NUT-16]` or the developer's Conventional Commit equivalent naming NUT-16.
- **M4:** watch the first `master` push run (3 engines, RISK-018). Red after its retry → Sev-2 against NUT-16, fix forward before any other merge (D-022). The Sprint 1 review package names a commit whose push run is green.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C60 | scrum-master (Dev Context / DoD) → developer; reviewer-quality (check) | NUT-107, NUT-108; `e2e/routes.ts:98-99`; `tests/e2e-harness/routes.test.ts`; `e2e/support/forms.ts:49`; #88 | DoD: remove `/register` and `/login` from `R1_LINE_GAP_PATHS` (NUT-107) and `R1_ARIA_GAP_PATHS` (NUT-108); update the pin test; fix QLT-18 (visibility must reject `sr-only`) and QLT-19 if a server-action form exists. Until then the sets never grow without a master ruling | NUT-107 / NUT-108 story gates; **G8 blocked while either set is non-empty** |
| C61 | qa-engineer | `docs/07-qa/defects/DEF-023-*.md`; NUT-96; #75 | Add `nut-18-login-a11y` and `nut-19-qa-age-gate` WebKit 30 s load timeouts to DEF-023's scope with the NUT-16 round 2 evidence | With the DEF-023 fix; before G8 |

**Closed:** C58 (on the merge).
**Accepted and deferred, no action before merge:** #88 (QLT-18, QLT-19, PRF-02). DEF-023 stays under #75. Human checks before G8: H-01..H-04, screen-reader pass (AC4-10).
**Risks:** no new risk. RISK-018 applies to M4; RISK-014 carries PRF-02.
**Decisions recorded:** D-035.

**Rationale:**
- Every reviewer approves, no Major or above is open, all seven ACs pass on three engines with independent oracles and a mutation set, and nothing outside tests, CI and docs changes in this PR.
- The waiver documents a ruled, owned gap and fails loudly when the gap closes; blocking the baseline story on another story's code would cost a sprint-1 cycle and protect nothing.
- The only open evidence is CI on the final head; it is made a merge step rather than a reason to wait, as at NUT-19.

## Story gate (lean: G6 + G7) — DEF-025 / NUT-112 / PR #90 (Sev-2 fix-forward of NUT-16 M4, test-harness only) — 2026-12-15

- **Decision:** **CONDITIONAL GO** (attempt 1). Merge after M1; M2 and M3 decide whether DEF-025 closes. No new condition number; deferred Minors go to #88.
- **Decided by:** master (HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass:** QA status PARTIAL (negative control V-4 not run, permission denied and not worked around) and an open observation (O-1) on the very path the fix newly exercises.
- **Evidence:** `master` push run 49478333992 on `0879e4b`: `e2e (firefox)` and `e2e (webkit)` failed in global setup (`e2e/global-setup.ts:18` always launched Chromium; per-browser jobs install only their own browser); chromium, quality, security green. [PR #90](https://github.com/sankumar76/Nutrelia-App/pull/90) at `7c62468`, `MERGEABLE`, files `e2e/global-setup.ts` (+6 −3) and `tests/e2e-harness/global-setup-browser.test.ts` (new, 8 cases); `playwright.config.ts` unchanged. PR CI: quality and security success, `e2e (chromium)` in progress at decision time. Reviews `docs/06-reviews/NUT-112/*.md` (`053c4bc`), all at `7c62468`. QA `docs/07-qa/NUT-112-test-report.md` on `qa/NUT-1-sprint-01-regression` `327f042`.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | security APPROVE, performance APPROVE, quality AWC, standards AWC |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | 0/0/0 in all four; Minors QLT-01, STD-01, STD-02 |
| G6-3 | Majors fixed or accepted | | ✅ | None raised |
| G6-4 | Findings cite file:line | | ✅ | e.g. `e2e/global-setup.ts:19-20` |
| G7-1 | Fix verified with evidence | ✱ | ✅ | V-1..V-3 pass (scope, code, unit 8/8). Developer proof on browser-only installs: Chromium 10 pass; Firefox 7 + 3 skip; WebKit 7 + 3 skip (2 workers); control run of the old code reproduced the CI error (`wt-fix-m4/.claude/tmp/proof.log`). V-4 (QA's own negative control) not run; the developer's control is accepted in its place. The final proof is the 3-engine push run (M2) |
| G7-2 | No open Sev-1/Sev-2 other than the one fixed | ✱ | ✅ | DEF-025 is the Sev-2 being fixed; no new defect |
| G7-3 | Regression | ✱ | ⚠️ → M2 | PR CI runs Chromium only; Firefox/WebKit global setup can be proven on CI only by the push run. QA V-5: two 1-worker WebKit runs on a loaded machine (4.57–7.55 GB free) got past the launch but stopped at the 5 s URL wait in `registerThroughForm` (`e2e/support/auth.ts:143`) — O-1 |
| X-1 | Previous rulings | | ✅ | D-022: this is the fix-forward that unblocks merges; no other merge until M2 is green. D-023: QA's V-5 runs were under heavy load, so they are not CI-representative and do not make O-1 a known failure |

**Rulings**
1. **O-1 is a real risk, not yet a defect.** Until this fix, CI never ran the registration in Firefox or WebKit (global setup always used Chromium), so `auth.ts:143` (5 s wait for `/diary/<date>`) is exercised there for the first time by M2. Widening that wait now would need a new head and a review round for a failure not seen in a representative run; the developer's 2-worker WebKit and Firefox runs passed it. Decided: let M2 prove it, with the fix path pre-recorded (M3).
2. **QLT-01, STD-01, STD-02 (Minor) and QLT-02 (Info) are deferred to [#88](https://github.com/sankumar76/Nutrelia-App/issues/88).** No user, data or CI-correctness effect; the push run is the integration test QLT-01 asks for. PRF-01 (Info): the orchestrator records the per-browser job times of the M2 run on #88 for the architect's PRF-02 / RISK-014 budget.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** PR CI on **`7c62468`** green on `quality`, `security` and `e2e (chromium)`; the PR stays `MERGEABLE`. No merge before this.
- **M2:** the first `master` push run after the squash is **green on all three engines** (plus quality, security). Then QA sets DEF-025 / NUT-112 to Verified and the D-022 merge stop lifts.
- **M3 (pre-recorded fix path):** if `e2e (firefox)` or `e2e (webkit)` fails, re-run the failed job once (D-023). If it fails again, or fails at `auth.ts:143` in both attempts, QA files a new test defect (Sev-2 while `master` is red) linked to NUT-112, the developer fixes forward (for example an explicit, documented timeout on the `registerThroughForm` URL wait), and that PR follows the lean story gate (auto-pass allowed if every criterion holds). D-022 blocks every other merge until the push run is green. Any other failure goes back to the developer and returns to master.

**Risks:** no new risk. RISK-018 (red trunk) is live until M2; RISK-014 gets the M2 job times.
**Decisions recorded:** none new (D-022, D-023 applied).

**Rationale:** a two-file, harness-only fix with four approvals, a unit test and a reproduced root cause. The only unproven part can be proven only by the push run it unblocks; holding the fix for more local runs on a memory-starved machine would buy no representative evidence.

### DEF-025 / NUT-112 story gate — M3 ruling (2026-12-15, master push run red on WebKit for a second cause)

- **Facts:** `master` push run 49486025082 on `b4a02aa`, attempt 2 (re-run): `e2e (webkit)` **failure** (7 failed / 1,023 passed, identical set in both attempts); chromium, firefox, quality, security **success** (`gh run view`). DEF-025 itself is fixed (Firefox and WebKit jobs now run their own browser). No failure is at `auth.ts:143` (O-1 did not occur). Failing: `e2e/keyboard.spec.ts:26` (Register 360/1440, "Tab did not move focus off Email"), `keyboard.spec.ts:165` (native date negative), `e2e/nut-16-qa-keyboard.spec.ts:106` (`/register` ×4, "Date of birth: none 3"). Developer diagnosis, reproduced in the Playwright Linux image (WebKit 27.2): Linux WebKit renders `<input type=date>` as a segmented control; `focus` fires, `focusin` does not, `:focus-visible` never matches, `:focus-within` does. Windows WebKit treats it as text, so local runs passed. Under D-023 this is a **known failure** (fails every time); D-022 stop continues.
- **Ruling: plan A + B + C is accepted as the fix-forward, with F1–F7 below. D-036.**
  1. **Product part is a real accessibility defect, Sev-3:** a keyboard user on WebKit (Safari engine) sees no focus ring on Date of birth (WCAG 2.4.7, AA; UX §8 "one focus ring everywhere"). It does not stop sign-up. **The defect carries Sev-2 status while `master` is red** (the CI part); QA files it that way and re-grades to Sev-3 if the product part is ever split.
  2. **B is within DS-01 / UX §8, but ux-expert confirms it (F4).** `:focus-within` on a date input also shows the ring on pointer focus. That matches what browsers already do for text inputs, so master expects no conflict, but the ring rule is UX's.
  3. **Gate process:** the fix PR gets the full lean story gate — four reviewers (diff-scoped) and QA — with **auto-pass allowed only if every lean criterion and F1–F5 hold**; otherwise master.
  4. **Verification route:** no Docker run is mandatory now (memory WARN); the `master` push run is the proof (F6). A second blind fix is not allowed (F7).

| # | Owner | Required for the fix PR | When |
|---|-------|-------------------------|------|
| F1 | developer; reviewer-standards checks | B uses exactly the base ring values (`3px solid var(--brand-ink)`, `outline-offset: 2px`) in the **same cascade layer** as the base `:focus-visible` rule (`src/app/globals.css:380`), which stays byte-identical (AC7-01). Pin test AC7-01b asserts the date rule's values equal the base rule's | Before the gate |
| F2 | developer; reviewer-quality checks | A reconciles from `document.activeElement` **only** when `focusin` did not fire for that press. The existing negative fixtures (a control that swallows a Tab, a stop with no ring) still fail as designed in all three engines. No assertion, timeout, budget or waiver is widened; no new `test.fail` / `skip` | Before the gate |
| F3 | developer | C: the `keyboard.spec.ts:165` fixture gets the same date rule in its own style; the negative still fails when the rule is removed | Before the gate |
| F4 | ux-expert | One-line confirmation on the PR (or UX §8 note) that the date input shows the ring on any focus, including pointer | Before the gate, in parallel with the reviews |
| F5 | orchestrator | PR CI green on the final head (quality, security, e2e chromium) | Before the merge |
| F6 | orchestrator → qa-engineer | First `master` push run after the merge is green on all 3 engines → DEF-025 and the new defect Verified; D-022 stop lifts | After the merge |
| F7 | developer; orchestrator | If F6 is red on WebKit again: **no further fix without a Linux-WebKit reproduction first** — the developer runs the failing specs in the Playwright Linux image (under the build lock, when free memory is at or above the lock threshold) and shows them passing before the next PR. If the developer's container is still up now, a 1-worker run of the three failing specs on the fix is welcome evidence but not required | Only if F6 is red |

**Also recorded:** human check before G8 — if Santhosh has a Safari device, Tab to Date of birth on `/register` and confirm the ring (added next to H-02 / H-05). **Pattern:** Windows WebKit is not representative for date inputs (second time after DEF-024's QLT-03 keyboard-date failures); QA treats Linux CI as the WebKit authority for date controls.
**Risks:** no new risk; RISK-018 live until F6.
**Decisions recorded:** D-036.

## Story gate (lean: G6 + G7) — DEF-026 / NUT-113 / PR #92 (fix-forward under D-036) — 2026-12-15

**Decision: GO — auto-pass (lean rule), recorded by orchestrator under D-036 (3).** Merge only after F5 (PR CI green on 7f729c7); F6 follows the merge.

| Check | Result | Evidence |
|---|---|---|
| Four reviews, 0 Blocker/Critical/Major | ✅ | security APPROVE (Info 2), performance APPROVE (Info 2), quality AWC (Minor 2, Info 3), standards AWC (Minor 3, Info 2); `docs/06-reviews/NUT-113/` |
| F1 date rule values, layer, base rule byte-identical, AC7-01b | ✅ | standards report (F1 PASS) |
| F2 recorder reconciles only when focusin did not fire; nothing widened | ✅ | quality report (F2 PASS); QLT-03 answers the focusout duplicate question (fails loudly, cannot mask) |
| F3 fixture negative fails without the rule | ✅ | developer Docker Linux WebKit control (PR #92 Dev Record) |
| F4 UX confirmation | ✅ | ux-expert, NUT-112 comment 15081 |
| QA | ✅ ACCEPT | `docs/07-qa/NUT-113-test-report.md` (qa/NUT-1-sprint-01-regression 1355904); unit 226/226 |
| F5 PR CI green on final head | ⏳ | verified by orchestrator before the merge |
| F6 master push run green on 3 engines | ⏳ | after the merge; then QA verifies DEF-025 and DEF-026 and the D-022 stop lifts; F7 if red |

**Deferred to #88 (tech debt):** STD-01 (AC7-01b layer/declaration set), STD-02 (fixture style constant), STD-03 (`current` → `lastRecorded`), QLT-01 (initial recorder value), QLT-02 (= STD-01 layer check), QLT-04 (stale comments), QLT-05 (time/month/week inputs if ever used). Before G8: Santhosh's Safari check on Date of birth (D-036). _(Passed on an iPhone 2026-12-15, closed at CR Sprint 1, D-037.)_

## CR – Customer Review — Sprint 1 — 2026-12-15

- **Decision:** **APPROVED** by the customer → CR **GO** (recorded)
- **Decided by:** Santhosh (customer reviewer)  ·  **Recorded by:** master  ·  **Human override:** none  ·  **Jira:** NUT-1 15132
- **Attempt:** 1
- **Artefacts evaluated:**
  - `docs/08-sprint-reviews/sprint-01-feedback.md` (filled in 2026-12-15; overall decision APPROVED, confirmed by Santhosh in the session).
  - `docs/08-sprint-reviews/sprint-01-review.md` (46460d4).
  - `docs/07-qa/sprint-01-regression.md`.
  - `docs/07-qa/c23-hosted-checks.md` (20ec6e4).
  - The story gates for NUT-11..19 and the fix-forwards NUT-112 / NUT-113 in this log.
  - The delivery lead's statements of 2026-12-15, relayed by the orchestrator. Master did not see the Vercel settings first-hand (D-002a).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| CR-1 | Customer answer exists (APPROVED or CHANGES), never assumed | ✱ | ✅ APPROVED | Feedback file "Overall decision"; Santhosh in the session 2026-12-15 (3 days before the reply-by date, Fri 18 Dec) |
| CR-2 | A decision for every sprint story | ✱ | ✅ 9/9 ACCEPT | Feedback "Story by story": NUT-11..19 all ACCEPT, no comments |
| CR-3 | Feedback triaged into defects, change requests or ideas, with backlog IDs | ✱ | ✅ nothing to triage | "Problems found: None"; "New ideas: None"; "Anything else: None". Q29 answered **A**, which is a decision (D-038 → C62, routed ux-expert → product-manager → S2 backlog; UX spec 0.9.3 §4.6 already written) |
| CR-4 | Increment evidence: every story Done through its story gate; sprint regression green; no open Sev-1/2 | ✱ | ✅ | Board (9/9 Done); `master` = `sprint/01` = `e3c4df7`, push run 49495335035 green on 3 engines; open defects Sev-3/4 only (regression report) |
| CR-5 | C59 (d) owner checklist (C47 for the `fa4ef99` sync; D-032 (5); no READY Production deployment) | ✱ | ✅ all YES | Feedback "Owner checklist" (5 × YES); also C59 (a)–(c) and C48 confirmed |
| CR-6 | C48 demo password | — | ✅ | Re-set 2026-12-15. The first value failed the env rule (≥ 16 characters with a letter and a number); the second value was accepted; build READY. No value recorded anywhere |
| CR-7 | Human checks | — | ✅ | NUT-16 H-01..H-05 pass; NUT-19 H-01..H-03 pass; Safari DOB focus ring (D-036, DEF-026) pass on an iPhone (build commit not recorded; the fix is proven on CI Linux WebKit, run 49495335035) |
| CR-8 | C19 (NUT-11 SEC-10) | — | ✅ close | `c23-hosted-checks.md` §1: the `/abc/` 308 carries `Strict-Transport-Security` |
| CR-9 | C23 hosted checks (NUT-12) | — | ⚠️ narrowed | Pass: H-01 (log order, no secrets), QLT-10, SEC-12 ("Enable access to System Environment Variables"), hosted Production refusal (D-034 build log). H-09 n/a. **H-02..H-08 no evidence** (never asked; not failed) → narrowed condition below. The feedback row "refusal message" (`NEXT_NO_VERSION`) is from an unrelated build and is not counted |
| CR-10 | Sprint 2 start rule (D-020): S1 closed and H3 done | — | ✅ | S1 closed 2026-12-15; H3: `RESEND_API_KEY` and `EMAIL_FROM` in Vercel Preview, `EMAIL_TRANSPORT` stays `outbox` (C59 (a)) |
| CR-11 | Sprint branch merged to base after APPROVED (delivery-methods §4.6) | — | ✅ nothing to merge | `sprint/01` = `master` = `e3c4df7` |

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C47 | Santhosh; product-owner | Vercel project; review packages | Re-confirmed for the `fa4ef99` sync (YES, 2026-12-15) | **Met for the Sprint 1 package.** Recurring: the Sprint 2 package and every fork sync with mail or auth code |
| C48 | Santhosh; product-owner; orchestrator | Vercel Preview vars | D-032 (5) and demo password confirmed for Sprint 1 | **Open** until the sign-up throttle and AUTH-06 are on `master` |
| C59 | Santhosh | Vercel Preview env; review package | (d) all three ticks YES | **(d) met.** (a)–(c) open until C45 and the C42 purge are on `master` and synced |
| C19 | qa-engineer | `docs/07-qa/c23-hosted-checks.md`; #14 | HSTS on the 308 recorded (present) | **Closed** 2026-12-15. #14 stays open for QLT-12 / C21 |
| C23 | **Santhosh** runs, qa-engineer records | Vercel / Neon settings; `c23-hosted-checks.md`; `NUT-12-test-report.md` | **Narrowed to H-02..H-08** (Build Command not overridden; region `sin1`; `/api/health` ok; ok again after 5+ min idle; second build "No pending migrations"; Neon `_prisma_migrations` matches the synced commit's migrations; `DATABASE_URL` (`-pooler`) and `DATABASE_URL_UNPOOLED` exist for Preview). Product-owner adds these rows to the Sprint 2 package and rewords the "refusal message" row | Before the first fork sync carrying a Sprint 2 migration, at the latest with the Sprint 2 review package; hard limit G8. Does not block story gates (D-019 (1)) |
| Pre-G8 Safari check | Santhosh | — | Passed on an iPhone | **Closed** (D-036 item) |
| H3 | Santhosh | Vercel Preview | Resend key and sender stored | **Done** 2026-12-15 |
| C62 (new) | ux-expert → product-manager → scrum-master → developer; qa-engineer | `ux-spec.md` 0.9.3 §4.6; S2 backlog; input component and tests | D-038 (Q29 = A): 16 px field text below 768 px, 14 px from 768 px; tests updated deliberately, never removed or loosened | In the S2 backlog when the S2 plan is Ready (with C49); implemented before the first S2 form with phone layout. If it leaves S2, product-manager re-plans it, never a silent drop |

**Risks registered:** none new. Notes on RISK-006 (feedback in time; trigger not hit), RISK-008 (H3 done), RISK-020 (C47 and no READY Production deployment confirmed) and RISK-021 (C48 confirmations). Scores unchanged.
**Decisions recorded:** D-037 (CR, C19, C23), D-038 (Q29).
**Rationale:** The customer answered APPROVED with every story accepted, so master records the decision and does not judge it (delivery-methods §4). All mandatory CR items hold. The only open evidence (C23 H-02..H-08) duplicates local and CI proof, so it becomes a dated owner action, not a stop. **Effect on schedule:** Sprint 2 planning starts now. Before S2 starts: C8 (Thu 17 Dec, settles the 19 Jan question, D-021), C49 (blocks S2 plan Ready) and C54 (a).

---

## G4 – Backlog Ready (lean: G3 Solution Design + G4 Backlog Ready) — Sprint 2 wave 1 — 2026-12-15

- **Decision:** **CONDITIONAL GO**
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none  ·  **Jira:** NUT-1 15154
- **Attempt:** 1
- **Scope:** Sprint 2 wave 1 only: NUT-114 (STORY-01.11, 1 pt), NUT-97 (STORY-02.05, 8), NUT-98 (STORY-02.11, 8), NUT-107 + sub-task NUT-108 (STORY-02.12, 2), NUT-115 (STORY-01.10, 2) = 21 of 41 points. NUT-116..120 are not judged here; each needs its own DoR validation, and 02.03 (NUT-117) stays not Ready until C41 and C43 (sprint plan).
- **Artefacts evaluated:**
  - `docs/05-backlog/sprint-02-plan.md` (6a68060), `consistency-report.md` §6 update 3 (d92203d), `c8-reforecast.md`, `backlog.md`.
  - `docs/04-architecture/architecture.md` **v1.0.13 committed** (a9dc7d9) for the G3 items; **v1.0.14 working copy (uncommitted, in flight)** read for its effect on the stories only.
  - `docs/03-ux/ux-spec.md` 0.9.4 §4.6, §4.7.1–4.7.3 (377da98, **8a49ec3**: G-3 and G-4 closed after the PO report).
  - `docs/02-product/prd.md` 0.9; `docs/standards/definition-of-ready.md`.
  - Jira: NUT-114, NUT-97, NUT-98, NUT-107, NUT-108, NUT-115 (descriptions, sub-tasks, links); PO verdict comments (NUT-107 15145 and the others named in report §6.2 G-9); Jira sprint "NUT Sprint 2" (id 71, future, 16–23 Dec) holds the 10 stories + NUT-108.
  - GitHub: draft PR #95 (C54 (a), head 8af7a04, one file `tests/config/age-gate-redaction.test.ts`, quality + security green, e2e pending); draft PR #94 (this ledger).

**Script checks (Node, 2026-12-15):** PRD 0.9 rows `v1.0 · S<n>` = 59; architecture §14 = 59, 0 missing; NFR-01..20 all present in the architecture. Unchanged since G4 attempt 1.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G3-1 | Architecture covers every FR and NFR the wave touches | ✱ | ✅ | 59/59 and 20/20 (script). Wave trace: AUTH-06 + NFR-03/04 → §8 "Sign-up throttle", §5.1 `auth_attempt`, §6 rate limits; NFR-04/20 → §8 "Preview outbox", "Developer pages" (C45, C46, C42); NFR-07/18 → §9.2 CI time budget (T1 shard map = NUT-114 AC-1..AC-4); NFR-05 → UX §4.5 R-1, §4.6 |
| G3-2 | ADRs for significant decisions | ✱ | ✅ | No new hard-to-reverse decision in the wave: the throttle table, HMAC keys, sharding and the C41 database default are reversible and recorded in §5.3, §8, §9.2; ADR-002 (auth) still governs |
| G3-3 | Security and data protection defined | ✱ | ✅ | HMAC-keyed attempts, no raw IP/email/ID stored or logged, refusal before any lookup and hash, same answer for every key (§8); C45 predicate fail-closed, C46 digest + `timingSafeEqual`, C42 purge (§8); NUT-97 AC-4/AC-8/AC-15 cover enumeration. v1.0.14 tightens `retryAfter` to a fixed value per action so it cannot reveal the key (to be copied into the story, C63) |
| G3-4 | UX covers every user-facing story with all states | ✱ | ✅ | SCR-04 locked state (§4.7.2), SCR-02 throttle refusal **final copy §4.7.3 (G-3 closed 8a49ec3)**, preview address message (§4.7.1), R-1 (§4.5), field size (§4.6, Q29-AC-1..10). States default/submitting/refused/error/success present in each story's UX references |
| G3-5 | Accessibility target stated | ✱ | ✅ | WCAG 2.2 AA (UX §8, NFR-05); NUT-97 AC-19, NUT-98 AC-4 (4.5:1, 320 px), NUT-107 AC-5 (axe 0 serious), NUT-115 AC-7 (200 % zoom, no `maximum-scale`) |
| G3-6 | Technical risks logged | | ✅ | RISK-014 (CI time, NUT-114 first), RISK-018, RISK-020 (preview), RISK-021 (throttles), RISK-019; plan risk table. New preview inputs noted on RISK-008 (this record) |
| G3-7 | Test strategy present | | ✅ | Architecture §13; §9.2 tactic 2 quoted in every wave story's Dev Context; real-Postgres integration tests, spies on Argon2, moved timestamps (no sleeps) |
| G3-8 | UX ↔ architecture conflicts resolved | | ✅ / ⚠️ | G-1 register/login order is one sentence across UX 4.7.1, §8, NUT-97 AC-14 and NUT-98 AC-4; **G-4 retired** (UX 4.7.3: the library-limiter row is dead, developer removes the old string and its tests in NUT-97). Open: the architect's written G-1 confirmation (informational) is not yet in v1.0.14 → C66 |
| G4-1 | PO consistency report: no Critical | ✱ | ✅ | Report §6: 0 Critical; G-1, G-2 (Major) fixed in Jira; **G-3 (Major) closed by UX 0.9.4 §4.7.3**; open Minors G-5, G-6 owned |
| G4-2 | Every wave story meets DoR 100 % | ✱ | ✅ with ruled exception | Report §6.3: all five READY. Master sample of NUT-97 and NUT-98 against every DoR line: story form, trace (AUTH-06, NFR-03/04; NFR-04/20), Must, BR/D-refs, ACs with IDs and negative paths, measurable NFRs, Dev Context with sections and verified files, data model (`auth_attempt`), dependencies as Jira links, UX link and states, 8 points, 9 / 8 sub-tasks. **NUT-97 AC count 20 > 10: exception granted (G-7, D-039 (1))**. NUT-115 ACs are measurable rather than Given/When/Then (PO ruled; QA writes G/W/T) — form only, accepted. NUT-115 AC-8 ruled (G-8, D-039 (2)) |
| G4-3 | Stories trace to FRs/NFRs and epics | ✱ | ✅ | NUT-97, NUT-98, NUT-107 → EPIC-02 (NUT-3); NUT-114, NUT-115 → EPIC-01 (NUT-2); FR/NFR IDs per G-9 (binding PO comments) |
| G4-4 | Dependencies sequenced | | ✅ | Jira: 114 blocks 97 and 107; 97 blocks 98, 117, 119; 115 blocks 107; 98 blocks 117. Plan rules 1–8 handle the shared files (`registerAction`, `login-form.tsx`, `en.json`, `proxy.ts`) by `git merge origin/master`, never rebase. New merge constraints in D-039 (3), (4) |
| G4-5 | Sprint goal stated | | ✅ | Plan and Jira sprint 71: register with consent and disclaimer, verify email, reset password, throttles, test data only |
| G4-6 | Capacity plausible | | ⚠️ | 41 points (+1 for the C41 enabler, D-039 (4)) against 43 delivered in about 9 effective days in S1; the two-lane gain is unproven; cut order fixed (02.04 → 03.02 → 01.08 part), midpoint Mon 21 Dec. Plausible for wave 1 (21 points, the non-cuttable core); the sprint as a whole only with the midpoint check |
| G4-7 | Carried conditions placed | | ✅ | C48/HS-5 + C49 → NUT-97 (AC-1..16, AC-20); C45, C42, C46, C59 → NUT-98; C60 → NUT-107 AC-6/AC-7 + NUT-108 DoD; C62/D-038 → NUT-115; PRF-02/#88 → NUT-114 |
| G4-8 | Artefacts current with each other | | ⚠️ | (a) v1.0.14 (in flight) adds work and rules the stories do not yet carry: `retryAfter` fixed per action, `RATE_LIMIT_HMAC_SECRET` on every `APP_ENV` (≥ 32, ≠ `BETTER_AUTH_SECRET`), `ErrorDetails` refactor, IP parsing, C41 migration "in NUT-97", NUT-98 purge rewrite; NUT-97 AC-17 still says "C41 is not needed" → C63–C66. (b) NUT-97 AC-15 still has the working copy (final copy now in UX 4.7.3) → C63. (c) Jira descriptions of NUT-114, NUT-115, NUT-107 still read "Status: Draft, PO pending"; duplicates NUT-99..106, NUT-109/110 open (G-6); plan says C54 (a) gates branch creation → C68 |

**Rulings (D-039)**
1. **G-7, NUT-97 with 20 ACs: exception granted.** The ACs are grouped by business rule (A login, B sign-up, C shared), share one table, one helper, one config file and one copy block, and are each independently testable. The DoR limit exists to keep a story reviewable; the grouping plus the split rule (02.05a login / 02.05b sign-up, both must merge before C48 lifts) keeps that intent. The exception is capped: **the AC count stays at 20**. Any new behaviour goes to another story or triggers the split; clarifying edits from v1.0.14 and UX 4.7.3 change the text of existing ACs, not the count (C63). Not a precedent: a later story over 10 ACs needs its own ruling.
2. **G-8, NUT-115 AC-8 (real iPhone): checked at the customer review, not at the story gate.** Playwright WebKit cannot show the iOS focus zoom, so no story-gate evidence can exist. The story gate passes on AC-1..AC-7, AC-9, AC-10 and the "Also" line, with all-engine evidence. QA records AC-8 as **"pending human check (D-039 (2))"**, never PASS. The Sprint 2 review package carries the step (T5). A failed AC-8 at CR becomes a defect (Sev-3 unless the customer rates it higher) triaged into Sprint 3, and **C62 closes only when AC-8 passes**. Same pattern as the CR Sprint 1 Safari date check (CR-7). This applies to device-only checks that CI cannot reproduce, ruled per story.
3. **C54 (a) (#82, PR #95) gates merge, not branch creation.** Its risk is a `@sentry/*` import reaching `master`; no wave-1 story adds Sentry. So S2 story branches may be cut now, but **no Sprint 2 story PR merges before PR #95 is on `master`**, and NUT-116 (01.08) still may not add `@sentry/*` before C54 (a) and (b). Because PR #95 and NUT-97 T3 both edit `tests/config/age-gate-redaction.test.ts` (#95 replaces the `it.todo`; T3 adds `key_type` to the `LogFields` pin), **NUT-97 merges `origin/master` containing #95 before it starts T3**. The sprint plan line "before the first S2 branch is cut" is replaced by this rule.
4. **C41 packaging: a separate 1-point enabler, not NUT-97 ACs.** v1.0.14 places the C41 migration and invariant test "in NUT-97". With rule (1) capping NUT-97 at 20 ACs, and because C41 has a different failure mode (A-ARCH-14: if the migrating role does not own the Neon database the preview build fails and Santhosh must act), it ships as its own enabler (migration, `tests/integration/database-timezone.test.ts`, the `tests/config/` session-zone guard). It must be **on `master` before NUT-97's story gate** (so the throttle windows and the invariant still arrive together, as the architect intends) and **before NUT-98 starts T4** (the purge rewrite depends on it). The `restore.sh` / `verify.sh` part does not exist on `master` yet and belongs to STORY-13.03 (S6 backup enabler) DoR. The `ErrorDetails` refactor stays in NUT-97 (it is how AC-1/AC-9 return `retryAfter`). Basis: DoR 3–10 ACs (standards not silent).
5. **C8 is not a G4 dependency.** All five wave stories are on the plan's "not cuttable" list and appear in every C8 option (A, B, C move none of them). The date/scope choice is Santhosh's on Thu 17 Dec and settles S3+ and the release date; it does not change wave 1. C8 stays open with its D-021 rule (re-escalate if past 19 Jan; the re-forecast already projects Tue 16 Feb at the planning value).

**Conditions / remediation**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C63 | product-owner (scrum-master transcribes) | Jira NUT-97 | Reconcile with v1.0.14 and UX 4.7.3 **without adding AC IDs**: AC-1/AC-9/AC-15 `retryAfter` = fixed window per action (`LOGIN` 900, `SIGNUP` 3600), part of the identical answer, asserted per key; AC-15 final copy "Too many sign-up attempts for now. We have not created an account. Please wait a while and try again." (form not locked, button enabled, focus on Create account); Dev Context: delete the library-limiter string and its tests (G-4); `RATE_LIMIT_HMAC_SECRET` required on every `APP_ENV`, ≥ 32, ≠ `BETTER_AUTH_SECRET`, labelled test fallbacks, CI throwaway value; `ErrorDetails` object and the ~6 call sites; `x-forwarded-for` parsing (`isIP`, IPv4-mapped, /64); AC-17 reworded (query builder is correct because sessions are UTC, C41 enabler) | Before NUT-97 moves to In Progress |
| C64 | product-owner → scrum-master → developer | New Jira enabler (EPIC-01 or EPIC-02), sprint 71; `sprint-02-plan.md` | C41 enabler per D-039 (4): 1 point, 3–5 ACs from architecture §5.3 "Database time zone" points 1, 2 and 4; on `master` before NUT-97's story gate and before NUT-98 T4; add the `restore.sh`/`verify.sh` line to STORY-13.03's pending notes | Enabler Ready before NUT-97 T6; merged before NUT-97's story gate |
| C65 | product-owner (scrum-master transcribes) | Jira NUT-98 | AC-5/Dev Context per v1.0.14 point 5: `deleteOutboxOlderThan` via `deleteMany` with `lt: cutoff`; DEF-015 three-zone case becomes "same rows under the enforced default" (recorded contract change, not a weaker test); D-025 (2) exception (d) lapses on merge; C44 guard allow-list becomes `health.ts` + `prisma/seed/preview.ts`; T4 starts only after C64 is on `master` | Before NUT-98 moves to In Progress |
| C66 | solution-architect | `architecture.md` v1.0.14 | Commit v1.0.14 with: the written G-1 confirmation (one indexed account read without hashing; IP attempt before it, account attempt after it, both before any verify; unknown identifier keyed on its normalised form); C41 placement per D-039 (4) (enabler, not NUT-97; restore/verify → STORY-13.03) | Before NUT-97 moves to In Progress (C63 copies from it); G-1 at the latest before NUT-97 T4 |
| C67 | **Santhosh** (orchestrator reminds; agents never set env) | Vercel Preview env; Neon | Before the first fork sync carrying NUT-97 code: `RATE_LIMIT_HMAC_SECRET` present, ≥ 32 characters, **not equal to** `BETTER_AUTH_SECRET` (replace it if unsure; rotation only resets counters). Before the first sync carrying NUT-98 code: `DEV_PAGES_KEY` set. If the C41 migration fails on Neon (A-ARCH-14), run the one statement as the database owner, then the developer runs `prisma migrate resolve --applied`. Each fails closed (the preview build stops), so this is not a security hard stop; C47 re-confirmation per sync is unchanged | Before the first fork sync with each story's code |
| C68 | scrum-master | `sprint-02-plan.md`; Jira | Replace the C54 (a) "before the first S2 branch" line with D-039 (3); Status line (G4 CONDITIONAL GO); G-5 rank note; close duplicates NUT-99..106 and NUT-109/110 (G-6); update the "Status: Draft, PO pending" lines in NUT-114, NUT-115, NUT-107 when transitioning; add the C41 enabler (C64) with capacity 42 points | With the Ready transition of the wave |
| C69 | qa-engineer; product-owner (package) | NUT-115 test report; `docs/08-sprint-reviews/sprint-02-review.md` | D-039 (2): AC-8 recorded "pending human check", never PASS; the iPhone step in the Sprint 2 package; result into the CR record; C62 stays open until AC-8 passes | NUT-115 story gate; Sprint 2 package |

**Transition rule (orchestrator / scrum-master):** the five wave stories may go to Ready for Dev now. C63 and C66 gate only NUT-97 In Progress; C65 gates only NUT-98 In Progress; NUT-114, NUT-115 and NUT-107/108 have no open precondition (lane B may start at once; NUT-114 first). Merge order: PR #95 (C54 (a)) → any S2 story; NUT-114 → any S2 story that adds e2e tests; C41 enabler → NUT-97 story gate and NUT-98 T4; NUT-97 → NUT-98.

**Condition updates**
| # | Status | Evidence |
|---|--------|----------|
| C49 | ✅ **Closed** | Sign-up throttle and AUTH-06 per account and per IP are in the S2 backlog with testable ACs (NUT-97 AC-1..AC-16, EPIC-02 "C49" section), Sprint 2 rank 1, validated READY |
| C62 | Placement met; **Open** | NUT-115 in sprint 71, ACs = Q29-AC-1..10 of UX 4.6; closes when built and AC-8 passes (D-039 (2)) |
| C54 | (a) re-ruled (timing) | D-039 (3): gates merge of S2 PRs, not branch creation; PR #95 open (quality, security green; e2e pending). (b), (c) unchanged |
| C41 | Decision part in v1.0.14 (uncommitted); **Open** | Implementation by the C64 enabler; still blocks STORY-02.03 Ready until v1.0.14 is committed |
| C48 / HS-5 | Unchanged, **Open** | Lifts only on master's ruling after NUT-97 (AC-20) |
| C8 | Unchanged, **Open** | Thu 17 Dec, Santhosh decides; not a G4 dependency (D-039 (5)) |

**Risks registered:** none new. Notes on RISK-008 (S2 preview inputs C67, A-ARCH-14), RISK-014 (NUT-114 first), RISK-021 (lift path now Ready).
**Decisions recorded:** D-039.
**Rationale:** Every mandatory G3 and G4 item passes: the architecture and UX cover the wave, security and accessibility are specified down to the refusal copy, the PO report has no Critical and no open Major after UX 0.9.4 §4.7.3, and all five stories are validated Ready with two ruled exceptions. What is open is alignment of story text with an architecture version still being written, two owner inputs that fail closed, and housekeeping; each has an owner and a precondition tied to the one story it affects, so lane B can start at once and lane A starts as soon as the text is reconciled. A NO-GO would hold back NUT-114, which the CI budget needs first, for no gain.

### Governance ruling — OQ-ARCH-15 corrected residual risk (NUT-118 design review SEC-01) — 2026-12-15

- **Decision:** the corrected residual is **re-accepted for v1.0 behind the Vercel Authentication perimeter only** (D-040). New hard stop **HS-6**. Not a gate decision. The ruling adds conditions to the NUT-97 story gate and to NUT-118 Ready.
- **Decided by:** master (HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none  ·  **Jira:** NUT-1
- **Evidence:** `docs/06-reviews/NUT-118-design/security.md` (5181c46; SEC-01..03 Major, SEC-07/08 Info); `consistency-report.md` §8.4; architecture v1.0.15 §15 row "Distributed lockout" and §16 OQ-ARCH-15 (the architect is correcting both to v1.0.16 in parallel; that text is not yet seen by master); Jira NUT-118 AC-D (read 2026-12-15, still the "5 or more IPs" wording); D-031 (4), D-032, D-039 (1).
- **Why the earlier acceptance is replaced:** the `IP` and `ACCOUNT` limits are equal (5 per 15 min), so one IP locks one known account without the short-circuit ever firing. Until AC-D is on `master`, one IP can lock any number of accounts. "Before public launch" misses the production domain, which Standard Protection leaves public (D-031 (4)).

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C70 | master (ruling); reviewer-security, qa-engineer; product-owner (package) | NUT-97 story gate record; Sprint 2 review package | (a) The C48 lift ruling (NUT-97 AC-20) states that **HS-6 continues** for login and reset request: the perimeter rule does not lift with C48. (b) Reviewer-security's NUT-97 report cites RISK-022 / D-040 for the hammering lockout rather than raising it as a new finding, and QA keeps AC6-07 record-only (8.1 rule 4). (c) The Sprint 2 review package carries an HS-6 line next to the C47 line. No code change: NUT-97 ships as written (D-039 (1)) | NUT-97 story gate (a, b); Sprint 2 package (c) |
| C71 | scrum-master (Jira NUT-118); product-owner (`consistency-report.md` §8.4, DoR check); solution-architect (`architecture.md` §15/§16 v1.0.16) | NUT-118 AC-D; §8.4; §15 row and §16 | **SEC-01 (1)**: the D-040 (1) wording replaces "5 or more IPs" and the "public launch" trigger, which becomes HS-6. **SEC-02**: the testable statement is replaced by case (a) (IP over its limit through *other* identifiers, then 20 attempts against K add 0 `ACCOUNT` rows, 0 `app_user` reads and 0 Argon2id, and K logs in from IP B), case (b) (residual pinned: 5 failures from A against K, then K is refused from B until the window slides) and the parallel case (10 simultaneous attempts from one fresh IP give at most 5 account reads), each for login and for `RESET_REQUEST` (`IP` versus `EMAIL`). **SEC-03**: the `RESET_REQUEST` order and counting rule in AC-D rule 3 (Zod → `IP` row, refuse if over → `EMAIL` row keyed on the trimmed, lower-cased submitted email and never on an account id, refuse if over → only then the `app_user` read and the mail; every request past Zod counts on both keys, and `success` is not used; identical refusal with `retryAfter` 3600). The master part of SEC-01 (2) is met by D-040 and RISK-022. The product-owner verifies at DoR; there is no return to reviewer-security. SEC-04..06 are checked at the 02.04 story gate | Before NUT-118 is marked Ready |
| C72 | reviewer-security + master (re-review); product-owner (SEC-01 (3) decision); scrum-master (cut rule); Santhosh (HS-6 at sync and deployment) | RISK-022; decision log; Sprint 3 plan | (a) **HS-6 re-review** before any deployment running login or reset request is reachable without Vercel Authentication. (b) The product-owner decides whether the SEC-01 (3) pair-key design enters the v1.0 backlog before the Sprint 3 plan is Ready. A capacity effect goes to the C8 path; a date effect goes to Santhosh (D-021). (c) **AC-D is never dropped:** if NUT-118 is cut from S2 (it is first on the cut list), AC-D moves to a 1-point enabler (architecture fallback) in the next sprint plan | (a) before any HS-6 trigger, hard limit **G8** (the HS-4 lift); (b) Sprint 3 plan Ready; (c) at the cut |

**Condition updates**
| # | Status | Evidence |
|---|--------|----------|
| C48 / HS-5 | Unchanged, **Open** | Lifts on master's ruling after the NUT-97 story gate (AC-20). That ruling carries C70 (a) |

**Risks registered:** RISK-022 (new, P2 × I3 = 6 🟢); RISK-021 note (HS-6 continues after the C48 lift).
**Decisions recorded:** D-040.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-19 C54 (a) Sentry tripwire · PR #95 — 2026-12-15

- **Decision:** **CONDITIONAL GO** (attempt 1, after review round 2). Merge after merge steps M1–M5. New conditions C73 and C74. C54 (a) is met on the squash merge.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** six Minor findings (F1–F6) are deferred with a condition, one of them a gap in the very control C54 exists for, and an unrelated flake (#99) surfaced on the PR.
- **Artefacts evaluated:**
  - [PR #95](https://github.com/sankumar76/Nutrelia-App/pull/95) at head `40a131b`, `MERGEABLE`. Code head `ffdad2c`; `git diff --stat ffdad2c 40a131b` = 3 QA docs only (report + DEF-027/028 files). PR files (7): `tests/config/age-gate-redaction.test.ts`, `tests/config/sentry-contract.test.ts`, `tests/support/sentry-contract.ts`, `tests/support/sentry-source.ts`, `docs/07-qa/NUT-19-c54a-test-report.md`, two defect files. No `src/`, `package.json`, lock file, governance, `.claude/**`, `Setup-Update.txt` or `.env*`. Merge base `e3c4df7`; `master` is `ae95a6a` (docs-only ledger merge, no overlap).
  - Round 1: `docs/06-reviews/NUT-19-c54a/{standards,quality,performance,security}.md` at `8af7a04`. Round 2: `*-r2.md` at `ffdad2c` (64d37c6, d47a459, 956b68a, 52e7776); `consolidated.md` (2a0370e). QA report round 2 at `40a131b`. GitHub #99, #101; Jira NUT-116 comment 15232, NUT-150, NUT-151.
  - G5 (orchestrator, `ffdad2c`): `npm run lint` 0, `npx tsc --noEmit` 0, `npm test` 142 files / 3,288 passed.
  - CI 49620068209 on `ffdad2c`: green after one re-run (AC6-10 failed once, #99). **CI 49628966787 on `40a131b`: quality success, security success, e2e (chromium) success (9m34s); run conclusion success, headSha `40a131b7`.**

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Round 1 all four; round 2 all four re-ran: standards AWC (0/0/0/4/5), quality AWC (0/0/0/2/4), performance APPROVE (0/0/0/0/2), security AWC (0/0/0/3/2) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All round 2 count tables: Blocker 0, Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | Round 1 Majors fixed and confirmed by the raisers: SEC-01 (`security-r2.md` "Fixed", T2/T5/T6/T7), QLT-01 (`quality-r2.md`: per-file, per-call T4, P7/P8 fixtures), QLT-02 (T6 accepts only `beforeSend: scrubSentryEvent`, P9 fixture) |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-R2-01 `tests/support/sentry-source.ts:150-170`; QLT-R2-02 `sentry-contract.ts:458-461`; STD-R2-03 `age-gate-redaction.test.ts:90` |
| G6-5 | Reviewed head = merged code | | ✅ | Reviews at `ffdad2c`; after it docs only. STD-R2-08 transient `slice(0, 1)` edit: `git grep "slice(0, 1)" ffdad2c -- tests/support` empty; tree clean at `40a131b` (orchestrator) |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | QA round 2 probe table: P3 green; P5, P7, P8, P9 red on the named rule and file; repo-level P5 run on the real `package.json` red (T2, T8) then reverted; mutation kills (alias regex, first-init-only). Acceptance condition D-033 (1) / C54 (a) met for every shape the §8 contract allows; residual shapes → C73 |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | DEF-027 (Sev-2, NUT-150, #96) and DEF-028 (Sev-4, NUT-151, #97) verified fixed and closed; open defects 0 |
| G7-3 | Regression recorded and green | ✱ | ✅ | G5 3,288 passed; QA tripwire files 160/160 (`--maxWorkers=1`); CI 49628966787 on the exact head (D-024 (7)). Test-only change, no UI: D-022 all-browser run not required before ACCEPT; the `master` push matrix is watched at M4 |
| G7-4 | Exploratory notes | | ✅ | Round 1 charter (30 min) plus round 2 probes; limits stated (source-level only; `scripts/` not scanned → F2) |
| G7-5 | Accessibility (UI) | | n/a | No UI |
| G7-6 | Non-functional | | ✅ | Performance: PRF-01 fixed (walk pruned, 2.7 s → 0.6–1.7 s), PRF-R2-01/02 Info. Security: no new dependency (`typescript` already pinned), no secret, placeholder fixtures |
| X-1 | Previous rulings applied | | ⚠️ | D-033 (1): no `@sentry/*` in `package.json` or the lock file at `40a131b` (`git grep` empty); hard stop extended by C73. D-017 scope: met. D-023 (1): #99 → C74. D-024 (7): QA report cites CI 49620068209 on `ffdad2c`, not a run on `40a131b` (docs-only delta); covered here by the run on the exact head |

**Rulings (D-041)**
1. **F1–F6 deferred to [#101](https://github.com/sankumar76/Nutrelia-App/issues/101) under C73 with a hard stop.** The tripwire enforces the §8 contract for every shape S2 allows. The open gaps (F1 indirect `init` references and wrapper modules; F2 scan scope; F3 a missing must-fail test; F4 environment fallbacks `SENTRY_TRACES_SAMPLE_RATE` / `SENTRY_SPOTLIGHT` / `spotlight`) cannot act while no Sentry SDK is installed. They must be closed before the first `@sentry/*` PR merges, which C54 (c) already blocks. A further fix pass now would cost a full re-review and CI round while D-039 (3) holds every Sprint 2 merge behind #95, for no gain in user protection. #101 is the tracker (labelled `follow-up`; no duplicate `tech-debt` issue, search-before-create).
2. **C54 (a) is met on the squash merge.** C54 (b) and (c) stay open; (c) now also requires C73.
3. **#99 (AC6-10) is a sub-threshold flake under D-023 (1):** one failure on `ffdad2c`, green on re-run and on `40a131b`; this PR has no DB code. It does not block #95. It blocks the next story merge after #95 (C74).
4. **Process:** mutation probes run in a scratch copy, never in a shared worktree (STD-R2-08).
5. **Accepted as-is:** STD-01 (branch prefix, round 1, no rename); STD-R2-05/06, QLT-R2-05, PRF-R2-01/02, SEC-R2-04 (Info). STD-R2-01 (files over 400 lines) is accepted provided #101 adds the one-line justification or splits the module.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI 49628966787 on `40a131b` green in all three jobs (**met at decision time**: conclusion success, e2e 9m34s) and the PR stays `MERGEABLE`. Any new head needs a scope re-check (`git diff ffdad2c <head> -- tests src package.json`).
- **M2:** the orchestrator posts the consolidated PR comment (`PR_REVIEW_STYLE = summary`) and replaces `review:quality-changes-requested`, `review:security-changes-requested`, `gate:g6-changes` with `review:quality-approved`, `review:security-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `test(security): Sentry contract tripwire T1-T8 replaces it.todo, C54 (a) [NUT-19]`; the body names DEF-027 (NUT-150), DEF-028 (NUT-151), #101 and C73.
- **M4:** watch the first `master` push run (all browsers, RISK-018). If it is red after its retry for a reason in this diff, raise a Sev-2 against NUT-19 and fix forward before any other merge. An AC6-10 failure there counts toward #99's D-023 measurement.
- **M5:** C74 applies to the next story merge (D-039 (3) is released by M3). NUT-97 merges `origin/master` before T3 as planned.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C73 | developer (F1–F3, F6); solution-architect (F4, F5); reviewer-security (check) | `tests/support/sentry-*.ts`, `tests/config/sentry-contract.test.ts`; architecture §8 S2/S5/T7 and tests tree; `src/server/config/env-schema.ts`; [#101](https://github.com/sankumar76/Nutrelia-App/issues/101) | F1: `init` binding and `NS.init` only as the direct callee (unwrap parentheses and `!`), any other reference fails T4; must-fail fixtures for alias, `.call`/`.apply`, `(0, init)`, wrapper re-export, `export default init`. F2: skip only `src/generated` and `node_modules`; T3 name check repo-wide. F3: must-fail test for T7 on a root init file and a negative `next.config.ts` case. F4: §8 S5/T7 names `spotlight`; startup env check rejects `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACE_LIFECYCLE`, `SENTRY_SPOTLIGHT`; C54 (b) test sets `SENTRY_TRACES_SAMPLE_RATE=1` and asserts no span item. F5: rule `withSentryConfig` and init location/count; add the two support files to the tree. F6 optional (STD-R2-01 justification or split). The ledger branch carrying architecture v1.0.15+ §8 is on `master` before NUT-116 starts, so the tripwire's failure messages point to the right section | Architect parts (F4, F5): before NUT-116 (STORY-01.08) is Ready. All of F1–F5 on `master`: before any PR adding `@sentry/*` or a Sentry init file merges (extends C54 (c)); hard limit G8 |
| C74 | developer (test-only PR); qa-engineer (measure) | `tests/acceptance/nut-12/ac6-health.test.ts`; [#99](https://github.com/sankumar76/Nutrelia-App/issues/99) | D-023 (1): fix the AC6-10 pool-peak flake so the sampler excludes its own and other test files' sessions while still counting every session the application pool opens (no weakening of `≤ 5`); reviewer-quality confirms; master reads the diff (D-025 (5)) | Blocks the next story merge to `master` after #95 |

**Risks registered:** none new. RISK-018 applies to M4. The Sentry data-exposure path stays covered by C54 (c) + C73 (no new risk: it cannot occur before a `@sentry/*` dependency exists).
**Decisions recorded:** D-041.
**Posted:** Jira NUT-19 comment 15235; PR #95 comment 7747714415; #101 comment 7747715755 (C73 pointer).

**Rationale:**
- All four reviewers approve, all three round 1 Majors are fixed and confirmed by the reviewers who raised them, both QA defects are verified fixed with mutation evidence, and the code head reviewed is the code merged.
- The remaining gaps belong to a dormant control; a hard stop before the first Sentry dependency protects users fully and costs nothing now, while another fix round would hold every Sprint 2 merge.
- The #99 flake is unrelated to this diff; D-023 (1) handles it without blocking this story.

---

## Story gate (lean G6+G7) · NUT-114 e2e sharding per browser (PRF-02) · PR #98 — **GO, auto-pass (lean rule)**

- **Date:** 2026-12-15 · **Recorded by:** orchestrator (lean §3.6 auto-pass) · **Head reviewed:** 193d4bf (code); 6056702 adds QA docs only
- **Verdicts:** standards APPROVE WITH COMMENTS (r2 `standards-r2.md` e475e9c: 0/0/0/1/3, STD-01 Major fixed); quality APPROVE WITH COMMENTS (r1: QLT-01/02 Minor, fixed in 193d4bf); performance APPROVE WITH COMMENTS (r1, PRF-01 Info); security APPROVE (r1); QA **ACCEPT** (round 2, 0 defects).
- **Auto-pass conditions:** every verdict APPROVE/AWC ✅ · 0 open Blocker/Critical/Major ✅ · QA ACCEPT, every AC passed or explicitly post-merge (AC-1 push half, AC-2 Firefox/WebKit, AC-3 ≤12 min, >8 min tripwire) ✅ · regression green: G5 at 193d4bf (tsc 0, lint 0, unit 141 files / 3,159 passed), PR CI 49625922982 green (Chromium 1,226 passed / 11 skipped = baseline) ✅ · no rebuttal pending (STD-06 settled by architect v1.0.17 §9.2; PRF-04 floor wording amended) ✅
- **Merge steps:** (1) C74 (#99 AC6-10 flake fix) on `master` first (D-041 (3)); (2) `git merge origin/master` into the branch, CI green on the new head with a scope re-check (`ci.yml`, tests, README only); (3) squash subject `ci(e2e): shard the e2e job per browser (PRF-02) [NUT-114]` with a clean body (STD-04); (4) QA reads the first green `master` push run for the post-merge ACs.
- **Accepted as-is:** STD-04 handled at squash; STD-05/08/09 Info; PRF-01 imbalance (watch R-3 on first push run).

---

## C74 gate (D-041 (3) / D-025 (5) diff read) · NUT-12 AC6-10 pool-peak flake fix · PR #103 — 2026-12-15

- **Decision:** **CONDITIONAL GO** (attempt 1). The fix meets C74. Before the merge, one small test-only fix pass (P1) for QLT-01..03. The exit criteria E1–E6 below are recorded in advance: when all are met, the orchestrator records the conversion and merges **without calling master again**. C74 closes on the squash merge.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Gate applied:** the one D-041 (3) set for C74: test-only PR (C35 pattern), reviewer-quality confirms, master reads the diff (D-025 (5)), D-023 (1) no weakening. There is no story AC; the C74 text is the acceptance condition.
- **Artefacts evaluated:**
  - [PR #103](https://github.com/sankumar76/Nutrelia-App/pull/103) at head `826e118`, `MERGEABLE`, one commit on `origin/master` `5bcd06d`. `git diff --stat origin/master...826e118`: **one file**, `tests/acceptance/nut-12/ac6-health.test.ts` (+83 / −8). No `src/`, config, `package.json`, lock file, `.github`, docs, `.claude/**`, `Setup-Update.txt` or `.env*`.
  - `docs/06-reviews/NUT-12-c74/quality.md` (91f9640): APPROVE WITH COMMENTS, 0/0/0/3/3, mutations M1 (`POOL_MAX = 6` fails `expected 6 to be ≤ 5`) and M2 (tag lost fails both tests), 5/5 clean runs in an isolated copy.
  - [#99](https://github.com/sankumar76/Nutrelia-App/issues/99) (open; the developer's closing comment repeats the PR's root cause); PR #103 Dev Record (20/20 file runs at `--maxWorkers=2`; full suite 142 files / 3,289 passed; lint 0; tsc 0).
  - **CI 49646145621 on `826e118`** (`gh run view`): headSha `826e118`, conclusion success; quality (runs `npm test`, `ci.yml:76`), security, e2e (chromium) all success.
  - **G5 (orchestrator, `826e118`):** tsc 0, lint 0; `npm test` (`--maxWorkers=2`, coverage) **142 files / 3,289 passed, 1 todo, exit 0** (1,173 s, coverage lines 99.26 %; `.claude/tmp/g5-103-test.log`, final lines read by master).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| C74-1 | Test-only, scope limited to the C74 file | ✱ | ✅ | One file, `tests/acceptance/nut-12/ac6-health.test.ts`; only `helpers.ts` export `urlForDatabase` newly imported (existing, unchanged) |
| C74-2 | `≤ 5` not weakened; load unchanged | ✱ | ✅ | Diff hunks at `:291-315` change only the URL passed to `loadDb`, the sampler URL and the sampler query; `30 × pg_sleep(0.3)`, `toBeGreaterThan(1)`, `toBeLessThanOrEqual(5)` are context lines (unchanged). Quality M1: a real sixth session still fails |
| C74-3 | Sampler excludes its own and other files' sessions | ✱ | ✅ | Sampler connects to `postgres` (`maintenanceUrl`, `:57-59`, used `:296`, `:324`); query filters `datname` + random `application_name` + `backend_type = 'client backend'` (`:67-78`). Per-file databases already isolate other files; the tag and `backend_type` remove the harness client, closing sessions of earlier tests and autovacuum/parallel workers |
| C74-4 | Still counts every session the application pool opens | ✱ | ✅ | `loadDb` stubs **both** `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the tagged URL (`:264-265`); `pg` applies the URL `application_name` to every pool connection (quality QLT-04, `connection-parameters.js:60`); M2 shows a lost tag fails loudly (`expected 0 to be > 1`) |
| C74-5 | reviewer-quality confirms | ✱ | ✅ | `quality.md` verdict AWC, 0 B/C/Ma; "C74 is met" |
| C74-6 | Regression green on the exact head | ✱ | ✅ | CI 49646145621 green on `826e118` (D-024 (7)); G5 local full suite 142 files / 3,289 passed; developer 20/20 file runs; reviewer 5/5 |
| C74-7 | Standards (master diff read) | | ✅ | Raw SQL is the catalogue query already present, through `Prisma.sql` with bound values, no `Unsafe`/`Prisma.raw` (§10 (c), D-018, D-025 (2)); tag from `node:crypto` `randomBytes`; no secrets; no new dependency; `assertLocalDatabase` still guards the harness |
| C74-8 | Performance (master diff read) | | ✅ | Control test adds about 2.2 s (quality: 2.16–2.23 s) to a file that runs in a DB worker; poll bounded at 50 × 100 ms under `testTimeout` 60 s |
| C74-9 | Accurate root-cause record | | ❌ → P1 | QLT-01: the JSDoc at `:51-56`, the PR "Root cause" section and the #99 closing comment say the original sampler's own second session was the sixth row. The original sampler ran one query at a time on a pool that reuses its idle client and excluded that session with `pid <> pg_backend_pid()`; the "3 of 3" evidence is from the developer's intermediate version. The real source of the one original failure is not determined; the fix excludes every plausible non-application source |
| C74-10 | New control test is deterministic | | ⚠️ → P1 | QLT-02: the loop exits on `everyone ≥ 4`, which the other client (2) + harness client + one application session can reach before the second application session is listed. QLT-03: `await running` in `finally` can mask the assertion error and leak two pools. Low likelihood (25 clean local runs + CI), but QLT-02 is the same class of flake C74 exists to remove |
| X-1 | Previous rulings applied | | ✅ | D-023 (1): no assertion weakened. D-017 / D-025 (5): one other-story spec, test-only, hardening, master read the diff. D-024 (7): CI cited on the exact head. D-041 (4): reviewer mutations ran in an isolated `git archive` copy, not in `wt-s2-dev1`. D-033 (1): no `@sentry/*` in the diff |

**Rulings (D-042)**
1. **C74 is substantively met at `826e118`.** The new sampler can only count sessions that carry the application's random tag in the measured database, and every application pool session carries it. `≤ 5` and `> 1` are unchanged and still bite (M1, M2).
2. **QLT-01..03 are fixed now, on this PR, in one pass (P1); not deferred.** QLT-01 corrects the permanent record (code comment, squash body, the #99 closing record) that the next person investigating a flake here will read; D-023 (2) set the precedent of a comment-only fix before merge. QLT-02 is a premature-exit race of the very class C74 removes: if it fires after the merge it re-arms D-023 (1) and blocks another merge. The fix is about ten lines, the reviewer supplied the code, and it costs one CI cycle, not a re-review wave. No `tech-debt` issue is created.
3. **Root-cause wording.** The record must say that the cause of the single original failure (CI 49620068209) was **not determined**; the most likely sources are non-application backends in the test database (a session of an earlier test still closing, or an autovacuum worker), which the new filter excludes; a real sixth pool session still fails (M1). The maintenance database is needed because `adminUrl()` follows the stubbed `DATABASE_URL_UNPOOLED`, which now carries the tag.

**P1 — pre-merge fix pass (developer, on `fix/NUT-12-ac6-10-pool-flake`)**
- **QLT-01:** reword the `maintenanceUrl` JSDoc (`:51-56`) per `quality.md` (no code change); replace the PR body "Root cause" section and add a correcting comment on #99, both per ruling 3.
- **QLT-02:** control loop waits for `ours < 2 || everyone - ours < 2` (cap 50 × 100 ms); keep `expect(ours).toBe(2)`; replace `everyone ≥ 4` with `expect(everyone - ours).toBeGreaterThanOrEqual(2)`.
- **QLT-03:** `finally { await Promise.allSettled([running]); await Promise.allSettled([other.$disconnect(), admin.$disconnect()]); }` (or `await running` as the last statement of `try`), so an assertion error is never replaced and both pools always close.

**Exit criteria (orchestrator records the conversion; call master only if one fails)**
- **E1 Scope:** `git diff 826e118 <new head> --stat` = the same one file. In it, hunks only in the `maintenanceUrl` JSDoc and the control test. The main AC6-10 test (`it("AC6-10 the pool never holds …")` through its closing `});`) and `countSessionsOpenedBy` are byte-identical to `826e118`.
- **E2 Review:** reviewer-quality confirms QLT-01..03 fixed on the delta only (short `quality-r2.md`; can run while CI runs). No new finding above Minor; a new Minor outside comments goes to master.
- **E3 Stability:** the AC6 file 20 times at `--maxWorkers=2` on the new head, 0 failures, cited in the PR (developer; this is also the C74 QA measurement).
- **E4 G5:** orchestrator on the new head: `npx tsc --noEmit` 0, `npm run lint` 0, `npx vitest run tests/acceptance/nut-12` green. The full suite is covered by E5 (the `quality` job runs `npm test`) together with the green G5 at `826e118`.
- **E5 CI:** a run on the exact new head, all three jobs success; PR `MERGEABLE`.
- **E6 Record:** PR body and #99 corrected per ruling 3 before the merge.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** after E1–E6, the orchestrator records "C74 conversion met" under this entry (one line with the new head and CI run) and posts the consolidated PR comment.
- **M2:** squash subject `test(health): AC6-10 sampler counts only the pool's sessions from the maintenance database, C74 [NUT-12]`; the body states the corrected root-cause wording and `Closes #99`.
- **M3:** watch the first `master` push run. An AC6-10 or control-test failure in any run during Sprint 2 reopens #99 and counts toward D-023 (1).
- **M4:** then PR #98 (NUT-114) follows its recorded steps: `git merge origin/master`, green CI on the new head, scope re-check. PR #102 and PR #100 merge `origin/master` before their own gates as usual.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C74 | developer (P1); reviewer-quality (E2); orchestrator (E1, E4, E5, M1) | `tests/acceptance/nut-12/ac6-health.test.ts`; PR #103 body; #99 | P1 + E1–E6 as above | Before the PR #103 merge; closes on the squash merge. Still blocks the next story merge (PR #98) until then |

**Risks registered:** none new. RISK-018 applies to M3.
**Decisions recorded:** D-042.
**Posted:** PR #103 comment 7750697544; Jira NUT-12 comment 15265.

**Rationale:**
- The fix is correct and does not weaken the limit: the reviewer's mutations prove both directions, and my reading of the diff confirms the load and assertions are untouched and every application session is tagged.
- The remaining items are cheap, test-only and inside the same file. Fixing them now costs one CI cycle; deferring them leaves a wrong root cause in the permanent record and a small chance of a new flake that would block another merge under D-023 (1).

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.12 · NUT-149 (C41 enabler: UTC database time zone and session-zone guard) · PR #102 — 2026-12-15

- **Decision:** **CONDITIONAL GO** (attempt 1, after review round 2). Merge after merge steps M1–M5. New conditions C78 and C79. C41 and C64 close on the squash merge.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** STD-08 needs a standards ruling; there are Minors to defer; two planned QA mutation checks were not run (permission denial); one red CI run on a QA head (`80c88b0`) was not in any hand-off.
- **Artefacts evaluated:**
  - [PR #102](https://github.com/sankumar76/Nutrelia-App/pull/102) at head `2353fbe`, `MERGEABLE`. The code head is `e786450`. `git diff --stat e786450 2353fbe`: `tests/acceptance/nut-149/oracle.ts` (+21: nine must-fail and one must-pass fixture for DEF-029; it hardens and weakens nothing, read by master), the QA report and the DEF-029 file. There are 12 PR files: the migration, 2 developer tests, nut-19 AC9-04 and 6 QA files under `tests/acceptance/nut-149/`, plus 2 QA docs. There is no `src/`, `package.json`, lock file, `.github`, governance, `.claude/**`, `Setup-Update.txt` or `.env*` change.
  - Round 1 (`99fd933`): `docs/06-reviews/NUT-149/{standards,quality,performance,security}.md`, `consolidated.md` (fix list 1–6). Round 2 (`e786450`): `standards-r2.md` (AWC 0/0/0/1/2), `quality-r2.md` (AWC 0/0/0/1/2), `security-r2.md` (AWC, new 0/0/0/3/2; SEC-03 still with the architect, #106). Performance was not re-run: round 1 was APPROVE (0/0/0/0/1), and the delta is three test files (lean §3.5).
  - QA: `docs/07-qa/NUT-149-test-report.md` §11 on the PR branch: ACCEPT, 0 open defects, DEF-029 (NUT-152, #104) verified and closed, `tests/acceptance/nut-149` 58/58.
  - G5 (orchestrator, `e786450`): tsc 0, lint 0; unit 3,418 passed, 1 todo, 2 failed. The two failures were 60 s timeouts (nut-12 AC1-11, AC3-04) while QA's 582 s suite shared the machine and the Docker database. Both files rerun alone: 60/60 (orchestrator at `80c88b0`; QA independently).
  - CI (`gh run list --branch feat/NUT-149-db-timezone-utc`, read by master): 49663919219 on `e786450` success; **49673126172 on `80c88b0` failure**: `quality`, 1 of 148 files, `tests/integration/age-gate.test.ts` "AC-5 … a direct auth.api.signUpEmail call without the registration context writes 0 rows", `expected { users: 11, profiles: 11, … } to deeply equal { users: 10, profiles: 10, … }`; e2e skipped. **49674992070 on `2353fbe` (the PR head) success**: quality, security, e2e chromium 1/2 and 2/2. `80c88b0` → `2353fbe` is a 2-line report change, so the same code went red once and green once.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | All four in round 1. Round 2 re-ran for the reviewers who asked for changes or held open items (standards, quality, security), per lean §3.5 |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Every round 2 count table, and performance round 1: Blocker 0, Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | The only Major was QLT-01 = STD-02 = SEC-01 (`--timezone=`). Fixed at `e786450` (`session-zone-guard.test.ts:38-41`). `quality-r2.md` "Fixed" (23/23 must-flag, 18/18 benign probes); `security-r2.md` "Fixed"; DEF-029 verified by QA |
| G6-4 | Findings cite file:line | | ✅ | e.g. STD-08 `database-timezone.test.ts:161-166`; QLT-09 `session-zone-guard.test.ts:36`; SEC-R2-03 `harness.ts:5-7,96-118` |
| G6-5 | Reviewed head = merged code | | ✅ | The review head is `e786450`. After it, only QA's additive fixtures in `oracle.ts` and docs changed (master read the diff; D-025 (5)) |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | AC-1 to AC-5 verdicts in §11 rest on QA's own oracles at the new head: AC2-01/AC2-07 assert `current_database()` independently; AC3-04 writes from one session zone and deletes from another (2/2/4/1). The two planned **mutations of the developer's tests were not run (permission denial)**. They would only measure the sensitivity of the developer's copy. That is shown by the developer's scratch-database probe (1/0/3 rows under UTC / Asia/Kolkata / America/Los_Angeles, PR Dev Record) and the reviewers' probes. Ruling D-043 (3) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | Open defects 0. DEF-029 (Sev-4) is closed |
| G7-3 | Regression recorded and green | ✱ | ✅ | CI 49674992070 is green on the exact head, `2353fbe` (D-024 (7)). G5 has 3,418 passed; its two timeouts were on a loaded, non-representative machine (D-024 (6)), and the files rerun alone are 60/60. The `80c88b0` red is not caused by this diff (D-043 (4)) → C78 |
| G7-4 | Exploratory notes | | ✅ | Round 1 charter; round 2 black-box guard batches (41 must-fail files); limits stated (AC4-12, SQL built at run time) |
| G7-5 | Accessibility (UI) | | n/a | No UI |
| G7-6 | Non-functional | | ✅ | Performance: the migration is O(1); there is no per-connection cost; the guard is ≤ 3 ms on realistic files (QLT-10 is Info, input built to stress it). Security: the A-ARCH-14 non-owner deploy fails closed with no credential leak (SEC-R2-04); no dependency change; Gitleaks, audit and Semgrep are green |
| X-1 | Previous rulings applied | | ⚠️ | D-033 (2): STD-08 is not a repeat (D-043 (1)). D-033 (1): no `@sentry/*` in the diff. D-041 (4): reviewer probes ran in scratch copies. D-024 (7): **partial.** The QA report cites CI only on `e786450`, not its own heads, and no hand-off mentioned the red run 49673126172 (recurring pattern, NUT-16 and NUT-19) |

**Rulings (D-043)**
1. **STD-08 (raw `INSERT` in `insertServerSide`): accepted. It is not a D-033 (2) repeat.** D-033 (2) refused raw SQL for counts, reads and deletes that the Prisma client covers. Here the query builder's `Date` binding is the subject under test, so a fixture written through it cannot detect a wrong session zone. The narrow reading of §10 (c): a test fixture write may use raw SQL only when it must bypass the query builder's value binding that the test examines, through `Prisma.sql` with bound values, an explicit column list, and a comment that states why. The comment at `:156-160` meets this. Santhosh owns the standards file and is asked to add this line with the C44 text (not merge-blocking).
2. **Deferred to [#112](https://github.com/sankumar76/Nutrelia-App/issues/112) (`tech-debt`) under C79:** SEC-R2-01 (`RESET ALL`, `--` comment between words), SEC-R2-02 = QLT-09 (`options=` concatenation, template and URL-encoded forms), QLT-10 (optional). Architect text items: STD-09 = QLT-11 (§5.3 rule 2 "every `set_config(`"), SEC-R2-03 (C44 rule for plain-`pg` SQL in the QA harness), STD-06 (A-ARCH-14 runbook). AC-4 is met (PO 8.6 (2)). Each gap needs deliberate code that review still reads. A new head now would cost a full re-review and CI round while NUT-149 holds the NUT-97 gate and NUT-98 T4. SEC-03 stays on #106; the developer part of #112 goes with it.
3. **The not-run mutation checks are accepted on equivalent evidence.** They are not re-run by anyone in another form (no permission laundering, NUT-16 rule). The ACs rest on QA's independent oracles. The sensitivity of the developer's copy is shown by the developer's probe and the reviewers' probes.
4. **The red run 49673126172 is a sub-threshold flake under D-023 (1), not caused by this diff → C78.** `80c88b0` changed only the nut-149 oracle (test data in a scratch copy, per-file throwaway databases). The same code is green on `2353fbe`. Master's reading of the likely cause (to be confirmed by the developer, not recorded as fact; D-042 (3)): the preceding AC-6 test, "ACCESS EXCLUSIVE lock held by another connection" (`age-gate.test.ts:227-268`), races an adult `registerUser` against a 3 s timer, releases the lock in `finally`, and never awaits the losing promise. That registration then commits one user, profile, account and session while the next test (AC-5) is counting. Extra CPU load from the new nut-149 suite makes the window more likely; it does not create it. It is test-only. The fix awaits or settles the raced registration before the next test, and must not weaken the AC-5 equality or the AC-6 sensitivity check.
5. **C41 and C64 close on the squash merge.** C41: the server-side `ALTER DATABASE … SET timezone` migration, `SHOW TIME ZONE` through `getDb()` (AC-2), the guard (AC-4), and the D-025 `DELETE` ruling (architecture v1.0.14 §5.3 point 5). C64: the 1-point enabler as specified; the `restore.sh`/`verify.sh` part is in `pending-story-notes.md` under STORY-13.03.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI 49674992070 on `2353fbe` is green in all jobs (**met at decision time**) and the PR is `MERGEABLE`. Any new head needs a scope re-check (`git diff 2353fbe <head> -- src prisma tests package.json .github`) and green CI on that head.
- **M2:** the orchestrator posts the consolidated PR comment and replaces `review:quality-changes-requested` and `gate:g6-changes` with `review:quality-approved`, `gate:g6-pass` and `gate:g7-pass`.
- **M3:** squash subject `feat(db): database time zone UTC and session-zone guard, C41 [NUT-149]`. The body names DEF-029 (NUT-152), #112, #106, C41/C64 closed and C78.
- **M4:** watch the first `master` push run (all browsers, RISK-018). If it is red because of this diff, raise a Sev-2 against NUT-149 and fix forward before any other merge. An age-gate AC-5 failure there counts toward C78 (D-023 (1)).
- **M5:** C78 blocks the next story merge after #102 (C74 pattern). Then NUT-97 and NUT-98 T4 follow their recorded steps (`git merge origin/master`, CI green on the new head).

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C78 | qa-engineer (raise the defect: Jira Bug + GitHub `bug`, linked to NUT-19 and NUT-149); developer (test-only PR); reviewer-quality (confirm) | `tests/integration/age-gate.test.ts` (AC-6 lock test, `:227-268`) | Confirm or correct the D-043 (4) cause. Make the raced adult registration settle before the AC-6 test ends (for example, keep its promise and `await Promise.allSettled([...])` after `release()`), so no write from one test lands in the next. Do not weaken the AC-5 `toEqual(before)` or the AC-6 `"timed out"` sensitivity check. Evidence: the file run 20 times at `--maxWorkers=2`, 0 failures; green CI on the exact head; master reads the diff (D-025 (5)). Exit criteria as in the C74 gate (E1 one file, test-only; E2 reviewer-quality; E3 20/20; E5 CI). When they are met, the orchestrator records the conversion without calling master | Blocks the next story merge to `master` after #102 |
| C79 | developer (SEC-R2-01, SEC-R2-02/QLT-09, QLT-10 optional; with #106); solution-architect (STD-09/QLT-11, SEC-R2-03, STD-06); reviewer-security (confirm) | `tests/config/session-zone-guard.test.ts`, `tests/acceptance/nut-149/oracle.ts`; architecture §5.3 rule 2, C44 rule; [#112](https://github.com/sankumar76/Nutrelia-App/issues/112) | As in #112. No fixture removed and no pattern narrowed | Sprint 2 close (before the Sprint 2 CR package); not merge-blocking |

**Risks registered:** none new. RISK-018 applies to M4. RISK-016 note: the shared machine produced the G5 timeouts again.
**Decisions recorded:** D-043.
**Posted:** Jira NUT-149 comment 15328; PR #102 comment 7754714381; tech-debt [#112](https://github.com/sankumar76/Nutrelia-App/issues/112).

**Rationale:**
- Every mandatory item passes. All reviewers approve; the one Major is fixed and confirmed by all three reviewers who raised it; QA accepts with independent oracles on the exact head; CI is green on the head that merges.
- The deferred items are defence-in-depth gaps in a static guard against deliberate code, and #112 tracks them with an owner and a date. Holding the C41 enabler would hold the NUT-97 gate and NUT-98.
- The one red run is in another story's test, is not caused by this diff, and has a plausible test-isolation cause. D-023 (1) treats it as it treated #99: it blocks the next merge, not this one.

---

## Governance record (no gate) — conditions register additions and the C73 closure rule — 2026-12-15

- **Recorded by:** master, as the product-owner (consistency-report 8.7.4, 8.8, 8.11.1) and the product-manager (PRD v0.10 §12.1) asked. **Decisions:** D-044, D-045. These are not gate decisions. The orchestrator transcribes the rows into the `project-state.md` register (this record does not edit it).

| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C75 | product-owner → scrum-master | The first story with a diary-writing action | An AC that the action calls `requireVerifiedUser`, plus the end-to-end `EMAIL_UNVERIFIED` test (8.7.3) | That story's Ready (DoR) |
| C76 | product-manager (N, privacy-page line) → product-owner (story) | PRD; EPIC-02 data-rights wave | Decide N for deleting never-verified accounts with their profile rows; then write the story (no Jira story before N) | N by Sprint 3 planning; hard limit G8 (NFR-14 fact list) |
| C77 | product-owner with product-manager | NUT-171 or a Settings item | Decide the home of "Change my email" for an unverified account (ux-spec 4.9.1 gap) | C8 checkpoint, Thu 17 Dec |
| C80 | Santhosh (product-manager / orchestrator ask); product-owner (fallback) | NUT-115 AC-8, AC-11, AC-12; ux-spec 4.6.1 | Confirm or decline A-PO-115 (landscape touch 16 px and the 8.10 padding rule). If he declines, apply the D-044 (4) fallback | Sprint 2 CR at the latest |
| C81 | Santhosh | Privacy page, consent notice, health disclaimer; `CONSENT_VERSION` | PRD 12.1 (b) 3: written approval of the wording, draft notices removed, `CONSENT_VERSION` bumped | Before any public launch. **At G8:** met, or the release is confirmed invite-only |

**C73 update (D-045 (1)):** closes when #110 is squash-merged with F2 conforming (QLT-01 Major fixed) **and** architecture ≥ v1.0.17 is on `master` (docs-only PR `docs/NUT-1-design-sync`, D-045 (2)). At closure, the F4 implementation (NUT-116 AC-6), SEC-03, SEC-04, the F5 tests-tree line, and SEC-01/QLT-02 if they are not fixed in #110, transfer to C54 (c) under its existing hard stop.

**Posted:** Jira NUT-1 comment 15329; PR #110 comment 7754721826 (QLT-01 severity).

---

## NUT-210 (DEF-034, C78) story gate: GO, auto-pass (lean rule)

- **Date:** 2026-12-15 · **Decided by:** orchestrator (lean-delivery §3.6 auto-pass) · **PR:** #115 · **Head:** `811bf46` (code `dd3e65f`; QA docs on top)
- **G5 (orchestrator, `dd3e65f`):** tsc 0, lint 0, age-gate file 3 runs × 20 passed. Developer: 20/20 loop runs, full unit suite 148 files / 3,420 passed.
- **Reviews (`docs/06-reviews/NUT-210/`):** standards AWC (3 Minor), quality AWC (2 Minor), performance AWC (1 Minor), security AWC (1 Minor). Zero Blocker/Critical/Major.
- **QA:** ACCEPT, 0 open defects. Mutation probe in a scratch copy (fix removed → fails deterministically, `expected 10 to be 11`); 10/10 runs on the head; CI on QA's own head 811bf46: run 49699954969 green (4 jobs).
- **Rebuttals pending:** none.
- **Minors:** QLT-01 = PRF-01 (drain skipped if the lock transaction itself rejects; only on an already failing run), QLT-02 = SEC-01 (compare all counts), STD-01..03 → tech-debt issue #116. The consolidated fix list (ed6b667) is superseded by #116, because every reviewer marked these optional and a fix pass would hold PR #110 behind C78 while both developer slots are busy.
- **Conditions:** C78 is met on merge (D-043: 20 clean runs plus green CI; reviewer-quality confirmed the race is removed).

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-19 C73 Sentry tripwire hardening · PR #110 — 2026-12-16

- **Decision:** **CONDITIONAL GO** (attempt 1, after review round 2). Merge after merge steps M1–M5. **C73 closes on the squash merge.** New condition C82; C54 (c) amended. Tech debt [#119](https://github.com/sankumar76/Nutrelia-App/issues/119).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** Minor findings are deferred to a hard stop, and architecture v1.0.21 (§8 T4) is ahead of the code.
- **Orchestrator proposal (Jira NUT-19 comment 15361): accepted with two amendments** (D-046): (a) STD-C73-13..16 do **not** go to C54 (c); STD-C73-13 goes to C82, the rest to #119; (b) "before NUT-116 T6" is made exact (C82 due column).
- **Artefacts evaluated:**
  - [PR #110](https://github.com/sankumar76/Nutrelia-App/pull/110) at head `8ca1193`. Code head reviewed `e274c0a`; `git diff --stat e274c0a 8ca1193 -- src tests/support tests/config package.json package-lock.json .github` is empty. `52de70b` = merge of `master` `98a79b4` (no tripwire file). `8ca1193` adds QA files only: `tests/acceptance/nut-19/c73-{boot,keys,round2}.test.ts`, the report and the DEF-033 file. `git diff --name-only origin/master 8ca1193`: 25 files under `tests/` (acceptance 9, config 6, support 10) plus 2 under `docs/07-qa/`; no `src/`, manifest, lock, workflow, governance, `.claude/**`, `.env*` or `Setup-Update.txt`. `origin/master` is still `98a79b4`, so the PR holds all of `master`.
  - Round 1: `docs/06-reviews/NUT-19-c73/{standards,quality,performance,security}.md` and `consolidated.md` (08cb6c9). Round 2: `standards-r2.md` (9fc05a8), `performance-r2.md` (5db68d9), `security-r2.md` (0e865df), `quality-r2.md` (61cdb36).
  - QA: `docs/07-qa/NUT-19-c73-test-report.md` (Round 2 section, on the PR branch); Jira NUT-19 hand-off 15356.
  - Architecture §8 T4/T5 v1.0.20 and v1.0.21, §16 v1.0.20–v1.0.22 (ledger branch; `master` has v1.0.19).
  - **CI 49710150398 on `8ca1193` (checked by master with `gh run view`): conclusion success, headSha `8ca11939`; jobs `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all success.**

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | Round 1 all four; round 2 all four: standards AWC (0/0/0, Minor 2, Info 2), performance AWC (0/0/0/0, Info 2), security AWC (0/0/0, Minor 2, Info 3), quality AWC (0/0/0, Minor 3, Info 4) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Every round 2 count table: Blocker 0, Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | QLT-01 = SEC-02 = DEF-033 (Major per master, 44e26d0) fixed in `e274c0a`: `TEST_FILE` removed (`sentry-snapshot.ts:39-45`); confirmed by the raiser (`quality-r2.md` probe R1), by security (`security-r2.md` round 1 table) and by QA (Round 2 §1, 7 path cases) |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-R2-01 `tests/support/sentry-boot.ts:66-76`; QLT-R2-01 `sentry-boot.ts:31-58`; STD-C73-13 `tests/config/sentry-contract-init.test.ts` (465 lines); PRF-03 `sentry-contract-core.ts:55` |
| G6-5 | Reviewed code = merged code | | ✅ | Reviews at `e274c0a` (head `52de70b`); nothing under `src`, `tests/support` or `tests/config` changed after it (diff above). The QA files that quality and security saw untracked are the ones committed in `8ca1193` |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | Fix-list items 1–6 and v1.0.20 SEC-03/SEC-04: QA Round 2 §1 and §3 (174 new black-box tests: c73-boot 42, c73-keys 50, c73-round2 82); mutation 26/26 killed (§4); quality AC conformance table all Pass (QLT-R2-01/02 noted); round 1 F1–F3, F5, F6 unchanged and green (508 tests) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | DEF-033 (Sev-4, NUT-198, #111) fixed and closed; QA §7: 0 open defects of any severity |
| G7-3 | Regression recorded and green | ✱ | ✅ | Full unit suite 160 files / 4,366 passed, 0 failed, 1 pre-existing todo (`--maxWorkers=1`, via lock); tsc 0; lint 0; 688/688 c73 tests; CI 49710150398 green on the exact head (D-024 (7): cited in QA's Jira hand-off 15356; the report's "see the final-head line below" points at a line that is missing, see N1). Test-only, no UI: the D-022 all-browser run is not required before ACCEPT; the push matrix is watched at M4 |
| G7-4 | Exploratory notes | | ✅ | QA Round 2 §6 (Q-probes, including the three v1.0.21 gaps Q5a–c, Q7); reviewers' probes (security 30 cases, quality R1–R4) |
| G7-5 | Accessibility (UI) | | n/a | No UI |
| G7-6 | Non-functional | | ✅ | Performance: PRF-01 fixed; PRF-03 (backslash parse, co-located tests scanned) is a correctness trade-off, `quality` job 3m06s = 21 % of its timeout (Green). Security: no dependency change, no secret (grep of added lines), placeholder fixtures only |
| X-1 | Previous rulings applied | | ✅ | D-033 (1): `git grep "@sentry" 8ca1193 -- package.json package-lock.json` is empty. D-045 (1) closure rule: F2 conforms (QLT-01 fixed) and architecture ≥ v1.0.17 is on `master` (v1.0.19, b8bc212). D-041 (4): all mutation probes in scratch copies. D-017 scope: met |
| X-2 | Contract and code agree | | ⚠️ | Architecture v1.0.21 §8 T4 is ahead of the code: early-return guard refused (QLT-R2-01, fails closed); `getEnv()` matched by name and position (QLT-R2-02 = SEC-R2-01); `src/instrumentation-node.ts` accepted as a boot module without its checks (SEC-R2-02); QA's four `c73-boot` node-module tests encode v1.0.20 (T-2). v1.0.21 itself allows these to land in C54 (c). All are dormant: the tripwire activates only with a Sentry trace, and C54 (c) blocks any `@sentry/*` merge → C82 |

**Rulings (D-046)**
1. **C73 is met and closes on the squash merge of #110.** F1–F3 and F6 are in the merged code; F2 conforms to v1.0.20; F4 and F5 are decided in architecture v1.0.17/v1.0.20; architecture ≥ v1.0.17 is on `master`. SEC-01, SEC-03 (for `src/instrumentation.ts`), SEC-04 and QLT-02 are fixed, so none of them transfers.
2. **The v1.0.21 rules become C82, one test-only PR, and C54 (c) now requires C82.** Scope: QLT-R2-01 (guard shapes, including the required pass case = the real `src/instrumentation.ts` plus the import), QLT-R2-02 = SEC-R2-01 (the `getEnv()` statement rule, `@/server/config/env` binding, catch that cannot fall through), SEC-R2-02 (`src/instrumentation-node.ts` is a non-boot module, fail closed, until the PR that creates it adds its checks), the must-fail list in architecture §16 v1.0.21, QA's T-2 update of the four `c73-boot` node-module tests (they become stricter, so no master call is needed if they only flip from accepted to must-fail), and STD-C73-13 (the new boot cases go in `tests/config/sentry-contract-boot.test.ts`, bringing `sentry-contract-init.test.ts` under 400 lines). Review: quality and security delta, plus QA, at the C82 gate. The orchestrator may auto-pass that gate under the lean rule.
3. **STD-C73-14, 15, 16 and the round 1 remainders (02, 03, 05, 07–10) do not go to C54 (c).** They are naming, duplication and doc-line findings with no effect on what the tripwire detects. If they were tied to a security hard stop, a rename could hold the Sentry install. They are deferred to [#119](https://github.com/sankumar76/Nutrelia-App/issues/119) (`tech-debt`) and are not merge-blocking. They are picked up the next time these files change.
4. **Architecture v1.0.20–v1.0.22 on `master` is part of C82's entry.** After #110 merges, the tripwire on `master` enforces v1.0.20 rules that `master` §8 (v1.0.19) does not describe (security-r2 closure item 3). The docs-only sync PR (D-045 (2) pattern: `docs/04-architecture/**` only) merges before the C82 PR merges.
5. **Accepted as-is (Info):** SEC-R2-03 and QLT-R2-04 (tighter stray-name pattern: only deliberate string manipulation passes, the same class as `"@sen" + "try/"`); SEC-R2-04 (resolved by the v1.0.21 wording, no code change); SEC-R2-05, QLT-R2-06 (good practice); PRF-02, PRF-03 (no action unless `quality` reaches Warn); QLT-03 (`typeof Sentry.init`, type position only). QLT-R2-03 (garbled PR body) is **fixed**: master read the PR body, and the SEC-01 row of "Dev Record, round 2" is whole with one Dev Record pair. QLT-R2-05 is carried by name in C82.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI 49710150398 on `8ca1193` is green in all four jobs (**met at decision time**) and the PR stays mergeable. Any new head needs a scope re-check (`git diff e274c0a <head> -- src tests/support tests/config package.json package-lock.json .github` empty) and green CI on that head.
- **M2:** the orchestrator posts the consolidated PR comment (`PR_REVIEW_STYLE = summary`) and sets `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `test(security): harden the Sentry contract tripwire, C73 [NUT-19]`. The body names C73 (closed), DEF-033 (NUT-198, #111), C82, #101 and #119.
- **M4:** watch the first `master` push run (all browsers, RISK-018). If it is red after its retry for a reason in this diff, raise a Sev-2 against NUT-19 and fix forward before any other merge.
- **M5:** after the merge, the orchestrator updates C73 to Closed in the register (with the squash SHA) and comments the C82 scope on [#101](https://github.com/sankumar76/Nutrelia-App/issues/101). #101 stays open as the C82 tracker and closes when C82 merges.

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C82 | developer (test-only PR); qa-engineer (T-2, verification); solution-architect (docs sync content); reviewer-quality + reviewer-security (delta) | `tests/support/sentry-boot.ts`, `sentry-contract-core.ts`; `tests/config/sentry-contract-boot.test.ts` (new), `sentry-contract-init.test.ts`; `tests/acceptance/nut-19/c73-boot.test.ts`; #101 | Architecture §8 T4 v1.0.21 in full: guard shapes (QLT-R2-01) with the real `src/instrumentation.ts` + import as a pass case; `getEnv()` statement rule, binding and non-fall-through catch (QLT-R2-02 = SEC-R2-01) with must-fail R3d–R3g, `if (false)`, comma guard, `!== "edge"`, guard without `return`; `src/instrumentation-node.ts` a non-boot module until its own PR adds its checks (SEC-R2-02, QLT-R2-05); QA T-2 flip of the four node-module tests; STD-C73-13 split. Entry: architecture ≥ v1.0.21 on `master` (D-046 (4)) | Merged to `master` **before NUT-116 starts T6**, and in every case before any PR merges that adds `@sentry/*`, creates `src/sentry.server.config.ts` or `src/instrumentation-node.ts`, or imports the init file (C54 (c) hard stop); hard limit G8 |
| N1 | qa-engineer | `docs/07-qa/NUT-19-c73-test-report.md` | Add the missing "final head" line (CI 49710150398 on `8ca1193`, 4 jobs green). Not merge-blocking: the run is cited in Jira 15356 and verified here | Next time QA touches the C73 reports (the C82 report at the latest) |

**Risks registered:** none new. The Sentry data-exposure path is still covered by the C54 (c) hard stop, which now also requires C82. RISK-018 applies to M4.
**Decisions recorded:** D-046.
**Posted:** Jira NUT-19 comment 15366; PR #110 comment 7761996145; tech-debt #119 created.

**Rationale:**
- All four reviewers approve. The one Major is fixed and confirmed by the reviewer who raised it, by security and by QA. The defect is verified closed, with mutation evidence. The code reviewed is the code to be merged, and CI is green on the exact head.
- The architecture explicitly lets the v1.0.21 tightenings land under C54 (c). They are dormant, and the guard-shape gap fails closed. Building them in a separate test-only PR now saves a full re-review round on #110 and costs no user protection, because no Sentry code can merge before them.
- Standards findings about taste are kept out of the security hard stop, so the hard stop blocks only what protects users' data (proportionality principle).

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-211 C82 Sentry tripwire v1.0.21 rules (test-only) · PR #120 — 2026-12-16

- **Decision:** **CONDITIONAL GO** (attempt 1, review round 1). Merge as-is after merge steps M1–M5; **no round 2**. **C82 closes on the squash merge.** New condition **C83** (items 1–3) joins the C54 (c) hard stop. Items 4–6 go to tech-debt [#119](https://github.com/sankumar76/Nutrelia-App/issues/119).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003)  ·  **Human override:** none
- **Why master and not auto-pass (lean §3.6):** Minor findings that change what a security control detects are deferred, and the mutation evidence is a substitute for a denied run.
- **Brief:** Jira NUT-211 comment 15405 (orchestrator → master).
- **Artefacts evaluated:**
  - [PR #120](https://github.com/sankumar76/Nutrelia-App/pull/120) at head `247cee5`. The reviewed code head is `dbb2166`. `git diff --stat dbb2166 247cee5` touches only `tests/acceptance/nut-211/**` (4 new QA files) and `docs/07-qa/` (the NUT-211 report and the N1 line in the NUT-19 C73 report). `git diff --name-only origin/master...247cee5` gives 12 developer files plus those 6, all under `tests/` or `docs/07-qa/`. Nothing under `src/`, no manifest, lockfile or workflow change. `origin/master` = `3def068` = the PR base; `mergeStateStatus` CLEAN.
  - Reviews in `docs/06-reviews/NUT-211/`: `standards.md` (7988f64), `quality.md` (f18d4a2), `performance.md` (84a09dd), `security.md` (ac9e96e), `consolidated.md` (1f9ff59).
  - QA: `docs/07-qa/NUT-211-test-report.md` (PR branch, `247cee5`); Jira NUT-211 hand-off 15403.
  - Contract: architecture §8 T4 and §16 v1.0.21, on `master` since #118 (`7f7e1de`). This meets the C82 entry rule (D-046 (4)).
  - **CI 49755452959 on `247cee5` (checked by master with `gh run view` and `gh pr view`): event pull_request, conclusion success, headSha `247cee58`; jobs `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all SUCCESS.**
  - D-033 (1): `git grep "@sentry" 247cee5 -- package.json package-lock.json` finds nothing. `src/` at `247cee5` has no `sentry.server.config.ts` and no `instrumentation-node.ts`.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | standards AWC (0/0/0, Minor 3, Info 4); quality AWC (0/0/0, Minor 3, Info 4); performance APPROVE (0/0/0/0, Info 1); security AWC (0/0/0, Minor 2, Info 3) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All four count tables show Blocker 0 and Critical 0 |
| G6-3 | Majors fixed or explicitly accepted | | ✅ | No Major findings. Prior QLT-R2-01, QLT-R2-02 = SEC-R2-01 and SEC-R2-02 are marked Resolved/Fixed by the reviewers who raised them (`quality.md` "Prior findings"; `security.md` "Prior findings") |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-01 `tests/support/sentry-boot-env.ts:173-197`; QLT-02 `sentry-boot-guard.ts:24-32`; QLT-03 `sentry-contract-env.test.ts:250-254`; STD-C82-01 `sentry-boot-env.ts:52,124,173` |
| G6-5 | Reviewed code = merged code | | ✅ | All four reviewed `dbb2166`. After it, only QA test files and reports were added (diff above). No detector, fixture or config file changed |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | QA matrix AC-1..AC-10 all Pass. 208 black-box tests written from the ACs and §8 T4, not from the developer's fixtures. The real `src/instrumentation.ts` plus the import passes; 7 single-fault mutants of it are killed. Quality's AC table: all Met |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | QA: 0 defects of any severity |
| G7-3 | Regression recorded and green | ✱ | ✅ | `tests/config` + `tests/acceptance`, one worker: 2,949 passed, 1 pre-existing todo, 0 failed. Full unit suite in CI: 4,669 passed (run 49753914066 on `0310bc4`, the same tests as `247cee5`). CI 49755452959 is green on the exact head. Test count rose from 4,365 to 4,461 (developer) and to 4,669 (QA); nothing was deleted (AC-8, AC-9). Test-only, no UI, so the D-022 all-browser run is not required; M4 watches the push matrix |
| G7-4 | Exploratory notes | | ✅ | QA charter (40 min): 3 observations, among them the shadowed `process` (= item 2). Probes: security 26 cases in a scratch copy, quality R3a–R3g plus a failure-reason audit of 68 cases |
| G7-5 | Accessibility (UI) | | n/a | No UI |
| G7-6 | Non-functional | | ✅ | Performance: the recognisers run 0 times on the real repository today; `quality` job 226 s (25 % of its timeout, Green); `npm test` 118 s, inside the 106–134 s band. Security: no dependency change; a grep of the added lines finds no secrets (gitleaks and trufflehog are not installed: tooling gap, as before); placeholder fixtures only |
| X-1 | C82 scope (D-046 (2)) met | | ✅ | Guard shapes with the real-file pass case (AC-1..3); `getEnv()` statement, binding and catch rules with the must-fail cases R3d–R3g, `if (false)`, comma guard, `!== "edge"` and guard without `return` (AC-4..6); `instrumentation-node.ts` treated as non-boot (AC-7); QA T-2 flips, all stricter (AC-8; QA and quality agree); STD-C73-13 split, largest file 319 lines (AC-9; standards: Fixed). Security reviewer: "C82 security part: met" |
| X-2 | Detector mutation evidence | | ⚠️ | No scratch-copy mutants of `tests/support/sentry-boot*.ts` were run: the developer's copy was denied and nobody worked around the denial (correct). Equivalent evidence accepted, see ruling 3. The residual gap is QLT-03, which goes to C83 |
| X-3 | Contract and code agree | | ⚠️ | Two deliberate-only bypass shapes outside the v1.0.21 must-fail list: SEC-01 = QLT-01 (`let`/`var` destructured `getEnv` can be reassigned) and SEC-02 = QLT-02 (a binding named `process` defeats the guard and the `process.exit` check). §8 T4 does not yet say how `process` must be bound, so the spec has a gap too. Both are dormant, because the tripwire only activates with a Sentry trace, and C54 (c) blocks every such trace → C83 |

**Rulings (D-047)**
1. **No round 2: merge as-is. Items 1–3 become C83, and C54 (c) now requires C83. Items 4–6 go to #119.**
   - Items 1 (SEC-01 = QLT-01) and 2 (SEC-02 = QLT-02) change what the control detects. Under D-046 (6) they therefore belong to the security hard stop.
   - Item 3 (QLT-03) belongs with them: it is the one case that does not test the rule it is named for, and its fix (a reason pattern on every must-fail case) is what turns the mutation argument into measured evidence (ruling 3).
   - Items 4–6 (STD-C82-01..03) are complexity comments, one wrong comment and duplicated assertion helpers. None of them changes what the tripwire detects, so they go to tech-debt #119 under the D-046 (3) rule. They are not merge-blocking.
   - *Why not a round 2 now:* item 2 needs a new §8 T4 rule first. Under D-046 (4) that rule must reach `master` before the tripwire enforces it, otherwise the failure message points to text that `master` lacks. A round 2 would therefore wait on architect → docs sync → developer → three re-reviews → QA. Merging now puts the complete v1.0.21 rules on `master` at once. The user-protection position is the same either way, because no Sentry code can merge before C83.
   - The NUT-116 critical path does not change: T1–T5 may proceed, and T6 waits for C83 just as it waited for C82.
2. **C82 closes on the squash merge of #120.** Its D-046 (2) scope is met in full (X-1). Its entry rule is met (architecture v1.0.21 on `master` via `7f7e1de`). Items 1–3 are outside the v1.0.21 must-fail list that defines C82, and both raising reviewers say they may close after this PR.
3. **Equivalent mutation evidence is accepted for this gate.** The evidence:
   - the developer's red-before-green runs (33 of 241 and 57 of 60 red on the old detector);
   - QA's 7 single-fault mutants of the real `src/instrumentation.ts`, all killed;
   - quality's failure-reason audit: 67 of 68 must-fail cases trip only their own rule's message, so each would go green if that rule were removed;
   - security's 26 probes in a scratch copy under `.claude/tmp/`, which is permitted (D-041 (4)).

   Together they show that each rule has at least one case that depends on it alone. The single exception is QLT-03, which goes to C83. Missing detector mutants is not a mandatory-item failure: G7-1 asks for AC verification, and that is complete. **The denial is not to be worked around.** If a scratch run is wanted later, it is a permission request to Santhosh. C83 makes it unnecessary: once every must-fail case asserts its reason, removing a rule turns its cases red by construction.
4. **RISK-014: re-scored now.**
   - Verified today: `gh repo view` reports `visibility: PUBLIC`, `isPrivate: false`. Standard GitHub-hosted runners are free for public repositories, so the 2,000-minute cap does not bind. Architecture §15 has recorded this since 2026-12-04 and left the decision to master; this ruling makes it.
   - P goes from 3 to 1, so the score goes from 9 🟡 to 3 🟢. The register's per-run figure is updated to about 16 billed-equivalent minutes per PR run (PRF-03 estimate).
   - New triggers: the repository becomes private, or GitHub changes its public-repository runner terms. If it goes private, P returns to 4 at once: 100+ runs × ~16 min already exceeds the 1,000-minute trigger, and Santhosh must choose paid minutes or Pro before the switch.
   - Today's binding CI limit is job wall time. RISK-019 and PRF-02 / §9.2 already track that, not RISK-014.
   - **Owner of the residual check: orchestrator**, by asking Santhosh once to open Settings → Billing → Actions usage. The billing API is not readable with this token (`gh api users/…/settings/billing/actions`: needs the `user` scope; not requested). This is not merge-blocking.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI 49755452959 on `247cee5` is green in all four jobs and the PR is MERGEABLE/CLEAN (**met at decision time**). If the head changes, re-check the scope first: `git diff dbb2166 <head> -- src tests/support tests/config package.json package-lock.json .github` must be empty, and CI must be green on that head.
- **M2:** the orchestrator posts the consolidated PR comment (`PR_REVIEW_STYLE = summary`) and sets `review:{standards,quality,performance,security}-approved`, `gate:g6-pass` and `gate:g7-pass`.
- **M3:** squash title `test(security): Sentry tripwire v1.0.21 boot-order rules, C82 [NUT-211]`. The body names C82 (closed), C83, #101 and #119.
- **M4:** watch the first `master` push run (all browsers, RISK-018). If it is red after its retry for a reason in this diff, raise a Sev-2 against NUT-211 and fix forward before any other merge.
- **M5:** set C82 to Closed in the register, with the squash SHA. **#101 stays open as the C83 tracker** (its title already covers the remaining gaps); comment the C83 scope on it. Add items 4–6 to #119 (master posted both comments with this decision).

**Conditions**
| # | Owner agent | Artefact | Required change | Due gate |
|---|-------------|----------|-----------------|----------|
| C83 | solution-architect (§8 T4 text + docs sync); developer (test-only PR); qa-engineer (verify); reviewer-quality + reviewer-security (delta) | `docs/04-architecture/architecture.md` §8 T4 and §16; `tests/support/sentry-boot-env.ts`, `sentry-boot-guard.ts`, `sentry-assertions.ts`; `tests/config/sentry-contract-env.test.ts`, `-guard.test.ts`; #101 | (1) SEC-01 = QLT-01: the destructured `getEnv` binding must be a plain `const` (`(flags & BlockScoped) === Const`). Must-fail cases: `let` with reassignment, `var`, and a destructuring assignment. (2) SEC-02 = QLT-02: the boot module fails T4 if it declares any binding named `process`. Must-fail cases: a module-level and a function-level `process` (no-op exit, and always-true guard). The architect first adds the rule to §8 T4 ("Runtime guard shapes" and "The `getEnv()` check") as v1.0.23 or later and syncs it to `master` docs-only before the C83 PR merges (D-046 (4) pattern). Optionally the architect also states "`const` destructuring" for (1). (3) QLT-03: fix the "R3e local arrow" case so it fails on UNBOUND, and add an optional reason pattern to `Case` / `expectEveryCaseToFail`, used by the guard, env and binding suites (GUARD / MISSING / UNBOUND). The orchestrator may auto-pass the C83 gate under the lean rule | Merged to `master` **before NUT-116 starts T6**, and in every case before any PR merges that adds `@sentry/*`, creates `src/sentry.server.config.ts` or `src/instrumentation-node.ts`, or imports the init file (**C54 (c) hard stop**); hard limit G8 |
| N2 | scrum-master | NUT-116 Dev Context | SEC-04 = QLT-04: the PR that creates `src/instrumentation-node.ts` adds it to `BOOT_MODULES`, restores the exactly-one-importer check, and adds a must-fail case where both files import the init file. Write the call as `getEnv();` or `const env = getEnv();` placed after the guard (QA obs. 2, QLT-05) | NUT-116 T6 Ready (before the T6 work starts) |
| N3 | solution-architect | architecture §10 tests tree; §8 T4 | List `tests/support/sentry-boot-{env,guard}.ts`, `tests/config/sentry-contract-{boot,env,guard}.test.ts` and `tests/acceptance/nut-211/`. Optionally confirm the QLT-05 "if between" reading. Optionally add `test/<id>-…` to the coding-standards §9 branch prefixes (STD-C82-06; the owner of the standards decides) | With the C83 docs sync; not merge-blocking |

**Accepted as-is (Info):** STD-C82-04..07, QLT-05..07 (QLT-06, the nested `register`, predates this PR; it joins #119 as a candidate), PRF-01, SEC-03..05.
**Risks registered:** none new. RISK-014 re-scored 9 → 3 (ruling 4). The Sentry data-exposure path stays covered by the C54 (c) hard stop, which now requires C83. RISK-018 applies to M4.
**Decisions recorded:** D-047.
**Tooling gaps:** the GitHub billing API needs the `user` scope (not requested); gitleaks and trufflehog are not installed (security reviewer).

**Rationale:**
- All four reviewers approve, with 0 Blocker, Critical or Major findings. QA accepts with all 10 ACs verified by tests written independently of the developer's. The code reviewed is the code to be merged, and CI is green on the exact head.
- The two open bypass shapes are deliberate-only and dormant. They change what a security control detects, so they go to the hard stop (D-046 (6)), not to tech debt. One of them needs a spec change first, so fixing it in this PR would cost more time than a follow-up PR and would give no extra user protection.
- Same evidence, same decision: this is the D-046 pattern (merge the met scope, and move the residual detection gaps to a hard-stopped, test-only follow-up).

---

---
## Governance record (no gate) — human decisions on C80 and C8 — 2026-12-16

- **Recorded by:** master. **Decided by:** Santhosh (delivery lead and sponsor), through AskUserQuestion in the main session, relayed by the coordinator (NUT-1 15422). Master did not receive the answers first-hand. **Decisions:** D-048, D-049. These are not gate decisions; master records and does not decide scope or date.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C80 | Santhosh | NUT-115 AC-8, AC-11, AC-12; ux-spec 4.6.1 | A-PO-115 **confirmed**: 16 px under `(pointer: coarse) and (max-height: 500px)` with the reduced padding; the D-044 (4) fallback is withdrawn; the PRF-01 Android-tablet keyboard step is added to the AC-8 manual script | **Closed** 2026-12-16 (D-048). AC-8 stays "pending human check" until Santhosh's real-iPhone check on the synced preview (D-039 (2)); C62 closes only when AC-8 passes |
| C8 | scrum-master; Santhosh | `c8-reforecast.md`; release plan | **Option B**: full scope, D-011 stands, G8-ready **Fri 19 Feb 2027** (was Tue 19 Jan) | **Resolved** 2026-12-16 (D-049). Recurring: re-forecasts at the S2 midpoint (Mon 21 Dec) and the S2 end (Wed 23 Dec); a projection past 19 Feb is re-escalated to Santhosh. STORY-13.03 S6 slot moves to the release-plan re-plan (product-manager) |

**Risks:** RISK-001 re-scored P5 × I4 = 20 → P4 × I4 = 16 🔴 against the new date; RISK-015 closed (P1 × I3 = 3 🟢; S1 closed 15 Dec, trigger not hit); RISK-012 date note. No new risk.
**Follow-ups for other roles:** product-manager updates `release-plan.md` and the PRD to 19 Feb (D-049 (6)); business-analyst updates the brief's release date; scrum-master updates NUT-115 (ASSUMPTION labels removed, PRF-01 step in AC-8 and T5) and records the outcome in `c8-reforecast.md`; product-owner updates consistency-report 8.10 and the Sprint 2 review package AC-8 script; orchestrator updates the `project-state.md` Summary rows "Release target" and "Overall health".

---

## Governance record (no gate) — STORY-13.03 slot, test-only branch prefix, C67 met — 2026-12-16

- **Recorded by:** master, on the orchestrator's brief. **Decisions:** D-050, D-051. These are not gate decisions. C67 is recorded from the owner's report relayed by the orchestrator; master did not see the Vercel settings first-hand, and no secret values were shared or recorded.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C8 (remaining part, D-049 (4)) | product-manager; scrum-master | `release-plan.md` v0.7 §3 (`3abfe45`, NUT-1 15427); `c8-reforecast.md` | STORY-13.03 placed in **S4 (Fri 1 - Fri 8 Jan)**, not S6 (now 17 - 24 Jan). **Accepted (D-050):** same calendar window as before, no scope or human-date change | Pulled first in S4, on `master` by **Tue 5 Jan** (H6a Wed 6 Jan). **Scrum-master checks at the Mon 21 Dec midpoint re-forecast** and records it in `c8-reforecast.md`; a miss means H6a/H6c move, which master escalates to Santhosh |
| C67 | Santhosh | Vercel Preview environment | `RATE_LIMIT_HMAC_SECRET` and `DEV_PAGES_KEY` set in Preview only, generated with `openssl rand -base64 32` (44 characters), distinct from each other and from `BETTER_AUTH_SECRET`; redeployed, build Ready | **Met by the owner 2026-12-16.** The A-ARCH-14 statement stays a standing instruction if the C41 migration ever fails on Neon |
| C46 (environment precondition) | Santhosh (key); developer (code, NUT-98) | Vercel Preview; `proxy.ts` | `DEV_PAGES_KEY` present on the preview | **Precondition met 2026-12-16**; C46 stays **Open** until the gate code is on `master` and synced (NUT-98), at the latest Wed 13 Jan (HS-3 unchanged) |
| QLT-15 (NUT-97 quality-r2) | Santhosh; master (NUT-97 story gate) | Preview `BETTER_AUTH_SECRET` | Owner checked the value against the new rule (at least 32 characters after trimming, at least 8 different characters) | **Checked 2026-12-16.** Master takes it as met at the NUT-97 story gate (AC-20); not re-asked there |

**Standards change (D-051):** `docs/standards/coding-standards.md` §9 now lists `test/<story-id>-short-name` for test-only PRs (only `tests/**` or `e2e/**`), matching architecture v1.0.23 §10 and PRs #78, #95, #110, #120. Closes the architecture §16 request (NUT-211 STD-C82-06).

**Risks:** none new. RISK-008: the STORY-13.03 merge by Tue 5 Jan becomes its check point before H6a; score unchanged. RISK-022 / HS-6 unchanged by C67.
**Follow-ups for other roles:** scrum-master — the D-050 (4) check on Mon 21 Dec; solution-architect — correct the "S6" wording for STORY-13.03 in architecture §5.3, §9.7, §15, §16 at the next touch; orchestrator — sync the coding-standards change to `master` by a docs PR, and correct the H6a row in `project-state.md` ("ask with the S5 review, 1 Jan" → the release plan says "asked with the S3 review (31 Dec)").

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-01.10 · NUT-115 field text 16 px · PR #117 — 2026-12-16

- **Decision:** **NO-GO, attempt 1, with a recorded conversion to CONDITIONAL GO** (E1–E6 below). Do not merge yet.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** several items are carried forward (AC-8, AC-5 line, AC-10 half B, AC-4), and two Sev-3/4 test defects were raised and closed during the cycle.
- **Brief:** Jira NUT-115 comment 15434 (orchestrator → master). **QA result:** comment 15433.
- **Artefacts evaluated:**
  - [PR #117](https://github.com/sankumar76/Nutrelia-App/pull/117) at head `cfba968`, MERGEABLE. The reviews cover code up to `453ed91`. `git diff 453ed91 cfba968 -- src .github package.json package-lock.json playwright.config.ts e2e` is empty. After `453ed91` only the QA report, the DEF-035/036 files and `tests/acceptance/nut-115/field-text-cascade.test.ts` changed (QLT-10: the scan set grew and one assertion was added; nothing was weakened, read by master).
  - The branch lacks `70ccc8f` (#120, test-only) and two docs commits from `master`. PR CI runs on the merge ref, so its result includes them.
  - Reviews on `docs/NUT-1-status-sprint-02` in `docs/06-reviews/NUT-115/`: `standards.md`, `quality.md`, `performance.md`, `security.md` (round 1, `7e3fd16`); `standards-r2.md`, `quality-r2.md` (round 2, `453ed91`); `consolidated.md`.
  - QA: `docs/07-qa/NUT-115-test-report.md` at `cfba968`.
  - **CI on `cfba968`: run 49813667789, green in all four jobs** (checked by master).
  - D-033 (1): no `@sentry/*` and no manifest or lockfile in the PR file list.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | standards AWC (Minor 4, Info 3) → r2 AWC (Info 2); quality AWC (Minor 5, Info 4) → r2 AWC (Minor 1 = QLT-10, Info 1); performance AWC (Minor 1, Info 3); security APPROVE (Info 4) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Every count table shows 0 Blocker and 0 Critical |
| G6-3 | Majors fixed or accepted | | ✅ | No Major findings. STD-01..04 and QLT-01..04 were fixed in `453ed91` (r2 evidence). QLT-10 was fixed by QA in `b0368c6` (report "QLT-10, fixed"; master read the diff). QLT-05 and the UX half of STD-04 are in ux-spec 0.9.12 (`8667654`, §4.6.2). PRF-01 is in the AC-8 script (D-048 (2)). PRF-03 was answered by D-047 (4) |
| G6-4 | Findings cite file:line | | ✅ | e.g. PRF-01 `globals.css:225-229`; QLT-10 `field-text-cascade.test.ts:315-320`; STD-08 `nut-115-field-text-landscape.spec.ts:89` |
| G6-5 | Reviewed code = merged code | | ✅ | Diff above: no product, e2e or config change after `453ed91` |
| G7-1 | Every AC has a result with evidence | ✱ | ✅ with carried items | Verified: AC-1, 2, 3, 5 (labels, hints, errors), 6, 7, 9, 10 half A, 11, 12, using QA's own oracle (25 tests, 11 mutants and 5 pin mutations all red) and the nut-115 specs on 3 engines (119 passed, 4 skipped by design: the Chromium-only AC-7 meta check on Firefox and WebKit). AC-11 was measured, not skipped, on all engines. Carried forward with an owner, under the pre-agreed rulings: AC-8 (D-039 (2), D-048 → C69); AC-5 line and AC-10 half B (consistency-report 8.8 (1) → C84); AC-4 (pattern only → C85) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | No product defect. DEF-035 (Sev-3) and DEF-036 (Sev-4) were test defects, fixed in `453ed91`; GitHub #121 and #122 are CLOSED |
| G7-3 | Regression recorded and green | ✱ | ❌ | Unit: 164 files, 4,414 passed, 0 failed (1 worker, locked). e2e Firefox: 20 files, 451 + 95 passed. e2e WebKit: 20 files, 541 passed. Chromium: PR CI, full suite. **D-022 (1) requires the full e2e suite on all three engines before ACCEPT for a UI story. 42 of the 62 default-run files never ran on Firefox or WebKit**, among them `nut-19-age-gate`, `nut-19-qa-age-gate` (date input; DEF-024 and D-036 history), `nut-17-qa-pointer-shift`, `nut-17-qa-pointer-shift-links`, `nut-14-qa-focus-motion`, `nut-16-qa-motion`, `nut-17-qa-journey`, `nut-18-qa-shell`, `nut-17-qa-round2`, `nut-17-qa-guard-cookies` and `required-fields`, all of which fill or measure fields. The report's "Locked run commands (all run)" is inaccurate for step 4 |
| G7-4 | Exploratory notes | | ⚠️ | "Not started (needs a browser)". Static observations only; charters EXP-1..6 are unrun → C86 |
| G7-5 | Accessibility (UI) | | ✅ | Axe in light and dark at 360 and 1280 on `/register` and `/login` on 3 engines (stage 2); `nut-16-qa-axe`, `-keyboard`, `-wcag22`, `a11y` and `keyboard` on Firefox and WebKit (stages 3 and 4); 200 % and 320 px reflow (AC-7). The report's Non-Functional row still says "PENDING (NUT-147)". That row is stale → E4 |
| G7-6 | Non-functional | | ✅ | PRF-02: about 32 s of worker time, CI jobs 6.8 min under Warn; CSS change about 120 B gzip; no JS and no dependency added; SEC-01..04 Info only |
| X-1 | Rulings applied | | ✅ | D-038 and D-048: 16 px below 768 px and under `(pointer: coarse) and (max-height: 500px)`, `--field-py` reduced, box height unchanged. D-038 "never loosen a pin": tokens-ac1, nut-14 AC1-03 and AC2-03 are stricter or equal (QA P1–P5, quality r2). D-022 (1) `test.fail`: only the existing DEF-012 waiver (C37). D-024 (7): see E1 |
| X-2 | PR body (Dev Record, T5) | | ⚠️ | The body still says AC-11 and AC-12 "rest on assumption A-PO-115 (pending Santhosh)" and step 8 "assumption A-PO-115", which is stale after D-048. T5 step 10 is the generic phone step; the PRF-01 Android-tablet step (14 px must not grow) is missing → E6 |

**CI at decision time:** run 49813667789, event pull_request, headSha `cfba968`, conclusion **success**; jobs `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all SUCCESS; PR `mergeStateStatus` CLEAN (master, `gh run view` / `gh pr view`). **E1 is met for `cfba968`**; if the head moves, re-check.

**Rulings (D-052)**
1. **G7-3 fails on the D-022 (1) scope, so the decision is NO-GO.** The change restyles every typed-text field on every engine. The unrun files include the engine-sensitive date input and the geometry specs (pointer shift, focus motion). Without them, a Firefox or WebKit regression would first appear in the `master` push matrix, which is the failure mode D-022 and RISK-018 exist to prevent. Everything else is green, so the fix is mechanical and a recorded conversion applies (NUT-14 and NUT-15 pattern).
2. **Chromium leg = PR CI on the exact head** (full suite, CI-representative; D-024 (6)). The 20 files already run on Firefox and WebKit at `453ed91` are reused (D-052 (4)).
3. **DEF-023 rule, pre-recorded.** A WebKit failure that is a page-load or URL wait timeout in a file in the DEF-023 / C61 scope (`nut-18-login-a11y`, `nut-19-qa-age-gate`, register/login load waits) is re-run alone at `--workers=1`. If it passes alone, it is recorded as DEF-023 evidence on NUT-96 and does not block (D-035 (2), NUT-16 ruling 2). Any other failure, or one that fails again alone, voids the conversion and comes back to master. Never mark it `skip`, `fixme` or `fail`.
4. **Carried items are conditions, not waivers** (table below). NUT-115 may be Done with AC-8, the AC-5 line and AC-10 half B marked "pending" in Jira, as D-039 (2) and consistency-report 8.8 (1) pre-agreed.

**Exit criteria (recorded conversion; the orchestrator converts, master is not called)**
| # | Owner | Criterion |
|---|-------|-----------|
| E1 | orchestrator | CI on the final head is green in all four jobs (`quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`), checked with `gh run view` on the exact head SHA. If the head moves, `git diff 453ed91 <head> -- src .github package.json package-lock.json playwright.config.ts e2e` must still be empty |
| E2 | qa-engineer | `E2E_ALL_BROWSERS=true npx playwright test <the 42 files> --project=firefox --retries=0 --workers=1`, and the same with `--project=webkit`. The build's `src` must equal `453ed91`. Use the private database, hold the build lock, and follow the low-memory guard. Batches across pauses are allowed if each file is counted once per engine from one complete run. QA may run the whole suite instead. **Result: 0 failed**, except failures classified under ruling 3. Skips allowed only where existing code skips by design (name each) |
| E3 | qa-engineer | Each failure is classified under ruling 3, with the solo re-run command and result in the report |
| E4 | qa-engineer | Update `NUT-115-test-report.md`: a per-engine table for E2 (command, files, passed, failed, skipped, duration); correct "all run" in "Locked run commands"; update the Non-Functional accessibility row to the evidence that exists (G7-5); change DEF-035 "engine run to confirm" to confirmed (stage 2); cite the CI run on the exact head (D-024 (7)). Post a Jira hand-off on NUT-115 |
| E5 | all | No product, e2e or config change; the E1 diff stays empty. Only QA docs may change. A new Minor in docs or tests goes to the story comment without a master call (materiality bar) |
| E6 | developer | Update the PR #117 body only (no re-review): AC-11, AC-12 and step 8 cite A-PO-115 **confirmed (D-048)**; add the PRF-01 Android-tablet step to T5, worded as QA's script step 8 ("text stays 14 px; it must not grow to 16 px; record tablet, Android version and browser"); extend the recording line with the phone keyboard and Android tablet fields |

**On conversion the orchestrator records CONDITIONAL GO with these conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C69 (amended) | Santhosh (device check); product-owner (package); qa-engineer (record) | NUT-148 Sprint 2 review package; CR record; `NUT-115-test-report.md` | AC-8 on a real iPhone, portrait **and** landscape, using QA's final script steps 1–8 including the **PRF-01 Android-tablet keyboard step**; recorded with the commit SHA of the synced preview; never PASS from automation. On failure: a Sev-3 defect for Sprint 3 (D-039 (2)). If the Android step reproduces: a defect against AC-12, fixed by the PRF-01 width bound (developer with ux-expert, UX 4.6.1). That does not fail the iPhone part (D-048 (2)). **C62 closes only when AC-8 passes** | Sprint 2 CR (NUT-115 is not "Customer-accepted" before it) |
| C84 | qa-engineer (NUT-107/108 QA); scrum-master (Dev Context line) | `NUT-107` test report; NUT-115 Jira | Combined run after NUT-107/108: NUT-115 AC-5 "All fields are required." line (AC5-04), AC-10 half B (`aria-required="true"`, the line present, not live) and CMB-01..06 on 3 engines. A failure is a defect against whichever story caused it | **Blocks the NUT-107/108 story gate**; hard limit Sprint 2 CR |
| C85 | scrum-master (Dev Context); qa-engineer | First story that adds a Select, Textarea, Command or any other text-entry control | AC-4 instance check (AC4-03/04): the control uses `field-text` (or inherits it from `Input`/`Textarea`) and shows 16 / 14 px by width on 3 engines. The dormant scan in `field-components.test.ts` must turn active, not be edited to pass | That story's Ready (DoR line) and its story gate |
| C86 | qa-engineer | `NUT-115-test-report.md` (Exploratory section) | Run charters EXP-1..6 (time-boxed, any engine; EXP-6 = R-15 viewport-shrink observation, which gives automated evidence for PRF-01). Findings become defects as usual. Charters that only a device can do may point to the C69 script | Before the Sprint 2 review package is issued (NUT-148); not merge-blocking |

**Merge steps after conversion (MERGE_POLICY all-auto)**
- **M1:** E1 holds at the moment of merge.
- **M2:** the orchestrator posts the consolidated PR comment (`PR_REVIEW_STYLE = summary`) and sets `review:{standards,quality,performance,security}-approved`, `gate:g6-pass` and `gate:g7-pass`.
- **M3:** squash title `feat(ui): form field text 16 px below 768 px and on short touch screens [NUT-115]` (STD-09). The body names D-038, D-048, C62 (open until AC-8), C69, C84–C86, DEF-035/036 (closed).
- **M4:** watch the first `master` push run (all browsers, RISK-018). Check the Linux WebKit date-input cases in particular (`nut-19-*`, register Date of birth; D-036: Windows WebKit is not representative). Red after its retry for a reason in this diff → Sev-2 against NUT-115, fixed forward before any other story merge (D-022, D-023).
- **M5:** update the condition register (C69 amended, C84–C86 open) and the board row; QA moves NUT-115 to Done with the carried items marked pending.

**Accepted as Info, no action:** STD-05..09, QLT-06..09, QLT-11, PRF-02, PRF-04, SEC-01..04.
**Risks registered:** none new. RISK-018 applies (M4). RISK-014 is not changed by this PR (PRF-02: at most +1 billed minute per run; D-047 (4)).
**Decisions recorded:** D-052.
**Pattern noted:** QA's "affected specs" selection replaced the D-022 full suite without a ruling. From now on, a QA report for a UI story states the full-suite count per engine, or names the master ruling that narrows it.

**Rationale:**
- The code is small, well reviewed and well tested. Four approvals, 0 B/C/M, an independent oracle with mutants, and AC-11 measured on all engines.
- The gap is evidence, not quality: 42 of 62 files were never run on Firefox or WebKit, contrary to a binding rule.
- The conversion closes the gap with one QA run and needs no new review round or master call. That is the proportionate path that keeps the regression bar where D-022 put it.

---

## Governance record (no gate) — Sprint 2 midpoint re-plan and Santhosh's decision on it — 2026-12-21

- **Recorded by:** master. **Decisions:** D-053 and D-054 (master, 2026-12-21, commit `349ee6b`, NUT-1 15514), and D-055 (Santhosh's answer to D-053). This record covers all three; D-053 and D-054 had no gate-log record yet. **Decided by:** Santhosh (delivery lead and sponsor), relayed by the coordinator through the orchestrator on 2026-12-21. Master did not receive the answer first-hand. These are not gate decisions; master records and does not decide scope or date.
- **Santhosh's decision (D-055):** option A only. G8-ready moves from Fri 19 Feb to **about Thu 4 Mar 2027, with the buffer to Mon 8 Mar** (measured 1.0 stories per calendar day; release plan v0.8 and PRD v0.12, `8f9ebd0`). Full scope stays (D-021, D-049 (1)). Master's recommendation (C1 with A) was not taken: CI e2e is not three-engine evidence, local locked runs stay the evidence under D-022 (1), **D-054 is withdrawn** (kept in the log, marked), and no CI-evidence chore story goes into Sprint 3. More memory (C2) is with Santhosh separately.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C8 (recurring re-forecast, D-049 (3)) | scrum-master; master | `sprint-02-plan.md`, `c8-reforecast.md` | Midpoint (Mon 21 Dec) projected about Thu 4 Mar against Fri 19 Feb: trigger met, escalated (D-053) and decided (D-055). **Trigger re-based: a projection later than Thu 4 Mar at the measured rate, or a buffer to Mon 8 Mar under 3 days.** If the Wed 23 Dec re-forecast shows 19 Feb holding at the measured rate with its 3-day buffer, the team tells Santhosh; moving the date back is his decision | Recurring: Wed 23 Dec, then every sprint end (Sat 2 Jan, Tue 12 Jan, Fri 22 Jan, Mon 1 Feb, Thu 11 Feb, Sun 21 Feb; release plan v0.8 §4). A trigger hit is re-escalated at once |
| C8 (STORY-13.03 slot, D-050) | scrum-master; product-owner | S3 plan | Moves from S4 to S3, first slot Fri 1 Jan (release plan v0.8). **Accepted, D-055 (6)(a):** sprint number only | On `master` by Tue 5 Jan. A miss: master escalates the H6a/H6c dates at once (fallback proposal H6a Wed 13 Jan, H6c 19/20 Jan) |
| S9 size | scrum-master; product-owner | S9 plan | S9 holds 11.5 stories, above the 10-story sprint size (D-055 (6)(e)) | Resolve before S9 planning (Mon 22 Feb); no scope change |
| D-054 follow-ups | scrum-master; solution-architect | S3 plan; architecture test strategy | Chore story for the `ci.yml` `e2e-all` trigger and the test-strategy note | **Cancelled** 2026-12-21 (D-055). Not to be raised again without a new Santhosh decision |

**Risks:** RISK-001 re-assessed against Thu 4 Mar (buffer to Mon 8 Mar; 0.9 per day gives about Tue 16 Mar): stays P5 × I4 = 20 🔴 until the Wed 23 Dec re-forecast holds the new date (D-053 rule), then 16 🔴. RISK-023 mitigation and lower-P condition rewritten (D-054 lever gone); stays 16 🔴. RISK-014 reassessed, unchanged 3 🟢. RISK-018 note, unchanged 9 🟡. RISK-008 unchanged (9 🟡; STORY-13.03 now in S3, still due Tue 5 Jan). No new risk.
**Follow-ups for other roles:** product-manager: done (release plan v0.8, PRD v0.12, `8f9ebd0`). Business-analyst: the brief's release date. Scrum-master: Wed 23 Dec re-forecast against the new date and against 19 Feb; no CI chore story in the S3 plan; STORY-13.03 first slot Fri 1 Jan (D-053 (5)); S9 size with the product-owner. Orchestrator: tell QA that D-022 (1) local three-engine runs stay the evidence; check that the `project-state.md` Summary rows (updated in `462dc23`) match D-055.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — STORY-02.05 · NUT-97 login lockout and sign-up throttle · PR #100 — 2026-12-21

- **Decision:** **CONDITIONAL GO**, attempt 1. Merge after merge steps M1–M5. Conditions C87–C89 are new; C70 is settled here, except (c).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** there is a developer rebuttal (PRF-03), a carried security item (SEC-05, C70), and the C48 lift ruling (AC-20) belongs to master.
- **Brief:** orchestrator, 2026-12-21. **QA result:** NUT-97 comment 15521 (ACCEPT).
- **Artefacts evaluated:**
  - [PR #100](https://github.com/sankumar76/Nutrelia-App/pull/100) at head `fffc625`, MERGEABLE. The reviews cover code up to `ab95635` (quality r3, performance r3). `git diff --stat ab95635 fffc625` touches only `e2e/nut-97-qa-login-locked.spec.ts` (QA: the QLT-12/QLT-16 focus assertions and the WebKit link-Tab rule for AC19-04) and the QA report. `52cdd01..fffc625` is the QA report only.
  - The branch lacks four `master` commits since `3def068`. `git diff 3def068 origin/master -- src e2e package.json package-lock.json playwright.config.ts .github prisma` is empty; the rest is Vitest-only Sentry tripwire tests (#120) and docs. PR CI runs on the merge ref, so the `quality` job covers them.
  - Reviews in `docs/06-reviews/NUT-97/`: standards, standards-r2; quality, -r2, -r3; performance, -r2, -r3; security, -r2; consolidated.md.
  - QA: `docs/07-qa/NUT-97-test-report.md` at `fffc625` (rounds 1 and 2).
  - The PR's out-of-`src` files (`.github/workflows/ci.yml`, `nfr.yml`, `.gitleaksignore`, `README.md`, `playwright.config.ts`, `.env.example`, QA docs) are all within the story's Create/Modify list or QA artefacts. No `docs/project-state.md` and no `docs/00-governance/**`.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | standards AWC → r2 AWC (Minor 4, Info 4); quality RC (Major QLT-01) → r2 AWC → r3 AWC (Info 2); performance RC (Major PRF-01, PRF-02) → r2 RC (PRF-02 reopened) → r3 **APPROVE**; security AWC → r2 AWC (Info 3) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All count tables show 0 Blocker and 0 Critical |
| G6-3 | Majors fixed or accepted | | ✅ | QLT-01 = DEF-030 fixed (quality r2, QA AC4-06 without marker). PRF-01 met by merge order (#98 on `master`). PRF-02 fixed in `7d553f2`, measured at 0.1–3 ms against 94–332 ms and pinned by a SQL assertion (performance r3). No Major open |
| G6-4 | Findings cite file:line | | ✅ | e.g. QLT-12 `use-login-form.ts:50-55`; PRF-02 `auth-attempt-repository.ts:44-47`; SEC-09 `env-schema.ts:19`; STD-19 `rate-limit.test.ts` |
| G6-5 | Reviewed code = merged code | | ✅ | No `src`, `prisma`, config or workflow change after `ab95635`. The only later code is a QA e2e spec (focus assertions, WebKit Tab rule), which adds assertions and loosens none (QA report round 2) |
| G6-6 | Minor findings | | ✅ / ⚠️ | Fixed: STD-17 (split or §1 justification), STD-18 (architecture v1.0.22), STD-19 (split, byte-identical), STD-20 / SEC-09 (doc comment, fail closed), QLT-12, SEC-11. **QLT-13 QA half deferred** → #137 (C87). PRF-03 rebuttal accepted (D-056 (4)) |
| G7-1 | Every AC has a result with evidence | ✱ | ✅ | 20 of 20 pass (report round 2, AC matrix). AC-1, AC-15 and AC-19 pass without markers on 3 engines. AC-20 met: NUT-149 (6f273c4) and #95 are on `master`, and the PR is MERGEABLE |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | DEF-030 (Sev-2), DEF-031 and DEF-032 (Sev-3) fixed and verified. Jira NUT-168/169/170 and GitHub #107/#108/#109 are CLOSED. No open defect of any severity |
| G7-3 | Regression recorded and green | ✱ | ✅ | D-022 (1), full default suite: **Firefox 1,094 passed / 190 skipped / 0 failed; WebKit 1,063 / 221 / 0** at `52cdd01` (code = `fffc625`). Chromium: CI 49823983772 on `52cdd01` green. Unit: 4,776 passed, 0 failed (`cee6011`, same `src`). **CI on `fffc625`** (run 50776476164, pull_request): see the CI line below |
| G7-4 | Exploratory notes | | ✅ | Charters E1–E4 (report §7) found DEF-030..032. No new charter in round 2: only the fixes changed, and they are covered by targeted cases on 3 engines |
| G7-5 | Accessibility (UI) | | ✅ | AC-19: axe wcag2a/aa/21/22 on the locked and refused states at 320–1440 px, light and dark; keyboard and Tab order (AC19-04) on 3 engines; reduced motion |
| G7-6 | Non-functional | | ✅ | Zero Argon2 on every refusal; no PII in rows or logs; fail closed (X-04); `/api/auth/*` 404 (X-10); PRF-02 bounded. No latency target exists (PRF-08, product-manager) |
| X-1 | Rulings applied | | ✅ | D-039 (1) 20-AC cap, no new behaviour; D-040 / OQ-ARCH-15 order shipped as written (AC5-06 tagged `FLIPS-IN-NUT-118`); D-022 (1) full suite on 3 engines; D-023 / D-024 (7) runs cited with heads; D-052 pattern ("affected specs" not used); C67 and QLT-15 owner checks (2026-12-16) |
| X-2 | `.env.example` | | ⚠️ | Not read by any agent (deny rule on `.env*`, STD-14). Covered as at the NUT-18 gate: security round-1 secret scan of the added lines and Gitleaks green on the head. No condition (D-056 (6)) |

**CI at decision time:** run 50776476164, event pull_request, headSha `fffc625`: `security` SUCCESS, `quality` SUCCESS (this includes the merge-ref Sentry tripwire tests from `master`); `e2e (chromium 1/2)` and `e2e (chromium 2/2)` both **SUCCESS** (run completed 2026-12-21 about 10:16 UTC; conclusion success, checked by master with `gh run view`). **M1 is met for `fffc625`**; if the head moves, re-check. PR `mergeStateStatus` UNSTABLE only while jobs run.

**Rulings (D-056)**
1. **C48 / HS-5 lifts at the merge** (AC-20). The lift takes effect when M4 is green. NUT-17 SEC-01 and NUT-18 SEC-01 then close, and RISK-021 closes.
2. **HS-6 continues** for login and reset request (C70 (a)), **and now names sign-up** (SEC-05): the `EMAIL` / `USERNAME` 60-min refusal and the `GLOBAL` 24-h cap are in its trigger and its re-review scope. RISK-022 carries them.
3. **PRF-03 rebuttal accepted.** AC-17 "purge on write" stays. Any change goes with the PRF-04 trigger at the HS-6 re-review.
4. **C70 (b) is met:** security-r2 cites RISK-022 / D-040 and raises no new finding, and QA keeps AC6-07 record-only. **C70 (c)** (an HS-6 line in the Sprint 2 review package) stays with the product-owner; its wording now includes sign-up.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C87 | qa-engineer | `tests/integration/qa-nut-97-login-throttle.test.ts:385-393` (AC4-06), X-04 cases; #137 | Count `auth.throttle.fault` as well as `auth.throttle.failed` (QLT-13, QA half). Info items are listed in #137 | First PR that next edits the NUT-97 QA files (expected: NUT-118); at the latest the NUT-118 story gate |
| C88 | solution-architect | `architecture.md` §15 residual row and the HS-6 wording; §16 | Add the sign-up items of D-056 (3) next to RISK-022 (SEC-05; the round-1 request is still open). Also SEC-09: when `production` joins `APP_ENVS`, put `origins.ts` and `email-policy.ts` on the same exhaustive map (HS-4 lift checklist) | Next architecture touch; at the latest before the Sprint 2 review package is issued |
| C89 | product-owner | NUT-97 (Jira comment); consistency-report | Record AC-20 concurrence with the C48 lift and with HS-6 continuing (now including sign-up). The C70 (c) package line names login, reset request and sign-up | Before the Sprint 2 review package is issued (NUT-148) |
| C48 / HS-5 | Santhosh; orchestrator | `docs/project-state.md` | **Lifts** when M4 is green (D-056 (1)). The perimeter rule continues under HS-6 for every deployment that runs login, reset request or sign-up. The `PREVIEW_DEMO_PASSWORD` rule (C48 (4)) stays a standing instruction while public demo IDs exist | At M4 |
| C70 | master; product-owner | This record; Sprint 2 review package | (a) and (b) **met** here; (c) open with the product-owner (see C89) | Sprint 2 review package |

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** at the moment of merge, CI on the exact head `fffc625` is green in all four jobs (`security`, `quality`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`), checked with `gh run view` / `gh pr checks 100`. If any job is red, do not merge; a failure caused by this diff goes back to the developer and then to master. If the head moves, `git diff fffc625 <head> -- src prisma .github package.json package-lock.json playwright.config.ts e2e tests` must be empty and CI must be green on the new head; otherwise come back to master.
- **M2:** the orchestrator posts the consolidated PR comment (`PR_REVIEW_STYLE = summary`) and sets `review:{standards,quality,performance,security}-approved`, `gate:g6-pass` and `gate:g7-pass`.
- **M3:** squash title `feat(auth): login lockout and sign-up throttle, AUTH-06 [NUT-97]` (STD-13: no WIP subject). The body names D-056, the C48 / HS-5 lift at M4, HS-6 including sign-up, C87–C89, #137, and DEF-030/031/032 (closed).
- **M4:** watch the first `master` push run (all browsers, RISK-018). Green: C48 lifts (D-056 (1)) and RISK-021 closes. Red after its retry for a reason in this diff: Sev-2 against NUT-97, fixed forward before any other story merges (D-022, D-023), and C48 stays open until green.
- **M5:** QA moves NUT-97 to Done. Update the board row and the conditions register (C48 lifted at M4; C70 (a)(b) met; C87–C89 open). NUT-98 and NUT-116 may then merge `origin/master` (never rebase).

**Accepted as Info, no action:** STD-13, STD-15, STD-16, STD-21..24, QLT-10, QLT-11, QLT-14, QLT-16 (done by QA in `dd329e7`), QLT-17, PRF-06..09, PRF-11, SEC-06..08, SEC-10 (#137 lists the ones with a trigger).
**Risks registered:** none new. RISK-022 extended to the sign-up items (D-056 (3)); score unchanged. RISK-021 closes at M4. RISK-018 applies to M4.
**Decisions recorded:** D-056.

**Rationale:**
- Every mandatory item is met on first-hand evidence. Four approvals, every Major fixed and measured, 20 of 20 ACs, three defects fixed and closed, and the full suite green on all three engines at the code head.
- CI on the exact head `fffc625` finished green in all four jobs before this decision (M1 met at decision time).
- The security residuals (RISK-022 and the sign-up variant) are availability-only and accepted behind the perimeter. HS-6 is the control that keeps them acceptable, so its wording is made complete before the C48 lift removes the older control.

---

## Governance record (no gate) — NUT-97 SEC-12 enumeration oracle after the merge — 2026-12-21

- **Recorded by:** master, on the orchestrator's brief and reviewer-security's delta ruling (`docs/06-reviews/NUT-97/security-r3-enumeration.md`, f8b919f; NUT-97 15532). **Decision:** D-057. The NUT-97 story gate (D-056, CONDITIONAL GO) is **not reopened**: SEC-12 is Minor, the code meets AC-3, and every AC passes.
- **Ruling:** SEC-12 is **accepted with an expiry**. It becomes Major and blocks at the earlier of any HS-6 trigger and the G8 decision. No revert and no fix-forward in NUT-97; the fix is designed into C72. D-040 (1)(c) and the RISK-022 text are corrected ("no existence oracle" holds per spelling only).
- **NUT-97 to Done:** yes, at M5, once M4 (master push run 50778758886 on `08eb44b`, in progress at decision time) is green. If M4 is red, D-056 M4 applies.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C90 | qa-engineer | Integration test, real Postgres (with the NUT-97 QA files) | T-ENUM-2 as a **characterisation test of the accepted residual**: 3 + 3 alternating attempts via `e` and `u` from 2 IPs, against an unrelated pair; it asserts today's differing 6th answers and is tagged `FLIPS-WITH-SEC-12` (as AC5-06 is tagged for NUT-118). A later fix must change it on purpose. A test-only PR (`test/NUT-97-…`, D-051) gets the normal reviews and QA | Before the NUT-118 story gate (NUT-118 changes the login order); may ride in the NUT-118 PR |
| C91 | solution-architect | `architecture.md` §8 "Login throttle order", threat row B1, §15, §16 | Design SEC-12 into C72: a visible per-spelling key, a silent per-account key (unknown-identifier answer, one hash, no verify), a decoy row for equal work, and the rule that no per-account key across IPs ever answers `RATE_LIMITED`. Name T-ENUM-1..6 as the proving tests | With C72 (b): before the Sprint 3 plan is Ready |
| C92 | product-owner (scrum-master for the story) | NUT-97 AC-3 (record), consistency-report, the C72 backlog item | Choose the remedy for AC-3 (silent cap keeps "5 per account"; option (a) doubles it and needs a decision-log entry). Put the SEC-12 fix in the v1.0 backlog before G8 with T-ENUM-1..6 as ACs. Report any capacity effect to the scrum-master's re-forecast | Remedy and backlog entry with C72 (b), before the Sprint 3 plan is Ready. Re-check at the NUT-117 story gate |
| C93 | ux-expert | ux-spec SCR-04 | Copy for the silent-cap case (the right password answered as "not right" while an attack holds the cap), for example a pointer to "Reset my password" (STORY-02.04) | Before the SEC-12 fix story is Ready |
| C94 | reviewer-security (+ master) | NUT-117 security review | Re-rate SEC-12 when NUT-117 merges, because the sign-up email oracle closes then. Expiry unchanged unless master re-rules | NUT-117 story gate |
| C72 (a) | reviewer-security + master | HS-6 re-review list | SEC-12 added: open SEC-12 at an HS-6 trigger is a Major that blocks the trigger | At any HS-6 trigger; hard limit G8 |

**Risks:** RISK-022 text corrected (existence oracle per spelling only) and SEC-12 recorded with its expiry; score unchanged (P2 × I3 = 6 🟢). The confidentiality part is small: it confirms a guessed pair, and no outsider can reach it today. No new risk.
**Follow-ups for other roles:** the orchestrator routes C90–C94 and keeps M4/M5 as in D-056. The scrum-master counts the C92 story in the next re-forecast. A date effect goes to Santhosh (D-055 (4)).

---

## Story gate conversion (D-052) — STORY-01.10 · NUT-115 field text 16 px · PR #117 — 2026-12-21

- **Decision:** **CONDITIONAL GO** (conversion of attempt 1, D-052 E1–E6), **plus pre-merge step P1** (D-058 (5)). Conditions C69 (amended), C84, C85 and C86 apply as recorded on 2026-12-16.
- **Decided by:** master, called because of two deviations: the WebKit run had no exit code, and `master` gained UI code. **Human override:** none.
- **Head:** `7067ebd` (QA report only after `cfba968`). PR MERGEABLE. The E1 diff `453ed91..7067ebd` over `src .github package.json package-lock.json playwright.config.ts e2e` is empty (`tests/` holds only QA's QLT-10 oracle change, read at the 2026-12-16 gate).

| # | Exit criterion | Result | Evidence |
|---|----------------|--------|----------|
| E1 | CI green on the exact head; E1 diff empty | ✅ diff / ⏳ CI | Diff empty (master). CI 50785207028 on `7067ebd`: `security` SUCCESS, `quality` in progress at decision time → merge step M1 |
| E2 | 42 files, Firefox and WebKit, 0 failed | ✅ | Firefox 683: 518 passed, 165 skipped, 0 failed (`fa6c582`, source = `453ed91`). WebKit 683: 489 passed, 194 skipped, 0 failed, no timeouts. The runner hung on shutdown after the last result, with no exit code; accepted under D-058 (1) (count = Firefox count, no failed line, disclosed) |
| E3 | Failures classified | ✅ n/a | No failure, so not triggered |
| E4 | Report updated | ✅ | Per-engine table (62 files), "Locked run commands" heading corrected, accessibility row with evidence, DEF-035 confirmed on 3 engines, CI cited (run 49824038186 on `3e0e04a`) |
| E5 | No product, e2e or config change | ✅ | `git diff --stat cfba968 7067ebd`: only `docs/07-qa/NUT-115-test-report.md` |
| E6 | PR body | ✅ | AC-11 and AC-12 "A-PO-115, confirmed"; D-048 cited; Android-tablet step 11 and the recording line present |
| W | Waivers | ✅ | 5 existing `test.fail` per engine: DEF-005 (toast AC3-14); R-1 × 4 (C58, removed by NUT-107, not yet on `master`). Files unchanged in this PR |
| D | `master` drift since D-052 | ⚠️ → P1 | `08eb44b` (NUT-97): auth forms, `password-field.tsx`, `en.json`, 15 e2e specs. No file overlap, but the shared `Input` / `field-text` renders inside them; never run together on Firefox or WebKit |

**Merge steps (MERGE_POLICY all-auto)**
- **P1 (qa-engineer, before M1):** D-058 (5). Build the PR head merged with the current `origin/master` (record both SHAs). Run the 19 files on Firefox and WebKit with `--retries=0`: the 3 `nut-115-*` specs, `nut-17-register.spec.ts`, and the 15 specs from `git show --name-only 08eb44b -- 'e2e/*.spec.ts'`. Pass: 0 failed (DEF-023 rule D-052 (3); completeness rule D-058 (1)). Record the result in the report and on NUT-115, as a docs-only commit. If `master` moves again in `src`, `e2e` or config before the merge, re-run P1 or come back to master.
- **M1:** CI green on the exact final head in all four jobs (`quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`). The E1 diff stays empty.
- **M2–M5:** as recorded on 2026-12-16. Squash title `feat(ui): form field text 16 px below 768 px and on short touch screens [NUT-115]`. M4: watch the first `master` push run (all browsers), and in particular the Linux WebKit date-input cases and the NUT-97 locked-state specs. M5: update the conditions register (C69 amended, C84–C86 open).

**Risks registered:** none new. RISK-018 applies (P1 and M4).

---

## Governance record (no gate) — D-056 / D-057 conditions met, C72 (b) confirmed — 2026-12-21

- **Recorded by:** master, on the orchestrator's brief. **Decision:** D-059. Evidence read first-hand: architecture v1.0.25 (`37ef570`), ux-spec 0.9.13 (`7dac518`), NUT-97 comments 15536, 15539, 15540, 15544, 15545, and NUT-219.

**Condition updates**
| # | Owner agent | Change | Status |
|---|-------------|--------|--------|
| C88 | solution-architect | HS-6 trigger and re-review read "login, reset request **or sign-up**". There is a §15 sign-up griefing row, and §9.5 has an "HS-4 lift checklist" with the exhaustive environment map (SEC-09) | **Met** (`37ef570`) |
| C89 | product-owner | AC-20 concurrence AGREED (NUT-97 15536). The package HS-6 line will name sign-up and carry the SEC-12 expiry (C70 (c)) | **Met**. C70 (c) is checked when the Sprint 2 package is written |
| C91 | solution-architect | §8 "Login lockout redesign (C72 with SEC-12)": visible per-spelling `IDENTIFIER` key, silent per-account cap, decoy `account-absent` row, the binding rule (no account-derived key answers `RATE_LIMITED`), T-ENUM-1..6; B1, §15, §16 updated; "no existence oracle" corrected per spelling | **Met** (`37ef570`) |
| C92 | product-owner | AC-3 remedy is the silent cap, and the bound stays 5 per account per 15 min. NUT-219 (STORY-02.13) is in the v1.0 backlog with T-ENUM-1..6 and the D-057 expiry. The NUT-117 re-check stays with C94 | **Closed** (NUT-97 15544, 15545; D-059 (3)) |
| C93 | ux-expert | ux-spec 4.7.4: the silent cap shows the existing wrong-credentials string, no hint of any kind, and the static "Forgot your password?" link only. The 4.7.2 "per account" sentence is flagged for correction in NUT-219 (AC-9) | **Met** (`7dac518`) |
| C72 (b) | product-owner | No pair key in v1.0 unless the HS-6 re-review asks for one; if built, it is silent | **Decided and confirmed** (D-059 (1)) |
| C95 | reviewer-security + master | Pre-review of the planned production lift under the HS-6 scope (login, reset request, sign-up, SEC-12 / NUT-219 status, pair-key need), so any required build is known before G8 | **New. Due: S7 end, Thu 11 Feb 2027** |
| C90, C94 | qa-engineer; reviewer-security | Unchanged | Open (NUT-118 gate; NUT-117 gate) |

**Risks:** RISK-022 note (C72 (b) confirmed, C95 added); score unchanged. RISK-001 note: NUT-219 is new v1.0 load, counted at the Wed 23 Dec re-forecast; score unchanged until that re-forecast.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-214 · C83 Sentry tripwire rules (test-only) · PR #127 — 2026-12-21

- **Decision:** **GO**, attempt 1. Merge after M1–M5. No new conditions. C83 closes at the merge.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human input:** the mutation-run waiver (Santhosh, user decision 2, 2026-12-16; D-060 (1)).
- **Why master and not auto-pass (lean §3.6):** the waived mutation run, and one open Sev-4 defect.
- **Artefacts evaluated:** [PR #127](https://github.com/sankumar76/Nutrelia-App/pull/127) at head `3ef1cdb`, MERGEABLE. Code head `5a37e7c`. `git diff --stat 5a37e7c 3ef1cdb` changes only `docs/07-qa/` (report and the two DEF files). Against `master`, the PR changes nothing outside `tests/` and `docs/`: no `src`, no manifest, no `e2e`. `master` has not moved since the PR's last merge of it (`a11a93a`, which includes NUT-97). Reviews in `docs/06-reviews/NUT-214/`. QA report at `3ef1cdb`; Jira 15553.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | standards AWC (r2, `dbd68c6`); quality APPROVE (r3, `a733122`); performance APPROVE (r1, `f69fe30`); security APPROVE (r3, `7c5264b`) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All count tables 0 / 0 |
| G6-3 | Majors fixed or accepted | | ✅ | None raised |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-01 `tests/support/sentry-boot-process.ts:21-37`; QLT-02 `sentry-contract-boot.test.ts:176-183`; STD-07 `sentry-boot.ts:86` |
| G6-5 | Reviewed code = merged code | | ✅ | quality r3 and security r3 at `5a37e7c`; after it, docs only |
| G6-6 | Minors | | ✅ | SEC-01 = QLT-01 (DEF-037), QLT-02 (DEF-038), STD-03..08, QLT-R2-01/02 and SEC-R2-01 fixed and re-reviewed. Routed docs items done in architecture v1.0.24 (STD-01, STD-02, QLT-03). SEC-02 is in architecture §8 T7 for NUT-116. QLT-05 → #128. STD-09 is the squash title (M3) |
| G7-1 | Every AC verified | ✱ | ✅ | AC-1, AC-2, AC-4 pass. AC-3: 320 of 320 reason-asserting cases (PO scope ruling, Jira 15455). AC-4's mutation clause is verified by reading under the waiver (D-060 (1)) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | DEF-037 (Sev-3, NUT-216, #132) and DEF-038 (Sev-4, NUT-217, #133) are fixed, verified and closed. DEF-039 (Sev-4, NUT-218, #135) is open, pre-existing and unrelated (D-060 (2)) |
| G7-3 | Regression recorded and green | ✱ | ✅ | Locked full unit run at `5a37e7c`: 186 files, 5,277 passed, 0 failed; lint 0; `tsc` 0. QA's targeted run: 11 files, 624 passed. CI 50779013586 on `5a37e7c` green in all 4 jobs (Chromium e2e is the e2e regression; D-022 (1) does not apply, because there is no UI or e2e change) |
| G7-4 | Exploratory | | ✅ | Charter "break the C83 rules" (about 72 spellings) found DEF-037 |
| G7-5 | Accessibility | | n/a | No screen |
| X-1 | Rulings applied | | ✅ | D-047 pattern (waiver with equivalent evidence); D-051 `test/` prefix; D-023 (DEF-039 tracked) |

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI run 50789109844 on the exact head `3ef1cdb` is green in all 4 jobs at the moment of merge (D-060 (3)). If the head moves, `git diff 5a37e7c <head> -- src e2e tests package.json package-lock.json playwright.config.ts .github` must stay empty and CI must be green on the new head; otherwise come back to master.
- **M2:** the consolidated PR comment and the labels `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `test(security): Sentry tripwire C83 rules, reasons asserted on every boot-order case [NUT-214] (#127)` (STD-09). The body names D-060, C83 closed, DEF-037/038 closed, DEF-039 open (#135), and the mutation waiver.
- **M4:** watch the first `master` push run (all browsers).
- **M5:** QA moves NUT-214 to Done. Conditions register: **C83 closed**, so the C54 (c) prerequisite for NUT-116 T6 is met.

**Accepted as Info, no action:** PRF-01, PRF-02, QLT-04, QLT-06, QLT-R3-I1..I3, SEC-03, SEC-04, SEC-R3-01.
**Risks registered:** none new.
**Decisions recorded:** D-060.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-107 (+ NUT-108) · STORY-02.12 required-field convention (UX R-1, C58, C60) · PR #136 — 2026-12-21

- **Decision:** **CONDITIONAL GO**, attempt 1. Merge after M1–M5. New conditions C96, C97; C57 amended. **C60 is met and closes at the squash merge. C84 is met and closed.**
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** planned QA mutation checks not run (permission denial), no human screen-reader pass with one AX-tree observation (O-1), and C60 / C84 closures.
- **Artefacts evaluated:** [PR #136](https://github.com/sankumar76/Nutrelia-App/pull/136) at head `be35c7c`, MERGEABLE (state UNSTABLE only because CI is still running). Code head `79c3a05`. `git diff --stat 79c3a05 be35c7c`: QA's three e2e specs, `tests/acceptance/nut-107/*` and the test report; no `src`. The merge base is `79e1209` = `origin/master` (NUT-97, NUT-214 and NUT-115 in), so `master` has not moved since the reviewed and tested code. Reviews in `docs/06-reviews/NUT-107/` (consolidated rounds 1–2, `56e82ca`). QA report on the PR branch at `be35c7c`; Jira 15569; orchestrator brief 15570.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | standards AWC (r2, `28538b8`); quality APPROVE (r2, `c7e086d`); performance APPROVE (r2, `8ab7c16`); security APPROVE (r1, `5b50419`) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All count tables 0 / 0; open Major 0 (STD-01 = QLT-01 fixed, confirmed by both raisers in r2) |
| G6-3 | Majors fixed or accepted | | ✅ | STD-01 = QLT-01 fixed (`README.md:181`, `:195`) |
| G6-4 | Findings cite file:line | | ✅ | e.g. QLT-07 `tests/e2e-harness/routes.test.ts:106,111-112`; PRF-05 `src/app/(auth)/register/page.tsx:21-24`; SEC-01 `password-field.tsx:139-140` |
| G6-5 | Reviewed code = merged code | | ✅ | standards, quality, performance r2 at `79c3a05`. Security r1 at `13daf60`; the only `src` delta after it is the `shared` → `auth` rename in both pages and the `loadStrengthText()` extraction in `register/page.tsx:21-32` (master read the diff: translation loading only, no input, request, route or dependency change; PRF-04 concurs). No security re-review needed, as the round-1 consolidated note set out |
| G6-6 | Minors | | ✅ | STD-02..04, QLT-02, QLT-03, PRF-01 fixed and re-reviewed; STD-05 accepted (squash title, M3). Info QLT-07 = STD-08 → C97; PRF-05 no action |
| G7-1 | Every AC verified | ✱ | ✅ | AC-1..AC-7 and the NUT-108 ACs PASS on QA's own oracle (`tests/acceptance/nut-107/oracle.ts`, not read from `src`): `U` 31/31; `F`, `L` 41/41, `C` 14/14 on 3 engines. DoD addenda (pin test, QLT-19 deferral on #88, #88 updated) PASS |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | 0 defects of any severity; QA's own test defects TD-1..3 fixed before any final run |
| G7-3 | Regression recorded and green | ✱ | ✅ | D-022 (1) met at `79c3a05` = merge content, `--retries=0`: Chromium CI 50805521274 1,329 passed / 11 skipped / 0 failed (Chromium evidence only, D-055; QA specs run on Chromium locally); Firefox locked 1,235 / 196 / 0; WebKit locked, 1 worker 1,204 / 227 / 0; JSON `unexpected` 0, `flaky` 0; only the ruled DEF-005 and DEF-012 expected failures. Developer locked `npm test` 192 files / 5,379 passed / 0 failed, lint, tsc, build. CI on the final head is M1 |
| G7-4 | Exploratory | | ⚠️ | EXP-1, 2, 3 and part of 5 (AX dump, raw server HTML, state changes, 320 px reflow, hiding tricks); EXP-4 (forced colours, 200 % text spacing) not run |
| G7-5 | Accessibility (UI) | | ⚠️ | axe all tags 0 serious/critical and 0 `aria-allowed-attr`, both forms, light/dark, 360/1280, default and summary states; keyboard order unchanged; reflow 320 px. **O-1:** Chromium's AX tree shows no `required` on Date of birth (`type=date`) although the DOM attribute is set. No human screen-reader pass (C96) |
| X-1 | Mutation evidence | | ⚠️ | Scratch-clone mutants M1, M2, M5, M8, M9 and pin mutations not run: the copy was denied and QA did not work around it (correct). Accepted on equivalent evidence, ruling 2 |
| X-2 | Rulings applied | | ✅ | D-035 / C60 (waivers gone, not emptied); D-022 (1); D-055 (CI is Chromium only); D-043 (3) (denied mutation run not re-run in another form); D-060 (3) (CI on the exact head) |

**Rulings (D-061)**
1. **C60 is met; it closes at the squash merge.** `R1_ARIA_GAP_PATHS`, `R1_LINE_GAP_PATHS` and both R-1 `test.fail` calls are deleted (9965f32), not emptied; `e2e/required-fields.spec.ts` runs 24/24 as ordinary tests on all three engines, with no expected failure and no skip; the diff against `master` removes only the waiver; the pin test fails when a path is added back (developer's red run, QA's independent scan). QLT-18 fixed first (c7611d4 before 9965f32). QLT-19 deferred on #88 with its reason (no server-action form in the registry). The C60 G8 blocker is removed once this is on `master`.
2. **The not-run mutation checks are accepted on equivalent evidence (D-043 (3)); nobody re-runs them in another form.** M1, M2, M9: `U` asserts the exact attribute per input type and prop (`aria-required="true"`, never `"false"`, never native `required`), so each mutant fails a named assertion by reading. M5: AC2-01 asserts no `aria-required` on the button. M8: the 17 rejected fixtures and the real-page `sr-only` and `clip-path` injections show the helper's sensitivity. Pin mutations: the developer's recorded red run (`test.skip` on `/login`) and the pattern self-check. This is not a precedent for skipping a mutation run that can be run.
3. **O-1 (Date of birth not exposed as required in Chromium's AX tree) is not a defect against AC-1**, which is stated on the DOM and passes in all engines; the visible line covers the user, and the ux-expert's ruling (Jira 15281) keeps the attribute. It must be confirmed with a real screen reader before G8 → C96.
4. **O-3 (the mixed-form half of R-1 is enforced only on paper)** does not fail AC-4, which asks for the rule and its readiness, not code. It must be enforced in code before the first mixed form joins the registry → C97, with QLT-07 = STD-08 in the same file.
5. **PRF-01 is closed, under budget.** `/register` 202,992 B and `/login` 202,037 B (gzip 9, the §7 method; QA's independent figures equal the developer's) against 204,800 B. Headroom 1,808 B and 2,763 B. C57's starting figure is updated; the consent story must bring #47 or an equal lever before it adds client code (RISK-024).
6. **C84 is met and closed.** `e2e/nut-107-115-qa-combined.spec.ts` 14/14 on Chromium, Firefox and WebKit with NUT-97 and NUT-115 on the base: NUT-115 AC-5 line half (`14px`) and AC-10 half B (`aria-required="true"`, line present, not live, R-1 ordinary tests) PASS.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI run 50836998694 on the exact head `be35c7c` green in all 4 jobs (`quality` and `security` already passed; the two Chromium e2e shards were queued at decision time). This is the first CI run of QA's specs. If a QA spec fails, QA fixes the test and CI re-runs on the new head; if the fix touches `src`, `e2e/support`, `e2e/routes.ts`, a manifest or config, come back to master. If the head moves, `git diff 79c3a05 <head> -- src package.json package-lock.json playwright.config.ts .github` must stay empty.
- **M2:** the consolidated PR comment and the labels `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(auth): required-field convention on Register and Log in [NUT-107] (#136)` (STD-05). The body names D-061, C60 closed (G8 blocker removed), C84 closed, C96 and C97 new, C57 amended, the not-run mutation checks, and NUT-108.
- **M4:** watch the first `master` push run (all browsers, RISK-018).
- **M5:** QA moves NUT-107 and NUT-108 to Done. Conditions register: C60 closed, C84 closed (also noted on NUT-115), C96 and C97 added, C57 amended.

**New and amended conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C96 | ux-expert (ruling and script); Santhosh (human pass) | ux-spec R-1 / 4.5; the human screen-reader check list before G8 (with AC4-10) | Add Date of birth (`type=date`) to the human screen-reader pass (NVDA + Chrome, VoiceOver + Safari): is "required" announced? If not, rule whether the visible line is enough or a change is needed (O-1) | Ruling by the Sprint 2 CR; the human result before G8 |
| C97 | scrum-master (Dev Context / DoR) → developer; reviewer-quality (check) | The first story that registers a form with an optional field (NUT-117..NUT-120 or later); `e2e/support/forms.ts`, `e2e/routes.ts`, `tests/e2e-harness/routes.test.ts` | The registry check reports a mixed form (not `allFieldsRequired`) that shows "All fields are required." or lacks the "(optional)" labels, with a negative fixture (O-3). In the same pass pin the whole ruled `test.skip` statement (QLT-07 = STD-08) | That story's DoR and story gate |
| C57 (amended) | scrum-master → developer | S2 consent-checkbox story (NUT-119) Dev Context / DoR | Starting figure is now `/register` 202,992 B (headroom 1,808 B, gzip 9) and `/login` 202,037 B, not 202,626 B; #47 or an equal lever in the DoR stays required before client code is added; the figure comes from a locked build at the story's head | Unchanged (that story's DoR) |

**Accepted as Info, no action:** PRF-05, STD-06 (NUT-118), STD-07, QLT-04 (done by QA on 3 engines), QLT-05 (QA asserted the line colour in both themes), QLT-06, SEC-01..03. **For other roles (no condition):** O-2 hiding tricks outside AC-7 (reviewer-quality, optional hardening); O-4 = QLT-19 on #88 (developer, first server-action form); O-6 no First Load column in Next 16 (solution-architect: a script that fails over budget would make the figure a gate, with RISK-024); O-7 stray `WebKitNetworkProcess.exe` and the `nutrelia_e2e_qa107` database (housekeeper).
**Risks registered:** RISK-024 (new, 9 🟡).
**Decisions recorded:** D-061.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-98 · STORY-02.11 preview outbox hardening and `/dev` pages gate (C45, C42, C46, D-030) · PR #138 — 2026-12-21

- **Decision:** **CONDITIONAL GO**, attempt 1. Two pre-merge steps: P1 (the human confirms `.env.example`) and P2 (NUT-223 on `master`, then CI green on the final head). Then M1–M5. New conditions C98 and C99.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human input pending:** P1 (Santhosh).
- **Why master and not auto-pass (lean §3.6):** the STD-01 split ruling, deferred Minors, two Sev-3 defects, an AC amendment, WebKit misses in the full run, a file no agent may read, and a project-wide CI blocker.
- **Artefacts evaluated:**
  - [PR #138](https://github.com/sankumar76/Nutrelia-App/pull/138) at head `c5c5c67`, MERGEABLE (UNSTABLE: CI security fails `npm audit`).
  - Merge base `4f0e9bd` = `origin/master` (NUT-107 in, through `de4926e`). `master` has not moved since.
  - `git diff e453c9f c5c5c67 -- src` is empty. After `b8dba23`, the only non-docs change is the DEF-041 `afterAll` guard (`e2e/nut-98-dev-gate.spec.ts`, 3 lines; master read it: it only skips `server.stop()` where the file is skipped).
  - Reviews in `docs/06-reviews/NUT-98/` (consolidated rounds 1–2, `6c6eba4`).
  - QA report at `c5c5c67`; Jira 15618; PO ruling 15608; architect ruling 15591.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | security APPROVE (r2, `f1dfe37`); performance AWC (r2, `3cb3c0e`); quality AWC (r2, `554a551`); standards AWC (r2, `8d995b2`) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All r2 count tables 0 / 0 / 0 (B/C/M) |
| G6-3 | Majors fixed or accepted | | ✅ | PRF-01 (Major) fixed. Bounded path walk, about 115 ms → about 47 µs; a 400,000-path differential fuzz found no bypass (security r2) |
| G6-4 | Findings cite file:line | | ✅ | e.g. PRF-01 `dev-pages-gate.ts:34-60`; QLT-11 `env-schema.ts:111-116`; STD-01 `create-email-sender.ts:24` |
| G6-5 | Reviewed code = merged code | | ✅ | `src` is identical from the r2 heads (`e453c9f` security and performance, `f5cf36b` quality and standards) to `c5c5c67`. Later commits are tests and docs only |
| G6-6 | Minors | | ✅ with deferrals | Fixed: SEC-01, SEC-02, QLT-01..06, STD-02, STD-03 (architecture v1.0.26), STD-05, STD-09. STD-01 split accepted (ruling 1). Deferred: STD-04 → #139; QLT-11, STD-08, STD-12, STD-13 and the STD-01 follow-up → #145 (C98) |
| G7-1 | Every AC verified | ✱ | ✅ with one human item | AC-1..AC-7 PASS against QA's own oracle: a 24,000-address differential, 106 gate cases, 290 new QA tests. AC-4 is verified against the PO's amended text (ruling 3). The `.env.example` lines in AC-5/AC-6 (blank `DEV_PAGES_KEY=`, SEC-05 comment) are unverifiable by agents (permission rule, not worked around) → **P1** |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | DEF-040 (Sev-3, NUT-221, #143) closed as works as designed, AC amended. DEF-041 (Sev-3 test, NUT-222, #144) fixed at `b8eff11` and verified. DEF-023 (Sev-4, pre-existing) stays open |
| G7-3 | Regression recorded and green | ✱ | ✅ under D-035 (2) | Vitest full, locked at `f5cf36b`: 6,015 passed, 0 failed. Chromium: CI green on `b8eff11` (50890574023) and `b8dba23`. Firefox full at `b8dba23`: 1,246 / 223 / **1**, the 1 being DEF-041, fixed and re-verified. WebKit full at `b8dba23`: 1,213 / 255 / **2**, both DEF-023 family (ruling 2). Results-complete, 1,470 of 1,470 (D-058 (1)) |
| G7-4 | Exploratory | | ✅ | Charters E1 (partly), E2, E3, E4. No defect beyond DEF-040/041 |
| G7-5 | Accessibility | | ✅ | Refusal state: axe WCAG 2.2 AA clean, light and dark, on 3 engines; 320 px reflow; focus on Email; one alert. No human screen-reader pass (as for every story so far: human checks before G8) |
| X-1 | Security tooling on the head | | ⚠️ | CI 50913578154 on `c5c5c67`: Gitleaks **success**, `npm audit` **failure** (GHSA-f763-mv98-7rv9, `mysql2` via Prisma, project-wide, DEF-042 / NUT-223), so Semgrep was skipped. Semgrep passed on `b8eff11` with the same `src` → P2 |
| X-2 | Rulings applied | | ✅ | D-022 (1); D-035 (2) (DEF-023 family); D-043 (3) (denials not worked around); D-052 (3) (CI counts as the Chromium leg); D-058 (1); D-060 (3) |

**Rulings (D-062)**
1. **STD-01 split: accepted.** The purge failure uses `logError("email_outbox_purge_failed")`. The sender refusal keeps `console.error("email: preview recipient refused")`, because architecture §8 "Preview outbox" fixes that text, and standards §3 (follow the architecture) is the specific rule over the general §4 logging rule. The line has fixed text with no PII. Moving one line alone would make the module less uniform, since four older `console.error` lines are in the adapters. → **C98**: the architect rewrites §8 as a structured event, and the developer moves all five lines in one follow-up (#145).
2. **The two WebKit misses do not block (D-035 (2), DEF-023 family).**
   - Neither is in a NUT-98 spec. Both ran with `APP_ENV=ci`, where the gate is open and the proxy adds about 1 µs (PRF-02).
   - AC3-12 passed 3/3 when run alone. AC9-03 passed 2/3, with passes at about 27 s against a 30 s timeout, which is the DEF-023 timing margin.
   - Both specs were green on Linux WebKit in the `master` push run 50839382749 on `4f0e9bd`, this PR's merge base.
   - M4 watches them. If either fails in the first `master` push run after this merge, QA raises a Sev-2 against NUT-98, and it is fixed forward before the next merge.
3. **AC-4 amendment (PO, Jira 15608; DEF-040 / QLT-12): recorded and accepted.**
   - The need behind "links to the field" is met: focus moves to Email, `aria-invalid` and `aria-describedby` are set, and the message is announced once.
   - Adding in-page links would change the shared summary on log-in, register and NUT-120. That is a UX decision, not a NUT-98 change.
   - The spec conflict (ux-spec 4.7.1, and 4.9 "each linking to its checkbox" for NUT-120) must be ruled before NUT-120 is Ready → **C99**.
4. **Deferred Minors keep the three-engine evidence valid.**
   - QLT-11, STD-08, STD-12 and STD-13 go to #145 (C98). STD-04, plus `tests/scripts/vercel-build.test.ts`, goes to #139.
   - None weakens a control: QLT-11 still refuses the build, and the others are comments and docs.
   - STD-08 and STD-12 may ride with the P2 master-merge push if that diff is README and comment lines only.
5. **D-025 (2) is closed.**
   - The outbox retention `DELETE` is back in the query builder: `getDb().emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })`, at `src/server/repositories/email-outbox.ts:75` on the PR head.
   - The C44 allow-list is now exactly `src/server/health.ts` and `prisma/seed/preview.ts`, and QA's guard pins it.
   - Coding standards §10 never received a clause (d), so the standards file needs no change. The (d) text proposed in D-025 (2) is withdrawn (architect, 15591; architecture v1.0.26 §5.3 point 5). This takes effect when the PR merges.
6. **Conditions at merge.**
   - C45 (synthetic-only on the preview, both transports, check at write time) and C42 (SEC-03 purge on write; SEC-05 line in the README, and in `.env.example` per P1; SEC-04 via C46) are met in code and **close at the squash merge**. That unblocks STORY-02.03's gate.
   - C46: the code is met at merge. It stays **Open until the gate code is synced to the preview** (Santhosh), at the latest Wed 13 Jan (HS-3).
   - C59 (a)–(c) stay open until the sync. C47 is ticked by Santhosh before that sync (recurring). C67 is already met (2026-12-16).
   - Tech-debt #61 (NUT-13 SEC-03/04/05): the orchestrator closes the items this merge delivers.
7. **The `npm audit` failure is not caused by NUT-98, and it still blocks the merge.**
   - The PR adds no dependency (`git diff` of the manifests is empty).
   - The advisory is project-wide, so every head is red until NUT-223 (DEF-042) lands on `master`.
   - No audit waiver is given. The merge waits for P2.

**Pre-merge steps**
- **P1 (Santhosh; the orchestrator chases):** confirm in Jira NUT-98 that the committed `.env.example` (`3e107df`) holds no real value, that `DEV_PAGES_KEY=` is blank or an obvious placeholder, and that the SEC-05 comment names `RESEND_DEBUG` and `RESEND_BASE_URL`.
  - If a real value is present: rotate that secret in Vercel first, then fix the file in this PR (a docs-only change). Any history rewrite of the public repository is the human's decision.
  - Gitleaks passed on `c5c5c67`; that is tool evidence, not a substitute for P1.
- **P2:** NUT-223 merged to `master` through its own gate; then `master` merged into this branch; then CI green on the exact final head in all 4 jobs (`quality`, `security` including `npm audit` and Semgrep, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`).
  - If `master` gained only NUT-223 (dependency, lockfile and the code NUT-223 itself needed) plus docs, CI on the new head is sufficient.
  - If `master` gained anything else in `src`, `e2e` or config (another story merged first), come back to master for an overlap ruling (D-058 (5)).
  - The PR's own `src` must stay unchanged, apart from STD-08 comment lines (ruling 4).

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** P1 recorded and P2 green on the exact final head at the moment of merge (D-060 (3)).
- **M2:** the consolidated PR comment, plus the labels `review:{standards,quality,performance,security}-approved`, `gate:g6-pass` and `gate:g7-pass`.
- **M3:** squash title `feat(email): preview outbox hardening and /dev pages gate [NUT-98] (#138)`. The body names:
  - D-062;
  - C45 and C42 closed; C46 and C59 open until the sync;
  - C98 (#145) and C99;
  - #139;
  - DEF-040/041 closed;
  - D-025 (2) closed;
  - P1's answer.
- **M4:** watch the first `master` push run on all browsers, in particular Linux WebKit nut-14 AC3-12 and nut-15 AC9-03 (ruling 2), and the `/dev` gate specs.
- **M5:** QA moves NUT-98 to Done. Conditions register: C45 and C42 closed, C46 code met, C98 and C99 added. Remind Santhosh of the preview sync items: C47 tick, C59, browser prompt on `/dev/outbox`, `name@gmail.com` refused and `name@example.com` accepted, `EMAIL_TRANSPORT` stays `outbox`.

**New conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C98 | solution-architect (architecture §8 sentence, §10 tree STD-13) → developer | [#145](https://github.com/sankumar76/Nutrelia-App/issues/145) | STD-01: all five email-module `console.error` lines move to `logError` events, with the architecture text first. QLT-11: the Vercel-hosted rule moves into `parseEnv`, with a test. STD-08: one header sentence. STD-12: two README sentences. STD-13: tree entry | STD-08, STD-12, STD-13 before G8. STD-01 and QLT-11 before G8, or with the next story that changes `src/server/email` or `env-schema.ts`, whichever is first |
| C99 | ux-expert; scrum-master (NUT-120 AC wording) | ux-spec 4.7.1 "Place" and 4.9; NUT-120 | Align 4.7.1 with the amended NUT-98 AC-4. Rule whether the shared error summary gains in-page links (which would change log-in, register and NUT-120) or 4.9 drops "each linking to its checkbox" | Before NUT-120 is Ready |

**Accepted as Info, no action:** PRF-02, PRF-05, QLT-07..10, QLT-12 (→ C99), QLT-13, STD-06, STD-07, STD-10 (→ P1), STD-14..17, SEC-03..05.
**For other roles (no condition):**
- housekeeper: database `nutrelia_e2e_qa98`.
- qa-engineer: the AC9-03 timing margin belongs to DEF-023 (#75).

**Risks registered:** none new. RISK-018 applies (M4); RISK-023 applies (P2 adds a dependency to the merge chain).
**Decisions recorded:** D-062.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-223 · DEF-042 (Bug, Highest) pin `mysql2` under Prisma for GHSA-f763-mv98-7rv9 · PR #146 — 2026-12-21

- **Decision:** **GO**, attempt 1. Merge after M1–M5. No new conditions. **This merge clears the project-wide `npm audit` blocker** (NUT-98 P2, D-062 (7)).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** QA asked for a ruling on the D-022 (1) engine runs, G5 rests on CI evidence, and there are three Minors to place.
- **Artefacts evaluated:**
  - [PR #146](https://github.com/sankumar76/Nutrelia-App/pull/146) at head `322fef7`, MERGEABLE (UNSTABLE while CI runs).
  - Code head `3517626`; `3517626..322fef7` adds only `docs/07-qa/NUT-223-test-report.md`.
  - The merge base is `4f0e9bd`, which is `origin/master`.
  - Against `master` the PR changes only `package.json`, `package-lock.json` and the QA report:
    - `package.json`: `overrides` gains `"prisma": { "mysql2": "3.27.0" }`.
    - `package-lock.json`: only the `node_modules/mysql2` entry changes (3.24.4 → 3.27.0, `devOptional`), and `named-placeholders` is removed.
    - Master read both diffs.
  - `git grep mysql2` finds no import in `src`, `tests`, `e2e`, `prisma` or config.
  - Reviews are in `docs/06-reviews/NUT-223/` (consolidated `5c94d8a`). QA report at `322fef7`; Jira 15627; architect ruling 15620.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | security APPROVE (`03fa445`); performance APPROVE (`a0ee82e`); quality AWC (`3e02447`); standards AWC (`b0b1404`) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All 0/0/0 |
| G6-3 | Majors fixed or accepted | | ✅ | None raised |
| G6-4 | Findings cite file:line | | ✅ | e.g. QA `ci.yml:195-196`; consolidated Minors name the artefact (PR body, #13, architecture §11) |
| G6-5 | Reviewed code = merged code | | ✅ | All four reviewed `3517626`; after it, the QA report only |
| G6-6 | Minors | | ✅ | QLT-01 done (CI results in the PR body; text only). QLT-02 and STD-02 → #13. STD-01 is accepted on docs PR #94 (ruling 3) |
| G5 (on record) | Build, lint, tsc, tests | | ✅ on CI | No locked local chain ran (the build lock was held by NUT-116 QA). CI 50942015051 on `3517626` is the G5 evidence: prettier, lint, `tsc`, migration drift, `npm test` 5,378 passed / 0 failed (192 files) against PostgreSQL 17, build, build trace. CI is the better evidence for a change with no source edit (D-052 (3), D-024 (6)) |
| G7-1 | Every expected-fix item verified | ✱ | ✅ | EF-1..EF-6 pass. The control audit of `master`'s lockfile fails with 2 high (GHSA-f763-mv98-7rv9), and the head reports 0 locally and in CI, so the change is what clears it. `npx prisma validate` passes; provider is `postgresql`. No audit waiver, and `ci.yml:196` is unchanged |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | No defect raised. DEF-042 is fixed by this PR |
| G7-3 | Regression recorded and green | ✱ | ✅ | CI 50942015051: all 4 jobs success. Chromium e2e 710 + 710 passed, including the first-load JS budget tests. Security job: Gitleaks, `npm audit` 0, Semgrep. D-022 (1) Firefox and WebKit: not applicable (ruling 1) |
| G7-4 | Exploratory | | ✅ | 15-minute charter on the override being bypassed, dropped or widened. One hoisted copy; the removal trigger is tracked on #13 |
| G7-5 | Accessibility | | n/a | No UI |
| X-1 | Rulings applied | | ✅ | D-022 (1) scope; D-052 (3); D-060 (3); D-062 (7) |

**Rulings (D-063)**
1. **D-022 (1) does not apply, so no waiver is needed.** D-022 (1) requires the local three-engine run "on any story that changes UI or e2e specs". This PR changes neither: no `src`, `e2e`, `tests` or workflow file. `mysql2` is a Node database client with no import anywhere in the app, so no browser-facing output can change. CI's build-trace and first-load budget tests pass on the head. The `master` push run 50839382749 on the merge base is green in all 11 jobs. M4 runs Firefox and WebKit on the merge commit itself.
   **Scope (not a precedent):** a dependency change counts as a UI change for D-022 (1) when the package is imported by the app, or ships in the client or server bundle the browser talks to. Examples are `next`, `react`, Radix and shadcn packages, `better-auth`, `@prisma/client` and `pg`. For those, the local three-engine run is required.
2. **QLT-02 and STD-02 → #13.** Add a config test that fails once `prisma` declares `mysql2` ≥ 3.25.0 (and covers `effect`), and list `mysql2` in the #13 body. Due with the next Prisma bump or before G8, whichever is first. SEC-I3 (the exact pin holds back later `mysql2` fixes) rides on the same trigger.
3. **STD-01: architecture v1.0.28 §11 is accepted on docs PR #94; no separate docs PR is needed.** This matches the NUT-98 STD-03 handling: the docs branch is where architecture changes live until the sprint docs PR merges, and the override is self-describing in `package.json`. #94 must merge before the Sprint 2 customer review package is written. SEC-I2 / QLT-I1 (the §11 "npm ls single path" wording) is for the architect in the same PR.
4. **Merge order (D-062 P2).** NUT-223 merges first. NUT-98 then merges `master` and re-runs CI. Under D-062 P2, CI green on its new head is sufficient if `master` gained only NUT-223 and docs. NUT-116 does the same; its gate decides any overlap.
   - Whichever of NUT-98 and NUT-116 merges second has gained the other's `src` from `master`.
   - For NUT-98, that is the "anything else" case in D-062 P2, so it comes back to master.
5. **Developers pull and run `npm ci` after this merge (QLT-I4 / PRF-I2).** The orchestrator restates this with the merge notice. Local worktrees keep the vulnerable 3.24.4 until they reinstall.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** CI run 50945019243 on the exact head `322fef7` is green in all 4 jobs at the moment of merge, with `security` reporting `npm audit` 0 (D-060 (3)). If the head moves, `git diff 3517626 <head> -- . ':!docs'` must stay empty and CI must be green on the new head; otherwise come back to master.
- **M2:** the consolidated PR comment and the labels `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `fix(deps): pin mysql2 3.27.0 under prisma for GHSA-f763-mv98-7rv9 [NUT-223] (#146)`. The body names D-063, DEF-042 fixed, the D-022 (1) scope ruling, #13 (removal trigger, QLT-02, STD-02) and #94 (architecture §11).
- **M4:** watch the first `master` push run in all 11 jobs. `security` must show `npm audit` 0. A red Firefox or WebKit job caused by this change means revert the two-file change and raise a Sev-2 against NUT-223.
- **M5:** QA moves NUT-223 (and the DEF-042 Bug) to Done. The orchestrator tells the NUT-98 and NUT-116 owners to merge `master` (ruling 4) and every agent to run `npm ci` (ruling 5).

**Accepted as Info, no action:** SEC-I1, SEC-I2 / QLT-I1 (→ #94), SEC-I3 (→ #13), QLT-I2, QLT-I3, QLT-I4 / PRF-I2 (ruling 5), STD-03, STD-04, PRF-I1.
**Risks registered:** none new. RISK-014 / RISK-018: M4 is the all-browser check.
**Decisions recorded:** D-063.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-116 · observability core (Sentry, request ID, redacting logger; C54) · PR #125 — 2026-12-21

- **Decision:** **CONDITIONAL GO**, attempt 1. Pre-merge steps P1 (human `.env.example` confirmation) and P2 (merge `master`; dependency check; CI green on the final head), and P3 if NUT-98 reaches `master` first. Then M1–M5. New conditions C100–C103.
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human input pending:** P1 (Santhosh).
- **Why master and not auto-pass (lean §3.6):**
  - G5 rests on CI;
  - one Sev-4 defect is to be deferred;
  - there are AC rewords and a scope move;
  - mutation runs were denied;
  - a file no agent may read;
  - a code overlap with NUT-98.
- **Artefacts evaluated:**
  - **PR and heads.** [PR #125](https://github.com/sankumar76/Nutrelia-App/pull/125) at head `083b037`, MERGEABLE. The code head is `81d367a`. `git diff 81d367a 083b037 -- . ':!docs'` is empty: only the QA report and DEF-043 were added.
  - **Master.** Merge base `4f0e9bd`. Since then `master` has gained only `0ef617f` (NUT-223).
  - **Reviews** are in `docs/06-reviews/NUT-116/` (consolidated rounds 1 and 2, `9c33eaf`).
  - **QA and Jira.** QA report at `083b037`. Jira comments read: 15605, 15606, 15607, 15612–15615, 15630.
  - **Dependencies.** The PR adds `@sentry/nextjs` 11.27.0, pinned exactly, plus `.gitleaksignore` and `eslint.config.mjs` (`no-eval`).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | security AWC (r2, `8a6223f`); quality AWC (r2, `58c89e7`); standards AWC (r2, `952e1c5`); performance AWC (r1, `c88e29f`; the fix did not touch the client bundle or the hot path) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | QLT-01 (Critical) fixed. QLT-02 and QLT-03 (Critical) closed by the PO and architect rulings (15605, 15606 R2). All r2 tables are 0/0/0 |
| G6-3 | Majors fixed or accepted | | ✅ | QLT-04, QLT-05 = SEC-02 (R1) and STD-01 fixed, and confirmed by the reviewers who raised them |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-R2-02 `auth-login.test.ts:255`; QLT-R2-02 `log-event.ts:28-33` |
| G6-5 | Reviewed code = merged code | | ✅ | Round 2 reviewed the delta `e4a10a6..81d367a`, which includes QA's test commits. After `81d367a` the changes are docs only |
| G6-6 | Minors | | ✅ with deferrals | Round 1 Minors fixed (SEC-01, SEC-03, SEC-04 = QLT-06, STD-03, STD-05). The STD-02 rebuttal is accepted. Deferred to #148 (C103): SEC-R2-01 = QLT-R2-01, SEC-R2-02, STD-12. QLT-R2-02 = STD-11 goes to the NUT-220 DoR |
| G5 (on record) | Build, lint, tsc, tests | | ✅ on CI | **CI 50894794505 on `81d367a` is the G5 round 2 evidence.** It ran lint, `tsc`, `npm test` (218 files, 5,828 passed, 0 failed, coverage 98.48 % statements), build, Gitleaks, `npm audit` and Semgrep, all green. The developer's locked chain was denied and not worked around. Two earlier red runs are explained: 50888007271 on `ae4bb79` was QA's `tsc` errors (TD-5), and 50892116418 on `958f66d` was NUT-12 AC6-05, which expected the old plain-text health line (updated in `81d367a`; quality r2 calls it "equal or stronger"). The other failures in that log are the ruled `test.fail` waivers |
| G7-1 | Every AC verified | ✱ | ✅ | AC-1 to AC-6 PASS, with AC-1 (a), SEC-02 and `no-eval`, on QA's own oracles. Unit acceptance: 200 of 200. QA e2e: 28 of 28. R1 to R5 are re-verified. The ACs are as reworded by the PO (ruling 2). The `.env.example` `SENTRY_DSN=` line is not readable by agents → **P1** |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | Sev-1 0, Sev-2 0, Sev-3 0. DEF-043 (Sev-4, test, NUT-224, #147) is not a NUT-116 defect (ruling 3) |
| G7-3 | Regression recorded and green | ✱ | ✅ under D-035 (2) | D-022 (1) applies: `@sentry/nextjs` is a runtime import (D-063 (1)). Results at `81d367a`, `--retries=0`: Chromium CI 1,455 passed, 11 skipped, 0 failed; Firefox locked, clean run 1,238 / 228 / 0; WebKit locked, clean run 1,205 / 259 / 2, both DEF-043. Earlier runs QA contaminated itself are voided and not counted (transparent, accepted) |
| G7-4 | Exploratory | | ✅ | 40-minute hostile-client and hostile-environment charter; observations O-1 to O-8 |
| G7-5 | Accessibility | | n/a | No UI change. QA-E2 asserts the ID is not rendered |
| X-1 | Mutation evidence | | ⚠️ accepted | Mutation runs were denied and not worked around (D-043 (3)). The equivalent evidence (ruling 4) is accepted |
| X-2 | C54 | | ✅ | (a) is on `master` (NUT-19). (b): the envelope proof with a release set and sessions off passes, and the fallback is accepted by security r2. (c): C83 closed (NUT-214, D-060), so this Sentry PR may merge. Ruling 6 |

**Rulings (D-064)**
1. **G5 round 2 rests on CI 50894794505 on `81d367a`.** This is accepted because it ran the full chain on a Linux runner (D-052 (3)). The two red runs before it are explained and not caused by product code.
2. **AC rewords and the scope move are recorded.**
   - **PO ruling 15605 (a) on AC-2.** `route`, `durationMs` and the opaque user ID leave NUT-116's allow-list and move to **NUT-220** (STORY-01.08c, EPIC-01, v1.0). Nothing produces them yet, and a handle would be personal data.
   - **This is a split inside v1.0, not a cut.** Release scope is unchanged and the points stay 3. NUT-220 is new v1.0 load, counted at the Wed 23 Dec re-forecast (RISK-001 note).
   - **Other rewords.** AC-1: the ID is always generated, never an input (R4), and the ops events use the R5 `OPS_EVENTS` names. AC-5: release-health sessions are off (R1). AC-6: the S6 refusal is the only control for tracing, and a characterisation test pins it (R2). AC-4: R3. PO 15607 records them.
   - The `withErrorBoundary` route boundary stays with NUT-153.
3. **DEF-043 (Sev-4) is deferred and does not block (D-035 (2)), but it now has a due date: C101.**
   - Both failures are in other stories' specs and exercise client-side form code that this branch does not change: NUT-14 AC3-12 hydration race (DEF-008 family, which also recurred in the NUT-98 run, D-062 (2)) and NUT-17 AC2-07 (`count()` without waiting).
   - Both were green on Linux WebKit in the `master` push run on the merge base. AC3-12 passed 5 of 5 alone.
   - AC2-07 failed 1 of 5 alone, on an otherwise idle machine. That makes it a test race, not only machine load, so it is fixed (C101) rather than left to drift.
   - If either fails in a `master` push run, it is a known failure under D-023 (1) and blocks the next merge.
4. **The not-run mutation checks are accepted on equivalent evidence (D-043 (3)); nobody re-runs them in another form.**
   - QA's QLT-04, SEC-01 and the VERCEL session cases failed against `e4a10a6` and pass at `81d367a`.
   - The QA-5.2c control proves the sessions probe can see a `sessions` aggregate.
   - T5 carries 23 must-fail fixtures.
5. **PRF-01 (cold start) is open until H6b → C102.** The local boot samples (2,150 ms without a DSN, 2,113 ms with one) show no regression. The preview figure with a real DSN against the ≤ 3 s target is QA's at H6b.
6. **C54 is met for this PR.**
   - (a) is on `master`; (b) passes; (c) is satisfied because C83 is closed.
   - C54 closes at the squash merge. Its tripwire and envelope test stay on `master` as standing guards, and every later Sentry change still passes them.
   - The `.gitleaksignore` entry is one exact fingerprint for a synthetic value that was removed at the head. Security confirmed it, and it is accepted.
7. **The merge with NUT-98 is a real code overlap.** Both PRs change:
   - `src/proxy.ts`, `src/server/config/env-schema.ts`, `src/actions/auth.ts`, `src/server/services/auth-service.ts`, `README.md`, `.env.example`, `tests/acceptance/nut-12/helpers.ts`, `tests/acceptance/nut-13/static-checks.test.ts`;
   - and `src/actions/auth.test.ts`.

   There is also a requirements question in the proxy. NUT-98 puts the `/dev` gate first and its 401 "depends on nothing in the request". NUT-116 AC-1 says every response carries an `x-request-id`, and QA-E1 checks `/dev/*`. So the architect rules the order and the 401's headers before the second of the two merges (**C100**), and whichever PR merges second follows P3.

**Pre-merge steps**
- **P1 (Santhosh; ask together with NUT-98 P1):** confirm on Jira NUT-116 that the `.env.example` change on this branch (`4df6482`, kept through `9dd72e7`) holds no real value and that `SENTRY_DSN=` is blank or an obvious placeholder. If a real DSN is there, rotate it in Sentry first. Gitleaks green is tool evidence, not a substitute.
- **P2 (developer, then orchestrator):**
  - Merge `origin/master` (with NUT-223 `0ef617f`) into the branch. Never rebase.
  - Then `git diff 81d367a <new head> -- package.json package-lock.json` may show only NUT-223's lines: the `prisma.mysql2` override, the `mysql2` 3.27.0 entry, and `named-placeholders` removed. `@sentry/nextjs` stays 11.27.0, and `npm ls mysql2` shows one 3.27.0 copy.
  - CI must then be green on the exact final head in all 4 jobs, with `npm audit` 0.
  - If `master` gained only NUT-223 and docs, that CI run is sufficient. NUT-223 is dependency-only with no app import (D-063 (1)).
- **P3 (only if NUT-98 is on `master` before this merge; the same applies to NUT-98 if this PR merges first, D-062 P2):**
  1. **C100 ruled.** The merge follows the architect's proxy order.
  2. **`.env.example` conflict.** If git reports a conflict in `.env.example`, the agent stops. Santhosh resolves it, because no agent may read the file.
  3. **Delta re-review.** reviewer-security and reviewer-quality read the merge resolution of the overlap files above. This is a delta review only.
  4. **QA overlap run.** QA runs Firefox and WebKit, `--retries=0`, at the merged head: `e2e/nut-98-*`, `e2e/nut-116-*`, `e2e/nut-13-*`, `e2e/nut-12-ac6-health.spec.ts`, and the auth specs `e2e/nut-17-*`, `e2e/nut-18-*`, `e2e/nut-97-*`. Pass: 0 failed under the D-035 (2) and D-058 (1) rules.
  5. **CI green** on the exact final head.
  6. **Back to master** for a short conversion record before the merge.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** P1 recorded, P2 met (and P3 if it applies), and CI green on the exact final head at the moment of merge (D-060 (3)).
- **M2:** the consolidated PR comment and the labels `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(observability): request ID, redacting logger and Sentry contract [NUT-116] (#125)`. The body names:
  - D-064 and C54 closed;
  - the AC-2 move to NUT-220 and the R1–R5 rewords;
  - DEF-043 deferred (C101);
  - C100–C103 and #148;
  - the not-run mutation checks;
  - the CI G5 evidence;
  - P1's answer.
- **M4:** watch the first `master` push run in all 11 jobs. Watch in particular WebKit NUT-17 AC2-07 and NUT-14 AC3-12 (ruling 3), and the NUT-12 health and `/dev` specs. A red result caused by this change is a Sev-2 against NUT-116.
- **M5:** QA moves NUT-116 to Done. Conditions register: C54 closed, C100–C103 added. The orchestrator tells every worktree to run `npm ci` (a new runtime dependency).

**New conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C100 | solution-architect | architecture §8 "Developer pages" and §9.3; `src/proxy.ts` (the merged result) | Rule the order of the `/dev` gate and the request-ID step, and whether the 401 carries `x-request-id`. Name the tests that change (NUT-98 401-identity checks, NUT-116 QA-E1 `/dev/*`) | Before the second of NUT-98 / NUT-116 merges |
| C101 | qa-engineer (test-only PR); reviewer-quality (delta) | DEF-043 (NUT-224, #147): `e2e/nut-17-qa-journey.spec.ts` AC2-07, `e2e/nut-14-qa-components.spec.ts` AC3-12 | Wait for the state instead of counting at once (AC2-07). Wait for hydration before the label scan (AC3-12). No assertion weakened. Proven by `--repeat-each` on WebKit | Before the Sprint 2 customer review package. Earlier if either goes red in a `master` push run (then it blocks the next merge, D-023 (1)). **Closed 2026-12-22** (D-069 (6) met, run 51166787858; see the C101 closure record) |
| C102 | qa-engineer; Santhosh (sets the DSN, H6b) | preview; NUT-116 PRF-01 | Measure preview cold start before and after a real `SENTRY_DSN` against the ≤ 3 s target; record the result on NUT-116 | H6b, Wed 13 Jan 2027 |
| C103 | developer; solution-architect (STD-12); scrum-master (NUT-220 DoR) | [#148](https://github.com/sankumar76/Nutrelia-App/issues/148); NUT-220 | SEC-R2-01 = QLT-R2-01 `sessions: false` runtime check; SEC-R2-02 non-vacuous old-event assertions; STD-12 architecture tests tree; QLT-R2-02 = STD-11 `LOG_FIELD_NAMES` completeness in the NUT-220 DoR | SEC-R2-01 before H6b or the next `@sentry/nextjs` bump; the rest before G8; NUT-220 at its DoR |

**Accepted as Info, no action:** QLT-10, QLT-11, QLT-R2-03, QLT-R2-04 (architect, `_sentry*`), STD-13..16, PRF-02..05, SEC Info items. QA observations O-1 to O-8. O-8 is a nit for the developer and may ride with #148.
**For other roles (no condition):**
- housekeeper: drop the database `nutrelia_e2e_qa116`.
- developer: the untracked `.claude-npmci.log` from 15424, if still present.

**Risks registered:** none new. RISK-001 note: NUT-220 is new v1.0 load. RISK-018 applies (M4).
**Decisions recorded:** D-064.

---

## Governance record (no gate) — C100 ruled, C98 email-line closure, NUT-98 / NUT-116 merge order — 2026-12-21

- **Recorded by:** master, on the orchestrator's request. **Decision:** D-065.
- **Evidence read first-hand:** architecture v1.0.29 (`7707646`, docs branch): §8 "Proxy order with the request ID" and "Preview outbox"; §9.3 event table rows `email.preview.recipient_refused` and `email.outbox.purge_failed`; §16 "v1.0.29 ruling" (expected resolution of every overlap file, T1–T12) and the §16 role list. Also read the Jira summary of the ruling (NUT-116 15633, 15634; relayed by the orchestrator).

**Condition updates**
| # | Owner agent | Change | Status |
|---|-------------|--------|--------|
| C100 | solution-architect (ruling); developer (NUT-116 merge resolution); reviewer-security and reviewer-quality (P3 step 3) | Ruled in v1.0.29. The proxy runs: nonce and CSP, then the generated request ID, then the `/dev/*` gate as the first decision. The 401 carries a fresh `x-request-id`, and its header set is exact (§8). No AC text changes. | **Ruled.** It **closes at the squash merge of NUT-116** once (a) both P3 delta reviewers confirm that the merged `src/proxy.ts` has the §8 step order and the exact 401 header set, and (b) T1–T4 are green in CI and in the P3 overlap run |
| C98 (STD-01 part) | developer (NUT-116 merge resolution); reviewer-quality (check) | v1.0.29 rewrites the §8 sentence as an event and adds `email.preview.recipient_refused` and `email.outbox.purge_failed` to `OPS_EVENTS`. NUT-116 already moved the four adapter lines to `OPS_EVENTS` (R5). | **Closes at the NUT-116 squash merge** once the merged head has no `console.*` and no free-text `logError` in `src/server/email` or `src/server/services/email.ts`, every email-module log call takes its name from `OPS_EVENTS`, the QA-3.2 / QA-3.3 and nut-13 static scans pass with no allow-list entry added, and T5–T7 assert the new events with the no-address, no-domain, no-subject and no-SQL checks kept. **The rest of C98 stays open on #145:** QLT-11, STD-08, STD-12, STD-13 |
| T10 (part of C100) | developer (NUT-116) | NUT-116's auth-catalogue reader must stop at the §9.3 auth-catalogue end bound. Otherwise `master` turns red when docs PR #94 (architecture v1.0.29) lands | **Required before the NUT-116 merge, whatever the merge order.** It is part of P3 for NUT-116. #94 may merge at any time, and must still merge before the Sprint 2 customer review package (D-063 (3)) |

**Merge order (confirmed)**
1. **NUT-98 (#138) first**, under D-062 alone: P1 (Santhosh's `.env.example` confirmation) and P2 (`master` with NUT-223 merged in, only NUT-223 and docs gained, then CI green on the final head). The NUT-98 branch needs no C100 change.
2. **NUT-116 (#125) second.** It carries the whole P3 resolution of D-064:
   - the §16 v1.0.29 file list;
   - T1–T12, including the edits to NUT-98's own specs (T1–T3, T5–T7). These are other-story test edits, disclosed in the PR. P3 step 3 checks that nothing is weakened: every new assertion adds to an existing one, and the identity check of AC6-15 keeps status, body, `WWW-Authenticate` and `Cache-Control`;
   - T10;
   - any `.env.example` conflict resolved by Santhosh. The expected content is the union of the two blank keys and the SEC-05 line;
   - the delta reviews;
   - the QA overlap run on Firefox and WebKit;
   - CI green;
   - then back to master for the conversion record.
3. **If the order flips** (NUT-116 is ready first), the same resolution moves to NUT-98. D-064 (7) and the NUT-98 addendum (Jira 15632) apply, and T10 still lands with NUT-116.

**Risks:** none new. RISK-023: P3's overlap run is one more locked Firefox and WebKit run, to schedule after the NUT-98 merge.

---
## Governance record (no gate) — Sprint 2 end re-forecast, RISK-001 re-escalation, DEF-044, #94 and lock order — 2026-12-22

- **Recorded by:** master. **Decisions:** D-066 (re-forecast reading, re-escalation, NUT-98 close terms, STORY-13.03, product-manager authority, product-owner rulings recorded) and D-067 (DEF-044 severity and fix terms, #94 M1 terms, lock order). These are not gate decisions. The date and scope question in D-066 (3) is **pending with Santhosh**.
- **Evidence read first-hand:**
  - `docs/05-backlog/sprint-02-reforecast.md` (72eb099)
  - `docs/05-backlog/consistency-report.md` §8.18 (c53630d)
  - `docs/07-qa/defects/DEF-044-…md` (a32a366)
  - `c8-reforecast.md` line 15 and the `sprint-02-plan.md` midpoint section (source of the 1.0 rate)
  - release plan v0.8 §4
  - `ci.yml` triggers on `master`
  - `gh pr view 94`
  - NUT-1 15639, 15652 and 15657

  Dates and P × I were re-checked by Node script. A script found that the "measured 1.0 per calendar day" in D-055 was a rate per effective day; D-066 (2) records the correction.

| Check | Result | Evidence |
|---|---|---|
| RISK-001 / D-055 (4) trigger | ❌ met (5 counts) | Projection Sat 6 to Sun 7 Mar after Thu 4 Mar; buffer 1 to 2 days; raw rate 0.76 to 0.81 per calendar day; pause on 22 Dec; +2.75 stories of new load |
| Re-escalation to Santhosh | ✅ sent | D-066 (3), options A to D; master recommends A with D1 plus an agreed switch at the Sat 2 Jan re-forecast |
| NUT-98 Done | ❌ not Done | DEF-044 open (Sev-2, M4); D-066 (5) and D-067 (2) |
| STORY-13.03 first on Fri 1 Jan | ✅ confirmed | D-066 (6). Exception: a red-`master` fix goes first |
| Product-manager re-slot | ✅ authorised | D-066 (7). Inside the current target; no new date, cut or human-date change |

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C8 (recurring re-forecast) | scrum-master; master | `sprint-02-reforecast.md` | Wed 23 Dec checkpoint run a day early. Trigger met; re-escalated (D-066) | 18:00 Wed 23 Dec addendum; next Sat 2 Jan |
| C104 (new) | product-manager | `release-plan.md`, `prd.md` | Relabel the rate as a planning rate: 1.0 per calendar day is about 1.2 per working day with no more than about 1 day in 6 lost; raw measured 0.76 to 0.81 (D-066 (2), (7)(d)). Re-slot S3 to S9 with the PO sizing; place NUT-220 in S4 to S8 | In this pass, before the Sat 2 Jan re-forecast |
| C105 (new) | scrum-master | `c8-reforecast.md` method; each re-forecast | Report the raw calendar rate, the working-day rate and the pause share separately, and project at the raw rate as well as the planning rate (D-066 (8)) | From Sat 2 Jan |
| C8 (STORY-13.03 slot) | scrum-master; product-owner | S3 plan | First developer slot Fri 1 Jan, Ready during S3 (D-066 (6)) | On `master` by Tue 5 Jan; a miss is escalated at once |
| DEF-044 / NUT-225 | developer; qa-engineer; four reviewers | `fix/NUT-225-outbox-spec-isolation`, #149 | Test-only fix forward on the D-067 (2) terms (a) to (g) | First lock slot; NUT-98 closes after M4 green |
| #94 M1 | orchestrator | PR #94 | D-067 (3) (a) to (d) | Before the NUT-225 merge if ready; otherwise after it |

**Risks:** RISK-001 note: stays P5 × I4 = 20 🔴. RISK-023 P4 to P5 → 20 🔴 (a further pause; no lever in place). RISK-018 note (shared-database cause class), unchanged at 9 🟡. RISK-008 unchanged at 9 🟡. No new risk.
**Follow-ups for other roles:**
- **product-manager:** C104 and D-066 (7).
- **scrum-master:** C105; record NUT-219 = 5 and NUT-220 = 3 in the S3 plan; STORY-13.03 slot.
- **solution-architect:** confirm that H6b does not need NUT-220's fields (D-066 (7)(c)).
- **qa-engineer:** `follow-up` issue for the `nut-13-dev-outbox` cross-file race (D-067 (2)(c)).
- **orchestrator:** route D-066 (3) to Santhosh through the coordinator; apply the lock order and the #94 terms; 16:00 Wed 23 Dec package go or no-go with master.

## Governance record (no gate) — D-066 (3) decided: option B, re-dating authority (D-068) — 2026-12-22

- **Recorded by:** master. **Decision:** D-068 (Santhosh's choice of D-066 option B, relayed by the coordinator through the orchestrator; ledger `aa41d5f`). Not a gate decision.
- **Evidence read first-hand:** release plan v0.9 and PRD v0.13 (`a7306cc`); architecture v1.0.30 §9.3 (`755c359`); D-053, D-055, D-066, D-067; RISK-001, RISK-008, RISK-023; conditions C46, C95, C102, C103, C104, C105. Dates by Node script (0.8 per day on 73.25 stories from Thu 24 Dec gives Thu 25 Mar; 0.78 gives Sat 27 Mar; 0.76 gives Tue 30 Mar). P × I re-checked by script.

| Check | Result | Evidence |
|---|---|---|
| Santhosh's answer to D-066 (3) | ✅ option B | Relayed (not first-hand); `project-state.md` activity line `aa41d5f` |
| New G8-ready date matches the record | ✅ | 0.8 per raw calendar day is inside the measured 0.76 to 0.81 (D-066 (1)); script gives Thu 25 Mar |
| Buffer | ⚠️ thin | 3 days (Fri 26 to Sun 28 Mar) cover down to about 0.78 per day only |
| C104 | ✅ closed | Release plan v0.9 line 12; PRD v0.13 lines 5 and 286; NUT-220 in S4 |
| D-066 (7)(c) H6b / NUT-220 assumption | ✅ confirmed | Architecture v1.0.30 §9.3 "H6b and the target set" |
| S9 overload figure | ✅ corrected | 3.25 over the cap (2.25 if NUT-98 closes), not about 2.75 (release plan v0.9 §3) |

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C104 | product-manager | `release-plan.md` v0.9, `prd.md` v0.13 | Rate relabelled, re-slot on 73.25, NUT-220 in S4 | **Closed** 2026-12-22 (`a7306cc`; D-068 (6)(b)) |
| C106 (new) | product-manager | `release-plan.md` v1.0, `prd.md` | Re-date per D-068 (1), (2)(a) and (3): G8-ready about Thu 25 Mar, Sun 28 Mar at the latest; sprint dates at 0.8 per day; the human and condition dates in (3) by their rules; anchors in (2)(c) kept | Before the Sprint 2 review package goes out if possible (go or no-go 16:00 Wed 23 Dec); at the latest the Sat 2 Jan check |
| C107 (new) | scrum-master with product-owner | sprint calendar, S3 plan, S10 label or split, `c8-reforecast.md` checkpoints | D-068 (2)(b): option (i) recommended; each sprint ≤ 10 stories; no story in the buffer; checkpoints per D-068 (4) | Calendar with the S3 plan (Thu 24 Dec); S10 label or split before the S4 plan is Ready |
| C105 | scrum-master | each re-forecast | Unchanged in content. It first applies at the Sat 2 Jan short check (rate and pause share), then at each full re-forecast | Per D-068 (4) |
| C95 | reviewer-security + master | HS-6 pre-review | Moves from Thu 11 Feb to the S7 end of the re-plan (indicative Wed 24 Feb) | PM rule, D-068 (3)(j) |
| C46, C102, C103 (SEC-R2-01) | as recorded | H6b-tied | Kept at Wed 13 Jan; each follows H6b if D-068 (3)(g) moves it | Re-check at the S3-end re-forecast |
| Conditions due "G8" | as recorded | various | Move with G8-ready to Thu 25 Mar with no edit (D-068 (3)(l)) | G8 |

**Risks:** RISK-001 re-based on Thu 25 Mar; stays P5 × I4 = 20 🔴 (D-053 rule; lower to 4 when the first full re-forecast holds the date). RISK-023 stays P5 × I4 = 20 🔴 (D1 not taken). RISK-008 note, unchanged at 9 🟡. No new risk.
**Follow-ups for other roles:**
- **product-manager:** C106.
- **scrum-master and product-owner:** C107; the Sat 2 Jan short check; STORY-13.03 Fri 1 Jan slot unchanged.
- **product-owner:** the Sprint 2 review package states the new date (D-068).
- **business-analyst:** brief release date (C17).
- **orchestrator:** `project-state.md` Summary "Release target" and the Human actions "Needed by" column per D-068 (3); relay the user-date table to Santhosh.

---

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-224 · DEF-043 (Sev-4, test) WebKit timing races in NUT-17 AC2-07 and NUT-14 AC3-12 (C101) · PR #150 — 2026-12-22

- **Decision:** **CONDITIONAL GO**, attempt 1. Merge only after P1 and P2 and M1–M5 below. New condition C108 (#151).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** "full regression green" is not met at decision time. The `master` push run 50957458704 on `66fddf9` is red on NUT-98 AC6-06 (DEF-044 / NUT-225, a D-023 (1) known failure, D-067), and PR CI `e2e (chromium 1/2)` was still running. The D-022 (1) scope of the engine evidence also needed a ruling.
- **Artefacts evaluated:**
  - [PR #150](https://github.com/sankumar76/Nutrelia-App/pull/150) at head `b0cfd97`, MERGEABLE, base `master`. Merge base = `origin/master` = `66fddf9`.
  - Diff read by master (`git diff origin/master...b0cfd97`): two files only, `e2e/nut-14-qa-components.spec.ts` (+17/-7) and `e2e/nut-17-qa-journey.spec.ts` (+13/-2). It adds an import of the existing `e2e/support/app-ready.ts`, two state waits, a retrying final count and an `expect.poll` with the same predicate and the same `[]`. No `src/`, `e2e/support/`, fixture, global setup, Playwright config, `tests/config/`, workflow or package change. No database write, seed or shared state added.
  - Reviews in `docs/06-reviews/NUT-224/` (consolidated `295315a`): security `ddce34b`, performance `cf3ce26`, quality `56b1bd1`, standards `5b1f6f4`.
  - QA report `docs/07-qa/NUT-224-test-report.md` (`a68adf0`; Jira 15692).
  - PR CI run 51117635824 on `b0cfd97`, read by master with `gh run view`: `security` success 17:04:08Z, `quality` success 17:08:38Z, `e2e (chromium 2/2)` success 17:13:42Z, `e2e (chromium 1/2)` **in progress** at decision time.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | security APPROVE (0/0/0/0/3); performance APPROVE (0/0/0/0/3); quality AWC (0/0/0/2/2); standards AWC (0/0/0/3/4) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All four: 0 Blocker, 0 Critical |
| G6-3 | Majors fixed or accepted | | ✅ | None raised |
| G6-4 | Findings cite file:line | | ✅ | e.g. QLT-01 `nut-17-qa-journey.spec.ts:133-135,140`; STD-03 `nut-14-qa-components.spec.ts:276`; STD-02 names commit `b0cfd97` |
| G6-5 | Reviewed code = merge code | | ✅ | All four reviewed `b0cfd97`, the PR head. P2 re-checks this after the update from `master` |
| G6-6 | Minors placed | | ✅ | QLT-01/STD-01, QLT-02 (+ SEC-I1, PRF-02), STD-03 → #151 (C108). STD-02 → squash message (M3). STD-06 → labels (M2) |
| G6-7 | Process: denied check | | ✅ | The standards reviewer's `npx prettier --stdin-filepath` was denied and not worked around. Not re-run by anyone (no permission laundering). Equivalent evidence: CI `quality` (prettier check, ESLint, `tsc`) success on the exact head, and the author's locked chain ran `prettier --check` and `eslint` on both specs (QA E6) |
| G7-1 | Every expected-fix item verified | ✱ | ✅ | C101's four criteria (wait for state in AC2-07, wait for hydration in AC3-12, no assertion weakened, proven by `--repeat-each` on WebKit) are met: QA §2 E1–E8, §3. Master's own diff read confirms no removed or weakened `expect`, no skip/fixme/only, no sleep, no timeout or retry change; AC2-07 is stricter (pins 2, asserts `aria-invalid` and `type="text"`) |
| G7-2 | No open Sev-1/Sev-2 on this change | ✱ | ✅ | QA raised none. DEF-044 (Sev-2) is open on `master` but belongs to NUT-98 / NUT-225 and is handled by the merge order (P1) |
| G7-3 | Regression recorded and green | ✱ | ⚠️ → condition | Locked runs on a tree identical to `b0cfd97`, `--workers=1 --retries=0` (shown in the JSON): WebKit `--repeat-each=10` 520/520, Chromium 52/52, Firefox 52/52, 0 flaky, 0 retried, 0 skipped. PR CI Chromium full suite: shard 2/2 green, shard 1/2 running → M1. Firefox and WebKit for the unchanged spec files: ruling 2 |
| G7-4 | Exploratory | | ✅ | QA §7, 15-minute charter on waits hiding a fault; no finding |
| G7-5 | Accessibility | | n/a | No UI change; the label and `aria-invalid` intent of both tests is kept |
| X-1 | Rulings applied | | ✅ | D-022 (1), D-023 (1), D-052 (3) and (4), D-063 (1), D-064 (3), D-067 (2)(g) and (4), D-068 (5) |

**Rulings (D-069)**
1. **Auto-pass is not available, and the gate is CONDITIONAL GO, not NO-GO.** Every mandatory item is met on the evidence except the regression item, which waits only on facts outside this PR: one running CI shard and a red `master` that another story is fixing. Those become pre-merge steps.
2. **D-022 (1) for a leaf-spec change: the three-engine run of the changed spec files is the required evidence.** D-022 (1) and D-063 (1) ask for the full suite locally on three engines for any story that changes e2e specs. The purpose of the full run is to catch the effect of a change on code that other specs exercise. Here no shared code moves, so every unchanged spec file runs byte-identical product and test code on all three engines; re-running them would test `master`, which the push matrix does (the D-052 (4) principle: identical code is not re-run). **Leaf-spec scope rule (standing, all of these must hold):** (a) the diff touches only `e2e/**/*.spec.ts` files, and no `e2e/support/`, fixture, global setup, `playwright.config.ts`, `tests/config/`, `src/`, workflow or package file; (b) the changed specs add no database write, seed, cleanup or other state shared across files (master or a reviewer confirms from the diff); (c) the changed spec files run locally on all three engines with `--retries=0` under the build lock, on the exact head or an identical tree; (d) PR CI on the exact head is green (the Chromium full suite, D-052 (3)); (e) M4 is green in all 11 jobs. Any change outside (a) or (b) needs the full three-engine run as written. **This is why NUT-225 still needs the full run** (D-067 (2)(e)): it changes `tests/config/` and the per-worker database harness that every spec uses. PR #150 meets (a) to (c) now; (d) is M1 and (e) is M4. QA's R2 (the proof ran on an idle machine, the failures were under load) is accepted: both fixes wait for state, so load only lengthens the wait, and M4 runs the full suite on Linux WebKit and Firefox. Recommended to qa-engineer: add the rule to `docs/07-qa/test-plan.md`.
3. **No `--repeat-each=30` run is required.** QA's R1 is correct that 10 of 10 alone leaves about an 11 % chance (0.8^10) of missing a 1-in-5 race. The fix is accepted on cause, not on count: no read is left that can precede the settled state, and four reviewers confirm it from the diff. If either target test fails again in any CI-representative run, DEF-043 reopens and D-023 (1) decides from the measured rate whether it blocks.
4. **Merge order: NUT-225 first, then #150 (the orchestrator's proposal, confirmed).** D-022 (1) forbids a story merge into a known-red push matrix, and AC6-06 is a D-023 (1) known failure until NUT-225 lands (D-067). This keeps the D-067 (4) lock order. If NUT-225 has not merged with a green push run by the time the Sprint 2 customer review package is due (C101's due point), the orchestrator brings it back to master with options; #150 does not merge into a red `master` to meet a date.
5. **Minors → one issue, #151 (C108), owner qa-engineer, due with the next change to either spec file or before G8, whichever is first.** It covers QLT-01/STD-01, QLT-02 with SEC-I1 and PRF-02 (the hide-again check), STD-03, and PRF-01/QLT-03 as an optional tidy. Labelled `tech-debt` and `follow-up`. It blocks nothing else. STD-02 is corrected in the squash message (M3).
6. **C101 and DEF-043 close at M4,** when the first `master` push run after the merge is green in all 11 jobs and both target tests pass on WebKit and Firefox (read by test name). The DEF-043 defect file lives on NUT-116's branch (`083b037`); QA updates its Fix and Verification rows there or at that merge. #147 closes with the PR.

**Pre-merge steps (MERGE_POLICY all-auto)**
- **P1:** NUT-225 is merged and its first `master` push run is green in all 11 jobs (D-067 (2)(g)).
- **P2:** update #150 from `master` with a merge commit (no force push, no rebase of the reviewed commit). Then `git diff 66fddf9 <new master> --name-only` must list only `e2e/`, `tests/config/` and `docs/` files (NUT-225 and #94). If so, CI green on the new head is enough (D-067 (4)). If anything else came in (for example NUT-116's `src/`), the two-spec locked run on three engines repeats on the new head and the orchestrator comes back to master. `git diff b0cfd97 <new head> -- e2e/nut-14-qa-components.spec.ts e2e/nut-17-qa-journey.spec.ts` must be empty unless a conflict was resolved, and a conflict resolution goes back to quality and QA as a delta.

**Merge steps**
- **M1:** PR CI on the exact merge head is green in all 4 jobs, checked by job name (`quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`), not only the roll-up. This applies to run 51117635824 on `b0cfd97` and again to the run on the P2 head. A red shard is read by test name before any judgement (QA R5).
- **M2:** consolidated PR comment; labels `ai-delivery`, `test`, `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass` (STD-06).
- **M3:** squash title `test(e2e): wait for settled state in AC2-07 and AC3-12 specs (DEF-043) [NUT-224] (#150)`. The body says `waitForAppReady` is added at the AC3-12 call site, before `waitForHydration` (STD-02), and names D-069, C101, `Closes #147` and #151.
- **M4:** watch the first `master` push run after the merge in all 11 jobs, with both target tests read by name on WebKit and Firefox. A red engine job caused by this change means revert the two-file change and a Sev-2 against NUT-224 (as every story gate since D-022). A failure of either target test reopens DEF-043 (ruling 3).
- **M5:** after M4, QA moves NUT-224 (and the DEF-043 Bug) to Done; the orchestrator records C101 and DEF-043 closed.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C108 | qa-engineer | #151; `e2e/nut-17-qa-journey.spec.ts`, `e2e/nut-14-qa-components.spec.ts` | QLT-01/STD-01, QLT-02 + SEC-I1 + PRF-02 (hide-again check), STD-03; PRF-01/QLT-03 optional. Nothing weakened; leaf-spec rule for the evidence | Next change to either spec file, or before G8, whichever is first |

**Accepted as Info, no action:** SEC-I2, SEC-I3, PRF-03 (`workers` not pinned; no effect on these waits), QLT-04, STD-04, STD-05 (file over 400 lines on `master` already; a split here would break D-017), STD-07.
**Risks registered:** none new. RISK-018: M4 is the all-browser check. Watch item: C101's due point depends on NUT-225 (ruling 4).
**Decisions recorded:** D-069.
**Rationale:** the change is two leaf spec files that replace instant reads with state waits and keep every assertion; four clean reviews and an independently checked three-engine run support it. The only gaps are a running CI shard and a red `master` owned by another story, so the gate passes with those as pre-merge steps rather than a round trip.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-225 · DEF-044 (Sev-2, test) NUT-98 QA outbox specs isolated per worker (master red on AC6-06, D-067) · PR #152 — 2026-12-22

- **Decision:** **CONDITIONAL GO**, attempt 1. Merge after M1–M5 below. New conditions C109 (#156), C110, C111 (#154).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** one Major (PRF-03) needed an explicit acceptance, the Firefox leg of the D-067 (2)(e) run has 8 failures that needed a classification ruling, and `master` is still red (push run 50957458704 on `66fddf9`, DEF-044).
- **Artefacts evaluated:**
  - [PR #152](https://github.com/sankumar76/Nutrelia-App/pull/152) at head `61b607308ca238f911ab2e55c677898fadbf4f93`, OPEN, MERGEABLE, base `master`; merge base `66fddf9`; `origin/master` = `92e683b` (`git diff --name-only 66fddf9 origin/master` lists `docs/` files only, read by master).
  - Diff read by master (`git diff origin/master...61b6073`): `e2e/nut-98-qa-dev-gate.spec.ts` (+12/-5), `e2e/nut-98-qa-dev-render.spec.ts` (+13/-5), new `tests/config/e2e-outbox-isolation-guard.test.ts` (+70). Removed lines are the `clearOutbox`/`seedOutbox` import and calls, one comment and `server.stop()`; added lines are `createScratch()`, the two `DATABASE_URL*` overrides, `scratch.seed`, `scratch?.drop()`, `test.setTimeout(120_000)` in each `afterAll` and comments. No `expect(` line in either spec is added, removed or changed; no skip, fixme, fail or only. Neither NUT-19 spec imports anything this PR changes or uses (`nut-19-qa-age-gate`: axe, `en.json`, `age-oracle`, `app-ready`; `nut-19-age-gate`: `en.json` and its own helpers).
  - Reviews in `docs/06-reviews/NUT-225/` (consolidated `ac8814c`): security `cbbd7aa`, quality `5dac985`, standards `f2ffeb4`, performance `626d552` (revised).
  - QA report `docs/07-qa/NUT-225-test-report.md` (`eb921e8`; Jira 15704).
  - PR CI run 51124160365 on `61b6073`, read by master with `gh run view`: `quality` success (17:32:50–17:36:15Z), `security` success, `e2e (chromium 1/2)` success (5m01s), `e2e (chromium 2/2)` success (17:36:23–17:56:08Z, 19m45s; see PRF-03).
  - Issues read: #149 (DEF-044), #154, #155, #75 (DEF-023).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | security AWC (0/0/0/1/3), quality AWC (0/0/0/3/3), standards AWC (0/0/0/2/2), performance AWC (0/0/1/0/2) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All four: 0 Blocker, 0 Critical |
| G6-3 | Majors fixed or accepted | | ✅ accepted | PRF-03 (CI workflow, not this diff) accepted for this PR with C109 / #156 (ruling 3) |
| G6-4 | Findings cite file:line | | ✅ | e.g. QLT-01 guard `:19-29, 32-35`; SEC-01 `e2e/support/outbox-db.ts:17, 27`; STD-01 render `:52`; PRF-03 `ci.yml` step "Install Playwright browsers" |
| G6-5 | Reviewed code = merge code | | ✅ | All four reviewed `61b6073`, the PR head |
| G6-6 | Minors placed | | ✅ | QLT-01..03, SEC-01, STD-01, STD-02 → #154 (C111). Info items listed in consolidated, no action |
| G6-7 | D-067 (2)(a)–(c) | ✱ | ✅ | (a) scope and (b) nothing weakened: master's own diff read, as above, and all four reviewers. (c) guard red then green: QA §2 (3 failed / 7 passed on the pre-fix specs, 10 of 10 at head); quality reproduced the red independently. Allow-list = `nut-13-dev-outbox` only. Follow-up issue exists (#154; ruling 4) |
| G7-1 | Every expected-fix item verified | ✱ | ✅ | QA §6: per-worker migrated database, server on it, seeded through it, dropped in `afterAll`, DEF-041 skipped-engine guard kept; no scratch database left (87-name list identical before and after) |
| G7-2 | No open Sev-1/Sev-2 on this change | ✱ | ✅ | QA raised none. DEF-044 itself is verified fixed on this head; it closes only at M4 |
| G7-3 | Regression recorded and green | ✱ | ⚠️ → C110, M4 | Vitest 6,025 / 6,026 passed (1 todo); lint, tsc, build exit 0; D-067 (2)(d) 130/130 twice (9/130 failed before the fix); Chromium 1,459/0; WebKit 1,215/0; **Firefox 1,238 / 8 failed**, all in two NUT-19 age-gate specs, 40/40 on a locked `--workers=1` re-run (ruling 2). PR CI green in all 4 jobs. `master` push matrix: M4 |
| G7-4 | Exploratory | | ✅ | QA §7 (read-only review of the diff and runs; skipped-engine `afterAll` does not throw) |
| G7-5 | Accessibility | | n/a | No UI change; the render spec's axe cases pass on all three engines |
| X-1 | Rulings applied | | ✅ | D-022 (1), D-023 (1), D-024 (7), D-035 (2), D-052 (3), D-066 (5), D-067 (2), D-069 (4) |

**Rulings (D-070)**
1. **CONDITIONAL GO, not auto-pass and not NO-GO.** Every mandatory item is met on the evidence. The open points are an accepted Major on the workflow, a classified Firefox load cluster in files this PR does not touch, and the M4 check of a `master` that this PR is meant to turn green. None of these is fixed by another round on this PR.
2. **The 8 Firefox failures do not void D-067 (2)(e); it is met, with C110.** (e) requires the full suite on three engines with `--retries=0` on the fix head, and that run was made (`config.workers` 2, `retries` 0, no retried test, `errors: []`, per QA §4). Its purpose is to catch an effect of this change on code other specs use. The 8 failures are not such an effect: (i) they are in `nut-19-age-gate.spec.ts` and `nut-19-qa-age-gate.spec.ts`, which import nothing the PR changes or uses and never touch the outbox; (ii) 7 are bare 30 s test timeouts, and the eighth is a 5 s URL wait that received the intermediate `/diary` redirect, the "register/login load waits" class in the D-052 (3) rule; (iii) both files passed 40 of 40 on a locked Firefox re-run at `--workers=1`, so no case is deterministic; (iv) the run was not CI-representative (D-023 measurement rule, NUT-15 gate): it was the second engine of a 2 h 17 min chain, under the coordinator's low-memory WARN, with free commit memory down from 8.2 to 5.2 GB; (v) `nut-19-qa-age-gate` is already in DEF-023 scope (C61, D-035 (2)), and the last green `master` push run (50946859646) passed both files on Firefox. The D-052 (3) re-run-alone rule is therefore applied to Firefox as well as WebKit. **Condition C110:** QA adds the 8 test names (Firefox; `nut-19-age-gate` AC-2/AC-8 and the 7 `nut-19-qa-age-gate` cases, with this run and the 40/40 re-run) to the DEF-023 scope on NUT-96, #75 and the DEF-023 defect file, before M5. **Guardrail:** this classification covers local runs only. If any of the 8 fails in an M4 Firefox job, it is not deferred under DEF-023: D-023 (1) applies (one re-run, read by test name; a second failure makes it a known failure, `master` stays red, the orchestrator comes back to master).
3. **PRF-03 does not block #152; accepted as a separate chore, C109, GitHub #156.** The §9.2 rule records a Major on the story whose job crosses the Act line, and the reviewer did so correctly, but the cause is an `apt-get` mirror stall of 13m21s in `playwright install-deps` (22.2 MB at 29.3 kB/s); the tests took 5m15s and the same step took 8 s on shard 1/2. Holding a test-only fix for a workflow weakness would keep `master` red for no gain. **C109:** solution-architect sets the rule in architecture §9.2 (install step bounded with `timeout-minutes: 5`, one retry, no per-job `apt-get` download through a package cache or the Playwright container image pinned to the installed `@playwright/test` version; the job `timeout-minutes: 20` is kept, not raised), then the developer changes `ci.yml` in its own PR with the normal review cycle. **Due:** before the first Sprint 3 story PR merges to `master`, and no later than Wed 30 Dec 2026. **Trigger:** if the install step again takes more than 5 minutes in any run before C109 lands, C109 blocks the next story merge. **M4 rule for an install-step stall (until C109 lands):** a job that fails or is killed while a setup step before the Playwright test step is still running, or whose log shows the install step over 5 minutes, is an infrastructure failure with no test evidence. The orchestrator may re-run it; such re-runs do not use up the D-023 one re-run for test failures; after two infrastructure re-runs of the same job the orchestrator comes back to master.
4. **#154 stays open; #155 closes as a duplicate of #154.** #154 is the earlier issue, already labelled `tech-debt` and `follow-up`, and is a superset: the D-067 (2)(c) nut-13 race plus the review Minors. Before closing #155, the orchestrator adds one comment to #154 that carries #155's two options ((a) scratch database and variant server; (b) assert only on its own rows) and its "blocks nothing unless the race fails (D-023)" line, then closes #155 with reason "duplicate" and a link. **C111:** owner qa-engineer (D-067 (2)(c) names QA), due with the next change to either NUT-98 QA spec, `nut-13-dev-outbox.spec.ts` or the guard, and before G8 at the latest. Nothing weakened; the guard's allow-list becomes empty when nut-13 moves. QA's report cites #155; the gate record maps it to #154, and no report edit is needed.
5. **Merge order and NUT-224.** NUT-225 merges first; D-069 P1 is met only when M4 below is green. Then #150 follows D-069 (4) P2.

**Merge steps (MERGE_POLICY all-auto)**
- **M1:** PR CI on the exact merge head green in all 4 jobs by name. Met for run 51124160365 on `61b6073` (read by master). If the head moves for any reason, the new head needs its own green run, and any change outside a merge of `docs/`-only `master` commits comes back to master.
- **M2:** the orchestrator posts the consolidated PR comment (`summary` style; none is on the PR yet, only QA's); labels `ai-delivery`, `bug`, `test`, `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `fix(e2e): isolate NUT-98 QA outbox specs per worker (DEF-044) [NUT-225] (#152)`. Body: one scratch database per worker for the two NUT-98 QA specs plus the guard test; names D-067, D-070, C109–C111; `Closes #149`; refs #154 and #156; ends with the session attribution line.
- **M4:** watch the first `master` push run on the squash commit, all 11 jobs. Read by test name: AC6-06 (gate spec) on Chromium, and AC3-11, AC3-12, AC6-18 (render spec) on all three engines. A failed test step gets one re-run under D-023 (1); an install-step stall follows ruling 3. If AC6-06 or another NUT-98 QA test fails again, DEF-044 reopens as Sev-2 and the orchestrator comes back to master (no revert: reverting restores the race). Any other red engine job caused by this change is a Sev-2 against NUT-225. A Firefox NUT-19 failure follows ruling 2.
- **M5:** after a green M4 and C110, QA moves NUT-225 (DEF-044) to Done, and NUT-98 to Done under D-066 (5). The orchestrator records DEF-044 closed and starts D-069 P2 for #150.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C109 | solution-architect (rule, architecture §9.2), then developer (`ci.yml`) | #156; `.github/workflows/ci.yml` "Install Playwright browsers"; architecture §9.2 | `timeout-minutes: 5` on the step, one retry, no per-job `apt-get` download (package cache or pinned Playwright image); job timeout kept at 20. Evidence: one PR run and one `master` push run green with the step time read per job | Before the first Sprint 3 story merge to `master`, at the latest Wed 30 Dec 2026; earlier (next story merge) if the step exceeds 5 min again |
| C110 | qa-engineer | NUT-96; #75; `docs/07-qa/defects/DEF-023-*.md` | Add the 8 Firefox NUT-19 test names from the NUT-225 run (`eb921e8` §5) with the run and the 40/40 `--workers=1` re-run to DEF-023's scope | Before M5 |
| C111 | qa-engineer | #154; `e2e/nut-13-dev-outbox.spec.ts`, the guard, both NUT-98 QA specs, `e2e/support/outbox-db.ts` | nut-13 race (D-067 (2)(c)) plus QLT-01..03, SEC-01, STD-01, STD-02; nothing weakened | Next change to any of those files, or before G8, whichever is first |

**Accepted as Info, no action:** STD-03 (architecture e2e sentence at its next edit; solution-architect may fold it into the C109 edit), STD-04, SEC-02 to SEC-04, PRF-01, PRF-02, QLT-04 to QLT-06. The security report's line counts (+17/+18) differ from GitHub's (+12/+13); the content is the same and nothing turns on it.
**Risks registered:** none new. RISK-018 note (a third cause class: CI infrastructure stalls, mitigated by C109); score unchanged, 3 × 3 = 9 🟡.
**Decisions recorded:** D-070.
**Rationale:** a test-only fix that keeps every assertion, removes the shared-table race with a per-worker database, and adds a guard that is shown to fail on the old code. Four clean reviews, a repeat-each proof that reproduced the failure before and not after, and a three-engine run whose only failures are known load timeouts in unrelated files. The gaps left are owned and dated, and M4 is the decisive check.

---

## Governance record (no gate) — C101 closed, D-069 (6) met (NUT-224 · DEF-043) — 2026-12-22

- **Recorded by:** master, on the orchestrator's brief. **Decision:** none new; this records that the closing condition fixed in advance by D-069 (6) is met. Not a gate decision.
- **Evidence read first-hand:**
  - `gh pr view 150`: MERGED, squash commit `23556ab70fbf839efacd75f54fe324f8a15a9438`, on `origin/master`.
  - `gh run view 51166787858` (first `master` push run after the merge, head `23556ab`): `completed` / `success`, all 11 jobs `success` by name: `quality`, `security`, `e2e (chromium 1/2, 2/2)`, `e2e (firefox 1/4..4/4)`, `e2e (webkit 1/3..3/3)`.
  - Job logs, both target tests read by name, one `✓` line each and no `(retry #1)` line: NUT-17 AC2-07 (`nut-17-qa-journey.spec.ts:121`) on WebKit job 158028421388 (937 ms) and Firefox job 158028421376 (2.0 s); NUT-14 AC3-12 "autocomplete attributes and no placeholder-only labels" (`nut-14-qa-components.spec.ts:263`) on WebKit job 158028421417 (1.0 s) and Firefox job 158028421404 (703 ms). This matches QA's M5 in `docs/07-qa/NUT-224-test-report.md` §10 (`491c739`).
  - QA M5 (`491c739`): NUT-224 Done; DEF-043 Verified and Closed; #147 closed by the merge.

**Condition updates**
| # | Owner agent | Artefact | Change | Status |
|---|-------------|----------|--------|--------|
| C101 | qa-engineer; reviewer-quality | `e2e/nut-17-qa-journey.spec.ts` AC2-07, `e2e/nut-14-qa-components.spec.ts` AC3-12 (PR #150, `23556ab`) | All four D-064 (3) criteria met at the gate (D-069, G7-1). D-069 (6) met: M4 run 51166787858 green in all 11 jobs, and both target tests pass on WebKit and Firefox with no retry | **Closed 2026-12-22**, before its due point (the Sprint 2 customer review package) |
| DEF-043 | qa-engineer | DEF-043 Bug; `docs/07-qa/defects/DEF-043-*.md` | Verified and Closed by QA M5 | **Closed** (`491c739`) |
| C108 | qa-engineer | #151 | Unchanged | Open (next change to either spec file, or before G8) |

**Still standing (D-069 (3)):** if either target test fails again in a CI-representative run, DEF-043 reopens and D-023 (1) decides from the measured rate whether it blocks.
**Risks:** none new. RISK-018: the C101 watch item (due point dependent on NUT-225, D-069 (4)) is resolved; score unchanged.
**Follow-ups for other roles:** orchestrator — drop C101 from the "Still open" line of the resume point in `docs/project-state.md`; qa-engineer — the DEF-043 file add/add clash with the NUT-116 branch keeps the closed (wt-status) version, as QA noted.

## Governance record (no gate) — Sprint 2 review package (NUT-148): write now, post with pending items (D-072) — 2026-12-22

- **Recorded by:** master, on the orchestrator's brief (NUT-148 15747) after the coordinator relayed the user's RESUME. **Decision:** D-072, GO to write the package now. The CR request may be posted once P1 to P5 hold. Not a gate decision; the CR gate opens when the request is posted and stays open until Santhosh answers (D-003).
- **Evidence read first-hand:** `consistency-report.md` §8.18.4 and §8.19.4; `docs/07-qa/sprint-02-regression.md` (8d368f4); `NUT-115-test-report.md` C86 section; gate-log C69 (amended) and C86 (2026-12-16); `gh pr view 94` (MERGED 17:39Z, `92e683b`); `origin/master` tip `23556ab`; Jira: NUT-98, NUT-224 and NUT-225 Done, NUT-96 (DEF-023) open at Low, and no open Bug at High or Highest other than these; NUT-148 comments 15741, 15743 and 15747.

| # | Prerequisite (§8.18.4) | Result | Evidence |
|---|---|---|---|
| 1 | #94 merged | ✅ | `92e683b`, 2026-12-22 17:39Z |
| 2 | NUT-98 Done | ✅ | Jira status Done |
| 3 | C101 closed | ✅ | Governance record "C101 closed", 2026-12-22 |
| 4 | Regression on the increment + C69 SHA | ⚠️ partly | CI 51166787858 green in 11 of 11 jobs on `23556ab`. Local run: 4 e2e cases unclassified, re-runs (a) and (b) pending. No SHA: the fork is at `fa4ef99` |
| 5 | C86 EXP-1..6 | ⚠️ not run | Charters defined; waiting on the user's hold-file action |
| 6 | SM addendum | ⚠️ in progress | Becomes P1 before posting |

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C86 (amended) | qa-engineer | `NUT-115-test-report.md` | Due point moved from "package issued" to "before master records the Sprint 2 CR decision" (D-072 (6)) | Open |
| C69 (amended) | Santhosh; product-owner; qa-engineer | `sprint-02-review.md`; CR record | The package says "preview not yet synced; the build to try is `master` at `23556ab`". Santhosh records the SHA at sync, before the AC-8 steps | Open; at the Sprint 2 CR |
| S2-PKG P1–P5 (new, one-off) | scrum-master (P1); product-owner (P2, P5); qa-engineer (P3); orchestrator (P4) | `sprint-02-review.md`; the CR request | D-072 (4) | Before the CR request is posted |
| S2-PKG re-runs | qa-engineer; product-owner | `sprint-02-regression.md` §4; package Pending lines | (a) and (b) run after the hold is cleared; the D-072 (5) trigger applies | After the user action; before the CR decision |

**Risks:** none new. RISK-006 (rework from a non-blocking CR) unchanged. The pending items are tracked as conditions, not risks.
**Follow-ups for other roles:**
- **product-owner:** write `sprint-02-review.md` now, following D-072 (3).
- **scrum-master:** P1.
- **qa-engineer:** attach the regression evidence as PARTIAL; run (a), (b) and C86 when the hold is cleared.
- **orchestrator:** check P1 to P5, then post the CR request and stop at the CR gate. Drop the 16:00 Wed checkpoint from the resume point.

## Governance record (no gate) — HS-4 incident: unintended Vercel Production build of `master` on the C69 fork sync (D-073) — 2026-12-22

- **Recorded by:** master, on the coordinator's relay of the user's report. **Decision:** D-073. Not a gate decision. HS-4 is **provisionally held**, pending C112. The Sprint 2 CR gate (NUT-148, request 15756) stays open and is not affected.
- **Evidence read first-hand:** `origin/master` tip `23556ab`; `package.json` (`vercel-build` = `node scripts/vercel-build.ts`); `scripts/vercel-build.ts` (`decideBuild`, `runVercelBuild`, `BUILD_STEPS`); `src/server/config/env-schema.ts` (`DATABASE_URL`, `DATABASE_URL_UNPOOLED` required); architecture §9.2, §9.5 (Production Branch row, action 1, Neon on Preview and Development only); D-031 (4), D-034; gate-log C23 (CR-9 and the narrowed row); `sprint-02-review.md` lines on P-6, P-7 and the refusal row. **Relayed only, not verified:** the Production build, its error text, the Branch Tracking value. Master did not see Vercel (D-002a); agents did not touch it.

| # | Item | Status | Evidence / what is still needed |
|---|---|---|---|
| 1 | A Production build of `master` started on the sync and failed with `npm run vercel-build exited with 1` | ⚠️ relayed | Santhosh, via the coordinator |
| 2 | The `vercel-build` script ran (no Build Command override) | ⚠️ relayed | The error text names `npm run vercel-build`; supports H-02 second half; not first-hand |
| 3 | The guard refused it before any database step | ⚠️ to confirm | Exit 1 also follows an env-check failure or a failed step; C112 (a): the log line |
| 4 | No migration ran | ⚠️ to confirm | Follows from (3); C112 (e) |
| 5 | Production has no READY deployment | ⚠️ to confirm | C112 (b) |
| 6 | Branch Tracking reset to `release` before the Preview is created; `release` not created | ⚠️ to confirm | C112 (c) |
| 7 | Cause | ❓ unknown | Second occurrence (D-034). C112 (d) |
| 8 | HS-4 breached? | Provisionally **no** | A refused build serves nothing; confirmed when 3 and 5 hold; pre-ruled outcomes in D-073 (2) |
| 9 | Effect on Sprint 2 CR / D-072 P5 | ✅ none | P5 names `23556ab` and CI run 51166787858 (11 of 11 green), not a deployment |

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (new) | Santhosh (answers); qa-engineer (records); master (confirms) | `docs/07-qa/c23-hosted-checks.md`; `sprint-02-feedback.md` or NUT-148 | (a) refusal log line; (b) no READY Production deployment; (c) Branch Tracking = `release` before the Preview is created, no `release` branch; (d) what it showed before the reset, and push or Redeploy; (e) no migration, Neon still on Preview and Development only | Open; before master records the Sprint 2 CR decision. If carried past it, no further fork sync or deployment until (b) and (c) hold |
| C23 (note) | Santhosh runs, qa-engineer records | `c23-hosted-checks.md` | Not narrowed further. The refusal line is hosted AC-4 evidence (second instance); H-02 still needs the Build Command setting first-hand. Standing pre-sync check added to the owner checklist (D-073 (5)) | Open, H-02..H-08 |
| D-073 (5) (one-off) | product-owner; solution-architect | `sprint-02-review.md`; architecture §9.5 | PO: pre-sync check line; "The Production Branch is `release`" becomes a check; stale "fork is still at `fa4ef99`" clause updated with P-4. SA: §9.5 records the two observations and the pre-sync check | Next pass; not posting-blocking |

**Risks:** RISK-025 new, 2 × 4 = 8 🟡 (Production Branch Tracking outside the app's view; guard is the only control). RISK-020 and RISK-022 unchanged.
**Follow-ups for other roles:**
- **orchestrator:** relay C112 to Santhosh with the steps already given; relay his answers to master; no Vercel action by any agent.
- **qa-engineer:** record C112 (a)–(e) in `c23-hosted-checks.md` when they arrive; file a NUT-12 defect under D-073 (2) (ii) if the line is not the production refusal.
- **product-owner, solution-architect:** D-073 (5).

## Governance record (no gate) — D-073 follow-up: no hosted preview for Sprint 2; the CR goes ahead with items carried (D-074) — 2026-12-23

- **Recorded by:** master, on the coordinator's relay of the user's report and decision. **Decision:** D-074, the delivery lead's decision, recorded. This is not a gate decision. The Sprint 2 CR gate (NUT-148, request 15756) stays open until Santhosh answers (D-003).
- **Evidence read first-hand:** CI run 51166787858 (11 of 11 jobs on `23556ab`, as cited in D-072); `sprint-02-regression.md` at `3d06ad6`: §8 **ACCEPT**, no Sev-1 or Sev-2; `06800e3` (C69 note corrected); `NUT-115-test-report.md` (C86 EXP-1..6); DEF-046 (Sev-4); architecture v1.0.35 §9.5, action 6 step 0; `sprint-02-review.md` (P-5 AC-8 steps, which allow a local build over the user's network; the D-036 Safari line). **Relayed only:** the reset, the hard reload, what Create Deployment offers, and that Branch Tracking showed `master`. Agents did not touch Vercel.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 | Santhosh (answers); qa-engineer (records); master (confirms) | `c23-hosted-checks.md`; NUT-148 | (c) **not met**: after a reset and a hard reload, `master` is still offered only as Production. (d) first half answered: `master`; second half (push or Redeploy) open. (a), (b) and (e) open. Hard stop worded as: no fork sync, Create Deployment, Redeploy or Promote until (b) and (c) hold (D-074 (2)) | Open. **(b) is the re-ruling item** (D-074 (5)): if it is open at the CR answer, the CR is recorded with HS-4 provisional, and (b) must be met before the Sprint 3 CR request is posted; hard limit G8 |
| C69 | Santhosh (runs); qa-engineer (records); product-owner | `NUT-115-test-report.md`; `sprint-02-review.md` | The preview SHA cannot be recorded for Sprint 2. Carried to the first Preview deployment after C112 (b), (c) and the D-074 (3) fix. AC-8 (iPhone and Android tablet; the Android step also confirms DEF-046) is carried with it. NUT-115 is not Customer-accepted until it passes | Open; carried past the Sprint 2 CR |
| C23 | Santhosh runs, qa-engineer records | `c23-hosted-checks.md` | H-02..H-08 due point moved to "before or with the first Preview deployment that carries a Sprint 2 migration" (the sync has happened; no deployment was built) | Open; hard limit G8 unchanged |
| D-036 Safari ring | Santhosh | `sprint-02-review.md` | Carried unchanged | Open |
| D-074 (3) (new, one-off) | solution-architect | architecture §9.5 | Check the cause against Vercel's documentation (hypothesis: a Production branch that does not exist falls back to the default branch). List the fix options with their HS-4 effect. Creating `release` needs a master ruling first | Before the Sprint 3 review package |

**CR recording rule (D-074 (4)):** the Sprint 2 CR decision may be recorded with C112 (a), (b), (d) second half and (e), C69, C23 and D-036 carried. Only NUT-115's Customer-accepted mark waits, on AC-8.
**Risks:** RISK-025 is 3 × 4 = 12 🟡 (was 8). RISK-008 is 4 × 3 = 12 🟡 (was 9). Both triggers fired.
**Follow-ups for other roles:**
- **orchestrator:** relay to Santhosh that C112 (a), (b) and the second half of (d) are still wanted; no Vercel action by any agent.
- **product-owner:** in the package's Pending lines, name the carried items and their new due points (D-074 (4), (6)).
- **solution-architect:** D-074 (3).
- **qa-engineer:** record C112 answers as they arrive.

## Customer Review (CR) — Sprint 2 — APPROVED — 2026-12-23

- **Decided by:** Santhosh, the customer reviewer. **Recorded by:** master (delivery-methods §4); D-075.
- **Answer:** "Sprit 2 review decision - Approved". He gave it in the coordinator session, and the coordinator posted it on his behalf as NUT-148 comment 15769, which master read. No problems, change requests or new ideas.
- **Increment:** `master` at `23556ab`. CI run 51166787858 is green in 11 of 11 jobs. QA regression `3d06ad6` says ACCEPT. There was no hosted preview (D-074).

| # | Check | Result | Evidence |
|---|---|---|---|
| CR-1 | The customer's answer is on record | ✅ | NUT-148 15769: APPROVED. The feedback file is a blank template (not needed) |
| CR-2 | Review package and QA evidence attached | ✅ | `sprint-02-review.md`; `sprint-02-regression.md` `3d06ad6` (ACCEPT) |
| CR-3 | No open Sev-1 or Sev-2 | ✅ | Jira JQL: no open Bug at High or Highest (read at recording) |
| CR-4 | Customer-accepted stories | ✅ 7 of 8 | NUT-97, NUT-98, NUT-107 (with NUT-108), NUT-114, NUT-149, NUT-211 and NUT-214 |
| CR-5 | NUT-115 | ⚠️ Done, not Customer-accepted | Waits for AC-8 (iPhone, Android tablet; C69). C86 met |
| CR-6 | HS-4 | ⚠️ PROVISIONAL | C112 (b) open. Due before the S3 CR request; hard limit G8 (D-074 (5)) |
| CR-7 | Triage of feedback | ✅ nothing to triage | No CHANGES items |
| CR-8 | Next sprint may be planned | ✅ | Order: open defects (DEF-045, DEF-046, NUT-96), then the 6 carried stories, then new stories (D-075 (5)) |

**Carried items**
| # | Owner | Change / what is needed | Due |
|---|-------|--------------------------|-----|
| C112 (a), (d) second half, (e) | Santhosh (answers); qa-engineer (records) | Refusal line; push or Redeploy; no migration and Neon on Preview/Development only | With the Sprint 3 package; hard limit G8 |
| C112 (b) | Santhosh; qa-engineer; master | No READY Production deployment | **Before the S3 CR request is posted**; hard limit G8. Master re-rules if it is still open when the S3 package is opened |
| C112 stop | Santhosh | No fork sync, Create Deployment, Redeploy or Promote until (b) and (c) hold | Standing |
| C69 | Santhosh (runs); qa-engineer (records); product-owner | Preview SHA; NUT-115 AC-8 on the iPhone and the Android tablet (confirms DEF-046) | First Preview after C112 (b), (c) and the D-074 (3) fix (or AC-8 on a local build over his network) |
| C23 | Santhosh runs; qa-engineer records | H-02..H-08 | Before or with the first Preview that carries an S2 migration; hard limit G8 |
| D-036 Safari ring | Santhosh | Date-field focus ring in Safari | Next package that can be tried in Safari; hard limit G8 |

**NUT-246 (#158) merge:** this record blocks nothing. The CR hold ends now. Its story gate, G5, CI on the exact head (D-024 (7)) and D-022 still apply (D-075 (7)).
**Risks:** none new. RISK-025 is 12 and RISK-008 is 12, both unchanged since D-074. RISK-006 (rework from a non-blocking CR) is not triggered: the answer is APPROVED.
**Follow-ups for other roles:**
- **orchestrator:** mark the 7 stories Customer-accepted on the board, and NUT-115 "Done, AC-8 pending". Optionally note "APPROVED, Jira 15769" in `sprint-02-feedback.md`. Start Sprint 3 planning.
- **scrum-master:** `sprint-03-plan.md` in the D-075 (5) order.
- **product-owner:** carry the Pending lines into the S3 package.
- **solution-architect:** D-074 (3) before the S3 package.

## Governance record (no gate) — C112 (a) and (e) closed: hosted production refusal proven for `23556ab` (D-073 follow-up) — 2026-12-23

- **Recorded by:** master, on the coordinator's relay of build log lines that Santhosh pasted from the failed Production build of `23556ab`. They are verbatim except for one omitted npm warning. Master did not see Vercel (D-002a). This is the same evidence standard as the D-034 / D-037 (9) refusal line. Not a gate decision.
- **Lines received** (one unrelated npm warning, `Unknown env config "cache-dir"`, left out):

```
Running "npm run vercel-build"
> nutrelia@0.1.0 vercel-build
> node scripts/vercel-build.ts
vercel-build refuses to run when VERCEL_ENV is production: v1.0 has no production deployment, and migrations must never run there from a build. Nothing was changed.
Error: [BUILD_UTILS_SPAWN_1] Command "npm run vercel-build" exited with 1
```

**The recognition rule (architecture v1.0.35 §9.5 "Production Branch: observations and the pre-sync check", point 3), applied by script:**
| # | Rule | Result | Evidence |
|---|------|--------|----------|
| R1 | Exactly one `vercel-build` line printed by the script | ✅ 1 | The other 4 lines that contain the word are npm and Vercel framing: the `Running` banner, the two `>` npm script echo lines and the exit error. See the wording note below |
| R2 | It starts `vercel-build refuses to run when` and contains `is production` | ✅ | It is byte-identical to `PRODUCTION_REFUSAL` in `scripts/vercel-build.ts` at `23556ab` (lines 24–27, plus " Nothing was changed.") |
| R3 | No line starts `vercel-build: ` | ✅ 0 | The migrate, seed and build chain never started |
| R4 | The exit line belongs to the refusal | ✅ | `exited with 1` comes straight after the refusal line, with no Node error trace |

**Wording note (no effect on the result):** point 3 says "find the lines that contain `vercel-build`. The production refusal is proven when there is exactly one". Read literally, 5 lines contain the word, because npm and Vercel echo the script name. Point 4 shows the intent: "on the production path the script prints one line", and master applied that reading. **solution-architect:** narrow the point 3 wording to the lines the script prints, meaning lines that start `vercel-build ` or `vercel-build:`. Docs only, next architecture pass.

**Rulings:**
1. **C112 (a) is closed:** the production refusal is proven for the `23556ab` Production build. **C112 (e) is closed:** no build step ran, so no `prisma migrate deploy` or seed ran and no database was touched by the build. The guard refuses before `parseEnv`, so the Neon scope played no part in this build. The defence-in-depth half of (e), "Neon still on Preview and Development only", moves to **C23 H-08**, which now also asks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are **not** set for Production.
2. **D-073 (2) (ii) is ruled out.** The guard refused, and no NUT-12 defect is raised. This is the second hosted instance of NUT-12 AC-4, after 2026-12-15.
3. **HS-4 is PROVISIONAL only on C112 (b)**, which asks whether Production has a READY deployment. Nothing else stands between HS-4 and "held". (b) stays due before the S3 CR request, with G8 as the hard limit (D-075 (3)). If (b) shows a READY deployment, D-073 (2) (iii) applies. That deployment would come from a build other than this one, because this build created nothing.
4. **C112 (c) is still not met**, and the stop stands: no fork sync, Create Deployment, Redeploy or Promote until (b) and (c) hold (D-074 (2)). The second half of (d), push or Redeploy, stays open. It is informational and needs no re-ruling.
5. **QA should still record (a) and (e)** in `docs/07-qa/c23-hosted-checks.md`, as D-073 (4) planned, because that file is the hosted-evidence register for NUT-12 AC-4 and C23. The record should hold the five lines above, the R1–R4 results, the build's commit `23556ab` and the relay date. It does not block anything and may wait until the low-memory WARN clears. Due with the Sprint 3 package.
6. The npm warning `Unknown env config "cache-dir"` is a Vercel build-image npm setting, not repo configuration. No finding.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (a) | Santhosh; qa-engineer (records) | `c23-hosted-checks.md` | Refusal proven (R1–R4) | **Closed 2026-12-23.** QA record due with the S3 package |
| C112 (e) | Santhosh; qa-engineer (records) | `c23-hosted-checks.md` | No build step or migration ran. The Neon-scope half moves to C23 H-08 | **Closed 2026-12-23** |
| C112 (b), (c), (d) second half | Santhosh | — | Unchanged | Open. (b) is due before the S3 CR request, hard limit G8. The stop stands until (b) and (c) hold |
| C23 H-08 | Santhosh runs, qa-engineer records | `c23-hosted-checks.md`; S3 package | Adds: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are **not** set for Production | Open; hard limit G8 |
| §9.5 point 3 wording (one-off) | solution-architect | architecture §9.5 | Narrow "lines that contain `vercel-build`" to the lines the script prints | Next architecture pass |

**Risks:** RISK-025 is unchanged at 3 × 4 = 12 🟡. The guard has now been proven twice on hosted Production builds, but P is driven by the setting not holding (C112 (c)), which is unchanged.

## Governance record (no gate) — Rulings on the D-074 (3) findings: Ignored Build Step, the one-time (f1) lift, option (a) (D-076) — 2026-12-23

- **Recorded by:** master, on the coordinator's brief. **Read first-hand:** architecture §9.5 and §16 at v1.0.36 (`88e7407`) and v1.0.37 (`4603dd7`), and NUT-148 15776 (the architect's hand-off). Master did not re-read Vercel's docs (low-memory WARN). The rulings are built so that HS-4 holds even if those docs are wrong. **Decision:** D-076. Master's fallback hypothesis is withdrawn.

| # | Question | Ruling |
|---|----------|--------|
| 1 | May (d) be switched on now, under the D-074 (2) stop? | **Yes.** It is a setting, not a deployment. Reload and confirm it held |
| 2 | Does a CANCELED Production deployment hold HS-4? | **Yes**, like a refused build. It must never be Redeployed or Promoted, and Production must have no READY deployment |
| 3 | One-time lift for (f1)? | **Yes, once**, if: (d) on and verified; the Deployments list is empty (cause A); Git shows the fork; System Environment Variables on; fork `master` ≥ `23556ab`. CANCELED or a point 3 refusal is expected. READY or a `vercel-build: ` line means stop |
| 4 | Option (a)? | **Conditions set, not approved.** Only if B is confirmed and support fails or gives no answer within 7 days, then master confirms in writing. (d) on, branch locked, never pushed |
| 5 | (d) standing; pre-sync line; C59 (d)? | **Yes**, until G8. The pre-sync line is extended. C59 (d) and the package removal line are amended: remove only READY; never delete CANCELED or ERROR |
| 6 | RISK-025 | No change now (12). 8 when (d) is verified and the first Production attempt shows CANCELED. 4 when (c) holds and two syncs are clean |

**Steps for Santhosh (plain language, for relay):**

*Step 1, allowed now (a setting only, nothing is deployed).*
1. Vercel, project `nutrelia`, **Settings > Build and Deployment > Ignored Build Step**: choose **"Only build pre-production"** and click Save.
2. Reload the page (Ctrl+Shift+R). Check that it still says "Only build pre-production". If it has gone back, tell us.
3. Check that **"Enable access to System Environment Variables"** is still on.
4. Do **not** click Create Deployment, Redeploy or Promote, and do **not** sync the fork.

*Step 2, read-only, allowed now. Please answer:*
1. **Deployments** (all environments, all statuses): is the list empty? If not, list each entry: Production or Preview, Ready / Error / Canceled, and the commit. Have you ever deleted deployments? Which ones?
2. **Settings > Environments > Production > Branch Tracking**, after a reload: what does it say? Did Save ever show an error?
3. Has **Settings > Git** ever been disconnected and reconnected, or the project imported again?
4. **Settings > Git > Connected Git Repository**: does it say `sanprojects76/Nutrelia-App`?
5. On 22 Dec, did you click **Redeploy**, or did the build start by itself after Sync fork?
- If a **Production** deployment shows **Ready**: note its time and commit, remove it, and tell us at once. Leave Canceled and Error entries alone.

*Step 3, only if Step 1 held **and** the Deployments list is empty. This is allowed once only.*
1. Deployments > **Create Deployment** > branch `master` > Create. Do this **once**.
2. Wait until it stops. **Expected: "Canceled".** Also fine: "Error" with the build-log line `vercel-build refuses to run when VERCEL_ENV is production…`. If so, copy that line.
3. **Never delete this deployment, and never Redeploy or Promote it.**
4. If it shows **Ready**, or the log has a line starting `vercel-build: `, stop and tell us at once. If it is Ready, note its time and commit, then remove it.
5. Reload, then open Create Deployment for `master` again. **If it now offers Preview:**
   - tick the owner checklist lines (Vercel Authentication on, no links, exceptions or bypass; the HS-6 line);
   - create the Preview of `master`;
   - check that it is listed as **Preview** and **Ready**, and that Production has no Ready deployment;
   - send us the commit (C69).
6. **If it still offers only Production:** stop. Do not try again. Go to Step 4.

*Step 4, if the setting will not stay set (cause B), or Step 3 did not help.* Contact Vercel support (vercel.com/help) with the facts from Step 2. Change nothing else. Do not create a `release` branch unless master confirms in writing.

*From now on, before every fork sync:*
- Branch Tracking says `release`.
- Ignored Build Step says "Only build pre-production".

*After every sync:* the new deployment is Preview, and Production has no Ready deployment. Never delete a Canceled or Error deployment, and never empty the Deployments list.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (b) | Santhosh | Step 2.1 | Met if no Production entry is Ready | Open; before the S3 CR request; hard limit G8 |
| C112 (c) | Santhosh | Step 3.5 or a reload check | Met when Branch Tracking reads `release` and `master` is offered or built as Preview | Open; the D-074 (2) stop ends when (b) and (c) hold |
| C112 (d) second half | Santhosh | Step 2.5 | If he cannot recall, closed as not determinable | Open |
| C59 (d) (amended text) | product-owner | next package; `sprint-02-review.md` line "If you find one, remove it" | Remove only a READY Production deployment; never delete CANCELED or ERROR | Next package |
| Pre-sync line (extended) | product-owner; solution-architect | package owner checklist; architecture §9.5 action 6 step 0 | Adds "Ignored Build Step reads 'Only build pre-production'; never delete a Canceled or Error deployment, never empty the list" | Next package / next architecture pass |
| (d) record | qa-engineer | `c23-hosted-checks.md` | A CANCELED Production entry with no `vercel-build` line is the expected (d) result, recorded under C112 | With the S3 package |

**Risks:** RISK-025 stays at 12 today; the re-scoring steps are noted in the register.

## Governance record (no gate) — C112 (b) met, HS-4 confirmed held; cause A ruled out, (f1) lapses (D-077) — 2026-12-23

- **Recorded by:** master. **Evidence:** Santhosh, relayed by the coordinator, reports that Vercel Deployments filtered to Environment = Production shows **4 deployments, all Error, none READY**. Master did not see Vercel (D-002a). **Decision:** D-077, which amends D-076 (3).

| # | Item | Ruling |
|---|------|--------|
| 1 | C112 (b) | ✅ **Met.** No READY Production deployment |
| 2 | HS-4 | ✅ **Confirmed held.** (a), (b) and (e) are met. The D-075 (3) item is met |
| 3 | Database question for the other Error records | Settled by C23 H-08 ("no DB vars for Production"). Only if H-08 fails are the 4 logs read (D-073 (2) (ii)) |
| 4 | What still stops a sync | **C112 (c) only.** The stop is the delivery lead's own rule |
| 5 | Cause A | **Ruled out:** 4 Production records exist and were not deleted. The (f1) lift of D-076 (3) **lapses unused** |
| 6 | Cause B | **Leading**, not confirmed. **(e) Vercel support** is the next step; (d) stays recommended now |
| 7 | Test sync | **Optional, his choice:** one sync after (d) is verified and the owner checklist is ticked. Outcomes are decided in D-077 (4) |
| 8 | RISK-025 | Unchanged (12). A "Production CANCELED" test result meets the P2 step |

**Steps for Santhosh (plain language, replaces Step 3 of D-076):**
1. **Step 1 is unchanged:** switch on Ignored Build Step "Only build pre-production", Save, reload, and check that it held.
2. **Step 2:** you have answered question 1 for Production (4 entries, all Error). Questions 2 to 5 are still wanted: Branch Tracking after a reload; any Save error; any Git disconnect or reconnect; the connected repository; and Redeploy or sync on 22 Dec. **Do not delete the 4 Error entries.**
3. **Step 3 (old) is cancelled:** do **not** use Create Deployment.
4. **Contact Vercel support** (vercel.com/help). Say that Branch Tracking is set to `release` (a branch that does not exist), yet `master` is still built and offered as Production. Give the facts from Step 2.
5. **Optional test, once, only after Step 1 held:**
   - Before the sync, tick the owner checklist (Vercel Authentication on; no links, exceptions or bypass; the HS-6 line).
   - When a new `master` commit exists upstream, sync the fork once.
   - If the new deployment is **Preview, Ready**: send us the commit. The preview is working again.
   - If it is **Production, Canceled**: the switch worked, but the branch setting is still wrong. Stop and tell support.
   - If it is **Production, Error**: copy the `vercel-build refuses…` line, stop, and tell us.
   - If it is **Production, Ready**: note the time and commit, remove it, and tell us at once.
6. **C23 H-08:** check that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are **not** set for Production. Never paste the values.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (b) | Santhosh; qa-engineer (records) | `c23-hosted-checks.md` | 4 Production entries, all Error, none READY | **Closed 2026-12-23** |
| C112 (c) | Santhosh | Test sync (optional) or support outcome | Unchanged definition | Open; the stop rests on (c) only |
| C112 (d) second half | Santhosh | — | Informational | Open; closed as not determinable if he cannot recall |
| C23 H-08 | Santhosh runs, qa-engineer records | `c23-hosted-checks.md` | Now also settles the database question for the 4 Production Error records | Open; hard limit G8 |
| D-076 (3) (f1) | — | — | **Lapsed unused** (cause A ruled out) | Closed |

**Issues for other roles:**
- **solution-architect:** re-rank the §9.5 causes with this evidence: A is ruled out, B leads. Check whether Vercel's Create Deployment dialog shows the environment from Branch Tracking, or always targets Production. If it always targets Production, the 2026-12-23 dialog observation is not evidence for B, and the D-077 (4) test sync is the better test of (c). Docs only, next pass. Do not wait for it before relaying the steps.
- **qa-engineer:** record C112 (b) (4 Production Error, none READY, relayed 2026-12-23) in `c23-hosted-checks.md` with the S3 package.
- **product-owner:** the next package's owner checklist reflects D-076 (5) and D-077 (4).

## Governance record (no gate) — C112 (d) closed; final owner steps approved for relay (D-078) — 2026-12-23

- **Recorded by:** master, on the coordinator's RESUME (05:12). **Evidence (relayed):** the failed Production build appeared by itself after Sync fork on GitHub, and no Redeploy was clicked. Create Deployment still does not offer `master` as Preview. **Decision:** D-078.

| # | Item | Ruling |
|---|------|--------|
| 1 | C112 (d) | ✅ **Closed.** A push build from Sync fork; the setting in force was `master` (cause B). The Redeploy hypothesis is ruled out |
| 2 | What the stop rests on | **C112 (c) only.** (a), (b), (d) and (e) are closed; HS-4 is confirmed held |
| 3 | Test of (c) | A **Git push** (fork sync) that builds `master` as Preview. The Create Deployment dialog is not the test |
| 4 | Optional test sync | **Still allowed, once**, with preconditions (i)–(v) of D-078 (4). It waits for a new gated upstream commit (`origin/master` = fork = `23556ab` today) |
| 5 | Vercel support | In parallel, with the facts below |

### Final owner steps (approved by master for relay, 2026-12-23)

**What you must not do until we say otherwise:**
- no Create Deployment, Redeploy or Promote in Vercel;
- no deleting deployments;
- no new branches on the fork;
- no Sync fork, except the one test in Step 4.

**Step 1: turn on the Production safety switch** (a setting; nothing is deployed)
1. In Vercel, open project `nutrelia` > **Settings > Build and Deployment > Ignored Build Step**.
2. Choose **"Only build pre-production"** and click **Save**.
3. Reload the page (Ctrl+Shift+R). Check that it still says "Only build pre-production". If it has gone back, tell us.
4. Check that **"Enable access to System Environment Variables"** is still on.

**Step 2: look and report back** (read-only; change nothing)
1. **Settings > Environments > Production > Branch Tracking**, after a reload: what does it say? When you saved `release`, did any error appear?
2. Has **Settings > Git** ever been disconnected and reconnected, or the project imported again?
3. **Settings > Git > Connected Git Repository**: does it say `sanprojects76/Nutrelia-App`?
4. **Settings > Environment Variables:** are `DATABASE_URL` and `DATABASE_URL_UNPOOLED` set **only** for Preview (and Development), and **not** for Production? Answer yes or no. Never paste the values. This is hosted check H-08.

**Step 3: ask Vercel support** (vercel.com/help). Include these facts, and no passwords, keys or variable values:
- Project `nutrelia` (Hobby plan), connected to `sanprojects76/Nutrelia-App`.
- We want `master` to build as **Preview** only. Production Branch Tracking is set to `release`, a branch we have not created yet on purpose.
- Before I reset it on 23 Dec, Branch Tracking showed `master`. I had set it to `release` on 15 Dec.
- On 15 Dec and 22 Dec, a GitHub "Sync fork" push to `master` started a **Production** build by itself. I did not click Redeploy.
- After setting `release` again and hard-reloading, Create Deployment still offers `master` only as Production.
- The project has 4 Production deployments, all Error. None was deleted.
- Questions:
  - Why does `master` stay Production?
  - Does the Production branch have to exist in the repository for the setting to hold?
  - Does Ignored Build Step "Only build pre-production" also apply to Create Deployment and Redeploy?

**Step 4: optional, one test sync only.** Do this only when **all** of these are true:
- Step 1 still shows "Only build pre-production" after a reload.
- Branch Tracking shows `release` after a reload. If not, set it to `release` and reload first.
- You have ticked the owner checklist for this sync:
  - Vercel Authentication is on;
  - no Shareable Links, Protection Exceptions or automation bypass;
  - the login and reset protection line (HS-6).
- We have told you that a new `master` commit is ready upstream. Today there is none, so there is nothing to sync yet.

Then:
1. On GitHub, click **Sync fork** once. Do not click it again.
2. Open the new deployment in Vercel and wait until it stops:
   - **Preview, Ready:** send us the commit. The preview works again.
   - **Preview, Error:** copy the build-log lines that start with `vercel-build`, and send them with the variable names they mention, never the values.
   - **Production, Canceled:** the switch worked, but the branch setting is still wrong. Tell us, and add it to your support request.
   - **Production, Error:** copy the line that starts `vercel-build refuses…` and tell us.
   - **Production, Ready:** note the time and commit, remove that deployment, and tell us at once.

**From then on, before every sync:** Branch Tracking says `release`, and Ignored Build Step says "Only build pre-production". **After every sync:** the new deployment is Preview, and Production has no Ready deployment. Never delete a Canceled or Error deployment.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (d) | Santhosh; qa-engineer (records) | `c23-hosted-checks.md` | Push build from Sync fork, no Redeploy | **Closed 2026-12-23** |
| C112 (c) | Santhosh | Step 4 or the support outcome | Met when a fork sync builds `master` as Preview | Open; the stop rests on it alone |
| C23 H-08 | Santhosh runs, qa-engineer records | Step 2.4 | Unchanged (D-077) | Open; hard limit G8 |

**Issues for other roles:**
- **orchestrator:** tell Santhosh when a gated commit is on upstream `master` (the Step 4 precondition). Until (c) is met, no other Vercel step is relayed.
- **qa-engineer:** record C112 (b) and (d) in `c23-hosted-checks.md` with the S3 package.
- **solution-architect:** the D-077 issue (whether the dialog follows Branch Tracking) and §9.5, which records that the test of (c) is a push. Docs only, next pass.

## NUT-246 (C109) story gate: GO, auto-pass (lean rule)

- **Date:** 2026-12-23 · **Decided by:** orchestrator (lean-delivery §3.6 auto-pass) · **PR:** #158 · **Head:** `9194ca1` (code `a86d596`; QA report `fae50a9` and review files on top, docs only)
- **G5 (orchestrator, `a86d596`):** lint and tsc clean; `npm test` 6,028 passed; the two untouched files that timed out under load passed 62/62 in a locked run (Jira NUT-246 15785).
- **Reviews (`docs/06-reviews/NUT-246/`):** standards AWC (0/0/0, Minor 5), quality AWC (Minor 4), performance AWC (Minor 3), security AWC (Minor 0, Info 5). Zero Blocker/Critical/Major.
- **QA:** ACCEPT for AC-1 to AC-5, 0 defects (`docs/07-qa/NUT-246-test-report.md`, fae50a9). AC-6 is post-merge by the story's own definition (NUT-253), so Done waits for it.
- **Regression:** CI run 51256051118 on `a86d596` green 4/4, plus G5. Merge waits for CI green on the final head (M1).
- **Rebuttals pending:** none.
- **Minors:** all deferred to follow-up issue [#161](https://github.com/sankumar76/Nutrelia-App/issues/161). Every reviewer marked them non-blocking, and a failed cache hit already falls back to the network path. PRF-01 (AC-6 wording) goes to the product-owner before NUT-253 is judged. STD-05 (the architecture 9.2 citation exists only on the docs PR #153) is accepted until #153 merges at Sprint 2 status close.

## Governance record (no gate) — C112 (c) root cause confirmed; option 1 (locked `release` at `23556ab`) approved (D-079) — 2026-12-23

- **Recorded by:** master. **Read:** architecture v1.0.39 §9.5 "C112 (c) root cause and options" (`dfeebbc`; NUT-148 15801), and the relayed Save error.
- **Read first-hand, read-only:**
  - fork `sanprojects76/Nutrelia-App`: **PUBLIC**, a fork; the only branch is `master` at `23556ab`, not protected;
  - `a0e600f` is an ancestor of `23556ab`;
  - upstream `master` is at `1d4b355`: gate-log `738bd2e` auto-pass; PR run 51309534267 success; push run 51311835241 success, 11 of 11.
- **Decision:** D-079.

| # | Question | Ruling |
|---|----------|--------|
| 1 | Cause B confirmed? | **Yes.** Vercel refuses a Production branch that does not exist, so it was `master` all along. D-034's "set `release`" did not take effect (record correction) |
| 2 | Option 1 approved? | **Yes.** D-076 (4) is settled: "support fails" is waived and this record is the written confirmation. One-branch exception to D-078: `release` only, once |
| 3 | Rewording | "`release` exists at `23556ab`, locked; never pushed, synced, merged into, renamed, deleted or Promoted; not built READY in Production until G8 GO and the delivery lead's approval." It amends D-031 (4), D-034 (2), C59 (c), D-076 (4) and the package lines; A-ARCH-07 and §9.5 go to the architect |
| 4 | HS-4 per step; a Production deployment appears | Architect's table accepted. Canceled: leave it, stop, re-rule. Error: copy the line, apply the point 3 rule, stop. Ready: breach; remove it, stop, security review, re-rule |
| 5 | Test sync | Follows option 1. Preconditions in D-079 (5); `1d4b355` is the ready commit. A READY Preview means (c) is met and the stop ends |
| 6 | RISK-025 | Today 12. It goes to 8 when the steps up to Branch Tracking are reported clean, and to 4 when the test sync gives a READY Preview and the next sync is clean |
| 7 | Fork visibility | **PUBLIC** (verified), so the lock is available. Closed |

### Final owner steps for option 1 (approved by master for relay, 2026-12-23)

Do the steps in order. Do each step only once. If anything looks different from what is written here, stop and tell us before you go on.

**Not allowed at any point:**
- Create Deployment, Redeploy or Promote in Vercel;
- deleting any deployment;
- any branch other than `release`;
- pushing to, syncing, renaming or deleting `release` after you create it.

**Step 1: Vercel safety checks** (nothing is deployed)
1. In Vercel, open project `nutrelia` > **Settings > Build and Deployment > Ignored Build Step**. If it is not already set, choose **"Only build pre-production"** and click Save.
2. Reload the page (Ctrl+Shift+R). It must still say "Only build pre-production".
3. Check that **"Enable access to System Environment Variables"** is on.
4. **Deployments**, filter Environment = Production: check that **none is Ready**. The 4 Error entries stay; do not delete them.
5. Tick the owner checklist: Vercel Authentication is on; there are no Shareable Links, Protection Exceptions or automation bypass; and the login and reset protection line (HS-6). Step 2 may build a Preview.

**Step 2: create the `release` branch on your fork**
1. On GitHub, open your fork `sanprojects76/Nutrelia-App` > **Branches** > **New branch**.
2. Name: `release`. Source: `master`. Click Create.
3. Check that `release` is listed at commit **`23556ab`**. If it shows any other commit, stop and tell us.

**Step 3: lock `release`**
1. Fork > **Settings > Branches > Add branch protection rule**. Branch name pattern: `release`.
2. Tick **"Lock branch"** and **"Do not allow bypassing the above settings"**. Leave "Allow force pushes" and "Allow deletions" off.
3. Click Save.
4. If GitHub says branch protection is not available, stop and tell us.

**Step 4: check Vercel, about 5 minutes after Step 2**
1. Open **Deployments**. Expected: nothing new, or a **Preview** for `release`. Leave a Preview alone and never Promote it.
2. If a **Production** entry appears:
   - **Canceled:** leave it. Stop and tell us.
   - **Error:** copy the line that starts `vercel-build refuses`. Stop and tell us.
   - **Ready:** note its time and commit, remove it at once, and tell us. Do nothing else.

**Step 5: point Production at `release`**
1. **Settings > Environments > Production > Branch Tracking**: enter `release` and click **Save**. No error should appear.
2. Reload the page. It must now say **`release`**.
3. If there is an error, or it says `master`, stop and tell us.

**Step 6: check Vercel again**
1. Open **Deployments**. No new Production entry should appear.
2. If one does, follow the Step 4 rules.

**Step 7: report to us**
Tell us the results of Steps 2 to 6: the commit shown for `release`, whether the lock saved, what appeared in Deployments, and what Branch Tracking shows after the reload. **Wait for our go** before Step 8.

**Step 8: the single test sync (only after our go)**
1. Re-tick the Step 1.5 owner checklist for this sync.
2. Open your fork's main page with **`master`** selected. Click **Sync fork > Update branch**, **once**.
3. In Vercel, wait until the new deployment stops:
   - **Preview, Ready:** send us the commit. It should be `1d4b355`. The preview works again.
   - **Preview, Error:** copy the build-log lines that start with `vercel-build`, and send them with the variable names they mention, never the values.
   - **Any Production entry:** follow the Step 4 rules, and stop.

**From then on, every time:**
- **Before a sync:** Branch Tracking says `release`; Ignored Build Step says "Only build pre-production"; `release` is listed at `23556ab` and locked.
- **After a sync:** the new deployment is Preview, and Production has no Ready deployment.
- Never touch `release`, never Promote, and never delete a Canceled or Error deployment.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (c) | Santhosh | Steps 1–8 | Met when Step 8 gives a READY Preview | Open; the stop rests on it |
| C59 (c) | — | — | Reads as amended by D-079 (3). C59's end condition is met when Step 8 gives a READY Preview; the transport switch needs its own instruction | Open |
| A-ARCH-07, §9.5 (one-off) | solution-architect | architecture | D-079 (1) record correction and (3) rewording | Next pass |
| Package lines (one-off) | product-owner | next package | "`release` is listed at `23556ab` and locked"; the extended pre-sync line | Next package |

**Issues for other roles:**
- **orchestrator:** relay Steps 1–7. Give the Step 8 go only after master has read the Step 7 report. Update the C59 note.
- **qa-engineer:** record the Step 4, 6 and 8 results under C112 in `c23-hosted-checks.md`.

## Governance record (no gate) — NUT-116 (PR #125): D-064 P3 met; C100 and the C98 email-line part close at the squash merge (D-065); cleared to merge after M1 — 2026-12-23

- **Recorded by:** master, on the orchestrator's brief. No new decision: this applies the closure criteria of D-064 (7) and D-065 (1)–(3).
- **Evidence read first-hand:**
  - branch `feat/NUT-116-observability-core` (worktree wt-s2-dev7, read-only): `efe1a94` (the master merge with NUT-98 `66fddf9`), `4b6e16f` (QA §10), `2d07837` (DEF-043 status), `b7d9487` (P3 delta reviews and consolidated), `6eef788` (the merge of `master` `1d4b355`);
  - `gh run view 51308203038`: `pull_request`, head `efe1a94`, success; quality, security and e2e Chromium 1/2 and 2/2;
  - `security-p3-delta.md`: APPROVE WITH COMMENTS, 0/0/0/1/8; SEC-P3-I1 proxy order matches §8; I2 the 401 header set; I5 and I6 no scan or allow-list widened;
  - `quality-p3-delta.md`: APPROVE WITH COMMENTS, 0/0/0/2/3; §1 step order PASS; T1–T12 present; 6 email-module log calls all `OPS_EVENTS`; no `console.*` or free-text `logError`;
  - `consolidated-p3-delta.md`;
  - Jira NUT-116 15638 (P1 confirmed), 15636 (P2 at `61a5a30`, CI 50955099086 green), 15786, 15794, 15795, 15796, 15802 (QA overlap ACCEPT, 0 defects);
  - `git diff --name-only efe1a94 6eef788 -- src`: **empty**. The non-doc files changed by the `1d4b355` merge are all inside `master`'s own range `66fddf9..1d4b355`, so the merge is clean and adds nothing of the branch's own;
  - GitHub #148: SEC-P3-01, QLT-01, QLT-02 and QLT-03 recorded.

| # | Item | Result | Evidence |
|---|------|--------|----------|
| 1 | **C100** (D-065 (1)): both P3 delta reviewers confirm the merged `proxy.ts` matches §8; T1–T4 green in CI and in the overlap run | ✅ **Met; closes at the NUT-116 squash merge** | SEC-P3-I1 and I2; quality §1; CI 51308203038; QA §10: Chromium 128/0. T1–T4 are request-level, so engine-independent; Chromium-only is enough. `src/proxy.ts` unchanged since `efe1a94` |
| 2 | **C98, email-line part** (D-065 (2)) | ✅ **Met; closes at the squash merge** | 6 of 6 calls use `OPS_EVENTS`; no `console.*` or free-text `logError`; no allow-list or `.gitleaksignore` entry added (SEC-P3-I6); T5–T7 assert the exact lines with the sentinels kept (SEC-P3-I5). QLT-11, STD-08, STD-12 and STD-13 stay open on #145 |
| 3 | D-064 P1 | ✅ | 15638 (confirmed 2026-12-21; no agent read the file) |
| 4 | D-064 P2 | ✅ | `61a5a30`, CI 50955099086 green |
| 5 | D-064 P3 | ✅ | C100 ruling (v1.0.29); `.env.example` resolved by Santhosh (15786); delta reviews; overlap run (Firefox and WebKit 35/0 each, Chromium 128/0); CI green on `efe1a94` |
| 6 | DEF-043 / C101 | ✅ closed (D-069) | Branch status file corrected (`2d07837`, QLT-04) |
| 7 | New Minors | Accepted, non-blocking → #148 (under C103) | SEC-P3-01 = QLT-02 (exact 401 header set not pinned by a test; code correct); QLT-01 (T3 `String(undefined)`); QLT-03 (T10 bound) |

**Ruling: NUT-116 is cleared to merge once M1 holds.** Nothing else from D-064 stays open before the merge. Merge steps (D-064 M1–M5, restated for the final head):
- **M1:** CI green on the **exact final head** at the moment of merge, either `6eef788` or a later head (D-060 (3), D-024 (7)). If any later head changes `src/`, or changes a test outside `master`'s own range, it comes back to master first.
- **D-022:** the `master` push matrix is not known red at merge time (`1d4b355` push run 51311835241 is green 11/11).
- **M2:** the consolidated PR comment and labels, as in D-064.
- **M3:** squash title `feat(observability): request ID, redacting logger and Sentry contract [NUT-116] (#125)`.
- **M4:** watch the first `master` push run in all 11 jobs, especially the NUT-12 health specs and the `/dev` specs. A red result caused by this change is a Sev-2 against NUT-116 (D-064).
- **M5:** QA moves NUT-116 to Done. **C54, C100 and the C98 email-line part close at the merge.** The orchestrator tells every worktree to run `npm ci`.

The merge deploys nothing, because the fork is stopped under D-078 and D-079.

**Conditions still open after the merge (none merge-blocking):**
- C102: PRF-01 cold start at H6b, Wed 13 Jan.
- C103 / #148: the R2 items plus the new P3 Minors. SEC-R2-01 is due before H6b or the next `@sentry/nextjs` bump.
- NUT-220: the AC-2 fields.
- C98: the remaining parts on #145.

**Issues for other roles:**
- **solution-architect:** SEC-P3-I8. Decide whether §8 should drop `Authorization` from the forwarded headers once the `/dev/*` gate passes. This is defence in depth only, and it does not block the merge.

**Risks:** none new. RISK-018 applies at M4.

## Governance record (no gate) — C109 closed (NUT-246, `1d4b355`); D-070 (3) order rule met — 2026-12-23

- **Recorded by:** master, on the orchestrator's brief. This is a condition closure with no new decision, following the C13 / C22 precedent.
- **Evidence read first-hand:**
  - `ci.yml` at `1d4b355`: "Install Playwright system packages" has `timeout-minutes: 5`; there are two attempts in one 260 s budget, the first capped at 130 s; the apt packages are cached under `~/.cache/playwright-debs`, and the Playwright browsers are cached; the e2e job keeps `timeout-minutes: 20`.
  - PR #158 checks: 4 of 4 SUCCESS.
  - `master` push run 51311835241 (`1d4b355`): success 11/11. The setup log has 9 × `path=network attempt=1 result=ok`, the expected cache miss on the first run.
  - `master` push run 51319540024 (`01f4dcf`): success 11/11. The setup log has 9 × `path=cache attempt=1 limit=130 result=ok`, at 2–32 s, with no network path and no attempt 2.
  - `origin/master` order: `23556ab` (S2), then `1d4b355` (NUT-246), then `01f4dcf` (NUT-116).
- **Relayed and not re-read:** `performance.md` (`c317c87`, `a473297`); NUT-253 comments 15800 and 15811; QA's Done moves (`4552883`, NUT-246 15812); gate-log `738bd2e` (the auto-pass).

| # | C109 criterion (D-070 (3)) | Result | Evidence |
|---|---|---|---|
| 1 | `timeout-minutes: 5` on the install step | ✅ | `ci.yml` "Install Playwright system packages" |
| 2 | One retry | ✅ | Attempt 2 shares one 260 s budget with attempt 1, inside the 5-minute step limit |
| 3 | No per-job `apt-get` download (a package cache or a pinned image) | ✅ | Run 2 took the cache path in 9 of 9 jobs. The network path happens only on a cache miss (run 1, or a new runner image) |
| 4 | Job timeout kept at 20 | ✅ | `timeout-minutes: 20` |
| 5 | One PR run and one `master` push run green, with the step time read per job | ✅ | PR #158 4/4; runs 51311835241 and 51319540024, both 11/11, step lines read per job |

**Rulings:**
1. **C109 is closed** (2026-12-23), well inside its due point of Wed 30 Dec. AC-6 is met under the reworded rule (consistency-report 8.20.13).
2. **The D-070 (3) order rule is met.** NUT-246 (`1d4b355`) was the first Sprint 3 merge to `master`; NUT-116 (`01f4dcf`) came after it. **The interim infrastructure-failure rule** of D-070 (3) and D-071 (B) ("until C109 lands") **ends now.** From now on, D-071 (C) applies: a setup-step failure gets one infrastructure re-run, counted per workflow re-run, and then goes to the solution-architect. D-023 (1) applies to test failures as before.
3. **Residuals (not conditions):**
   - The AWS-runner chromium and webkit cache keys are not saved yet. This is warm-up. If a later run on those runners still takes the network path once the key exists, it is a #161 item.
   - The Edge Runtime build warning is #162, outside C109.
4. **RISK-018: no re-score** (3 × 3 = 9 🟡). C109 removes setup stalls that left M4 jobs with no test evidence, which is noise. RISK-018's event is a cross-browser regression that reaches `master`, and that is unchanged; a note is added. Run 51319540024 is also NUT-116's M4 push run, green 11/11. The orchestrator records that under NUT-116 M5.

**Condition updates**
| # | Owner agent | Artefact | Change | Status |
|---|---|---|---|---|
| C109 | solution-architect; developer | `ci.yml`; architecture §9.2 "Setup-step bound" | All 5 criteria met | **Closed 2026-12-23** |
| D-070 (3) / D-071 (B) interim rule | orchestrator | — | Ends, because C109 has landed; D-071 (C) applies | Closed |

## Governance record (no gate) — D-079 Step 7 report: Steps 1–6 clean; RISK-025 → 8; Step 8 GO at `01f4dcf` (D-080) — 2026-12-23

- **Recorded by:** master, on the orchestrator's relay of Santhosh's Step 7 report.
- **Read first-hand, read-only:**
  - the fork's branches: `master` `23556ab`, not protected; `release` `23556ab`, **protected: true**. The protection detail is not readable with this token.
  - `origin/master` is `01f4dcf`, and push run 51319540024 is green 11/11.
  - `git diff 23556ab 01f4dcf`: no migration, no change to `vercel-build.ts` or `vercel.json`. It adds `@sentry/nextjs` and an optional `SENTRY_DSN`; every other `SENTRY_*` name is refused. There is no Sentry wrapper in `next.config.ts`.
  - PO ticks `98d75c3`.
- **Decision:** D-080.

| # | Question | Ruling |
|---|----------|--------|
| a | C112 (c) met now? | **No.** It is met at Step 8, when the new deployment is a Preview (D-078 (3)) |
| b | RISK-025 | **8 now** (2 × 4), per D-079 (6). It goes to 4 after a READY Preview plus one more clean sync |
| c | Step 8 | **GO.** Expected commit **`01f4dcf`** (gated; push run green). Approved text below |
| d | Pre-sync re-check | Yes, the list in D-080 (5). It now includes **no `SENTRY_*` variable in Preview**. No new variable is needed |
| — | C67 / C69 / HS-6 | C67 variables must still be present. C69: the SHA is recorded at READY. HS-6: the checklist line. Sentry stays inert without a DSN |

### Step 8 (approved by master for relay, 2026-12-23)

**Before you sync, check each of these.** Look at names only, never values.
1. **Settings > Environments > Production > Branch Tracking**, after a reload: it says `release`.
2. **Settings > Build and Deployment > Ignored Build Step**: it says "Only build pre-production".
3. On GitHub, your fork's **Branches**: `release` is listed at `23556ab` with the lock icon.
4. **Deployments**, filtered to Production: none is Ready.
5. **Settings > Environment Variables**, Preview:
   - `RATE_LIMIT_HMAC_SECRET` and `DEV_PAGES_KEY` are there.
   - `EMAIL_TRANSPORT` is still `outbox`.
   - **No variable name starts with `SENTRY_`.**
   If any of this is different, stop and tell us.
6. Tick the owner checklist again for this sync:
   - Vercel Authentication is on.
   - There are no Shareable Links, Protection Exceptions or automation bypass.
   - Login and reset are reachable only behind Vercel Authentication (HS-6).

**The sync (once):**
7. On GitHub, open your fork's main page with **`master`** selected. Click **Sync fork > Update branch**, **once**.
8. In Vercel, open **Deployments** and wait until the new deployment stops. It can take about 5 minutes, because database updates run inside the build.

**What you see, and what to do:**
9. **Preview, Ready, commit `01f4dcf`:** send us the commit. The preview works again. We will then send you the hosted checks and the phone and tablet checks.
10. **Preview, Ready, another commit:** stop and tell us the commit.
11. **Preview, Error,** and the log has `vercel-build stopped before touching the database.`: send us the variable names it lists, never the values. Change nothing until we answer.
12. **Preview, Error,** and the log has lines starting `vercel-build: `: copy those lines and send them. Do not Redeploy or try again.
13. **Any Production entry:**
    - **Canceled:** leave it, stop and tell us.
    - **Error:** copy the line starting `vercel-build refuses`, stop and tell us.
    - **Ready:** note its time and commit, remove it at once, and tell us.
14. **Nothing new after 10 minutes:** tell us, and click nothing.

**Still not allowed:**
- Create Deployment, Redeploy or Promote;
- deleting deployments;
- touching `release`;
- a second sync before we answer.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 (c) | Santhosh | Step 8 | Met when the Step 8 deployment is a Preview | Open; Step 8 is GO |
| C23 H-02..H-08 | Santhosh runs, qa-engineer records | `c23-hosted-checks.md` | Triggered by this sync, which carries Sprint 2 migrations | After a READY Step 8 Preview; hard limit G8 |
| C69 | Santhosh; qa-engineer | `NUT-115-test-report.md` | SHA = the Step 8 commit; then AC-8 on iPhone and Android, which also confirms DEF-046 | After a READY Step 8 Preview |
| C59 | Santhosh | — | The end condition is met at a READY Step 8 Preview. The `EMAIL_TRANSPORT` switch needs its own instruction | Open |

**Risks:** RISK-025 is now 2 × 4 = 8 🟡.


## Governance record (no gate) — D-080 Step 8 result: Preview READY at `01f4dcf`; C112 and C59 closed; C69 SHA `01f4dcf`; final hosted, gate and device check steps (D-081) — 2026-12-23

- **Decided by:** master, 2026-12-23 06:58. Evidence: Santhosh's Step 8 report, relayed by the coordinator (the deployment from the single Step 8 sync is **Preview, READY, commit `01f4dcf`**); product-owner after-sync tick (`0d553f1`, NUT-148 comment 15818). Nothing was seen first-hand in Vercel (NFR-20, D-002a).
- **Master's own checks (read-only, git):** `01f4dcf` is the NUT-116 squash merge on `master`, push CI run 51319540024 green 11/11 (recorded in D-080). `git diff --name-only 23556ab 01f4dcf` touches no page, component, stylesheet, message file, `next.config`, Tailwind or PostCSS file. The changes are server-side only (`src/server/**`, the `src/actions/auth.ts` server action, `src/proxy.ts` request ID, `src/app/api/health`, `src/instrumentation.ts`, `src/sentry.server.config.ts`), plus CI, e2e, README and docs (NUT-246, NUT-116). `vercel.json` sets `regions: ["sin1"]`. `prisma/migrations` holds 6 migrations at `01f4dcf` (4 at `fa4ef99`), the newest `20261215190000_database_timezone_utc`. `/api/health` still answers `{"status":"ok","db":"ok"}` (`src/app/api/health/route.ts:21`). The `/dev/*` gate (C46) and the preview test-address rule (C45) are in `src/proxy.ts` and `src/actions/auth.ts` at `01f4dcf`.

| # | Ruling | Result |
|---|--------|--------|
| 1 | C112 (c): a fork sync builds `master` as Preview | ✅ **Met.** C112 is **closed** ((a)–(e) all met). The D-074 (2) fork-sync stop ends |
| 2 | Standing checks around every fork sync, until G8 | ✅ Confirmed (list below) |
| 3 | RISK-025 | Stays **2 × 4 = 8 🟡**. P1 (4 🟢) after the next clean sync |
| 4 | C69 preview SHA | ✅ **`01f4dcf`**. Device checks on this Preview count for NUT-115 AC-8, DEF-046 and D-036 and stand for the S2 increment `23556ab` (no client-side change between them) |
| 5 | C59 end condition (C45 and the C42 purge on `master` and on a READY Preview) | ✅ **Met. C59 closed.** `EMAIL_TRANSPORT` stays `outbox` until a separate master instruction |
| 6 | H6b monitor bypass | **Allowed** under D-026 (3), D-031 (2) and D-040 HS-6 **once check B1 (C46 on the Preview) is reported Pass**; monitor only, `/api/live` only. Not needed before Wed 13 Jan |

**Standing checks (D-073 (5), D-076 (5), D-079, D-080 (5)), confirmed for every fork sync until G8:**
- **Before each sync:** Branch Tracking reads `release`; Ignored Build Step is "Only build pre-production"; `release` is at `23556ab` and locked; Deployments filtered to Production shows no READY entry; the Preview variables needed by the build are there, `EMAIL_TRANSPORT` is `outbox`, and no variable name starts with `SENTRY_` until the H6b step says so; the owner checklist is ticked (C47 and HS-6: Vercel Authentication on, no Shareable Links or Protection Exceptions, automation bypass only for the monitor and only after B1, login and reset only behind Vercel Authentication).
- **After each sync:** the new deployment is a Preview; Production shows no READY entry. Any Production entry is handled as in D-080 Step 13 (Canceled: leave it and tell us; Error: copy the `vercel-build refuses` line; Ready: note time and commit, remove it at once, tell us).
- **Always:** never delete a Canceled or Error deployment; never Promote; never push to, unlock or build `release`; Create Deployment and Redeploy only where a master ruling names them.
- A fork sync is no longer stopped. Each sync still follows these checks, one sync per orchestrator request.

**Ruling 4 detail (PO question on the "Build to try" row):** the accepted Sprint 2 increment stays `master` at `23556ab` (D-075). The hosted checks and the device checks use the Preview at `01f4dcf`. A device result from a local run of `23556ab` also counts. The product-owner rewords the "Build to try" row of `sprint-02-review.md` to say this. NUT-246 and NUT-116 are on the Preview but are not part of the Sprint 2 review. NUT-116 is shown in the Sprint 3 package.

**Ruling 5 detail:** C59's rules continue under other conditions. `EMAIL_TRANSPORT=outbox` stays until master issues a separate instruction for the H3 switch. Test addresses only is now enforced in code (C45, check B2). No Shareable Link, Protection Exception or custom domain (C47, HS-6). `release` follows D-079.

**Ruling 6 detail:** C46 is on `master` since the NUT-98 merge and is now synced (`01f4dcf`, READY Preview). It **closes when B1 is reported Pass**. The H6b monitor bypass may then be created: only Vercel's Protection Bypass for Automation, used only by the uptime monitor, only on `/api/live` (never `/api/health`, which wakes the database). Its secret is stored in the monitor and never pasted. No Shareable Link and no Protection Exception. Login and reset stay behind Vercel Authentication (HS-6; the bypass is "not by itself a trigger", D-040). It is done with the architect's H6b steps (architecture §9.5), with `SENTRY_DSN` at the same time, by Wed 13 Jan.

### Steps for Santhosh (approved by master for relay, 2026-12-23)

**Before you start**
1. In Vercel, open **Deployments** and find the entry marked **Preview** and **Ready** for commit `01f4dcf`. Open it with its **Visit** button, in a browser where you are signed in to Vercel. On a phone or tablet, sign in to Vercel in that browser first.
2. Never paste or send a password, key, connection string or the preview's web address. Send only Pass or Fail and the short notes asked for. No screenshots are needed; if you send one, crop out the address bar.
3. Still not allowed: Create Deployment, Redeploy or Promote; deleting deployments; touching `release`; another sync before we answer. Keep `EMAIL_TRANSPORT` at `outbox`.

**Part A: hosted checks (C23), about 15 minutes**
- **A1 (H-02).** Vercel, Settings, Build and Deployment, Build Command. Pass: the Override switch is off. Then open the `01f4dcf` Preview, Build Logs. Pass: `Running "npm run vercel-build"`, then three lines in this order: `vercel-build: prisma migrate deploy`, `vercel-build: prisma db seed`, `vercel-build: next build`. In a Preview build these lines are expected. Also write down the migration names the log says it applied (names only), or "none listed".
- **A2 (H-03).** Settings, Functions. Pass: the function region is Singapore (`sin1`) and nothing else. A note that `vercel.json` sets it is fine.
- **A3 (H-04).** Add `/api/health` to the end of the preview address and open it. Pass: the page shows exactly `{"status":"ok","db":"ok"}` and nothing else.
- **A4 (H-05).** Close every tab of the preview and wait at least 6 minutes in which nobody opens it. Then open `/api/health` again. Pass: the same text. Note "slower: yes or no"; up to about a second is normal. Do A4 before Part B and Part C or after them, not in between.
- **A5 (H-06).** Nothing to do now. We read it from the build log of your next sync that adds no database change: it must say "No pending migrations to apply". Do not Redeploy to test it.
- **A6 (H-07).** Neon console, project `nutrelia-preview`, branch `preview/master`, Tables, `_prisma_migrations`. Pass: 6 rows; every row has a value in `finished_at`; `rolled_back_at` is empty in every row; the newest `migration_name` ends with `_database_timezone_utc`. Send the row count and Pass or Fail.
- **A7 (H-08).** Vercel, Settings, Environment Variables. Look at the names and the environments each is set for. Pass: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are set for Preview. Pass: neither is set for Production. Pass: no variable name starts with `SENTRY_`. Only if Vercel lets you reveal `DATABASE_URL`: look only at the part after the `@` sign; Pass if it contains `-pooler`. Do not copy it, and hide it again. If Vercel will not show it, write "hidden".

**Part B: gate checks on this Preview (C46, C45), about 5 minutes**
- **B1 (C46).** Open `/dev/outbox` on the preview. Pass: the browser asks for a user name and password (it may say "Nutrelia dev pages"). Press **Cancel**. Pass: no outbox page is shown. Open it again, type any user name and, as the password, your `DEV_PAGES_KEY` from where you keep it. Pass: the outbox page opens.
- **B2 (C45).** Open `/register`. Fill it in with made-up details (a made-up User ID, an adult's date of birth, a password you do not use anywhere) and the email `name@gmail.com`, typed exactly like that, not your own address. Submit. Pass: the Email box says "This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address." Change only the email to `name@example.com` and submit. Pass: the form accepts it. Open `/dev/outbox` again. Pass: any message there is addressed to `name@example.com` only.

**Part C: device checks (C69), about 20 minutes**
For each device, write down first: the model, the system version, and the browser. On the iPhone, set Page Zoom to 100 % in Safari's "aA" menu. You do not need to submit any form in Part C.
- **C1 (NUT-115 AC-8), iPhone, Safari; Chrome for iOS as a second pass if you have it.**
  1. Hold the phone upright. Open `/register` and tap each box in turn: User ID, Email, Date of birth, Password. Pass: the page never zooms in.
  2. Open `/login` and tap both boxes. Pass: no zoom.
  3. Turn the phone sideways, reload the page, and repeat 1 and 2. Pass: no zoom.
  Send: upright Pass or Fail and sideways Pass or Fail, for each browser. On a Fail, say which page and which box.
- **C2 (DEF-046, NUT-256), Android tablet held sideways, Chrome.**
  1. Open `/login`. Tap the User ID box so the on-screen keyboard opens, and type `abc`.
  2. Close the keyboard with the back or down button and watch the text in the box. Pass: the text does not change size when the keyboard closes, and the box does not jump.
  3. Repeat on `/register` in the Email box.
  Send: Pass or Fail per page, the tablet model, the Android version and the browser. A Fail does not block anything.
- **C3 (D-036), Mac, Safari.**
  1. Open `/register`. Click in the User ID box, then press Tab until you reach Date of birth. If Tab skips it, turn on Safari, Settings, Advanced, "Press Tab to highlight each item", and try again. Pass: a clear ring is drawn around the whole Date of birth box, and it stays while you move through its day, month and year parts.
  2. Click into the Date of birth box with the mouse. Pass: the ring shows too.
  Send: Pass or Fail for 1 and 2, the macOS version and the Safari version. If you have no Mac, write "no Mac".

**What to send back (one message):** A1 to A7 (A5 "later"), B1 and B2, C1 to C3, each Pass or Fail with the notes asked for. If anything fails, stop that part, change nothing, and tell us. Nothing in these checks is a reason to Redeploy, Promote or delete anything.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C112 | — | — | (c) met by the Step 8 Preview | **Closed** 2026-12-23 |
| C59 | — | — | End condition met | **Closed** 2026-12-23; `EMAIL_TRANSPORT` stays `outbox` until a separate instruction |
| C69 | Santhosh runs; qa-engineer records | `NUT-115-test-report.md`, CR record | SHA `01f4dcf`; Part C | Open until C1 passes (C62 closes only on pass); C2 Fail = defect against AC-12, not blocking |
| C23 | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` | Part A; H-07 now expects 6 migrations; H-06 from the next sync's log | Open; hard limit G8 |
| C46 | Santhosh | — | On `master` and synced at `01f4dcf` | Closes when B1 is reported Pass |
| D-036 | Santhosh; qa-engineer records | gate-log D-036 record | C3 | Open |
| PO | product-owner | `sprint-02-review.md` | Reword the "Build to try" row per ruling 4; replace the P-5 and P-6 step texts with a pointer to this record | With the next package update; not a blocker for the relay |

**Risks:** RISK-025 stays 2 × 4 = 8 🟡. RISK-008 goes from P4 to P3, so 3 × 3 = 9 🟡: the Preview is READY again, and the S2 fallback is no longer needed.

## Governance record (no gate) — C69 device evidence and the NUT-256 (DEF-046) fix: Part C runs as sent; one sideways iPhone re-check after the fix sync; DEF-046 stays open for the bounded fix (D-082) — 2026-12-23

- **Decided by:** master, 2026-12-23. Asked by the coordinator before Santhosh's D-081 answers arrive (none are in yet).
- **Evidence (read-only, git):** D-081 (this log, Part C, C69 row); DEF-046 (`docs/07-qa/defects/DEF-046-*.md`, "Fix & Verification"); QA test design `docs/07-qa/NUT-256-test-cases.md` at `d3376de` (R-7, R-8, RD-1 to RD-3, OQ-3; Jira NUT-256 comment 15831). On `master` at `01f4dcf`: `src/app/globals.css:213` (`min-width: 768px` block, `--fs-input: 14px`) and `:225` (`(pointer: coarse) and (max-height: 500px)`, `--fs-input: 16px`); `src/app/layout.tsx:29` viewport export has no `interactiveWidget`. The fix branch `fix/NUT-256-field-text-tablet-keyboard` is not on `origin` yet.
- **What the fix touches:** only the touch block (`:225`), which matches only when the screen is at most 500 px high. A phone held upright is taller than 500 px, so its 16 px comes from the width rule, which the fix does not change (QA S-2, S-3). A phone held sideways gets its 16 px from the touch block, so the fix does change it (QA R-8). C3 (Mac, D-036) is unrelated.

| # | Question | Ruling |
|---|----------|--------|
| 1 | Run Part C now or wait for the fix? | **Run Part C now, as sent. The owner steps do not change.** Reasons: (a) C1 upright depends on the width rule only, so it stays valid after the fix. (b) C1 sideways on `01f4dcf` is the AC-8 evidence for NUT-115 as accepted in the Sprint 2 increment `23556ab` (D-081 ruling 4), so it closes C62 and C69 for NUT-115. (c) C2 is only useful **before** the fix: once the bound is in, "ok" can no longer tell "fixed" from "never happened" (QA RD-2). (d) No sync happens before we answer (D-081 "Before you start" 3), so the Preview Santhosh tests is `01f4dcf` |
| 2 | Re-check after the fix merges and syncs | **One step: C1 step 3 (iPhone sideways, `/register` and `/login`, Safari, plus Chrome for iOS if he has it), about 5 minutes, on the first Preview at or after the NUT-256 squash merge**, recorded with that SHA (C113). Upright is **not** repeated **if** the merged diff changes only the touch block's media query (QA S-2, S-3, checked by QA at the story gate); if the diff touches anything else that sets the field size, the whole of C1 is repeated. C2 is repeated **only if** C2 on `01f4dcf` is Fail (then the post-fix C2 is the device check of the fix). C3 is not repeated |
| 3 | Does C2 "not reproduced" close DEF-046? | **No. The fix still merges, as a bounded hardening, through the full story cycle** (four reviews, full QA, its own story gate). A C2 Pass shows only that one tablet keyboard on one browser does not resize the page height. Other real cases still give a touch screen that is at most 500 px high and wide, which the emulation stands for: for example, an Android tablet in split-screen with a short window, or another browser. The defect text's "close as not reproducible" applied when no fix was planned; D-082 replaces it. DEF-046 stays **Sev-4, P3**, and closes when QA verifies the fix (QA section 7 ACCEPT, with N-1 red on the base and green on the head in Chromium) |
| 4 | Closing DEF-046 after the fix (QA section 7, "master decides") | C2 **Pass** or **not done** on `01f4dcf`: close on the emulated evidence; no device repeat. C2 **Fail** on `01f4dcf`: close only after the post-fix C2 passes on a Preview at or after the merge; until then, keep NUT-256 and #159 open, marked "device pending". Either way, nothing blocks the iPhone part of AC-8 (D-048 (2)). DEF-046 is not a G8 blocker |
| 5 | QA OQ-3 (a non-CSS answer) | **Out of scope for NUT-256.** Adding `interactiveWidget` to the viewport export changes how every page reacts to the keyboard. That needs an ADR or an architect ruling, not a defect fix. NUT-256 stays CSS-only (QA S-3). The width bound W stays in the range QA set (932 to 1023, written into UX 4.6.1), so every iPhone held sideways still matches the touch block |

**Relay text for Santhosh (optional heads-up; the D-081 steps are unchanged):**
> Please run Part C exactly as sent, on the `01f4dcf` Preview. Nothing in it changes. Later in Sprint 3 we will fix a small text-size issue on tablets (that is what C2 checks). That fix touches the same rule that stops the iPhone zooming when it is held sideways. So after the fix is on a new Preview, we will ask you to repeat one short step: C1 step 3, with the iPhone held sideways, about 5 minutes. We will send that step with the sync request. You do not need to repeat anything else, unless C2 fails now. In that case we will also ask you to repeat C2 once the fix is in.

**Condition updates**
| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C69 | Santhosh runs; qa-engineer records | `NUT-115-test-report.md`, CR record | Unchanged: Part C on `01f4dcf`. C1 Pass closes C62 and C69 for NUT-115 (S2 increment) | Open until C1 is reported |
| C113 (new) | orchestrator (puts the step in the post-fix sync request); Santhosh runs; qa-engineer records | NUT-256 test report, DEF-046 verification row, Sprint 3 review package | C1 step 3 (iPhone sideways) on the first Preview at or after the NUT-256 merge, with that SHA. Add C2 if C2 on `01f4dcf` failed. Whole C1 if the merged diff goes beyond the touch block query. Until it is reported, QA lists the iPhone sideways result as stale evidence for builds that include the fix (QA RD-3). Not a NUT-256 story-gate blocker | With the first sync after the NUT-256 merge; **hard limit G8** |
| DEF-046 | qa-engineer | DEF-046 record, NUT-256, #159 | Closing rule per ruling 4; the "close as not reproducible" line is replaced by D-082 | Open; Sev-4 |
| OQ-3 (QA) | developer, ux-expert | NUT-256 branch, UX 4.6.1 | CSS-only; W in the 932 to 1023 range, written into UX 4.6.1 | At the NUT-256 story gate |

**Risks:** no new risk. RISK-025 and RISK-008 unchanged. The chance that the fix brings back the iPhone sideways zoom (QA R-1, R-8) is covered by QA PH-3 to PH-8 and BW-1 (automated) and by C113 (device).

## Governance record (no gate) — D-081 A2, A4, A7 and C3 rulings; owner steps approved; no-sync hold until Part 1 passes (D-083) — 2026-12-24

- **Decided by:** master, 2026-12-24, on the coordinator's brief (NUT-148). Agents have no Vercel or Neon access (D-002a); every hosted fact below is owner-reported by Santhosh on Preview `01f4dcf`, relayed by the coordinator.
- **Evidence read first-hand:** `docs/06-reviews/D-081-A7/security.md` (`bc0bcd9`; NUT-148 15937: REQUEST CHANGES, Major SEC-01, Minor SEC-04 and SEC-06, Info SEC-02/03/05/07/08/09); architecture v1.0.41 §9.5 block "D-081 A2, A4 and A7: assessment and owner steps" and the Neon and action 2 rows (`65d21ae`; NUT-148 15938); QA records `1e6f472` and `6244b44` (`c23-hosted-checks.md` §4.2, §7; `NUT-115-test-report.md` and `NUT-98-test-report.md` addenda; DEF-026 "Real-device check C3"; DEF-046 "Real-device check C2"; NUT-148 15936); this log D-036, CR Sprint 1 (D-037 (3)), D-074, D-079 to D-082; decision-log D-036, D-037.
- **Master's own checks (read-only, git, `origin/master` = `01f4dcf`):** `vercel.json` is `{"regions": ["sin1"]}`; `src/server/health.ts:6` `PROBE_TIMEOUT_MS = 3_000`, raced in `isDatabaseUp` (`:58-62`); `src/app/api/health/route.ts:21` answers `ok`/`ok`, `:25` answers 503 `error`/`down`; `scripts/vercel-build.ts:91-95` refuses before `parseEnv` (`:98`). Vendor behaviour (the `regions` override, the Neon integration's Production-and-Preview default, the Pooler client connections graph) rests on the architect's and the security reviewer's Context7 citations; master did not re-read the vendor docs. Every ruling below holds HS-4 even if those docs are wrong, because no step creates a deployment.
- **Decision:** D-083.

### Rulings

| # | Item | Ruling |
|---|------|--------|
| 1 | **A2 (H-03), function region** | **Pass once Part 2 is reported `sin1` only** (C116). The design is met in the repository: `vercel.json` sets `sin1` at `01f4dcf`, and the architect cites Vercel's rule that it overrides the dashboard. Settings > Functions is only the fallback; Santhosh's change to Singapore stays. The `x-vercel-id` region codes from Part 3 are accepted as equal evidence if the Resources view is not available. Any `iad1` as the function region: H-03 Fail, and master re-rules against NFR-01/NFR-11. Not a sync prerequisite |
| 2 | **A4 (H-05), ~20 s first response after idle** | **H-05 Pass** on its written criterion (body exactly `{"status":"ok","db":"ok"}`). Master accepts the architect's bound: the body was `ok`, so the Neon wake-up, connection and `SELECT 1` took under 3 s together (`health.ts:6`, `route.ts:25`). The ~17 s rest is recorded as an **observation**, cause not proven. **No PRD NFR fails** (NFR-01 and NFR-11 are warm-path targets; §9.4). **C102 (cold start ≤ 3 s) is at risk, not failed.** The early re-measure (Part 3) is **requested with this relay**, not left to H6b. Reading: cold wait above 3 s with function region `sin1` = C102 fails, and the solution-architect proposes a start-up performance story before H6b (master rules on scope; a date effect goes to Santhosh). Most of the time in entries to `vercel.com` = Vercel Authentication round trip, preview-only, outside the target. Cold wait at or under 3 s = C102 stands for H6b. New RISK-026 |
| 3 | **A7 (H-08), Neon variables scoped Production and Preview** | **H-08 = FAIL** (owner-reported, confirmed). **SEC-01 is accepted as Major** (A05, least privilege): not exploitable today (Production builds are cancelled by Ignored Build Step or refused at `vercel-build.ts:91-95`; no READY Production deployment; `release` locked at `23556ab`), but it removes the last §9.5 point 5 layer, and at launch it would connect the real-user app to the preview database (NFR-20). **HS-4 is not breached** (SEC-02: a variable scope is not a deployment). **No credential rotation** (SEC-05; triggers (i)–(iv) kept). The fix is the architect's connection change (Part 1), never an edit of the Neon variables on the Environment Variables page. **SEC-01 deadline: before the next fork sync**; in any case before any HS-4 or perimeter control changes (the H6b bypass and `SENTRY_DSN`, Wed 13 Jan) and before G8. SEC-01 closes on Santhosh's reported Part 1 step 8 Pass, recorded by QA; **no security re-review round is needed** unless a step deviates (step 7 or 9), when master re-rules. **SEC-06 is accepted** and is in Part 1 step 8 ("no variable in the list shows Production"). **SEC-07 is accepted:** the design scope becomes **Preview only**; Development is not added. **SEC-08:** the pooler half of H-08 is checked through Neon's Pooler client connections graph (Part 4), never by revealing a value. **H-08 passes** when Part 1 and Part 4 both pass. A Part 4 with no data does not block a sync; it goes to the solution-architect (NFR-12 correctness), hard limit G8 |
| 4 | **No-sync hold (coordinator's interim rule)** | **Confirmed, and it lifts when Santhosh reports Part 1 step 8 Pass on all three lines and QA records it.** No further master call is needed for the lift. Parts 2 to 5 are **not** sync prerequisites. The first sync after the lift adds one after-sync line: the new Preview is READY and `/api/health` answers `db ok` (proves the updated connection still serves Preview). A Preview Error that lists a missing database variable: stop, change nothing, master re-rules. If Part 1 stops at step 7 or 9, the hold stays and master re-rules |
| 5 | **SEC-04 log reads or step 11** | **Step 11 (Part 5) is chosen; SEC-04's log reads are withdrawn as a requirement and kept as the fallback.** Reasons: the question that matters is whether any Production build ever changed the database the Production scope points at. Part 5 answers it for all 4 Production Error records at once, including any whose log cannot be interpreted, and returns no value. The log reads would cover 2 unread logs and test only what each printed. SEC-05's exposure question does not need them: a value printed in a build log reaches only the project members who already hold the variables (SEC-05 (e)). Part 5 is a **read-only exception named by master**, like A6: one `SELECT to_regclass('public._prisma_migrations');` on the default branch, nothing else. Part 5 also lists the branch names, so a Production branch other than the default would show. **Fail** (the table exists) = stop; master rules under D-073 (2) (ii) and QA files the defect against NUT-12 (Sev-1). If Part 5 cannot be done, the SEC-04 log reads apply (copy only lines starting `vercel-build`, never a line with a connection string). Due before RISK-025 goes to P1; hard limit G8 (C115) |
| 6 | **C3 / D-036 (Safari Tab ring on Date of birth)** | **The D-036 human check is closed on substitute evidence, with a named residual. It is not a Pass of C3.** Evidence: CI push run 51319540024 on `01f4dcf`, WebKit job (Linux, the authority for date controls per D-036): Tab reaches Date of birth in DOM order and a solid ring is measured on entry (`keyboard.spec.ts:26`, `:165`; `nut-16-qa-keyboard.spec.ts:106`, `:284`), cited by QA; the product rule is `input[type="date"]:focus-within` in the base layer (D-036 F1), which by definition matches while focus is anywhere inside the control; Santhosh's iPhone tap check shows the ring on Apple's WebKit. **Residual R-D036-1:** keyboard Tab focus in Apple Safari (macOS segmented date control, the "Press Tab to highlight each item" setting, the ring across day, month and year and on Shift+Tab) is **not person-tested**; that it works there is an inference. Severity of the residual: low (one field, standard rule, sign-up not blocked). **The Mac Tab check moves to the G8 release check as a non-blocking item (C119):** G8 records either a C3 Pass (if a Mac can be borrowed) or the residual accepted by the delivery lead. Nobody is asked to buy or borrow a device |
| 7 | **QA (a): the H-08 follow-on in `c23-hosted-checks.md` §4.2 and §7.2** | **Withdrawn, replaced by Part 5** (ruling 5). The log reads stand only as the fallback if Part 5 cannot be run. QA marks the §4.2 line "superseded by D-083 (5)" |
| 8 | **QA (b): D-037 (3) says the Safari ring passed on an iPhone; later records carry it as open** | **Record correction.** D-037 (3) records "passed on an iPhone", with no build commit and no input method. D-036 asked for **Tab** to Date of birth. An iPhone without a hardware keyboard reaches the field by tap, so the D-037 (3) report supports pointer focus only; the item was closed on evidence that did not test what D-036 asked. The later carries (D-074 row, Sprint 2 package line 108, D-081 C3) were right in substance but recorded no reason for reopening; that is master's own inconsistency. **D-083 (6) is now the single standing record of D-036's human check**; D-037 (3), the NUT-113 gate note and CR-7 read "superseded by D-083 (6)". No other D-037 item changes |
| 9 | **QA (c): C2 report says "phone or tablet"** | **QA's reading is upheld:** C2 is "Pass, device class not confirmed", and it is **not** counted as tablet evidence anywhere (a phone held sideways gets 16 px by design, AC-11). It changes nothing: D-082 (4) gives the same outcome for Pass and not done, so DEF-046 closes on the emulated evidence after QA verifies the NUT-256 fix, with no device repeat. Santhosh is not asked again |
| 10 | **Other results in the same report** | **C46 closed** (B1 Pass; D-081 (6)); the H6b monitor bypass precondition is met (monitor only, `/api/live` only). **B2 outbox-contents check deferred to NUT-117 (P-13)**, accepted: no code calls `getEmailSender()` at `01f4dcf`, so an empty outbox proves nothing either way. **C1 Pass closes C62 and C69 for NUT-115** (D-082 (1)); the orchestrator marks NUT-115 **Customer-accepted** (D-074 (4)). C113 stays due. Not reported by Santhosh: iPhone model and iOS version; QA records them as not reported, no repeat |

**Standing pre-sync check, added line (until G8; D-081 (1) as amended):** Settings > Environment Variables, after a reload: no variable in the list shows Production (names and environments only). **After-sync, first sync after Part 1 only:** the Preview is READY and `/api/health` answers `db ok`.

### APPROVED TEXT FOR SANTHOSH (relay as is)

> **Nutrelia: one settings fix and four short checks (D-083), about 35 minutes in one sitting**
>
> **Before starting**
> - No Sync fork, Redeploy, Create Deployment or Promote. Do not touch `release`. Do not delete any variable or deployment.
> - Never reveal, copy, paste or send a variable value, a connection string, a password or the preview's web address. Send only names, environments, Pass or Fail, and the numbers asked for.
> - If anything looks different from what is written here, stop that part, change nothing and tell the team.
> - Do the parts in order. The next fork sync waits for Part 1 only; the team sends the sync request after Part 1 passes.
>
> **Part 1: remove Production from the Neon connection (required, about 10 minutes)**
> 1. Vercel: open **Storage** and open the database `nutrelia-preview`. If it is not listed, stop and tell the team.
> 2. Open its **Projects** tab. Find the row for the project `nutrelia` and note which environments it shows.
> 3. Click **⋮** next to `nutrelia` and choose **Update Project Connection**. Do not choose anything that disconnects or removes the project.
> 4. Under **Environments**: untick **Production**. Keep **Preview** ticked. Leave **Development** unticked.
> 5. Under **Create database branch for deployment**: keep **Preview** ticked. **Production** stays unticked.
> 6. Leave **Custom Prefix** empty and **Sensitive** on. Click the dialog's save button.
> 7. If Vercel or Neon offers a redeploy, decline it. If a new deployment appears in **Deployments** by itself after the save, do not click it:
>    - Production, Canceled: leave it and tell the team.
>    - Production, Error: copy only the line that starts `vercel-build refuses` and tell the team.
>    - Production, Ready: note its time and commit, remove it at once and tell the team.
>    - Preview: tell the team its commit.
> 8. Check: project `nutrelia` > **Settings** > **Environment Variables**, then reload the page.
>    - Pass: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` show **Preview** only.
>    - Pass: no variable in the list shows **Production**. If one that Santhosh added by hand (not one that came from Neon) shows Production: open its **⋮** > **Edit**, untick Production only, keep its other environments and save. If the edit asks for the value to be typed again, cancel and send the team that variable's name instead.
>    - Pass: still no name starts with `SENTRY_`.
> 9. If Production cannot be unticked in step 4, or a variable that came from Neon still shows Production after the reload: stop and tell the team. Do not edit or delete the Neon variables on the Environment Variables page.
>
> **Part 2: function region (read only, about 2 minutes)**
> Vercel > **Deployments** > open the Preview, Ready, commit `01f4dcf` > **Resources** (in the sidebar) > **Functions**. Note the region shown for the functions. Pass: `sin1` only. Leave Settings > Functions at Singapore, as already set. If the Resources view is not there, write "not shown"; Part 3 gives the region too.
>
> **Part 3: first-load timing (about 15 minutes, most of it waiting; Chrome on the laptop, signed in to Vercel)**
> 1. Close every tab of the preview, and wait at least 6 minutes in which nobody opens it. Working in the Vercel dashboard or the Neon console does not count as opening it.
> 2. Open a new tab, press F12, open **Network** and tick **Preserve log**. Then open the preview's address with `/api/health` at the end directly, for example from the browser's history. Do not open the preview's home page first.
> 3. The page should show exactly `{"status":"ok","db":"ok"}`. In the Network list, note whether any entries come before `health` (for example to `vercel.com`) and how long they took together. Click the `health` row: note the **Status**, and on **Timing**, the **Waiting for server response** time. On **Headers**, under Response Headers, find `x-vercel-id` and note only the region codes in it (four letters and a digit, such as `sin1`). Do not copy the rest.
> 4. Reload once and note **Waiting for server response** again.
> 5. Note the total time of the first load (the **Finish** figure at the bottom of the Network panel after step 2).
>
> **Part 4: pooled connection (about 3 minutes, within a few minutes after Part 3)**
> Neon console > project `nutrelia-preview` > **Monitoring** > choose the branch `preview/master` > **Pooler client connections**, last hour. Pass: at least one connection shows at about the time of Part 3. Do not use the SQL Editor for this part.
>
> **Part 5: the default branch was never changed by a build (about 5 minutes; one read-only query, allowed by the team for this check only)**
> 1. Neon console > project `nutrelia-preview` > **Branches**. Note the names of all branches (names only) and which one is marked as the default.
> 2. Open the default branch (not `preview/master`) and its **Tables** view. Pass: there is no table named `_prisma_migrations` (an empty list is a Pass).
> 3. If the Tables view is not in the menu: open the **SQL Editor**, choose the default branch, and run only `SELECT to_regclass('public._prisma_migrations');`. Pass: the result is empty or NULL. Run nothing else.
> 4. If the table is there: stop, change nothing and tell the team. If Part 5 cannot be done at all, say so; the team will send another way to check.
>
> **No device checks are needed now.** The Safari date-field ring is accepted on the iPhone tap check and the automated Safari-engine tests. If a Mac can be borrowed before the release, a 5-minute Tab check is welcome; the team will include it in the release check. The tablet check (C2) is not repeated.
>
> **What to send back (one message)**
> - Part 1: the environments seen at step 2; Pass or Fail for each of the three lines in step 8, with the variable names and their environments; anything seen at step 7 or step 9.
> - Part 2: the region shown, and Pass or Fail (or "not shown").
> - Part 3: the page text matched (yes or no); the Status; the time before `health` (or "no entries before it"); the first waiting time; the waiting time after the reload; the total first-load time; the region codes from `x-vercel-id`.
> - Part 4: Pass or Fail.
> - Part 5: the branch names, which one is the default, and Pass or Fail.

### Condition updates

| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C114 (new) | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` H-08; `docs/06-reviews/D-081-A7/security.md` (SEC-01 status by QA note) | Part 1 (SEC-01, SEC-06). Closes SEC-01 on a reported step 8 Pass on all three lines | **Before the next fork sync** (no-sync hold); latest before the H6b perimeter change (Wed 13 Jan); hard limit G8 |
| C115 (new) | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` §4.2 (replaces the follow-on) | Part 5 (step 11). Fallback: SEC-04 log reads | Before RISK-025 goes to P1; hard limit G8 |
| C116 (new) | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` H-03, H-08 | Part 2 (H-03 Pass on `sin1` only) and Part 4 (H-08 pooler half) | With this relay; not sync prerequisites; hard limit G8 |
| C102 (amended) | Santhosh (Part 3); qa-engineer records on NUT-116; solution-architect reads | NUT-116 PRF-01, `c23-hosted-checks.md` H-05 | Early reading now (Part 3) with the ruling 2 reading rule; formal figure still at H6b before and after `SENTRY_DSN` | Early: with this relay. A cold wait above 3 s: architect proposes the performance story before H6b. Formal: H6b, Wed 13 Jan |
| C117 (new) | solution-architect | ADR-001 (revision note), architecture §9.5 Neon row, action 2, point 5, A-ARCH-07 | Record correction: "Production and Preview from setup (Neon integration default) until `<Part 1 date>`"; design scope narrowed to **Preview only** (SEC-07); "Development" removed | Next architecture pass; before G8; not a sync prerequisite |
| C118 (new) | product-owner | Next review package and sync request: owner checklist and C23 owner line | Add the standing pre-sync line (no variable shows Production) and the one-time after-sync line (Preview READY, `/api/health` `db ok`); C23 owner line per SEC-06 | Before the next fork sync request is relayed |
| C119 (new) | master (at G8); Santhosh (optional C3) | G8 release check | D-036 residual R-D036-1: G8 records a C3 Pass on a Mac, or the residual accepted by the delivery lead. Not a G8 blocker | G8 |
| C23 | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` | H-05 **Pass**; H-03 pending C116; H-08 **Fail** until C114 and C116 Part 4; H-06 from the next sync's log | Open; hard limit G8 |
| SEC-01 | reviewer-security (finding); Santhosh (fix) | security.md | Major accepted; fix tracked as C114 | Open until C114 |
| SEC-04 | — | security.md | Superseded by C115 (Part 5); fallback only | Closed as superseded |
| D-036 human check | — | gate-log D-036 / CR Sprint 1 | Closed on substitute evidence; residual to C119. D-037 (3) superseded | **Closed** 2026-12-24 |
| C46 | — | — | B1 Pass | **Closed** 2026-12-24 |
| C62, C69 (NUT-115) | orchestrator (board, Customer-accepted mark) | project-state, NUT-115 | C1 Pass (owner-reported) | **Closed** 2026-12-24; C113 stays open |

### Follow-ups and owners

- **qa-engineer:** record D-083 in `c23-hosted-checks.md` (H-03 pending C116; H-05 Pass with the 20 s observation; H-08 Fail until C114 and C116; §4.2 and §7.2 follow-on marked superseded by D-083 (5)); DEF-026 C3 row "substitute evidence accepted, D-083 (6); residual R-D036-1 to C119"; then record Parts 1 to 5 as they arrive (names, environments and numbers only). Part 3 numbers go on NUT-116 under C102.
- **solution-architect:** C117 (ADR-001 and A-ARCH-07 "Preview only", record correction); read the Part 3 numbers against ruling 2 and, if the cold wait is above 3 s, propose the start-up performance story.
- **product-owner:** C118 (pre-sync line, the one-time after-sync line, SEC-06 in the C23 owner line).
- **orchestrator:** relay the approved text as is; keep the no-sync hold until QA records Part 1 Pass; mark NUT-115 Customer-accepted; update the board and the conditions table.

**Risks:** RISK-025 stays **2 × 4 = 8 🟡**; its mitigation text is corrected (Neon was Production and Preview, not "Preview and Development only"), and P1 (4 🟢) now needs C114 Pass, C115 Pass and the next sync clean. RISK-008 stays **3 × 3 = 9 🟡** (note added: two setup deviations from action 2 found by C23). **New RISK-026** (hosted cold start above the ≤ 3 s target), **3 × 3 = 9 🟡**.

---

## Governance record (no gate) — D-083 Parts 1 to 5 results: C114, C115, SEC-01, SEC-06 closed; A2, A4 closed; A7 open for the pooler half; Part 4 recheck approved for the next sync request (D-084) — 2026-12-27

- **Decided by:** master, 2026-12-27, on the coordinator's brief (NUT-1). Every hosted fact is owner-reported by Santhosh, relayed by the coordinator on 2026-12-27; no agent saw Vercel or Neon (D-002a). The date Santhosh ran the checks was not relayed.
- **Evidence read first-hand:** QA record `docs/07-qa/c23-hosted-checks.md` §8.2 to §8.5 (`2e2e5c9`); architecture v1.0.43 §9.5 block "D-083 Part 3 and Part 4: architecture reading" and ADR-001 rev 5 (`1353b2a`); `docs/06-reviews/D-081-A7/security.md` SEC-01, SEC-06, SEC-08 (`bc0bcd9`); `risk-register.md` RISK-025, RISK-026; this log D-081, D-083.
- **Master's own checks (read-only, git):** `origin/master` is still `01f4dcf` (no commit since, so the next sync's range is whatever merges next; no new migration today); `src/app/api/health/route.ts` at `01f4dcf` has no rate limit and its "never polled or scheduled" rule is about monitors (the recheck below is one person reloading for 3 minutes, once); `src/proxy.ts` matcher adds no limit; PR #164 (NUT-256) is open, not merged; ADR-001 rev 5 lines 103-107 say "until 2026-12-27, the day ... was reported", which is accurate for an unrelayed change date.
- **Decision:** D-084.

### Rulings

| # | Item | Ruling |
|---|------|--------|
| 1 | **Part 1: C114, SEC-01, SEC-06; A7 scope half** | **C114 closed. SEC-01 closed** (Major, fixed by owner configuration; the D-083 (3) closing test is met: step 8 Pass on all three lines, recorded by QA `2e2e5c9`; no step deviated, so no security re-review). **SEC-06 closed** (no variable shows Production). The closure record is this entry; `security.md` is not edited (QA cannot write there); the orchestrator may add a one-line status note. **A7 (H-08) is not closed:** its scope half is met, its pooler half waits for the Part 4 recheck (ruling 6). H-08 passes when that recheck passes (D-083 (3)) |
| 2 | **Part 1 step 7: a Preview deployment at `01f4dcf` appeared after the save** | **No deviation.** The approved text names this outcome ("Preview: tell the team its commit") and lists stops only for Production entries; none appeared, so HS-4 holds and Santhosh created nothing. It is a Vercel-made Preview of the accepted commit with the new variable scope; it is not a fork sync, and the D-081 (1) "Create Deployment or Redeploy only where a master ruling names them" rule is not breached (no owner action). Its Ready state was not reported: it is read **once** in the next sync request's pre-sync check (approved text A below); READY or Canceled: go on; Error: do not sync, copy nothing but the state, and master re-rules (same rule as D-083 (4)). Never delete it |
| 3 | **Part 1 step 2: the connection showed Preview, while A7 (23 Dec) showed the two variables as Production and Preview** | **No deviation and no further check.** The two readings come from different screens (Storage > Projects connection row; Settings > Environment Variables list) and, possibly, different times; the cause is not known and is not needed. The pass test was step 8, on the Environment Variables list after a reload, the same screen as the A7 Fail, and it passed. The C117 record correction (Production and Preview from setup) stands on the A7 evidence. A recurrence is caught by the standing pre-sync line "no variable in the list shows Production" (D-083), which stays until G8. Santhosh is not asked again |
| 4 | **No-sync hold** | **Confirmed lifted** on QA's record of the Part 1 step 8 Pass (`2e2e5c9`, 2026-12-27), as D-083 (4) set. **No sync is asked now.** Per the coordinator, the next fork-sync request is sent only when a sync is needed: first, after PR #164 (NUT-256) merges and its M4 is green, so C113 can run. Its content is fixed in ruling 9 |
| 5 | **Part 2: A2 (H-03); C116 first half** | **A2 closed; H-03 Pass** (`sin1` only in the deployment's Resources > Functions; `x-vercel-id` `sin1` in Part 3 agrees). C116's first half is met |
| 6 | **Part 4: empty Pooler client connections chart (H-08 pooler half; C116 second half)** | **Inconclusive, as QA and the architect read it: neither Pass nor Fail.** The architect's reasons are accepted (one or two short requests, a connection closed after 30 s idle, an undocumented sampling interval). **The architect's 8-step recheck is approved with three amendments** (approved text B): it runs in the same sitting as the next sync's after-sync check and only after that check passes (A); step 4 gains a stop line; step 8 also asks for the step 2 clock time. **When:** with the next sync request (ruling 9). If no sync request is sent before Wed 13 Jan, it goes with the H6b request instead. **Hard limit G8**; it is not a sync prerequisite. **Reading (pre-ruled, so no master call is needed on the first two lines):** Pooler client connections above 0 in the window = **Pass**; QA records it, the H-08 pooler half is met, and C116 and A7 close. Pooler chart empty but Postgres connections count above 0 = stop; the solution-architect and master re-rule (possible direct runtime connections, NFR-12). Both empty after step 7 = master accepts the document-and-code evidence (Neon documents `DATABASE_URL` as the pooled string; the runtime reads only `DATABASE_URL`, `src/server/db.ts`), with **residual R-D084-1 "pooled use on the hosted preview not observed"** named in the G8 release check as a non-blocking item; QA records it, C116 and A7 close on that basis. No story is opened for the yes/no start-up log line unless a later check finds direct connections |
| 7 | **Part 3: A4 (H-05); C102; RISK-026** | **A4 closed** (H-05 Pass since D-083 (2); its cold-start part is carried by C102, not by A4). **C102 stands for H6b:** cold wait 2.43 s with function region `sin1` meets the ≤ 3 s target on one sample; **no start-up performance story** (D-083 (2) reading rule). C102 is not closed; the formal figure is still H6b (Wed 13 Jan) before and after `SENTRY_DSN`. **Accepted from the architect:** DevTools Finish (2.9 min) is not a load time and is discarded; the first-load total is the `health` row's Time column (or curl `time_total`); observation **O-D083-1** (three warm waits as well as the cold one at H6b; if they stay above 1 s, the architect investigates before G8). The architect writes both into the H6b steps. **RISK-026 stays P3 × I3 = 9 🟡; the architect's P2 recommendation is declined.** Reason: the D-083 lowering rule had two parts (cold wait at or under 3 s **and** most of the 20 s in `vercel.com` entries); only the first is shown, so the 20 s A4 reading is still unexplained and can recur, the evidence is one sample with a 0.57 s margin, and Sentry start-up is still to come. New rule: P2 when the H6b cold wait before `SENTRY_DSN` is at or under 3 s (a second sample); close when the H6b figure after `SENTRY_DSN` is at or under 3 s and no first load after idle above about 5 s has been reported; P4 and the performance story if any cold wait is above 3 s with `sin1` |
| 8 | **Part 5: C115** | **C115 closed** (no `_prisma_migrations` on the default branch `main`, by the Tables view and by the named `to_regclass` query, which returned NULL; running both stays within the D-083 (5) exception). **No defect against NUT-12;** D-073 (2) (ii) does not apply. The SEC-04 fallback log reads are not needed and stay withdrawn. Neon labelling the default branch "Production" is Neon's default-branch tag, not a Vercel environment; it changes nothing. **RISK-025 stays 2 × 4 = 8 🟡**; C114 and C115 are now met, so P1 (4 🟢) needs only the next sync to be clean under the standing checks |
| 9 | **Content of the next fork-sync request** (product-owner drafts, orchestrator relays after PR #164 merges and M4 is green) | It must contain, in this order: **(a) Before the sync:** the D-081 (1) standing checks as amended by D-083 (Branch Tracking `release`; Ignored Build Step "Only build pre-production"; `release` at `23556ab` and locked; no READY Production; Preview variables present with `EMAIL_TRANSPORT=outbox` and no `SENTRY_*`; after a reload no variable shows Production; owner checklist C47, HS-6), **plus once** approved text A (state of the Part 1 step 7 Preview). **(b) The sync** (one Sync fork; nothing else). **(c) After the sync:** the deployment is a Preview and Production shows no READY entry (any Production entry per D-080 Step 13); **once:** the new Preview is READY and `/api/health` answers `{"status":"ok","db":"ok"}` (D-083 (4)); a Preview Error that lists a missing database variable = stop, change nothing, master re-rules. **(d) H-06** from that build log ("No pending migrations to apply") only if the synced range adds no migration; if it adds one, H-07 expects the new migration count from the PO's range check and H-06 moves to the next sync with no database change. **(e) Approved text B** (Part 4 recheck), same sitting, after (c). **(f) C113** (iPhone sideways, `/register` and `/login`, Safari, plus Chrome for iOS if available; D-082). **(g) What to send back** for (a), (c), (d), (e) and (f), names, states and numbers only. **Always:** never delete Canceled or Error deployments, never Promote, never push to, unlock or build `release`, no Create Deployment or Redeploy, never reveal a value, connection string or the preview's address. The PO adds the synced range (commits and any migrations) from git before relay |

### APPROVED TEXT FOR SANTHOSH (for the product-owner to place in the next sync request as is)

> **A. Before the sync, once: the Preview made after the Neon change**
> Vercel > project `nutrelia` > **Deployments**. Find the Preview at commit `01f4dcf` that appeared after the Neon connection was saved (the newest `01f4dcf` Preview). Note its state only: Ready, Canceled or Error. Ready or Canceled: go on. Error: do not sync, copy nothing from its log, and tell the team. Do not open, redeploy, promote or delete it.
>
> **B. Pooled connection recheck (about 10 minutes; in the same sitting, only after the after-sync check shows the new Preview Ready and `/api/health` showing `{"status":"ok","db":"ok"}`)**
> 1. Neon console, project `nutrelia-preview`. In the branch menu at the top of the sidebar choose `preview/master`, then open **Monitoring**. In the **Compute** menu on the page keep the compute that is shown. Choose the last hour as the period. Keep this tab open.
> 2. Note the laptop clock time. The charts use UTC, which is India time minus 5 h 30 min (15:00 in India is 09:30 on the chart).
> 3. In a second tab (Chrome, signed in to Vercel), open the preview with `/api/health` at the end. Check that it shows `{"status":"ok","db":"ok"}`.
> 4. Press reload about every 15 seconds for 3 minutes (about 12 reloads). Every reload should show the same text. If one shows anything else, stop, change nothing and tell the team.
> 5. Go back to the Neon tab, wait 2 minutes, then click the page's **Refresh** button.
> 6. Look at **Pooler client connections** at the time noted in step 2 (as UTC) and the 3 minutes after it. Note one of: a line above 0; the message "There is no data to display at the moment"; or an empty chart. Then look at **Postgres connections count** for the same minutes and note whether it is above 0.
> 7. If both are empty, wait 10 more minutes, click **Refresh** once more and look again.
> 8. Do not open the SQL Editor or the Connect dialog, and do not change Sensitive. Send: the time noted in step 2 (India time), what step 6 showed for each of the two charts, whether step 7 was needed and what it showed, and whether every reload showed the same text.

Amendments to the architect's v1.0.43 text, all by master: the heading line (sitting and precondition), the last sentence of step 4, and "the time noted in step 2 (India time)" in step 8. Steps 1 to 3 and 5 to 7 are the architect's words unchanged.

### Condition updates

| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C114 | — | `c23-hosted-checks.md` §8.2 | Part 1 step 8 Pass on all three lines, recorded by QA `2e2e5c9` | **Closed** 2026-12-27 |
| SEC-01, SEC-06 | — | `docs/06-reviews/D-081-A7/security.md` | Fixed by C114; no re-review (no step deviated) | **Closed** 2026-12-27 |
| C115 | — | `c23-hosted-checks.md` §8.2, §8.3 | Part 5 Pass; SEC-04 fallback not needed | **Closed** 2026-12-27 |
| C116 | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` H-03, H-08 | Part 2 half met (H-03 Pass). Part 4 half: approved text B, read by ruling 6 | Open; with the next sync request (or the H6b request if none before 13 Jan); hard limit G8 |
| C102 | Santhosh (H6b); qa-engineer records; solution-architect reads | NUT-116 PRF-01, H6b steps | Early reading met (2.43 s). Architect adds O-D083-1 and the `health` Time column to the H6b steps | Open; formal at H6b, Wed 13 Jan |
| C117 | — | ADR-001 rev 4 and 5, architecture v1.0.42 and v1.0.43 | Record correction and "Preview only" done (`e572160`, `1353b2a`); the date wording says "reported", which matches the record | **Closed** 2026-12-27 |
| C118 | — | review-package template, S2 package (`cb7fe18`) | Pre-sync and after-sync lines and SEC-06 owner line added | **Closed** 2026-12-27; the next request's full content is C120 |
| **C120 (new)** | product-owner (draft); orchestrator (relay) | next fork-sync request | Ruling 9 content (a) to (g), with approved texts A and B verbatim and the synced range from git | Before the next sync request is relayed (after PR #164 merges and M4 is green) |
| C23 | Santhosh runs; qa-engineer records | `c23-hosted-checks.md` | H-02, H-03, H-04, H-05, H-07 Pass; H-06 at the next sync with no database change; H-08 pooler half via C116 | Open; hard limit G8 |
| A2, A4 (D-081) | — | `c23-hosted-checks.md` §7, §8 | H-03 Pass; H-05 Pass (cold start carried by C102) | **Closed** 2026-12-27 |
| A7 (D-081) | — | `c23-hosted-checks.md` H-08 | Scope half met; pooler half open under C116 | Open until C116 |

### Follow-ups and owners

- **qa-engineer:** record D-084 in `c23-hosted-checks.md` §8 (C114, C115 closed; H-03 Pass; A2, A4 closed; A7 and C116 open for B; step 7 and step 2 read as no deviation); record A and B and the after-sync line as they arrive.
- **solution-architect:** put O-D083-1 (three warm waits) and the `health` row Time column (not Finish) into the H6b steps before they are relayed; no other change.
- **product-owner:** C120.
- **orchestrator:** no sync request until PR #164 merges and M4 is green; then relay the C120 request; optional one-line status note on SEC-01 and SEC-06 in `docs/06-reviews/D-081-A7/security.md`; update the board.

**Risks:** RISK-025 stays **2 × 4 = 8 🟡** (P1 needs only the next clean sync now). RISK-026 stays **3 × 3 = 9 🟡** with the new rule in ruling 7. RISK-008 stays **3 × 3 = 9 🟡**. No new risk.

---

## Governance record (no gate) — #167 residual accepted under HS-6; C76 closed and converted to NUT-258 (C121); C76 and NUT-257 are estimate additions, no scope or date change; NFR-17 preview exception and A-17 logged (D-085) — 2026-12-27

- **Decided by:** master, 2026-12-27, on the coordinator's brief and the coordinator's add-on for PRD v0.16 (NUT-1).
- **Evidence read first-hand:** security pre-review `docs/06-reviews/NUT-117/pre-review-167-security.md` (branch `docs/NUT-117-167-assessment`, `7ef8d7e`; SEC-01 Minor, SEC-02..04 Info); `consistency-report.md` 8.27 (`b06cebd`) and 8.28 (`3b275b4`); PRD v0.15 (`f0bd2bb`) and v0.16 (`b26bab4`): NFR-17, A-16, A-17, change rows 0.15 and 0.16; architecture v1.0.44 (`3608f44`): §5.2 "Never-verified accounts" rules 1 to 6, C16, NFR-17 row, threat row B1, §15 #167 row; Jira NUT-257 and NUT-258 (descriptions, links: NUT-258 blocked by NUT-117 and NUT-119); this log and the decision log D-013, D-040, D-044, D-056, D-057, D-068; release plan v1.0; project-state board (NUT-98 Done 2026-12-22).
- **Master's own checks:** commit order `f0bd2bb` (N set) before `3b275b4` (NUT-258 created), so D-044 (2) was respected; D-068 arithmetic re-run by script (0.8 a calendar day from Thu 24 Dec, whole days): 72.25 → Wed 24 Mar, 73.25 → Thu 25 Mar, 74.0 → Fri 26 Mar; points read from the scrum-master's `sprint-03-plan.md` (`d0adcdd`); no other code or hosted check was needed (docs-only ruling, no heavy run).
- **Decision:** D-085.

### Rulings

| # | Item | Ruling |
|---|------|--------|
| 1 | **#167 / SEC-01 (CWE-204, Minor)** | **Accepted as a residual while HS-6 holds** (reviewer-security option C, product-owner 8.27). Pre-existing, not a NUT-117 regression; NUT-117 removes the one-request oracle (F-14, D-013) and leaves a two-request one that is throttled, `GLOBAL`-capped and noisy. Synthetic data, Vercel Authentication on every hosted deployment, nothing in production. NUT-117 scope and ACs unchanged; SEC-01 does not block its story gate |
| 2 | **Re-review triggers** | **Before HS-6 lifts** (any deployment running sign-up, log-in or reset request reachable without Vercel Authentication; D-040 (3) as amended by D-056 (3)), inside the C95 pre-review, **and at G8**. No automatic Major expiry (no fix inside OQ-1). Re-acceptance needs NUT-258 and NUT-257 on `master`, or their formal deferral by the product-manager with Santhosh; otherwise master re-rules. Option A (OQ-1 reversal) is a product-owner and product-manager decision; a date effect goes to Santhosh |
| 3 | **SEC-04 and the characterisation test** | The Better Auth logger stays disabled; enabling it is at least a Major pre-merge finding in any story. QA adds the pre-review's characterisation test with NUT-257 (synthetic addresses, marked to flip if option A is chosen) |
| 4 | **C76; may the purge story exist?** | **C76 closed.** N = 7 days (A-16), privacy line drafted, NUT-258 created after N was set: D-044 (2) met, NUT-258 may be planned. Not Ready until points and the DoR check. Successor **C121**: NUT-258 Done before G8, privacy line in the same merge as the purge (AC-10); hard limit G8 |
| 5 | **Scope and date (C76 + NUT-257 against D-068)** | **Not a scope change** (no FR added or removed; C76 has been v1.0 work since D-044 (2); NUT-257 hardens AUTH-03). **Estimate addition**, pointed by the scrum-master (`d0adcdd`): NUT-258 5 pts = 1.25 stories (it also builds the C16 daily-job route), NUT-257 2 pts = 0.5; together 1.75. On D-068 arithmetic the base is 72.25 (NUT-98 Done 22 Dec): 74.0 stories → **about Fri 26 Mar**, one day into the buffer, Sat 27 and Sun 28 Mar left; the buffer holds Sun 28 Mar down to about 0.79 a day. **G8-ready unchanged (about Thu 25 Mar, Sun 28 Mar at the latest); Sun 28 Mar is not breached, so Santhosh is told the projection, not asked.** Release plan not re-dated. C123: the Tue 5 Jan re-forecast counts both and every addition since D-068; a story still in the buffer is a date effect for Santhosh with options (D-068 (2)(c), (d); D-021); past Sun 28 Mar goes to him at once |
| 6 | **NFR-17 preview exception (PRD v0.16)** | **Logged. No separate security review:** no new route, secret or bypass; sign-up purges before the lookups, so a squatted email or User ID is freed when someone needs it; only synthetic rows behind Vercel Authentication can outlive day 8. Bound: synthetic data only; any deployment with real personal data runs the daily job. The NUT-258 security review covers rule 4, the `CRON_SECRET` refusal and "no bypass added". At G8, master checks the production daily job (cron entry and `CRON_SECRET`) before HS-4 lifts |
| 7 | **A-17 (existing unverified preview accounts purged)** | **Logged.** Irreversible, synthetic data only. C124: the NUT-258 comment 16040 line goes into the pre-sync part of the first fork-sync request that carries NUT-258 (not C120); if Santhosh names an account to keep, there is no sync until the A-17 fallback criterion is added |
| 8 | **Idle-preview question (arch §5.2 rule 6)** | Answered by the product-manager (v0.16). Not a scope matter; not re-decided. AUTH-09 deletion has the same preview gap (rule 7): product-manager and architect at that story's refinement |

### Condition updates

| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C76 | — | PRD v0.15/v0.16 NFR-17, A-16, A-17; NUT-258 | N = 7 days, privacy line drafted, story created after N | **Closed** 2026-12-27; successor C121 |
| **C121 (new)** | scrum-master (points, placement after NUT-117 and NUT-119); product-owner (DoR) | NUT-258 | Done before G8; AC-10 line only in the merge that ships the purge | Hard limit G8 |
| **C122 (new)** | reviewer-security + master | #167 SEC-01 | Re-review before HS-6 lifts (with C95, indicative Wed 24 Feb) and at G8; NUT-258 and NUT-257 on `master` or formally deferred; QA characterisation test with NUT-257 | Earlier of any HS-6 trigger and G8 |
| **C123 (new)** | scrum-master | S3-end re-forecast (`c8-reforecast.md` method, C105) | Count C76 (NUT-258), NUT-257 and every item added since D-068 at their points; state the projection against Thu 25 Mar; any story in the buffer goes to Santhosh with options | Tue 5 Jan |
| **C124 (new)** | product-owner (draft); orchestrator (relay) | first fork-sync request carrying NUT-258 | Pre-sync line from NUT-258 comment 16040 (A-17); stop rule if Santhosh names an account to keep | Before that request is relayed |
| C95 | reviewer-security + master | HS-6 pre-review | Adds #167 SEC-01 to its list (C122) | S7 end, indicative Wed 24 Feb (unchanged) |

### Follow-ups and owners

- **scrum-master:** points and Sprint 4 placement done (`d0adcdd`: NUT-258 5, NUT-257 2); Sprint 4 at 11.75 of 10 units must still be brought under the cap; C123 at Tue 5 Jan.
- **product-owner:** NUT-258 DoR; C124 in the request that first carries NUT-258.
- **qa-engineer:** #167 characterisation test with NUT-257.
- **reviewer-security:** add #167 SEC-01 to the C95 list.
- **orchestrator:** update the board; no transitions are implied by this record.

**Risks:** RISK-022 text gains #167 SEC-01 next to SEC-12; score unchanged **2 × 3 = 6 🟢** (same impact class, behind HS-6). RISK-001 unchanged (20); C123 re-checks it. No new risk.

## NUT-256 (DEF-046) story gate: GO, auto-pass (lean rule)

- **Date:** 2026-12-27 · **Decided by:** orchestrator (lean-delivery §3.6 auto-pass) · **PR:** #164 · **Head:** `e8e5e83` (code `53e1713`; review files `b812625`, QA report and QA specs on top, docs and tests only)
- **G5 (orchestrator, `53e1713`):** lint, tsc and build clean; `npm test` under load showed 10 failures in 11 DB/migration/integration files untouched by the change; those 11 files alone in a locked run passed 333/333 (`.claude/tmp/g5-256r2-test.log`).
- **Reviews (`docs/06-reviews/NUT-256/`, consolidated `b812625`):** standards AWC (Minor 3, Info 4), quality AWC (Minor 4, Info 3), performance APPROVE (Info 1), security APPROVE (Info 2). Zero Blocker/Critical/Major.
- **QA:** ACCEPT (`docs/07-qa/NUT-256-test-report.md`, `e8e5e83`), emulated evidence only: AC-12a, AC-12b, AC-11a, the 1023 px boundary and the ruled gray zone pass on 3 engines; 0 new defects (Sev-1 to Sev-4 all 0). Base 28 red per engine, fix 0; all 5 CSS mutants killed.
- **Regression:** Chromium 1578 passed / 11 skipped; Firefox 1333 / 256; WebKit 1302 / 287 (rerun alone, clean); `npm test` 6517 passed, 1 todo; 0 failed, 0 flaky. Merge waits for CI green on `e8e5e83` (M1).
- **Rebuttals pending:** none.
- **Minors:** C-01 to C-06 and I-01 go to a follow-up issue (non-blocking per every reviewer); C-02 (explicit 1022/767 px mutants) noted by QA as worth adding.
- **Record correction for the squash body:** the PR description says the C2 check "passed on a real Android device"; the record is "Pass, device class not confirmed" (D-083 (9)). It is not tablet evidence. DEF-046 closes as hardening under D-082; C69 step 8 (real Android tablet) and C113 (iPhone sideways, first Preview after this merge) stay open.

## Governance record (no gate) — NUT-117 automated-scan findings: SEC-07 and SEC-02 to follow-ups with triggers (#173, #172; C122 amended, C125, C126); `keys.find` tripwire fixed now; SEC-04 is the D-085 (1) residual (D-086) — 2026-12-27

- **Decided by:** master, 2026-12-27, on the coordinator's brief (NUT-117, PR #171, head `2770807`). Not the NUT-117 story gate: the quality review is pending and security is REQUEST CHANGES for SEC-01.
- **Evidence read first-hand:** `docs/06-reviews/NUT-117/security.md` (branch `docs/NUT-117-reviews`, `dea4031`; worktree read only): SEC-02, SEC-04, SEC-07, their escalation triggers and the scan mapping table; Jira NUT-117 description (AC-1, AC-3, AC-6, AC-10) and comments 16036, 16054 to 16060 (16057 and 16058 security; 16059 standards AWC, 7 Minor; 16060 performance AWC, 1 Minor); Jira NUT-257 and NUT-258 descriptions; D-033, D-085 and the D-085 record above; RISK-022.
- **Master's own checks (read only, no heavy run):** `git show 2770807:src/config/rate-limits.ts`: `VERIFY_RESEND_LIMITS` has `IP` 5 / 60 s and `EMAIL` 1 / 60 s only; `LOGIN_LIMITS`, `SIGNUP_LIMITS` and `VERIFY_RESEND_LIMITS` each have unique key types. `throttle.ts` `recordAndCount` uses `limits.keys.find(...)` at `2770807:220` and already at `origin/master:218` (NUT-97), so the defect is pre-existing and latent. GitHub search found no existing issue for SEC-02 or SEC-07 (only #166, #167).
- **Decision:** D-086.

### Rulings

| # | Finding | Ruling | Who acts |
|---|---------|--------|----------|
| 1 | **SEC-07** account pre-hijacking (Minor, CWE-287; scan 1) | **Follow-up #173, not in NUT-117.** Behind HS-6 with synthetic data; squatting pre-exists on `master`; option (a) alone does not end access (the squatter keeps the password and logs in again) but would change AC-3 and AC-10 on the critical path. **Added to C122.** Turns **Major and blocking at the first C122 trigger** (before HS-6 lifts, in C95; or G8) unless master has re-ruled on (A) a merged credential-binding mitigation or (B) a recorded acceptance with NUT-118, NUT-257 and NUT-258 on `master` and a reviewer-security re-review. Binding: disabling `revokeSessionsOnPasswordReset` or keeping sessions on reset is at least a Major pre-merge finding in any story | reviewer-security + master (C122); solution-architect, product-owner, product-manager (C126) |
| 2 | **Credential-binding ruling (OQ-1 / AC-3)** | **Wanted (C126).** Architect: threat-model row and options note (a, b, b-variant "set your password", the NUT-257/118/258 combination) with the effect on OQ-1, AC-3, AC-10 by Tue 5 Jan; product-owner with product-manager choose; any change lands in a follow-up story, not NUT-117; a new story is counted in C123; a date effect goes to Santhosh | solution-architect; product-owner; product-manager |
| 3 | **SEC-02** no cumulative resend limit (Minor; scan 3) | **Follow-up #172 with a hard stop (C125).** Long windows and the hosted `GLOBAL` cap need architect numbers, a product-owner AC and an oracle-safe `GLOBAL` design. On `master` before the earliest of: any deployment with `EMAIL_TRANSPORT=resend` reachable without Vercel Authentication; HS-6 lifted for any deployment; G8. Otherwise **Major and blocking** then, with no acceptance exit. Resend on the preview behind Vercel Authentication (C59) is not a trigger | solution-architect (§8 rule 3, threat row); product-owner (story and AC); developer, QA, four reviewers (story cycle) |
| 4 | **`recordAndCount` `keys.find`** (latent, pre-existing since NUT-97) | **Silent part fixed now in NUT-117:** one tripwire unit test that fails when any exported `ActionLimits` in `src/config/rate-limits.ts` has two rules with the same `keyType`. No AC change, no throttle behaviour change. Checked at the NUT-117 story gate. #172 replaces it with evaluation of every rule and its tests | developer (fix pass); reviewer-security and QA (verify) |
| 5 | **SEC-04** enumeration via `usernameExists` (Info; scan 2) | **D-085 (1) covers this exact path** (the two-request User-ID oracle of #167; log-in needs the password, so no added oracle; NUT-117 does not widen it). No code change. **AC-1 stays as written** (accurate per single response); the product-owner adds a non-normative note to AC-1 and keeps the Sprint 3 review package and release notes from claiming more. Not a story-gate check | product-owner |
| 6 | **Effect on NUT-117, scope and date** | One fix list: SEC-01, the ruling 4 tripwire, the standards and performance Minors, and the quality findings when they arrive. SEC-02 and SEC-07 do not block the NUT-117 story gate. #172 and any SEC-07 story are estimate additions (no FR added or removed), counted in C123 on Tue 5 Jan. **Nothing goes to Santhosh now** | developer; scrum-master (C123) |

### Condition updates

| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C122 (amended) | reviewer-security + master | #167 SEC-01 **and NUT-117 SEC-07** (#173) | Same re-review moments (before HS-6 lifts, with C95; at G8). For SEC-07 only: Major and blocking at the first trigger unless master has re-ruled on mitigation (A) or acceptance (B) (ruling 1) | Earlier of any HS-6 trigger and G8 |
| **C125 (new)** | solution-architect (numbers, §8 rule 3, threat row); product-owner (story, AC); developer (build) | #172 (NUT-117 SEC-02) | Long-window `EMAIL` and `IP` limits, hosted `GLOBAL` cap counted on scheduled mail only with no per-address answer change, every rule of a key type evaluated; abuse-case test from the security review | **Hard stop:** on `master` before the earliest of Resend reachable without Vercel Authentication, HS-6 lifted, or G8 |
| **C126 (new)** | solution-architect (options note, threat row); product-owner with product-manager (choice) | #173 (NUT-117 SEC-07) | Options note with the effect on OQ-1, AC-3 and AC-10; the choice and any follow-up story recorded so C123 can count it | Tue 5 Jan |

### Follow-ups and owners

- **developer:** add the ruling 4 tripwire test in the same fix pass as SEC-01 and the Minors.
- **solution-architect:** C125 numbers and design; C126 options note; threat-model rows for mail-quota exhaustion and pre-hijacking.
- **product-owner:** AC-1 note (ruling 5); story or AC for #172; C126 choice with the product-manager.
- **reviewer-security:** in the NUT-117 re-review, check SEC-01 and the tripwire; add SEC-07 to the C95 list (C122).
- **scrum-master:** count #172 and any C126 story in C123.
- **orchestrator:** put the tripwire on the consolidated fix list; no transitions are implied by this record.

**Risks:** RISK-022 text gains NUT-117 SEC-07 and SEC-02 with their triggers; score unchanged **2 × 3 = 6 🟢** (behind HS-6, synthetic data only, no outsider path). No new risk.

## Governance record (no gate) — C126 closed and converted to C127 (option (b) follow-up story, not a scope change); `RESET_REQUEST` daily limits added to NUT-260 under C125; refused-request counting accepted as an HS-6 residual (D-087) — 2026-12-27

- **Decided by:** master, 2026-12-27, on the coordinator's brief (D-086 follow-ups; NUT-1).
- **Evidence read first-hand:** D-086 (`1d0e286`) and its gate-log record; architecture v1.0.45 §8 "Email verification" rules 6 and 7, §6 "Rate limits", threat rows B1 → B3 and B1 (`6682de1`); product-manager decision on [#173](https://github.com/sankumar76/Nutrelia-App/issues/173#issuecomment-8134039185) and NUT-1 comment 16064 (with the product-owner's view, 16063); architect hand-off 16062; Jira NUT-260 description (8 ACs, Draft, blocked by NUT-117; open item on `RESET_REQUEST`; "to check" line on refused requests); Jira NUT-118 (Ready For Dev, 4 pts, AC-D rule 3: every `RESET_REQUEST` request counts on each key it reaches); `consistency-report.md` §8.31 (`cb7fc30`); `project-state.md` C122, C123, C125, C126; RISK-022.
- **Master's own checks (read only):** `RESET_REQUEST` today: `IP` and `EMAIL` 5 per 60 min only (architecture §6, NUT-118 AC-D) → one address from rotating IPs can be sent 24 × 5 = 120 reset mails a day, above the Resend 100-a-day quota on its own. Mail budget with the architect's numbers: sign-up 30 + resend 30 + reset 20 = 80; the §9.4 alarm fires at **more than** 80, so full use of all three caps stays below the alarm, and the NUT-257 notice mail (architecture §8 "Email verification" rule 5, placeholder) has no share yet. NUT-118 is not built (blocked by NUT-117), so the reset callback NUT-260 would change does not exist on `master` yet. No C127 or D-087 existed before this record.
- **Decision:** D-087.

### Rulings

| # | Item | Ruling | Who acts |
|---|------|--------|----------|
| 1 | **C126** (credential binding, NUT-117 SEC-07, #173) | **Closed: decided, and converted to new C127.** Recorded choice: option **(b) "log in to finish"** with NUT-257, NUT-118 and NUT-258 (product-manager, with the product-owner's view). **Scope ruling confirmed: not a scope change.** No FR or NFR is added, removed or reworded; AUTH-03 and its fit criterion hold; PRD stays v0.16. It hardens an existing FR after a security finding, so it is an **estimate addition** counted in C123 (D-085 (5), D-086 (6) reasoning); a buffer or date effect goes to Santhosh with options at C123 (D-021). **NUT-117 is not reopened:** its AC-3 is verified at the NUT-117 story gate as written; the follow-up story supersedes AC-3 from its own merge, and the AC-3 test changes it makes are the expected result of this ruling, not a regression. **C127:** the product-owner writes the follow-up story in EPIC-02 (Must; the product-manager's four AC points on #173; Dev Context from architecture rule 7 (b); log-in step copy from the ux-expert; blocked by NUT-117 and NUT-118); the scrum-master sizes and places it. **Hard stop:** on `master` before the earliest of HS-6 lifted for any deployment, or G8 | product-owner, ux-expert, scrum-master (C127); developer, QA, four reviewers (story cycle) |
| 1a | **C122 / #173 trigger until the follow-up story merges** | **Unchanged.** SEC-07 stays Minor behind HS-6 with synthetic data; at the first C122 trigger (before HS-6 lifts, inside C95, or G8) it is **Major and blocking** unless master has re-ruled. The planned exit is now **route (A)**: the C127 story merged plus a reviewer-security re-review. **Route (B)** (acceptance of option (c)) is no longer the plan; it is open only if Santhosh objects to the assumption below before the story is built, and then needs a master re-rule with a reviewer-security re-review. #173 stays open until the C127 story merges. The D-086 (1) binding on `revokeSessionsOnPasswordReset` stays | reviewer-security + master (C122) |
| 1b | **Product-manager ASSUMPTION** (Santhosh is content that a tester logs in before an address is confirmed; default accept) | **Recorded as a default-accept assumption; no reply is needed and nothing is sent to Santhosh as a decision.** So that he can object at the right time, the product-owner adds one plain line to the Sprint 3 review package under known changes: "Later, confirming your email will ask you to log in first (safety fix, #173)." An objection before the story is built reopens C127 for master with fallback (c) | product-owner |
| 2 | **`RESET_REQUEST` daily limits: does NUT-260 cover them?** | **Yes. NUT-260 also covers them, and C125 is amended to include them** with the same hard stop and no acceptance exit. Basis: (i) same class (CWE-770 / CWE-799) and the same shared mail quota: without them C125 does not meet its own purpose, because 120 reset mails a day to one address already exceed the quota and starve verification and reset mail; (ii) the same code and tests (`rate-limits.ts`, the `filter` evaluation in `recordAndCount`, the config validator, a never-throw reservation in a mail callback), so one story and one gate cost less than two; (iii) not added to NUT-118, which is Ready and on the critical path (its DoR would reopen). **Numbers:** the architect's `EMAIL` 10 per 24 h (counts all requests, as the existing `RESET_REQUEST` keys) and a hosted-only `GLOBAL` 20 per 24 h reserved in `sendResetPassword`, which at the cap schedules nothing, keeps the uniform accepted answer and never throws; a fixed suppressed event name joins #166. **Effects:** NUT-260 is also blocked by NUT-118; the product-owner adds the reset ACs within the 10-AC DoR limit, otherwise splits a STORY-02.16b carrying the same C125 hard stop. **Cut rule:** if NUT-118 is not merged when NUT-260 is due, the reset part is split into its own story with C125; it is never dropped. **Accepted residual:** at the reset `GLOBAL` cap a real owner gets no reset mail for up to 24 h (this also delays the SEC-07 recovery path); availability only, behind HS-6, and far better than whole-quota exhaustion, which stops every mail. **Architect, before NUT-260 is Ready (docs only, no re-design):** (a) the reset numbers in §8 rule 6, "Reset-request throttle" and §6; (b) a share for the NUT-257 notice mail such that the sum of all hosted daily caps stays at or below the 100-a-day quota; (c) how the delivery lead learns that caps are saturated when the total is exactly 80 (the alarm is "more than 80"): the suppressed events or an alarm at 80 | solution-architect (a–c); product-owner (NUT-260 ACs, DoR); scrum-master (C123, dependency) |
| 3 | **Product-owner Minor (§8.31): rule 6 counts refused requests, so a known address's resend can be kept refused** | **Accepted by master; not sent to the architect for a re-design.** Any per-address limit that can be reached without logging in can be filled by someone who knows the address; counting only scheduled mails would not remove that (the attacker sends the requests that do schedule mail), it would only stop the victim's own retries from extending the block. With the 24 h window, 11 requests a day keep one address's resend refused for the day (before: about one request a minute, all day); the first sign-up link stays usable for 24 h. The same applies to the new `RESET_REQUEST` `EMAIL` 24 h key. This is the **D-040 lockout class** (RISK-022): accepted only while every deployment that runs the resend or the reset request is behind Vercel Authentication, and **added to the HS-6 re-review list** (C122, inside C95), where reviewer-security re-reviews and master re-rules. The architect adds one residual line to rule 6 and threat row B1 → B3 with the ruling 2 edits; the product-owner replaces NUT-260's "To check" line with "Accepted residual, D-087 (3)" | master (ruling); solution-architect (one line); product-owner (NUT-260 text); reviewer-security (HS-6 list) |
| 4 | **Scope, date, Santhosh** | No FR, NFR, scope or date change in this record. The C127 story and the NUT-260 reset ACs are estimate additions, counted in C123 (Tue 5 Jan); any buffer or date effect goes to Santhosh with options then. **Nothing goes to Santhosh now** | scrum-master (C123) |

### Condition updates

| # | Owner agent | Artefact | Change | Status / due |
|---|-------------|----------|--------|--------------|
| C125 (amended) | solution-architect (numbers, §8 rule 6, threat row); product-owner (story, ACs); developer | NUT-260 (#172) | **Also `RESET_REQUEST`:** `EMAIL` 10 per 24 h and hosted `GLOBAL` 20 per 24 h in the reset mail callback, never throwing, uniform answer at the cap; NUT-260 blocked by NUT-118; split rule (ruling 2) | Same hard stop: on `master` before the earliest of Resend reachable without Vercel Authentication, HS-6 lifted, or G8 (else Major, blocking) |
| C126 | — | #173 | **Closed 2026-12-27:** decided (option (b) with NUT-257, NUT-118, NUT-258); converted to C127 | Closed (D-087) |
| **C127 (new)** | product-owner (story, ACs); ux-expert (log-in step copy); scrum-master (size, placement) | Follow-up story for #173 (NUT-117 SEC-07) | Option (b) "log in to finish" story in EPIC-02 per ruling 1; supersedes NUT-117 AC-3 at its merge; counted in C123 | **Hard stop:** on `master` before the earliest of HS-6 lifted for any deployment, or G8 (else SEC-07 Major, blocking, C122) |
| C122 (note) | reviewer-security + master | #167, #173 | Planned SEC-07 exit is route (A) via C127; the HS-6 re-review list gains the D-087 (3) refused-request residual (resend and reset `EMAIL` 24 h keys) | Unchanged |
| C123 (note) | scrum-master | S3-end re-forecast | Counts the C127 story and the NUT-260 reset ACs | Tue 5 Jan |

### Follow-ups and owners

- **product-owner:** create the C127 story; add the reset ACs to NUT-260 (or split 02.16b), link NUT-260 "is blocked by" NUT-118, replace the "To check" line (ruling 3); the Sprint 3 review package line (ruling 1b).
- **ux-expert:** log-in step copy with the "Forgot your password?" help line (product-manager AC point 2).
- **solution-architect:** ruling 2 (a)–(c) and the ruling 3 residual line, before NUT-260 is Ready.
- **scrum-master:** size and place the C127 story and the NUT-260 additions; count both in C123.
- **reviewer-security:** add the D-087 (3) residual to the HS-6 re-review list.
- **orchestrator:** no transitions are implied by this record; NUT-117 continues on its fix list unchanged.

**Risks:** RISK-022 note added (C126 decided, route (A) planned; `RESET_REQUEST` daily caps inside C125; refused-request residual on the HS-6 list); score unchanged **2 × 3 = 6 🟢** (behind HS-6, synthetic data only, no outsider path). No new risk.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-255 with NUT-96 · DEF-045 and DEF-023 (Sev-4, test) heavy-loop e2e specs time out at 30 s · PR #165 — 2026-12-27

- **Decision:** **CONDITIONAL GO**, attempt 1. Merge only after P1, P2 and M1–M5 below. New conditions C128 (DEF-047, NUT-259, #170) and C129 (#174).
- **Decided by:** master (final: HUMAN_APPROVAL_POINTS = none, D-003). **Human override:** none.
- **Why master and not auto-pass (lean §3.6):** QA's PC-3 ("three engines, one worker, 0 failed") is not met literally (1 non-timeout failure), and a new Sev-4 (DEF-047) is left open, which needs a deferral decision.
- **Artefacts evaluated (read first-hand):**
  - [PR #165](https://github.com/sankumar76/Nutrelia-App/pull/165), head `a312897`, OPEN, MERGEABLE, base `master` = `9d2909d`. `git diff origin/master...a312897 -- . ':!docs'`: five files only, all `e2e/*.spec.ts` (+33/−4): `nut-15-qa-banner-cookie`, `nut-15-qa-no-sideways-scroll`, `nut-18-login-a11y`, `nut-18-qa-shell`, `nut-19-qa-age-gate`.
  - **Reviewed code = merge code:** the reviews are on `4bf4290`. `git log --first-parent 4bf4290..a312897`: `631ef5a` (review files), `7eafbf7` (QA docs, test plan §10), `f54b6ff` (merge of `origin/master` `9d2909d`, NUT-256, gated separately) and `a312897` (QA report, DEF-047 file). No change to the five specs since review.
  - Reviews `docs/06-reviews/NUT-255/` (`631ef5a`): standards AWC (0/0/0/2/4), quality AWC (0/0/0/1/4), performance AWC (0/0/0/1/1), security APPROVE (0/0/0/0/3); consolidated: no fix list, C-01 to C-04 Minor, I-01 to I-07 Info. Jira NUT-255 comments 15953, 15955, 15958.
  - QA: `docs/07-qa/NUT-255-test-report.md` and `docs/07-qa/defects/DEF-047-…md` at `a312897`; Jira NUT-255 16072, NUT-96 16073; PR comment 8135194105; Jira NUT-259 (To Do, Low, labels `aiid-DEF-047`, `sev-4`); GitHub #170.
  - **CI read by master with `gh run view`:** PR run **52200288291 on `a312897`: completed, success** — `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all success. PR run 52175045093 on `f54b6ff`: success. 
  - **`master` push history for DEF-047 (master's own check, logs only):** 15 push runs from 16 Dec to 27 Dec (`6f273c4` … `9d2909d`). The G-02 test (`nut-15-qa-no-sideways-scroll.spec.ts:125`, "no console error, warning or page error … (AC10 / G-02)") failed its first WebKit attempt and passed on retry #1 **once**, in run 51166787858 on `23556ab` (22 Dec, `e2e (webkit 2/3)`, "1 flaky"). That is before this branch existed (first commit `d531117`, 23 Dec). 0 of 15 WebKit jobs red; never two in a row. Measured CI first-attempt rate about 1 in 15 (about 7 %).

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports | ✱ | ✅ | `docs/06-reviews/NUT-255/{standards,quality,performance,security}.md` + consolidated (`631ef5a`) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | All four: 0 Blocker, 0 Critical, 0 Major |
| G6-3 | Majors fixed or accepted | | ✅ | None raised |
| G6-4 | Findings cite file:line | | ✅ | e.g. QLT-01 `nut-19-qa-age-gate.spec.ts:28-34`; PRF-01 `:31-33`; STD-02 `nut-15-qa-no-sideways-scroll.spec.ts:23` |
| G6-5 | Reviewed code = merge code | | ✅ | No spec change after `4bf4290` (first-parent log above); `f54b6ff` brings only gated NUT-256 code |
| G6-6 | Minors placed | | ✅ | C-01, C-02, C-04 (+ I-06 watch) → #174 (C129). C-03 → squash title (M3); STD-01 branch prefix deviation accepted (ruling 6) |
| G7-1 | Every expected-fix item verified with evidence | ✱ | ✅ | DEF-045 and DEF-023 expected results: PC-1 (worst 46.8 s of 90 s), PC-2 (280/0/11 twice), PC-4 to PC-6, PC-8 pass; PC-3 timeouts pass, 1 non-timeout failure ruled under ruling 2; A1–A7 static checks; mutants A, B, C killed |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | None. DEF-047 is Sev-4, pre-existing (ruling 2, 3) |
| G7-3 | Regression recorded and green | ✱ | ✅ | B5 on `f54b6ff`, 2 workers, `--retries=0`: Chromium 1582/0/11, Firefox 1337/0/256, WebKit 1306/0/287, 0 flaky; `npm test` 6517 passed, 0 failed, 1 todo; lint, `tsc`, build exit 0; PR CI green on `a312897` |
| G7-4 | Exploratory notes | | ✅ | QA report "Exploratory notes" (20-minute charter on the PC-3 failure; trace; head vs base 5/20 each) |
| G7-5 | Accessibility (UI stories) | | ✅ | No UI change; axe assertions of F1, F4, F5 unchanged and kill seeded violations (mutants A, B) |
| X-1 | Rulings applied | | ✅ | D-022 (1), D-023 (1), D-024 (6) and (7), D-035, D-036, D-069 (2) leaf-spec rule |

**Rulings (D-088)**
1. **CONDITIONAL GO, not NO-GO.** Every mandatory item is met. The open items are a Sev-4 test defect that this change did not cause, Minors, and the merge hold.
2. **PC-3 accepted as met in purpose.** PC-3 exists to prove that the heavy loops do not time out at one worker; every one of them passed there (worst 15.7 s of 90 s). The one failure is DEF-047: a different test, no timeout (6.6 s), a different cause (a cancelled RSC prefetch reported as a WebKit page error), and pre-existing on two independent grounds: QA's same-build head vs base spec, 5 of 20 each; and the `master` push run 51166787858 on `23556ab`, which showed the same test flaky on CI WebKit a day before this branch existed. The literal PC-3 miss is recorded, not waived silently.
3. **DEF-047 is a below-line flake under D-023 (1), not a known failure; it does not block this merge.** D-024 (6) admits both CI-runner and quiet local ≤ 2-worker runs. Where a CI-runner measurement of the same case exists, it decides the D-023 rate, because D-023 protects the push matrix ("expected to leave the push run red after CI's one retry"), and engine behaviour on Windows WebKit is not representative of Linux CI WebKit (D-036). CI: about 7 % first-attempt (1 of 15), never twice in a row, never red. QA's isolated 1-worker Windows repeat (5 of 20, 25 %) is recorded as a worst-case figure; in QA's 2-worker runs (B1a, B1b, B5, B6) it did not fail. **Standing clarification:** a local repeat-each figure on one test can make a case a known failure only if CI-runner evidence is absent or agrees.
4. **DEF-047 deferred to NUT-259 with condition C128, blocking the next story merge after NUT-255** (D-023 (1), as C35 for #42). Owner: qa-engineer with developer (NUT-15 QA spec). Separate test-only PR, branched from `master` after NUT-255 merges (same spec file). Fix limits: the page-error assertion stays; no blanket filter of "access control checks"; only a same-origin `?_rsc=` request cancelled by the test's own navigation may be tolerated, or the test waits for prefetches to settle before the next `goto`; no `skip`, `fixme`, `test.fail`, retry or timeout change (D-022 (1); D-035 does not apply, this is a defect). Evidence: WebKit `--repeat-each=20 --workers=1 --retries=0` 0 failures, and a mutant (a real uncaught page error on a shell page) still fails G-02. It is an estimate addition (counted in C123), not a scope change.
5. **DEF-047 in the `master` WebKit job (M4) — read G-02 by name:**
   - (a) G-02 flaky (passes on retry) with the DEF-047 signature (`[pageerror] …?_rsc=… due to access control checks`): M4 is green for NUT-255; the orchestrator adds the run ID to #170 as a data point.
   - (b) WebKit job red because G-02 failed both attempts with that signature: DEF-047 becomes a **known failure** ("twice in a row", D-023 (1)). NUT-255 is **not** reverted (the cause is proven pre-existing). From that run, D-022 (1) holds every story merge until NUT-259 is merged with a green push run; NUT-259 moves to the head of the queue and the orchestrator tells master.
   - (c) Any other failure, or any timeout, in the five changed spec files on any engine: standing M4 rule, revert the five-spec change and raise a Sev-2 against NUT-255, unless the failure is proven unrelated by test name and cause; then back to master.
   - The same reading (a)/(b) applies to every later push run until NUT-259 merges; it also becomes a known failure if its CI first-attempt rate, counted over all push runs since 16 Dec, reaches 10 % (for example 2 of the first 20).
6. **Minors and Info.** C-01 (file-wide `slow()`) is accepted with QA's recorded reason (AC2-01 33.5 s in the NUT-225 Firefox run); narrowing is optional. C-02 (CI `globalTimeout`) and C-04 (comment wording) go to **#174** with C-01 and the I-06 watch (C129). C-03/STD-01: the `fix/` prefix on a test-only branch is a recorded deviation; renaming would need a new PR and re-linking for no quality gain; the squash title carries `test(e2e)` (M3). I-01 done (`7eafbf7`). I-03 existing debt. I-04, I-05, I-07 noted.
7. **I-02 settled; NUT-96 may close.** `nut-19-age-gate.spec.ts:188` failed on its 5 s URL wait on a loaded machine, not on the 30 s test timeout; not reproduced in 45 repeats, a 45-run probe or B5 (max 3.3 s of 5 s). Recorded as not reproduced. A recurrence is a **new** defect against that URL wait; DEF-023 is not reopened for it.
8. **DEF-045 and DEF-023: Verified now; Closed at M5.** C61 closes with DEF-023 at M5.

**Pre-merge steps (MERGE_POLICY all-auto)**
- **P1:** the merge hold is lifted: Santhosh has reported on the C120 sync and the orchestrator has recorded it. This gate does not lift the hold.
- **P2:** if `master` moves before the merge, update #165 from `master` with a merge commit (no force push, no rebase). If `git diff 9d2909d <new master> --name-only` lists only `docs/` files or leaf `e2e/*.spec.ts` files that no changed spec shares, CI green on the new head is enough (D-069 (2)). If it lists `src/`, `e2e/support/`, fixtures, global setup, `playwright.config.ts`, `tests/config/`, workflow or package files, QA re-runs the five changed specs on three engines, 2 workers, `--retries=0`, under the build lock, on the new head, and reports before the merge. `git diff a312897 <new head> -- e2e/nut-15-qa-banner-cookie.spec.ts e2e/nut-15-qa-no-sideways-scroll.spec.ts e2e/nut-18-login-a11y.spec.ts e2e/nut-18-qa-shell.spec.ts e2e/nut-19-qa-age-gate.spec.ts` must be empty unless a conflict was resolved; a resolved conflict goes back to quality and QA as a delta.

**Merge steps**
- **M1:** PR CI green in all four jobs, checked by job name (`quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`), **on the exact head that is squash-merged**. For `a312897` this is **already met** (run 52200288291, read by master). It must be met again on any new head from P2.
- **M2:** consolidated PR comment; labels `ai-delivery`, `test`, `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `test(e2e): bound heavy-loop specs with scoped slow() and an AC10 split (DEF-045, DEF-023) [NUT-255] (#165)`. Body names D-088, NUT-96, C128 (NUT-259, #170), C129 (#174), and closes the DEF-045 and DEF-023 GitHub issues (#157, #75) only if M4 is green; otherwise reference them without closing keywords.
- **M4:** watch the first `master` push run after the merge in all 11 jobs; read the five changed specs by name on Firefox and WebKit; apply ruling 5 to G-02.
- **M5:** when M4 is green (flaky G-02 under ruling 5 (a) allowed), QA moves NUT-255 and NUT-96 to Done and closes DEF-045 and DEF-023, writing the Fixed and Verified rows from the QA report into both defect files on the ledger branch; the orchestrator records DEF-045, DEF-023 and C61 closed. If M4 is red only by ruling 5 (b), DEF-045 and DEF-023 close on the next push run that is green in all 11 jobs.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C128 | qa-engineer with developer | NUT-259 / #170 (DEF-047); `e2e/nut-15-qa-no-sideways-scroll.spec.ts` G-02 | Test-only fix within the ruling 4 limits; WebKit 20× 1-worker 0 failures; page-error mutant still fails; lean story cycle | **Before the next story PR after NUT-255 merges to `master`**; at once if ruling 5 (b) fires |
| C129 | qa-engineer (C-01, C-04, I-06); solution-architect + developer (C-02) | #174 | C-02 CI `globalTimeout` with the number in architecture §9.2; C-04 comment fix; C-01 optional narrowing; I-06 sprint-regression watch | C-02 before G8 or the next CI topology change; C-01, C-04 with the next change to those files or before G8 |

**Housekeeping (not a condition):** scratch worktree `wt-s3-qa255-scratch` still holds two untracked probe specs; QA's removal was refused by the permission system and must not be worked around. The housekeeper or Santhosh removes it.
**Risks registered:** no new risk. RISK-018 note: a fourth cause class (a pre-existing engine-specific flake hidden by CI's retry for days); mitigation C128 and ruling 5. Score unchanged, 3 × 3 = 9 🟡.
**Decisions recorded:** D-088.
**Rationale:** a five-file, test-only change that keeps every assertion and data set, proven by four clean reviews, a full three-engine regression with 0 failures, margin data and killed mutants. The single extra failure is an older WebKit race that `master` already showed; it is tracked and must be fixed before the next merge, so the trunk is protected without a round trip.

## NUT-262 (DEF-048) story gate: GO, auto-pass (lean rule)

- **Date:** 2026-12-31 · **Decided by:** orchestrator (lean-delivery §3.6 auto-pass) · **PR:** #181 · **Head:** `3bd84ebe989e1085d1c52028805026d698ef6e7a` (base `c0fabac`); `package-lock.json` only, js-yaml 4.3.2 → 4.3.3 (GHSA-2xrw-5p2q-h55j). Ordered as the next and only merge by D-089 (2) and D-090.
- **G5 (orchestrator):** rests on CI per D-063 (1)(2): run 53039101847 4/4 green. Developer's local `npm ci`, `npm audit --audit-level=high` (0 high/critical), `npm run lint` and `npx tsc --noEmit` all exit 0.
- **Reviews (`docs/06-reviews/NUT-262/`, consolidated `5ae6b3d`):** standards AWC (Info 2), security APPROVE (Info 2), performance APPROVE (none), quality APPROVE (Info 4). Zero Blocker/Critical/Major/Minor.
- **QA:** ACCEPT (`docs/07-qa/NUT-262-test-report.md`, `81bd3e1`), 0 defects. D-089 (2) evidence: `npm ls js-yaml` one copy 4.3.3; master audit 1 high (run 53026915804), fix head 0 high/critical (run 53039101847); lint recorded as "ESLint unaffected" (QLT-01: flat config, js-yaml not loaded by lint); Semgrep ran, 74 rules, 0 findings.
- **Regression:** PR CI under D-063: 6516 unit/integration passed (1 skipped, 1 todo; AC1-12 skip pre-existing), Chromium e2e 1582 passed / 11 skipped / 0 failed. Firefox and WebKit are covered at M4.
- **Rebuttals pending:** none.
- **Follow-ups:** QLT-04 CI gaps → #182 (`tech-debt`; branch protection needs Santhosh as repository admin). SEC-02, STD-02 accepted as Info.
- **Merge plan (D-089 (2)):** M1 met (4/4 on the exact head, master unchanged at `c0fabac`). M2 PR comment and labels. M3 squash title `fix(deps): bump js-yaml to >=4.3.3 for GHSA-2xrw-5p2q-h55j [NUT-262] (#181)`, body `Refs #179` (no closing keyword). M4 all 11 jobs green on the first master push run, audit 0 and Semgrep run; a G-02 failure with the DEF-047 signature is recorded on #170 and does not fail the fix (D-090 (c)); then every worktree runs `npm ci`. M5 QA closes DEF-048 (#179) and moves NUT-262 to Done.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-117 (STORY-02.03a) Email verification (AUTH-03) · PR #171 — 2026-12-31

- **Decision: CONDITIONAL GO** (attempt 1) · **Decided by:** master. It could not auto-pass because a Sev-4 product defect is carried (DEF-049).
- **Heads:** code reviewed at `e07cdd4` (round 2). QA evidence is on `b13d54b` (`master` `c0fabac` merged in) and the report is on `db7a77b`. `src/` has not changed since `e07cdd4`. After it came only QA test files (`a01d8a8`, `94b6bd3`, `779b909`, all QA-owned: new `nut-117-qa-*` specs and Vitest files, `e2e/support/nut-117-qa.ts`, and an additive list entry in `e2e/support/nut-16-qa.ts`), the merge of #165's five leaf specs, and docs. `master` has moved since by `package-lock.json` only (`fc49def`, NUT-262).
- **Readiness only.** D-090 holds the merge until NUT-259 is on `master` with a green push run.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | `docs/06-reviews/NUT-117/{standards,quality,performance,security}.md`; consolidated `bd46074` (F1–F14) |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | Round 1: 0 Blocker and 0 Critical in all four |
| G6-3 | Majors fixed or accepted | ✱ | ✅ | SEC-01 fixed (security round 2 `9370003`: non-JWT fixture, exact `.gitleaksignore` fingerprint, CI job 161440370166 ran Gitleaks, audit and Semgrep); QLT-01 fixed (quality round 2 `4a8b3f6`: banner messages in one `role="status"` region, tests in `verification-screens.test.tsx:116-152` and `nut-117-banner.spec.ts:70-110`) |
| G6-4 | Findings cite file:line | | ✅ | e.g. SEC-08 `src/lib/contracts/verification.test.ts:10`; QLT-09 `e2e/nut-117-answers-a11y.spec.ts:85` |
| G6-5 | Reviewed code = merge code | | ✅ | No `src/` change after `e07cdd4` (`git diff --name-only e07cdd4 779b909 -- src` is empty). F7–F14, the standards and performance Minors, were regression-checked by quality in round 2. Standards and performance are not re-run (lean §3.5: only reviewers who asked for changes) |
| G6-6 | Verdicts | | ✅ | standards AWC, performance AWC, security AWC (round 2), quality APPROVE (round 2). No rebuttal pending |
| G7-1 | Every AC verified with evidence | ✱ | ✅ | QA report, AC matrix: AC-1 to AC-10 pass; AC-10 passes with DEF-049 noted. AC6-17 mutation check fails on both mutants. Both test deviations confirmed by QA (the AC1-07 invariant; the scoped axe `test.slow()`) |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | Against the story: Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 1 (DEF-049). DEF-048 is project-wide and fixed on `master` in `fc49def` |
| G7-3 | Regression recorded and green | ✱ | ✅ | `npm test` 6701 passed / 0 failed / 1 todo. Full three-engine regression in 3 shards (1 worker): 8 failures, all explained. 7 were WebKit 30 s timeouts while an outside process loaded the machine, with no assertion failed; after Santhosh closed that process they pass at normal timeouts on `b13d54b` (max 19.8 s). This is the DEF-023 family under D-035 (2), and #165's scoped `slow()` now covers five of them. 1 was QA's own preview spec sharing the database; it was fixed with a scratch database (`779b909`) and the pair passed 3/3. The #165 specs and `nut-17-register` pass on `b13d54b` on 3 engines (337/0/11). CI on `b13d54b` is green except the DEF-048 audit step |
| G7-4 | Exploratory notes | | ✅ | Probes P1–P8; P1/P2 → DEF-049 |
| G7-5 | Accessibility (UI story) | | ✅ | axe light and dark, focus, keyboard order, targets, 320 px, reduced motion: pass |
| N-1 | NFR-01 first-load budget | | ⚠️ | `/register` 203,125 B of 204,800 B (1,675 B headroom, 99.2 %); `/verify-email` 201,900 B. Within budget and guarded by G-03 → RISK-024 note, not a condition |
| N-2 | NFR-16 enumeration | | ✅ | Resend timing medians 557 / 563 ms with no usable signal; D-085 residual (#167) unchanged |

**Rulings (D-091)**
1. **CONDITIONAL GO.** Every mandatory item is met. The open items are one Sev-4 defect, Info notes and the queue.
2. **DEF-049 is deferred (Sev-4, product) under C130.** Nothing is disclosed: B's address is not shown, B's mail goes only to B's own account, and a reload corrects the page. The case needs two accounts in one browser and is outside the AC-10 scenarios, which pass. The fix needs a UX choice between the three outcomes in the defect file, so it is not a one-line fix in this PR.
3. **The `/register` margin is a risk note on RISK-024, not a condition.** The budget is met and G-03 fails the build over it. Headroom is now 1,675 B, down from 1,808 B. The next client-code change on `/register` (NUT-119, C57) must bring #47 or an equal lever, as RISK-024 already requires.
4. **The orchestrator's interim test approvals are ratified.** The AC1-07 change was accepted by quality (QLT-10) and confirmed by QA. The scoped axe `test.slow()` is allowed by architecture T3, accepted by quality and confirmed by QA. Both are in the Dev Record.
5. **Info notes:** SEC-08 stays with the standing note (change the fixture the next time `contracts/verification.test.ts` is touched). QLT-09 (make the `slow()` Firefox-only) is optional. The ux-spec already has the F6 copy (0.9.16), so that item is closed. STD-08 resolves with #153; STD-10 goes to M3 and the architecture §10 update; PRF-07 goes to product-manager. The hosted P-13 check is for Santhosh in the Sprint 3 review package.

**Pre-merge steps (MERGE_POLICY all-auto)**
- **P1:** the D-090 hold has lifted: NUT-259 is merged, and its push run is green in all 11 jobs with G-02 passing on the first attempt in every WebKit and Firefox shard.
- **P2:** merge `master` into #171 with a merge commit (no rebase, no force push). If `git diff c0fabac <new master> --name-only` lists only `docs/`, `package-lock.json` (NUT-262) and NUT-259's `e2e/nut-15-qa-no-sideways-scroll.spec.ts` (NUT-117 does not change that file), or a new leaf file only it uses, then CI green on the new head is enough (D-069 (2), D-063 (1)). If it lists `src/`, `e2e/support/`, fixtures, global setup, `playwright.config.ts`, `tests/config/`, the workflow or `package.json`, QA must first re-run the `nut-117-*` specs, the `nut-16` QA specs and the affected specs on 3 engines (2 workers, `--retries=0`, under the build lock) and report. Any client-code change from `master` also needs the G-03 figures for `/register` and `/verify-email` again. If a conflict is resolved, the delta goes back to quality and QA.

**Merge steps**
- **M1:** PR CI green in all four jobs (`quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)`) **on the exact head that is squash-merged**. `security` must be fully green: Gitleaks, `npm audit` 0 and Semgrep all run. The D-089 (3) exception no longer applies, because the fix is on `master`.
- **M2:** consolidated PR comment; labels `ai-delivery`, `feature`, `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `feat(auth): email verification, resend and unverified banner (AUTH-03) [NUT-117] (#171)`. Drop the `92c957d` WIP text from the body (STD-10). Name D-091. Reference #180 (DEF-049), #172, #173 and #166 **without** closing keywords.
- **M4:** the first `master` push run, all 11 jobs. Read by name on Firefox and WebKit: the `nut-117-*` specs, `nut-17-register`, `nut-19` age gate and the `nut-16` QA specs. A failure there, including a 30 s timeout on a CI runner, follows the standing rule: revert and raise a Sev-2 against NUT-117, unless the failure is proven unrelated by test name and cause; then back to master. A G-02 failure after NUT-259 is a NUT-259 matter (D-090 (4)), not NUT-117's.
- **M5:** on a green M4, QA moves NUT-117 to Done. DEF-049 stays open under C130. Then every worktree runs `npm ci`.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C130 | ux-expert (expected behaviour), then developer (fix) and qa-engineer (verify); scrum-master schedules | NUT-263 / #180 / DEF-049; ux-spec 4.8.2 / 4.9.1 | ux-expert picks one of the three outcomes in DEF-049 (the page notices the account change, the text names the address the mail goes to, or it names no address). Developer fixes it with a two-tab regression test; lean story cycle | Planned in the first sprint after the Sprint 3 customer review ("changes and defects first"); **hard limit G8** |

**Risks registered:** no new risk. RISK-024 note: `/register` headroom is 1,675 B at NUT-117 (`b13d54b`), down from 1,808 B; score unchanged, 3 × 3 = 9 🟡. The risk-register row is not edited in this pass (the brief limited commits to the gate and decision logs); the orchestrator should ask master to add the note.
**Decisions recorded:** D-091.
**Rationale:** ten ACs pass with three-engine evidence, both Majors are closed with proof that the scanners ran, and every regression failure is explained and re-run green at normal timeouts. The one product defect is a misleading message in a rare two-account case with no disclosure, so it is tracked to G8 rather than costing a review loop.

## Story gate (lean: G6 Peer Review + G7 QA Acceptance) — NUT-259 · DEF-047 (Sev-4, test) G-02 WebKit page error on a prefetch cancelled by navigation · C128 · PR #175 — 2027-01-01

- **Decision: GO** (attempt 1) · **Decided by:** master. It came to master because no full local three-engine regression was run.
- **Head:** `4cd934e73deb3437e839079ded892875083c79db` (fix `da95e23` plus a merge of `master` `fc49def`). `git diff --name-only origin/master 4cd934e` lists only `e2e/nut-15-qa-no-sideways-scroll.spec.ts` (+6 lines: an import, a comment, and `await waitForRequestQuiet(page)` after each `open()` in G-02). The helper `e2e/support/app-ready.ts` is unchanged and already used by four other specs.
- **`master`:** `fc49def`. NUT-262's M4 push run 53071528746 is `success`.

| # | Check | Mandatory | Result | Evidence |
|---|-------|-----------|--------|----------|
| G6-1 | Four reports present | ✱ | ✅ | `docs/06-reviews/NUT-259/` on `docs/NUT-259-reviews`: quality `b495602`, standards `44e2703`, performance `08059cb`, security `9d42b77`; consolidated |
| G6-2 | Zero open Blocker/Critical | ✱ | ✅ | 0 in all four |
| G6-3 | Majors fixed or accepted | ✱ | ✅ | None raised |
| G6-4 | Findings cite file:line | | ✅ | QLT-01 `e2e/support/app-ready.ts:57-71`; SEC-01 `tests/acceptance/nut-14/browser.ts:58-59, 90` |
| G6-5 | Reviewed code = merge code | | ✅ | All four reviewed `4cd934e`, the PR head (`gh pr view 175`) |
| G7-1 | C128 fix limits and evidence (the expected results of the defect) | ✱ | ✅ | Page-error assertion and `watchPage` listener unchanged; no filter; no `skip`, `fixme`, `test.fail`, retry or timeout change (diff read by master). WebKit `--repeat-each=20 --workers=1 --retries=0`: 20/20 (22.0–26.4 s), against 5/20 failures before the fix. Mutants M1–M3 each fail, naming the injected error, on all 3 engines, with no timeout |
| G7-2 | No open Sev-1/Sev-2 | ✱ | ✅ | None. DEF-047 is Sev-4 and is being fixed here |
| G7-3 | Regression recorded and green | ✱ | ✅ | **D-069 (2) leaf-spec rule applies:** (a) only one `e2e/**/*.spec.ts` changes; (b) the change adds only a wait, with no database write, seed, cleanup or shared state (confirmed from the diff by master); (c) the whole spec ran on 3 engines, `--retries=0`, under the build lock, on `4cd934e`: 30/30 (the DEF-012 `test.fail` counts as expected); (d) PR CI 53073116059 on `4cd934e` is 4/4 green (`gh run view`: headSha `4cd934e`, success), with the full Chromium suite 1582/0/11, unit and integration tests, lint, `tsc`, build, and `security` fully green; (e) is M4 |
| G7-4 | Exploratory notes | | ✅ | Root-cause charter in the QA report and the DEF-047 file ("Root cause and fix plan", `0edff9f`) |
| G7-5 | Accessibility | | ✅ | No UI change |
| X-1 | QA's own plan | | ⚠️ | DEF-047 plan steps 2 and 3 (Chromium and Firefox ×10; the whole spec at 2 workers as well as 1) were not run. C128 does not require them. The 3-engine spec run and the mutants cover them. Recorded, not a condition |

**Rulings (D-092)**
1. **GO.** Every mandatory item is met. No local full three-engine regression is needed: this is exactly the case the standing D-069 (2) leaf-spec rule covers, and (a) to (d) are met; (e) is M4. D-063 is not the basis, because this change is a spec, not a dependency. The NUT-255 full run was needed because #165 changed five specs at once, with `slow()` budgets shared across files.
2. **QLT-01 is accepted** (the quiet window counts request starts, so a residual race is possible). It can only show up as a failure, never as a false pass, and the D-090 (4) push run tests it on Linux. The fallback is fallback 1 in the DEF-047 file.
3. **SEC-01 (pre-existing Minor: CSP events read from the last document only) and SEC-05 (the same missing quiet wait in `nut-15-qa-csp-render.spec.ts`) join #174 under C129.** They are due with the next change to those files or before G8, whichever comes first. QLT-04 (worst case 16 × 5 s = 80 s of the 90 s limit) is watched at M4 and stays with C129's C-02 (`globalTimeout`). STD-01 is handled by the M3 title. QLT-02 is done.

**Pre-merge:** `master` must still be `fc49def` at the moment of the merge. Otherwise merge `master` in, and D-069 (2) (a) and (b) must still hold for the combined diff; if anything outside docs came in, CI green on the new head plus the 3-engine spec run are needed again.

**Merge steps**
- **M1:** PR CI green in all four jobs on the exact head squash-merged. Already met for `4cd934e` (run 53073116059, read by master).
- **M2:** consolidated PR comment; labels `ai-delivery`, `test`, `review:{standards,quality,performance,security}-approved`, `gate:g6-pass`, `gate:g7-pass`.
- **M3:** squash title `test(e2e): wait for request quiet before leaving each G-02 page (DEF-047) [NUT-259] (#175)`. The body names D-088 (4), D-090 and D-092 and `Refs #170` **without** a closing keyword, because #170 closes only at M5.
- **M4, which is also the D-090 (4) lift check:** the first `master` push run after the merge.
  - (a) All 11 jobs are green.
  - (b) G-02 (`nut-15-qa-no-sideways-scroll.spec.ts`, "no console error, warning or page error on any shell page at four widths") is read by name in the shard that runs it on each engine: today `e2e (webkit 2/3)` and `e2e (firefox 2/4)`. If the shard split has moved, find it by name and confirm it **ran** (not absent or skipped). It must pass on the **first attempt**, with no `retry #1` line and no `flaky` entry for it.
  - (c) PRF-01: record G-02's CI time on Firefox and WebKit on #170. A time above 45 s (half the 90 s limit) is added to #174 under C-02. It is not a failure.
  - If (a) and (b) hold, the D-090 hold lifts from that run, and the orchestrator records it.
- **M5 (only if M4 lifts the hold):** QA fills the Status, Fixed and Verified rows of the DEF-047 file on the ledger branch (Verified = the M4 run ID) and moves NUT-259 to Done. The orchestrator closes #170 (`state_reason: completed`) with the run ID, and records C128 closed, DEF-047 closed and the D-090 hold lifted. DEF-047 stops being a known failure from that run.

**If G-02 fails at M4 (ruling 4 of D-092)**
- **The DEF-047 signature, flaky or red after retry: keep the change, do not revert.** It only adds waits and cannot hide an error. Reverting would bring back the version that fails 25 % locally. The D-090 hold stays. DEF-047, #170 and NUT-259 stay open. NUT-259 goes back to qa-engineer with developer for fallback 1 (also wait until every started same-origin `?_rsc=` request has finished). That is a new test-only PR under the same C128 limits and D-069 (2), with the same evidence (WebKit 20× 0 failures, M1–M3). Then back to master.
- **A G-02 timeout, or a G-02 failure with a different message:** the standing M4 rule applies. A timeout that comes from the added waits is caused by this change: revert it, raise a Sev-2 against NUT-259, and come back to master. A different page error is a real finding for NUT-15 AC-10: do not revert; QA raises it as a new defect, and master rules.
- **A failure in any other spec:** by construction it is not caused by this change (leaf spec, D-069 (2)). It is read under D-022 and D-023 as usual, and the hold stays until a run meets (a) and (b).

**Conditions:** none new. C129 (#174) gains SEC-01 and SEC-05 (ruling 3).
**Risks registered:** no new risk. RISK-018 is unchanged until M4.
**Decisions recorded:** D-092.
**Rationale:** a six-line test-only change that waits instead of filtering, proven by 20/20 on the engine that failed, mutants that still fail on all three engines, the whole spec green on three engines, and a fully green CI. The Linux Firefox and WebKit proof is the merge run itself, and the hold stays in place until that run is clean.

## Governance record (no gate) — DEF-050 (Sev-2, NUT-264, #183) post-merge defect against NUT-117: merge scope, C131, priority (D-093) — 2027-01-01

- **Trigger:** QA filed DEF-050 after NUT-117 merged (`66d211c`, Done). On a hosted Preview the confirm-email link would be built from the Production alias (`src/server/auth/origins.ts:43`, `:50`; `auth.ts:114`), where nothing is deployed. This is predicted from the code and not yet seen hosted. Exposure today: none, because the Preview has not been synced to a commit with NUT-117.
- **Rulings (D-093):**
  1. **Merges not held:** NUT-153, NUT-119 and other unrelated stories merge on their own gates. D-022 (1) does not apply (no failure in the push matrix). **Held until the DEF-050 fix merges:** P-13, Santhosh's single fork sync, the merge of NUT-118, and any PR whose diff touches `src/server/auth/origins.ts`, the `baseURL` or `trustedOrigins` wiring in `auth.ts`, `verification-mail.ts`, or other code that builds absolute links. The orchestrator checks this at each P2.
  2. **NUT-117 stays Done** (the D-091 gate was correct on its evidence). New condition **C131**.
  3. **DEF-050 is first in the developer queue:** the architect's ruling against ADR-002 first, then the fix with the local test condition, four reviews, QA and a story gate. NUT-153 and NUT-119 are not re-ordered. At the Tue 5 Jan re-forecast it counts as an estimate addition. Any resulting move of the Sprint 3 review or the release date goes to Santhosh.
  4. **Recommendation:** the test strategy gains a rule that code reading `VERCEL_*` variables needs a local test with distinct placeholder hosts.

**Conditions**
| # | Owner agent | Artefact | Required change | Due |
|---|-------------|----------|-----------------|-----|
| C131 | solution-architect (ruling), developer (fix), qa-engineer (verify), Santhosh (sync and P-13) | NUT-264 / #183 / DEF-050; `src/server/auth/origins.ts`, `origins.test.ts`; NUT-117 | The fix merged, with all three rows of the DEF-050 local test condition passing (unit, integration with resend, and the case with no branch or deployment host). Then one fork sync and P-13 passing on the Preview. NUT-117 is not marked Customer-accepted before that | **Before the Sprint 3 customer review package presents NUT-117**; hard limit G8 |
| (DoR) | scrum-master | NUT-118 | Add the DEF-050 local test condition for the reset link to its ACs and DoR; its merge waits for the DEF-050 fix | Before NUT-118 is Ready |

**Risks registered:** no new risk. The cause class (hosted-only behaviour not visible to local QA) is close to RISK-025 and RISK-026. The risk-register row is not edited in this pass, because the brief limited commits to the gate and decision logs.
**Decisions recorded:** D-093.
