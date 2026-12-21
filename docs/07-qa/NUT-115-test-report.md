# Test Report — NUT-115 / STORY-01.10: Form field text is 16 px below 768 px (Q29 = A)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | first pass at `7e3fd16`, re-verified at `453ed91` (round 1 fix pass, developer's CI 49753638879 green) on `feat/NUT-115-field-text-16px` (PR #117); QA adds tests and docs on top, no production code touched. The developer split the field-text e2e into `e2e/nut-115-field-text.spec.ts` (per width, AC-1 to AC-7), `e2e/nut-115-field-text-landscape.spec.ts` (AC-11, AC-12) and the helper `e2e/support/field-text.ts` |
| Environment | Windows 11 worktree `wt-s2-dev6`, Node, 1 vitest worker; QA ran `npm run build`, the e2e specs (Firefox, WebKit) and the full unit regression through `locked3.sh` (build-lock-3), private database `nutrelia_e2e_nut115` |
| Date | 2026-12-16 |
| **Recommendation** | **ACCEPT**, with three carried-forward items that automation cannot close (below). Every AC that can be verified without a real iPhone or NUT-107 passes: 25 QA tests, 11 mutants and 5 pin mutations red, the nut-115 specs on Chromium, Firefox and WebKit, the 17 affected e2e files on Firefox (451 passed) and WebKit (541 passed), the full unit regression (164 files, 4414 passed), 0 failures. No open Sev-1 or Sev-2 defect (none found; DEF-035 and DEF-036 were test defects, fixed in `453ed91` and closed). **Carried forward, not passed:** AC-8 (real iPhone, owner Santhosh, NUT-148 script below); AC-5 "All fields are required." line and AC-10 half B (after NUT-107, combined run); AC-4 is a pattern check only (no Select or Textarea exists yet) |
| Design | `docs/07-qa/NUT-115-test-cases.md` v0.2 on `qa/NUT-115-NUT-107-test-design` (2da0648), automated as far as a lock-free pass allows |

## Summary
The change is one token (`--fs-input`), one shared utility (`field-text`) and one edit to the shared `Input`; `AuthTextField` and `PasswordField` inherit it and no auth file is touched. Read against the ACs and run through QA's own independent oracle, the stylesheet gives 16 px / 44 px below 768 px, 14 px / 40 px from 768 px and 16 px / 40 px (44 px at 667 x 375) on a short touch screen, and the invalid state never outgrows the box at 16 px. The three changed pins still fail for every other element (mutation-proved below). Chromium e2e evidence is the developer's CI run 49745081137, which QA has not re-run.

## AC Verification Matrix
Legend: **PASS(static)** = verified by QA by code reading plus QA's own vitest, no browser. **PASS(CI-Chromium)** = developer's CI evidence (run 49745081137, 33 nut-115 specs), accepted but not re-run by QA. **PENDING** = needs the locked run.

