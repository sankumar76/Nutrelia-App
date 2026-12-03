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
| 9 | [EPIC-13 Release readiness](epics/EPIC-13-release-readiness.md) | NUT-10 | 0 + 2 enablers | 2 | S8 | Draft |

Totals: 59 FRs, 8.5 enabler stories, ~80.5 stories (sprint check by script: S1 9.5, S2 10, S3 10, S4 10, S5 10, S6 9.5, S7 9.5, S8 9, S9 3, equal to the release plan). EPIC-09..12 (import, activity and progress, sharing, admin) are v1.1 and have no epic file yet; see release plan §6.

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
10. **EPIC-06 phone, badge, calendar; EPIC-02 export and deletion; EPIC-13 (S8):** release readiness; S9 holds the four FRs kept by D-011.

## Standing rules for every story (apply to DoR/DoD)
- Table and column names follow ADR-003 (`food`, `diary_entry`); look and feel follows UX §7 / ADR-005. Per D-012 these win over `coding-standards.md` §10 examples; reviewers raise no finding for code that follows them.
- Every story that adds a user-owned table adds it to export and purge, with a test (EPIC-02 EAC-7).
- Every data endpoint has a cross-user access test (NFR-03); every UI story states default, loading, empty, error, success and a11y notes (NFR-05).
- "0.5-story" FRs may be combined in one story; no sprint exceeds 10 stories.

## Open dependencies on others
See `consistency-report.md` §2: F-01 (UX, TGT-07 states, before S3), F-04 (backup job and H6 date), F-09 (S5 load).
