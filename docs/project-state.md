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
| Automation         | full · human approval at G2, G4, G8 · merge policy all-auto |
| Docs branch / PR   | `docs/NUT-1-inception` · PR: pending |
| Current phase      | Discovery + Product Definition (lean G2) |
| Last gate passed   | G0 Intake (orchestrator check, 2026-12-03) |
| Next gate          | G2 (G1 + G2 checklists) — human approval point |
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
| G1 Discovery            | ⏳ Pending — decided with G2 (lean) | | |
| G2 Product Definition   | ⏳ Pending | | |
| G3 Solution Design      | ⏳ Pending — UX already approved 2026-11-19 | | |
| G4 Backlog Ready        | ⏳ Pending | | |
| G8 Release Readiness    | ⏳ Pending | | |

## Story Board (current sprint)

| Story ID | Title | Status | Owner agent | G5 | G6 | G7 | Notes |
|----------|-------|--------|-------------|----|----|----|-------|

## Open Questions

| ID | Question | Raised by | Owner | Needed by | Status |
|----|----------|-----------|-------|-----------|--------|

## Blockers

| ID | Description | Since | Owner | Action |
|----|-------------|-------|-------|--------|

## Activity Log (newest first)

> One line per hand-off or gate: date · agent · what happened · artefact links. In `local` and
> `github` modes this is the project's conversation trail (it replaces Jira comments).

| Date | Agent | Action | Artefacts |
|------|-------|--------|-----------|
| 2026-12-03 | orchestrator | G0 intake checked (pass); size L; method agile-customer-review; Intake issue NUT-1 created; branch `docs/NUT-1-inception` created | NUT-1, `docs/project-state.md` |
