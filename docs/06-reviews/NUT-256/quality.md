# Review Report — NUT-256 (DEF-046) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `01f4dcf...fix/NUT-256-field-text-tablet-keyboard` (PR #164) |
| Commit reviewed | `53e1713` |
| Date | 2026-12-24 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix is one AND condition on the landscape block: `@media (pointer: coarse) and (max-height: 500px) and (max-width: 1023px)` (`src/app/globals.css:229`). It matches UX 4.6.1 v0.9.15 (W = 1023) and the PO wording in consistency report 8.24.1. Adding an AND can only shrink the set of windows that match. The only windows that change are touch, at most 500 px high and at least 1024 px wide, which are the defect cells. Every phone cell, including the widest phone at 956 x 440, keeps 16 px, so NUT-115 AC-8 is preserved. The block order and contents (`--fs-input`, `--field-py` only, after the `min-width: 768px` block) are unchanged. The four pinned tests were changed only where the query text appears. Every earlier cell and mutant is still there, and 6 width-bound mutants plus 1 design test were added. All 4 findings are Minor gaps in the oracles and comments.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff 01f4dcf...53e1713` (8 files: CSS, UX spec, 4 pinned tests, 2 e2e specs) | Only `globals.css` changes under `src/`; QA S-3 scope holds |
| Targeted unit tests | `npx vitest run tests/acceptance/nut-115/field-text-cascade.test.ts tests/acceptance/nut-14/ac1-tokens.test.ts tests/design/field-text-nut-115.test.ts tests/design/tokens-ac1.test.ts` | **4 files, 72 passed, 0 failed** (all mutants red, all cells green) |
| E2E | not run (brief: no e2e or builds) | The PR's Dev Record has 78 passed on 3 engines; CI quality, security and chromium e2e are SUCCESS |
| Pinned tests weakened? (QA S-1) | Read every removed line in the 4 files | No. The removed lines are the old query string (×5) and the `touchBlock` locator regex, which now accepts the longer prelude. No cell, mutant or assertion was removed, and no skip, todo or `it.fails` was added |

## AC conformance (Q29-AC-11 / AC-12 as extended by UX 4.6.1 v0.9.15 and PO 8.24.1)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-12a: touch, ≥1024 wide, any height ≥300 → 14 px, 21 px line, 40 px box, 8 px padding | `globals.css:229` width bound | cascade `:150-155` (1280 × 800…300, 1024 × 768/500/300, 1133 × 744/400), `:160`, `:162` (1024 × 300/400); e2e landscape `:51-54` (1280 × 450/500, 1024 × 500, 1133 × 400), keyboard test `:186-192`, `:211-247` (1280 × 800→450→800) | Pass. The 8 px padding is pinned only by structure, not by a behaviour check (QLT-02) |
| AC-12b: touch, 768–932 wide, >500 high → 14 px | `min-width: 768px` block (`:214`), touch block does not match | cascade `:169-170` (844 × 501/520/768), `:163` (1023 × 501) | Pass |
| AC-11a: touch, ≤1023 wide, ≤500 high → 16 px, 24 px line, 40 px box | `globals.css:229` | cascade `:137-138`, `:157-161`, `:167-168`; e2e `:39-41`, `:50` (956 × 440), keyboard phone `:194-208` | Pass. The literal UX cell 960 × 430 is not in any test (QLT-03) |
| Boundary: 1023 × 500 → 16; 1024 × 500 → 14; 1023 × 501 → 14; 767/768 × 450 → 16 (44/40 box) | `globals.css:229` | cascade `:158`, `:153`, `:163`, `:164-165`; mutants M15d/M15e/M15f (W at 931/955/1024) are killed | Pass |
| Gray zone 933–1023, ≤500 high → 16 px (ruled, not a defect) | same | cascade 956 × 440 and 1023 × 300/450/500; e2e 956 × 440 | Pass |
| Negative: no other size, line, box or padding change; the 500 px height bound is unchanged | the diff only adds an AND | design `field-text-nut-115.test.ts:62-67` (block keys), `tokens-ac1.test.ts:31-40`, mutants M12b/M12c/M13/M14 still killed | Pass |
| NUT-115 AC-8: no iPhone focus zoom, upright or sideways | phone cells unchanged (widest 956 < 1023) | cascade phone cells; e2e AC-11 cells; keyboard phone landscape and upright | Pass (automated). Device evidence is stale, see Issues for other roles |
| W written in UX 4.6.1 with its reason (QA S-4) | `docs/03-ux/ux-spec.md:297-308`, section 7 rows | — | Pass |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `tests/acceptance/nut-115/field-text-cascade.test.ts:234-257` | QA design S-1 ("bound off by one W + 1 and W − 1; bound at 767") | The new mutants cover the bound removed, 1279, 900, 931, 955 and 1024 (W + 1). There is no **W − 1 (1022)** mutant and no **767** mutant. Both would be killed today, by cells 1023 × 500/450 and 844 × 390. | QA's own list is not complete. A future edit that drops the 1023 edge cells would leave an off-by-one below W undetected. | Add `["M15g width bound at 1022 px (1023 x 500 loses 16 px)", (s) => s.replace("(max-width: 1023px)", "(max-width: 1022px)")]` and `["M15h width bound at 767 px", (s) => s.replace("(max-width: 1023px)", "(max-width: 767px)")]`. **Test that catches it:** the existing `it.each(MUTANTS)` |
| QLT-02 | Minor | `tests/acceptance/nut-115/field-text-cascade.test.ts:105-125`; `e2e/nut-115-field-text-landscape.spec.ts:238-243` | PO 8.24.1 AC-12a ("line height 21 px … with 8 px padding") and the Negative clause | The cascade oracle checks size, `--tap`, line height and natural ≤ box. A tablet cell with 4 px padding would pass, because 21 + 8 + 2 = 31 ≤ 40. The keyboard-state e2e loop checks size, height, clip and focus, but not `line`. The padding is pinned only by structure (`tokens-ac1.test.ts:31-40`: `--field-py` is allowed only in `:root` and the bounded block). | A refactor that splits `--field-py` into its own height-only block and also updates the allowed-paths list would give tablets 4 px padding with the keyboard open, and no behaviour test would go red. | In `check`, also compute the padding and expect `4` when the bounded block applies (touch, ≤500, ≤1023) and `8` otherwise. In the keyboard loop add `expect(facts.line).toBe(step.size === "16px" ? "24px" : "21px")`. **Test:** a new mutant that moves `--field-py: var(--s1)` into `@media (pointer: coarse) and (max-height: 500px)` |
| QLT-03 | Minor | `docs/03-ux/ux-spec.md:308` vs `e2e/nut-115-field-text-landscape.spec.ts:50-54`, cascade `:147-165` | Rule 6.3 traceability; Q29-AC-11 / AC-12 "gains" | UX lists the AC cells 1024 × 400, 1280 × 450, **960 × 430** and 1023 × 450. The developer's e2e covers only 1280 × 450 of these. The Vitest oracle covers 1024 × 400, 1280 × 450 and 1023 × 450, but **960 × 430 is in no test**. Nearby cells (956 × 440, 1023 × 450) make it a gap in traceability, not in behaviour. | An AC cell has no test of its own. QA's independent matrix (BW and TB-6) is expected to close it. | Add `check("touch 960x430 (Q29-AC-11 gain)", touch(960, 430), 16, 40)`. Optionally add `{ name: "1024 x 400 touch", …SITE }` and `{ name: "1023 x 450 touch", …PHONE }` to `SITUATIONS` |
| QLT-04 | Minor | `src/app/globals.css:74-77`, `:235-238` | Coding standards §8 (comments state intent accurately) | The comments say "a tablet with its keyboard open is 1024 px or wider" and "tablets start at 1024 px". UX 4.6.1 (`ux-spec.md:305`) itself rules that 7 to 8 inch Android tablets (about 960 px wide) are in the gray zone and get 16 px. | A maintainer could read the comments as saying no tablet ever gets 16 px. They could then "fix" the ruled gray zone, or treat a field report from a small tablet as a defect. | Reword it, for example: "tablets 1024 px and wider keep 14 px with the keyboard open; a small tablet below 1024 px is in the ruled gray zone (UX 4.6.1) and gets 16 px like a phone" |
| QLT-05 | Info | `tests/design/field-text-nut-115.test.ts:79` | Test adequacy | `expect(TOUCH_BLOCK).toContain("(max-width: 1023px)")` checks a constant declared in the test, so it cannot fail against the CSS. The real pins are `rootDeclarations(TOUCH_BLOCK)` (`:39`, `:63`) and the regex count at `:81`. | None. The coverage is real elsewhere. | Optional: drop the line, or assert `stripComments(css)` contains the full prelude |
| QLT-06 | Info | `e2e/nut-115-field-text-landscape.spec.ts:226-229` | Test adequacy | The keyboard-state test skips every step under a fine pointer, including the upright phone (390 × 844 → 390 × 500), which is 16 px by the width rule whatever the pointer. | On Firefox (no `isMobile`) the upright phone keyboard evidence is lost. It is not a wrong pass. | Optional: skip only when `step.closed.width >= BREAKPOINT` |
| QLT-07 | Info | `src/app/globals.css:229` | Correctness note | A fractional viewport width between 1023 and 1024 matches neither `(max-width: 1023px)` nor the shell's `(width >= 1024px)` and gets 14 px. That is the safe side for a tablet, and no phone is that wide. UX 4.6.1 notes that touch viewports use whole pixels. | None | None. Positive: W follows the existing 1024 px breakpoint, and no new number is invented |

## Issues for other roles
- **qa-engineer:** QA design RD-3 still applies. The fix edits the rule that the iPhone landscape step of the AC-8 device script relies on, so that evidence must name a preview SHA at or after this merge. QLT-03's 960 × 430 cell and TB-6 belong in QA's own matrix. The 8.24.2 Minor (reword OQ-2 and add a 933–1023 cell expecting 16 px) is still open in `NUT-256-test-cases.md`.
- **reviewer-standards:** the developer edited the QA-owned `e2e/nut-115-qa-field-text.spec.ts:204` to mirror the query. The edit is necessary and weakens nothing. Process is cross-referenced only.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 4, Info 3)
