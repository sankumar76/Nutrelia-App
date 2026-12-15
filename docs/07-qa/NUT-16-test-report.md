# Test Report: NUT-16 / STORY-01.06 Four-width checks and accessibility baseline (DS-01 part 3)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | story head `ab170da` on `feat/NUT-16-four-width-a11y` (PR #71, draft) merged into `qa/NUT-16-test-design` (merge, no rebase); QA tests added on top (commits listed under "Artefacts") |
| Environment | Windows 11 development machine shared with other agents; Node 24; `npm run build` then `next start` with `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`; PostgreSQL 17 (`nutrelia-db`, migrations applied by QA); Playwright Chromium, Firefox, WebKit; 2 workers, `--retries=0`, one locked run |
| Date | 2026-12-14 |
| **Recommendation** | **ACCEPT** (all 7 ACs verified on three browsers; 0 defects; 0 open Sev-1/Sev-2; regression green; conditions below). Round 2 on `f78e81b`: ACCEPT stands; H-05 passed 2026-12-15 |

## Summary

The developer's harness (`e2e/routes.ts`, five helpers, four registry specs, README section, CI per-browser matrix) does what the ACs say, and, more important for a story that builds tests, **it can fail and cannot pass vacuously**: QA injected eight real defects into the running pages and the developer's helpers reported every one (table below), and a throwaway PR with a 2000 px block turned the CI `e2e` job red with the right test names. QA's own independent oracle (own screen list, overflow and clipping measure, own `AxeBuilder` call, own focus walker, own motion reader) agreed with the developer's helpers on every screen, width and theme, and found no product defect. No defect was raised. Six observations and five checks for Santhosh are listed at the end.

QA's first runs of its own new tests found 8 + 17 failures, **all defects of QA's tests** (not of the product or the harness): injected `<style>` was refused by the app's CSP so two mutations were never applied, a wrong width rule, a guest screen opened in the signed-in context, and a Tab walker that did not know that WebKit skips links. They were fixed in QA's tests only (no assertion about the product was loosened); the evidence below is from the fixed tests.

## AC Verification Matrix

Test IDs are the case IDs of `docs/07-qa/NUT-16-test-cases.md`; "Dev" = the developer's spec, "QA" = QA's spec. Counts are per browser (Chromium, Firefox, WebKit all pass).

