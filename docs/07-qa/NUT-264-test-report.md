# Test Report — NUT-264: DEF-050, Preview links are built from the Preview's own host

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `2decfa1` on `fix/NUT-264-preview-link-origin` (PR #184), base `66d211c` |
| Environment | Local: Windows, PostgreSQL 17 (private database `nutrelia_e2e_qa264`), production build, `--workers=1 --retries=0`. CI run 53125281170 |
| Date | 2027-01-01 |
| **Recommendation** | **Not yet given** (DRAFT, paused 2027-01-01: one WebKit failure has to be re-run) |

## Summary
Every row of the DEF-050 local test condition passes, and the rows fail when the fix is removed. One WebKit e2e
test failed once and has not been re-run, because heavy runs were paused; see "Open before a recommendation". The
proof on the hosted Preview is also open: it is check **P-13 under C131**, which Santhosh runs after the one fork
sync that follows the merge.

## Open before a recommendation
- **WebKit failure, not yet classified:** `e2e/nut-117-verification.spec.ts:144`, "reads a link pasted into the same
  tab, and removes its fragment". Expected "Your email is confirmed"; the heading stayed "This link has expired"
  (the state of the first, invalid link) for 5 s. The same test passed on Chromium and Firefox in this run. This PR
  changes no client code (`use-fragment-token.ts` is as on `66d211c`). It is not yet known whether this is load, a
  test race or a product fault.
- **Next step:** under the lock, re-run that spec on WebKit with `--workers=1 --retries=0` (with `--repeat-each` if
  it passes), then classify it and set the recommendation.
- **Commit the QA spec** `e2e/nut-264-qa-preview-link.spec.ts` (written and passing on Chromium, not yet committed:
  its commit hook runs ESLint, which needs a lock turn). Run `npx tsc --noEmit` on it first.

## Verification Matrix
Rows: the DEF-050 local test condition and architecture §8 "Auth base URL and link origin".

| Condition | Test ID(s) | Technique | Result | Evidence |
|-----------|------------|-----------|--------|----------|
| 1. `baseURL` is the branch or deployment host, never Production | U1, U2, U4, U4b, U5, U6; AC9-06 | Decision table, EP, empty and malformed values | Pass | `origins.test.ts`, `ac2-ac3-ac4-rules.test.ts` |
| 2. Sign-up and resend links name the Preview's host; the token verifies | I1, I2, I3, I4 | Integration, real PostgreSQL | Pass | `preview-link-origin.test.ts` |
| 2. The same on the built app, variables read from the process | `nut-264-qa-preview-link` (2 cases, QA) | Acceptance, Chromium | Pass | Outbox link on the branch host, and on the deployment host when the branch alias is empty; path and fragment confirm the address |
| 3. With no branch and no deployment host, never Production | U3 | Boundary | Pass | `origins.test.ts` |
| Review fixes F2 (other hosts appear nowhere) and F3 (empty branch alias) | I1–I4, U4b, AC9-06 | Read and mutation | Present and effective | Mutation table below |
| Review fixes F1, F4, F5 | diff `6e7a345..2decfa1` | Read | Present | Comments corrected; I1–I3 each sign up their own account |

**Do the tests catch a fault?** Each change was made in QA's worktree only and restored afterwards.

| Mutant | Result |
|--------|--------|
| `origins.ts` as on `66d211c` (the defect) | 17 of 119 fail: U1–U6, U4b, I1–I4, the changed NUT-17 preview test and AC9-06 |
| The mail also names the hosts that were not chosen | I1–I4 fail (4 of 4), each on the "appears nowhere" assertion |
| No fall-back to the deployment URL when the branch alias is empty | Exactly U4b (both values) and AC9-06 fail (3 of 115) |

Also read: `auth.ts` is the only code that maps the three Vercel host variables, and the verification mail is the
only absolute-link builder (`fragmentLink`). NUT-118 will add the reset link.

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Full Vitest, first run | `npm test` | 6717 | 6712 | 4 | 1 todo | 977 s |
| The 3 failing files, alone | `npx vitest run` (3 files) | 93 | 93 | 0 | 0 | 148 s |
| Auth e2e, Chromium | `npx playwright test` (filters below) | 545 | 545 | 0 | 0 | 14.9 min |
| Auth e2e, Firefox | same | 545 | 506 | 0 | 39 | 20.3 min |
| Auth e2e, WebKit | same | 545 | 503 | **1** | 41 | 22.1 min |
| CI on `2decfa1` (run 53125281170) | quality, security, e2e Chromium 1/2 and 2/2 | 4 jobs | 4 | 0 | 0 | |

E2e filters: `e2e/nut-117`, `e2e/nut-17-`, `e2e/nut-16-qa`, `e2e/nut-19-`, `e2e/nut-264`. The skips are specs that
run on Chromium only.

**The 4 first-run failures** were three 60 s timeouts (`seed-demo`, `nut-12` AC3-04 and AC4-05) and one timing
limit (`nut-149` AC1-04, 5806 ms against 2000 ms). They cover migration, seed and build-script code that this diff
does not touch, and all pass alone. They are load effects on this machine, not a product or test defect of this PR.

**Why no wider local run (D-069).** The change is one server function and comments; no page, style or client code
changes, so the all-engine rule for UI stories (D-055) does not apply. Locally and in CI no Vercel variable is set,
so every other spec gets the same origins as before. CI ran the whole Chromium suite on this head, and the `master`
push run covers all three engines.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Security smoke | NFR-03 | Unit rows and diff | Pass: a Preview trusts two origins, not three; no `Host` header is read; `secureCookies` unchanged; no new log line |
| Performance timing | — | Not applicable: no new I/O or loop | — |
| Accessibility | — | Not applicable: no UI change | — |

## Exploratory Testing
Charter: who else reads the Vercel host variables or builds an absolute link, and can a variant value bring the
Production host back? 20 minutes, code reading and the mutants above. No further reader or builder; empty, blank and
malformed branch values fall back to the deployment URL.

## Defects
| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-050 (NUT-264, #183) | Preview confirm link built from the Production address | Sev-2 | Fixed, verified locally; hosted proof open (P-13, C131) | NUT-117 AC-2, AC-3 |

No new defect raised. The WebKit failure above is still to be classified.

## Residual Risks / Notes
- **Hosted proof:** which host Vercel really sets on the Preview can only be seen there. P-13 (C131), by Santhosh,
  after the single sync.
- **P-13 wording:** the link now names the Preview's **branch** address. If Santhosh is browsing the deployment's own
  address, the two differ, and that is correct. QA updates the checklist after the merge.
- The QA spec adds two server starts and one scratch database to the Chromium leg (about 25 s).
