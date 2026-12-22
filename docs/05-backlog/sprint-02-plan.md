# Sprint 02 Plan

| Field | Value |
|-------|-------|
| Dates | **Wed 16 Dec 2026 to target Wed 23 Dec; outer limit Sat 26 Dec** (see Capacity). Midpoint check Mon 21 Dec (D-020). Review package on the last day. Release plan v0.6 still shows "Sun 13 to Thu 17 Dec": not edited here, the C8 re-forecast (Thu 17 Dec) replaces it |
| Sprint goal | A tester can register with consent and the health disclaimer, verify the email, reset a forgotten password and be protected by login and sign-up throttles, on a preview that holds test data only |
| Method | agile-customer-review, non-blocking customer review (D-003); Jira sprint "NUT Sprint 2" (if the sprint cannot be set by tool, label `sprint-02` carries it) |
| Capacity | **46 points, 13 items** (updated 2026-12-16: the 43 points / 12 items below plus NUT-211 / C82, 3 pts, D-046 (2); PO ruling consistency-report 8.16: accept the overrun, no pre-emptive cut). Earlier basis: the 42 points of the ten stories below plus the C41 enabler STORY-01.12, 1 pt, D-039 (4), C64; STORY-02.04 re-sized 3 to 4 on 2026-12-15 for the OQ-ARCH-15 AC, consistency-report 8.4). Assumption: S1 delivered 43 points / 9 stories in 13 calendar days, of which 4 were lost to an environment pause (about 9 effective days, 4.8 points or 1.0 story per effective day). S2 now plans 46 points, 3 (7 %) over the 43 proven (no headroom; the cut order below is the buffer, with the Mon 21 Dec trigger). S2 is the first sprint with two developer slots; the planning rate is 1.25 stories per day (target end Wed 23 Dec), the proven rate 1.0 per day gives the outer limit Sat 26 Dec. Build and e2e runs stay serialised through the build lock and the memory guard, which caps the gain from the second slot |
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
| 5 | STORY-01.08a Observability core (enabler; split by the PO, consistency-report 8.7) | NUT-116 | 3 | B | **NUT-97 merged before T1; #101 (C73) merged before T6 (the `@sentry/*` pin)**; 01.10 and 02.12 merged (ordering only) | **C54 (b) and (c), C53, S6 env check**; AC-1 to AC-6 |
| 5a | C82 Sentry tripwire v1.0.21 rules (test-only, hard stop, D-046 (2)) | NUT-211 | 3 | B, next free developer slot, parallel with NUT-116 T1 to T5 | none (architecture v1.0.21 on `master`, #118) | **Must merge before NUT-116 T6** and before any PR that adds `@sentry/*`; C54 (c), C82; PO READY (Jira comment 15372), consistency-report 8.16. **Not cuttable** |
| 5a2 | C83 Sentry tripwire residual gaps (test-only, hard stop, D-047) | NUT-214 | 2 | B, **slot B before NUT-116 T6**, right after NUT-211 (NUT-116 T1 to T5 may run in parallel) | architecture v1.0.23 section 8 T4 (`process` binding rule) on `master` for AC-2 | **Must merge before NUT-116 T6** and before any PR that adds `@sentry/*`; C54 (c), C83; blocks NUT-116, relates to NUT-211. **READY (product-owner DoR, Jira comment 15413, consistency-report 8.17; Jira Ready For Dev 2026-12-16; the PR may not merge before architecture v1.0.23 is on `master`, now merged as #124).** **Not cuttable** |
| 5b | STORY-01.08b Error surfaces and closed pages (enabler) | NUT-153 | 2 | B, directly after 01.08a | 01.08a merged (AC-7, AC-8); NUT-98 T7 key gate (AC-7, AC-9) | **C36 (DEF-011), C40 (DEF-016, #49), C21, C52, #45**; AC-7 to AC-11; build order AC-9, 10, 11, then 7, 8 |
| 6 | STORY-02.03a Email verification (AUTH-03), banner and guard (NUT-171 = 02.03b change-email, Sprint 3, 2 pts, not counted) | NUT-117 | 5 | A, after 02.11 | **NUT-98 merged first (HS-1)**; NUT-97; H3 done | **C41 (architect, Thu 17 Dec) blocks Ready; C43; C44; C42; C45; C59**; C29 (no toast or fix DEF-005) |
| 7 | STORY-02.07 Consent notice and privacy page draft (enabler) | NUT-119 | 5 | B, after 01.08 | NUT-97 and NUT-107 merged; **#83 STD-02 refactor first** | **C57, C30, C55**, #47 (`/register` 202,626 B), D-010 |
| 8 | STORY-03.02 Health disclaimer at sign-up (PROF-03) | NUT-120 | 2 | B | 02.07 | C57, C30 |
| 9 | STORY-02.04 Forgot and reset password (AUTH-04) | NUT-118 | 4 | B (or A if A is free), after 02.03 | 02.03 (mail path); NUT-97 (`RESET_REQUEST` key) | C43, C45, C29; **OQ-ARCH-15 AC-D (IP short-circuit; reviewer-security confirmation in its DoR)**; `outputFileTracingIncludes` for the common-password list (architecture section 8, rule 5) |

**Total 42 points on these ten rows, plus STORY-01.12 (C41 enabler, 1 pt, lane A, on `master` before the NUT-97 story gate and before NUT-98 T4) = 43 points, 12 items; plus NUT-211 (C82, 3 pts, lane B) = 46 points, 13 items (2026-12-16)** (01.08 split into 01.08a 3 + 01.08b 2 = the original 5, so points do not change; the item count is 12 after the split, 2026-12-15).** Rows: ten stories (01.11 at 1, a 0.5-story chore sized up for the CI diff and its three-engine proof). NUT-97 and NUT-98 are the two largest and open lane A; this is deliberate (SEC-01 and HS-1 gate everything after them).

Moved to Sprint 3 (nothing silent): STORY-06.01 (displaced by 01.11), 02.06, 01.07, 03.03, 03.04, 06.02. See `backlog.md` and `c8-reforecast.md`.

## Two-developer-slot lane plan (at most 2 developer worktrees)

| Lane | Order | Points |
|------|-------|--------|
| **A (auth throttles and mail)** | NUT-97 (02.05) -> NUT-98 (02.11) -> 02.03 | 21 |
| **B (forms, shared components, observability, consent)** | 01.11 CI sharding -> **NUT-211 (C82) in the next free developer slot, merged before NUT-116 T6 (NUT-116 T1 to T5 may run in parallel)** -> NUT-107 + NUT-108 + 01.10 (one worktree, planned together) -> 01.08 -> 02.07 (starts with the #83 refactor) -> 03.02 -> 02.04 once 02.03 has merged | 21 (24 with NUT-211) |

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
| 43 + 3 = 46 points (ten stories 42, 01.12 1, NUT-211 3) against S1's proven 43, and S1 lost 4 days; two lanes are unproven | Cut order below; midpoint check Mon 21 Dec | scrum-master |
| C41 or A-ARCH-13 not answered by Thu 17 Dec | 02.03 stays Draft; NUT-97 uses the architecture defaults (A-ARCH-13 values are config only) | architect, product-manager |
| `registerAction` is touched by NUT-97, NUT-98, 02.03, 02.07 | Rules 3 to 5; merge `origin/master` before each edit of that file | orchestrator |
| CI time budget (RISK-014): Firefox at 16m17s of 20 | 01.11 first; QA forecast per engine in the sprint regression | developer, QA |
| Memory pressure with two worktrees (commit memory below 4 GB slows, below 2 GB pauses) | One heavy process at a time; build lock | orchestrator |
| NUT-97 over 8 points (table migration, four keys, locked UI, tests) | Split by business rule into 02.05a login and 02.05b sign-up only if the midpoint shows it; both must merge | scrum-master |

## Cut order if capacity runs short (decided now, checked Mon 21 Dec)
**Midpoint trigger (Mon 21 Dec, consistency-report 8.16.2):** if NUT-211 is not merged, or the forecast is below 46 points, cut in the order below. Item 1 (NUT-118, 4 points) alone covers the +3; do not skip it to protect NUT-118. If NUT-211 is blocked past Fri 18 Dec, NUT-116 T6 moves behind NUT-153 AC-9 to AC-11 (no stall). If C8 (Thu 17 Dec) pulls NUT-171 (2 points) in, the total is 48.
1. STORY-02.04 moves to Sprint 3 (needs 02.03 anyway; reset is not needed for the sprint goal's throttles and consent).
2. STORY-03.02 moves to Sprint 3 (follows 02.07; disclaimer ships with the S3 onboarding wave if needed).
3. STORY-01.08b (NUT-153) AC-7 `/dev/fail` and AC-8 `global-error` move to Sprint 3 as STORY-01.08c (PO decision, logged, D-021). **AC-9, AC-10 and AC-11 stay in Sprint 2**, and so does all of 01.08a (C54 (b), C53, S6). Consistency-report 8.7.2.
Not cuttable: NUT-97 (D-013, C48), NUT-98 (HS-1), NUT-107/108 (G8 blocker), 01.10 (customer change request), 01.11 (CI budget), NUT-211 (C82, C54 (c), D-046 (2), G8 hard stop), NUT-214 (C83, D-047, blocks NUT-116 T6). Any move is a product-owner decision, logged; no silent drop (D-021).

## Impediments
| ID | Description | Impact | Owner | Action | Target | Status |
|----|-------------|--------|-------|--------|--------|--------|
| IMP-S2-01 | C54 (a) tripwire (#82, PR #95) not on `master` | Blocks every S2 story merge and 01.08, not branching (D-039 (3)) | developer | Merge PR #95 | before the first S2 merge | Open |
| IMP-S2-02 | C41 and A-ARCH-13 | Both decided in architecture v1.0.14 (C41 as its own enabler, D-039 (4)); 02.03 Ready needs the enabler on `master` | architect | Commit v1.0.14 (C66) | before NUT-97 In Progress | Decided; C66 commit pending |
| IMP-S2-03 | AC-4 message copy for NUT-98 (UX/PM) | NUT-98 DoR open item; a proposed line is in the story | ux-expert | Confirm or change | before NUT-98 starts (day 7) | Open |
| IMP-S2-04 | H3 done; `EMAIL_TRANSPORT=outbox` stays until NUT-98 is synced (C59) | Real mail not tested on preview | Santhosh | Switch after NUT-98 sync and C47 re-confirmation | after NUT-98 | Open |

## Working screens at sprint end
SCR-02 Register with consent and disclaimer (16 px fields on a phone), SCR-04 Log in (locked state), SCR-03 Check email, SCR-05 Forgot and Reset password, `/dev/outbox` behind `DEV_PAGES_KEY` with test recipients only. Owner checklist lines for the package: C47 re-confirmation, "no READY Production deployment", C59 (see `pending-story-notes.md`).

## Wave 2 readiness and developer order (scrum-master, 2026-12-15)

**State read:** Done NUT-114, NUT-19 (C54 (a), tripwire on `master` as 5bcd06d). In review/fix: NUT-97 (PR #100), NUT-149 (PR #102). Ready: NUT-98, NUT-107, NUT-115. Draft: NUT-116 to NUT-120.

### Definition of Ready check, NUT-116 to NUT-120: none moves to Ready today

| Story | Meets DoR? | Missing (owner) |
|-------|-----------|-----------------|
| NUT-116 (01.08, 5 pts) | No. Dev Context, conditions and the C54 (b) test text exist; the rest does not | (1) 3 to 10 ACs with IDs in Given/When/Then, incl. negative paths (C54 (b), C53, C36, C40, C21, #45, C52, plus the v1.0.17 S6 env refusal and `spotlight`/`debug` cases) (scrum-master); (2) tasks/sub-tasks mapped to ACs (scrum-master); (3) UX states for `/dev/fail`, `global-error`, bad-date not-found (ux-expert confirms copy, scrum-master cites); (4) PO validation (product-owner); (5) dependency: GitHub #101 (C73, F1 to F3 developer fix) on `master` before the PR adds any `@sentry/*` (developer); (6) the architecture v1.0.17 docs must be on `master` for the developer to read S6 and the amended T4 (orchestrator, docs PR) |
| NUT-117 (02.03, 5 pts) | No. One-line entry, no ACs | Full write-up with ACs (EAC-1, 24 h link, 60 s resend, SCR-03 states), tasks, UX refs (scrum-master); PO validation; hard dependencies NUT-149, NUT-98, NUT-97 merged (NUT-97 and NUT-98 also gate C59); H3 is done |
| NUT-118 (02.04, 4 pts) | No. AC-A to AC-D exist and are final text; the flow ACs do not | Flow ACs (30 min single-use link, EAC-2, expired or used link, `outputFileTracingIncludes` CI test), tasks, SCR-05 states (scrum-master); PO re-accepts the corrected residual in consistency-report 8.4 and validates (product-owner); C56 confirmation in DoR; NUT-117 and NUT-97 on `master`. AC-D / OQ-ARCH-15 / D-040 / HS-6 stay in the story as written |
| NUT-119 (02.07, 5 pts) | No. One-line entry; C57 says do not set Ready until its six conditions are in the text | ACs, tasks, UX refs (scrum-master); #83 as its first task, C55 on `ErrorDetails`, `/register` 202,626 B figure, C56 line (scrum-master, from `pending-story-notes.md`); PO validation; NUT-97 and NUT-107 merged |
| NUT-120 (03.02, 2 pts) | No. One-line entry | ACs, tasks (scrum-master); PO validation; follows NUT-119 and NUT-107 |

**Write-up order (so the next Ready story is never the blocker):** NUT-116 first (next in lane B after NUT-107), then NUT-117 (Ready the day NUT-98 merges), NUT-119, NUT-120, NUT-118. NUT-118 is the first cut, so it is last.

### NUT-116 dependency and Sentry constraints (quoted into the story)
- **Blocked by #101 (C73, F1 to F5).** F1 to F3 (and optional F6) are the developer's tripwire fixes in `tests/config/` and `tests/support/`; F4 and F5 are the architect's, decided in architecture v1.0.17 (the env allow-list S6, T4 amended). **No `@sentry/*` dependency may be added by NUT-116's PR until #101 is merged.** Jira: NUT-19 blocks NUT-116.
- **Architecture v1.0.17 section 8 S6:** the env schema refuses every `SENTRY_*` and `NEXT_PUBLIC_SENTRY_*` variable except the exact name `SENTRY_DSN`, at build (`vercel-build`) and at boot in `register()`, before `src/sentry.server.config.ts` is imported; every `init` carries `spotlight: false` and `debug: false`; tracing has no off switch, so the env allow-list is its only control.
- **Amended T4:** exactly one `init` call, in `src/sentry.server.config.ts`, imported only by `src/instrumentation.ts`; the `init` binding appears only as that call's callee. T8: `tests/integration/sentry-envelope.test.ts` references `registerAction`, a stub transport, `SENTRY_TRACES_SAMPLE_RATE` and `SENTRY_SPOTLIGHT`.
- **H6b (Santhosh):** add `SENTRY_DSN` to Preview by hand. Do not install Vercel's Sentry integration (it adds `SENTRY_*` variables the env check refuses). The live project is due 13 Jan, so no AC in this story needs a real DSN; without a DSN there is no init.

### Proposed developer order (two slots)

| Slot | Order | Why |
|------|-------|-----|
| **Slot A (lane A)** | 1. Finish the NUT-149 fix pass (PR #102) -> 2. NUT-97 fix pass (PR #100) -> 3. **NUT-98** (starts after NUT-97 is merged; T1 to T3 and T5 to T7 may go first, **T4 (NUT-134) only after NUT-149 is on `master`**) -> 4. NUT-117 (after NUT-98 merged and synced) -> 5. NUT-118 | Critical path (about 25 points): NUT-97 -> NUT-98 -> 02.03 -> 02.04. Same `registerAction`, so no overlap between these stories (rule 4) |
| **Slot B (lane B)** | 1. **#101 developer fix** (F1 to F3, tests only, about half a day; start first so its PR review runs while the next item is built) -> 2. NUT-115 (2) -> 3. NUT-107 + NUT-108 (2, same worktree, branch in sequence) -> 4. **NUT-116** (needs #101 merged) -> 5. NUT-119 (after NUT-97 and NUT-107 merged; #83 first) -> 6. NUT-120 | Lane B has slack, so a 0.5-day fix up front costs nothing and removes the only hard stop on NUT-116. NUT-115 before NUT-107 per Jira links (G-5) |

**Rules for the orchestrator**
1. **NUT-98 needs DEV_PAGES_KEY (C67):** its T7 C46 gate and the `/dev/outbox` checks use `DEV_PAGES_KEY` in Preview. Santhosh re-confirms it (with `RATE_LIMIT_HMAC_SECRET`, H2) before NUT-98 reaches its gate; the dev may start T1 to T3 without it. Flag to Santhosh now, not on the day.
2. **If a slot is idle (waiting on a review or a merge), take, in this order:** the #101 fix (if not started), NUT-115, NUT-107 + NUT-108, then NUT-116 (only once #101 is merged). Never start NUT-98 before NUT-97 is merged (same `registerAction`), NUT-98 T4 before NUT-149 is merged, NUT-117 before NUT-98 is merged, NUT-119 before NUT-97 and NUT-107 are merged.
3. NUT-97 runs `git merge origin/master` before its locked-state UI task (rule 3); whichever of NUT-98 T7 and NUT-116 merges second merges `origin/master` first (`src/proxy.ts`, rule 5).
4. The architecture v1.0.14 to v1.0.17 text is on the status branch, not on `master` (`master` still shows 1.0.12). Merge the docs PR before NUT-98 T4, NUT-116 and NUT-118 start, or give those developers the worktree path.
5. Transitions today: **none**. Stories Ready for Dev stay NUT-98, NUT-107, NUT-115; NUT-116 to NUT-120 stay Draft (To Do).

## Update 2026-12-15 (evening): 01.08 split, both parts Ready for Dev

- PO validation READY (consistency-report 8.7). **NUT-116 = STORY-01.08a (3 pts, AC-1 to AC-6, 8 sub-tasks NUT-154 to NUT-161); NUT-153 = STORY-01.08b (2 pts, AC-7 to AC-11, 6 sub-tasks NUT-162 to NUT-167).** Both transitioned to Ready for Dev; NUT-153 ranked directly after NUT-116. Items 12, points 43. Jira story points are not used: points live in the story text.
- **Slot B order now:** #101 fix (C73, F1 to F3) -> NUT-115 -> NUT-107 + NUT-108 -> NUT-116 (T1 after NUT-97 merged; T6 after #101 merged) -> NUT-153 (AC-9, 10, 11 first, then AC-7, 8 once NUT-116 and NUT-98 T7 are merged) -> NUT-119 -> NUT-120. NUT-116 T2 to T5 and T7 can be prepared while the two gates wait.
- Start-gate meaning (as for NUT-98 after NUT-97): a gate holds a task or a merge, not the story's transition to Ready.
- **Status of the rest:** NUT-117 stays Draft until the architect rules OQ-1, OQ-2 and Q30 (UX 4.8.2: "Open my email app" dropped) and NUT-149, NUT-97, NUT-98 are merged. NUT-118, NUT-119, NUT-120 are written next, in that order: 119, 120, 118.
- **C75 (new, product-owner):** the first story that adds a diary-writing action carries an AC that it calls `requireVerifiedUser` plus the end-to-end `EMAIL_UNVERIFIED` test. Recorded in `pending-story-notes.md` for that story (EPIC-07 names STORY-07.03 as the first to write diary rows and the epic table shows 07.04; no Jira issue exists for either yet).

### Update 2026-12-15 (late): 02.03a/02.03b split, v1.0.19, UX 0.9.10 (scrum-master)

- **NUT-117 = STORY-02.03a, 5 pts (held), Draft until the PO re-runs DoR.** The one UX gap (unverified banner) is closed by ux-spec 0.9.10 section 4.9.1 (f1df40f). Scope note for the PO: only the Diary page exists in the repo, so AC-10 delivers the banner on the Diary and the blocked treatment on existing Add food controls; the Add food page and SCR-28 apply 4.9.1 in the story that creates them. Sub-tasks T1 to T12 are created when the PO posts READY. Jira comment 15309.
- **NUT-171 = STORY-02.03b (change-email step), 2 pts, Sprint 3 (label `sprint-03`), not in the 43.** If the C8 re-forecast (Thu 17 Dec) pulls it into Sprint 2 the total is 45, over the proven 43, so a cut-order item must leave first. It starts only after NUT-117 has merged. Jira comment 15310.
- **Sprint total unchanged: 43 points, 12 items** (NUT-117 stays 5; NUT-171 is outside the sprint).
- **NUT-118 (4 pts, Draft):** architecture v1.0.19 folded into the write-up (Jira comment 15294 v2): reset token in the URL fragment, `after()` required in AC-E, AC-I adds "token row gone, no session created", `revokeSessionsOnPasswordReset: true`. The page reuses NUT-117's fragment component, so NUT-117 must build it reusable; if not, NUT-118 goes to 5. Open: ux strings, PO AC merge to 9, AC-G wording versus ux-spec 4.9.4 (in-place success, no redirect), residual re-acceptance. Pre-agreed cut line (PO, 8.11): the login half of AC-D carves out as 02.04a and stays in Sprint 2.
- **Lane A order:** NUT-149 -> NUT-97 -> NUT-98 -> NUT-117 -> NUT-118. Slot B unchanged. NUT-119 and NUT-120 remain Draft (copy and wording owner, PRD 0.10 section 12.1; UX 0.9.10 sections 4.9.2 and 4.9.3 now supply the consent, disclaimer and privacy-page copy, so the PO can re-run their DoR).

### Update 2026-12-15 (night): NUT-117, NUT-119, NUT-120 Ready For Dev (scrum-master)

- PO READY: NUT-117 (comment 15311), NUT-119 (15312), NUT-120 (15313); consistency-report 8.12 (0901e66). All three moved to Ready For Dev. **Points: NUT-117 5, NUT-119 5, NUT-120 2** (unchanged, sprint stays 43 points, 12 items).
- **Sub-tasks:** NUT-117 T1 to T12 = NUT-172 to NUT-183; NUT-119 T1 to T8 = NUT-184 to NUT-191; NUT-120 T1 to T6 = NUT-192 to NUT-197.
- **Ready now:** NUT-98, NUT-107, NUT-115, NUT-116, NUT-153, NUT-117, NUT-119, NUT-120. **Draft:** NUT-118 (PO validating the v2 fold).
- **Start gates (unchanged, hold tasks not Ready):** NUT-117 needs NUT-149, NUT-97, NUT-98 merged; NUT-119 needs NUT-97, NUT-107, NUT-115 merged and does its #83 refactor (T1) first and merges it early because NUT-117 edits the same files; NUT-120 needs NUT-119 and NUT-107 merged.
- **Placeholder rule (PRD 12.1):** legal wording ships as PLACEHOLDER on the preview only; G8 and any production `APP_ENV` are blocked until Santhosh approves it (NUT-119 AC-9 guards it).
- **Developer order, 2 slots:** A: NUT-149 -> NUT-97 -> NUT-98 -> NUT-117 -> NUT-118. B: #101 fix -> NUT-115 -> NUT-107+108 -> NUT-116 -> NUT-153 -> NUT-119 (T1 #83 early) -> NUT-120.

### Update 2026-12-15 (night, 2): NUT-118 Ready For Dev (scrum-master)

- PO READY (comment 15319; consistency-report 8.13, 8.14) after ux-spec 0.9.11 section 4.9.4 (c325a9c). The PO's binding amendments are folded into the NUT-118 description (AC-E UX detail, AC-G `PASSWORD_MAX_LENGTH` 128 and the "signed you out on every device" sentence, AC-H/AC-K states). Transitioned to Ready For Dev, 4 points, sub-tasks T1 to T11 = NUT-199 to NUT-209.
- **All 12 Sprint 2 stories are now Ready For Dev** (NUT-98, 107, 115, 116, 153, 117, 118, 119, 120 plus the in-flight NUT-97, NUT-149 and NUT-108). Start gates unchanged: NUT-118 needs NUT-97 and NUT-117 merged (NUT-98 before); re-size to 5 if NUT-117's fragment hook is not reusable. Cut order unchanged; 02.04a carve-out stands.

### Update 2026-12-16: NUT-211 (C82) added, sprint 46 points, 13 items (scrum-master)

- PO READY (Jira comment 15372, consistency-report 8.16.1) and capacity ruling 8.16.2 (commit ec73d4e): accept the +3, no pre-emptive cut. **Totals 43 -> 46 points, 12 -> 13 items.** NUT-211 is 3 points, test-only, no dependency, in Sprint 71, Ready For Dev.
- **Slot order:** NUT-211 takes the next free developer slot and merges before NUT-116 T6; NUT-116 T1 to T5 may run in parallel with it. It is on the not-cuttable list. Cut order and the Mon 21 Dec midpoint trigger are as in 8.16.2 (NUT-118 first, then 03.02, then NUT-153 AC-7 and AC-8).
- **Dates (PO estimate, not a commitment):** the proven-rate outer limit moves from Sat 26 Dec to about Sun 27 Dec; target Wed 23 Dec and the Jira sprint end (23 Dec 12:30) stand with the existing caveat.

### Update 2026-12-16 (D-047): C83 added as NUT-214, sprint 48 points, 14 items (scrum-master)

- **NUT-214 = C83, 2 points, test-only, slot B before NUT-116 T6** (after NUT-211, which merged as 70ccc8f, #120). Jira sprint 71, label `sprint-02`, Draft until product-owner DoR; blocks NUT-116. AC-2 needs architecture v1.0.23 section 8 T4 on `master`.
- **Capacity impact:** 46 -> **48 points, 13 -> 14 items** (ASSUMPTION: 2 points; the PO may re-size at DoR). No pre-emptive cut; the Mon 21 Dec midpoint trigger and cut order stand (NUT-118, 4 points, alone covers the +2). If C8 pulls NUT-171 (2) in, the total is 50.
- **Slot B order now:** #101 fix (done) -> NUT-115 -> NUT-107+108 -> NUT-211 (done) -> **NUT-214 (C83)** -> NUT-116 T6 -> NUT-153 -> NUT-119 -> NUT-120. If NUT-214 is blocked past Fri 18 Dec (for example by v1.0.23), NUT-116 T6 moves behind NUT-153 AC-9 to AC-11, as for NUT-211.
- **Outside the sprint:** NUT-215 (Q29 ellipsis follow-up, 1 point, Draft, backlog, ux-spec 4.6.2) is not committed and does not count.
- NUT-116 Dev Context note (SEC-04 = QLT-04, `getEnv();` statement form, T6 waits for C83) posted as Jira comment 15410.

### Update 2026-12-16 (D-048, D-049): NUT-214 Ready, NUT-215 Sprint 3, C8 resolved (scrum-master)

- **NUT-214 (C83) is Ready and not cuttable.** Product-owner DoR READY (Jira comment 15413, consistency-report 8.17); Jira status moved to Ready For Dev. It stays in the 48 points / 14 items; the Mon 21 Dec cut order is unchanged (NUT-118 first). Architecture v1.0.23 is on `master` (#124), so the AC-2 dependency is met.
- **NUT-215 (Q29 ellipsis, ux-spec 4.6.2, 1 point) is for Sprint 3.** It is not in this sprint and not in the 48 points; it enters the Sprint 3 plan.
- **D-049 (C8 = Option B):** scope unchanged, G8-ready moves from Tue 19 Jan to **Fri 19 Feb 2027**. This plan's scope and capacity do not change. The Sprint 2 midpoint (Mon 21 Dec) and end (Wed 23 Dec) re-forecasts run against the new date; if either projects later than Fri 19 Feb, master re-escalates (D-021). See `docs/05-backlog/c8-reforecast.md`.
- **D-048 (C80 closed):** NUT-115 AC-11, AC-12 and the landscape half of AC-8 are confirmed (no longer an assumption, no fallback). The PRF-01 Android-tablet keyboard step is added to the AC-8 script and T5 in the Jira description. NUT-115 stays at 2 points.

## Midpoint re-forecast, Mon 21 Dec 2026 (scrum-master, D-050 (4), D-049 (3))

Basis: Jira sprint 71 and the resume point of 21 Dec 03:05 (states as given by the orchestrator at 03:00). Nothing was built or run for this forecast. **Lock-time figures are my estimates**, not measurements: a full engine e2e run is about 50 min at 2 workers (given), about 80 min at 1 worker (ASSUMPTION), a full unit run about 45 min (given), a 42-file engine run at 1 worker about 30 min (ASSUMPTION). Time left: about 57 h to Wed 23 Dec 18:00 (Jira sprint end 12:30); realistic machine time for the single lock is 35 to 40 h, because of review waits and memory pauses.

### Per story

| Story | Pts | Forecast | Reason | Lock time still needed |
|-------|-----|----------|--------|------------------------|
| NUT-114, NUT-149, NUT-211 | 5 | **Done** | Merged | none |
| NUT-97 (02.05) | 8 | **Likely Done Mon night / Tue AM** | QA conditional ACCEPT; only the full Firefox and WebKit runs, the story gate (D-013 / C48 exit) and the merge are left | about 2 to 2.5 h (two full engine runs) |
| NUT-115 (01.10) | 2 | **Likely Done Tue 22** | Gate D-052 NO-GO with conversion; 42 files on two engines at 1 worker, then conditional GO | about 1 h |
| NUT-214 (C83) | 2 | **Likely Done Tue 22** | QA ACCEPT, fix pass edited; locked lint, tsc, unit, re-reviews (standards, quality, security), QA re-verify. Master must also rule on DEF-037/038/039 (flaky, unrelated) at the gate | about 1.5 to 2 h |
| NUT-116 (01.08a) | 3 | **At risk (about even)** | Blocked until NUT-97 and NUT-214 merge (about Tue midday); then T1/T3/T6/T7, G5, four reviews, QA is one full cycle, about 1.5 days | about 4 to 5 h (G5 unit and Chromium, QA three engines) |
| NUT-107 + NUT-108 (02.12) | 2 | **At risk** | Ready, not started. Doable only if a developer slot starts it today. It is the C60 G8 blocker, so it should take the first free slot, ahead of NUT-98 | about 3 to 4 h |
| NUT-98 (02.11) | 8 | **Moves to S3** | Cannot start before NUT-97 merges (same `registerAction`); a full cycle is about 8 h of lock plus review waits, so earliest merge is Thu 24 / Fri 25 Dec. It gates NUT-117 and C59 | about 8 h |
| NUT-117 (02.03a) | 5 | **Moves to S3** | Needs NUT-98 merged first (HS-1) | about 5 h |
| NUT-118 (02.04) | 4 | **Moves to S3** | Needs NUT-117; first item in the agreed cut order | about 4 h |
| NUT-119 (02.07) | 5 | **Moves to S3** | Needs NUT-97 and NUT-107 merged, starts with the #83 refactor; no slot or lock time left after the items above | about 5 h |
| NUT-120 (03.02) | 2 | **Moves to S3** | Follows NUT-119; second in the cut order | about 2 h |
| NUT-153 (01.08b) | 2 | **Moves to S3** | Follows NUT-116; AC-9 to AC-11 would not fit | about 3 h |

**Forecast result by Wed 23 Dec: 17 points / 6 of 14 items Done (the 5 already Done plus NUT-97, NUT-115, NUT-214); 22 points / 8 items if NUT-116 and NUT-107+108 also land. 26 to 31 points (6 to 8 items) move to Sprint 3.** The cut order in this plan covered only 8 points (NUT-118, NUT-120, NUT-153 AC-7/8); the real shortfall is three to four times larger. The sprint goal is **not met**: the throttles (NUT-97) land, but consent, health disclaimer, email verification and password reset do not. Total lock demand for everything still open is about 37 h against about 35 to 40 h of usable lock, with no slack for a re-run or a pause, and the NUT-97 -> NUT-98 -> NUT-117 -> NUT-118 chain needs one review-and-QA cycle each, so it cannot compress into two days.

Measured pace: about 17 to 22 points in about 4 effective days (8 calendar days less about 4 lost) is 4.3 to 5.5 points per effective day, against 4.8 in Sprint 1. The second developer slot has not yet raised throughput; the single lock and the review and QA cycles bind, not coding.

### Knock-on to Sprint 3 (24 to 31 Dec)
- Sprint 3 as dated holds 10 stories in 8 days (1.25 per day) with no spare room. Carrying 6 to 8 items of S2 overflow means the overflow goes first (changes before new work, `agile-customer-review`) and the Sprint 3 slice (Diary, onboarding, first targets) starts about 5 working days late. The `release-plan.md` S4 to S9 dates shift by about the same amount unless the rate rises.
- Order proposed for S3: NUT-107+108 (if not done), NUT-98, NUT-117, NUT-119, NUT-118, NUT-120, NUT-153, then the planned S3 items, with NUT-171 and NUT-215 behind them.
- **D-050 (4) check, STORY-13.03 (backup enabler):** S4 is dated Fri 1 Jan and the story must be on `master` by Tue 5 Jan. With S3 full of overflow, S4 will start at the planned date only as a calendar label. **Status: at risk.** Mitigation: STORY-13.03 stays first in S4, is written and Ready during S3, and gets a developer slot on 1 Jan. If it cannot merge by Tue 5 Jan, H6a or H6c would move (a human date change): master escalates to Santhosh at once.

### Is Fri 19 Feb 2027 still credible?
Not safe; credible only on conditions. After S2, about 71.5 stories remain (77.5 less about 6 delivered from the S2 slice).
| Rate from 24 Dec (stories per calendar day) | G8-ready date |
|---|---|
| 1.25 (plan) | about Thu 18 Feb, no buffer left (the 3-day buffer is used) |
| 1.1 | about Thu 25 Feb |
| 1.0 (Sprint 1 and Sprint 2 so far) | about Thu 4 Mar |
It holds only if the team runs at least 1.25 stories per calendar day from 24 Dec with **no further pauses**; the 4 lost days are the one visible cause of this slip, but S1 also ran at 1.0 per effective day. At the measured rate the date is later than 19 Feb, so **the D-049 (3) escalation trigger is met on the evidence now**. I propose that master confirms it with the final numbers on Wed 23 Dec, and, if it still shows, re-escalates to Santhosh then as a date-or-scope question (D-021). Options held in reserve and not taken here: the ladder L1/L2 and Option C moves in `c8-reforecast.md` and `release-plan.md` section 4 (a Santhosh decision), or a date near Thu 4 Mar.

### Decisions and questions for other roles (nothing changed in Jira)
1. **product-owner (D-021):** ratify the S2 overflow beyond the logged cut order (NUT-98, 117, 119, 153 as well as 118 and 120) and re-word the S2 goal for the sprint review. NUT-98 and NUT-117 were "not cuttable" or goal-bearing, so this is a logged decision, not a silent drop.
2. **master:** the D-049 (3) trigger; the NUT-214 gate view on DEF-037/038/039; the STORY-13.03 / H6a risk.
3. **product-manager:** release-plan S3 to S9 re-dating once S2 closes; S3 ordering above.
4. **solution-architect / master (question, not a claim):** the only structural way to raise the rate is less serialised machine time. Could the full three-engine e2e evidence come from the sharded CI runs (STORY-01.11) instead of the single local lock? I have not checked whether the test strategy allows it.
5. **orchestrator:** start NUT-107+108 in the first free developer slot (C60 blocker); the Jira JQL `sprint = 71` does not list NUT-153 (and sub-task NUT-108), so check its sprint field; the C27, C34 and C35 developer/QA debt chores are not visible as done.

## Close-out pointer (product-owner, 2026-12-22)

The sprint goal above is kept as committed. For the customer review it is reported as **partly met** and restated in plain language, the overflow beyond the cut order above is ratified, and the review-package prerequisites and timeline are set in `consistency-report.md` section 8.18 (with `sprint-02-reforecast.md`).
