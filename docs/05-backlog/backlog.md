# Product Backlog (v1.0), ordered

Source of truth for stories is Jira project NUT once the scrum-master creates them. Epics below are in Jira. Candidate stories are in each epic file; they are not yet stories.

## Epic map

| Rank | Epic | Jira | FRs (v1.0) | ~St | Sprints | Status |
|------|------|------|-----------|-----|---------|--------|
| 1 | [EPIC-01 Foundation and design system](epics/EPIC-01-foundation-design-system.md) | NUT-2 | 4 + 4 enablers | 8.5 | S1, S2, S9 | Draft |
| 2 | [EPIC-02 Accounts, auth, data rights](epics/EPIC-02-accounts-auth-data-rights.md) | NUT-3 | 10 + 1 enabler | 10.5 | S1, S2, S4, S8 | Draft |
| 3 | [EPIC-03 Profile, onboarding, targets](epics/EPIC-03-profile-onboarding-targets.md) | NUT-4 | 9 + 1 enabler | 12 | S1, S2, S3 | Draft |
| 4 | [EPIC-04 Food database and editor](epics/EPIC-04-food-database-editor.md) | NUT-5 | 7 | 10.5 | S4, S5 | Draft |
| 5 | [EPIC-05 Reference data (INDB, IFCT)](epics/EPIC-05-reference-data.md) | NUT-6 | 1 + 1 enabler | 2.5 | S3, S5 | Draft |
| 6 | [EPIC-06 Diary and day summary](epics/EPIC-06-diary-day-summary.md) | NUT-7 | 17 | 16.5 | S2, S5, S7, S8, S9 | Draft |
| 7 | [EPIC-07 Free-text logging and matching](epics/EPIC-07-free-text-logging-matching.md) | NUT-8 | 10 | 18 | S5, S6, S7, S9 | Draft |
| 8 | [EPIC-08 Reuse and speed](epics/EPIC-08-reuse-and-speed.md) | NUT-9 | 1 | 0.5 | S9 | Draft |
| 9 | [EPIC-13 Release readiness](epics/EPIC-13-release-readiness.md) | NUT-10 | 0 + 3 enablers | 2.5 | S6, S8 | Draft |

Totals: 59 FRs, 9 enabler stories (8.5 + the S6 backup job, v1.0.1), ~81 stories (sprint check: S1 9.5 by FR size and **9 stories committed** in the sprint plan, S2 10, S3 10, S4 10, S5 10, S6 10 (was 9.5), S7 9.5, S8 9, S9 3). EPIC-09..12 (import, activity and progress, sharing, admin) are v1.1 and have no epic file yet; see release plan §6.

## Why this order (top 10)
Order is by dependency first, then value, then risk. Vertical slices per sprint (D-001).
1. **EPIC-01 setup and shell (S1):** nothing else can start; also gives the first preview screens.
2. **EPIC-02 sign-up and sign-in (S1-S2):** every user feature needs an account; verification gates diary writes.
3. **EPIC-03 under-18 gate and disclaimer (S1-S2):** legal safeguards ship with the first sign-up.
4. **EPIC-03 targets and TGT-07 (S3):** the dietitian sign-off (H5) has the longest lead time, so targets land early; safety rule before any real user.
5. **EPIC-04 personal foods (S4):** creates the `food` table all later work uses; shared editor feeds LOG-11.
6. **EPIC-05 reference data (S5, licence record S3):** reduces H4 risk early; synthetic fallback keeps S5 moving.
7. **EPIC-07 Add food and quick-add with full snapshot (S5):** first real logging; C12 lands here so BR-005 and BR-006 never need a retrofit.
8. **EPIC-07 parser, matching, tuning (S6):** highest technical risk (RISK-013, 95%), so it gets a full sprint and a tuning story.
9. **EPIC-06 / EPIC-07 review, edit, summary (S7):** completes the primary outcome (type a meal, review, see Remaining).
10. **EPIC-06 phone, badge, calendar; EPIC-02 export and deletion; EPIC-13 (S8):** release readiness; S9 holds the four FRs kept by D-011. The 0.5-story backup job (EPIC-13) moves forward to **S6** as a parallel lane so H6a (Wed 6 Jan) leaves about 10 backups before the S8 restore drill.

