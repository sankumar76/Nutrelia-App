# Test Cases: NUT-16 / STORY-01.06 Four-width checks and accessibility baseline (DS-01 part 3)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-11, design only: no code, no suite or build was run; every case is a plan) |
| Story | NUT-16, ACs AC-1..AC-7 (Jira is the source of the ACs), Sprint 1, 3 points, order 9 of 9; blocked by NUT-15 (In Review), NUT-18 (Ready For Dev), NUT-19 (Ready For Dev), which in turn need NUT-17; blocks nothing in S1 (every later UI story adds its routes here). Developer branch: `feat/NUT-16-viewport-a11y-baseline` (story: `feat/<JIRA-KEY>-viewport-a11y-baseline`). This branch (`qa/NUT-16-test-design`) holds documents only |
| Based on | Jira NUT-16 description, Dev Context and PO comment 13869 (cut order: AC-4 and AC-5 may move to S2, AC-1, AC-2, AC-7 stay); Jira NUT-17, NUT-18, NUT-19 (the screens and states this baseline must cover); UX spec 0.8 §4.1 (test widths), §4.3, §6 SCR-02, SCR-04, SCR-24, SCR-27, §7 tokens, §8 (WCAG 2.2 AA table); architecture v1.0.6 §7 NFR-05 and NFR-06, §13 (test strategy, viewport matrix, SEC-09); `docs/07-qa/test-plan.md`; `docs/07-qa/NUT-15-test-cases.md` (referred to as N15:ID, see section 1) and `docs/07-qa/NUT-14-test-cases.md` (contrast and focus-ring techniques) |
| Next step | Execution phase (after the developer's G5 and after NUT-19 merges): verify the harness, automate QA's extension, run the full regression on all three browsers (D-022), write `docs/07-qa/NUT-16-test-report.md`, raise defects |

Note: this story builds the **test harness** (route registry, helpers, four specs, a fixture page, README, CI wiring). QA therefore does two jobs: (1) **test the tests**: prove the harness can fail, cannot pass vacuously and runs in CI; (2) **apply it**: run an independent scan of every Sprint 1 screen and state. Names of files come from the Jira Dev Context; selectors and the exact registry shape are confirmed at execution (AS-QA-01).

## 1. Approach

- **What NUT-15 already covers (not repeated).** `docs/07-qa/NUT-15-test-cases.md` plans the shell pages (Diary, not-found, error): widths 320 to 2560 and the fluid sweep (N15:AC10-01 to AC10-08), keyboard and skip link (N15:AC7-01 to AC7-11), axe on shell pages (N15:AC7-12), contrast and reduced motion of the shell (N15:AC7-11, AC2-08). NUT-16 reuses those cases for the shell and adds: the **registry-driven runs for every screen**, the **new screens** (Register, Log in, More, the signed-in Diary) with their **states**, the **harness proofs** (AC-3, AC-6, AC-7 and its vacuity guards), and the **WCAG 2.2 AA map** (section 9).
- **Independent oracle.** The developer's helpers are reviewed, not trusted. QA keeps its own measurement code in `tests/acceptance/nut-16/oracle.ts` and `e2e/support/nut-16-qa.ts` that imports nothing from `e2e/helpers/*`: its own overflow measure, its own `AxeBuilder` call, its own focus-order walker, its own animation reader. Where the developer's helper and QA's oracle disagree, QA finds out why before any verdict.
- **"Test the tests" (the mutation set).** In a scratch clone of the story head (S level, never committed on the developer's branch) QA injects one defect at a time and expects exactly the named spec to turn red: **M1** a 2000 px wide element in the Register page; **M2** remove the `aria-label` of the show/hide password button; **M3** a text colour that fails contrast in dark only (the Register error summary, the edge case named in the Testing Notes); **M4** remove the skip link; **M5** add `tabindex="3"` to one input; **M6** a 300 ms `transition` on the Button that ignores `prefers-reduced-motion`; **M7** a typo in a registry path. A harness that stays green under a mutation is a defect of type test (Sev-2 when the mutation is a serious axe violation or a horizontal overflow).
- **Levels:** A = Vitest acceptance (`tests/acceptance/nut-16/`: registry data, helper sources, parsed workflow, README); E = Playwright on `next build && next start` (`APP_ENV=ci`) with the ephemeral Postgres; V = variant server (second `next start` with another environment, as `env-fail-fast.spec.ts` does); S = scratch clone (mutations, the clean-checkout README run); AX = axe; M = QA review with screenshots; H = a check only Santhosh can do; CI = a throwaway branch and PR (test plan §2, "CI probes").
- **Browsers (D-022, D-023).** Every E case runs on Chromium, Firefox and WebKit before ACCEPT (`E2E_ALL_BROWSERS=true npm run test:e2e`, no other load). The CI default for pull requests is Chromium only; `master` pushes run all three. No `skip`, `fixme` or `test.fail`; the only allowed marker is the existing DEF-005 one. A flake is a failure twice in a row or at 10 % per attempt; QA also runs every new spec with `--repeat-each=10` once (zero failures). Engine risks: native date input segments differ (Chromium, Firefox, WebKit); WebKit's Tab behaviour on links and buttons (macOS Safari skips them by default; Playwright's WebKit build is checked at execution and the rule noted); `color-contrast` returns "incomplete" over glass (`backdrop-filter`) in every engine; `prefers-color-scheme` emulation is per context.
- **Data (D-005, SEC-09).** Synthetic users registered through the app's own register form (with an adult date of birth from NUT-19, computed, never a real date) using `qa16_<worker>_<random>` User IDs and `@qa16.example.test` emails; a generated throwaway password, never logged, never `PREVIEW_DEMO_PASSWORD`; the auth setup project runs with trace, video and screenshots off. The e2e job and `nfr.yml` stay secret-free.
- **Priority (impact x likelihood).** P1 = a harness that can pass vacuously (a route that is a 404 or a redirect to Log in is scanned and passes), AC-1 overflow on the new screens, AC-2 serious or critical axe on Register and Log in in both themes, AC-3 the scan can fail, AC-7 the CI job really fails. P2 = AC-4, AC-5 (these two may be cut to S2 by the product-owner: they sit in their own spec files so a cut removes two files and the QA cases AC4-xx and AC5-xx become "Deferred by decision", never "Fail"), AC-6. P3 = forced colours, print, bfcache.

## 2. Screen and state inventory (what "every screen" means at the end of Sprint 1)

| Screen | Path | Needs session | Added by | States QA covers beyond the default (section 8) |
|--------|------|---------------|----------|-----------------------------------------------|
| Diary (shell) | `/diary/<valid date>` | yes | NUT-15, NUT-17 | rail expanded at 768 to 1023, collapsed and expanded menu at 1024+, user card with the real user |
| Not found inside the shell | `/diary/not-a-date` | yes | NUT-15 | none |
| Not found without the shell | `/qa-missing` | no (also yes) | NUT-15 | none |
| Register | `/register` | no | NUT-17, NUT-19 | field errors, error summary, weak to strong meter, show password, loading, under-18 block, invalid date |
| Log in | `/login` | no | NUT-18 | empty fields, wrong credentials, loading, `?next=` present |
| More (phone) | `/more` | yes | NUT-18 (AC-7) | at 360 and at 768+ (the tab exists below 768 only; the route also exists above) |
| `/` and `/diary` | redirects | n/a | NUT-15 | recorded, not scanned (excluded with a reason) |
| Error page | not reachable | n/a | NUT-15 | the `/dev/fail` trigger arrives with STORY-01.08 (S2); scanned then (N15 AC-6) |
| Dev gallery | `/dev/components` | no | NUT-14 | covered by NUT-14 specs; the registry marks it `dev`, optional |
| Check email, Forgot password, onboarding, Add food | | | S2 and later | each later story adds its routes (AC-6) |

`/more` is **not** in AC-1's route list or in the story's UX References (OQ-1): QA plans it as a registry entry; the route-coverage check (AC6-04) fails if it is missing.

## 3. AC-1 Viewport matrix: no sideways scroll (NFR-06, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | **Every registry route at 360, 767, 768, 1023, 1024, 1440:** `document.documentElement.scrollWidth <= document.documentElement.clientWidth` (measured on `html`, not `body`, so classic scrollbars do not distort it); page loaded, fonts ready (`document.fonts.ready`) and hydrated (`waitForAppReady` from `e2e/support/app-ready.ts`) before measuring; measured twice 100 ms apart with equal results; no console error or page error during the load | E | Metrics per route and width |
| AC1-02 | **The harness measures what it says:** a route is judged only after **the response was OK** (status below 400) and the **final URL equals the registry path** (an entry may declare an expected status such as 404 for the not-found routes, and a redirect target if it redirects). A registry entry with a typo (M7), a route that answers 500, or an `auth: true` route that redirects to `/login` because the shared session died, must **fail** with a clear message and never be scanned as if it were the page. This is the vacuity guard for the whole story (OQ-4) | E + S | Failure text under M7 and under a dead session |
| AC1-03 | **The measure can fail (sensitivity):** with a 2000 px wide block appended to the page (inserted by the spec itself, M1), the same function reports an overflow at every width; with `overflow-x: hidden` on `html` or `body` the page is still reported (the helper also checks that `html` and `body` do not hide overflow with `overflow-x: hidden` or `clip`, which would turn the symptom off) | E | Report text |
| AC1-04 | **Clipped content, not only scroll:** no element that is not inside its own scroll container has its right edge past the viewport (finds content cut off by a hidden overflow); applies to every registry route and width. Wide tables later scroll inside their own box (UX §7 table rule) | E | Offender list empty |
| AC1-05 | **Widths 320, 1920 and 200 % zoom (QA extension, not in the AC):** every registry route at 320 (WCAG 1.4.10 reflow), at 640 px with device scale 2 (200 %), at 1920; no sideways scroll, nothing clipped, all functions reachable | E | Metrics |
| AC1-06 | **Fluid sweep on the new screens (QA extension):** Register and Log in from 320 to 1600 in steps of 16 and 766 to 769, 1022 to 1025 with `setViewportSize` (no reload): no overlap, no clipped text, no sideways scroll; the form column is at most 400 px and **centred from 768** (left and right margins equal within 1 px), full width minus 32 px padding below 768 (UX SCR-02) | E | Zero violations |
| AC1-07 | **Long content (QA extension):** a 20-character User ID, a 254-character email, a 128-character password typed into Register, and the longest error texts (block message, "That password is too common...", the generic failure) at 320 and 360: the page does not scroll sideways, text wraps, the strength text does not clip | E | Metrics |
| AC1-08 | **Both themes and the banner:** the matrix also runs in dark (`colorScheme`) for the new screens and once on the `APP_ENV=preview` variant server with the test-version banner (N15:AC8-01), so a banner line cannot create overflow at 360 | E + V | Metrics |
| AC1-09 | **Target sizes on the new forms (UX §8):** every input, button and link target is at least 44 px high below 768 and at least 40 px from 768, never below 24 px (WCAG 2.5.8; axe `target-size`); the show/hide password button and the submit button included | E | Rectangles |
| AC1-10 | **Registry reaches every screen of section 2** (the table's rows marked "yes" or "no" in the Needs session column are present, in the right context: guest routes in a clean context with no cookies, session routes with the stored state) | A + E | Route list |

## 4. AC-2 Axe at 360 and 1440 in light and dark (NFR-05, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | **Every registry route x {360, 1440} x {light, dark}:** `@axe-core/playwright` reports **0 serious and 0 critical** violations; the full result (including moderate and minor items) is attached to the test output so nothing is hidden; each scan waits for hydration, fonts and `document.getAnimations()` to be empty (no mid-fade colours) | E + AX | Results per route |
| AC2-02 | **The theme really changed:** before each dark scan the helper (and QA's oracle) read `--bg` and `--text` and compare them with UX §7 (light `#f6f8fb` / `#0f172a`, dark `#0b1220` / `#f1f5f9`). A scan labelled "dark" that ran in light is a failure | E | Token values |
| AC2-03 | **Rule set is not narrowed:** the helper runs with the default rules plus the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` and `best-practice` (AS-QA-04, OQ-9); source scan: no `.disableRules(`, no `.exclude(` and no `.include(` narrowing the page (an exception needs a comment naming the rule and the reason); the impact filter treats both `serious` and `critical` as failures | A | Source scan |
| AC2-04 | **Independent re-scan:** QA runs its own `AxeBuilder` call (same tags) over the same routes, widths and themes without the developer's helper and compares the violation ids and counts; a difference is investigated before a verdict | E + AX | Equal sets |
| AC2-05 | **`incomplete` is not a pass:** `color-contrast` returns "incomplete" for text over the glass surface (80 % opaque with a blur, UX §7). For every registry route and theme QA lists the `incomplete` results and computes the rendered contrast of each itself (the NUT-14 method: foreground, composited background layers, worst case over the background blobs; 4.5:1 text, 3:1 large text and non-text); the report shows the count of incomplete nodes per route and the lowest ratio found | E | Ratio table |
| AC2-06 | **States, not only the default (QA extension, section 8):** the same scan in each state of the table in section 8, in both themes at 360 and 1440; the named edge case is the dark Register **error summary** and the **under-18 block message** | E + AX | Results per state |
| AC2-07 | **Non-text contrast (1.4.11):** focus ring (5.5 / 9.2:1), input borders (4.8 / 5.0:1, UX §8), the strength meter's bars and the show/hide icon at least 3:1 against their background in both themes (QA calculator) | E | Ratios |
| AC2-08 | **Tooltips and dynamic UI:** the scan also runs with the rail tooltip open, the rail expanded at 768 and the toast raised on `/dev/components` (N15:AC7-12 lists these for the shell; here they run through the helper once to prove it works on open overlays) | E + AX | Results |

## 5. AC-3 The scan can fail: the deliberately inaccessible fixture (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | **Detection:** on the fixture page (a button with no accessible name, a text with failing contrast) the helper reports **`button-name` (critical) and `color-contrast` (serious)** at 360 and 1440 and in both themes; the evidence test passes **because** the violations are found, and its output names both rules and the offending nodes. QA default for the form of the test: an inverted assertion (expects the helper to throw and checks the message), not `test.fail()`, because the project rule allows no failure marker other than DEF-005 (OQ-2) | E | Test output |
| AC3-02 | **Severity filter works in both directions:** a fixture state that carries only a `moderate` violation (for example a missing `h1` or a duplicate landmark) does **not** fail the helper but is listed in its output; a `serious` one does. Sensitivity of AC2-01: replacing the fixture with a clean page gives a pass | E | Outcome per page |
| AC3-03 | **The fixture exists only in the test run:** with the flag unset the fixture path answers **404**; with `APP_ENV=preview` and with the flag set it is still not served (the flag is honoured only for `APP_ENV=ci` or `local`, QA expects; if the developer allows it on `preview` that is a finding, because a preview is a shared environment); `NEXT_PUBLIC_` is not used; the flag name does not appear in `vercel.json`, `.env.example` production notes or the client bundle (`.next/static` search); the fixture page carries `noindex` and is not linked from any page, sitemap or `robots.txt` | E + V + A | Status per environment, scan |
| AC3-04 | **The fixture never reaches the real scans:** it is not in the registry and no matrix, axe, keyboard or motion spec visits it except the evidence test (otherwise CI is red by design); the test that enumerates routes ignores it explicitly with a reason | A | Registry scan |
| AC3-05 | **Where the flag is set:** QA records whether it is set for the whole CI server (`playwright.config.ts` and the `e2e` job env) or only for a server the spec starts itself; both are acceptable if AC3-03 holds; "used only in this spec" is verified by searching for the flag in every other spec and config (OQ-6) | A | Search result |
| AC3-06 | **Fixture honesty:** the violations come from real markup (an unnamed `<button>`, real low-contrast text), not from a call that fakes a result; the fixture page is under the same CSP and headers as other pages (nonce, no `unsafe-inline`) so the scan runs in the real conditions | E + A | Markup, headers |

## 6. AC-4 Keyboard (P2; may be cut to S2 by decision)

Generic invariants run for **every registry route** (so AC-6 holds); route-specific sequences are QA's own, typed from the UX spec, for Register, Log in, More and the shell.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | **Generic invariants, every route, three engines, 360, 768 and 1440, both themes:** the first Tab stop is "Skip to main content" (N15:AC7-01 includes the shell pages); every visible, enabled interactive element (`a[href]`, `button`, `input`, `select`, `textarea`, `summary`, `[tabindex]` of 0) is reached by Tab (set equality between the DOM query and the walked sequence; the date input counts as one control although it has internal segments); no positive `tabindex` anywhere (M5); no element hidden with `display: none` is reached; Shift+Tab walks the same stops in reverse; Tab does not trap (after the last stop focus leaves the page or wraps to the browser, within N + 2 presses) | E | Sequence per route |
| AC4-02 | **Order is logical:** the DOM order of the stops equals the visual reading order (top to bottom, left to right within a row, 4 px tolerance); QA records any stop that contradicts it (Sev-3 when a form field is out of order, Sev-4 for the shell header against menu, as N15:AC7-07) | E | Order table |
| AC4-03 | **Route-specific sequences (typed expectations):** Register: skip link, (header or logo link if present), User ID, Email, Date of birth, Password, show/hide password, submit, "Log in" link; Log in: skip link, User ID or email, Password, show/hide, submit, the link to Register; More: skip link, shell controls as N15:AC7-07, Log out; the shell on `/diary`: as N15:AC7-07. A difference is recorded and judged against the UX spec (a new control is not a failure by itself, an out-of-order one is) | E | Sequence vs expected |
| AC4-04 | **Focus ring on every stop:** 3 px solid `--brand-ink` outline, 2 px offset, `box-shadow: none` on buttons and links (NUT-14 AC7-01 technique; DEF-004 is the field-label double ring: the input's own ring must be one ring) and a visible ring or border change of at least 3:1 on inputs; the ring is not clipped by an `overflow` ancestor; in both themes and on all three engines (`:focus-visible` after keyboard use, none after a mouse click on a button) | E | Computed values, geometry |
| AC4-05 | **Focus not obscured (WCAG 2.4.11):** at 360 and 400 px height, Tab to the last control of Register and Log in and of the shell: the focused element is fully inside the viewport and not under the bottom bar or banner (`scroll-padding`); the soft keyboard cannot be tested (H-03) | E | Rectangles |
| AC4-06 | **Esc and Enter behave natively:** Enter in a text input submits the form once (the button is disabled while pending, a second Enter does not send a second request); Space and Enter on the show/hide button toggle `aria-pressed` and keep focus on the button; Space and Enter on links and buttons as native; Esc closes an open tooltip and does nothing else on a form (it does not clear a field, reset the form or blur); Esc does not close the rail menu (it pushes, no overlay); Enter on a date input segment does not break the form | E | Event log |
| AC4-07 | **Error flow by keyboard:** submitting Register or Log in empty with Enter moves focus to the first invalid field (UX global rule) and shows the error summary with `role="alert"`; fixing it and Tab continues from there in order; the under-18 block message takes focus (NUT-19 AC-8) and Tab reaches the date field within 3 presses | E | Active element log |
| AC4-08 | **Focus after navigation (UX §8):** register or log in success lands on `/diary` with the page `h1` focused; Log out lands on `/login` with its `h1` focused; the More link and tab behave the same (N15:AC7-06 is the helper; this case checks it on auth transitions, which are server redirects) | E | Active element |
| AC4-09 | **Whole journey with the keyboard only:** register (typing the date in the pinned locale `en-GB`, then `en-US`), land on `/diary`, open More or the user card, log out, log in again; no mouse event is dispatched | E | Journey log |
| AC4-10 | **Screen-reader pass (NFR-05 manual, each sprint):** NVDA with Firefox and VoiceOver with Safari on Log in, Register and Diary (the architecture lists Log in, Add food, Diary; Add food does not exist yet): landmarks, label and hint read with each field, error summary announced, strength text announced politely, "current page" in the menu. Agents cannot run these: a tooling gap, handed to Santhosh as H-03 | H | Note |

## 7. AC-5 Reduced motion (P2; may be cut to S2 by decision)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **Computed styles under `prefers-reduced-motion: reduce`:** with the preference set **in the context before navigation**, on every registry route after load, for the shell and for every form control, button and link: every value of `animation-duration` and `transition-duration` is `0s` (each item of a comma list) or `animation-name` is `none`; also the `::before` and `::after` pseudo-elements; `scroll-behavior` is `auto`. Strict reading of the AC: the common idiom `0.01ms` is **not** accepted silently: if the code uses it QA reports it as an observation and asks the product-owner (OQ-3) | E | Offender list |
| AC5-02 | **Second method, behaviour:** `document.getAnimations()` is empty after load and after hover, focus, a button press, a rail toggle, a tooltip open and a toast; no CSS transition fires on the Button hover or focus | E | Animation count |
| AC5-03 | **Sensitivity:** with the preference off, the same readers find non-zero transition durations on the Button and the menu and at least one running animation after a rail toggle, so the check can see a difference (M6 must turn it red) | E | Values |
| AC5-04 | **Spinner and meter:** the spinner shown in the submit button while the action runs (UX global rule) and the strength meter fill: under the preference the spinner is a static indicator with the text, or the product-owner accepts it as essential motion (OQ-3); the meter does not animate its fill. The pending state is held by delaying the Server Action response with `page.route` | E | Computed styles |
| AC5-05 | **Toast timer and flakiness control:** the specs disable or fast-forward the toast timer (Dev Context), and `reducedMotion: "reduce"` is the default for the matrix and axe specs so measurements are not taken mid-transition | A + E | Config |

## 8. States of the new screens (QA extension used by AC-1, AC-2, AC-4)

The registry covers each route in its default state. The edge cases the story names (Testing Notes) live in states, so QA drives them in its own specs and runs the section 3 and 4 measures in each (360 and 1440, light and dark, three engines):

| State | How it is reached | Checks beyond the default |
|-------|-------------------|---------------------------|
| Register, field errors | blur each field empty or invalid | message text from `en.json`, linked by `aria-describedby`, `aria-invalid` |
| Register, error summary | submit with 2 invalid fields | `role="alert"`, first invalid field focused, dark contrast (named edge case), no overflow at 320 |
| Register, password strength | type passwords of each strength | text "Strength: Weak / Fair / Good / Strong" present, name, value and max exposed, colour not the only cue, non-text contrast 3:1, status text announced politely (4.1.3) |
| Register, show password | press the toggle | `aria-pressed`, the name stays "Show password"/"Hide password" correctly, focus stays on the button |
| Register, loading | delay the action response | spinner in the button, button disabled and still named, no layout shift, no overflow |
| Register, under 18 and invalid date | NUT-19 cases AC2-01, AC4-02 | block message in `role="alert"` with focus; axe both themes (NUT-19 AC8-07 is re-run here) |
| Register, redundant entry (3.3.7) | submit with an error, return | User ID and email kept; password paste and a password manager allowed (3.3.8: `paste` not blocked, `autocomplete` values `username`, `email`, `bday`, `new-password`) |
| Log in, errors | empty submit; wrong credentials | generic message, `role="alert"`, focus to the first invalid field, no overflow |
| Log in, loading | delay the action | as Register |
| Log in with `?next=` | `/login?next=/diary` | the page looks the same; the target is not echoed |
| More | signed in, 360 and 768+ | list contains Log out; Log out button 44 px; the bottom bar shows More as current |
| Shell, signed in | `/diary/<date>` | user card (initials, real name, Log out), rail, rail expanded at 768 to 1023, expanded and collapsed at 1024 (N15 covers geometry) |
| Banner variant | `APP_ENV=preview` server | one banner, no overflow (AC1-08) |

## 9. WCAG 2.2 AA coverage map (what is automated, what is not)

axe finds about a third of WCAG problems. The test plan owns this map; the left column is the success criterion, the right says how it is checked.

| Success criterion | Check | Owner |
|-------------------|-------|-------|
| 1.1.1, 4.1.2 names and roles | axe (`button-name`, `label`, `image-alt`, `aria-*`); QA reads the accessibility tree names of every control (`page.accessibility` snapshot or role queries) | AX + E |
| 1.3.1, 2.4.1, 2.4.6 landmarks, headings, bypass | axe (`region`, `landmark-*`, `heading-order`, `page-has-heading-one`), one `main`, one `h1`, skip link first | AX + E |
| 1.3.5 input purpose | `autocomplete` on User ID (`username`), email (`email`), date of birth (`bday`), passwords (`new-password`, `current-password`) | E |
| 1.4.1 colour not the only cue | strength text, block message text, active menu item (N15:AC1-06) | E + M |
| 1.4.3, 1.4.11 contrast | axe plus QA's own computation (AC2-05, AC2-07) | E |
| 1.4.4, 1.4.10, 1.4.12 resize, reflow, spacing | 200 % and 400 %, 320 px, text-spacing overrides on the new screens (AC1-05) | E |
| 1.4.13 content on hover or focus | rail tooltip: dismissible with Esc, stays while hovered, does not hide content | E |
| 2.1.1, 2.1.2, 2.4.3, 2.4.7 keyboard, no trap, order, visible focus | section 6 | E |
| 2.4.2 page titles | each registry route has a unique, descriptive `<title>` (`Register \| Nutrelia` and the like; Diary and not-found as N15:AC7-10) | E |
| 2.4.11 focus not obscured | AC4-05 | E |
| 2.5.7 dragging | no drag-only control exists (the rail drag is removed, N15:AC7-08) | E |
| 2.5.8 target size | AC1-09 and axe `target-size` | E + AX |
| 3.1.1 language | `lang="en"` | AX |
| 3.2.x predictable | no change of context on focus or input; submit only on submit | E |
| 3.3.1, 3.3.2, 3.3.3 errors and labels | section 8 states | E |
| 3.3.7 redundant entry, 3.3.8 accessible authentication | section 8 (values kept, paste and password managers allowed, no puzzle) | E |
| 4.1.3 status messages | strength text and error summary live regions (`role="status"`, `role="alert"`) read from the DOM; announcement itself needs a screen reader | E + H |
| 2.3.3 / reduced motion (UX §8, NFR-05) | section 7 | E |

## 10. AC-6 Adding a screen needs one change (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | **README:** the section "Adding a screen to the matrix" exists (exact heading), names `e2e/routes.ts`, shows the entry shape with an example (`path`, `name`, `auth`, and an expected status or redirect if the developer adds those), the commands to run locally (`npm run build`, then the Playwright command for the matrix and axe), and how to read a failure | A | Text |
| AC6-02 | **Followed literally on a clean clone (S):** `git clone` plus `npm ci`, add `src/app/(app)/qa-sample/page.tsx` (an accessible page) and **only** one registry entry; `npx playwright test --list` shows the new route in the matrix, axe, keyboard and motion specs; run them: green. Then make the page inaccessible (remove a label): red, naming the route. Nothing else was edited | S | List output, two runs |
| AC6-03 | **Specs iterate the registry:** no spec hard-codes a route list (search for `"/register"`, `"/login"`, `"/diary` as string literals in `viewport-matrix`, `a11y`, `keyboard`, `reduced-motion` specs; only `routes.ts` and tests of a specific route may name them); test titles contain the route's `name` and the width, so a failure points at one entry; duplicate `path` or `name` entries are rejected (a typed check or a spec guard) | A | Scan |
| AC6-04 | **Reverse coverage (QA's addition):** a Vitest case lists every `page.tsx` and `not-found.tsx` under `src/app` (and the `route.ts` files that return HTML) and fails when a user-facing route is neither in the registry nor in an explicit "excluded" list with a reason (API routes, `/dev/*`, redirects `/` and `/diary`, the fixture). This is what catches a screen added later and forgotten. It needs the registry to be a plain data module with no Playwright import so Vitest can read it | A | Route diff |
| AC6-05 | **Dynamic routes:** `/diary/[date]` is represented by concrete paths in the registry (a valid date such as `2026-11-18` and a bad one for not-found) and the README says how to add a dynamic route | A | Registry |
| AC6-06 | **Helpers documented and small (Dev Context):** `helpers/{viewports,axe,auth,theme}.ts` each have a header comment saying what they do and what they refuse to do; no helper imports from `src` | A | Scan |

## 11. AC-7 CI (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | **Wiring (parsed with `yaml`, as NUT-11 does):** `.github/workflows/ci.yml` job `e2e` still exists, runs after `quality`, has no `continue-on-error`, no `if:` that skips it on pull requests, runs `npm run test:e2e` on Chromium for pull requests and on all three engines for `master` pushes (`E2E_ALL_BROWSERS`), sets `APP_ENV=ci` and `EMAIL_TRANSPORT=outbox`, uses the Postgres service container and no repository secret; `playwright.config.ts` has no `testIgnore`, `grep` or `grepInvert` that drops the new specs; the specs have no `test.skip`, `fixme` or `test.fail` and no `browserName` condition that hides an engine | A | Parsed workflow, source scan |
| AC7-02 | **Fails on a violation (CI probe, once per story):** a throwaway branch from the story head with M2 (a missing accessible name on a Register control) and a second with M1 (overflow): each pull request's `e2e` job turns **red**, the log names the rule or the route and width, and the job is green again on the head; both branches and PRs are closed and deleted at once (test plan §2) | CI | Run links |
| AC7-03 | **Failure artifacts are safe:** the report and trace uploaded on failure hold synthetic data only (QA opens one); the generated password and the register payload are not in a committed file; the auth setup runs with trace off (SEC-09) | CI + A | Artifact review |
| AC7-04 | **Runs against a local production build with the ephemeral database, never the hosted preview:** the baseURL is `http://localhost:<port>`; no spec reads a hosted URL or `VERCEL_*` variable | A | Source scan |
| AC7-05 | **Job time (RISK-014):** QA records the duration of the `e2e` job before and after the story and the number of Playwright tests added (expected: about 5 routes x 6 widths for the matrix and 5 x 2 x 2 for axe per browser, plus keyboard and motion). The job has `timeout-minutes: 20`; QA flags an increase of more than 5 minutes to the architect (AS-QA-05, there is no stated budget) | CI | Durations |
| AC7-06 | **Stability in CI:** the e2e job passes three times in a row on the same commit; the matrix and axe specs run with the default workers and `--repeat-each=10` locally without a failure | CI + E | Run counts |
| AC7-07 | **Authenticated state in CI:** the per-worker sign-in works on the CI database, workers do not share a User ID, a logout in one spec does not invalidate another worker's stored session (each worker has its own user and its own state file), and the state files are in a git-ignored folder | E + A | Run log, `.gitignore` |

## 12. Cross-cutting

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | **Full regression, three engines (D-022):** `npm test` (coverage gate), `npx prettier --check .`, `npm run lint` (jsx-a11y as errors), `npx tsc --noEmit`, `npm run build`, `npm run test:e2e`, then `E2E_ALL_BROWSERS=true npm run test:e2e` on an LF checkout, no other load; `--repeat-each=10` on the four new specs once | S + CI | Command output |
| X-02 | **Existing specs untouched in strength:** `e2e/nut-11-a11y-basics.spec.ts`, `nut-14-qa-contrast-a11y.spec.ts` and the NUT-15 and NUT-17 specs still pass; QA reviews the diff of `playwright.config.ts` and `ci.yml` for anything that weakens them (workers, timeouts, retries); retries stay 1 in CI and 0 locally so a flake is not hidden by a retry | A | Diff review |
| X-03 | **No production code path serves test-only content** (section 5 AC3-03) and the fixture adds no dependency; `@axe-core/playwright` stays pinned at 4.14.1 | A | Lockfile diff |
| X-04 | **Public repository:** no real name, email, password or date of birth in any spec, fixture or trace (D-005); the seed-scan test stays green | A | Scan |
| X-05 | **Dependencies on other stories:** the auth helper registers with the NUT-19 adult date of birth; if NUT-19 is not merged the helper cannot register and the story is not testable: QA checks the branch history before executing | A | Branch check |

### Exploratory charters (time-boxed)

| ID | Charter |
|----|---------|
| EXP-1 | 30 min, "Break the harness": try to make each spec pass while the page is wrong (a hidden overflow, a hidden violation, a scan of the wrong page, a stale session, a dark scan in light, a 404 scanned as a route) |
| EXP-2 | 45 min, "Walk the screens": Register, Log in, More and the shell at 320 to 1440 by hand, light and dark, keyboard only, zoom 200 and 400 %, text spacing, Windows high contrast, JavaScript off, a slow network |
| EXP-3 | 20 min, "Is the sentence kind": read each error and block message aloud for tone and clarity |

## 13. Checks only Santhosh can do

| ID | What he does | What he should see | AC |
|----|--------------|--------------------|----|
| H-01 | On the preview, open Register and Log in on the laptop, then narrow the window slowly to phone width | Nothing slides sideways at any width; the form stays in the middle from tablet width up | AC-1 |
| H-02 | Switch the computer to dark mode and look at Register with an error showing | The error text is easy to read in dark | AC-2 |
| H-03 | With VoiceOver (phone or Mac) or NVDA, go through Log in and Register | The screen reader says what each box is, reads the error when it appears, and "Skip to main content" is the first stop | AC-4 |
| H-04 | In the phone settings turn on "Reduce motion" and use the app | Nothing slides or spins | AC-5 |

## 14. Test data and environment

Node 24; Windows 11 Git Bash locally (QA runs on an LF checkout) and `ubuntu-latest` in CI; Chromium, Firefox and WebKit (Edge and iOS Safari are Santhosh's manual check, NFR-07); PostgreSQL 17 (`nutrelia-db` locally, service container in CI); a production build with `APP_ENV=ci`; variant server `APP_ENV=preview` on `E2E_VARIANT_PORT_*`. Tools to check at execution: `@axe-core/playwright` 4.14.1 (installed), `yaml` 2.9.1 (installed), Playwright's accessibility snapshot, `gh` for the CI probe, a screen reader (not available: tooling gap).

## 15. Planned automation map (execution phase)

Vitest `tests/acceptance/nut-16/`:

| File | Cases |
|------|-------|
| `oracle.ts` | QA's own overflow measure, contrast helpers, expected sequences; fixture, not a test |
| `registry.test.ts` | AC1-10 (route list), AC6-01, AC6-03 to AC6-06, AC3-04 (registry scan), AC2-03 (helper source rules) |
| `ci-wiring.test.ts` | AC7-01, AC7-04, AC3-05, AC5-05 (config), X-02 (config diff), X-03 |

Playwright `e2e/nut-16-qa-*.spec.ts` (Chromium in PRs; three engines with `E2E_ALL_BROWSERS=true`):

| File | Cases |
|------|-------|
| `nut-16-qa-matrix.spec.ts` | AC1-01 to AC1-09 (routes from the registry plus the states of section 8), AC2-02 |
| `nut-16-qa-axe.spec.ts` | AC2-01, AC2-04 to AC2-08, AC3-02 (states with axe) |
| `nut-16-qa-harness.spec.ts` | AC1-02, AC1-03, AC3-01, AC3-03, AC3-06 (variant servers: flag set, flag unset, `APP_ENV=preview`) |
| `nut-16-qa-keyboard.spec.ts` | AC4-01 to AC4-09 |
| `nut-16-qa-motion.spec.ts` | AC5-01 to AC5-05 |
| `nut-16-qa-wcag22.spec.ts` | section 9 rows not covered above (titles, autocomplete, 1.4.12, 1.4.13, 3.3.7, 3.3.8) |

Phase 2 only: the mutation set M1 to M7 (S), AC6-02 (clean-clone run), AC7-02 (CI probe), AC7-03, AC7-05, AC7-06, X-01, EXP-1 to EXP-3, H-01 to H-04, AC4-10.

## 16. Evidence expected in the test report

AC matrix (AC ID, case IDs, Pass/Fail, evidence), with AC-4 and AC-5 marked "Deferred by decision" if the product-owner cuts them; the three-engine run table with commands and counts; the width x route matrix result; the axe table per route, state and theme with the count of `incomplete` results and QA's contrast ratios; the independent re-scan comparison (AC2-04); the mutation table M1 to M7 (which spec went red, message shown); the fixture environment table (flag unset, set, preview); the CI probe run links and durations; the README clean-clone result; the WCAG 2.2 map with how each row was checked; defects (Jira Bug plus GitHub issue); the Santhosh checks.

## 17. Open questions and assumptions

### 17.1 Open (non-blocking; QA proceeds with the stated default)

| # | To | Item and QA default |
|---|----|---------------------|
| OQ-1 | scrum-master, product-owner | **`/more` (SCR-27, NUT-18 AC-7) is a Sprint 1 screen but not in AC-1's list or the UX References.** QA default: add it to the registry (AC6-04 fails if it is missing). Please add it to AC-1 or confirm it stays out |
| OQ-2 | product-owner | **AC-3 "the evidence test fails as expected".** QA default: an inverted assertion that passes when the helper throws, because `test.fail()` is a failure marker the project forbids (D-022, D-023). If `test.fail()` is wanted, say so and the marker rule gets one named exception |
| OQ-3 | product-owner, ux-expert | **Reduced motion, literal reading:** "0 or none". The common `0.01ms` idiom and the spinner in the submit button are outside a literal reading. QA default: strict, report either as an observation and ask |
| OQ-4 | developer, product-owner | **Registry shape.** AC-1 names `path`, `name`, `auth`. Without an expected status a typo or a redirect is scanned as a page and passes. QA default: the harness must check status and final URL (an optional `expectedStatus`, default 200, set to 404 for the not-found entries); judged as a defect of type test (Sev-3) if absent |
| OQ-5 | product-owner | **States.** AC-1 and AC-2 speak of routes; the Testing Notes name the Register error summary in dark. QA default: QA drives the states in its own specs (section 8); the developer need not build state hooks into the registry |
| OQ-6 | solution-architect, developer | **Where the fixture flag is set** (global CI server or a server the spec starts). QA accepts either if AC3-03 holds; the allowed `APP_ENV` for the flag is `ci` and `local` |
| OQ-7 | product-owner | **Cut line.** If AC-4 and AC-5 move to S2, QA marks them Deferred and carries the designed cases (section 6, 7) into the S2 plan; AC-1, AC-2, AC-3, AC-6, AC-7 stay |
| OQ-8 | solution-architect | **Job-time budget** for the `e2e` job is not stated (RISK-014). QA default: record and flag more than +5 minutes |
| OQ-9 | product-owner | **Which WCAG version and rule set.** REQUIREMENTS NFR-05 says 2.1 AA, UX A-12 and architecture say 2.2 AA. QA default: 2.2 AA tags plus best-practice, failures counted at `serious` and `critical` only, as the AC says |

### 17.2 Assumptions (labelled, not inventions)

| # | Assumption |
|---|-----------|
| AS-QA-01 | File names and helper names are as in the Jira Dev Context (`e2e/routes.ts`, `e2e/helpers/*`, four specs, `e2e/fixtures/inaccessible-page`); the registry shape beyond `path`, `name`, `auth` is confirmed at execution |
| AS-QA-02 | Dark mode follows `prefers-color-scheme` (UX §7), so the theme helper uses `colorScheme` emulation |
| AS-QA-03 | The Register and Log in forms are as NUT-17, NUT-18 and NUT-19 describe (fields, messages, `autocomplete` values); Log in uses the same form column rule as Register (max 400 px, centred from 768) unless UX says otherwise |
| AS-QA-04 | The axe tags are `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice` on top of the default rule set; `@axe-core/playwright` 4.14.1 supports `wcag22aa` |
| AS-QA-05 | No numeric CI-time budget exists; +5 minutes is QA's flag level, not a requirement |
| AS-QA-06 | The existing NUT-14 and NUT-15 QA helpers (`tests/acceptance/nut-14/colour.ts`, `browser.ts`) are re-used for contrast and focus measurements and copied rather than imported when NUT-15's QA files are not merged |