| AC | What QA verified | Test IDs | Result now | Still needed |
|----|------------------|----------|------------|--------------|
| AC-1 16 px at 360, 390, 767 | CSS cascade oracle (width 320..767, 640) gives 16 px, line 24 px, box 44; dev spec covers both forms, focused / filled / invalid / revealed states, gallery | `tests/acceptance/nut-115/field-text-cascade.test.ts` (AC-1/2 group); dev `nut-115-field-text.spec.ts`; QA `nut-115-qa-field-text.spec.ts` (registry, unrun) | PASS(static) + PASS(CI-Chromium) | Firefox, WebKit: dev spec and QA registry spec |
| AC-2 14 px at 768, 1280; 767/768 only switch | Oracle sweeps 700..800 one px at a time and 768/820/1024/1280/1920: exactly one switch at 768, px query (same as `--tap`), no rem or `md:` query | cascade test sweep; `field-text-nut-115.test.ts`; dev spec 700..800 sweep | PASS(static) + PASS(CI-Chromium) | Firefox, WebKit |
| AC-3 placeholder | Dev spec injects a placeholder, guards `:placeholder-shown`, reads `::placeholder` in Chromium and the input size elsewhere. No placeholder exists in `src` (OQ-3), so no standing instance | dev spec AC-3 | PASS(CI-Chromium) | Firefox, WebKit (own-size proxy) |
| AC-4 Select / native select | **Pattern only.** No Select, Textarea or Command exists. `field-components.test.ts` (dormant scan for the six future files, with self-test) and `input.test.tsx` pass | 2 vitest files | PATTERN VERIFIED, instance pending | First real instance (AC4-03/04) |
| AC-5 labels 14, hints 12, errors 12 | Dev spec at 360, 767, 768, 1280 on both forms; QA gallery check in landscape. Reviewed that no `text-*` alias changed (`--text-base`/`--text-sm` still `var(--fs-body)`, mutation P5) | dev spec AC-5; `field-text-nut-115.test.ts` | PASS(CI-Chromium) for labels, hints, errors | "All fields are required." line: **pending combined run after NUT-107** |
| AC-6 box height, no clipping, no shift | Geometry oracle: content (line + 2 x padding + border) fits the box in every context, valid and invalid; the one overshoot is the invalid state at 14 px, 41 px in a 40 px box, which is identical on the merge-base (21 + 16 + 4, `text-sm` line height 1.5, `py-2`) so it is pre-existing (OQ-7 / F-2, Sev-4 observation). Dev spec asserts heights, `scrollHeight <= clientHeight` and zero layout shift incl. `hadRecentInput` (Chromium) | cascade test geometry; dev spec AC-6 | PASS(static) + PASS(CI-Chromium) | Firefox, WebKit (date field clipping is the likely engine difference); descender screenshot review (AC6-08) |
| AC-7 zoom stays possible | `src/` has no `maximumScale`, `minimumScale`, `userScalable` in any spelling; viewport export is `device-width`, `initialScale: 1`; dev spec asserts the rendered meta (Chromium only, tactic 2) and 640 / 320 px reflow with 16 px fields | cascade test AC-7 group (3 tests, with self-test); dev spec AC-7 | PASS(static) + PASS(CI-Chromium) | 200 % and 320 px on Firefox and WebKit (NUT-147) |
| AC-8 real iPhone, portrait and landscape | Not testable by Playwright | none | **PENDING HUMAN CHECK, owner Santhosh, Sprint 2 customer review. Never PASS from automation** (D-039 (2), C69) | Device script in `NUT-115-test-cases.md` section 8; NUT-148 (T5) still open |
| AC-9 one source, `--fs-input` only | No `text-sm`/`text-base`/`text-[..]`/`fontSize` on any field element in `src` (dev scan, with self-test); QA: the only raw `<input` in `src` is `src/components/ui/input.tsx`, none outside `ui/`; `Input` keeps `field-text`, `min-h-(--tap)`, `aria-invalid:border-2`; landscape condition spelled once | `field-text-nut-115.test.ts`; cascade test AC-9 group; `input.test.tsx` | PASS | none |
| AC-10 half A | `git diff` of the branch touches no `src/components/auth/**`, no `en.json`, no `routes.ts`, no required-fields spec. NUT-115 test files contain no `aria-required` or all-required-line assertion (scan, comments excluded, with self-test) | cascade test AC-10 group (5 tests) | **PASS (half A)** | Half B (`aria-required="true"`, line present, not live): **pending combined run after NUT-107** |
| AC-11 (A-PO-115) 16 px in landscape touch | Oracle: 844 x 390, 932 x 430 -> 16 px, box 40, content 34 (invalid 36); 667 x 375 -> 16 px, box 44; height boundary 499, 500 -> 16 px, 501, 520, 768 -> 14 px; touch block after the width block, no `--tap` change; padding reduced to 4 px under the condition | cascade test AC-11 rows and mutants M11-M14; dev spec touch cases | PASS(static) + PASS(CI-Chromium, `isMobile`) | Firefox cannot emulate `isMobile`; WebKit unknown. **DEF-035**: the dev spec passes those cases without measuring. QA spec reports them skipped |
| AC-12 (A-PO-115) tablets and desktops 14 px | Oracle: 1024 x 768 touch, 768 x 1024, 1280 x 800, 1280 x 400, 1280 x 300, 900 x 500 mouse -> 14 px, box 40 | cascade test AC-12 rows, mutant M12; dev spec | PASS(static) + PASS(CI-Chromium) | Firefox, WebKit |
| Also: axe, focus ring, contrast, NUT-16 four-width suites | Not run by QA | none | **PENDING** | NUT-147 and NF1-01..06 in the locked run |

## Changed pins: none weakened
Reviewed the diff and then broke the stylesheet on purpose in the worktree (restored afterwards, `git status` clean for `globals.css`), running `tokens-ac1.test.ts`, `field-text-nut-115.test.ts` and `nut-14/ac1-tokens.test.ts`:

| Mutation of `src/app/globals.css` | Result |
|-----------------------------------|--------|
| P1 `--tap: 44px` added to the touch block | 3 tests fail (nut-14 AC1-03 media pin, dev touch-block test, token oracle) |
| P2 another token (`--radius`) added to the touch block | same 3 fail |
| P3 touch condition `max-height: 600px` | 6 fail |
| P4 `--fs-input: 16px` at 768 px | 2 fail |
| P5 `--text-base` remapped to `--fs-input` | 1 fails (alias guard) |

- `tokens-ac1.test.ts`: the extra allowed paths are listed **per token** (`--fs-input` only); every other token is still `:root` / `.dark` only. Not weakened.
- `nut-14/ac1-tokens.test.ts` AC1-03: the generic allowed-path set gained the touch path, but the next test pins the exact list of `:root` overrides in media queries (`toEqual` of both blocks and their declarations), so any extra token fails (P1, P2). Not weakened.
- `token-oracle.ts`, `ux-tokens.ts`: `--fs-input` added; `--field-py` is **not** in the oracle (reviewer STD-04); it is covered by `field-text-nut-115.test.ts` (value `var(--s2)`, `var(--s1)` in the touch block).
- `e2e/nut-14-qa-tokens-theme.spec.ts` AC2-03 (not run by QA): the exception is real (a filled input must be exactly the field size of its width, weight 400, and the test fails if the gallery has no filled input) and every other element keeps the 12/14/18/24 rule. One narrowing: the allow-list of input types, **DEF-036** (Sev-4).
- `e2e/nut-17-register.spec.ts`: title made explicit (desktop width), assertion unchanged.
- Other size pins (`nut-15 AC10-07`, `nut-14-design-tokens` type scale) read elements with their own text node; inputs have none, so they are unaffected.

