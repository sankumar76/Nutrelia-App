# C8 Re-forecast (for Thu 17 Dec 2026)

> **DECISION RECORDED 2026-12-16 (D-049): Option B, full scope, G8-ready moves to Fri 19 Feb 2027** (replaces Tue 19 Jan 2027). All 59 FRs stay in v1.0; nothing moves to v1.1; D-011 stands (LOG-20, LOG-15, LOG-UI-09, UI-CAP-02 stay in S9); the ladder L1/L2 and the Option C moves are not taken and stay in reserve (using them is a new Santhosh decision). Planning basis: Tue 16 Feb at 1.25 stories per calendar day plus 3 days of buffer; projected range Sat 6 Feb to Thu 4 Mar. Re-forecasts at the Sprint 2 midpoint (Mon 21 Dec) and the Sprint 2 end (Wed 23 Dec) use this method; if either projects later than Fri 19 Feb, master re-escalates at once (D-021). The S6 slot for STORY-13.03 is checked at the midpoint re-forecast. C8 is resolved. The text below is the 2026-12-15 analysis, kept unchanged as the evidence for the decision (authority: `docs/00-governance/decision-log.md` D-049).

# C105 re-forecast method (from Tue 22 Dec 2026; D-066 (8), D-068 (4), C107)

This section replaces the single-rate method for every re-forecast from the Sat 2 Jan check on. The part after it is the Sprint 1 record (15 Dec) and stays as history.

## Method

Each re-forecast reports **three figures separately** and projects with the first:

| Figure | Definition | Baseline (3 to 23 Dec, 21 calendar days) |
|--------|------------|------------------------------------------|
| **Raw rate per calendar day** | Stories through the story gate since Thu 3 Dec divided by calendar days since Thu 3 Dec. Pauses count as days. This is the projection basis | 16 to 17 stories / 21 days = **0.76 to 0.81** (S1 0.69; S2 0.88, or 1.0 if NUT-98 closes) |
| **Rate per working day** | Same stories divided by days when the team ran (calendar days minus pause days) | about **1.2** (S1 1.0 at its effective-day count) |
| **Pause share** | Pause days divided by calendar days, each pause cited from the ledger or a NUT-1 comment | about **8 of 21, 38 %** (scrum-master arithmetic from sprint dates, not a measured series; RISK-023) |

Projection: remaining stories divided by the raw rate gives calendar days from the checkpoint; add them to the date. Show the planning rate (working-day rate times the expected non-pause share) only as a second line. **Baseline: 0.8 per raw calendar day on 73.25 remaining stories from Thu 24 Dec gives Thu 25 Mar 2027** (Wed 24 Mar on 72.25). Sensitivity, for reading only: 0.78 gives Sat 27 Mar (end of the buffer), 0.76 about Tue 30 Mar.

Also report: remaining load against the previous checkpoint (growth of 1 story or more is a trigger), stories through the gate in the sprint, review loops, and the buffer in days to Sun 28 Mar. Counts follow the story board and the story gate, not Jira sprint membership.

## Checkpoints (release plan v1.0, D-068 (4))

| Date | Kind | What it checks |
|------|------|----------------|
| Wed 23 Dec 18:00 | Addendum (S2 close) | Fills section 7 of `sprint-02-reforecast.md` |
| Sat 2 Jan | **Short check**, not a projection | STORY-13.03 Ready; raw rate, working-day rate and pause share so far (C105); H4 re-check |
| Tue 5 Jan | Full, S3 end | STORY-13.03 merged; NUT-116 second merge, NUT-153 and C46 status for H6b (Wed 13 Jan) |
| Sun 17 Jan | Full, S4 end | Constants summary (03.04) and licence record done; H4 on file |
| Sat 30 Jan | Full, S5 end | Licence record done before S6 (data load, Sun 31 Jan) |
| Thu 11 Feb | Full, S6 end | |
| Wed 24 Feb | Full, S7 end | C95 pre-review; H5 re-check (target Fri 26 Feb) |
| Mon 8 Mar | Full, S8 end | H5 not after the S9 start (Tue 9 Mar) |
| Sun 21 Mar | Full, S9 end | S10 content and the buffer |

## Triggers (master acts, not the scrum-master)

- **Escalate to Santhosh at once** (D-021): a re-forecast projects G8-ready later than Thu 25 Mar at the raw rate since Thu 3 Dec; or the buffer to Sun 28 Mar falls under 3 days; or remaining load grows by 1 story or more with no date or scope decision.
- **Pull the date earlier:** two full re-forecasts in a row each project a date at least 7 days earlier, at the last sprint's raw rate, with the 3-day buffer intact. The scrum-master and master then put the earlier date to Santhosh with the product-manager's dates; it does not happen by itself.

