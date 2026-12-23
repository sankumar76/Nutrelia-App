# Review Report — NUT-115 — Quality (round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (delta) |
| Base…branch | `7e3fd16...453ed91` on `feat/NUT-115-field-text-16px` (PR #117). `a9f452e` is QA's interim commit; `453ed91` is the developer's fix pass |
| Commit reviewed | 453ed91 |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All four quality findings from round 1 are fixed as suggested, and no pin is weaker than before. A touch case that cannot get a coarse pointer is now reported as skipped. AC2-03 now uses an exclusion list, so `time`, `month`, `week` and `datetime-local` inputs are checked again. The media-condition count ignores the `max-height` property. The InputGroup pattern accepts a control built on `Input`, and still rejects a stray `text-sm`. The spec was split into three files. All 14 test titles are unchanged, and every assertion is still there; the only changes replace literals with `messages` lookups (same values) and make one assertion stricter. The `--field-py` pin allows only `:root` and the touch block. One new Minor finding, for QA: two QA references still name only the old single spec file, so the landscape spec falls outside the AC-10 scan and the targeted all-engine run.

| Severity | Count (new in this round) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (QLT-10, owner qa-engineer) |
| Info | 1 (QLT-11) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Targeted unit (1 worker) at 453ed91 | `npx vitest run src/components/ui/input.test.tsx src/components/ui/field-components.test.ts tests/design/field-text-nut-115.test.ts tests/design/tokens-ac1.test.ts tests/acceptance/nut-14/ac1-tokens.test.ts tests/acceptance/nut-115/field-text-cascade.test.ts --maxWorkers=1` | 6 files, 71 tests passed |
| CI on 453ed91 | `gh pr checks 117` (run 49753638879) | quality, security, e2e chromium 1/2 and 2/2: pass |
| Landscape spec ran in CI | job logs of run 49753638879 | `nut-115-field-text-landscape.spec.ts` shows 9 passed in Chromium (8 situations plus the 499/500/501 boundary). None of them skipped |
| Split check | test titles and sorted `expect…` lines, extracted from old `e2e/nut-115-field-text.spec.ts@7e3fd16` and from the 3 new files `@453ed91` | Titles: 14 = 14, the same text. Assertions: see "Spec split" below |
| Not run (constraints) | build, e2e, full lint, tsc, full unit suite | CI covers them on Chromium. Firefox and WebKit are still pending with QA (QLT-07) |

## Round 1 findings
| ID | Severity (r1) | Status | Evidence |
|----|---------------|--------|----------|
| QLT-01 = DEF-035 | Minor | **Fixed** | `landscape.spec.ts:89-93`: `test.skip(needsPointer && !(await pointerIsAsExpected(...)), "engine-limit: …")` replaces the early `return`. Boundary test `:140-144`: `test.skip(!coarse, "engine-limit: …")`. Both calls run inside `try`, so the skip exception still reaches `finally` and closes the context. Only the two AC-11 short-touch cases (`width >= 768 && expected === PHONE`) and the boundary test can skip. The 667×375 case and the AC-12 cases still measure, as before. In Chromium none of them skip (CI log). |
| QLT-02 = DEF-036 | Minor | **Fixed, not loosened** | `nut-14-qa-tokens-theme.spec.ts:564-585`: `NOT_FIELD_TYPES` lists exactly the 10 types named in consolidated item 2 (checkbox, radio, hidden, range, color, file, button, submit, reset, image). Every other `HTMLInputElement` that has a value is a field. That includes `time`, `month`, `week` and `datetime-local`, which the round 1 allow-list had skipped, and the 8 types it did check. The checks for these fields are unchanged: weight exactly 400, size 16 px at 360 and 14 px at 1280, and `fields > 0`. Compared with round 1 the pin is wider, and against master it covers the same inputs. The Radix checkbox's hidden input (`type="checkbox"`, `value="on"`) is still excluded. |
| QLT-03 | Minor | **Fixed** | `field-text-nut-115.test.ts:73`: `/@media[^{]*max-height/g`. A `max-height: 85vh` property does not match it. A second `@media … max-height` block still fails the test, and the `pointer:\s*coarse` count on line 71 is unchanged. |
| QLT-04 | Minor | **Fixed** | `field-components.test.ts:24-49`: the loop checks **every** element that carries the slot, not only the first. It reads each element's tag name, so a control whose tag is `Input` or `Textarea` inherits `field-text`. A `text-sm` or `text-base` class still fails, even on an inherited control. The new self-test (`:73-86`) covers the stock shadcn pair (true), a good `Input` with a bad `<textarea>` in the same slot (false), and `<Input className="text-sm">` (false). The tag lookup fails safe: if a `<` appears earlier in the same tag, the tag reads as unknown, so the control must carry `field-text` itself. `Textarea` is trusted only because the `textarea.tsx` row already requires `field-text` once that file exists. |
| QLT-05 | Minor | Routed to ux-expert (consolidated) | UX 0.9.12 (`8667654`) records the ellipsis decision. No code change was expected in this pass. |
| QLT-06 to QLT-09 | Info | Accepted (consolidated) | No action. QLT-07 (Firefox and WebKit evidence) is still a gate precondition for QA. |

## Spec split (STD-01): nothing lost, nothing weakened
Old file: `e2e/nut-115-field-text.spec.ts@7e3fd16` (529 lines). New files: main spec (313 lines), `nut-115-field-text-landscape.spec.ts` (162) and `e2e/support/field-text.ts` (88).
- **Test cases:** the same 14 `test(...)` and `describe(...)` titles in the same order. Both new spec files keep `test.use({ storageState: GUEST_STATE })`. The parameterised loops are unchanged: `FORMS` × 10 tests, `SCHEMES` for axe, and 8 `SITUATIONS`. `testDir: "./e2e"` picks up the new file, and CI ran it (9 passed).
- **Constants and helpers moved without change:** `PHONE`, `SITE`, `BREAKPOINT`, `TALL`, `WEIGHT`, `factsOf`, `expectFacts` (size, line height, weight 400, not clipped, optional height), `control` and `FORMS`. Text compared line by line.
- **Changed assertion lines (sorted `expect` diff):**
  - `control(page, "Servings")` and `"Source"` became `gallery.invalidLabel` and `gallery.disabledLabel`. `en.json` `Gallery.inputs` gives "Servings", "Source" and "Food name", the same values as before.
  - `"Password"` and `"Show password"` became `form.password.label` and `form.password.show`. Both forms resolve to "Password" and "Show password", so the reveal test and the `typeable` exclusion behave exactly as before.
  - Layout shift: `(… as number[]).reduce` became a sum inside the page, with `Number.NaN` when `__shifts` is missing. This is **stricter**: a missing observer now fails, where before it threw a type error or summed whatever was there.
- **One behavioural difference:** the old guard added an `engine-limit` annotation whenever the pointer did not match, even for cases that went on measuring. The new guard reports only the cases that skip. See QLT-11.

## tokens-ac1 pin extension (`--field-py`)
`tokens-ac1.test.ts:36-38`: `--field-py` is allowed in `[":root", "@media (pointer: coarse) and (max-height: 500px) > :root"]` only. The 768 px block and `.dark` are not allowed, and the "exactly once in `:root`" rule still applies. Every other oracle token keeps `[":root", ".dark"]`. The exact contents of the touch block (`--fs-input:16px;--field-py:var(--s1);`) are still pinned by the second AC1-03 test. The oracle (`token-oracle.ts:74-75`) and the NUT-14 mirror (`ux-tokens.ts:29`) give `var(--s2)` for `:root`, which matches `globals.css`. The pin covers the touch block only, as intended.

## New findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-10 | Minor (owner: qa-engineer) | `tests/acceptance/nut-115/field-text-cascade.test.ts:315-320`; `docs/07-qa/NUT-115-test-report.md:94` | AC-10 half A; AC-11, AC-12 all-engine evidence (D-039 (2)) | Since the split, QA's AC-10 half A scan (`OWN_FILES`) still lists only `e2e/nut-115-field-text.spec.ts`. It does not scan `e2e/nut-115-field-text-landscape.spec.ts` or `e2e/support/field-text.ts`. The targeted all-engine command in the QA report (step 2) also names only the main spec and the QA spec. Neither file contains a NUT-107/108 term today (`git grep` is clean), so nothing is wrong now. | A later `aria-required` assertion in the landscape spec or the support module would pass the AC-10 guard. If step 2 is run as written, the Firefox and WebKit evidence for AC-11 and AC-12 (the reason for DEF-035) is never collected. Step 4 (full regression) does include the file, but the targeted run is what the report cites per AC. | Add `"e2e/nut-115-field-text-landscape.spec.ts"` and `"e2e/support/field-text.ts"` to `OWN_FILES`. In step 2, add `e2e/nut-115-field-text-landscape.spec.ts`, or use the glob `e2e/nut-115-*.spec.ts`. Test that would catch it: inserting `aria-required` into the landscape spec must turn the AC-10 scan red. |
| QLT-11 | Info | `e2e/nut-115-field-text-landscape.spec.ts:66-73, 89-93` | Evidence clarity (QLT-01 follow-on) | `pointerIsAsExpected` no longer adds an annotation. In an engine without a coarse pointer (Firefox), the `667 x 375 touch` and `1024 x 768 touch` cases still run and pass on the width rule, with no note that the touch pointer was not emulated. That is correct: their expected size does not depend on the pointer, as the code comment says. | None for correctness. A reader of the Firefox report cannot tell that those two "touch" rows ran with a fine pointer. | Optional: when the pointer does not match and the case is not skipped, push `{ type: "engine-limit", description: "<name>: ran with a fine pointer; holds by width" }`. Or QA can state this in the report row. Related: STD-08 (the identity comparison with `PHONE` that decides `needsPointer`). |

## Issues for other roles
- **qa-engineer:** QLT-10 (extend `OWN_FILES` and the step 2 run command to the split files). QLT-07 still applies: run Firefox and WebKit. AC-11 short-touch cases and the boundary test should then appear as **skipped** with an `engine-limit:` reason in Firefox, not passed. Record that as engine-limit evidence for DEF-035 re-verification.
- Cross-reference, not repeated: STD-08 and STD-09 (`standards-r2.md`).
