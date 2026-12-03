# Release Plan — Nutrelia

| Field | Value |
|-------|-------|
| Version | 0.3 (re-planned for D-004; supersedes the 17-sprint v0.2) |
| Owner | product-manager |
| Date | 2026-12-03 |
| Inputs | [prd.md](prd.md) (FR to sprint in section 4, NFR-19/20), approved UX [ux-spec.md](../03-ux/ux-spec.md), [gate-log.md](../00-governance/gate-log.md) (G2 conditions C1, C2) |
| Target | **v1.0 is G8-ready by Fri 15 Jan 2027** in 8 sprints of up to 10 stories, starting after G4 (about Tue 8 Dec 2026) |
| Method | Agile, vertical slices (D-001), hosted preview per sprint (D-002), non-blocking customer review (D-003), no human approval waits |

Story counts are rough (±30%) and come from the PRD `~St` column. Sprints are about 5 calendar days; the dates include weekends and the Christmas and New Year period, so they depend on the agent team working continuously. Santhosh's reviews never delay a sprint.

## 1. Rules for every sprint

1. **Vertical slice.** End-to-end clickable features (UI + API + DB) to the approved UX screens; no backend-only or infrastructure-only sprint. Setup work is folded into the slice that needs it.
2. **Preview.** A Vercel preview URL (phone and laptop) with a separate Neon test/preview database holding synthetic data only. Santhosh does the one-time setup (Vercel project, env vars, Neon preview branch) **before Sprint 1's review on 12 Dec**; the architect writes the steps. Agents never deploy or configure hosting.
3. **Review package** in `docs/08-sprint-reviews/sprint-NN-review.md`: the screens to try with numbered steps, the preview URL, known issues, how to give feedback.
4. **Non-blocking review.** The next sprint starts at once. Feedback is prioritised by the product-manager and written up by the scrum-master; defects first, then changes, then new stories.
5. **Quality is unchanged.** Every story still gets four peer reviews and full QA. The plan does not get to 8 sprints by making sprints bigger: sprints stay at 10 stories or fewer (S1 to S8 hold 9 to 10 each).
6. **Parallel branches.** Where the "Parallel" column names stories, the developer may build them at the same time on separate branches because they touch different files; the orchestrator merges after each story gate. Sprints without a note run in order.

## 2. Release

| Release | Sprints | Dates | Outcome |
|---------|---------|-------|---------|
| **v1.0** | S1-S8 (~76 stories) | 8 Dec 2026 to 15 Jan 2027, G8-ready on 15 Jan | A usable first app: sign up, targets, Indian food data, free-text logging into a diary with summary, data export and deletion. Serves GOAL-01, GOAL-02, GOAL-06 and the reference-data part of GOAL-03 |
| **v1.1** | not scheduled | after 15 Jan 2027 | Deferred list in section 5 (activity, sharing, MFP import, admin, water, dashboard, extras) |
| **Later** | not planned | none | AUTH-08, WAT-07, IMP-07 |

D-004 supersedes the 17-sprint plan (G2 condition C1: the Must-level cut list to a stated sprint count was chosen). **GOAL-04 (activity and net calories) and GOAL-05 (friend sharing) are not in v1.0**; the diary shows Exercise as 0 until activity ships.

## 3. Sprint plan

SCR ids are from the approved UX spec. Dates are calendar days.

