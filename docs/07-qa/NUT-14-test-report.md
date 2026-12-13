# Test Report: NUT-14 (STORY-01.04) Design tokens and base components (DS-01 part 1)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | code of `c50c7ec` (developer head, round-1 fixes) plus QA tests, report head named in the PR comment; PR [#32](https://github.com/sankumar76/Nutrelia-App/pull/32) on `feat/NUT-14-design-tokens-components`; the commits after `c50c7ec` (`e5aaa00`, `b87eaa6`, `daa2548`) change tests and docs only, no `src/` |
| Environment | Windows 11, Git Bash, Node 24.19.0, production build (`npm run build`, then `next start` with `APP_ENV=ci`), Playwright Chromium, Firefox 1572 and WebKit 2388 for the cross-browser run; CI on `ubuntu-latest` |
| Date | 2026-12-10 |
| Design | [NUT-14-test-cases.md](NUT-14-test-cases.md) v0.2 (every designed case automated or run as designed; corrections in its section 17) |
| **Recommendation** | **ACCEPT** for the story gate: AC-1 to AC-9 pass in Chromium, the CI browser for pull requests; no open Sev-1 or Sev-2 defect. Four open Sev-3/Sev-4 defects (DEF-004 to DEF-007) are listed below; none blocks G7 by rule. DEF-006 and DEF-007 turn the next push to `master` (all three browsers) red or flaky, so the developer should fix them before or right after the merge. |

## Summary
All nine acceptance criteria are verified by automated tests against the production build, in both themes, with QA's own oracle (`tests/acceptance/nut-14/ux-tokens.ts`) rather than the developer's expectations. Full regression is green: lint, `tsc`, 753 unit tests (+1 expected failure) with the coverage gate, build, and 244 Chromium e2e tests. A one-off Firefox and WebKit run found the product correct in all three engines except an intermittent Firefox first-frame case (DEF-006) and three cross-browser failures in the developer's own e2e spec (DEF-007). Mutation checks prove the developer's contrast and no-hex tests are not vacuous.

## AC Verification Matrix
Test IDs refer to the test cases file; "unit" = Vitest in `tests/acceptance/nut-14/` and `tests/design/`, "e2e" = Playwright in `e2e/nut-14-*.spec.ts` (Chromium).

