# Product Requirements Document — Nutrelia v1

| Field | Value |
|-------|-------|
| Version | 0.16 (C76 rulings, 2026-12-27: idle preview accepted as an exception to the day-8 limit in NFR-17; unverified accounts made before the purge are purged like any other, with notice to Santhosh, A-17; no FR, release or date change; builds on 0.15: never-verified accounts are deleted 7 days after sign-up; NFR-17 amended, privacy-page line, A-16; no FR, release or date change; builds on 0.14: D-068 (2)(a), 2026-12-22, C106: G8-ready re-dated to about Thu 25 Mar 2027, Sun 28 Mar at the latest, at the raw measured rate of 0.8 stories per calendar day on 73.25 stories (Santhosh chose option B, D-066 (3)); delivery line, D-008 deadline and constants-summary date, section 6.1 (v1.0 row, checkpoints, honest assessment), A-15, RISK-P1, P9, P10, OQ-08, the scrum-master hand-off aligned to release plan v1.0; S10 is a real sprint; no FR, NFR or scope change; builds on 0.13: (D-066 (7), 2026-12-22: the 1.0 stories per calendar day is relabelled a planning rate (about 1.2 per working day; raw measured 0.76 to 0.81, C104); delivery line, section 6.1 (v1.0 row, checkpoints, honest assessment) and RISK-P1 aligned to release plan v0.9 (73.25 stories remain after S2, S10 label proposed, projection Sat 6 to Sun 7 Mar inside the buffer); no FR, NFR, scope or date change; builds on 0.12: (D-053 option A, 2026-12-21: G8-ready moves from Fri 19 Feb to about Thu 4 Mar 2027, buffer to Mon 8 Mar; delivery line, D-008 deadline, section 6.1 dates and checkpoints, A-15, RISK-P1, P9, P10, OQ-08 aligned; no FR, NFR or scope change; builds on 0.11: D-049, C8 = Option B, 2026-12-16: G8-ready moves from Tue 19 Jan to Fri 19 Feb 2027; delivery line, D-008 deadline, section 6.1, re-forecast checkpoints, A-15, RISK-P1 aligned to RISK-001; no FR, NFR or scope change; builds on 0.10: legal and health wording ownership, section 12.1, 2026-12-15; no FR, NFR, scope or date change; builds on 0.9: Q29 Option A decided 2026-12-15: NFR-05 gains the form-field text size line; no FR, scope or date change; builds on 0.8: OQ-ARCH-13 answered YES, placed in the "Preview outbox hardening" enabler, not NUT-17; no FR, NFR, scope or date change; builds on 0.7: NFR-08 measurement restated to architecture v1.0.4, no target change; builds on 0.6: G2 condition C10: NFR-12 / A-06 / NFR-08 / RISK-P3 aligned to architecture §9.4 and §15; no scope or date change; builds on 0.5: D-011, S9, G8-ready Tue 19 Jan 2027, since superseded by D-049) | |
| Owner | product-manager |
| Date | 2026-12-03 |
| Status | In Review (gates decided by `master`, D-003) |
| Source brief | [project-brief.md](../01-discovery/project-brief.md) v0.1 (GOAL-01..06, BR-001..013, OQ-01..05) |
| Requirement text | [REQUIREMENTS.md](../../REQUIREMENTS.md) v1.0 draft. Its IDs are this PRD's FR IDs; wording is not restated here. |
| Approved UX (input) | [ux-spec.md](../03-ux/ux-spec.md) v0.6, [review-notes.md](../03-ux/review-notes.md) (decisions of 2026-11-19 are binding on UX matters) |
| Delivery | Size L · agile · S1 done (3 - 15 Dec), S3 to S9 of up to 10 stories each and a short S10 of the last 3.25 stories (S9 and S10 hold the four D-011 FRs), 3 Dec 2026 to G8-ready about Thu 25 Mar 2027, Sun 28 Mar at the latest, no story in the buffer (D-068, Santhosh option B; was about Thu 4 Mar under D-053; Fri 19 Feb under D-049) at the raw rate of 0.8 per calendar day (release plan v1.0) · vertical slices, hosted preview, non-blocking review each sprint · plan in [release-plan.md](release-plan.md) |

## 1. Vision

For adults (18+), India first, who track food and nutrition, Nutrelia is a responsive web app where you type `Chapathi 2, Dal 1 cup` and instantly see calories and macros against targets worked out from your own profile. It keeps one clean, de-duplicated, Indian-aware food database, shows where every number came from, and lets you share your diary only with friends you choose. Roles: [REQUIREMENTS §2.4](../../REQUIREMENTS.md) (User, Friend/viewer, Admin, Guest).

## 2. Delivery requirements (decisions of the delivery lead, 2026-12-03)

Relayed to the product-manager by the orchestrator; `master` records them in the decision log. They override the sprint order implied by REQUIREMENTS §13.2 and the customer-review stop in the `agile-customer-review` method.

| ID | Decision | What it means for the plan |
|----|----------|----------------------------|
| D-001 | Vertical slices: every sprint ends with working screens Santhosh can use and validate | Each sprint delivers clickable end-to-end features (UI + API + DB) built to approved UX screens. No backend-only or infrastructure-only sprint. Sprint 1 already has real screens (sign-up, sign-in, an initial Diary); setup, CI and design-system basics are folded into it. Every sprint's review package in `docs/08-sprint-reviews/` lists the screens to try with step-by-step test instructions (NFR-19) |
| D-002 | Sprint validation uses a hosted preview link | Santhosh connects the GitHub repo to Vercel himself once (free tier). Each sprint review gets a Vercel preview URL usable on phone and laptop, backed by a separate Neon test/preview database with no real personal data. Agents never deploy or configure hosting (NFR-20). The one-time human setup (Vercel project, environment variables, Neon preview branch) is a dependency to finish **before Sprint 1's review**; the architect details the steps |
| D-003 | No approval waits | G2, G4 and G8 are decided by `master` alone. Sprint customer reviews (CR) are **non-blocking**: every sprint still ends with working screens, a preview URL and a review package, but the team starts the next sprint without waiting. Feedback is turned into stories by the product-manager (priority) and scrum-master (stories) for the next sprint that has room |

| D-004 | Fewer sprints, finish by mid-January 2027 | Release **v1.0 was to be G8-ready by Fri 15 Jan 2027** (date superseded by D-011, then by D-049: Fri 19 Feb 2027) in at most 8 sprints of up to 10 stories (S1 starts after G4, about 8 Dec). Scope shrinks, quality does not: every story keeps four peer reviews and QA. Everything not needed for a coherent first release moves to **v1.1 (deferred)**, with traceability kept (release plan section 6). Supersedes proposal SP-01 and gate condition C1 (sized options): the Must-level cut list to a stated sprint count was chosen |
| D-005 | MyFitnessPal fixtures are synthetic only | Real exports stay gitignored, are never committed, used in CI or loaded into preview/test databases; the 194-food seed (v1.1) comes from a reviewed food-only CSV |
| D-006 | Stricter parser targets (was OQ-01) | ≥ 95% of typed meals parsed correctly and ≤ 20 s median to log a meal (replaces ≥ 90% items / ≤ 30 s). Adds parser effort (LOG-07 grows by 1 story) and is a risk to the release date (RISK-001, RISK-P11) |
| D-007 | Safety rule for vulnerable users (was OQ-02a) | Pregnancy, breastfeeding or very low BMI: "Lose" goal blocked, maintenance targets shown, banner to consult a doctor or dietitian. Now FR TGT-07, v1.0 (S3) |
| D-008 | Dietitian validates target constants (was OQ-02b) | A qualified dietitian arranged by Santhosh validates the ICMR-NIN and General constants before the G8-ready date (about Thu 25 Mar 2027 under D-068; was about Thu 4 Mar under D-053; target Fri 26 Feb kept, never later than the S9 start, Tue 9 Mar). The team prepares a one-page constants summary (v1.0 work item, STORY-03.04, S4, done by Sun 17 Jan; earlier is better). Santhosh's arrangement and the dietitian's sign-off are a **pending human action and a G8 condition** |
| D-009 | v1.0 success is delivery quality only (was OQ-03) | No adoption targets and no usage analytics in v1.0 (no analytics FR exists; ADM-04 usage stats stay in v1.1) |
| D-010 | v1.0 is personal, non-commercial and invite-only (was OQ-04, OQ-05) | Santhosh plus invited testers, so Vercel Hobby is acceptable. The team checks and records INDB/IFCT licence and attribution terms before launch (architecture issue #4) and drafts the consent notice and privacy policy (v1.0 work items). Legal review is required before any **public** launch: a G8 note, not a v1.0 blocker. AUTH-09 export and deletion stay in v1.0; cut-ladder L2 (cutting AUTH-09) is removed |
| D-011 | SP-08 rejected; G8-ready moved to Tue 19 Jan 2027 (was OQ-10); the date is superseded by D-049, the scope stands | LOG-20 meal chooser, LOG-15 copy yesterday, LOG-UI-09 ring and animation and UI-CAP-02 joiner rules **stay in v1.0**. G8-ready moves about 3 to 4 days, to about **Tue 19 Jan 2027**, superseding the date in D-004. The parser target stays ≥ 95% / ≤ 20 s (D-006). Shape: S1-S8 stay at 10 stories or fewer; a short **S9 (3 stories)** carries the four FRs, so no sprint is made bigger to hit a count. Under D-049 S9 runs Wed 10 - Tue 16 Feb with overflow (7.5 stories) |
| D-049 | C8 = Option B: full scope, G8-ready Fri 19 Feb 2027 | Santhosh, 16 Dec 2026, on the C8 re-forecast ([c8-reforecast.md](../05-backlog/c8-reforecast.md)): Sprint 1 ran at 1.0 story per effective day and about 6 enabler and split stories were added, so Tue 19 Jan needed 2.3 stories per day. **All 59 FRs stay, nothing moves to v1.1, D-011 stands, the cut ladder (6.1) stays in reserve.** G8-ready is Fri 19 Feb 2027 (planning value Tue 16 Feb at 1.25 stories per calendar day plus 3 days of buffer; range Sat 6 Feb to Thu 4 Mar). Re-forecasts Mon 21 Dec and Wed 23 Dec; a projection past 19 Feb is re-escalated to Santhosh. RISK-001 re-scored to 16 |

**Effect on open questions and proposals:** OQ-01..06 are closed by D-005..D-010. The rest (OQ-07..10, SP-02..08) do not block work: the team proceeds on my recommendation as a labelled ASSUMPTION unless Santhosh overrides it, and each stays listed so he can still answer (sections 6.2 and 12).

## 3. Outcomes and metrics

Goal metrics and targets are in the brief §2. Additions:

| Goal | Metric (type) | Target | Measured by |
|------|---------------|--------|-------------|
| GOAL-01 | Free-text parse + match latency (leading) | NFR-11 | Server timing in e2e + benchmark |
| GOAL-01 | Typed test meals parsed correctly (leading) | ≥ 95% of a ≥ 100-meal synthetic test set (D-006) | Vitest phrase suite |
| GOAL-01 | Median time to log a meal (leading) | ≤ 20 s (D-006) | Walkthrough on a local build; Santhosh on the preview |
| GOAL-04, GOAL-05 | Net calories, friend sharing | **Not in v1.0** (D-004); delivered in v1.1 | n/a |
| GOAL-03 | v1.0: INDB + IFCT loaded and searchable; clean public DB and MFP seed move to v1.1 (lagging) | 0 duplicate or unsourced reference rows | Seed-load test |
| All | Share of sprints ending with new usable screens (leading) | 100% (NFR-19) | Review package per sprint |

v1.0 success means delivery quality only: no adoption targets and no usage analytics in v1.0 (D-009).

## 4. Functional requirements

**Conventions.** FR ID = the owner's ID. **Pri** = MoSCoW for the release the FR ships in (one per FR); `Should ▼` / `Could ▼` = lowered from the owner's MUST (SP-02..SP-04). **Rel · Sprint** = release (**v1.0** = S1-S8, **v1.1** = deferred by D-004, Later = no plan) and the sprint (vertical slice) in which the FR is complete; sprint goals, dates and screens are in the release plan. Deferred FRs keep their priority, goal and fit criterion. **~St** = rough stories (±30%, re-baselined after Sprint 2). **GOAL-0x** = goals served; every FR has at least one. "ID added by PM" or "split from" = an ID for a requirement the owner wrote without one. Wording of each FR is in REQUIREMENTS.md (UX spec for LOG-17..20); the fit criterion is what design and QA test.

### 4.1 Accounts

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| AUTH-01 | Register with email + password, then profile wizard | Must | 06, 02 | v1.0 · S1 | 1 | New user registers and reaches targets in ≤ 2 min (REQ §14) |
| AUTH-02 | Password rules, strength meter, common-password check | Must | 06 | v1.0 · S1 | 1 | Rejects < 8 chars, no letter/number, listed passwords; meter shown |
| AUTH-03 | Email verification link (24 h) before food can be logged | Must | 06 | v1.0 · S2 | 1 | Unverified account cannot save diary entries; expired link refused |
| AUTH-04 | Forgot password: single-use 30-min link, uniform response | Must | 06 | v1.0 · S2 | 1 | Link works once; dead at 31 min; response identical for unknown email |
| AUTH-05 | Change password; other sessions signed out | Must | 06 | v1.0 · S4 | 0.5 | Old sessions rejected after change |
| AUTH-06 | Login rate limit: 5 fails / 15 min per account and IP | Must | 06 | v1.0 · S2 | 0.5 | 6th attempt within 15 min is locked out |
| AUTH-07 | Remember me (30 days); default session 24 h | Should | 06 | v1.1 · - | 0.5 | Session lifetimes 30 d / 24 h verified |
| AUTH-08 | Sign in with Google | Could | 06 | Later · - | 0 | Out of release |
| AUTH-09 | Export all my data (JSON/CSV); delete account (30-day grace, UX Q13) | Must | 06 | v1.0 · S8 | 2.5 | Export holds every user-owned record; deletion hides at once and purges ≤ 30 d (day −3 reminder email split out as AUTH-13) |
| AUTH-13 | Reminder email 3 days before scheduled deletion (split from AUTH-09, UX A-27; ID added by PM) | Should ▼ | 06 | v1.1 · - | 0.5 | Email sent on day −3 |
| AUTH-10 | User ID case-insensitive and unique | Must | 06, 05 | v1.0 · S1 | 0.5 | SanKumar = sankumar on register, login, friend lookup |
| AUTH-11 | Log in with user ID or email | Must | 06 | v1.0 · S1 | 0.5 | Both work, any case |
| AUTH-12 | Reserved user IDs cannot be registered (ID added by PM from REQ §2.4) | Must | 06 | v1.0 · S2 | 0.5 | admin, root, support… rejected case-insensitively |
| ADM-05 | First admin seeded; password from env, forced change at first login (ID added by PM) | Must | 06, 03 | v1.1 · - | 1 | No secret in repo; first login forces change |

### 4.2 Food database

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| FDB-16 | Open Food Facts and USDA live text search, 24 h cache, timeout fallback (split from FDB-08; ID added by PM) | Must | 01, 03 | v1.1 · - | 2 | Both sources return results by name; no barcode; failure leaves local results (NFR-02) |
| FDB-17 | Admins add, edit, delete public foods (split from FDB-09; ID added by PM) | Must | 03 | v1.1 · - | 1 | Non-admin gets 403; every write audit-logged (ADM-02) |
| FDB-01 | Food record: name, brand, category, diet tag, base serving, nutrients | Must | 03 | v1.0 · S4 | 2 | Schema holds REQ §4 FDB-01 fields |
| FDB-02 | Core nutrients stored (kcal, carbs, fat, protein, fiber, sugar, sat fat, sodium, cholesterol) | Must | 03 | v1.0 · S4 | 1 | All nine stored; null ≠ 0 |
| FDB-15 | Micronutrients: potassium, calcium, iron, vitamin C (split from FDB-02 SHOULD part) | Should | 03 | v1.1 · - | 0.5 | Stored where source provides |
| FDB-03 | Serving units with gram weights; conversion | Must | 01, 03 | v1.0 · S4 | 1.5 | 1 tbsp flax = 7 g; unit converts |
| FDB-04 | Source and source ID per food | Must | 03 | v1.0 · S4 | 1 | Every record has source + id |
| FDB-05 | No duplicates in public DB (normalised name + brand); quantity variants merged | Must | 03 | v1.1 · - | 2 | 0 duplicates after seed and import |
| FDB-06 | Duplicate check on insert/update/import; trigram ≥ 0.85 warning | Must | 03 | v1.1 · - | 1.5 | Near match blocks save until merged/renamed (UX Q10) |
| FDB-07 | Seed public DB with the 194 foods from MFP exports + merge report | Must | 03 | v1.1 · - | 1 | 194 distinct foods, 0 duplicates, report produced (see OQ-06 on data source) |
| FDB-08 | INDB and IFCT 2017 loaded as read-only reference tables and searchable | Must | 01, 03 | v1.0 · S5 | 2 | INDB and IFCT results appear in one search with source badges |
| FDB-09 | Users add, edit, delete foods in their personal database | Must | 03 | v1.0 · S4 | 1.5 | A user can only see and change own foods |
| FDB-10 | Submit a personal food to public review queue | Should | 03 | v1.1 · - | 1.5 | Submission appears in admin queue |
| FDB-11 | Aliases (Roti = Chapati = Phulka) | Should | 01 | v1.0 · S5 | 1 | Alias search resolves to one food |
| FDB-12 | Recipes: combine ingredients into a food with servings (in v1 per UX Q15, Q27) | Should | 01 | v1.1 · - | 3 | Recipe totals recompute from ingredients; past diary days unchanged |
| FDB-13 | Shared food editor: search-first, label layout, 15% calorie warning, copy-from (ID added by PM from REQ §4.1) | Must | 03 | v1.0 · S4 | 2.5 | Warns > 15% kcal mismatch but allows save |
| FDB-14 | Admin bulk upload CSV/Excel with preview and row validation (ID added by PM from REQ §4.1) | Should ▼ | 03 | v1.1 · - | 2.5 | Row errors and duplicates shown before commit; limits per UX A-25 |

### 4.3 Profile & targets

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| TGT-07 | Pregnancy, breastfeeding or BMI < 18.5: "Lose" goal blocked, maintenance targets shown, advice banner to consult a doctor or dietitian (D-007; ID added by PM) | Must | 02, 06 | v1.0 · S3 | 1 | Profile with Pregnancy, Breastfeeding or BMI < 18.5 cannot select Lose; targets equal maintenance; banner shown; threshold in the target config |
| PROF-01 | BMI with category on profile | Must | 02 | v1.0 · S2 | 0.5 | BMI matches reference for test profiles |
| PROF-02 | Weight log with dates; weight chart on dashboard | Must | 02 | v1.1 · - | 1 | Entry added/edited; chart shows history |
| PROF-03 | Health disclaimer shown at signup | Must | 06 | v1.0 · S2 | 0.5 | Disclaimer visible and acknowledged before account creation |
| PROF-04 | 18+ gate on date of birth; nothing stored if under 18 | Must | 06 | v1.0 · S1 | 0.5 | Under-18 DOB: polite block, 0 rows written |
| PROF-05 | Profile fields and 4-step onboarding, editable in Settings (ID added by PM from REQ §3.2) | Must | 02 | v1.0 · S3 | 3 | All REQ §3.2 fields captured; validation ranges per UX §6 |
| TGT-01 | Default targets calculated and shown for confirmation | Must | 02 | v1.0 · S3 | 2 | 100% of reference profiles match config-driven calc |
| TGT-02 | Edit targets as grams or %; Reset to recommended | Must | 02 | v1.0 · S3 | 1.5 | Macros sum to 100% in % mode; reset restores defaults |
| TGT-03 | Recalculate on weight/activity/goal change; ask before overwriting custom | Must | 02 | v1.1 · - | 1 | Custom targets never overwritten without consent |
| TGT-04 | Sugar, saturated fat, sodium, cholesterol limits (total sugar vs 22 g, UX Q6) | Should | 02 | v1.1 · - | 1 | Limits shown in "View all nutrients" |
| TGT-05 | Water target 35 ml/kg body weight | Must | 02 | v1.0 · S3 | 0.5 | Target = 35 × kg, editable |
| TGT-06 | Guideline setting (ICMR-NIN / General); constants in one config; Mifflin-St Jeor (UX Q5) (ID added by PM) | Must | 02 | v1.0 · S3 | 1.5 | Switching guideline changes suggestions; constants only in config |
| UI-CAP-01 | Title Case for names and foods | Must | 03 | v1.0 · S2 | 0.5 | chapathi → Chapathi |
| UI-CAP-02 | Keep joiners lowercase, all-caps tokens, apostrophes, hyphens | Must | 03 | v1.0 · S9 | 0.5 | Haldiram's, Rava-Upma, USDA preserved |
| UI-CAP-03 | Normalise on save via one tested toTitleCase() | Must | 03 | v1.0 · S2 | 0.5 | Single utility with unit tests |

### 4.4 MFP import

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| IMP-01 | Accept MFP Printable Diary PDF by drag-and-drop | Must | 03 | v1.1 · - | 1.5 | PDF parsed; ≤ 20 MB (UX A-04) |
| IMP-07 | Saved-HTML variant of the printable diary (split from IMP-01; no sample exists) | Could ▼ | 03 | Later · - | 0 | Needs a synthetic HTML sample first |
| IMP-02 | Import foods only: name, serving, every nutrient column; parser rules REQ §5.1 | Must | 03 | v1.1 · - | 3 | Reproduces REQ §5.1 measures on the owner-side check; all 11 rules have named tests on synthetic fixtures |
| IMP-03 | Ignore meal labels, dates, totals for storage; use them to validate; no diary entries | Must | 03 | v1.1 · - | 1.5 | 0 diary rows created; day-vs-TOTALS check ±1 |
| IMP-04 | Preview with flags; user confirms each merge (UX Q11, Q26) | Must | 03 | v1.1 · - | 3 | Import disabled until every merge row has a choice |
| IMP-05 | Admin import → public; user import → personal; de-duplicated | Must | 03 | v1.1 · - | 1.5 | Target DB correct; 0 duplicates |
| IMP-06 | Import log (file, who, when, added/merged/skipped/errors) | Must | 03 | v1.1 · - | 1 | One log row per import |

### 4.5 Diary

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| LOG-01 | Diary with four meal cards (Breakfast, Lunch, Snacks, Dinner) and subtotals | Must | 01 | v1.0 · S2 | 2 | Four meals; subtotals equal row sums |
| LOG-02 | Day summary: totals vs targets, burned, remaining | Must | 01, 04 | v1.0 · S7 | 1.5 | Remaining = goal + exercise − food; Exercise row shows 0 until activity ships (v1.1) |
| LOG-03 | Date navigation: previous/next/picker/Today | Must | 01 | v1.0 · S5 | 0.5 | Each control changes the day |
| LOG-04 | Edit quantity, change meal, delete (5-s Undo) | Must | 01 | v1.0 · S7 | 1.5 | Totals update immediately; Undo restores |
| LOG-05 | Quick-add from Recent, Frequent, Favourite | Should | 01 | v1.1 · - | 1.5 | Item added in ≤ 2 taps |
| LOG-06 | Day notes and mark-day-complete | Should | 01 | v1.1 · - | 1 | Note persists; flag toggles |
| CAL-01 | Date opens calendar picker defaulting to today | Must | 01 | v1.0 · S8 | 0.5 | Opens on today |
| CAL-02 | Year → Month → Date drill-down | Should ▼ | 01 | v1.1 · - | 1 | Three levels navigate as REQ §6.1 |
| CAL-03 | Year list from earliest log/signup to now; future dates lighter | Must | 01 | v1.1 · - | 0.5 | Range correct |
| CAL-04 | Dots on logged days; today outlined; selected filled | Must | 01 | v1.1 · - | 0.5 | Markers match data |
| CAL-05 | Today button; previous/next arrows | Must | 01 | v1.0 · S8 | 0.25 | Jumps from any level |
| CAL-06 | Keyboard operable; bottom sheet on mobile | Must | 06 | v1.0 · S8 | 0.75 | Arrows/Enter/Esc work; axe 0 serious |
| CAL-07 | Same picker for Copy, Activity, friend diary | Should | 01 | v1.1 · - | 0.5 | One shared component |
| LOG-SRC-01 | Source badge on every diary item with tooltip | Must | 03 | v1.0 · S8 | 1 | Badge + full name + record ID on hover/tap |
| LOG-SRC-02 | Origin → database path (e.g. USDA → Personal) | Must | 03 | v1.1 · - | 1 | All REQ §6.1 path cases render |
| LOG-SRC-03 | "Edited" marker with who/when | Should ▼ | 03 | v1.1 · - | 0.5 | Shown after nutrient edit |
| LOG-SRC-04 | Source path stored in each entry snapshot | Must | 03 | v1.0 · S8 | 0.5 | Past days keep label after food change |
| LOG-SRC-05 | Neutral badge style, text always shown; short form on phone (UX Q3, Q9) | Should | 06 | v1.1 · - | 0.5 | No colour-only meaning |
| LOG-UI-01 | Meal tables with 7 default nutrient columns (UX Q17) | Must | 01 | v1.0 · S5 | 1.5 | Calories, Carbs, Fat, Protein, Fiber, Sugar, Sodium |
| LOG-UI-02 | User chooses columns (max 7, Calories fixed) in Settings > Diary | Should ▼ | 01 | v1.1 · - | 1 | Choice persists |
| LOG-UI-03 | Meal subtotal row, Add food and Quick tools (clear meal and copy yesterday in v1.0; copy from date, save as meal in v1.1) | Must | 01 | v1.0 · S7 | 1 | Add food and Clear meal work; Copy yesterday is LOG-15 (S9); Copy from date and Save as meal wait for v1.1 |
| LOG-UI-04 | Row edit and delete with 5-s Undo toast | Must | 01 | v1.0 · S7 | 0.5 | No confirm dialog |
| LOG-UI-05 | Right-aligned tabular numbers; whole numbers in table, 1 dp in detail | Must | 01 | v1.0 · S7 | 0.5 | Visual/unit check |
| LOG-UI-06 | Empty meals collapse; sticky headers | Should | 01 | v1.1 · - | 0.5 | Headers stay visible |
| LOG-UI-07 | Summary rows Totals / Goal / Exercise / Remaining at bottom | Must | 01, 04 | v1.0 · S7 | 1.5 | Calories remaining = goal + exercise − food |
| LOG-UI-08 | Remaining colour (green/amber/red) always paired with words | Must | 06 | v1.0 · S7 | 0.5 | Colour never sole cue; protein/fiber show "Goal met" (UX A-14) |
| LOG-UI-09 | Calorie ring and macro bars, animated | Must | 01 | v1.0 · S9 | 1 | Reduced-motion honoured |
| LOG-UI-10 | Macro split donut with % vs target split | Should ▼ | 02 | v1.1 · - | 1 | Labels in text |
| LOG-UI-11 | "View all nutrients" panel; incomplete data marked | Should | 02 | v1.1 · - | 1 | Missing data shown as incomplete |
| LOG-UI-12 | Water card beside summary | Must | 04 | v1.1 · - | 0.5 | Card visible |
| LOG-UI-13 | Phone stacked rows; tap to expand (rows show kcal, C, F, P — UX Q28) | Must | 01 | v1.0 · S8 | 1.5 | Works at 360 px |
| LOG-UI-14 | Slim pinned summary bar on phone | Must | 01 | v1.1 · - | 1 | Shows calories left |
| WAT-01 | Water card: amount vs target | Must | 04 | v1.1 · - | 1 | Matches log |
| WAT-02 | Quick-add glass 250 / bottle 500 / custom; minus; editable sizes | Must | 04 | v1.1 · - | 1 | Totals correct |
| WAT-03 | Units ml / L / fl oz | Should ▼ | 04 | v1.1 · - | 0.5 | Conversion correct |
| WAT-04 | Timeline of water entries; edit/delete | Should ▼ | 04 | v1.1 · - | 1 | Entries editable |
| WAT-05 | Weekly/monthly water chart; streak | Should | 04 | v1.1 · - | 1 | Chart and streak match data |
| WAT-06 | Copy water only if ticked; shareable (SHR-05) | Should | 04 | v1.1 · - | 0.5 | Opt-in only |
| WAT-07 | Water reminders | Could | 04 | Later · - | 0 | Out of release |
| DASH-01 | Dashboard: calorie ring, macros, water, net calories, weight trend, friends snippet (ID added by PM from REQ §12.4) | Must | 01, 02, 04 | v1.1 · - | 2.5 | Friends snippet appears once SHR ships |

### 4.6 Free-text logging

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| LOG-07 | Free-text parser: comma/newline items; all REQ §6.2 forms; units; fractions | Must | 01 | v1.0 · S6 | 4 | All 8 REQ §6.2 examples parse; ≥ 95% of the test meals parsed correctly (D-006, NFR-11); includes parser tuning against the phrase set |
| LOG-08 | Matching order: personal → public → reference/external; stop at first tier with results | Must | 01, 03 | v1.0 · S6 | 2.5 | Tier order proven by tests |
| LOG-09 | Picker on multiple matches; remembers choice | Must | 01 | v1.0 · S6 | 2 | Same text auto-matches next time |
| LOG-10 | Reference-source food (v1.0: INDB, IFCT 2017) copied into personal DB then logged; USDA/OFF case moves with FDB-16 | Must | 03 | v1.0 · S7 | 1 | An INDB or IFCT food chosen in search appears in My Foods with source path and is logged |
| LOG-11 | No match: Create custom food prefilled | Must | 01 | v1.0 · S6 | 1 | Name prefilled |
| LOG-12 | Gram-scaled nutrition for any quantity | Must | 01 | v1.0 · S5 | 1 | 10 tbsp flax = 370 kcal |
| LOG-13 | Review list before save; "Add N foods" waits for all items (UX Q7) | Must | 01 | v1.0 · S7 | 1.5 | Ghost "Add only matched foods" works |
| LOG-14 | Copy from date: whole day or meals, meal mapping | Must | 01 | v1.1 · - | 2 | Yesterday Lunch → Dinner works |
| LOG-15 | "Copy yesterday" shortcut per meal | Should | 01 | v1.0 · S9 | 0.5 | One tap |
| LOG-16 | Copy a meal from a friend's shared diary | Should | 05 | v1.1 · - | 1 | Respects share scopes |
| LOG-17 | Add food full page: live search (300 ms), tabs, Source filter, 3-s partial results (UX SCR-10/13; ID added by PM) | Must | 01 | v1.0 · S5 | 3 | No Search button; partial results + notice at 3 s |
| LOG-18 | Quick-add (+) with toast and Undo (UX Q21; ID added by PM) | Must | 01 | v1.0 · S5 | 1 | Added in 1 tap; Undo within 5 s |
| LOG-19 | "Select several" mode (UX Q22; ID added by PM) | Should | 01 | v1.1 · - | 1 | One button adds all ticked |
| LOG-20 | Meal chooser for Add food (UX Q23c; ID added by PM) | Must | 01 | v1.0 · S9 | 1 | Time-of-day meal highlighted, not chosen |

### 4.7 Activity

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| ACT-01 | Activity tab: categories, fields; kcal = MET × kg × h from seeded Compendium table | Must | 04 | v1.1 · - | 3 | 30 min jogging matches MET calc |
| ACT-02 | Override calculated calories | Must | 04 | v1.1 · - | 0.5 | Flag is_override set |
| ACT-03 | Daily activity total feeds diary summary | Must | 04 | v1.1 · - | 1 | Remaining updates |
| ACT-04 | Workout templates; copy activities from date | Should | 04 | v1.1 · - | 1.5 | Template reused |
| ACT-05 | Weekly minutes vs 150-min WHO guide | Should | 04 | v1.1 · - | 1 | Minutes sum correctly |
| PRG-01 | Progress page: weight, calories, water, activity trends (ID added by PM from REQ §12.4, UX SCR-22) | Should | 02, 04 | v1.1 · - | 2 | Charts match logged data |

### 4.8 Friends & sharing

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| SHR-01 | Find friends by exact user ID only; request/accept/decline; badge count | Must | 05 | v1.1 · - | 2 | No partial match, no listing |
| SHR-01a | ID lookup rate-limited (20/h/user); copy own ID | Must | 05, 06 | v1.1 · - | 0.5 | 21st lookup in an hour refused |
| SHR-02 | Accepted = friends; unfriend ends sharing at once | Must | 05 | v1.1 · - | 1 | Access gone immediately |
| SHR-03 | Per-friend "Share my food log" toggle, default ON (+ notice, UX Q12) | Must | 05 | v1.1 · - | 1 | Toggle affects that friend only |
| SHR-04 | Sharing is one-directional | Must | 05 | v1.1 · - | 0.5 | A→B visible while B→A hidden |
| SHR-05 | Optional extras: activities, totals, weight (weight OFF) | Should | 05 | v1.1 · - | 1 | Each scope enforced |
| SHR-06 | Read-only friends feed and friend diary by date | Must | 05 | v1.1 · - | 2 | Friend sees only shared data |
| SHR-07 | React and comment on a meal; in-app notifications | Should | 05 | v1.1 · - | 2 | Owner notified |
| SHR-08 | Mark a day or meal private | Must | 05, 06 | v1.1 · - | 1 | Hidden even with sharing ON |
| SHR-09 | Block a user | Should | 05, 06 | v1.1 · - | 1 | Friendship removed; new requests refused |

### 4.9 Admin

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| ADM-01 | Admin console: public foods, MFP import, review queue, duplicate report, users, import logs | Must | 03 | v1.1 · - | 4 | All listed screens work; non-admin gets 403 |
| ADM-02 | Audit log of every public-DB change (who/when/before/after) | Must | 03, 06 | v1.1 · - | 1.5 | Every write produces a log row (needed from first public write) |
| ADM-03 | Merge tool; repoints diary entries | Should | 03 | v1.1 · - | 1.5 | Entries repointed; audit logged |
| ADM-04 | Usage stats incl. top no-match searches | Should | 03 | v1.1 · - | 1.5 | Stats match data |

### 4.10 Platform

| ID | Requirement | Pri | GOAL-0x | Rel · Sprint | ~St | Fit criterion |
|----|-------------|-----|------|----------|-----|---------------|
| DS-01 | Design system and app shell per approved UX (shadcn/ui, light + dark, responsive nav) (ID added by PM) | Must | 06, 01 | v1.0 · S1 | 3 | Tokens per UX §7; 4 test widths |
| PUB-01 | Landing page for guests (ID added by PM from REQ §2.4/§12.4) | Should | 01 | v1.1 · - | 1 | Hero + tagline + register link |
| PWA-01 | Installable PWA (ID added by PM from REQ §2.1) | Should | 01 | v1.1 · - | 1 | Lighthouse installable |
| PWA-02 | Read-only offline view of today's diary (UX Q16) (ID added by PM) | Should | 01 | v1.1 · - | 1.5 | Offline banner; saved day readable |



## 5. Non-functional requirements

NFR-01..10 keep the owner's IDs and intent, now quantified; NFR-11..20 are new. All apply to v1.0 except the external-search parts of NFR-01, NFR-02 and NFR-13 (OFF and USDA, FDB-16) and the reminder email of NFR-17 (AUTH-13), which apply from v1.1. NFR-14's attribution page covers INDB and IFCT in v1.0.

| ID | Category | Requirement | Target / threshold | Measurement method |
|----|----------|-------------|--------------------|--------------------|
| NFR-01 | Performance | Diary page load; local search; external search | Diary LCP p75 ≤ 2.0 s on throttled 4G (1.6 Mbps, 150 ms RTT, mid-range phone) with a warm database; local search (personal, public, INDB, IFCT) server p95 ≤ 300 ms at 20,000 food rows and 20 concurrent users; external (OFF, USDA, v1.1) results p95 ≤ 3 s, else partial results plus notice (UX Q9) | `nfr.yml` in CI on a local production build with an ephemeral Postgres: Lighthouse mobile with simulated 4G, k6 on the search endpoint, Vitest benchmark. Agents cannot open the hosted preview (Santhosh's fork, Vercel Authentication); Santhosh may spot-check there |
| NFR-02 | Resilience | External API failure or slowness | Per-call timeout 3 s; 24 h response cache; with each external source forced down, 100% of searches still return local results and a non-blocking notice | Fault-injection e2e; cache-hit counter |
| NFR-03 | Security | OWASP Top 10 coverage | Argon2id at OWASP-recommended minimum parameters; HttpOnly + Secure + SameSite cookies; CSRF protection; Zod validation on 100% of inputs; parameterised queries only; every data endpoint has an automated cross-user access test (0 failures); 0 open High/Critical findings from dependency scan and SAST at G8; ZAP baseline 0 High | Security review per story; CI scans; authorisation test suite |
| NFR-04 | Privacy | Health data handling | 0 usage analytics or third-party trackers in v1.0 (D-009); 0 secrets in repo (secret scan on every push); TLS 1.2+ only; 0 PII or health values in application logs; 0 real personal data in preview or test databases | CI secret scan; log-sample review each sprint; Playwright network check |
| NFR-05 | Accessibility | WCAG **2.2 AA** (UX §8, A-12; owner text says 2.1 AA) | 0 serious/critical axe violations on every screen at 360 and 1440 px; text contrast ≥ 4.5:1, UI ≥ 3:1; full keyboard operation; `prefers-reduced-motion` honoured; manual screen-reader pass of Log in, Add food, Diary each sprint. Text inside form fields is 16 px below 768 px and 14 px from 768 px (Q29, decision of 2026-12-15); the viewport must stay zoomable (WCAG 1.4.4); all other type sizes do not change with width (UX §4.1, §4.6) | axe in Playwright; manual checklist in each story's QA; field size per UX §4.6 Q29-AC-1..10 (AC-8 is a manual iPhone check) |
| NFR-06 | Responsiveness | Any device (UX §4.1) | No horizontal page scroll (tables scroll in their own box) at 360, 768, 1024, 1440 px; phone bottom bar below 768 px | Playwright viewport matrix |
| NFR-07 | Compatibility | Browsers | Latest two versions of Chrome, Edge, Safari (incl. iOS), Firefox | e2e on Chromium, WebKit, Firefox; manual Edge/iOS pass before G8 |
| NFR-08 | Reliability | Backup, migrations, availability | Daily backup; RPO ≤ 24 h, RTO ≤ 8 h, restore drill passed once before G8; monthly availability ≥ 99.5% (A-07, free tiers carry no SLA); migrations only via Prisma, 0 schema drift in CI | Restore drill record; external uptime monitor on the DB-free `GET /api/live` at the free 3 to 5 min interval (accepted, no cost; a 5-min check detects an outage within about 5 min, against a monthly budget of about 3.6 h). It measures app and platform availability; database availability is shown by Sentry 5xx alerts and the backup runs. `/api/health` is a deep check and is never polled on a schedule (it would keep Neon compute awake beyond the free allowance; architecture v1.0.4 §6, §9.3); CI drift check |
| NFR-09 | Quality | Test coverage | ≥ 80% line coverage on `lib/`; every REQ §5.1 parser rule and REQ §6.2 example has a named test; the v1.0 journey register → onboarding → log food by free text → edit or delete with Undo → export data passes in CI (copy-day and share journeys apply from v1.1) | Vitest coverage gate; Playwright |
| NFR-10 | Localisation | English now, strings ready for Tamil/Hindi | 100% of user-visible strings in one resource file (0 hard-coded strings in components) | ESLint rule + review |
| NFR-11 | Performance (new) | Free-text parse and match (fills the brief's gap) | Parser alone p95 ≤ 20 ms for a 5-item entry; parse + match for ≤ 5 items resolved from personal/INDB/IFCT p95 ≤ 500 ms server-side, ≤ 30 items p95 ≤ 1.5 s. **Accuracy ≥ 95% of typed test meals parsed correctly (D-006):** a meal is correct when every item has the right food, quantity and unit, or is correctly flagged "please choose" or "not found"; test set ≥ 100 synthetic meals (≥ 300 items) using foods present in the v1.0 data. **Median time to log a meal ≤ 20 s** | Server-timing assertions in e2e; Vitest benchmark; phrase suite; timed walkthrough |
| NFR-12 | Scalability (new) | Capacity | Designed for 1,000 registered users, 100 daily active, 50 concurrent. The v1.0 invite-only beta runs on the free tiers, which carry about **30 to 50 daily active users**: Neon Free is 1 GB per project (storage is not the limit; 700 MB lasts about 2.5 years at 100 DAU), but its 100 CU-h/month of compute is the binding limit and Neon suspends the database until month end when it runs out (architecture §9.4). Triggers, per architecture §9.4: Neon compute above 60 CU-h by day 20 of a month, or above 30 DAU sustained, moves to Neon Launch (about $15/month); storage at 700 MB (70%) moves to Launch; Vercel Active CPU above 3 h in 30 days moves to Pro. No more than 30 testers are invited before the paid tier is in place | Neon usage figure (CU-h, storage) read by Santhosh at each sprint review and recorded in the QA report; load test at 50 concurrent before v1.0 on a local build (architecture §16) |
| NFR-13 | Observability (new) | Errors | 100% of server errors logged with a request ID and no PII; alert when 5xx rate > 2% for 5 min; no usage analytics or per-user search tracking in v1.0 (D-009); no-match counting for ADM-04 waits for v1.1 | Log review; alert test |
| NFR-14 | Compliance (new) | DPDP Act 2023 / GDPR baseline; data-provider terms | Consent notice and privacy policy drafted and shown at sign-up (v1.0 work item, D-010); export and erasure work (NFR-17); an attribution page lists INDB and IFCT 2017 (OFF and USDA from v1.1) and every reference-source food shows its source; INDB/IFCT licence and attribution terms checked and recorded before launch; **legal review before any public launch** (G8 note) | Checklist at G8; e2e; licence record in architecture issue #4 |
| NFR-15 | Accuracy (new) | Calculations | Targets: 100% of reference profiles match the config-driven formulas; nutrition scaling error ≤ 0.5 kcal vs hand calculation; MET calories exact to 1 kcal (v1.1); **constants validated in writing by a qualified dietitian before G8 (D-008)** | Unit tests with golden values; dietitian sign-off record (human action) |
| NFR-16 | Email (new) | Verification and reset mail | p95 delivery ≤ 60 s from request to provider acceptance; links expire per AUTH-03/04 | Provider log in a CI run against the provider's test mode; outbox copy on the preview |
| NFR-17 | Data rights (new) | Export and deletion | Export of 12 months of data downloads in ≤ 60 s p95; deletion hides the account at once and purges within 30 days (+1 day); reminder email at day −3 (UX A-27); backups purged ≤ 35 days after (A-08). **Never-verified accounts (C76, v1.0):** an account whose email is still unverified 7 days after it was created is permanently deleted with all rows that belong to it (profile, consent record, sessions, verification tokens), complete by day 8 (+1 day tolerance). The 7 days run from account creation and are not restarted by signing in, asking for a new link or changing the unverified email. No 30-day grace. 0 verified accounts are ever deleted by this rule. Accounts created before the rule shipped get no exemption: none is marked verified for them and the 7 days still run from account creation (A-17). Holds on every deployment that keeps accounts, and any deployment holding real personal data must run the scheduled daily job. **Preview exception (v0.16):** the preview holds synthetic accounts only (NFR-20) and has no scheduled job, so it purges only at sign-up and log-in; there an expired account may stay past day 8 until the next of either, which purges it. The exception does not apply to any deployment holding real personal data. Backups follow the same ≤ 35 days; the privacy page states it (line below the table) | e2e with date mocking; DB check. C76: integration test with date manipulation: unverified at day 6 kept, at day 8 gone (also after a resend or email change); verified account kept |
| NFR-18 | Maintainability (new) | Config and checks | Target-formula constants live in one config file with 0 copies in code; ESLint + tsc 0 errors on every PR | Grep test; CI |
| NFR-19 | Increment (new, D-001) | Every sprint ends with usable screens | 100% of sprints deliver ≥ 1 new end-to-end screen or flow built to an approved UX screen (UI + API + DB), starting with Sprint 1 (sign-up, sign-in). 0 sprints that are only backend or infrastructure. Each review package in `docs/08-sprint-reviews/` lists every new screen (SCR-nn) with numbered steps a non-technical user can follow on phone and laptop, plus known issues | Review package checklist at each sprint end; QA verifies each listed step on a local build of the named commit |
| NFR-20 | Preview environment (new, D-002) | Hosted sprint preview | A preview URL per sprint works on phone and laptop and serves the sprint's build; backed by a separate Neon test/preview database holding 0 real personal data (seeded synthetic data only); hosting is set up and owned by Santhosh; agents never deploy or configure hosting. One-time human setup done before Sprint 1's review | QA verifies the review steps on a local build of the named `master` commit; Santhosh confirms the synced preview opens (review step 3); seed-data scan in CI |

**Privacy-page line for NFR-17 (C76)**, for SCR-32 `/privacy`, section "How long we keep it" (one string in `en.json`; a factual retention statement under section 12.1 (a)(1), part of the draft that still needs final approval):

> If you do not confirm your email address, we delete your account and everything saved in it 7 days after you sign up (this can take up to one more day). Copies in our backups are removed within a further 35 days. After that you can sign up again.

The line is published only in a build where the deletion actually runs (same merge as the purge, or later).

## 6. Scope

### 6.1 Releases

| Release | Contents | Must | Should | Could | Won't (this release) |
|---------|----------|------|--------|-------|----------------------|
| **v1.0** (S1-S10, 3 Dec 2026 to G8-ready about Thu 25 Mar 2027, Sun 28 Mar at the latest; D-068) | Nine vertical slices, 8 sprints plus a closing S9 and a short S10 | 57 FRs + enabler stories (~89.25 st: 80.5 at v0.6 plus about 8.75 enabler, split and defect stories added since; no FR added) | 2 FRs (~1.5 st) | 0 FRs (~0 st) | All v1.1 and Later FRs |
| **v1.1 deferred** (not scheduled) | Deferred FRs, order set after v1.0 (release plan section 6) | 35 FRs (~50 st) | 34 FRs (~38 st) | 0 FRs (~0 st) | Later FRs |
| **Later** (no plan) | COULD items | 0 FRs (~0 st) | 0 FRs (~0 st) | 3 FRs (~0 st) | - |


**v1.0 (S1-S9) is a coherent, usable first release for Santhosh and invited testers (personal, non-commercial, invite-only, D-010):** register, verify, sign in and reset password; profile, onboarding and calculated, editable targets with the safety rule for pregnancy, breastfeeding and very low BMI (TGT-07); INDB and IFCT 2017 food data with search, with the user's own foods; free-text logging (`Chapathi 2, Dal 1 cup`) with matching, picker, review, a meal chooser and Copy yesterday; a diary with meal tables, a day summary table (calories, macros, fiber vs targets), calorie ring and macro bars, source badges and Clear meal; calendar date picker; data export and deletion; responsive phone layout. It serves GOAL-01, GOAL-02, GOAL-06 and the reference-data part of GOAL-03. **GOAL-04 (activity and net calories) and GOAL-05 (friend sharing) are not in v1.0; clean public-database curation and the MyFitnessPal import also wait for v1.1.** This is the cost of D-004 and is stated plainly so Santhosh can reverse it.

**Won't have (v1.0 and v1.1):** native iOS/Android apps; wearable sync; **camera barcode scanning** (Open Food Facts is **text-search only**, FDB-16: REQUIREMENTS §2.2 excludes barcode scanning, LOG-08 describes name search, the UX spec has no barcode screen); paid subscriptions; AI photo recognition; AUTH-08 Google sign-in; WAT-07 reminders; IMP-07 saved-HTML import; push notifications, meal plans, Tamil/Hindi UI, dietitian accounts (REQUIREMENTS §13.3).

**Must share and the cut ladder.** v1.0 is almost all Must (~98% of effort): everything that was a Should and not essential is already in v1.1, so there is **no Should buffer**. Capacity is the risk, not priority. The earlier ladder items LOG-19, CAL-07, LOG-UI-06, LOG-SRC-05, WAT-06, ACT-04, PWA-02, FDB-12, PRG-01, ADM-04 and LOG-UI-11 are deferred already (about 13 stories). D-006..D-010 added 4.5 stories. **D-011 (SP-08 rejected): LOG-20, LOG-15, LOG-UI-09 and UI-CAP-02 (3 stories) stay in v1.0, giving 80.5 stories (about 86.5 after the enabler and split stories added since, D-049).** Rather than overload S1-S8, they sit in a short **S9** (3 stories; under D-049 it also takes overflow, 7.5 stories in all, Wed 10 - Tue 16 Feb). D-011 moved G8-ready to Tue 19 Jan; **D-049 moves it to Fri 19 Feb 2027 and D-053 option A to about Thu 4 Mar 2027 (Mon 8 Mar with the buffer), with the scope unchanged**. S9 doubles as the only slack in the plan: if S1-S8 overrun, the overflow lands there first, and if S9 itself is at risk, the same four FRs are the first cut (re-deferring them is a new decision for Santhosh, not an assumption). The owner's priorities made 97 of 127 original FRs Must, so this cannot be relabelled away.

**Re-forecast checkpoints (D-049, D-053, D-068 (4)): Wed 23 Dec (Sprint 2 end, 18:00 addendum), a short check on Sat 2 Jan, then a full re-forecast at each sprint end: Tue 5 Jan, Sun 17 Jan, Sat 30 Jan, Thu 11 Feb, Wed 24 Feb, Mon 8 Mar, Sun 21 Mar.** The scrum-master re-forecasts against the raw measured rate (0.8 stories per calendar day, measured 0.76 to 0.81, D-066 (2), C104; the planning rate of 1.0 is retired as the basis). `master` re-escalates to Santhosh at once as a date-or-scope question if a re-forecast projects G8-ready later than Thu 25 Mar, if the buffer to Sun 28 Mar falls under 3 days, or if the remaining load grows by 1 story or more with no date or scope decision. No silent date slip, no silent scope cut. The ladder is held in reserve: using any step is a new Santhosh decision.

| Next cut ladder (use in order; L2 export/deletion removed by D-010) | FRs | ~St saved (cumulative) | Effect |
|---------------------------------|-----|------------------------|--------|
| L1 | CAL-05 Today button, CAL-06 keyboard and bottom-sheet picker (keyboard still tested under NFR-05), LOG-UI-05 tabular numbers, LOG-UI-08 coloured Remaining | 2 | Plain date arrows and plain-text Remaining |
| L2 (**weakens the primary outcome; needs Santhosh's decision**) | LOG-13 review list, LOG-09 picker with remembered choice, FDB-13 shared food editor | 8 | First match is added without review; custom foods through a minimal form |

**Honest assessment (judgement, not a measurement).** About 73.25 stories remain after Sprint 2 (89.25 in total) against the target Thu 25 Mar, about 92 days from Thu 24 Dec, at the raw measured rate of 0.8 stories per calendar day (measured 0.76 to 0.81, D-066 (2)). That projects Thu 25 Mar (Wed 24 Mar if NUT-98 closes), with Fri 26 to Sun 28 Mar kept clear as the buffer. 0.8 is near the top of the measured range: the buffer holds the date down to about 0.78 per day (Sat 27 Mar), and at 0.76 the date is about Tue 30 Mar, past the buffer. The plan runs through Christmas and New Year, each story with four reviews and QA. S3 to S9 run at 10 stories with no slack and the last 3.25 are S10 (release plan v1.0). The second developer slot has not raised throughput (the single test lock and the review cycles bind), and no speed-up is assumed. RISK-001 is re-based on Thu 25 Mar and stays at 20 (D-068). The stricter parser target (D-006) is the largest single technical risk: 95% holds on the curated test set drawn from INDB, IFCT and personal foods, and real phrases outside that data will do worse. Sprints rely on the developer running independent stories in parallel on separate branches (named per sprint in the release plan). The dietitian's validation (D-008) is outside the team's control and a G8 condition. If these do not hold, raise it at the sprint-end checkpoints, not at the end.

### 6.2 Scope changes versus REQUIREMENTS.md

**A. Already decided by Santhosh (2026-11-19 UX decisions, 2026-12-03 D-001..D-003); applied. REQUIREMENTS.md text is now stale.**

| Change | FRs affected | Decision |
|--------|--------------|----------|
| Solid primary buttons; palette "Calm Teal"; one neutral badge style; REQUIREMENTS §12 tokens superseded by UX §7 | LOG-SRC-05, DS-01 | Q1, Q3, Q23a |
| 7 default diary columns, maximum 7 (was 6) | LOG-UI-01, LOG-UI-02 | Q17, Q18 |
| Mifflin-St Jeor BMR with ICMR-NIN macro split; total sugar vs 22 g | TGT-01, TGT-04, TGT-06 | Q5, Q6 |
| Import asks the user to confirm each merge | IMP-04, IMP-05 | Q11, Q26 |
| Account deletion hidden at once, purged after 30 days | AUTH-09 | Q13, Q25 |
| Recipes in v1; follow edited ingredients, past days never change | FDB-12 | Q15, Q27 |
| Add food is a full page with live search; quick-add with Undo; Select several; meal chooser; no header search | LOG-07, LOG-17..20 (new) | Q7, Q19, Q21, Q22, Q23c |
| Phone rows show kcal, Carbs, Fat, Protein; read-only offline for today; WCAG 2.2 AA | LOG-UI-13, PWA-02, NFR-05 | Q28, Q16, A-12 |
| Vertical-slice sprints, hosted preview, non-blocking reviews, no human approval waits | Plan, NFR-19, NFR-20 | D-001..D-003 |
| 8 sprints, G8-ready 15 Jan 2027 (since D-011 and D-049: S9 added, Fri 19 Feb 2027); 72 FRs deferred to v1.1 (35 Must, 34 Should, 3 Could); FDB-08, FDB-09, AUTH-09 narrowed with FDB-16, FDB-17, AUTH-13 split out | Release plan section 4 | D-004 |

**B. Proposals. Per D-003 the team proceeds on each recommendation as a labelled ASSUMPTION (ASM-SP-nn) unless Santhosh overrides; `master` records them.**

| ID | Proposal | If declined | Proceeding as |
|----|----------|-------------|---------------|
| SP-01 | ~~Two releases MVP / v1.0~~ **Superseded by D-004**: one release v1.0 (S1-S9) and a deferred v1.1 | n/a | Superseded |
| SP-02 | Lower six Musts to Should: CAL-02, LOG-UI-02, LOG-UI-10, LOG-SRC-03, WAT-03, WAT-04 (fallbacks: month picker, fixed 7 columns, bar split, no marker, ml only, running total; about 5 stories of buffer) | They stay Must and shrink the cut ladder | Accepted (ASM-SP-02) |
| SP-03 | FDB-14 admin bulk upload: Must (implied via ADM-01) to Should, v1.1 | Add 2.5 stories to v1.0 as Must | Accepted (ASM-SP-03) |
| SP-04 | Split IMP-01: PDF stays Must; saved-HTML variant becomes IMP-07 Could, Later (no HTML sample or parser spec exists) | Needs a real HTML sample and about 3 more stories | Accepted (ASM-SP-04) |
| SP-05 | AUTH-09 export/deletion kept in v1.0 (S8); DASH-01, PROF-02, FDB-12 deferred to v1.1 | AUTH-09 waits (ladder L2) | Accepted (ASM-SP-05) |
| SP-06 | IDs for un-numbered requirements (PROF-05, TGT-06, FDB-13..15, AUTH-12, ADM-05, DASH-01, PRG-01, DS-01, PUB-01, PWA-01/02) and UX-approved behaviours (LOG-17..20) | Traceability gaps | Accepted (ASM-SP-06) |
| SP-07 | MyFitnessPal fixture and seed policy (OQ-06) | Real PDFs would enter the repo (not allowed) | Synthetic fixtures + owner-run check (ASM-SP-07) |
| SP-08 | ~~Defer LOG-20, LOG-15, LOG-UI-09 and UI-CAP-02 to v1.1 to absorb D-006..D-010 (3 stories)~~ | **Rejected by Santhosh (D-011)**: the four stay in v1.0; S9 added; G8-ready 19 Jan (now Fri 19 Feb, D-049) | Rejected |

## 7. Epics (outline; the product-owner details them)

REQUIREMENTS §13.2 is a grouping only; delivery order is the vertical-slice sprints in the release plan. EPIC-09..12 are entirely v1.1 and EPIC-13 holds only two v1.0 enablers. RICE (Reach 1-10, Impact 0.5-3, Confidence 0.5-1, Effort = all stories of the epic) is a sanity check; enablers are ordered by dependency.

| Epic | Goal / user value | FRs (v1.0 / v1.1) | Release | ~St v1.0 / v1.1 | RICE (R·I·C / E) |
|------|-------------------|-------------------|---------|-----------------|------------------|
| EPIC-01 Foundation and design system | Repo, CI, shell, design system, Title Case (landing page and first admin in v1.1) | 4 / 2 + 4 enablers | v1.0 + v1.1 | 8.5 / 2 | enabler |
| EPIC-02 Accounts, auth and data rights | Register, verify, log in, reset, sessions, consent and privacy copy, export and deletion | 10 / 3 + 1 enablers | v1.0 + v1.1 | 10 / 1 | enabler |
| EPIC-03 Profile, onboarding and targets | Wizard, BMI, calculated and editable targets, guideline config, safety rule for vulnerable users, constants summary for dietitian | 9 / 1 + 1 enablers | v1.0 + v1.1 | 12 / 1 | 1.85 (10·3·0.8 / 13) |
| EPIC-04 Food database and editor | Personal foods, servings, shared editor, aliases (public-DB curation and audit log in v1.1) | 7 / 4 | v1.0 + v1.1 | 10.5 / 5.5 | 1.69 (10·3·0.9 / 16) |
| EPIC-05 Reference data and external search | INDB and IFCT load and search (OFF and USDA live search in v1.1; licence record) | 1 / 1 + 0.5 enablers | v1.0 + v1.1 | 2.5 / 2 | 3.56 (10·2·0.8 / 4.5) |
| EPIC-06 Diary and day summary | Meal tables, summary, calendar, source badge, phone layout (water in v1.1) | 17 / 18 | v1.0 + v1.1 | 16.5 / 14 | 0.89 (10·3·0.9 / 30.5) |
| EPIC-07 Free-text logging and matching | Parser, matching tiers, picker, review list, Add food page | 10 / 1 | v1.0 + v1.1 | 18 / 1 | 1.26 (10·3·0.8 / 19) |
| EPIC-08 Reuse and speed | Recent/frequent, copy day/meal, notes, recipes | 1 / 5 | v1.0 + v1.1 | 0.5 / 8 | 0.75 (8·1·0.8 / 8.5) |
| EPIC-09 MyFitnessPal import | PDF parser, preview with merge choices, log, 194-food seed | 0 / 8 | v1.1 | 0 / 12.5 | 0.67 (6·2·0.7 / 12.5) |
| EPIC-10 Activity and progress | MET activities, net calories, progress, weight, dashboard | 0 / 10 | v1.1 | 0 / 13.5 | 1.07 (8·2·0.9 / 13.5) |
| EPIC-11 Friends and sharing | Requests, per-friend sharing, friend diary, reactions, privacy | 0 / 11 | v1.1 | 0 / 13 | 0.74 (6·2·0.8 / 13) |
| EPIC-12 Admin console | Review queue, users, merge, stats, bulk upload | 0 / 6 | v1.1 | 0 / 12 | 0.30 (2·2·0.9 / 12) |
| EPIC-13 Offline and release readiness | PWA (v1.1); v1.0 restore drill, attribution and privacy pages, final e2e and release package | 0 / 2 + 2 enablers | v1.0 + v1.1 | 2 / 2.5 | 2.00 (10·1·0.9 / 4.5) |


RICE reading: Admin (EPIC-12) and Import (EPIC-09) score lowest, which supports deferring them first.

## 8. Assumptions, constraints, dependencies

Constraints CONSTRAINT-01..04 and brief ASSUMPTION-01..05 stand (brief §6), except ASSUMPTION-03 (corrected in section 13). New assumptions, all used until Santhosh overrides:

| ID | Assumption | If false |
|----|------------|----------|
| A-01 | D-006: ≥ 95% of typed test meals parsed correctly; ≤ 20 s median to log a meal | Re-baseline NFR-11 |
| A-02 | D-007: the safety rule is FR TGT-07; "very low BMI" is BMI < 18.5 (ASSUMPTION; the threshold is in the config and the dietitian may change it); the calorie floor BR-002 stays | Adjust TGT-07 config |
| A-03 | D-009: v1 success is delivery quality only; no analytics; GOAL-06 and WAT → GOAL-04 accepted | Add adoption stories |
| A-04 | UX numeric limits (UX A-04, A-25, A-26: 20 MB import, 30 items per entry, 99 servings, 5 MB/2,000-row bulk upload) are PRD limits | Adjust validation |
| A-05 | OFF and USDA are queried by name; no barcode scan in v1 | n/a |
| A-06 | Free tiers (Neon Free: 1 GB storage, 100 CU-h/month compute) carry about 30 to 50 DAU; compute, not storage, is the limit; ~1 KB/entry is a safe 2x upper bound (architecture §9.4, validated 2026-12-03) | Earlier paid tier; invite fewer testers |
| A-07 | 99.5% availability is a target, not an SLA | Re-set at hosting choice |
| A-08 | Backups retained ≤ 35 days | Adjust NFR-17 |
| A-09 | QA builds a ≥ 100-meal (≥ 300-item) synthetic Indian-meal test set (REQ §6.2 examples plus common foods present in INDB/IFCT); no personal data | GOAL-01 not measurable |
| A-10 | User ID and email are immutable after sign-up (UX A-02) | Add change-flow stories |
| A-11 | Preview and test databases hold synthetic data only; the owner sets up Vercel and Neon preview before Sprint 1's review on 12 Dec (D-002) | Sprint 1 review slips |
| A-12 | Sprints are about 5 calendar days (dates in the release plan, including weekends and the holiday period); capacity of 10 stories per sprint with parallel branches where files do not overlap (D-004) | Re-forecast after S2 |
| A-13 | INDB and IFCT 2017 data files are available before Sprint 4 starts (23 Dec); without them S5 slips | S4/S5 reorder |
| A-14 | D-010: v1.0 is personal, non-commercial and invite-only; Vercel Hobby is acceptable; share default ON is acceptable among invited testers | Revisit hosting and legal before any public launch |
| A-15 | D-008: Santhosh arranges a qualified dietitian who can validate the constants before the G8-ready date (about Thu 25 Mar under D-068; target Fri 26 Feb, never later than Tue 9 Mar); the one-page summary is ready by Sun 17 Jan (STORY-03.04, S4) | G8 condition unmet; targets ship marked "not validated" or G8 slips |
| A-16 | ASSUMPTION (C76, product-manager): 7 days is long enough for an invited tester to open the verification mail (the link lasts 24 h and can be re-sent); Santhosh may change the number at any time before G8 | Change the number in NFR-17, one config value and the privacy-page line |
| A-17 | ASSUMPTION (C76, product-manager; recommended default): test accounts on the preview that never confirmed their email hold nothing Santhosh needs to keep, so they are purged like any other (no grandfathering, no restarted clock). Santhosh is told in the fork-sync request that first carries the purge, before the sync; seeded demo accounts are verified and unaffected | Before that sync: add a one-time exemption or a later clock start as a new EPIC-02 criterion |

Dependencies: Vercel project and Neon preview branch (human, D-002); INDB and IFCT 2017 files (before S4); email provider account (before S1, env vars); USDA key only from v1.1; Compendium MET values; ICMR-NIN RDA tables for the constant check.

## 9. Risks

| ID | Risk | P | I | Mitigation | Owner |
|----|------|---|---|------------|-------|
| RISK-P1 | **Tracked as RISK-001 in the risk register (score 16, red, probability 4 x impact 4; the register is the source).** About 89.25 stories (80.25 remaining after S1) must reach G8-ready about Thu 25 Mar 2027, Sun 28 Mar at the latest (D-068, Santhosh option B; was about Thu 4 Mar under D-053) at the raw rate of 0.8 stories per calendar day (measured 0.76 to 0.81, D-066 (2)); the projection is Thu 25 Mar, and at 0.76 it is about Tue 30 Mar, past the buffer; S3 to S9 run at 10 stories and S10 holds 3.25 and v1.0 is ~99% Must with no Should buffer; D-006..D-010 added 4.5 stories (kept by D-011) and about 8.75 enabler, split and defect stories were added since | H | H | Full scope kept (D-049); 3 days of buffer (Fri 26 to Sun 28 Mar, no story in it) as slack; ladder L1-L2 (6.1) held in reserve, each step a Santhosh decision; re-forecasts at S2 end (Wed 23 Dec) and each sprint end, re-escalation if projected past Thu 25 Mar, buffer under 3 days or load up 1 story or more (D-068 (4)); two developer slots, parallel branches | product-manager (plan), scrum-master (re-forecasts) |
| RISK-P2 | Non-blocking reviews (D-003): feedback arrives late and causes rework or conflicts with later sprints | M | M | Short review packages; feedback triaged into the next sprint with room; changes before new Should stories | product-manager, scrum-master |
| RISK-P3 | Neon Free compute (100 CU-h/month) suspends the database at about 30 to 50 DAU (NFR-12, architecture §9.4) | M | M | Triggers in NFR-12 (> 60 CU-h by day 20, or > 30 DAU sustained, moves to Neon Launch); invite at most 30 testers on the free tier; no keep-warm pinger; Santhosh reads the Neon usage at each review (OQ-04) | solution-architect, Santhosh |
| RISK-P4 | Parser fragility; only PDF samples; no CI access to real files | M | M | Synthetic fixtures for all 11 rules + owner-run check (OQ-06) | qa-engineer |
| RISK-P5 | INDB and IFCT licence and attribution terms unverified (OFF and USDA only from v1.1); Vercel Hobby limits | L | M | Check and record before launch (D-010, architecture issue #4); attribution page (NFR-14) | solution-architect |
| RISK-P6 | Unsafe targets for vulnerable users; share default ON | M | H | TGT-07 (D-007), BR-002, disclaimer, dietitian validation of the constants (D-008, G8 condition), notice on accept | product-manager, Santhosh |
| RISK-P7 | 30-day deletion grace and consent wording may conflict with erasure and consent duties if the app goes public | L | H | v1.0 is invite-only (D-010); legal review before any public launch (G8 note) | Santhosh |
| RISK-P9 | D-004 leaves GOAL-04 and GOAL-05 and the MFP import out of v1.0; the sponsor may expect them at G8-ready (about 25 Mar) | M | M | Stated in 6.1 and the release plan; v1.1 list kept with reasons; confirm via OQ-08 | product-manager |
| RISK-P10 | Dietitian not arranged or not available before the G8-ready date (about 25 Mar) (D-008) | M | H | One-page summary ready by Sun 17 Jan (STORY-03.04, S4); Santhosh asked early; fallback is to ship invite-only targets marked "not yet validated" with his written acceptance | Santhosh |
| RISK-P11 | The 95% parser target (D-006) is missed or consumes more than the +1 story added | M | H | Phrase set and aliases (FDB-11) early; tune in S5-S6; if missed, report the real figure at the S6 review rather than lower the bar silently | qa-engineer, developer |
| RISK-P8 | Preview setup (Vercel, Neon) not done before Sprint 1's review | M | M | Listed as a dependency (A-11); architect writes the steps | solution-architect |

Brief risks carry over (brief §6).

## 10. Traceability

Brief rules to FRs: BR-001 PROF-04 · BR-002 TGT-01 · BR-003 TGT-01..03, 06 · BR-004 FDB-05/06 · BR-005 LOG-12, LOG-SRC-04 · BR-006 LOG-10, FDB-08 · BR-007 LOG-08 · BR-008 IMP-02/03 · BR-009 SHR-01..04, 08, 09 · BR-010 AUTH-10, 12 · BR-011 AUTH-09 · BR-012 ADM-02 · BR-013 PROF-03. NFRs: NFR-01/02/11 → GOAL-01; NFR-03/04/05/14/17 → GOAL-06; NFR-15 → GOAL-02/04; NFR-19/20 → all goals (early feedback); NFR-06..10, 12, 13, 16, 18 → quality of all goals. Goal → FR → epic (every FR, including deferred v1.1 FRs, has a goal and an epic; script-checked):

| Goal | FRs by epic |
|------|-------------|
| GOAL-01 Fast logging (44 FRs) | E01: DS-01, PUB-01<br>E04: FDB-03, FDB-11<br>E05: FDB-16, FDB-08<br>E06: LOG-01, LOG-02, LOG-03, LOG-04, CAL-01, CAL-02, CAL-03, CAL-04, CAL-05, CAL-07, LOG-UI-01, LOG-UI-02, LOG-UI-03, LOG-UI-04, LOG-UI-05, LOG-UI-06, LOG-UI-07, LOG-UI-09, LOG-UI-13, LOG-UI-14<br>E07: LOG-07, LOG-08, LOG-09, LOG-11, LOG-12, LOG-13, LOG-17, LOG-18, LOG-19, LOG-20<br>E08: FDB-12, LOG-05, LOG-06, LOG-14, LOG-15<br>E10: DASH-01<br>E13: PWA-01, PWA-02 |
| GOAL-02 Personalised targets (15 FRs) | E02: AUTH-01<br>E03: TGT-07, PROF-01, PROF-05, TGT-01, TGT-02, TGT-03, TGT-05, TGT-06<br>E06: TGT-04, LOG-UI-10, LOG-UI-11<br>E10: PROF-02, DASH-01, PRG-01 |
| GOAL-03 Clean food database (36 FRs) | E01: ADM-05, UI-CAP-01, UI-CAP-02, UI-CAP-03<br>E04: FDB-01, FDB-02, FDB-15, FDB-03, FDB-04, FDB-05, FDB-06, FDB-09, FDB-13, ADM-02<br>E05: FDB-16, FDB-08<br>E06: LOG-SRC-01, LOG-SRC-02, LOG-SRC-03, LOG-SRC-04<br>E07: LOG-08, LOG-10<br>E09: FDB-07, IMP-01, IMP-07, IMP-02, IMP-03, IMP-04, IMP-05, IMP-06<br>E12: FDB-17, FDB-10, FDB-14, ADM-01, ADM-03, ADM-04 |
| GOAL-04 Activity and net calories (17 FRs) | E06: LOG-02, LOG-UI-07, LOG-UI-12, WAT-01, WAT-02, WAT-03, WAT-04<br>E08: WAT-06<br>E10: WAT-05, WAT-07, DASH-01, ACT-01, ACT-02, ACT-03, ACT-04, ACT-05, PRG-01 |
| GOAL-05 Friend sharing (12 FRs) | E02: AUTH-10<br>E11: LOG-16, SHR-01, SHR-01a, SHR-02, SHR-03, SHR-04, SHR-05, SHR-06, SHR-07, SHR-08, SHR-09 |
| GOAL-06 Safe, private, accessible (25 FRs) | E01: ADM-05, DS-01<br>E02: AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-07, AUTH-08, AUTH-09, AUTH-13, AUTH-10, AUTH-11, AUTH-12<br>E03: TGT-07, PROF-03, PROF-04<br>E04: ADM-02<br>E06: CAL-06, LOG-SRC-05, LOG-UI-08<br>E11: SHR-01a, SHR-08, SHR-09 |


## 11. Source discrepancies

A script compared normalised text of `REQUIREMENTS.md` (v1.0, 18 Nov 2026) with the Word draft (17 Oct 2026; text extracted to `.claude/tmp/inception/docx.txt`). **The requirements are identical; the two differ only in rows 1-5.** Rows 6-25 are requirements versus the approved UX and later decisions.

| # | Topic | Sources | Followed |
|---|-------|---------|----------|
| 1 | Date / version line | docx 17 Oct 2026; md 18 Nov 2026 | md (newer) |
| 2 | Repository | docx: existing `Nutrelia.git`, keep if stack matches; md: `Nutrelia-App`, private | md; repo holds no application code (greenfield) |
| 3 | Stable branch | docx `main`; md `master`; CLAUDE.md §1 `main`, §1a `master` | `master` (git history, §1a) |
| 4 | Hosting references | md adds Neon pricing links | md |
| 5 | BMR formula | docx holds a LaTeX copy (extraction artefact) | md (same formula) |
| 6 | Add-food entry | REQ LOG-07: text box on each meal card; UX SCR-10: full page, live search | UX (LOG-17) |
| 7 | Primary button | REQ §12.2 gradient; UX Q1 solid (contrast) | UX |
| 8 | Visual tokens | REQ §12.1 glass, `#22c55e`/`#3b82f6`; UX palette B "Calm Teal", Inter | UX; PRD carries no tokens |
| 9 | Source badges | REQ LOG-SRC-05 colour per origin; UX Q3 one neutral style | UX |
| 10 | Diary columns | REQ LOG-UI-01/02: 6; UX Q17: 7 | UX |
| 11 | Import merging | REQ IMP-05 implied automatic; UX Q11 user confirms | UX |
| 12 | Account deletion | REQ AUTH-09 permanent; UX Q13 30-day grace | UX, flagged for legal (OQ-05, RISK-P7) |
| 13 | Recipes | REQ FDB-12 SHOULD; UX Q15 in v1 | Kept SHOULD, deferred to v1.1 (D-004) |
| 14 | Select several, quick-add, meal chooser | Not in REQ; UX Q21, Q22, Q23c | New FRs LOG-18..20 |
| 15 | WCAG level | REQ NFR-05 2.1 AA; UX A-12 2.2 AA | UX |
| 16 | BMR equation | REQ §3.3 "evaluate Indian equations"; UX Q5 Mifflin-St Jeor | UX |
| 17 | Sugar limit | REQ added sugar < 5% kcal; UX Q6 total sugar vs 22 g | UX |
| 18 | Protein/fiber over target | REQ LOG-UI-08 over-target colours; UX A-14 "Goal met" | UX |
| 19 | Phone nav, header search | REQ §12.4 7 tabs; UX Q2 5 tabs + More; Q19 no header search | UX |
| 20 | Dashboard | REQ §12.4 contents; UX Q20 summary on top | UX; DASH-01 |
| 21 | Sharing notice | REQ SHR-03 default ON; UX Q12 plus notice | UX |
| 22 | MFP fixtures | REQ §5.1 commit the exports; `.gitignore` excludes `MyFitnessPal_*.pdf` (personal data); brief ASSUMPTION-03 says committable | **Not committed**; synthetic fixtures only (D-005) |
| 23 | Sprint order | REQ §13.2 milestones in layers; D-001 vertical slices | D-001 (milestones kept as epic groups only) |
| 24 | Review stop and approvals | CLAUDE.md §1a / delivery-methods: `agile-customer-review` stops, human approval at G2, G4, G8; D-003 non-blocking, master decides | D-003 (CLAUDE.md §1a still says otherwise; see section 13) |
| 25 | Delivery date and scope | REQ §13.2 all seven milestones in v1; D-004 finish by 15 Jan 2027 in 8 sprints (G8-ready moved to 19 Jan with S9 by D-011, then to Fri 19 Feb 2027 by D-049) | D-004: v1.0 subset, rest v1.1 (REQUIREMENTS "v1" scope now means v1.0 + v1.1) |

No genuine UX-versus-requirements conflict remains that the owner has not decided, except row 12 (legal, OQ-05).

## 12. Open questions

Owner Santhosh unless stated. None blocks work (D-003): the team proceeds on the recommendation as a labelled ASSUMPTION until he answers. "Latest useful" is when an override stops being cheap.

| ID | Question | Options | Recommendation (= working ASSUMPTION) | Latest useful |
|----|----------|---------|---------------------------------------|---------------|
| OQ-01 | Metric targets | - | **Closed: D-006** (≥ 95% parsed correctly, ≤ 20 s) | closed |
| OQ-02 | Pregnancy/breastfeeding/low-BMI handling; who validates constants | - | **Closed: D-007** (block "Lose", maintenance targets, banner; TGT-07) and **D-008** (dietitian before the G8-ready date (Fri 19 Feb under D-049; was 19 Jan), G8 condition) | closed (was 2026-12-10) |
| OQ-03 | Success definition | - | **Closed: D-009** (delivery quality only, no analytics) | closed |
| OQ-04 | Licence, attribution and hosting terms | - | **Closed: D-010** (invite-only, non-commercial, Vercel Hobby; INDB/IFCT terms checked and recorded before launch) | closed |
| OQ-05 | Legal review of consent notice, privacy policy, sharing default, deletion grace | - | **Closed: D-010** (required before any public launch; G8 note, not a v1.0 blocker) | closed |
| OQ-06 | **Decided by D-005:** MyFitnessPal fixtures and seed | (A) synthetic fixtures in CI + owner-run check recording counts only + reviewed food-only CSV for the 194-food seed; (B) redact and commit real PDFs; (C) no seed | A: synthetic fixtures only, real exports never committed, used in CI or loaded into preview (D-005) | closed |
| OQ-07 | Accept SP-02..SP-07 (SP-01 superseded by D-004; SP-08 rejected by D-011) | Accept all / amend | Accept all (ASM-SP-02..07) | 2026-12-08 |
| OQ-08 | Confirm D-004 trade-off: v1.0 at G8-ready (about 25 Mar) has no activity/net calories, no friend sharing, no MFP import, no admin console | Accept / swap one in (each swap displaces equal-size scope) | Accept; sharing is the first v1.1 item if a swap is wanted | 2026-12-10 (before S3) |
| OQ-09 | Provide INDB and IFCT 2017 data files | Santhosh supplies / team finds public copies | Santhosh supplies by 22 Dec (A-13) | 2026-12-22 |
| OQ-10 | Absorbing D-006..D-010 (+4.5 stories) | - | **Closed: D-011** (SP-08 rejected; four FRs kept; G8-ready Tue 19 Jan; S9 added) | closed |
| OQ-ARCH-13 | On the preview, may the sign-up form refuse a real-looking email? | - | **Answered YES by Santhosh, 2026-12-13 (D-027..D-030).** Preview only: AUTH-01 accepts test domains only (example.com, example.org, `*.test`; same synthetic-recipient predicate as architecture v1.0.9 C45) and shows a clear message for any other address. Production is unaffected. Copy intent (exact text in `en.json` by UX): say this is the test version and that an address such as name@example.com is needed; never imply the address is invalid in general. **Placement:** an AC of the EPIC-02 "Preview outbox hardening" enabler (or a small follow-up story beside it), reusing the C45 predicate. **Not NUT-17:** it is in QA round 2, the predicate does not exist in code until C45 is built, and NUT-17 sends no mail and writes no outbox row, so D-026 HS-1..HS-3 do not bind it. **Required before** the enabler's gate and STORY-02.03; no later sign-up code is synced to the preview fork without it. Until it lands, the S1 review package tells Santhosh to use `example.test` addresses only. | closed (answered 2026-12-13) |

### 12.1 Ownership of legal and health wording (NUT-119, NUT-120; proposal of 2026-12-15)

**(a) Owner.** Santhosh, as business sponsor and delivery lead, owns and approves the final wording of the privacy policy and consent notice (NFR-14, D-010) and of the health disclaimer (PROF-03, BR-013). He may delegate to counsel, and to the dietitian of D-008 for the health content; the approver is recorded. No agent writes or approves legal text as final. Agents may draft only (1) factual lists taken from the architecture (data held, processors, hosting region, retention, cookie inventory) and (2) boilerplate wording that is visibly marked as placeholder.

**(b) Sprint 2 ships placeholder text behind a release gate.** NUT-119 and NUT-120 proceed in S2 with "Draft: not yet legally reviewed" copy; this is consistent with D-010 and is not a new scope decision. Conditions:
1. Each placeholder block is marked in the UI (draft notice, AC-6 of NUT-119) and in code (one constant per text block, comment `PLACEHOLDER-LEGAL`), so wording changes without logic changes.
2. `CONSENT_VERSION` keeps a `-draft-` value (NUT-119 A-01) until approved wording is in; approval bumps it, so earlier acceptances stay identifiable.
3. **G8 condition (new):** before any public launch (any use beyond invited testers, D-010 and A-14), the wording of the privacy page, consent notice and disclaimer is approved in writing by the owner in (a), the draft notices are removed, and `CONSENT_VERSION` is bumped. Invite-only v1.0 is not blocked by it; the HS-4 and HS-6 hard stops are unchanged.
4. Ready for NUT-119 and NUT-120 needs only the UX placement and structure with placeholder text; neither story waits for final wording. This lifts the "content owner missing" blocker in both stories.

**(c) Question for Santhosh (not blocking Sprint 2; working ASSUMPTION: option A).** *Who gives the final sign-off on the privacy policy, consent notice and health disclaimer wording before any public launch?* A: me alone, while v1.0 stays invite-only (recommended for now; revisit before public launch). B: a lawyer or counsel I will engage, for all three texts. C: counsel for the privacy policy and consent notice, and the dietitian (D-008) for the health disclaimer. Needed by: before any public launch; owner: Santhosh.

**Note for master (rule 6):** no FR, NFR, release or date change. Record the owner and the new G8 condition (b3, c) in the decision log, and update the owner and mitigation text of RISK-009 and RISK-P7.

## 13. Issues for other roles

- **business-analyst:** nothing open. Brief ASSUMPTION-03 was corrected (decision D-005: real MyFitnessPal exports stay gitignored and are never committed, used in CI or loaded into preview databases; repo fixtures are synthetic) and brief §8 gap 4 is resolved (OFF is text-search only, from v1.1).
- **orchestrator / master:** record D-001..D-003 and SP-01..07 (as assumptions) in the decision log. CLAUDE.md §1a (`DELIVERY_METHOD`, `HUMAN_APPROVAL_POINTS`), `docs/project-state.md` and the delivery-methods rules still describe a blocking customer review and human approval at G2/G4/G8; they need updating by the delivery lead or master (I did not change them). CLAUDE.md §1 says trunk `main`, §1a base `master`; confirm.
- **scrum-master:** run the re-forecasts at the S2 end (Wed 23 Dec 18:00 addendum), a short check on Sat 2 Jan and a full re-forecast at each sprint end (Tue 5 Jan, Sun 17 Jan, Sat 30 Jan, Thu 11 Feb, Wed 24 Feb, Mon 8 Mar, Sun 21 Mar) and raise a blocker-level item if G8-ready is projected later than Thu 25 Mar, the buffer to Sun 28 Mar falls under 3 days or the load grows by 1 story or more (D-068 (4); ladder 6.1); set the S10 split with the product-owner (C107); plan parallel branches as listed per sprint in the release plan.
- **product-owner / scrum-master:** the sprint review package template must carry a "Screens to try" section with numbered steps and the preview URL (NFR-19/20); plan each sprint as a vertical slice of the release plan.
- **solution-architect:** plan the INDB/IFCT licence record (architecture issue #4) as a v1.0 work item before the S5 data load; validate NFR-11 (95%) and NFR-12; the NFR-01 and NFR-20 measurement methods now follow architecture §16 (local production build in CI; Santhosh spot-checks the preview).
- **owner:** REQUIREMENTS.md still carries superseded text (6.2 A, section 11) and a personal email address in §2.4, which this PRD omits.
- **qa-engineer:** synthetic MFP fixtures covering all 11 parser rules (split TOTALS row, `--` values) and the phrase test set (A-09).
- **scrum-master / product-owner:** schedule the v1.0 work items from D-006..D-010: consent notice and privacy policy draft (S2), one-page target-constants summary for the dietitian (S2), licence record (S3), TGT-07 (S3). Add the dietitian validation as a pending human action and G8 condition on the board.

## 14. Change log

| Version | Date | Change | Reason | Decision ref |
|---------|------|--------|--------|--------------|
| 0.1 | 2026-12-03 | First PRD for G2 | Lean G2 | SP-01..07 proposed |
| 0.2 | 2026-12-03 | Vertical-slice sprint assignment per FR; delivery requirements section; NFR-19/20; D-003 non-blocking reviews; open questions and proposals proceed as assumptions; prose trimmed | Delivery-lead decisions | D-001, D-002, D-003 |
| 0.3 | 2026-12-03 | Re-plan to 8 sprints ending 15 Jan 2027: 58 FRs kept for v1.0, 72 deferred to v1.1; FDB-16, FDB-17, AUTH-13 split out; release table fixed (C2); C1 superseded; re-forecast checkpoint and ladder L1-L3 added | Delivery lead decision D-004 (and G2 conditions C1, C2) | D-004 |
| 0.4 | 2026-12-03 | LOG-10 fit criterion restated for INDB/IFCT; NFR-09 journey restated with v1.0 features; §11 row order and §13 fixed; NFR-01/16/19/20 measured on a local build (architecture §16); OQ-02 needed-by 2026-12-10; D-005..D-010 applied (parser 95% / 20 s, TGT-07, dietitian, no analytics, invite-only, L2 removed); OQ-01..06 closed; SP-08 proposed | G2 condition C7; D-005..D-010 | D-005..D-010 |
| 0.5 | 2026-12-03 | SP-08 rejected (D-011): LOG-20, LOG-15, LOG-UI-09, UI-CAP-02 back in v1.0 (59 FRs, 80.5 stories); short S9 added (Sat 16 - Tue 19 Jan, 3 stories); G8-ready moves from 15 Jan to Tue 19 Jan 2027; OQ-10 closed; RISK-P1, re-forecast wording, D-008 deadline and §6 updated; 72 FRs deferred to v1.1 (35 Must, 34 Should, 3 Could) | Santhosh decision on OQ-10 | D-011 |
| 0.6 | 2026-12-03 | G2 condition C10: NFR-12 and A-06 restated to Neon Free 1 GB with compute (100 CU-h) as the binding limit, about 30 to 50 DAU and the architecture §9.4 triggers; NFR-08 accepts the free 3 to 5 min uptime monitor interval; RISK-P3 updated; release plan S2 text fixed. No FR, scope or date change (59 v1.0 / 69 v1.1 / 3 Later) | G2 attempt 3, condition C10 | none (alignment) |
| 0.7 | 2026-12-04 | NFR-08 measurement column restated to architecture v1.0.4 (NUT-12 ruling PRF-01): uptime monitor targets DB-free `/api/live` (app and platform availability); database availability via Sentry 5xx alerts and backup runs; `/api/health` never polled on a schedule. Target (99.5%, 3 to 5 min interval) unchanged. No FR, scope or date change | Architecture v1.0.4 alignment | none (alignment) |
| 0.8 | 2026-12-13 | OQ-ARCH-13 answered YES (preview sign-up accepts test email domains only); placed in the "Preview outbox hardening" enabler, not NUT-17 | Santhosh answer; architecture v1.0.9 A-ARCH-12 accepted | D-027..D-030 (master) |
| 0.9 | 2026-12-15 | NFR-05 adds: text inside form fields is 16 px below 768 px and 14 px from 768 px; viewport stays zoomable (WCAG 1.4.4). No FR, scope, date or other NFR change; the PRD held no other fixed-type wording | Q29 Option A, UX spec v0.9.3 section 4.6 | Santhosh 2026-12-15 (decision-log entry by master) |
| 0.10 | 2026-12-15 | New section 12.1: owner of final legal and health wording (Santhosh), Sprint 2 placeholder text behind a G8 condition, question for Santhosh. No FR, NFR, scope or date change | NUT-119, NUT-120 blocked on a content owner | master to record (D-010 follow-up) |
| 0.11 | 2026-12-16 | G8-ready moves from Tue 19 Jan to Fri 19 Feb 2027 (scope unchanged: 59 FRs, D-011 stands, ladder in reserve): delivery line, D-004/D-008/D-011 notes, new D-049 row, section 6.1 (dates, ~86.5 stories, re-forecast checkpoints Mon 21 Dec and Wed 23 Dec, honest assessment), A-15, RISK-P1 now points to RISK-001 (score 16), RISK-P9, RISK-P10, OQ-02, OQ-08, the scrum-master hand-off and traceability row 25. Release plan v0.7 | Santhosh, C8 Option B | D-049 |
| 0.12 | 2026-12-21 | G8-ready moves from Fri 19 Feb to about Thu 4 Mar 2027 (buffer to Mon 8 Mar), scope unchanged (59 FRs, D-011 stands, ladder in reserve): delivery line, D-008 deadline and constants-summary date, v1.0 release row, section 6.1 (dates, checkpoints, honest assessment), A-15, RISK-P1, P9, P10, OQ-08, the scrum-master hand-off. Release plan v0.8. Historical rows (D-004, D-011, D-049, versions 0.3 to 0.11) keep their original dates | Santhosh, D-053 option A | D-053 |
| 0.13 | 2026-12-22 | The 1.0 stories per calendar day is relabelled a planning rate (about 1.2 per working day; raw measured 0.76 to 0.81, C104): delivery line, section 6.1 (v1.0 row, checkpoints, honest assessment), RISK-P1 aligned to release plan v0.9 (73.25 stories remain after S2; S10 label proposed; projection Sat 6 to Sun 7 Mar inside the buffer). No FR, NFR, scope or date change; Santhosh's answer to D-066 (3) pending | Sprint 2 end re-forecast; D-066 (7)(d) | D-066 |
| 0.14 | 2026-12-22 | G8-ready moves from about Thu 4 Mar (Mon 8 Mar at the latest) to about Thu 25 Mar 2027, Sun 28 Mar at the latest, at the raw rate of 0.8 per calendar day; S10 is a real sprint, no story in the buffer: delivery line, D-008 deadline and constants-summary date (Sun 17 Jan), section 6.1 (v1.0 row, checkpoints, honest assessment), A-15, RISK-P1, P9, P10, OQ-08, the scrum-master hand-off. Release plan v1.0. Historical rows (D-004, D-011, D-049, versions 0.3 to 0.13) are left as written. No FR, NFR or scope change | Santhosh chose option B (D-066 (3)); C106 | D-068 |
| 0.15 | 2026-12-27 | C76: never-verified accounts are deleted 7 days after sign-up (NFR-17 amended), privacy-page line added, A-16. Adds one small EPIC-02 work item (estimate about 0.5 story) that the D-068 count of 73.25 stories does not include; no FR, release or date change | Storage limitation (NFR-14); the privacy page states every retention period; limits how long an unverified sign-up can occupy an email (#167) | D-044 (2), C76; master to log |
| 0.16 | 2026-12-27 | NFR-17: preview exception to the day-8 limit (no scheduled job there; purge at sign-up and log-in only), and the daily job is required wherever real personal data is held. Accounts created before the purge are not exempt; Santhosh is told before the sync that first carries it (A-17). No FR, release or date change | A quiet preview holds synthetic data only, and a GitHub Actions trigger would put the Vercel protection bypass in a second place; grandfathering would mark unproven emails as verified | C76; architecture 5.2 rule 6; master to log |