## Report template for each full re-forecast

```
Checkpoint: <date, sprint>. Stories through the gate since 3 Dec: <n> in <d> calendar days.
Raw rate per calendar day: <x>. Rate per working day: <y>. Pause share: <z %> (<pauses cited>).
Remaining: <n> stories (previous <m>, change <+/->). Projection at the raw rate: <date>. Buffer to Sun 28 Mar: <days>.
Planning-rate line (information only): <date>. Trigger status: <none / which>.
Anchors and human dates: <status>.
```

---

# Sprint 1 record (15 Dec 2026), history


Prepared by the scrum-master on 2026-12-15 on Sprint 1 actuals. **No decision is made here; Santhosh decides** (D-021: no silent date slip, no silent scope cut). Release plan section "Re-forecast checkpoint C8" and D-020 set the method. Repeated at the Sprint 2 midpoint (Mon 21 Dec) and the Sprint 2 end.

## 1. Sprint 1 actual against plan

| Measure | Plan | Actual |
|---------|------|--------|
| Stories through the story gate | 9 | **9 of 9** (all Customer-accepted, CR APPROVED 2026-12-15, D-037) |
| Points | 43 | **43** |
| Dates | Thu 3 Dec to Sat 12 Dec (D-014) | Thu 3 Dec to Tue 15 Dec: 3 days late, plus **4 calendar days lost** (6 to 9 Dec, machine off) |
| Effective working days | 8 | about **9** (13 calendar days minus 4 lost) |
| Throughput per effective day | needed 1.2 stories | **1.0 story, 4.8 points** (0.69 stories per raw calendar day) |
| Story gates | | NUT-11 4 Dec, NUT-12 5 Dec, NUT-14 11 Dec, NUT-13 and NUT-15 12 Dec, NUT-17 13 Dec, NUT-18 and NUT-19 14 Dec, NUT-16 15 Dec (the pace rose from about 1 per 2 days at the start to about 1 per day by 12 to 15 Dec) |
| Review loops per story | 1 to 2 | about 2 (range 1 to 3; NUT-14 and NUT-16 took 3 rounds) |
| Extra work not in the 9 | 0 | 3 fix-forward stories (NUT-111, NUT-112, NUT-113) and about 26 defects found and closed or deferred; CI red on `master` three times (DEF-024, DEF-025, DEF-026) |
| Defects open at close | | no Sev-1 or Sev-2; Sev-3 DEF-005, DEF-011, DEF-016; Sev-4 DEF-012, DEF-023 (DEF-020 fix on master) |
| Quality | | every story passed four reviews and full QA on three engines; none was cut (D-021) |

Reading: S1 hit its scope at full quality but at 1.0 story per effective day, not the 1.2 to 2.3 the plan needs. The pace improved late in the sprint, but S1 opened with the heaviest enablers and one developer lane, so treat it as a single data point.

## 2. What remains for v1.0

| Item | Stories | Points (about) |
|------|---------|----------------|
| Release plan v0.6 total (S1 to S9) | 80.5 | |
| Done in S1 | 9 | 43 |
| Added since the plan: STORY-02.11 outbox hardening, 02.12 R-1, 01.10 Q29, 01.11 CI sharding; 02.06 and 03.03 split out of combined stories | +6 | about +25 |
| **Remaining after S1 (S2 to S9)** | **77.5** | **about 340** (at 4.4 points per story; S1 averaged 4.8) |
| Of which Sprint 2 (planned today) | 10 | 41 |
| Of which S3 to S9 | 67.5 (includes 6 moved out of S2) | about 300 |

The release plan assumed S1 at 9.5 stories and 10 per sprint after it; the remaining load grew by about 6 stories (5 new enablers and changes, 2 splits, minus rounding) while the date did not move.

## 3. Forecast of G8-ready at the current velocity

Start of S2 is Wed 16 Dec. Remaining 77.5 stories (full scope, S9 included). Needed to keep Tue 19 Jan: 77.5 in 34 days = **2.3 stories per day**, or 2.3 times the S1 effective rate.

| Throughput (stories per calendar day from 16 Dec) | Basis | G8-ready |
|---------------------------------------------------|-------|----------|
| 0.69 | S1 raw, including the 4 lost days (pessimistic) | Wed 7 Apr 2027 |
| **1.0** | **S1 effective rate, one lane** | **Thu 4 Mar 2027** |
| **1.25** | **Planning value: S1 rate plus a modest gain from two developer slots** | **Tue 16 Feb 2027** |
| 1.5 | Two lanes each at about 0.75 (optimistic, build lock and memory guard limit it) | Sat 6 Feb 2027 |
| 2.0 | Two lanes each at the full S1 rate (not shown by any data) | Sun 24 Jan 2027 |

