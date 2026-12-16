# DEF-036: nut-14 AC2-03 pin, as changed by NUT-115, no longer looks at inputs of a type outside an allow-list

| Field | Value |
|-------|-------|
| Story / AC | NUT-115 / C62 (pins change on purpose, never loosened); same finding as reviewer-quality QLT-02 |
| Severity | Sev-4 Minor (narrowing of a guard; no input of such a type exists today) |
| Priority | P3 |
| Type | Test |
| Status | Closed (fixed in 453ed91, verified statically 2026-12-16; the Firefox/WebKit run confirms) |
| Found by / date | qa-engineer, 2026-12-16 |
| Build / commit | `7e3fd16` (PR #117), `e2e/nut-14-qa-tokens-theme.spec.ts` lines 548-600 |
| Environment | static review; the deliberate part of the change (field size by width) is sound |
| Links | Jira Bug NUT-213 (relates to NUT-115); GitHub issue #122 |

## Steps to Reproduce
1. Before the change the pin read every `input` with a value and failed for any size outside 12, 14, 18 and 24 px.
2. After the change `isField` is true only for `text`, `email`, `password`, `search`, `tel`, `url`, `number` and `date`. Any other type with a value (`time`, `datetime-local`, `month`, `week`) has no own text node, so `if (!own && !isField) continue;` skips it: it is no longer checked at all, at any size.

## Expected Result
The exception is the typed-text controls at the field size of their width; every other element, and any input type not known to be a checkbox, radio, button or file picker, is still held to the old rule (a deny-list of non-text types, as QA's `e2e/nut-115-qa-field-text.spec.ts` uses).

## Actual Result
A future `type="time"` input at 13 px or 20 px in the gallery passes this pin.

## Evidence
Code reading. QA's replacement guard for the same risk, registry-driven with a deny-list: `e2e/nut-115-qa-field-text.spec.ts` ("registry: <route>").

## Suspected Area
`isField` in the AC2-03 test: invert it to `element instanceof HTMLInputElement && !["checkbox","radio","hidden","button","submit","reset","image","range","color","file"].includes(element.type) && element.value !== ""`.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-16 | 453ed91: exclusion list of ten non-text input types in e2e/nut-14-qa-tokens-theme.spec.ts AC2-03 |
| Regression test added | developer | 2026-12-16 | same test (the pin itself) |
| Verified | qa-engineer | 2026-12-16 | static re-read of 453ed91; QA registry spec uses the same exclusions |
