# Review Report — NUT-115 — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-115-field-text-16px` (PR #117) |
| Commit reviewed | 7e3fd16 |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change does what the 12 ACs ask. There is one token (`--fs-input`), one `@utility field-text`, and one edit to the shared shadcn `Input`, so `AuthTextField` and `PasswordField` inherit it unchanged. The landscape block is written once, after the width block, and leaves `--tap` alone. The box arithmetic holds in every context (see the edge-case table). The changed pins are now stricter than before. The two AC1-03 tests together still fail for any other token in a media query, and AC2-03 now also checks weight 400 and the exact size per width, and fails if it finds no field. The five Minor findings concern test reporting and test robustness, plus one UX width rule that no AC covers. None of them changes what users see at the widths and contexts the ACs name.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Targeted unit (1 worker) | `npx vitest run src/components/ui/input.test.tsx src/components/ui/field-components.test.ts tests/design/field-text-nut-115.test.ts tests/design/tokens-ac1.test.ts tests/acceptance/nut-14/ac1-tokens.test.ts --maxWorkers=1` at 7e3fd16 | 5 files, 46 tests passed |
| CI on 7e3fd16 | `gh pr checks 117` (run 49745081137) | quality, security, e2e chromium 1/2 and 2/2: pass |
| Compatibility with PR #100 | `git merge-tree --write-tree origin/pr-100 (ab95635) 7e3fd16` | Merges with no conflict. PR #100 only adds `disabled={locked}` to the password `Input`, and its new e2e specs assert no font size |
| AC-10 half A scan | `git diff origin/master...7e3fd16` for `aria-required` / "All fields are required" | Appears only in a comment (spec line 27); no R-1 file touched |
| Not run (constraints) | build, e2e, full lint, full unit suite | Taken from CI evidence. Firefox and WebKit runs of the new spec have not been run yet (QLT-07) |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 16 px at 360/390/767 | `globals.css:77` `--fs-input: 16px`; `input.tsx:15` `field-text` | spec `:135` (5 widths, media guard), `:154` (700–800 sweep); `field-text-nut-115.test.ts:36` | Met. Chromium is proven; Firefox and WebKit are pending (QLT-07) |
| AC-2 14 px at 768/1280; 767|768 only switch | `globals.css:216` (same px query as `--tap`) | spec `:135`, `:154` (`seen == [16,14]`), states `:167`, reveal `:206` | Met (Chromium) |
| AC-3 placeholder | inherits from the input (`font-size` on the element) | spec `:216` (injects a placeholder and guards with `:placeholder-shown`) | Met (Chromium `::placeholder`; Firefox and WebKit assert the input size, as the AC allows) |
| AC-4 Select / native select | pattern only (no component exists yet) | `field-components.test.ts` (dormant, self-tested) | Met by the unit-test route that Dev Context allows. Pattern caveat in QLT-04 |
| AC-5 labels 14, hints and errors 12 | nothing touched | spec `:240` at 4 widths, non-vacuous | Met. The "All fields are required." half is pending the combined run with NUT-107 (PO clarification) |
| AC-6 height 44/40, not clipped, no shift | `min-h-(--tap)` kept; `padding-block: var(--field-py)` = 8 px | spec `:135`, `:167`, `:268` (geometry before and after focus and typing; summed layout-shift entries = 0) | Met. The invalid height at 768 px and wider (41 px) existed before this change and is left out of the assertion on purpose (QA OQ-7) |
| AC-7 viewport meta, 200 %, 320 px | `layout.tsx:29` unchanged | spec `:321` (640 px as a stand-in for 1280 at 200 %, 320 px reflow, no sideways scroll), `:337` (meta, Chromium only, as tactic 2 allows) | Met |
| AC-8 real iPhone | n/a | PR body has the T5 script | Pending human check (D-039 (2)); not claimed |
| AC-9 one source, no per-screen override | `@utility field-text`; `input.tsx` | `input.test.tsx`; src scan `field-text-nut-115.test.ts:140-173` with self-tests | Met. Scan limits in QLT-06 |
| AC-10 half A | no R-1 file or value touched | scan (above); existing R-1 specs green in CI | Met. Half B is pending the combined run |
| AC-11 (A-PO-115) 16 px and 40/44 box at 844×390, 932×430, 667×375 touch | `globals.css:225-230` (`--fs-input:16px; --field-py:var(--s1)`) | spec `:440` (default, focused and invalid states with height), `:490` (499/500/501 boundary); order and "written once" tests | Met in Chromium. The Firefox report would show these as passed without evaluating them (QLT-01) |
| AC-12 (A-PO-115) 14 px on tablets and desktops | the same block cannot match (fine pointer, or taller than 500 px) | spec `:440` with 1024×768 touch, 768×1024, 1280×800, 1280×400 and 900×500 mouse | Met (Chromium) |
| Also: axe | — | spec `:350` light and dark at 360 and 1280 | Met (Chromium) |