| AC | Test ID(s) | Technique | Result | Evidence |
|----|-----------|-----------|--------|----------|
| AC-1 tokens once, light and dark, mapped to shadcn (`--primary`, `--ring`, `--destructive`, `--destructive-foreground`, `--radius`, `--sidebar-*` aliases) | AC1-01 to AC1-11 | Oracle comparison, boundary, negative (removed tokens), alias check; browser-resolved aliases | Pass | unit `ac1-tokens` 20 tests, `tokens-ac1` 7; e2e AC1-07, AC1-08, AC1-09 (computed values, both themes); every token of QA's fixture found, light and dark values equal, none declared twice, 9 removed tokens absent |
| AC-2 Inter self-hosted, type scale, tabular numbers, spacing | AC2-01 to AC2-06, AC2-07 (lint) | Network recording, computed styles, sensitivity check | Pass | e2e AC2-01 on `/`, 404 and `/dev/components`, both themes: every request same-origin, font is a woff2 under `/_next/static/media`; AC2-03 only 12/14/18/24 px and 400/600/700; AC2-05 tabular digits equal width, proportional digits not (sensitivity holds); `npm run lint` clean |
| AC-3 base components, one Button size, four variants, heights, Field form, toast, tooltip | AC3-01, 02, 04 to 17, TO-01 to TO-14, A3, A4 | Source parse, class and markup, computed styles, interaction, lint probes | Pass (DEF-005 Sev-3 and DEF-004 Sev-4 open, not AC failures: see below) | unit `ac3-components` 38, `lint-guards` 8; e2e `nut-14-qa-components` 15, `nut-14-qa-toast` 23; Button `secondary`/`link`/sizes absent, `tsc` fixture rejects them; 44 px below 768 and 40 px from 768 as `min-height`; toast look, 5 s timeout, hover pause, Undo by keyboard measured; AC3-03 provenance: see "Deviations" |
| AC-4 theme follows the system, no flash, no console or CSP errors | AC4-01 to AC4-10 (AC4-11 cross-browser run) | Computed styles, first-frame hook with sensitivity case, CSP violation event log, nonce comparison | Pass in Chromium; Firefox intermittent (DEF-006) | e2e `nut-14-qa-tokens-theme` 47: dark and light on `/`, 404 and `/dev/components`, zero console errors or warnings, exact CSP violation set (3 x `style-src-attr` on `INPUT`, ADR-007), fresh nonce per request, theme script carries it, delayed-scripts first frame right, live switch and 20 rapid toggles consistent, blocked `localStorage` safe |
| AC-5 token contrast test (UX section 8 pairs, destructive pair included) | AC5-01, 03, 04, 02 (mutation), TO-02, TO-11 | Own WCAG calculator over 40 pairs; rendered contrast; axe; mutation | Pass | unit `ac5-contrast` 12, `contrast-ac5` 6; e2e `nut-14-qa-contrast-a11y` 20 (every text element and hover state, destructive Button in dark, axe: 0 serious or critical, 0 `color-contrast`); mutation proofs below |
| AC-6 no hex outside `globals.css`, negative fixture | AC6-01 to AC6-06, AC6-03 (mutation) | Negative strings (3, 4, 6, 8 digits, both cases), false-positive table, scope not vacuous, mutation | Pass | unit `ac6-no-hex` 33, `no-hex-ac6` 18; zero hex in the real tree; probes `#0f766e` in `style`, `dark:bg-[#0b1220]`, `fill="#0d9488"` each turn the developer's scan red with `file:line`; green again after removal |
| AC-7 focus ring (3 px `--brand-ink`, 2 px offset) and reduced motion | AC7-01 to AC7-09, TO-07 to TO-10, TO-12 | Tab sequence on every stop, both themes; computed outline, ring contrast, geometry clip, forced colours, reflow | Pass | e2e `nut-14-qa-focus-motion` 59: every Tab stop solid 3 px / 2 px, correct colour, no ring `box-shadow`; mouse click leaves no ring; reduced motion stops the shimmer and 0 s transitions (with sensitivity case, live change); 200 % zoom and widths 320 to 1440 with no horizontal scroll; forced colours keep borders. DEF-004 (latent second ring in `FieldLabel`) and DEF-005 (toast timer and keyboard focus) are the only gaps |
| AC-8 Logo component | AC8-01 to AC8-06, AC8-08 | Source assertions, computed `stop-color`, two instances, grep | Pass | unit `ac7-ac8-ac9-source` 22; e2e AC8-03 (gradient and glyph from `--logo-a/-b/-ink`, switch at runtime, light and dark), unique gradient ids per instance (source), no gradient outside `logo.tsx`/`globals.css`. AC8-07 visual match with the wireframe is left to Santhosh (H-05) |
| AC-9 `/dev/components` gallery | AC9-01 to AC9-04, B5 | Structure, counts, import allow-list; nothing links to it | Pass | e2e `nut-14-qa-components` 15 (8 Buttons = 4 variants x 2 states, 3 Inputs, 3 Checkboxes, all states, form with one invalid field linked and announced, focus moves to the first invalid field); `scans-ac8-ac9` 4 and `ac7-ac8-ac9-source` |

**AC pass count: 9 of 9** (Chromium). Round-1 fixes A1 to A5, B1 to B5, B10 verified (table in the test cases file, section 11.2).

