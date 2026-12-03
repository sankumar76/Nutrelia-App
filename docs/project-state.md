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
| Docs branch / PR   | `docs/NUT-1-inception` · [PR #1](https://github.com/sankumar76/Nutrelia-App/pull/1) (draft) |
| Current phase      | Solution Design + Backlog (lean G4) |
| Last gate passed   | G2 CONDITIONAL GO (attempt 2, 2026-12-03) |
| Next gate          | G4 (G3 + G4 checklists), decided by master |
| Release target     | v1.0 G8-ready by Fri 15 Jan 2027; S1–S8 from 8 Dec (D-004); 58 FRs v1.0, 69 v1.1, 3 Later |
| Current sprint     | —                        |
| Overall health     | 🟢 Green                 |
| Last updated       | 2026-12-03 by orchestrator |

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
| G1 Discovery            | 🟡 Conditional GO — decided with G2 (lean) | 2026-12-03 | gate-log G2 attempt 2 |
| G2 Product Definition   | 🟡 Conditional GO (attempt 2, after D-004; conditions C5–C8) | 2026-12-03 | gate-log G2 attempt 2; NUT-1 comment 13837 |
| G3 Solution Design      | ⏳ Pending — UX already approved 2026-11-19 | | |
| G4 Backlog Ready        | ⏳ Pending | | |
| G8 Release Readiness    | ⏳ Pending | | |

## Story Board (current sprint)

| Story ID | Title | Status | Owner agent | G5 | G6 | G7 | Notes |
|----------|-------|--------|-------------|----|----|----|-------|

## Open Questions

| ID | Question | Raised by | Owner | Needed by | Status |
|----|----------|-----------|-------|-----------|--------|
| OQ-01..07 | See PRD §12 (metrics, target safety, licences, legal review, fixtures, scope assumptions) | BA / PM | Santhosh | per PRD | Open, non-blocking (proceeding on recommendations) |
| OQ-08 | Sponsor accepts the D-004 trade-off (58 FRs in v1.0, rest v1.1) | PM | Santhosh | 2026-12-08 | Open, assumed accepted |
| OQ-09 | INDB / IFCT data files supplied | PM | Santhosh | 2026-12-22 (before S5) | Open, dependency |

## Blockers

| ID | Description | Since | Owner | Action |
|----|-------------|-------|-------|--------|

## Activity Log (newest first)

> One line per hand-off or gate: date · agent · what happened · artefact links. In `local` and
> `github` modes this is the project's conversation trail (it replaces Jira comments).

| Date | Agent | Action | Artefacts |
|------|-------|--------|-----------|
| 2026-12-03 | master | G2 attempt 2: CONDITIONAL GO (C5–C8); D-004, D-005 recorded; risks revised | `docs/00-governance/gate-log.md` |
| 2026-12-03 | product-manager | PRD + release plan v0.3: 8 sprints to 15 Jan 2027, v1.1 deferred list (D-004) | `docs/02-product/` |
| 2026-12-03 | business-analyst | Brief updated for G2 condition C3 | `docs/01-discovery/project-brief.md` |
| 2026-12-03 | master | G2 attempt 1: CONDITIONAL GO (C1–C5); D-001..D-003 recorded | `docs/00-governance/` |
| 2026-12-03 | orchestrator | Delivery lead decisions received: D-001 vertical-slice sprints with working screens, D-002 hosted Vercel preview + Neon preview DB (Santhosh sets up), D-003 HUMAN_APPROVAL_POINTS = none, customer reviews non-blocking | NUT-1 |
| 2026-12-03 | product-manager | PRD v0.2 (127 FRs) + release plan v0.2 (17 vertical-slice sprints, MVP after S11) | `docs/02-product/prd.md`, `docs/02-product/release-plan.md` |
| 2026-12-03 | business-analyst | Lean project brief (GOAL-01..06, BR, OQ-01..05) | `docs/01-discovery/project-brief.md` |
| 2026-12-03 | orchestrator | Docs PR opened | https://github.com/sankumar76/Nutrelia-App/pull/1 |
| 2026-12-03 | orchestrator | G0 intake checked (pass); size L; method agile-customer-review; Intake issue NUT-1 created; branch `docs/NUT-1-inception` created | NUT-1, `docs/project-state.md` |
