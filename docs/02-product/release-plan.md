# Release Plan — Nutrelia

| Field | Value |
|-------|-------|
| Version | 0.6 (G2 condition C10: S2 slice and screens corrected, date navigation sits in S5 and the calendar in S8; no scope or date change; builds on 0.5: D-011, short S9, G8-ready Tue 19 Jan 2027) |
| Owner | product-manager |
| Date | 2026-12-03 |
| Inputs | [prd.md](prd.md) v0.6 (FR to sprint in section 4, NFR-19/20), approved UX [ux-spec.md](../03-ux/ux-spec.md), [gate-log.md](../00-governance/gate-log.md) (G2 conditions C1, C2, C7), decisions D-004..D-011 |
| Target | **v1.0 is G8-ready by Tue 19 Jan 2027** (D-011; was 15 Jan under D-004) in 8 sprints of up to 10 stories plus a short S9 of 3 stories, starting after G4 (about Tue 8 Dec 2026) |
| Method | Agile, vertical slices (D-001), hosted preview per sprint (D-002), non-blocking customer review (D-003), no human approval waits |

Story counts are rough (±30%) and come from the PRD `~St` column. Sprints are about 5 calendar days; the dates include weekends and the Christmas and New Year period, so they depend on the agent team working continuously. Santhosh's reviews never delay a sprint.

## 1. Rules for every sprint

1. **Vertical slice.** End-to-end clickable features (UI + API + DB) to the approved UX screens; no backend-only or infrastructure-only sprint. Setup work is folded into the slice that needs it.
2. **Preview.** A Vercel preview URL (phone and laptop) with a separate Neon test/preview database holding synthetic data only. Santhosh does the one-time setup (Vercel project, env vars, Neon preview branch) **before Sprint 1's review on 12 Dec**; the architect writes the steps. Agents never deploy or configure hosting. Agents cannot open the preview (Santhosh's fork, Vercel Authentication): QA verifies review steps on a local production build of the named commit, and Santhosh spot-checks the preview (NFR-19, NFR-20).
3. **Review package** in `docs/08-sprint-reviews/sprint-NN-review.md`: the screens to try with numbered steps, the preview URL, known issues, how to give feedback.
4. **Non-blocking review.** The next sprint starts at once. Feedback is prioritised by the product-manager and written up by the scrum-master; defects first, then changes, then new stories.
5. **Quality is unchanged.** Every story still gets four peer reviews and full QA. The plan does not get to 8 sprints by making sprints bigger: sprints stay at 10 stories or fewer (S1 to S8 hold 9 to 10 each, enabler stories included; the extra 3 stories from D-011 sit in a short S9 instead of enlarging earlier sprints).
6. **Parallel branches.** Where the "Parallel" column names stories, the developer may build them at the same time on separate branches because they touch different files; the orchestrator merges after each story gate. Sprints without a note run in order.

## 2. Release

| Release | Sprints | Dates | Outcome |
|---------|---------|-------|---------|
| **v1.0** | S1-S9 (~80.5 stories) | 8 Dec 2026 to 19 Jan 2027, G8-ready on Tue 19 Jan | A usable first app: sign up, targets, Indian food data, free-text logging into a diary with summary, data export and deletion, for Santhosh and invited testers (personal, non-commercial, invite-only, D-010). Serves GOAL-01, GOAL-02, GOAL-06 and the reference-data part of GOAL-03 |
| **v1.1** | not scheduled | after 19 Jan 2027 | Deferred list in section 6 (activity, sharing, MFP import, admin, water, dashboard, extras) |
| **Later** | not planned | none | AUTH-08, WAT-07, IMP-07 |

D-004 supersedes the 17-sprint plan (G2 condition C1: the Must-level cut list to a stated sprint count was chosen). **GOAL-04 (activity and net calories) and GOAL-05 (friend sharing) are not in v1.0**; the diary shows Exercise as 0 until activity ships. **D-006..D-010 added 4.5 stories. Santhosh rejected the proposal to defer four FRs (SP-08, D-011): LOG-20 meal chooser, LOG-15 copy yesterday, LOG-UI-09 ring and animation and UI-CAP-02 joiner rules stay in v1.0.** Sprints S1 to S8 are not made bigger; a short S9 carries them and G8-ready moves about 3 to 4 days, to Tue 19 Jan.

