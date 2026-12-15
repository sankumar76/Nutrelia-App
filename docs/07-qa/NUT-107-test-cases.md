# Test Cases: NUT-107 / STORY-02.12 Required-field convention on auth forms (UX R-1, C58, C60)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-15, design only: no code written, no build, no test and no server was run; every case is a plan) |
| Story | NUT-107 (sub-tasks NUT-108 T1 `aria-required`, NUT-139 T2 the line, NUT-140 T3 e2e/axe, QLT-18 fix, waiver removal, pin test; NUT-109 and NUT-110 are closed duplicates), Sprint 2, 2 points, Ready for Dev. Jira ACs AC-1..AC-5 plus the PO's binding amendments **AC-6 (C60, both gap sets empty)** and **AC-7 (QLT-18, `sr-only` is rejected, first commit)**, and the DoD addendum. **Hard limit G8: it is blocked while either waiver set is non-empty.** Executes after NUT-115 in the same worktree |
| Based on | Jira NUT-107 (description, Dev Context, C60 addendum, PO comment 15145), ux-spec 0.9.6 4.5 R-1, 4.4, 8; `docs/07-qa/test-plan.md` (sections 10, 12, 13, 15); `docs/00-governance` C58, C60, D-035; tech-debt issue #88. Repository facts read on `origin/master` 1e312b5 (read-only) |
| Companion | `docs/07-qa/NUT-115-test-cases.md` (section 5 is the shared overlap rule and holds the combined checks CMB-01..05) |
| Next step | Execution after the developer's G5 (all three engines, `--retries=0`), `docs/07-qa/NUT-107-test-report.md`, defects as Jira Bug plus GitHub issue |

## 0. Facts verified on master 1e312b5 that shape this design

