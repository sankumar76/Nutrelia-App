# Release Plan — Nutrelia

| Field | Value |
|-------|-------|
| Version | 0.8 (D-053 option A, Santhosh 2026-12-21: full scope kept, G8-ready moves from Fri 19 Feb to **Thu 4 Mar 2027 (measured-rate date), with the 3-day buffer to Mon 8 Mar**; S3 to S9 re-dated at 1.0 story per calendar day; checkpoints, STORY-13.03 slot and human dates re-checked; no scope change; builds on 0.7: D-049 full scope, D-011 S9) |
| Owner | product-manager |
| Date | 2026-12-21 |
| Inputs | [prd.md](prd.md) v0.12, approved UX [ux-spec.md](../03-ux/ux-spec.md), [decision-log.md](../00-governance/decision-log.md) (D-011, D-014, D-020, D-021, D-037, D-048, D-049, D-050, **D-053**), [c8-reforecast.md](../05-backlog/c8-reforecast.md), [sprint-02-plan.md](../05-backlog/sprint-02-plan.md) (midpoint re-forecast, Mon 21 Dec), RISK-001 in [risk-register.md](../00-governance/risk-register.md) |
| Target | **v1.0 is G8-ready about Thu 4 Mar 2027; with the 3-day buffer, Mon 8 Mar 2027** (D-053 option A; was Fri 19 Feb under D-049, Tue 19 Jan under D-011, Fri 15 Jan under D-004). S1 is done (Thu 3 - Tue 15 Dec); S2 ends Wed 23 Dec with 6 to 8 of its 14 items Done; S3 to S8 hold 10 stories each and S9 closes with 11.5 (S9 is the one sprint above 10, see section 3). Basis: about 71.5 stories remain after S2 at the **measured 1.0 story per calendar day** from Thu 24 Dec (Sprint 1 and Sprint 2 so far), which gives Thu 4 Mar. Nothing in this date assumes a speed-up: local locked three-engine runs stay the QA evidence and no CI-evidence change is counted |
| Method | Agile, vertical slices (D-001), hosted preview per sprint (D-002), non-blocking customer review (D-003), no human approval waits |

Story counts are rough (±30%) and come from the PRD `~St` column and the C8 re-forecast. Sprints are about 10 calendar days at the measured rate (1.0 story per day, 10 stories per sprint; the earlier planning rate of 1.25 is no longer used for dates); the dates include weekends and the Christmas and New Year period (holidays as already planned, no days removed), so they depend on the agent team working continuously. Santhosh's reviews never delay a sprint.

## 1. Rules for every sprint

1. **Vertical slice.** End-to-end clickable features (UI + API + DB) to the approved UX screens; no backend-only or infrastructure-only sprint. Setup work is folded into the slice that needs it.
2. **Preview.** A Vercel preview URL (phone and laptop) with a separate Neon test/preview database holding synthetic data only. The one-time setup (Vercel project, env vars, Neon preview branch) was Santhosh's action for the S1 review and the S1 customer review passed on 15 Dec (D-037); the architect keeps the steps. Agents never deploy or configure hosting. Agents cannot open the preview (Santhosh's fork, Vercel Authentication): QA verifies review steps on a local production build of the named commit, and Santhosh spot-checks the preview (NFR-19, NFR-20).
3. **Review package** in `docs/08-sprint-reviews/sprint-NN-review.md`: the screens to try with numbered steps, the preview URL, known issues, how to give feedback.
4. **Non-blocking review.** The next sprint starts at once. Feedback is prioritised by the product-manager and written up by the scrum-master; defects first, then changes, then new stories.
5. **Quality is unchanged.** Every story still gets four peer reviews and full QA. The plan does not reach the date by making sprints bigger: sprints stay at 10 stories or fewer (S3 to S8 hold 10 each, enabler stories included; the four D-011 stories sit in the closing S9 together with overflow).
6. **Parallel branches.** Where the "Parallel" column names stories, the developer may build them at the same time on separate branches because they touch different files; the orchestrator merges after each story gate. Sprints without a note run in order. Two developer slots at most, inside the build lock and the memory guard.

## 2. Release

| Release | Sprints | Dates | Outcome |
|---------|---------|-------|---------|
| **v1.0** | S1-S9 (~86.5 stories: 9 done at S1, about 6 more by 23 Dec, ~71.5 remaining for S3 to S9) | 3 Dec 2026 to 4 Mar 2027, G8-ready about Thu 4 Mar (buffer to Mon 8 Mar) | A usable first app: sign up, targets, Indian food data, free-text logging into a diary with summary, data export and deletion, for Santhosh and invited testers (personal, non-commercial, invite-only, D-010). Serves GOAL-01, GOAL-02, GOAL-06 and the reference-data part of GOAL-03 |
| **v1.1** | not scheduled | after 8 Mar 2027 | Deferred list in section 6 (activity, sharing, MFP import, admin, water, dashboard, extras) |
| **Later** | not planned | none | AUTH-08, WAT-07, IMP-07 |

