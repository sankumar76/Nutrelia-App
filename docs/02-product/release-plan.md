# Release Plan — Nutrelia

| Field | Value |
|-------|-------|
| Version | 1.0 (D-068 (2)(a), master, 2026-12-22, C106: G8-ready re-dated to about Thu 25 Mar 2027, Sun 28 Mar at the latest, at the raw measured rate of 0.8 stories per calendar day on 73.25 stories; Santhosh chose option B (D-066 (3)); sprint dates re-set S3 to S10 (S10 is now a real sprint, no longer a label inside the buffer); the buffer Fri 26 to Sun 28 Mar holds no story; the human dates set by the PM rules of D-068 (3); scope unchanged (59 FRs, ladder in reserve); builds on 0.9: D-066 (7), S3 to S9 re-slotted on the product-owner sizing, NUT-220 in S4; 0.8: D-053 option A, D-011 S9) |
| Owner | product-manager |
| Date | 2026-12-22 |
| Inputs | [prd.md](prd.md) v0.14, approved UX [ux-spec.md](../03-ux/ux-spec.md), [decision-log.md](../00-governance/decision-log.md) (D-011, D-014, D-020, D-021, D-037, D-048, D-049, D-050, D-053, D-055, D-066, D-067, **D-068**), [sprint-02-reforecast.md](../05-backlog/sprint-02-reforecast.md) (22 Dec), [consistency-report.md](../05-backlog/consistency-report.md) section 8.18 (product-owner sizing), [c8-reforecast.md](../05-backlog/c8-reforecast.md), [sprint-02-plan.md](../05-backlog/sprint-02-plan.md), RISK-001 in [risk-register.md](../00-governance/risk-register.md), architecture v1.0.30 section 9.3 (H6b and the target set) |
| Target | **v1.0 is G8-ready about Thu 25 Mar 2027, Sun 28 Mar at the latest** (Santhosh's option B, D-066 (3), recorded in D-068 (1)). It replaces "about Thu 4 Mar, Mon 8 Mar at the latest". **Projection: Thu 25 Mar on 73.25 stories; Wed 24 Mar if NUT-98 closes on 23 Dec (72.25 stories). The target stays Thu 25 Mar either way.** S1 is done; S2 ends Wed 23 Dec with 7 of 14 stories Done (8 if NUT-98 closes); 73.25 stories remain for S3 to S10 (S3 to S9 hold 10 each; the last 3.25 are S10, a real short sprint, Mon 22 to Thu 25 Mar). The buffer, Fri 26 to Sun 28 Mar, holds no planned story. **Margin, stated plainly:** 0.8 is near the top of the measured 0.76 to 0.81. The 3-day buffer holds the date down to about 0.78 per day (Sat 27 Mar); at 0.76 the date is about Tue 30 Mar, 2 days past the buffer. The date assumes no speed-up and no fall in the pause share. Basis: the **raw measured rate of 0.8 stories per calendar day** from Thu 24 Dec (10 stories = 12.5 calendar days). The earlier planning rate of 1.0 (v0.8, v0.9) is retired as the basis. D1 (more memory) and D2 (CI Firefox and WebKit evidence) are not taken (D-068 (5)); local locked three-engine runs stay the QA evidence |
| Method | Agile, vertical slices (D-001), hosted preview per sprint (D-002), non-blocking customer review (D-003), no human approval waits |

Story counts are rough (±30%) and come from the PRD `~St` column, the C8 re-forecast and the product-owner's sizing of the new stories (about 4 points per story, `consistency-report.md` 8.18.1). **Rate (D-068 (2)(a); C104 history kept).** Sprints are 10 stories at **0.8 stories per raw calendar day, about 12.5 calendar days**, which is the measured rate (0.76 to 0.81 per calendar day: 16 to 17 stories in 21 days, 3 to 23 Dec; Sprint 1 0.69, Sprint 2 0.88, or 1.0 if NUT-98 closes). It already carries the pauses: about 8 of those 21 days (about 3 in 8; the scrum-master's figure from sprint dates, not a measured series) were lost, and the date assumes that share does not fall. C104 history: v0.8 (D-053, D-055) called 1.0 per calendar day "measured"; that was wrong, because 1.0 was Sprint 1's rate per effective day, and v0.9 relabelled it a planning rate (about 1.2 per working day). With Santhosh's option B the raw rate replaces the planning rate of 1.0 as the basis. The earlier planning rate of 1.25 is not used. The dates include weekends and the Christmas and New Year period (no days removed), so they depend on the agent team working continuously. Santhosh's reviews never delay a sprint.

