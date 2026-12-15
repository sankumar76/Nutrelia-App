# Sprint 1 regression (NUT-1)

| Field | Value |
|-------|-------|
| Scope | All nine Sprint 1 stories, NUT-11 to NUT-19, as integrated on `master` |
| Commit under test | `0879e4b` (`master`, NUT-16 squash-merge, PR #71); `sprint/01` equals `master` at this commit |
| Run by / date | qa-engineer, 2026-12-15 |
| Branch | `qa/NUT-1-sprint-01-regression` (from `origin/master`) |
| Result | **Application code: local checks green. Sprint regression NOT green: M4 (master push run 49478333992) is RED, see section 2. DEF-025 (Sev-2) is open.** |

## 1. Local checks (application code, `0879e4b`)
Machine: Windows 11 development machine, shared and low on memory. Dependencies unchanged since the previous QA branch, so no `npm ci`. Full output kept in `.claude/tmp/` of the QA worktree (git-ignored): `s1-reg-lint.log`, `s1-reg-tsc.log`, `s1-reg-test.log` (D-035 ruling 3).

| Check | Command | Result |
|-------|---------|--------|
| Lint | `npm run lint` (ESLint + Prettier check) | Pass, exit 0. "All matched files use Prettier code style!" |
| Type check | `npx tsc --noEmit` | Pass, exit 0, no output |
| Unit, integration and acceptance | `npm test` (`vitest run --coverage`) | **Pass, exit 0: 140 of 140 files passed; 3,146 tests passed, 2 todo (3,148); 0 failed; 361.5 s.** Coverage: statements 98.45 % (318/323), lines 99.26 % (269/271). The 2 `it.todo` are the dormant checks listed in the story reports (test-plan section 9) |
| Build | `npm run build` | **Not run locally.** The build is covered by the `quality` job in CI on the same commit (green in run 49478333992); a local build would need the shared lock and memory the machine does not have. Stated as a skipped check, not a pass |
| e2e | `npm run test:e2e` | **Not run locally** (low memory; CI covers three engines on the same commit). Story-level e2e results are recorded in `NUT-11-test-report.md` to `NUT-19-test-report.md` |

An orphaned Vitest process of mine collided with the first `npm test` attempt (the coverage directory is single-user); I stopped it and re-ran. The numbers above are from the clean second run, with no other change.

## 2. CI on `0879e4b`: master push run 49478333992 (three engines, RISK-018)

| Job | Result | Source |
|-----|--------|--------|
| `quality` | success | `gh run view 49478333992` |
| `security` | success | same |
| `e2e (chromium)` | success | same |
| `e2e (firefox)` | **failure, before any test runs** | same |
| `e2e (webkit)` | **failure, before any test runs** | same |

**M4 on `0879e4b` is red.** Cause: `e2e/global-setup.ts:18` always calls `chromium.launch()`, but the per-browser matrix from NUT-16 installs only that job's browser (`.github/workflows/ci.yml`, "Install Playwright browsers": `$E2E_BROWSER`). Firefox and WebKit jobs fail with `browserType.launch: Executable doesn't exist at .../chromium_headless_shell-1255/...`. PR CI runs Chromium only and could not catch it. The global setup itself comes from NUT-17 (`8ff71a3`); the matrix that exposed it comes from NUT-16. Logged as **DEF-025, Sev-2, test/CI type** (Jira NUT-112, GitHub #89), under D-022 / D-035 M4. The developer is fixing it forward on `fix/NUT-16-global-setup-browser`.

Consequences for this report:
- Firefox and WebKit have **no CI evidence on `0879e4b`**. The local counts in section 1 stay valid for the application code (nothing in the failing path changes application behaviour), but they do not cover browser behaviour.
- **The Sprint 1 regression will be re-based on the fix-forward commit** (verify DEF-025 there, then re-run the checks in section 1 and read the three-engine master push run on that commit). The commit named in the Sprint 1 review package must be one whose push run is green (D-035 M4).
- The DEF-023 condition (a second identical WebKit 30 s timeout in the M4 run makes it a known failure) cannot be evaluated on this run, because WebKit never reached a test. It carries over to the fix-forward push run.
- The run id and the final result of 49478333992 were reported by the orchestrator; CI results are to be recorded by the orchestrator in the Sprint 1 review package.

## 3. Story status (from the story test reports)

| Story | Title | QA recommendation | Open defects at that report |
|-------|-------|-------------------|-----------------------------|
| NUT-11 | Project setup and CI | ACCEPT (round 2, 8/8 AC) | none open now (DEF-001 closed) |
| NUT-12 | Prisma, Neon, first migration | ACCEPT (round 2, 8/8 AC) | none (DEF-002, DEF-003 closed) |
| NUT-13 | Email transport, outbox page | ACCEPT (round 2) | DEF-016 (Sev-3, deferred C40) |
| NUT-14 | Design tokens, base components | ACCEPT (9/9 AC) | DEF-004, DEF-006, DEF-007, DEF-008 fixed; DEF-005 open (Sev-3, C29) |
| NUT-15 | Responsive shell, empty Diary | ACCEPT with conditions (round 2) | DEF-011, DEF-012 open (C36, C37) |
| NUT-16 | Four-width checks, a11y baseline | ACCEPT (7/7 AC, 3 engines) | none from the story; R-1 waiver, see section 4 |
| NUT-17 | Register, password rules, strength meter | ACCEPT (round 2, 10/10 AC) | none open now (DEF-019, DEF-021 closed/verified) |
| NUT-18 | Log in, log out | ACCEPT (10/10 AC) | DEF-023 (Sev-4, test) |
| NUT-19 | 18+ gate on date of birth | ACCEPT (9/9 AC) | none (DEF-022 closed) |

All nine stories are on `master`. No story report was re-opened by this run.

## 4. Open defects across Sprint 1 by severity (as of this report)

| Sev | ID | Title (short) | Type | Tracking | Condition / owner |
|-----|----|---------------|------|----------|-------------------|
| **Sev-1** | none | | | | |
| **Sev-2** | **DEF-025** | master push run red: Firefox and WebKit e2e fail in global setup (`chromium.launch()`) | Test / CI | NUT-112, #89 | **Blocks further merges (D-022).** Developer fixes on `fix/NUT-16-global-setup-browser`; QA verifies on the fix commit |
| Sev-3 | DEF-005 | Toast timer not paused by keyboard focus (WCAG 2.2.1) | Product | NUT-77 / #37 | Deferred, C29: AC of the first story that raises a toast in a user-facing screen (the LOG Undo story at the latest). `test.fail` marker "AC3-14 DEF-005" |
| Sev-3 | DEF-011 | Bad-date 404 page empty in the server HTML | Product | NUT-84 / #52 | Deferred, C36: STORY-01.08 story gate; **blocks G8**; void if F4 fixes it. `test.fail` marker |
| Sev-3 | DEF-016 | Closed `/dev/outbox` answers 200 to an RSC request | Product | NUT-87 / #56 (and #49) | Deferred, C40: STORY-01.08 ACs next to C36 |
| Sev-4 | DEF-012 | Long unbroken text widens the page | Product (latent) | NUT-85 / #53 | Deferred, C37: first story that renders user text in `main`; **blocks G8**. `test.fail` marker AC10-04 |
| Sev-4 | DEF-023 | 30 s load timeouts under two workers: `nut-15-qa-no-sideways-scroll`, `nut-15-qa-banner-cookie`, `nut-18-login-a11y`, `nut-19-qa-age-gate` | Test | NUT-96 / #75 | Scope extended 2026-12-15 (C61). Fix (`test.slow()` or split loops, assertions unchanged) due before G8. If the same timeout appears twice in a master push run, D-023 makes it a known failure and D-022 stops merges |
| Sev-4 | DEF-020 | NUT-14 theme-switch spec toggles the class before hydration | Test | NUT-93 / #66 | The fix is on `master` (`e2e/nut-14-qa-tokens-theme.spec.ts` lines 257 and 283 wait for hydration); the defect file still says "pending merge" and its Jira/GitHub items are open. Housekeeping: verify in the fix-forward run, then close |

Closed or verified in Sprint 1: DEF-001, 002, 003, 004, 006, 007, 008, 009, 010, 013, 014, 015, 017, 019, 021, 022, 024 (DEF-018 was never used).

Other open items that gate G8, not defects:
- **R-1 waiver (C60, D-035 ruling 1):** `R1_LINE_GAP_PATHS` and `R1_ARIA_GAP_PATHS` hold `/register` and `/login`; NUT-107 and NUT-108 remove them. **G8 is blocked while either set is non-empty.** QLT-18 (Minor), QLT-19 (Info), PRF-02 (Minor) are tracked in #88.
- Human checks before G8: H-01 to H-04 and the screen-reader pass (AC4-10). H-05 passed on 2026-12-15 (NUT-16 report); H-02 passed on 2026-12-15 (NUT-19 report).
- C38 (DEF-013 closure): DEF-013 is closed.

## 5. Recommendation
**Do not close the Sprint 1 regression on `0879e4b`.** Local lint, type check and the 3,146 unit/integration/acceptance tests are green, but the three-engine master push run is red (DEF-025, Sev-2), so Firefox and WebKit are unverified on this commit. Re-base on the fix-forward commit: verify DEF-025, re-run lint, `tsc` and `npm test`, confirm a green master push run on all five jobs, and record that commit in the Sprint 1 review package. No Sev-1 is open; the only open Sev-2 is DEF-025.
