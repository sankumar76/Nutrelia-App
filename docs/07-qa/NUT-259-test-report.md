# Test Report — NUT-259: DEF-047 G-02 waits for prefetch quiet

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `4cd934e73deb3437e839079ded892875083c79db` on `test/NUT-259-g02-prefetch-quiet` (PR #175; fix `da95e23` plus a merge of `master` `fc49def`) |
| Environment | Local: Windows 11, `next build` and `next start`, `APP_ENV=ci`, private database, team build lock, `--workers=1 --retries=0`, normal timeouts. CI: GitHub Actions, Chromium |
| Date | 2027-01-01 (local runs 2026-12-31) |
| **Recommendation** | **ACCEPT** (pre-merge). DEF-047 closes only after the `master` push run meets D-090 (4) |

## Summary
The change is test-only: one spec file, 6 added lines, and no page-error filter. G-02 waits for request quiet before it leaves each page. It passed 20 of 20 times on WebKit (5 of 20 failed before the fix), passes on all three engines, and still fails on each injected error.

## AC Verification Matrix
| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| C128: page-error assertion kept; no blanket filter | G-02; mutants M1 to M3 | diff inspection, error injection | ✅ Pass | `expect(notAbortedByUs).toEqual([])` and the `watchPage` listener unchanged; no filter added; table below |
| C128: only waiting for prefetches, or a narrow own-navigation filter (D-088 ruling 4) | G-02 | diff inspection | ✅ Pass | `waitForRequestQuiet(page)` after each `open(...)`; no filter |
| C128: no `skip`, `fixme`, `test.fail`, retry or timeout change | diff of `origin/master...4cd934e` | diff inspection | ✅ Pass | 1 file, +6 / −0. `test.slow()` on the describe came with #165 and is unchanged |
| C128: WebKit 20×, one worker, 0 failures | G-02 | repetition | ✅ Pass | 20 passed, 0 failed, 0 flaky; 22.0 / 22.6 / 26.4 s (min / median / max); no "due to access control" line |
| C128: a real uncaught page error still fails G-02 | M1 | error injection | ✅ Pass | fails on the injected error on all three engines |
| NUT-15 AC-10 / G-02: no console error, warning or page error | G-02 | cross-engine | ✅ Pass | Chromium 17.0 s, Firefox 22.5 s, WebKit 22.1 s |

### Injected errors (temporary `addInitScript`, never committed)
Each run must fail and name the injected error. All nine did; none failed by timeout.

| ID | Injected uncaught error | Chromium | Firefox | WebKit |
|----|-------------------------|----------|---------|--------|
| M1 (D-088 mutant) | `new Error("DEF-047 mutant")` on every shell page | failed as required, 18.2 s | failed as required, 26.4 s | failed as required, 26.9 s |
| M2 | an error whose text is the DEF-047 wording (`/localhost:<port>/diary?_rsc=x due to access control checks.`) | failed as required, 18.0 s | failed as required, 27.0 s | failed as required, 25.8 s |
| M3 | an error raised 300 ms after `load` | failed as required, 18.2 s | failed as required, 26.8 s | failed as required, 23.4 s |

M2 produces a log line of the same form as the real defect, so the wording itself is not tolerated.

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| G-02 on WebKit, 20× | `npx playwright test e2e/nut-15-qa-no-sideways-scroll.spec.ts -g "no console error" --repeat-each=20` (`E2E_BROWSER=webkit`) | 20 | 20 | 0 | 0 | 8.6 min |
| Whole spec file, 3 engines | `npx playwright test e2e/nut-15-qa-no-sideways-scroll.spec.ts` (`E2E_ALL_BROWSERS=true`) | 30 | 30 | 0 | 0 | 4.5 min |
| Injected errors, 3 engines | same file, `-g "no console error" --repeat-each=3`, temporary edit | 9 | 0 | 9 (required) | 0 | about 4 min |
| Regression: Chromium e2e (CI, 2 shards) | run [53073116059](https://github.com/sankumar76/Nutrelia-App/actions/runs/53073116059) on `4cd934e` | 1593 | 1582 | 0 | 11 | 4.7 and 4.9 min |
| Regression: unit and integration (CI) | `npm test`, same run | 229 files | 229 files | 0 | — | — |

- The one cross per engine in the spec-file run is the existing `test.fail` for DEF-012 (AC10-04). It is an expected failure and counts as passed.
- Same CI run: `npm run lint`, `npx tsc --noEmit`, `npm run build` and the `security` job passed. All four jobs are green.
- A local full regression on all three engines was **not** run. The change is confined to one e2e spec; that spec ran on all three engines locally, and the rest of the suite ran on Chromium in CI.
- Local logs (git-ignored, main folder `.claude/tmp/`): `qa259-wk20.log`, `qa259-spec3.log`, `qa259-mutant.log`.

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Performance timing | none (no product code) | Test run time | G-02 on WebKit went from about 7 s to about 22 s (up to 26.4 s). It fits the 90 s `test.slow()` limit from #165, not the 30 s default. Chromium in CI: 10.8 s |
| Security smoke (authZ / input / errors) | none (no product code) | CI `security` job | Passed. No route, input or permission surface changes |
| Accessibility | none | — | No UI change |

## Exploratory Testing
Charter: find why G-02 fails on WebKit and whether a fix can avoid filtering errors. Time-box: not timed. Areas: the saved failure trace, how Playwright reports WebKit page errors, the Next.js two-step prefetch.

- The failing prefetch has no request in the network trace: inferred, WebKit refused a fetch started while the next `goto` was under way. Playwright reports the console error as a page error. Details: DEF-047 file, "Root cause and fix plan" (`0edff9f` on `docs/NUT-1-status-sprint-02`).
- On a base without #165, the added wait put G-02 at about 27 to 33 s on Firefox and WebKit, and 3 of 9 injected-error runs timed out at 30 s. Those runs were discarded as evidence. #165 is now on `master` and merged into this branch.

## Defects
| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-047 (NUT-259, #170) | G-02 fails intermittently on WebKit: a prefetch cancelled by navigation is reported as a page error (test defect) | Sev-4 | Fix verified before merge; stays open until D-090 (4) is met. A known failure since run 53026915804 (D-090 (1)) | NUT-15 AC-10 |

No new defect was found. No open Sev-1 or Sev-2 was raised by this work.

## Residual Risks / Notes
1. **The race is much less likely, not ruled out (quality review QLT-01).** The wait counts request starts: a first prefetch step answering after more than 500 ms could still start its second step too late. It would show as a failure, never a false pass. If the DEF-047 signature returns, also wait for started same-origin `?_rsc=` requests to finish (fallback 1 in the DEF-047 file).
2. **Linux CI on Firefox and WebKit has not run this change.** PR CI runs Chromium only, and local evidence is from Windows. The `master` push run decides: under D-090 (4) the merge hold lifts only when all 11 jobs are green and G-02 passes on the first attempt in every WebKit and Firefox shard.
3. **Less time headroom.** G-02 uses up to about 30 % of its 90 s limit on an idle machine. A page that kept starting requests would hit the helper's 5 s cap on each visit and could end in a visible timeout.
4. **Follow-up for #174.** The G-02 cases in `e2e/nut-15-qa-csp-render.spec.ts` also move to the next page without a quiet wait. No failure of this kind is recorded for them.
5. **DEF-047 file.** After merge and the push run, fill its Status, Fixed and Verified rows on a docs branch.
6. **Reviews.** Quality (`b495602`) and standards (`44e2703`) are APPROVE WITH COMMENTS with 0 Blocker, Critical or Major. Performance and security were still running when this was written. This recommendation covers QA only; the story gate needs all four.
