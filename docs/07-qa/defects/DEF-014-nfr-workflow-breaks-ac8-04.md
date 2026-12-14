# DEF-014: QA nfr.yml names DATABASE_URL and breaks NUT-12 AC8-04

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 (PR #46) / NUT-12 AC8-04 |
| Severity | Sev-3 Moderate |
| Priority | P1 (blocks merge: PR CI red) |
| Type | Test (QA-owned; introduced by the QA delta) |
| Status | Verified (Jira NUT-89, GitHub #59) |
| Found by / date | CI run 48957310410 and reviewer-standards (STD-22), 2026-12-12; master G7-3 |
| Build / commit | `679b6c1` |
| Environment | GitHub Actions, job `quality`, step `npm test` |

## Steps to Reproduce
1. Check out `679b6c1`.
2. `npx vitest run tests/acceptance/nut-12/ac8-config.test.ts`

## Expected Result
AC8-04 passes.

## Actual Result
Both AC8-04 cases fail: `expected ['.github/workflows/nfr.yml'] to deeply equal []`. `.github/workflows/nfr.yml` names `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (CI placeholders for the production build) and is on neither allow-list. `build` is skipped behind the failure and the `e2e` job does not run.

## Evidence
CI run 48957310410. QA's local run excluded `tests/acceptance/nut-12/**` "for want of a database", but AC8-04 is a static file scan that needs no database; the local report (819 tests, 58 files) therefore missed it, and CI runs 1073 tests in 72 files.

## Suspected Area / Root cause
QA process: a suite was excluded locally without checking whether it needed the database. Not a product defect.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | qa-engineer | 2026-12-12 | `".github/workflows/nfr.yml": "migration"` added to `UNPOOLED_ALLOWED` and `POOLED_ALLOWED` (same scope as `ci.yml`); test plan section 10 says AC8-04 always runs locally |
| Verified | qa-engineer | 2026-12-12 | PR CI run 48971915186 (head `73b2f78`) and run 48972778241 (head `b758187`, the final code head): `quality` green, 74 files, 1120 passed, 1 skipped, which includes the nut-12 AC8-04 cases. Local full Vitest on `b758187` agrees (1120 passed; one load timeout re-run green, see the addendum) |
