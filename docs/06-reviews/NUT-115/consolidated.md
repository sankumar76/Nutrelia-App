# NUT-115 (PR #117): consolidated review and QA findings, round 1

- **Head reviewed:** `7e3fd16`. QA's interim commit `a9f452e` is on top of it.
- **G5:** PASS (Jira 15383). CI run 49745081137 is green on Chromium.

## Verdicts

| Reviewer | Verdict | Blocker | Critical | Major | Minor | Info | Report |
|---|---|---|---|---|---|---|---|
| Standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 4 | 3 | `standards.md` (f80c96f) |
| Quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 5 | 4 | `quality.md` (f1aa0d2) |
| Performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 3 | `performance.md` (6457401) |
| Security | APPROVE | 0 | 0 | 0 | 0 | 4 | `security.md` (60e4c09) |

**QA (interim, no verdict yet).**

- **Passing:** every check that does not need the build lock. This includes 278 targeted tests and 24 new QA tests, and the 11 broken copies of the stylesheet were all caught.
- **Defects:** DEF-035 (Sev-3, NUT-212/#121) and DEF-036 (Sev-4, NUT-213/#122). Both are test defects, not product defects.
- **Not yet run:** Firefox and WebKit, axe and reflow on all 3 engines (NUT-147), and the full regression. These need build-lock-3.

## Fix list for the developer (one pass)

| # | Finding(s) | File | Required change |
|---|---|---|---|
| 1 | **DEF-035 = QLT-01** | `e2e/nut-115-field-text.spec.ts:452-457, 505-511` | Replace the early `return` with `test.skip(<no coarse pointer>, reason)`. An engine that cannot emulate a touch pointer must report "skipped", never "passed". |
| 2 | **DEF-036 = QLT-02** | `e2e/nut-14-qa-tokens-theme.spec.ts:570-576` | Use an exclusion list instead of the allow-list: exclude checkbox, radio, hidden, range, color, file, button, submit, reset and image. Other typed inputs such as `time` and `month` stay pinned (D-038: never loosen a pin). |
| 3 | QLT-03 | `tests/design/field-text-nut-115.test.ts:72` | Count only the `@media` condition, not every `max-height` property. Otherwise the test fails falsely when a later story uses `max-height`. |
| 4 | QLT-04 | `src/components/ui/field-components.test.ts:21, 25-35` | Let the dormant InputGroup pattern accept an `InputGroupInput` that gets `field-text` from `Input`. |
| 5 | STD-01 | `e2e/nut-115-field-text.spec.ts` (529 lines) | Split the file under 400 lines. If you keep it whole, add an inline justification per §1. |
| 6 | STD-02 | the same spec, lines 209, 210, 305 and 372 | Take the strings "Password", "Show password" and the gallery labels from `messages`, as the rest of the file already does. |
| 7 | STD-03 | the same spec, line 311 | Validate `__shifts`, for example with an `Array.isArray` plus number guard, instead of the `as number[]` cast. |
| 8 | STD-04 (developer part) | `tests/design/token-oracle.ts:72`, `tests/acceptance/nut-14/ux-tokens.ts:28` | Add `--field-py` to the token oracle and to `ux-tokens.ts`. |
| 9 | PRF-01 | PR #117 body, T5 manual steps | Add a landscape check with the soft keyboard open to the manual AC-8 steps. If the text size changes, report it; a width bound comes later and is not part of this pass. |

## Routed elsewhere (no developer change in this pass)

- **ux-expert:**
  - STD-04, UX part: UX 4.6 and 4.6.1 still name `text-base md:text-sm` and "the 24 px line fits a 40 px box". Update both and add `--field-py` to §7.
  - QLT-05: the UX "long values end with an ellipsis" rule is outside the ACs. Decide whether it becomes a follow-up story.
- **master:**
  - PRF-03: RISK-014's billed-minutes figure is stale. GitHub reports the repository as public, while the register assumes it is private. Someone needs to check the billing page and update RISK-014.
- **Santhosh:** AC-8 (iPhone check, now including the PRF-01 keyboard step) and A-PO-115 (C80).
- **Accepted as Info:** STD-05, STD-06, STD-07, PRF-02, PRF-04, QLT-06 to QLT-09 and SEC-01 to SEC-04. No action needed.

## Next

1. The developer makes the fix pass (items 1 to 9), then G5 on the new head.
2. QA runs Firefox and WebKit, axe and reflow, and the full regression. This needs build-lock-3 cleared and enough memory. QA then gives its verdict.
3. Re-review: quality and standards check items 1 to 8. Performance and security approved, so they are not re-run.
4. Story gate: master decides, because there are Sev-3/4 defects and items routed elsewhere.