D-004 supersedes the 17-sprint plan (G2 condition C1: the Must-level cut list to a stated sprint count was chosen). **GOAL-04 (activity and net calories) and GOAL-05 (friend sharing) are not in v1.0**; the diary shows Exercise as 0 until activity ships. **D-006..D-010 added 4.5 stories. Santhosh rejected the proposal to defer four FRs (SP-08, D-011): LOG-20 meal chooser, LOG-15 copy yesterday, LOG-UI-09 ring and animation and UI-CAP-02 joiner rules stay in v1.0.**

**D-049 (16 Dec): the date moves, the scope does not.** Sprint 1 delivered 9 of 9 stories at full quality but at 1.0 story per effective day (CR approved 15 Dec, D-037), and about 6 enabler and split stories were added since v0.6 (outbox hardening, R-1, the 16 px field text, CI sharding, and the 02.06 and 03.03 splits), so ~77.5 stories remain after S1. Tue 19 Jan needed 2.3 stories per day. Santhosh chose C8 Option B: all 59 FRs stay, nothing moves to v1.1, D-011 stands, the ladder in section 4 is held in reserve, and G8-ready moves to Fri 19 Feb 2027.

**D-053 (21 Dec): the date moves again, the scope does not.** The Sprint 2 midpoint re-forecast ([sprint-02-plan.md](../05-backlog/sprint-02-plan.md), 21 Dec) measured about 1.0 story per calendar day for Sprint 1 and Sprint 2 so far, with about 4 working days lost to pauses; NUT-98, 117, 118, 119, 120 and 153 (26 to 31 points) move from S2 to S3. At that rate about 71.5 stories from Thu 24 Dec end on Thu 4 Mar. Santhosh chose option A only: keep all 59 FRs (D-011, D-021 and D-049 (1) stand, no cut from the ladder), accept the later date, and change nothing about how QA evidence is produced. The cut ladder (section 4) stays in reserve.

## 3. Sprint plan

SCR ids are from the approved UX spec. Dates are calendar days. S1 is actual; S2 is as planned in [sprint-02-plan.md](../05-backlog/sprint-02-plan.md) and ends Wed 23 Dec. S3 to S9 are re-dated at 10 stories per sprint and the measured 1.0 story per calendar day (10 days a sprint), landing on Thu 4 Mar with 3 days of buffer to Mon 8 Mar. **Slice order is binding; slice content is indicative.** The S2 overflow nets to about 4 stories more than the v0.7 S3 to S9 load of 67.5 (71.5 - 67.5), so it enters S3 first (changes before new work) and every later slice boundary moves back by about 4 stories per sprint: each sprint below starts with the last ~4 stories of the previous slice and ends about 4 short of its own. The scrum-master decides the exact split in each sprint plan.

