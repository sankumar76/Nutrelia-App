# Review Report — NUT-112 (DEF-025, e2e global setup launches the browser of the job) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...fix/NUT-112-global-setup-browser` (PR #90) |
| Commit reviewed | `7c62468` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** (no Blocker, Critical, Major or Minor; two Info) |

## Summary
The change makes `e2e/global-setup.ts` launch `config.projects[0].use.defaultBrowserType` instead of a fixed Chromium. It adds no browser install, no extra launch and no extra registration: each job still starts one browser once, and that is now the one it installed. The Chromium job, which is the only one a PR runs, is byte-for-byte the same path as before. The Firefox and WebKit jobs on a master push stop failing at setup and run their real suite, so RISK-014 and PRF-01/02 are untouched by the code but their master-push figures have not been measured since the matrix split (PRF-01 below). The new unit test costs about 2 s once and nothing in CI that matters.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff and CI wiring read | `git diff origin/master...HEAD`; `.github/workflows/ci.yml:83-167`; `playwright.config.ts` | 2 files, +97/−3 (one source file, one test). Matrix, cache key and install step already per browser; none changed. |
| New harness test, timed | `npx vitest run tests/e2e-harness/global-setup-browser.test.ts --reporter=verbose` (unit only; no build, no e2e, no server; free virtual memory 7.68 GB before) | 8 passed. Total 3.45 s wall, of which the first test is 1,960 ms (it loads `@playwright/test` via `importOriginal`); the other seven take 3 to 32 ms. |
| Whole `tests/e2e-harness/` folder | `npx vitest run tests/e2e-harness/` | 3 files, 26 passed, 4.70 s. |
| Worktree still clean | `git status --short` | no changes (read only held). |

Not run, by constraint: build, e2e, any Next server. Estimates below are labelled.

## Cost analysis (what the change does to CI time and resources)

| Job | Before | After | Delta |
|-----|--------|-------|-------|
| `e2e (chromium)` (PR and push) | setup launches Chromium, registers, saves state | same | none |
| `e2e (firefox)` (push only) | setup launches Chromium, which that job never installed, so it throws at launch and the job ends red, with no test run | setup launches Firefox, registers once, saves state, then runs the suite | job now does its real work; adds one Firefox launch + one form registration (estimate 1 to 3 s, once) |
| `e2e (webkit)` (push only) | same failure | same as Firefox with WebKit | same estimate, WebKit launch is the slowest of the three |
| Browser downloads / cache | key `playwright-<os>-<ver>-<browser>`, installs only `$E2E_BROWSER` | unchanged | none; the fix removes the need for a second (Chromium) install that the wrong code path would have forced |
| Runner memory | one browser process in setup, closed in `finally` before projects start | same | none: setup browser is closed before workers launch, so there is never a second engine resident |

Why the "no extra install" point matters: the cheap wrong fix would have been to install Chromium in every job as well. That would add roughly the 100 MB Chromium download or cache restore plus a second cache entry per job (RISK-014 was half browser downloads, issue #3). The chosen fix avoids it.

`defaultBrowserType` is present on the resolved project because every project spreads a `devices[...]` descriptor (`playwright.config.ts:49-65`), so the `?? "chromium"` fallback is never taken in CI; it only protects a project built without a descriptor. Verified in the test (`falls back to Chromium...`, 3 ms).

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `.github/workflows/ci.yml:83-98` (no code change here); `e2e/global-setup.ts:20-21` | RISK-014; NFR-07; NUT-16 PRF-01/PRF-02 | A pull request runs the Chromium job only, so this PR's own CI proves nothing about the Firefox and WebKit jobs. Because those jobs failed in setup, **no real per-browser time exists yet for the post-split master run**: NUT-16 PRF-01 predicted about 7 to 9 min wall (WebKit the slowest, 575 s on the loaded box, estimate) against the 20 min `timeout-minutes`, and that prediction is unconfirmed. | First master push after this merges is the first measurement. If WebKit lands near 15 min or above, the 20 min kill and `retries: 1` (a retried test costs twice) put master red again, for a performance reason rather than a setup one. PRF-02's growth (15 tests per registry row per browser) is not budgeted anywhere. | Orchestrator: after the merge, read the three `Run npm run test:e2e` step times of the first master run and write them next to RISK-014 (a one-line note; this is the missing baseline of NUT-16 PRF-05). Escalate only if any browser exceeds about 14 min (70 % of the limit). No code change in this PR. |
| PRF-02 | Info | `tests/e2e-harness/global-setup-browser.test.ts:19-25` | | The test calls `importOriginal` for all of `@playwright/test` so that `playwright.config.ts` keeps the real `defineConfig` and `devices`. That first load is about 2 s (measured, 1,960 ms) and runs in the `quality` job's unit step, on every PR and push. | About 2 s of a job measured in minutes; the other seven tests take 3 to 32 ms. Below the noise of the unit run; not a reason to change the test. | None. Recorded so the cost is known if the e2e-harness folder grows many files that each load Playwright. |

## NFR impact
| NFR / risk | Risk from this change | Findings |
|------------|-----------------------|----------|
| NFR-07 (three browsers on `master`) | Positive: the Firefox and WebKit jobs can now run. Their duration is still unmeasured. | PRF-01 |
| RISK-014 (Actions minutes / CI time) | No added install, launch or job. Billed time on a master push goes up by the two jobs now doing real work instead of failing early, which NUT-16 already accepted (repo is public, so free, per NUT-16 PRF-01). PR runs unchanged. | PRF-01 |
| NFR-05 / NFR-06 (a11y, no sideways scroll gates) | None; global setup is outside the per-row test cost (PRF-02 of NUT-16 still applies as written). | none |
| Product runtime NFRs (latency, bundle) | None; no `src/` file changed. | none |

## Previous Findings (re-review only)
First review of this PR. Related history (not re-opened, no change to their state): NUT-16 PRF-01 (Major, fixed by the matrix split, now unblocked by this fix), PRF-02 (Minor, registry growth, still open as written), PRF-05 (Info, no per-run timing, still open and now the subject of PRF-01 above).

## Issues for other roles
- `orchestrator`: take the first post-merge master run timings as in PRF-01 and record them in the risk register note for RISK-014.
- Nothing for developer or product-manager.
