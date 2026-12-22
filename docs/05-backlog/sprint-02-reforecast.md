# Sprint 2 Re-forecast (Wed 23 Dec 2026 checkpoint)

Prepared by the scrum-master on **Tue 22 Dec 2026** from the ledger (Resume point 18, running again from 11:01), decisions D-053, D-055, D-062 to D-065, RISK-001, release plan v0.8 and Jira sprint 71. Docs only; nothing was built or run. It is written a day early so the decisions below can start now. **The S2-close numbers are confirmed by a one-line addendum on Wed 23 Dec 18:00** (stories that pass the story gate that day). No scope, date or quality-bar change is made here; this file reports and asks.

## 1. Sprint 2 outcome

| Group | Items | Points |
|-------|-------|--------|
| **Done (verified in Jira, 22 Dec)** | NUT-114, NUT-149, NUT-211, NUT-97, NUT-214, NUT-115, NUT-107 (+ sub-task NUT-108) = **7 of 14 stories** | **19 of 48** |
| Also Done, outside the 48 (defects) | NUT-223 (npm audit), NUT-221, NUT-222, NUT-216, NUT-217, NUT-168 | not pointed |
| **About even for Wed 23 Dec** | NUT-98 (merged, #138 squash 66fddf9). **Not Done:** master is red on `e2e/nut-98-qa-dev-gate.spec.ts:226` AC6-06 (Sev-2 against NUT-98, M4). Needs: Bug filed, diagnosis, fix PR, CI green, master push run green, master ruling, QA Done (M5). Lands on 23 Dec only if the fix merges by about midday | 8 |
| **Carries to Sprint 3** | NUT-116 (3), NUT-117 (5), NUT-118 (4), NUT-119 (5), NUT-120 (2), NUT-153 (2) = 6 stories | **21** |

**Sprint 2 finishes at 7 stories / 19 points firm (40 %), or 8 stories / 27 points (56 %) if NUT-98 closes.** The sprint goal (register with consent and the health disclaimer, verify the email, reset a password, throttles) is **not met**; only the throttles landed. The midpoint forecast (17 to 22 points) was met at the top end.

**Why NUT-116 does not land on 23 Dec.** It is CONDITIONAL GO (D-064) and must merge second (D-065). The P3 chain is serial: wait for master green, merge `origin/master` and resolve T1 to T12 (architecture v1.0.29 section 16, `.env.example` conflict goes to Santhosh), security and quality delta reads, one locked QA Firefox and WebKit overlap run (about 1.5 to 2 h of the single lock, `--retries=0`), CI, master conversion record. Earliest realistic merge is Thu 24 to Sat 26 Dec. Its second merge is also gated on master being green, so the AC6-06 fix comes first.

## 2. New load not in the v0.8 count of 71.5

| Item | Source | Size used | Note |
|------|--------|-----------|------|
| NUT-219 STORY-02.13 login lockout redesign (C72, SEC-12) | PO, D-057/D-059 | 1.0 story | High; **no points set in Jira** (ASSUMPTION; PO to size) |
| NUT-220 STORY-01.08c log fields `route`, `durationMs`, user ID | split from NUT-116 AC-2 (D-064 (2)) | 0.5 story | Low; **no points set** (ASSUMPTION). A split inside v1.0, not a cut |
| NUT-224 DEF-043 (C101, WebKit test race) | D-064 (3) | 0.25 | Must be fixed **before the S2 review package** |
| AC6-06 defect (NUT-98, master red) | QA, being filed | 0.5 | Fix, ruling and re-verification; Sev-2 |
| **Total new** | | **about 2.25 stories** (range 1.75 to 3) | |

Credit: NUT-107+108 landed (the midpoint counted it "at risk"), so one more story is delivered than v0.8 assumed (7, not 6): **-1**. If NUT-98 also closes: **-2**.
**Remaining after S2: 71.5 - 1 + 2.25 = about 72.75 stories (about 71.75 if NUT-98 closes on 23 Dec).** NUT-116's partial progress is not credited (conservative); NUT-171 (2 pts) and NUT-215 (1 pt) were already in the S3 order, so they are not added again (ASSUMPTION: they are inside the 71.5).

## 3. Sprint 3 (Thu 24 Dec to Sat 2 Jan) as it now stands

Order, overflow first (agile-customer-review: changes before new work): AC6-06 fix and NUT-98 close, NUT-116 second merge, NUT-153 (after 116), NUT-117, **STORY-13.03 on Fri 1 Jan** (must be on `master` by Tue 5 Jan for H6a on Wed 6 Jan; unchanged), NUT-119, NUT-219, NUT-118, NUT-120, then NUT-220, NUT-171, NUT-215.
That is about **8.5 to 9.5 stories of overflow and follow-ups in a 10-story sprint**, so the Diary slice (LOG-01, SCR-09) gets 0.5 to 1.5 stories in S3, against 4 planned in v0.8. Everything after shifts by about 2 more stories than v0.8 showed.

## 4. Effect on dates

| Milestone | Effect | Status |
|-----------|--------|--------|
| **G8-ready** at 1.0 stories per calendar day from Thu 24 Dec | 72.75 stories gives **about Sat 6 Mar** (71.75 gives Fri 5 Mar), against v0.8's Thu 4 Mar. **1 to 2 days later; buffer to Mon 8 Mar shrinks to 2 to 3 days** (D-049 buffer is 3 days). S9 goes from 1.5 to about 2.75 stories over its 10 | Inside the release plan's 4-day slip allowance, but **RISK-001 triggers are met**: projection after Thu 4 Mar, buffer at or under 3 days (see section 5) |
| Sensitivity | 0.9 per day: about Sun 14 Mar. 0.8 per day: about Wed 24 Mar | Beyond the buffer; needs a Santhosh decision (D-021) |
| **H6b, Wed 13 Jan** (Sentry, uptime monitor, alert test; bypass only after C46) | Needs NUT-116 merged (Sentry contract, C102 cold start on the preview with a real DSN), the NUT-98 gate code synced (C46, C47 tick first, HS-3 latest 13 Jan) and, ASSUMPTION for architect to confirm, NUT-153 `/dev/fail` for the alert test. In the S3 order above all three land by about Thu 31 Dec. **Holds, with about 13 days of slack**, if the AC6-06 fix and the NUT-116 second merge are done by Mon 28 Dec | **Holds; watch** |
| **H6a, Wed 6 Jan** (backup) | STORY-13.03 competes with S3 overflow for the same developer slots. Still at risk as in v0.8 | At risk, unchanged |
| **S2 customer review (CR)** | The package needs DEF-043 fixed (C101), docs PR #94 merged, NUT-148 iPhone check. Content is 7 or 8 of 14 stories, goal not met | Decision needed (section 5) |

**What the date rests on.** The 1.0 per calendar day in D-055 is generous against the raw record: S1 delivered 9 stories in 13 days (0.69), S2 7 in 8 (0.88; 1.0 if NUT-98 closes), together 16 to 17 in 21 days (0.76 to 0.81). Excluding the about 8 lost days (S1 6 to 9 Dec; S2 16 to 21 Dec), the rate is about 1.2 per working day. So **1.0 per calendar day holds only if no more than about 1 day in 5 is lost to pauses; so far it has been about 3 in 8** (NUT-1 15442, 15467, 15510; RISK-023). My arithmetic from sprint dates, not a measured series; master and the orchestrator should check it.

## 5. Decisions and flags

**master**
1. **RISK-001 / D-055.** Record that the trigger is met on two counts (projection Fri 5 to Sat 6 Mar, after Thu 4 Mar; buffer 2 to 3 days). My recommendation: no new escalation for 1 to 2 days that sit inside the buffer; keep the date; put the pause-share point (section 4) to Santhosh in the next summary, with sensitivity 0.9 = about 14 Mar, so that a further pause is not a surprise. Whether the raw 0.88 S2 rate counts as "measured throughput below 1.0" (RISK-001 trigger) is master's reading.
2. **NUT-98 is not Done** until the AC6-06 defect is closed and the master push run is green (D-023 (1), M4 and M5). Rule on the defect at its gate; NUT-116's second merge waits for green master.
3. **H6a / STORY-13.03**: confirm it stays first in S3 on Fri 1 Jan, ahead of overflow (D-053 (5)).

**product-manager**
4. Re-date S3 to S9 slices with the 2.25 new stories and S9 about 2.75 over its 10-story cap (split into an S10 label inside the same dates, or the product-owner rules otherwise; release plan section 3).
5. **Place NUT-220** (Low) later, for example beside its first log producer, to free S3 room. This is a re-order inside v1.0, not a scope cut; any cut to v1.1 needs Santhosh.

**product-owner**
6. **Size NUT-219 and NUT-220** (no points in Jira). Reword the S2 goal for the review and ratify the overflow beyond the logged cut order (NUT-98, 117, 119, 153 as well as 118 and 120), as asked at the midpoint (item 1); I could not see it logged.
7. **S2 customer review**: send the package on 23 Dec with 7 or 8 of 14 stories and the goal marked not met, or hold it until the S3 overflow closes? The CR is non-blocking (D-003), but the team stops at the CR gate under agile-customer-review. My recommendation: send it with what is Done, flagged plainly, after C101 and #94; do not hold.

**orchestrator** (housekeeping, not a decision)
8. Jira sprint 71 ends 23 Dec 12:30: carried items need the S3 label or sprint; NUT-153 and the new stories (NUT-219, 220, 224) are not in sprint 71 (JQL `sprint = 71` does not list them). The C27, C34 and C35 chores are still not shown as done.

## 6. Risks to the new plan

| Risk | Mitigation | Owner |
|------|------------|-------|
| Master stays red, blocking NUT-116's second merge and every PR (D-023) | AC6-06 fix is the first slot; QA files the Bug on resume | developer, QA |
| One more pause (RISK-023); each lost day is about one story | More memory (Santhosh); build lock and memory guard | orchestrator, Santhosh |
| S3 has about 1 story of room for new work | Overflow first; Diary slice accepts a later start | scrum-master, PM |
| NUT-116 P3 resolution touches security files (`proxy.ts`, env schema) and may need a second delta pass | Budget 1 day, not half | developer, security |

## 7. Addendum, Wed 23 Dec 2026 18:00 (TEMPLATE, to be filled at 18:00)

Method: C105 (`c8-reforecast.md`). Counts come from the story gate and the Done list, not from the Jira sprint report (open items were moved to sprint 72 on 22 Dec).

| Item | Value |
|------|-------|
| Done at 18:00 | <n> of 14 stories, <p> of 48 points (22 Dec: 7 of 14, 19 of 48) |
| NUT-98 | closed / built and awaiting final check (if QA closes it later it stays a Sprint 2 story and does not enter Sprint 3 points) |
| NUT-225 (AC6-06 fix) | merged / not merged; `master` push run green / red |
| NUT-224 (DEF-043, C101) | done / open |
| Carries to Sprint 3 | <list> |
| Remaining stories | <73.25, or 72.25 if NUT-98 closed>; change since 22 Dec: <n> |
| Raw rate 3 to 23 Dec | <stories> / 21 days = <x> |
| Rate per working day | <y> |
| Pause share | <pause days> / 21 = <z %> (cite any pause since 22 Dec) |
| Projection at the raw rate | <date> against target Thu 25 Mar; buffer <days> to Sun 28 Mar |
| Trigger status | none / <which> (D-068 (4)) |
| S2 review package | go / no-go decided at 16:00; sent <time> |
| Notes | |

If NUT-98 closes, S10 shrinks to 2.25 stories (see `sprint-10-split.md`).
