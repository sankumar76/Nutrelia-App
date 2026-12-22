# Sprint 3 plan (Thu 24 Dec 2026 to Tue 5 Jan 2027)

Lean profile: the board in `docs/project-state.md` and Jira sprint 72 are the plan; this page holds only what they do not. Written by the scrum-master, 2026-12-22, for C107 under D-068. **Status: wave awaiting product-owner DoR validation** (see "Validation").

**Sprint goal.** Make the build green and finish Sprint 2: a tester can register with consent and the health disclaimer, verify the email, reset a forgotten password and meet the redesigned login lockout, and the backup workflow (STORY-13.03) is on `master`. Diary (SCR-09) begins only with the room left.

**Dates and capacity.** Thu 24 Dec to Tue 5 Jan, 13 days. Basis: raw measured rate 0.8 stories per calendar day, so 10 stories = 12.5 days (D-068 (1), (2)(a)). Cap 10 stories (`STORIES_PER_SPRINT`). Plan holds 9.5 fixed stories and 0.5 for the Diary start (8.5 and 1.5 if NUT-98 closes on 23 Dec). Jira sprint 72; goal set there.

## Order (changes and defects first, then overflow, then new load)

| # | Item | Pts | Stories | Note |
|---|------|-----|---------|------|
| 1 | NUT-225 DEF-044 AC6-06 test fix | defect | 0.5 | First lock slot; test-only, D-067 (2) terms. If `master` is red on any day, the red fix goes before everything else |
| 2 | NUT-98 close (STORY-02.11) | 8 (S2) | in the 0.5 above | Per consistency-report 8.18.3 it is a Sprint 2 story and its points are not Sprint 3 points. In Jira it sits in sprint 72 so it is not lost if it closes after 23 Dec. Dropped from the S3 count when QA closes it |
| 3 | NUT-224 DEF-043 WebKit test race | defect | 0.25 | Only if not done before the S2 package (C101) |
| 4 | NUT-116 second merge (STORY-01.08a) | 3 | 1 | Waits for green `master` (D-023, D-065). On `master` and synced before Wed 13 Jan (H6b) |
| 5 | NUT-153 (STORY-01.08b, `/dev/fail`, global-error) | 2 | 0.5 | After NUT-116. Same H6b anchor. AC-9 to AC-11 first; no `production` `APP_ENV` before AC-9 is on `master` |
| 6 | **STORY-13.03 backup enabler** | 0.5 | 0.5 | **First developer slot Fri 1 Jan, on `master` by Tue 5 Jan** (H6a Wed 6 Jan). If `master` is red that day, the fix goes first, then this. Needs a Jira issue and a Ready story (see Gaps) |
| 7 | NUT-117 email verification (AUTH-03) | 5 | 1.25 | Needs NUT-98 and NUT-97 on `master`. Chain 98 -> 117 -> 118 is serial |
| 8 | NUT-119 consent notice and privacy draft | 5 | 1.25 | Parallel with NUT-153 after NUT-97 and NUT-116 |
| 9 | NUT-219 STORY-02.13 login lockout redesign | 5 | 1.25 | Touches NUT-118 (reset clear, AC-7); do after or with it |
| 10 | NUT-118 forgot and reset password (AUTH-04) | 4 | 1 | After NUT-117 |
| 11 | NUT-120 health disclaimer (PROF-03) | 2 | 0.5 | Cut-order item 2 from Sprint 2 stays the first S3 item to slip |
| 12 | NUT-171 change a mistyped email | 2 | 0.5 | In the S3 order of release plan v1.0; counted inside the 9.5 |
| 13 | NUT-215 ellipsis in long fields (Q29) | 1 | 0.25 | Same |
| 14 | Diary start (LOG-01, SCR-09) | | 0.5 to 1.5 | Only with room left |

NUT-220 is not here: it is S4 (D-066 (7)(c), D-068 (6)(c)). Jira sprint 73 holds it.

**Critical path.** Green `master` -> NUT-225 -> NUT-116 second merge -> NUT-153 (H6b); and NUT-98 -> NUT-117 -> NUT-118 (the S2 goal stories). STORY-13.03 is independent of both but competes for the developer slot; it has a fixed day.

**Anchors this sprint keeps (D-068 (2)(c)).** STORY-13.03 on `master` by Tue 5 Jan. NUT-116 second merge, NUT-153 and the C46 gate on `master` and synced before Wed 13 Jan. No story is planned in the buffer.

## Risks to the goal

| Risk | Mitigation |
|------|------------|
| S3 is full: the 9.5 fixed stories leave 0.5 for the Diary (RISK-001, RISK-023) | Overflow first; Diary start slips without a cut. Slip order if time runs out: Diary, NUT-215, NUT-171, NUT-120, then ask master |
| `master` stays red and blocks NUT-116 and every PR (D-023) | NUT-225 is the first slot |
| One more pause (RISK-023), about one story per lost day | Memory guard and build lock; the 2 Jan check reports the pause share |
| NUT-116 second merge touches `proxy.ts` and the env schema, so a second security delta pass is likely | Budget one day, not half |
| STORY-13.03 competes with overflow for the same slot | Fixed slot Fri 1 Jan; fallback is a Santhosh proposal (H6a Wed 13 Jan, H6c Tue 19 or Wed 20 Jan) |

## Checks in the sprint

Sat 2 Jan short check (STORY-13.03 Ready; rate and pause share so far, C105); Tue 5 Jan full re-forecast and S3 close (method in `c8-reforecast.md`).

## Validation (for the product-owner)

DoR check requested for the S3 wave. Stories on file or in Jira: NUT-98, 116, 117, 118, 119, 120, 153, 171, 215, 219, 224, 225 (all exist in Jira, sprint 72). Open points for the product-owner: NUT-171, NUT-215 and NUT-224 are not in the user's list for this task but are in the release plan S3 slice (added to sprint 72); STORY-13.03 has no Jira issue yet (search `aiid-STORY-13.03` and summary "13.03" found none), so it needs a story and a Ready decision before Fri 1 Jan.

## Gaps and assumptions

- ASSUMPTION: NUT-171 and NUT-215 are inside the 9.5 (carried from the sprint-02 re-forecast, not re-sized).
- Points for NUT-219 (5) and NUT-220 (3) are the product-owner's figures (`consistency-report.md` 8.18.1).
- Moving NUT-98 and the S2 carry-over items into Jira sprint 72 before sprint 71 closes means they leave sprint 71; the S2 numbers in the 23 Dec 18:00 addendum come from the Done list, not from the Jira sprint report.
