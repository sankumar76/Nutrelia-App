# DEF-010: focused skip link is 21 px high (padding lost to higher specificity)

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / AC7-02, AC7-09 (WCAG 2.5.8 target size, 24 px) |
| Severity | Sev-3 Moderate |
| Priority | P2 |
| Type | Product (introduced by NUT-15; master has no skip link) |
| Status | Verified (Jira NUT-83, GitHub #51) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | `9ea6128` |
| Environment | production build, Chromium and Firefox |

## Steps to Reproduce
1. Open `/diary/2026-11-18`, press Tab once. The skip link appears.
2. Read its computed padding and bounding box.

## Expected Result
At least 24 x 24 px with the intended `px-4 py-2` padding (`src/components/app-shell/skip-link.tsx`).

## Actual Result
`padding: 0px`, box about 138 x 21 px (Chromium and Firefox).

## Cause
Tailwind 4 emits `.focus\:not-sr-only:focus { padding: 0; ... }` (specificity 0,2,0), which beats `.px-4` (0,1,0). Verified in `.next/static/chunks/*.css`. Note: the Jira text says "emitted after"; specificity is the accurate cause.

## Suggested fix
Use `focus:px-4 focus:py-2` so the focus-state rules compete at equal specificity.

## Evidence
`e2e/nut-15-qa-keyboard-a11y.spec.ts` "the focused skip link is at least 24 px high and wide (AC7-09, WCAG 2.5.8)" carries `test.fail` (DEF-010); remove it when fixed.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | developer | 2026-12-12 | `5a160ec`: `focus:px-4 focus:py-2` in `skip-link.tsx`, plus a unit assertion in `skip-link.test.tsx` |
| Verified | qa-engineer | 2026-12-12 | Head `b758187`: "the focused skip link is at least 24 px high and wide (AC7-09, WCAG 2.5.8)" passes as a plain test (the `test.fail` marker was removed in `9c2e2fa`) on Chromium and Firefox (WebKit skips by design); axe zero serious/critical. PR CI run 48972778241 green |
