# Test Cases: NUT-255 (DEF-045) with NUT-96 (DEF-023), heavy-loop e2e specs time out at 30 s (test-only fix)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-23, design only: no code written, nothing run) |
| Defects | DEF-045 (Jira NUT-255, GitHub #157, Sev-4, test) and DEF-023 (Jira NUT-96, GitHub #75, Sev-4, test; scope extended by C61 / D-035 ruling 2 to four spec families) |
| Sprint plan | `docs/05-backlog/sprint-03-plan.md`, defect rows (test-only, no AC; the defects' "Expected Result" is the acceptance condition) |
| Developer branch | `fix/NUT-255-NUT-96-heavy-loop-timeouts` (base `01f4dcf`) |
| Based on | `docs/07-qa/defects/DEF-023-*.md`, DEF-045 (on `docs/NUT-1-status-sprint-02`), test plan section 10 ("never raise timeouts to get green"), `playwright.config.ts` (no `timeout` set: Playwright default 30 s; `fullyParallel: true`, `retries: 0` locally, 1 in CI) |
| Execution | Review wave, by QA, holding the team build/e2e lock. Machine quiet (no other agent building), memory guard respected |

## 0. What is under test

There is no product code. The thing to verify is a change to e2e specs, so the checks fall in two groups: (1) the change is what the defects allow and nothing else (static, cheap, run first), and (2) the specs now have real margin on all three engines.

| Family | Spec and test (base `01f4dcf`) | Why it is slow | Seen failing |
|--------|-------------------------------|----------------|--------------|
| F1 | `e2e/nut-18-qa-shell.spec.ts:231` "AC9-07 / AC9-08 ... axe, `<light\|dark>`, `<360\|1440>` px: default, empty errors, wrong credentials, password shown" (4 tests) | One test drives 4 states of `/login` and runs axe on each | WebKit, 27 to 35 s, even with 1 worker (DEF-045) |
| F2 | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:24` "AC10 ... `<light\|dark>`: Diary, not-found and unknown URL at every boundary width" (2 tests) | 3 paths x 9 widths (`BOUNDARY_WIDTHS`) = 27 page loads in one test | Firefox, WebKit, 2 workers (DEF-023) |
| F3 | `e2e/nut-15-qa-banner-cookie.spec.ts`, describe "AC9 the remembered menu state": AC9-03, AC9-07, AC9-08 (and the rest of the describe) | Reload, new tab, new context; 20 toggles; Back and Forward | Firefox (3), WebKit (4), 2 workers (DEF-023) |
| F4 | `e2e/nut-18-login-a11y.spec.ts:145` "has no axe violations, with and without errors showing" (1 test, 3 states) | Axe three times in one test | WebKit, 2 workers (DEF-023, C61) |
| F5 | `e2e/nut-19-qa-age-gate.spec.ts`: "two cases" (DEF-023, NUT-16 round 2). Candidate: AC8-07 axe loop over three Register states (`:459`, 6 tests: light/dark x 320/360/1440) | Three states, axe each | WebKit, 2 workers (DEF-023, C61) |

**Open point OP-1 (developer):** DEF-023 does not name the two `nut-19-qa-age-gate` cases. The developer states which two they fixed and from which log; if that cannot be shown, QA treats the whole file as F5 and applies PC-1 and PC-2 to every test in it.

## 1. Risk signals

| # | Signal | Why it matters | Cases |
|---|--------|----------------|-------|
| R-1 | **A split loses a step.** The four `/login` states are reached one after the other in one test (default, click Log in for empty errors, fill + show password + submit for wrong credentials). A test per state must reach its state alone; a missing click makes axe run on the wrong state and still pass | Silent loss of coverage | A1, A3, A6 |
| R-2 | **Timeout raised to get green** (a global `timeout` in `playwright.config.ts`, `--timeout` in CI or `package.json`, a file-level `test.setTimeout`) | Test plan section 10 and both defects forbid it; it hides the next regression | A4 |
| R-3 | **Assertion quietly weakened** while "moving" code: axe impact filter `["serious","critical","moderate"]` narrowed, F4's strict `violations toEqual([])` relaxed, the `withTags` list in F5 shortened, widths or paths dropped from F2, a `skip`, `fixme` or `test.fail` added | Defect "fixed" by testing less | A1, A2, A3 |
| R-4 | **More wrong-password submits.** F1 submits one wrong password per test (4 per engine run). A split that submits in two tests, or `--repeat-each`, raises the count against the same User ID and IP, which can hit the NUT-97 login lockout and make later login specs fail for a reason unrelated to timing | A fix that moves the failure to other specs | A7, B6 |
| R-5 | **More parallel tests, same shared database and user.** `fullyParallel: true`: more, smaller tests spread over both workers and run side by side on one signed-in user and one database | New interaction failures, only at 2 workers | B1, B5, B6 |
| R-6 | **Green on a quiet machine, red when loaded.** DEF-045's failure moved between instances of the same loop: the margin was the problem, not one case | Fix with a thin margin looks green once | B2, B3, B6 |
| R-7 | **Traceability and file limits.** Test titles carry AC IDs (rule 6.3); file-size lint limit (STD-19) can break when a spec grows; the NUT-18 source scan allows only the DEF `test.fail` marker | Lint or `npm test` red after a "test-only" fix | A3, A5 |
| R-8 | **Not test-only.** A change under `src/`, a config or a helper in `e2e/support/` that changes behaviour for other specs | Scope creep, hidden global effect | A4, A5 |

## 2. Pass criteria (from the defects' Expected Result and C61 condition)

| ID | Criterion | Source |
|----|-----------|--------|
| PC-1 | **Margin.** In a quiet-machine run, every test in F1 to F5 finishes in at most **two thirds of its effective timeout**: 20 s at the default 30 s; 60 s if the developer used `test.slow()` (90 s); 80 s at a scoped 120 s. Durations come from the JSON reporter, per engine | DEF-045 "well inside the 30 s test timeout"; see assumption A-1 |
| PC-2 | **Three engines, two workers.** `E2E_ALL_BROWSERS=true`, `--workers=2`, `--retries=0`, no `--timeout`: **two consecutive runs** of the five spec files, each with 0 failed, 0 timed out, 0 interrupted, in Chromium, Firefox and WebKit | DEF-023 expected result and C61 condition |
| PC-3 | **Three engines, one worker.** Same command with `--workers=1`: 0 failed, 0 timed out | DEF-045 repro, DEF-023 "alone on one worker" |
| PC-4 | **Assertions unchanged.** Every assertion of the base specs exists in the head specs, with the same expected values, over the same data (A1 to A3) | DEF-023 and DEF-045 fix text: "assertions unchanged" |
| PC-5 | **No global timeout change.** `playwright.config.ts`, `e2e/nfr/playwright.config.ts`, both workflows, `package.json` scripts and the shared e2e helpers are unchanged as far as any timeout goes; any `test.slow()` or `test.setTimeout` is scoped to the listed families and commented with the DEF numbers (A4) | Test plan section 10; DEF-045 "do not raise the global timeout" |
| PC-6 | **Test-only diff.** No file under `src/`, `prisma/`, `messages/` or `package*.json` changes; the diff is `e2e/**` (and at most a defect or doc line) | Sprint plan rows "test-only" |
| PC-7 | **CI.** The PR's three browser jobs are green on the head commit, and the CI report shows no "flaky" (passed on retry) entry for F1 to F5, because CI runs with 1 retry | C61: "pass in the master 3-engine CI run" |
| PC-8 | **No regression.** Full suite on three engines at 2 workers, `--retries=0`: no failure that is not in the base run; passed count equals base passed plus the number of tests the split added (B5) | Test plan section 7 |

## 3. Static checks (no browser; run first, minutes)

Command base for all: `git diff origin/master...HEAD` on the developer's head.

| ID | Check | Method | Expected | Risk |
|----|-------|--------|----------|------|
| A1 | **Assertions unchanged.** List every removed line in the five specs that contains `expect`, `toEqual`, `toBe`, `toHaveText`, `toContainText`, `toBeVisible`, `toBeLessThanOrEqual`, `.poll`, `AxeBuilder`, `withTags`, `filter(` | Read the full diff. For each removed assertion find its added twin: same matcher, same expected value, same message, same filter. Moved or re-indented is fine; wrapped in a helper is fine if the helper body is identical | No removed assertion without an identical twin. Axe impact filter in F1 is still `serious`, `critical`, `moderate`; F4 still expects `[]` for **all** violations; F5 still filters `serious` and `critical` with tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`; strings "That ID or password is not right", and F1's alert checks are present | R-1, R-3 |
| A2 | **Data unchanged.** The sets iterated: F1 themes {light, dark} x widths {360, 1440}; F2 themes x paths {Diary, `/diary/not-a-date`, `/qa-missing-nut15`} x `BOUNDARY_WIDTHS` (9: 320, 360, 767, 768, 1023, 1024, 1440, 1920, 2560); F5 themes x {320, 360, 1440} x 3 states; F4 3 states | Compare the case tuples in base and head | Each (theme, path/width, state) tuple of the base is executed exactly once in the head: F1 16 state-runs, F2 54 page loads, F4 3 states, F5 54 state-runs | R-3 |
| A3 | **Inventory by `--list`.** `E2E_ALL_BROWSERS=true npx playwright test --list <5 files>` on base and on head | Map each base title to its head title or titles. Every head title keeps its AC IDs. Count base N, head M; the developer states M - N | Every base AC ID still appears in a title; no base title disappears without a mapped successor; no `skip`, `fixme`, `test.fail` added (the existing DEF-012 `test.fail` in F2 AC10-04 stays as it is) | R-1, R-3, R-7 |
| A4 | **No global timeout.** `git diff origin/master...HEAD --stat` must not list `playwright.config.ts`, `e2e/nfr/playwright.config.ts`, `.github/workflows/*`, `package.json`, `e2e/global-setup.ts`. `git grep -nE "timeout|setTimeout|test\.slow|globalTimeout"` over the diff | Read each added hit | No `timeout` key added to any config; no `--timeout` added to a script or workflow; no change to `expect.timeout`. Any `test.slow()` or `test.setTimeout(n)` sits inside a `describe` or `test` of F1 to F5 (precedent: `nut-15-qa-banner-cookie.spec.ts:38`, scoped `120_000` in a hook), n at most 120_000, comment names DEF-045 or DEF-023. No `{ timeout: ... }` option raised on any locator, `expect` or `expect.poll` in the five files or in the helpers they call (`e2e/support/*`) | R-2, R-8 |
| A5 | **Gates.** `npm run lint` (ESLint, Prettier, file-size rule STD-19), `npx tsc --noEmit`, `npm test` (includes the NUT-17 and NUT-18 source scans of e2e files) | Run on the head commit, LF checkout (test plan section 7) | All green | R-7 |
| A6 | **Mutation proof, one per family** (scratch clone under the scratchpad, never pushed; production build of the mutant). F1: in the scratch clone's `src`, break the accessible name of the Log in password field only while an error alert is showing (for the empty-errors state), and separately only after a failed sign-in (for the wrong-credentials state); each mutant must fail the test of its own state. F2: add `body { min-width: 2000px }` to `globals.css`. F3: make the menu-state cookie write wrong on the second toggle. F4 and F5: the same error-state accessible-name mutant on `/login` and `/register` | Run only the touched specs, WebKit or Chromium | Each mutant turns **at least one test of its family red** and, for F1 and F4/F5, **the test of each state** is red when only that state is broken (proof R-1 is closed). Mutant removed afterwards | R-1 |
| A7 | **Wrong-password submits.** Count the submits of a wrong password per spelling in the head F1 and F4 | Read the diff | Per engine run no more than in the base (F1: 4 submits of the same wrong password from the same User ID, F4: 1). If more, B6 must show no login lockout message in any spec | R-4 |

## 4. Execution on the machine (review wave)

Prerequisites: head commit built (`npm run build`), private migrated database, team lock held, memory guard (pause below 2 GB commit). `APP_ENV=ci`, no `--timeout` anywhere. Reporter: `--reporter=json` to `.claude/tmp/` for durations. Files: the five specs of section 0 (plus the whole of `nut-19-qa-age-gate.spec.ts` if OP-1 is not answered).

| ID | Check | Command shape | Pass |
|----|-------|---------------|------|
| B1 | **Headline, 2 workers, three engines, twice** | `E2E_ALL_BROWSERS=true npx playwright test <files> --workers=2 --retries=0 --reporter=json`, run twice in a row, machine quiet | PC-2. Record per run: passed, skipped, failed, timed out. Skips equal the base skips of the same files (documented engine limits only) |
| B2 | **Margin (PC-1)** from the B1 JSON | List the 5 slowest tests per engine and the longest per family; compare with the base durations of the same spec (DEF-045: 27 to 35 s in WebKit) | Every test within PC-1. Between 60 and 67 % of the effective timeout is a note for the report; above 67 % fails PC-1 |
| B3 | **One worker** | Same as B1 with `--workers=1`, once | PC-3 |
| B4 | **Before picture** (optional, evidence for the report): the base commit, WebKit only, F1 and F2, 2 workers, same machine | `git worktree` of `01f4dcf` or the developer's merge-base | Only informative: shows the failure or the long durations the fix removes. Not a pass criterion |
| B5 | **Full regression, three engines, 2 workers, `--retries=0`** | `E2E_ALL_BROWSERS=true npm run test:e2e -- --workers=2 --retries=0` | PC-8. Passed(head) = passed(base) + (M - N from A3) x engines; the only failures allowed are those already known and ruled (list from the base run or the Sprint 2 regression), none in F1 to F5 |
| B6 | **Flake probe, slowest engine** | `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit npx playwright test <files> --workers=2 --retries=0 --repeat-each=3` | 0 failed, 0 timed out in 3 repeats of every test (DEF-045 failed in a different instance each run). No "locked" or throttle message in any failure (R-4, R-5) |
| B7 | **Loaded machine, information only** | B1 with `--workers=4` on one engine (the load at which test plan section 10 says timeouts appear) | No pass criterion. Record the result so the next regression knows the margin; a failure here is not a defect of this fix |
| B8 | **CI** (PC-7) | PR check runs, three browser jobs, head commit; open the report | All green; no flaky mark on F1 to F5 |
| B9 | `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` | as A5 | green |

## 5. Verdict rules

- **ACCEPT** when PC-1 to PC-8 all hold, A6 shows each family still catches a fault, and the developer's Fix & Verification rows in DEF-045 and DEF-023 can be completed.
- **REJECT** (Sev-4 defect stays open) on any of: an assertion without a twin (A1), a tuple of A2 missing, a skip, `fixme` or `test.fail` added, a global timeout or a CLI `--timeout` (A4), a non-e2e file changed (PC-6), a timeout or failure in a clean B1 run, or PC-1 exceeded on any engine.
- On ACCEPT: QA fills "Verified" in both defect files, comments and closes NUT-255 and NUT-96 and GitHub #157 and #75 (C61: the fix is due before G8), and records the result in the Sprint 3 regression.

## 6. Assumptions and open points

| ID | Item | Owner |
|----|------|-------|
| A-1 | "Well inside the 30 s timeout" is read as two thirds of the effective timeout (PC-1). If the product owner wants a different margin, QA changes only the number | qa-engineer, product-owner to confirm |
| A-2 | DEF-023 offers `test.setTimeout(120_000)` per describe as an alternative to splitting; test plan section 10 says never raise timeouts to get green. QA reads both consistently: a **scoped, commented** per-describe timeout is the fix the defect names and passes A4; a **global** one never does. A split is preferred because the margin then holds by construction. A scoped timeout still has to pass PC-1 against its own limit | master if disputed |
| OP-1 | Names of the two `nut-19-qa-age-gate` cases of DEF-023 | developer |
| OP-2 | The defect says 35 tests, 32 passed, 2 skipped for `nut-18-qa-shell.spec.ts`; the Jira text says 34 and 31. QA takes the base counts from its own `--list` and run (A3, B1), not from either text | qa-engineer |
| OP-3 | The F3 list names AC9-03, AC9-07, AC9-08; DEF-023 also says "several AC9 cases". QA runs and judges the whole describe | qa-engineer |

## 7. Not covered here

Product behaviour of the shell, login and register pages (covered by their own stories and unchanged by this fix), CI duration (RISK-014 is tracked elsewhere), and NUT-224 / NUT-225 specs.
