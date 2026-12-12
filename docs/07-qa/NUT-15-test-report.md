# Test Report: NUT-15 / STORY-01.05 Responsive app shell and empty Diary (DS-01 part 2)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | developer code head `16cb9f3` (docs head `c12adb6`) on `feat/NUT-15-app-shell-diary`, merged into `qa/NUT-15-automation` (`9ea6128` plus the spec fixes committed with this report) |
| Environment | local Windows 11, Node 24, production build (`npm run build`) served by `next start --port 3100`; Chromium 1255, Firefox 1572, WebKit 2388 (Playwright); Chrome 158 for Lighthouse; no database (see Environment issues) |
| Date | 2026-12-12 |
| **Recommendation** | **Round 1: ACCEPT with conditions. Round 2 (see the addendum at the end): ACCEPT with conditions on `b758187`.** Round 1 text follows: no open Sev-1 or Sev-2. Five open Sev-3/Sev-4 defects (DEF-009 to DEF-013) need master's explicit decision to defer or fix; DEF-013 is an NFR figure master must rule on (see Residual risks) |

## Summary
All ten acceptance criteria are verified by automated tests on Chromium, Firefox and WebKit, with the engine-specific skips listed below. Five defects were found, all introduced by NUT-15 (master has no `/diary`, no shell, no skip link): a 500 on malformed percent-encoding under `/diary/` (DEF-009), a skip link that is 21 px high when focused (DEF-010), an empty server body on bad-date 404s (DEF-011), a latent sideways-scroll with unbroken text (DEF-012) and a Lighthouse mobile LCP of 2.6 s for `/` against the 2.0 s limit (DEF-013). The CSP is clean in a real browser in both themes. A full 3-browser regression was run once on the final code; the leftover failures were load timeouts and my own test defects, then re-run green (details below).

## AC Verification Matrix
Case IDs are those of `docs/07-qa/NUT-15-test-cases.md` v0.2. "Dev" = developer specs `e2e/nut-15-app-shell-*.spec.ts` and `src/**/*.test.*`; "QA" = my specs `e2e/nut-15-qa-*.spec.ts` and `tests/acceptance/nut-15/*`.

| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC1 full menu at 1024 px and wider | AC1-02/03/05/06/08/10 (QA `nut-15-qa-shell-layout`), Dev `app-shell-layout` | BVA on widths 1024/1440/1920/2560, geometry | Pass (3 engines) | 224 px menu, collapse to rail, per-width geometry asserted; QLT-02, QLT-04 green |
| AC2 icon rail 768 to 1023 px | AC2-03 (QA shell-layout), AC9-06 | BVA 767/768/1023/1024 | Pass (3 engines) | rail 64 px, tooltips from 768, names kept |
| AC3 bottom bar below 768 px | AC3-01/03/04/08/09 (QA shell-layout), Dev `app-shell-layout` | BVA 320/360/767; negative (no side menu in a11y tree) | Pass (3 engines) | first-frame checks green |
| AC4 routes, "today", empty Diary | AC4-01.. (`tests/acceptance/nut-15/ac4-dates.test.ts`), AC4-14, AC4-19 (QA routes) | BVA at IST day boundary, URL variants | Pass | 819 unit/acceptance tests pass; trailing slash 308, case-sensitive 404 |
| AC5 not-found (404 status, copy, shell) | AC5-01/02/03/05 (QA routes, keyboard-a11y) | equivalence classes of bad dates, error guessing | **Pass with defect**: status, title, copy and rendered content pass on all engines; server HTML body empty for bad dates (DEF-011, `test.fail`) | `nut-15-qa-routes` |
| AC5-06 hostile paths (SEC-05) | 14 hostile-path cases (script tag, traversal, nul byte, header injection, 10 KB, 100 KB, emoji, unicode digits, SQL quote, lone percent, bad UTF-8, ...) | error guessing, injection | **Pass with defect**: never echoed as markup or text, no leak, no Set-Cookie; `/diary/%` family answers 500 (DEF-009, `test.fail`) | `nut-15-qa-routes` |
| AC6 error page | AC6-01/03/10 (`ac6-error-page.test.ts`) | unit render, leak scan | Pass | no message, digest or stack in output; one `type="button"` "Try again" wired to `retry` (it failed on `5eb25ce`; fixed by the developer) |
| AC7 keyboard, landmarks, route focus | AC7-01/02/03/06/07/08/09/12 (QA keyboard-a11y), Dev | keyboard walk, state transitions (client navigation, Back/Forward), axe | **Pass with defect**: skip link first stop, focus to H1 after navigation, Tab order, no hidden shortcut, axe zero serious/critical (3 widths x 2 themes); focused skip link only 21 px high (DEF-010, `test.fail`) | WebKit skips: link Tab order and link-click focus are not browser defaults |
| AC8 test-version banner | AC8-01/02/04/05, QLT-05 (QA banner-cookie, preview server variant) | decision table (APP_ENV x page) | Pass (3 engines) | exact copy, labelled section, no `role=status`, not dismissible, size limits |
| AC9 remembered collapse | AC9-01/02/03/04/06/07/08 (QA banner-cookie) | state transitions, cookie attributes | Pass (3 engines) | reload, new tab, new context, rapid toggles; cookie `SameSite` assertion skipped on WebKit (reports Lax as None over http) |
| AC10 no sideways scroll (NFR-06) | AC10-01/02/04/07 (QA no-sideways-scroll) | matrix: pages x 9 widths x 2 themes | **Pass with defect**: 320 to 2560, both themes, console clean; 400 unbroken characters widen the page (DEF-012, latent, `test.fail`) | `nut-15-qa-no-sideways-scroll` |

### Gate conditions carried from NUT-14
| ID | Result | Evidence |
|----|--------|----------|
| G-01 CSP exact (C30, ADR-007) | Pass | `nfr-and-csp.test.ts`; production header seen with a per-request nonce, `style-src-attr 'unsafe-inline'` once |
| G-02 zero violations, console errors or warnings, both themes | Pass | `nut-15-qa-csp-render` light and dark (Diary, bad date, unknown URL, `/`, gallery, rail, tooltip, toast): 3 engines. Browser "Failed to load resource 404" notes are one per 404 document by design and are budgeted per document (`watchResponses`); no sub-resource failed |
| G-03 attributes allowed, injected style blocked | Pass | `style-src-elem` violation observed for an injected style without nonce. The inline `<script>` expectation was removed: `strict-dynamic` trusts scripts created by trusted script (test defect, fixed) |
| G-04 no Checkbox in a production form | Pass | `source-scans.test.ts` (no production form exists yet) |
| G-05 no overlay (SEC-07) | Pass | Dev `app-shell-layout` SEC-07 opens real tooltips: no Sheet or Dialog at any width |
| G-06 Toaster not in the root layout | Pass | source scan plus first-load chunk scan |
| G-07 JS budget (limit 200 KB gzip-9) | Pass | table below (build manifest method only; the second method, summing responses a browser requested, was not run) |
| G-08 CLS and LCP | **Mixed**: Playwright perf pass; Lighthouse fails for `/` | DEF-013 and C32 table below |
| G-09 `nfr.yml` | Delivered and verified | `.github/workflows/nfr.yml` and `.github/lighthouserc.json` parsed by `nfr-and-csp.test.ts`; executed locally with the same config |
| G-10 perf specs outside the default run | Pass | `e2e/perf` runs only with `E2E_PERF=true` |
| G-11 ADR-007 Radix hidden input | Not applicable | no production form; recorded as dormant |
| G-12 deterministic render guard | Pass | `nut-15-qa-csp-render` (chunks delayed 2 s, the H1 is in the server HTML) |

