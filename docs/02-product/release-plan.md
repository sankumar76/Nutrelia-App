# Release Plan — Nutrelia v1

| Field | Value |
|-------|-------|
| Version | 0.2 (revised for D-001..D-003, 2026-12-03) |
| Owner | product-manager |
| Inputs | [prd.md](prd.md) (FR to sprint in section 4, NFR-19/20), approved UX [ux-spec.md](../03-ux/ux-spec.md) |
| Method | Agile, vertical slices (D-001): every sprint ends with working screens on a hosted preview (D-002) and a review package; the review is **non-blocking** (D-003): the next sprint starts without waiting |

Story counts are rough (±30%) and come from the PRD `~St` column. The plan is re-issued after Sprint 2 with measured velocity (RISK-P1). No calendar dates are promised: sprint length is not set.

## 1. Rules for every sprint

1. **Vertical slice.** Each sprint delivers end-to-end clickable features (UI + API + DB) to the approved UX screens. No backend-only or infrastructure-only sprint; setup work is folded into the slice that needs it.
2. **Preview.** A Vercel preview URL (phone and laptop) backed by a separate Neon test/preview database with synthetic data only. Santhosh does the one-time setup (Vercel project, environment variables, Neon preview branch) **before Sprint 1's review**; the architect writes the steps. Agents never deploy or configure hosting.
3. **Review package** in `docs/08-sprint-reviews/sprint-NN-review.md`: the screens to try (SCR ids below) with numbered, step-by-step instructions, the preview URL, known issues, and how to give feedback. Written by the product-owner; QA attaches evidence.
4. **Non-blocking review.** Feedback arrives whenever Santhosh sends it. The product-manager sets its priority and the scrum-master writes the stories; they enter the next sprint that has room, ahead of new Should stories. Defects go first.
5. **Gates.** G2, G4 and G8 are decided by `master` alone; agents never deploy.

## 2. Releases

| Release | Sprints | Outcome |
|---------|---------|---------|
| **MVP** (ASM-SP-01) | S1-S11 (~109 stories) | Primary outcome: type `Chapathi 2, Dal 1 cup`, see nutrition against personal targets; GOAL-01, GOAL-02, most of GOAL-03; data export and deletion; restore drill passed |
| **v1.0** | S12-S17 (~60 stories) | GOAL-03 complete, GOAL-04, GOAL-05; GOAL-06 verified at G8 |
| **Later** | not planned | AUTH-08, WAT-07, IMP-07, PRD 6.1 "Won't" items |

## 3. Sprint plan (screens Santhosh can try)

SCR ids are from the approved UX spec. "Try" is the first thing the review package walks through.

