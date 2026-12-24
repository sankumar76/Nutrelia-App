# Review Report — NUT-256 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `01f4dcf...fix/NUT-256-field-text-tablet-keyboard` (PR #164) |
| Commit reviewed | `53e1713` |
| Date | 2026-12-24 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint and format | `npm run lint` | exit 0 |
| Type-check | `npx --no-install tsc --noEmit` | exit 0 |
| Build, tests, e2e | not run (outside this brief) | n/a |

The lint and type-check run finished before the orchestrator's low-memory warning arrived; it did not hold `build-lock-3`.
Untracked QA files now in the worktree (`e2e/nut-256-qa-*`, `e2e/support/nut-256-qa.ts`) are not part of this diff and were not reviewed.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `src/app/globals.css:75-76`, `src/app/globals.css:223-227` | Coding Standards §8; UX 4.6.1 "Gray zone" | The comments say a tablet with its keyboard open is 1024 px or wider and that tablets start at 1024 px. UX 4.6.1 (line 305) rules that 7 to 8 inch Android tablets (about 960 x 600) still get 16 px. | A later reader takes the accepted gray zone for a defect, or relies on a guarantee the query does not give. | "Tablets of 1024 px and wider keep 14 px. Smaller tablets (933 to 1023 px) get 16 px with the keyboard open; accepted in UX 4.6.1." |
| STD-02 | Minor | `e2e/nut-115-field-text-landscape.spec.ts:102`, `:191-207` | Coding Standards §1 (no magic numbers or strings; DRY) | `500` is an unnamed literal in the skip condition. `KEYBOARD_STEPS` repeats `"14px"` and `"16px"` although `SITE.size` and `PHONE.size` are already imported. | The values can drift from `e2e/support/field-text.ts`. | Add `const SHORT_MAX_HEIGHT = 500;` and use `size: SITE.size` / `size: PHONE.size`. |
| STD-03 | Minor | `tests/design/field-text-nut-115.test.ts:79` | Coding Standards §6 | `expect(TOUCH_BLOCK).toContain("(max-width: 1023px)")` asserts a constant declared in the same test file, so it cannot fail because of the stylesheet. | The assertion looks like coverage of the bound but adds none. | Assert on the parsed stylesheet, e.g. `expect(rootDeclarations(TOUCH_BLOCK).get("--fs-input")).toBe("16px")`, or delete the line. |
| STD-04 | Info | `docs/03-ux/ux-spec.md:292` | Coding Standards §8 (issue for ux-expert) | The "How" row says a tablet whose keyboard shortens the viewport to 500 px or less is at least 1024 px wide. The "Gray zone" row (line 305) says some are narrower. | The two rows of the same section disagree. | "a 1024 px or wider tablet ... keeps 14 px (smaller tablets: see Gray zone)". |
| STD-05 | Info | `e2e/nut-115-field-text-landscape.spec.ts:48-49` | Coding Standards §8 | The comment says the phone cases are "above" and names 956 x 440, which is listed directly below it. | Small reading error. | "The phone cases (932 x 430 above, 956 x 440 below) are ...". |
| STD-06 | Info | commit `53e1713` | Coding Standards §9 | The subject `merge: UX 4.6.1 ...` is not a Conventional Commits type. | None after a squash merge, provided the squash title is conventional. | Squash with `fix(ui): keep field text at 14 px when a tablet keyboard shrinks the viewport [NUT-256]`. |
| STD-07 | Info | `src/app/globals.css` (525 lines) | Coding Standards §1 (files ≤ 400 lines) | Over the limit. It was already 521 lines at `01f4dcf`. | The file keeps growing. | No change in this PR. Split the tokens from the Tailwind theme in a later task. |

Cross-reference for reviewer-quality (test adequacy, not counted above): UX 4.6.1 adds a 960 x 430 case (16 px) to Q29-AC-11; no test in the diff uses that size.