### JS budget (G-07), gzip level 9, build manifest `.next/diagnostics/route-bundle-stats.json`
| Route | First-load JS files | gzip-9 | Limit |
|-------|--------------------|--------|-------|
| `/` | 9 | 170.3 KB | 200 KB |
| `/diary/[date]` | 11 | 179.5 KB | 200 KB |
| `/_not-found` | 9 | 170.3 KB | no provider growth expected |
| `/dev/components` (exempt) | 12 | 256.8 KB | recorded only |

The NUT-14 baseline for `/` was 150.3 KB, so `/` grew by about 20 KB.

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Lint, format | `npm run lint` (eslint, then prettier `--check .`) | n/a | clean (prettier verified after removing a stray `.lighthouseci/` output directory I created) | 0 | n/a | n/a |
| Type check | `npx tsc --noEmit` | n/a | exit 0 | 0 | n/a | n/a |
| Unit and acceptance | `npx vitest run --exclude "tests/acceptance/nut-12/**" --exclude "tests/integration/**" --coverage` | 819 tests, 58 files | 819 | 0 | 0 | about 1 min; coverage 100% statements, 94.7% branches (thresholds met) |
| Build | `npm run build` | n/a | pass (pre-existing edge-runtime `process.exit` warning in instrumentation) | 0 | n/a | n/a |
| **Full e2e, all browsers, final code, run 2** | `E2E_ALL_BROWSERS=true npx playwright test --retries=0 --workers=4` | 1365 | 1130 | 40 | 195 | 37 min |
| of which Chromium | | 455 | 430 | 15 | 10 | |
| of which Firefox | | 455 | 363 | 10 | 82 | |
| of which WebKit | | 455 | 337 | 15 | 103 | |
| Re-run of all NUT-14 and NUT-15 specs, 3 browsers, `--workers=2` (run 3) | `npx playwright test e2e/nut-15-qa e2e/nut-15-app-shell e2e/nut-14-... --retries=0` | 1047 | 911 | 1 | 135 | 25 min |
| Re-run of the 2 specs touched afterwards (run 4) | keyboard-a11y, banner-cookie, 3 browsers | 210 | 188 | 3 (timeouts while launching a browser) | 19 | 9.5 min |
| Re-run of those 3 alone, `--workers=1` (run 5) | `-g "AC9-03\|Meta\+b\|Diary dark @768"` | 9 | 9 | 0 | 0 | 1.1 min |
| Perf (C32 local), Chromium | `E2E_PERF=true npx playwright test e2e/perf` | 6 | 6 | 0 | 0 | 2 min |

Skips are by design: variant-server cases on engines where they do not apply, and the WebKit exclusions listed in the AC matrix.

### What the 40 failures in the full run were (run 2)
- 1 Chromium: `nut-12-ac6-health` needs PostgreSQL at localhost (not running here). **Environment**, covered by CI (green on `16cb9f3`). The nut-12 DB acceptance and `tests/integration` suites were excluded from the local vitest run for the same reason.
- 12 Chromium: my own specs. The hostile-path assertion matched legitimate adjacent `</script><script>` tags, an RSC request answered 307 (no `_rsc` redirect handling), and the console check did not allow the browser's own note for 404 documents. **Test defects**, fixed in the spec commit that goes with this report; green in run 3.
- 22 Firefox and WebKit: 30 s timeouts under four parallel workers (axe and contrast specs of NUT-14, `nut-14-toast` close button and ring, banner-cookie and no-sideways-scroll), and a WebKit "unsupported colour" in `nut-14-qa-toast` (dark). All passed in run 3 at two workers. **Environment (load)**, consistent with the developer's report for `nut-14-toast` on master (I did not run master myself).
- 2 WebKit and Firefox: the same G-02 404-note test defect as on Chromium (WebKit dark), counted with the test defects.
- 1 Firefox: "Back and Forward move focus to the H1" waited for a URL pattern already true on the starting page, a race in my test. Fixed with `leftDay()`; green in runs 4 and 5.
- Known and marked, not counted as failures: DEF-005 (`nut-14-qa-toast` AC3-14, NUT-77, deferred, C29) stays red-by-design in `nut-14-qa-toast` (`test.fail`); the NUT-15 `test.fail` markers for DEF-009 to DEF-012 flip red when the defect is fixed.