## Standing rules for every story (apply to DoR/DoD)
- Table and column names follow ADR-003 (`food`, `diary_entry`); look and feel follows UX §7 / ADR-005. Per D-012 these win over `coding-standards.md` §10 examples; reviewers raise no finding for code that follows them.
- Every story that adds a user-owned table adds it to export and purge, with a test (EPIC-02 EAC-7).
- Every data endpoint has a cross-user access test (NFR-03); every UI story states default, loading, empty, error, success and a11y notes (NFR-05).
- "0.5-story" FRs may be combined in one story; no sprint exceeds 10 stories.

## Sprint 1 (validated 2026-12-03)
S1 = 9 stories, 43 points, goal: a tester registers (18+ only) and logs in on the preview and lands on the real app shell. NUT-11..NUT-19 are all **READY** after the product-owner DoR check (AC fixes in NUT-13, 17, 18, 19; AC-8 security headers confirmed in NUT-11). Cut order if capacity runs short (PO decisions, logged): 1) STORY-01.03 moves to S2; 2) STORY-01.06 AC-4 and AC-5 move to S2; 3) STORY-02.01 AC-3 and AC-4 move to the head of S2.

## Open dependencies on others
See `consistency-report.md` §2: no Blocker or Major item is open. Open Minor items: F-05, F-06, F-07, F-08, F-09, F-14 (owners named there).

## Sprint 1 result (closed 2026-12-15)
9 of 9 stories, 43 points, all Customer-accepted (CR APPROVED, D-037). Fix-forwards NUT-111, NUT-112, NUT-113 outside the 9. See `c8-reforecast.md` for velocity.

## Sprint 2 (planned 2026-12-15, Draft until PO DoR validation; plan: `sprint-02-plan.md`)
Goal: a tester can register with consent and the health disclaimer, verify the email, reset a password and be protected by login and sign-up throttles, on a preview holding test data only. 10 stories, 41 points, two developer lanes.

| Rank | Story | Jira | Pts | Lane |
|------|-------|------|-----|------|
| 0 | STORY-01.11 CI e2e sharding (PRF-02), enabler (architecture v1.0.13 section 9.2) | NUT-114 | 1 | B |
| 1 | STORY-02.05 Login lockout and sign-up throttle | NUT-97 | 8 | A |
| 2 | STORY-02.12 Required-field convention R-1 (+ NUT-108) | NUT-107 | 2 | B |
| 3 | STORY-01.10 Field text 16 px below 768 px (Q29 = A) | NUT-115 | 2 | B |
| 4 | STORY-02.11 Preview outbox hardening | NUT-98 | 8 | A |
| 5 | STORY-01.08 Observability | NUT-116 | 5 | B |
| 6 | STORY-02.03 Email verification | NUT-117 | 5 | A |
| 7 | STORY-02.07 Consent notice and privacy page draft | NUT-119 | 5 | B |
| 8 | STORY-03.02 Health disclaimer at sign-up | NUT-120 | 2 | B |
| 9 | STORY-02.04 Forgot and reset password | NUT-118 | 3 | B |

Written in full (first wave): 01.11, NUT-97, NUT-98, NUT-107/108, 01.10. The rest are one-line Jira stories, written in full when their blockers clear (02.03 after C41, Thu 17 Dec).

## Moved to Sprint 3 (S2 candidates that no longer fit; schedule effect in `c8-reforecast.md`)
| Story | Reason | Pts |
|-------|--------|-----|
| STORY-06.01 (NUT-121) Diary page with four empty meal cards | Displaced by 01.11 (PO rule); carries C31, #35, #79, C32, C37 | 3 |
| STORY-02.06 Reserved User IDs (AUTH-12) | Small; may join 02.07 style work if room | 1 |
| STORY-01.07 `toTitleCase()` | Needed only when a story saves names | 1 |
| STORY-03.03 BMI function (PROF-01) | Needed with onboarding (S3) | 2 |
| STORY-03.04 Constants summary for the dietitian | Depends on 03.06 (S3); H5 target 15 Jan holds | 2 |
| STORY-06.02 Meal subtotals | Follows 06.01 | 1 |

Sprint 3 now holds its own 10 plus these 6: the S3 plan must be re-cut after the C8 decision (Thu 17 Dec).
