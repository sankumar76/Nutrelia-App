# DEF-019: The first mouse click on "Create account" is lost when leaving the last field shows a message under it

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.01 (NUT-17) / AC-2 (messages on blur and on submit; focus to the first invalid field after submit), AC-10 (usable form); UX 4.4 and 6 (errors on blur and on submit) |
| Severity | Sev-3 Moderate |
| Priority | P2 |
| Type | Product |
| Status | Verified, closed (round 2, ac9c5b4) |
| Tracking | Jira NUT-92, GitHub issue #65 |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | a0380cd on `feat/NUT-17-register` (QA branch `qa/NUT-17-automation`) |
| Environment | `next build && next start`, `APP_ENV=ci`, Chromium, Firefox and WebKit (Playwright), local PostgreSQL 17 |

## Steps to Reproduce
1. Open `/register` as a guest.
2. Type a valid User ID and a valid email, then type a short password such as `abc` (the field keeps focus).
3. Press and release the mouse on "Create account" with a normal human hold (150 ms between press and release).

Automated: `e2e/nut-17-qa-pointer-shift.spec.ts`, first test (`click({ delay: 150 })`). Fails on all three engines.

## Expected Result
The form is submitted by that one click: the error summary appears and focus goes to the Password field (AC-2).

## Actual Result
Nothing happens. The press blurs the password field, the rule message appears under it (UX: "on blur"), the button moves down, and the release lands on the form instead of the button, so no click is delivered. The user has to click a second time. Keyboard submit (Enter) is not affected. Clicking a label of another field right after leaving an invalid field loses the click the same way (AC10-01 had to be tested on a fresh page for this reason).

## Evidence
- `nut-17-qa-pointer-shift.spec.ts`: `EXP-2 ... a message appearing under the last field (blur) does not swallow the click`, three engines, `expect(formAlert).toBeVisible()` times out.
- The second case in that file (the summary going away while the fields are fixed) passes, so only the "message appears under the pressed-down field" path is affected.
- The e2e specs of the story had to submit with Enter in the last field to test AC-2 focus and the error summary; a pointer-based test of the same steps fails (`nut-17-qa-journey.spec.ts`, first full run: several failures with this cause until the steps were changed to Enter).

## Suspected Area
`src/components/auth/register-form.tsx` (`mode: "onBlur"`) with `register-text-field.tsx` and `password-field.tsx`: the inline message is added to the layout flow on blur. Options: reserve the message's room (a fixed-height region under each field), or submit on `pointerdown`/keep the click by validating after the click (`onMouseDown preventDefault` on the button keeps the focus where it is and so removes the blur), or render the message as an overlay. Developer to choose; UX to confirm no layout reserve conflicts with AC4-07 (meter takes the same room empty and filled).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-13 | `25553fa` (button cancels the mouse press), moved to `register-submit-button.tsx` in `473bd4a` |
| Regression test added | qa-engineer | 2026-12-12 | `e2e/nut-17-qa-pointer-shift.spec.ts` (fails now, passes when fixed) |
| Verified | qa-engineer | 2026-12-13 | `nut-17-qa-pointer-shift.spec.ts` passes on Chromium, Firefox and WebKit at ac9c5b4 (full 3-browser run); keyboard Enter unchanged (journey specs). Part of the original text that named labels is narrowed: labels sit above the message and are not affected (see DEF-021 for the Log in link) |