| AC | Cases | Tests (per browser) | Result | Evidence |
|----|-------|---------------------|--------|----------|
| AC-1 no sideways scroll on every route at 360, 767, 768, 1023, 1024, 1440 | AC1-01 to AC1-10 | Dev `viewport-matrix.spec.ts` 47 (6 rows x 6 widths, plus the negative cases). QA `nut-16-qa-matrix.spec.ts` 172: 6 screens x 9 widths (adds 320, 640 = 200 % zoom, 1920) x 2 themes with QA's own measure on `<html>` and a clipped-content scan; 100-step fluid sweep 320 to 1600 on Register and Log in (column at most 400 px and centred, no overlap); 7 states (error summary, field errors, under 18, long values, shown password, Log in errors) x 4 widths x 2 themes; target sizes | Pass | 0 offenders in every run. `/more` is a row (PO 14731). Theme really applied before each measure (AC2-02). Target size: inputs, buttons and links in `<main>` at least 44 px below 768 and 40 px above, nothing under 24 px (the sidebar user card's 32 px Log out is what UX 4.2 specifies) |
| AC-2 axe, 0 serious and 0 critical, 360 and 1440 px, light and dark | AC2-01 to AC2-08 | Dev `a11y.spec.ts` 28 (24 scans plus the AC-3 cases). QA `nut-16-qa-axe.spec.ts` 54: 6 screens x 2 widths x 2 themes with its own `AxeBuilder` (tags wcag2a, aa, 21a, 21aa, 22aa, best-practice), each compared with the developer's helper on the same page; 7 states x 2 widths x 2 themes; non-text contrast of input border and focus ring | Pass | 0 serious, 0 critical; the violation-id sets of QA and the developer's helper are equal on all 24 page scans (AC2-04). The states scans also forbid any `color-contrast` violation of any impact (stricter than the AC). Chromium: 52 scans listed `incomplete` results: **0 nodes** (no glass-contrast item needed a manual ratio, AC2-05). Input border and focus ring at least 3:1 in both themes |
| AC-3 the scan can fail (negative) | AC3-01 to AC3-06 | Dev `a11y.spec.ts` AC-3 group (4 tests). QA `nut-16-qa-harness.spec.ts` M2, M3, AC3-02 on real pages | Pass | The evidence test passes because the helper throws, with `button-name (critical)`, `color-contrast (serious)` and the node selectors in the message; no `test.fail`. The fixture is built by `page.setContent`: no app route, no flag, nothing in `src/` names it (Vitest scan, AC3-03, AC3-04). Severity filter works both ways on a clean, a moderate-only and a serious page, and on the real Log in page |
| AC-4 keyboard: order, reachability, visible ring, skip link first, Esc and Enter native | AC4-01 to AC4-09 | Dev `keyboard.spec.ts` 25. QA `nut-16-qa-keyboard.spec.ts` 17: Register and Log in at 360 and 1440 in both themes (typed UX order, ring on every stop, no trap, Shift+Tab mirror), More at 360 and 1440, show/hide by Space and Enter, Esc, one submit per Enter, error flow focus, under-18 block takes focus, whole journey by keyboard only | Pass | Typed order matches UX 0.9 on both forms. Ring is a solid outline of 3 px (never a box-shadow) on every stop in both themes. Focus after register and after log out is the `h1` on all three browsers (AC4-08). One Enter while pending sends one Server Action. `nut-16-qa-keyboard` re-run after the test fix: 102 of 102 pass (3 browsers x 17 x 2 repeats) |
| AC-5 reduced motion: computed animation and transition are 0 or none | AC5-01 to AC5-05 | Dev `reduced-motion.spec.ts` 15. QA `nut-16-qa-motion.spec.ts` 11: every state, the strength meter while typing four strengths, the real submit-button spinner while a Server Action is held (Register and Log in), the sensitivity case | Pass | Strict "0 or none", no `0.01 ms` and no spinner exemption: 0 offenders on elements and `::before`/`::after`, `scroll-behavior: auto`, `getAnimations()` empty. The pending spinner computes `animation-name: none`; with no preference the same reader sees `spin` running (so the check is not blind) |
| AC-6 adding a screen needs one change (README) | AC6-01 to AC6-06 | Dev `tests/e2e-harness/routes.test.ts`. QA `tests/acceptance/nut-16/registry-coverage.test.ts` and `ci-wiring.test.ts` (45 Vitest) | Pass | README section "Adding a screen to the matrix" exists with the row shape, commands and how to read a failure. The four specs loop over `ROUTES` and name no screen. Adding **only** a registry row (QA `--list` run): 15 new tests appear (6 matrix, 4 axe, 3 keyboard, 2 motion). Adding a page with no row: the reverse-coverage test fails naming it (sensitivity case in the test). Helpers have header comments and import nothing from `src`. The literal clean-clone run (AC6-02) was replaced by these two checks (see "Not executed") |
| AC-7 CI runs the matrix and axe specs on Chromium and fails the job on a violation | AC7-01 to AC7-07 | QA `ci-wiring.test.ts` (parsed workflow); CI probe PR #87 | Pass | `e2e` job: `needs: quality`, no `continue-on-error`, no `if`, one job per browser (Chromium on pull requests, three on `master` pushes), `timeout-minutes: 20`, no secret, no hosted URL; Playwright config has no `testIgnore`, `grep` or `testMatch`; CI retries 1. PR #71 CI at `ab170da`: run 49361206937, `quality` 3 min 37 s, `e2e (chromium)` success in 6 min 38 s. **Probe:** branch with one 2000 px block in the auth layout, run 49367655116: `e2e (chromium)` **failed** (131 failed), log shows `Received: "scrollWidth 2016 > clientWidth 360"` and `AC-1 matrix: Register > Register at 360 px has no sideways scroll`; PR closed, branch deleted |

## Test the tests: the mutation set (AC1-02, AC1-03, AC3-02, EXP-1)

Each mutation is applied to the real page in the open browser (no file changes) and the developer's helper is run on it. All eight were caught, in all three browsers.

| Mutation | Developer's helper | Reported |
|----------|--------------------|----------|
| M1 a 2000 px element on Register (360 and 1440) | `measureOverflow` | `scrollWidth ... exceeds clientWidth` |
| M1b same, hidden by `overflow-x: hidden` on `html` | `measureOverflow` | "html hides sideways overflow" |
| M2 show/hide password button without a name | `expectNoBlockingViolations` | `button-name (critical)` |
| M3 dim text in the dark Register error summary | `expectNoBlockingViolations` | `color-contrast (serious)` |
| M4 skip link removed | `expectKeyboardStructure` | skip link is not the first link |
| M5 `tabindex="3"` on User ID | `expectKeyboardStructure` | positive tabindex |
| M6 300 ms transition under reduce | `readMotion` | `transition: 0.3s` offenders |
| M7 typo `/regsiter`; a signed-in row with a dead session; a 404 row on a 200 page; a "dark" scan that ran in light | `openRoute`, `expectSchemeApplied` | `expected HTTP 200, got 404`; `ended on /login, expected /more`; `expected HTTP 404, got 200`; theme refused |

