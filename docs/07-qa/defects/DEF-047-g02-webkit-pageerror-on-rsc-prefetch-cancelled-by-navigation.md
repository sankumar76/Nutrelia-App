# DEF-047: AC10 / G-02 fails intermittently on WebKit: a Next.js prefetch cancelled by the test's next navigation is reported as a page error (test defect)

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 (STORY-01.05) / AC-10, G-02 (QA spec `e2e/nut-15-qa-no-sideways-scroll.spec.ts`) |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (race in an existing spec; no product defect shown) |
| Status | Closed (2027-01-01, M5 of the NUT-259 gate, D-088 / D-092) |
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
| Fixed | qa-engineer | 2027-01-01 | PR #175, squash `b38f126` on `master` (test only: G-02 waits for request quiet after each page load; the page-error assertion is unchanged) |
| Verified | qa-engineer | 2027-01-01 | `master` push run 53094901622 on `b38f126`, attempt 1: 11 of 11 jobs green; G-02 passed on the first attempt (chromium 1/2 10.8 s, firefox 2/4 12.8 s, webkit 2/3 11.5 s). Before the merge: WebKit G-02 20 of 20 repeats, and 9 of 9 injected errors failed the test ([NUT-259 test report](https://github.com/sankumar76/Nutrelia-App/blob/docs/NUT-259-reviews/docs/07-qa/NUT-259-test-report.md)) |

## Root cause and fix plan
Analysis by qa-engineer, 2026-12-27, for C128 / D-088. Nothing was run; the evidence is the saved trace, the QA
logs and the source at `a312897`.

### Root cause
- Next.js prefetches a route in two steps: a second `?_rsc=` fetch starts when the first one answers. On
  `/qa-missing-nut15` the trace shows the pair `_rsc=OXEf...` then `_rsc=242t...`, 17 to 57 ms apart.
- On the failing visit the first step was sent about 5 ms before the call to `goto("/")`. The page error names
  `_rsc=242t...` and arrives 29 ms after that call. The network trace has **no request** for that URL at that time
  and no `_failureText` anywhere. Inference: WebKit refused the second fetch because the navigation had started.
  This corrects "Evidence" above: the request that answered 200 just before the `goto` was the first step.
- It is not an uncaught JavaScript exception. WebKit logs a console error with source `javascript`
  ("Fetch API cannot load http://..."), and Playwright 1.65.2 reports that as `pageError`, splitting the text at
  the first colon: `name` = `Fetch API cannot load http`, `message` = `/localhost:<port>/diary?_rsc=...`.
- G-02 asserts that nothing happened, but leaves each page as soon as it is hydrated. `e2e/support/app-ready.ts`
  (lines 28 to 30, C35) says such a check must also call `waitForRequestQuiet`. G-02 does not.

### Fix (recommended): wait, do not filter
One file, `e2e/nut-15-qa-no-sideways-scroll.spec.ts` (line numbers at `a312897`; re-check after #165 merges):

| Line | Change |
|------|--------|
| before 8 | add `import { waitForRequestQuiet } from "./support/app-ready";` |
| before 154 | comment: DEF-047; leave a page only when it has stopped starting requests (two-step prefetch) |
| after 156 | add `await waitForRequestQuiet(page);` after `await open(page, width, 800, path);` |

- **No page-error filter is added**, so no real error can be hidden. Lines 139 to 172 (the DEF-018 Firefox
  tolerance, which cannot match a `[pageerror]` of this text) and line 173 are unchanged.
- The helper waits until no request has started for 500 ms (cap 5 s), about ten times the largest observed gap
  between the two steps. It also covers the last page, so errors raised after hydration are now observed.
- No `skip`, `fixme`, `test.fail`, retry or timeout change. Expected cost: at least 8 s per run (16 pages), inside
  the describe's existing `test.slow()` limit from #165. `open()` is not changed (other specs use it).

### Proof that nothing is hidden (negative cases)
Temporary edits of the spec, never committed: an `addInitScript` before the loop, run on all three engines.

| ID | Injected uncaught error | Required result |
|----|-------------------------|-----------------|
| M1 (D-088 mutant) | `new Error("DEF-047 mutant")` on each shell page | G-02 fails and names it |
| M2 | an `Error` whose text is the DEF-047 wording (`/localhost:<port>/diary?_rsc=x due to access control checks.`) | G-02 fails: the wording is not tolerated |
| M3 | `new Error("DEF-047 late")` 300 ms after `load` | G-02 fails: late errors are observed |

### Verification plan (3 engines)
One production build under the build lock, private migrated database, `APP_ENV=ci`, `--retries=0` throughout.

1. **WebKit (C128):** the command in "Steps to Reproduce" (`--workers=1 --repeat-each=20`): 0 failed. At the
   observed 25 % failure rate, 20 passes by chance has about a 0.3 % probability.
2. **Chromium and Firefox:** the same G-02 case, `--workers=1 --repeat-each=10` each: 0 failed.
3. **Whole spec file, all three engines:** `E2E_ALL_BROWSERS=true`, `--workers=2`, then `--workers=1`: 0 failed;
   test count unchanged.
4. **Mutants M1 to M3:** each fails on each engine; then restore and confirm `git diff` shows only the fix.
5. `npm run lint` and `npx tsc --noEmit` exit 0.
6. **CI:** PR jobs green; after the merge read G-02 by name in the `master` Firefox and WebKit jobs and record the
   run on #170.

### Fallback, only if step 1 still fails
1. Also wait until every started same-origin `?_rsc=` request has finished or failed. Still no filter.
2. Only if that also fails, the narrow filter D-088 allows. A pure function in
   `tests/acceptance/nut-15/cancelled-prefetch.ts` tolerates a page error only when **all** of these hold: engine is
   WebKit; `name` is exactly `Fetch API cannot load http`; `message` matches, anchored at both ends, a URL with the
   `baseURL` origin and an `_rsc` query parameter followed by ` due to access control checks.`; and it was raised
   between the test's own `goto` call and the main frame's `framenavigated`. A `requestfailed` record cannot be
   required, because none exists. The spec needs its own `pageerror` listener (`watchPage` drops `name`), removes
   one log line per tolerated error and records each as a test annotation. Vitest cases in
   `cancelled-prefetch.test.ts`: the two observed strings pass; rejected are another name (`Error`, `TypeError`),
   another host or port, no `_rsc` parameter, text before or after the wording, Chromium or Firefox, and an error
   outside a navigation. M1 to M3 still apply.

### Delivery and notes
- Branch `test/NUT-259-g02-prefetch-quiet` from `master` after #165 merges (`test/` prefix, D-051); squash title
  `test(e2e): wait for request quiet before leaving each G-02 page (DEF-047) [NUT-259]`; closes #170.
- Not in scope: the G-02 cases in `e2e/nut-15-qa-csp-render.spec.ts` also move to the next page without a quiet
  wait. No failure of this kind is recorded for them; candidate note for #174.
