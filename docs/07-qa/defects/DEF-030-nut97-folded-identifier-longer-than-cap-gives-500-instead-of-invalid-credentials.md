# DEF-030: A log-in identifier whose lower-cased form is longer than 254 characters ends in INTERNAL (500 text) instead of the invalid-credentials answer

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.05 (NUT-97, PR #100) / AC-4 (identical answer), QA-OQ-7, NUT-18 AC-3; reviewer finding QLT-01 |
| Severity | Sev-2 Major |
| Priority | P2 |
| Type | Product |
| Status | New |
| Tracking | Jira NUT-168, GitHub #107 |
| Found by / date | qa-engineer, 2026-12-15 (independently of reviewer-quality QLT-01; both reproduce it) |
| Build / commit | bd16fd0 (PR head when found); still present at 7109b35 (tests only) |
| Environment | Local, Node 24, PostgreSQL 17 (Docker `nutrelia-db`, port 55432), `APP_ENV=ci`, real actions and services on a throwaway migrated database |

## Steps to Reproduce
1. Call the log-in Server Action (or `loginUser`) with identifier `"İ".repeat(128)` (U+0130, 128 characters, below the 254-character cap) and any password.
2. Observe the answer, the `auth_attempt` rows and the log lines.

## Expected Result
The ordinary invalid-credentials answer (the same as for any other unknown identifier), no Argon2 work beyond the usual dummy verification, and no `auth.throttle.failed` line. QA-OQ-7: "the key derivation never receives a string longer than `IDENTIFIER_MAX_LENGTH`".

## Actual Result
`{ ok: false, error: { code: "INTERNAL", ... } }` (the "Something went wrong on our side" text) and one error-level `auth.throttle.failed` line. `isOverLimit` measures the raw identifier (128), but `unknownIdentifierKey` hashes `trim().toLowerCase()`, which is 256 characters for U+0130, so `hashKey` throws `RangeError` inside the throttle, which fails closed. The IP row is already written. The same input answered invalid-credentials before this story (NUT-18 AC-3).

## Evidence
- `tests/integration/qa-nut-97-login-throttle.test.ts`, case `AC4-06 ... "İ".repeat(128)` (deliberately red until fixed): received `INTERNAL`, 1 `auth.throttle.failed`.
- Reviewer repro in `docs/06-reviews/NUT-97/quality.md` (QLT-01): `"İ".repeat(254)` is 254 characters, 508 after `toLowerCase()`.
- Impact: any visitor can turn a log-in into the 500 text and raise the "throttle is down" error signal at will (false alarms for monitoring). Fails closed, so it is not a bypass.

## Suspected Area
`src/server/services/login-service.ts:96` with `src/server/rate-limit/keys.ts:34,61`. Fold once, refuse over-length as `malformed` (no row, no hash), then pass the folded value on.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | `AC4-06` already in the QA suite |
| Verified | qa-engineer | | |
