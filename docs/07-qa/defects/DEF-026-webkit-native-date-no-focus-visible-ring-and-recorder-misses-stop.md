# DEF-026: master push run is red on WebKit: the native date field shows no focus ring (`:focus-visible` never matches on Linux WebKit) and the keyboard recorder (focusin only) misses its stop

| Field | Value |
|-------|-------|
| Story / AC | NUT-16 (STORY-01.06) keyboard specs AC-4 / AC4-01, AC4-03, AC4-04; NUT-19 (Date of birth field on /register); UX spec section 8 (3 px focus ring on every stop, WCAG 2.4.7) |
| Severity | Sev-2 Major (master CI red under D-022). Master may re-grade part (b) separately from part (a) |
| Priority | P1 (D-022: no further merge until fixed forward) |
| Type | Both. (a) Test: recorder in `e2e/support/keyboard.ts`. (b) Product (accessibility): no visible focus ring on the Date of birth field in WebKit |
| Status | Closed (verified 2026-12-15 on master push run 49495335035, commit `e3c4df7`: the seven tests pass in WebKit; fix PR #92. The D-036 real-Safari human check is closed on substitute evidence, D-083 (6), 2026-12-24, not as a Pass of C3; residual R-D036-1 to C119) |
| Tracking | Jira Bug NUT-113 (relates to NUT-16, NUT-19, NUT-112), GitHub issue #91 |
| Found by / date | qa-engineer, 2026-12-15 (from the developer's diagnosis of the M3 master push run) |
| Build / commit | `b4a02aa` on `master` |
| Environment | GitHub Actions ubuntu, push to `master`, run 49486025082, attempts 1 and 2 (re-run): job `e2e (webkit)`. Developer reproduction in `mcr.microsoft.com/playwright:v1.65.2-noble`, WebKit 27.2 |

## Steps to Reproduce
1. On Linux WebKit open `/register`.
2. Press Tab until focus reaches Date of birth (an `<input type="date">`).
3. Keep pressing Tab and watch where focus is and whether a ring shows. (Automated: run `E2E_BROWSER=webkit npm run test:e2e` on Linux, or the Playwright image above.)

## Expected Result
Date of birth shows the global 3 px `--brand-ink` ring (offset 2 px) while it has keyboard focus, and the keyboard recorder sees it as one stop (UX spec section 8; the specs' own rule "a native date field is one stop, however many presses it takes to cross").

## Actual Result
On Linux WebKit the date input is a segmented control (month, day, year).
- Tab enters it and takes 3 presses to cross it.
- `focus` fires, `focusin` never does.
- `:focus-visible` never matches, so the global ring rule does not apply and no ring shows. `:focus` and `:focus-within` do match.

Consequences:
- (a) The recorder in `e2e/support/keyboard.ts` (line 109, `focusin` listener only) never records the stop, so the walk loses a stop and the order, ring and mirror checks fail.
- (b) Product: the Date of birth field on `/register` has no visible 3 px focus ring in WebKit. Safari and iOS are likely affected but unconfirmed (no Apple device in the test setup). H-05 (Windows high contrast) passed and does not contradict this; it ran on a different WebKit build and a different control.

Seven tests fail, identically on attempt 1 and attempt 2 (7 failed / 1,023 passed; each fails on its retry too):
- `e2e/keyboard.spec.ts:26`, Register at 360 px and at 1440 px (2)
- `e2e/keyboard.spec.ts:165`, "AC-4 the keyboard check can fail (negative): a native date field is one stop, however many presses it takes to cross" (1)
- `e2e/nut-16-qa-keyboard.spec.ts:106`, `/register` at 360 px and 1440 px, light and dark (4)

Not part of this defect: the `✘` rows for required-fields, nut-14 AC3-14 and nut-15 AC10-04, which are `test.fail` waivers failing as expected.

## Evidence
- Master push run 49486025082, jobs `e2e (webkit)`, attempts 1 and 2; `e2e (firefox)`, `e2e (chromium)`, `quality` and `security` green.
- Developer logs: `.claude/tmp/m2-webkit.log` and `.claude/tmp/m2-webkit-attempt2.log` (not committed).
- Developer measurements in the Playwright v1.65.2-noble image (event and pseudo-class behaviour above).
- Why it was not seen earlier: PR CI runs Chromium only; the WebKit job could not start at all until DEF-025 was fixed (NUT-112); Windows WebKit treats the control as plain text (see DEF-024).

## Suspected Area
- (a) `e2e/support/keyboard.ts` focus recorder: also listen to `focus` (capture phase) so a stop is recorded where `focusin` does not fire; keep one stop per control and keep the negative test at `keyboard.spec.ts:165` meaningful.
- (b) Global focus style (design tokens / base CSS): the ring is drawn on `:focus-visible` only. Add a fallback for the date input, for example `:focus-within` on a wrapper or `:focus` scoped to `input[type="date"]`, so the 3 px ring shows where WebKit never matches `:focus-visible`. Needs developer plus ux-expert view. The ring assertion must not be weakened to get green.
- Open question for master: re-grade part (b) (product accessibility, WebKit only, one field) separately from part (a) (test, blocks master CI).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | `7f729c7` on `fix/NUT-113-webkit-date-focus-ring` (PR #92): `input[type="date"]:focus-within` ring in `src/app/globals.css`; recorder reconcile in `e2e/support/keyboard.ts`; same rule in the `keyboard.spec.ts:165` fixture |
| Regression test added | developer | 2026-12-15 | the seven tests above are unchanged; new pin AC7-01b in `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts` (date rule equals the base rule) |
| Verified | qa-engineer | 2026-12-15 | Master push run 49495335035 on `e3c4df7`: `e2e (webkit)` 1,030 passed, 207 skipped, 0 failed. `keyboard.spec.ts:26` (Register at 360 and 1440 px), `keyboard.spec.ts:165` and `nut-16-qa-keyboard.spec.ts:106` (`/register`, 360 and 1440 px, light and dark) all passed. Part (b) is verified on Linux WebKit only; **Safari on a real Apple device is still unchecked and stays a human check before G8 (D-036)** (superseded by D-083 (6), see below) |

## Real-device check C3 (D-036, D-081), recorded 2026-12-24

Recorded by qa-engineer. The device result is owner-reported by Santhosh, relayed by the coordinator; not seen first-hand (D-002a).

| Part of C3 | Result |
|------------|--------|
| Mac, Safari, Tab to Date of birth | **Not run.** Santhosh has no Mac. **Safari Tab focus is not person-tested** |
| Substitute chosen by Santhosh | Master and QA rule on the Playwright WebKit evidence plus an iPhone tap check |
| iPhone tap check | **PASS**: the focus ring shows around the Date of birth box |
| C3 ruling (master) | **Substitute evidence accepted, D-083 (6); residual R-D036-1 to C119.** Not a Pass of C3 |

**D-083 (6), 2026-12-24** is now the single standing record of D-036's human check; it supersedes D-037 (3). **Residual R-D036-1:** keyboard Tab focus in Apple Safari (macOS segmented date control, the "Press Tab to highlight each item" setting, the ring across day, month and year and on Shift+Tab) is not person-tested; that it works there is an inference. Low severity. The Mac Tab check moves to the G8 release check as a non-blocking item (C119): G8 records either a C3 Pass or the residual accepted by the delivery lead.

**Automated evidence (read by QA from CI, nothing run here):** push run 51319540024 on `01f4dcf` (the Preview commit), all 11 jobs green. WebKit job logs show passes for `keyboard.spec.ts:26` (Register at 360 and 1440 px), `nut-16-qa-keyboard.spec.ts:106` (`/register`, 360 and 1440 px, light and dark), the keyboard-only journey (`nut-16-qa-keyboard.spec.ts:284`) and the date-field fixture `keyboard.spec.ts:165`.

**QA view (as given to master; ruled by D-083 (6) above):**
- **Covered, in Playwright WebKit on Linux:** Tab reaches Date of birth in DOM order, none skipped and no trap, and a solid ring is measured when focus enters the field. Shift+Tab order is checked.
- **Not covered:** (a) Apple Safari itself, including its macOS date control and the "Press Tab to highlight each item" setting; engine ports are known to differ here (DEF-026 was specific to Linux WebKit, and Windows WebKit treats the control as plain text); (b) the ring staying while focus moves through day, month and year, because it is measured once on entry; (c) the ring during Shift+Tab; (d) a mouse click in macOS Safari.
- **What the iPhone tap adds:** the ring shows on Apple's WebKit. The iOS date picker is not the macOS segmented control, and a tap is not Tab.
- **Recommendation:** enough to stop holding D-036 for G8, recorded as substitute evidence with the residual "Safari Tab focus not person-tested". It is not a Pass of C3 as written. Residual risk is low: one field and a standard `:focus-within` rule. That it works in macOS Safari is an inference, not an observation. If a Mac can be borrowed, run C3; not blocking.
