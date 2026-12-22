# DEF-040: Preview register refusal: the error-summary entry names the field but is not a link to it

| Field | Value |
|-------|-------|
| Story / AC | NUT-98 / AC-4 (ux-spec 4.7.1 "Place") |
| Severity | Sev-3 Moderate (closed) |
| Priority | P3 |
| Type | Requirement (AC wording against the shared NUT-17 component) |
| Status | Closed: works as designed, AC amended (PO ruling 2026-12-21, Jira NUT-221 comment 15609) |
| Found by / date | qa-engineer, 2026-12-21 |
| Build / commit | PR #138 at `b8dba23` (src as in `f5cf36b`) |
| Environment | local, `APP_ENV=preview` variant server, Chromium, Firefox, WebKit |
| Links | Jira NUT-221 (relates to NUT-98), GitHub issue #143 |

## Steps to Reproduce
1. Start the preview variant and open `/register`.
2. Fill every field validly with the email `someone@gmail.com` and submit.

## Expected Result
AC-4 and ux-spec 4.7.1: the Email field shows the message, and "one entry in the error summary (`role="alert"`) that links to the field".

## Actual Result
The summary has exactly one entry, `Email: <message>`, as plain text. There is no anchor. Focus is on Email, `aria-invalid="true"` and `aria-describedby` are correct, and the message is announced once.

## Evidence
`src/components/auth/auth-error-summary.tsx` renders `{label}: {message}` in an `li` for every auth summary. `e2e/nut-98-preview-register.spec.ts` (developer) says "it has no anchor links"; `e2e/nut-98-qa-a11y.spec.ts` passes on three engines with the one-entry, focus and description checks. Reviewer-quality QLT-04.

## Suspected Area
`src/components/auth/auth-error-summary.tsx` (shared by log-in and register).

## Ruling (2026-12-21)
Product-owner chose (a): AC-4 now says the summary entry names the field and is not an in-page link. In-page links in the shared summary are a separate ux-expert decision (ux-spec 4.7.1, 4.9, NUT-120).

## Ruling needed (original question)
Product-owner with ux-expert: (a) the NUT-17 pattern satisfies "links to the field", so the AC and ux-spec 4.7.1 and 4.9 wording are corrected; or (b) the shared summary gains in-page links (a separate story: it touches log-in, register and the NUT-120 checkboxes). QA does not interpret the AC.

## Fix & Verification
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Resolved by AC amendment (option a), no code change | product-owner | 2026-12-21 | NUT-98 change note |
| Regression test added | | | |
| Verified against amended AC-4 | qa-engineer | 2026-12-21 | `e2e/nut-98-qa-a11y.spec.ts`, 3 engines, `b8dba23` |
