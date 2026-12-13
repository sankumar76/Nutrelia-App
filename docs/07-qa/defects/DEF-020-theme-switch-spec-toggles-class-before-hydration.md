# DEF-020: NUT-14 QA spec AC1-08 / AC8-03 toggles the dark class before the page has hydrated (test defect, WebKit under load)

| Field | Value |
|-------|-------|
| Story / AC | STORY-01.03 (NUT-14) / AC1-08, AC8-03 (found while testing NUT-17) |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test |
| Status | Fixed (QA branch `qa/NUT-17-automation`, pending merge) |
| Tracking | Jira NUT-93, GitHub issue #66 |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | a0380cd on `feat/NUT-17-register` |
| Environment | `next start`, WebKit, 2 workers, loaded machine |

## Steps to Reproduce
1. `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-14-qa-tokens-theme.spec.ts --project=webkit --repeat-each=3 --workers=2`
2. Test `theme switch at runtime > AC1-08 / AC8-03 toggling the dark class ... without reload`.

## Expected Result
Adding the `dark` class re-resolves the body background to the dark token.

## Actual Result
In 3 of 4 runs the background stays `rgb(246, 248, 251)` (light) for the whole 5 s poll. The test opens the gallery and adds the class at once; the class is reset when the theme provider hydrates after it. The same family as DEF-008 and DEF-017 (a read or write before hydration).

## Evidence
`expect.poll(() => bodyBackground(page)).toBe(DARK_BG)`: Expected `rgb(11, 18, 32)`, Received `rgb(246, 248, 251)`, WebKit only, 1 of 1 in the first full run and 2 of 3 in the repeat run, before the fix.

## Suspected Area
`e2e/nut-14-qa-tokens-theme.spec.ts` lines 255 and 279: no wait for hydration.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | qa-engineer | 2026-12-12 | `waitForAppReady(page)` after `goto` in both runtime tests; no assertion changed |
| Verified | qa-engineer | 2026-12-12 | repeat run on WebKit (see the NUT-17 test report) |
