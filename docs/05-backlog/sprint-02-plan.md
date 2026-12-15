# Sprint 02 Plan

| Field | Value |
|-------|-------|
| Dates | **Wed 16 Dec 2026 to target Wed 23 Dec; outer limit Sat 26 Dec** (see Capacity). Midpoint check Mon 21 Dec (D-020). Review package on the last day. Release plan v0.6 still shows "Sun 13 to Thu 17 Dec": not edited here, the C8 re-forecast (Thu 17 Dec) replaces it |
| Sprint goal | A tester can register with consent and the health disclaimer, verify the email, reset a forgotten password and be protected by login and sign-up throttles, on a preview that holds test data only |
| Method | agile-customer-review, non-blocking customer review (D-003); Jira sprint "NUT Sprint 2" (if the sprint cannot be set by tool, label `sprint-02` carries it) |
| Capacity | **43 points, 11 items** (the 42 points of the ten stories below plus the C41 enabler STORY-01.12, 1 pt, D-039 (4), C64; STORY-02.04 re-sized 3 to 4 on 2026-12-15 for the OQ-ARCH-15 AC, consistency-report 8.4). Assumption: S1 delivered 43 points / 9 stories in 13 calendar days, of which 4 were lost to an environment pause (about 9 effective days, 4.8 points or 1.0 story per effective day). S2 plans 43 points, equal to the 43 proven (no headroom left; the cut order below is the buffer). S2 is the first sprint with two developer slots; the planning rate is 1.25 stories per day (target end Wed 23 Dec), the proven rate 1.0 per day gives the outer limit Sat 26 Dec. Build and e2e runs stay serialised through the build lock and the memory guard, which caps the gain from the second slot |
| Facilitator | scrum-master |
| Status | **Wave 1 Ready for Dev on 2026-12-15** (G4 CONDITIONAL GO, D-039; NUT-114, 97, 98, 107, 108, 115). Wave 2 (NUT-116 to 120) stays Draft until its own DoR. Jira sprint 71 is not started. C49 closed (PO section in EPIC-02). **G-5:** the table below ranks 02.12 (rank 2) before 01.10 (rank 3), but execution order is 01.10 first (NUT-115 blocks NUT-107 in Jira, lane plan rule 2); Jira links govern, rank numbers are kept as written |

## Must finish before the sprint starts (not a story)

