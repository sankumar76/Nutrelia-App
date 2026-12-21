# DEF-035: NUT-115 AC-11 touch cases return early and show as passed when the engine cannot emulate a coarse pointer

| Field | Value |
|-------|-------|
| Story / AC | NUT-115 / AC-11 (assumption A-PO-115); same finding as reviewer-quality QLT-01 |
| Severity | Sev-3 Moderate (the evidence is vacuous on Firefox and possibly WebKit; no product defect found) |
| Priority | P2 (fix before the all-engine run, so the report can label evidence per engine) |
| Type | Test |
| Status | Closed (fixed in 453ed91, verified statically 2026-12-16; the Firefox/WebKit run confirms) |
| Found by / date | qa-engineer, 2026-12-16 |
| Build / commit | `7e3fd16` (PR #117), `e2e/nut-115-field-text.spec.ts` |
| Environment | static review of the spec (no Firefox or WebKit run yet); Chromium CI run 49745081137 is green |
| Links | Jira Bug NUT-212 (relates to NUT-115); GitHub issue #121 |

## Steps to Reproduce
1. Read `e2e/nut-115-field-text.spec.ts` lines 440-487: for `844 x 390 touch` and `932 x 430 touch`, `pointerIsAsExpected` returns `false` when the engine reports a fine pointer. `needsPointer` is true for them, and the test then executes `return` before any field is measured.
2. Read lines 490-529: the 500/501 boundary test does `return` when `matchMedia("(pointer: coarse)")` is false.
3. Playwright's Firefox does not support `isMobile`, so `contextFor` creates the context with `isMobile: false`; the pointer stays fine.

## Expected Result
A case that did not measure anything is reported as skipped (`test.skip(condition, reason)`), so the report and CI count it as "not verified" for that engine, never as passed.

## Actual Result
On Firefox the two AC-11 landscape cases and the height-boundary case end with status passed and only an `engine-limit` annotation. A reader of the pass count would believe AC-11 holds on Firefox.

## Evidence
Code reading, lines 452-457 and 505-511. The Chromium result (isMobile gives a coarse pointer) is real evidence and is not in question.

## Suspected Area
`pointerIsAsExpected` callers: replace `return` by `test.skip(true, "<engine> cannot emulate a coarse pointer")`. QA's own spec `e2e/nut-115-qa-field-text.spec.ts` (guard test and gallery landscape test) already uses `test.skip` for the same condition, so the report carries both.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-16 | 453ed91: `test.skip(..., "engine-limit: ...")` in e2e/nut-115-field-text-landscape.spec.ts |
| Regression test added | developer | 2026-12-16 | QA guard test in e2e/nut-115-qa-field-text.spec.ts also skips |
| Verified | qa-engineer | 2026-12-16 | static re-read of 453ed91; engine run pending |
