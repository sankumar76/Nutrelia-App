# Consolidated review: NUT-255 + NUT-96 (DEF-045, DEF-023), PR #165

| Item | Value |
|------|-------|
| Stories | NUT-255 (DEF-045, WebKit axe loop timeout) and NUT-96 (DEF-023, NUT-15 heavy-loop timeouts with two workers) |
| PR / head | #165, `4bf4290403e730f9b2bb9a933666a84b877c6177` (base master `01f4dcf`) |
| G5 (orchestrator) | Lint 0 and tsc 0. Test-only diff (5 e2e specs). Developer's locked 3-engine run with 2 workers: 280 passed, 11 engine skips, 0 failed. PASS |
| Consolidated by | orchestrator, 2026-12-24 |

## Verdicts

| Reviewer | Verdict | Blocker | Critical | Major | Minor | Info | Report |
|----------|---------|---------|----------|-------|-------|------|--------|
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 2 | 4 | `standards.md` |
| quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 4 | `quality.md` |
| performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 1 | `performance.md` |
| security | APPROVE | 0 | 0 | 0 | 0 | 3 | `security.md` |
| **Total (before de-duplication)** | | **0** | **0** | **0** | **4** | **12** | |

## Findings, de-duplicated, by severity

| ID | Severity | Source IDs | Location | Finding | Disposition |
|----|----------|------------|----------|---------|-------------|
| C-01 | Minor | QLT-01, PRF-01 (age-gate part), STD-03 (Info), SEC-02 (Info) | `e2e/nut-19-qa-age-gate.spec.ts:28-34` | `test.slow()` covers the whole file, but only the AC8-07 axe cases have timing evidence. Scope it to that describe, or record the reason in DEF-023. | Follow-up issue; QA records the reason or the evidence in DEF-023 |
| C-02 | Minor | PRF-01 | `e2e/nut-19-qa-age-gate.spec.ts:31-33`, `e2e/nut-15-qa-banner-cookie.spec.ts:199-201`, `e2e/nut-15-qa-no-sideways-scroll.spec.ts:26-28` | A hung slow test now holds a worker 180 s with its retry (was 60 s). About 9 such hangs on one shard would hit the 20-minute CI job limit. Suggests a CI `globalTimeout` in `playwright.config.ts`. Estimate, not reproduced. | Follow-up chore issue (architect for the CI budget) |
| C-03 | Minor | STD-01 | branch `fix/NUT-255-NUT-96-heavy-loop-timeouts` | Test-only change, so the prefix should be `test/`. | Squash title: `test(e2e): bound heavy-loop specs with scoped slow() and an AC10 split (DEF-045, DEF-023) [NUT-255]` |
| C-04 | Minor | STD-02, QLT-02 (Info) | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:23`; `e2e/nut-15-qa-banner-cookie.spec.ts:196` | Comment says "9 to 45 pages or viewports"; the fluid sweep sets 49. | Follow-up issue |
| I-01 | Info | STD-05 | `docs/07-qa/test-plan.md:71` | The test plan says "Never raise timeouts to get green"; it should record the scoped `test.slow()` exception. | qa-engineer |
| I-02 | Info | STD-06 | `e2e/nut-19-age-gate.spec.ts:188` (not in the diff) | DEF-023 lists this test among its Firefox failures, and the PR does not address it. | qa-engineer settles it before NUT-96 closes |
| I-03 | Info | STD-04 | `e2e/nut-19-qa-age-gate.spec.ts` (501 lines) | Over the 400-line limit, pre-existing (494 at `01f4dcf`). | Existing tech debt |
| I-04 | Info | QLT-03 | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:34` | Test titles changed with the split. | QA inventory |
| I-05 | Info | QLT-04 | `e2e/nut-18-qa-shell.spec.ts:26-35`, `e2e/nut-18-login-a11y.spec.ts:24-27` | `test.slow()` does not apply to `beforeAll` user registration. | Noted residual |
| I-06 | Info | PRF-02, SEC-01 | `e2e/nut-18-qa-shell.spec.ts:236`, `e2e/nut-18-login-a11y.spec.ts:148` | A load-time slowdown up to about 3x in the axe flows would no longer fail these specs. Assertions unchanged. | Noted |
| I-07 | Info | QLT-05, SEC-03 | whole diff; `e2e/nut-15-qa-no-sideways-scroll.spec.ts:34` | Split used where possible; every `slow()` names its DEF; AC10 still covers 3 themes x 3 paths at the same widths; 243 assertions before and after. | Positive |

## Fix list for the developer

None before the story gate. No Blocker, Critical or Major finding. C-01, C-02 and C-04 go to GitHub follow-up issues. C-03 is handled by the squash title. I-01 and I-02 go to qa-engineer.

## Story gate inputs

- Reviews: all APPROVE or APPROVE WITH COMMENTS; 0 open Blocker, Critical or Major.
- QA: pending (`docs/07-qa/NUT-255-test-report.md`), including I-02 before NUT-96 closes.
- Rebuttal: none.
- Gate: auto-pass (lean rule) only if QA recommends ACCEPT with every condition passed and regression green; otherwise master.