## 1. Rules for every sprint

1. **Vertical slice.** End-to-end clickable features (UI + API + DB) to the approved UX screens; no backend-only or infrastructure-only sprint. Setup work is folded into the slice that needs it.
2. **Preview.** A Vercel preview URL (phone and laptop) with a separate Neon test/preview database holding synthetic data only. The one-time setup (Vercel project, env vars, Neon preview branch) was Santhosh's action for the S1 review and the S1 customer review passed on 15 Dec (D-037); the architect keeps the steps. Agents never deploy or configure hosting. Agents cannot open the preview (Santhosh's fork, Vercel Authentication): QA verifies review steps on a local production build of the named commit, and Santhosh spot-checks the preview (NFR-19, NFR-20).
3. **Review package** in `docs/08-sprint-reviews/sprint-NN-review.md`: the screens to try with numbered steps, the preview URL, known issues, how to give feedback.
4. **Non-blocking review.** The next sprint starts at once. Feedback is prioritised by the product-manager and written up by the scrum-master; defects first, then changes, then new stories.
5. **Quality is unchanged.** Every story still gets four peer reviews and full QA. The plan does not reach the date by making sprints bigger: sprints stay at 10 stories or fewer (S3 to S9 hold 10 each, enabler stories included; the four D-011 stories sit in S9 and S10). The 3.25 stories above that cap are S10, a real short sprint that ends Thu 25 Mar, not a label inside the buffer (section 3).
6. **Parallel branches.** Where the "Parallel" column names stories, the developer may build them at the same time on separate branches because they touch different files; the orchestrator merges after each story gate. Sprints without a note run in order. Two developer slots at most, inside the build lock and the memory guard.

## 2. Release

| Release | Sprints | Dates | Outcome |
|---------|---------|-------|---------|
| **v1.0** | S1-S10 (~89.25 stories: 9 done at S1, 7 more by 23 Dec (8 if NUT-98 closes), 73.25 remaining for S3 to S10; 72.25 if NUT-98 closes) | 3 Dec 2026 to 25 Mar 2027 target, G8-ready about Thu 25 Mar, Sun 28 Mar at the latest; projection Thu 25 Mar (Wed 24 Mar if NUT-98 closes); buffer Fri 26 to Sun 28 Mar holds no story | A usable first app: sign up, targets, Indian food data, free-text logging into a diary with summary, data export and deletion, for Santhosh and invited testers (personal, non-commercial, invite-only, D-010). Serves GOAL-01, GOAL-02, GOAL-06 and the reference-data part of GOAL-03 |
| **v1.1** | not scheduled | after Sun 28 Mar 2027 (was after 8 Mar) | Deferred list in section 6 (activity, sharing, MFP import, admin, water, dashboard, extras) |
| **Later** | not planned | none | AUTH-08, WAT-07, IMP-07 |

D-004 supersedes the 17-sprint plan (G2 condition C1: the Must-level cut list to a stated sprint count was chosen). **GOAL-04 (activity and net calories) and GOAL-05 (friend sharing) are not in v1.0**; the diary shows Exercise as 0 until activity ships. **D-006..D-010 added 4.5 stories. Santhosh rejected the proposal to defer four FRs (SP-08, D-011): LOG-20 meal chooser, LOG-15 copy yesterday, LOG-UI-09 ring and animation and UI-CAP-02 joiner rules stay in v1.0.**

**D-049 (16 Dec): the date moves, the scope does not.** Sprint 1 delivered 9 of 9 stories at full quality but at 1.0 story per effective day (CR approved 15 Dec, D-037), and about 6 enabler and split stories were added since v0.6 (outbox hardening, R-1, the 16 px field text, CI sharding, and the 02.06 and 03.03 splits), so ~77.5 stories remain after S1. Tue 19 Jan needed 2.3 stories per day. Santhosh chose C8 Option B: all 59 FRs stay, nothing moves to v1.1, D-011 stands, the ladder in section 4 is held in reserve, and G8-ready moves to Fri 19 Feb 2027.