| # | Fact | Consequence |
|---|------|-------------|
| F-1 | `e2e/routes.ts:98-99`: `R1_ARIA_GAP_PATHS` and `R1_LINE_GAP_PATHS` are each `new Set(["/register", "/login"])`; `tests/e2e-harness/routes.test.ts:91-92` pins them to exactly that | The pin test is changed on purpose to the empty sets and must still fail when a path is added back (AC6-03) |
| F-2 | `e2e/required-fields.spec.ts` holds two `test.fail(<set>.has(route.path), "...")` calls; with an emptied set the call becomes `test.fail(false, ...)`, a silent no-op | "The markers are gone" means the **calls and the imports are deleted**, not just the sets emptied (AC6-02). A scan makes that exact |
| F-3 | `e2e/support/forms.ts:49` uses `line.isVisible()` (QLT-18); `:59` queries `input, select, textarea`, which matches `input[type=hidden]` (QLT-19) | AC-7 fixtures in section 4; QLT-19 is live only if a form has a hidden input before its first field (AC7-09) |
| F-4 | `AuthTextField` and `PasswordField` (`src/components/auth/`) pass `aria-invalid` and `aria-describedby` to `Input`; neither sets `aria-required`; `PasswordField` renders the show/hide `Button` next to the input | AC-1/AC-2 are about the input and the absence on the button |
| F-5 | `aria-required` on inputs that have **no implicit ARIA role** (`type=date`, `type=password`) may be reported by axe `aria-allowed-attr` (critical). Not verified from memory | Risk R-2: AC5-04 reads the axe result for these two types specifically, and a hit goes to ux-expert before it is called a defect, because ux-spec R-1 mandates the attribute on every required input |
| F-6 | The forms are `noValidate`, `method="post"`, client forms with their own validation (`use-register-form.ts`, `use-login-form.ts`) | Native `required` would add `:required` and a different SR wording; AC-1 forbids it |
| F-7 | `src/components/ui/checkbox.tsx` is a Radix `Checkbox.Root` that spreads its props | The consent checkbox (NUT-119) needs `aria-required`; AC4-05 checks the prop reaches the `role="checkbox"` element, cheaply, now |
| F-8 | NUT-97 (PR #100) edits `login-form.tsx`, `password-field.tsx`, `en.json`, the form unit tests and the log-in e2e specs | Overlap and the combined checks: NUT-115 doc section 5 |
| F-9 | `src/components/app-shell/side-nav-link.tsx` uses a Tailwind `sr-only` class, so the class exists in the compiled CSS (confirm in the built stylesheet at execution) | AC-7 can be run on the real page by adding that class to the real line |

## 1. Approach

- **Independent oracle.** QA's own constants and checks live in `e2e/support/nut-107-qa.ts` and `tests/acceptance/nut-107/oracle.ts`: the exact line `All fields are required.`, the six empty-field messages (imported from the existing independent `tests/acceptance/nut-17/oracle.ts`, which imports nothing from `src`), the live-region role list (`alert`, `status`, `log`, `marquee`, `timer`, `alertdialog` and any `aria-live` other than `off`), the visibility rule (below), and the expected tab sequences. The developer's `e2e/support/forms.ts` helper is **the thing under test in AC-7** and is called, not trusted.
- **Visibility rule (QA oracle, stricter than the helper).** A line is "visible" only if all hold: it has a client rect wider and higher than 1 px; its height is at least 0.8 x its line height; its box is inside the form's box horizontally (not off-screen, not at negative offsets); `clip`, `clip-path` and `overflow` clipping of itself and of every ancestor leave it at least 90 % showing; `opacity` is 1 on it and ancestors; `visibility` is visible; its colour is not transparent and its contrast against the effective background is at least 4.5:1 (using the `tests/design/contrast.ts` approach); `aria-hidden` is absent.
- **Levels.** A = Vitest acceptance (static markup via `renderToStaticMarkup` and `createElement` with a `useForm` harness, the pattern of `register-form.test.tsx`; file scans; `en.json`); E3 = Playwright, all three engines, on `next build` + `next start`; E1 = Chromium once (request-only and head-only checks, architecture 9.2 tactic 2; the CDP accessibility tree is Chromium-only by nature); AX = axe via `e2e/support/axe.ts`; S = scratch-clone mutation, never committed or pushed; M = QA review; H = human.
- **Rendering vs request.** The line, `aria-required`, axe and DOM order are DOM or rendering checks and stay on all three engines (tactic 2). Raw server HTML, the pin test and file scans run once.
- **Contexts.** `storageState: GUEST` for `/register` and `/login` (test-plan section 12).
- **Data.** Synthetic only (D-005). Error states are produced by an **empty submit or an invalid email typed in the field, client-side**, so no request is sent and nothing counts against the NUT-97 throttles. The under-18 Alert may need a server round trip: if so it runs once per engine with a unique `qa107_<random>` User ID, and only if the e2e environment's limiter allows it (checked at execution).
- **No retries, no skips, no `test.fail` for new work.** A product defect is raised, not marked.
- **Priority.** P1 = AC-3 (the line), AC-6 and AC-7 (G8 gate), AC-1. P2 = AC-2, AC-5, order and liveness. P3 = AC-4 and observations.

## 2. Risk signals, each with the case that catches it

| ID | Risk | Rating | Caught by |
|----|------|--------|-----------|
| R-1 | The emptied sets leave `test.fail(false, ...)` or an unused import behind, or a row is "fixed" by weakening `requiredFields` / `allFieldsRequired` instead of the form | High x Medium | AC6-02, AC6-05, M3 |
| R-2 | `aria-required` on `type=date` or `type=password` fails axe `aria-allowed-attr` (F-5), which would put the story at odds with its own AC-5 | High x Medium | AC5-04 |
| R-3 | A screen-reader-only line passes R-1 because Playwright counts a 1 x 1 px box as visible (QLT-18); other hiding tricks (off-screen, transparent) also pass | High x High | AC7-01..10 |
| R-4 | `aria-required="false"` rendered for optional fields, or `required` (native) added, changing validation UI | Medium x Medium | AC1-02, AC1-04, AC1-07 |
| R-5 | The line lands in the error summary (a live region), in a `<label>`, below the first field, or is duplicated on re-render | High x Medium | AC3-01..05 |
| R-6 | The attribute is lost on state change (password revealed switches `type`, errors re-render the field) | Medium x Medium | AC1-06 |
| R-7 | The show/hide button receives `aria-required` through a spread | Medium x Low | AC2-01..03, M5 |
| R-8 | Text duplicated in components instead of `en.json` (NFR-10) | Medium x Low | AC3-07 |
| R-9 | NUT-97 merges around the same lines: line vs locked-state Alert order, disabled password with `aria-required`, `en.json` conflicts | Medium x Medium | CMB-03/04 (NUT-115 doc), AC3-05 |
| R-10 | The registry check proves "line present" but never "line absent" for a mixed form, so a Sprint 2 mixed form with the line or with asterisks passes (the helper returns no problem when `allFieldsRequired` is not true) | Medium x Medium | AC4-03 |
| R-11 | The pin test is updated to the empty sets but no longer fails when a path is added back | High x Medium | AC6-03, M2 |

## 3. Targets

| Route | Required inputs (the registry row, `e2e/routes.ts`) | `allFieldsRequired` | First field |
|-------|------------------------------------------------------|---------------------|-------------|
| `/register` | User ID, Email, Date of birth, Password | true | User ID |
| `/login` | User ID or email, Password | true | User ID or email |

Widths: 320, 360, 768, 1280 (rendering), plus the NUT-16 matrix widths in the regression. Themes: light and dark (`colorScheme` plus `expectSchemeApplied`). States: default; error summary shown (empty submit); field error without summary; under-18 Alert (register); password revealed; locked log-in and sign-up refusal (after NUT-97).

## 4. Cases per acceptance criterion

### AC-1: `aria-required="true"` on the input, `required={false}` removes it, never native `required`

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC1-01 | `AuthTextField` with the `required` prop omitted renders `aria-required="true"` on the `<input>`, for `type` text, email, date | EP (3 types), default value | A | 1 | present in each |
| AC1-02 | `required={true}` same; **`required={false}`: the attribute is absent** (regex over the markup finds no `aria-required` at all, not `aria-required="false"`) | EP, BVA on the boolean | A | 1 | as stated |
| AC1-03 | `PasswordField`: omitted, true, false (as AC1-01/02) | EP | A | 1 | same |
| AC1-04 | In every combination of AC1-01..03 the markup has **no native `required` attribute** on any element, and `RegisterForm` / `LoginForm` markup keeps `noValidate` | negative | A | 1 | none |
| AC1-05 | Real pages, all engines: on `/register` exactly 4 and on `/login` exactly 2 elements carry `aria-required`; each is the input named by the registry row (`getByLabel(label, { exact: true })` count 1); no other element in the form has it (not a button, link, fieldset, form or wrapper) | oracle from the registry | E3 | 1 | counts 4 and 2, values `true` |
| AC1-06 | The attribute survives state changes: after typing, after a field error (`aria-invalid="true"`, `aria-describedby` set), after the error summary appears, after Show password (the input's `type` switches to `text`), after Hide, after blur and refocus, after a failed submit | state transition | E3 | 1 | still `aria-required="true"` with the other attributes intact |
| AC1-07 | Not native: `input.required === false` for all, `:required` matches 0 elements, `form.noValidate`, `form.checkValidity()` is true on an empty form, an empty submit shows only the 4.4 messages and **no browser validation bubble** (no `invalid` events recorded by a capture listener) | negative | E3 | 1 | as stated |
| AC1-08 | Accessibility tree (Chromium, CDP `Accessibility.getFullAXTree`): each required input has the property `required: true` and the right role and name; the show/hide button has no `required` | oracle | E1 | 2 | as stated |
| AC1-09 | Raw server HTML (`request.get`, no JavaScript): the attribute is in the markup of each required input and the line once, so the convention holds before hydration and with scripts off | request-only | E1 | 2 | present |

### AC-2: the show/hide button does not carry `aria-required`

| ID | Case | Level | P | Expected |
|----|------|-------|---|----------|
| AC2-01 | Markup of `PasswordField`: the `<button>` has neither `aria-required` nor `required`, in all three prop combinations of AC1-03 | A | 1 | none |
| AC2-02 | Real pages: the button (`aria-label` from the labels file, `aria-pressed`) has no `aria-required`; toggling does not add one; its `aria-pressed` and name are as before (R-2 of NUT-17: a name that does not change) | E3 | 1 | as stated |
| AC2-03 | Sensitivity: a mutation that spreads `aria-required` onto the button (S, M5) turns AC2-01 and AC2-02 red | S | 2 | red |

### AC-3: the visible line "All fields are required."

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC3-01 | On `/register` and `/login`: exactly one element whose text is exactly `All fields are required.`; it is a `<p>`; it is inside the `<form>`; **directly above the first field**: no input, button, link or other focusable element between it and the first field's wrapper (its next element sibling is that field's wrapper) | decision, DOM order | E3 | 1 | holds on both |
| AC3-02 | Visible by QA's rule of section 1, at 320, 360, 768, 1280, light and dark; one line of text at 320 and up; no clipping; no sideways scroll | BVA on width | E3 | 1 | holds |
| AC3-03 | Not live and not interactive: no ancestor-or-self with `aria-live` other than `off`, or a role from the live-region list; no `aria-atomic`, no `role` on the line, no `aria-hidden`, no `tabindex`, not an `a`, `button`, `label` or `legend`; Tab from the page start never lands on it and Shift+Tab symmetric (the skip-link and field order are AC5-02) | negative | E3 | 1 | holds |
| AC3-04 | **Normal text colour, no asterisk:** the line's computed colour equals the colour used by the labels and body text in both themes (the `--text` token, not the muted `--text-2`); contrast >= 4.5; no `*` character anywhere in the form text; no `abbr`, `sup` or generated `::before` / `::after` content with `*` on labels or inputs; labels are exactly `User ID`, `Email`, `Date of birth`, `Password` / `User ID or email`, `Password` (unchanged, because the registry matches them exactly) | oracle | E3 | 1 | holds |
| AC3-05 | **With the error summary:** an empty submit shows the summary (`role="alert"`); in DOM order the summary is the first child of the form's content, **the line follows it**, then the first field; the line is not inside the summary; the line count stays 1 after the summary appears, after correcting and resubmitting, and after client navigation Register to Log in to Register (no accumulation). Repeat with the under-18 Alert on `/register` | state transition | E3 | 1 | order Alert or summary, line, first field; one line |
| AC3-06 | The line does not move or vanish when a field error appears (no summary: a blur on an empty field) | state | E3 | 2 | stays |
| AC3-07 | Text in `src/messages/en.json`: a key exists whose value is exactly `All fields are required.` (no trailing space, ASCII full stop); the literal appears in no other file under `src` outside tests; both forms read it through the translation function; the existing i18n and key guard (`tests/lint`, `guards.test.ts`) passes; the file stays valid JSON, sorted as the project keeps it | scan | A | 1 | holds |
| AC3-08 | Static markup of `RegisterForm` and `LoginForm` (the developer's tests plus QA's): one `<p>` with the text directly before the first `data-slot="field"`, none in the summary | A | A | 1 | holds |
| AC3-09 | Contrast and look in forced-colours and at 200 % text zoom (review), reading order in the Chromium AX tree: H1, line, first field | review | M, E1 | 3 | line is plain static text, not a live region |

### AC-4: the rule for later forms (no new code in this story)

| ID | Case | Level | P | Expected |
|----|------|-------|---|----------|
| AC4-01 | The rule is recorded where later stories find it: ux-spec 4.5 R-1 (present), the Jira description of NUT-107 (present), and a pointer from the Sprint 2 stories that add forms (forgot / reset password, consent checkbox NUT-119, SCR-05). At execution QA reads those Jira descriptions and records whether each cites the rule | review | 3 | cited, or raised to scrum-master as a follow-up (record only, no fail) |
| AC4-02 | The registry mechanism applies the rule to a new form: adding a row with `requiredFields` makes `required-fields.spec.ts` check it; the developer's negative fixtures (unmarked input, line inside an alert, missing line, hidden line, line outside the form, line after the first field, conforming form, mixed form) are present and unchanged | review | 2 | present, none removed |
| AC4-03 | **The negative direction (R-10), QA's own oracle with `page.setContent` fixtures:** a mixed form that shows the line is reported; any `*` in a label is reported; an optional field whose label does not end with `(optional)` is reported; a required field in a mixed form without `aria-required` is reported; an all-required form with an `(optional)` label is reported | mutation by fixture | E3 | 2 | each reported. If the developer's helper cannot see these, that is recorded as an observation for reviewer-quality (the helper returns no problem when `allFieldsRequired` is not true), not as a defect against this story |
| AC4-04 | A future required `role="checkbox"` (the consent checkbox) can carry `aria-required`: render the shared `Checkbox` with `aria-required="true"` and assert the attribute reaches the `button[role=checkbox]` element; axe has no `aria-allowed-attr` finding on it in the gallery fixture | readiness | A, E3 | 2 | reaches the element |

### AC-5: existing behaviour unchanged, axe clean

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC5-01 | Empty-field and invalid messages unchanged: empty submit on each form returns exactly the texts of `tests/acceptance/nut-17/oracle.ts` and ux-spec 4.4 (User ID `Use 3 to 20 letters, numbers or underscores.`, Email `Enter an email like name@example.com.`, Password `Use at least 8 characters with a letter and a number.`, `Enter a valid date of birth.`, `Enter your User ID or email.`, `Enter your password.`), in the same order and count | oracle | E3 | 1 | equal |
| AC5-02 | **Tab order unchanged** against a baseline recorded on the merge-base with `e2e/support/keyboard.ts`: Register: skip link, User ID, Email, Date of birth, Password, Show password, Create account, Log in link; Log in: skip link, User ID or email, Password, Show password, Log in, Create an account link (WebKit does not Tab to links by default: the existing per-engine probe applies). The line is never a stop; Shift+Tab symmetric; first Tab from the page start reaches the skip link, the second the first field | baseline compare | E3 | 1 | identical |
| AC5-03 | **Focus behaviour unchanged:** no field focused on load; empty submit moves focus to the first invalid field (User ID / User ID or email); wrong credentials clear the password and focus it; 500 or 429 leaves focus on the submit button; the held-press tests of DEF-019 and DEF-021 stay green. The existing specs `nut-17-register`, `nut-18-login`, `nut-17-qa-pointer-shift*` are the oracle; QA does not edit them | regression | E3 | 1 | green, unedited |
| AC5-04 | **axe, `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`:** `/register` and `/login`, light and dark, 360 and 1280, states default and error summary (and under-18 Alert). Read the `aria-allowed-attr` result for `input[type=date]` and `input[type=password]` **by name** (R-2); a hit is shown to ux-expert and developer before it is called a defect | EP | AX, E3 | 1 | 0 serious or critical |
| AC5-05 | NUT-16 suites unchanged and green: `nut-16-qa-matrix`, `-axe`, `-keyboard`, `-wcag22`, `-motion`, `viewport-matrix`, `a11y`, `keyboard`, `required-fields` | regression | E3 | 1 | green |
| AC5-06 | The line does not worsen layout: no sideways scroll at 320, 360, 768, 1280 (the matrix) with the line present and the summary shown | regression | E3 | 2 | holds |

### AC-6 (PO amendment, C60): the waiver is gone and cannot come back

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC6-01 | `import { R1_ARIA_GAP_PATHS, R1_LINE_GAP_PATHS } from "e2e/routes"` (or, if the developer deletes the exports, assert they are gone and nothing references them): size 0 each, never mutated at runtime | A | A | 1 | empty |
| AC6-02 | Scan of `e2e/required-fields.spec.ts` after the change: **no `test.fail(`**, no `R1_` identifier, no `test.fixme`, no `.skip(` other than the existing "form has optional fields" condition; the header comment no longer says "KNOWN GAP" | exact scan | A | 1 | none |
| AC6-03 | The pin test `tests/e2e-harness/routes.test.ts` expects both sets empty **and goes red when a path is added back** (S: add `"/login"` to each set in the scratch clone: red; add a path to a third set: red) | mutation | A, S | 1 | red |
| AC6-04 | Run the R-1 spec with `--reporter=json`: for `/register` and `/login` every R-1 test has `status: "passed"` and `expectedStatus: "passed"` (an `expectedStatus` of `failed` or an annotation of type `fail` would mean a surviving marker); the test **names and count are the same as on the base** (3 per form plus the negative group): nothing deleted to get green | run | E3 | 1 | as stated |
| AC6-05 | Rows not weakened: `git diff` of `e2e/routes.ts` shows the `requiredFields` lists and `allFieldsRequired: true` of both rows unchanged; the pin test's list assertions (`requiredFields` equals the four and the two labels) still exist | diff | A | 1 | unchanged |
| AC6-06 | The developer's negative fixtures in `required-fields.spec.ts` are all still present and unmodified except the QLT-18 additions | diff | A | 2 | unchanged |
| AC6-07 | **G8 evidence line for master:** both sets empty at the story head, stated in the report with the commit | report | 1 | one line |
| AC6-08 | Issue #88 is updated: QLT-18 resolved, QLT-19 resolved or deferred with a reason (`gh issue view 88 --comments`); the Dev Record says the same | review | 2 | present |
| AC6-09 | Stale text: the comments in `e2e/routes.ts` and `required-fields.spec.ts` that describe the gap are updated (observation for reviewer-standards, not a QA fail) | review | 3 | updated |

### AC-7 (PO amendment, QLT-18): an `sr-only` line is rejected, and the fix comes first

`allRequiredLineProblems` and `expectAllRequiredLine` from `e2e/support/forms.ts` are the code under test. Each fixture is a form with the line plus one field, set with `page.setContent` (no CSP there, so inline style is fine); the real-page cases use `injectCss` (constructable stylesheet) and `classList`, never `<style>`.

| Fixture | Style on the line | Verdict required by AC-7 or intent | Basis |
|---------|-------------------|------------------------------------|-------|
| F1 | canonical `sr-only`: `position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0` | **REJECT** (the AC-7 fixture) | AC-7 |
| F2 | F1 with `clip-path: inset(50%)` instead of `clip` | REJECT | clipped |
| F3 | `width:1px; height:1px; overflow:hidden` | REJECT | box <= 1 px |
| F4 | `width:200px; height:1px; overflow:hidden` | REJECT | one dimension <= 1 px |
| F5 | `width:1px; height:20px; overflow:hidden` | REJECT | one dimension <= 1 px |
| F6 | normal 200 x 20 box with `clip: rect(0,0,0,0)` on `position:absolute` | REJECT | clipped |
| F7 | normal box inside an ancestor `height:1px; overflow:hidden` | REJECT | clipped by an ancestor |
| F8 | `display:none`, `hidden`, `visibility:hidden` | REJECT | already by `isVisible` |
| F9 | `transform: scale(0)`, `font-size:0`, `height:0` | REJECT | zero box |
| F10 | **Positive control:** normal `<p>` 14 px, one line | ACCEPT | |
| F11 | **Positive control:** the same line wrapped to three lines in a 100 px column | ACCEPT | must not over-reject |
| F12 | **Positive control:** the real app line (after the change) on `/register` and `/login` | ACCEPT | |
| G1 | `position:absolute; left:-9999px` (normal size, off-screen) | not covered by the AC text; **predicted: accepted by the helper** | gap, GAP-1 |
| G2 | `opacity:0` | predicted accepted (Playwright treats it as visible) | GAP-2 |
| G3 | `color: transparent` or text colour equal to background | predicted accepted | GAP-3 |
| G4 | `text-indent:-9999px` inside `overflow:hidden` | predicted accepted | GAP-4 |
| G5 | `aria-hidden="true"` on a visible line | opposite problem (visible, not exposed) | GAP-5 |

| ID | Case | Level | P | Expected |
|----|------|-------|---|----------|
| AC7-01 | F1 rejected with a problem text naming size or clipping; the **negative fixture is part of the developer's spec** (AC-7 says add one): QA verifies it exists, runs it, and verifies it **fails if the fix is reverted** (S: restore `isVisible()` only: the fixture goes red) | E3 + S | 1 | rejected; red on revert |
| AC7-02 | F2..F9 rejected | E3 | 1 | rejected |
| AC7-03 | F10..F12 accepted (no false rejection) in all three engines | E3 | 1 | accepted |
| AC7-04 | **Boundaries of the 1 px rule:** 1 x 1 reject, 1 x 20 reject, 20 x 1 reject, 2 x 2 unclipped (accept per the AC text: "1 px or less"; recorded as an observation, an unclipped 2 x 2 px text is still unreadable), 0 x 0 reject | BVA | E3 | 2 | as stated |
| AC7-05 | **Real page mutation (test the test):** on `/register` and `/login`, add the app's own `sr-only` class to the real line (F-9) and run the real helper: it reports; remove it: it passes. Same with an `injectCss` rule `p { clip-path: inset(50%) }` scoped to the line | mutation by injection | E3 | 1 | reported, then clean |
| AC7-06 | Gaps G1..G5 are **run and recorded, not asserted as pass or fail**; each row of the report states "caught" or "not caught" per engine. A not-caught row is an observation for reviewer-quality (hardening: require the box inside the viewport, opacity 1, colour not transparent) and is not a defect against AC-7, whose text names only the 1 px and clipping cases | exploratory | E3 | 3 | table |
| AC7-07 | **Ordering evidence:** `git log --reverse` on the story branch shows the commit that fixes `forms.ts` and adds the sr-only fixture **before** the commit that empties either set in `e2e/routes.ts` | review | A | 1 | earlier commit |
| AC7-08 | Fixed in the helper only: no production file changed by the QLT-18 commit | diff | 3 | tests only |
| AC7-09 | QLT-19: count `input[type=hidden]` inside `form` on `/register` and `/login` (and on any server-action form present by then). If a hidden input precedes the first visible field the helper's first-field query mis-orders and the fix is required; otherwise the Dev Record notes "deferred, no server-action form". Fixture `<form><input type=hidden><p>line</p><label>x<input></label></form>` shows the helper's verdict either way | EP | E3 | 2 | fix present or reasoned deferral |
| AC7-10 | The helper still reports a line with a `role="alert"` ancestor, outside the form, after the first field, a missing line and a duplicate (the developer's existing negatives still pass unchanged) | regression | E3 | 1 | unchanged |

## 5. Combined and overlap checks

The rule is the same as in the NUT-115 document, section 5: this story's tests assert `aria-required`, the line's presence, place and liveness, and never a font size or a box height; NUT-115's assert sizes and heights and never `aria-required` or the line, except the one combined spec `e2e/nut-115-107-qa-combined.spec.ts`. CMB-01 to CMB-05 (both stories in place, then NUT-97 in place) are defined there and run after whichever story merges last. A scan fails the build of the QA suite if a file of this story contains `font-size`, `fontSize` or a px value assertion, or if a NUT-115 file contains `aria-required` or the line text.

NUT-97 specifics for this story: with the locked log-in state the order is Alert, line, first field (AC3-05), the disabled password input keeps `aria-required="true"` (AC1-06), and the sign-up refusal and the under-18 Alert are the only summaries on the register form. `en.json` and `login-form.tsx` are textual conflict zones with PR #100.

## 6. Exploratory charters (30 minutes each, at execution)

| ID | Mission | Areas |
|----|---------|-------|
| EXP-1 | Reading order and what a screen reader is told | Chromium AX tree dump for both forms in four states; compare with the visual order; no live announcement of the line; record |
| EXP-2 | State mashing | back and forward (bfcache), reload with the summary shown, double submit, client navigation between the two forms, paste, autofill, reveal and hide, resize while errors show |
| EXP-3 | No-JavaScript and slow hydration | `javaScriptEnabled: false`: line and attributes present in server markup (AC1-09); form posts nothing to the address (existing NUT-17 case) |
| EXP-4 | Zoom, spacing, forced colours | 200 % and 400 % proxies, text spacing, high contrast: the line stays readable and not clipped |
| EXP-5 | Hiding tricks (AC7-06) | extend the gap list with whatever the code makes possible |

A human screen-reader pass (NVDA, VoiceOver) is **not** something QA can run on this machine; it is listed as an optional item for the delivery lead and never claimed.

## 7. Data

Synthetic only: `qa107_<random>` User IDs, `*@qa107.example.test`, generated throwaway passwords never logged or taken from `PREVIEW_DEMO_PASSWORD`. Error states are client-side wherever possible (section 1). Fixtures are inline HTML strings in the spec.

## 8. Execution plan (not run now)

1. Baseline on the merge-base: record the tab sequences, the six messages, the current R-1 spec result (expected failures) and the R-1 test names.
2. Story head: `npm run build` under the shared lock; `npx vitest run tests/acceptance/nut-107 tests/e2e-harness`; `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-107-qa-*.spec.ts e2e/required-fields.spec.ts --retries=0` (and `--workers=2` on a loaded machine; record both runs); the JSON reporter run of AC6-04.
3. Full regression: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e` Chromium, then all browsers.
4. S-level mutations: M1 remove `aria-required` from `PasswordField` (AC1-03, AC1-05); M2 add `"/login"` back to a gap set (AC6-03); M3 delete only the set contents but leave `test.fail(false, ...)` (AC6-02); M4 move the line below the first field (AC3-01, and the registry check); M5 spread `aria-required` onto the show/hide button (AC2); M6 put the line inside the summary (AC3-03, AC3-05); M7 render `aria-required="false"` for optional (AC1-02); M8 revert the QLT-18 fix (AC7-01); M9 native `required` on inputs (AC1-04, AC1-07).
5. Severity guide: AC-1, AC-3, AC-6 or AC-7 failing in any engine Sev-2 (the first and the last two also keep G8 closed); an `aria-allowed-attr` axe hit (R-2) Sev-2 against AC-5 but routed to ux-expert first; a surviving marker or non-empty set Sev-2 (G8); a gap G1..G5 not caught Sev-4 observation; stale comments Sev-4.

## 9. Open questions and issues for other roles

| ID | To | Question or issue | QA treatment |
|----|----|-------------------|--------------|
| OQ-1 | product-owner | AC-4 says "no new code" yet "the rule recorded for Sprint 2 stories". Where is "recorded" verifiable (a Jira field, the story descriptions, ux-spec 4.5 only)? | AC4-01 is record-only; no PASS or FAIL beyond what is found |
| OQ-2 | ux-expert, developer | R-2: if axe flags `aria-required` on `type=date` or `type=password` (no implicit role), 4.5 R-1 and AC-5 conflict. Decide before the code, not after the review | AC5-04 reads it by name; escalate on first hit |
| OQ-3 | reviewer-quality | The helper's "all-required line" check returns no problem when a row is not `allFieldsRequired`, so the "no line and no asterisk when mixed" half of R-1 is not enforced (R-10) | AC4-03 shows it with fixtures; suggestion only |
| OQ-4 | reviewer-quality | AC-7 names the 1 px and clipping cases only; off-screen, transparent and `aria-hidden` lines still pass (G1..G5) | Run and recorded (AC7-06), not asserted |
| OQ-5 | scrum-master | NUT-109 and NUT-110 show status Done in Jira although they are duplicates closed without work (G-6). A reader of the board may think T2 and T3 are finished | Noted; no QA action |

## 10. Traceability

| AC | Cases |
|----|-------|
| AC-1 | AC1-01..09, M1, M7, M9 |
| AC-2 | AC2-01..03, M5 |
| AC-3 | AC3-01..09, AC4-03, M4, M6 |
| AC-4 | AC4-01..04 |
| AC-5 | AC5-01..06 |
| AC-6 (C60) | AC6-01..09, M2, M3 |
| AC-7 (QLT-18) | AC7-01..10, M8 |
| Combined with NUT-115 and NUT-97 | CMB-01..05 (NUT-115 document, section 5) |
