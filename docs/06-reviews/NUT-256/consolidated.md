# Consolidated review: NUT-256 (DEF-046), PR #164

| Item | Value |
|------|-------|
| Story | NUT-256, DEF-046: field text 14 to 16 px on a tablet with the soft keyboard open |
| PR / head | #164, `53e1713fc842cae3098b43c55bb5e79586739d45` (base master `01f4dcf`) |
| G5 (orchestrator) | Lint 0 and tsc 0. Full `npm test`: 6297 passed; 10 tests in 11 DB, migration and integration files failed under memory load. Those 11 files were rerun alone, locked (`g5-256r2`): 333/333 passed. PASS |
| Consolidated by | orchestrator, 2026-12-24 |

## Verdicts

| Reviewer | Verdict | Blocker | Critical | Major | Minor | Info | Report |
|----------|---------|---------|----------|-------|-------|------|--------|
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 3 | 4 | `standards.md` |
| quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 4 | 3 | `quality.md` |
| performance | APPROVE | 0 | 0 | 0 | 0 | 1 | `performance.md` |
| security | APPROVE | 0 | 0 | 0 | 0 | 2 | `security.md` |
| **Total (before de-duplication)** | | **0** | **0** | **0** | **7** | **10** | |

## Findings, de-duplicated, by severity

| ID | Severity | Source IDs | Location | Finding | Disposition |
|----|----------|------------|----------|---------|-------------|
| C-01 | Minor | STD-01, QLT-04 (+ STD-04 Info) | `src/app/globals.css:74-77`, `:223-238`; `docs/03-ux/ux-spec.md:292` | Comments (and one UX "How" row) say tablets start at 1024 px. UX 4.6.1 puts 933 to 1023 px touch screens in the 16 px gray zone. | Follow-up issue; UX line to ux-expert |
| C-02 | Minor | QLT-01 | `tests/acceptance/nut-115/field-text-cascade.test.ts:234-257` | No mutant for a bound at 1022 (W - 1) or 767. | Follow-up issue |
| C-03 | Minor | QLT-02 | cascade test `:105-125`; `e2e/nut-115-field-text-landscape.spec.ts:238-243` | The 8 px padding of AC-12a is pinned structurally only, not behaviourally. | Follow-up issue |
| C-04 | Minor | QLT-03 | `docs/03-ux/ux-spec.md:308` vs landscape spec `:50-54`, cascade `:147-165` | The UX cell 960 x 430 (gray zone) has no test. | QA covers the gray-zone cell in its run (PO 8.24.2); otherwise follow-up |
| C-05 | Minor | STD-02 | `e2e/nut-115-field-text-landscape.spec.ts:102`, `:191-207` | Unnamed `500` and repeated `"14px"`/`"16px"` literals. | Follow-up issue |
| C-06 | Minor | STD-03, QLT-05 (Info) | `tests/design/field-text-nut-115.test.ts:79` | Asserts a constant declared in the test, so it cannot fail against the CSS. The real pins are elsewhere. | Follow-up issue |
| I-01 | Info | STD-05 | landscape spec `:48-49` | Comment says phone cases are "above"; they are below. | Follow-up issue |
| I-02 | Info | STD-06 | commit `53e1713` | Merge commit subject is not Conventional Commits. | Squash title: `fix(ui): keep field text size when the tablet keyboard opens (DEF-046) [NUT-256]` |
| I-03 | Info | STD-07 | `src/app/globals.css` (525 lines) | Over the 400-line limit, pre-existing (521 at `01f4dcf`). | Existing tech debt; not in scope |
| I-04 | Info | QLT-06 | landscape spec `:226-229` | Keyboard-state test skips every step under a fine pointer. | Noted |
| I-05 | Info | QLT-07 | `src/app/globals.css:229` | A fractional width between 1023 and 1024 gets 14 px; the safe side. | Noted |
| I-06 | Info | PRF-01 | cascade test `:49-87`, `:207` | Re-parses the stylesheet per window cell; optional optimisation. | Noted |
| I-07 | Info | SEC-01, SEC-02 | `src/app/globals.css:229`; landscape spec `:223` | Presentation-only change; no credentials or fixtures. | Positive |

## Fix list for the developer

None before the story gate. No Blocker, Critical or Major finding. Minors C-01 to C-06 and I-01 go to one GitHub follow-up issue, as for NUT-246 (#161). C-04 is first covered by QA's gray-zone cell.

## Story gate inputs

- Reviews: all APPROVE or APPROVE WITH COMMENTS; 0 open Blocker, Critical or Major.
- QA: pending (`docs/07-qa/NUT-256-test-report.md`).
- Rebuttal: none.
- Gate: auto-pass (lean rule) only if QA recommends ACCEPT with every condition passed and regression green; otherwise master.
