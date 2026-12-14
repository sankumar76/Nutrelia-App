# DEF-012: 400 unbroken characters in main widen the page (latent)

| Field | Value |
|-------|-------|
| Story / AC | NUT-15 / AC10-04 |
| Severity | Sev-4 Minor (latent: no user text exists in the shell yet) |
| Priority | P3 |
| Type | Product (introduced by NUT-15) |
| Status | Open, deferred under C37 (Jira NUT-85, GitHub #53); re-checked on `b758187`: still reproduces (the AC10-04 `test.fail` marker holds on Chromium, Firefox and WebKit) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | `9ea6128` |
| Environment | production build, Chromium 1440 px |

## Steps to Reproduce
Append a `<p>` of 400 unbroken characters to `main` and read `document.documentElement.scrollWidth`.

## Expected Result
No sideways scroll (AC10): the main column should contain or wrap the text.

## Actual Result
`html` scrollWidth 3305 against a 1440 window; the body is wider than the window. The 80-character name case in the menu passes.

## Evidence
`e2e/nut-15-qa-no-sideways-scroll.spec.ts` AC10-04 carries `test.fail` (DEF-012). Fix with `min-w-0` on the flex child and `overflow-wrap:anywhere` on user text before the first story that renders user text.

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | developer | | |
| Verified | qa-engineer | | |
