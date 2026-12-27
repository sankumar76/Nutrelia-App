# Sprint 3 plan (Thu 24 Dec 2026 to Tue 5 Jan 2027)

Lean profile: the board in `docs/project-state.md` and Jira sprint 72 are the plan; this page holds only what they do not. Written by the scrum-master, 2026-12-22, for C107 under D-068. **Status at 27 Dec: in progress (see "State at 27 Dec").** The DoR gaps of 22 Dec (NUT-171, NUT-219, STORY-13.03) were closed and the stories moved to Ready For Dev (see "Gaps and assumptions"). NUT-257 and NUT-258 are placed in Sprint 4, not here (see "Sprint 4 candidates").

## State at 27 Dec (S3 day 4 of the dated sprint)

| Item | Units | State |
|------|-------|-------|
| NUT-246 (C109), NUT-116 second merge | 1.0 | Done |
| NUT-256 (DEF-046) | 0.25 | In QA (PR #164) |
| NUT-255 with NUT-96 | 0.5 | Awaits QA (PR #165), after #164 |
| NUT-117 email verification | 1.25 | Finishing its checks, PR not yet open |
| NUT-153, NUT-119, NUT-118, NUT-219, NUT-120, NUT-171, NUT-215 | 5.25 | Ready For Dev, not Done |
| NUT-226 (STORY-13.03) | 0.75 | Starts Fri 1 Jan |

**Open: 8.0 of the 9.0 units. Days left: 10 (Sun 27 Dec to Tue 5 Jan), which is 8.0 units at the measured 0.8 a day.** There is no elapsed room for the Diary start, although the cap still shows 1.0 of room: expect the Diary start to slip. The team-wide rule of one heavy run at a time (24 Dec) adds to that risk. The order and the slip order below are unchanged. These figures are arithmetic from the board, not a re-forecast (the next is Tue 5 Jan).

**Updated 22 Dec for D-071 (1): the cap is counted in story units; NUT-225 has left the count; NUT-224 leaves on merge of #150; the freed units are room, not new commitment (see "Dates and capacity").**

**Added 22 Dec (D-070 (3), architecture v1.0.31): Jira NUT-246, the C109 enabler, is the FIRST Sprint 3 item** (see "C109 effect on load and room" below).

**Early start, 23 Dec (coordinator's ruling relaying the user, 07:05).** Sprint 3 work starts today, Wed 23 Dec, as **S3 day 0**. The sprint dates (Thu 24 Dec to Tue 5 Jan) and the Tue 5 Jan end are unchanged, and the load does not change (still 9.0 units, room 1.0). NUT-226 (STORY-13.03) still starts Fri 1 Jan. Order from day 0: NUT-255 with NUT-96, and NUT-256, first (being sized and fixed now); then NUT-117 to NUT-120 and NUT-153. The three defects stay at the unpointed rule (0.25 each); **if the developers re-size a defect above 1 point, this plan is updated at that time.** Fork syncs follow D-079 and D-081 (one at a time, only when the orchestrator asks, standing checks before and after each until G8; see `docs/00-governance/gate-log.md` and `docs/08-sprint-reviews/sprint-02-review.md`).

**Sprint goal.** Make the build green and finish Sprint 2: a tester can register with consent and the health disclaimer, verify the email, reset a forgotten password and meet the redesigned login lockout, and the backup workflow (STORY-13.03) is on `master`. Diary (SCR-09) begins only with the room left.

**Dates and capacity.** Thu 24 Dec to Tue 5 Jan, 13 days. Basis: raw measured rate 0.8 stories per calendar day, so 10 stories = 12.5 days (D-068 (1), (2)(a)). **Cap (D-071 (1)).** `STORIES_PER_SPRINT` = 10 is counted in **story units, 4 points = 1 story**. Every Jira item in sprint 72 counts at its points: stories, enablers and defects; none is exempt, and an unpointed item counts as 0.25 until it is pointed. The Jira item count is reported here but is not the cap. An item that is Done before the sprint starts leaves the count (D-071 (1)(a)), and a re-point of an in-sprint item updates this page the same day (D-071 (1)(b)).

**Count at 22 Dec, after NUT-225 and NUT-224 (superseded by the 23 Dec reconciliation below: 9.0 units, room 1.0).** Rows counted: NUT-246 0.25, NUT-116 0.75, NUT-153 0.5, NUT-226 (STORY-13.03) 0.75, NUT-117 1.25, NUT-119 1.25, NUT-118 1, NUT-219 1.25, NUT-120 0.5, NUT-171 0.5, NUT-215 0.25 = **8.25 units** (NUT-226 is the PO's 0.5 plus 0.25 for AC-9). **NUT-225 (the 0.5 row, Done 22 Dec, Jira 15715) has left the count**, and the NUT-98 close with it (NUT-98 is Done and was never Sprint 3 points). **NUT-224 (0.25) has left the count too: PR #150 squash-merged as 23556ab on 22 Dec (D-071 (1)(a)).** It was counted at 0.25 (unpointed) until then (8.5 units). **Freed room, not new commitment:** 10 - 8.25 = **1.75 of room** (D-071 (1) carried 9.25 and 0.75; NUT-225's 0.5, NUT-224's 0.25 and the NUT-116 correction of 0.25 are the difference). The Diary start stays a **partial story** inside that room (0.5 to 1.25 as planned; never a whole eleventh story). Jira sprint 72 holds 14 non-sub-task items: NUT-98 and NUT-225 are Done, 11 are live (NUT-224 is merged). Release plan figure to be aligned by the product-manager (their file).

**Reconciled 23 Dec for D-075 (Sprint 2 CR APPROVED; order: open defects, then the 6 carried stories, then new stories).** The three open defects are added at the unpointed rule (0.25 each, D-071 (1)): **NUT-255 (DEF-045, Sev-4 test), NUT-256 (DEF-046, Sev-4 product, tablet field-size jump, unconfirmed on a device) and NUT-96 (DEF-023, Sev-4 test)**, now in Jira sprint 72 with the `sprint-03` label. The 6 carried stories (NUT-116, 117, 118, 119, 120, 153; 21 points = 5.25 units) were already in the count at their points and in sprint 72; they now carry `carry-over` and `sprint-03`. **Total: 8.25 + 0.75 = 9.0 units of 10 in 14 live Jira items; room 1.0.** Nothing moves out. D-071 (1)(b) applied: the Diary start shrinks first, so its ceiling falls from 1.25 to **1.0 of room (0.5 to 1.0)**, still a partial story. NUT-246 is in review (PR #158), stays in sprint 72 and counts at 0.25 until it is Done. Defects stay unpointed on purpose: a Sev-4 test timing fix is about one point, and DEF-046 may be closed as not reproducible by the C69 Android step (D-075 (2)); if the developer sizes any of them above 1 point, the plan updates the same day and the Diary start shrinks first. If DEF-046 is closed, 0.25 returns to the room.

## Order (changes and defects first, then overflow, then new load)

| # | Item | Pts | Stories | Note |
|---|------|-----|---------|------|
| 0 | **NUT-246 C109 bound the CI Playwright install step and cache apt packages (enabler)** | 1 | 0.25 | **First item of the sprint.** Must merge to `master` before the first other Sprint 3 story merges (D-070 (3)), and by **Wed 30 Dec** at the latest. Own PR, four reviews, QA and story gate. Sub-tasks NUT-247 to NUT-253; Ready For Dev (PO READY, consistency-report 8.20.4), Done waits for T7 NUT-253 (AC-6 is post-merge); GitHub #156; relates to NUT-225. NUT-225 (PR #152) is already gated by D-070 (4) and is not held back by it; NUT-116, NUT-153 and every later story are |
| 1 | ~~NUT-225 DEF-044 AC6-06 test fix~~ | defect | 0 | **Done 22 Dec (Jira 15715); left the count (D-071 (1)(a)).** If `master` is red on any day, the red fix still goes before everything else |
| 2 | ~~NUT-98 close (STORY-02.11)~~ | 8 (S2) | 0 | **Done 22 Dec (Jira 15716).** A Sprint 2 story; its points were never Sprint 3 points. Not counted |
| 3 | ~~NUT-224 DEF-043 WebKit test race~~ | defect | 0 | **PR #150 squash-merged as 23556ab on 22 Dec; left the count (D-071 (1)(a)).** Closes C101 at its M4 |
| 3a | NUT-255 DEF-045 axe loop timeout on WebKit (`nut-18-qa-shell` AC9-07/08) | defect | 0.25 | Sev-4 test, unpointed. Fix hint: split the four states or `test.slow()`; no global timeout change. DEF-023 family, same fix style as NUT-96 (GitHub #157) |
| 3b | NUT-256 DEF-046 field text 14 to 16 px on a tablet with the soft keyboard | defect | 0.25 | Sev-4 product, unpointed, emulated only. Fix: bound the AC-11 rule by width too (developer with ux-expert, UX 4.6.1). Real confirmation is the C69 Android step 8 (Santhosh); if it does not reproduce, close and the 0.25 returns to the room (GitHub #159) |
| 3c | NUT-96 DEF-023 NUT-15 QA specs time out with two workers (Firefox, WebKit) | defect | 0.25 | Sev-4 test, unpointed. Fix hint: split the loop per path and theme or `test.setTimeout`; assertions unchanged. Best done with NUT-255 in one test-only PR if QA agrees |
| 4 | NUT-116 second merge (STORY-01.08a) | 3 | 0.75 | Waits for green `master` (D-023, D-065). On `master` and synced before Wed 13 Jan (H6b) |
| 5 | NUT-153 (STORY-01.08b, `/dev/fail`, global-error) | 2 | 0.5 | After NUT-116. Same H6b anchor. AC-9 to AC-11 first; no `production` `APP_ENV` before AC-9 is on `master` |
| 6 | **STORY-13.03 backup enabler** | 0.5 | 0.5 | **First developer slot Fri 1 Jan, on `master` by Tue 5 Jan** (H6a Wed 6 Jan). If `master` is red that day, the fix goes first, then this. Jira **NUT-226** (sprint 72, 3 pts, sub-tasks NUT-227 to NUT-231 and NUT-254, updated to architecture v1.0.32: shared `lib.sh`, snapshot counts, pooled-host refusal, `TZ` self-test); Ready For Dev by Sat 2 Jan after the product-owner confirms |
| 7 | NUT-117 email verification (AUTH-03) | 5 | 1.25 | Needs NUT-98 and NUT-97 on `master`. Chain 98 -> 117 -> 118 is serial |
| 8 | NUT-119 consent notice and privacy draft | 5 | 1.25 | Parallel with NUT-153 after NUT-97 and NUT-116 |
| 9 | NUT-118 forgot and reset password (AUTH-04) | 4 | 1 | After NUT-117 (mail path and fragment hook) |
| 10 | NUT-219 STORY-02.13 login lockout redesign | 5 | 1.25 | **After NUT-118 is on `master`** (needs its AC-D `IP` short-circuit and its reset action for AC-7). AC-9 (ux-spec 4.7.2 line 343) is the ux-expert's and must land before the story gate |
| 11 | NUT-120 health disclaimer (PROF-03) | 2 | 0.5 | Cut-order item 2 from Sprint 2 stays the first S3 item to slip |
| 12 | NUT-171 change a mistyped email | 2 | 0.5 | After NUT-117. In the S3 order of release plan v1.0 |
| 13 | NUT-215 ellipsis in long fields (Q29) | 1 | 0.25 | Same |
| 14 | Diary start (LOG-01, SCR-09) | | 0.5 to 1.0 | Partial story, only with the room left (room 1.0 after the three defects; D-071 (1)(b): the Diary start shrinks first, so 0.5 to 1.0); never an eleventh story in sprint 72 |

NUT-220 is not here: it is S4 (D-066 (7)(c), D-068 (6)(c)). Jira sprint 73 holds it.

**Critical path.** NUT-246 (C109) merges first; green `master` -> NUT-225 -> NUT-116 second merge -> NUT-153 (H6b); and NUT-98 -> NUT-117 -> NUT-118 -> NUT-219 (the S2 goal stories and the lockout redesign; 117 -> 171 beside it). STORY-13.03 is independent of both but competes for the developer slot; it has a fixed day.

**Anchors this sprint keeps (D-068 (2)(c)).** NUT-246 (C109) on `master` before the first other S3 story merges, by Wed 30 Dec at the latest (D-070 (3)). STORY-13.03 on `master` by Tue 5 Jan. NUT-116 second merge, NUT-153 and the C46 gate on `master` and synced before Wed 13 Jan. No story is planned in the buffer.

## C109 effect on load and room

- **Load (as planned before NUT-225 left):** NUT-246 is 1 point, counted at **0.25 story** (NUT-215 is 1 point and 0.25). With NUT-246 the rows summed to 9.0 stories, with the NUT-226 AC-9 increment (+0.25) to 9.25 and room 0.75. **After D-071 (1)(a) removes NUT-225 (-0.5) the committed load is 8.75; NUT-116 at its 3 points (0.75, consistency-report 8.20.9) makes it 8.5 and the room 1.5; NUT-224 then left on the merge of #150 (23556ab), making it 8.25 and the room 1.75.** Elapsed time is a separate matter, below.
- **Elapsed time is worse than the number.** The story needs three CI runs (miss, hit, retry), a PR gate and a story gate before it can merge, and nothing else may merge until it does. Plan it for the first Sprint 3 working day, Thu 24 Dec, so the 30 Dec limit has margin. If it slips, every other story waits for it.
- **Cap (PO ruling, consistency-report 8.20.5; D-071 (1)).** NUT-246 is inside the cap at 0.25 story; no exemption. `STORIES_PER_SPRINT` is read in story units (4 points = 1 story), so the number of Jira items is not the cap. NUT-226 gained AC-9 (T6 NUT-254, re-pointed 2 to 3 = +0.25) and stays at 3 points after architecture v1.0.32 (the architect estimates under 1 extra point for the sub-task changes; no re-point, D-071 (1)(b) not triggered). If NUT-226 or any row is re-pointed higher, the room shrinks by the difference the same day.NUT-116 counts at its 3 points, 0.75 (PO ruling, consistency-report 8.20.9).
- **Release plan** (product-manager's file) still shows the older 9.5 plus 0.5; not changed here.

## Risks to the goal

| Risk | Mitigation |
|------|------------|
| S3 is nearly full: 9.0 units fixed (8.25 plus three unpointed defects) leave 1.0 of room, and the Diary start is a partial story (RISK-001, RISK-023) | Overflow first; Diary start slips without a cut. Slip order if time runs out: Diary, NUT-215, NUT-171, NUT-120, then ask master |
| `master` stays red and blocks NUT-116 and every PR (D-023) | NUT-225 is the first slot |
| C109 (NUT-246) is late and holds every other merge (D-070 (3)); a slow-mirror stall in any run first makes it a blocker | Start it on Thu 24 Dec; the interim infrastructure-failure rule (architecture 9.2) covers e2e jobs until it merges; 30 Dec is the latest date, not the target |
| One more pause (RISK-023), about one story per lost day | Memory guard and build lock; the 2 Jan check reports the pause share |
| NUT-116 second merge touches `proxy.ts` and the env schema, so a second security delta pass is likely | Budget one day, not half |
| STORY-13.03 competes with overflow for the same slot | Fixed slot Fri 1 Jan; fallback is a Santhosh proposal (H6a Wed 13 Jan, H6c Tue 19 or Wed 20 Jan) |

## Sprint 4 candidates (NUT-257, NUT-258; placed 27 Dec)

**Decision: both go to Sprint 4 (Jira sprint 73, label `sprint-04`), not Sprint 3.** Sprint 3 has no elapsed room (see "State at 27 Dec"), and both blockers include a story that is not yet on `master`. Neither story is Ready. Both must be Done before G8.

| Item | Pts | Stories | Blocked by | Before Ready |
|------|-----|---------|------------|--------------|
| NUT-258 never-verified purge (C76, NFR-17) | 5 | 1.25 | NUT-117, NUT-119 | sub-tasks; PO DoR validation (C76 scope is logged: D-085; Done before G8 is C121) |
| NUT-257 notice mail to an existing address (#167) | 2 | 0.5 | NUT-117, NUT-118 | ux-expert: subject and body copy; solution-architect: confirm the `onExistingUserSignUp` and `after()` wiring (architecture section 8); sub-tasks; PO DoR validation |

NUT-258 is 5 points, above the product-manager's estimate of about 2 (0.5 story): `master` at 27 Dec has no `src/app/api/cron` route (only `health` and `live`), so the story also builds the daily job route, its secret check and its schedule, besides the purge function, three triggers, one migration, the privacy-page line and 11 ACs.

**Sprint 4 order.** S3 overflow; NUT-258 (after NUT-117 and NUT-119); NUT-257 (after NUT-117 and NUT-118); NUT-220; then the S4 slice of the release plan. The dated S4 items (constants summary and licence record, by Sun 17 Jan) do not slip. **S4 is over the cap:** 9.25 slice + 0.75 NUT-220 + 1.75 new = 11.75 before any S3 overflow, so at least 1.75 stories of slice move to S5 and ripple to S10 (product-manager sets this in the release plan before the S4 plan).

**Effect on the release date (D-085 (5); arithmetic at 0.8 a day, not a re-forecast).** The target does not move: **G8-ready about Thu 25 Mar 2027, Sun 28 Mar at the latest.** D-085 rules both stories an estimate addition, not a scope change, and Santhosh is not asked now. With the points set here the two are 1.75 stories (about 2.2 days): on the 72.25 basis (NUT-98 Done) the arithmetic gives 74.0 stories, **about Fri 26 Mar**, one day past the target and inside the buffer, which leaves 2 days. Other items added since D-068 are not in this figure. The Tue 5 Jan re-forecast (C123) counts every one of them; if it puts any story in the buffer, D-085 (5) and D-068 (2) make that a date question for Santhosh with options.

## Checks in the sprint

Sat 2 Jan short check (STORY-13.03 Ready; rate and pause share so far, C105); Tue 5 Jan full re-forecast and S3 close (method in `c8-reforecast.md`).

## Validation (for the product-owner)

DoR check requested for the S3 wave. Stories on file or in Jira: NUT-98, 116, 117, 118, 119, 120, 153, 171, 215, 219, 224, 225 (all exist in Jira, sprint 72). Open points for the product-owner: NUT-171, NUT-215 and NUT-224 are not in the user's list for this task but are in the release plan S3 slice (added to sprint 72); STORY-13.03 is now Jira NUT-226 (created 22 Dec under EPIC-13 NUT-10), so it needs the product-owner's DoR confirmation and Ready For Dev by Sat 2 Jan.

## Gaps and assumptions

- **NUT-246 (C109)** was created 22 Dec under EPIC-01 (NUT-2), sprint 72, 1 point, six ACs from architecture 9.2; PO READY (consistency-report 8.20.4) and moved to Ready For Dev the same day. Done only after T7 (NUT-253). **NUT-226** is now 3 points with T6 NUT-254 for AC-9; the PO re-confirms READY.
- **23 Dec: NUT-246 (C109) is merged** (squash 1d4b355, PR #158; master push run 51311835241 green 11/11). It stays not Done until T7 NUT-253 closes; NUT-253 is aligned to the reworded AC-6 (consistency-report 8.20.13): up to 3 further master pushes per engine and dpkg key to warm the cache, met when every engine has hit at least once and no job with a saved key took the network path.

- NUT-171 is now 2 pts with sub-tasks NUT-232 to NUT-235; NUT-219 has sub-tasks NUT-236 to NUT-245 (T9 is the ux-expert's doc fix, AC-9). The Jira points field is filled on NUT-98, 116, 117, 118, 119, 120, 153 and 171 (8, 3, 5, 4, 5, 2, 2, 2).
- NUT-224 keeps priority High, with severity Sev-4, **until C101 closes** (High reflects the C101 deadline, not severity; PO ruling, consistency-report 8.19.7). **At the Sat 2 Jan check, if it is still open, the scrum-master lowers it to Low.**
- **Ready For Dev (22 Dec):** NUT-226 (STORY-13.03), NUT-171, NUT-219 and NUT-215 are transitioned after the PO's READY (8.19.7); their Jira descriptions no longer say Draft. **NUT-219 stays order-gated: it does not start until NUT-118 is on `master`**, whatever its Ready status.
- Jira velocity: sprint 72 shows NUT-98 as an S3 item and sprint 71 as incomplete; do not read the Jira velocity chart as S3 velocity (consistency-report 8.19.4). Noted for the Sat 2 Jan check.
- Points for NUT-219 (5) and NUT-220 (3) are the product-owner's figures (`consistency-report.md` 8.18.1).
- Moving NUT-98 and the S2 carry-over items into Jira sprint 72 before sprint 71 closes means they leave sprint 71; the S2 numbers in the 23 Dec 18:00 addendum come from the Done list, not from the Jira sprint report.
