# Sprint 01 Plan

| Field | Value |
|-------|-------|
| Dates | **Thu 3 Dec 2026 to Sat 12 Dec 2026** (review package and preview on Sat 12 Dec). Start moved forward from Tue 8 Dec on Santhosh's instruction, recorded as D-014 (master); release plan v0.6 §3 still shows Tue 8 Dec and is not edited here. End date and all later dates are unchanged, so S1 now has 8 working days instead of 5 |
| Sprint goal | A tester opens the preview, creates an account (18+ only) and logs in on phone or laptop, and lands in the real Nutrelia app shell on an empty Diary page |
| Method | agile-customer-review, non-blocking customer review (D-003); Jira sprint "NUT Sprint 1" (id 38), label `sprint-01` |
| Capacity assumption | No velocity history. One developer agent, quality loop per story (4 peer reviews + full QA). Ceiling is the rule of 10 stories; **9 stories, 43 points** are committed (points are relative, Fibonacci, set by the scrum-master). Release plan size for S1 is about 9.5 stories. 43 points is above a comfortable first-sprint load, so the cut order below is agreed now. The first real velocity comes from this sprint and feeds C8 |
| Facilitator | scrum-master |
| Jira | Sprint 38 started 2026-12-03 (end 2026-12-12). Stories NUT-11..NUT-19 under EPIC-01 (NUT-2), EPIC-02 (NUT-3), EPIC-03 (NUT-4); sub-tasks NUT-20..NUT-72; all in sprint 38 with labels `ai-delivery`, `aiid-STORY-NN.MM`, `sprint-01`, `agent-scrum-master`. Stories are Ready For Dev (DoR validated) |

**DoR validated (2026-12-03):** the product-owner validated NUT-11..NUT-19 as READY (verdicts on each story; NUT-1 comment 13873) and the scrum-master moved all nine to Ready For Dev; the Status column below reads Ready.

## Committed Stories (in execution order)