## Automated Test Results
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Lint | `npm run lint` (ESLint + Prettier) | n/a | clean | 0 | n/a | n/a |
| Type check | `npx tsc --noEmit` | n/a | clean | 0 | n/a | n/a |
| Full unit regression | `npm test` (Vitest with the per-file coverage gate) | 754 in 50 files | 753 + 1 expected failure (`it.fails`, DEF-004) | 0 | 0 | 107 s |
| of which NUT-14 acceptance (QA) | same run, `tests/acceptance/nut-14/` | 154 | 154 | 0 | 0 | |
| of which NUT-14 developer | same run, `tests/design/` | 35 | 35 | 0 | 0 | |
| Build | `npm run build` | n/a | succeeds; routes `/`, `/_not-found`, `/api/health`, `/api/live`, `/dev/components`; one pre-existing warning (`process.exit` in `src/instrumentation.ts` under the Edge analyser, from NUT-11, not this story) | 0 | n/a | |
| Full e2e, Chromium | `npm run test:e2e` | 245 | 244 (includes 1 expected failure: DEF-005 `test.fail`) | 0 | 1 (AC4-03 sensitivity, light: by design, the stripped page is wrong only in dark) | 1.7 min |
| of which NUT-14 | same run | 193 (QA 164, developer 29) | 193 minus the skip | 0 | | |
| Cross-browser, Firefox + WebKit | `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-14 --project=firefox --project=webkit` (run without other load) | 386 | 378 (includes 2 expected failures, DEF-005) | **4** (see below) | 4 (by design) | 9.8 min |
| Dependencies | `npm audit --audit-level=high` | | 0 vulnerabilities | | | |
| CI, first push (`2ac7130`, run 48715651074) | GitHub Actions, Chromium | 245 | 241 + 1 flaky | 2 | | security and quality jobs green; **e2e red**: the QA Tooltip contrast case (both themes) measured 0 text samples on Linux because Radix had closed the tooltip after a late scroll (test defect, QA-owned, not a product defect); AC4-03 dark failed once and passed on retry (DEF-006) |
| CI, after the QA fix | see the PR comment | | | | | second run (`3755df4`, run 48716508101): the contrast case passed, but AC7-05 (tooltip, reduced motion) failed twice on Linux for the same reason (the tooltip had closed after a scroll). All keyboard-focus tooltip cases now use `openTooltipByFocus` (blur, scroll into view, focus, retry until the `role=tooltip` node exists; a tooltip that never opens still fails), and the contrast case measures an opaque sample, so it is stricter than before; 24 of 24 local repeats pass |

Cross-browser failures: Firefox AC4-03 dark (QA, intermittent, DEF-006); Firefox and WebKit AC-9 form CSP case and WebKit dark toast ring case, all in the developer's `e2e/nut-14-design-tokens.spec.ts` (DEF-007). A first attempt of this run at the same time as a disk scan produced Firefox timeouts; it was discarded and repeated alone, so the numbers above are from the clean run.

### Mutation proofs (scratch worktree of `daa2548`, never on the branch)
| Case | Mutation | Developer's test result |
|------|----------|-------------------------|
| AC5-02 (a) | dark `--text-2` `#b6c2d4` to `#5b6b80` | `contrast-ac5` and `tokens-ac1` red; green restored |
| AC5-02 (b) | light `--field-border` `#64748b` to `#cbd5e1` (about 1.4:1) | `contrast-ac5` (2 cases) and `tokens-ac1` red |
| AC5-02 (c) | dark-only `--field-border` to `#3b4a63`, light untouched | `contrast-ac5` and `tokens-ac1` red |
| AC6-03 | `qa-probe.tsx` with hex in `style`, in a `dark:bg-[...]` class, in an SVG `fill` | `no-hex-ac6` red each time, names `src/components/ui/qa-probe.tsx:1 #...`; green without the file |