I did not repeat the entire 1365-test run after the last test fixes; specs outside NUT-14 and NUT-15 were last run in run 2 (all passed apart from the environment item above), and every NUT-14 and NUT-15 spec was re-run green afterwards (runs 3 to 5).

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| CLS, LCP, TTFB (real Chromium, medians of 5) | NFR perf, C32 | `e2e/perf/nut-15-qa-cls-lcp.spec.ts`, mobile and desktop | Pass: see C32 table |
| Lighthouse mobile (simulated 4x CPU, slow 4G), 3 runs, median, repo config | C32, G-08, OQ-11 | `@lhci/cli@0.17.0 autorun --config=.github/lighthouserc.json` | **`/` LCP 2644 ms (limit 2000): fail; Diary 1888 ms pass with 112 ms margin; CLS 0; server response 563 ms (limit 600)**. DEF-013 |
| OQ-15: does Lighthouse accept the unknown (404) URL | OQ-15 | same run with `/qa-missing-nut15` | **No**: `ERRORED_DOCUMENT_REQUEST`, "Status code: 404". It cannot be added to `lighthouserc.json`; the unknown URL is covered by the Playwright perf spec only |
| Security smoke | SEC-05, SEC-07 | 14 hostile paths, header checks, error-page leak scan | Pass except the 500 of DEF-009; security headers on 404s; no Set-Cookie; path echoed only percent-encoded inside nonced framework data |
| CSP in a real browser | ADR-007 | G-02, G-03 | Pass |
| Accessibility | NFR-a11y | axe (serious and critical) on the Diary, bad date and unknown URL at 320/768/1440 in light and dark; keyboard walk; route focus; contrast specs of NUT-14 | Pass; one defect: skip link target size 21 px (DEF-010, WCAG 2.5.8) |
| Responsive, no sideways scroll | NFR-06 | 9 widths x 2 themes x pages | Pass; latent DEF-012 |

