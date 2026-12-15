# EPIC-01: Foundation and design system

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S1, S2, S9); landing page and first admin are v1.1 (EPIC-12 / PUB-01) |
| Priority | 1 (enabler: everything depends on it) |
| Status | Draft |
| Jira | see `backlog.md` epic map |

## Goal & User Value
Santhosh and testers open a live preview in Sprint 1 and see the real app shell, in the approved look, on phone and laptop. Behind it: the repo, CI, database migrations, email and observability that every later story relies on. Names and foods are shown in tidy Title Case (`chapathi` becomes `Chapathi`).

## Requirements Covered
- Functional (4): DS-01, UI-CAP-01, UI-CAP-02, UI-CAP-03
- Enablers (4, no FR; each justified by a dependent FR or NFR): repo scaffold and CI (NFR-09, NFR-18, NFR-19); Prisma, Neon and `vercel-build` (NFR-08, NFR-20); email transport config (AUTH-03/04, NFR-16); observability (NFR-13, NFR-04)
- Non-functional owned here: NFR-04 (secret scan, no PII in logs), NFR-05/06 (axe and viewport matrix in CI), NFR-09 (coverage gate), NFR-10 (strings ESLint rule), NFR-13, NFR-18, NFR-19/20 (preview per sprint)
- Business rules: none

## Scope
**In:** scaffold, CI per architecture §9.2, Prisma + first migration (`pg_trgm`), env schema, shadcn/ui tokens (UX §7), light and dark, responsive shell (sidebar 768 px and up, bottom bar below), `toTitleCase()`, Sentry and request IDs.
**Out:** landing page (PUB-01), PWA (PWA-01/02), admin (all v1.1). Hosting setup is human work (H1-H3, H6a-c); agents never deploy.

## UX & Architecture References
- Screens: app shell, SCR-24 error / not found, SCR-27 More (v1.0 bar = Diary, Foods, More, A-ARCH-04); UX §7, §8
- Components: C01, C13, C14, C15; ADR-001, ADR-005; architecture §9.2, §9.3, §10

## Stories (ordered, candidates for scrum-master)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-01.01 Project setup and CI (enabler) | Scaffold, lint, type-check, test, secret scan, CI minutes controls, **security headers and nonce CSP in `src/proxy.ts` (AC-8, NFR-03; confirmed by PO 2026-12-03, +3 points, story = 8)** | Enabler (no user value alone; unblocks all) | docs PR #1 merged |  S1 |
| 2 | STORY-01.02 Prisma, Neon, first migration, `vercel-build` (enabler) | Migrations apply on preview; drift check in CI | Enabler | 01.01 | S1 |
| 3 | STORY-01.03 Email transport config (enabler) | `resend` and `outbox` adapters; preview outbox page | Enabler | 01.02, 01.04 (H3 not needed for the gate) | S1 |
| 4 | STORY-01.04 Design tokens and base components (DS-01) | UX §7 tokens in shadcn theme, light + dark | Workflow step 1 | 01.01 | S1 |
| 5 | STORY-01.05 Responsive app shell (DS-01) | Side menu, phone bottom bar, empty Diary page opens | Workflow step 2 | 01.04 | S1 |
| 6 | STORY-01.06 Four-width checks and a11y baseline (DS-01) | axe and viewport tests at 360/768/1024/1440 | Workflow step 3 | 01.05, 02.02, 03.01 (covers Register and Log in) | S1 |
| 7 | STORY-01.07 `toTitleCase()` applied on save (UI-CAP-01, 03) | One tested utility, basic rules | Business-rule variation (basic) | 01.01 | S2 |
| 8 | STORY-01.08 Observability (enabler) | Request IDs, redacting logger, Sentry, alert test | Enabler | 01.01, H6b for Sentry (13 Jan; logger and request ID first) | S2 |
| 9 | STORY-01.09 Title Case joiner, all-caps, apostrophe, hyphen rules (UI-CAP-02) | `Haldiram's`, `Rava-Upma`, `USDA` | Business-rule variation (advanced) | 01.07 | S9 |
| 10 | STORY-01.10 Input text 16 px below 768 px (change request CR-S1-01, Q29 = A) | Inputs, textareas and selects use 16 px under 768 px so iPhone Safari does not zoom on focus; all other type unchanged | Business-rule variation (one component rule) | 01.04, ux-expert spec | S2 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given a fresh clone, when CI runs, then build, lint, `tsc`, unit tests and the secret scan pass and drift check reports 0 drift.
- [ ] EAC-2: Given the preview, when opened at 360, 768, 1024 and 1440 px, then there is no horizontal page scroll and axe reports 0 serious or critical violations (NFR-05, NFR-06).
- [ ] EAC-3: Given the UI source, then colours, radius and fonts come from UX §7 / ADR-005 tokens ("Calm Teal"; solid primary buttons; the one subtle glass card style; gradient only for logo and rings). Per D-012 these take precedence over coding-standards §10 examples (`#22c55e`, `#3b82f6`, glass, gradient); reviewers raise no finding against code that follows UX §7.
- [ ] EAC-4: Given any user-visible string, then it comes from `en.json` (ESLint rule, NFR-10).
- [ ] EAC-5: Given `chapathi` and `haldiram's rava-upma USDA`, when saved, then `Chapathi` and `Haldiram's Rava-Upma USDA` (UI-CAP-01..03).
- [ ] EAC-6: Given a forced server error, then it is logged with a request ID and no PII, and the alert test fires (NFR-13).
- [ ] EAC-7: Given any page response from the built app, then it carries a per-request nonce CSP (no `unsafe-inline` scripts), HSTS, `frame-ancestors 'none'`, `nosniff` and a strict referrer policy, and the header e2e check stays in CI (NFR-03; STORY-01.01 AC-8).

## Dependencies & Risks
Human actions H1 (fork, Vercel, Neon, by 8-12 Dec), H2, H3 (Resend, 15 Dec), H6b (Sentry, monitor, alert test, 13 Jan): RISK-008. The backup job (H6a) is EPIC-13, not here. CI minutes: RISK-014. Coding-standards §10 is stale (D-012; see consistency report).