| # | Story | Jira | Points | Depends on (blocked by) | Critical path | Status |
|---|-------|------|--------|------------------------|---------------|--------|
| 1 | STORY-01.01 Project setup and CI (enabler) incl. security headers (AC-8) | NUT-11 | 8 | none (docs PR #1 merged to `master`, bc1aee4) | Yes | Ready |
| 2 | STORY-01.02 Prisma, Neon, first migration, `vercel-build` (enabler) | NUT-12 | 3 | 01.01 | Yes | Ready |
| 3 | STORY-01.04 Design tokens and base components (DS-01) | NUT-14 | 5 | 01.01 | Yes | Ready |
| 4 | STORY-01.05 Responsive app shell and empty Diary page (DS-01) | NUT-15 | 5 | 01.04 | Yes | Ready |
| 5 | STORY-02.01 Register with password rules and strength meter (AUTH-01, 02) | NUT-17 | 8 | 01.02, 01.04, 01.05 | Yes | Ready |
| 6 | STORY-01.03 Email transport config (enabler) | NUT-13 | 3 | 01.02, 01.04 | No (slack item) | Ready |
| 7 | STORY-02.02 Log in by ID or email, log out, demo accounts (AUTH-10, 11) | NUT-18 | 5 | 02.01 | Yes | Ready |
| 8 | STORY-03.01 18+ gate on date of birth (PROF-04) | NUT-19 | 3 | 02.01, 02.02, 01.05 | Yes | Ready |
| 9 | STORY-01.06 Four-width checks and accessibility baseline (DS-01) | NUT-16 | 3 | 01.05, 02.02, 03.01 | Yes (tail) | Ready |

**Total committed:** 43 points / 9 stories (ceiling 10 stories).

Critical path: 01.01 -> 01.02 -> 01.04 -> 01.05 -> 02.01 -> 02.02 -> 03.01 -> 01.06. Story 01.03 hangs off 01.02 and 01.04 and nothing else in S1 depends on it. The single developer agent runs the sequence above; the release plan's "parallel" hint (shell || register) is not used because 02.01 needs the Diary route and the shell. Where a second branch is possible after 01.04 (01.03 || 01.05), the orchestrator may merge in either order.

**Combined FRs.** AUTH-10 and AUTH-11 (0.5 + 0.5) are one story (02.02, with log out and demo accounts). PROF-04 (0.5) stays its own story because it changes the registration transaction and needs a spike (03.01). DS-01 is three stories as the epic planned (tokens, shell, checks).

## Working screens shown at sprint end (review package, Sat 12 Dec)

| Screen | What the tester does | Story |
|--------|----------------------|-------|
| App shell, Diary page (empty) | Open the preview: side menu on laptop, icon rail on tablet width, bottom bar on phone; light and dark | NUT-15 |
| SCR-02 Register | Create an account with User ID, email, date of birth, password; see the strength meter; try an under-18 date and a weak password | NUT-17, NUT-19 |
| SCR-04 Log in | Log in with User ID or email in any case, or with a seeded demo account; log out from the user card or the More tab (phone) | NUT-18 |
| SCR-24 Not found / error | Open a bad date in the URL | NUT-15 |
| `/dev/outbox` test mailbox (preview only) | Empty list with "No messages yet"; verification mail starts in S2 | NUT-13 |

Preview needs Santhosh's H1 (fork, Vercel, Neon; asked for Fri 4 Dec because the sprint started early, latest Sat 12 Dec) and H2 (Preview env vars incl. `PREVIEW_DEMO_PASSWORD`; Thu 10 Dec). If the preview is not ready the review package falls back to a local build of the named `master` commit (RISK-008).

## Stretch Stories
None. If everything is done early, the next story is STORY-01.07 `toTitleCase()` (S2 candidate 1, small, no dependency on S1 outputs beyond 01.01).

## Cut order if capacity runs short (decided now, checked Thu 10 Dec) - **NO LONGER APPLICABLE: no cuts, D-021 (2026-12-10)**
1. STORY-01.03 email transport moves to S2 (nothing in S1 needs it; S2 AUTH-03 needs it first thing, so it becomes S2's first story and S2 loses one slot).
2. STORY-01.06 keeps AC-1, AC-2, AC-7 (matrix + axe in CI); AC-4, AC-5 (keyboard, reduced motion) move to S2.
3. STORY-02.01 common-password list (AC-3) and meter polish (AC-4) move to a follow-up at the head of S2 (stated in the story).
Any move is a product-owner decision and is logged; no silent drop. The sprint goal still holds after steps 1 and 2.

## Risks to the Sprint Goal

| Risk | Mitigation | Owner |
|------|------------|-------|
| 43 points is more than a first sprint should hold; no velocity data | Cut order above; mid-sprint check Thu 10 Dec; 01.03 is off the critical path; points feed the C8 re-forecast | scrum-master |
| STORY-02.01 is the heaviest story (Better Auth is young, ADR-002) | Spike on day one; pinned version; reviewer-security on every auth story; cut line stated in the story | developer, reviewer-security |
| STORY-03.01 atomic user + profile write may not be possible inside Better Auth | Half-day spike; fallback is age check first plus compensating delete with a test; architect informed | developer, solution-architect |
| H1/H2 not done on time (RISK-008) | Remind Santhosh Fri 4 Dec (H1) and Wed 9 Dec (H2) via orchestrator; fallback to local build named in the review package | orchestrator, Santhosh |
| CI minutes (RISK-014, issue #3) | PR-only triggers, path filters, Chromium-only on PRs (in STORY-01.01) | developer |
| `proxy.ts` CSP nonce interacts with the theme script and Next.js inline scripts | Report-only fallback in STORY-01.01 note; theme provider receives the nonce (STORY-01.04) | developer |
| ~~Docs PR #1 not merged, so story branches have no base~~ | **Closed 2026-12-03:** PR #1 merged to `master` (bc1aee4) | orchestrator |
| Sprint started 5 days early with an unchanged end date; H1/H2 and the F-07 standards update now land inside the sprint | H1 reminder moved to Fri 4 Dec; master closes F-07 now (see Issues for other roles) | orchestrator, master |

## Mid-sprint check 10 Dec (C14), scrum-master, 2026-12-10
Status (Thu 10 Dec): **Done** NUT-11 (8), NUT-12 (3) = 11 pts. **In QA** NUT-14 (5), round-2 reviews passed, story gate expected Thu 10 or Fri 11 Dec. **Not started** NUT-15 (5), NUT-17 (8), NUT-13 (3), NUT-18 (5), NUT-19 (3), NUT-16 (3) = 27 pts, order NUT-15, 17, 13, 18, 19, 16 (NUT-13 needs NUT-14). Through the story gate: **2 of 9** stories (11 of 43 pts); 3 / 16 pts once NUT-14 passes.

**Days lost:** 4 calendar days (6 to 9 Dec; Thu 10 Dec resumed). The run paused on Sun 6 Dec and the machine was shut down; this is an environment interruption, not a quality loop or spike overrun.

**Measured throughput:** about 1 to 2 working days per story through dev, 2 review rounds and QA (3 stories over roughly 6 working days; about 2.7 pts per working day). Only 3 stories, and S1 opened with the heaviest enablers, so treat as a wide range until C8.

**Trigger:** RISK-015 "fewer than 3 stories through the story gate by Thu 10 Dec" **has fired** (2 so far). Not a quality problem; it is the lost days plus the 43-point load.

**Revised S1 finish for the remaining 6 stories at full quality** (single developer, QA and reviews overlapping the next story, start Thu 10 Dec): 1 day per story gives **Wed 16 Dec**, 2 days per story gives **Mon 21 Dec**; planning value **Fri 18 Dec**. S1 therefore closes **Wed 16 to Mon 21 Dec**, i.e. 4 to 9 days after the planned Sat 12 Dec. On Sat 12 Dec the review package can show NUT-11, 12, 14 and probably NUT-15 (shell, empty Diary) only; the sprint goal (register, log in, 18+ gate) is **not** reachable by 12 Dec.

**Impact on S2:** S2 cannot start Sun 13 Dec. Two gates: S1 stories still occupy the developer until 16 to 21 Dec, and Santhosh's H3 (Resend setup) must be complete before S2 starts (NUT-13 / AUTH-03 depend on it). Earliest realistic S2 start **Thu 17 to Tue 22 Dec**. C8 on Thu 17 Dec is meaningful only as a re-forecast on S1 actuals (S2 will not be finished by then); suggest C8 is held 17 Dec on S1 data and repeated at the S2 midpoint.

**Impact on G8-ready (Tue 19 Jan 2027):** shifting S2 to S9 by 4 to 9 days alone gives about **23 to 28 Jan** if sprints of 10 stories in 5 days still held. They have not: the plan needs about 72 more stories in the 31 days from 19 Dec (about 2.3 stories per day), against 0.5 to 1 story per day measured. On current evidence **19 Jan is not reachable at full scope and quality**. This meets the RISK-001 / C8 blocker-level escalation trigger early; final figures wait for the 17 Dec re-forecast.

**Cut-order options from this plan: REJECTED by Santhosh, D-021 (no cuts; all 9 stories stay in S1 at full ACs; S1 accepted to end Wed 16 to Mon 21 Dec; 19 Jan stays open until the C8 re-forecast on Thu 17 Dec). Kept for the record only:**
| Option | Effect | Saves (est.) | Sprint goal |
|--------|--------|--------------|-------------|
| 1. NUT-13 (3) to S2 | S1 = 8 stories / 40 pts, S2 loses a slot (NUT-13 becomes its first story, needs H3) | 1 to 2 days: S1 end **Tue 15 to Sat 19 Dec** | Holds |
| 2. NUT-16 AC-4/5 (keyboard, reduced motion) to S2 | AC-1, 2, 7 stay | about 0.5 day | Holds |
| 3. NUT-17 AC-3/4 (common-password list, meter polish) to S2 | Follow-up at head of S2 | about 0.5 to 1 day | Holds |
All three together: S1 end about **Mon 14 to Thu 17 Dec**. No review, QA or test is reduced by any option; only story or AC scope moves, and the moved work adds to S2 and later load (RISK-001). Scope beyond this ladder (release plan L1 to L3) is for product-manager and Santhosh at C8.

**For master to update (risk-register and decision-log are not mine to edit):** RISK-015 trigger fired, restate P (2 to 4 suggested, score 12) with cause "4 days lost plus load"; RISK-001 note: measured 0.5 to 1 story per day vs about 2.3 needed, G8 19 Jan at risk, early C8 escalation; decision-log entry for S1 end-date slip, S2 start (H3 gate) and the moved C8 basis; RISK-008: H3 status (H1 and H2 were Done on 3 Dec, D-016); record C14 as done.

## Re-forecast checkpoint C8 (Thu 17 Dec, end of S2)
The scrum-master states the projected end date against Tue 19 Jan 2027 from actual throughput:
- Inputs: stories and points through the story gate in S1 (12 Dec) and S2 (17 Dec); average review loops per story; defects found in QA; carried-over stories.
- Method: velocity in stories and points; S3-S8 hold 9 to 10 stories each (59 FRs, about 80.5 stories); projected finish = remaining stories / observed stories per sprint, plus S9.
- Triggers for a blocker-level escalation to `master` and Santhosh (no silent slip): projected G8-ready later than Tue 19 Jan, or S1+S2 together complete fewer than 16 of the 19 planned stories. Cut ladder L1 and L2 are in release plan §4; F-04 (backup job, H6 date) is re-checked at the same time.
- The report is a Jira comment on NUT-1 plus a short section appended to `docs/05-backlog/sprint-02-plan.md`.

## S2 candidates (Sun 13 to Thu 17 Dec; one line each, not yet written in full)

| # | Candidate | Note |
|---|-----------|------|
| 1 | STORY-01.07 `toTitleCase()` applied on save (UI-CAP-01, 03) | pure utility, tested |
| 2 | STORY-01.08 Observability (request IDs, redacting logger, Sentry, alert test) | H6 for Sentry is 13 Jan; logger and request ID first |
| 3 | STORY-02.03 Email verification (AUTH-03) | 24 h link; `EMAIL_UNVERIFIED`; finishes the uniform register response (AS-SM-02); needs 01.03 and H3 (15 Dec) |
| 4 | STORY-02.04 Forgot and reset password (AUTH-04) | single-use 30-min link, uniform response |
| 5 | STORY-02.05 Login rate limit and reserved User IDs combined (AUTH-06 + AUTH-12) | combined per F-09; closes AS-SM-04 |
| 6 | STORY-02.07 Consent notice and privacy policy draft (enabler) | `consent_version`, `consent_at` at sign-up |
| 7 | STORY-03.02 + 03.03 Health disclaimer and BMI function combined (PROF-03 + PROF-01) | combined per F-09 |
| 8 | STORY-03.04 Constants summary for the dietitian (enabler, D-008) | one page from config |
| 9 | STORY-06.01 Diary page with four empty meal cards (LOG-01 part 1) | uses the S1 route and shell |
| 10 | STORY-06.02 Meal subtotals (LOG-01 part 2) | |

S2 is full at 10 stories; any S1 carry-over displaces a candidate and is decided by the product-owner at the Thu 17 Dec check. Also flagged for S2: the SCR-04 "Forgot password" link, SCR-03 Check email, SCR-20 Security tab entries in the user card and More page.

## Note on later dates (2026-12-03, scrum-master, for a master decision)
The early start (D-014) adds 5 calendar days to S1 only. Dates for S2 onward, C8 (Thu 17 Dec) and G8-ready (Tue 19 Jan 2027) are deliberately not moved. Reason to consider pulling forward: if S1 clears its story gates before Sat 12 Dec, S2 could start earlier and G8-ready could gain slack. Not recommended yet: there is no velocity data, and the post-S1 customer review (non-blocking, D-003) is on Sat 12 Dec. Recommendation: master reviews at the Thu 10 Dec mid-sprint check and, if NUT-11..NUT-15 are Done by then, decides whether S2 may start early. No dates change until that decision.

## Impediments

| ID | Description | Impact | Owner | Action | Target date | Status |
|----|-------------|--------|-------|--------|-------------|--------|
| IMP-S1-01 | H1: Santhosh's fork, Vercel project and Neon integration not yet confirmed | No preview on 12 Dec; first Vercel build fails until STORY-01.02 merges (expected) | Santhosh | Confirm by Fri 4 Dec (sprint started Thu 3 Dec, D-014); orchestrator reminds | Fri 4 Dec (latest Sat 12 Dec) | Closed (Done 3 Dec, D-016; build confirmation pending first Vercel build and S1 review) |
| IMP-S1-02 | H2: Preview env vars (`BETTER_AUTH_SECRET`, `RATE_LIMIT_HMAC_SECRET`, `PREVIEW_DEMO_PASSWORD`, `APP_ENV`, `EMAIL_TRANSPORT`), Vercel Authentication | Register/login cannot run on the preview | Santhosh | Enter in Vercel Preview env (architecture §9.5, action 3) by Thu 10 Dec | Thu 10 Dec | Closed (Done 3 Dec, D-016) |
| IMP-S1-03 | Docs PR #1 must be merged into `master` before the first story branch | Developer has no base branch | orchestrator | Merged to `master` (bc1aee4) | Thu 3 Dec | Closed |

## Assumptions made while planning (for product-owner and others to acknowledge)

| ID | Assumption | Source of the gap |
|----|------------|-------------------|
| AS-SM-01 | Nav items appear as features ship: S1 shows Diary, then More (phone) with Log out; Foods (S4), Settings (S2), and the "Add food" menu button (S5) are not shown early | Architecture §12 rows 10, 11, A-ARCH-04; F-03 |
| AS-SM-02 | In S1 a duplicate email gets one generic message without saying the email exists; the uniform "Check email" behaviour of SCR-02/03 comes with AUTH-03 in S2 | UX SCR-02 vs EPIC-02 story 1 (S1 lands on Diary, no verification yet) |
| AS-SM-03 | Server dates use `DEFAULT_TIME_ZONE = Asia/Kolkata` until `profile.time_zone` exists (S3) | Architecture §5.1 has the column but onboarding is S3 |
| AS-SM-04 | No login lockout on the S1 preview (AUTH-06 is S2); accepted because data is synthetic only | PRD sprint allocation |
| AS-SM-05 | SCR-04 is built without "Keep me signed in" (AUTH-07 is v1.1); SCR-02 has no disclaimer or consent checkbox until S2 | PRD FR table |

## Issues for other roles (found while preparing S1; nothing was edited)

| For | Issue |
|-----|-------|
| product-owner | `src/proxy.ts` security headers and CSP (architecture C15, §8, NFR-03) have no story in EPIC-01; placed in STORY-01.01 as AC-8 (+3 points). Confirm or move. Also confirm AS-SM-01..05 and that S1 stands at 9 stories / 43 points |
| solution-architect | Better Auth + `profile` atomic write (STORY-03.01) and the choice of common-password list source and licence (STORY-02.01) need a decision; the preview seed and `/dev/outbox` are not yet shown in a story-level diagram (not blocking) |
| ux-expert | F-03 acknowledgement (v1.0 bar and tabs). The test-version banner copy (NFR-20) and the empty Diary text are draft strings in `en.json`; UX may refine. SCR-02 under-18 block message is used verbatim |
| qa-engineer | Test design for S1 can start when stories are Ready; `e2e/**` harness is created by the developer in STORY-01.06 and then owned by QA |
| master | F-07 (coding-standards §10 update and D-012 wording) was due before S1 start (now Thu 3 Dec, D-014; do as soon as possible, not a blocker for 01.01); stories cite D-012 and UX §7 as the authority until it is done |
| coding-standards owner | `coding-standards.md` §10 SQL examples (`food_log`, `personal_food`) and colour examples are stale; STORY text tells the developer UX §7 / ADR-003 win |

---
# Sprint 01 Review & Retrospective  _(completed at sprint close)_
## Outcome
Planned vs completed, sprint goal met? (Y/N + why)
## Metrics
| Metric | Value |
|--------|-------|
| Velocity | |
| Avg cycle time per story | |
| Avg review loops per story | |
| Findings by severity (review) | |
| Defects found in QA (by severity) | |
| Escaped defects | |
## Demo Notes
## Retrospective
| Went well | To improve | Action (owner, due) |
|-----------|-----------|---------------------|
**Improvements to agents / templates / standards:**
