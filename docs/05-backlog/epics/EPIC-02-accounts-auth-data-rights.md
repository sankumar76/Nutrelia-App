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
| 5 | STORY-02.05 · NUT-97 Login lockout and sign-up throttle (AUTH-06, NUT-17 SEC-01) | 5 fails / 15 min per account and IP, plus the sign-up throttle (C49 below) | Business rule (one story; split 02.05a login / 02.05b sign-up only if C8 forces it, both must merge) | 02.02 | S2, rank 1 |
| 6 | STORY-02.06 Reserved User IDs (AUTH-12) | `admin`, `root`, `support` refused | Data variation | 02.02 | S2 |
| 7 | STORY-02.07 Consent notice and privacy policy draft (enabler) | Shown and recorded at sign-up (`consent_version`, `consent_at`) | Enabler | 02.01 | S2 |
| 8 | STORY-02.08 Change password, sign out other sessions (AUTH-05) | SCR-20 Security tab | CRUD (update) | 02.01 | S4 |
| 9 | STORY-02.09 Export my data (AUTH-09 part 1) | JSON / CSV of every user-owned record | Workflow step | EPIC-04, 06, 07 data | S8 |
| 10 | STORY-02.10 Delete account with 30-day grace (AUTH-09 part 2) | Hide at once, SCR-31 banner, cancel, daily purge | Workflow step | 02.09 | S8 |
| 11 | STORY-02.11 · NUT-98 Preview outbox hardening (enabler: C45, C42 purge, C46) | Only synthetic recipients on the preview, purge on write, `/dev/*` key gate. Enabler justified: HS-1 and C59 forbid mail code on the preview without it | Enabler | 01.03 | S2, merges before 02.03 |
| 12 | STORY-02.12 · NUT-107 Required-field convention on auth forms (UX R-1, C58, C60) | `aria-required` and the "All fields are required." line on register and login; removes the two gap paths from the e2e registry | Business-rule variation | 02.01, 02.02 | S2 (G8 blocker) |

## Epic Acceptance Criteria
- [ ] EAC-1: Given an unverified account, when it tries to save a diary entry, then the server answers `EMAIL_UNVERIFIED` and nothing is written (AUTH-03).
- [ ] EAC-2: Given a reset link, when used twice or after 30 minutes, then it is refused; the response for an unknown email is identical to a known one (AUTH-04).
- [ ] EAC-3: Given 5 failed logins in 15 minutes for one account or one IP, then the 6th attempt is refused, even with the right password (AUTH-06). Detailed ACs: C49 section below.
- [ ] EAC-4: Given a password change, then every other session is rejected on its next request (AUTH-05).
- [ ] EAC-5: Given an export, then it contains every user-owned record (profile, targets, weights, foods, diary entries, match memory) and finishes in ≤ 60 s p95 for 12 months of data (NFR-17).
- [ ] EAC-6: Given a deletion request, then the account is hidden and sessions revoked at once, and all rows are purged ≤ 30 days (+1) later; the cross-user access test suite shows 0 failures (NFR-03).
- [ ] EAC-7 (cross-cutting rule): every story that adds a user-owned table also adds it to the export and to the purge cascade, with a test; stories S4-S7 carry this as an AC.

## Dependencies & Risks
Needs EPIC-01 (setup, email). Better Auth is young (ADR-002): pin version, reviewer-security on every auth story. Email provider H3 by 15 Dec (RISK-008). Legal review before any public launch (D-010).

## C49: throttle acceptance criteria (Sprint 2, STORY-02.05 / NUT-97)

Jira NUT-97 holds the full wording (AC-1 to AC-20, written 2026-12-14); this is the epic-level view and the PO ruling. Limits are ASSUMPTION A-ARCH-13 until the product-manager confirms them (Thu 17 Dec); OQ-ARCH-13 (preview test domains) was answered YES in D-030 and is unrelated to the limits. They live in `src/config/rate-limits.ts`, so a change is config only.

| Group | NUT-97 ACs | What must be true |
|-------|-----------|-------------------|
| Login (AUTH-06), per account and per IP | AC-1 to AC-8 | The 6th failure in 15 min is refused with `RATE_LIMITED` and the SCR-04 locked state, before any account lookup or Argon2 call (spy = 0). Case variants and email count against one account key. An unknown identifier locks the same way (no existence leak). The window slides (timestamps moved, never slept). Locking one account or IP leaves others alone. The log event holds `key_type` only |
| Sign-up (architecture v1.0.9 section 8): IP /64, email, User ID, hosted global cap | AC-9 to AC-16 | More than 10 per IP per 60 min, 5 per email, 5 per User ID, 30 per 24 h hosted: refused identically, no `app_user` row, no hash, no email. Order: Zod, throttle, common-password check, User ID lookup, Argon2. GLOBAL key off on `local` and `ci`. A missing `x-forwarded-for` fails closed on the preview |
| Shared | AC-17 to AC-19 | Purge on write after 24 h; no raw IP, email or User ID stored; migration follows coding-standards section 10 (D-018); WCAG 2.2 AA in light and dark |
| Exit | AC-20 | Both throttles on `master` with the story gate passed: PO and master record it. Master (not the story) decides whether C48 / HS-5 lifts |

PO rulings under C49:
- **(a)** The sign-up throttle stays inside STORY-02.05 (same table, helper, config and copy), not a separate story.
- **(b)** The AUTH-06 ACs carry the C48 exit criterion (AC-20). Neither throttle may be descoped or moved out of S2. If either slips, SEC-01 blocks the next story gate (D-013, C48).
- **(c) Dev Context to add** (NUT-97 does not say it yet): keep `transaction: true` on the throttle write (PRF-02); decide the list-size limit raised in #74 (SEC-04) and record it in the story.
- **(d) Correction to NUT-97:** NUT-18 is Done (squash 6d18ad7), not In Review. The real open inputs are A-ARCH-13 (limits, config only) and confirming `RATE_LIMIT_HMAC_SECRET` is set in Preview (guide Part 6).
- Capacity (about 8 points; AUTH-06 alone was 0.5 in the PRD) goes into the C8 re-forecast; a date effect goes to Santhosh (D-021). The PO does not decide a date or a cut.

**PO update 2026-12-15 (Sprint 2 DoR):** NUT-97 AC-1 carries no "Reset my password" button (ux-spec 0.9.4 4.7.2); the button and the "Forgot your password?" link are ACs of STORY-02.04 (NUT-118). AC-3 to AC-5 were reconciled: one indexed account read without hashing, the IP attempt recorded before it and the account attempt after it, both before any password verification. Details: consistency-report section 6.
