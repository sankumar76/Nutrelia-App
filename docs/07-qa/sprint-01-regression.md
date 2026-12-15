# Sprint 1 regression (NUT-1)

| Field | Value |
|-------|-------|
| Scope | All nine Sprint 1 stories, NUT-11 to NUT-19, as integrated on `master` |
| Commit under test | `e3c4df7` (`master`: NUT-16 squash `0879e4b`, then DEF-025 fix-forward `b4a02aa` (PR #90, NUT-112), then DEF-026 fix-forward `e3c4df7` (PR #92, NUT-113)); `sprint/01` equals `master` at this commit |
| Run by / date | qa-engineer, 2026-12-15 |
| Branch | `qa/NUT-1-sprint-01-regression` (merged with `origin/master` at `e3c4df7`) |
| Result | **GREEN. M4 (D-035) is met: master push run 49495335035 on `e3c4df7` passed all five jobs, and Firefox and WebKit ran in full for the first time after the NUT-16 split. No Sev-1 or Sev-2 defect is open. Sprint 1 is not closed for G8: human checks and the two R-1 / G8-blocking conditions below are still open.** |

## 1. CI on `e3c4df7`: master push run 49495335035 (three engines, RISK-018)

Source: `gh run view 49495335035` and the job logs, read 2026-12-15. Playwright config is the CI one (2 workers, no retries; "retry #" appears 0 times in any e2e log).

| Job | Result | Time | Counts |
|-----|--------|------|--------|
| `quality` (lint, `tsc`, unit and acceptance with coverage, build) | success | 3m40s | Prettier and ESLint clean; `tsc` clean; Vitest **141 of 141 files, 3,155 tests passed, 2 todo (3,157), 0 failed**, coverage statements 98.45 %, lines 99.26 %; `npm run build` compiled; `npm audit` 0 vulnerabilities |
| `security` (Gitleaks) | success | 40s | job green (the action fails on a leak); SARIF artifact `gitleaks-results.sarif` |
| `e2e (chromium)` | success | 8m09s | 1,237 tests: **1,226 passed, 11 skipped, 0 failed** (6.9 min) |
| `e2e (webkit)` | success | 11m11s | 1,237 tests: **1,030 passed, 207 skipped, 0 failed** (9.8 min) |
| `e2e (firefox)` | success | 16m17s | 1,237 tests: **1,061 passed, 176 skipped, 0 failed** (15.0 min) |

Every engine plans the same 1,237 tests; the skip counts differ per engine (11, 207, 176). I did not break the skips down by reason in this run.

### 1.1 The seven WebKit tests from DEF-026
All seven pass in `e2e (webkit)` on `e3c4df7` (each shows a tick in the job log):
- `e2e/keyboard.spec.ts:26`, Register at 360 px and at 1440 px (2)
- `e2e/keyboard.spec.ts:165`, "a native date field is one stop, however many presses it takes to cross" (1)
- `e2e/nut-16-qa-keyboard.spec.ts:106`, `/register` at 360 px and 1440 px, light and dark (4)

Caveat on part (b) of DEF-026 (the product ring on Date of birth): this proves the ring in Playwright WebKit on Linux. It is not a real Safari. That check is still open (section 5).

### 1.2 DEF-023 family (30 s load timeouts under two workers)
**Did not recur.** No "Test timeout of ... exceeded" and no test failure in any of the three e2e jobs, including the WebKit specs named in DEF-023 (`nut-15-qa-no-sideways-scroll`, `nut-15-qa-banner-cookie`, `nut-18-login-a11y`, `nut-19-qa-age-gate`). The one "exceeded" string in the logs is the server line `Body exceeded 1 MB limit` in the Chromium job, which is the server output of the over-1-MB replay check in `nut-17-qa-replay.spec.ts`, not a test timeout. Per D-035 (2) and C61, DEF-023 stays a Sev-4 test defect (fix due before G8), not a known failure: it did not appear twice in a CI-representative run.

### 1.3 Expected-failure markers (`test.fail`) show as a cross, and count as passed
Each engine shows 6 to 9 crosses in the log. These are the `test.fail` markers failing as designed, and Playwright counts them as passed:
- `required-fields.spec.ts:38` and `:47`, Register and Log in (4 per engine): the R-1 waiver, D-035 (1), C60.
- `nut-14-qa-toast.spec.ts:336` AC3-14, DEF-005 (1 per engine).
- `nut-15-qa-no-sideways-scroll.spec.ts:77` AC10-04, DEF-012 (1 per engine).
- Chromium only, 3 more: `nut-13-qa-gate.spec.ts:180` D4 and D5 (DEF-016, 2) and `nut-15-qa-routes.spec.ts:169` `/diary/not-a-date` (DEF-011, 1).

These markers flip to red the day the defect or waiver is fixed, as intended.

## 2. Local checks (application code, `0879e4b`)
Run earlier today on the QA machine (Windows 11, shared, low on memory). Application code is unchanged since then, apart from the one CSS rule added in PR #92 (`input[type="date"]:focus-within` in `src/app/globals.css`) and the e2e harness changes in PRs #90 and #92. The CI `quality` job on `e3c4df7` (section 1) covers those, so the local run is kept as an independent second source, not as the evidence for `e3c4df7`. Full output was kept in `.claude/tmp/` of the QA worktree (git-ignored), D-035 ruling 3.

| Check | Command | Result on `0879e4b` |
|-------|---------|---------------------|
| Lint | `npm run lint` | Pass, exit 0 |
| Type check | `npx tsc --noEmit` | Pass, exit 0 |
| Unit, integration, acceptance | `npm test` (`vitest run --coverage`) | Pass: 140 of 140 files, 3,146 tests passed, 2 todo (3,148), 0 failed; coverage statements 98.45 %, lines 99.26 % |

Difference to CI on `e3c4df7`: 141 files and 3,155 tests, that is +1 file and +9 tests, which is `tests/e2e-harness/global-setup-browser.test.ts` (DEF-025 fix) plus the AC7-01b pin (DEF-026 fix). The 2 todo are the same dormant checks (test-plan section 9).

Not run locally, on purpose (memory at WARN, instruction of the orchestrator): `npm run build` and `npm run test:e2e`. Both are covered by CI on `e3c4df7`: the build in the `quality` job, e2e on three engines. This is a skipped local check, not a local pass.

## 3. Story status (from the story test reports)

| Story | Title | QA recommendation | Open defects at that report |
|-------|-------|-------------------|-----------------------------|
| NUT-11 | Project setup and CI | ACCEPT (round 2, 8/8 AC) | none open now (DEF-001 closed) |
| NUT-12 | Prisma, Neon, first migration | ACCEPT (round 2, 8/8 AC) | none (DEF-002, DEF-003 closed) |
| NUT-13 | Email transport, outbox page | ACCEPT (round 2) | DEF-016 (Sev-3, deferred C40) |
| NUT-14 | Design tokens, base components | ACCEPT (9/9 AC) | DEF-004, DEF-006, DEF-007, DEF-008 fixed; DEF-005 open (Sev-3, C29) |
| NUT-15 | Responsive shell, empty Diary | ACCEPT with conditions (round 2) | DEF-011, DEF-012 open (C36, C37) |
| NUT-16 | Four-width checks, a11y baseline | ACCEPT (7/7 AC, 3 engines); **M4 met on `e3c4df7`** | none from the story; R-1 waiver, see section 5 |
| NUT-17 | Register, password rules, strength meter | ACCEPT (round 2, 10/10 AC) | none open now (DEF-019, DEF-021 closed) |
| NUT-18 | Log in, log out | ACCEPT (10/10 AC) | DEF-023 (Sev-4, test) |
| NUT-19 | 18+ gate on date of birth | ACCEPT (9/9 AC) | none (DEF-022 closed) |

All nine stories are on `master`. No story report was re-opened by this run.

## 4. Open defects by severity (as of `e3c4df7`)

| Sev | ID | Title (short) | Type | Tracking | Condition / owner |
|-----|----|---------------|------|----------|-------------------|
| **Sev-1** | none | | | | |
| **Sev-2** | **none** | DEF-025 and DEF-026 are Closed (verified on run 49495335035) | | | |
| Sev-3 | DEF-005 | Toast timer not paused by keyboard focus (WCAG 2.2.1) | Product | NUT-77 / #37 | Deferred, C29: AC of the first story that raises a toast in a user-facing screen (the LOG Undo story at the latest). `test.fail` marker AC3-14 |
| Sev-3 | DEF-011 | Bad-date 404 page empty in the server HTML | Product | NUT-84 / #52 | Deferred, C36: STORY-01.08 story gate; **blocks G8**; void if F4 fixes it. `test.fail` marker |
| Sev-3 | DEF-016 | Closed `/dev/outbox` answers 200 to an RSC request | Product | NUT-87 / #56 (and #49) | Deferred, C40: STORY-01.08 ACs next to C36 |
| Sev-4 | DEF-012 | Long unbroken text widens the page | Product (latent) | NUT-85 / #53 | Deferred, C37: first story that renders user text in `main`; **blocks G8**. `test.fail` marker AC10-04 |
| Sev-4 | DEF-023 | 30 s load timeouts under two workers (four NUT-15, 18, 19 specs) | Test | NUT-96 / #75 | Did not recur in run 49495335035. Fix (`test.slow()` or split loops, assertions unchanged) due before G8 |
| Sev-4 | DEF-020 | NUT-14 theme-switch spec toggles the class before hydration | Test | NUT-93 / #66 | The fix is on `master` (hydration waits in `e2e/nut-14-qa-tokens-theme.spec.ts`) and the theme-switch specs show no failure on any engine in run 49495335035. The defect file still says "pending merge" and its Jira and GitHub items are open: **housekeeping, not done in this run (not asked); recommend closing it** |

Closed or verified in Sprint 1: DEF-001, 002, 003, 004, 006, 007, 008, 009, 010, 013, 014, 015, 017, 019, 021, 022, 024, **025, 026** (DEF-018 was never used).

Counts: Sev-1 0, Sev-2 0, Sev-3 3, Sev-4 3 (DEF-020 included).

## 5. Still open before G8 (not defects)

- **R-1 waiver (C60, D-035 ruling 1):** `R1_LINE_GAP_PATHS` and `R1_ARIA_GAP_PATHS` hold `/register` and `/login`; NUT-107 and NUT-108 remove them. **G8 is blocked while either set is non-empty.** QLT-18 (Minor), QLT-19 (Info), PRF-02 (Minor) are tracked in #88.
- **Deferred conditions that block G8:** C36 (DEF-011) and C37 (DEF-012), see section 4.
- **Human checks (Santhosh), none has a result yet unless stated:**
  - **Safari on a real Apple device: the Date of birth focus ring on `/register` (D-036).** Required before G8. Playwright WebKit on Linux is the only evidence so far.
  - **NUT-16 H-01 to H-04** (no sideways slide when narrowing Register and Log in; dark-mode error text readable; VoiceOver or NVDA pass including "Skip to main content" first, which is also AC4-10; "Reduce motion" respected). H-05 passed 2026-12-15.
  - **NUT-19 H-01 and H-03.** H-02 passed 2026-12-15 (native date picker on a real phone).
  - **C23 (NUT-12 hosted checks H-01 to H-09, with C19, QLT-10 and SEC-12):** open since the NUT-12 gate; evidence belongs in the Sprint 1 review package.

## 6. Recommendation
**ACCEPT the Sprint 1 regression on `e3c4df7`.** Master push run 49495335035 is green on all five jobs; WebKit (1,030 passed, 0 failed) and Firefox (1,061 passed, 0 failed) ran in full, the seven DEF-026 tests pass, and the DEF-023 timeouts did not recur. DEF-025 and DEF-026 are verified and closed; no Sev-1 or Sev-2 defect is open. The commit named in the Sprint 1 review package is `e3c4df7`. G8 stays blocked by the R-1 waiver sets, C36 and C37, DEF-023's fix, and the human checks in section 5, in particular Safari for Date of birth (D-036).