| Sprint | Dates | Slice (sprint goal) | Screens to try | FRs | Parallel | ~St |
|--------|-------|--------------------|----------------|-----|----------|-----|
| S1 | Tue 8 - Sat 12 Dec | Sign up and sign in on the preview (project setup, CI, design-system basics, email config folded in) | SCR-02 Register (date of birth, under-18 block), SCR-04 Log in, app shell with side menu and phone bottom bar opening an empty Diary page | DS-01, AUTH-01, 02, 10, 11, PROF-04, 3 enablers | After setup: DS-01 shell \|\| AUTH-01/02 | 9.5 |
| S2 | Sun 13 - Thu 17 Dec | Verified accounts, password reset, and the Diary page with four meals and a date picker. **Re-forecast checkpoint at sprint end** | SCR-03 Check email, SCR-05 Forgot/Reset, SCR-20 Security tab, SCR-09 Diary (four empty meal cards, date arrows), SCR-11 date picker | AUTH-03..06, 12, PROF-03, UI-CAP-01..03, LOG-01, 03, CAL-01, 05, 1 enabler | Auth stories \|\| LOG-01/03/CAL | 9.75 |
| S3 | Fri 18 - Tue 22 Dec | Onboarding and targets you can edit | SCR-06 Onboarding 1-3, SCR-07 Targets (grams/percent, reset, guideline), SCR-20 Profile with BMI | PROF-05, 01, TGT-01, 02, 05, 06, CAL-06 | Wizard \|\| target calculation library and config | 9.75 |
| S4 | Wed 23 - Sun 27 Dec | Create and manage your own foods | SCR-14 My Foods, SCR-15 Create/edit food (label layout, serving units, 15% calorie warning) | FDB-01..04, 09, 13 | After schema: editor \|\| My Foods list | 9.5 |
| S5 | Mon 28 Dec - Fri 1 Jan | Search INDB, IFCT and your foods, add to a meal | SCR-10 Add food page (live search, Source filter, quick-add + with Undo), SCR-28 Meal chooser, SCR-13 Find a food, SCR-09 meal tables showing added foods | FDB-08, LOG-17, 18, 20, 12, LOG-UI-01 | Data load (FDB-08) \|\| Add food page | 9.5 |
| S6 | Sat 2 - Wed 6 Jan | Type a meal in one line | SCR-10 several-items flow (matched, please choose, not found), picker, Create custom food. Try `Chapathi 2, Dal 1 cup` | LOG-07, 08, 09, 11, FDB-11 | Parser library \|\| picker UI | 9.5 |
| S7 | Thu 7 - Mon 11 Jan | Review before saving, edit, and the day summary | "Add N foods" review, SCR-09 edit and delete with Undo, subtotals, Totals / Goal / Remaining table | LOG-13, 10, 04, 02, LOG-UI-03, 04, 05, 07, 08 | Tables \|\| review list | 9.5 |
| S8 | Tue 12 - Fri 15 Jan | Phone layout, source badges, your data; release readiness | SCR-09 on phone, calorie ring and bars, source badge with tooltip, Copy yesterday, SCR-20 My data (export), delete account, SCR-31 Deletion banner, attribution and privacy pages | LOG-UI-09, 13, LOG-SRC-01, 04, LOG-15, AUTH-09, 2 enablers (restore drill and e2e/release package; attribution and privacy pages) | AUTH-09 \|\| diary polish | 9 |

G8-ready means the S8 increment is done, QA release regression is green, and the release notes and risk register are ready for `master` on 15 Jan.

## 4. Re-forecast checkpoint and next cut options

- **After Sprint 2 (Thu 17 Dec):** the scrum-master re-forecasts against actual velocity (stories passing the story gate per sprint) and states the projected end date.
- **If 15 Jan is at risk:** raise it as a blocker-level item to `master` and Santhosh at once, with the cut options below. No silent date slip, no silent scope cut: any cut or date change is a recorded decision.
- **Pre-listed next cut ladder (use in order):**

| Level | FRs | ~St saved (cumulative) | Effect |
|-------|-----|------------------------|--------|
| L1 | LOG-20 meal chooser, FDB-11 aliases, LOG-15 copy yesterday, PROF-01 BMI, UI-CAP-02 | 3.5 | Add food opens the time-of-day meal; Roti = Chapati synonyms not searchable |
| L2 | AUTH-09 export and deletion (only if v1.0 is invite-only and OQ-05 allows), LOG-UI-09 ring animation | 7 | Weaker DPDP posture; plain progress bars |
| L3 | LOG-13 review list, LOG-09 picker with remembered choice, FDB-13 shared food editor. **Weakens the primary outcome; needs Santhosh's decision** | 13 | First match is added without review; custom foods through a minimal form |

## 5. Dependencies

| Needed | By | Owner |
|--------|----|-------|
| G4 decision (start of S1) | about Tue 8 Dec | master |
| Vercel project, env vars, Neon preview branch (D-002) | Sat 12 Dec (S1 review) | Santhosh; architect writes steps |
| Email provider account and env vars | S1 | Santhosh, architect |
| INDB and IFCT 2017 data files (OQ-09, A-13) | Tue 22 Dec (before S4/S5) | Santhosh |
| OQ-02 target handling | before S3 (18 Dec); works on A-02 if unanswered | Santhosh |
| OQ-04 licence and hosting terms; OQ-05 legal review | 17 Dec; before G8 (15 Jan) | Santhosh |

## 6. v1.1 — deferred

72 FRs (35 Must, 34 Should, 3 Could), about 88 stories, are deferred by D-004. Nothing is deleted: each keeps its ID, priority, goal and fit criterion in the PRD (release shown as v1.1 or Later). The order for v1.1 is set after v1.0 using Santhosh's feedback; the product-manager's suggested order is sharing (GOAL-05), activity (GOAL-04), MFP import and admin (GOAL-03), then the rest.

