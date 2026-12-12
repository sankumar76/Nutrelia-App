# DEF-009: /diary/<malformed percent-encoding> answers 500 instead of 404

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / AC5-06, SEC-05 |
| Severity | Sev-3 Moderate |
| Priority | P2 |
| Type | Product (introduced by NUT-15; master has no `/diary`) |
| Status | Open (Jira NUT-82, GitHub #50) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | `9ea6128` (developer code head `16cb9f3`) |
| Environment | local production build, `next start --port 3100`, Chromium/Node request |

## Steps to Reproduce
1. `curl -i http://localhost:3100/diary/%`
2. Repeat with `/diary/%zz`, `/diary/%E0%A4%A`, `/diary/%41%`, `/diary/2026-11-18%`.
3. Compare with `/%`, `/qa-missing%`, `/api/health%`, `/dev/components%` (all 404).

## Expected Result
404 with the not-found page, as for every other unknown path (AC5-06: hostile paths never 5xx).

## Actual Result
`500 Internal Server Error`, plain text, no stack trace or path leaked. Only the `/diary/[date]` segment is affected.

## Evidence
`e2e/nut-15-qa-routes.spec.ts` AC5-06 cases "lone percent" and "bad utf-8" carry `test.fail(..., "DEF-009 ...")`. Remove the marker when fixed; Playwright then flags the stale marker.

## Suspected Area
Dynamic segment decoding in `src/app/**/diary/[date]` (decodeURIComponent throws before the date validation).

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | developer | | |
| Regression test added | developer | | |
| Verified | qa-engineer | | |
