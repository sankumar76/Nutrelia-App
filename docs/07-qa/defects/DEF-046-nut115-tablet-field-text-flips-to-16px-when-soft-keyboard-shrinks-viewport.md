# DEF-046: Field text flips 14 to 16 px while typing when a tablet's soft keyboard shrinks the viewport to 500 px high or less

| Field | Value |
|-------|-------|
| Story / AC | NUT-115 (STORY-01.10) / AC-12 (tablets keep 14 px), AC-11 (touch, at most 500 px high gives 16 px); PRF-01, R-15, C69 step 8 |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Product (UX rule edge case); evidence is emulated |
| Status | Closed 2026-12-27: verified on emulated evidence, merged as hardening (D-082) in `9d2909d` (PR #164). Real-device checks C69 step 8 and C113 are still open. C2 on `01f4dcf` is "Pass, device class not confirmed" (D-083 (9)) and is not tablet evidence |
| Found by / date | qa-engineer, 2026-12-22 (exploratory charter EXP-6, C86) |
| Build / commit | `23556ab` (master) |
| Environment | Windows 11, Playwright Chromium, Firefox and WebKit, `next start` on a production build, `APP_ENV=ci`; touch context with the viewport resized by `setViewportSize` (no real keyboard) |
| Tracking | Jira [NUT-256](https://sankumar76.atlassian.net/browse/NUT-256) (relates to NUT-115), GitHub [#159](https://github.com/sankumar76/Nutrelia-App/issues/159) |

## Steps to Reproduce
1. Open a touch context (`hasTouch`, `isMobile` where the engine supports it) at 1280 x 800 on `/login` or `/register`. Field text is 14 px in a 40 px box.
2. Focus the first field.
3. Resize the viewport to 1280 x 450, then 1280 x 500 (what an Android on-screen keyboard does), then 1280 x 501. Type "abc" at each. Then restore 1280 x 800.

## Expected Result
Field text stays 14 px at every step (AC-12: tablets keep 14 px).

## Actual Result
| Viewport height | Text / box (all three engines, both pages) |
|-----------------|--------------------------------------------|
| 800 | 14 px / 40 px |
| 450 and 500 | **16 px** / 40 px, focus kept, field position unchanged (y = 166) |
| 501 | 14 px / 40 px |
| back to 800 | 14 px / 40 px |

Also tested: tablet portrait 800 x 1280 shrunk to 700 stays 14 px. Phone 390 x 844 shrunk to 400 stays 16 px / 44 px. Phone landscape 844 x 390 shrunk to 200 stays 16 px / 40 px.

## Evidence
Log lines `OBS|EXP-6|...` in `.claude/tmp/s2reg-exp.log` (main folder, git-ignored) from `.claude/tmp/s2reg-exp/exp.spec.ts`; table in `docs/07-qa/NUT-115-test-report.md`, Exploratory section.

## Suspected Area
The AC-11 rule is keyed on viewport height (at most 500 px) and a coarse pointer, so a shrunken tablet viewport matches it. UX 4.6.1 assumed tablets stay at 768 px high or more (risk R-15).

## Fix & Verification
Suggested (PRF-01, C69): bound the AC-11 rule by width as well; developer with ux-expert. A real Android tablet (C69 step 8, Santhosh) confirms or clears it: if it does not reproduce on a real device, close as not reproducible. It does not fail the iPhone part of AC-8 (D-048 (2)).

**D-082 (2026-12-23) replaces the "close as not reproducible" line above:** the fix merges as a bounded hardening whatever C2 shows. The defect closes when QA verifies the fix.

### Real-device check C2 (D-081), recorded 2026-12-24

Owner-reported by Santhosh, relayed by the coordinator; not seen first-hand (D-002a), nothing run.

| Item | Value |
|------|-------|
| Build | Vercel Preview `01f4dcf` (without the fix) |
| Device and browser | A borrowed Android phone or tablet, Chrome, held sideways |
| `/login` and `/register` | **PASS**: text size was fine after the keyboard closed |
| Not reported | Whether it was a phone or a tablet, the model, the Android version |

- **Limit of this evidence:** the report does not say whether the device was a tablet. On a phone held sideways, field text is 16 px by design (AC-11), so a phone says nothing about this tablet case. Read C2 as "Pass, device class not confirmed". D-082 ruling 4 gives the same outcome for "Pass" and "not done": close later on the emulated evidence, with no device repeat.
- **Effect:** DEF-046 stays open (D-082 ruling 3). No post-fix C2 is needed (D-082 ruling 2). C113 (iPhone sideways re-check after the fix) is still due.
- **D-083 (9), 2026-12-24:** recorded as **"Pass, device class not confirmed"**. C2 is **not** counted as tablet evidence anywhere. DEF-046 closes on the emulated evidence after QA verifies the NUT-256 fix, with no device repeat.

| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-27 (merge) | `9d2909d` (squash of PR #164) |
| Regression test added | developer | 2026-12-27 (merge) | `e2e/nut-115-field-text-landscape.spec.ts`, `tests/acceptance/nut-115/field-text-cascade.test.ts`; QA: `e2e/nut-256-qa-*.spec.ts` |
| Verified | qa-engineer | 2026-12-27 | Code `53e1713`, emulated evidence, ACCEPT (`docs/07-qa/NUT-256-test-report.md`); master push run 52161764299 green, 11 of 11 jobs |

**Hardening under D-082.** The fix is verified by emulated viewport resize in Chromium, Firefox and WebKit, not by a real keyboard. Still open, not claimed:

- **C69 step 8:** real Android tablet, keyboard open.
- **C113:** iPhone sideways re-check on the first Preview at or after `9d2909d`.

**Follow-up:** GitHub [#168](https://github.com/sankumar76/Nutrelia-App/issues/168) holds the non-blocking review Minors (C-01 to C-06) and I-01 from the NUT-256 reviews.