## Automated Test Results

| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Unit, integration, acceptance, coverage | `npm test -- --maxWorkers=3` (real PostgreSQL) | 3,155 | 3,153 | 0 | 2 todo | about 10 min, 140 files; coverage gate met, exit 0. QA's Vitest files were later edited (sensitivity case); `npx vitest run tests/acceptance/nut-16`: 45 of 45 |
| Lint, format | `npm run lint` | | exit 0 | | | |
| Type check | `npx tsc --noEmit` | | green | | | |
| Build | `npm run build` (inside the lock; its type check covers `e2e/`) | | green | | | |
| e2e, Chromium | `E2E_ALL_BROWSERS=true playwright test --workers=2 --retries=0` | 1,226 | 1,215 | 0 | 11 | |
| e2e, Firefox | same run | 1,226 | 1,042 | 8 (QA's own Tab-walk test, fixed, see below) | 176 | |
| e2e, WebKit | same run | 1,226 | 1,010 | 9 (same test and the keyboard journey, fixed) | 207 | |
| e2e, three engines total | one locked run on the built head | 3,678 | 3,267 (2 per browser are the expected failures of `required-fields`, the known gap) | 17 (all QA test defects) | 394 (pre-existing documented skips) | 88 min |
| Re-run of the fixed spec | `nut-16-qa-keyboard --repeat-each=2`, three engines | 102 | 102 | 0 | 0 | 3.9 min |
| New exploratory spec | `nut-16-qa-explore --repeat-each=2`, three engines | 36 | 36 | 0 | 0 | 1.4 min |

Regression of existing and developer specs: **0 failures on any browser** at 2 workers and `--retries=0`. The seven 30 s Firefox and WebKit load timeouts the developer saw did not recur in this run (it had no other load); none needs a name. Skips are the existing documented ones (engine limits, perf specs behind `E2E_PERF`, Chromium-only server-process specs).

The 17 failures of the first full run were all in `nut-16-qa-keyboard.spec.ts` and are QA test defects: (a) WebKit does not Tab to links, so "Log in" / "Create an account" were never stops (QA's expected list now drops a link when the engine's probe says Tab skips links); (b) the Firefox reverse walk started from a blurred element, whose navigation start point Firefox keeps (the walk now starts by focusing the last control); (c) WebKit does not take digits typed into a date field (same cause as DEF-024), so the journey falls back to `fill` for the date only.

## Non-functional and other checks

| Check | Result |
|-------|--------|
| Performance, CI time (RISK-014) | PR #71 `e2e (chromium)` 6 min 38 s (earlier PR run of the story: 5 min 26 s). The probe run, which already contained QA's added specs (about 284 tests per browser) and 131 failures with retries, took 10 min 57 s. Expect a passing Chromium job of roughly 9 to 10 min with QA's specs, inside the 20 min limit; the per-browser job split keeps a `master` push at the same wall time. Locally the whole suite on three engines took 88 min at 2 workers |
| Security smoke | Guests are turned away from every `auth: true` row with a 307 (`signed-out.spec.ts`, 6 of 6 per browser, plus two negative cases). The CI job uses no secret and no hosted URL; saved sessions are in the git-ignored `playwright/.auth/`. QA's data are synthetic (`qa16_...`, `example.test`), the password is the repository's test constant. The inaccessible fixture exists only inside the test (no route to attack) |
| WCAG 2.2 map (`NUT-16-test-cases.md` section 9) | Automated and passing: 1.1.1, 4.1.2 (axe names), 1.3.1, 2.4.1 (one `main`, one `h1`, skip link first), 1.3.5 (`autocomplete`: `username`, `email`, `bday`, `new-password`, `current-password`), 1.4.3, 1.4.11, 1.4.10 (320 px), 1.4.4 (200 % = 640 px), 1.4.12 (text spacing, no clipping, no overflow), 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.2 (unique non-empty titles), 2.5.8 (24 px minimum, 40 and 44 px in `<main>`), 3.1.1, 3.3.7 (User ID and email kept after a refused submit), 3.3.8 (paste not blocked), 4.1.3 (alert roles present), 2.3.3 (reduced motion). Needs a person: 4.1.3 announcement, 1.4.13 tooltip (NUT-15 specs cover the rail tooltip), 2.4.11 at 400 px height |
| Exploratory (EXP-1, EXP-2, scripted and kept as `nut-16-qa-explore.spec.ts`) | EXP-1 "break the harness": the mutation set above, plus: the harness cannot be satisfied by a hidden overflow, a 404, a stale session or a dark scan in light. EXP-2: Register and Log in render with JavaScript off (h1, every label, one submit, no overflow at 360); a 24 px root font at 320 px does not overflow; in forced-colours mode every control shows a solid outline of 2 px or more **except the native date input in Chromium** (observation O-3). EXP-3 (tone of messages) not run: the messages are those of NUT-17 and NUT-19, already reviewed |

## Defects

None raised (no defect number was used; the next free number is DEF-025, DEF-024 being master CI).

## Observations (no defect; for the orchestrator, master or the product owner)

| # | Observation | Suggested owner |
|---|-------------|-----------------|
| O-1 | `required-fields.spec.ts` marks the R-1 check `test.fail(R1_GAP_OPEN, "... (C58)")`. The test plan section 10 asks the reason to name a DEF or Jira key and the condition. The follow-up exists as **NUT-107** (STORY-02.12, Sev-4, To Do); the reason string should name it. QA ran it as designed: 2 expected failures per browser, and the always-on row-lookup check passes | developer (one string); master to record C58 as the ruling that allows the marker |
| O-2 | UX 4.5 R-1 (`aria-required`, "All fields are required.") is not met by Register and Log in. It is the NUT-107 gap, not a NUT-16 AC | NUT-107 |
| O-3 | In Chromium forced-colours mode the native **Date of birth** input computes `outline-style: none` when focused; the browser highlights the focused segment instead. QA cannot judge the real appearance without a Windows high-contrast theme | **Resolved, no defect** (2026-12-15): Santhosh checked H-05; the DOB field border and focus outline are visible in Windows high-contrast mode |
| O-4 | The auth column (`max-w-[400px]`, centred) is also centred between 400 and 767 px; UX SCR-02 says "centred at 768+". No overflow and no overlap; the form is 368 px wide there. QA's rule: form width is the smaller of viewport minus 32 and 368 | ux-expert, to confirm or reword |
| O-5 | WebKit does not Tab to links (engine rule); the developer's helper measures it, so no browser name is hard-coded. WebKit also drops digits typed into the date parts (Windows and Linux). Both are handled in the tests, not hidden | none |
| O-6 | QA added about 284 e2e tests per browser. If the product owner wants a lighter PR run, QA's `nut-16-qa-matrix` fluid sweep and state scans can run on `master` pushes only; they were not cut because AC-1 and AC-2 are the story's whole point | orchestrator, architect (RISK-014) |

## Not executed, with the reason

| Case | Why | Residual risk |
|------|-----|---------------|
| AC6-02 literal clean clone with a new `page.tsx` | Needs a second build (about 5 min plus the lock). Covered instead by the `--list` run (one registry row yields 15 tests) and the reverse-coverage sensitivity case | Low: the specs read `ROUTES`, checked by source scan |
| AC1-08 overflow on the `APP_ENV=preview` banner | NUT-15 QA (`nut-15-qa-no-sideways-scroll`, `nut-15-app-shell-preview`) covers the banner at the widths and passes in the same run | Low |
| AC2-05 manual contrast ratios of `incomplete` results | There were none (0 nodes on all 52 Chromium scans, 0 `incomplete` rules) | Low; Firefox and WebKit scans were not checked for `incomplete` |
| AC2-08 axe with rail tooltip, expanded rail, toast open | Covered by the NUT-14 and NUT-15 specs, which pass in the same run | Low |
| AC4-05 focus not obscured at 400 px height | Only "every stop inside the viewport" was checked at 360 x 740 | Low |
| AC4-10 screen reader pass | No NVDA or VoiceOver available to agents (tooling gap) | H-03 |
| AC7-03 artifact review, AC7-06 three CI runs in a row, `--repeat-each=10` | Not run (time). The full local run had 0 flaky tests, the keyboard spec 2 repeats x 3 engines and the explore spec 2 repeats x 3 engines passed | Low to medium for flake over time; the new specs wait for hydration and fonts |
| Mutations M4 to M6 as scratch-clone source edits | Done by injection into the running page instead (same helper, same page) | None |

## Checks only Santhosh can do

| ID | What he does | What he should see |
|----|--------------|--------------------|
| H-01 | On the preview open Register and Log in on the laptop, then narrow the window slowly to phone width | Nothing slides sideways at any width; the form stays in the middle |
| H-02 | Switch the computer to dark mode and look at Register with an error showing | The error text is easy to read |
| H-03 | With VoiceOver (phone or Mac) or NVDA go through Log in and Register | Each box is named, the error is read when it appears, "Skip to main content" is the first stop |
| H-04 | Turn on "Reduce motion" in the phone settings and use the app | Nothing slides or spins |
| H-05 | In Windows with a high-contrast theme and Edge or Chrome, press Tab through Register | Every field, including Date of birth, shows a clear frame or highlight when focused |

**H-05 status: Pass** (Santhosh, 2026-12-15). In Windows high-contrast mode the Date of birth field border and focus outline are visible. Desktop browser, `localhost`, `master` `fa4ef99`. Reported by Santhosh, relayed by the main session; the browser and the high-contrast theme were not given. O-3 resolves with no defect. H-01 to H-04 have no result relayed and stay open for Santhosh.

## Issues for other roles

- developer: name NUT-107 in the `test.fail` reason of `e2e/required-fields.spec.ts` (O-1). After PR #85 (DEF-024) merges, merge `master` once more; QA re-runs only `nut-19-qa-age-gate` consumers and the keyboard spec if the merge touches them (the fix does not touch NUT-16 files).
- ux-expert: O-4.

## Artefacts

- `docs/07-qa/NUT-16-test-cases.md` (design), this report, `docs/07-qa/test-plan.md` section 15.
- `tests/acceptance/nut-16/{oracle.ts, registry-coverage.test.ts, ci-wiring.test.ts}`.
- `e2e/support/nut-16-qa.ts`, `e2e/nut-16-qa-{matrix,axe,harness,keyboard,motion,wcag22,explore}.spec.ts`.
- Logs (not committed): `.claude/tmp/nut16qa/` (build, e2e, JSON reports, probe log).

## Round 2 re-verification (story head f78e81b, QA merge of 2026-12-14)

Scope: the developer's round 2 fix pass (R2-1 narrowed R-1 waiver, R2-3 per-stop Tab budget, R2-4 visible
all-required line, R2-5 `registryProblems` split, README) and master's DEF-024 test-only fix (PR #85).
`src/` is unchanged since 454b2b5, so the earlier build stays valid.

