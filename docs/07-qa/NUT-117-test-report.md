# Test Report — NUT-117: Email verification

**Status of this report: in progress.** The full regression, the first-load bytes and the timing specs
are still to be recorded. No recommendation yet.

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `94b6bd3` on `feat/NUT-117-email-verification` (PR #171). `src/` is as at `e07cdd4`; the later commits add tests and this report only |
| Environment | Local Windows 11, production build, private database `nutrelia_e2e_qa117` in the local `nutrelia-db` container |
| Date | 2026-12-27 to 2026-12-31 |
| Test design | `docs/07-qa/NUT-117-test-cases.md` (52971a2, branch `docs/NUT-117-reviews`) |
| **Recommendation** | **Pending the regression** |

## Summary

Every designed case for AC-1 to AC-10 has passing evidence on the three engines or in Vitest. One
Sev-4 product defect was found in exploratory testing (DEF-049). The CI `security` job is red on this
head for a project-wide advisory (DEF-048), not for this story.

## AC Verification Matrix

"QA" is a test added by QA; "Dev" is a developer test traced and run by QA. Browser results are
Chromium, Firefox and WebKit unless a case is marked Chromium-only in the design.

| AC | Test ID(s) | Technique | Result | Evidence |
|----|------------|-----------|--------|----------|
| AC-1 Uniform sign-up answer | AC1-01 to AC1-11 | Decision table, EP | Pass | QA integration (AC1-02, 05, 07, 08, 09, 11); QA browser (AC1-03, 04, 10); Dev AC1-01, 06 |
| AC-2 The mail, and P-13 | AC2-01 to AC2-10, P13-01 to P13-05 | BVA, EP | Pass (hosted P-13 check open for Santhosh) | QA integration (AC2-02, 04, 06, 07, 08, 10, P13-03, P13-05 browser); Dev AC2-01, 03, 05, 09, P13-01, 02, 04 |
| AC-3 A valid link verifies | AC3-01 to AC3-16 | State transition, BVA | Pass | QA integration (AC3-02, 03, 15); QA browser (AC3-05, 11, 12, 13, 14, 16); Dev AC3-01, 04, 06 to 10 |
| AC-4 Expired link | AC4-01 to AC4-03 | BVA | Pass | QA integration AC4-03; QA browser AC4-02; Dev AC4-01 |
| AC-5 Bad links | AC5-01 to AC5-05 | Decision table, error guessing | Pass | QA integration (AC5-01, 04); QA browser AC5-02; Dev AC5-03, 05 |
| AC-6 Resend and cooldown | AC6-01 to AC6-18 | BVA with injected clock, state | Pass | QA unit (AC6-04, 05, 16); QA integration (AC6-07, 12); QA browser (AC6-14, 15, 18); Dev AC6-01 to 03, 06, 08 to 11, 13; AC6-17 mutation check below |
| AC-7 Unverified cannot save | AC7-01 to AC7-05 | State table | Pass | Dev integration and `guards.test.ts`; QA scan AC7-04; sign-in by email (integration) and by User ID (browser) |
| AC-8 SCR-03 states and a11y | AC8-01 to AC8-17 | State, a11y, layout | Pass | QA scan AC8-01; QA browser (AC8-03 to 07, 10, 11, 12, 14, 16, 17); Dev AC8-02, 08, 09, 13, 15 |
| AC-9 Time and SQL rules | AC9-01 to AC9-04 | Static, BVA | Pass | c44 raw SQL guard passes; no raw SQL or time-zone change in the diff; expiry follows the JWT `exp` (fake-`Date` tests); no `prisma/` change |
| AC-10 Unverified banner | AC10-01 to AC10-14 | State, a11y | Pass, with DEF-049 (Sev-4) | QA browser (AC10-03 to 06, 08, 10 to 14); QA static AC10-08; Dev AC10-01, 02, 07, 09 |

**AC-10 "Add food" (QA-OQ-2).** No "Add food" control exists in the shell, at 360 or 1440 px, so the
blocked treatment has nothing to apply to. Verified by absence; the control itself and its end-to-end
test are carried by C75.

**QA-OQ-1** (reload shows the empty form) and **QA-OQ-3** (the "Link not checked" retry state) were
tested as ruled and pass.

## Automated Test Results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Lint | `npm run lint` | — | pass | 0 | — | — |
| Type-check | `npx tsc --noEmit` (before the spec reshaping; CI `quality` is green on `94b6bd3`) | — | pass | 0 | — | — |
| Build | `npm run build` | — | pass (1 Turbopack warning on `src/instrumentation.ts`) | 0 | — | — |
| New QA Vitest tests | `npx vitest run` on the 4 new files | 31 | 31 | 0 | 0 | 24 s |
| Full Vitest with coverage | `npm test` | 244 files, 6702 tests | 6701 | 0 | 1 todo | about 8 min |
| First 3-engine run (new and `nut-16` specs, 2 workers) | `npx playwright test` | 1092 | 1078 | 4 | 10 | 50.5 min |
| Reshaped QA specs, 3 engines, 1 worker | link-states and resend-banner | 144 | 132 | 6 | 6 | 24.3 min |
| The 6 failures alone, 1 worker, `--repeat-each=2` | same files by line | 60 | 60 | 0 | 0 | 7.5 min |
| Full 3-engine regression | in progress | | | | | |

The Vitest total matches the baseline at `eaaaba7` (240 files, 6670 passed, 1 todo) plus the 4 new QA
files (31 tests).

**Triage of the browser failures.** All were 30 s test timeouts on a loaded machine (an unrelated
process used about two cores); no assertion about the product failed.

- First run, 4 WebKit tests (AC8-10 at 1440 px, AC8-05, AC8-12 light and dark). The long tests were
  split, or marked `test.slow()` (see "Changes to tests").
- Reshaped run, 6 tests: chromium AC8-12 failed send (dark, sign-up still "Creating account..." after
  20 s); firefox AC1-10 and AC8-12 retry (dark); webkit AC8-10 at 1440 px, AC10-10 and AC8-12
  cooldown ended (light).
- All 6 passed alone, twice each: 1.8 s to 17.9 s against the 30 s limit (slowest WebKit).
  **Classified as load timeouts (test timing), not product defects.**

**AC6-17 sensitivity check.** The developer's `rate-limits.test.ts` was run against two mutated
copies of the limits (scratch files, no source change). It failed as it should on both.

**CI on `94b6bd3` (run 53023485149).** `quality`, `e2e (chromium 1/2)` and `e2e (chromium 2/2)` are
green. `security` is red at `npm audit` (js-yaml, DEF-048 / NUT-262); Gitleaks passed and Semgrep was
skipped. Semgrep last ran green on `e07cdd4` (run 52206581091).

## Specific Checks

| Check | Result | Note |
|-------|--------|------|
| Deviation 1, `test.slow()` in `nut-117-answers-a11y` | Confirmed | One call inside the body of the axe test (two instances, light and dark). No file or global timeout changed. The new spec also skips its request-only test outside Chromium |
| Deviation 2, AC1-07 change in `qa-nut-19-register` | Confirmed | Asserts one user, one profile, exactly one mail, no orphans, and every other answer is the User ID error |
| F1 secret fixture | Pass | `.gitleaksignore` gains one exact fingerprint, no pattern; no `gitleaks:allow`; fixture not JWT-shaped at head |
| F2 banner refusals in one status region | Pass | AC10-04 to 06 on 3 engines |
| F3 rate-limit guard | Pass | Sensitivity check above |
| F4 link page timing, focus, retry, stale answer | Pass | Unit tests and AC3-10 to 13 |
| F5 password hashed once | Pass | Developer test in `email-verification` |
| F6 signed-in visitor gets the session address | Pass | AC8-16. See DEF-049 for the stale-page case |
| F7 `RegisterLoginLink` reused | Pass | AC8-17 |
| F8 shared `SendErrorAlert` | Pass | AC8-05 |
| F9 to F13 (constant, function length, rename, README, `isVerified`) | Pass | Code read; lint clean |
| F14 and PRF-01 budget | Row present | `/verify-email` is in G-03. Bytes: to be recorded from QA's run |
| Changed-test audit | Pass | Every modified existing test follows the uniform-success, no-session contract; no unexplained loosening; guards are as strong or stronger |

## Changes to tests made by QA

Added:

- `tests/integration/qa-nut-117-verification.test.ts`, `tests/integration/qa-nut-117-preview.test.ts`
- `tests/acceptance/nut-117/static-guards.test.ts`, `tests/acceptance/nut-117/throttle-boundaries.test.ts`
- `e2e/support/nut-117-qa.ts`, `e2e/nut-117-qa-link-states.spec.ts`,
  `e2e/nut-117-qa-resend-banner.spec.ts`, `e2e/nut-117-qa-preview.spec.ts`

Modified: `e2e/support/nut-16-qa.ts` adds the "Send a new link" screen and its invalid-email state to
the lists the `nut-16` QA specs iterate.

Reshaped after the first runs (all assertions and scans kept, no global timeout change):

- AC8-12 "sending, cooldown ended and error" is now three tests. The sending scan emulates reduced
  motion, because the endless spinner never let the page settle (this failed CI on `a01d8a8`).
- AC8-10 is split per width into "Check your email and confirmed" and "send new, expired and retry".
- AC8-05 has `test.slow()` on that test only (DEF-045, NUT-255); it keeps the designed two-tab case.

## Non-Functional Checks

| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Enumeration by timing | NFR-16 | Resend answer, unknown against unverified, 10 each (probe P8) | Medians 557 ms and 563 ms: no usable signal locally. The test outbox cannot show what a real mail provider adds |
| Sign-up timing | — | Medians printed by the existing AC6-06 test | Recorded only: new 168 ms, existing 113 ms, taken User ID 43 ms |
| Security smoke | — | Forged, tampered and expired tokens; foreign `Origin`; hostile `Host`; preview recipient refusal; hashed throttle keys; token in no request, header or console line (P7) | Pass |
| Accessibility | — | axe light and dark, focus, keyboard order, targets, 320 px, reduced motion | Pass |

## Exploratory Testing

Chromium, local production build, probes P1 to P8 (scratch spec, not committed).

| Probe | Area | Observation |
|-------|------|-------------|
| P1 | Banner after logging in as another account in a second tab | Status names account A, the mail goes to B: **DEF-049** |
| P2 | Same from "Check your email" | Mail goes to B; status is generic; paragraph keeps the old address (in DEF-049) |
| P3 | Resend after the address was confirmed in another tab | Generic status, no mail. Accepted (ux-spec 4.9.1) |
| P4 | Offline, then online | Error text, button stays enabled; the next press works and the alert clears |
| P5 | Back and Forward around sign-up and the link | No token returns; no broken state |
| P6 | Reading order | Heading, text, button, status: sensible on both screens |
| P7 | Token leakage | 18 requests, no hit |
| P8 | Timing | See the table above |

## Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-049 (NUT-263, #180) | After an account switch in another tab, the resend banner names one address while the mail goes to another | Sev-4 | New | AC-10 |
| DEF-048 (NUT-262, #179) | `npm audit` fails on js-yaml (project-wide, not this story) | Sev-2 | New, fix in progress | none |

Open against this story: Sev-1 0, Sev-2 0, Sev-3 0, Sev-4 1.

**Security review follow-ups** (as in `consolidated.md`): SEC-07 to #173 / NUT-261 (D-086, D-087);
SEC-04 accepted as a residual (#167, D-085); SEC-02 to #172 / NUT-260, with its guard test present.

**Accepted, not defects:** no daily resend cap (#172), refused presses are counted (D-087 (3)), no log
events (#166).

## Hosted P-13 check for Santhosh (Sprint 3 review package)

Agents do not use the preview. On the Vercel preview:

1. Register with `name@example.com`.
2. Open `/dev/outbox` with the developer key.
3. You should see one mail, to `name@example.com` only.
4. Open the link in the mail. You should see "Your email is confirmed".

This covers NUT-98 AC-3 and AC-5.

## Residual Risks / Notes

- **Merge preconditions (not QA's to decide):** DEF-048 fix, then C128 (NUT-259), then this PR (D-089).
  `master` is at `c0fabac` (a test-only change to five other specs); this branch is not yet updated
  from it.
- The regression is run with `--workers=1`, not the 2 workers of the test design (memory limits).
- WebKit is close to the 30 s limit on this machine for some multi-step QA cases (up to 17.9 s when
  quiet). Watch them in the `master` three-engine run.
