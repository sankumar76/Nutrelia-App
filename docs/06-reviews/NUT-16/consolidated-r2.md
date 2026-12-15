# Consolidated review — NUT-16 (STORY-01.06) · PR #71 · round 2

Head ab170da · base master 4ea7415 (master now fa4ef99 after PR #85, test-only, no NUT-16 file)

| Reviewer | Verdict | Open B / C / M / m / i | Round 1 items |
|----------|---------|------------------------|---------------|
| standards | APPROVE WITH COMMENTS | 0 / 0 / 0 / 3 / 3 | STD-01..06 fixed |
| quality | **REQUEST CHANGES** | 0 / 0 / 1 / 2 / 3 | QLT-01..07 fixed; QLT-05 part accepted and closed |
| performance | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 3 | PRF-01 (Major) fixed: per-browser jobs ~6–10 min projected; PRF-03 fixed |
| security | APPROVE | 0 / 0 / 0 / 0 / 1 | SEC-01 fixed, SEC-02 done |

## Fix list for developer (one pass)

| # | Sev | Source | Item |
|---|-----|--------|------|
| R2-1 | **Major** | QLT-12 + STD-13 | `e2e/required-fields.spec.ts:20,40`: the `R1_GAP_OPEN` waiver covers every form row. Waive only `/register` and `/login` (an explicit path set), so any new form row must meet R-1 from the start (UX 4.5); name NUT-107 / NUT-108, C58 and the G8 limit in the reason; unit test pinning the waived set. Split `aria-required` and the visible "All fields are required." line into two tests / two flags so partial progress on NUT-107 shows |
| R2-2 | Minor | STD-10 | Name NUT-107 in the spec, `routes.ts` and README; word the README exception as the one named gap |
| R2-3 | Minor | QLT-13 | `e2e/support/keyboard.ts:156-177`: extra Tab presses only for native date/time fields, per stop (not a shared page budget); add a fixture with a button that swallows one Tab and prove it fails |
| R2-4 | Minor | QLT-14 | `e2e/support/forms.ts:40-49`: the "All fields are required." line must be visible, inside the form and above the first field |
| R2-5 | Minor | STD-11 | `registryProblems` (`e2e/routes.ts:92-129`, ~22 decision points): split into named rules or justify inline |
| R2-6 | Minor | STD-12 | README: six specs read the registry; helper list includes `guest` |
| R2-7 | — | integration | `git merge origin/master` (fa4ef99) |

## Not fixed in this story (recorded)
| Item | Disposition |
|------|-------------|
| PRF-02 CI time budget (RISK-014) | solution-architect, with C38/C41 follow-ups; Firefox job reaches 20 min after ~9 more stories (S2) |
| QLT-15 (date field as last control), QLT-16 (`next=` built by string join) | Info, recorded |
| D-022 question | master rules at the story gate whether a `test.fail` for a story-level gap (NUT-107) is allowed |

## Re-review after the fix pass
quality (R2-1, R2-3, R2-4) and standards (R2-2, R2-5, R2-6) on the delta only; QA re-verifies the delta + regression.
