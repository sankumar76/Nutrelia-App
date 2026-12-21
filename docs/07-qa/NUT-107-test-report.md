# Test Report — NUT-107 / STORY-02.12 (sub-task NUT-108): Required-field convention on auth forms (UX R-1, C58, C60)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #136, branch `feat/NUT-107-required-field-convention`, **head `79c3a057843c2348b1d2cf5d6660573af3f15776`** (13daf60 plus the developer's review fix pass 79c3a05: README, pin-test hardening, helper split, rename `shared` to `auth`). `origin/master` 79e1209 (NUT-97 and NUT-115 in). The head did not move during QA (checked at 10:38). QA adds tests and this report on top; no production code touched |
| Environment | Windows 11, worktree `wt-s2-dev2`, Node 24, Docker PostgreSQL 17 (`nutrelia-db`, port 55432), private database `nutrelia_e2e_qa107`, `next build` + `next start` on port 3217 (`APP_ENV=ci`), Playwright Chromium (CI), Firefox and WebKit (local). Every heavy run held build-lock-3 through `locked3.sh`, one at a time |
| Date | 2026-12-21 |
| **Recommendation** | **ACCEPT.** All ACs of NUT-107 and NUT-108 verified (AC-1 to AC-7 and the C60 addendum), C84 (NUT-115 AC-5 line half and AC-10 half B) verified with both stories and NUT-97 in place, C60 verified (waivers gone, R-1 passes as ordinary tests on Chromium, Firefox and WebKit), D-022 (1) met on all three engines (counts below), 0 failed. No open defect of any severity. Seven observations (none a defect against an AC), listed in section 6. **Not done:** scratch-clone mutation testing (permission denied, see section 7), a human screen-reader pass |
| Design | `docs/07-qa/NUT-107-test-cases.md` v0.1 on `qa/NUT-115-NUT-107-test-design` (the cases below carry its IDs) |

## 1. Per-engine result of the full default e2e suite (D-022 (1))

All three runs are of head 79c3a05 and include the three QA specs added by this report. `--retries=0`.

