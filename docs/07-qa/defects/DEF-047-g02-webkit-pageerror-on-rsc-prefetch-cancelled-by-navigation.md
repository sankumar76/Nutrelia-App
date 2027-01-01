# DEF-047: AC10 / G-02 fails intermittently on WebKit: a Next.js prefetch cancelled by the test's next navigation is reported as a page error (test defect)

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 (STORY-01.05) / AC-10, G-02 (QA spec `e2e/nut-15-qa-no-sideways-scroll.spec.ts`) |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (race in an existing spec; no product defect shown) |
| Status | New |
| Found by / date | qa-engineer, 2026-12-27 (NUT-255 verification) |
| Build / commit | `7eafbf7` (PR #165). Reproduces at the same rate with the base spec of `01f4dcf` |
| Environment | Windows 11, `next build` and `next start`, `APP_ENV=ci`, private database, Playwright WebKit, `--workers=1`, `--retries=0` |
| Tracking | Jira [NUT-259](https://sankumar76.atlassian.net/browse/NUT-259), GitHub [#170](https://github.com/sankumar76/Nutrelia-App/issues/170) |

## Steps to Reproduce
1. `npm run build`, then start from a migrated private database.
2. `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit npx playwright test e2e/nut-15-qa-no-sideways-scroll.spec.ts -g "no console error" --workers=1 --retries=0 --repeat-each=20`.

## Expected Result
The test passes every time: no console error, warning or page error on any shell page at four widths.

## Actual Result
5 of 20 runs fail on the head spec and 5 of 20 on the base spec (`01f4dcf`), same build. The failing assertion is
`expect(notAbortedByUs).toEqual([])`, which receives
`[pageerror] /localhost:<port>/diary?_rsc=<key> due to access control checks.` (also seen for `/more?_rsc=`).
No failure is a timeout; the test takes about 7 s. It also failed once in a 1-worker run of the changed specs, and
passed 3 of 3 in a 2-worker WebKit repeat run.

## Evidence
Trace of the first failure: the `/diary?_rsc=` request is a router prefetch sent from `/qa-missing-nut15` about
0.1 s before the test's next `goto("/")`; the server answered 200. WebKit words a fetch cancelled by a navigation
as "due to access control checks", and it reaches the page as an uncaught error. Logs and the saved trace are in
`.claude/tmp/` of the main folder (git-ignored): `qa255-b3.log`, `qa255-g02.log`, `qa255-g02/trace.zip`.

## Suspected Area
The test calls `goto` while link prefetches are still in flight. The spec already tolerates the Firefox form of a
load cancelled by our own navigation (DEF-018, GitHub #64), but not the WebKit form. Possible fix (test only):
wait for the prefetches to finish before the next `goto`, or tolerate this one wording only when the named URL is a
same-origin `?_rsc=` request that the test's own navigation cancelled. Do not drop the page-error assertion.

## Fix & Verification
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer or qa-engineer (NUT-15 QA files) | | |
| Verified | qa-engineer | | |
