# Test Report: NUT-256 (DEF-046), field text stays 14 px on a tablet when the soft keyboard shrinks the viewport

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | `53e1713` on `fix/NUT-256-field-text-tablet-keyboard` (PR #164), base `01f4dcf` |
| Environment | Windows 11 Pro, `next build` and `next start`, `APP_ENV=ci`, private database on `nutrelia-db`, Playwright Chromium, Firefox and WebKit, 2 workers, `--retries=0`, team lock `build-lock-3` |
| Date | 2026-12-24 |
| Test design | `docs/07-qa/NUT-256-test-cases.md` (commit `d3376de`, branch `qa/S3-defects-test-design`) |
| Traces to | NUT-115 Q29-AC-12 and Q29-AC-11 as extended for DEF-046 (consistency report 8.24.1); UX 4.6.1 v0.9.15, W = 1023 px |
| **Recommendation** | **NONE YET: interim report.** Verification paused at 10:51 on 2026-12-24 for critically low memory. Do not use this file for the story gate |

## Summary

Interim. So far, in Chromium and Firefox, the fix does what DEF-046 asks: tablet cells that are red on `01f4dcf` are green on `53e1713`, and nothing else changes. Still to run: full regression on WebKit, `npm test` with the QA specs, the CSS mutants (N-3). The QA specs (`e2e/nut-256-qa-*.spec.ts`, `e2e/support/nut-256-qa.ts`) are not committed yet: the pre-commit hook runs ESLint, which was not to be started during the pause.

## Verification matrix

| Pass criterion | Cases | Result | Evidence |
|----------------|-------|--------|----------|
| PC-1 tablet cells 14 px / 21 px / 40 px / 8 px at every keyboard step (AC-12a, AC-12b) | TB-1 to TB-5, `/login` and `/register` | Chromium and Firefox pass; WebKit head run pending | Head runs green; base runs red at 500 px high or less (table N-1) |
| PC-2 phone cells 16 px with their box, unchanged (AC-11a) | PH-1 to PH-9, PH-2, PH-6, PH-7 | Chromium, Firefox pass; WebKit pending | Same values on base and head |
| PC-3 desktop 14 px (16 px below 768 px) | DK-1 to DK-4 | Chromium, Firefox pass; WebKit pending | Same values on base and head |
| PC-4 boundary at W, written in UX 4.6.1 | BW-1 to BW-4 | Chromium, Firefox pass; WebKit pending | 1023 x 500 is 16 px, 1024 x 500 is 14 px, 1023 x 501 is 14 px, 767 and 768 x 450 are 16 px (44 and 40 px box); UX 4.6.1 "Width bound W" states 1023 |
| PC-5 box, line, padding, position, focus, value unchanged on resize | UB-1, UB-2, KS-1, KS-2 | Chromium, Firefox pass; WebKit pending | No sample of a second size in any KS-2 run on the head |
| PC-6 base and head differ only in tablet cells that were 16 px | N-2 | Chromium, Firefox pass; WebKit pending | Facts diff below |
| PC-7 pinned tests not weakened, width mutants added | S-1, N-3 | S-1 pass; N-3 not run yet | Below |
| PC-8 full regression green on three engines | REG-2 | Chromium and Firefox green; WebKit interrupted | Below |
| PC-9 C69 step 8 (real Android tablet) | RD-1 | Carried, not claimed | See "Real device" |

### Gray zone (TB-6, and C-04 of the review)

UX rules 933 to 1023 px wide and at most 500 px high as 16 px. The CSS does what is written:

| Window (touch) | Base | Head |
|----------------|------|------|
| 960 x 430, 960 x 500, 960 x 300 | 16 px | 16 px |
| 960 x 600, 960 x 501 | 14 px | 14 px |
| 998 x 448, 998 x 300 | 16 px | 16 px |
| 933 x 500, 1023 x 500, 1023 x 450 | 16 px | 16 px |
| 933 x 600, 1023 x 600 | 14 px | 14 px |

The 960 x 430 cell of UX 4.6.1 (review finding C-04) is covered by `e2e/nut-256-qa-cells.spec.ts` ("AC-11 960x430"): 16 px, 24 px line, 40 px box.

## N-1: base against head (the non-vacuity control)

Same specs, same machine: the two QA specs and the developer's `nut-115-field-text-landscape.spec.ts` from the head, run against a production build of `01f4dcf`.

| Run | Chromium | Firefox | WebKit |
|-----|----------|---------|--------|
| Base `01f4dcf` | 28 red | 28 red | 28 red |
| Head `53e1713` | 0 red | 0 red | not completed |

Base totals: 84 failed, 195 passed (19.2 min). Every failure is a tablet case (1024 px wide or more, 500 px high or less): TB-1, TB-2, TB-3, TB-5 (three named landscape tablets), BW-2 (three heights), the static 1280 x 450 cell, KS-2 TB-1 and TB-2 (samples were `14px,16px`), UB-1 gallery, UB-2 on both pages, and the developer's five DEF-046 cases. No phone, desktop, gray-zone, portrait-tablet or axe case failed. All three engines report a coarse pointer in the touch contexts, so all three count as evidence.

## N-2: facts diff (field size, line, padding, box, top)

Chromium and Firefox, each: 774 measurements on both builds, 645 identical, 129 different, none missing. WebKit: pending.

The only differences are tablet cells at 500 px high or less: size 16 to 14 px, line 24 to 21 px, padding 4 to 8 px. The box stays 40 px in the default state. In the invalid state some boxes go from 40 to 41 px, with the fields below moving down by 1 px per such box; this is the existing 14 px invalid-state baseline (21 + 16 + 4 px, NUT-115 AC-6), the same as any desktop window.

## Static checks

| ID | Check | Result |
|----|-------|--------|
| S-1 | Pinned tests updated, not weakened | Pass. Only the query text, new cases and mutants M15 to M15f change. No `skip`, `todo` or `it.fails` added. The one `test.skip` condition in the developer's landscape spec is widened only for the new short tablet cells, where a fine pointer would pass for the wrong reason |
| S-2 | CSS shape | Pass. One media condition gains `and (max-width: 1023px)`; block order, tokens and utility unchanged |
| S-3 | Scope | Pass. 8 files: `globals.css`, four pinned tests, two e2e specs, UX spec |
| S-4 | UX spec | Pass. v0.9.15, change-log row, W = 1023 with reason |
| S-5 | Lint, type check, unit tests, build (with the QA specs added) | Lint exit 0, `tsc --noEmit` exit 0, build exit 0, all with the QA specs present. `npm test` not run yet |

## N-3: mutants (scratch worktree, never committed)

Each mutant is a production build; "e2e" is the two QA specs plus the landscape spec on Chromium, "Vitest" the four pinned files.

| Mutant | e2e | Vitest |
|--------|-----|--------|
| Not run yet (planned: W = 931, 1022, 1024, no bound, block order) | pending | pending |

## Automated test results

| Suite | Total | Passed | Failed | Skipped | Duration |
|-------|-------|--------|--------|---------|----------|
| New acceptance specs, base build (with landscape spec) | 279 | 195 | 84 (intended) | 0 | 19.2 min |
| Full e2e, Chromium | 1589 | 1578 | 0 | 11 | 23.0 min |
| Full e2e, Firefox | 1589 | 1333 | 0 | 256 | 49.0 min |
| Full e2e, WebKit | 1589 | n/a | n/a | n/a | **Interrupted** at about test 1264 (pause); counts as nothing, not passed. Re-run needed |
| `npm test` | not run | | | | |

Full e2e includes the REG-1 files and the new QA specs. No NUT-256 case was skipped in Chromium or Firefox. The `✘` marks in the logs are the existing `test.fail` known-defect markers, counted as passed.

CI on `53e1713` (run 51549060315): quality, security, e2e Chromium 1/2 and 2/2 green, 1502 passed, no flaky mark. Pull request CI runs Chromium only; Firefox and WebKit run on the push to `master` (REG-3 is met for what the PR runs).

## Non-functional checks

| Check | Method | Result |
|-------|--------|--------|
| Accessibility | A11Y-1 axe at 1280 x 450 and 390 x 400 touch, light and dark; existing NUT-115 AC-7 zoom, reflow and viewport meta cases in the full run | Pass, no serious, critical or moderate violation |
| Performance | CSS only; the G-03 first-load JavaScript budget test is in the full run | Pass, unchanged |
| Security | No input, route, header or data path touched | Not applicable; security review APPROVE |
| Layout stability | UB-2 at 1280 x 450 and 800: labels, hints, errors, placeholder, shown password, no sideways scroll | Pass |

## Exploratory notes

Charter: what a shrunken or odd-sized touch window does around the new bound. Covered by the gray-zone and boundary cells and by quick resizes (KS-2). Observations:

- A touch window 933 to 1023 px wide still changes from 14 to 16 px when a keyboard shortens it. This is ruled behaviour (UX 4.6.1), not a defect.
- The 8 px padding of AC-12a, which review finding C-03 notes is pinned only structurally in the developer's tests, is asserted in the browser by the QA specs at every tablet step.

## Real device (carried)

- RD-1, C69 step 8 (real Android tablet, keyboard open): **not verified**. C2 on the Preview `01f4dcf` is recorded as "Pass, device class not confirmed" (D-083 (9)) and is not tablet evidence. Automation does not claim it. Per D-082 and D-083 (9) no device repeat is asked for: DEF-046 closes on the emulated evidence.
- RD-3, iPhone held sideways: the Sprint 2 result was on a build without this fix. The re-check (C113) is still due after the fix sync.

## Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-046 | Field text flips 14 to 16 px on a tablet with the keyboard open | Sev-4 | Open (verification not finished) | Q29-AC-12 |

New defects found: Sev-1: 0, Sev-2: 0, Sev-3: 0, Sev-4: 0.

## Residual risks and notes

- Emulation resizes the layout viewport; a real Android keyboard may not (risk R-7 of the design).
- Review follow-ups C-01 to C-06 and I-01 stay open as Minor or Info; none changes a result here. C-02 (no explicit mutant at 1022 px) is answered by the `w1022` mutant above.
