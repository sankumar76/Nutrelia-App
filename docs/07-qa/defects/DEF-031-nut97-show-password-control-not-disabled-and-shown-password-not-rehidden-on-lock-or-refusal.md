# DEF-031: Show password stays enabled when log-in locks, and a shown password stays shown after a log-in lock or a sign-up refusal

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.05 (NUT-97, PR #100) / AC-1 (UX 4.7.2), AC-15 (UX 4.7.3), AC-19 (keyboard order); reviewer findings QLT-05, QLT-06; ux-spec 0.9.6 |
| Severity | Sev-3 Moderate |
| Priority | P3 |
| Type | Product |
| Status | Verified / Closed (fixed in 64963bc, extended by 7d553f2, verified 2026-12-21, on `master` in 08eb44b) |
| Tracking | Jira NUT-169 (Done 2026-12-21), GitHub #108 (closed, completed) |
| Found by / date | qa-engineer, 2026-12-15 |
| Build / commit | bd16fd0 (e2e run on 502cd42 build, test-only difference) |
| Environment | Production build (`npm run build`, `next start`), `APP_ENV=ci`, local PostgreSQL, Chromium, workers 2 |

## Steps to Reproduce
Log-in lock:
1. Register a user, open `/login`, make five wrong attempts.
2. On the sixth attempt press "Show password" first (the password becomes visible), then click Log in.
Sign-up refusal:
3. Make five sign-ups with one e-mail, then on the sixth press "Show password" and click Create account.

## Expected Result
- Locked log-in: the Show password button is disabled (so Tab goes User ID, Log in, then the page link) and a shown password is hidden again (ux-spec 0.9.6 4.7.2).
- Refused sign-up: a shown password is hidden again (4.7.3).

## Actual Result
- The Show password button stays enabled in the locked state and the password input stays `type="text"`. Tab order is `Show password`, `Log in`, link.
- After the sign-up refusal the password input stays `type="text"`.
Cause: `PasswordField` keeps `visible` in its own state and nothing resets it, and the toggle is not tied to `lockedBy`.

## Evidence
- `e2e/nut-97-qa-login-locked.spec.ts` AC1-14 (QLT-05) and AC19-04: red on Chromium (`type` is `text`; first Tab stop after User ID is `BUTTON:Show password`).
- `e2e/nut-97-qa-signup-refused.spec.ts` AC15-04 (QLT-06): red on Chromium.
- Log: `C:/Users/sanku/Documents/Nutrelia App/.claude/tmp/qa97-e2e-chromium-new.log` (3 failed, 32 passed).

## Suspected Area
`src/components/auth/password-field.tsx` (add `disabled={lockedBy !== undefined}` on the toggle and reset `visible` when locked; accept a reset signal for the register form's server refusal).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | 64963bc on PR #100: Show password natively disabled while locked, password re-hidden; register refusals re-hide through a signal (focus kept); extended by QLT-12 (7d553f2) |
| Regression test added | developer | 2026-12-15 | `auth-lock.test.tsx`; QA e2e AC1-14, AC1-15 (new), AC19-04, AC15-04 with the `test.fail` markers removed (none left on `master`) |
| Verified | qa-engineer | 2026-12-21 | all three engines without expected-failure markers: Chromium 47 of 47, Firefox 33 passed (14 skipped), WebKit passes after the AC19-04 test fix cee6011 (a test defect); full suite at 52cdd01 Firefox 1094 passed / 0 failed, WebKit 1063 passed / 0 failed, CI run 49823983772 green (`docs/07-qa/NUT-97-test-report.md`) |
| Merged to `master` | orchestrator | | 08eb44b (PR #100 squash) |
| Status reconciled | qa-engineer | 2026-12-22 | file was still "New" after the 2026-12-21 verification; Jira NUT-169 and GitHub #108 were already closed |
