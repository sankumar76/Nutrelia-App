# EPIC-03: Profile, onboarding and targets

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S1, S2, S3); PROF-02, TGT-03, TGT-04 are v1.1 |
| Priority | 3 (RICE 1.85) |
| Status | Draft |

## Goal & User Value
A new user answers a short health profile and sees calorie, macro and water targets worked out for them (ICMR-NIN or General guideline), can edit them in grams or percent, and can reset. People who should not diet (pregnant, breastfeeding, BMI under 18.5) are protected: "Lose" is blocked and they see maintenance targets with advice to talk to a doctor or dietitian.

## Requirements Covered
- Functional (9): PROF-01, PROF-03, PROF-04, PROF-05, TGT-01, TGT-02, TGT-05, TGT-06, TGT-07
- Enabler (1): one-page constants summary for the dietitian (D-008), S2
- Non-functional owned here: NFR-15 (100% golden reference profiles; dietitian sign-off H5 is a G8 condition), NFR-18 (constants only in `config/nutrition-guidelines.ts`)
- Business rules: BR-001, BR-002, BR-003, BR-013, BR-014

## Scope
**In:** 18+ gate, disclaimer, BMI, 4-step onboarding with resume, Mifflin-St Jeor targets, guideline switch, grams / percent, reset, water 35 ml/kg, TGT-07 safety rule.
**Out:** weight log and chart (PROF-02), recalculation on change (TGT-03), extra limits (TGT-04), profile photo (A-ARCH-05): v1.1. Photo shows an initials avatar.

## UX & Architecture References
- Screens / journeys: SCR-02 (DOB), SCR-06, SCR-07, SCR-20 Profile, SCR-21 Targets; UJ-01, UJ-09. **TGT-07 states are designed in UX section 6.T (v0.7)**. In v1.0 SCR-21 renders the Targets tab only (Water tab WAT-02 and Sharing tab SHR-03 are v1.1; the Diary columns tab is v1.1, architecture section 12 row 15); SCR-20 has Profile, Security and My data
- Components: C04, C05; `lib/targets/safety.ts`; architecture §4 "TGT-07 safety rule"

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-03.01 18+ gate on date of birth (PROF-04) | Under-18: polite block, 0 rows written | Happy / unhappy path | 02.01 | S1 |
| 2 | STORY-03.02 Health disclaimer at sign-up (PROF-03) | Must be acknowledged before the account is created | Business rule | 02.01 | S2 |
| 3 | STORY-03.03 BMI function with category (PROF-01) | Pure function + golden tests; shown on SCR-06 / SCR-20 once fields exist | Data variation | none | S2 |
| 4 | STORY-03.04 Constants summary for the dietitian (enabler) | One page generated from the config; lists the TGT-07 threshold | Enabler (H5 evidence) | 03.06 | S2 |
| 5 | STORY-03.05 Onboarding steps 1-3 with resume (PROF-05) | Name, body, goal; ranges per UX §6 | Workflow step | 03.03 | S3 |
| 6 | STORY-03.06 Guideline config and target calculation (TGT-06, TGT-01 part) | Pure `lib/targets`, golden profiles | Business rule | none | S3 |
| 7 | STORY-03.07 Step 4 shows targets for confirmation (TGT-01) | Saved as `target` row | Workflow step | 03.05, 03.06 | S3 |
| 8 | STORY-03.08 Edit targets, grams or percent, reset, water (TGT-02, TGT-05) | Percent mode sums to 100% | CRUD (update) | 03.07 | S3 |
| 9 | STORY-03.09 Safety rule for vulnerable users (TGT-07) | Lose blocked, maintenance targets, banner | Business-rule variation | 03.05, 03.06 | S3 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given a date of birth under 18, when registering, then a friendly block shows and 0 rows are written (PROF-04).
- [ ] EAC-2: Given the reference profiles in config, when targets are calculated, then 100% match golden values; suggested calories never fall below 1,200 (female) / 1,500 (male) (BR-002).
- [ ] EAC-3: Given a profile with Pregnancy, Breastfeeding or BMI < 18.5 (threshold `TARGET_SAFETY.lowBmiThreshold`, edge tests at 18.49 / 18.5), when choosing a goal, then Lose is disabled with its reason, the advice banner shows on SCR-06 step 3, SCR-07, SCR-20 and SCR-21 (UX A-30, accepted by PO 2026-12-03: same component, and SCR-21 is where the calorie refusal and the EAC-6 notice appear), and targets equal maintenance.
- [ ] EAC-4: Given the same profile and a crafted request that bypasses the UI, when `saveOnboardingStep` or `updateProfile` is called with LOSE, then the server refuses with `GOAL_LOSE_BLOCKED`; no stored goal is changed silently.
- [ ] EAC-5 (A-ARCH-09 **confirmed**, see C12 below): Given TGT-07 applies, when the user saves custom targets in grams or percent mode whose resulting calories are below maintenance, then the save is refused with the field error `CALORIES_BELOW_MAINTENANCE`, the plain message from UX 6.T and the value the user typed kept; values at or above maintenance save normally; every other custom value keeps its normal bounds and the BR-002 floor; Reset to recommended returns maintenance.
- [ ] EAC-6: Given the rule starts to apply after targets were saved below maintenance (profile edited later; TGT-03 recalculation is v1.1), then the user is told on the Targets screen, nothing is overwritten silently, and any further save must meet EAC-5.
- [ ] EAC-7: Given the config file, then every constant (incl. the BMI threshold) lives only there (grep test, NFR-18) and the dietitian summary is generated from it. Dietitian written sign-off (H5) is a G8 condition, not a story.
- [ ] EAC-8: Given the journey register → onboarding → targets, then a new user reaches confirmed targets in ≤ 2 minutes (AUTH-01 fit criterion, measured at S3 because the wizard ships in S3).

## C12 note: A-ARCH-09
Confirmed because "targets equal maintenance" would otherwise be undone by one edit, exactly for the users the rule protects. Raising calories above maintenance stays allowed. Implication for PM/architect (no scope change): the PRD fit criterion text "targets equal maintenance" is read as "never below maintenance"; EAC-6 is a PO assumption (AS-PO-01) that architect should confirm is cheap (server check in `saveTargets` plus a banner).

## Dependencies & Risks
The TGT-07 states are designed (UX section 6.T; F-01 closed; wording in `en.json`, final text needs the dietitian, A-28 and H5). The server error for the below-maintenance refusal is the field error `CALORIES_BELOW_MAINTENANCE` (architecture section 4, A-29 confirmed: Gain gets maintenance targets and no surplus while the rule applies). RISK-012 (dietitian, H5 by 15 Jan), RISK-001. PROF-01's data entry arrives with PROF-05 in S3, so S2 delivers the function only.