## Automated Test Results (QA, this pass)
| Suite | Command | Total | Passed | Failed | Skipped | Duration |
|-------|---------|-------|--------|--------|---------|----------|
| Targeted at `453ed91`: design, nut-14 acceptance, ui components, nut-115 | `npx vitest run tests/design tests/acceptance/nut-14 tests/acceptance/nut-115 src/components/ui --maxWorkers=1` (the `nut-14` prefix also picked up `tests/acceptance/nut-149`) | 307 (22 files) | 305 | 2 | 0 | 2756 s (machine under heavy load; 256 s on the first pass) |
| Re-run of the 2 failures: `tests/acceptance/nut-149/ac2-sessions.test.ts` (database test, not NUT-115 code) | `npx vitest run tests/acceptance/nut-149/ac2-sessions.test.ts --maxWorkers=1` | 8 | 8 | 0 | 0 | 48 s |
| New QA test (25 tests: cascade oracle, 11 mutants, AC-7, AC-9, AC-10 half A) | `npx vitest run tests/acceptance/nut-115 --maxWorkers=1` | 25 | 25 | 0 | 0 | 2 s |
| Lint on the two new files | `npx eslint <files>`, `npx prettier --check` | 2 files | clean | 0 | n/a | |
| Type check | `npx tsc --noEmit` (after adding the new files) | project | exit 0 | | | |
| CI (developer, not re-run by QA) | run 49745081137 | 4,384 unit, 629 e2e per Chromium shard | green | 0 | | |
| Affected e2e, Firefox (17 files) | `E2E_ALL_BROWSERS=true npx playwright test <17 files> --project=firefox --retries=0 --workers=1` | 452 | 451 | 0 | 1 (nut-14 AC4-03, by design) | 42.6 min |
| Affected e2e, WebKit (17 files) | same, `--project=webkit`, through `locked3.sh`, 07:35 to 08:19 | 544 | 541 | 0 | 3 (see stage 4) | 37.6 min |
| Full unit regression | `npx vitest run --maxWorkers=1`, through `locked3.sh` | 4415 | 4414 | 0 | 1 todo | 892 s, 164 files |

## QA tests added (committed with this report)
- `tests/acceptance/nut-115/field-text-cascade.test.ts`: QA's independent oracle (its own px figures, not read from the code under test) evaluates the media queries in source order for 40+ windows, works out the field box from the `field-text` utility, and is run on 11 mutants of the stylesheet (16 px at every width, switch at 767 and 769, touch block first, no pointer condition, `max-height` 600 and 400, padding not reduced, `--tap` changed in landscape, line height 1.25, padding 12 px); each mutant is red. Plus AC-7, AC-9, AC-10 half A scans, each with a self-test.
- `e2e/nut-115-qa-field-text.spec.ts` (**written, linted and type-checked; run in stage 2 on three engines, 41 tests per engine, 0 failed**): registry-driven size and box check of every typed-text control on every route at 360, 767, 768, 1280, with a deny-list selector (R-3); gallery default / invalid / disabled in 844 x 390 touch with box 40 px and label / hint / error sizes (AC11-05, AC11-08); gallery boxes by width; a per-engine emulation guard test that reports "skipped" (never passed) when no coarse pointer can be produced.

## Locked run, stage 2 (2026-12-16, QA, `453ed91`): nut-115 specs on three engines
Command (held build-lock-3 through `locked3.sh`, after `npm run build`, exit 0): `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-115-field-text.spec.ts e2e/nut-115-field-text-landscape.spec.ts e2e/nut-115-qa-field-text.spec.ts --retries=0 --workers=1 --reporter=list`, private database `nutrelia_e2e_nut115`. **Result: 119 passed, 4 skipped, 0 failed, 10.2 min** (123 tests = 41 per engine on Chromium, Firefox, WebKit). The lock was released normally, no server or Playwright browser was left running.

| Engine | Passed | Skipped | Failed |
|--------|--------|---------|--------|
| Chromium | 41 | 0 | 0 |
| Firefox | 39 | 2 (AC-7 viewport meta, `/register` and `/login`: head-only check, Chromium only by design, architecture 9.2 tactic 2) | 0 |
| WebKit | 39 | 2 (the same two) | 0 |

