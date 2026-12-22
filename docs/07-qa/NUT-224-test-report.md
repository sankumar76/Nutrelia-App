# Test Report: NUT-224 (DEF-043, C101) WebKit timing races in NUT-17 AC2-07 and NUT-14 AC3-12

| Field | Value |
|-------|-------|
| Tester | qa-engineer (independent check: the fix was authored by another QA run) |
| Build / commit | PR #150, head `b0cfd97d794521fe9ce5bb28215f4c55c170f44f` on `fix/NUT-224-webkit-race-specs` (one commit, two files, base = current `origin/master` `66fddf9`) |
| Environment | Evidence review only. No new e2e run (D-067 lock order: NUT-225, then C101). The author's runs: worktree `wt-s2-fix224`, `locked3.sh` hold, private database `nutrelia_e2e_qa224`, port 3524, `APP_ENV=ci`, `--workers=1 --retries=0`, Windows 11 |
| Date | 2026-12-22 |
| Test design | None new. The tests under check are the two existing specs; defect doc DEF-043 (on `083b037`, NUT-116's branch) is the baseline |
| **Recommendation** | **ACCEPT (PASS)**, with one condition that is not QA's to waive: PR CI `e2e (chromium 1/2)` and `(chromium 2/2)` must finish green before the merge (still running when this was written; `quality` and `security` are green) |

## 1. Summary
The PR changes two e2e specs and no `src/`. Both fixes replace an instant read with a wait for the state, keep the same assertion and the same expected value, and add no sleep, skip, fixme, retry or timeout change. The author's WebKit x10 run (520 of 520), Chromium (52 of 52) and Firefox (52 of 52) check out from the raw JSON: zero flaky, zero retried, zero skipped, and both target tests ran 10 times on WebKit. The tested files are byte-identical to the commit. A real defect would still fail each test (section 3). The proof is by repeat count on a race that failed 1 in 5, so its statistical power is limited; the fix is justified by cause, not by the count alone (section 5).

## 2. Evidence check (C101 criteria: wait for state, wait for hydration, no assertion weakened, proven by `--repeat-each` on WebKit)
| # | Check | Method | Result |
|---|-------|--------|--------|
| E1 | Counts, Chromium | `qa224-chromium.json` `stats` and a walk of every spec/test/result | expected 52, unexpected 0, flaky 0, skipped 0. 52 results, 0 with `retry > 0`, `errors: []` |
| E2 | Counts, Firefox | `qa224-firefox.json` | expected 52, unexpected 0, flaky 0, skipped 0. 52 results, 0 retried, `errors: []` |
| E3 | Counts, WebKit x10 | `qa224-webkit10.json` | expected 520, unexpected 0, flaky 0, skipped 0. 520 results, 0 tests with more than one result, 0 with `retry > 0`, `errors: []`. 52 distinct specs, every one with exactly 10 runs |
| E4 | Run settings recorded in the JSON itself | `config.workers`, `projects[].retries`, `projects[].repeatEach` | workers 1, retries 0 in all three files. `repeatEach` 10 in the WebKit file, 1 in the other two. So `--workers=1 --retries=0` and `--repeat-each=10` are shown by the tool's own output, not only by the shell script |
| E5 | Both target tests ran 10 times on WebKit | per-title tally | NUT-17 AC2-07 "show/hide changes no message and the typed value stays as typed": 10 runs, 10 expected. NUT-14 AC3-12 "the form has autocomplete attributes and no placeholder-only labels": 10 runs, 10 expected. (The other AC3-12 test, "an invalid field shows a linked, announced message", is not changed by the diff; it also ran 10 of 10.) Per-run durations of the two targets: 1.4 s to 2.6 s |
| E6 | Chain log agrees | `qa224-chain.log` | `52 passed (2.0m)`, `52 passed (7.5m)`, `520 passed (31.1m)`, then `CHAIN DONE 11:58:21` and `[locked3] exit 0`. Steps before the browsers: `prisma migrate deploy` (6 migrations), `npm run build`, `npx tsc --noEmit`, `eslint` + `prettier --check` on both specs, all passed (no non-zero exit; the chain exits on the first failure) |
| E7 | Tested tree equals `b0cfd97` | git reflog, file mtimes, current status | The commit was made at 12:01:04, **after** the chain (11:13:41 to 11:58:21). Before that, worktree HEAD was `66fddf9` (reset at 11:07:00) with the two spec edits uncommitted. The only tracked files with an mtime after 11:07:00 are the two specs (11:09:57 and 11:10:05), both **before** the chain started, so they did not change during or after the run. `git status` is clean and `HEAD^{tree}` equals `b0cfd97^{tree}` (`16706465...`). So the code under test equals the PR head, and everything else is `66fddf9`, which is today's `origin/master`. This is "a tree identical to `b0cfd97`", not a run on the commit object |
| E8 | PR base is current | `git merge-base`, `git rev-parse origin/master` | merge-base = `origin/master` = `66fddf9`. The branch is not behind master |

## 3. Would a real defect still fail? (diff `origin/master...origin/fix/NUT-224-webkit-race-specs`, +30/-9, two files)
No negative-control run was made (no lock). The reasoning is from the Playwright semantics of each assertion.

**AC2-07** (`e2e/nut-17-qa-journey.spec.ts`, show/hide must not change any message)
| Defect injected (thought experiment) | Old test | New test | Verdict |
|--------------------------------------|----------|----------|---------|
| Toggle removes or adds the password-rules message for good (count 2 becomes 1 or 3) | Fails if the read lands after the change | `toHaveCount(before)` retries until the 5 s default `expect` timeout and then fails | Still fails |
| Toggle does not switch the field to text (show/hide broken) | Passes (it never looked) | Fails at `toHaveAttribute("type", "text")` | Stricter |
| Blur never shows the error | Passes with a baseline of 1 | Fails at `aria-invalid="true"` and `toHaveCount(2)` | Stricter |
| Typed value changes on toggle | Fails | Unchanged `toHaveValue("abc")` fails | Same |
| Message flickers away and returns within one poll | Missed unless read at that instant | Missed unless polled at that instant | Equal. A transient is outside what a count can show; the quality review notes the same |

The baseline is now pinned at exactly 2 (hint plus one error) instead of read. That is stricter, and it is why the original race (read 1 when the error was about to arrive) cannot happen: nothing is read until the settled state is on screen.

**AC3-12** (`e2e/nut-14-qa-components.spec.ts`, no input without a label)
| Defect injected | Old test | New test | Verdict |
|-----------------|----------|----------|---------|
| A real input with no label (permanent) | Fails | The poll never reaches `[]`; fails after the 5 s default timeout with the id list | Still fails |
| Page never hydrates | Hangs on `waitForHydration` | `waitForAppReady` throws after 10 s | Still fails |
| `Display name` or `Email` loses its `autocomplete` | Fails | Unchanged assertions, run before the poll | Same |
| Zero inputs in `main` (both predicates give `[]`) | Passes on this line | Passes on this line | Equal; the `getByLabel` assertions above it, and AC9-02 (3 inputs), fail first |

The predicate and the expected value (`[]`) are byte-for-byte the same; only the moment of reading is retried. The three aria-hidden Radix "bubble" inputs exist in the server HTML only until React commits, which is exactly the window the poll absorbs. The added `waitForAppReady` is the existing C35 helper (`e2e/support/app-ready.ts`), used by about ten other specs, not a new helper.

**Weakening and skip markers**
- `git diff | grep -E "skip|fixme|only|waitForTimeout|setTimeout"` on the added lines: only comment text matched (words "settled", "waits"). No marker, no sleep, no new timeout, no retry setting, no config change.
- Whole-file grep of both specs: `waitForTimeout(300)` at `nut-17-qa-journey.spec.ts:221` and `test.slow()` at `:500` are both present on `master` and untouched by this diff.
- No assertion removed, no `expect` turned into a soft or optional one.

## 4. Automated test results
| Suite | Command | Total | Passed | Failed | Flaky / retried | Skipped | Duration |
|-------|---------|-------|--------|--------|-----------------|---------|----------|
| Chromium, two specs | `E2E_ALL_BROWSERS=true E2E_BROWSER=chromium npx playwright test e2e/nut-14-qa-components.spec.ts e2e/nut-17-qa-journey.spec.ts --workers=1 --retries=0` | 52 | 52 | 0 | 0 / 0 | 0 | 2.0 min |
| Firefox, two specs | same, `firefox` | 52 | 52 | 0 | 0 / 0 | 0 | 7.5 min |
| WebKit, two specs, `--repeat-each=10` | same, `webkit` | 520 | 520 | 0 | 0 / 0 | 0 | 31.1 min |
| Type-check, lint, format, build | `npx tsc --noEmit`; `eslint` + `prettier --check` on the two specs; `npm run build` | n/a | pass | 0 | n/a | n/a | in the same chain |
| PR CI, head `b0cfd97` (run 51117635824) | GitHub Actions | 4 jobs | `quality` success (17:03:37 to 17:08:38), `security` success (17:03:36 to 17:04:08) | 0 | n/a | n/a | |
| PR CI e2e (chromium 1/2, 2/2) | GitHub Actions | 2 jobs | **in progress** when written (both started 17:08:44Z) | not yet known | | | |
| Full local regression, all browsers | not run | | | | | | Not run, see section 5 (R2) |

The author ran only the two changed specs, not the whole suite, on the three engines. D-022 (1) asks for the full local all-browser run on a story that changes e2e specs. See R2 for why I do not ask for it here.

## 5. Residual risks and what would make the evidence stronger
| ID | Risk | Judgement |
|----|------|-----------|
| R1 | **Limited statistical power for AC2-07.** The defect failed 1 run in 5 (DEF-043: 259 of 260 at `--repeat-each=5`). If the race were still there at that rate, ten clean runs would happen about 11 % of the time (0.8^10). Ten of ten alone cannot prove it is gone | Accepted. The fix removes the cause: the old test read the count once, immediately after `blur()`, before validation had settled. The new test reads nothing until `aria-invalid="true"` and `toHaveCount(2)` hold, then waits for `type="text"`, then retries the final count. There is no read left that can precede the state. AC3-12 failed once in a full-suite run and 0 of 5 alone, so ten alone shows even less for it; the same causal argument applies (committed root plus polled predicate) |
| R2 | The proof ran the two specs alone on an idle machine. DEF-043's first failures were in a full WebKit run under load | Accepted. Both fixes wait for state, so load only lengthens the wait. The master push matrix runs `E2E_ALL_BROWSERS=true` on Linux WebKit and Firefox after the merge and is the backstop. No known-red condition exists for these two specs, so D-022 (1)'s purpose (do not merge over a known red) is met. If master wants the letter of D-022 (1), the run needed is: `E2E_ALL_BROWSERS=true E2E_BROWSER=webkit npx playwright test --workers=1 --retries=0` on `b0cfd97` (about 1 hour), one lock hold. I do not judge it necessary |
| R3 | **Optional stronger check, not required for ACCEPT:** `--repeat-each=30` of AC2-07 alone on WebKit (about 1 to 2 minutes of test time plus build) would put the unfixed-race pass chance below 0.1 % (0.8^30). I would only ask for it if the quality delta review or master wants a statistical bound | Not requested |
| R4 | PR CI runs Chromium only; the two races were WebKit races. The Chromium job proves no regression, not the WebKit fix. The WebKit evidence is the local x10 run and then the master push run | Known, documented |
| R5 | Master is red on NUT-98 AC6-06 (DEF-044, NUT-225), unrelated to these specs. If PR #150's e2e job fails on that test, it is DEF-044, not this change. Read the failing test name before judging | Watch |
| R6 | Reviewer Minors (not defects): STD-01 / QLT-01 redundant `before` re-read and the repeated literal `2` in AC2-07; STD-02 commit message wording (reword at squash). None changes behaviour | Optional follow-up in the squash message |

## 6. Non-functional checks
| Check | Result |
|-------|--------|
| Performance | Not applicable to product behaviour (test-only). Added waits resolve in the first poll on a settled page; the two target tests ran 1.4 s to 2.6 s on WebKit |
| Security smoke | No `src/` change, no config or workflow change, no secret or personal data in the diff (security review: APPROVE, 0 findings). The evidence files use a local-only database URL kept out of the report |
| Accessibility | No UI change. The tests keep their accessibility intent (labels on every input, error linked via `aria-invalid`) |

## 7. Exploratory notes (read-only, 15 min)
Charter: find a way the new waits could hide a real fault, or pass for the wrong reason.
- AC2-07's new `toHaveCount(2)` cannot pass on a page where the blur error never appears, so the test now also guards "blur validation runs", which the old test did not. That adds a second reason for it to fail, not a way to pass.
- AC3-12's poll passes on an empty array, as the old assertion did. The only change is when the array is read. Checked that no earlier line in the test could be skipped to reach the poll without hydration: `waitForAppReady` throws on timeout.
- Looked for other one-shot `count()` reads in the two specs (same bug class). Only three remain: `nut-17-qa-journey.spec.ts:553` (`count()` of hostile markup is 0, a "nothing happened" check, so it cannot flake red; it could pass early, which is outside this change), `nut-14-qa-components.spec.ts:142` (loop bound over stray elements) and the baseline at `nut-17-qa-journey.spec.ts:134`, which now follows `toHaveCount(2)`. None failed in 520 WebKit runs. Not a finding.

## 8. Defects
| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-043 (NUT-224, #147) | WebKit: NUT-17 AC2-07 counts messages without waiting; NUT-14 AC3-12 hydration race recurs | Sev-4 (test) | Fix verified by QA on evidence (this report). The defect file `DEF-043-...md` lives on NUT-116's branch (`083b037`), so its Fix & Verification rows are updated there or at that merge; the GitHub issue closes with PR #150 (`closes #147`) | NUT-17 AC2-07, NUT-14 AC3-12 |

New defects raised by this check: none. Open Sev-1/2 on this change: 0.

## 9. Gate input
- C101 asks for: wait for state (AC2-07), wait for hydration (AC3-12), no assertion weakened, proven by `--repeat-each` on WebKit. All four are met on the evidence above.
- Pending before merge: PR CI `e2e (chromium 1/2)` and `(chromium 2/2)` green (check name, not only the roll-up), and the G6/G7 decision by master (the four reviews are already in: standards APPROVE WITH COMMENTS, quality APPROVE WITH COMMENTS, performance APPROVE, security APPROVE; 0 Blocker, Critical or Major).
- After the merge: watch the first master push run for these two specs on WebKit and Firefox; then C101 closes. Jira status is not changed by this report; Done follows the merge (M5).
