# EPIC-02: Accounts, authentication and data rights

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S1, S2, S4, S8); AUTH-07, AUTH-08, AUTH-13 are v1.1 / Later |
| Priority | 2 (enabler for every signed-in feature) |
| Status | Draft |

## Goal & User Value
A person can create an account, prove their email, sign in with User ID or email, recover a lost password, change it safely, and take their data out or delete it. The sign-up screen shows the consent notice (DPDP baseline).

## Requirements Covered
- Functional (10): AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-09, AUTH-10, AUTH-11, AUTH-12
- Enabler (1): consent notice and privacy policy draft (D-010, NFR-14), S2
- Non-functional owned here: NFR-03 (Argon2id, CSRF, cross-user access tests), NFR-16 (email p95 ≤ 60 s), NFR-17 (export ≤ 60 s p95, 30-day purge), NFR-14 (consent)
- Business rules: BR-010, BR-011, BR-013 (shown at sign-up, with EPIC-03 PROF-03)

## Scope
**In:** register, verify, log in, throttle, reset, change password and sign out other sessions, reserved IDs, export, deletion with 30-day grace, SCR-31 banner, consent notice.
**Out:** remember me (AUTH-07), Google (AUTH-08), day -3 reminder email (AUTH-13): v1.1 / Later. First admin ADM-05 is v1.1 and sits in EPIC-01 per PRD §7. PROF-03 and PROF-04 sit on the same register screen but are owned by EPIC-03.

## UX & Architecture References
- Screens / journeys: SCR-02, 03, 04, 05, 20 (Security, My data), 31; UJ-01, UJ-09, UJ-10
- Components: C02, C03, C14, C15, C16; ADR-002 (Better Auth)

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-02.01 Register with password rules and strength meter (AUTH-01, 02) | Account created, lands on empty Diary | Workflow step | EPIC-01 | S1 |
| 2 | STORY-02.02 User ID rules and login by ID or email (AUTH-10, 11) | Case-insensitive, unique | Business-rule variation | 02.01 | S1 |
| 3 | STORY-02.03 Email verification (AUTH-03) | 24 h link; unverified cannot save diary rows | Workflow step | 01.03 | S2 |
| 4 | STORY-02.04 Forgot and reset password (AUTH-04) | Single-use 30-min link, uniform response | Happy / unhappy path | 02.03 | S2 |
| 5 | STORY-02.05 Login rate limit (AUTH-06) | 5 fails / 15 min per account and IP | Business rule | 02.02 | S2 |
| 6 | STORY-02.06 Reserved User IDs (AUTH-12) | `admin`, `root`, `support` refused | Data variation | 02.02 | S2 |
| 7 | STORY-02.07 Consent notice and privacy policy draft (enabler) | Shown and recorded at sign-up (`consent_version`, `consent_at`) | Enabler | 02.01 | S2 |
| 8 | STORY-02.08 Change password, sign out other sessions (AUTH-05) | SCR-20 Security tab | CRUD (update) | 02.01 | S4 |
| 9 | STORY-02.09 Export my data (AUTH-09 part 1) | JSON / CSV of every user-owned record | Workflow step | EPIC-04, 06, 07 data | S8 |
| 10 | STORY-02.10 Delete account with 30-day grace (AUTH-09 part 2) | Hide at once, SCR-31 banner, cancel, daily purge | Workflow step | 02.09 | S8 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given an unverified account, when it tries to save a diary entry, then the server answers `EMAIL_UNVERIFIED` and nothing is written (AUTH-03).
- [ ] EAC-2: Given a reset link, when used twice or after 30 minutes, then it is refused; the response for an unknown email is identical to a known one (AUTH-04).
- [ ] EAC-3: Given 6 failed logins in 15 minutes for one account or IP, then the 6th is locked out (AUTH-06).
- [ ] EAC-4: Given a password change, then every other session is rejected on its next request (AUTH-05).
- [ ] EAC-5: Given an export, then it contains every user-owned record (profile, targets, weights, foods, diary entries, match memory) and finishes in ≤ 60 s p95 for 12 months of data (NFR-17).
- [ ] EAC-6: Given a deletion request, then the account is hidden and sessions revoked at once, and all rows are purged ≤ 30 days (+1) later; the cross-user access test suite shows 0 failures (NFR-03).
- [ ] EAC-7 (cross-cutting rule): every story that adds a user-owned table also adds it to the export and to the purge cascade, with a test; stories S4-S7 carry this as an AC.

## Dependencies & Risks
Needs EPIC-01 (setup, email). Better Auth is young (ADR-002): pin version, reviewer-security on every auth story. Email provider H3 by 15 Dec (RISK-008). Legal review before any public launch (D-010).
