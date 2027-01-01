# Review Report — NUT-259 (DEF-047, C128) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master` (`fc49def`) `...test/NUT-259-g02-prefetch-quiet` (PR #175) |
| Commit reviewed | `4cd934e` (fix `da95e23` + merge of `master`) |
| Date | 2026-12-31 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change is test-only. It touches one file, adds 6 lines and removes none. It adds an import of `waitForRequestQuiet`, a 4-line DEF-047 comment and one `await waitForRequestQuiet(page)` after each `open(...)` in G-02 (`e2e/nut-15-qa-no-sideways-scroll.spec.ts:8, 155-158, 162`). No page-error filter is added, and no assertion, data set, filter or timeout changes. The wait only makes the observation window longer, so it can add observed errors but cannot remove any. This is the "wait, do not filter" fix from the DEF-047 plan, and it stays inside D-088 ruling 4. One Minor: the quiet window counts request *starts*, so the race becomes less likely but is not ruled out by construction (QLT-01). One Minor: the PR body is out of date (QLT-02).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Scope of the diff | `git diff origin/master...4cd934e --stat` | 1 file, +6 / −0. `git diff c0fabac 4cd934e -- e2e/` shows the same 6 lines, so the merge of `master` brought in nothing else under `e2e/` |
| PR CI on the exact head | `gh run view 53073116059` | `headSha` = `4cd934e`. `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all success |
| Test suite (local) | not run: the brief is read-only, with no tests or e2e (memory limit) | CI evidence used instead |
| WebKit G-02 ×20, 1 worker (C128) | QA, reported by the orchestrator (Jira NUT-259 comment 16144) | 20/20, 22.0–26.4 s, 0 flaky (not re-run by this reviewer) |
| Whole spec, 3 engines | QA, same source | 30/30, 0 flaky (not re-run) |
| Injected-error mutants M1–M3 | QA | **Pending at review time.** The first run, on the base without #165 (PR body), already failed on the injected error for M2 (DEF-047 wording) on all three engines and for M1 on Chromium and Firefox. The repeat is the C128 evidence and a G7 item |
| Helper contract | read `e2e/support/app-ready.ts:22-71` and `e2e/support/qa-shell.ts:14-25` | matches (see table below) |
| Error capture path | read `tests/acceptance/nut-14/browser.ts:45-57` | `pageerror` and console errors and warnings are pushed to `watch.logged` with no filter |

## AC conformance (C128 / D-088 ruling 4)
| Requirement | Implemented in | Verified by | Result |
|-------------|----------------|-------------|--------|
| Page-error assertion kept | `:178` `expect(notAbortedByUs).toEqual([])` unchanged; `watchPage` `pageerror` listener unchanged | diff, code read | Pass |
| No blanket filter of "access control checks"; a filter only for own-navigation `?_rsc=` | no filter added. The existing filters (`:166-177`: one 404 note per 404 document, and the DEF-018 Firefox `<script>` warning) cannot match a `[pageerror] … access control checks.` line | diff, code read | Pass |
| Or: wait for prefetches to settle before the next `goto` | `:162` `waitForRequestQuiet` after every `open` | diff | Pass, with a residual race (QLT-01) |
| No `skip`, `fixme`, `test.fail`, retry or timeout change | the diff adds none of these. The existing describe-level `test.slow()` (`:27-29`, from #165) is unchanged | diff | Pass |
| Assertions and data sets unchanged | `FOUR_WIDTHS`, the four paths, height 800 and all three `expect`s (`:165, :178, :179`) unchanged | diff (additions only) | Pass |
| WebKit 20× one worker, 0 failures | — | QA 20/20 | Pass (QA evidence) |
| A page-error mutant still fails G-02 | — | QA M1–M3 | **Pending** (QA; G7) |
| Deterministic, no fixed sleeps | the helper polls every 50 ms for a 500 ms quiet window, capped at 5 s (`app-ready.ts:15-20, 57-71`). This is the C35 replacement for `networkidle`, not a fixed sleep | code read | Pass (see QLT-01 for the limit) |
| Matches the helper contract | contract: "Call it after `waitForAppReady`, before asserting that nothing happened" (`app-ready.ts:53-56`; also `:28-30`). `open()` ends with `waitForAppReady` (`qa-shell.ts:24`); the assertions follow the loop. Same pattern as `keyboard.spec.ts:32` | code read | Pass |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `e2e/support/app-ready.ts:57-71`, used at `e2e/nut-15-qa-no-sideways-scroll.spec.ts:162` | C128, DEF-047 root cause | The quiet window counts request *starts* only, and `lastStart` begins at the call. If step 1 of a prefetch pair is still in flight when the call is made and its answer takes more than 500 ms, step 2 (which starts on that answer) can start after the window closes. The next `goto` can then race it again. This makes the race much less likely (500 ms against the 17–57 ms gap QA observed) but does not rule it out. QA's plan names the same risk (Jira 16076). | A loaded CI runner (slow `_rsc` answers) could still show DEF-047 on WebKit now and then. It would show as a failure, not be hidden, so there is no false pass. The D-090 (4) lift rule (first-attempt G-02 in every WebKit and Firefox shard) catches it. | No change in this PR. If the D-090 (4) push run or a later `master` run shows the DEF-047 signature, apply fallback step 1 from the DEF-047 file: also wait until every started same-origin `?_rsc=` request has finished or failed (`requestfinished`/`requestfailed`), still with no filter. **Test that would catch it:** G-02 on WebKit `--repeat-each=20` under CPU or network throttling, or the D-090 (4) push run read by name. |
| QLT-02 | Minor | PR #175 body | jira-github-playbook §7.1 (the PR description is the Dev Record); cross-ref reviewer-standards | The body is from 27 Dec and no longer matches the facts. It still says "Draft. Do not merge. Local verification is pending", "#165 must merge first" (#165 is now `c0fabac` on `master`), lists the WebKit ×20, whole-spec and mutant rows as pending, and cites CI run 52223733370 and head `da95e23`, not 53073116059 and `4cd934e`. The PR is still a draft. | The audit trail at merge would not show the evidence the gate relies on. | Before the PR leaves draft: update the Dev Record with the merged head, run 53073116059, the WebKit 20/20 and 3-engine 30/30 results and the final mutant results, and remove the "#165 first" note. **Check:** the orchestrator's pre-merge read of the PR body. |
| QLT-03 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:148-154, 162` | DEF-018 tolerance | The longer window also lets more `200` responses reach `settled`, which is read by the DEF-018 Firefox `<script>` tolerance (case b). The rule itself is unchanged: it still needs a same-origin `/_next/static/chunks/` URL that was delivered or aborted. It cannot match a `[pageerror]`, and DEF-018 already allows case (b) whenever it happens. The same longer window makes `subresourceFailures` and `watch.violations()` stronger, because the last page is now observed too. Net effect: not weaker. | none | none |
| QLT-04 | Info | `e2e/support/app-ready.ts:19, 64-67` | test timeout | If a page kept starting requests, every visit would wait the full 5 s cap: 16 × 5 s = 80 s of the 90 s `test.slow()` limit (30 s default × 3, `playwright.config.ts` sets no test timeout). That would end in a visible timeout, not a false pass. The shell pages have no polling, and the observed 22–26 s on WebKit leaves about 3.4× headroom. | none now | none. A future poller on a shell page would need its own handling. |
| QLT-05 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:155-162` | — | Good practice. It fixes the root cause (G-02 broke the C35 rule in `app-ready.ts:28-30`) with the existing helper, not with a new filter. The comment states the cause and that no page error is filtered. `open()` is left alone, so no other spec changes behaviour. | — | — |

## Issues for other roles
- qa-engineer / master: the mutant (M1–M3) repeat is still needed for C128 and G7. This review's "no masking" conclusion rests on reading the code (no filter added; `pageerror` listener unchanged), not on that run.
- Not in scope (from the DEF-047 file): the G-02 cases in `e2e/nut-15-qa-csp-render.spec.ts` also leave pages without a quiet wait. They are already a #174 candidate, and this review adds nothing new there.