**D-053 (21 Dec): the date moves again, the scope does not.** The Sprint 2 midpoint re-forecast ([sprint-02-plan.md](../05-backlog/sprint-02-plan.md), 21 Dec) measured about 1.0 story per calendar day for Sprint 1 and Sprint 2 so far, with about 4 working days lost to pauses; NUT-98, 117, 118, 119, 120 and 153 (26 to 31 points) move from S2 to S3. At that rate about 71.5 stories from Thu 24 Dec end on Thu 4 Mar. Santhosh chose option A only: keep all 59 FRs (D-011, D-021 and D-049 (1) stand, no cut from the ladder), accept the later date, and change nothing about how QA evidence is produced. The cut ladder (section 4) stays in reserve.

**D-066 (22 Dec): the Sprint 2 end re-forecast re-slots the plan; the date question is Santhosh's (v0.9 history, answered by D-068 below).** The scrum-master's re-forecast ([sprint-02-reforecast.md](../05-backlog/sprint-02-reforecast.md)) found the D-055 (4) trigger met: the projection ran past Thu 4 Mar, the buffer was under 3 days and the raw rate was under 1.0 per calendar day. Master put the date-or-scope question to Santhosh again (D-066 (3), options A to D). Version 0.9 re-slotted S3 to S9 for the new load and the S2 overflow, stated the S9 overload, placed NUT-220 and relabelled the rate, and set no new date.
**D-068 (22 Dec): Santhosh chose option B; the date moves, the scope does not.** G8-ready is about **Thu 25 Mar 2027, Sun 28 Mar at the latest**, at the raw measured rate of 0.8 per calendar day on 73.25 stories (master's script gives Thu 25 Mar; Wed 24 Mar on 72.25). All 59 FRs stay; D-011, D-021, D-049 (1) and D-055 (2) stand; the ladder (section 4) stays in reserve; AUTH-09 cannot be cut (D-010). D1 and D2 are not taken (D-068 (5)). This version (1.0) sets the sprint dates and the human dates the PM rules of D-068 (3) leave to the product-manager, and closes C106.

## 3. Sprint plan

SCR ids are from the approved UX spec. Dates are calendar days. S1 is actual; S2 is as planned in [sprint-02-plan.md](../05-backlog/sprint-02-plan.md) and ends Wed 23 Dec. **S3 to S10 are re-dated at 0.8 stories per calendar day (10 stories = 12.5 days; the dates start from master's indicative calendar in D-068 (2)(a) and the dates here are the authority)** and keep the v0.9 slice content: **73.25 stories (72.25 if NUT-98 closes on 23 Dec)** = the 71.5 of v0.8, less 1 because NUT-107 and 108 landed, plus 2.75 of new load: NUT-219 (5 pts, 1.25), NUT-220 (3 pts, 0.75), NUT-225 (the AC6-06 fix, about 0.5) and NUT-224 (DEF-043, about 0.25), on the product-owner's sizing (`consistency-report.md` 8.18.1). **Order inside a sprint: changes and defects first, then the S2 overflow, then new load, then the slice.** NUT-98 is not carried: it stays a Sprint 2 story (8.18.3) and counts here as one story only until it is Done. **Slice order is binding; slice content is indicative**; the scrum-master with the product-owner sets the exact split in each sprint plan and decides the S10 split (C107, D-068 (2)(b)). Master recommends 10 stories a sprint for S3 to S9 and the last 3.25 (2.25 if NUT-98 closes) as a real S10, which is what this plan shows. **No story is planned in the buffer.**

| Sprint | Dates | Slice (sprint goal) | Screens to try | FRs | Parallel | ~St |
|--------|-------|--------------------|----------------|-----|----------|-----|
| S1 (done) | Thu 3 - Tue 15 Dec (actual) | Sign up and sign in on the preview (project setup, CI, design-system basics, email config folded in). 9 of 9 stories, 43 points, CR approved (D-037) | SCR-02 Register (date of birth, under-18 block), SCR-04 Log in, app shell with side menu and phone bottom bar opening an empty Diary page | DS-01, AUTH-01, 02, 10, 11, PROF-04, 3 enablers (repo/CI, Prisma/Neon, email config) | | 9 |
| S2 | Wed 16 - Wed 23 Dec (outer limit Sat 26 Dec); midpoint check Mon 21 Dec | Registration with consent and health disclaimer, email verification, password reset, and login and sign-up throttles, on a preview with test data only | SCR-03 Check email, SCR-05 Forgot/Reset, consent notice at sign-up and privacy page draft, health disclaimer at sign-up; throttle and lockout messages | AUTH-03, 04, 06, PROF-03, SEC-01, enablers (CI sharding, observability and error pages, Sentry tripwires, preview outbox hardening, required-field convention R-1, 16 px field text, consent notice and privacy policy draft) | Lane A (throttles, mail, verification) \|\| lane B (forms, observability, consent) | 10 (13 items, 46 pts) |
| S3 | **Thu 24 Dec - Tue 5 Jan** (13 days) | Make the build green and finish Sprint 2 (the AC6-06 test fix, consent and health disclaimer, email verification, password reset, login lockout redesign) and open the Diary page if there is room; **STORY-13.03 first slot Fri 1 Jan, on `master` by Tue 5 Jan** (D-066 (6), D-068 (3)(e)) | S2 overflow screens (SCR-03, SCR-05, consent at sign-up); SCR-09 Diary (four meal cards for today) begins only with the room left (up to 1.25 stories, plus the 0.75 unallocated room if the fixed items finish early) | NUT-225 (AC6-06 fix, first), NUT-98 close, NUT-224 (DEF-043, if not done before the S2 package), **NUT-116 second merge, NUT-153 and the C46 gate (all on `master` and synced before Wed 13 Jan, H6b)**, NUT-117, **STORY-13.03 (0.5, Fri 1 Jan to Tue 5 Jan)**, NUT-119, NUT-219 (STORY-02.13 login lockout redesign), NUT-118, NUT-120, NUT-171, NUT-215, then the start of LOG-01 (the Diary) | S2 chain NUT-98 -> 117 -> 118 is serial; NUT-119 \|\| NUT-153 after NUT-97/116; NUT-116 second merge and every other merge wait for a green `master` (D-023, D-065) | 10 (8.75 fixed + 0.75 unallocated room + 1.25 Diary, per [sprint-03-plan.md](../05-backlog/sprint-03-plan.md) and consistency-report 8.19.7; the Diary start is a partial story and never an eleventh story) |
| S4 | **Wed 6 - Sun 17 Jan** (12 days) | Onboarding, BMI and the first targets, plus the log fields (NUT-220) | SCR-06 Onboarding 1-3, SCR-20 Profile with BMI | PROF-01 (BMI), PROF-05, TGT-01, 02, **constants summary for the dietitian (03.04, done by Sun 17 Jan, earlier is better)**, 0.5 enabler (**INDB/IFCT licence and attribution record, done by Sun 17 Jan**, needs H4); start of TGT-05; **NUT-220 STORY-01.08c** (log fields `route`, `durationMs` and an opaque user ID; 3 pts; placed by D-066 (7)(c); the architect confirmed H6b does not need these fields, so it may sit anywhere in S4 to S8, D-068 (6)(c)) | Wizard \|\| target calculation library and config | 10 (9.25 slice + 0.75 NUT-220) |
| S5 | **Mon 18 - Sat 30 Jan** (13 days) | Targets you can edit, with the safety rule, and your own foods begin | SCR-07 Targets (grams/percent, reset, guideline), safety banner for pregnancy, breastfeeding or BMI < 18.5 with "Lose" blocked (TGT-07), SCR-14 My Foods, SCR-15 Create/edit food | TGT-05, 06, 07, FDB-01..04, start of FDB-09 | After schema: editor \|\| My Foods list | 10 |
| S6 | **Sun 31 Jan - Thu 11 Feb** (12 days; the data-load sprint, the licence record is done before it starts) | Finish your own foods; load INDB and IFCT and search them | SCR-15 label layout, serving units, 15% calorie warning, Security tab session sign-out, SCR-13 Find a food (live search, Source filter), alias search (Roti = Chapati) | FDB-09, 13, AUTH-05, FDB-08, 11, LOG-17; start of LOG-18 | Data load (FDB-08) \|\| editor | 10 |
| S7 | **Fri 12 - Wed 24 Feb** (13 days; C95 at the end) | Add to a meal and start typing a meal in one line; parser work against the 95% phrase set (D-006) | SCR-10 Add food page (quick-add + with Undo), date arrows and Today (LOG-03), SCR-10 several-items flow begins. Try `Chapathi 2, Dal 1 cup` | LOG-18, 12, LOG-UI-01, LOG-03, LOG-07 (first stories) | Parser library \|\| Add food page | 10 |
| S8 | **Thu 25 Feb - Mon 8 Mar** (12 days; H5 target Fri 26 Feb) | Parser tuned and picker; review before saving; start edit and delete | SCR-10 matched, please choose, not found; picker; Create custom food; "Add N foods" review; SCR-09 edit and delete begins | LOG-07 (tuning), 08, 09, 11, LOG-13, 10; start of LOG-04, 02 | Picker UI \|\| review list | 10 |
| S9 | **Tue 9 - Sun 21 Mar** (13 days; release notes draft from Thu 18 Mar) | Closing sprint, first 10 stories: edit, delete, day summary, phone layout, source badges, your data and release-readiness enablers; the four FRs kept by D-011; release readiness (QA regression, release notes) alongside the build; the last 3.25 stories of this content are S10 | SCR-09 edit and delete with Undo, Clear meal, Totals / Goal / Remaining, phone layout, source badge with tooltip, SCR-20 My data (export), delete account, SCR-31 Deletion banner, attribution and privacy pages; SCR-28 Meal chooser, Copy yesterday, calorie ring and macro bars, joiner rules, SCR-11 calendar | LOG-04, 02, LOG-UI-03, 04, 07, 13, LOG-SRC-01, 04, AUTH-09, 2 enablers (restore drill and e2e/release package; attribution and privacy pages), LOG-20, LOG-15, LOG-UI-09, UI-CAP-02, CAL-01, 05, 06, LOG-UI-05, 08 (the scrum-master and product-owner decide which stories form S10; the L1 items CAL-05, 06, LOG-UI-05 and 08 go last) | AUTH-09 \|\| diary polish; LOG-20 \|\| LOG-UI-09 \|\| LOG-15/UI-CAP-02 | 10 |
| S10 | **Mon 22 - Thu 25 Mar** (4 days; G8-ready Thu 25 Mar) | The last slice of the S9 content, lowest value first, with the release-readiness finish (QA release regression green, release notes and risk register ready for `master`) | The screens of the stories named | The last 3.25 stories of the closing content (2.25 if NUT-98 closes on 23 Dec), named by the scrum-master and product-owner; the L1 items last | | 3.25 (2.25) |
| Buffer | Fri 26 - Sun 28 Mar | **No story is planned here.** Room for a slip of up to 3 days; Sun 28 Mar is the latest G8-ready | | | | 0 |

Check: S3 to S9 hold 10 x 7 = 70 stories and S10 holds the other 3.25 (2.25 of 72.25 if NUT-98 closes). At **0.8 stories per calendar day** from Thu 24 Dec, 73.25 stories end **Thu 25 Mar** and 72.25 end **Wed 24 Mar** (master's script, D-068 (1)). Each 10-story sprint is 12.5 days, so the calendar above rounds to 12 or 13 days a sprint; S10 is 3.25 stories in about 4 days. The buffer, Fri 26 to Sun 28 Mar, is kept clear and holds a slip down to about 0.78 per day (Sat 27 Mar). Sensitivity, for information only and not a plan (D-068 (1)): at 0.76 the date is about Tue 30 Mar, 2 days past the buffer; a faster rate would only widen the buffer, and neither changes the target. Any slip beyond the buffer is raised under section 4.

**S10 is a real sprint (C107; D-068 (2)(b), supersedes the v0.9 "proposed label").** On the 73.25 basis S9 content would be 13.25 stories, **3.25 over the 10-story cap** (2.25 over if NUT-98 closes). S9 holds 10 stories and ends Sun 21 Mar; the last 3.25 (2.25) form S10, Mon 22 to Thu 25 Mar, lowest value first, with the L1 items (CAL-05, CAL-06, LOG-UI-05, LOG-UI-08) last. That is an order, not a cut: all of them stay in v1.0 and the ladder is not used. The split stays with the scrum-master and product-owner (D-055 (6)(e)); if they choose shorter, more numerous sprints (D-068 (2)(b)(ii)) they must end on the same date, hold at most 10 stories a sprint and keep the anchors below. The corrected figure is 3.25 over the cap (D-068 (6)(a)); the "about 2.75" of D-066 (7)(b) was the scrum-master's figure at 72.75 stories.



**NUT-220 placement (D-066 (7)(c), confirmed by D-068 (6)(c)).** Placed in **S4** (Wed 6 to Sun 17 Jan), 0.75 story, beside the first signed-in write route (onboarding, PROF-05: the first request that carries a user ID). It is not in S3, which is full of overflow, and not in S9, which is full. It stays in v1.0 (a re-order inside v1.0, not a cut), and its C103 DoR item and QLT-R2-02 (tuple completeness before the three fields are added) stay with it. **Confirmed:** the solution-architect has confirmed in architecture v1.0.30 section 9.3 that H6b does not need NUT-220's fields, so NUT-220 may go anywhere in S4 to S8. If a later H6b step comes to depend on them, NUT-220 must be on `master` before Wed 13 Jan and the product-manager is told. **Still open:** the producer for AC-3 is a signed-in route in S4 (open question on the issue, owner solution-architect, needed before the S4 plan, by Tue 5 Jan); if the architect names the NUT-153 error boundary only, AC-3 is reworded and the story may drop to 2 points (0.5 story), saving 0.25.

**STORY-13.03 (backup enabler, 0.5 story): runs Fri 1 Jan to Tue 5 Jan and is on `master` by Tue 5 Jan (D-050 (3), D-066 (6), D-068 (3)(e): kept).** It is the first developer slot on Fri 1 Jan, ahead of any S3 overflow still open (unless `master` is red that day: the fix that turns it green goes first), and is made Ready during S3. H6a is Wed 6 Jan and needs the workflow merged first (architecture section 9.7); Tue 5 Jan is also the S3 end. Re-check Sat 2 Jan (Ready) and Tue 5 Jan (merged). The v0.9 risk note stands: S3 is full of overflow and nothing in this plan removes that risk. **Fallback if it is not on `master` by Tue 5 Jan:** master puts the human date change to Santhosh as a proposal (RISK-008): H6a Wed 13 Jan and H6c Tue 19 or Wed 20 Jan (retry until Fri 22 Jan), H6b unchanged. These cost backup time and no G8 date.

G8-ready means the S10 increment is done (S9 and S10 are the closing sprints), QA release regression is green, and the release notes and risk register are ready for `master`. The target is **Thu 25 Mar**; Sun 28 Mar is the latest. Release notes (`release-notes-1.0.md`) are drafted from **Thu 18 Mar**, one week before G8-ready. S9 and S10 have no slack of their own; the buffer is the only room. **Anchors this plan keeps (D-068 (2)(c)):** STORY-13.03 Fri 1 to Tue 5 Jan; NUT-116 (second merge), NUT-153 and the C46 gate on `master` and synced before Wed 13 Jan (all S3, which ends Tue 5 Jan); the constants summary (03.04) and the licence record done within S4 (by Sun 17 Jan), the licence record before the data-load sprint S6 starts (Sun 31 Jan); H5 target Fri 26 Feb and never later than the S9 start (Tue 9 Mar); C95 at the S7 end (Wed 24 Feb); no story in the buffer.

## 4. Re-forecast checkpoints and next cut options

- **Checkpoints (D-068 (4)):** the Wed 23 Dec 18:00 addendum (S2 end) still runs. **Sat 2 Jan is a short check** of the STORY-13.03 Ready state and of the rate and pause share so far (C105); it is not a full projection. **Full re-forecasts at each sprint end: Tue 5 Jan (S3), Sun 17 Jan (S4), Sat 30 Jan (S5), Thu 11 Feb (S6), Wed 24 Feb (S7), Mon 8 Mar (S8), Sun 21 Mar (S9).** Each reports the raw rate per calendar day, the rate per working day and the pause share separately, and projects the date at the raw rate since Thu 3 Dec (C105). **Pulling the date earlier:** when two full re-forecasts in a row each project a date at least 7 days earlier, at the last sprint's raw rate with the 3-day buffer intact, the scrum-master and master put the earlier date to Santhosh with my proposed dates; it does not happen by itself. The master switch of D-066 (4) lapses: it applied to option A only. Fri 19 Feb is no longer a commitment (D-053).
- **Escalation trigger (D-068 (4)):** master re-escalates to Santhosh at once as a date-or-scope question (D-021) if a re-forecast projects G8-ready **later than Thu 25 Mar** at the raw rate since Thu 3 Dec, if the buffer to Sun 28 Mar falls **under 3 days**, or if the remaining load **grows by 1 story or more** with no date or scope decision. No silent date slip, no silent scope cut.
- **Cut ladder: held in reserve, none is taken.** Using any step is a new Santhosh decision (D-049 (1)). The former L2, cutting AUTH-09 export and deletion, stays removed by D-010. The Option C moves are not taken.

| Level | FRs | ~St saved (cumulative) | Effect |
|-------|-----|------------------------|--------|
| L1 | CAL-05 Today button, CAL-06 keyboard and bottom-sheet picker, LOG-UI-05 tabular numbers, LOG-UI-08 coloured Remaining | 2 | Plain date arrows and plain-text Remaining; about 1.6 days |
| L2 | LOG-13 review list, LOG-09 picker with remembered choice, FDB-13 shared food editor. **Weakens the primary outcome; needs Santhosh's decision** | 8 | First match is added without review; custom foods through a minimal form |

If S9 or S10 is also at risk, the four D-011 FRs are the first thing to re-defer to v1.1; that reverses D-011 and needs Santhosh's decision. Keep FDB-11 (aliases) and PROF-01 (BMI, used by TGT-07). **There is no Should buffer: v1.0 is about 99% Must.** RISK-001 is re-based on Thu 25 Mar and stays at 20 (P5 x I4) until a re-forecast holds the date; RISK-023 stays at 20 (D1 not taken, no lever). My judgement, not a measurement: Thu 25 Mar rests on the raw rate of 0.8 holding with no speed-up. It is near the top of the measured 0.76 to 0.81, so the date is exposed to the low end (about Tue 30 Mar at 0.76). The memory pauses (RISK-023) are the visible threat, and local locked runs stay the three-engine evidence. The parser target (95%, D-006) is the biggest technical risk: it is measured on a curated INDB/IFCT/personal-food test set and real phrases outside that data will do worse; the parser work sits in S7 and S8 and carries the extra effort (RISK-P11).

## 5. Dependencies

| Needed | By | Owner |
|--------|----|-------|
| G4 decision (start of S1) | done: Thu 3 Dec (D-014) | master |
| Vercel project, env vars, Neon preview branch (D-002) | done for the S1 review (CR approved 15 Dec, D-037) | Santhosh; architect writes steps |
| Email provider account and env vars (H3, D-020) | before S2 mail work | Santhosh, architect |
| INDB and IFCT 2017 data files (OQ-09, A-13) = H4 | **As soon as possible, at the latest the start of S4 (Wed 6 Jan)**, because the licence record in S4 needs it (was Tue 22 Dec, still open); master re-checks Sat 2 Jan | Santhosh |
| INDB/IFCT licence and attribution record (architecture issue #4, D-010) | **The S4 end (Sun 17 Jan)** (was Tue 12 Jan), and always before the data-load sprint S6 starts (Sun 31 Jan) | solution-architect, scrum-master |
| Consent notice and privacy policy draft (D-010) | S2 (23 Dec) if done, otherwise with the NUT-98 consent work in S3 (by Tue 5 Jan; assumption, not checked against the S2 item list) | developer, product-manager |
| One-page constants summary for the dietitian (D-008) | **The S4 end (Sun 17 Jan)** (STORY-03.04; was Tue 12 Jan); earlier is better so the dietitian has time | product-manager, developer |
| **Dietitian validation of the target constants (D-008): pending human action and G8 condition (H5)** | **Target Fri 26 Feb (kept)**, before G8-ready Thu 25 Mar. I may move it later only if the dietitian needs more time, and never after the S9 start (Tue 9 Mar), so a change to the constants can still be built and tested before G8. Hard limit: G8-ready (D-049 (5)): sign-off, or Santhosh's written acceptance of unvalidated targets. Re-check at the S7-end re-forecast (Wed 24 Feb) | Santhosh arranges; dietitian signs off |
| Backup setup (H6a): role, variables, key pair, asked with the S2 review (23 Dec), at the latest Thu 31 Dec | **Wed 6 Jan (kept)**; needs STORY-13.03 on `master` by Tue 5 Jan (at risk; fallback in section 3). Re-check Tue 5 Jan | Santhosh; architect writes steps |
| Sentry, uptime monitor, alert test (H6b); bypass only after C46 | **Wed 13 Jan (kept).** Needs NUT-116 (second merge), NUT-153 and C46 on `master` and synced (all S3, ending Tue 5 Jan); it does not need NUT-220's fields (confirmed, architecture v1.0.30 section 9.3). If any prerequisite is not on `master` and synced by Tue 12 Jan, H6b moves to the first day after the last one lands and master tells Santhosh; no G8 effect. Conditions tied to H6b follow it (C46, C102, C103, C47/C48, C53) | Santhosh |
| Producer for NUT-220 AC-3 (open question on the issue) | before the S4 plan (by Tue 5 Jan). The H6b assumption is confirmed | solution-architect |
| Restore drill (H6c) | **Tue 12 or Wed 13 Jan, retry until Fri 15 Jan (kept)**; falls with H6a if STORY-13.03 misses 5 Jan | Santhosh |
| Legal review of consent notice, privacy policy, sharing default, deletion grace | before any public launch (G8 note, not a v1.0 blocker) | Santhosh |
| Release-readiness items dated to G8 | C95 (HS-6 production-lift pre-review, reviewer-security and master) at the S7 end, **Wed 24 Feb**; release notes draft from **Thu 18 Mar**; every condition due "G8" or "before G8" moves with G8-ready to **Thu 25 Mar** (D-068 (3)(l)) | product-manager, master |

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
| 1.0 | 2026-12-22 | G8-ready moves from about Thu 4 Mar (Mon 8 Mar at the latest) to **about Thu 25 Mar 2027, Sun 28 Mar at the latest**, at the raw rate of 0.8 per calendar day on 73.25 stories; S3 to S10 re-dated (S3 24 Dec - 5 Jan, S4 6 - 17 Jan, S5 18 - 30 Jan, S6 31 Jan - 11 Feb, S7 12 - 24 Feb, S8 25 Feb - 8 Mar, S9 9 - 21 Mar, S10 22 - 25 Mar); S10 is a real sprint, the buffer 26 - 28 Mar holds no story; STORY-13.03 Fri 1 - Tue 5 Jan kept; NUT-116, NUT-153 and C46 on `master` and synced before Wed 13 Jan; constants summary and licence record by the S4 end (Sun 17 Jan); H4 by the S4 start (Wed 6 Jan); H5 target Fri 26 Feb kept; C95 Wed 24 Feb; release notes from Thu 18 Mar; H6a, H6b, H6c kept; checkpoints re-based; NUT-220 H6b assumption confirmed; rate basis is the raw 0.8 (C104 history kept); v1.1 starts after Sun 28 Mar. S3 figure aligned to sprint-03-plan.md (8.75 fixed + 0.75 unallocated + 1.25 Diary, was 9.5 + 0.5). No scope change (59 FRs), ladder in reserve | Santhosh chose option B (D-066 (3)); C106 | D-068 |
|---------|------|--------|--------|----------|
| 0.9 | 2026-12-22 | S3 to S9 re-slotted on 73.25 stories (72.25 if NUT-98 closes): S3 holds the AC6-06 fix, the S2 overflow, NUT-219, STORY-13.03 (Fri 1 Jan kept) and 0.5 to 1.5 stories of Diary; NUT-220 placed in S4 (ASSUMPTION: H6b does not need its fields); S9 holds 10 and the 3.25 above the cap are a proposed S10 label inside the buffer; sprint dates and the target about Thu 4 Mar, Mon 8 Mar at the latest unchanged; projected Sat 6 to Sun 7 Mar shown as use of the buffer; rate relabelled a planning rate (1.0 per calendar day, about 1.2 per working day, raw measured 0.76 to 0.81); checkpoint method per C105; no scope, G8-date or human-date change | Sprint 2 end re-forecast; D-066 (7) authority; C104 | D-066 (7), D-055 (6)(e) |
| 0.8 | 2026-12-21 | G8-ready moves from Fri 19 Feb to about Thu 4 Mar 2027 (buffer to Mon 8 Mar); S3 to S9 re-dated at 1.0 story per calendar day (S3 24 Dec - 2 Jan ... S9 22 Feb - 4 Mar); S2 overflow (NUT-98, 117, 118, 119, 120, 153) enters S3, slices shift about 4 stories per sprint, S9 holds 11.5; STORY-13.03 moved from S4 to S3 (Tue 5 Jan target kept, at risk, fallback H6a 13 Jan); checkpoints (23 Dec kept, per-sprint re-forecasts, new trigger); dependency dates (H5 target 26 Feb, H6a ask earlier, licence and constants summary dates); no scope change, ladder in reserve | Sprint 2 midpoint re-forecast showed about 1.0 per day; Santhosh chose option A only (full scope, later date, no CI-evidence change) | D-053 option A (decision entry by master) |
| 0.7 | 2026-12-16 | G8-ready Tue 19 Jan to Fri 19 Feb 2027; S2 to S9 re-dated; STORY-13.03 S6 to S4 | C8 re-forecast | D-049, D-050 |
