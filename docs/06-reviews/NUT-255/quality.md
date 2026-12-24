# Review Report — NUT-255 (DEF-045) with NUT-96 (DEF-023) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `01f4dcf...fix/NUT-255-NUT-96-heavy-loop-timeouts` (PR #165) |
| Commit reviewed | `4bf4290` |
| Date | 2026-12-24 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change touches tests only, five e2e specs, and nothing else. No assertion, matcher, expected value, message or iterated set was removed or changed. The removed lines are one old `test(` header, the old `for (const path …)` line and two closing braces. The only split is AC10 in `nut-15-qa-no-sideways-scroll`: 2 tests per engine became 6, one per (theme, path). Each new test runs every `BOUNDARY_WIDTHS` width with the same `open()` and the same `expect(…, "${path} @${width}")`. `open()` sets the theme, viewport and URL on every call (`e2e/support/qa-shell.ts:14-25`), so no step depended on state carried over from the previous path. Every other change is a `test.slow()` scoped to a test, a describe, or one file, each with a DEF comment. Playwright supports `test.slow()` inside `beforeEach`; it is refused only in `beforeAll` and `afterAll` (Context7, playwright.dev `test.slow`). No config, workflow, `package.json`, helper or global-setup changed. One Minor: the file-wide `test.slow()` in `nut-19-qa-age-gate` is wider than the evidence for it.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff 01f4dcf...4bf4290` (5 files, +33/−4) | Only `e2e/*.spec.ts` changed (QA PC-6) |
| No global timeout (QA A4, PC-5) | `git diff --stat 01f4dcf...4bf4290 -- playwright.config.ts e2e/nfr .github package.json e2e/support e2e/global-setup.ts` | Empty. No `{ timeout: … }` option was added to any locator, `expect` or `poll`. The existing `test.setTimeout(120_000)` in the AC8 `beforeAll` (`nut-15-qa-banner-cookie.spec.ts:38`) is untouched and in another describe |
| Branch base | `git log 01f4dcf..4bf4290` | 2 commits (`d531117`, `4bf4290`), based exactly on `01f4dcf` |
| Unit scans of e2e sources (QA A5, R-7) | `npx vitest run` on nut-17 and nut-18 `source-scans`, nut-19 `c73-names/round2/scope/snapshot`, nut-16 `registry-coverage`, nut-14 `ac7-ac8-ac9-source`, `e2e-harness/routes` | **9 files, 504 passed, 0 failed** |
| E2E | not run (brief: no e2e or builds) | Dev Record run 2 on head: 280 passed, 11 skipped (in-code engine skips), 0 failed, 3 engines, 2 workers. Slowest touched test 28.1 s against 90 s (31 %), so QA PC-1 holds per the developer's data. QA must confirm with B1 to B6 |

## Defect-scope conformance (the defects' Expected Result; QA PC-1 to PC-6)
| Item | Implemented in | Verified by | Result |
|------|----------------|-------------|--------|
| F1 DEF-045: 4-state `/login` axe test (`nut-18-qa-shell`) | `e2e/nut-18-qa-shell.spec.ts:234-236` `test.slow()` in the body, first statement | Diff: body unchanged; 4 states still build on each other in one page; wrong-password submits unchanged (QA A7, R-4) | Pass |
| F2 DEF-023: AC10 27 loads in one test | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:31-42` split; `:22-28` describe `test.slow()` | Tuple set themes {light, dark} × paths {`/diary/2026-11-18`, `/diary/not-a-date`, `/qa-missing-nut15`} × 9 widths = 54 loads, each run once (QA A2). Same assertion and message | Pass |
| F3 DEF-023: AC9 remembered menu state | `e2e/nut-15-qa-banner-cookie.spec.ts:195-201` describe-scoped `beforeEach` | Diff: no test body touched | Pass |
| F4 DEF-023 / C61: login axe, 3 states | `e2e/nut-18-login-a11y.spec.ts:145-148` `test.slow()` | `violations toEqual([])` ×3 unchanged; 1 wrong-password submit, as on base | Pass |
| F5 DEF-023 / C61: age-gate | `e2e/nut-19-qa-age-gate.spec.ts:28-34` file-level `beforeEach` | QA OP-1 fallback (whole file) applied | Pass, see QLT-01 |
| No skip, `fixme` or `test.fail` added; the existing DEF-012 `test.fail` (AC10-04) is untouched | — | Diff | Pass |
| Split covers every former step | `:33-41` | `open()` is self-contained per call; inner loop and assertion are context lines in the diff | Pass |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `e2e/nut-19-qa-age-gate.spec.ts:28-34` | Test plan §10 ("never raise timeouts to get green"); QA A-2 (scoped and commented is allowed); OP-1 | A file-level `beforeEach(() => test.slow())` gives a 90 s limit to every test in the file, across 9 describes (`:57` to `:444`). The only measured evidence is the AC8-07 axe cases at 1440 px (Dev Record: WebKit 20.5 s and 18.6 s, Firefox up to 22.7 s). The two DEF-023 cases are still unnamed (OP-1). | The light cases in this file, such as the crafted requests at `:230` and invalid dates at `:193`, now take 90 s to report a hang. A 2 to 3 times slowdown in register no longer shows up as a timeout. This is allowed by QA's OP-1 fallback, so it is Minor, not Major. | Scope `test.slow()` to the describe with the evidence, `"AC8-07, X-04 axe, widths and CSP in the three Register states"` (`:444`), and to any other describe a JSON-reporter run shows above 20 s. Otherwise record the run-to-run evidence for the whole file in DEF-023 so the wide scope is a documented decision. **Test that catches it:** QA B1/B2 duration table per describe |
| QLT-02 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:23` | Comment accuracy | "Every test here loads 9 to 45 pages or viewports". The fluid sweep (`:47-57`) sets 49 viewports (41 + 8). | None | "9 to 49" |
| QLT-03 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:34` | Inventory (QA A3, B5) | The titles changed from `${theme}: Diary, not-found and unknown URL at every boundary width` to `${theme}: ${path} at every boundary width`. The titles are stable, because `DIARY` is the constant `/diary/2026-11-18` (`e2e/support/qa-shell.ts:6`), and AC10 stays in the describe title. N = 2, M = 6, so +4 tests per engine and +12 across 3 engines. | QA's B5 count must expect +12. Any report or Jira text that quotes the old title will no longer match. | None. This note is for QA accounting |
| QLT-04 | Info | `e2e/nut-18-qa-shell.spec.ts:26-35`, `e2e/nut-18-login-a11y.spec.ts:24-27` | Residual risk | These files register a user in `beforeAll`. `test.slow()` does not apply to `beforeAll` (Playwright docs), so those hooks keep the 30 s default. They are outside DEF-023 and DEF-045 and passed in both developer runs. | A loaded run could still time out in the hook, and the failure would point at registration, not at the loop. | None now. If it recurs, use `test.setTimeout` inside the `beforeAll` (the AC8 precedent at `nut-15-qa-banner-cookie.spec.ts:38`) under a new defect |
| QLT-05 | Info | whole diff | Positive | The split was chosen where it is possible. `test.slow()` is used only where the states build on each other, and every use names its DEF. The Dev Record reports the run-1 failures openly instead of hiding them. | — | — |

## Issues for other roles
- **qa-engineer:** confirm PC-1 to PC-3 and PC-8 with your own B1 to B6 runs. The developer's figures (28.1 s worst against 90 s) are self-reported. Expect +12 tests in B5 (QLT-03). The developer did not prove OP-1; the whole-file fallback was applied (QLT-01). Watch `nut-18-qa-shell` AC7-05 (Firefox `goto /login` took 33 s in developer run 1). It is outside this fix.
- **reviewer-performance:** cross-reference only. CI wall time is not affected by the `slow()` limits, only by the extra test overhead of the AC10 split.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 1, Info 4)
