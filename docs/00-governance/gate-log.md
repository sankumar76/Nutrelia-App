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
