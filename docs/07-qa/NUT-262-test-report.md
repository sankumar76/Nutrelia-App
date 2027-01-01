# Test Report — NUT-262 (DEF-048): `js-yaml` 4.3.2 to 4.3.3, `npm audit` high

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `3bd84ebe989e1085d1c52028805026d698ef6e7a` on `fix/NUT-262-js-yaml-audit` (PR #181), base `c0fabac` |
| Environment | CI run 53039101847 (merge commit `e493c9d` of `3bd84eb` into `c0fabac`); local worktree at `3bd84eb` for `npm ls` and `npm audit` |
| Date | 2026-12-31 |
| **Recommendation** | **ACCEPT** |

## Summary
All the QA evidence that D-089 (2) asks for is in place, and DEF-048 is fixed on the PR head: 0 high or
critical audit findings, and Semgrep runs again. The diff is three lines of `package-lock.json`, all in
`node_modules/js-yaml`. No defects found. M4 (the first `master` push run) is still open until the merge.

## Verification Matrix (NUT-262 has no story ACs; the rows are the D-089 (2) evidence)
| ID | Criterion | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| E-1 | `npm ls js-yaml` shows only 4.3.3 or later | Dependency tree inspection | Pass | Run locally, exit 0: one copy, `js-yaml@4.3.3`, under `eslint@9.39.5` > `@eslint/eslintrc@3.3.7`. Same with `--all --package-lock-only` |
| E-2a | Control: `master` audit fails with 1 high | Control run (before the fix) | Pass | `master` push run 53026915804 (`c0fabac`), `security` job 164193599632: `js-yaml 4.0.0 - 4.3.2`, GHSA-2xrw-5p2q-h55j, "8 vulnerabilities (7 moderate, 1 high)", exit 1. Semgrep skipped |
| E-2b | Fix head passes with 0 high or critical | Same check after the fix | Pass | Run 53039101847, `security` job 164233876911: "7 moderate severity vulnerabilities", step success. Local `npm audit --audit-level=high` exit 0, 7 moderate |
| E-3a | CI lint green | CI job log | Pass: ESLint unaffected (see note) | `quality` job 164233877134: `eslint . && prettier --check .` succeeded |
| E-3b | Semgrep runs and passes | CI job log | Pass | `security` job 164233876911, `semgrep==1.188.0`: "Scan completed successfully", 74 rules on 361 files, 0 findings |
| E-4 | Regression evidence under D-063 (1)(2) | Full CI on the exact head | Pass | Run 53039101847, 4/4 jobs green on the first attempt |
| Scope | Lockfile only, no other package moves | Diff review | Pass | `git diff c0fabac 3bd84eb`: 1 file, +3 -3: `version`, `resolved`, `integrity` of `node_modules/js-yaml` |

**Note on lint (quality finding QLT-01).** Lint green shows that ESLint is unaffected. It does not show
that `js-yaml` 4.3.3 works under lint: the project uses the flat config (`eslint.config.mjs`, no
`.eslintrc*`), so, per QLT-01, lint never loads `js-yaml`.

## Automated Test Results
No test was added: the scope is the lockfile only, and the CI `npm audit --audit-level=high` step is the
regression guard. E-2a and E-2b show it failing before the fix and passing after it. No build, e2e or
unit test was run locally (D-063 (1)(2)).

| Suite (CI run 53039101847) | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Unit and integration (229 files) | `npm test` | 6518 | 6516 | 0 | 1 (+1 todo) | 184 s |
| E2E Chromium, shard 1 of 2 | Playwright | 792 | 791 | 0 | 1 | 5.6 min |
| E2E Chromium, shard 2 of 2 | Playwright | 801 | 791 | 0 | 10 | 5.7 min |

The `quality` job also passed `npm ci`, `prettier --check`, `tsc --noEmit`, the drift check, the build and
the build-trace check. Gitleaks passed in the `security` job. The e2e logs report no flaky test.

**The one skipped unit test** is `nut-11/ac1-ci-quality-loop` AC1-12 "the PR template is untouched". It is
skipped when `origin/master` is not reachable, which is the case in the shallow `quality` checkout of a PR
run. It is not caused by this change: PR #165 run 52200288291 has the same counts, and `master` push run
53026915804 runs it (6517 passed, 1 todo). The head changes nothing under `.github/`.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Security smoke (dependencies, secrets, static analysis) | — | `npm audit`, Gitleaks, Semgrep | Pass (E-2, E-3b) |
| Performance and accessibility | — | Not applicable: `js-yaml` is a development dependency, and no source or UI changed | n/a |

## Exploratory Testing
Charter: check that the bump cannot reach the application. `git grep js-yaml` at `3bd84eb` over `src`,
`tests`, `e2e`, `scripts` and `package.json` returns nothing. The tree has one copy, reached only through
ESLint. Nothing else to report.

## Defects
None found. DEF-048 (#179) is verified on the PR head; `master` is verified only after the merge.

## Residual Risks / Notes
- **M4 is open.** D-089 (2) and D-090 (3): the first `master` push run must be green in all 11 jobs with
  `npm audit` 0 and Semgrep run and passed; a G-02 WebKit failure with the DEF-047 signature is the one
  exception. PR CI ran Chromium only, so this report says nothing about WebKit or Firefox.
- The 7 moderate audit findings are the same count as on `master` and are out of scope (D-089 (2)).
- **For master:** D-089 (2) gives "ESLint loads `js-yaml` through `@eslint/eslintrc`" as the reason for the
  lint check. Per QLT-01 that does not hold under the flat config. Read the criterion as "ESLint unaffected".