| Sprint | Slice (sprint goal) | Screens to try | Main FRs | ~St |
|--------|--------------------|----------------|----------|-----|
| S1 | Sign up, sign in, see your empty Diary (project setup, CI, design-system basics, email config folded in) | SCR-02 Register, SCR-04 Log in, SCR-09 Diary (four empty meals, side menu, phone bottom bar). Try: register with a date of birth, under-18 block, sign in, open Diary at 360 and 1440 px | DS-01, AUTH-01, 02, 10, 11, PROF-04, LOG-01, 3 enablers | 11.5 |
| S2 | Verified accounts, password reset, landing page | SCR-01 Landing, SCR-03 Check email, SCR-05 Forgot/Reset, SCR-04, SCR-20 Security tab (change password), date arrows on Diary. Try: verify by link, reset once, 6th wrong login locks | AUTH-03..07, 12, PROF-03, PUB-01, ADM-05, LOG-03, UI-CAP-01..03, 1 enabler | 9.5 |
| S3 | Onboarding and targets that show on your Diary | SCR-06 Onboarding 1-3, SCR-07 Targets, SCR-20 Profile, SCR-09 summary with targets. Try: finish onboarding in 2 min, edit targets in grams and %, reset | PROF-05, 01, TGT-01, 02, 03, 05, 06, LOG-02 | 11.5 |
| S4 | Create and manage your own foods | SCR-14 My Foods, SCR-15 Create/edit food (label layout, 15% warning, serving units, public-food editing for the admin) | FDB-01..04, 09, 13, 15 | 10.5 |
| S5 | Add foods to meals by typing a search | SCR-10 Add food page (live search, quick-add + with Undo), SCR-28 Meal chooser, SCR-09 Diary meal tables with edit and delete, admin Public Foods list in SCR-23 | LOG-17, 18, 20, 12, 04, LOG-UI-01, 05, ADM-02 | 11 |
| S6 | Indian and packaged food search with clean data | SCR-10/13 with INDB, IFCT 2017, Open Food Facts and USDA results, Source filter, source badges, duplicate warnings in SCR-15 | FDB-08, 05, 06, 11, LOG-10, LOG-SRC-01 | 10.5 |
| S7 | Type a whole meal in one line | SCR-10 several-items flow (matched, please choose, not found), review list, Select several, Create custom food. Try: `Chapathi 2, Dal 1 cup` | LOG-07, 08, 09, 11, 13, 19 | 11 |
| S8 | Day summary, rings and water | SCR-09 summary rows (Totals, Goal, Exercise, Remaining), calorie ring, macro bars, water card, "View all nutrients", Settings water | LOG-UI-03, 04, 07, 08, 09, 11, 12, WAT-01, 02, TGT-04 | 9 |
| S9 | Calendar and copy | SCR-11 Calendar picker, SCR-12 Copy from date / Copy yesterday, Recent and Frequent tabs | CAL-01..07, LOG-14, 15, 05 | 8 |
| S10 | Phone layout, source detail, column choice | SCR-09 on phone (stacked rows, slim bar), SCR-27 More, SCR-21 Diary columns, source path and Edited tooltips, water units and timeline, macro split donut | LOG-UI-02, 06, 10, 13, 14, LOG-SRC-02..05, WAT-03, 04 | 9 |
| S11 | Your data, your control; MVP readiness | SCR-20 My data (export), delete account and SCR-31 Deletion banner. Restore drill, performance and accessibility pass, privacy and consent copy done as enablers. **MVP complete** | AUTH-09, 5 enablers | 8 |
| S12 | Import foods from MyFitnessPal | SCR-16 Import (upload, preview with merge choices, result), admin import log. Uses synthetic fixture files (OQ-06) | IMP-01..06 | 11.5 |
| S13 | Log activity and see net calories | SCR-17 Activity, Exercise and Remaining rows on SCR-09, day notes; admin runs the 194-food seed | ACT-01..05, FDB-07, LOG-06 | 9 |
| S14 | Home dashboard, progress and recipes | SCR-08 Dashboard, SCR-22 Progress (weight, water, activity), weight log, SCR-29/30 Recipe builder and detail | DASH-01, PROF-02, PRG-01, WAT-05, 06, FDB-12 | 10 |
| S15 | Friends and sharing | SCR-18 Friends (find by exact ID, requests, per-friend toggle), SCR-19 Friend's diary, private day or meal, block | SHR-01..06, 08, 09 | 10 |
| S16 | Reactions and the admin console | SCR-26 Notifications, reactions and comments, copy a friend's meal, SCR-23 admin (Review Queue, Users, Import logs), SCR-25 Merge and Duplicates | SHR-07, LOG-16, ADM-01, 03, FDB-10 | 10 |
| S17 | Admin tools, offline, release readiness | SCR-25 Bulk Upload and Audit log, usage stats, offline banner and install prompt, attribution page. **v1.0 complete** | ADM-04, FDB-14, PWA-01, 02, 3 enablers | 9.5 |

Notes: ADM-02 (audit log) ships with the first public-database write path (S4 builds the edit path, S5 turns it on with the audit log). The friends snippet on the Dashboard is added in S16. The REQUIREMENTS §13.2 milestones (Foundation, Food data, Logging, Import, Activity, Social and admin, Hardening) remain as epic groupings only; hardening work is spread across sprints and its final pass is in S11 and S17.

## 4. Dependencies

| Needed | Before | Owner |
|--------|--------|-------|
| Vercel project, env vars and Neon preview branch (D-002) | Sprint 1's review | Santhosh (architect writes steps) |
| Email provider account; USDA API key; INDB and IFCT 2017 files | S1 (email), S6 (food data) | Santhosh, architect |
| OQ-02 target handling | S3 (works on assumption A-02 if unanswered) | Santhosh |
| OQ-06 fixture policy; phrase test set; synthetic MFP fixtures | S7 and S12 | Santhosh, qa-engineer |
| OQ-04 licence and hosting terms | Public launch (latest useful 2026-12-17) | Santhosh |
| OQ-05 legal review | G8 (latest useful 2027-01-15) | Santhosh |

## 5. Handling feedback and scope

- Feedback from each review is triaged by the product-owner into defects, change requests and ideas. Ideas come to the product-manager for scoring and a sprint slot; a new Must displaces something of equal size.
- If velocity is below plan, cut in the order given in PRD 6.1 (LOG-19 first). Scope changes after G2 are raised as proposals, never edited in silently.