| Item | Owner | What | Where |
|------|-------|------|-------|
| **C54 (a) Sentry tripwire** | developer | Replace the `it.todo` in `tests/config/age-gate-redaction.test.ts` with the real tripwire test (no `@sentry/*` import or init may reach `master` while the register path can emit a date of birth). Tiny, no Jira item by convention | GitHub [#82](https://github.com/sankumar76/Nutrelia-App/issues/82), PR #95. **Re-ruled by D-039 (3): it gates the merge of every S2 story PR, not branch creation or the sprint start.** NUT-97 merges `origin/master` containing #95 before T3 (same test file). Also gates STORY-01.08 (C54 (c)) |

## Committed stories (in rank order)

| Rank | Story | Jira | Pts | Lane | Depends on | Carries |
|------|-------|------|-----|------|-----------|---------|
| 0 | STORY-01.11 CI e2e sharding (PRF-02), enabler | NUT-114 | 1 | B first | none | architecture v1.0.13 §9.2; #88; **must merge before any S2 story that adds e2e tests merges**. Displaces STORY-06.01 (PO rule) |
| 1 | STORY-02.05 Login lockout and sign-up throttle (AUTH-06, SEC-01) | NUT-97 | 8 | A | NUT-114 first; C54 (a) PR #95 before any merge (D-039 (3)); NUT-149 (C41) before its gate; `RATE_LIMIT_HMAC_SECRET` in Preview (H2, D-016) re-confirmed by Santhosh (C67) | **C48/HS-5 exit, C49**, PRF-02 `transaction: true`, #74 list size decision, RISK-021 |
| 1a | STORY-01.12 Database sessions are UTC, enforced (C41 enabler, D-039 (4), C64) | NUT-149 | 1 | A, parallel with NUT-97 T1 to T5 | PR #95 merged in | Blocks the NUT-97 story gate, NUT-98 T4 (NUT-134) and NUT-117. 5 ACs; fallback if Neon owner rights fail (A-ARCH-14): C67 |
| 2 | STORY-02.12 Required-field convention R-1 (+ sub-task NUT-108) | NUT-107 | 2 | B | NUT-16 (Done) | **C60** (G8 blocker): empty both waiver sets, fix QLT-18 and QLT-19 |
| 3 | STORY-01.10 Field text 16 px below 768 px (Q29 = A) | NUT-115 | 2 | B, together with 02.12 | NUT-14 | **C62**, D-038, ux-spec 0.9.3 section 4.6 |
| 4 | STORY-02.11 Preview outbox hardening (enabler) | NUT-98 | 8 | A, after 02.05 | NUT-13 (Done); 02.05 merged (same `registerAction`) | **C45, C42 purge, C46**, C47, **C59 exit**, HS-1 to HS-3 |
| 5 | STORY-01.08 Observability (enabler) | NUT-116 | 5 | B | **C54 (a) on `master`**; 01.10 and 02.12 merged (no hard dependency, ordering only) | **C54 (b) AC and (c) rule, C53, C36 (DEF-011), C40 (DEF-016, #49), C21, #45, C52** |
| 6 | STORY-02.03 Email verification (AUTH-03) | NUT-117 | 5 | A, after 02.11 | **NUT-98 merged first (HS-1)**; NUT-97; H3 done | **C41 (architect, Thu 17 Dec) blocks Ready; C43; C44; C42; C45; C59**; C29 (no toast or fix DEF-005) |
| 7 | STORY-02.07 Consent notice and privacy page draft (enabler) | NUT-119 | 5 | B, after 01.08 | NUT-97 and NUT-107 merged; **#83 STD-02 refactor first** | **C57, C30, C55**, #47 (`/register` 202,626 B), D-010 |
| 8 | STORY-03.02 Health disclaimer at sign-up (PROF-03) | NUT-120 | 2 | B | 02.07 | C57, C30 |
| 9 | STORY-02.04 Forgot and reset password (AUTH-04) | NUT-118 | 4 | B (or A if A is free), after 02.03 | 02.03 (mail path); NUT-97 (`RESET_REQUEST` key) | C43, C45, C29; **OQ-ARCH-15 AC-D (IP short-circuit; reviewer-security confirmation in its DoR)**; `outputFileTracingIncludes` for the common-password list (architecture section 8, rule 5) |

**Total 42 points on these ten rows, plus STORY-01.12 (C41 enabler, 1 pt, lane A, on `master` before the NUT-97 story gate and before NUT-98 T4) = 43 points, 11 items.** Rows: ten stories (01.11 at 1, a 0.5-story chore sized up for the CI diff and its three-engine proof). NUT-97 and NUT-98 are the two largest and open lane A; this is deliberate (SEC-01 and HS-1 gate everything after them).

Moved to Sprint 3 (nothing silent): STORY-06.01 (displaced by 01.11), 02.06, 01.07, 03.03, 03.04, 06.02. See `backlog.md` and `c8-reforecast.md`.

## Two-developer-slot lane plan (at most 2 developer worktrees)

| Lane | Order | Points |
|------|-------|--------|
| **A (auth throttles and mail)** | NUT-97 (02.05) -> NUT-98 (02.11) -> 02.03 | 21 |
| **B (forms, shared components, observability, consent)** | 01.11 CI sharding -> NUT-107 + NUT-108 + 01.10 (one worktree, planned together) -> 01.08 -> 02.07 (starts with the #83 refactor) -> 03.02 -> 02.04 once 02.03 has merged | 21 |

Rules the orchestrator applies:
1. **01.11 merges first.** It is `ci.yml` only and cannot collide with anything. Lane A may start NUT-97 in parallel (its first tasks add no e2e test until the end).
2. **NUT-107, NUT-108 and 01.10 are one worktree, three branches in sequence** (01.10 first: it is the shared `input.tsx` and the 4.6 size tests; then NUT-107/108). They touch the same files: `src/components/ui/input.tsx`, `src/components/auth/auth-text-field.tsx`, `password-field.tsx`, `login-form.tsx`, `register-form.tsx`, `src/messages/en.json`, `e2e/required-fields.spec.ts`, `e2e/routes.ts`. Each story's tests must not assert the other's values (ux-spec 4.6 last row); a final Register and Log in check runs with both in place.
3. **NUT-97 vs lane B file overlap:** NUT-97 edits `login-form.tsx` (locked state), `en.json` and the register action. NUT-97 tasks are ordered so the UI locked state is last; lane B merges 01.10 and 107 first, then NUT-97 runs `git merge origin/master` before its UI task. Never rebase.
4. **NUT-98 after NUT-97 in the same lane**: both change `src/actions/auth.ts` (register order: Zod, throttle, common-password, lookup, hash; NUT-98 adds the preview address check before any write).
5. **Overlap to watch, not a hard block:** NUT-98 T7 (C46 key gate) and 01.08 (request ID) both edit `src/proxy.ts`; whichever merges second merges `origin/master` first. 02.03 (lane A) and 02.07 (lane B) both edit the register action and `use-register-form.ts`: 02.07 starts with the #83 extraction (`createAccount`, `useUnderageBlock`, STD-04 renames) and merges that part early; 02.03 merges `origin/master` before touching `registerAction`.
6. **NUT-98 must be merged and synced before 02.03's story gate and before any mail code reaches the preview (HS-1).** `EMAIL_TRANSPORT` stays `outbox` until C45 and the C42 purge are on `master` (C59).
7. **01.08 cannot merge before C54 (a)** (`@sentry/*` rule); its own C54 (b) runtime test must pass first.
8. Every S2 story that adds e2e specs quotes architecture section 9.2 tactic 2 in its Dev Context: engine-agnostic tests (request fixture, headers, DB state) run once on Chromium; rendering, layout, focus, axe and cookie tests stay on all engines.

Critical path: C54 (a) -> 01.08 on lane B; 01.11 -> NUT-97 -> NUT-98 -> 02.03 -> 02.04 across lanes (the longest chain, about 25 points). 02.04 is the sprint's most likely slip; the cut order below puts it first.

## Carried conditions placed in stories

| Condition | Where it lands |
|-----------|----------------|
| C48 / HS-5, C49 | NUT-97 (AC-20 exit; master decides the lift) |
| C60 (G8 blocker) | NUT-107 and NUT-108 DoD |
| C62 / D-038 | 01.10 |
| C45, C42, C46, C47, C59 | NUT-98; C59 switch of `EMAIL_TRANSPORT` only after NUT-98 is synced (Santhosh) |
| C54 (a) before start; (b) and (c) | #82 developer item; 01.08 AC and sequencing rule |
| C53, C36, C40, C21, C52, #45, #49 | 01.08 |
| C41, C43, C44 | 02.03 DoR (C41 is the architect's, due Thu 17 Dec; 02.03 is not Ready before it) |
| C57, C30, C55, #83, #47 | 02.07 and 03.02 |
| C29 (DEF-005) | stories that raise a toast: none in S2 by design (02.03, 02.04 use inline messages); otherwise fix first |
| C31, #35, #79 | not in S2 now (06.01 moved to S3); the first Diary story carries them |
| C27, C34, C35 (developer and QA debt rows due Thu 17 Dec) | chores, not stories: raise at the Mon 21 Dec midpoint if still open (owner developer / QA) |
| C56 | no S2 story writes `date_of_birth` after sign-up or creates a credential account outside sign-up, so it does not gate S2 (02.04 only changes a password on an existing account; confirm in its DoR) |

## Risks to the sprint goal

| Risk | Mitigation | Owner |
|------|------------|-------|
| 42 points on the ten stories (43 with 01.12) equals S1's 43 and S1 lost 4 days; two lanes are unproven | Cut order below; midpoint check Mon 21 Dec | scrum-master |
| C41 or A-ARCH-13 not answered by Thu 17 Dec | 02.03 stays Draft; NUT-97 uses the architecture defaults (A-ARCH-13 values are config only) | architect, product-manager |
| `registerAction` is touched by NUT-97, NUT-98, 02.03, 02.07 | Rules 3 to 5; merge `origin/master` before each edit of that file | orchestrator |
| CI time budget (RISK-014): Firefox at 16m17s of 20 | 01.11 first; QA forecast per engine in the sprint regression | developer, QA |
| Memory pressure with two worktrees (commit memory below 4 GB slows, below 2 GB pauses) | One heavy process at a time; build lock | orchestrator |
| NUT-97 over 8 points (table migration, four keys, locked UI, tests) | Split by business rule into 02.05a login and 02.05b sign-up only if the midpoint shows it; both must merge | scrum-master |

## Cut order if capacity runs short (decided now, checked Mon 21 Dec)
1. STORY-02.04 moves to Sprint 3 (needs 02.03 anyway; reset is not needed for the sprint goal's throttles and consent).
2. STORY-03.02 moves to Sprint 3 (follows 02.07; disclaimer ships with the S3 onboarding wave if needed).
3. STORY-01.08 AC for `/dev/fail` and `global-error` moves to S3; the C54 (b) AC, C53, C36 and C40 stay.
Not cuttable: NUT-97 (D-013, C48), NUT-98 (HS-1), NUT-107/108 (G8 blocker), 01.10 (customer change request), 01.11 (CI budget). Any move is a product-owner decision, logged; no silent drop (D-021).

## Impediments
| ID | Description | Impact | Owner | Action | Target | Status |
|----|-------------|--------|-------|--------|--------|--------|
| IMP-S2-01 | C54 (a) tripwire (#82, PR #95) not on `master` | Blocks every S2 story merge and 01.08, not branching (D-039 (3)) | developer | Merge PR #95 | before the first S2 merge | Open |
| IMP-S2-02 | C41 and A-ARCH-13 | Both decided in architecture v1.0.14 (C41 as its own enabler, D-039 (4)); 02.03 Ready needs the enabler on `master` | architect | Commit v1.0.14 (C66) | before NUT-97 In Progress | Decided; C66 commit pending |
| IMP-S2-03 | AC-4 message copy for NUT-98 (UX/PM) | NUT-98 DoR open item; a proposed line is in the story | ux-expert | Confirm or change | before NUT-98 starts (day 7) | Open |
| IMP-S2-04 | H3 done; `EMAIL_TRANSPORT=outbox` stays until NUT-98 is synced (C59) | Real mail not tested on preview | Santhosh | Switch after NUT-98 sync and C47 re-confirmation | after NUT-98 | Open |

## Working screens at sprint end
SCR-02 Register with consent and disclaimer (16 px fields on a phone), SCR-04 Log in (locked state), SCR-03 Check email, SCR-05 Forgot and Reset password, `/dev/outbox` behind `DEV_PAGES_KEY` with test recipients only. Owner checklist lines for the package: C47 re-confirmation, "no READY Production deployment", C59 (see `pending-story-notes.md`).
