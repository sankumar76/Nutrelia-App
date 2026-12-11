# DEF-008: QA spec AC3-12 counts inputs before hydration and fails under load

| Field | Value |
|-------|-------|
| Story / AC | NUT-14 (STORY-01.04) / AC-3 (gallery form: labelled fields) |
| Severity | Sev-4 Minor (test defect; the product is correct) |
| Priority | P3 |
| Type | Test (QA-owned spec) |
| Jira / GitHub | [NUT-81](https://sankumar76.atlassian.net/browse/NUT-81) (Bug, relates to NUT-14) / [#43](https://github.com/sankumar76/Nutrelia-App/issues/43) |
| Status | Fixed and verified (QA round 3, 2026-12-11) |
| Found by / date | qa-engineer, 2026-12-11 |
| Build / commit | `c65aa58` |
| Environment | Windows 11, Node 24.19.0, `E2E_ALL_BROWSERS=true npx playwright test --workers=3`, Chromium project |

## Steps to Reproduce
Run the full cross-browser suite with 3 workers. `e2e/nut-14-qa-components.spec.ts` "AC3-12 the form has autocomplete attributes and no placeholder-only labels" failed once in Chromium (first attempt, retries 0); it passed in Firefox and WebKit in the same run and 40 of 40 times in isolation.

## Expected / Actual
Expected `unlabelled` to equal `[]`. Actual `["", "", ""]`.

## Cause
`curl` of `/dev/components` shows three `<input type="checkbox" aria-hidden="true" tabindex="-1" ...>` (Radix Checkbox "bubble" inputs, no id) in the server HTML, after the visible inputs. React removes them at hydration because the checkboxes are not in a `<form>`. The case read `main input` right after `page.goto`, so a slow hydration (machine under load) exposed them. They are not user-facing (`aria-hidden`, `tabindex=-1`), so the product is correct.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | qa-engineer | 2026-12-11 | `await waitForHydration(page)` before the count in `e2e/nut-14-qa-components.spec.ts`; the assertion is unchanged |
| Verified | qa-engineer | 2026-12-11 | 40 of 40 pass in Chromium at 4 workers; passes in the Firefox and WebKit projects of the full run. The race did not reproduce in isolation with the old version either (40 of 40), so the proof is the HTML evidence above, not a red-to-green repeat |