| Check | Result | Evidence |
|-------|--------|----------|
| AC-3 the scan can fail | Pass | QA mutation set M1 to M7 (`nut-16-qa-harness`, 12 tests per browser) still reports every injected fault with the changed helpers, on all three browsers. The developer's own negative cases for the R-1 line (hidden, outside the form, below the first field, inside an alert) also pass. |
| AC-4 keyboard | Pass | The developer's `keyboard.spec` (including the new "a control that swallows one Tab press is reported by name" fixture) passes on all three browsers. QA's independent `nut-16-qa-keyboard` (17 tests) passes with the new `pressTab` budget: Chromium and Firefox 17 of 17; WebKit see "Load timeout" below. |
| AC-6 adding a screen | Pass | `playwright test --list` after adding only a registry row (`QA sample`, `requiredFields`, `allFieldsRequired`) lists 18 tests across matrix (6), axe (4), keyboard (3), motion (2) and required-fields (3, none waived because the path is not in the pinned sets). The row was reverted. The reverse-coverage and wiring Vitest cases (45) still pass. |
| O-1 closed | Closed | The `test.fail` reasons now name NUT-107 and NUT-108. The waiver is two pinned sets, `R1_ARIA_GAP_PATHS` and `R1_LINE_GAP_PATHS`, each exactly `/register` and `/login`, pinned by `tests/e2e-harness/routes.test.ts`; one rule flips independently of the other; a new form cannot be waived without editing the pin. |
| DEF-024 (master CI red) | Verified | PR #85 merged as fa4ef99; the master push run on fa4ef99 has `quality`, `security`, `e2e` all success; GitHub #84 closed. Status file updated. |
| DEF-013 (Lighthouse LCP) | Closed | GitHub #57 closed and Jira NUT-88 Done (C51 signed-in Diary Lighthouse, PR #78). Status file updated. |

