# Test Report — NUT-117: Email verification

**Status of this report: PARTIAL / PAUSED (2026-12-27, coordinator pause at Santhosh's request).**
No acceptance criterion has a final verdict. The browser runs have not been done.

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `e07cdd467b1152c050bda67c3c04821b1673ea75` on `feat/NUT-117-email-verification` (PR #171) |
| Environment | Local Windows 11, PostgreSQL in the local `nutrelia-db` container |
| Date | 2026-12-27 |
| Test design | `docs/07-qa/NUT-117-test-cases.md` (52971a2, branch `docs/NUT-117-reviews`) |
| **Recommendation** | **None yet (paused).** Neither ACCEPT nor REJECT |

## Summary

Lint, type-check, build and the full Vitest suite (with the new QA tests) pass, and no product defect
has been found so far. No browser test has been executed by QA: the first targeted run stopped in
global setup because of a local environment problem, and the pause arrived before the re-run.

## AC Verification Matrix

"Vitest" means it passed in this run. "Browser pending" means the cases are designed but not executed
by QA.

| AC | Verified so far | Still open | Result |
|----|-----------------|------------|--------|
| AC-1 | Vitest: AC1-02, 05, 07, 08, 09, 11 (QA), AC1-06 (developer) | Browser AC1-03, 04, 10 | Open |
| AC-2 | Vitest: AC2-02, 04, 06, 07, 08, 10 | Trace AC2-01, 03, 05, 09 to developer tests | Open |
| P-13 | Vitest: P13-02 (existing `email-outbox` test), P13-03 | Browser P13-01, P13-05; trace P13-04; hosted check | Open |
| AC-3 | Vitest: AC3-02, 03, 15 | Browser AC3-01, 04 to 06, 10 to 14, 16; trace unit cases | Open |
| AC-4 | Vitest: AC4-03 | Browser AC4-02; trace AC4-01 | Open |
| AC-5 | Vitest: AC5-01, AC5-04 forgery cases | Browser AC5-02, 03, 05 | Open |
| AC-6 | Vitest: AC6-04, 05, 07, 12, 16, 17 | Browser AC6-01, 02, 14, 15, 18; trace 03, 06, 08 to 11, 13 | Open |
| AC-7 | Static: AC7-04 | Trace AC7-01 to 03; AC7-05 browser | Open |
| AC-8 | Static: AC8-01 | Browser AC8-01 to 17 (none executed) | Open |
| AC-9 | AC9-01 (raw SQL guard passes), AC9-04 (no `prisma/` diff) | AC9-02, 03 not traced | Open |
| AC-10 | Static: AC10-08 | Browser AC10-01 to 14 (none executed) | Open |

## Automated Test Results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Lint | `npm run lint` | — | pass | 0 | — | — |
| Type-check | `npx tsc --noEmit` | — | pass | 0 | — | — |
| Build | `npm run build` | — | pass (1 Turbopack warning on `src/instrumentation.ts`) | 0 | — | — |
| New QA Vitest tests | `npx vitest run` on the 4 new files | 31 | 31 | 0 | 0 | 24 s |
| Full Vitest with coverage | `npm test` | 244 files, 6702 tests | 6701 | 0 | 1 todo | about 8 min |
| Targeted 3-engine browser run | `npx playwright test` (31 named specs) | 0 executed | — | global setup failed | — | 26 s |
| Full 3-engine browser run | not started | — | — | — | — | — |

The Vitest total matches the baseline at `eaaaba7` (240 files, 6670 passed, 1 todo) plus the 4 new QA
files (31 tests).

**AC6-17 sensitivity check.** The developer's `rate-limits.test.ts` was run against two mutated
copies of the limits (scratch files in `.claude/tmp/`, no source change). It failed as it should: a
new exported action with two `EMAIL` rules (`QA_MUTANT_LIMITS: expected 1 to be 2`), and a second
`EMAIL` rule on `VERIFY_RESEND_LIMITS` with a 172,800 s window (one-rule-per-key and retention
checks).

**Browser run failure (environment, not a product defect).** The default local database `nutrelia`
had only four migrations applied and no `auth_attempt` table, so the sign-up in global setup logged
`auth.throttle.bookkeeping_failed`. Fix for the re-run: give the run its own database, apply the
migrations, and set both `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.

**CI (not run by QA).** 4 of 4 checks are green on `e07cdd4` (run 52206581091). CI browser tests are
Chromium only and do not contain the QA specs listed below.

## Specific Checks

| Check | State | Note |
|-------|-------|------|
| Deviation 1, `test.slow()` | Confirmed by reading | One call, inside the body of the axe test (two instances, light and dark). No file or global timeout changed |
| Deviation 2, AC1-07 change | Confirmed | Asserts one user, one profile, exactly one mail, no orphans, and every other answer is the User ID error. Passes in the full Vitest run |
| F1 secret fixture | Confirmed | `.gitleaksignore` gains one exact fingerprint, no pattern; no `gitleaks:allow` added; fixture not JWT-shaped at head; CI `security` passed |
| F2 to F13 | Open | Depends on the browser runs and the diff reading |
| F3 guard | Confirmed | See the sensitivity check above |
| Changed-test audit | Partly done | Vitest and `nut-13`, `nut-17`, `nut-19`, `nut-97` browser diffs follow the uniform-success, no-session contract with no unexplained loosening. Still to read: `nut-16-qa-keyboard.spec.ts`, `e2e/support/{auth,db,outbox-db}.ts`, and a check against the Dev Record list |
| PRF-01 / F14 budget | Open | `/verify-email` row is present in G-03. Bytes not measured by QA. Developer figure for `/register` at head: 203,124 B (1,676 B headroom) |
| QA-OQ-1, 2, 3 rulings | Written, not run | Cases are in the new browser specs; AC10-08 static part passes |

## Tests Added

Run and passing:

- `tests/integration/qa-nut-117-verification.test.ts`
- `tests/integration/qa-nut-117-preview.test.ts`
- `tests/acceptance/nut-117/static-guards.test.ts`
- `tests/acceptance/nut-117/throttle-boundaries.test.ts`

**Committed but never executed** (they pass lint and type-check only):

- `e2e/support/nut-117-qa.ts`
- `e2e/nut-117-qa-link-states.spec.ts`
- `e2e/nut-117-qa-resend-banner.spec.ts`
- `e2e/nut-117-qa-preview.spec.ts`
- `e2e/support/nut-16-qa.ts`: adds the "Send a new link" screen and its invalid-email state, which
  the existing `nut-16` QA specs iterate

If CI turns red on these files, treat it first as a fault in the unrun QA code and triage before
recording a product defect.

## Non-Functional Checks

| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Performance timing | — | Sign-up medians printed by the existing AC6-06 test | Recorded only: new 168 ms, existing 113 ms, taken User ID 43 ms. No verdict |
| Security smoke | — | Forged and expired tokens, hostile `Host`, preview recipient refusal, hashed throttle keys | Vitest parts pass; wire and foreign-`Origin` cases open |
| Accessibility | — | axe light and dark, focus, targets, 320 px | Not executed |

## Exploratory Testing

Not started (45-minute charter in the test design, section 13).

## Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| — | None found so far | — | — | — |

Open defects by severity: Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 0. This is not a clean result: the screen
behaviour is untested by QA.

## Hosted P-13 check for Santhosh (Sprint 3 review package)

Agents do not use the preview. On the Vercel preview:

1. Register with `name@example.com`.
2. Open `/dev/outbox` with the developer key.
3. You should see one mail, to `name@example.com` only.
4. Open the link in the mail. You should see "Your email is confirmed".

This covers NUT-98 AC-3 and AC-5.

## To Resume

1. Create a private database (for example `nutrelia_e2e_qa117`), apply the migrations.
2. Targeted 3-engine run (test design section 11) with `--retries=0 --workers=2`, own port.
3. Full 3-engine run (section 12), 86 tracked specs plus the 3 QA specs; never `zz-ff-diag`.
4. Capture the G-03 first-load bytes; finish the changed-test audit, F2 to F13 and the tracing.
5. Exploratory session, then verdicts and recommendation; post the final hand-off.

## Residual Risks / Notes

- Firefox and WebKit have not been run on this head by QA or CI.
- Accepted items, not defects: #167 (D-085), #172 (no daily cap; D-087), #173 (D-086/D-087), #166.
