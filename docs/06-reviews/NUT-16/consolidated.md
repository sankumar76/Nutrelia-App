# NUT-16 (STORY-01.06) — Consolidated review findings, round 1

Reviewed head: `574836f` (PR #71, diff `c58c952..574836f`). Reports: [standards](standards.md) · [quality](quality.md) ·
[performance](performance.md) · [security](security.md). QA runs after the registry rows for `/register`, `/login`
and `/more` are in (full ACs, D-021).

| Reviewer | Verdict | B | C | M | Minor | Info |
|----------|---------|---|---|---|-------|------|
| standards | REQUEST CHANGES | 0 | 0 | 1 | 5 | 3 |
| quality | REQUEST CHANGES | 0 | 0 | 2 | 5 | 4 |
| performance | REQUEST CHANGES | 0 | 0 | 1 | 2 | 2 |
| security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 3 |

## Fix list (developer, one pass), by severity

| # | ID | Sev | Where | Issue | Fix |
|---|----|-----|-------|-------|-----|
| 1 | STD-01 = QLT-01 | Major | `tests/e2e-harness/routes.test.ts:18-19` | Asserts every non-Diary row is a 404; the first Register / Log in / More row (and the README example) fails `npm test`; breaks AC-6 | Assert the status of the two not-found paths by name |
| 2 | QLT-02 | Major | `e2e/support/keyboard.ts:78-82` (`ringOf`) | Accepts any box-shadow and ignores outline colour; `outline:none` + `shadow-xs`, Tailwind `0 0 #0000`, and a 3 px transparent outline all pass as "visible ring" | Require a solid outline ≥ 2 px with a visible (non-transparent) colour per UX §8; add a fixture page with the three false-pass cases |
| 3 | PRF-01 | Major | `.github/workflows/ci.yml:83` | e2e job `timeout-minutes: 20`; NUT-17 master push took 18:49; +63 tests/browser ≈ +3.4 min | Split the master-push e2e into one job per browser (preferred). Note: NUT-18 raises the timeout to 35 as a stopgap first; merge it in and keep the split |
| 4 | PRF-03 | Minor | `e2e/a11y.spec.ts:19` | WebKit reached 27.9 s of 30 s | `test.slow()` for axe tests |
| 5 | QLT-03 | Minor | keyboard spec | No test proving it can fail | Add one (with #2 fixture) |
| 6 | QLT-04 | Minor | route check | Final URL checked before hydration | Re-check after the app-ready signal |
| 7 | QLT-05 | Minor | reachability check | Expected list built from the same query; nothing checked after the last Tab stop | Build the expected list independently (registry) and assert focus leaves/cycles correctly |
| 8 | QLT-06 | Minor | label helper | Not the true accessible name (README claims it is) | Use the accessibility tree / Playwright accessible name, or correct the README |
| 9 | QLT-07 | Minor | registry check | Accepts 3xx (can never pass) | Reject 3xx |
| 10 | STD-02 | Minor | `armFocusRecorder` (~58 lines), first keyboard test callback (~44) | Over 40 lines | Split or justify |
| 11 | STD-03 | Minor | several | Magic numbers/strings (`"__nutTransitions"` ×4, `slice(0, 20)`, 2 px, 1280×900) | Named constants |
| 12 | STD-04 | Minor | `e2e/support/axe.ts:3` | Types from transitive `axe-core` | Import from `@axe-core/playwright` or add the dev dependency deliberately |
| 13 | STD-05 | Minor | 3 places | phone360/site1440 pair repeated | One shared constant |
| 14 | STD-06 | Minor | `shell.ts` | Alias re-exports give two import paths | Single path |
| 15 | SEC-01 | Minor | `README.md:149`, `e2e/routes.ts:13-17`, `e2e/support/registry.ts:12-15` | `auth: true` documented as "opens signed in" before sign-in existed | Correct wording; saved session must use a synthetic user, env password, git-ignored folder |
| 16 | PRF-02 | Minor | — | CI cost linear in registry rows (31 screens planned); no CI time budget | Routed to solution-architect (RISK-014); no code change here |

Info items (STD-07..09, QLT-08..11, PRF-04/05, SEC-02..04) are in the reports; SEC-02 (every `auth: true` screen
turns away a signed-out visitor) should be done when the auth rows are added.

## Registry rows to add (full ACs, D-021)
- Now: `/register` rows + AC-4 Register tab order (NUT-17 merged to master as 8ff71a3).
- After NUT-18 merges: `/login`, `/more` rows + AC-4 Log in tab order, plus SEC-02 signed-out check for `auth: true`.