Commands and results (Windows, production build of the unchanged `src/`):

- `npx tsc --noEmit` clean; `npm run lint` exit 0; `npx vitest run tests/acceptance/nut-16 tests/e2e-harness` 4 files, 63 tests pass.
- Locked Playwright run, 3 browsers (`E2E_ALL_BROWSERS=true`, 2 workers, retries 0) of viewport-matrix, a11y, keyboard, reduced-motion, required-fields, signed-out, `nut-16-qa-*` and the Register / Log in specs that the name filters also match (`nut-18-login-a11y`, `nut-19-qa-age-gate`): 1,602 tests, 534 per browser. Chromium 534 pass; Firefox 534 pass; WebKit 508 pass, 20 skipped (WebKit does not Tab to links, existing rule), 6 failed. Total 1,576 pass, 20 skip, 6 fail, 1.1 h.
- The 6 WebKit failures were all `Test timeout of 30000ms exceeded` on tests that register or log in (QA keyboard journey, QA fluid sweep on Log in, `nut-18-login-a11y` axe, two `nut-19-qa-age-gate` cases). Re-run alone on WebKit at 1 worker: 10 of 11 pass, so five of the six are load timeouts. The keyboard journey timed out again in that re-run, then passed alone 1 of 1 (11.6 s) and 4 of 4 with `--repeat-each=4` (about 13 s each). Conclusion: load-dependent timeout in QA's own test (not a product or harness defect, assertions never failed); the test now calls `test.slow()` (3x budget) with a comment. No assertion changed.
- Second WebKit batch re-run (22:14 to 22:21, 11 tests, 1 worker) failed 8 of 11 with the same timeout class, including tests that had just passed: WebKit on this machine was slow at that time. Alone, the two QA fluid sweeps take 22 to 24 s and the `nut-18-login-a11y` axe test 1.0 m (all pass with a 120 s limit). The QA sweeps now also call `test.slow()`. The `nut-18` and `nut-19-qa` tests belong to other stories, passed in master CI (fa4ef99) and are not changed by NUT-16.
- `npm test -- --maxWorkers=3`: first run 1 file failed, 3,145 pass, 2 todo (the failing test name was not captured because only the tail of the output was kept; the two suspect integration files, `qa-nut-19-register` and `age-gate-atomic`, pass alone, 60 of 60). Second full run: 140 of 140 files, 3,146 pass, 2 todo, coverage gate met, exit 0. One unexplained one-off; no repeat in the second run.

