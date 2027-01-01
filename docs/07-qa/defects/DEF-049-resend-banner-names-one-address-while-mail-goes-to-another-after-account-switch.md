# DEF-049: after an account switch in another tab, the resend banner names one address while the mail goes to another

| Field | Value |
|-------|-------|
| Story / AC | NUT-117 (STORY-02.03a) / AC-10, status text |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Product |
| Status | New |
| Found by / date | qa-engineer, 2026-12-31 (exploratory probes P1 and P2) |
| Build / commit | `94b6bd3` on PR #171 (`src` as at `e07cdd4`) |
| Environment | Local production build, Chromium, private PostgreSQL database, Windows 11 |
| Jira | [NUT-263](https://sankumar76.atlassian.net/browse/NUT-263) (relates to NUT-117) |
| GitHub issue | [#180](https://github.com/sankumar76/Nutrelia-App/issues/180) |

## Steps to Reproduce

1. Account B exists and is unverified.
2. In tab 1, sign in as unverified account A and open the Diary. The banner names A.
3. In tab 2 of the same browser, log in as B.
4. In tab 1, without reloading, press "Send the link again" on the banner.

## Expected Result

The status does not name an address that receives nothing: the page notices the account changed, or
the text matches the address the mail goes to, or it names no address.

## Actual Result

The status reads "A new link is on its way to {A}." New mails to A: 0. New mails to B: 1.

The "Check your email" screen has the same cause: after B logs in from another tab, its resend button
mails B, while the paragraph above still names the new sign-up's address. The status there is generic.

## Evidence

`OBS P1 {"statusNames":"A","status":"A new link is on its way to <A>.","newMailsToA":0,"newMailsToB":1}`

`OBS P2 {"status":"We have sent a new link if this email address can be used.","newMailsToX":0,"newMailsToB":1}`

## Impact

A misleading message when two accounts are used in one browser. B's address is not shown to anyone,
and B only receives a verification mail for B's own account. A reload corrects the page.

## Suspected Area

`src/actions/auth.ts`, `resendAddress`: it sends to the session user when signed in and unverified
(correct for AC-6 and AC-10). The page text uses the address from when the page was rendered.

## Fix & Verification

| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | |
| Verified | qa-engineer | | |
