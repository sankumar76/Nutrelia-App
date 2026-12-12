# DEF-018: G-02 console check fails on a Firefox "Loading failed for the <script>" warning

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / AC10, G-02 (zero console warnings) |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (stability); not shown to be a product defect |
| Status | Open (Jira NUT-91, GitHub #62) |
| Found by / date | qa-engineer, 2026-12-12, from the first `master` push run 48999081055 (M4) |
| Build / commit | `c979b6c` (squash of PR #46) |
| Environment | GitHub Actions, job `e2e`, Firefox, `npm run test:e2e` with `E2E_ALL_BROWSERS=true` |

## Steps to Reproduce
Run `e2e/nut-15-qa-no-sideways-scroll.spec.ts:125` on Firefox against a production build. It opens 4 widths x 4 pages (16 navigations) and expects no console line. It failed on the try and the retry of attempt 1 on CI, and passed on attempt 2. It did not fail in QA's local all-browser run on `b758187` (1407 tests) or in the re-run of this spec.

## Expected Result
Zero console errors or warnings.

## Actual Result
One warning, at `nut-15-qa-no-sideways-scroll.spec.ts:136`: `Loading failed for the <script> with source "http://localhost:3100/_next/static/chunks/3dhurzcqmzx6x.js"` for `/diary/2026-12-12`.

## Evidence and cause
- `responses.subresourceFailures()` (line 135) was empty: no sub-resource answered 400 or higher.
- The chunk is an ordinary first-load shared chunk (83 KB, in `route-bundle-stats.json`, same hash in a local build of the same source). `waitForAppReady` passed, so the app hydrated.
- Firefox logs this warning for a script request that was cancelled, for example when a navigation tears the page down while the request is in flight.
- Most likely cause: a request aborted by the test's own next `page.goto`. Not proven: the attempt 1 trace was not inspected. A real intermittent chunk-load failure is not ruled out.

## Suggested fix (not applied)
In `watchResponses` (`e2e/support/qa-shell.ts`), also record `requestfailed`. Ignore a "Loading failed for the <script>" line only when the same URL failed as aborted (`NS_BINDING_ABORTED` or `net::ERR_ABORTED`) during our own navigation. Never ignore it otherwise. Alternative: wait for in-flight script requests to finish before each `goto`. If the warning recurs on a `master` run, keep that run's trace and re-rate the defect.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | qa-engineer | | |
| Verified | qa-engineer | | |