- **AC-11 / AC-12 evidence per engine.** No AC-11 case was skipped on any engine. Playwright's `hasTouch` context reported `(pointer: coarse)` as true on Firefox and WebKit as well as Chromium here (the guard test "AC-11 evidence" passes on all three, and the gallery landscape test and the 500/501 boundary test, which skip when the pointer is fine, ran to the end). So the 844 x 390 and 932 x 430 results on Firefox and WebKit are measured, not vacuous: 16 px text, 40 px box, 24 px line, no clipping; 667 x 375: 16 px / 44 px; 1024 x 768 touch, 768 x 1024, 1280 x 800, 1280 x 400, 900 x 500: 14 px / 40 px. This corrects the expectation in this report that Firefox could not emulate a coarse pointer: `isMobile` is unsupported there, but the pointer still matched. `test.skip` would have reported any gap, which closes DEF-035 on the engine run too.
- **Registry-driven check** (QA spec): every typed-text control on `/register`, `/login`, the Diary, More and the 404 routes is 16 px at 360 and 767, 14 px at 768 and 1280, unclipped, box 44 / 40 (invalid at most 1 px more at 14 px), on all three engines.
- **Developer spec on Firefox and WebKit:** AC-1, AC-2 (700 to 800 sweep), AC-3 (own-size proxy), AC-5 (labels 14, hints and errors 12), AC-6 (no shift), AC-7 (200 % and 320 px reflow), axe light and dark at 360 and 1280 on `/register` and `/login`: all pass.
- **Superseded by stages 3 to 5 (kept as history):** stage 3 (the affected specs on Firefox and WebKit, including the nut-14 AC2-03 pin and the NUT-16 four-width suites), the full e2e regression, and the full unit regression. The runner script printed "stage 3 exit 0": that is the exit code of the preceding echo, **stage 3 did not run** (no log exists).

## Locked run, stage 3 (affected specs on Firefox and WebKit): INTERRUPTED, not complete
Started 04:52 under build-lock-3 (1088 tests, 1 worker). A low-memory pause was ordered. A normal TERM to the `locked3.sh` wrapper does not stop a run, because bash defers its trap until its foreground child (Playwright) ends; the orchestrator then authorised stopping QA's own Playwright processes. The run was stopped at 05:01 by stopping only QA's own Playwright runner and its Next server and Firefox children (each tied to the wrapper by its parent chain and command line); the wrapper exited by itself and released the lock. 95 of 1088 tests had run (Firefox only: `keyboard.spec.ts`, `nut-14-design-tokens.spec.ts`, `nut-14-qa-components.spec.ts` and the first nut-14 theme specs): **95 passed, 0 failed, 0 skipped**. The rest (the nut-14 AC2-03 pin, NUT-15 and NUT-16 four-width suites, NUT-17 and NUT-18 forms, all of WebKit) are **not verified**. The full unit regression was not started.

