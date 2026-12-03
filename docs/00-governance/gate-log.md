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
