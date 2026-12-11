# DEF-007: developer spec `e2e/nut-14-design-tokens.spec.ts` fails on Firefox and WebKit (CSP wording and count, WebKit box-shadow)

| Field | Value |
|-------|-------|
| Story / AC | NUT-14 (STORY-01.04) / AC-9 (gallery form), AC-7 (toast rings), NFR-07 (latest two of Chrome, Edge, Safari, Firefox) |
| Severity | Sev-3 Moderate (the product is not affected; the next push to `master` runs all three browsers and would turn CI red) |
| Priority | P2 |
| Type | Test (developer-owned spec) |
| Jira / GitHub | NUT-80 / #40 |
| Status | Fixed and verified (QA round 3, 2026-12-11, head `c65aa58`) |
| Found by / date | qa-engineer, 2026-12-10 |
| Build / commit | `daa2548` on `feat/NUT-14-design-tokens-components` |
| Environment | Playwright Firefox 1572 and WebKit 2388, Windows 11, `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-14 --project=firefox --project=webkit` (no concurrent load) |

## Steps to Reproduce
Run the command above. Three failures, all in `e2e/nut-14-design-tokens.spec.ts`:
1. Firefox, "AC-9: the form shows one invalid field ... no CSP error" (line 215): expects 3 `style-src-attr` violations on `INPUT`, Firefox reports 2.
2. WebKit, the same case (line 219): WebKit logs the three allowed Radix violations as console errors "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' ...", which the case treats as unexpected. QA's own `KNOWN_STYLE_ATTR_LINE` in `nut-14-qa-tokens-theme.spec.ts` already allows the three engine wordings.
3. WebKit, dark only, "AC-7 QLT-01: the toast, Undo and the close button show a 3 px ring ..." (line 553): the close button's computed `box-shadow` is `""` where the case expects `"none"` (it passed in light and in Firefox; looks like an engine or mid-transition value).

## Expected Result
Developer e2e specs pass in every browser the CI matrix runs on `push` to `master`, or are restricted to Chromium on purpose.

## Actual Result
Three red cases on Firefox/WebKit. The same product behaviour passes QA's cross-browser equivalents (AC4-04, AC4-06, TO-07 to TO-09).

## Suspected Area
`e2e/nut-14-design-tokens.spec.ts` lines 193 to 225 and 553: accept the three engine wordings, count Radix violations as "at most 3" per engine (or assert on `securitypolicyviolation` events from the page, as QA does), and normalise `""`/`"none"` for the shadow.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-11 | `1b1cfc7`: the spec passes on Firefox and WebKit (CSP wording and count, `box-shadow` normalised), toast tests moved to `e2e/nut-14-toast.spec.ts`; `c65aa58` adds the `data-styled="true"` selector test |
| Verified | qa-engineer | 2026-12-11 | `E2E_ALL_BROWSERS=true npx playwright test --workers=3`: `nut-14-design-tokens.spec.ts` and `nut-14-toast.spec.ts` have 0 failures in Chromium, Firefox and WebKit (90 passed lines in the three projects together) |