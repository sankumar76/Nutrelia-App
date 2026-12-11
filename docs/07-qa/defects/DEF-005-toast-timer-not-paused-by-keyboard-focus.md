# DEF-005: a toast is dismissed after 5 s even while it or its Undo button has keyboard focus

| Field | Value |
|-------|-------|
| Story / AC | NUT-14 (STORY-01.04) / AC-3 (Sonner toast), AC-7; UX 0.7.2 section 7 "Toast focus ring" ("tabbable so the 5 s pause on focus works, A-07"), UX A-07, NFR-05 (WCAG 2.2 AA, 2.2.1 Timing Adjustable) |
| Severity | Sev-3 Moderate (a keyboard user who tabs into a toast loses it, and the Undo it offers, after 5 s; it works with the mouse) |
| Priority | P2 |
| Type | Product |
| Jira / GitHub | [NUT-77](https://sankumar76.atlassian.net/browse/NUT-77) (Bug, relates to NUT-14) / [#37](https://github.com/sankumar76/Nutrelia-App/issues/37) |
| Status | Open, deferred by master: D-022 / C29 (logged 2026-12-06) |
| Found by / date | qa-engineer, 2026-12-06 |
| Build / commit | `c50c7ec` on `feat/NUT-14-design-tokens-components` (production build, `APP_ENV=ci`) |
| Environment | Chromium (Playwright), Windows 11, Node 24.19.0, Sonner 2.0.8, Radix tooltip as shipped |

## Steps to Reproduce
1. Open `/dev/components`, focus "Show a toast" and press Enter.
2. Press Tab until the toast (or its close button, then Undo) has focus.
3. Wait 6.5 s without moving the mouse.

## Expected Result
The toast stays while it has focus and for the rest of its 5 s after focus leaves (UX A-07: "Undo toast pauses while hovered or focused").

## Actual Result
The toast disappears 5 s after it appeared whether or not it has focus; focus is sent back to "Show a toast". Hovering does pause it (checked in the same run).

## Evidence
`e2e/nut-14-qa-toast.spec.ts`, "AC3-14 DEF-005 keyboard focus on the toast pauses the 5 s timer (UX A-07)", marked `test.fail`: green while the defect exists, red the day it is fixed (then remove `test.fail`). Sonner 2.0.8 `index.mjs`: the timer effect pauses on `expanded || interacting || isDocumentHidden`; the list's `onFocus` handler only remembers the previously focused element and does not set either flag.

## Suspected Area
`src/components/ui/sonner.tsx` (the `Toaster` wrapper). Options: pause through the library's `expand`/hover state when focus is inside the toaster (a `focusin`/`focusout` listener on the `[data-sonner-toaster]` list that sets the hovered state), or give action toasts a `duration` that is longer or not timed out while focused. The Undo toast of the diary story (LOG) depends on this, so fixing it here is cheaper than there; if the team defers it, the LOG story must carry the AC.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | remove `test.fail` from the QA case |
| Verified | qa-engineer | | |
