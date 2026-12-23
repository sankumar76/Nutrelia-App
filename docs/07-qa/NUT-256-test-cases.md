# Test Cases: NUT-256 (DEF-046) field text flips 14 to 16 px on a tablet when the soft keyboard shrinks the viewport

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-23, design only: no code written, nothing run) |
| Defect | DEF-046 (Jira NUT-256, GitHub #159, Sev-4, product, emulated evidence). Story and ACs: NUT-115 (STORY-01.10) AC-11 (touch, at most 500 px high gives 16 px), AC-12 (tablets and desktops keep 14 px), AC-3, AC-5, AC-6; PRF-01, R-15, C69 step 8, C86 (EXP-6) |
| Developer branch | `fix/NUT-256-field-text-tablet-keyboard` (base `01f4dcf`); developer with the ux-expert (UX 4.6.1) |
| Based on | `docs/07-qa/defects/DEF-046-*.md` (on `docs/NUT-1-status-sprint-02`), UX spec 4.1, 4.6, 4.6.1, section 7 tokens `--fs-input` and `--field-py`, `src/app/globals.css` (width block, then the touch block `@media (pointer: coarse) and (max-height: 500px)`), existing specs `e2e/nut-115-field-text-landscape.spec.ts`, `e2e/nut-115-qa-field-text.spec.ts`, helpers `e2e/support/field-text.ts` |
| Execution | Review wave, by QA, holding the team build/e2e lock, quiet machine |

## 0. Intended behaviour (what the cases assert)

From UX 4.6 and 4.6.1, corrected by DEF-046. Numbers are typed in from the UX spec, never read from the stylesheet under test.

| Context | Field text | Line | Box | Vertical padding |
|---------|-----------|------|-----|------------------|
| Phone, below 768 px wide, portrait or landscape, with or without keyboard | 16 px | 24 px | 44 px | any that fits (8 px, or 4 px under the touch block) |
| Phone landscape, 768 px wide or more (844 x 390, 932 x 430), touch, at most 500 px high | 16 px | 24 px | 40 px | 4 px |
| Tablet (touch), 1024 px wide or more (landscape), any keyboard height, including 500 px high or less; tablet in portrait (768 to 932 wide) while taller than 500 px | **14 px** | 21 px | 40 px | 8 px |
| Desktop (fine pointer), any size at 768 px wide or more | 14 px | 21 px | 40 px | 8 px |
| Desktop below 768 px wide | 16 px | 24 px | 44 px | 8 px |

The fix suggested in the defect (PRF-01) is to bound the touch rule by width as well. Any other CSS-only fix is acceptable if every case below holds. Call the chosen upper width **W** (CSS px). It is for the developer and ux-expert to choose and to write into UX 4.6.1; the cases below fix what W must satisfy: the 932 x 430 phone is still 16 px (so W is at least 932) and a 1024 x 400 touch tablet is 14 px (so W is below 1024).

## 1. Risk signals

| # | Signal | Why it matters | Cases |
|---|--------|----------------|-------|
| R-1 | **Fix flips the other way.** Narrowing the rule too far makes an iPhone in landscape 14 px again, which zooms on focus (AC-8, C62) | The reason for the rule | PH-3 to PH-7, BW-1 |
| R-2 | **Transient flip.** A check of the size only at the end of a resize misses a 16 px frame during it; the defect is about text changing while typing | Visible jump | KS-2 |
| R-3 | **Vacuous emulation.** An engine that cannot emulate a coarse pointer shows 14 px on a tablet case without the bug being absent, so green means nothing | False confidence | N-1 |
| R-4 | **Box height or padding drift.** The touch block also lowers `--field-py` to 4 px; moving or splitting it can change a box (UB-1) or clip the 24 px line in 40 px | Layout regression | UB-1, UB-2 |
| R-5 | **Cascade order.** Both blocks set `--fs-input` on `:root` with equal specificity; the later wins. A rewritten query that changes the order breaks phone landscape at 768 px or wider | Silent regression | S-2 |
| R-6 | **Pinned tests must change.** Four existing tests pin the exact query text and mutate it (`tests/acceptance/nut-115/field-text-cascade.test.ts` M12, M12b, M12c; `tests/design/field-text-nut-115.test.ts` `TOUCH_BLOCK`; `tests/acceptance/nut-14/ac1-tokens.test.ts`; `tests/design/tokens-ac1.test.ts`). The developer must update them, and an update can weaken them | Weakened oracle | S-1 |
| R-7 | **Emulation is not a keyboard.** `setViewportSize` resizes the layout viewport. The app's viewport export has no `interactiveWidget` (`src/app/layout.tsx:29`), so the browser default decides what a real Android keyboard does to media queries; a real device may never match the height rule at all | The device may not reproduce; the fix may be unnecessary there | RD-1, RD-2 |
| R-8 | **Same rule serves AC-8.** The touch block is what keeps iPhones in landscape at 16 px; any change re-opens the iPhone landscape step of C69 (pending human check, never an automated pass) | Device evidence gets stale | RD-3 |

## 2. Pass criteria

| ID | Criterion |
|----|-----------|
| PC-1 | Every **tablet** cell (TB-1 to TB-5; TB-6 is recorded only) is 14 px, 21 px line, 40 px box, 8 px padding, at every sampled step of the keyboard sequence, in every engine where the emulation is evidence (N-1) |
| PC-2 | Every **phone** cell (PH-*) is 16 px with the box of section 0, unchanged from the base |
| PC-3 | Every **desktop** cell (DK-*) is 14 px (or 16 px below 768 px) with the box of section 0 |
| PC-4 | Boundary cells BW-1 and BW-2 hold at the chosen W, and W is written in UX 4.6.1 |
| PC-5 | Box height, line height, padding, field position, focus and typed value do not change on any resize step (UB-1, UB-2, KS-1) |
| PC-6 | The facts table of base against head differs **only** in tablet cells that were 16 px on the base (N-1); nothing else changes |
| PC-7 | The updated pinned tests still contain every oracle and mutant they had, adapted to the new query, plus new width-bound mutants (S-1) |
| PC-8 | Full regression green on three engines; the NUT-115 and NUT-107 specs and the G-03 first-load JS budget unchanged |
| PC-9 | C69 step 8 (real Android tablet) is recorded with the preview commit SHA. It is a **carried item**: it never fails the iPhone part of AC-8 (D-048 (2)), and automation never claims it |

## 3. Static and document checks (no browser; first)

| ID | Check | Expected |
|----|-------|----------|
| S-1 | **Pinned tests updated, not weakened.** Read the diff of the four files in R-6 | Only the query text, the simulator input (it gains a `width` for the coarse block) and new cases change. Still present: 16 px at 844 x 390 and 932 x 430, 14 px at 1024 x 768 touch, 34 px natural height in landscape, mutants M3 to M14. Mutants M12, M12b, M12c are rewritten for the new query. **New mutants:** width bound removed; bound off by one (W + 1 and W - 1); bound at 767; bound at 1024 or more. Each is reported dead. The count of oracles and mutants goes up, never down. No `skip`, `todo` or `it.fails` added |
| S-2 | **CSS shape.** `git diff` of `src/app/globals.css` | The touch block stays **after** the `min-width: 768px` block (M11 stays dead); it holds only `--fs-input: 16px` and `--field-py: var(--s1)`, no `--tap`; `field-text` utility, `--tap`, the width block, `--field-py` default and every component unchanged; no inline style, no script, no per-component override of the field size (UX 4.6 "no per-screen override"); no new font size; no `maximum-scale` or `user-scalable` in the viewport |
| S-3 | **Scope.** `git diff --stat` | `src/app/globals.css`, the four pinned tests, the e2e specs of this fix, and the UX spec text. Nothing else under `src/` |
| S-4 | **UX spec.** UX 4.6.1 and the `--fs-input` row of section 7 | Version and change-log row added by the ux-expert; the rule reads "touch, at most 500 px high **and** at most W px wide" (or the chosen equivalent); the sentence "tablets in landscape are 768 px high or more" is replaced by the keyboard case; W is stated with its reason. QA reads W from here, then checks the CSS says the same number |
| S-5 | **Gates.** `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` | Green on an LF checkout |

## 4. Browser matrix (automated, three engines)

Contexts: touch cells use `hasTouch: true, isMobile: true` (Firefox cannot emulate `isMobile`; its pointer is read, see N-1). Mouse cells use a plain context. Pages: `/login` (User ID or email, Password) and `/register` (User ID, Email, Date of birth, Password). Measured per control: computed `font-size`, `line-height`, `padding-block`, `getBoundingClientRect` (height, top, left), `scrollHeight > clientHeight` (clip), focus, value. The in-scope helpers are `factsOf`, `expectFacts` and `FORMS` in `e2e/support/field-text.ts`; the oracle table is QA's own and imports nothing from `src`.

### 4.1 Phones (must stay 16 px)

| ID | Context | Steps | Expected |
|----|---------|-------|----------|
| PH-1 | 390 x 844 touch (portrait) | load, focus, type "abc" | 16 px, 24 px line, 44 px box |
| PH-2 | 390 x 844, keyboard: resize to 390 x 400, then back | focus, type at each step | 16 px, 44 px box, focus and value kept, field top unchanged |
| PH-3 | 844 x 390 touch (landscape, AC-11) | load, focus, type, submit empty (error state) | 16 px, 24 px line, **40 px box**, 4 px padding, no clip; invalid still 40 px |
| PH-4 | 932 x 430 touch (landscape, AC-11) | same | same as PH-3 |
| PH-5 | 667 x 375 touch (landscape, width rule) | same | 16 px, **44 px box** |
| PH-6 | 844 x 390 then keyboard 844 x 200, then back | focus, type | 16 px, 40 px box throughout |
| PH-7 | 932 x 430 then keyboard 932 x 300, then back | focus, type | 16 px, 40 px box throughout |
| PH-8 | 844 wide touch, heights 499, 500, 501, 390, 768 (existing AC-11 boundary) | resize, read | 16, 16, **14**, 16, 14 px: the height bound is still 500 px |

### 4.2 Tablets with the keyboard (the defect; must be 14 px)

Sequence KS for a tablet: load at the full size, focus the first control, type "abc"; then for each listed height set the viewport to `width x height`, type one more character, and read the facts; finish by restoring the full height.

| ID | Context | Heights in the sequence | Expected at every step |
|----|---------|-------------------------|------------------------|
| TB-1 | 1280 x 800 touch (the defect) | 800, 700, 600, **501, 500, 450**, 300, 800 | 14 px, 21 px line, 40 px box, 8 px padding, no clip, focus kept, value "abc..." kept, field top unchanged |
| TB-2 | 1024 x 768 touch (AC-12, iPad landscape) | 768, 600, 450, 400, 768 | same as TB-1 |
| TB-3 | 1180 x 820 and 1366 x 1024 touch | full, 450, full | same |
| TB-4 | Portrait 800 x 1280 and 768 x 1024 touch | full, 700, 600, 501, full | same. Heights of 500 px or less in portrait (a keyboard taller than 780 px) are not a real case and would match any width-bound fix with W of 932 or more; not asserted, recorded as gray zone with TB-6 |
| TB-5 | Named devices from the installed Playwright `devices` table, width, height, `isMobile`, `hasTouch` taken from the descriptor, never hard-coded: `Galaxy Tab S4 landscape`, `iPad Pro 11 landscape`, `iPad (gen 7) landscape` | descriptor height, then 450, 400, descriptor height | 14 px at every step where the descriptor width is 1024 or more. A descriptor below 768 wide is 16 px by the width rule (for example Galaxy Tab S4 portrait 712) and is listed only to show that |
| TB-6 | **Gray zone, W-dependent, recorded not judged**: touch 933 to 1023 wide, for example 960 x 600 (7 inch tablet) with keyboard 960 x 300, and 998 x 448 (a large Android phone landscape) | resize | Expected value is whatever the ux-expert wrote in S-4. QA checks CSS equals the written rule and reports the table; it does not choose |

### 4.3 Boundary of W

| ID | Context | Expected |
|----|---------|----------|
| BW-1 | touch, width **W**, heights 450, 500 | 16 px, 40 px box |
| BW-2 | touch, width **W + 1**, heights 450, 500 | 14 px, 40 px box |
| BW-3 | touch, width W, height 501; width W + 1, height 501 | 14 px, 14 px |
| BW-4 | touch, widths 767 and 768, height 450 | 16 px at 767 (44 px box), 16 px at 768 (40 px box), because 768 is below W |

### 4.4 Desktop (fine pointer, must be 14 px)

| ID | Context | Expected |
|----|---------|----------|
| DK-1 | 1280 x 800 and 1440 x 900, mouse | 14 px, 21 px, 40 px box, 8 px padding |
| DK-2 | 1280 x 800 resized to 1280 x 450, then 1280 x 300, then back (mouse), field focused | 14 px at every step; also 900 x 500 and 1280 x 400 (existing cases) |
| DK-3 | 767 x 800 and 768 x 800, mouse (AC-2 seam) | 16 px / 44 px box at 767; 14 px / 40 px at 768 |
| DK-4 | 360 x 800 mouse | 16 px, 44 px box (width rule) |

### 4.5 Other checks inside the same contexts

| ID | Check | Expected |
|----|-------|----------|
| UB-1 | **Box heights unchanged.** Default and invalid state of every field in every cell above, plus the `/dev/components` gallery inputs (default, invalid, disabled) at TB-1 1280 x 450 and PH-3 | Heights equal the section 0 box in the default state; invalid state equals it on phone cells and is at most 1 px more at 14 px (existing AC-6); never clipped |
| UB-2 | **Everything else on the page unchanged.** At TB-1 1280 x 450 and 800: labels 14 px, hints and errors 12 px (AC-5), placeholder follows the field size (AC-3, same method as the existing spec), shown password keeps the size, `type=date` fits | Same sizes as at 800 high; no layout shift when focusing and typing (existing AC-6 method) |
| KS-1 | **Focus and value survive.** During KS the focused control stays `document.activeElement`, caret stays, value is exactly what was typed | No blur, no reset |
| KS-2 | **No transient flip.** In TB-1, TB-2, DK-2 and PH-2 install a `requestAnimationFrame` sampler of the computed `font-size` of the focused control before the first resize; resize several times quickly; read all samples | Tablet and desktop samples are all `14px`; phone samples all `16px`; no sample of the other value |
| A11Y-1 | Axe (serious, critical, moderate) at 1280 x 450 touch and 390 x 400 touch on `/login`, light and dark | No violation (nothing visual changes; this proves it) |
| A11Y-2 | Zoom and reflow (existing NUT-115 AC-7): viewport meta has no `maximum-scale` or `user-scalable=no`; 200 % and 320 px reflow | Unchanged |

## 5. Controls and regression

| ID | Check | Method | Expected |
|----|-------|--------|----------|
| N-1 | **Non-vacuity, per engine.** Run 4.2 and KS-2 against the **base** build (`01f4dcf`, a second worktree and build) | Also assert `matchMedia("(pointer: coarse)").matches` in each touch cell | Every tablet cell with 450 or 500 px height is **red (16 px) on the base** and green on the head. A cell that is green on the base in an engine is reported "not evidence in this engine" and is never counted toward PC-1. Chromium must be evidence; Firefox or WebKit may not be (engine limit, same wording as the existing NUT-115 specs) |
| N-2 | **Facts diff, base against head.** Run the whole matrix of section 4 on both builds and print one table (cell, size, line, padding, box, top) | PC-6: the only differences are tablet cells at 500 px high or less (16 to 14). Any other difference is reported, whatever its sign |
| N-3 | **Mutation by scratch clone.** In a scratch clone (never pushed): set W to 931 (PH-4 must go red), to 1024 (TB-2 at 400 high must go red), remove the width bound (TB-1 red), put the touch block before the width block (PH-3 red) | Each mutant is killed by the e2e matrix **and** by the Vitest oracle |
| REG-1 | Existing suites | `npm test`; `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-115-field-text.spec.ts e2e/nut-115-field-text-landscape.spec.ts e2e/nut-115-qa-field-text.spec.ts e2e/nut-107-115-qa-combined.spec.ts e2e/nut-107-required-fields.spec.ts e2e/required-fields.spec.ts --workers=2 --retries=0` | All green, no test skipped that ran on the base (documented engine skips only) |
| REG-2 | Full regression, three engines, 2 workers, `--retries=0`, plus lint, type check, build | Test plan section 7 and 10 | Green; known failures only as already ruled. The G-03 JS budget test is unchanged (the fix is CSS) |
| REG-3 | CI on the PR head | Three browser jobs | Green, no flaky mark on the new tests |

New e2e cases are written by the developer where the fix needs a regression test (defect table "Regression test added"); QA adds its own independent file for 4.1 to 4.5 (`e2e/nut-256-qa-*.spec.ts`, titles carry the case IDs above) and does not edit the developer's specs.

## 6. Real device: C69 step 8 (carried item, human, never automated)

| ID | Item | Rule |
|----|------|------|
| RD-1 | **Step 8** of the AC-8 device script (gate-log C69 amended; sprint 2 review package, P-5): real Android tablet, landscape, for example 1280 x 800; open `/register` or `/login`, tap a box so the keyboard opens, type a few characters. **Pass:** text stays 14 px and the box does not jump. **Fail:** text grows or the box moves; Santhosh notes tablet, Android version, browser | QA records the line `AC-8 | date | tester | device | ... | Android tablet keyboard (PRF-01): ok / change / not done` **with the preview commit SHA**. The preview of 23 Dec is `01f4dcf`, which is **before** this fix |
| RD-2 | Reading of the result | On `01f4dcf` (no fix): **change** confirms DEF-046 on a device and the fix is needed; **ok** means the defect does not reproduce on a real keyboard (R-7) and, per the defect text, DEF-046 is closed "not reproducible" (the CSS bound is then a harmless precaution, if already merged). On a build **with** the fix: **ok** is the device verification of the fix; **change** reopens DEF-046. Fails nothing on the iPhone part (D-048 (2)) |
| RD-3 | iPhone landscape (AC-8 landscape step, C62) | The fix edits the rule that step relies on. The iPhone landscape result must name a preview SHA **at or after the fix**, or be repeated after it. Until then QA lists it as stale evidence in the report. Never an automated pass |

## 7. Verdict rules

- **ACCEPT** (on automated evidence, RD items carried): PC-1 to PC-8 hold, N-1 shows Chromium red on base and green on head, N-3 kills every mutant, S-1 shows no weakening, S-4 is done.
- **REJECT** on any of: a tablet cell at 16 px at 500 px high or less in an engine where it is evidence; any phone cell at 14 px in AC-11 contexts (PH-3, PH-4, PH-8 at 500); a changed box height or padding outside the tablet cells; a weakened pinned test or a skip added; the touch block moved before the width block; W missing from UX 4.6.1.
- On ACCEPT: QA fills "Verified" in DEF-046, keeps NUT-256 and #159 open with a "device pending" comment until RD-1 is recorded, or closes them if the owner accepts emulated evidence (master decides). Sev-4, not a G8 blocker.

## 8. Open points and issues for other roles

| ID | Item | Owner |
|----|------|-------|
| OQ-1 | **W.** Choice and reason (932 to 1023); gray-zone behaviour for 7 inch tablets and large Android phones in landscape (TB-6): Android Chrome does not zoom on focus, iOS phones top out at 932 | ux-expert with developer |
| OQ-2 | DEF-046 has no acceptance criterion for "tablet, keyboard open". AC-12 ("tablets keep 14 px") is the nearest. Suggest the product-owner words a criterion (for example "Q29-AC-16: with a touch tablet context, 14 px at every viewport height from 300 px up") so the tests trace to an ID, instead of to a defect | product-owner |
| OQ-3 | If the developer picks a non-CSS answer (for example a viewport `interactive-widget` setting), the emulated cases would not exercise it, because `setViewportSize` is not a keyboard. QA would then rely on RD-1 alone and ask master to rule | developer, master |
| OQ-4 | Firefox cannot emulate `isMobile`; the DEF-046 evidence says all three engines reproduced. N-1 settles per engine which cells count | qa-engineer |