### Edge cases checked
| Case | Working | Result |
|------|---------|--------|
| Landscape, 4 px padding, ≥ 768 px wide | 24 px line + 4 + 4 + 2 px border = 34 px (36 when invalid), within the 40 px `min-h-(--tap)` | No growth. Date of birth is included; the CI e2e asserts 40 px in the default, focused and invalid states |
| Landscape, < 768 px wide (667×375) | 34/36 px within 44 px; inputs centre a single text line vertically | 44 px box, asserted |
| Portrait phone, invalid | 24 + 8 + 8 + 4 = 44 px, exactly `--tap` | 44 px, asserted at 360 |
| 200 % zoom on desktop | the window becomes 640 css px, so the width rule gives 16 px; a fine pointer never matches the touch block, so padding stays 8 px | Box 44, no sideways scroll (spec `:321`). Covered by a stand-in for real zoom, which the AC accepts |
| 320 px reflow | `min-w-0` input next to the 44 px toggle | No page overflow (asserted). Text inside the field is not checked (QLT-05) |
| Keyboard resizing the layout viewport on a touch tablet | — | Cross-ref PRF-01 (not repeated here) |

## Findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-01 | Minor | `e2e/nut-115-field-text.spec.ts:452-457, 505-511` | AC-11 ("Playwright, per engine"); D-039 (2) all-engine evidence | When the engine reports a fine pointer, the test records an annotation and then calls `return`. Playwright reports that test as **passed**. In Firefox (`isMobile` cannot be emulated), the 844×390 and 932×430 cases and the 499/500/501 boundary test all show green without measuring anything. | The QA report and CI summary would count AC-11 as passed in Firefox (and possibly WebKit), although nothing was measured. A reader has to open the annotations to notice. This misstates the story-gate evidence. | Report it as skipped, keeping the reason: `test.skip(!coarse, "engine-limit: … not evidence here")` in the boundary test; in the situation loop, `test.skip(needsPointer, …)` in place of `return` (the `finally` still closes the context). Test that would catch it: the run summary for `--project=firefox` should list these as skipped, not passed. |
| QLT-02 | Minor | `e2e/nut-14-qa-tokens-theme.spec.ts:570-576` | D-038 ("change the pin on purpose; never loosen") | The fix in 7e3fd16 is correct: the Radix checkbox's hidden input (`value="on"`) is not a field. But it uses an **allow-list** of 8 types. Any other input that has a value (`time`, `datetime-local`, `month`, `week`, `range`, `color`) is now skipped by *both* checks, although the old pin checked it against the four-size scale. No such input is in the gallery today, so nothing is lost yet. | A later gallery control such as a `time` input at the wrong size would pass AC2-03 without being checked. | Use a deny-list of the types that carry no field text, so every other input stays a field: `const NOT_FIELD = ["checkbox","radio","hidden","submit","button","reset","image","file","range","color"]; const isField = element instanceof HTMLInputElement && !NOT_FIELD.includes(element.type) && element.value !== "";` (`range` and `color` have no text and skipping them matches the old intent). |
| QLT-03 | Minor | `tests/design/field-text-nut-115.test.ts:72` | Maintainability, test determinism | "The condition is spelled once" counts every `max-height` in the stylesheet, including the **property**. The first `max-height: 85vh` added for a Dialog, Sheet or toast in `globals.css` would fail this NUT-115 test for a reason unrelated to the media condition. (The `pointer:\s*coarse` count on line 71 does not have this problem.) | A false red in a later story, and a pull to "fix" it by loosening the test. | Count only media conditions: `expect(code.match(/@media[^{]*max-height/g)).toHaveLength(1);` |
| QLT-04 | Minor | `src/components/ui/field-components.test.ts:21` (also `:25-35`) | AC-4 / AC-9 pattern | The dormant pattern requires the literal class `field-text` on the `input-group-control` element. The stock shadcn `InputGroupInput` renders `<Input data-slot="input-group-control" …>`, so it already **inherits** `field-text` from `Input`. `InputGroupTextarea` uses the same slot, and `indexOf` only finds the first one. Once `input-group.tsx` is added, this test fails on a correct component, or pushes the developer to add a redundant class to it. | The first `InputGroup` story gets a false failure, and the "one place" rule (AC-9) is weakened by duplicating the class. | Treat a control whose element is `<Input` or `<Textarea` as following the pattern by composition (check the tag name before the slot), or drop the `input-group.tsx` row and document that it inherits. Add a self-test: `'<Input data-slot="input-group-control" className={cn("flex-1", className)} />'` should be `true`. |
| QLT-05 | Minor | `src/components/ui/input.tsx:15`; spec `:321-335` | UX 4.6 "Width impact" (story UX references: "long values and placeholders end with an ellipsis…; dd/mm/yyyy fits at 320 px") | Growing the text from 14 to 16 px is about 14 % wider. UX 4.6 asks for an ellipsis on long values and placeholders, but `Input` has no `text-overflow: ellipsis`, so a long value is cut with no sign. The 320 px test checks page overflow and vertical clipping, but not whether the text in a field is cut horizontally (for example the date segments). This is not one of AC-1 to AC-12, and it also applied at 14 px, but this story is what makes it more likely. | At 320–360 px, a long email or placeholder shows a hard cut instead of an ellipsis. Not a defect against any AC. | Add `text-ellipsis` to the `Input` class list, and add a unit assertion that `text-foreground` survives `cn`. At 320 px add `expect(await field.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true)` for Date of birth. Or raise a follow-up with the ux-expert if this should wait for a story. |
| QLT-06 | Info | `tests/design/field-text-nut-115.test.ts:98-99, 104-127` | AC-9 scan | The scan does not catch `text-[length:var(--x)]`, `text-[var(--x)]` or a class string held in a variable or `cva`; it reads the opening tag only. That is a sensible limit for a grep-style check. | Low. reviewer-standards checks AC-9 by eye as well. | Optionally extend the regex with `\[(?:length:|var\()`. |
| QLT-07 | Info | spec as a whole | AC-1, AC-2, AC-3, AC-6, AC-11, AC-12; D-039 (2) | All evidence so far is Chromium-only (CI). The Firefox and WebKit runs (`E2E_ALL_BROWSERS=true`) have not been run, and the story gate needs evidence from all engines. AC-8 is pending human check; the AC-5 line and AC-10 half B are pending the combined NUT-107 run. | A gate precondition, not a code issue. | QA runs all engines and reports any engine-limit cases as skipped (QLT-01). |
| QLT-08 | Info | `src/app/globals.css:218-230` | A-PO-115 (AC-11, AC-12, landscape half of AC-8) | The assumption is built exactly as UX 4.6.1 and the PO height decision describe: one condition, the same token, no new size, padding reduced (8 → 4 px, a step on the spacing scale) and never added, `--tap` untouched, and the order pinned. If Santhosh declines it, the rollback is small: delete the `@media (pointer: coarse) and (max-height: 500px)` block, the matching entry in AC1-03 and `tokens-ac1`, the touch tests in `field-text-nut-115.test.ts`, and the AC-11 cases in the spec. The default `--field-py` keeps today's 8 px, so nothing else moves. Still unverified: "iPadOS Safari does not zoom" (AC-12 relies on it; the optional step 9 of the T5 script). | None to code. A product risk until CR. | Keep A-PO-115 on the Sprint 2 review agenda. Record step 9 if an iPad is available. |
| QLT-09 | Info (good practice) | `tests/acceptance/nut-14/ac1-tokens.test.ts:135-150`; `e2e/nut-14-qa-tokens-theme.spec.ts:552-600`; `tests/design/token-oracle.ts:72`; `tokens-ac1.test.ts:25-36` | D-038 pins | **None of the pins is weakened.** AC1-03 (first test) adds the touch path to the allowed paths for every token, but the second AC1-03 test pins the exact, ordered contents of **both** media blocks (`--tap:40px;--fs-input:14px;` and `--fs-input:16px;--field-py:var(--s1);`), so any other token in a media query still fails. That is the same strength as before, with an extra block. `tokens-ac1` lets `--fs-input` alone into the two media paths, and every other oracle token still fails there. AC2-03 is stricter than before: field weight must be exactly 400 (it was any of 400/600/700); the field size must be 16 px at 360 and 14 px at 1280, so a 14 px field on the phone fails; `fields > 0` guards against a vacuous pass; and non-field elements are still held to 12/14/18/24. `password-field.tsx` and `auth-text-field.tsx` are untouched, and the stock shadcn `Input` is reused (`cn` keeps `text-foreground` because the utility is not named `text-*`). | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`e2e/nut-115-field-text.spec.ts:452-457`)
```ts
if (!(await pointerIsAsExpected(page, situation))) {
  const needsPointer = situation.width >= BREAKPOINT && situation.expected === PHONE;
  if (needsPointer) return;
}
```
**Suggested**
```ts
if (!(await pointerIsAsExpected(page, situation))) {
  const needsPointer = situation.width >= BREAKPOINT && situation.expected === PHONE;
  test.skip(needsPointer, `engine-limit: ${situation.name} needs a coarse pointer`);
}
```
and in the boundary test: `test.skip(!coarse, "engine-limit: the height boundary needs a coarse pointer");`.

### QLT-02
**Current**
```ts
["text", "email", "password", "search", "tel", "url", "number", "date"].includes(element.type)
```
**Suggested**
```ts
!["checkbox", "radio", "hidden", "submit", "button", "reset", "image", "file", "range", "color"].includes(element.type)
```

### QLT-03
**Current** `expect(code.match(/max-height/g)).toHaveLength(1);`
**Suggested** `expect(code.match(/@media[^{]*max-height/g)).toHaveLength(1);`
</details>

## Issues for other roles
- **ux-expert:** QLT-05 (should the 4.6 ellipsis rule be done in this story or as a follow-up?) and `--field-py` in section 7 (already raised as STD-04).
- **qa-engineer:** QLT-01 and QLT-07. Report the Firefox and WebKit AC-11 cases as engine-limit or skipped, never as PASS.
- Cross-references, not repeated here: STD-04 (`--field-py` docs and oracle), STD-05 (`field-text` also sets padding), PRF-01 (on-screen keyboard resizing the layout viewport).
