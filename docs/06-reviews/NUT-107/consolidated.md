# NUT-107 (STORY-02.12) — consolidated review, PR #136

Reviewed head: `13daf60` (merged with NUT-97 `08eb44b` and NUT-115 `79e1209`).

| Reviewer | Verdict | B / C / M / Mi / Info | Report |
|---|---|---|---|
| standards | REQUEST CHANGES | 0 / 0 / 1 / 4 / 2 | standards.md (4b3c0f0) |
| quality | APPROVE WITH COMMENTS | 0 / 0 / 0 / 2 / 4 | quality.md (dde7d38) |
| performance | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 3 | performance.md (86b4f83) |
| security | APPROVE | 0 / 0 / 0 / 0 / 3 | security.md (5b50419) |
| QA | in progress | — | docs/07-qa/NUT-107-test-report.md on the PR branch |

C60 (G8 blocker): met in code per quality (both R-1 waiver sets and markers deleted; pin test catches a return). Closes at merge.

## Fix list for the developer (one pass, sorted by severity)

| # | IDs | Severity | Where | Fix |
|---|---|---|---|---|
| 1 | STD-01 = QLT-01 | Major | `README.md:181`, `:195` | Remove the R-1 "known gap" text, the `R1_*_GAP_PATHS` sets and `test.fail` description; describe the convention as it now is. |
| 2 | QLT-02 | Minor | `tests/e2e-harness/routes.test.ts:88-92` | Harden the pin test so it also catches a waiver as `test.skip` on the path, a renamed set, or a path check inside `e2e/support/forms.ts` (see quality.md for the suggested fix). |
| 3 | PRF-01 | Minor | PR Dev Record | State the first-load JS of `/register` and `/login` from a locked `npm run build` at the fix head; budget 204,800 B (architecture §7). Over budget → report before pushing further. |
| 4 | STD-02 | Minor | `e2e/support/forms.ts:42-95` | Split `allRequiredLineProblems` into a readability check and a placement check (≤ 40 lines each). |
| 5 | STD-03 = QLT-03 | Minor | `e2e/nut-107-required-fields.spec.ts:25` | Pass `LINE` into `evaluate` instead of repeating the text. |
| 6 | STD-04 | Minor | `src/app/(auth)/register/page.tsx:22-24`, login page | Rename `shared` to `auth` in both pages; keep `loadLabels` from growing further (split if simple). |

Not for this pass: STD-05 (commit types, fixed by the squash title), STD-06 (extract at NUT-118), PRF-03 flake note (QA watches), QLT-05 (dark-mode colour: QA check).

Squash title (STD): `feat(auth): required-field convention on Register and Log in [NUT-107]`

## Re-review after the fix pass
reviewer-standards (STD-01..04) and reviewer-quality (QLT-01, QLT-02) check the delta. Performance confirms PRF-01 from the stated figures. Security needs no re-review unless `src/` changes beyond the rename.

## Round 2 (fix head 79c3a05)

| Reviewer | Verdict | Open B/C/M | Report |
|---|---|---|---|
| standards | APPROVE WITH COMMENTS (STD-01..04 fixed; STD-05 accepted; new STD-08 Info) | 0 | standards-r2.md (28538b8) |
| quality | APPROVE (QLT-01..03 fixed; new QLT-07 Info; QLT-04 for QA) | 0 | quality-r2.md (c7e086d) |
| performance | APPROVE (PRF-01 closed: /register 202,992 B, /login 202,037 B; PRF-05 Info) | 0 | performance-r2.md (8ab7c16) |
| security | APPROVE (round 1; delta touches no security surface) | 0 | security.md (5b50419) |

Developer evidence at 79c3a05: locked lint, tsc, `npm test` 192 files 5379 passed / 0 failed, build; own Chromium 28 passed; CI 50805521274 green.
Optional follow-ups (Info, not blocking): QLT-07 / STD-08 pin the whole ruled `test.skip` statement in `routes.test.ts`. Note for C57: `/register` headroom is 1,808 B.