### C32 figures
| URL | Method | CLS | LCP | TTFB / server response |
|-----|--------|-----|-----|------------------------|
| `/` (to today's Diary) | Playwright mobile, median of 5 | 0.0000 | 984 ms | 334 ms |
| `/` | Playwright desktop | 0.0000 | 196 ms | 45 ms |
| `/diary/2026-11-18` | Playwright mobile | 0.0000 | 852 ms | 155 ms |
| `/diary/2026-11-18` | Playwright desktop | 0.0000 | 200 ms | 34 ms |
| `/qa-missing-nut15` | Playwright mobile | 0.0002 | 832 ms | 155 ms |
| `/qa-missing-nut15` | Playwright desktop | 0.0000 | 124 ms | 14 ms |
| `/` | Lighthouse mobile, 3 runs | 0 | **2644 ms median** (2291 to 2743) | 563 ms |
| `/diary/2026-11-18` | Lighthouse mobile, 3 runs | 0 | 1888 ms median (1825 to 2066) | 563 ms |
| unknown URL | Lighthouse | not measurable (OQ-15) | | |

LCP render delay (a diagnostic, target 300 ms): 110 to 167 ms on desktop; 651 to 697 ms on emulated mobile (the element is the H1, and the unknown page's paragraph). It is not an `nfr.yml` assertion, per architecture; the deterministic guard (G-12) passes.

## Exploratory Testing
Sessions were automated probing plus hand curl probes, not a human walk-through (the human preview checks of section 15 of the test cases need the Vercel preview and are Santhosh's). Charters:
- EXP-1 "Break the shell": width sweeps at 767/768 and 1023/1024, rapid collapse toggles, back and forward after each, new tab and new context: no defect (AC2, AC9 specs).
- EXP-2 "Break the dates and URLs": malformed dates, impossible calendar dates, trailing slashes, upper case, encoded characters, 10 and 100 KB paths: found DEF-009 and DEF-011.
- EXP-4 "Keyboard walk": Tab order, skip link, tooltips, no hidden shortcut: found DEF-010.
- Source reading of the built CSS confirmed the DEF-010 cause (specificity of `.focus\:not-sr-only:focus`).
- Lighthouse probing: found DEF-013 and the 404 limitation (OQ-15).
- Not done: EXP-3 (side-by-side with the wireframes) and a screen-reader pass need a person (Santhosh, section 15).

## Defects
All five were introduced by NUT-15: master has no `/diary`, no skip link, no app shell and no `(app)` route group.

| ID | Jira / GitHub | Title | Severity | Status | Linked AC |
|----|---------------|-------|----------|--------|-----------|
| DEF-009 | NUT-82 / #50 | `/diary/<malformed %>` answers 500 | Sev-3 | Open | AC5-06, SEC-05 |
| DEF-010 | NUT-83 / #51 | focused skip link 21 px high (padding lost to specificity) | Sev-3 | Open | AC7-02, AC7-09 |
| DEF-011 | NUT-84 / #52 | bad-date 404 has an empty server HTML body | Sev-3 | Open | AC5-02, AC5-03 |
| DEF-012 | NUT-85 / #53 | 400 unbroken characters widen the page (latent) | Sev-4 | Open | AC10-04 |
| DEF-013 | NUT-88 / #57 | Lighthouse LCP for `/` 2.6 s against 2.0 s; Diary borderline | Sev-3 | Open, master to rule | G-08, G-09, OQ-11 |

Existing and not new: DEF-005 (NUT-77, toast timer not paused by keyboard focus) stays deferred (C29). The `test.fail` markers in my specs tie each new defect to its test.

## Residual Risks / Notes
- **DEF-013 is the item master must rule on.** Real browsers pass comfortably; the Lighthouse lab figure on `/` fails because the redirect costs about 590 ms simulated. Options: measure the Diary (not `/`) as the NFR target, run the dispatch workflow on a GitHub runner for an authoritative figure (my machine was loaded; 4 of 6 runs warned of a slow CPU, but `/` failed in every run), or remove the redirect. `nfr.yml` is dispatch-only, so CI would not catch a regression either way.
- Server response is 563 ms against 600 ms, with 37 ms margin, in the simulated figure.
- WebKit coverage is reduced by design (link Tab order, link-click focus and the SameSite assertion are skipped); keyboard coverage on WebKit is therefore lower than on the other two engines.
- G-07 was measured by one method; the second method (response sizes) was not run.
- Open items for people, not tests: the preview checks of section 15 (Santhosh), EXP-3 and a screen-reader pass.
- Follow-up for the developer's NUT-14 spec: `e2e/nut-14-toast.spec.ts:129` could pause the toast before tabbing to the close button; do it only if it does not hide DEF-005.
- My tooling gaps: the `rm` command is denied in my shell, so stray scratch files in `.claude/tmp/` (`probe1.cjs` to `probe4.cjs`) could not be removed (gitignored; housekeeper please clear). The playwright and chrome-devtools MCP servers failed to connect; I used the Playwright test runner and a local Chrome with the Lighthouse CLI instead.
- When a defect is fixed: remove the matching `test.fail` marker (Playwright flags a stale marker), then DEF status goes to Verified.

---

## Round 2 addendum (F5, gate-log D-024)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Date | 2026-12-12 |
| Code head verified | `b758187` (feature branch, also contains QA automation `a79f2ec`). Commits since round 1: fixes `5a160ec` (DEF-009, DEF-010), `812c186` (SEC-08, SEC-09/QLT-13); QA tests `9c2e2fa`, `73b2f78`, `a79f2ec`; delta reviews `b758187`. This addendum changes docs only |
| Environment | local Windows 11, Node 24, `npm run build` then `next start --port 3100`, PostgreSQL 17 container on port 55432 (up), Playwright Chromium, Firefox, WebKit; run under build-lock-3 with 2 workers while other agents' jobs ran on the same machine (CPU at 100% during the run) |
| **Recommendation** | **ACCEPT with conditions**: every AC passes except the deferred parts of AC5-02/03 (DEF-011, C36) and AC10-04 (DEF-012, C37); no open Sev-1 or Sev-2; no unexpected failure; PR CI green on the final code head. Carried conditions: C36, C37, C38 (DEF-013), C29 (DEF-005) |

### Fix verification
| Defect | Jira / GitHub | Fixed in | Result on `b758187` |
|--------|---------------|----------|---------------------|
| DEF-009 `/diary/<malformed %>` 500 | NUT-82 / #50 | `5a160ec`, `812c186` | **Verified.** The two `test.fail` markers are gone; AC5-06 now asserts exactly 404 (not just "never 5xx") for `/diary/%`, bad UTF-8, `/%`, `/qa-missing%` and another route, each with no extra header, `Next-Router-Prefetch: 1` and `Purpose: prefetch`, headers intact, nothing echoed. `nut-15-qa-routes`: 66 passed plus the one DEF-011 expected failure |
| DEF-010 focused skip link 21 px | NUT-83 / #51 | `5a160ec` | **Verified.** AC7-09 "focused skip link at least 24 px high and wide" passes without a marker on Chromium and Firefox (WebKit skips link Tab order by design); axe zero serious/critical |
| DEF-014 `nfr.yml` breaks NUT-12 AC8-04 | NUT-89 / #59 | QA, F1 | **Verified.** PR CI `quality` job: 74 files, 1120 passed, 1 skipped on `b758187` (also green on `73b2f78`). Local full Vitest agrees |
| DEF-011 empty server body on bad-date 404 | NUT-84 / #52 | not fixed (F4 did not resolve it) | Still reproduces: the AC5-02 `test.fail` for `/diary/not-a-date` holds. Deferred, C36 (STORY-01.08 gate, blocks G8) |
| DEF-012 unbroken text widens the page | NUT-85 / #53 | not fixed | Still reproduces on `b758187`: the AC10-04 `test.fail` holds on Chromium, Firefox and WebKit. Deferred, C37. See "#53 and PR #54" below |
| DEF-013 Lighthouse LCP for `/` | NUT-88 / #57 | not fixed | Unchanged. C38: architect amends section 7 by Thu 17 Dec; I dispatch `nfr.yml` on a GitHub runner within one working day of the merge. The local figures remain non-authoritative |
| DEF-005 toast timer not paused by focus | NUT-77 | not fixed | Unchanged, `test.fail` holds on Chromium and Firefox (C29) |

The `test.fail` markers still in the e2e specs are exactly DEF-005, DEF-011 and DEF-012, each naming DEF ID, Jira key and condition (D-024 (b)). None was added or removed in this round. No test was skipped, weakened or deleted; the only count change is the removal of the DEF-009 and DEF-010 markers, which became plain passing tests.

### Regression on `b758187`
| Suite | Command | Result |
|-------|---------|--------|
| Build | `npm run build` | pass (same pre-existing edge-runtime `process.exit` warning) |
| Unit, acceptance, integration, with coverage | `npx vitest run --coverage --maxWorkers=2` (includes `tests/acceptance/nut-12/**` and `tests/integration/**`, database up) | 74 files, 1121 tests: 1120 passed, 1 failed on the first run. The failure was nut-12 AC3-04 timing out at 68 s while the machine was saturated; the file re-run alone passed 47 of 47. Not a product or test defect |
| Full e2e, 3 browsers | `E2E_ALL_BROWSERS=true npx playwright test --retries=0 --workers=2` | 1407 tests, 54.7 min: 1175 passed, 12 failed, 220 skipped. All 12 failures were re-run (below) and passed, so the result is **1187 passed, 0 failed, 220 skipped** |
| Re-run of the 12 (plus their sibling cases), `--workers=1` | the same spec lines, Firefox and WebKit | 21 of 22 passed; the one miss (WebKit AC9-03, locator wait for the side menu in a new context) passed 3 of 3 with `--repeat-each=3` |

Per browser, after the re-runs:

| Browser | Total | Passed | Failed | Skipped |
|---------|-------|--------|--------|---------|
| Chromium | 469 | 462 | 0 | 7 |
| Firefox | 469 | 373 | 0 | 96 |
| WebKit | 469 | 352 | 0 | 117 |

"Passed" includes the expected failures held by the markers above (Chromium 3, Firefox 2, WebKit 2). Skips are by design (variant-server cases and the WebKit exclusions listed in the AC matrix; request-level specs run on Chromium only).

**The 12 first-run failures (D-023/D-024 (3) classification: environment, load).** Firefox 3 (`nut-15-qa-no-sideways-scroll` light, dark, console) and WebKit 9 (`nut-14-qa-components` AC3-12 and AC3-15, `nut-14-toast` ring light and dark, `nut-15-qa-banner-cookie` AC9-03 and AC9-07, `nut-15-qa-csp-render` dark, `nut-15-qa-no-sideways-scroll` light and dark). Every one was a 30 s test timeout or a 5 s predicate timeout (`page.goto`, `locator.click`, `boundingBox`) while other agents' jobs saturated the CPU; the specs are the same ones that showed the same pattern in round 1 (`--workers=4`) and passed at lower load. All passed on re-run with no code change. Two are known to be load-sensitive: `nut-14-toast.spec.ts:129` on WebKit (the A6/X-2 item, DEF-005 under load, not NUT-15) and `nut-15-qa-banner-cookie` AC9-03. I treat none as a product defect. Expected-failure markers were not involved.

### CI on the final head
| Run | Head | Result |
|-----|------|--------|
| 48971915186 | `73b2f78` | success (quality, security, e2e) |
| 48972778241 | `b758187` | **success**: `security`, `quality` (1120 passed, 1 skipped), `e2e` (Chromium, 462 passed in 2.1 min). https://github.com/sankumar76/Nutrelia-App/actions/runs/48972778241 |
| 48972722411 | `a79f2ec` | cancelled (superseded by the next push) |

`b758187` is byte-identical to the recommended code; the commit that carries this addendum changes only `docs/07-qa/**`. Its CI run is cited in the Jira and PR hand-off.

### #53 and PR #54
GitHub issue #53 is our own DEF-012 (NUT-85). On `b758187` it **still reproduces**: the AC10-04 test (400 unbroken characters appended to `main` at 1440 px widen the page) is an expected failure on all three browsers, so the page does scroll sideways with such text. It stays deferred under C37 and blocks G8; the fix (`min-w-0` on the main flex child, `overflow-wrap: anywhere` on user text) belongs to the first story that renders user-entered text in `main`. An outside contributor's PR #54 claims to fix it. I did not check it out, read its code or run it; it is untrusted, and any change to the app shell for this issue goes through the normal story and review path.

### Residual risks (unchanged by this round)
- DEF-013 and RISK-019: NFR-01 is measured only by a manual `nfr.yml` dispatch (C38). A Diary median LCP above 2,000 ms or server response above 600 ms on the runner is a Sev-2 against NUT-15 and blocks the next story merge.
- Local e2e is load-sensitive on Firefox and WebKit at 2 workers when the machine is shared; CI (Chromium on PRs, all browsers on `master` pushes) is the authoritative signal. RISK-018 stands: watch the first `master` push run (M4).
- The section 15 human checks (wireframe comparison, screen-reader pass, Vercel preview) remain with Santhosh.
