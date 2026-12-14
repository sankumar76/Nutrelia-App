# Project State Ledger

> Single source of truth for where the project stands. Maintained by `orchestrator`
> (progress) and `master` (gate decisions). Every agent reads this first.

## Summary

| Field              | Value                    |
|--------------------|--------------------------|
| Project            | Nutrelia                 |
| Intake key         | [NUT-1](https://sankumar76.atlassian.net/browse/NUT-1) |
| Size class         | L (30+ stories, new platform, personal health data, external food sources) |
| Delivery profile   | lean · mode: jira+github |
| Delivery method    | agile-customer-review (10 stories per sprint; customer reviewer: Santhosh) |
| Automation         | full · HUMAN_APPROVAL_POINTS none (D-003, 2026-12-03) · customer reviews non-blocking · merge policy all-auto |
| Docs branch / PR   | Inception [PR #1](https://github.com/sankumar76/Nutrelia-App/pull/1) merged (bc1aee4, 2026-12-03); sprint-start docs `docs/NUT-1-sprint-01-start` |
| Current phase      | Sprint 1 in progress (story cycle) |
| Last gate passed   | G4 CONDITIONAL GO (lean G3+G4, attempt 1, 2026-12-03; open C8, C15–C17; C13 closed by PR #6, C14 closed 2026-12-10) |
| Next gate          | Story gates (G5–G7) for NUT-11..19; CR after Sprint 1 (non-blocking) |
| Release target     | v1.0 G8-ready **Tue 19 Jan 2027** (D-011); S1 from Thu 3 Dec (D-014), S2–S8 dates unchanged + short S9 (16–19 Jan); 59 FRs v1.0 (~81 stories), 69 v1.1, 3 Later (131 total) |
| Current sprint     | Sprint 1 active (from Thu 3 Dec, D-014; planned end Sat 12 Dec, now **Wed 16 – Mon 21 Dec**, D-020; S2 after S1 closes and H3; Jira "NUT Sprint 1" id 38) |
| Overall health     | 🔴 Red — schedule: G8 19 Jan not reachable at full scope on current evidence (RISK-001 20 🔴, D-020). Santhosh: no cuts, all 9 S1 stories at full ACs, S1 end 16–21 Dec accepted (D-021); 19 Jan question open until C8 (Thu 17 Dec) |
| Last updated       | 2026-12-14 ~03:50 by orchestrator (STOPPED on a hard blocker: permission denial on the NUT-18 QA report rewrite; QA ACCEPT recommended, not recorded; NUT-19 + NUT-16 wait for the NUT-18 merge) |

## ▶ Resume point (updated 2026-12-14 ~03:50, STOPPED on a hard blocker)

- **Blocker RULED 2026-12-14 (Santhosh, relayed by the coordinator):** QA may finish the report with the Edit/Write tools only; the run resumed. Original blocker text follows for the record.
- **Blocker (needs Santhosh, NUT-1 14982):** the permission system **denied** QA's single Bash command that rewrites `docs/07-qa/NUT-18-test-report.md` (truncate at "## 8. Defects" with head, append new §8/§9 via heredoc to `.claude/tmp/report-head.md`, `cp` back, `rm` the scratch file). Per Santhosh's rule nobody split, rephrased or redid it (not with the Edit tool either). **Santhosh:** approve that command or allow QA to edit that file, then say "resume".
- **State at stop:** no subagent running, no node process, lock free, queue empty. All work committed and pushed (no force).
- **Branch heads (all pushed):** master **8ff71a3** · feat/NUT-18-login-logout **0b5c117** (PR #76; CI green) · qa/NUT-18-test-design **f64508b** (WIP report commit on top of 0829901; report inconsistent: §8 still says DEF-022 open, §9 stale, "Round 2 (WIP)" block at the end, §4 placeholders `RERUN_PENDING`/`RERUN_RESULT`) · feat/NUT-19-age-gate **ffcd8b9** (no PR) · feat/NUT-16-four-width-a11y **5214d1e** (PR #71 draft, body/Dev Record rewritten) · ledger docs/NUT-1-status-sprint-01-c.
- **Done in Sprint 1:** NUT-11, NUT-12, NUT-13, NUT-14, NUT-15, NUT-17.
- **Merge order:** NUT-18 → NUT-19 → NUT-16.
- **Next steps (resume here, once the blocker is ruled):**
  1. **NUT-18 QA finish (short pass, same QA agent context lost: brief a new qa-engineer).** Evidence is complete: the Chromium run at the same code (761 pass, 0 unexpected); Firefox and WebKit at 0b5c117 (1,556 tests, 1,173 pass, 382 skipped by design, 1 timeout, `nut-15-qa-no-sideways-scroll.spec.ts:24` dark Firefox 35.3 s, which passed on a 1-worker re-run, 12/12, log `wt-nut18-qa/.claude/tmp/r2-e2e-rerun.log`); NUT-18 e2e passes in Chromium 130, Firefox 123, WebKit 121, with 0 failures; DEF-022 AC5-03 passes 23/23 per engine; Vitest 2,643/0. NUT-95 is Done (14980) and #73 is closed. **QA recommends ACCEPT** (not yet recorded). Remaining: fix §4 placeholders + §8/§9 + remove WIP block, commit, merge qa branch into the story branch, push, PR #76 + Jira NUT-18 comments.
     - **Then story gate:** reviews round 2 all AWC (perf AWC round 1); open Minor STD-12 = QLT-11 (optional / STORY-01.08); SEC-01 accepted under C48 → call **master** (conditions pending). Squash `feat(auth): log in and log out with case-insensitive IDs (AUTH-10/11) [NUT-18]`, watch the master run, housekeeper.
  2. **NUT-19** (developer, wt-nut19-dev, ffcd8b9): **DEF-021 verified in chromium/firefox/webkit** (NUT-19 14979). Targeted e2e 331 pass / 12 fail (load timeouts: 1 chromium, 1 firefox, 10 webkit DEF-023 family; re-run in the post-merge run) / 80 skip; tsc, lint, unit 892 + 209 green; /register 201,744 B = 197.0 KiB (unit question for #35). Dev Record draft at `wt-nut19-dev/.claude/tmp/pr19-body.md`. After NUT-18 merges: merge origin/master, T5 seed, full loop, PR, In Review; then 4 reviews + QA (design 8e090ea; QA reviews the three NUT-17 expectation edits).
  3. **NUT-16** (developer, wt-nut16-dev, 5214d1e, PR #71 draft): round 1 complete (NUT-16 14981): tsc 0, lint clean, unit 2,029 + 10 load-timeout files green on re-run, locked build ok, e2e 364/0/8 on 3 browsers. Fixes in 18a2442 + 5214d1e; PRF-02 → architect; SEC-02 → auth rows. After NUT-18 and NUT-19 merge: merge master (keep the per-browser `ci.yml` split over NUT-18's 35-min stopgap), /login + /more rows, Log in tab order, DOB stop on /register, SEC-02 signed-out check, loop, PR ready; round 2 re-review (standards, quality, performance) on the delta; then QA (design 8dfba18).
  4. After all Sprint 1 stories: sprint/01 integration, C51 signed-in Diary Lighthouse (before the package), sprint review package (product-owner adds the C47/C48 perimeter lines and the D-032 interim), the **CR stop**, PR #31 docs merge.
- **Batched docs follow-ups:** C49 done (NUT-97, STORY-02.05, 20 ACs, label sprint-02, not Ready: estimate + S2 plan with C8); D-030 AC done (NUT-98, STORY-02.11 Preview outbox hardening, AC-4; open: AC-4 copy from PM/UX, PO DoR). Not started: solution-architect PRF-02 CI time budget (NUT-16, RISK-014) with C38/C41. Note: the PO cited OQ-ARCH-13 as open for the sign-up limits (A-ARCH-13); D-030 closed OQ-ARCH-13, so the limits question goes to the PM with C8.
- **Decisions to date:** D-027..D-032 (see the decision log); none new this run.
- **For Santhosh (housekeeping, D-029 follow-on):** unchanged; see housekeeping-log 2026-12-14 entry. Candidates to remove after confirming they are in master: worktrees wt-nut17-dev, wt-nut17-qa, wt-nut13-qa; branches feat/NUT-17-register, qa/NUT-17-automation, qa/NUT-17-test-design, qa/NUT-13-test-design, qa/NUT-15-automation, qa/NUT-15-test-design; rule on qa/NUT-91-def-018 (c7b5035).
- **Process notes for Santhosh:** (a) 2026-12-14 permission denial above (QA, report rewrite) — not worked around. (b) Earlier: the NUT-19 developer's split-command lock-ticket removal on 2026-12-13, still for your review. (c) Lock FIFO worked this run; the 2-worker load causes WebKit/Firefox 30 s timeouts that pass on 1-worker re-runs (DEF-023 family).
- **Pending security-scan items (do not drop):**
  - **Login brute force (NUT-18) and sign-up throttle (NUT-17):** ruled by master in D-032 (NUT-17 story gate, e8d854e): accepted under D-013 with **C48 / HS-5** (no reachable deployment without Vercel Authentication; C47 re-confirmation before each fork sync; generated demo password ≥16 chars; lifts only when the sign-up throttle and AUTH-06, per account and per IP, are on `master`). C49: product-owner puts both throttles in the S2 backlog by Thu 17 Dec.
  - **`/dev/outbox` exposure (NUT-13, post-merge):** ruled by master (D-026, gate-log "NUT-13 post-merge addendum 1"). The finding is Major from STORY-02.03; nothing is exposed today. Conditions: C42 amended, C45 (synthetic recipients only, #67), C46 (`DEV_PAGES_KEY` gate on `/dev/*`, #68), C47; hard stops HS-1 to HS-3. Architecture v1.0.9 (f8da4d3) specifies C45, C46 and C42. The scrum-master writes the EPIC-02 "Preview outbox hardening" enabler before STORY-02.03.
  - **Preview protection (D-031, 2026-12-13, replaces D-027):** Santhosh confirmed Vercel Authentication ON (Standard Protection), with no automation bypass, Shareable Links or Protection Exceptions; OQ-SEC-PM-1 closed. Mail-sending code may reach the preview **without C46**, but **C45 (#67) and the C42 purge must be on `master` first**. C46 (#68) is still required before any bypass, Shareable Link or Exception, and by Wed 13 Jan at the latest (HS-3 unchanged). C47 now means Santhosh re-confirms the protection line in every review package and before each fork sync with mail code. **New HS-4:** Standard Protection does not cover production domains, so nothing goes to Production (`release`) and no custom domain is added before G8 GO and his approval. RISK-020 → 8. Gate-log "NUT-13 post-merge addendum 2"; commit 2c89c91.
- **Integration rule (no force pushes):** integrate pushed branches by `git merge origin/master` (or the parent story branch), never by rebase.
- **Developer slots:** at most 2 developer worktrees active at once. On resume: NUT-19 (e2e verify) and NUT-16 (e2e + rows), and NUT-18 only if QA or the gate needs a fix.
- **Ledger home:** this file and `docs/00-governance/*` live on `docs/NUT-1-status-sprint-01-c` (draft PR #31), worktree `C:/Users/sanku/Documents/Nutrelia App-worktrees/wt-status`. Story PRs do not carry these files.
- **#58 tech debt** collects STD-27/28, QLT-14, SEC-10, NUT-13 QLT-R3-01, PRF-07/08. **#61** collects the NUT-13 gate items.
- **External PR #54** (fork Beehtrix): closed with a note, not merged (D-028). #53 = our DEF-012 (NUT-85), fixed in-house under C37.
- **Open conditions:** C29 (DEF-005 → STORY-03.08 S3), C30 (SEC-02 → first Checkbox in a production form, S2; SEC-07 → first overlay, likely STORY-03.05), C31 (PRF-01 #35 by first S2 gate; PRF-02 Toaster in NUT-15), C32 (CLS/LCP at NUT-15), C33 (UX close-button ruling), C34 (QA spec sizes, 17 Dec), C35 (#44), C8 (re-forecast Thu 17 Dec), C23. #45 (/dev/fail, global-error → STORY-01.08 S2; H6b depends on it). #41 tech debt. #20 housekeeping script (follow-up).
- **Do not start Sprint 2** until Santhosh completes H3 (Resend, guide Part 7).
- **Do not touch:** `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/` (user's own files).
- **Schedule:** Sprint 1 slip recorded (D-020). **Santhosh: NO CUTS (D-021, NUT-1 14662)**: all 9 stories stay in S1 at full ACs; S1 ends Wed 16 to Mon 21 Dec; 19 Jan question open until C8 on Thu 17 Dec (scrum-master). S2 only after S1 closes and H3 is done.

## Request (G0 Intake)

- **Problem statement:** Logging Indian meals in existing trackers is slow and their food data is messy and duplicated. Nutrelia lets users log meals in free text (e.g. `Chapathi 2, Dal 1 cup`), see calories and macros against personalised targets, log activity, import MyFitnessPal diaries and share their diary with friends.
- **Sponsor:** Santhosh (MD) — delivery lead and customer reviewer.
- **Desired outcome:** See `REQUIREMENTS.md` §1.1 goals 1–5 (fast free-text logging, editable calculated targets, clean de-duplicated public + personal food DB, activity and net calories, friend sharing).
- **Known constraints:** Stack per `CLAUDE.md` §1 (TypeScript, Node 24, Next.js App Router, Tailwind + shadcn/ui, Postgres on Neon via Prisma); lowest-cost hosting (Vercel free + Neon free); DPDP Act 2023 / GDPR baseline; users 18+; agents never deploy.
- **Inputs provided:** `REQUIREMENTS.md` (requirement catalogue / PRD draft v1.0), `Nutrelia – Product Requirements Document.docx` (PRD draft), approved UX `docs/03-ux/ux-spec.md` v0.6 + `docs/03-ux/review-notes.md` + `docs/03-ux/wireframes/` (approved by Santhosh 2026-11-19 — input, not to be redone).

## Phase Progress

| Gate | Status       | Date | Decision ref |
|------|--------------|------|--------------|
| G0 Intake               | ✅ Passed (orchestrator check, lean) | 2026-12-03 | NUT-1 |
| G1 Discovery            | 🟡 Conditional GO — decided with G2 (lean) | 2026-12-03 | gate-log G2 attempt 3 |
| G2 Product Definition   | 🟡 Conditional GO (attempt 3 on v0.5, after D-006..D-011; C1–C7 closed) | 2026-12-03 | gate-log G2 attempt 3; NUT-1 comment 13848 |
| G3 Solution Design      | 🟡 Conditional GO — decided with G4 (lean); all mandatory items pass (arch 59/59 FRs, 20/20 NFRs; UX 59/59; ADR-001..006) | 2026-12-03 | gate-log G4 attempt 1 |
| G4 Backlog Ready        | 🟡 Conditional GO (attempt 1; C9–C12 closed; open C8, C13–C17; D-012a, D-013; RISK-015 new) | 2026-12-03 | gate-log G4 attempt 1; NUT-1 comment 13878 |
| G8 Release Readiness    | ⏳ Pending | | |

## Story Board (current sprint)

| Story ID | Title | Status | Owner agent | G5 | G6 | G7 | Notes |
|----------|-------|--------|-------------|----|----|----|-------|
| STORY-01.01 · NUT-11 | Project setup and CI, security headers (8 pts) | Done (merged 45bc8c8) | qa-engineer | ✅ 74bd5f5; round 2 fixes 81b1173 | ✅ CONDITIONAL GO 2026-12-04 (round 2: 4 × APPROVE/AWC, 0 B/C/M) | ✅ CONDITIONAL GO (QA ACCEPT 8/8; DEF-001 Sev-3 → C18) | PR #9 may merge now; conditions C18–C21; gate-log "Story gate … NUT-11"; D-017 |
| STORY-01.02 · NUT-12 | Prisma, Neon, first migration, vercel-build (3) | Done (merged a0e600f) | — | ✅ 06ae229; fixes d6ef1b5 | ✅ CONDITIONAL GO 2026-12-05 (round 2: 4 × AWC, 0 B/C/M) | ✅ CONDITIONAL GO (QA round 2 ACCEPT 8/8; DEF-002/003 closed) | PR #24; D-018, D-019; C22–C28 |
| STORY-01.03 · NUT-13 | Email transport config (3) | Done (merged c58c952; master run 49034022774 green on retry) | orchestrator | ✅ a1ae841; round 2 4acb885, 25fcf09 | ✅ CONDITIONAL GO 2026-12-12 (round 2: 4 × AWC, QLT R3 AWC; 0 B/C/M) | ✅ CONDITIONAL GO (QA ACCEPT 9/9; DEF-015 closed, DEF-017 fixed, DEF-016 deferred C40) | PR #48 at 78f4a03; D-025; C40–C44; #61; merge after NUT-15 master run + C38 runner (P3) |
| STORY-01.04 · NUT-14 | Design tokens and base components, DS-01 (5) | Done (merged 731cac8) | — | ✅ 2d8960d; fixes c50c7ec; round 3 c65aa58 | ✅ CONDITIONAL GO 2026-12-11, attempt 2 (round 3: quality, standards, security AWC; 0 B/C/M) | ✅ CONDITIONAL GO (QA ACCEPT 9/9, all 3 browsers; DEF-004/006/007/008 closed; DEF-005 deferred C29) | Merged 731cac8, master run 48760655660 green; D-022, D-023; C29–C35; #41, #42 |
| STORY-01.05 · NUT-15 | Responsive app shell and empty Diary, DS-01 (5) | Done (merged c979b6c) | — | ✅ E1 at 4527b22 (lint 0, tsc 0; build + unit QA) | ✅ CONDITIONAL GO, converted 2026-12-12 (E1–E6, gate-log 4cdcbdb) | ✅ QA ACCEPT w/ conditions (1187/0 all browsers; DEF-009/010/014 verified; DEF-011/012/013 deferred C36–C38) | PR #46 squash c979b6c; master run 48999081055 green on retry (Firefox chunk-load warning on attempt 1 → QA logs) |
| STORY-01.06 · NUT-16 | Four-width checks, a11y baseline, DS-01 (3) | Changes Requested (round 1 fix pass; PR #71 draft) | developer | ✅ 574836f (189/189 new specs, 3 browsers) | round 1: 3 × RC (STD-01/QLT-01, QLT-02, PRF-01 CI timeout), security AWC | | Merges last: /register rows now, /login + /more rows after NUT-18 (full ACs, D-021); QA after rows |
| STORY-02.01 · NUT-17 | Register, password rules, strength meter, AUTH-01/02 (8) | Done (merged 8ff71a3) | — | ✅ ac9c5b4 | ✅ CONDITIONAL GO 2026-12-13 (round 2 AWC ×4 with SEC-01 accepted under D-013/C48) | ✅ CONDITIONAL GO (QA ACCEPT 10/10; DEF-019 closed; DEF-021 → NUT-19, C50) | PR #63 at e91e955; D-032; C48–C52; #74 |
| STORY-02.02 · NUT-18 | Log in/out, case-insensitive IDs, AUTH-10/11 (5) | In Review: story gate CONDITIONAL GO, merge after M1 (e2e green on bcd81a2) | orchestrator (M1–M5) | ✅ 5dccd71; fixes 3e5b53e | ✅ CONDITIONAL GO 2026-12-14 (round 2: 4 × AWC; SEC-01 accepted D-032/C48) | ✅ CONDITIONAL GO (QA ACCEPT 10/10, 3 engines; DEF-022 closed; DEF-023 Sev-4 test, #75) | PR #76 at bcd81a2; C48 restated, C51 widened, C53; #77 |
| STORY-03.01 · NUT-19 | 18+ gate on date of birth, PROF-04 (3) | In Progress (ffcd8b9; master merged; DEF-021 fixed, e2e unverified; T5 + PR after NUT-18) | developer | | | | Fixes DEF-021 (C50) |

## Open Questions

| ID | Question | Raised by | Owner | Needed by | Status |
|----|----------|-----------|-------|-----------|--------|
| OQ-01..07, OQ-10 | Closed by Santhosh decisions D-006..D-011 (decision log) | BA / PM | Santhosh | — | Closed 2026-12-03 |
| OQ-08 | Sponsor accepts the D-004 trade-off (59 FRs in v1.0, rest v1.1) | PM | Santhosh | 2026-12-08 | Closed 2026-12-03 — accepted (D-015) |
| OQ-09 | INDB / IFCT data files + licence evidence (ICMR-NIN for IFCT 2017, Anuvaad terms for INDB) = H4 | PM | Santhosh | 2026-12-22 (before S5) | Open, dependency |
| OQ-SEC-PM-1 | Is Vercel Authentication on for all preview deployments of the project, with **no** Shareable Link, Protection Exception or automation bypass secret? (NUT-13 SEC-PM-01, assumption A-SEC-PM-1) | reviewer-security | Santhosh | Before the first fork sync that contains mail-sending code (STORY-02.03); preview hard stop HS-1 (D-026, C47) | Closed 2026-12-13 — yes, Standard Protection, no openings (D-031, NUT-1 14918) |
| Q29 | UX proposal: 16 px input text below 768 px (avoids iOS focus zoom) vs approved "type sizes never change with width" (14 px stays until decided) | ux-expert | Santhosh | Before phone layout of forms (NUT-17) | Open, non-blocking — to show in Sprint 1 review package |

### Human actions tracked to G8 (Santhosh; agents never do these)

| # | Action | Needed by | Risk | Status |
|---|--------|-----------|------|--------|
| H1 | Fork `sanprojects76/Nutrelia-App`, Vercel project (Production Branch `release`), Neon native integration | Fri 4 Dec (Vercel/Neon by 12 Dec at the latest; D-014) | RISK-008 | Done 2026-12-03 (Santhosh; guide Parts 1–6; D-016) |
| H2 | Preview env vars; Vercel Authentication on | 10 Dec | RISK-008 | Done 2026-12-03 (Santhosh; guide Parts 1–6; D-016); fork build after NUT-12 not yet confirmed (C23) |
| H3 | Resend account + API key in Preview (guide Part 7) | 15 Dec | RISK-008 | Open — before S2 (Santhosh); `/dev/outbox` until then (D-016) |
| H4 | INDB/IFCT files + licence evidence | 22 Dec | RISK-011, RISK-005 | Open |
| H5 | Dietitian validates target constants (D-008) — **G8 condition** | target 15 Jan; before 19 Jan | RISK-012 | Open |
| H6a | Backup role, `BACKUP_DATABASE_URL`, `BACKUP_AGE_RECIPIENT`/`BACKUP_ENABLED` variables, `age` key pair (~20 min; architecture §9.7) | Wed 6 Jan (ask with the S5 review, 1 Jan) | RISK-008 | Open |
| H6b | Sentry, uptime monitor, alert test | Wed 13 Jan | RISK-008, RISK-020 | Open. The monitor's automation bypass is created **only after C46 is on `master` and synced** (HS-3, D-026) |
| H6c | Restore drill (one command, ~15 min) | Tue 12 / Wed 13 Jan (retry until 15 Jan) | RISK-008 | Open |

### Open gate conditions

| # | Owner | Change | Due | Status |
|---|-------|--------|-----|--------|
| C8 | scrum-master | Re-forecast vs 19 Jan on S1 actuals, repeated at the S2 midpoint (D-020); settles the open 19 Jan question, no S1 cuts (D-021); confirm S6 slot for STORY-13.03 | Thu 17 Dec | Open |
| C9–C12 | architect / PM / BA / PO | Architecture coverage, PRD NFR text, brief dates, S5 data sequencing | G4 | Closed (verified at G4) |
| C13 | orchestrator → **Santhosh** | Apply D-012a replacement text to `docs/standards/coding-standards.md` §10; reviewers now follow §10 directly (D-012a is the authority behind it); F-07 closed with it | before first S1 story gate | Closed 2026-12-03 — bed5eb1 / PR #6 (gate-log G4 condition update) |
| C14 | scrum-master (PO decides cuts) | Mid-sprint load check; apply the agreed cut order on a trigger | Thu 10 Dec | Closed 2026-12-10 — sprint-01-plan C14 (8c62e0d, NUT-1 14658); trigger fired; cuts proposed, none applied (D-020, NUT-1 14660) |
| C15 | product-manager | F-05 wording; S6 at 10 stories (~81 total); H6a/b/c dates (F-16) | Thu 17 Dec | Open |
| C16 | ux-expert | Water/Sharing tabs not shown in v1.0 (F-15); header status | Tue 15 Dec | Open |
| C17 | business-analyst | Brief note to 59 FRs, S9, release plan v0.6; glossary (F-06) | G8 at the latest | Open |
| C18 | qa-engineer | NUT-11: verify the DEF-001 fix at 81b1173 under load, fill in the Fix & Verification rows, close NUT-73 and #15 | NUT-12 story gate, at the latest Sat 12 Dec | Closed 2026-12-04 — QA, e978236 (NUT-73 Done, #15 closed) |
| C19 | qa-engineer | NUT-11 SEC-10: `curl -sI <preview>/abc/` on the first Vercel preview; record HSTS on the 308; update #14 | First story gate with a preview URL, at the latest Sat 12 Dec | Open |
| C20 | solution-architect | Architecture §8 rule: redirects from proxy / route handler / server action, never `next.config.ts` `redirects()` (D-017) | Before any story adds a redirect, at the latest Thu 17 Dec | Closed 2026-12-04 — architecture v1.0.3 §8 (d5e6e29) |
| C21 | developer | QLT-12: move env try/catch + `process.exit` into `src/instrumentation-node.ts` behind the nodejs guard (#14, `tech-debt`) | Next story touching instrumentation, at the latest STORY-01.08 | Open |
| C22 | **Santhosh** | Apply D-018 text (STD-05 raw-SQL exception) to `docs/standards/coding-standards.md` §10 | Thu 17 Dec | Closed 2026-12-06 — PR #36 → f0f33c5; master verified (gate-log 01c87df) |
| C23 | Santhosh runs, qa-engineer records | NUT-12 hosted checks H-01..H-09 after merge + fork sync; `Generated Prisma Client` in Vercel log (QLT-10); system env exposure (SEC-12); with C19 | S1 review, Sat 12 Dec | Open |
| C24 | scrum-master → developer | SEC-02 seed environment guard as an AC of STORY-02.02 | Before S2, Sun 13 Dec | Open |
| C25 | scrum-master | PRF-04 batching rule in the Dev Context of the S5 reference-data story | That story's DoR | Open |
| C26 | solution-architect | Architecture v1.0.5: STD-09, QLT-07, STD-18 (`pg-connection-string`), QLT-10 watch, SEC-12 wording | Thu 17 Dec | Closed 2026-12-11 — master verified all 5 parts in v1.0.5 (ec1d1ad; gate-log NUT-14 X-2) |
| C27 | developer | #30 developer rows (QLT-09, STD-19, STD-20, PRF-08, opt. SEC-11) and #29 (SEC-09) | Next story touching those files, at the latest Thu 17 Dec | Open |
| C28 | qa-engineer | #30 QA rows (STD-21, STD-26, stale DEF-003 line in `test-plan.md` §9) | Thu 17 Dec | Open |
| C29 | scrum-master → developer | DEF-005 (NUT-77/#37) fix as an AC of the first story that raises a toast in a product screen; blocks that story's gate and G8 | That story's DoR (LOG Undo at the latest) | Open (in force: NUT-14 CONDITIONAL GO 2026-12-11) |
| C30 | scrum-master → developer | SEC-02 in NUT-15 (ADR-007 `style-src-attr`) and NUT-17 (server `z.literal(true)` consent) Dev Context; Checkbox in a production form blocked until both; SEC-07 in first overlay story | NUT-15 / NUT-17 Ready | Open: NUT-15 half met (ADR-007 at G-01, NUT-15 gate); first Checkbox in a form and first `react-remove-scroll` component (SEC-03, v1.0.7) remain |
| C31 | product-owner → developer; scrum-master | #35 JS budget CI check by the first S2 story gate (reviewer-performance reports §7 figure until then); PRF-02 `<Toaster>` placement in NUT-15 | First S2 story gate; NUT-15 gate | Open: PRF-02 half closed at the NUT-15 gate (G-06, lazy tooltip). #35 moved to the DoR of the first S2 story adding client code to `/diary/[date]` (at the latest the first S2 gate), in KiB, with a lazy-chunk column (D-024 (8)) |
| C32 | qa-engineer | PRF-03: CLS ≤ 0.1 and LCP render-delay assertions in `nfr.yml` for `/` and the Diary route | First Diary-route story gate | Met at the NUT-15 gate (`nfr.yml` + `lighthouserc.json`; render delay diagnostic per arch v1.0.6); closes on the PR #46 merge; LCP result continues as C38 |
| C33 | ux-expert | QLT-13 / deviation (b) close-button position and ring; QLT-15 toaster region ring or hotkey off | Before any story turns `closeButton` on; at the latest LOG Undo story Ready | Open (in force: NUT-14 CONDITIONAL GO 2026-12-11) |
| C34 | qa-engineer | STD-16 QA part: NUT-14 QA e2e files ≤ 400 lines or justified; one lint-rule suite; stale `tokens.test.ts` reference | Thu 17 Dec | Open (in force: NUT-14 CONDITIONAL GO 2026-12-11) |
| C35 | qa-engineer with developer | #42: replace `networkidle` with `load` + app-ready signal in NUT-11 / security-headers specs, guard `app?.stop()` in the NUT-12 AC6-05 `afterAll`; no assertion weakened; Firefox re-measure 0 failures; separate test-only PR | Before the next story PR merges to `master` | Closed 2026-12-11 — PR #44 auto-pass, squash d6727c9 (gate-log edf1d66); QLT-07/08 → #41 |
| C36 | scrum-master → developer | DEF-011 (NUT-84/#52): bad-date not-found page complete in server HTML (3 paths), as an AC of STORY-01.08; void if fix pass F4 fixes it | STORY-01.08 story gate; blocks G8 | Open on conversion (NUT-15 gate 2026-12-12) |
| C37 | scrum-master → developer | DEF-012 (NUT-85/#53): `min-w-0` + `overflow-wrap: anywhere`, as an AC of the first story rendering user-entered text in `main` | That story's DoR / gate; blocks G8 | Open on conversion (NUT-15 gate 2026-12-12) |
| C38 | solution-architect; qa-engineer | DEF-013 (NUT-88/#57): §7 ruling on `/` (error level without the redirect round trip, or warn level with a budget), QA aligns `lighthouserc.json`; runner `nfr.yml` dispatch within 1 working day of merge; Diary miss = Sev-2, blocks next merge (D-024 (3)) | Architect Thu 17 Dec; runner result before the next story merge | Open on conversion (NUT-15 gate 2026-12-12) |
| C39 | solution-architect; orchestrator → **Santhosh** | Arch v1.0.8: STD-15 tree lines, STD-16 note. Santhosh: coding-standards §10 line (STD-01 exception) and §7 KiB wording from D-024 (1) | Thu 17 Dec; not merge-blocking | Open on conversion (NUT-15 gate 2026-12-12) |
| C40 | scrum-master → developer | DEF-016 (NUT-87/#56) + #49 (QLT-05): closed `/dev/outbox` answers every request form (document, RSC, prefetch) as an unknown URL (status, headers, server HTML); per-request gate and `APP_ENV` allow-list kept; markers removed. AC of STORY-01.08 with C36 | STORY-01.08 gate; hard stop before any `production` `APP_ENV` or public env with the gate closed; blocks G8 | Open (NUT-13 gate 2026-12-12) |
| C41 | solution-architect | QLT-R2-03: "DB sessions are UTC" enforced (server-side `ALTER DATABASE … SET timezone`, `SHOW TIME ZONE` assertion via `getDb()`); rule on the D-025 raw `DELETE`; #61 | Thu 17 Dec; blocks STORY-02.03 Ready | Open (NUT-13 gate 2026-12-12) |
| C42 | solution-architect → developer | SEC-03 preview outbox purge path; SEC-05 `RESEND_DEBUG`/`RESEND_BASE_URL` doc line; **SEC-04 `proxy.ts` refusal option withdrawn (SEC-PM-02), closed by C46**; #61 | Decisions Thu 17 Dec; on `master` (hardening story or STORY-02.03) before the STORY-02.03 gate, which it blocks; part of HS-1 | Open, **amended 2026-12-13 (D-026)** |
| C45 | solution-architect + product-manager → scrum-master → developer; qa-engineer | SEC-PM-01 (b): on the preview, for both transports, store and show only synthetic recipients (RFC 2606/6761 reserved names plus Resend test sinks), checked at write time and filtered on read; decide what a non-synthetic recipient gets; architecture §4 C14, §5.1; #67 | Decision Thu 17 Dec, blocks Ready of the hardening story and of STORY-02.03; code blocks the STORY-02.03 gate; part of HS-1 | Open (NUT-13 post-merge addendum 1, 2026-12-13) |
| C46 | solution-architect → scrum-master → developer; Santhosh (key) | SEC-PM-01 (a): `DEV_PAGES_KEY` HTTP Basic gate on `/dev/*` in `proxy.ts` on the preview (env-schema required, digest + `timingSafeEqual`, never logged); architecture §8 and §9.5; closes OQ-ARCH-12; #68 | On `master` and synced before any bypass, Shareable Link or Protection Exception exists; **at the latest Wed 13 Jan (H6b)**; recommended in S2 | Open (NUT-13 post-merge addendum 1, 2026-12-13) |
| C47 | orchestrator → Santhosh; product-owner | Santhosh answers OQ-SEC-PM-1. The product-owner adds the owner checklist line ("Vercel Authentication on; no Shareable Links or Protection Exceptions; automation bypass only for the monitor, after C46") to every review package, from Sprint 1 on | Answer before the first fork sync with mail code; checklist in the Sprint 1 package | Open — answer received (D-031); re-confirmation per review package and before each fork sync with mail code; product-owner adds the line from Sprint 1 on |
| C43 | scrum-master, product-owner | STORY-02.03 Dev Context: stable opaque `idempotencyKey` per logical message + retry-reuses-key test (QLT-R2-01, SEC-08, PRF-08); 20,000 body cap; conflict answer | STORY-02.03 DoR | Open (NUT-13 gate 2026-12-12) |
| C48 | Santhosh; product-owner; orchestrator | HS-5 perimeter for NUT-17 + NUT-18 code (no sign-up / login throttle): HS-4 holds; no preview bypass, Shareable Link, Exception or scope change (H6b bypass only after C46); Santhosh re-confirms C47 before every fork sync carrying this code; `PREVIEW_DEMO_PASSWORD` generated, ≥16 chars, unique. Interim for D-030: only Santhosh registers on the preview, test addresses only (to confirm in the S1 review package) | Every fork sync until sign-up throttle + AUTH-06 (per account + per IP) are on `master`; a throttle slipping out of S2 blocks the next story gate | Open (NUT-17 story gate, D-032) |
| C49 | product-owner → scrum-master | Sign-up throttle (arch v1.0.9 §8) and AUTH-06 per-account/per-IP ACs into the S2 backlog | Thu 17 Dec (with C8); blocks S2 plan Ready | Open |
| C50 | NUT-19 developer; UX confirms | DEF-021 (NUT-94/#72) first press on the Log in link lost to layout shift: fix | NUT-19 gate; hard limit G8 | Open |
| C51 | qa-engineer with solution-architect | Signed-in Diary Lighthouse pass (#70, PRF-01); RISK-019 → 12. **Widened 2026-12-14 (NUT-18 gate):** assert the final URL starts with `/diary/` (no silent pass on `/login`); record the mobile `/login` TTFB on the runner | Before the Sprint 1 review package | Open |
| C52 | qa-engineer | Restore WebKit coverage of the signed-in banner checks (#69) | STORY-01.08 gate; hard limit G8 | Open |
| C53 | scrum-master (AC) → developer | NUT-18 STD-12 = QLT-11: one prefixed auth event-name set, faults renamed `auth.login.error` / `auth.logout.error`, constants for all names, test assertions updated (#77). No alert rule or dashboard filter on the current names before this lands | STORY-01.08 gate; hard limit before any alert rule on auth events | Open (NUT-18 story gate 2026-12-14) |
| C44 | orchestrator → **Santhosh**; qa-engineer | Santhosh: coding-standards §10 line 92 per D-025 (2). QA: static guard on `$queryRaw`/`$executeRaw` call sites (health.ts, seed/preview.ts, email-outbox.ts) | Text Thu 17 Dec, not merge-blocking; guard by STORY-02.03 gate | Open (NUT-13 gate 2026-12-12) |

## Blockers

| ID | Description | Since | Owner | Action |
|----|-------------|-------|-------|--------|

## Activity Log (newest first)

> One line per hand-off or gate: date · agent · what happened · artefact links. In `local` and
> `github` modes this is the project's conversation trail (it replaces Jira comments).

| Date | Agent | Action | Artefacts |
|------|-------|--------|-----------|
| 2026-12-14 | master | NUT-18 story gate CONDITIONAL GO: 4 × AWC, QA ACCEPT 10/10, SEC-01 under C48 (restated); STD-12 = QLT-11 → C53 (STORY-01.08, #77); C51 widened; merge after M1 (e2e green on bcd81a2); `.env.example` not inspected (deny rule), relied on security R1 + Gitleaks | NUT-18, PR #76, #77 |
| 2026-12-14 | orchestrator | RESUMED. Santhosh's ruling on the blocker (relayed by the coordinator): QA may finish `docs/07-qa/NUT-18-test-report.md` with the Edit/Write file tools only (no shell truncation, cp or rm), since it is QA's own file in its own area. Clarified denial rule: the proper dedicated file tool on a file in your own write area is allowed. Not allowed: reaching a blocked effect by splitting the command, using another shell or asking another agent. If unsure, stop and report. QA resumed for the report, merge and PR #76 verdict. Orchestrator `rm` of its own 2 scratch files (`.claude/tmp/resume-new.md`, `ps-new.md`) was denied, so they are left for the housekeeper | NUT-1, NUT-18 |
| 2026-12-14 | orchestrator | STOPPED on a hard blocker: permission denial on the NUT-18 QA report rewrite (not worked around). QA recommends ACCEPT (FF/WK 1,173 pass, 1 timeout passed on re-run; DEF-022 verified 3 engines; NUT-95 Done, #73 closed); WIP report f64508b. NUT-16 round 1 complete (e2e 364/0, PR #71 body); NUT-19 + NUT-16 wait for the NUT-18 merge. Housekeeper: report only, nothing pushed or deleted. Resume point updated | NUT-1 14982, NUT-18 14983, NUT-16 14981 |
| 2026-12-14 | developer | NUT-19 PARTIAL at ffcd8b9: DEF-021 verified chromium/firefox/webkit (QLT-12 marker removed); targeted e2e 331 pass / 12 fail (load timeouts, DEF-023 family; to re-run after merge) / 80 skip; tsc, lint, unit 892 + 209 green; /register 201,744 B (197.0 KiB). Waits for NUT-18 merge (merge master, T5, loop, PR). NUT-16: unit green (2,029 + reruns, load timeouts), locked e2e queued | NUT-19 14979 |
| 2026-12-14 | scrum-master | D-030 AC: enabler NUT-98 (STORY-02.11 Preview outbox hardening, EPIC-02, Draft, 8 pts proposed) created with AC-4 test-domain sign-up, C45/C42/C46 scope, sub-tasks NUT-99..106. Open: AC-4 copy (PM/UX), DoR by PO | NUT-1 14978 |
| 2026-12-14 | product-owner | C49: NUT-97 (STORY-02.05 login lockout AUTH-06 + sign-up throttle) created, 20 ACs, label sprint-02, no sprint; lifts C48/HS-5 when on master. Open: estimate + S2 plan (C8); PO cited OQ-ARCH-13 as open (closed by D-030; limits A-ARCH-13 to confirm with C8) | NUT-1 14975 |
| 2026-12-14 | orchestrator | RESUMED on the delivery lead's request ("resume"). Lock and queue cleared by Santhosh. Launched: QA NUT-18 round 2 finish (14969), developer NUT-19 DEF-021 verify (14970), developer NUT-16 round 1 completion (14971); product-owner C49 and scrum-master D-030 AC (NUT-1 14972) | NUT-1, NUT-16, NUT-18, NUT-19 |
| 2026-12-13 | orchestrator | PAUSED on the delivery lead's request. All agents confirmed; no process running; worktrees clean and pushed. Heads: master 8ff71a3, NUT-18 0b5c117 (PR #76, round 2 reviews 3 × AWC, CI green, QA round 2 paused without verdict), QA 0829901 (2 WIP report commits), NUT-19 ffcd8b9 (DEF-021 fixed, e2e unverified), NUT-16 5214d1e (PR #71 draft, round 1 fixes). build-lock-3 owner file + 2 dead tickets left: removal denied by the permission system, needs Santhosh. Resume point updated | NUT-1 |
| 2026-12-13 | developer | NUT-18 round 1 fix pass: PR #76 open at 3e5b53e (master + QA branch merged; DEF-022/SEC-02, QLT-01, STD-01..07, QLT-02..07, SEC-03..05, SEC-09, PRF-02 fixed; SEC-01/PRF-03 C48, PRF-01 C51, SEC-06 declined); e2e 1,931 pass, 3 DEF-023 timeouts; /login 201,389 B; CI e2e timeout 35 min. Round 2 launched: standards, quality, security re-review + QA re-verify. NUT-19: merge master + DEF-021 fix (C50) started | NUT-18 14958, 14959; NUT-19 14960 |
| 2026-12-13 | developer | NUT-16 round 1 fixes committed (18a2442 pushed, 5214d1e local; all items fixed except QLT-05 part declined, PRF-02 → architect); /register row added; CI e2e split per browser. Locked e2e queued. Duplicate lock ticket (pid 217650) left by the developer; removal was denied to it by the permission system, so it is NOT removed on its behalf. Reported to the delivery lead. Merge order NUT-18 → NUT-19 → NUT-16 (DOB changes /register tab order) | NUT-16 |
| 2026-12-13 | qa-engineer | NUT-18 QA REJECT at 5dccd71: 9/10 ACs; DEF-022 Sev-2 open redirect (= SEC-02, NUT-95/#73) with it.fails/test.fail markers; DEF-023 Sev-4 test-infra (NUT-96/#75); NUT-18 specs 365/0 on re-run; /login 202,144 B; qa head ae4cfbf. Developer merges QA branch into the fix pass | NUT-18 14957 |
| 2026-12-13 | reviewers + orchestrator | NUT-16 round 1 at 574836f (PR #71): standards RC (STD-01), quality RC (QLT-01 same bug, QLT-02 focus-ring false pass), performance RC (PRF-01 CI e2e 20 min limit, master push already 18:49), security AWC. Consolidated; developer fix pass + /register rows. NUT-18 developer adds CI timeout 35 min stopgap | NUT-16 14951-14956 |
| 2026-12-13 | orchestrator | NUT-18 round 1 consolidated (3 code Majors SEC-02, QLT-01, STD-01; SEC-01 accepted C48); developer fix pass started (merge master 8ff71a3, Auth* rename, open PR). NUT-18 QA still testing 5dccd71 | NUT-18 14948 |
| 2026-12-13 | housekeeper | Preview only, nothing deleted: script cannot exclude live lock/scratch (#20). For Santhosh: remove wt-nut17-dev, wt-nut17-qa, wt-nut13-qa; delete feat/NUT-17-register, qa/NUT-17-automation, qa/NUT-17-test-design, qa/NUT-13-test-design, qa/NUT-15-automation, qa/NUT-15-test-design after confirming; rule on qa/NUT-91-def-018 (c7b5035) | housekeeping-log |
| 2026-12-13 | developer | NUT-19 --last-failed re-run: all remaining failures pass with 1 worker (WebKit cold-start /register ~25 s vs 30 s timeout at 2 workers = test-infra gap, follow-up; no timeouts raised). Parked at 1f260a8 until NUT-18 merges (T5, Dev Record, PR, DEF-021 C50). locked3.sh v2.1: stale empty lock dir recovery + release retries | — |
| 2026-12-13 | solution-architect | origin/master merged into PR #31 (d939a2f: architecture v1.0.9 kept whole, ADR-007 master wording, ux-spec 0.9.1 union); architecture v1.0.10: OQ-ARCH-13/A-ARCH-12 closed, §9.5 Standard Protection scope (06fefca) | NUT-1 14946 |
| 2026-12-13 | orchestrator | NUT-17 PR #63 squash-merged 8ff71a3 after green CI on e91e955 (P1 DEF-021 marker → C50); Jira Done; master push run 49154424967 watched | NUT-17 14945 |
| 2026-12-13 | master | NUT-17 story gate CONDITIONAL GO (D-032): SEC-01 sign-up + NUT-18 SEC-01 login throttle accepted under D-013 with C48 (HS-5); DEF-021 → NUT-19 (C50); C49–C52; RISK-021 new, RISK-019 → 12; #74 (e8d854e) | NUT-17 14941, NUT-18 14942, NUT-1 14944 |
| 2026-12-13 | qa-engineer | NUT-17 QA round 2 ACCEPT at ac9c5b4 (10/10 ACs; 1,556 pass, 11 failures classified); DEF-019 closed; DEF-021 Sev-4 new (NUT-94/#72, test.fail); story head 32752bb (QA fast-forward). Master story gate called | NUT-17 14939, 14940 |
| 2026-12-13 | reviewers | NUT-18 round 1: performance AWC; security REQUEST CHANGES (SEC-01 throttle to master, SEC-02 open redirect); standards REQUEST CHANGES (STD-01 login form size); quality REQUEST CHANGES (QLT-01 weakened demo-password scan). NUT-18 QA running | NUT-18 14922-14925 |
| 2026-12-13 | developer | NUT-19 PARTIAL at 1f260a8 (merged NUT-17 ac9c5b4; build OK; 12 e2e failures, 1 fixed, rest load timeouts; --last-failed re-run queued). Orchestrator: locked3.sh v2 with a fair FIFO ticket queue after lock starvation | — |
| 2026-12-13 | developer | NUT-18 G5 evidence at 5dccd71: tsc 0, lint 0, unit 2393 green (3 load flakes pass alone), e2e 1680/366 skip/3 WebKit flakes pass on rerun; /login 202,147 B (budget 204,800). Review + QA wave launched (4 reviewers, QA, UX ruling on 2 Log out buttons). NUT-16 dev started (wt-nut16-dev) | NUT-18 14919, NUT-16 14920 |
| 2026-12-13 | master | D-031: preview protection confirmed (OQ-SEC-PM-1 closed); mail code may reach the preview after C45 + C42 purge, C46 still by 13 Jan; new HS-4 (no Production or custom domain before G8); RISK-020 → 8 (2c89c91) | NUT-1 14917, 14918 |
| 2026-12-13 | master + product-manager | Delivery lead answers recorded as D-027..D-030 (d7adfa4); OQ-ARCH-13 YES placed in the preview-outbox-hardening enabler, not NUT-17 (PRD v0.8, f2ca303) | NUT-1 14913-14916, NUT-17 14915 |
| 2026-12-13 | orchestrator | RESUMED on the delivery lead's request. Wave 1 launched in parallel: qa-engineer (NUT-17 QA round 2), developer (NUT-18 finish), developer (NUT-19 advance); heavy commands under build-lock-3, max 2 e2e workers | NUT-17 14910, NUT-18 14911, NUT-19 14912 |
| 2026-12-13 | orchestrator | PAUSED on the delivery lead's request. All agents confirmed; lock free; worktrees clean. Heads: NUT-17 ac9c5b4 (CI green; QA round 2 partial), QA 2351c7e (WIP), NUT-18 191a377 (WIP), NUT-19 59a7868 (WIP), master c58c952. Resume point updated, with security items | NUT-1 |
| 2026-12-13 | orchestrator | Architect v1.0.9 (f8da4d3): C45 drop real recipients on preview, C46 DEV_PAGES_KEY Basic gate (OQ-ARCH-12 closed), C42 purge on write, SEC-03 §8 corrected + storeIdentifier hashed for 02.03, SEC-01 sign-up throttle design (PO to add to S2), STD-07 tree, PRF-01 NFR signed-in pass → #70 (QA). OQ-ARCH-13 → PM. Redirect to /diary/<today> → NUT-18. Note: v1.0.8 (PR #63) vs v1.0.9 (PR #31) conflict on architecture.md — take v1.0.9 | NUT-1 14907, #67 #68 #61 #70 |
| 2026-12-13 | orchestrator | NUT-17 round 2 reviews: SEC AWC if master accepts SEC-01 (14902); QLT AWC (14903) with QLT-11 one-line fix sent to the developer, QLT-12 to QA, QLT-13 to #69; STD AWC (14906) with STD-14 and the STD-09 residual to the developer. A small NUT-17 fix pass runs while NUT-18 and NUT-19 develop: 3 developer worktrees briefly, no build. master NUT-13 post-merge addendum: D-026, C42 amended, C45–C47, HS-1..3, #67, #68. Architect v1.0.9 launched | NUT-17, NUT-13, NUT-1 |
| 2026-12-13 | master | NUT-13 post-merge addendum 1 (SEC-PM-01 Major, latent until STORY-02.03): NUT-13 not reopened; D-026; C42 amended (proxy refusal withdrawn); C45 (b) synthetic recipients only, C46 (a) `/dev/*` key gate before any bypass (≤ 13 Jan), C47 OQ-SEC-PM-1 + checklist; preview hard stop HS-1..3; RISK-020 → 12 🟡; fix = EPIC-02 hardening enabler before STORY-02.03 | gate-log, D-026, NUT-13, NUT-1, #61, #67, #68 |
| 2026-12-12 | housekeeper | deleted 0 · pushed 0 · issues 3 (worktree wt-perf-nut13 removed; main on master c979b6c; scratch kept, script cannot exclude protected files) | `docs/00-governance/housekeeping-log.md` |
| 2026-12-12 | orchestrator | NUT-17 developer round 2 done at 8dcf9e3 (master + QA branch merged, DEF-019 fixed by mousedown preventDefault; unit 2120; e2e 1452/6 failed, NUT-13 specs fixed and re-run targeted; /register 201,431 B). Round 2: standards, quality, security deltas + QA re-verify launched. Coordinator security finding on NUT-13 /dev/outbox (unauthenticated, MEDIUM) → reviewer-security post-merge ruling → master. NUT-19 resumed (merges 8dcf9e3) | NUT-17 14900, NUT-13 |
| 2026-12-12 | qa-engineer | NUT-17 QA on a0380cd: ACCEPT with conditions; 10/10 ACs, 3 browsers; Vitest 1545; DEF-019 Sev-3 (NUT-92/#65, first click lost to layout shift), DEF-020 Sev-4 test (NUT-93/#66), DEF-018 test fixed (tolerates aborted/200 same-origin chunk), #64 closed as duplicate of #62. Developer round 2: merge master + QA branch, fix DEF-019 | NUT-17, NUT-92, NUT-93 |
| 2026-12-12 | developer | NUT-17 round 1 fix pass done at 399f9e6 (A1–A3, B1–B13; unit 1424; e2e 1274 passed, 19 failed on preview after B12, fixed by addPreviewSession, re-run 56/0; /register 201,415 B; WebKit skips 3 Secure-cookie checks → master). PR #63 CONFLICTING after NUT-13 merge → developer merges master. NUT-18 developer stalled since 15:48 → resumed | NUT-17 14896, PR #63 |
| 2026-12-12 | qa-engineer | NUT-13 → Done (14894); DEF-018 third occurrence (master 49034022774 attempt 1) | NUT-13, NUT-91 |
| 2026-12-12 | orchestrator | NUT-13 P1–P3 met (standards P2 AWC 8b90261; QA ACCEPT, CI 49033339854 green on bcb3362); M1–M3 done, PR #48 squash-merged c58c952; master run 49034022774 watched (M4). NUT-19 paused at 57f4e0e (T1, T2, T3 spike: single-transaction route works) | NUT-13 14893, PR #48, NUT-19 14860 |
| 2026-12-12 | orchestrator | NUT-17 round 1: STD RC (Major STD-01), QLT RC (Major QLT-01/02), PRF AWC, SEC AWC if master accepts SEC-01 (Major, no sign-up throttle); consolidated + reports 956d2db; PR #63 comment + labels; Jira In Progress; developer fix pass A1–A3, B1–B13. NUT-19 paused at a clean point (2-developer limit) | NUT-17 14856–59, PR #63 |
| 2026-12-12 | orchestrator | NUT-13 P2 standards delta AWC (8b90261; STD-17/18 → #61). NUT-17 G5 PASS a0380cd (PR #63, CI 49008328967; /register 196.39 KiB); review + QA wave launched (14854). NUT-19 developer started, stacked on NUT-17 (14855) | NUT-13, NUT-17, NUT-19 |
| 2026-12-12 | orchestrator | RESUMED after Santhosh cleared build-lock-3. NUT-13 fixes d56f324 (developer, 14851); QA full re-run + reviewer-standards P2 delta launched | NUT-13 |
| 2026-12-12 | orchestrator | STOPPED (hard blocker): build-lock-3 held by a dead owner (qa-NUT-13); removal was denied to the QA agent by the permission system, so it is escalated to Santhosh. NUT-13 P2 CI red (2 merge-induced e2e failures) and a developer is fixing them. NUT-15 Done (QA: C38 passed, DEF-018 NUT-91). Housekeeper run after NUT-15 | NUT-13, NUT-15 14849 |
| 2026-12-12 | orchestrator | NUT-15 gate converted to CONDITIONAL GO (E1–E6; 4cdcbdb); PR #46 squash-merged c979b6c; master run 48999081055 red on attempt 1 (Firefox G-02 chunk-load warning), green on retry (M4). Architect ruling v1.0.8 (5d404a7, docs/NUT-17-js-budget-ruling) forwarded to NUT-17/18 devs. Integration by merge only (no rebase/force push). NUT-13 P1+P2 → qa-engineer | NUT-15, NUT-13 14844, NUT-17 14835 |
| 2026-12-12 | master | NUT-13 story gate: CONDITIONAL GO at 78f4a03 (4 × AWC, QA ACCEPT 9/9, CI 48997138937); P1 DEF-016 marker reason, P2 merge master c979b6c (3 conflicts, union) + standards check + CI + 3-browser e2e, P3 NUT-15 master run + C38 runner first; DEF-016 + #49 → C40 (STORY-01.08, hard stop before production); raw DELETE exception D-025; DEF-017 accepted in PR; PRF-09 closed; C40–C44; RISK-020; #61 | gate-log, NUT-13, PR #48, #61 |
| 2026-12-12 | orchestrator | RESUMED. Wave: QA NUT-15 F5 remainder (+#53 check), QA NUT-13 round 2, developer NUT-17 G5 verification, architect /register JS budget ruling, developer NUT-18 stacked on NUT-17. Lock helper `.claude/tmp/locked3.sh` (build-lock-3). PR #54 (external) logged, not merged | NUT-1 14834, NUT-15 14830, NUT-13 14831, NUT-17 14832, NUT-18 14833 |
| 2026-12-12 | orchestrator | PAUSED on the delivery lead's request. Heads: NUT-15 b758187, NUT-13 f082aef, NUT-17 24202b9, all pushed and clean. Review reports committed. Resume point updated | NUT-1 |
| 2026-12-12 | reviewers | NUT-15 delta: STD R4 AWC, QLT R3 AWC, SEC R3 APPROVE, PRF addendum APPROVE (SEC-08/09, QLT-13 fixed at 812c186). NUT-13 round 2: all four AWC; QLT R3 AWC at 25fcf09 | NUT-15 14815–28, NUT-13 14819–27 |
| 2026-12-12 | orchestrator | NUT-13 round-2 wave: QA re-verify (5 pinned tests, DEF-015) + 4 delta reviews. NUT-15: E1 lint/tsc/unit 1097 OK at 5a160ec; delta reviews STD R4, QLT, SEC all AWC; SEC-08 (prefetch bypass) + SEC-09/QLT-13 sent back to developer in-pass; QA F5 held for that SHA | NUT-13, NUT-15 |
| 2026-12-12 | developer | NUT-13 round 2: A1–A3, B1–B11 fixed, head 4acb885 (CI red only on 5 QA-pinned tests); B12/DEF-016 not fixed (needs notFound/streaming rework) → master | NUT-13 14818 |
| 2026-12-12 | developer | NUT-15 F2/F3 at 5a160ec (DEF-009 proxy guard, DEF-010 skip-link focus padding); F4: DEF-011 not fixed, stays C36 | NUT-15 14814 |
| 2026-12-12 | orchestrator | NUT-13 consolidated fix list + 4 reports committed 9b41457; developer round 2 started (A1–A3, B1–B12) | NUT-13, PR #48 |
| 2026-12-12 | qa-engineer | NUT-13 ACCEPT at f0a3743 (AC-1..9 pass; e2e 779/4 non-product; CI 48959198499); DEF-015 NUT-86 #55, DEF-016 NUT-87 #56 (Sev-3) | NUT-13 14810–11 |
| 2026-12-12 | orchestrator | NUT-15 fix pass briefed: developer F2–F4, QA F1 then F5; standards R3 committed eee4909; STD-27/28 → #58 | NUT-15 14809, PR #46 |
| 2026-12-12 | master | NUT-15 story gate: NO-GO for merge at 679b6c1 (PR CI 48957310410 red: NUT-12 AC8-04 vs QA `nfr.yml` = DEF-014); fix pass F1–F5 (DEF-014, DEF-009, DEF-010, opt. DEF-011), CONDITIONAL GO on E1–E6 without a new master call; DEF-011 → C36, DEF-012 → C37, DEF-013 → C38 (NFR-01 = Diary document); C39; C31 revised, C32 met; D-024; RISK-019; #58 tech debt | gate-log, NUT-15, PR #46, #58 |
| 2026-12-11 | housekeeper | Post-C35 (PR #44, d6727c9): housekeeper · deleted 25 · pushed 0 · issues 2; main checkout on master d6727c9; `fix/NUT-14-c35-e2e-networkidle` kept (squash-merged, needs `-D`) | `docs/00-governance/housekeeping-log.md` |
| 2026-12-11 | orchestrator | Master run 48814102429 green; #42 closed; QA NUT-15 test design 0.2 (250c73b); developer briefed for NUT-15 | NUT-15 14707, 14708 |
| 2026-12-11 | orchestrator | C35 / PR #44 story gate auto-pass (4 × AWC, QA ACCEPT, 700/0/0); squash-merged d6727c9; QLT-07/08 → #41 | gate-log, PR #44, NUT-14 |
| 2026-12-11 | qa-engineer | PR #44 round 2: AC8-13b proven (old helper misses Chromium 10/10), new helper 0 misses all browsers; full run 700 passed; ACCEPT — 8e6696f, CI 48812865428 | NUT-14 14704 |
| 2026-12-11 | orchestrator | Resumed from pause; qa-engineer briefed to finish PR #44 AC8-13b proof, repeats, full run, verdict | NUT-14 14703, PR #44 |
| 2026-12-11 | master | NUT-14 story gate attempt 2: CONDITIONAL GO at 4039487 (E1–E4, E6 met; E5 ruled: STD-17 fix pre-merge P1, DEF-008 accepted, #42 → C35); D-023 (known-failure definition); DEF-005 deferred (C29); C30 reading confirmed | gate-log, NUT-14, PR #32 |
| 2026-12-11 | master | NUT-14 story gate: NO-GO for merge at b8a7bde (push-matrix red: DEF-007, DEF-006); fix pass F1–F7, CONDITIONAL GO on E1–E6 without a new master call; D-022; C26 closed; C29–C34; RISK-018; #41 | gate-log, NUT-14, PR #32 |
| 2026-12-10 | master | D-021: Santhosh's answer to 14660 recorded: no cuts ((a)–(c) rejected), all 9 S1 stories at full ACs, S1 end 16–21 Dec accepted; 19 Jan open until C8 (Thu 17 Dec); RISK-001 20 🔴, RISK-015 12 🟡 notes | NUT-1 14662, `docs/00-governance/` |
| 2026-12-10 | master | C14 closed; D-020 (S1 ends 16–21 Dec; S2 after S1 close + H3; C8 on S1 actuals); RISK-015 → 12 🟡, RISK-001 → 20 🔴, RISK-008 note (H2 Done per D-016); escalation to Santhosh | NUT-1 14660, `docs/00-governance/` |
| 2026-12-06 | orchestrator | NUT-14 G5 PASS at c50c7ec (lint, tsc, unit 600; CI 47661511761); round-2 reviewers (quality, standards, security delta) + QA phase 2 launched | NUT-14 14137 |
| 2026-12-06 | developer | NUT-14 fix pass A1–A5, B1–B14 → c50c7ec; Jira In Review | NUT-14 14131, PR #32 |
| 2026-12-06 | qa-engineer | NUT-14 phase 1: test cases v0.2 (UX 0.7.2), automation on `qa/NUT-14-automation` e5aaa00 (not run yet) | wt-nut14-qa |
| 2026-12-06 | orchestrator | NUT-14 consolidated fix list (A1–A5, B1–B14) — 3a0ccc9; Jira In Progress; developer fix pass + QA phase 1 (own worktree) launched | NUT-14 14121, PR #32 |
| 2026-12-06 | master | C22 closed: §10 matches D-018 byte-for-byte — 01c87df | NUT-1 14120, gate-log |
| 2026-12-06 | orchestrator | Resumed. PR #36 squash-merged → master f0f33c5 (docs-only, no CI by path filter). Recorded main-session cleanup: NUT-12 branch deleted, wt-c13 + `feat/NUT-11-project-setup-ci-wt` removed | PR #36 |
| 2026-12-11 | orchestrator | PAUSED on user request: PR #44 round 2 reviews AWC (039721e), QA AC8-13b written not run; NUT-15 ready, not started | PR #44, NUT-14 |
| 2026-12-11 | housekeeper | After NUT-14: deleted 144 scratch items, removed wt-nut14-qa + 3 branches, pushed 0 — c26ab80 | housekeeping-log |
| 2026-12-11 | qa-engineer | NUT-14 → Done (master run 48760655660 green) | NUT-14 14684 |
| 2026-12-11 | orchestrator | C35 (#42) test-only PR → developer | NUT-14 14685 |
| 2026-12-11 | orchestrator | NUT-14 story gate CONDITIONAL GO attempt 2; PR #32 squash-merged → master 731cac8 | PR #32, NUT-14 |
| 2026-12-11 | orchestrator | Resumed after session end; QA re-briefed (defects NUT-77/#37, NUT-78/#38 already logged); S1 slip D-020 escalated (NUT-1 14660) | NUT-14, PR #32 |
| 2026-12-10 | orchestrator | Resumed after machine shutdown; NUT-14 round-2 reviews committed daa2548; QA phase 2 re-briefed; #20 still open | NUT-14 14656, PR #32 |
| 2026-12-06 | orchestrator | PAUSED on user request; NUT-14 reviews committed 5e354bb; QA paused before starting; Resume point updated | PR #32, PR #31 |
| 2026-12-05 | solution-architect | Architecture v1.0.5, ADR-007, #33 rulings, C26 done; #25/#33 closed, #35 new — ec1d1ad | NUT-1 14093, NUT-14 14094 |
| 2026-12-05 | ux-expert | UX spec 0.7.2 toast look + focus ring (QLT-02/11) — ea7beb5 | NUT-14 14091 |
| 2026-12-05 | reviewers | NUT-14 round 1: standards RC (Major STD-01), quality RC (Crit QLT-01, Major QLT-02/03), performance AWC, security AWC | NUT-14 14086–14089 |
| 2026-12-05 | orchestrator | NUT-14 G5 PASS at 2d8960d (lint, tsc, unit 578, build; CI 47603703541); review + QA wave started; architect on #33 + C26 | NUT-14 14084, NUT-1 14085 |
| 2026-12-05 | developer | NUT-14 implemented, PR #32; issues #33 (architecture) and #34 (follow-up) | NUT-14 14083 |
| 2026-12-05 | orchestrator | PR #28 squash-merged → master 499ed59 (arch v1.0.4, PRD v0.7, governance); ledger continues on `docs/NUT-1-status-sprint-01-c`; NUT-14 → developer | NUT-14 14057 |
| 2026-12-05 | housekeeper | After NUT-12: 100 scratch items deleted (~1 GB); worktrees moved to `Nutrelia App-worktrees/`; branches kept (NUT-12 branch needs `-D` by a person) — 0435626 | `docs/00-governance/housekeeping-log.md` |
| 2026-12-05 | qa-engineer | NUT-12 → Done | NUT-12 14056 |
| 2026-12-05 | orchestrator | M1–M6 done; PR #24 squash-merged → master **a0e600f** (CI 47536368924) | PR #24 |
| 2026-12-05 | master | NUT-12 story gate: CONDITIONAL GO; D-018, D-019; C22–C28; RISK-017; #30 | NUT-12 14051, gate-log |
| 2026-12-05 | orchestrator | NUT-12 round 2 consolidated summary — e25ca78 | `docs/06-reviews/NUT-12/consolidated.md` |
| 2026-12-05 | qa-engineer | NUT-12 round 2 ACCEPT 8/8; unit 517, e2e 52, lint/tsc/build 0; DEF-002/003 closed; CI 47534952561 — 017b956 | NUT-12 14048, PR #24 |
| 2026-12-05 | orchestrator | Resumed. No CI on af01395 because PR #24 conflicted with master (ledger); merged master → 78691ce | PR #24 |
| 2026-12-04 | orchestrator | Paused mid NUT-12 QA round 2 | PR #24 |
| 2026-12-04 | qa-engineer | NUT-12 round 2 partial: DEF-002 clean-clone pass, DEF-003 + SEC-01 73/73 — 9c04d6e | `tests/acceptance/nut-12/round2-reverify.test.ts` |
| 2026-12-04 | housekeeper | housekeeper · deleted 0 files · removed 3 local branches · pushed 0 · issues 3 (scratch + wt-c13 not removed, see housekeeping-log) | `docs/00-governance/housekeeping-log.md` |
| 2026-12-04 | orchestrator | NUT-12 consolidated round 1: A1–A4 must-fix + B1–B13; → developer; Jira In Progress (Changes Requested) | `docs/06-reviews/NUT-12/consolidated.md`, PR #24 |
| 2026-12-04 | qa-engineer | NUT-12 QA: REJECT 7/8 (AC-3 = DEF-002 Sev-2, NUT-74/#26); DEF-003 Sev-4 (NUT-75/#27); regression 383 unit / 48 e2e; C18 closed — e978236 | NUT-12, PR #24 |
| 2026-12-04 | reviewers | NUT-12 round 1: quality RC (Blocker QLT-01, Major QLT-02), performance RC (Major PRF-01, PRF-02), standards AWC, security AWC | NUT-12 13974–13979 |
| 2026-12-04 | solution-architect | Architecture v1.0.4: /api/live for monitors (PRF-01), postinstall generate (PRF-02), vercel-build guard SEC-01, seed guard rule SEC-02 (S2) — af15b26 | NUT-12 13977 |
| 2026-12-04 | orchestrator | G5 PASS NUT-12 at 06ae229 (CI 47364092538; npm test 244/244); docs PR #16 merged 4706640 | NUT-12 13973 |
| 2026-12-04 | developer | NUT-12 implemented, PR #24 ready | NUT-12 13972 |
| 2026-12-04 | solution-architect | Architecture v1.0.3: C20 redirect rule, style-src-attr ADR gate, /dev/components, NUT-14 deps; #22 closed — d5e6e29 | NUT-1 13967 |
| 2026-12-04 | ux-expert | UX spec 0.7.1: --on-error, shadow, 768 px, toast 5 s; #21 closed; Q29 proposal — f833517 | NUT-14 13966 |
| 2026-12-04 | product-owner | NUT-13/NUT-14 QA questions resolved (NUT-14 AC-9 /dev/components; NUT-13 AC-9, Table); DoR re-validated; #21–#23 | NUT-13 13965, NUT-14 13964 |
| 2026-12-04 | qa-engineer | NUT-13 (106) and NUT-14 (91) test design — 2c7b79a | NUT-13 13962, NUT-14 13963 |
| 2026-12-04 | housekeeper | Post-NUT-11: 3 local branches removed; wt-c13 + scratch kept (script would delete live worktrees → #20) — fb09f70 | `docs/00-governance/housekeeping-log.md` |
| 2026-12-04 | qa-engineer | NUT-11 → Done | NUT-11 13960 |
| 2026-12-04 | orchestrator | PR #9 squash-merged → master 45bc8c8; labels g6-pass/g7-pass | PR #9, Jira NUT-11 |
| 2026-12-04 | developer | NUT-11 short fix pass: DEF-001/QLT-13, SEC-11, QLT-14 → 81b1173, CI 47352403989 green | NUT-11 13954 |
| 2026-12-04 | reviewers + QA | NUT-11 round 2 on e8a21ca: perf APPROVE, std/qual/sec AWC (0 B/C/M); QA ACCEPT 8/8; DEF-001 Sev-3 (NUT-73, #15) | NUT-11 13946–13951 |
| 2026-12-04 | developer | NUT-11 fix pass round 1 finished → e8a21ca, CI 47343314349 green | NUT-11 13944 |
| 2026-12-04 | master | NUT-11 story gate (G6+G7): CONDITIONAL GO at 81b1173; PR #9 may merge now; C18–C21; D-017; RISK-016 | `docs/00-governance/gate-log.md`, Jira NUT-11, PR #9 |
| 2026-12-04 | orchestrator | Consolidated NUT-11 round 1: 3 must-fix (QLT-01, QLT-02, STD-01) + 17 Minor; → developer | `docs/06-reviews/NUT-11/consolidated.md` |
| 2026-12-04 | qa-engineer | NUT-11 QA: REJECT 7/8 (AC-6 = QLT-01); regression 121 unit / 33 e2e green; 0 new defects — 303ae42 | NUT-11 13931, `docs/07-qa/NUT-11-test-report.md` |
| 2026-12-04 | reviewers | NUT-11 round 1 final: standards RC (Major STD-01), quality RC (Crit QLT-01, Major QLT-02), performance AWC, security AWC | NUT-11 13912/13913/13915/13916 |
| 2026-12-04 | qa-engineer | NUT-12 test design | NUT-12 13914, `docs/07-qa/NUT-12-test-cases.md` |
| 2026-12-03 | master | D-016: H1 + H2 Done (Santhosh, guide Parts 1–6); H3 Resend open, before S2; RISK-008 → 6 🟢 | NUT-1 13911, `docs/00-governance/` |
| 2026-12-03 | orchestrator | PAUSED (delivery-lead reboot) mid review wave; WIP drafts committed to PR #9 branch | NUT-11, PR #9 |
| 2026-12-03 | reviewers + QA | Review/QA wave started, paused with draft reports (see Resume point) | `docs/06-reviews/NUT-11/` |
| 2026-12-03 | orchestrator | G5 PASS at 74bd5f5 (observation G5-OBS-1 CRLF) | NUT-11 13906 |
| 2026-12-03 | developer | NUT-11 implemented, PR #9 ready, CI green (run 47157209776) | NUT-11 13894, PR #9 |
| 2026-12-03 | qa-engineer | NUT-11 test design | NUT-11 13891, `docs/07-qa/NUT-11-test-cases.md` |
| 2026-12-03 | master | D-014 S1 starts 3 Dec; C13 + F-07 closed (bed5eb1, PR #6); D-015 OQ-08 closed (Santhosh accepts 59 FRs v1.0) | NUT-1 13885, 13887, `docs/00-governance/` |
| 2026-12-03 | scrum-master | Sprint 1 plan dates 3–12 Dec; Jira sprint 38 started | NUT-1 13884, `docs/05-backlog/sprint-01-plan.md` |
| 2026-12-03 | orchestrator | PR #1 squash-merged (bc1aee4); Sprint 1 started early on Santhosh's instruction | NUT-1 13883 |
| 2026-12-03 | housekeeper | End of inception run: deleted 43 scratch items in .claude/tmp, pushed 0, issues 1 (human-owned uncommitted files, left alone) | `docs/00-governance/housekeeping-log.md` |
| 2026-12-03 | orchestrator | PR #1 marked ready (docs-only, 27 files); merge into master left for the start of the next run | PR #1 |
| 2026-12-03 | master | Lean G4: CONDITIONAL GO (C9–C12 closed; C8, C13–C17 open); D-012a, D-013; RISK-008 revised, RISK-015 new | NUT-1 13878, `docs/00-governance/gate-log.md` |
| 2026-12-03 | scrum-master | NUT-11..19 → Ready For Dev after PO DoR validation (9/9 READY) — 6791ae3 | NUT-1 13873 |
| 2026-12-03 | product-owner | DoR validation; EPIC-13 backup enabler STORY-13.03 (S6); A-30 accepted; consistency 0 Critical/Major — 5bda859 | NUT-1 13873 |
| 2026-12-03 | scrum-master | Sprint 1 plan: 9 stories NUT-11..19 (43 pts, Tue 8–Sat 12 Dec), sub-tasks NUT-20..72, Jira sprint "NUT Sprint 1" — 99da093 | NUT-1 13860, `docs/05-backlog/sprint-01-plan.md` |
| 2026-12-03 | solution-architect | F-04: architecture v1.0.1, backup job §9.7 (S6 enabler), H6 split a/b/c; TGT-07 A-29/A-31 — 890b398; GitHub #5 tech-debt | NUT-1 13859 |
| 2026-12-03 | ux-expert | F-01..F-03: UX spec v0.7, TGT-07 states §6.T — 3850276 | NUT-1 13858 |
| 2026-12-03 | product-owner | Epics EPIC-01..08, 13 = NUT-2..10; consistency report; C12 resolved (full BR-005/006 from LOG-18 in S5) — ec85674 | NUT-1 13854 |
| 2026-12-03 | solution-architect | C9: architecture v1.0 (59 FRs, TGT-07, S9) — 05b9291 | NUT-1 13852 |
| 2026-12-03 | product-manager | C10: PRD + release plan v0.6 (NFR-12/A-06, NFR-08, S2 text) — 7122a55 | NUT-1 13851, `docs/02-product/` |
| 2026-12-03 | master | G2 attempt-3 record finalised (RISK-005/007/008 fixed); governance committed 783526b | `docs/00-governance/` |
| 2026-12-03 | business-analyst | C11: brief release date 19 Jan — 0abb5d7 | NUT-1 13850 |
| 2026-12-03 | orchestrator | Session resumed; briefs for G2 close-out and C9/C10/C11 | NUT-1 13849 |
| 2026-12-03 | master | G2 attempt 3: CONDITIONAL GO on v0.5 (C8–C12, H1–H6); D-002a, D-006..D-012; RISK-012..014 new | NUT-1 13848 |
| 2026-12-03 | product-manager | PRD + release plan v0.5: SP-08 rejected, short S9, G8-ready 19 Jan (D-011) — 1980d00 | `docs/02-product/` |
| 2026-12-03 | product-manager | PRD + release plan v0.4: C7, D-006..D-010 — f11e270 | `docs/02-product/` |
| 2026-12-03 | business-analyst | OQ-01..05 closed per D-006..D-010 — 0081b70 | `docs/01-discovery/` |
| 2026-12-03 | solution-architect | Architecture v0.2 + ADR-001..006, preview setup — 0c20ac4 | `docs/04-architecture/` |
| 2026-12-03 | master | G2 attempt 2: CONDITIONAL GO (C5–C8); D-004, D-005 recorded; risks revised | `docs/00-governance/gate-log.md` |
| 2026-12-03 | product-manager | PRD + release plan v0.3: 8 sprints to 15 Jan 2027, v1.1 deferred list (D-004) | `docs/02-product/` |
| 2026-12-03 | business-analyst | Brief updated for G2 condition C3 | `docs/01-discovery/project-brief.md` |
| 2026-12-03 | master | G2 attempt 1: CONDITIONAL GO (C1–C5); D-001..D-003 recorded | `docs/00-governance/` |
| 2026-12-03 | orchestrator | Delivery lead decisions received: D-001 vertical-slice sprints with working screens, D-002 hosted Vercel preview + Neon preview DB (Santhosh sets up), D-003 HUMAN_APPROVAL_POINTS = none, customer reviews non-blocking | NUT-1 |
| 2026-12-03 | product-manager | PRD v0.2 (127 FRs) + release plan v0.2 (17 vertical-slice sprints, MVP after S11) | `docs/02-product/prd.md`, `docs/02-product/release-plan.md` |
| 2026-12-03 | business-analyst | Lean project brief (GOAL-01..06, BR, OQ-01..05) | `docs/01-discovery/project-brief.md` |
| 2026-12-03 | orchestrator | Docs PR opened | https://github.com/sankumar76/Nutrelia-App/pull/1 |
| 2026-12-03 | orchestrator | G0 intake checked (pass); size L; method agile-customer-review; Intake issue NUT-1 created; branch `docs/NUT-1-inception` created | NUT-1, `docs/project-state.md` |