## 3. Sprint plan

SCR ids are from the approved UX spec. Dates are calendar days.

| Sprint | Dates | Slice (sprint goal) | Screens to try | FRs | Parallel | ~St |
|--------|-------|--------------------|----------------|-----|----------|-----|
| S1 | Tue 8 - Sat 12 Dec | Sign up and sign in on the preview (project setup, CI, design-system basics, email config folded in) | SCR-02 Register (date of birth, under-18 block), SCR-04 Log in, app shell with side menu and phone bottom bar opening an empty Diary page | DS-01, AUTH-01, 02, 10, 11, PROF-04, 3 enablers (repo/CI, Prisma/Neon, email config) | After setup: DS-01 shell \|\| AUTH-01/02 | 9.5 |
| S2 | Sun 13 - Thu 17 Dec | Verified accounts, password reset, consent notice, and the Diary page with four meals. **Re-forecast checkpoint at sprint end** | SCR-03 Check email, SCR-05 Forgot/Reset, SCR-20 Security tab, SCR-09 Diary (four empty meal cards for today), consent notice at sign-up and privacy page draft | AUTH-03, 04, 06, 12, PROF-03, 01, UI-CAP-01, 03, LOG-01, 3 enablers (observability; consent notice and privacy policy draft; one-page constants summary for the dietitian, D-008) | Auth stories \|\| LOG-01/UI-CAP | 10 |
| S3 | Fri 18 - Tue 22 Dec | Onboarding and targets you can edit, with the safety rule | SCR-06 Onboarding 1-3, SCR-07 Targets (grams/percent, reset, guideline), safety banner for pregnancy, breastfeeding or BMI < 18.5 with "Lose" blocked (TGT-07), SCR-20 Profile with BMI | PROF-05, TGT-01, 02, 05, 06, 07, 0.5 enabler (INDB/IFCT licence and attribution record) | Wizard \|\| target calculation library and config | 10 |
| S4 | Wed 23 - Sun 27 Dec | Create and manage your own foods | SCR-14 My Foods, SCR-15 Create/edit food (label layout, serving units, 15% calorie warning), Security tab session sign-out | FDB-01..04, 09, 13, AUTH-05 | After schema: editor \|\| My Foods list | 10 |
| S5 | Mon 28 Dec - Fri 1 Jan | Search INDB, IFCT and your foods, add to a meal | SCR-10 Add food page (live search, Source filter, quick-add + with Undo), SCR-13 Find a food, SCR-09 meal tables showing added foods with date arrows and Today (LOG-03) and alias search (Roti = Chapati). The meal chooser (SCR-28) comes in S9 | FDB-08, 11, LOG-17, 18, 12, LOG-UI-01, LOG-03 | Data load (FDB-08) \|\| Add food page | 10 |
| S6 | Sat 2 - Wed 6 Jan | Type a meal in one line; parser tuned against the 95% phrase set (D-006) | SCR-10 several-items flow (matched, please choose, not found), picker, Create custom food. Try `Chapathi 2, Dal 1 cup` | LOG-07 (4 stories incl. tuning), 08, 09, 11 | Parser library \|\| picker UI | 9.5 |
| S7 | Thu 7 - Mon 11 Jan | Review before saving, edit, and the day summary | "Add N foods" review, SCR-09 edit and delete with Undo, Clear meal, subtotals, Totals / Goal / Remaining table | LOG-13, 10, 04, 02, LOG-UI-03, 04, 05, 07, 08 | Tables \|\| review list | 9.5 |
| S8 | Tue 12 - Fri 15 Jan | Phone layout, source badges, your data, calendar; release readiness | SCR-09 on phone, source badge with tooltip, SCR-11 calendar, SCR-20 My data (export), delete account, SCR-31 Deletion banner, attribution and privacy pages. Copy yesterday, the calorie ring and the meal chooser come in S9 | LOG-UI-13, LOG-SRC-01, 04, AUTH-09, CAL-01, 05, 06, 2 enablers (restore drill and e2e/release package; attribution and privacy pages) | AUTH-09 \|\| diary polish | 9 |
| S9 | Sat 16 - Tue 19 Jan | Short closing sprint: the four FRs kept by D-011, then release readiness | SCR-28 Meal chooser for Add food, Copy yesterday per meal, calorie ring and macro bars (reduced motion honoured), joiner and apostrophe rules in food names (`Haldiram's`, `Rava-Upma`) | LOG-20, LOG-15, LOG-UI-09, UI-CAP-02 | LOG-20 || LOG-UI-09 || LOG-15/UI-CAP-02 | 3 |

