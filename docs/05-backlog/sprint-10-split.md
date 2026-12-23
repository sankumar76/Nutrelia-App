# S10 split (C107, D-068 (2)(b)) — PROPOSAL for product-owner confirmation

Scrum-master, 2026-12-22. Option (i) of D-068 (2)(b), master's recommendation: S3 to S9 hold 10 stories each at about 12.5 days; the last 3.25 stories of the closing content are a real short **Sprint 10, Mon 22 to Thu 25 Mar 2027** (Jira sprint 79). The buffer, Fri 26 to Sun 28 Mar, holds no story. Option (ii) (more, shorter sprints) is not taken: it would move the v1.0 slice content of S3 to S9 and gains nothing, because the end date and the 10-story cap are the same.

**Calendar (as in release plan v1.0, Jira sprints 72 to 79).**

| Sprint | Dates | Jira |
|--------|-------|------|
| S3 | Thu 24 Dec to Tue 5 Jan | 72 |
| S4 | Wed 6 to Sun 17 Jan | 73 |
| S5 | Mon 18 to Sat 30 Jan | 74 |
| S6 | Sun 31 Jan to Thu 11 Feb | 75 |
| S7 | Fri 12 to Wed 24 Feb | 76 |
| S8 | Thu 25 Feb to Mon 8 Mar | 77 |
| S9 | Tue 9 to Sun 21 Mar | 78 |
| S10 | Mon 22 to Thu 25 Mar | 79 |

**S10 content (3.25 stories on 73.25; sizes are the PRD `~St` column, rough).** Rule: lowest value last, the four L1 items (D-068 (2)(b)) last of all.

| Order | Item | ~St | Why here |
|-------|------|-----|----------|
| 1 | LOG-UI-09 calorie ring and macro bars, animated | 1.0 | Visual polish on a figure the diary already shows as numbers; reduced-motion work stays in scope. Lowest value of the D-011 four (LOG-20, LOG-15 and UI-CAP-02 change what the user can do or how food names are stored) |
| 2 | LOG-UI-05 tabular numbers (L1) | 0.5 | L1 |
| 3 | LOG-UI-08 coloured Remaining (L1) | 0.5 | L1; words already carry the meaning |
| 4 | CAL-05 Today button (L1) | 0.25 | L1; needs CAL-01 from S9 |
| 5 | CAL-06 keyboard and bottom-sheet picker (L1) | 0.75 | L1; last, because it is the largest and has an accessibility gate (axe 0 serious) that needs time |
| | Release-readiness finish (QA release regression, release notes, risk register for `master`) | alongside | Not a story; runs from the S9 notes draft (Thu 18 Mar) |

That sums to 3.0 stories of content plus about 0.25 of rounding and the readiness finish, which is inside the rough ±30 % of the counts. **If NUT-98 closes on 23 Dec (72.25 stories), S10 drops to 2.25: LOG-UI-09 stays in S9** and S10 is the four L1 items.

**S9 keeps** (10 stories): the S9 content of release plan v1.0 less the five items above: LOG-04, LOG-02, LOG-UI-03, LOG-UI-04, LOG-SRC-01, LOG-SRC-04, AUTH-09 and its enablers, LOG-20, LOG-15, UI-CAP-02, CAL-01 and the other S9 items as the plan lists them.

**Rules kept.** At most 10 stories a sprint; slice order is binding; this is an order, not a cut (the ladder, D-049 (1), is not used; AUTH-09 cannot be cut, D-010); the four D-011 FRs and the four L1 FRs stay in v1.0. Any item that does not fit in S10 by Thu 25 Mar is a date or scope question for master (D-021), not a silent move into the buffer.

**For the product-owner.** Confirm or change the order of items 1 to 5 and the NUT-98 branch; once confirmed, the story entries and Jira sprint 79 are set at the S9 plan. Deadline per C107: before the S4 plan is Ready (about Tue 5 Jan).

**Not done here.** No Jira stories exist yet for these FRs, so none were assigned to sprints 78 and 79; the sprints carry their goals and dates only.