**Projection: Tue 16 Feb 2027 at the planning value, range 6 Feb to 4 Mar. Tue 19 Jan is not reachable at full scope** on any rate S1 has shown. The two escalation triggers in the release plan have fired: projected G8-ready later than 19 Jan, and the scope per sprint has grown. The S2 midpoint (21 Dec) is the first check of the two-lane assumption; the figures are only as good as that one data point. Overheads that are real but not in the rate: fix-forward stories and red `master` (3 in S1), the holiday period has no effect on the agent team but Santhosh's review replies may be slower (non-blocking, D-003).

Calendar-bound dates that move with the choice (Santhosh and the team): H4 data files (22 Dec), H5 dietitian sign-off (target 15 Jan), H6a backups (6 Jan) and H6b Sentry and bypass (13 Jan) are earlier than the S5 to S9 work they feed. With a later G8 they stay as they are (they only gain slack) except H5, which can move with the dietitian.

## 4. Options (consequences; no recommendation is a decision)

### Option A: keep Tue 19 Jan, move named scope to v1.1
The ladder in the release plan (L1 and L2) saves 10 stories, too few. To reach about 1.8 stories per day (the rate needed for 60.5 remaining) the moves would have to be about 17 stories:

| Move to v1.1 | Stories (about) |
|--------------|-----------------|
| L1: CAL-05 Today button, CAL-06 keyboard and bottom-sheet picker, LOG-UI-05 tabular numbers, LOG-UI-08 coloured Remaining | 2 |
| L2: LOG-13 review list, LOG-09 picker with remembered choice, FDB-13 shared food editor (**weakens the primary outcome**) | 8 |
| The four S9 FRs kept by D-011 (LOG-20 meal chooser, LOG-15 copy yesterday, LOG-UI-09 ring, UI-CAP-02 joiner rules) (reverses D-011) | 3 |
| UI-CAP-01, 02, 03 title-case stories 01.07 and 01.09 | 2 |
| AUTH-05 change password and sign out other sessions (02.08), CAL-01 calendar picker (part of 06.11) | 2 |
| **Total** | **17** |

- Result: 60.5 stories in 34 days = 1.8 per day. **Still above any rate S1 shows (1.0)**; reaches 19 Jan only if two lanes both run at about 0.9. At 1.0 the date is still Mon 15 Feb, at 1.25 Tue 2 Feb.
- Consequences: the primary outcome (type a meal, review it, see Remaining) is weakened by L2; D-011 is reversed against Santhosh's own decision; v1.1 grows by 17 stories; quality is not reduced (every story still gets four reviews and full QA). **Not credible on current evidence**; shown because the question was "keep 19 Jan".

### Option B: move the date, keep full scope
- G8-ready **Fri 19 Feb 2027** (planning value Tue 16 Feb plus 3 days of buffer); range 6 Feb to 4 Mar; re-forecast at 21 Dec and 23 Dec.
- Consequences: no scope change, no change to v1.1; about 31 more days than 19 Jan; Santhosh's launch to invited testers and H5/H6 timing move later; the release plan, risk register (RISK-001) and decision log need one update; S9 stays a short sprint and absorbs overflow, so a further slip of up to about 4 days is covered inside the date.

### Option C: hybrid, a later date and the low-regret moves only
- Move to v1.1 now: L1 (2), the four S9 FRs (3), 01.07 and 01.09 (2) = **7 stories** (none of them in the primary outcome; the S9 move reverses D-011 and needs Santhosh's decision).
- Remaining 70.5 stories: Wed 10 Feb at 1.25 (Mon 1 Feb at 1.5, Thu 25 Feb at 1.0). **Target Fri 12 Feb 2027.**
- Consequences: about 7 days earlier than B for 7 stories less; the diary loses the ring, copy yesterday and the meal chooser at first release (the quick-add and review path stays); L2 and the primary outcome are untouched. L2 (8 stories) remains held in reserve at a later checkpoint.

## 5. What the team needs from Santhosh on Thu 17 Dec
1. Choose A, B or C (or another date), or ask for the S2 midpoint (Mon 21 Dec) before deciding.
2. If A or C: confirm the named moves, including reversing D-011 for the S9 stories. Product-manager re-plans scope; master records the decision.
3. Master updates the release plan, RISK-001, RISK-015 and the decision log (not the scrum-master's files).

Open inputs that change the numbers: the S2 midpoint (first read of two-lane velocity), QA's CI forecast per engine (architecture section 9.2), the sizing of S3 stories not yet written (about 4.4 points per story is an assumption), and Santhosh's reply times on customer reviews (non-blocking).
