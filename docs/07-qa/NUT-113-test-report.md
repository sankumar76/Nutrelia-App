# Test Report: NUT-113 / DEF-026 WebKit date-of-birth focus ring and keyboard recorder

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `7f729c7` on `fix/NUT-113-webkit-date-focus-ring` (PR #92, GitHub issue #91); base `b4a02aa` (diff vs base: 4 files, +57 -6) |
| Environment | Windows 11 development machine; Node 24; developer worktree `wt-fix-m4`, read only. No e2e, Docker or build run by me (memory WARN, D-036 item 4). Synthetic data only |
| Date | 2026-12-15 |
| **Recommendation** | **ACCEPT the fix.** DEF-026 is "Fixed, verification pending master push run" (F6). The seven WebKit tests are proven only by that run |

## Summary

The change is the plan master ruled in D-036 and nothing more. `src/app/globals.css` gets one rule, `input[type="date"]:focus-within`, with the base ring values, inside the same `@layer base` block as `:focus-visible` (that rule is untouched). The recorder in `e2e/support/keyboard.ts` now records a focused control that `focusin` missed, from `document.activeElement`, after each press. The `keyboard.spec.ts:165` fixture gets the same date rule. AC7-01b pins the new rule to the base rule. I found nothing that weakens a check, and no defect in the fix.

## Verification matrix (ACs = DEF-026 expected results)

| ID | Expected result (DEF-026) | How checked | Result | Evidence |
|----|---------------------------|-------------|--------|----------|
| AC-A | Date of birth shows the global 3 px `--brand-ink` ring, offset 2 px, on keyboard focus in WebKit (product part) | Source read of the diff; `AC7-01b` run by me | **Pass (static). Browser proof waits for F6** | `globals.css` +7 lines in the base layer block after `:focus-visible`: `outline: 3px solid var(--brand-ink); outline-offset: 2px`. `npx vitest run tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts`: 1 file, 23 passed, 0 failed (4.07 s), includes AC7-01 (base rule unchanged) and AC7-01b (date rule equals base rule, no box-shadow) |
| AC-B | The recorder sees the date field as one stop, however many presses it takes (test part; `keyboard.spec.ts:26` x2, `:165`) | Source read of `e2e/support/keyboard.ts` | **Pass (static). Browser proof waits for F6** | `record()` sets `current`; `focusin` records; `focusout` clears `current`; `reconcile()` records only when `activeElement` is an element, is not `body` and is not `current`, so a press where `focusin` fired adds nothing. `recordedStops` calls `reconcile()` before reading. `pressTab` budget, `MAX_PRESSES_ON_MULTI_PART_STOP` and `expectKeyboardStructure` are unchanged |
| AC-C | My `nut-16-qa-keyboard.spec.ts:106` (`/register`, 360/1440 px, light/dark) no longer sees "Date of birth: none 3" | Read of my walker | **Pass (static). Browser proof waits for F6** | My walker reads `getComputedStyle(document.activeElement)` after each press, so it needs no recorder change. With the new rule, `outline-style: solid`, width 3, colour `--brand-ink` (opaque) on the focused input satisfy its ring check. The spec is untouched by the PR |
| AC-D | The ring assertion and the "can fail" negatives are not weakened (DEF-026 suspected-area note; D-036 F2) | Diff read | **Pass** | No assertion, timeout, budget, waiver, `test.fail` or `skip` is added or widened. Only the negative fixture gains the date rule (F3), so it stays a valid negative: "a control that swallows a Tab" still throws (no `focusin`, `active === current`, no record); "a stop with no ring" still records `ring: false` |
| AC-E | No other behaviour changes | Neighbour tests | **Pass** | `npx vitest run tests/acceptance/nut-14 tests/acceptance/nut-16 tests/e2e-harness`: 13 files, 226 passed, 0 failed (72.2 s) |

## Checks against D-036 F1 to F7 (QA's view)

| Rule | QA reading |
|------|------------|
| F1 same values, same layer, base rule byte-identical, AC7-01b pins equality | Met (diff and AC7-01 / AC7-01b pass) |
| F2 reconcile only when `focusin` did not fire; negatives still fail; nothing widened | Met by reading. Developer reports 24 negatives passed (8 per engine) in the Linux Playwright 1.65.2 image; not re-run by me |
| F3 fixture has the rule and the negative fails when it is removed | Fixture rule present (`#123456`, same as `FIXTURE_FOCUS_STYLE`). The developer's removal control (WebKit `:165` fails) is taken as given |
| F4 ux-expert confirms ring on pointer focus | NUT-112 comment 15081, as stated in the brief; not re-read by me |
| F5 PR CI green on the final head | `gh pr view 92` at `7f729c7`: `quality` SUCCESS, `security` SUCCESS, `e2e (chromium)` not finished when I looked |
| F6 master push run green on 3 engines | **Open; this is the proof for DEF-026** |
| F7 no further blind fix | If F6 is red on WebKit again, a Linux-WebKit reproduction comes first |

## Observations (no defect filed)

- **O-1 (residual risk, test part).** The fix relies on WebKit not firing `focusout` while focus moves between the date segments. If it did, `current` would be cleared mid-crossing and `reconcile` would record a second "Date of birth" stop. The developer's 3-press `keyboard.spec.ts:165` fixture passed in the Linux image, which covers that path, but the real Register page was not run (needs the built app). The register rows `keyboard.spec.ts:26` and `nut-16-qa-keyboard.spec.ts:106` are therefore proven only at F6.
- **O-2 (behaviour note, not a defect).** `:focus-within` matches on pointer focus too, so a click in Date of birth now shows the ring in every engine. That is what text inputs already do and F4 is confirmed. The older checks I read (`nut-14-qa-focus-motion`, `nut-14-design-tokens`) make no assertion about a date field without a ring.
- Not run by me: lint, `tsc --noEmit`, full regression, any Playwright run. The developer reports lint 0, tsc 0 and 366 unit tests passed; PR CI shows `quality` green.

## Automated test results (mine, this session)

| Suite | Command (in `wt-fix-m4`) | Total | Passed | Failed | Duration |
|-------|--------------------------|-------|--------|--------|----------|
| Changed unit test | `npx vitest run tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts` | 23 | 23 | 0 | 4.07 s |
| Neighbours | `npx vitest run tests/acceptance/nut-14 tests/acceptance/nut-16 tests/e2e-harness` | 226 | 226 | 0 | 72.2 s |

## Defects

| ID | Title | Severity | Status | Linked |
|----|-------|----------|--------|--------|
| DEF-026 | master push run red on WebKit: no focus ring on native date field and recorder misses its stop | Sev-2 while `master` is red; Sev-3 for the product part (D-036) | **Fixed, verification pending master push run** (Jira NUT-113, GitHub #91, PR #92) | NUT-16 AC-4, NUT-19, UX section 8 |

No new defects.

## What waits for F6 (master push run after the merge)

- `e2e (webkit)`: the seven tests of DEF-026 pass: `keyboard.spec.ts:26` (360 and 1440 px), `keyboard.spec.ts:165`, `nut-16-qa-keyboard.spec.ts:106` (360/1440 px, light/dark).
- `e2e (chromium)`, `e2e (firefox)`, `quality` and `security` stay green.
- Then: mark DEF-025 and DEF-026 Verified, re-base the Sprint 1 regression on the merge commit.
- Human check before G8 (D-036): on a Safari device, Tab to Date of birth on `/register` and confirm the ring.