| Sprint | Dates | Slice (sprint goal) | Screens to try | FRs | Parallel | ~St |
|--------|-------|--------------------|----------------|-----|----------|-----|
| S1 (done) | Thu 3 - Tue 15 Dec (actual) | Sign up and sign in on the preview (project setup, CI, design-system basics, email config folded in). 9 of 9 stories, 43 points, CR approved (D-037) | SCR-02 Register (date of birth, under-18 block), SCR-04 Log in, app shell with side menu and phone bottom bar opening an empty Diary page | DS-01, AUTH-01, 02, 10, 11, PROF-04, 3 enablers (repo/CI, Prisma/Neon, email config) | | 9 |
| S2 | Wed 16 - Wed 23 Dec (outer limit Sat 26 Dec); midpoint check Mon 21 Dec | Registration with consent and health disclaimer, email verification, password reset, and login and sign-up throttles, on a preview with test data only | SCR-03 Check email, SCR-05 Forgot/Reset, consent notice at sign-up and privacy page draft, health disclaimer at sign-up; throttle and lockout messages | AUTH-03, 04, 06, PROF-03, SEC-01, enablers (CI sharding, observability and error pages, Sentry tripwires, preview outbox hardening, required-field convention R-1, 16 px field text, consent notice and privacy policy draft) | Lane A (throttles, mail, verification) \|\| lane B (forms, observability, consent) | 10 (13 items, 46 pts) |
| S3 | Thu 24 Dec - Sat 2 Jan | Finish Sprint 2 (consent and health disclaimer, email verification, password reset, per the S2 overflow) and start the Diary page; STORY-13.03 first slot on Fri 1 Jan | S2 overflow screens (SCR-03, SCR-05, consent at sign-up); SCR-09 Diary (four meal cards for today) begins | S2 overflow (NUT-98, 117, 118, 119, 120, 153, plus NUT-107/108 if not Done), then LOG-01, meal subtotals, AUTH-12, UI-CAP-01; **STORY-13.03 (0.5)** | S2 chain NUT-98 -> 117 -> 118 is serial; NUT-119 \|\| NUT-153 after NUT-97/116 | 10 |
| S4 | Sun 3 - Tue 12 Jan | Onboarding, BMI and the first targets | SCR-06 Onboarding 1-3, SCR-20 Profile with BMI | PROF-01 (BMI), PROF-05, TGT-01, 02, constants summary for the dietitian (03.04), 0.5 enabler (INDB/IFCT licence and attribution record); start of TGT-05 | Wizard \|\| target calculation library and config | 10 |
| S5 | Wed 13 - Fri 22 Jan | Targets you can edit, with the safety rule, and your own foods begin | SCR-07 Targets (grams/percent, reset, guideline), safety banner for pregnancy, breastfeeding or BMI < 18.5 with "Lose" blocked (TGT-07), SCR-14 My Foods, SCR-15 Create/edit food | TGT-05, 06, 07, FDB-01..04, start of FDB-09 | After schema: editor \|\| My Foods list | 10 |
| S6 | Sat 23 Jan - Mon 1 Feb | Finish your own foods; load INDB and IFCT and search them | SCR-15 label layout, serving units, 15% calorie warning, Security tab session sign-out, SCR-13 Find a food (live search, Source filter), alias search (Roti = Chapati) | FDB-09, 13, AUTH-05, FDB-08, 11, LOG-17; start of LOG-18 | Data load (FDB-08) \|\| editor | 10 |
| S7 | Tue 2 - Thu 11 Feb | Add to a meal and start typing a meal in one line; parser work against the 95% phrase set (D-006) | SCR-10 Add food page (quick-add + with Undo), date arrows and Today (LOG-03), SCR-10 several-items flow begins. Try `Chapathi 2, Dal 1 cup` | LOG-18, 12, LOG-UI-01, LOG-03, LOG-07 (first stories) | Parser library \|\| Add food page | 10 |
| S8 | Fri 12 - Sun 21 Feb | Parser tuned and picker; review before saving; start edit and delete | SCR-10 matched, please choose, not found; picker; Create custom food; "Add N foods" review; SCR-09 edit and delete begins | LOG-07 (tuning), 08, 09, 11, LOG-13, 10; start of LOG-04, 02 | Picker UI \|\| review list | 10 |
| S9 | Mon 22 Feb - Thu 4 Mar; buffer Fri 5 - Mon 8 Mar | Closing sprint: edit, delete, day summary, phone layout, source badges, your data and release-readiness enablers; the four FRs kept by D-011; overflow (lowest-value polish first: the L1 items); then release readiness | SCR-09 edit and delete with Undo, Clear meal, Totals / Goal / Remaining, phone layout, source badge with tooltip, SCR-20 My data (export), delete account, SCR-31 Deletion banner, attribution and privacy pages; SCR-28 Meal chooser, Copy yesterday, calorie ring and macro bars, joiner rules, SCR-11 calendar | LOG-04, 02, LOG-UI-03, 04, 07, 13, LOG-SRC-01, 04, AUTH-09, 2 enablers (restore drill and e2e/release package; attribution and privacy pages), LOG-20, LOG-15, LOG-UI-09, UI-CAP-02, CAL-01, 05, 06, LOG-UI-05, 08 (as the scrum-master decides) | AUTH-09 \|\| diary polish; LOG-20 \|\| LOG-UI-09 \|\| LOG-15/UI-CAP-02 | 11.5 |