| Engine | Evidence | Tests | Passed | Skipped | Failed | Flaky | Time |
|--------|----------|-------|--------|---------|--------|-------|------|
| Chromium | **CI** run 50805521274 on 79c3a05 (`e2e (chromium 1/2)` and `2/2`; GitHub CI is Chromium evidence only, D-055). The CI run does not contain the QA specs, which are not on the branch yet; QA ran them on Chromium locally (section 2) | 1,340 (665 + 675) | 1,329 (664 + 665) | 11 (1 + 10) | 0 | 0 | 5.1 and 3.5 min |
| Firefox | local, `E2E_ALL_BROWSERS=true npx playwright test --project=firefox --retries=0 --workers=2 --reporter=list,json`, through `locked3.sh`, 2 workers (free memory 6 GB at the start) | 1,431 | **1,235** | 196 | **0** | 0 | 51.2 min, wrapper exit 0 (08:26 to 09:17) |
| WebKit | local, same command with `--project=webkit --workers=1` (the coordinator's low-memory slow-down, 4.4 to 4.7 GB free) | 1,431 | **1,204** | 227 | **0** | 0 | 1.1 h, wrapper exit 0 (09:30 to 10:37) |

- JSON reporter files kept beside the list output (`stats.unexpected` 0 and `stats.flaky` 0 on both): `.claude/tmp/qa107-firefox.json`, `.claude/tmp/qa107-webkit.json`. Neither run hung at shutdown; the D-058 (1) count rule was not needed.
- **Expected failures (known waivers, counted inside "passed", exactly two per engine):** `nut-14-qa-toast.spec.ts` AC3-14 (DEF-005) and `nut-15-qa-no-sideways-scroll.spec.ts` AC10-04 (DEF-012). The other two ruled waivers (DEF-016 in `nut-13-qa-gate`, DEF-011 in `nut-15-qa-routes`) are request-only and skipped off Chromium. **No `test.fail` belongs to R-1.** No DEF-023 timeout occurred.
- **Skips:** the usual engine and request-only skips (Chromium-only checks by architecture 9.2 tactic 2, for example `nut-15-qa-routes` 67, `nut-13-qa-gate` 22, `nut-12-ac6-health` 14 on Firefox). Of this story's files the only skips are the two Chromium-only cases per form in `nut-107-qa-forms.spec.ts` (AC1-08 accessibility tree, AC1-09 raw server HTML); `engine-limit` skips: 0 on both engines.
- The Firefox run started on head 79c3a05 with the same `.next` build as the WebKit run (one build, `npm run build` exit 0 at 08:17, locked).

## 2. AC verification matrix

Test names: `U` = `tests/acceptance/nut-107/ac-markup.test.ts` (Vitest, markup of the real components), `F` = `e2e/nut-107-qa-forms.spec.ts`, `L` = `e2e/nut-107-qa-line-check.spec.ts`, `C` = `e2e/nut-107-115-qa-combined.spec.ts`, `D` = developer's `src/components/auth/required-field.test.tsx`, `e2e/nut-107-required-fields.spec.ts` and `e2e/required-fields.spec.ts`. QA's oracle (the line text, the labels, the 4.4 messages, the live-role list) is typed in `tests/acceptance/nut-107/oracle.ts`, not read from `src`.

| AC | Cases | Result | Evidence |
|----|-------|--------|----------|
| **AC-1** `aria-required="true"` by default, absent for `required={false}`, never native `required`, forms stay `noValidate` | AC1-01..04 (`U`, text/email/date/password, omitted/true/false, no `required`, no `aria-required="false"`); AC1-05 (`F`: exactly 4 on `/register`, 2 on `/login`, each an `INPUT` with value `true`, each found by its registry label once); AC1-06 (`F`: survives typing, blur, empty submit with summary and `aria-invalid`, reveal, hide, refocus); AC1-07 (`F`: `noValidate`, 0 native required, 0 `:required`, `checkValidity()` true, 0 `invalid` events on empty submit); AC1-08 (Chromium AX tree); AC1-09 (raw server HTML) | **PASS** | `U` 31/31; `F` all three engines (AC1-05..07 on Firefox 32 pass, WebKit 32 pass, Chromium 36 pass); AC1-09 passes on Chromium (4 `aria-required="true"` on `/register`, 2 on `/login`, the line once as a rendered paragraph, so the convention holds before hydration); AC1-08 passes for User ID, Email, Password and User ID or email (`textbox ... required=true`). **Observation O-1** for Date of birth |
| **AC-2** show/hide button has no `aria-required` | AC2-01 (`U`: three prop combinations and the locked state); AC2-02 (`F`: before and after a toggle, `aria-pressed` and name unchanged); `C` also checks it beside 16 px fields | **PASS** | `U`, `F` on all three engines; AC1-08: `required` absent on the button's AX node |
| **AC-3** one visible paragraph "All fields are required." directly above the first field, normal text colour, not live, not an alert, not focusable, no asterisk; first in DOM after the summary; string in `en.json` | AC3-01/03 (`F`: one `P`, inside the form, next sibling holds the first input, nothing before it, no attribute except `class`, no live ancestor, not focusable, not `aria-hidden`); AC3-04 (`F`, light and dark: colour equals the label colour and differs from the muted hint colour, no `*` in the form text, no `abbr` or `sup`, no `::before`/`::after` star); AC3-05 (`F`: summary, line, field order after each of two empty submits; one line; the line is not inside the summary; one line after client navigation between the two forms); AC3-06 (`F`: a field error without the summary leaves the line); AC3-07 (`U`: one key, exact value, not typed in any other non-test file, both pages read it through the translation function); AC3-08 (`U`: one `<p>` before the first field, no role, aria, tabindex or id); AC3-04/CMB-03/CMB-04 (`C`) | **PASS** | `U`; `F` on three engines; `C` CMB-03 (locked log-in: Alert, line, field; one alert; line not inside it) and CMB-04 (under-18 Alert: Alert, line, field; one line) pass on all three engines |
| **AC-4** rule for later forms (no new code) | AC4-01 record: `NUT-117`, `NUT-118`, `NUT-119`, `NUT-120` (the Sprint 2 form stories) all match the text search for R-1 or `aria-required` in Jira (not read line by line); AC4-02: the developer's negative fixtures are all still present; AC4-03 (`L`): see O-3; AC4-04 (`U`): the shared `Checkbox` puts `aria-required="true"` on the `role="checkbox"` element | **PASS** (rule recorded, readiness proven) | `U`, `L`; O-3 is an observation, not a failure |
| **AC-5** 4.4 messages, tab order and focus unchanged; axe 0 serious/critical on `/register` and `/login`, light and dark | AC5-01 (`F`: the six messages, in order, as `<label>: <message>`); AC5-02 (`F`: Tab visits User ID, Email, Date of birth, Password, Show password, Create account; Log in: User ID or email, Password, Show password, Log in; never the line); AC5-03 (`F`: nothing focused on load, an empty submit focuses the first invalid field); AC5-04 (`F`: axe with all tags of `e2e/support/axe.ts`, both forms, light and dark, 360 and 1280, default and summary states, and **no `aria-allowed-attr` result at all**); AC5-06 (`F`: no sideways scroll at 320 px with the summary); existing NUT-16, NUT-17, NUT-18 and NUT-97 specs in the full runs | **PASS** | `F` on three engines; full suites above. The R-2 risk (axe objecting to `aria-required` on `type=date` or `type=password`) did **not** materialise: 0 `aria-allowed-attr` results on either form in either theme |
| **AC-6 (C60)** both waivers gone, R-1 tests are ordinary tests | AC6-02/05 (`U`: no `R1_*`, `test.fail`, `test.fixme`, "KNOWN GAP" or constant `test.skip` in `e2e/routes.ts`, the R-1 spec or `forms.ts`; exactly one `.skip(` in the R-1 spec (the "form has optional fields" condition); across `e2e/` only the four ruled defect waivers use `test.fail`, none in the R-1 spec; both rows still list their four and two inputs and `allFieldsRequired: true`; the pattern has a self-test); AC6-04 (JSON reporter, section 3) | **PASS** | section 3 |
| **AC-7 (QLT-18)** an `sr-only` line is rejected, and the fix came first | AC7-01/02 (`L`: 17 fixtures must be rejected: canonical sr-only, `clip-path`, 1 x 1, 200 x 1, 1 x 20, 0 x 0, 20 x 1, clip on a normal box, a 1 px high clipping ancestor, a 1 px wide ancestor, a `clip-path` ancestor, `display:none`, `visibility:hidden`, `hidden`, `scale(0)`, `font-size:0`, `height:0`); AC7-03 (`L`: 4 positive controls accepted, including a line wrapped to three lines in a 100 px column and a taller clipping ancestor); AC7-05 (`L`: on the real `/register` and `/login` the app's own `sr-only` class makes the real helper report, removing it makes it clean; an injected `clip-path` rule and an injected clipping `form` are reported); AC7-07 (git order: c7611d4 the helper fix and 10 fixtures, before 9965f32 the waiver removal); AC7-08 (c7611d4 touches only `e2e/`); AC7-10 (`L`: line in `role=alert`, in `aria-live`, outside the form, after the first field, missing, twice are all still reported) | **PASS** | `L` 41/41 on Firefox and on WebKit and on Chromium. The reverted-fix mutation (M8) was **not run** (section 7); sensitivity is shown instead by the real-page injections |
| **NUT-108** (T1: AC-1, AC-2) | as AC-1 and AC-2 | **PASS** | as above |
| DoD addendum: pin test updated and still fails when a path is added back | the developer's `no R-1 waiver` group in `tests/e2e-harness/routes.test.ts` (scan, with a self-check showing the pattern catches each historic form) plus QA's independent scan in `U` | **PASS** | both green; the sets are **deleted**, not emptied (developer's decision, accepted: an empty exported set invites regrowth) |
| DoD: QLT-19 fixed if a server-action form exists, else noted | none exists in the registry; deferred with a reason (PR body, issue #88) | **PASS** | see O-4 for what the helper does with a hidden input before the line |
| DoD: issue #88 updated | `gh issue view 88`: the NUT-107 comment states QLT-18 resolved in c7611d4 and QLT-19 deferred with its reason | **PASS** | |

## 3. Conditions

### C60: the R-1 waivers are gone, R-1 passes on every engine
- Source: `R1_ARIA_GAP_PATHS`, `R1_LINE_GAP_PATHS` and both `test.fail` calls were deleted in 9965f32 (the `e2e/routes.ts` diff against master removes only the sets and their comment; the rows' `requiredFields` and `allFieldsRequired` are unchanged). `grep` for the waiver words in `e2e/routes.ts`, `e2e/required-fields.spec.ts`, `e2e/support/forms.ts`: no hit (also asserted by `U`).
- **Both waiver sets are non-existent at head 79c3a05 (G8 evidence line for master).**
- Run evidence, JSON `expectedStatus` read per test: `e2e/required-fields.spec.ts` has **24 tests, 24 pass as ordinary tests, 0 expected failures, 0 skipped** on Firefox and on WebKit (and passes in the Chromium CI run); per form 3 R-1 tests (inputs present once, `aria-required`, the line) plus the negative group. The test count is the base's plus the developer's QLT-18 fixtures; nothing was deleted to get green: `git diff` of `e2e/required-fields.spec.ts` against master removes only the waiver (the `R1_*` import, the two `test.fail` calls and their KNOWN GAP comment), every other line is an addition.
- `e2e/nut-107-required-fields.spec.ts` (developer, summary / line / field order): 4 of 4 on all three engines.

### C84: NUT-115 AC-5 (line half) and AC-10 half B with both stories (and NUT-97) in place
`e2e/nut-107-115-qa-combined.spec.ts`, 14 tests, **14 of 14 pass on Chromium, Firefox and WebKit** (0 skipped; the touch landscape case ran on every engine because each reported a coarse pointer for the touch context).

| Check | Result |
|-------|--------|
| CMB-01/02 at 360, 767, 768, 1280 px on `/register` and `/login`: every required input has `aria-required="true"` **and** 16 px text below 768, 14 px from 768; the line is `14px` at every width (it is not field text), labels `14px`, the line is once, above the first field; the show/hide button has no `aria-required` (8 tests) | PASS, 3 engines. **NUT-115 AC-5 "All fields are required." line `14px`: PASS** |
| CMB-03 locked log-in (NUT-97 merged): after five wrong attempts the disabled password input keeps `aria-required="true"` and computes `16px` at 360, DOM order is Alert, line, field, exactly one alert, the line is not inside it | PASS, 3 engines |
| CMB-04 under-18 on Register: Alert, line, field; one line; four inputs keep `aria-required` | PASS, 3 engines |
| CMB-05 at 360 px with summary, line and 16 px fields: no sideways scroll, no field clipped, Submit reachable | PASS, 3 engines |
| CMB-06 phone landscape 844 x 390, touch: fields `16px`, line `14px`, `aria-required` intact, summary, line, field order, no sideways scroll | PASS, 3 engines |
| **NUT-115 AC-10 half B** ("`aria-required="true"`, line present, not live; R-1 tests pass as ordinary tests") | **PASS**: the checks above, the AC-3 checks and section C60 |

NUT-115 AC-8 (real iPhone) stays with Santhosh and is not affected by this report. The NUT-115 AC-10 half A scan (no `aria-required` or line text in `e2e/nut-115-*`) was kept green: QA files are named `nut-107-*`, the combined spec deliberately holds both, per the overlap rule.

## 4. Regression and checks

| Check | Command / source | Result |
|-------|------------------|--------|
| QA acceptance (markup, AC-1 to AC-6) | `npx vitest run tests/acceptance/nut-107 --maxWorkers=1` | 31 of 31 pass |
| Affected units | `npx vitest run tests/acceptance/nut-107 tests/e2e-harness src/components/auth --maxWorkers=1` | 10 files, 164 tests, 0 failed (at 79c3a05) |
| Lint, type-check on QA files | `npx eslint` and `npx prettier --check` on the new files, `npx tsc --noEmit` | clean (exit 0) |
| Full unit regression, lint, tsc, build | **not rerun by QA**: the developer's locked run at 79c3a05 reports lint, tsc, `npm test` 192 files / 5,379 passed / 0 failed, build; CI `quality` job passed (run 50805521274, 4 m 31 s) | relied on, not re-executed |
| Build | `npm run build`, locked, exit 0 (08:17) | PASS (one warning, unchanged: `process.exit` in `src/instrumentation.ts`, edge runtime note) |
| Full default e2e | section 1 | 0 failed on all three engines |
| QA specs on Chromium | `npx playwright test e2e/nut-107-qa-forms.spec.ts e2e/nut-107-qa-line-check.spec.ts e2e/nut-107-115-qa-combined.spec.ts e2e/nut-107-required-fields.spec.ts e2e/required-fields.spec.ts --project=chromium --retries=0 --workers=2` | first run 114 passed, 5 failed (all QA test defects, section 5); after the fix `nut-107-qa-forms.spec.ts` 36 of 36 pass; the other four files passed in the first run |
| Security smoke | no new input, request, route or dependency; the sentence is static text from `en.json` rendered as a React child (no HTML injection path); the secret scan of the new files found nothing; synthetic data only (`Qa107*` User IDs, `example.test` addresses, generated throwaway passwords) | PASS |
| Performance, JS budget (PRF-01, requested by reviewer-performance) | `npm run build` (Next 16) prints no First Load column, so the figures are from `.next/diagnostics/route-bundle-stats.json`: every `.js` in `firstLoadChunkPaths`, `nomodule` polyfill excluded, 12 chunks per route. **gzip 9 (the NUT-19 QA method): `/register` 202,992 B, `/login` 202,037 B; gzip 6 (the NUT-13 review method): 203,506 B and 202,549 B.** Budget 204,800 B (architecture 7). Last known: 202,626 B and 202,144 B before NUT-97 | **Under budget**, not over. Headroom `/register` 1,808 B (gzip 9) or 1,294 B (gzip 6), `/login` 2,763 B or 2,251 B. Caveat: the stats file's modified time (08:12) is earlier than my build (08:16 to 08:17) while `BUILD_ID` is from my build; the head is the same and the figures equal the developer's, so I treat it as the same bundle |
| Accessibility | axe (all tags incl. `wcag22aa`, `best-practice`), `/register` and `/login`, light and dark, 360 and 1280, default and error-summary states: 0 serious or critical, 0 `aria-allowed-attr`. AX tree (Chromium): required exposed on 5 of the 6 inputs (O-1). Keyboard: order unchanged, the line is never a stop. Reflow: no sideways scroll at 320 px. Dark mode checked for the line (colour equals the label colour in both themes) | PASS |

## 5. Defects

**None open.** Sev-1: 0, Sev-2: 0, Sev-3: 0, Sev-4: 0. No Jira Bug and no GitHub issue were created.

QA's own test defects (found in the first Chromium run of the QA specs, fixed in the same session before any final run, never present in a committed version):
- TD-1 `F` AC5-01 expected the bare 4.4 text; the summary lists each item as `<field label>: <message>`. Oracle corrected (the message text itself is unchanged).
- TD-2 `F` AC1-09 counted the sentence in the whole raw HTML; the same sentence is also in the inline RSC payload, so the check now counts the rendered paragraph (exactly one).
- TD-3 `F` AC1-08 expected `required` on the Date of birth AX node; see O-1. The test now asserts it for the four text and password inputs and records the date node.

## 6. Observations (none is a defect against an AC; each is for the named role)

| ID | Observation | For |
|----|-------------|-----|
| O-1 | In Chromium's accessibility tree the Date of birth input is role `Date` with no `required` property, while the `aria-required="true"` attribute is on the DOM element (AC-1 is stated on the DOM and passes) and axe has no objection. A screen reader may therefore not announce "required" for that one field in Chrome. The ux-expert's ruling (Jira comment 15281) keeps the attribute; the line "All fields are required." covers the user. | ux-expert: add the date field to the human screen-reader pass (NVDA, VoiceOver) that QA cannot run |
| O-2 | Hiding tricks that AC-7 does not name are **not caught** by the helper, on all three engines: G1 off-screen (`left:-9999px`), G2 `opacity:0`, G3 transparent text, G4 `text-indent:-9999px` in a clipping box, G5 `aria-hidden="true"` on a visible line. An unclipped 2 x 2 px box is also accepted. Predicted in the test design; the developer recorded the same. | reviewer-quality (hardening, optional) |
| O-3 | R-10: the registry check returns no problem when a row is not `allFieldsRequired`, so the "mixed form: no line, no asterisk, `(optional)` labels" half of R-1 (AC-4) is enforced only on paper. A mixed form that shows the line is not reported. | scrum-master and the Sprint 2 stories that mix required and optional fields |
| O-4 | QLT-19: with an `input[type=hidden]` before the line, the helper's first-field query matches the hidden input and reports "not above the first field" (a false report). No registry form has one today. | developer, when the first server-action form joins the registry |
| O-5 | `/register` first-load JS has 1,294 B (gzip 6) to 1,808 B (gzip 9) of headroom under 204,800 B. The consent checkbox story (NUT-119, C57) will land on top of it. | scrum-master, architect (PRF-01, #47) |
| O-6 | Next 16 `npm run build` prints no First Load JS column, so the budget is only visible from `route-bundle-stats.json`. | architect, developer (a script that fails over budget would make the figure a gate) |
| O-7 | A stray `WebKitNetworkProcess.exe` (PID 26740, started 05:30, not by any of my runs) is still on the machine. QA stopped nothing it did not start. | housekeeper |

## 7. Not done, and why

- **Scratch-clone mutation testing (test-design S-level: M1 `aria-required` removed from `PasswordField`, M2 `aria-required="false"` for optional, M5 attribute on the button, M8 revert of the QLT-18 fix, M9 native `required`, and the pin-test mutations M2/M3).** The command that would have made a scratch copy under `.claude/tmp` was **denied by the permission system**, so I did not retry it by another route and did not mutate product code in place. Sensitivity is shown by other means: the 17 rejected fixtures, the real-page `sr-only` and `clip-path` injections, the self-tests of the waiver pattern and the developer's recorded red runs of the pin test. This is a coverage gap, not a failure; the coordinator has the denial.
- A human screen-reader pass (O-1), forced-colours and 200 % text-spacing review (EXP-4) were not run. Exploratory coverage was limited to the AX-tree dump, raw server HTML, state changes (reveal, hide, summary, lock, under-18, client navigation), 320 px reflow and the hiding-trick gaps (charters EXP-1, EXP-2, EXP-3 and EXP-5 in part, not the 30-minute sessions of the design).
- Full `npm test` was not rerun by QA (section 4).

## 8. Commands (head 79c3a05, from the worktree, build-lock-3 held through `locked3.sh`, database `nutrelia_e2e_qa107`, port 3217)

1. `npm run build`
2. Chromium QA specs: `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-107-qa-forms.spec.ts e2e/nut-107-qa-line-check.spec.ts e2e/nut-107-115-qa-combined.spec.ts e2e/nut-107-required-fields.spec.ts e2e/required-fields.spec.ts --project=chromium --retries=0 --workers=2`
3. Firefox, full: `E2E_ALL_BROWSERS=true PLAYWRIGHT_JSON_OUTPUT_NAME=<file> npx playwright test --project=firefox --retries=0 --workers=2 --reporter=list,json`
4. WebKit, full: the same with `--project=webkit --workers=1`
5. Unit: `npx vitest run tests/acceptance/nut-107 tests/e2e-harness src/components/auth --maxWorkers=1`

## Hand-off notes
- Servers and browsers started by QA are stopped; the lock was released normally by the wrapper both times; the private database `nutrelia_e2e_qa107` can be dropped by the housekeeper.
- Story status is not changed by QA (verdict only; master's G7 decision moves it).