| FR | Pri | ~St | Reason deferred |
|----|-----|-----|-----------------|
| AUTH-07 | Should | 0.5 | Convenience; default 24 h session is enough |
| AUTH-08 | Could | 0 | COULD; no plan |
| AUTH-13 | Should | 0.5 | Reminder email; deletion works without it |
| FDB-16 | Must | 2 | External packaged-food and US data are not needed for Indian-first logging; also removes licence and API risk (OQ-04) from v1.0 |
| FDB-17 | Must | 1 | No public-food editing in v1.0; INDB and IFCT are loaded by seed script |
| ADM-05 | Must | 1 | No admin screens in v1.0 |
| PROF-02 | Must | 1 | Starting weight is stored at onboarding; weight log and chart follow with the dashboard |
| TGT-03 | Must | 1 | Users can edit targets and use Reset to recommended; automatic recalculation later |
| TGT-04 | Should | 1 | Should; extra nutrient limits |
| FDB-15 | Should | 0.5 | Should; micronutrients |
| FDB-05 | Must | 2 | Public DB has no user or admin writes in v1.0, so no duplicates can arise |
| FDB-06 | Must | 1.5 | Same as FDB-05; near-match warning ships with FDB-17 |
| FDB-07 | Must | 1 | Needs the MyFitnessPal parser (IMP-02) |
| FDB-10 | Should | 1.5 | Needs admin review queue |
| FDB-12 | Should | 3 | Should; recipes are not on the primary path |
| FDB-14 | Should | 2.5 | Should; admin bulk upload |
| IMP-01 | Must | 1.5 | MyFitnessPal import is a migration feature; logging works without it |
| IMP-07 | Could | 0 | COULD; no HTML sample exists |
| IMP-02 | Must | 3 | As IMP-01 |
| IMP-03 | Must | 1.5 | As IMP-01 |
| IMP-04 | Must | 3 | As IMP-01 |
| IMP-05 | Must | 1.5 | As IMP-01 |
| IMP-06 | Must | 1 | As IMP-01 |
| LOG-05 | Should | 1.5 | Should; Recent/Frequent lists |
| LOG-06 | Should | 1 | Should; day notes |
| CAL-02 | Should | 1 | Should; a plain date picker is enough |
| CAL-03 | Must | 0.5 | Year range matters only with drill-down |
| CAL-04 | Must | 0.5 | Logged-day dots are polish |
| CAL-07 | Should | 0.5 | Should; shared picker for features not in v1.0 |
| LOG-SRC-02 | Must | 1 | Origin path labels; the plain source badge (LOG-SRC-01) ships |
| LOG-SRC-03 | Should | 0.5 | Should; Edited marker |
| LOG-SRC-05 | Should | 0.5 | Should; badge is short enough with neutral style |
| LOG-UI-02 | Should | 1 | Should; fixed 7 columns |
| LOG-UI-06 | Should | 0.5 | Should; polish |
| LOG-UI-10 | Should | 1 | Should; macro donut (bars ship) |
| LOG-UI-11 | Should | 1 | Should; all-nutrients panel |
| LOG-UI-12 | Must | 0.5 | Water card; water deferred |
| LOG-UI-14 | Must | 1 | Slim phone bar; summary sits below the meals on phone |
| WAT-01 | Must | 1 | Water tracking is not a stated goal; defer whole group |
| WAT-02 | Must | 1 | As WAT-01 |
| WAT-03 | Should | 0.5 | As WAT-01 |
| WAT-04 | Should | 1 | As WAT-01 |
| WAT-05 | Should | 1 | As WAT-01 |
| WAT-06 | Should | 0.5 | As WAT-01 |
| WAT-07 | Could | 0 | COULD; no plan |
| DASH-01 | Must | 2.5 | Diary is the home screen in v1.0 |
| LOG-14 | Must | 2 | Heavy copy dialog; "Copy yesterday" (LOG-15) ships |
| LOG-16 | Should | 1 | Needs sharing |
| LOG-19 | Should | 1 | Should; first cut-ladder item |
| ACT-01 | Must | 3 | GOAL-04 not in the 8-sprint scope; Remaining = goal − food in v1.0 |
| ACT-02 | Must | 0.5 | As ACT-01 |
| ACT-03 | Must | 1 | As ACT-01 |
| ACT-04 | Should | 1.5 | Should; as ACT-01 |
| ACT-05 | Should | 1 | Should; as ACT-01 |
| PRG-01 | Should | 2 | Should; trends need weight and activity logs |
| SHR-01 | Must | 2 | GOAL-05 not in the 8-sprint scope |
| SHR-01a | Must | 0.5 | Sharing group |
| SHR-02 | Must | 1 | Sharing group |
| SHR-03 | Must | 1 | Sharing group |
| SHR-04 | Must | 0.5 | Sharing group |
| SHR-05 | Should | 1 | Sharing group |
| SHR-06 | Must | 2 | Sharing group |
| SHR-07 | Should | 2 | Sharing group |
| SHR-08 | Must | 1 | Sharing group (no sharing, so no private days needed) |
| SHR-09 | Should | 1 | Sharing group |
| ADM-01 | Must | 4 | Admin console not needed while public data comes from the seed script |
| ADM-02 | Must | 1.5 | Public DB is read-only in v1.0, so no writes to audit; ships with FDB-17 |
| ADM-03 | Should | 1.5 | Depends on admin console |
| ADM-04 | Should | 1.5 | Depends on admin console; Should |
| PUB-01 | Should | 1 | Register and log-in pages exist; marketing landing page later |
| PWA-01 | Should | 1 | Should; installable PWA |
| PWA-02 | Should | 1.5 | Should; offline read-only |