Check: S3 to S9 = 10 x 6 + 11.5 = 71.5 stories (the scrum-master's count after S2) in 71 days from Thu 24 Dec at 1.0 per day = Thu 4 Mar; Fri 5 to Mon 8 Mar are the buffer. **S9 is 1.5 stories over the 10-story sprint size.** This is a consequence of the count (the counts are rough, +/-30%), not a plan to enlarge a sprint; if the cap is to hold, the scrum-master may split the last 1.5 stories into an S10 label inside the same dates, or the product-owner may rule otherwise. If sprints end as dated, the buffer absorbs a slip of about 4 days; any more moves G8-ready and is raised under section 4.

**STORY-13.03 (backup enabler, 0.5 story): the Tue 5 Jan merge date (D-050 (3)) still holds as a target, but it is at risk and the sprint changes from S4 to S3.** D-050 set the date, not a sprint number: H6a is Wed 6 Jan and needs the workflow merged first (architecture section 9.7). Under this re-dating S4 starts Sun 3 Jan, which would leave two days to merge, so the story moves into S3 as its first slot on Fri 1 Jan (the sequence master recommended in D-053 (5)), ahead of any S3 overflow still open, and is made Ready during S3. That is a sprint-number change only: no scope change and no human date change. Needs master's note against D-050. The scrum-master's midpoint check marks it at risk (S3 is full of overflow) and nothing in this plan removes that risk, because S3 now has the S2 chain in front of it. **Fallback if it is not on `master` by Tue 5 Jan:** master escalates a human date change at once (RISK-008); the plan proposes H6a Wed 13 Jan and H6c Tue 19 / Wed 20 Jan (retry until Fri 22 Jan), H6b unchanged. These cost no G8 date (G8 is now 4 Mar) but leave the backups off for a week longer.

G8-ready means the S9 increment is done, QA release regression is green, and the release notes and risk register are ready for `master` by Thu 4 Mar. Release notes (`release-notes-1.0.md`) are drafted from Thu 25 Feb. S9 has no slack of its own at 1.0 per day; the buffer is the only room.

## 4. Re-forecast checkpoints and next cut options

- **Checkpoints:** **Wed 23 Dec (S2 end) still applies** (D-049 (3), D-053 (2)): the scrum-master re-forecasts with the [c8-reforecast.md](../05-backlog/c8-reforecast.md) method against measured velocity (stories passing the story gate per calendar day) and states the projected end date. **Does Fri 19 Feb hold with its 3-day buffer? On the 21 Dec evidence no**: it needs at least 1.25 stories per calendar day from 24 Dec with no further pause, and then only reaches Thu 18 Feb with the buffer used up. It would hold only if the 23 Dec figures show about 1.25 sustained, which the midpoint does not support. Santhosh's decision (option A) therefore replaces 19 Feb with Thu 4 Mar / Mon 8 Mar; 19 Feb is no longer a commitment. If the 23 Dec re-forecast projects later than Thu 4 Mar at the measured rate (for example below 1.0), the new trigger below fires. From then on, re-forecast at each sprint end: **Sat 2 Jan (S3), Tue 12 Jan (S4), Fri 22 Jan (S5), Mon 1 Feb (S6), Thu 11 Feb (S7), Sun 21 Feb (S8)**. The Sat 2 Jan check also tests the STORY-13.03 slot.
- **Escalation trigger:** projected G8-ready later than **Thu 4 Mar with the buffer to Mon 8 Mar** at the measured rate, a buffer under 3 days, measured throughput below 1.0 stories per calendar day, or the remaining load growing again with no date or scope decision. `master` then re-escalates to Santhosh at once as a date-or-scope question (D-021). **Pulling the date back** (if the measured rate rises) is a Santhosh decision on the evidence of at least two consecutive sprints at the higher rate; this plan does not assume it. No silent date slip, no silent scope cut.
- **Cut ladder: held in reserve, none is taken.** Using any step is a new Santhosh decision (D-049 (1)). The former L2, cutting AUTH-09 export and deletion, stays removed by D-010. The Option C moves are not taken.

| Level | FRs | ~St saved (cumulative) | Effect |
|-------|-----|------------------------|--------|
| L1 | CAL-05 Today button, CAL-06 keyboard and bottom-sheet picker, LOG-UI-05 tabular numbers, LOG-UI-08 coloured Remaining | 2 | Plain date arrows and plain-text Remaining; about 1.6 days |
| L2 | LOG-13 review list, LOG-09 picker with remembered choice, FDB-13 shared food editor. **Weakens the primary outcome; needs Santhosh's decision** | 8 | First match is added without review; custom foods through a minimal form |

If S9 is also at risk, the four S9 FRs are the first thing to re-defer to v1.1; that reverses D-011 and needs Santhosh's decision. Keep FDB-11 (aliases) and PROF-01 (BMI, used by TGT-07). **There is no Should buffer: v1.0 is about 99% Must.** RISK-001 is for `master` to re-score against the new date (it was 20 at D-053). My judgement, not a measurement: Thu 4 Mar rests on the rate holding at 1.0 through Christmas and New Year with no more pauses; the memory pauses (RISK-023) are the visible threat, and local locked runs stay the three-engine evidence, so I have not counted any speed-up. A rate of 0.9 would give about Tue 16 Mar, past the buffer. The parser target (95%, D-006) is the biggest technical risk: it is measured on a curated INDB/IFCT/personal-food test set and real phrases outside that data will do worse; the parser work now sits in S7 and S8 and carries the extra effort (RISK-P11).

## 5. Dependencies

| Needed | By | Owner |
|--------|----|-------|
| G4 decision (start of S1) | done: Thu 3 Dec (D-014) | master |
| Vercel project, env vars, Neon preview branch (D-002) | done for the S1 review (CR approved 15 Dec, D-037) | Santhosh; architect writes steps |
| Email provider account and env vars (H3, D-020) | before S2 mail work | Santhosh, architect |
| INDB and IFCT 2017 data files (OQ-09, A-13) = H4 | Tue 22 Dec (keeps its date, gains more slack: the data load is now S6, 23 Jan - 1 Feb) | Santhosh |
| INDB/IFCT licence and attribution record (architecture issue #4, D-010) | S4 (by Tue 12 Jan), before the S6 data load | solution-architect, scrum-master |
| Consent notice and privacy policy draft (D-010) | S2 (23 Dec) if done, otherwise with the NUT-98 consent work in S3 (by Sat 2 Jan; assumption, not checked against the S2 item list) | developer, product-manager |
| One-page constants summary for the dietitian (D-008) | S4 (by Tue 12 Jan, STORY-03.04); earlier is better so the dietitian has time | product-manager, developer |
| **Dietitian validation of the target constants (D-008): pending human action and G8 condition (H5)** | before G8-ready Thu 4 Mar (target moves from Fri 12 Feb to Fri 26 Feb so S9 does not wait; may move with the dietitian, stays before G8-ready) | Santhosh arranges; dietitian signs off |
| Backup setup (H6a): role, variables, key pair, asked with the S2 review (23 Dec), at the latest Thu 31 Dec | Wed 6 Jan (keeps its date; needs STORY-13.03 on `master` by Tue 5 Jan, at risk; fallback in section 3). The ask moves earlier: with the S2 review (23 Dec), at the latest Thu 31 Dec, because the S3 review is now Sat 2 Jan | Santhosh; architect writes steps |
| Sentry, uptime monitor, alert test (H6b); bypass only after C46 | Wed 13 Jan (keeps its date) | Santhosh |
| Restore drill (H6c) | Tue 12 / Wed 13 Jan, retry until Fri 15 Jan (keeps its date; falls with H6a if STORY-13.03 misses 5 Jan) | Santhosh |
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
| ACT-01 | Must | 3 | GOAL-04 not in the v1.0 scope; Remaining = goal − food in v1.0 |
| ACT-02 | Must | 0.5 | As ACT-01 |
| ACT-03 | Must | 1 | As ACT-01 |
| ACT-04 | Should | 1.5 | Should; as ACT-01 |
| ACT-05 | Should | 1 | Should; as ACT-01 |
| PRG-01 | Should | 2 | Should; trends need weight and activity logs |
| SHR-01 | Must | 2 | GOAL-05 not in the v1.0 scope |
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


## 7. Change log

| Version | Date | Change | Reason | Decision |
|---------|------|--------|--------|----------|
| 0.8 | 2026-12-21 | G8-ready moves from Fri 19 Feb to about Thu 4 Mar 2027 (buffer to Mon 8 Mar); S3 to S9 re-dated at 1.0 story per calendar day (S3 24 Dec - 2 Jan ... S9 22 Feb - 4 Mar); S2 overflow (NUT-98, 117, 118, 119, 120, 153) enters S3, slices shift about 4 stories per sprint, S9 holds 11.5; STORY-13.03 moved from S4 to S3 (Tue 5 Jan target kept, at risk, fallback H6a 13 Jan); checkpoints (23 Dec kept, per-sprint re-forecasts, new trigger); dependency dates (H5 target 26 Feb, H6a ask earlier, licence and constants summary dates); no scope change, ladder in reserve | Sprint 2 midpoint re-forecast showed about 1.0 per day; Santhosh chose option A only (full scope, later date, no CI-evidence change) | D-053 option A (decision entry by master) |
| 0.7 | 2026-12-16 | G8-ready Tue 19 Jan to Fri 19 Feb 2027; S2 to S9 re-dated; STORY-13.03 S6 to S4 | C8 re-forecast | D-049, D-050 |