## Locked run, stage 3 resumed: Firefox complete (2026-12-16, `142dda1` source, built from `453ed91`)
Command (through `locked3.sh`, 05:27 to 06:10, 42.6 min): `E2E_ALL_BROWSERS=true npx playwright test <13 spec files not yet covered> --project=firefox --retries=0 --workers=1` (nut-14 theme, nut-15 no-sideways-scroll and shell-layout, nut-16 matrix, axe, keyboard, wcag22 and explore, nut-17 register and register-a11y, nut-18 login and login-a11y, viewport-matrix). **Result: 451 passed, 1 skipped, 0 failed (exit 0).** Together with the earlier 95 Firefox tests of the interrupted run (a11y, keyboard, nut-14-design-tokens, nut-14-qa-components: all passed) the 17 affected spec files are now **complete on Firefox with 0 failures**.
- The 1 skip is the nut-14 AC4-03 sensitivity case, skipped in its own code unless the scheme is dark (by design).
- One case shows a cross in the list reporter, nut-15 AC10-04 "unbroken text never widens the page": it is the `test.fail` waiver for DEF-012 (NUT-85, #53, deferred under C37) failing as expected; the run counts it as passed.
- The nut-14 AC2-03 pin (the one changed on purpose, with the exclusion list of DEF-036) passed on Firefox, together with the NUT-16 four-width, axe, keyboard and WCAG 2.2 suites and the Register and Log in specs.
- **WebKit, 17 affected files, stopped early on a coordinator pause (2026-12-16 07:01):** 41 of 544 planned tests had run (a11y and the start of keyboard): 41 passed, 0 failed. I stopped only my own Playwright runner tree (checked by parent chain and the wt-s2-dev6 path) with `taskkill /T /F`; the `locked3.sh` wrapper exited by itself, the lock directory is gone, my ticket is gone, nothing listens on port 3100, and no process of mine remains. The partial run is NOT evidence of the rest. Still to run when the go is given: the 17 files on WebKit, and the full unit regression (`npx vitest run --maxWorkers=1`). WebKit already passed the three nut-115 specs in stage 2.

## Locked runs, stage 4 (2026-12-16, `2263806` docs on built `453ed91`): WebKit complete and unit regression
The product code did not change after the build; the only later source change is my own test file `tests/acceptance/nut-115/field-text-cascade.test.ts`.
- **WebKit, the 17 affected files, `--retries=0 --workers=1`:** 541 passed, 3 skipped, 0 failed (37.6 min, exit 0). The earlier partial run (41 of 544, stopped on a coordinator pause) is superseded by this full rerun.
- **The 3 skips are all existing, in-code skips:** nut-14 AC4-03 sensitivity case (skipped unless the scheme is dark); nut-17 register a11y and nut-18 login a11y tab-order cases (`test.skip(browserName === "webkit", "WebKit does not Tab to links by default")`). Those two spec files are unchanged by NUT-115. No NUT-115 or AC-11 case was skipped.
- **One cross in the list reporter** (nut-15 AC10-04, the DEF-012 `test.fail` waiver) is expected and counted as passed, as on Firefox.
- **All three engines now cover the 17 affected files** (Chromium in the developer's CI, Firefox and WebKit by QA).
- **Full unit regression:** 164 test files, 4414 passed, 1 todo, 0 failed, 892 s. `tests/acceptance/nut-149/ac2-sessions.test.ts` passed in this run, so no separate rerun was needed (it had failed only under load earlier, and passed alone 8 of 8).
- Servers and browsers were stopped after each stage; the lock directory was released by the wrapper; no process of mine remains and nothing listens on port 3100.

## Locked runs, stage 5 (2026-12-16, E2 of gate condition D-052): the 42 default-run e2e files on Firefox and WebKit
62 default-run e2e files exist. QA ran 20 (the 3 nut-115 specs and 17 affected files, stages 2 to 4). The other 42 (list in `.claude/tmp/rest42.txt`, not committed) are run on Firefox and WebKit, `--retries=0 --workers=1`, built from source equal to `453ed91` (no change to `src`, `e2e`, config or manifests after it). CI run 49824038186 on the exact head `3e0e04a` (success in all four jobs) is the Chromium leg for all 62 files; run 49813667789 on `cfba968` was green too.
- **Firefox, full run of the 42 files (2026-12-21, head `3e0e04a`, `.next` built from source equal to `453ed91`; the E1 diff `453ed91..3e0e04a` over `src .github package.json package-lock.json playwright.config.ts e2e` is empty):** `E2E_ALL_BROWSERS=true npx playwright test <the 42 files in rest42.txt> --project=firefox --retries=0 --workers=1 --reporter=list`, through `locked3.sh` (03:53 to 04:19), private database `nutrelia_e2e_nut115`, port 3100. **Result: 683 tests, 518 passed, 165 skipped, 0 failed, exit 0, 25.1 min.** This is one complete run and it replaces the earlier paused run (565 of 683 on 2026-12-16, 0 unexpected failures), which does not count.
  - **The 5 crosses in the list reporter are the existing `test.fail` waivers, counted as passed (Playwright "expected failure"), none are new:** `nut-14-qa-toast` AC3-14 (DEF-005, Sonner) and `required-fields` R-1 aria-required and all-required-line on Register and Log in (4 cases; `e2e/required-fields.spec.ts:39,49`, "UX 4.5 R-1 gap ... NUT-107 / NUT-108, C58"). Neither file changed after `453ed91`; Chromium shows the same waivers in CI. The `required-fields` waivers are the NUT-107 items that C84 closes; D-052 X-1 named only DEF-012 and the DEF-005 waiver, so the orchestrator should note them in the conversion record.
  - **The 165 skips are in-code engine skips** (`browserName !== "chromium"` request-level specs and by-design skips): `nut-15-qa-routes` 67, `nut-13-qa-gate` 22, `nut-12-ac6-health` 14, `nut-17-qa-guard-cookies` 10, `nut-13-boot-refusal` 8, `nut-13-dev-outbox` 8, `nut-17-auth-surface` 8, `nut-17-qa-csp-budget` 6, `nut-18-qa-demo-accounts` 6, `nut-17-qa-variant` 4, `health` 3, `nut-15-app-shell-preview` 3, `nut-17-qa-replay` 3, `env-fail-fast` 1, `nut-14-qa-focus-motion` 1, `nut-18-qa-shell` 1. No `nut-19-age-gate`, `nut-19-qa-age-gate`, `nut-17-qa-pointer-shift*`, `nut-16-qa-motion`, `nut-17-qa-journey` or `required-fields` field-measuring case was skipped.
  - The lock was released by the wrapper; nothing of QA's is running.
- **WebKit, full run of the 42 files (2026-12-21, head `fa6c582` = `3e0e04a` plus this report; `.next` built from source equal to `453ed91`; the E1 diff `453ed91..fa6c582` over `src .github package.json package-lock.json playwright.config.ts e2e` is empty):** `E2E_ALL_BROWSERS=true npx playwright test <the 42 files in rest42.txt> --project=webkit --retries=0 --workers=1 --reporter=list`, through `locked3.sh` (05:16 to 05:55), private database `nutrelia_e2e_nut115`, port 3100. **Result, counted from the 683 result lines of the list reporter: 683 of 683 reported, 489 passed (484 plus the 5 existing expected failures), 194 skipped, 0 failed, 0 timeouts.**
  - **Disclosure: Playwright did not print its closing summary or exit code.** All 683 results were reported at 05:42, then the runner hung on shutdown (a WebKit worker did not close; 12 minutes with no output, no test running). I stopped only my own Playwright runner tree (`taskkill /T /F` on the runner pid, verified by its `wt-s2-dev6` command line and start time 05:16: the runner, its worker, `npm run start` and the Next server), not the `locked3.sh` wrapper. The wrapper exited by itself (its `exit 1` is the kill, not a test failure), released the lock and removed my ticket; port 3100 is free. One orphan `WebKitNetworkProcess.exe` (pid 26740, created 05:30 during the run, parent gone) still shows in the process list and cannot be terminated ("no running instance"). The 683 counted lines are one per test (numbered 1 to 683, no duplicates), so the numbers do not depend on the missing summary line. If the orchestrator wants a Playwright summary and exit code 0 on file, the WebKit leg can be re-run (about 26 min of run time).
  - **The same 5 existing `test.fail` waivers are the only crosses, counted as passed:** `nut-14-qa-toast` AC3-14 (DEF-005) and `required-fields` R-1 aria-required and all-required line on Register and Log in (C58 / NUT-107). Nothing new.
  - **The 194 skips are all in-code engine skips** (no case was skipped to get green): `nut-15-qa-routes` 67, `nut-13-qa-gate` 22, `nut-15-qa-keyboard-a11y` 18 (`WEBKIT_NO_LINK_TAB`), `nut-12-ac6-health` 14, `nut-17-qa-guard-cookies` 10, `nut-17-auth-surface` 8, `nut-13-dev-outbox` 8, `nut-13-boot-refusal` 8, `nut-15-qa-banner-cookie` 7 (`WEBKIT_NO_SECURE_COOKIE` and no Tab to links), `nut-18-qa-demo-accounts` 6, `nut-17-qa-csp-budget` 6, `nut-17-qa-variant` 4, `nut-17-qa-replay` 3, `nut-15-app-shell-preview` 3, `health` 3, `nut-18-qa-shell` 2, `nut-15-app-shell-pages` 2 (no Tab to links), `nut-19-age-gate` 1 (WebKit does not Tab to every control by default, line 203), `nut-14-qa-focus-motion` 1, `env-fail-fast` 1. The age-gate date input, pointer-shift, motion, journey and required-fields measuring cases all ran on WebKit.
  - **E3 (DEF-023 rule):** no WebKit failure and no page-load or URL-wait timeout occurred in this run, so no solo re-run was needed and nothing is recorded on NUT-96.
- **Chromium:** PR CI run 49824038186 on the exact head `3e0e04a`, event pull_request, success in all four jobs (`quality`, `security`, `e2e (chromium 1/2)`: 633 passed, 1 skipped; `e2e (chromium 2/2)`: 634 passed, 10 skipped; 0 failed; 1278 tests in 2 shards, the whole suite of 62 files). The earlier run 49813667789 on `cfba968` was green too; `cfba968..3e0e04a` changes only this report.

### Per-engine table for E2 (all 62 default-run files, `--retries=0`; rows are filled in as runs complete)
`playwright test --list` shows 1278 tests in 64 files per engine: the 62 default-run files hold 1268 tests, the two `e2e/perf` files hold 10 (they skip themselves without `E2E_PERF`). The 20 earlier files hold 585 tests per engine (3 nut-115 specs 41, 17 affected files 544); the 42 files hold 683.
| Engine | Files | Tests | Passed | Skipped | Failed | Run | Head / source |
|--------|-------|-------|--------|---------|--------|-----|---------------|
| Chromium | 62 (+2 perf, skipped) | 1278 | 1267 | 11 (10 perf, 1 other) | 0 | PR CI run 49824038186, `e2e (chromium 1/2)` 5.0 min and `(2/2)` 4.0 min, 2 workers | head `3e0e04a`, success in all four jobs |
| Firefox, 3 nut-115 specs | 3 | 41 | 39 | 2 (AC-7 meta, Chromium only by design) | 0 | stage 2, 1 worker | `453ed91` build |
| Firefox, 17 affected files | 17 | 544 | 451 + 95 (stage 3 as recorded above) | 1 (nut-14 AC4-03, by design) | 0 | stage 3, 1 worker, 42.6 min for the 13-file part | `453ed91` build |
| **Firefox, 42 files** | **42** | **683** | **518** (incl. 5 expected failures, existing `test.fail`) | **165** (in-code engine skips) | **0** | **this stage, 1 worker, 25.1 min, exit 0** | head `3e0e04a`, source = `453ed91` |
| WebKit, 3 nut-115 specs | 3 | 41 | 39 | 2 (the same) | 0 | stage 2, 1 worker | `453ed91` build |
| WebKit, 17 affected files | 17 | 544 | 541 | 3 (existing, in-code) | 0 | stage 4, 1 worker, 37.6 min | `453ed91` build |
| **WebKit, 42 files** | **42** | **683** | **489** (incl. 5 expected failures, existing `test.fail`) | **194** (in-code engine skips) | **0** | **this stage, 1 worker; tests done 05:42, runner stopped 05:55 after a shutdown hang (see disclosure)** | head `fa6c582`, source = `453ed91` |

**Firefox and WebKit are both complete for all 62 files with 0 failed (Chromium by PR CI). E2: met on the test results; the WebKit run lacks Playwright's closing summary line (disclosed above). E3: not triggered. E4: this table.**

## Non-Functional Checks
| Check | Method | Result |
|-------|--------|--------|
| Performance | reviewer-performance PRF-02: new spec about 32 s worker time, CSS delta about 120 B gzip | accepted, not re-measured |
| Security smoke | `Input` changes only `className`; viewport unchanged; no secrets (reviewer-security SEC-01..04); QA scan finds no zoom blocker in `src` | no finding |
| Accessibility (axe, keyboard and focus order, WCAG 2.2, reflow and no-sideways-scroll) | Chromium: CI run 49813667789. Firefox and WebKit (QA, `--retries=0`): `nut-16-qa-axe`, `nut-16-qa-keyboard`, `nut-16-qa-wcag22`, `nut-16-qa-matrix`, `a11y`, `keyboard`, `viewport-matrix`, `nut-17-register-a11y`, `nut-18-login-a11y`, `nut-15-qa-no-sideways-scroll` all in the 17-file runs: 0 failed on both engines (WebKit skips the two tab-order cases because WebKit does not Tab to links by default). `nut-14-qa-contrast-a11y`, `nut-14-qa-focus-motion`, `nut-15-qa-keyboard-a11y`, `nut-11-a11y-basics`: Firefox and WebKit 0 failed in the stage 5 runs (2026-12-21); WebKit skips the Tab-to-links cases by design | Pass on three engines |

## Exploratory Testing
Not started (needs a browser). Charters EXP-1..6 in the test design stay planned. Static observations only: (1) 14 px invalid field is 41 px in a 40 px box, pre-existing; (2) `field-text` carries `padding-block` and a caller `py-*` class would compete with it (no caller does today); (3) `--field-py` and the reduced landscape padding are not in UX section 7 (STD-04, ux-expert follow-up, not QA's).

## Defects
| ID | Title | Severity | Status | Linked AC | Tracking |
|----|-------|----------|--------|-----------|----------|
| DEF-035 | AC-11 touch cases return early and show as passed when the engine cannot emulate a coarse pointer (QLT-01) | Sev-3 (test) | **Closed (fixed in `453ed91`; confirmed on Chromium, Firefox and WebKit: every AC-11 case was measured, none skipped, because each engine reported a coarse pointer for a touch context)** | AC-11 | Jira NUT-212, GitHub #121 |
| DEF-036 | nut-14 AC2-03 pin skips input types outside an allow-list (QLT-02) | Sev-4 (test) | **Closed (fixed in `453ed91`, verified statically)** | C62 | Jira NUT-213, GitHub #122 |

No product defect found so far.

**Static re-verification at `453ed91`.** DEF-035: in `e2e/nut-115-field-text-landscape.spec.ts` the early `return` is gone. The 844 x 390 and 932 x 430 cases call `test.skip(needsPointer && !coarse, "engine-limit: ...")` after loading the page and before any field is measured, and the 500/501 boundary case calls `test.skip(!coarse, "engine-limit: ...")`, so an engine without a coarse pointer reports **skipped**, not passed; cases that hold by width or in a tall window (667 x 375, all AC-12) still measure on every engine. DEF-036: the `isField` allow-list in `e2e/nut-14-qa-tokens-theme.spec.ts` AC2-03 is now an exclusion list (checkbox, radio, hidden, range, color, file, button, submit, reset, image), so every other input type with a value is pinned again. For the all-engine run QA still reads every AC-11 result with its skip reason: a skipped case counts as **not verified** for that engine.

**QLT-10 (quality r2, owner QA), fixed.** The AC-10 half A scan in `tests/acceptance/nut-115/field-text-cascade.test.ts` now finds every `e2e/nut-115-*.spec.ts` by name (so the landscape spec and any later split are covered), lists `e2e/support/field-text.ts` explicitly, and asserts that the landscape spec, the QA spec and the helper are in the scanned set. The all-engine command below includes the landscape spec.

## Pending (carried forward after ACCEPT)
1. Human: AC-8, real iPhone, portrait and landscape, plus the Android-tablet keyboard step (Santhosh, NUT-148 review package; script below). Never a pass from automation.
2. After NUT-107 lands: AC-5 "All fields are required." line, AC-10 half B, CMB-01..06 (combined run).
3. AC-4 stays a pattern check until a Select or Textarea exists; the shared `Input` owns the class and the scan in `tests/acceptance/nut-115` fails if another raw control appears.
4. Developer: add the Android-tablet keyboard step (AC-8 step 8) to the PR #117 T5 list and the review package.

## Locked run commands (steps 1 to 3 run; step 4, the full e2e regression, is covered per engine, see the table in stage 5)
Run from `C:/Users/sanku/Documents/Nutrelia App-worktrees/wt-s2-dev6`, holding the build lock, one at a time. Private database: set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the local compose URL with database name `nutrelia_e2e_nut115`.
1. `npm run build`
2. NUT-115 specs, all engines, no retries, 1 worker: `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-115-field-text.spec.ts e2e/nut-115-field-text-landscape.spec.ts e2e/nut-115-qa-field-text.spec.ts --retries=0 --workers=1` (add `--reporter=list`; copy every `engine-limit` skip reason into the report)
3. Affected specs (pins, field-size readers, four-width suites, a11y), same flags: `e2e/nut-14-qa-tokens-theme.spec.ts e2e/nut-14-design-tokens.spec.ts e2e/nut-14-qa-components.spec.ts e2e/nut-15-qa-no-sideways-scroll.spec.ts e2e/nut-15-qa-shell-layout.spec.ts e2e/nut-16-qa-matrix.spec.ts e2e/nut-16-qa-axe.spec.ts e2e/nut-16-qa-keyboard.spec.ts e2e/nut-16-qa-wcag22.spec.ts e2e/nut-16-qa-explore.spec.ts e2e/nut-17-register.spec.ts e2e/nut-17-register-a11y.spec.ts e2e/nut-18-login.spec.ts e2e/nut-18-login-a11y.spec.ts e2e/viewport-matrix.spec.ts e2e/a11y.spec.ts e2e/keyboard.spec.ts`
4. Full regression: `npm test`, `npm run lint`, `npx tsc --noEmit`, then `E2E_ALL_BROWSERS=true npx playwright test --retries=0 --workers=2` (re-run failures at `--workers=1` before classifying).

## AC-8 manual script (final, for the Sprint 2 review package; status stays "pending human check, owner Santhosh")
A-PO-115 is confirmed by Santhosh (C80 closes), so the landscape half is a pass criterion. A real-iPhone result is the only proof against the iOS focus zoom; no Playwright result counts for AC-8.

Record first: iPhone model, iOS version, browser (Safari; Chrome for iOS as a second pass), Page Zoom in the "aA" menu = 100 %, the Sprint 2 preview URL and the deployment's commit SHA (it must match the merged commit), light or dark.

1. Portrait, open the preview in a new tab on `/register`. Tap **User ID**. **Pass:** the keyboard opens and the page keeps its size, with no jump larger or sideways.
2. Tap **Email**, **Date of birth**, **Password**, one at a time. **Pass:** the same; for Date of birth the picker opens and the page behind it does not zoom.
3. Tap **Show password**, then tap the password field again. **Pass:** no zoom.
4. On `/login` repeat for **User ID or email** and **Password**, and Show password. **Pass:** no zoom.
5. If any tap zooms, note which field and whether you had to pinch to get back. Any zoom is an AC-8 **fail**.
6. **Landscape (pass criterion):** rotate the iPhone, reload so the page lays out in landscape, and repeat steps 1 to 4 on both screens. **Pass:** no zoom anywhere. Record portrait and landscape as two separate results.
7. **Landscape with the keyboard open (phone):** in landscape tap a field so the keyboard opens. **Pass:** the text keeps the same size (16 px) and the field does not jump. Any change in text size is a finding.
8. **Android tablet in landscape with the keyboard open (PRF-01, requested by Santhosh):** on an Android tablet (for example 1280 x 800), open `/register` or `/login` in landscape, tap a field so the on-screen keyboard opens, and type a few characters. **Pass:** the text in the field stays the same size (14 px, it must **not** grow to 16 px) and the field does not shift. **Fail / finding:** the text gets bigger when the keyboard opens or the field moves; record the tablet, Android version and browser. If it reproduces, the developer and ux-expert bound the landscape rule by width as well (PRF-01 suggestion); it does not block the story gate.
9. Optional, if an iPad is at hand: tap a field in portrait and landscape and record whether iPadOS Safari zooms (the UX ruling assumes it does not).
10. Optional baseline: on the Sprint 1 build the same tap zooms (Q29 came from it).

Recording line: `AC-8 | date | tester | device | iOS | browser | portrait: register 4/4, login 2/2 | landscape: register 4/4, login 2/2 | landscape keyboard (phone): ok / change | Android tablet keyboard (PRF-01): ok / change / not done | PASS / FAIL`.

**Note for the developer (not edited by QA):** the PR #117 body T5 list has a step 10 "landscape with the soft keyboard open" that is generic. It does not name an Android tablet or say that the text must stay 14 px, so add step 8 above to the T5 list in the PR body and to the review package (NUT-148).

## Residual Risks / Notes
- AC-11 / AC-12 rested on assumption A-PO-115, which **Santhosh has now confirmed** (C80 closes; AC-11, AC-12 and the landscape half of AC-8 stay, no fallback).
- Playwright documents `isMobile` as unsupported in Firefox, but in the stage 2 run Firefox and WebKit still reported a coarse pointer for a `hasTouch` context, so AC-11 is measured on all three engines (emulated touch, not a real device). AC-8 on a real iPhone remains the only proof against the iOS focus zoom.
- Soft keyboard on an Android tablet may cross 500 px height and flip 14 to 16 px while typing (PRF-01, R-15): observation for the manual landscape step, not asserted.
- DEF numbers: next free is DEF-037.
