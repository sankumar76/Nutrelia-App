# Test Report: NUT-256 (DEF-046), field text stays 14 px on a tablet when the soft keyboard shrinks the viewport

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | Code `53e1713` on `fix/NUT-256-field-text-tablet-keyboard` (PR #164), base `01f4dcf` (master, unchanged on 27 Dec). Later branch commits add documents and QA specs only |
| Environment | Windows 11 Pro, `next build` and `next start`, `APP_ENV=ci`, private database on `nutrelia-db`, Playwright Chromium, Firefox and WebKit, 2 workers, `--retries=0`, team lock `build-lock-3` |
| Dates | 2026-12-24 (base control, Chromium, Firefox); 2026-12-27 (WebKit, `npm test`, mutants) |
| Test design | `docs/07-qa/NUT-256-test-cases.md` (commit `d3376de`, branch `qa/S3-defects-test-design`) |
| Traces to | NUT-115 Q29-AC-12 and Q29-AC-11 as extended for DEF-046 (consistency report 8.24.1: AC-12a, AC-12b, AC-11a); UX 4.6.1 v0.9.15, W = 1023 px |
| **Recommendation** | **ACCEPT** on emulated evidence. No open Sev-1 or Sev-2 defect, no new defect. Real-device step 8 is carried, not claimed |

## Summary

The fix does what DEF-046 asks in all three engines. On the base build, 28 cases per engine are red (tablets at 500 px high or less show 16 px); on the fix they are green. Base against head differs only in those tablet cells. Full regression is green on Chromium, Firefox and WebKit, `npm test` is green, and all five CSS mutants are killed by both the browser matrix and the Vitest oracle.

## Acceptance criteria

| Criterion (8.24.1) | Test cases | Result | Evidence |
|--------------------|------------|--------|----------|
| AC-12a: touch, 1024 px wide or more, any height from 300 px: 14 px, 21 px line, 40 px box, 8 px padding | TB-1, TB-2, TB-3, TB-5, BW-2, static 1280 x 450, KS-2, UB-1, UB-2 (`/login`, `/register`, gallery) | **Pass** (3 engines) | Head green; red on base. Invalid state is 41 px in some boxes, the existing 14 px baseline (NUT-115 AC-6) |
| AC-12b: touch, 768 to 932 px wide and taller than 500 px: 14 px | TB-4 (800 x 1280, 768 x 1024), PH-8 h501 and h768 | **Pass** (3 engines) | Same values on base and head |
| AC-11a: touch, at most 1023 px wide and 500 px high: 16 px, 24 px line, 40 px box (44 px below 768 px) | PH-1 to PH-9, BW-1, BW-4 | **Pass** (3 engines) | Same values on base and head |
| Boundary and ruled gray zone: 1023 x 500 is 16 px, 1024 x 500 is 14 px, 1023 x 501 is 14 px; 933 to 1023 px wide and short stays 16 px | BW-1 to BW-4, TB-6, "AC-11 960x430" | **Pass** (3 engines) | Mutants `w1022` and `w1024` fail at exactly these widths |
| Negative: nothing else changes; the 500 px height bound is unchanged | N-2, PH-8, KS-1, DK-1 to DK-4 | **Pass** (3 engines) | Facts diff below |

### Pass criteria of the test design

| ID | Criterion | Result |
|----|-----------|--------|
| PC-1 | Tablet cells 14 px at every keyboard step | Pass |
| PC-2 | Phone cells 16 px with their box, unchanged | Pass |
| PC-3 | Desktop 14 px (16 px below 768 px) | Pass |
| PC-4 | Boundary at W, written in UX 4.6.1 | Pass |
| PC-5 | Box, line, padding, position, focus and value unchanged on resize | Pass |
| PC-6 | Base and head differ only in tablet cells that were 16 px | Pass |
| PC-7 | Pinned tests not weakened, width mutants added | Pass, see S-1 |
| PC-8 | Full regression green on three engines | Pass |
| PC-9 | C69 step 8 (real Android tablet) | Carried, not claimed |

### Gray zone (recorded, not judged)

| Window (touch) | Base | Head |
|----------------|------|------|
| 960 x 430, 960 x 500, 960 x 300 | 16 px | 16 px |
| 960 x 600, 960 x 501 | 14 px | 14 px |
| 998 x 448, 998 x 300 | 16 px | 16 px |
| 933 x 500, 1023 x 500, 1023 x 450 | 16 px | 16 px |
| 933 x 600, 1023 x 600 | 14 px | 14 px |

The 960 x 430 cell of UX 4.6.1 (review finding C-04) is now covered by `e2e/nut-256-qa-cells.spec.ts` ("AC-11 960x430").

## N-1: base against head (non-vacuity control)

The two QA specs and the developer's `nut-115-field-text-landscape.spec.ts` from the head, run against a production build of `01f4dcf` and of the fix.

| Run | Chromium | Firefox | WebKit |
|-----|----------|---------|--------|
| Base `01f4dcf` | 28 red | 28 red | 28 red |
| Head | 93 pass, 0 red, 0 skipped | 93 pass, 0 red, 0 skipped | 93 pass, 0 red, 0 skipped |

Base totals: 84 failed, 195 passed (19.2 min). Every failure is a tablet case (1024 px wide or more, 500 px high or less). All three engines report a coarse pointer in the touch contexts, so all three count as evidence.

KS-2 (every animation frame during quick resizes): the base tablet sequences read `14px,16px`; the head reads only `14px` on tablet and desktop and only `16px` on the phone, in all three engines.

## N-2: facts diff (field size, line, padding, box, top)

In each of Chromium, Firefox and WebKit: 774 measurements on both builds, 645 identical, 129 different, none missing.

The only differences are tablet cells at 500 px high or less: size 16 to 14 px, line 24 to 21 px, padding 4 to 8 px. The box stays 40 px in the default state. In the invalid state some boxes go from 40 to 41 px, and the fields below move down by 1 px for each such box. This is the existing 14 px invalid-state baseline, the same as on a desktop window.

## N-3: CSS mutants (scratch worktree at `53e1713`, never committed)

Each mutant is its own production build. "E2e" is the two QA specs plus the landscape spec on Chromium (93 cases); "Vitest" is the four pinned files (72 tests).

| Mutant | E2e failed | Vitest failed | Behavioural failure seen | Killed |
|--------|------------|---------------|--------------------------|--------|
| `w931` (bound 931 px) | 18 | 13 | 932 x 430 and 956 x 440 phones show 14 px | Yes |
| `w1022` (bound 1022 px) | 5 | 13 | 1023 px wide short windows show 14 px | Yes |
| `w1024` (bound 1024 px) | 7 | 13 | 1024 px wide tablet shows 16 px | Yes |
| `nobound` (bound removed) | 28 | 14 | 1024 to 1280 px tablets show 16 px, as on the base | Yes |
| `order` (touch block before the width block) | 28 | 6 | 844 and 932 px landscape phones show 14 px | Yes |

## Static checks

| ID | Check | Result |
|----|-------|--------|
| S-1 | Pinned tests updated, not weakened | Pass. Only the query text, new cases and mutants M15 to M15f change; no `skip`, `todo` or `it.fails` added. The one `test.skip` condition in the landscape spec is widened only for the new short tablet cells, where a fine pointer would pass for the wrong reason. The design also asked for explicit mutants at 1022 and 767 px; they are not in the committed test (review C-02), but its window cells do fail on a 1022 px or lower bound, as the runs above show |
| S-2 | CSS shape | Pass. One media condition gains `and (max-width: 1023px)`; block order, tokens and utility unchanged |
| S-3 | Scope | Pass. `globals.css`, four pinned tests, two e2e specs, UX spec |
| S-4 | UX spec | Pass. v0.9.15, change-log row, W = 1023 with reason |
| S-5 | Lint, type check, build, unit tests | Lint exit 0, `tsc --noEmit` exit 0 and build exit 0 with the QA specs present (24 Dec); `npm test` exit 0 (27 Dec) |

## Automated test results

| Suite | Total | Passed | Failed | Flaky | Skipped | Duration |
|-------|-------|--------|--------|-------|---------|----------|
| Full e2e, Chromium (24 Dec) | 1589 | 1578 | 0 | 0 | 11 | 23.0 min |
| Full e2e, Firefox (24 Dec) | 1589 | 1333 | 0 | 0 | 256 | 49.0 min |
| Full e2e, WebKit (27 Dec, run alone) | 1589 | 1302 | 0 | 0 | 287 | 45.6 min |
| `npm test` (229 files) | 6518 | 6517 | 0 | 0 | 0 (1 todo) | about 7.5 min |

- Coverage of `src/lib`: 99.28% of lines.
- No NUT-256 or landscape case was skipped in any engine. The 31 WebKit skips beyond Firefox's are documented engine limits (WebKit does not Tab to links by default; it keeps no Secure cookie on `http://localhost`).
- No test timed out in WebKit, so no `nut-17` rerun was needed.
- The WebKit run of 24 Dec was interrupted by the pause and counts for nothing; only the 27 Dec run is reported.
- The `✘` marks in the logs are the existing `test.fail` known-defect markers, counted as passed.
- CI on `5e5d587`: quality, security, e2e Chromium 1/2 and 2/2 green. Pull request CI runs Chromium only; Firefox and WebKit run on the push to `master`.

## Non-functional checks

| Check | Method | Result |
|-------|--------|--------|
| Accessibility | A11Y-1 axe at 1280 x 450 and 390 x 400 touch, light and dark; existing NUT-115 AC-7 zoom, reflow and viewport meta cases | Pass, no serious, critical or moderate violation |
| Performance | CSS only; the G-03 first-load JavaScript budget test is in the full run | Pass, unchanged |
| Security | No input, route, header or data path touched | Not applicable; security review APPROVE |
| Layout stability | UB-2 at 1280 x 450 and 800: labels, hints, errors, placeholder, shown password, no sideways scroll | Pass |

## Exploratory notes

Charter: what a shrunken or odd-sized touch window does around the new bound. Covered by the gray-zone and boundary cells and by quick resizes (KS-2).

- A touch window 933 to 1023 px wide still changes from 14 to 16 px when a keyboard shortens it. This is ruled behaviour (UX 4.6.1), not a defect.
- The 8 px padding of AC-12a, which review finding C-03 notes is pinned only structurally in the developer's tests, is asserted in the browser by the QA specs at every tablet step.

## Real device (carried)

- RD-1, C69 step 8 (real Android tablet, keyboard open): **not verified**. C2 on the Preview `01f4dcf` is recorded as "Pass, device class not confirmed" (D-083 (9)) and is not tablet evidence. Per D-082 and D-083 (9) no device repeat is asked for: DEF-046 closes on the emulated evidence.
- RD-3, iPhone held sideways (NUT-115 AC-8): the Sprint 2 result was on a build without this fix. The re-check (C113) is still due after the fix sync.

## Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-046 | Field text flips 14 to 16 px on a tablet with the keyboard open | Sev-4 | Verified fixed on emulated evidence; closes after merge | Q29-AC-12 |

New defects found: Sev-1: 0, Sev-2: 0, Sev-3: 0, Sev-4: 0.

## Residual risks

- Emulation resizes the layout viewport; a real Android keyboard may not (risk R-7 of the design).
- Playwright WebKit on Windows is not Safari on an iPhone; AC-8 on a device stays with C113.
- Review follow-ups C-01 to C-06 and I-01 stay open as Minor or Info. C-04 is covered by the QA specs; none changes a result here.
