# DEF-011: bad-date 404 pages have an empty server HTML body

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / AC5-02, AC5-03 |
| Severity | Sev-3 Moderate |
| Priority | P3 |
| Type | Product (introduced by NUT-15) |
| Status | Open, deferred under C36 (Jira NUT-84, GitHub #52); re-checked on `b758187`: still reproduces (the `test.fail` marker holds, Chromium) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | `9ea6128` |
| Environment | production build |

## Steps to Reproduce
1. `curl -s http://localhost:3100/diary/not-a-date` (also `/diary/2026-13-45`, `/diary/2026-02-29`).
2. Inspect the HTML.

## Expected Result
The not-found shell (one `main`, the H1 "We could not find that page") in the server HTML, as `/qa-missing-nut15` and `/diary/2026-11-18/extra` have.

## Actual Result
Status 404 and `<title>` are right, but the body is `<html id="__next_error__">` with `<body><div hidden>`; no shell, `main` or H1 until client JavaScript runs. Browser-rendered content passes on Chromium, Firefox and WebKit.

## Evidence
`e2e/nut-15-qa-routes.spec.ts` describe "AC5-02 the not-found content is in the server HTML" carries `test.fail` for `/diary/not-a-date` (DEF-011).

## Suspected Area
`notFound()` called inside the dynamic segment after streaming starts.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | developer | | |
| Verified | qa-engineer | | |