## Non-Functional Checks
| Check | NFR | Method | Result |
|-------|-----|--------|--------|
| Third-party requests | NFR-04 | Request recording on `/`, 404, `/dev/components`, both themes (AC2-01) | Pass: all same-origin, no Google host |
| CSP | ADR-007, NUT-11 AC-8 | Header and violation log (AC4-05, AC4-06), NUT-11 specs unchanged | Pass: no `unsafe-inline` in `script-src` or `style-src`; only the three documented `style-src-attr` events |
| Accessibility | NFR-05 | axe (no serious or critical, no `color-contrast`) on `/`, 404, gallery with toast and tooltip open, 360 and 1440 px, both themes; keyboard sequence; reduced motion; forced colours; WCAG 1.4.12 spacing | Pass. DEF-005 (WCAG 2.2.1 toast timing, keyboard) and DEF-004 (latent) are the exceptions |
| Responsive | NFR-06 | No page-level horizontal scroll at 320, 360, 767, 768, 1023, 1024, 1440 px | Pass in all three engines in the clean cross-browser run |
| Browser support | NFR-07 | Chromium CI; Firefox and WebKit once | Pass with DEF-006 and DEF-007 |
| Bundle | NFR-01 | Not re-measured by QA; the performance review measured 150.3 KB gzip for `/` and 236.6 KB for `/dev/components` (dev-only route), see `docs/06-reviews/NUT-14/performance.md` (PRF-01, GitHub #35) | Reviewer evidence, no QA number |
| Supply chain | | `npm audit --audit-level=high`; LF endings of 13 tracked files under `src/components/ui` and `globals.css`; no build output or screenshot committed | Pass |
| Security smoke | | No input, auth or data in this story. Error leakage: 404 page and gallery show no stack or path | Pass |

## Exploratory Testing
No separate manual session was run in this phase. The charters were covered by automation: EXP-1 (rapid system-theme toggling x20, corrupt and blocked `localStorage`, delayed scripts, live theme change, zoom 200 %, text-spacing 1.4.12, forced colours) and EXP-2 (every component state, disabled plus focus, tooltip with keyboard and mouse, toast timing, hover versus focus). That is where DEF-004, DEF-005 and DEF-006 came from. Not done: print preview, 500 % zoom, mobile Safari input zoom, RTL text, 50 simultaneous toasts. EXP-3 and the five preview checks H-01 to H-05 (look against the approved wireframe, no flash on a real phone, Firefox dark reload) are **not run** and belong to Santhosh at sprint review.

## Defects
| ID | Title | Severity | Status | Linked AC | Jira / GitHub |
|----|-------|----------|--------|-----------|---------------|
| DEF-005 | Toast dismissed after 5 s while it or Undo has keyboard focus (UX A-07, WCAG 2.2.1) | Sev-3 | Open | AC-3, AC-7 | NUT-77 / #37 |
| DEF-004 | `FieldLabel` carries a second 50 % alpha focus ring (latent, not used by any story yet) | Sev-4 | Open | AC-7 | NUT-78 / #38 |
| DEF-006 | Firefox and CI Chromium, dark system theme: an early frame can show the light theme (intermittent: 3 of 4 Firefox runs, 1 CI Chromium run, P2) | Sev-3 | Open | AC-4 | NUT-79 / #39 |
| DEF-007 | Developer e2e spec fails on Firefox and WebKit (CSP wording and count, WebKit `box-shadow`); test defect, product unaffected | Sev-3 | Open | AC-9, AC-7 | NUT-80 / #40 |

All four are linked to NUT-14 in Jira ("relates to") and cross-linked to their GitHub issues. Sev-1: 0, Sev-2: 0, Sev-3: 3, Sev-4: 1. The two known-defect tests stay strict (`test.fail`, `it.fails`) and turn red the day the defect is fixed, which tells the developer to remove the marker.

## Deviations and Residual Risks
- **AC3-03 shadcn provenance not proven.** `npx shadcn@latest diff <component>` (CLI 4.24.1) answers "No updates found" for every component, including the Button the story edited on purpose, so it cannot show local differences. The edits are judged from the PR and the standards review (ADR-005). Residual risk: low.
- **DEF-007 gates the merge to `master`**, not the story: CI runs Chromium, Firefox and WebKit on `push` (`E2E_ALL_BROWSERS`). Unless the developer fixes DEF-007 and DEF-006 first, the first post-merge run is expected to fail or flake.
- DEF-005 matters for the diary Undo toast of the LOG stories: they inherit it unless it is fixed first.
- Bundle size is checked by the performance reviewer only; no CI budget check exists yet (#35).
- Santhosh's checks H-01 to H-05 and the AC8-07 visual match are pending; the Logo glow (OQ-11) remains a question for ux-expert.
- The "Test corrections made in phase 2" (test cases section 17) changed 17 QA expectations to match the written spec or an engine fact; none loosened a check without a replacement.

## Issues for other roles
| To | Item |
|----|------|
| developer | Fix DEF-007 (spec) and decide DEF-005, DEF-006, DEF-004; then switch the two known-defect tests to plain `it`/`test`. |
| ux-expert | OQ-11 (Logo glow). |
| solution-architect | #35 (CI check for the 200 KB budget). |

---

## Round 3 addendum (F7, 2026-12-11, head `c65aa58`)

**Recommendation: ACCEPT** (G7 for merge to `master`). All nine ACs still pass; DEF-004, DEF-006 and DEF-007 are fixed and verified; no open Sev-1 or Sev-2 defect; no new product defect. One QA test defect found and fixed (DEF-008, Sev-4). Residual risk for the first post-merge `master` run is stated in "Merge risk" below; it is a judgement, not a guarantee.

Environment: Windows 11, Node 24.19.0, production build of `c65aa58` (`npm run build`, same one warning), Playwright Chromium, Firefox, WebKit, PostgreSQL 17 container, `E2E_ALL_BROWSERS=true`. Suites were run one after another, nothing else running.

### F7 results
| Check | Command | Result |
|-------|---------|--------|
| AC4-03 dark x10, Firefox | `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-14-qa-tokens-theme.spec.ts -g "AC4-03 the theme is right.*\(dark\)" --project=firefox --workers=1 --repeat-each=10` | **10 of 10 pass** (before the fix: 3 of 4 runs red) |
| AC4-03 dark x10, Chromium | same, `--project=chromium` | **10 of 10 pass** |
| Full e2e, three browsers | `E2E_ALL_BROWSERS=true npx playwright test --workers=3` (3 workers: the developer's choice; the machine handles it, the default of 7 overloads it; `retries` is 0 locally, CI uses 1) | 738 tests: **695 passed, 4 failed, 39 skipped** (12.2 min). Per browser, chromium 246: 244 passed, 1 failed, 1 skipped; firefox 246: 225 passed, 2 failed, 19 skipped; webkit 246: 226 passed, 1 failed, 19 skipped. "Passed" includes one expected failure per browser (DEF-005 `test.fail`, AC3-14, still red as designed). Skips are the by-design ones (AC4-03 sensitivity in light; NUT-12 outage cases and `env-fail-fast` outside Chromium) |
| Unit regression | `npm test` | **764 of 764 pass**, 52 files, coverage gate green (1 m 59 s). `npx tsc --noEmit` 0 errors; Prettier and ESLint clean on the file I edited |
| Re-check after my test fix | `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-14-qa-components.spec.ts --workers=3` | 45 of 45 pass |

The 4 failures of the full run, none a NUT-14 product failure:
| # | Case | Cause | Disposition |
|---|------|-------|-------------|
| 1 | Chromium AC3-12 (labels and autocomplete) | QA test race: counted `aria-hidden` Radix checkbox inputs that exist only in the server HTML, before hydration | **DEF-008**, fixed (`waitForHydration`), 40 of 40 repeats, 45 of 45 file run |
| 2, 3 | Firefox and WebKit NUT-12 AC6-05 | `afterAll` calls `app.stop()` although `beforeAll` never ran (the describe skips outside Chromium); fails on the first attempt, passes on the retry | Pre-existing: the same two cases were "flaky" (green) in master's push run for NUT-12 (47537212231). Re-run with `--retries=1`: 2 flaky, then green. Part of #42 |
| 4 | Firefox `security-headers` "404 page renders without CSP violations" | `waitForLoadState("networkidle")` timed out at 30 s | #42, see below |

### Defect verification
| ID | Result | Evidence | Status now |
|----|--------|----------|------------|
| DEF-006 (NUT-79 / #39) | Verified | `ThemeInitScript` is in `<head>` (`layout.tsx`, `theme-init-script.tsx`); AC4-03 dark 10/10 Firefox and 10/10 Chromium; full run: AC4-03 dark and light pass in all three browsers, sensitivity case (stripped page wrong in dark) still passes in all three, so the test still detects the defect | Fixed and verified |
| DEF-007 (NUT-80 / #40) | Verified | `nut-14-design-tokens.spec.ts` and `nut-14-toast.spec.ts` have no failure in Chromium, Firefox or WebKit | Fixed and verified |
| DEF-004 (NUT-78 / #38) | Verified | Three classes gone from `field.tsx`; strict test is a plain `it` and passes in the 764; no `it.fails` left in `tests/acceptance/nut-14/` | Fixed and verified |
| DEF-005 (NUT-77 / #37) | Not in the F-list; still open, unchanged | `test.fail` (AC3-14) still red as designed in all three browsers | Open, Sev-3; no Sev-1/2, so not a G7 blocker by rule, but I found no recorded decision to fix or defer it: master or product-owner should record one (the LOG Undo toast inherits it) |
| DEF-008 (NUT-81 / #43) | New, test defect | see above | Fixed and verified |

Test count did not go down: Chromium 246 now against 245 at `b8a7bde`; nothing skipped or weakened (the only edit to a test is the added wait in AC3-12).

### #42 and the merge risk (Recommendation, not a decision)
Facts I measured:
1. Master history: only two pushes to `master` reached the e2e job so far, both all-browser and green: NUT-11 (47355637952, 103 passed) and NUT-12 (47537212231, 120 passed, **2 flaky** = the AC6-05 first-attempt failure on Firefox and WebKit above, green on the retry). The NUT-11 Firefox networkidle specs passed first time in both runs (ubuntu, 2 workers, 156 tests in 32 s).
2. Same Firefox networkidle group (`security-headers`, `nut-11-ac8-headers-extended`, `nut-11-a11y-basics`; 33 tests x5 repeats, `--workers=2 --retries=0`, this Windows machine): **master `a0e600f` (built in a scratch worktree, removed afterwards) 0 of 165 and 0 of 165; NUT-14 head 5 of 165 and 2 of 165** (7 of 330, 2.1 %; Fisher exact p about 0.01). Failures come in pairs on one worker (home and 404 back to back), and a retry in a fresh worker passed. A serial probe of 60 Firefox page loads, alone and 3 processes at once, never failed to reach network idle, so I could not isolate the cause.
3. So #42 is **not demonstrably only pre-existing**: the `networkidle` pattern is fragile on master's code too (the developer saw it with the head script removed), but on this machine it appears only on the NUT-14 build. NUT-14 adds fonts, the Toaster and more JS to every page; I have no mechanism, only the rate difference.
4. CI behaviour: `retries: 1` on CI. A master run goes red only if the same case fails twice. If the 2 % per attempt held on Linux and attempts were independent, that is about 0.04 % per case, below 0.5 % for the 6 or so affected cases; the pair clustering and the machine difference make this uncertain. AC6-05 Firefox and WebKit will almost certainly show as "flaky" (green) again, as in the NUT-12 run.
5. Duration: the `e2e` job has `timeout-minutes: 20`. NUT-12's all-browser run took 2 min for 156 tests; this suite is 738 tests. Chromium alone is 1.6 min in CI, so I expect about 6 to 10 min for three browsers on 2 workers. Not measured on ubuntu: that needs a push to `master` (the workflow has no manual trigger).

Assessment: **likelihood that the first post-merge `master` run turns red: low (my estimate under 5 %, mostly from unmeasured Linux behaviour and runtime)**, expected visible effect is 2 to 3 "flaky" notes. I recommend merging, and fixing #42 right after as a QA/developer follow-up before the next story pushes to `master`: (a) replace `networkidle` by `load` plus the existing `window.next` check, (b) guard `app?.stop()` in the NUT-12 `afterAll` (or move the browser skip to a file-level guard) so Firefox and WebKit stop producing a flaky first attempt, (c) if (a) does not remove it, find what keeps Firefox's network busy on the NUT-14 build. None of these assertions needs weakening. I did not edit the NUT-11 or NUT-12 specs: they belong to #42 and changing them was outside F7.

### Merge-risk note on unproven items
Not measured: Linux Firefox/WebKit timing, ubuntu e2e duration, a screenshot of a first frame (H-02 on a real device remains Santhosh's check). Everything else in this addendum was run on `c65aa58`.

### Open defects after round 3
Sev-1: 0, Sev-2: 0, Sev-3: 1 (DEF-005, open, decision to record), Sev-4: 0 open (DEF-008 fixed). Follow-up issues: #35, #42.

## C35 addendum (PR #44, GitHub #42), 2026-12-11

Build under test: `ee13f16` on `fix/NUT-14-c35-e2e-networkidle` (base master `731cac8`), fresh `npm run build`, `APP_ENV=ci`, local docker Postgres, Windows 11, Node 24. Test-only change: `src/` is identical to master. I ran the suites one after another, `--retries=0` throughout.

### Measurement (same group, workers and repeats as the round-3 measurement of the networkidle specs)
| Run | Command (summary) | Result |
|-----|-------------------|--------|
| Firefox | `security-headers`, `nut-11-ac8-headers-extended`, `nut-11-a11y-basics`; `--project=firefox --repeat-each=5 --workers=2` | **165 of 165 passed, 0 failed, 0 flaky** (2.2 min). Before the fix on the NUT-14 head: 5 of 165 and 2 of 165 failed |
| WebKit | same files, `--project=webkit` | **165 of 165 passed** (1.4 min) |
| Full e2e | `E2E_ALL_BROWSERS=true --workers=3` | **697 passed, 41 skipped, 0 failed, 0 flaky** (14.2 min). Chromium 245 + 1 skipped, Firefox 226 + 20 skipped, WebKit 226 + 20 skipped. The 41 skips are the designed ones (NUT-12 AC-6 outage describe and the other Chromium-only cases on Firefox/WebKit, one theme case) |

The three `AC3-14 DEF-005` cases show as expected failures (`test.fail`, one per browser) and count as passed; DEF-005 is unchanged. NUT-12 AC6-05 no longer produces a first-attempt failure on Firefox or WebKit (it was "flaky" in master's NUT-12 run 47537212231 and in my round-3 retry run).

### No assertion weakened (`git diff master -- e2e`, read line by line)
| File | Change | Verdict |
|------|--------|---------|
| `e2e/support/app-ready.ts` (new) | `waitForAppReady`: `load`, then `window.next.version` defined and a React fiber on a DOM node (hydrated). Strictly a positive readiness check | Added wait only |
| `security-headers.spec.ts` | one `waitForLoadState("networkidle")` replaced by `waitForAppReady`; the `problems` toEqual([]) assertion is untouched | Not weakened |
| `nut-11-ac8-headers-extended.spec.ts` | three `networkidle` waits replaced; `consoleViolations`, `violationsOf`, `__qaParserRan`, `foreign` assertions untouched | Not weakened |
| `nut-12-ac6-health.spec.ts` | `database`/`app` typed `| undefined`; `afterAll` uses `app?.stop()` in `try`, `database?.drop()` in `finally`; each test gets its handles from `running()` which throws if `beforeAll` did not finish. No `expect` changed, none removed; no test skipped or removed | Not weakened. A failed `beforeAll` still fails the tests; teardown still drops the database |

Test count: 738 listed, same as before the change.

### Verdict for C35
Verified: networkidle is gone from the three specs, the AC6-05 teardown is guarded, no assertion changed, and the Firefox measurement is 0 of 165 (WebKit 0 of 165, full suite 0 failed). Residual: this machine's earlier 2 to 4 % Firefox rate is now zero in 330 runs, which is strong but not proof of zero on CI Linux; CI retries 1 as a backstop. Recommendation: **ACCEPT** (close #42 on PR #44 merge).

DEF-005 (Sev-3) remains open and is recorded as deferred by master: D-022 / C29.

## C35 round-2 QA (PR #44, GitHub #42), 2026-12-11

Build under test: code `9aedc13` (helper) plus the uncommitted AC8-13b control (committed with this note), on `fix/NUT-14-c35-e2e-networkidle`; the existing `.next` build (07:59) is newer than every `src/` change; `APP_ENV=ci`, local docker Postgres, Windows 11. All runs `--retries=0`, one command at a time.

Security's approval of PR #44 rests on AC8-13b (SEC-01). The test is added as a negative control: trusted page code adds a third-party `<script>` (reserved `.invalid` host, every foreign request aborted, nothing leaves the machine) 300 ms after `window.next` appears; AC8-13's observation window must see that request. The spec first failed lint (`no-unsafe-return` on `Reflect.get`); I replaced it with the typed `window as unknown as { __qaLate?: string }` read used elsewhere in the file. No assertion was changed.

| Step | Command (summary) | Result |
|------|-------------------|--------|
| Lint, format, types | `eslint` + `prettier --check` on the spec, `npx tsc --noEmit` | 0 errors |
| AC8-13 and AC8-13b, all browsers | `E2E_ALL_BROWSERS=true ... -g AC8-13 --workers=3` | 6 of 6 passed |
| NEW helper, 10 repeats per browser | `-g AC8-13 --project=<b> --repeat-each=10` (AC8-13 + AC8-13b) | chromium 20/20, firefox 20/20, webkit 20/20: **0 misses** |
| Firefox and WebKit, helper-using specs, 5 repeats | `nut-11-ac8-headers-extended` + `security-headers`, `--repeat-each=5` | firefox 150/150, webkit 150/150 |
| Full e2e | `E2E_ALL_BROWSERS=true --workers=3` | **700 passed, 41 skipped, 0 failed, 0 flaky** (13.7 min). 697 before plus the 3 new AC8-13b cases; the 41 skips are the designed ones |

### Does AC8-13b discriminate? (OLD helper control)
Scratch copy under `.claude/tmp/c35-old/` (not committed): the same spec, with `settleAfterLoad` replaced by the helper from `9aedc13^` (load plus `window.next` plus first React fiber, no quiet window).

| Browser | OLD helper: AC8-13b missed the late request | NEW helper |
|---------|----------------------------------------------|------------|
| Chromium | **10 of 10 missed** | 0 of 10 |
| Firefox | 0 of 10 (0 of 40 with 30 more repeats) | 0 of 10 |
| WebKit | 1 of 10 (1 of 40 with 30 more repeats) | 0 of 10 |

Honest reading: the control proves the failure mode on Chromium (the old wait returns before the late script is requested, every time), and the new window closes it. On Firefox and WebKit the old helper rarely misses this particular 300 ms case, because those browsers hydrate more slowly and the old wait happens to outlast it. So AC8-13b is a strong discriminator on Chromium and a weak one on Firefox/WebKit. It still passes 0 misses on all three with the new helper, which is what SEC-01 asked for, but on Firefox/WebKit that result is not independent proof that the old helper was broken there. A longer delay (for example 1 s) would likely discriminate on all three; I did not change the test because a larger delay would fall outside the stated 500 ms quiet window.

Residual risks (not blocking, from review): QLT-08 (a same-origin response slower than 500 ms followed by a third-party load is outside the window), SEC-06. Open defects: Sev-1 0, Sev-2 0, Sev-3 1 (DEF-005, deferred per D-022), Sev-4 0.

**Recommendation: ACCEPT** for C35 / PR #44. All of C35-a to C35-d are met: networkidle is gone, no assertion is weakened, the AC6-05 teardown is guarded, and Firefox shows 0 failures across 330 repeated runs earlier plus 150 + 150 + 20 here.