Load timeout: all six occurred in one 64-minute, 2-worker run on a machine that also ran the full suite earlier; they are WebKit-only and register or log in related (the slowest flow), the pattern recorded in round 1 (O-6). Not raised as a defect; if it recurs in CI it is a test defect (type: test) to log.

Round 2 recommendation: ACCEPT stays. No open Sev-1 or Sev-2 defect; no new defect.

Final confirmation (22:26 to 22:28): the two QA fluid sweeps and the keyboard journey, with `test.slow()`, pass on WebKit, 3 of 3 (2.1 m, 2 workers). Not re-run to green with the default timeout in the same batch: the `nut-18-login-a11y` axe test and the `nut-19-qa-age-gate` cases (other stories; see above). Round 2 recommendation: ACCEPT for NUT-16.

### Round 2 closing record (2026-12-15)

- **WebKit timeout family.** The 6 WebKit failures of the 1.1 h run (and 8 of 11 in the second batch) are 30 s load timeouts; no assertion failed. Those in other stories' specs (`nut-18-login-a11y`, `nut-19-qa-age-gate`) belong to the DEF-023 family (NUT-96, GitHub #75, Sev-4, type test): a shared, loaded machine and loop tests with little headroom. The evidence is added to `docs/07-qa/defects/DEF-023-nut15-heavy-loop-specs-time-out-with-two-workers.md`. QA's own WebKit sweeps and keyboard journey were given `test.slow()` and pass 3 of 3. DEF-023 stays open; no new defect.
- **Not one fully green WebKit batch.** The note above that the story branch was not fast-forwarded for that reason is superseded: the fast-forward follows the evidence in this report (Chromium and Firefox 534 of 534, WebKit 508 pass with 6 load timeouts of the DEF-023 family, `npm test` 3,146 of 3,146 on the second run). The first `npm test` run had one unexplained failing file that was not captured; it did not repeat.
- **Human checks.** H-05 passed (O-3 resolved, no defect). H-01 to H-04, and the screen reader pass (AC4-10), have no result and do not block ACCEPT.
