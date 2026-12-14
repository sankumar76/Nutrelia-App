# DEF-021: The first held press on the "Log in" link of the register form is lost when leaving the Password field shows a message

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.01 (NUT-17) / AC-10 (usable form); UX 4.4 (messages on blur); same family as DEF-019, found by reviewer-quality QLT-12 |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Product |
| Status | Verified fixed (NUT-19, 2026-12-14) |
| Tracking | Jira NUT-94, GitHub #72 |
| Found by / date | qa-engineer, 2026-12-13 (round 2, `e2e/nut-17-qa-pointer-shift-links.spec.ts`) |
| Build / commit | ac9c5b4 on `feat/NUT-17-register` (QA branch `qa/NUT-17-automation`) |
| Environment | `next build && next start`, `APP_ENV=ci`, Chromium, Firefox and WebKit (Playwright), local PostgreSQL 17 |

## Steps to Reproduce
1. Open `/register` as a guest.
2. Type a valid User ID and email and an invalid password such as `abc` (the Password field keeps focus).
3. Press and release the mouse on the "Log in" link under the form with a normal human hold (150 ms).

Automated: `e2e/nut-17-qa-pointer-shift-links.spec.ts`, test "the Log in link opens the log in page on the first press (DEF-021)". Fails on all three engines.

## Expected Result
The log in page opens on that one click.

## Actual Result
Nothing happens. The press blurs the Password field, the rule message appears under it, the link moves down, and the release lands beside the link, so no click is delivered. The person clicks a second time. Keyboard use is not affected.

## Scope notes
- The DEF-019 fix (the Create account button cancels the press) holds: `nut-17-qa-pointer-shift.spec.ts` passes on three engines. This defect is the same mechanism for the one other target that sits below the message.
- The User ID and Email labels sit above the Password message and do not move: their held first press works on three engines (tests in the same file pass). The text of DEF-019 that mentioned labels was written before the fix and is narrowed by this finding: labels are not affected.
- Why a separate defect: a different component (`register-form.tsx` footer link, not `register-submit-button.tsx`), a secondary action, and an easy workaround (click again), so Sev-4, while DEF-019 was the primary action (Sev-3).

## Evidence
- Full 3-browser run at ac9c5b4: the test fails on Chromium, Firefox and WebKit with `expect(page).toHaveURL(/\/login$/)` receiving `/register` after 5 s. Log: `.claude/tmp/qa17-r2-e2e.log` (not committed).

## Suspected Area
`src/components/auth/register-form.tsx` (the "Log in" link). Options for the developer: the same `onMouseDown` cancel as the button, or reserve the room of the message so nothing moves. UX to confirm.

## Handling
The test is marked `test.fail` (the convention of DEF-005 / DEF-011 / DEF-012 / DEF-016), so the run and PR #63 CI stay green while the defect is open and the test turns red on the day it is fixed (then remove `test.fail`). Not a gate blocker (Sev-4). master decides: fix in this PR or defer with an owner.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-14 | `ffcd8b9` on `feat/NUT-19-age-gate` (`RegisterLoginLink`, shared `keepFocusOnPress`), condition C50 |
| Regression test added | qa-engineer | 2026-12-13 | `e2e/nut-17-qa-pointer-shift-links.spec.ts` (`test.fail` removed by the developer in NUT-19) |
| Verified | qa-engineer | 2026-12-14 | story head `fcf7545`: the Log in link test (DEF-021) and two `nut-19-age-gate` held-press cases pass on Chromium, Firefox and WebKit, in the full three-engine run and in the targeted re-run; no `test.fail` left |