S9 is deliberately light (3 stories in 4 days): it also takes overflow from S1-S8 and the final regression, release notes and risk register. G8-ready means the S9 increment is done, QA release regression is green, and the release notes and risk register are ready for `master` on Tue 19 Jan.

## 4. Re-forecast checkpoint and next cut options

- **After Sprint 2 (Thu 17 Dec):** the scrum-master re-forecasts against actual velocity (stories passing the story gate per sprint) and states the projected end date.
- **If 19 Jan is at risk:** raise it as a blocker-level item to `master` and Santhosh at once, with the cut options below. No silent date slip, no silent scope cut: any cut or date change is a recorded decision.
- **Pre-listed next cut ladder (use in order; the former L2, cutting AUTH-09 export and deletion, is removed by D-010):**

| Level | FRs | ~St saved (cumulative) | Effect |
|-------|-----|------------------------|--------|
| L1 | CAL-05 Today button, CAL-06 keyboard and bottom-sheet picker, LOG-UI-05 tabular numbers, LOG-UI-08 coloured Remaining | 2 | Plain date arrows and plain-text Remaining |
| L2 | LOG-13 review list, LOG-09 picker with remembered choice, FDB-13 shared food editor. **Weakens the primary outcome; needs Santhosh's decision** | 8 | First match is added without review; custom foods through a minimal form |

If S9 is also at risk, the four S9 FRs are the first thing to re-defer to v1.1; that reverses D-011 and needs Santhosh's decision. Keep FDB-11 (aliases) and PROF-01 (BMI, used by TGT-07). **There is no Should buffer: v1.0 is about 99% Must.** I judge on-time delivery of 19 Jan as about even odds: S9 gives some slack, S1-S8 give none. The parser target (95%, D-006) is the biggest technical risk: it is measured on a curated INDB/IFCT/personal-food test set and real phrases outside that data will do worse; S6 carries the extra effort (RISK-P11).

## 5. Dependencies

| Needed | By | Owner |
|--------|----|-------|
| G4 decision (start of S1) | about Tue 8 Dec | master |
| Vercel project, env vars, Neon preview branch (D-002) | Sat 12 Dec (S1 review) | Santhosh; architect writes steps |
| Email provider account and env vars | S1 | Santhosh, architect |
| INDB and IFCT 2017 data files (OQ-09, A-13) | Tue 22 Dec (before S4/S5) | Santhosh |
| INDB/IFCT licence and attribution record (architecture issue #4, D-010) | S3 (22 Dec), before the S5 data load | solution-architect, scrum-master |
| Consent notice and privacy policy draft (D-010) | S2 (17 Dec) | developer, product-manager |
| One-page constants summary for the dietitian (D-008) | S2 (17 Dec) | product-manager, developer |
| **Dietitian validation of the target constants (D-008): pending human action and G8 condition** | before 19 Jan (target Fri 15 Jan so S9 does not wait) | Santhosh arranges; dietitian signs off |
| Legal review of consent notice, privacy policy, sharing default, deletion grace | before any public launch (G8 note, not a v1.0 blocker) | Santhosh |

## 6. v1.1 — deferred (and Later)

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

