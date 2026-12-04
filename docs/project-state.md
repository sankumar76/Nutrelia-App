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
| Last gate passed   | G4 CONDITIONAL GO (lean G3+G4, attempt 1, 2026-12-03; open C8, C14–C17; C13 closed by PR #6) |
| Next gate          | Story gates (G5–G7) for NUT-11..19; CR after Sprint 1 (non-blocking) |
| Release target     | v1.0 G8-ready **Tue 19 Jan 2027** (D-011); S1 from Thu 3 Dec (D-014), S2–S8 dates unchanged + short S9 (16–19 Jan); 59 FRs v1.0 (~81 stories), 69 v1.1, 3 Later (131 total) |
| Current sprint     | Sprint 1 active (Thu 3 – Sat 12 Dec 2026, D-014; Jira "NUT Sprint 1" id 38 started) |
| Overall health     | 🟢 Green                 |
| Last updated       | 2026-12-03 by orchestrator (PAUSED for delivery-lead reboot) |

## ⏸ Resume point (paused 2026-12-03, delivery-lead reboot)

- **Story:** NUT-11 (STORY-01.01), branch `feat/NUT-11-project-setup-ci`, [PR #9](https://github.com/sankumar76/Nutrelia-App/pull/9) (not merged). Code head before the WIP commit: `74bd5f5` (CI run 47157209776 green).
- **Gate reached:** G5 PASS (orchestrator) at 74bd5f5: eslint 0, tsc 0, vitest 31 passed (src/lib 100 % lines), build OK, Playwright 7/7.
- **G5-OBS-1 (line endings):** on Windows (`core.autocrlf=true`) `prettier --check .`, part of `npm run lint`, fails on 29 files because of CRLF only (passes with `--end-of-line auto`). `.gitattributes` forces LF only for `*.sh` and `.husky/*`. reviewer-standards rated it **Major (STD-01)**; fix: add `* text=auto eol=lf` to `.gitattributes`.
- **In progress: review + QA wave, all paused mid-way.** Draft reports (marked DRAFT) are committed in `docs/06-reviews/NUT-11/`:
  - standards: provisional REQUEST CHANGES (Major 1 STD-01; Minor 5; Info 4)
  - quality: provisional REQUEST CHANGES (Critical 1 QLT-01 env failure keeps serving 500s instead of exiting; Major 1 QLT-02 no test fails if the boot-time env check is removed; Minor 3; Info 3)
  - performance: provisional APPROVE WITH COMMENTS (Minor 3; Info 3)
  - security: no verdict yet (so far Minor 5; Info 3; no Blocker/Critical/Major)
  - QA: test design `docs/07-qa/NUT-11-test-cases.md` committed; no AC verified yet, no tests automated, no report.
- **Next on resume (orchestrator):**
  1. Fresh agents finish the four reviews (each draft lists "Not yet reviewed"); they read the drafts, not start over.
  2. In parallel, QA runs the full verification and writes `docs/07-qa/NUT-11-test-report.md`.
  3. Consolidate all findings in `docs/06-reviews/NUT-11/consolidated.md`; developer fixes in one pass (at least STD-01, QLT-01, QLT-02).
  4. Re-review by the requesting reviewers plus QA re-verification, then the story gate and the squash merge (all-auto).
  5. Then continue Sprint 1 from NUT-12.
- **Housekeeping pending:** delete remote branch `tmp/NUT-11-ac4-violations` (fake token, closed PR #10; SEC-08: `refs/pull/10/head` keeps it); delete merged `docs/NUT-1-sprint-01-start`; local branch `feat/NUT-11-project-setup-ci-wt` in worktree `.claude/tmp/wt-c13`.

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
| STORY-01.01 · NUT-11 | Project setup and CI, security headers (8 pts) | In Review (paused) | developer | ✅ 74bd5f5 | ⏸ drafts | ⏸ | PR #9; G5-OBS-1; see Resume point |
| STORY-01.02 · NUT-12 | Prisma, Neon, first migration, vercel-build (3) | Ready (DoR validated) | developer | | | | |
| STORY-01.03 · NUT-13 | Email transport config (3) | Ready (DoR validated) | developer | | | | First to cut to S2 |
| STORY-01.04 · NUT-14 | Design tokens and base components, DS-01 (5) | Ready (DoR validated) | developer | | | | |
| STORY-01.05 · NUT-15 | Responsive app shell and empty Diary, DS-01 (5) | Ready (DoR validated) | developer | | | | |
| STORY-01.06 · NUT-16 | Four-width checks, a11y baseline, DS-01 (3) | Ready (DoR validated) | developer | | | | |
| STORY-02.01 · NUT-17 | Register, password rules, strength meter, AUTH-01/02 (8) | Ready (DoR validated) | developer | | | | Heaviest |
| STORY-02.02 · NUT-18 | Log in/out, case-insensitive IDs, AUTH-10/11 (5) | Ready (DoR validated) | developer | | | | |
| STORY-03.01 · NUT-19 | 18+ gate on date of birth, PROF-04 (3) | Ready (DoR validated) | developer | | | | |

## Open Questions

| ID | Question | Raised by | Owner | Needed by | Status |
|----|----------|-----------|-------|-----------|--------|
| OQ-01..07, OQ-10 | Closed by Santhosh decisions D-006..D-011 (decision log) | BA / PM | Santhosh | — | Closed 2026-12-03 |
| OQ-08 | Sponsor accepts the D-004 trade-off (59 FRs in v1.0, rest v1.1) | PM | Santhosh | 2026-12-08 | Closed 2026-12-03 — accepted (D-015) |
| OQ-09 | INDB / IFCT data files + licence evidence (ICMR-NIN for IFCT 2017, Anuvaad terms for INDB) = H4 | PM | Santhosh | 2026-12-22 (before S5) | Open, dependency |

### Human actions tracked to G8 (Santhosh; agents never do these)

| # | Action | Needed by | Risk | Status |
|---|--------|-----------|------|--------|
| H1 | Fork `sanprojects76/Nutrelia-App`, Vercel project (Production Branch `release`), Neon native integration | Fri 4 Dec (Vercel/Neon by 12 Dec at the latest; D-014) | RISK-008 | Done 2026-12-03 (Santhosh; guide Parts 1–6; D-016) |
| H2 | Preview env vars; Vercel Authentication on | 10 Dec | RISK-008 | Done 2026-12-03 (Santhosh; guide Parts 1–6; D-016) |
| H3 | Resend account + API key in Preview (guide Part 7) | 15 Dec | RISK-008 | Open — before S2 (Santhosh); `/dev/outbox` until then (D-016) |
| H4 | INDB/IFCT files + licence evidence | 22 Dec | RISK-011, RISK-005 | Open |
| H5 | Dietitian validates target constants (D-008) — **G8 condition** | target 15 Jan; before 19 Jan | RISK-012 | Open |
| H6a | Backup role, `BACKUP_DATABASE_URL`, `BACKUP_AGE_RECIPIENT`/`BACKUP_ENABLED` variables, `age` key pair (~20 min; architecture §9.7) | Wed 6 Jan (ask with the S5 review, 1 Jan) | RISK-008 | Open |
| H6b | Sentry, uptime monitor, alert test | Wed 13 Jan | RISK-008 | Open |
| H6c | Restore drill (one command, ~15 min) | Tue 12 / Wed 13 Jan (retry until 15 Jan) | RISK-008 | Open |

### Open gate conditions

| # | Owner | Change | Due | Status |
|---|-------|--------|-----|--------|
| C8 | scrum-master | Re-forecast vs 19 Jan from S1–S2 throughput; confirm S6 slot for STORY-13.03 | Thu 17 Dec | Open |
| C9–C12 | architect / PM / BA / PO | Architecture coverage, PRD NFR text, brief dates, S5 data sequencing | G4 | Closed (verified at G4) |
| C13 | orchestrator → **Santhosh** | Apply D-012a replacement text to `docs/standards/coding-standards.md` §10; reviewers now follow §10 directly (D-012a is the authority behind it); F-07 closed with it | before first S1 story gate | Closed 2026-12-03 — bed5eb1 / PR #6 (gate-log G4 condition update) |
| C14 | scrum-master (PO decides cuts) | Mid-sprint load check; apply the agreed cut order on a trigger | Thu 10 Dec | Open |
| C15 | product-manager | F-05 wording; S6 at 10 stories (~81 total); H6a/b/c dates (F-16) | Thu 17 Dec | Open |
| C16 | ux-expert | Water/Sharing tabs not shown in v1.0 (F-15); header status | Tue 15 Dec | Open |
| C17 | business-analyst | Brief note to 59 FRs, S9, release plan v0.6; glossary (F-06) | G8 at the latest | Open |

## Blockers

| ID | Description | Since | Owner | Action |
|----|-------------|-------|-------|--------|

## Activity Log (newest first)

> One line per hand-off or gate: date · agent · what happened · artefact links. In `local` and
> `github` modes this is the project's conversation trail (it replaces Jira comments).

| Date | Agent | Action | Artefacts |
|------|-------|--------|-----------|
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
