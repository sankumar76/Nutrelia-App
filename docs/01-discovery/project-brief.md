# Project Brief — Nutrelia

| Field | Value |
|-------|-------|
| Version | 0.5 (Draft). 0.5: FR count 59 in v1.0 (D-011); dietitian validation date per D-068 (OQ-02). 0.4: plan facts aligned to release plan v1.0 (S1 to S10, release-plan version, dietitian date H5 per D-068); no other change. 0.3: release date updated to about Thu 25 Mar 2027 (Sun 28 Mar at the latest) per D-068; no other change. 0.2: release date updated to Fri 19 Feb 2027 per D-049 |
| Author | business-analyst |
| Date | 2026-12-03 |
| Status | In Review (input to lean G2 = G1 + G2) |
| Intake | [NUT-1](https://sankumar76.atlassian.net/browse/NUT-1) · Size L · Sponsor: Santhosh |

Lean profile: `REQUIREMENTS.md` (v1.0 draft) **is** the requirements catalogue; this brief frames the problem, goals, rules and traceability and links to it rather than copying it. UX is already approved ([ux-spec](../03-ux/ux-spec.md), input only).

## 1. Problem

- **Who:** adults (18+), India first, who track food, calories and macros, especially people eating Indian home-style meals.
- **Current situation:** existing trackers (e.g. MyFitnessPal) need multi-step search-and-pick per item. Their Indian food data is messy and duplicated: the owner's own four MyFitnessPal exports hold 2,581 food rows that reduce to 194 distinct foods, 69 of them logged at more than one quantity ([REQUIREMENTS §5.1](../../REQUIREMENTS.md)).
- **Impact:** logging is slow and inconsistent, so users abandon tracking. No baseline measurements of logging time or retention exist (ASSUMPTION-01).
- **Outcome wanted:** type `Chapathi 2, Dal 1 cup`, see nutrition against personalised targets, log activity, and share the diary with chosen friends ([§1.1](../../REQUIREMENTS.md)).

## 2. Goals and success metrics

New product, so baselines are "none". Targets marked (R) come from `REQUIREMENTS.md`; the rest are proposed by the BA and must be confirmed (ASSUMPTION-02).

| ID | Goal (from §1.1) | Metric | Target | By |
|----|------------------|--------|--------|----|
| GOAL-01 | Fast logging | Share of typed meals parsed correctly on the seeded test set of Indian-meal phrases | ≥ 95% of meals (D-006); examples in §6.2 parse as specified (R) | v1.0 release |
| | | Local food search latency / diary page load on 4G | < 300 ms / < 2 s (R, NFR-01) | v1 release |
| | | Time to log a meal | ≤ 20 s (D-006), measured in the sprint-review walkthrough | v1.0 release |
| GOAL-02 | Personalised, editable targets | Targets shown for confirmation at end of onboarding; new user registers to seeing targets | ≤ 2 min (R, §14); targets match reference calculations from the config for 100% of test profiles (proposed) | v1 release |
| GOAL-03 | Clean, de-duplicated food DB | **v1.0:** INDB and IFCT 2017 loaded as read-only reference data and searchable (FDB-08); public DB has no user or admin writes, so no duplicates can arise (FDB-05/06 deferred) | 100% of loaded INDB/IFCT rows searchable; 0 duplicate public-DB writes possible (R, D-004) | v1.0 release (G8-ready about Thu 2027-03-25, Sun 2027-03-28 at the latest, per D-068; was Fri 2027-02-19, D-049) |
| | | **v1.1:** duplicate-free public DB enforced on every write (FDB-05/06, 0 duplicates by normalised name + brand); 194-food MFP seed (FDB-07); MFP parser meets §5.1 rules on synthetic or anonymised fixtures with each day validated against its TOTALS row (IMP-01..06); admin console and audit log | 0 duplicates; seed yields 194 distinct foods (R) | v1.1 (not scheduled) |
| GOAL-04 | Activity and net calories | **v1.0:** diary Remaining = goal − food; Exercise shown as 0 (LOG-UI-07 without ACT) | Exact on test cases (R) | v1.0 release |
| | | **v1.1:** calories burned = MET × kg × h, override, feeds net calories and Remaining = goal + exercise − food (ACT-01..03) | Exact on test cases (R) | v1.1 (not scheduled) |
| GOAL-05 | Friend sharing for accountability | **v1.0:** none delivered (GOAL-05 not in the 8-sprint scope) | n/a | v1.0 release |
| | | **v1.1:** friend sees only what the owner shared; revocation effective (SHR group) | Immediately, 0 leaks in access tests (R, §14) | v1.1 (not scheduled) |

| GOAL-06 (derived) | Safe, private, accessible product | WCAG 2.2 AA; OWASP Top 10 covered; 18+ gate; export + deletion work | 0 open Critical/Major security or a11y findings at G8 (R, NFR-03/05) | v1.0 release |

D-004 re-plan: v1.0 is G8-ready about Thu 25 Mar 2027, Sun 28 Mar at the latest (per D-068, full scope, option B; was Fri 19 Feb 2027, D-049) in S1 to S10 (59 FRs in v1.0, the rest in v1.1), per [release plan](../02-product/release-plan.md) v1.0. GOAL-01, GOAL-02 and GOAL-06 are v1.0; GOAL-03 is partly v1.0; GOAL-04 and GOAL-05 are mostly v1.1. Santhosh to accept that a v1.0 without sharing and activity only partly meets §1.1 (goals 4 and 5).

D-009: v1.0 success is delivery quality only. No adoption targets and no usage analytics.

## 3. Stakeholders and user roles

| Stakeholder / role | Primary need | Influence | Interest |
|--------------------|--------------|-----------|----------|
| Santhosh: sponsor, delivery lead, customer reviewer, first admin | Product that meets §1.1; receives sprint reviews (non-blocking); gates are decided by master (D-003: no human approval points) | High | High |
| User (adult, India-first, general) | Fast logging, trustworthy numbers, privacy | High (adoption) | High |
| Friend (viewer) | Read-only view of shared diaries, react and comment | Low | Medium |
| Admin | Curate public DB, review user submissions, import logs, manage users | Medium | High |
| Guest | Register, log in, reset password | Low | Low |
| Data providers (INDB, IFCT 2017, Open Food Facts, USDA) | Licence/attribution terms respected | Medium | Low |
| Dietitian (not yet engaged) | Validates ICMR-NIN and General formula constants | Medium | Medium |

Roles and permissions: [REQUIREMENTS §2.4](../../REQUIREMENTS.md). Full stakeholder map not produced (fewer than 3 distinct internal stakeholder groups; lean rule).

## 4. Scope

- **In (v1):** [REQUIREMENTS §2.1](../../REQUIREMENTS.md): responsive PWA, accounts and profile, targets, public + personal food DBs, external lookup, MFP printable-diary import, free-text logging, water, activity, friend sharing, admin console.
- **Out (v1):** [§2.2](../../REQUIREMENTS.md): native apps, wearable sync, barcode scanning, paid subscriptions, AI photo recognition.
- **Future:** [§13.3](../../REQUIREMENTS.md): meal plans, reminders/push, Tamil/Hindi UI, dietitian accounts, Google sign-in (AUTH-08).

## 5. Key business rules (design-relevant)

| ID | Rule | Source |
|----|------|--------|
| BR-001 | Users must be 18+; under-18 date of birth blocks sign-up and nothing is stored | PROF-04 |
| BR-002 | Suggested calories never fall below 1,200 (female) / 1,500 (male) | §3.3 |
| BR-003 | Targets use the user's guideline (ICMR-NIN for India, General otherwise, switchable); constants live in one config file; protein never suggested above 1.6 g/kg (ICMR-NIN) | §3.3, TGT-01..03 |
| BR-004 | Public DB food is unique by normalised name + brand; quantity variants merge into one record with per-base-unit nutrients; near matches (trigram ≥ 0.85) warn before save | FDB-05/06 |
| BR-005 | Nutrition for any quantity scales from the base serving by grams (LOG-12); each diary entry keeps an immutable nutrient snapshot and source path | LOG-12, LOG-SRC-04, §10 |
| BR-006 | External-source food is copied to the user's personal DB when chosen; external sources are otherwise search-only (INDB and IFCT 2017 loaded read-only) | LOG-10, FDB-08 |
| BR-007 | Matching order: personal, then public, then reference/external; stop at first tier with results | LOG-08 |
| BR-008 | MFP import creates foods only: no diary entries, `--` stored as null never 0, each day validated against TOTALS | IMP-02/03, §5.1 |
| BR-009 | Sharing: friendship by exact user ID and mutual acceptance; per-friend one-directional share toggle, default ON on acceptance; private day/meal overrides sharing; unfriend/block ends access immediately; ID lookups rate-limited | SHR-01..04, 08, 09 |
| BR-010 | User ID is case-insensitive and unique; reserved IDs cannot be registered | AUTH-10, §2.4 |
| BR-011 | Users can export all their data and permanently delete their account (DPDP Act 2023, GDPR) | AUTH-09 |
| BR-012 | Every change to the public DB is audit-logged (who, when, before/after) | ADM-02 |
| BR-013 | Health disclaimer shown at signup; not medical advice | PROF-03 |
| BR-014 | Users with pregnancy, breastfeeding or very low BMI cannot choose "Lose"; they get maintenance targets and an advice banner | D-007 |

## 6. Constraints, assumptions, dependencies, risks

**Constraints**
- CONSTRAINT-01: Stack per CLAUDE.md §1 (TypeScript, Node 24, Next.js App Router, Tailwind + shadcn/ui, Postgres on Neon via Prisma).
- CONSTRAINT-02: Lowest-cost hosting: Vercel free + Neon free (0.5 GB, compute suspends after 5 min idle) ([§2.3](../../REQUIREMENTS.md)).
- CONSTRAINT-03: Agents never deploy; private repo; no secrets or real personal data in repo, docs or Jira.
- CONSTRAINT-04: UX is approved and fixed (ux-spec v0.6); changes need Santhosh's approval.

**Assumptions**

| ID | Assumption | Impact if false | Validated by |
|----|------------|-----------------|--------------|
| ASSUMPTION-01 | No baseline data on competitor logging time; success judged against targets above, not a measured baseline | Metrics lose comparison | Santhosh |
| ASSUMPTION-02 | (Superseded by D-006) GOAL-01 targets are set by the owner: ≥ 95% parsed, ≤ 20 s per meal. Other BA-proposed targets in §2 (GOAL-02) stand until challenged | Re-baseline at PRD | Santhosh |
| ASSUMPTION-03 | The owner's MFP PDF exports are personal data: gitignored, never committed and never used as test fixtures; tests use synthetic or anonymised fixtures (the 194-food seed is built locally by the owner from the exports) | Personal data leak into repo | Santhosh |
| ASSUMPTION-04 | Free-tier limits (0.5 GB) suffice for v1 incl. INDB + IFCT + 194 foods + early users | Early move to paid tier | solution-architect |
| ASSUMPTION-06 | v1.0 is personal, non-commercial and invite-only (D-010); any public or commercial launch reopens Vercel plan, data-licence and legal-review decisions | Licence or DPDP/GDPR breach | Santhosh |
| ASSUMPTION-05 | Single-user-per-account, English UI, no payments, so no PCI scope | n/a | Santhosh |

**Dependencies:** INDB / IFCT 2017 datasets (owner confirmed usable); Open Food Facts and USDA FoodData Central APIs (availability, terms); email provider for verification/reset; Compendium of Physical Activities MET values; ICMR-NIN RDA tables for constant checks.

**Business risks**

| Risk | P | I | Mitigation |
|------|---|---|------------|
| Health data breach or misuse (sensitive; share default ON) | M | H | NFR-03/04, row-level authorisation, security review every story |
| Wrong or unsafe targets (vulnerable users, unvalidated constants) | M | H | BR-002, disclaimer, BR-014 (D-007); dietitian validates constants by the H5 target Fri 26 Feb 2027, and never after Tue 9 Mar (D-068) (D-008) |
| External data licence/attribution breach (OFF, USDA, INDB, IFCT) | M | M | Check and record INDB/IFCT terms before launch (D-010); source badges already required |
| Free-tier cold starts hurt NFR-01 | M | M | Test against NFR-01 on Neon; paid tier if needed |
| MFP import parsing fragility (layout varies by user column choice) | M | M | Spec-driven parser, fixtures, preview before save |

## 7. Compliance and regulatory

- **India DPDP Act 2023 and GDPR:** health/profile data processed; need consent notice, purpose limitation, export (AUTH-09), erasure, breach handling. Team drafts consent notice and privacy policy; legal review is required before any public launch (D-010).
- **Age:** 18+ gate avoids child-data obligations.
- **Medical:** not a medical device; disclaimer and conditions banner (PROF-03). Pregnancy/breastfeeding/very low BMI handled by BR-014 (D-007).
- **Third-party data licences:** checked and recorded before launch (D-010). **Accessibility:** WCAG 2.2 AA (NFR-05; REQUIREMENTS.md says 2.1, the stricter 2.2 applies). **Payments (PCI-DSS):** none in v1.

## 8. Requirements index and traceability

Full text stays in [REQUIREMENTS.md](../../REQUIREMENTS.md); this table only maps areas to goals.

| Area / IDs | Section | Goal(s) | MoSCoW (summary) |
|------------|---------|---------|------------------|
| AUTH-01..11 | [§3.1](../../REQUIREMENTS.md) | GOAL-06 (no §1.1 goal) | AUTH-08 COULD; AUTH-07 SHOULD; rest MUST |
| PROF-01..04, profile fields | [§3.2](../../REQUIREMENTS.md) | GOAL-02, GOAL-06 | MUST |
| TGT-01..05 | [§3.3](../../REQUIREMENTS.md) | GOAL-02 | TGT-04 SHOULD; rest MUST |
| UI-CAP-01..03 | [§3.4](../../REQUIREMENTS.md) | GOAL-03 (data consistency) | MUST |
| FDB-01..12, food editor | [§4](../../REQUIREMENTS.md) | GOAL-03 | FDB-10..12 SHOULD; rest MUST |
| IMP-01..06, parser spec | [§5](../../REQUIREMENTS.md) | GOAL-03 | MUST |
| LOG-01..16, CAL, LOG-SRC, LOG-UI | [§6.1-6.4](../../REQUIREMENTS.md) | GOAL-01 (also GOAL-02, GOAL-04 for day summary) | Mostly MUST; LOG-05/06/15/16, CAL-07, LOG-UI-06/11 SHOULD |
| WAT-01..07 | [§6.5](../../REQUIREMENTS.md) | GOAL-04 (day view), see gap 1 | WAT-05/06 SHOULD; WAT-07 COULD |
| ACT-01..05 | [§7](../../REQUIREMENTS.md) | GOAL-04 | ACT-04/05 SHOULD; rest MUST |
| SHR-01..09 | [§8](../../REQUIREMENTS.md) | GOAL-05 | SHR-05/07/09 SHOULD; rest MUST |
| ADM-01..04 | [§9](../../REQUIREMENTS.md) | GOAL-03 (curation, audit) | ADM-03/04 SHOULD; rest MUST |
| NFR-01..10 | [§11](../../REQUIREMENTS.md) | GOAL-01 (NFR-01/02), GOAL-06 (NFR-03..07), quality NFR-08..10 | n/a |
| Data model | [§10](../../REQUIREMENTS.md) | All | Required entities |
| Design system, IA | [§12](../../REQUIREMENTS.md) | Supports GOAL-01, GOAL-06 (a11y); realised in approved UX | n/a |
| Delivery plan, acceptance flows | [§13](../../REQUIREMENTS.md), [§14](../../REQUIREMENTS.md) | Release criteria for all goals | n/a |

**Traceability gaps**
1. **No §1.1 goal:** AUTH, PROF-03/04, NFR security/privacy/a11y, and WAT (water is not in §1.1 goals 1-5). Resolved here by adding derived GOAL-06 and tying WAT to GOAL-04; Accepted with D-009.
2. **Goals with no requirement:** none. GOAL-01 "instantly" has no latency target for free-text parse and match (NFR-01 covers page load and local search only); proposed in §2, to be set in the PRD.
3. **Not measurable yet:** adoption and retention (no requirement or target).
4. **Resolved:** §2.2 excludes camera barcode scanning; Open Food Facts is used by text search only, no barcode in v1.
5. **Conflict for PRD:** REQUIREMENTS.md §5.1 says the exports are committed as `tests/fixtures/mfp/`; per ASSUMPTION-03 this is overridden (synthetic or anonymised fixtures only).

## 9. Open questions

| ID | Question | Owner | Needed by |
|----|----------|-------|-----------|
All five questions were answered by Santhosh on 2026-12-03. Decisions are recorded by master.

| ID | Question | Decision | Follow-up owner / date |
|----|----------|----------|------------------------|
| OQ-01 | Metric targets | **Closed, D-006:** ≥ 95% of typed meals parsed correctly; ≤ 20 s to log a meal (GOAL-01) | none |
| OQ-02 | Pregnancy/breastfeeding or very low BMI; who validates constants | **Closed, D-007:** "Lose" blocked, maintenance targets, advice banner (see BR-014). **D-008:** a dietitian arranged by Santhosh validates the target constants before Fri 26 Feb 2027 (the H5 target, never later than Tue 9 Mar 2027, a G8 condition; D-068); the team prepares a one-page constants summary | Santhosh: dietitian booked, by Fri 26 Feb 2027 (H5; latest Tue 9 Mar 2027) |
| OQ-03 | Adoption targets; GOAL-06 and WAT mapping | **Closed, D-009:** v1.0 success = delivery quality only; no adoption targets or usage analytics | none |
| OQ-04 | Hosting and data licences | **Closed, D-010:** v1.0 is personal, non-commercial and invite-only, so Vercel Hobby is acceptable. INDB/IFCT licence terms are checked and recorded before launch | Team records terms before G8 (about Thu 2027-03-25, per D-068; was Fri 2027-02-19, D-049) |
| OQ-05 | Legal review of consent notice and privacy policy | **Closed, D-010:** team drafts consent notice and privacy policy; legal review required before any public launch. Export and deletion stay in v1.0 | Santhosh: legal review before any public launch |

## 10. Glossary

| Term | Meaning |
|------|---------|
| INDB / IFCT 2017 | Indian Nutrient Databank / Indian Food Composition Tables 2017 (ICMR-NIN) |
| ICMR-NIN | Indian national nutrition institute whose guidelines set India defaults |
| MFP | MyFitnessPal |
| BMR / MET | Basal metabolic rate / metabolic equivalent of task (exercise intensity) |
| Base serving | The one serving (quantity + unit + grams) a food's nutrients are stored against |
| PWA | Progressive web app, installable from the browser |
| DPDP | India's Digital Personal Data Protection Act 2023 |

## 11. Sources

`REQUIREMENTS.md` v1.0 draft (owner, 2026-11-18; §16 owner decisions of 2026-10-17); `docs/project-state.md` (intake); `docs/03-ux/ux-spec.md` v0.6 (approved 2026-11-19, input only); `CLAUDE.md` §1. No web research performed.
