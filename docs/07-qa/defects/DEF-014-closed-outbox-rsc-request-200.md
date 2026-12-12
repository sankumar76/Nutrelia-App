# DEF-014: closed /dev/outbox answers an RSC request with 200, an unknown URL with 404

| Field | Value |
|-------|-------|
| Story / AC | NUT-13 (STORY-01.03) / AC-5 ("same response as an unknown URL") |
| Severity | Sev-3 Moderate (status only, no data) |
| Priority | P3 |
| Type | Product (framework behaviour; same family as #49 and NUT-15 DEF-011 / #52) |
| Jira / GitHub | [NUT-87](https://sankumar76.atlassian.net/browse/NUT-87) / [#56](https://github.com/sankumar76/Nutrelia-App/issues/56) |
| Status | Open |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | PR #48 at `a1ae841` |
| Environment | `next start` on a production build, `EMAIL_TRANSPORT=resend`, `APP_ENV=local` and `ci` |

## Steps to Reproduce
1. Start the app with the gate closed.
2. `GET /dev/outbox` with header `RSC: 1`, then `GET /qa-no-such-page` with `RSC: 1`.

## Expected / Actual
Expected both 404. Actual 200 (4,270 bytes) for `/dev/outbox`, 404 (3,752 bytes) for the unknown URL. A browser navigation is correct: 404 on the first response, same content type, same visible title, `h1` and text after hydration.

## Evidence
`e2e/nut-13-qa-gate.spec.ts` "AC5-02 the RSC form answers with the same status as an unknown URL (DEF-014)" (`test.fail()`; D4 and D5). The same run asserts that the RSC body holds no row, address or outbox text, so nothing is exposed except that the route exists.

## Suspected Area
`src/app/dev/outbox/page.tsx` calls `notFound()` inside the page after an awaited `connection()`; the same pattern gives the client error shell of #49. Deciding the gate before the response streams, or answering the closed gate through the unknown-URL path, should fix both.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | developer | | |
| Regression test added | developer | | remove `test.fail()` |
| Verified | qa-engineer | | |
