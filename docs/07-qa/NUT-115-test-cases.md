# Test Cases: NUT-115 / STORY-01.10 Form field text is 16 px below 768 px (Q29 = A)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.2 (2026-12-15, design only; adds AC-11 and AC-12 and the landscape half of AC-8 per PO assumption **A-PO-115** and ux-spec 0.9.8 section 4.6.1; closes OQ-1 and OQ-2; no code written, no build, test or server was run). 0.1 was the AC-1..AC-10 design |
| Story | NUT-115, ACs AC-1..AC-12 (Q29-AC-1..10 word for word from the ux-expert; AC-11 and AC-12 are assumption A-PO-115, pending Santhosh; Jira is the source), Sprint 2, 2 points, Ready for Dev (G4 CONDITIONAL GO, D-039). Executes first in lane B; NUT-115 blocks NUT-107 (one worktree). Branch of this document: `qa/NUT-115-NUT-107-test-design` (documents only) |
| Based on | Jira NUT-115 (description, Dev Context, PO comment 15146 with its binding amendments); ux-spec 0.9.8 sections 4.1, 4.4, 4.5 R-1, **4.6, 4.6.1**, 7 (`--fs-input`), 8; Jira NUT-115 as re-validated by the PO (AC-5 and AC-10 clarifications, **AC-11, AC-12, AC-8 widened to portrait and landscape**, comment 15280); `docs/07-qa/test-plan.md` (sections 10, 12, 13, 15); NUT-114 sharding (PRF-02). Repository facts below were read on `origin/master` 1e312b5 (read-only) |
| Companion | `docs/07-qa/NUT-107-test-cases.md` (same components; section 5 here is the shared overlap rule) |
| Next step | Execution after the developer's G5: capture the baseline on the merge-base, automate exactly these cases, run all three engines and the full regression, write `docs/07-qa/NUT-115-test-report.md`. **AC-8 is recorded "pending human check, owner Santhosh", never PASS** (G-8, D-039 (2), C69) |

## 0. Facts verified on master 1e312b5 that shape this design

| # | Fact (file) | Consequence |
|---|---|---|
| F-1 | `src/app/globals.css:234-236` maps `--text-base` and `--text-sm` to `var(--fs-body)` = **14 px** | The Dev Context hint "in Tailwind the pair `text-base md:text-sm`" yields **14 px at every width in this repo**. A developer who follows it fails AC-1 (see risk R-1, mutation M1) |
| F-2 | `src/components/ui/input.tsx` hard-codes `text-sm`, `min-h-(--tap)`, `py-2`, `file:text-sm`; border 1 px, `aria-invalid:border-2` | Heights: 24 + 16 + 2 = 42 (phone, under the 44 floor), 21 + 16 + 2 = 39 (desktop, under 40). **Invalid state (2 px border): 24 + 16 + 4 = 44 exact fit on phone, 21 + 16 + 4 = 41 on desktop, already 1 px over the 40 floor today** (prediction, confirm in the baseline capture, section 4 AC6-02) |
| F-3 | `--tap` is switched by `@media (min-width: 768px)` in px (`globals.css:204`); Tailwind `md:` is `48rem` (no `--breakpoint-*` override found) | If `--fs-input` is built on Tailwind `md:` and `--tap` on px, the two switch points differ when the browser's default font size is not 16 px (R-6) |
| F-4 | No `placeholder` attribute exists anywhere in `src` (checked: only the `placeholder:` colour class) | AC-3 has **no subject** on `/register` and `/login` as built. QA proves the rule by adding a placeholder in the test (AC3-01) and asserts the placeholder is shown, so the case cannot pass vacuously |
| F-5 | Existing size pins: `e2e/nut-14-qa-tokens-theme.spec.ts:549-575` (AC2-03, runs at 360 and 1280, **counts a filled input** and allows only 12/14/18/24); `tests/acceptance/nut-14/ac2-ac4-source.test.ts:73-86` (AC2-03 theme regex, allows only `var(--fs-(h1\|h2\|body\|small))`); `e2e/nut-15-qa-no-sideways-scroll.spec.ts:~97-125` (AC10-07, `body *` with own text node, four widths); `e2e/nut-14-design-tokens.spec.ts:~250-275` (`main *` text nodes); `e2e/nut-17-register.spec.ts:87-92` "the inputs stay 14 px" (default 1280 viewport) | Section 9 lists what must change on purpose and how QA proves each pin still bites |
| F-6 | Viewport meta is already asserted by `e2e/nut-17-qa-journey.spec.ts:413` and `e2e/nut-18-qa-shell.spec.ts:217`; `src/app/layout.tsx:29` exports `{ width, initialScale: 1, viewportFit: "cover" }` | AC-7 first half is largely covered; QA adds the 200 % half, every page type, and a static scan |
| F-7 | Playwright projects are desktop devices only (`playwright.config.ts`); CI runs **Chromium only on pull requests** and all three engines on a push to master (`ci.yml`, NUT-114) | The three-engine evidence QA needs for the story gate comes from a local run with `E2E_ALL_BROWSERS=true --retries=0` (test-plan section 10) |
| F-8 | `/dev/components` (gallery) has three `Input` samples: default (`Food name`), invalid (`Servings`, `aria-invalid`), disabled (`Source`) | Free source for the error and disabled states and for AC-4 reverse coverage |
| F-9 | No `Textarea`, `Select`, `Command` or `InputGroup` file exists under `src/components/ui/` | AC-4 can only be verified as a pattern (section 4, AC4-xx) until the first real instance |

## 1. Approach

- **Independent oracle.** QA keeps its own constants in `e2e/support/nut-115-qa.ts` and `tests/acceptance/nut-115/oracle.ts`, importing nothing from `src` or from the developer's helpers: `SIZE = { phone: "16px", site: "14px" }`, `HEIGHT = { phone: 44, site: 40 }`, `LINE = { phone: "24px", site: "21px" }`, `BREAKPOINT = 768`, the width tables of section 3 and the allowed-size set `{12, 14, 18, 24}` for everything that is not field text.
- **Baseline first.** Before the story head is measured, the same measure runs on the merge-base (`origin/master` at the time) and writes a golden JSON under `.claude/tmp/`: computed size, weight, line height, colour, box height and width of every control, label, hint, error and button, at 360, 767, 768 and 1280, per engine, per state. "Unchanged" (AC-5, AC-6 and the NFR rows) means equal to that golden file, **and** equal to the AC constant where the AC gives one. If baseline and AC constant disagree, the case is reported as an AC ambiguity to product-owner, not interpreted.
- **Levels.** A = Vitest acceptance (`tests/acceptance/nut-115/`, static facts and scans); U = the developer's component unit tests (reviewed, with mutation); E3 = Playwright on `next build` + `next start`, all three engines; E1 = Playwright once, Chromium only (architecture 9.2 tactic 2: head-only and request-only checks); AX = axe through `e2e/support/axe.ts`; S = scratch clone mutation under the scratchpad, never committed or pushed; M = QA visual review of screenshots; H = a check only a person with the device can do.
- **Rendering vs request.** Font size, height, placeholder and geometry are rendering tests and run on all three engines (tactic 2). The viewport-meta check reads only the document head and runs once on Chromium (`test.skip(({ browserName }) => browserName !== "chromium")` is the documented form).
- **Contexts.** `/register` and `/login` open as the Diary for the default signed-in context: every case uses `storageState: GUEST` (test-plan section 12). `/dev/components` needs no session.
- **Data.** Synthetic only (D-005): typed values `qa115`, `qa115@example.test`, `1990-01-01`, `Qa115-passw0rd`, a 200-character `qa115` repeat; the error state is reached by an **empty submit (client-side, no request)**, so no case sends credentials and nothing counts against the NUT-97 log-in or sign-up throttle. No account is created.
- **No retries, no skips.** Run with `--retries=0`; an engine limit is a documented condition inside the test (as in `keyboard.ts`), never a silent skip. A failure on one engine is a defect, not a flake, until it passes alone on a quiet machine twice and fails twice (test-plan section 13 load note).
- **CI budget.** NUT-114 shards the job and warns above 12 minutes (PRF-02). Sweeps are one test per route and engine (a loop of resizes inside the test), not one test per width; the plan below adds about 40 tests per engine. QA reports the job times after the merge.
- **Priority.** P1 = AC-1, AC-2 (the switch point), AC-6 (clipping and shift), AC-7 (accessibility regression), AC-9 (single source). P2 = AC-3, AC-5, states, zoom proxies, axe. P3 = observations.

## 2. Risk signals (impact x likelihood), each with the case that catches it

| ID | Risk | Rating | Caught by |
|----|------|--------|-----------|
| R-1 | Developer follows the Dev Context `text-base md:text-sm` and ships 14 px everywhere (F-1) | High x High | AC1-01, mutation M1 |
| R-2 | `--text-base` (or `text-sm`) is remapped to the new token so every legend, `Card` and `Alert` that uses it grows | High x Medium | AC5-05, AC9-04, M2 |
| R-3 | Only `Input` is patched; the `PasswordField` input, a future `Select`, `Textarea`, `Command` input or `InputGroup` is forgotten, or a date input renders differently in one engine | High x Medium | AC1-08 (registry-driven), AC4-xx, per-engine runs |
| R-4 | 16 px text in a 44 px box clips descenders or grows the box; the invalid 2 px border adds 1 px; Firefox and WebKit date fields add inner padding | High x Medium | AC6-01..08, M screenshot review |
| R-5 | The switch point is wrong by one (767 vs 768), or a second size change appears at another width (the `max-width: 767px` gap, a stray `lg:`) | High x Medium | AC2-02, AC2-03, M4 |
| R-6 | Tailwind `md` (48 rem) and the `--tap` query (768 px) disagree for a person who raised the browser's default font size | Medium x Low | AC2-06 (static), EXP-1 (Firefox pref), recorded not gating |
| R-7 | `maximum-scale` or `user-scalable=no` is added to "fix" zoom, breaking WCAG 1.4.4 | High x Low | AC7-01, AC7-02, M5 |
| R-8 | The pin tests (F-5) are loosened wholesale instead of allowing the one exception | High x Medium | Section 9 mutation set P-1..P-5 |
| R-9 | iPhone in **landscape** is 667 to 932 CSS px wide; most current models are wider than 767 px there. **Ruled (4.6.1, A-PO-115):** `--fs-input` is also 16 px under `(pointer: coarse) and (max-height: 500px)`. The risk now is that the new condition is wrong: later in the cascade than the `min-width: 768px` block so it loses; copied per component; matching tablets or desktops; or not matching in WebKit or Firefox | High x Medium | AC11-00..09, AC12-01..05, M11..M13 |
| R-13 | **Landscape box height:** at 844 x 390 the width rule gives a 40 px box, but 16 px text has a 24 px line: 24 + padding 16 + border 2 = 42 px under `py-2`, so the box grows to 42 (44 when invalid) unless vertical padding is reduced under the new condition (4.6.1 says the 24 px line "fits in 40 px" only with reduced padding) | Medium x High | AC11-04 (prediction, confirm in the baseline), OQ-8 |
| R-14 | **Emulation limits:** Playwright's Firefox does not support `isMobile`; in Chromium `(pointer: coarse)` is driven by `isMobile`, not by `hasTouch` alone; WebKit behaviour is not established. A case can pass vacuously if the media condition never matched | High x High | AC11-00 precondition guard on every context, per-engine evidence labels |
| R-15 | **Soft keyboard on an Android tablet** shrinks the layout viewport (landscape 1280 x 800 can drop under 500 px high while a field is focused), so text could flip 14 to 16 px while typing; the ruling assumed tablets stay at 768 px high or more | Low x Medium | AC12-05, EXP-6 (observation) |
| R-10 | The size is set per screen (`className="text-sm"` on a field) instead of through the shared component | Medium x Medium | AC9-01..05 |
| R-11 | A placeholder or long value widens the field or wraps, or is cut at 320 px | Medium x Low | AC3-02, AC6-04, AC7-02 |
| R-12 | NUT-97 (PR #100) disables the password input in the locked state; a disabled control may skip a rule (`disabled:` variants, `opacity`) and compute another size | Medium x Medium | CMB-03 |

## 3. Measurement definitions

**Controls.** Located by exact label (`getByLabel(label, { exact: true })`), as `e2e/required-fields.spec.ts` does.

| Route | Control | Type | Notes |
|-------|---------|------|-------|
| `/register` | User ID | text | |
| `/register` | Email | email | |
| `/register` | Date of birth | date | no placeholder concept; value text is the segmented date |
| `/register` | Password | password, and `text` after Show | the show/hide button is measured for height only (it holds no value text) |
| `/login` | User ID or email | text | |
| `/login` | Password | password / text | |
| `/dev/components` | Food name (default), Servings (invalid), Source (disabled) | text | gallery states (F-8) |

**Widths (CSS px, height 900).**

| Group | Widths | Why |
|-------|--------|-----|
| W16 (expect 16 px, box 44) | **360, 390, 767 (mandatory, AC-1)**; 320 (reflow), 375, 393, 414, 430 (current iPhone and Android widths), 640 (a 1280 window at 200 % zoom), 731 (175 % zoom) | |
| W14 (expect 14 px, box 40) | **768, 1280 (mandatory, AC-2)**; 820 (iPad portrait), 853 (150 % zoom), 1024, 1440, 1920 | |
| Sweep | every integer 700 to 800 (one test, resize without reload), and a coarse 320 to 1920 step 40 | "767 to 768 is the only switch point" |

**States.** default (empty), focused (Tab), filled (`qa115`), long value (200 characters), error (empty submit), password revealed, disabled (gallery; locked log-in is CMB-03).

**What "value text" means.** `getComputedStyle(input).fontSize` of the control element itself. Also recorded each time: `fontWeight` (token says 400), `lineHeight` (`24px` phone, `21px` desktop), `fontFamily` (unchanged).

## 4. Cases per acceptance criterion

Each AC is read as Given the control at the stated width and state, When rendered, Then the stated computed value (PO amendment).

### AC-1 (Q29-AC-1): 16 px at 360, 390 and 767 px

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC1-01 | For each control of section 3 on `/register` and `/login`, at every W16 width, default state: computed `font-size` | EP, BVA (767) | E3 | 1 | exactly `16px` for all |
| AC1-02 | Same controls, filled with `qa115` / `qa115@example.test` / `1990-01-01` | EP | E3 | 1 | `16px` |
| AC1-03 | Same controls in state focused, error (empty submit), long value, password revealed (type `text`) | state transition | E3 | 1 | `16px` in each state; revealing the password does not change it |
| AC1-04 | Gallery: default, invalid, **disabled** input at 360 and 767 | EP (states per PO amendment) | E3 | 1 | `16px` each, including disabled |
| AC1-05 | Weight 400, line height `24px`, same font family as at baseline | spec 4.6 row "Height and line height" | E3 | 2 | equal to oracle and baseline |
| AC1-06 | After a fresh load at 360, at 767, and after resizing 1280 to 360 on one page | EP | E3 | 2 | same values (live media query, no stale layout) |
| AC1-07 | The same measure in each of the three engines | cross-engine | E3 | 1 | identical values; any engine difference is a Sev-2 defect (D-022) |
| AC1-08 | **Registry-driven:** for every route in `e2e/routes.ts` (guest and signed-in, as `contextOptionsFor` says), enumerate typed-text controls (`input` except hidden, checkbox, radio, button, submit, image, range, color, file; plus `textarea`, `select`, `[role=combobox]`) inside `main`; at 360 each is `16px`, at 1280 each is `14px` | data-driven | E3 | 1 | later forms are covered by adding a registry row, as in NUT-16. Sensitivity case: a fixture page with a 14 px input at 360 is reported (the check can fail) |

### AC-2 (Q29-AC-2): 14 px at 768 and 1280 px; 767 to 768 is the only width switch point

Read as the amended AC says, in a **normal (mouse, tall) window**: every AC-2 case runs in the default desktop context (fine pointer). The one other exception is AC-11; its contexts are in the AC-11 section.

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC2-01 | Controls of section 3, every W14 width, states as AC1-01..03 and gallery disabled | EP | E3 | 1 | exactly `14px`, line height `21px` |
| AC2-02 | **767 and 768 side by side on one page:** resize 767 to 768 to 767; read size and box height at each; precondition `matchMedia("(min-width: 768px)").matches` equals the expectation (guards against a harness or scrollbar offset) | BVA | E3 | 1 | 767: `16px` / 44; 768: `14px` / 40; both directions |
| AC2-03 | Sweep 700 to 800 and the coarse sweep, size per width | BVA, sweep | E3 | 1 | `16px` for width below 768, `14px` from 768, no other value anywhere (no second switch point at 1024, 1280 or elsewhere) |
| AC2-04 | Zoom proxies: 731, 640, 427, 320 (phone rule) and 853, 1024 (desktop rule) | EP | E3 | 2 | follows the same rule; at 640 and 320 no sideways scroll (AC7-02) |
| AC2-05 | Static: `--fs-input` is declared at `:root` as `16px` and overridden to `14px` in `@media (min-width: 768px)`, **the same px query as `--tap`**; no `max-width: 767px` and no rem or `md:` query for it | decision (F-3, R-5, R-6) | A | 1 | parsed with the repository's `tests/design/css-tokens.ts`; sensitivity: the same parse over a string with `max-width: 767px` or `48rem` is reported |
| AC2-06 | `tests/design/token-oracle.ts` and `tests/acceptance/nut-14/ux-tokens.ts` carry `--fs-input`; changing the value in `globals.css` (S) turns them red | mutation | A, S | 2 | red |

### AC-3 (Q29-AC-3): placeholder follows the same size

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC3-01 | Because no placeholder exists (F-4), the test sets `placeholder` on each text, email and password control (`el.setAttribute`, not CSS injection), asserts `el.matches(":placeholder-shown")` first, then at 360, 767, 768, 1280: **Chromium** `getComputedStyle(el, "::placeholder").fontSize`; **Firefox and WebKit** the input's own `fontSize` | EP, vacuity guard | E3 | 2 | `16px` below 768, `14px` from 768. Date inputs have no placeholder: asserted `n/a`, listed |
| AC3-02 | A 60-character placeholder at 320 and 360: field width unchanged (rect before and after), no wrap, no sideways scroll, `text-overflow` computed value recorded | R-11 | E3 | 2 | width unchanged; ellipsis is an observation against ux-spec 4.6 "Width impact" (OQ-5), not an AC failure |
| AC3-03 | `::placeholder` colour equals baseline (contrast unchanged) | regression | E1 | 3 | equal |
| AC3-04 | Mutation: `placeholder:text-sm` added to `Input` (S) is reported by AC3-01 in Chromium; the Firefox/WebKit half cannot see it, so Chromium is the binding engine for the pseudo-element | mutation | S | 2 | AC3-01 red |

### AC-4 (Q29-AC-4): Select trigger, native select, option list

No `Select` or `Textarea` exists (F-9), so AC-4 is verified as a **pattern** and recorded as "pattern verified, first instance pending", never as a full PASS of an instance.

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC4-01 | The developer's pattern test exists in `src/components/ui/*.test.tsx`, names the token mechanism, and covers `Input` now and the rule a `Select`/`Textarea` must follow. QA reviews it and runs mutation M7 (strip the token from `Input`) | review + mutation | U, S | 1 | test goes red on M7 |
| AC4-02 | **Reverse coverage (dormant until a file exists):** for each of `textarea`, `select`, `native-select`, `command`, `input-group`, `combobox` that exists under `src/components/ui/`: it applies the size by the same mechanism as `Input`, and `/dev/components` has a sample of it (or a named exclusion with a reason) | data-driven, as `registry-coverage.test.ts` | A | 1 | red when a file is added without both; has its own sensitivity case with a fixture file list |
| AC4-03 | When the first instance exists: Select trigger (a button) at W16 and W14 widths: `16px` / `14px`, box 44 / 40, same size as an `Input` in the same row | EP | E3 | 1 | as AC1/AC2 |
| AC4-04 | The opened option list: Radix `SelectItem` / `CommandItem` computed `14px` at 360 and 1280. Native `<select>`: `option` computed size recorded in Chromium and Firefox; the native popup is drawn by the OS (WebKit, iOS) and cannot be measured, so that half is `H` | EP | E3 + H | 2 | Radix list 14 px; native recorded, OQ-4 if it follows the 16 px select |
| AC4-05 | Pin P-3 (section 9) is updated on purpose when the first `select` or `textarea` page appears, because `option` and `textarea` have own text nodes that the "four widths" scan will read at 16 px | forecast | E3 | 2 | scan still fails for any non-field element |

### AC-5 (Q29-AC-5): everything else keeps its size

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC5-00 | **Baseline capture** on the merge-base: labels, hints, errors, strength text, links, buttons, H1, summary Alert at 360, 767, 768, 1280 | oracle | E3 | 1 | golden file; also checks the AC claims (labels 14, helper 12, error 12): a mismatch is an AC ambiguity (PO) |
| AC5-01 | After the change, the same elements equal the golden file and the AC constants: labels `14px`, hints (User ID hint, date hint "You must be 18 or older to join.", password hint) `12px`, field errors `12px`, summary text, button text `14px`, links `14px`, H1 `24px` | EP | E3 | 1 | equal at all four widths |
| AC5-02 | Error text: empty submit, read each `FieldError` and the summary Alert | state | E3 | 1 | `12px` / baseline |
| AC5-03 | The legend size: `FieldLegend` uses `text-base` (F-1); render a fixture legend via the gallery or `setContent` with the app CSS and assert it is still the body size | R-2 | E3 | 2 | `14px` at 360 and 1280 |
| AC5-04 | "All fields are required." line `14px` at 360, 767, 768, 1280 **when present** (it exists only after NUT-107). At NUT-115's own head this case is **pending, not PASS**; it runs in CMB-02 | dependency | E3 | 1 | `14px` |
| AC5-05 | **QA's allowed-size oracle at 360, 767, 768, 1280, on every guest and signed-in registry route:** every element with its own text node is in `{12, 14, 18, 24}`; the only elements allowed to read 16 px are field controls (section 3 selector) and only below 768 px; a field control at 768 or more must read 14 px | R-2, R-8 | E3 | 1 | no offender. Sensitivity (negative, as `nut-16-qa-harness`): inject with `injectCss` (constructable stylesheet, never `<style>`, CSP) `label { font-size: 16px }` at 360, `input { font-size: 16px }` at 1280, `button { font-size: 16px }`; each is reported |
| AC5-06 | Mutation M2 (`--text-base: var(--fs-input)`) and M1 variants are caught by AC5-05 or AC1-01 | mutation | S | 1 | red |

### AC-6 (Q29-AC-6): box height, clipping, no shift on focus

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC6-01 | `getBoundingClientRect().height` of every control, default and filled, at 360, 390, 767 (44) and 768, 1280 (40); the show/hide button too | BVA | E3 | 1 | exactly 44 / 40 (tolerance 0.01); equal to baseline |
| AC6-02 | Heights in focused, error (2 px border), disabled and revealed states vs baseline | state | E3 | 1 | equal to baseline per state. **Prediction:** baseline invalid height at 768 or more is 41 (F-2); if so it is pre-existing, recorded, and raised to product-owner (OQ-7), not a failure of this story |
| AC6-03 | Not clipped, two oracles: (a) `scrollHeight <= clientHeight` on each control; (b) geometry: line height + padding top and bottom + border top and bottom <= box height, line height `24px` phone / `21px` desktop | defence in depth | E3 | 1 | both hold per engine and type (text, email, password, **date** in Firefox and WebKit are the likely failures) |
| AC6-04 | Long value (200 chars) and revealed password: field width unchanged, form width unchanged, no sideways scroll at 320 and 360, text on one line | R-11 | E3 | 2 | rects equal before and after typing |
| AC6-05 | **No layout shift on focus.** Snapshot the rect of every element in the form plus `document.scrollingElement.scrollHeight`; Tab to each field, type 30 characters, blur | oracle on geometry | E3 | 1 | all rects and the page height equal. In Chromium also a `PerformanceObserver` for `layout-shift` that records **every entry, including `hadRecentInput`** (those are excluded from the CLS score by definition, so the usual CLS number would hide a shift caused by a key press); sum is 0 |
| AC6-06 | Shift at the first focus of a **date** input (the segmented control may change its inner height) and at the first reveal of the password | state | E3 | 2 | no change |
| AC6-07 | Touch target: control and show/hide button are at least 44 x 44 below 768 and at least 40 high from 768 (the target-size floor of WCAG 2.5.8 is 24) | unchanged vs baseline | E3 | 2 | equal to baseline |
| AC6-08 | Descender review: value `Qgjpqy 0123 (aA)` in each type at 360 in each engine, element screenshots attached to the report | M | M | 2 | no cut glyphs; any cut is a Sev-2 defect |

### AC-7 (Q29-AC-7): zoom stays possible

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC7-01 | `meta[name=viewport]` on `/register`, `/login`, `/diary/<date>`, `/more` and a 404: exactly one tag; parsed tokens contain `width=device-width` and `initial-scale=1`; **no** `maximum-scale` (any value), **no** `user-scalable` (any value), no `minimum-scale`; case-insensitive | decision on tokens | E1 | 1 | holds on every page type. The existing assertions (F-6) stay |
| AC7-02 | Static: `src/**` contains no `maximumScale`, `userScalable`, `maximum-scale`, `user-scalable` (Next `Viewport` keys and meta text) | scan | A | 1 | none; sensitivity fixture with each spelling is flagged |
| AC7-03 | 200 % (1.4.4) proxy: 640 x 900 on both forms, fields `16px`, heights 44, no sideways scroll, nothing clipped; 400 % (1.4.10) proxy: 320, plus the existing "root font 24 px at 320" case (`nut-16-qa-explore` EXP-2) stays green | EP | E3 | 1 | holds |
| AC7-04 | WebKit with an iPhone profile (`browser.newContext({ ...devices["iPhone 13"] })`, created inside the test): layout width 390, meta honoured, fields `16px`. `visualViewport.scale` after focus is read and recorded but **is not evidence for AC-8** (emulation does not zoom, per AC-8 text) | harness sanity | E1 (WebKit) | 3 | AC-1..3 values only |
| AC7-05 | Pinch zoom is not blocked: Chromium CDP `Emulation.setPageScaleFactor(2)`, focus a field, `visualViewport.scale` is still 2 (the page does not reset it) | informational | E1 | 3 | recorded |

### AC-8 (Q29-AC-8): no focus zoom on a real iPhone (human check)

QA records **"human check pending, owner Santhosh, on the Sprint 2 review package"** until he reports; **never PASS from any Playwright result** (G-8, D-039 (2); C62 closes only when AC-8 passes, C69). Script in section 8. QA's part:

| ID | Case | Level | P | Expected |
|----|------|-------|---|----------|
| AC8-01 | T5 (NUT-148) text is in the review package checklist and contains the steps of section 8, including portrait, landscape, both screens and the device facts to record | review | 1 | complete |
| AC8-02 | Preview prerequisite: the preview deployment serves the story head (commit SHA in the deployment equals the merged SHA; QA reads it from the deployment, not from memory) | review | 1 | same SHA |
| AC8-03 | Result recorded in the Dev Record or the sprint review checklist, with device, iOS version, browser, orientation and the 6 fields | review | 1 | present before C62 is closed |
| AC8-04 | **Landscape is a pass criterion (AC-8 widened, ux-spec 4.6.1).** The landscape step of section 8 on `/register` (4 fields) and `/login` (2 fields): a zoom in landscape is an AC-8 failure, not an open question. The landscape half rests on A-PO-115: if Santhosh declines, AC-8 reverts to portrait only and a landscape zoom is a known limit in the review package. QA records the two halves separately (portrait, landscape) so either outcome is readable | H | 1 | pending human check; each orientation recorded |
| AC8-05 | Optional, only if an iPad is at hand (4.6.1 says iPadOS Safari does not zoom on focus and asks the delivery lead to confirm it on this device check): tap a field in portrait and landscape at 14 px and record. A zoom there would make the ruling's tablet assumption false and is raised to ux-expert, not failed against AC-8 | H | 3 | recorded |

### AC-11 (Q29-AC-11, assumption A-PO-115): 16 px on touch phones in landscape

The rule (4.6.1): `--fs-input` is also 16 px under `@media (pointer: coarse) and (max-height: 500px)`, written once where the token is defined. Decision table (expected text size; box height stays by width):

| Width | Pointer | Height | Size | Example context |
|-------|---------|--------|------|-----------------|
| below 768 | any | any | 16 | 360 x 740, 667 x 375 touch, 767 x 900 mouse |
| 768 or more | coarse | 500 or less | **16** | 844 x 390, 932 x 430, 800 x 500 touch |
| 768 or more | coarse | above 500 | 14 | 1024 x 768 touch, 844 x 501 touch |
| 768 or more | fine | any height | 14 | 1280 x 800, 1280 x 400, 768 x 1024 mouse |

Contexts are created inside the test with `browser.newContext({ viewport, isMobile: true, hasTouch: true })` (touch) or the default context (mouse), with `storageState: GUEST`. In Chromium `isMobile` is what makes `(pointer: coarse)` match (`hasTouch` alone does not), and Playwright's Firefox does not support `isMobile` (R-14).

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC11-00 | **Precondition guard on every touch context, before any size is read:** `matchMedia("(pointer: coarse)").matches` and `matchMedia("(pointer: coarse) and (max-height: 500px)").matches` equal the table's expectation. If an engine cannot produce a coarse pointer (Firefox: `isMobile` unsupported; WebKit: to be established at execution), the 844 and 932 contexts are reported "not emulable in this engine", a documented engine limit as in `keyboard.ts`, never a silent skip and never counted as a pass; that engine's evidence is then AC11-06 (static) plus AC11-02 (the width rule at 667 x 375, which needs no pointer) | vacuity guard | E3 | 1 | guard true, or reported |
| AC11-01 | Touch contexts **844 x 390** and **932 x 430** (the new condition, width 768 or more): every in-scope control of `/register` and `/login` computes exactly `16px` (default, filled, focused, error, password revealed; line height `24px`) | decision table | E3 (Chromium, WebKit if emulable) | 1 | `16px` |
| AC11-02 | Touch context **667 x 375** (the width rule, below 768): `16px`; also one page rotated 667 x 375 to 844 x 390 and back (live media query) | EP | E3 | 1 | `16px` in both |
| AC11-03 | **Boundaries of the height condition** (touch, width 844): heights 499, 500 (16 px) and 501 (14 px); of the width rule at height 390: 767 and 768 (both 16 px); at height 501: 767 (16) and 768 (14). Also every integer height 380 to 520 in one test (resize, no reload) | BVA on two axes | E3 | 1 | 16 for height 500 or less, 14 above, at width 768 or more |
| AC11-04 | Box geometry in the AC-11 contexts: height by width (**40 px** at 844 and 932, since width is 768 or more; 44 px at 667), text not clipped (`scrollHeight <= clientHeight`, and line height + padding + border <= height), no layout shift on focus (AC6-05 method). **Prediction (R-13, OQ-8): 42 px (invalid 44) if vertical padding is not reduced under the condition**; if so Sev-2 against AC-12's "heights stay as AC-6" | oracle | E3 | 1 | 40 / 44 as stated |
| AC11-05 | Placeholder (injected as in AC3-01) follows the size in the landscape contexts; labels, hints, errors and the line keep their AC-5 sizes there (the new condition changes field text only) | regression | E3 | 2 | placeholder 16 px, others per AC-5 |
| AC11-06 | **Static (A), once per run:** parse `globals.css` with `tests/design/css-tokens.ts`: `--fs-input` is declared at `:root` (16px), in `@media (min-width: 768px)` (14px) and in a block whose normalised prelude is `@media (pointer: coarse) and (max-height: 500px)` (16px); **the coarse block comes after the `min-width` block** (cascade order, M11); `--tap` is not changed by the new block; whitespace and the `(max-height:500px)` spelling are normalised before comparing. Sensitivity: strings with the blocks reversed, with `(max-height: 600px)`, or without `pointer: coarse` are each reported | decision | A | 1 | holds |
| AC11-07 | **Written once:** no `pointer: coarse`, `max-height` or `[@media(...)]` variant text in any component under `src/` (the AC9 scan extended); components read only `--fs-input` | scan | A | 1 | none outside `globals.css` |
| AC11-08 | Gallery: the same states (default, invalid, disabled) on `/dev/components` at 844 x 390 touch | EP | E3 | 2 | `16px` |
| AC11-09 | Engines: Chromium is the binding engine for the emulated contexts; WebKit runs the same contexts and its guard result (AC11-00) is recorded; Firefox runs the 667 x 375 width case and the static case only | cross-engine | E3 | 1 | evidence labelled per engine ("emulated", "width rule only", "static only") |

### AC-12 (Q29-AC-12, assumption A-PO-115): tablets and desktops stay at 14 px

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC12-01 | Touch context **1024 x 768** (coarse pointer, height above 500): controls compute exactly `14px`, box 40, line height `21px`; the guard asserts `(pointer: coarse)` is true and `(max-height: 500px)` false | decision table | E3 | 1 | `14px` |
| AC12-02 | Mouse contexts **768 x 1024** and **1280 x 800** (and the AC-2 widths 768 and 1280): exactly `14px`, box 40 | decision table | E3 | 1 | `14px` |
| AC12-03 | **Short mouse window:** 1280 x 400, 1280 x 300 and 900 x 500 with the default fine pointer (a desktop window keeps 14 px at any height); the guard asserts `(pointer: fine)` | negative | E3 | 1 | `14px` |
| AC12-04 | Box heights stay as AC-6 in all AC-12 contexts: 40 px, text not clipped, no shift on focus | oracle | E3 | 1 | as AC-6 |
| AC12-05 | Tablet soft-keyboard forecast (R-15): touch 1280 x 800 context, focus a field, resize to 1280 x 450 and back; read size, height and rect shift. **Observation**, not asserted against the ACs: it shows whether text changes size mid-typing | exploratory | E3 | 3 | recorded (EXP-6) |

Gate treatment: AC-11 and AC-12 are labelled **A-PO-115** in the report. They run and are reported with their own result; if Santhosh declines the assumption they become not applicable and the other AC-2 cases stay (AC12-01..03 would still hold). Whether an unconfirmed assumption holds the story gate is the orchestrator's and master's decision, not QA's.

### AC-9 (Q29-AC-9): one source, `--fs-input` only

| ID | Case | Technique | Level | P | Expected |
|----|------|-----------|-------|---|----------|
| AC9-01 | TypeScript-AST scan of `src/**/*.tsx` (the compiler API is already a dev dependency): for every JSX element named `Input`, `Textarea`, `Select*Trigger`, `NativeSelect`, `CommandInput`, `InputGroup*`, `AuthTextField`, `PasswordField`, or a raw `input`, `textarea`, `select`: no string in its `className` / `cn(...)` argument matches a font-size utility (`text-xs|sm|base|lg|xl|small|body|h1|h2|input`, `text-[..]`, `text-(..)`, with or without `md:` / `max-md:` / `sm:` / `lg:` prefixes), no `style={{ fontSize }}` | scan | A | 1 | none outside the shared component files |
| AC9-02 | Inside the shared field components the control element's own class uses the token mechanism the developer chose (read from `input.tsx`) and no longer `text-sm` / `text-base` for the value text; `file:text-sm` (the file-picker button) is recorded as an observation | scan | A | 1 | holds |
| AC9-03 | No font-size literal (`16px`, `1rem`, `14px`) for fields in `src` except the two `--fs-input` declarations in `globals.css`; `--fs-input` is declared exactly once per scope | scan | A | 1 | holds |
| AC9-04 | `--text-base` and `--text-sm` still resolve to `var(--fs-body)` (global alias drift, R-2) and the `@theme` regex of F-5 still allows only the known aliases, extended by exactly the one new name if one is added | decision | A | 1 | holds |
| AC9-05 | Sensitivity fixtures inside the test: `<Input className="text-sm" />`, `<input className={cn("md:text-base")} />`, `<PasswordField className="text-base">`, `style={{ fontSize: 16 }}` are flagged; `<Input className="w-24" />` is not | self-test | A | 1 | as stated |
| AC9-06 | One unit test per shared field component exists and names the token (`Input` today has **no** test file: `button.test.tsx` is the only one in `src/components/ui`); QA checks the count equals the number of field components on disk | review | U | 2 | one per component |

### AC-10 (Q29-AC-10): NUT-107/108 behaviour unchanged

The AC presupposes NUT-107/108 are in place, but the plan runs NUT-115 first (Jira link: NUT-115 blocks NUT-107). Treated as two halves and raised as OQ-1:

| ID | Case | Level | P | Expected |
|----|------|-------|---|----------|
| AC10-01 | **Half A (testable at NUT-115's own head):** `git diff --name-only <merge-base>...HEAD` contains none of `e2e/routes.ts`, `e2e/required-fields.spec.ts`, `e2e/support/forms.ts`, `tests/e2e-harness/routes.test.ts`, `src/components/auth/auth-text-field.tsx` attributes (diff read: no `aria-required` line added or removed), and `src/messages/en.json` gains no all-required string. Outcome of the R-1 specs on the head equals the base (same set pass, same expected failures: the waiver tripwire has not fired) | scan + run | 1 | identical |
| AC10-02 | **Half B (after NUT-107/108 land, i.e. the combined run, CMB-01/02):** each required input has `aria-required="true"`, the line is present, not in a live region; R-1 tests pass as ordinary tests | E3 | 1 | holds |
| AC10-03 | Each story's tests do not assert the other's values (section 5 rule), checked by a scan | A | 2 | holds |

### Non-functional and accessibility rows from the story ("Also")

| ID | Case | Level | P | Expected |
|----|------|-------|---|----------|
| NF1-01 | axe `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice` on `/register` and `/login`, **light and dark** (`colorScheme` emulation plus `expectSchemeApplied`), at 360 and 1280, states default and error summary | AX, E3 | 1 | 0 serious or critical (the project's `blockingViolations`) |
| NF1-02 | Focus ring on a focused field: outline 3 px solid brand-ink, offset 2 px, not clipped, equal to baseline, at 360 and 1280 | E3 | 1 | equal |
| NF1-03 | Contrast: field text colour and background equal baseline in both themes; ratio >= 4.5 by `tests/design/contrast.ts` approach | E3 | 2 | equal, >= 4.5 |
| NF1-04 | Text spacing (1.4.12): inject line height 1.5, letter spacing 0.12 em, word spacing 0.16 em at 360; 16 px text in 44 px boxes not clipped, no sideways scroll | E3 | 3 | no loss |
| NF1-05 | Reduced motion: no new transition or animation on the field size | E3 | 3 | none |
| NF1-06 | NUT-16 four-width suites rerun unchanged and green: `nut-16-qa-matrix`, `-axe`, `-keyboard`, `-wcag22`, `-motion`, `viewport-matrix`, `a11y`, `keyboard` | E3 | 1 | green, none edited to pass |
| NF1-07 | Forced colours (Windows high contrast) review of field text | M | 3 | readable |

## 5. Overlap with NUT-107/108 and NUT-97 (PR #100): rules and combined checks

**Rule (ux-spec 4.6, last row; both Jira stories).** Each story's tests must not assert the other's values. NUT-115 files assert only size, line height and box geometry; they never mention `aria-required` or the all-required line, except in the single combined spec. NUT-107 files assert only `aria-required` and the line's presence, place and liveness, never a px value. A scan (AC10-03) enforces it. The combined spec is `e2e/nut-115-107-qa-combined.spec.ts`; it is committed only when both stories are on the branch under test.

| ID | Combined check (final Register and Log in check, both stories in place) | Level |
|----|---|---|
| CMB-01 | `aria-required="true"` on exactly the required inputs, and the line present once, **at 360, 768 and 1280**, in all three engines, **with the fields at 16 / 14 px**; the line sits above the first field in a form whose fields are now larger | E3 |
| CMB-02 | The line is `14px` at 360, 767, 768, 1280 (AC5-04) and not field text (it must not become 16 px below 768 because it lives near the fields) | E3 |
| CMB-03 | **With NUT-97 merged:** locked log-in state: the disabled password input computes `16px` below 768 and in the AC-11 touch landscape contexts, and `14px` from 768 in a normal window (R-12), keeps `aria-required="true"`; DOM order is Alert, line, first field; one `role="alert"`; the line is not inside it | E3 |
| CMB-04 | Register refusal (sign-up throttle, NUT-97 AC-15) and the under-18 Alert: order summary, line, fields; line count 1; no size change | E3 |
| CMB-05 | Whole-form geometry at 360 with the line, summary and 16 px fields: no sideways scroll, submit button still reachable, nothing clipped | E3 |
| CMB-06 | Landscape phone (844 x 390, touch) with both stories in place: fields `16px`, the line `14px` (it is not field text), `aria-required` intact, summary, line and fields in order, no sideways scroll, the form reachable by scrolling in the short viewport | E3 |

**NUT-97 file overlap (read from `gh api pulls/100/files`, 80+ files).** Direct text conflicts expected where NUT-115 or NUT-107 touch the same file: `src/components/auth/password-field.tsx` (97 adds `lockedBy` and `disabled`), `src/components/auth/login-form.tsx` (97 adds `id`/`lockedBy` props on the summary and fields; 107 adds the line between the summary and the first field), `src/messages/en.json` (both add strings), `src/components/auth/login-form.test.tsx` and `register-form.test.tsx`, `e2e/nut-18-login*.spec.ts`. NUT-115 itself only touches `input.tsx`, `globals.css`, the gallery, tests and (by inheritance) `PasswordField` and `AuthTextField`, so its textual risk is low; its **semantic** overlap is CMB-03 and the baseline: whichever of #100 and NUT-115 merges second must re-measure. Per the scrum-master, NUT-97 does its UI task last and merges `origin/master` first, so the conflict is expected to land on the NUT-97 side; QA runs CMB-01..05 after whichever story merges last.

## 6. Exploratory charters (time-boxed, 30 minutes each, at execution)

| ID | Mission | Areas | Notes to record |
|----|---------|-------|-----------------|
| EXP-1 | Browser default font size and breakpoint drift (R-6) | Firefox with `firefoxUserPrefs` setting the default size to 20 px (a `test.use({ launchOptions })` describe), then Chromium via a changed default size if available; read size and `--tap` at 768 to 960 | whether text size and box height switch at different widths; recorded, not gating |
| EXP-2 | States mashing | error, revealed password, long values, autofill (Chromium autofill preview), paste, IME, browser back and forward, bfcache, resize while focused | size or height changes, field widening |
| EXP-3 | Landscape phone and tablets | 667 x 375, 844 x 390, 932 x 430, 820 x 1180, 1024 x 768, touch and mouse | which size each shows; the cascade order of the two media blocks; anything the AC-11/12 table does not cover |
| EXP-6 | Soft keyboard shrinking the viewport (R-15) | touch tablet context 1280 x 800: focus a field, `setViewportSize` to 1280 x 450 and back; a phone portrait 390 x 844 to 390 x 400 | text flipping size mid-typing, clipping, shift, focus loss; an observation for ux-expert (OQ-9) |
| EXP-4 | The date field per engine | Chromium, Firefox, WebKit; keyboard entry of a year; picker; clipped segments at 16 px in 44 px | clipping, height, focus ring (NUT-113) |
| EXP-5 | Text-only zoom and OS text scaling | browser minimum font size, 200 % text zoom | clipping of 24 px line inside 44 px box |

## 7. Data

Synthetic only (D-005): values of section 1. No credentials are sent; the `PREVIEW_DEMO_PASSWORD` variable is never read. Baseline golden files and screenshots live in `.claude/tmp/` (housekeeper cleans) and are attached to the report by copy, not committed.

## 8. AC-8 device script (for T5 / the review package; QA reviews the text)

Device and build facts to record first: iPhone model, iOS version, browser (Safari, and Chrome for iOS as a second pass because it is also WebKit), orientation, Page Zoom setting in the "aA" menu (must be 100 %), the preview URL and the deployment's commit SHA, light or dark.

1. Open the Sprint 2 preview in a **new tab**, portrait, on `/register`. Page at its normal size.
2. Tap **User ID**. You should see the keyboard and the page staying the same size. It must not jump larger or sideways.
3. Tap Email, **Date of birth**, **Password**, one at a time. Same expectation. For Date of birth the date wheel or picker opens; the page behind must not zoom.
4. Tap the **Show** button, then the password again. No zoom.
5. Repeat steps 2 and 4 on `/login` (User ID or email, Password).
6. After each tap, if the page did zoom, note which field, and whether you had to pinch to get back (that is a failure of AC-8).
7. **Baseline (optional, strengthens the result):** if an earlier preview (Sprint 1 build) is still available, tap one field there first; Q29 came from the zoom seen at the Sprint 1 review, so it should zoom there and not here. Without it the result still counts.
8. **Landscape (AC8-04), a pass criterion:** rotate the phone, reload so the page is laid out in landscape, and repeat steps 2 to 4 on both screens (Register: User ID, Email, Date of birth, Password; Log in: both fields). **A zoom in landscape is an AC-8 failure.** Record portrait and landscape as two separate results. (The landscape half depends on assumption A-PO-115; if Santhosh declines it, AC-8 is portrait only and a landscape zoom is accepted as a known limit.)
8a. Optional, with an iPad: step 2 in portrait and landscape; record it (AC8-05).
9. Optional precise check for someone with a Mac: Safari Web Inspector on the phone, `window.visualViewport.scale` stays `1` after each focus.

Recording template: `AC-8 | date | tester | device | iOS | browser | portrait: register 4/4 no zoom, login 2/2 no zoom | landscape: register 4/4, login 2/2 | iPad (optional): ... | PASS / FAIL`.

## 9. Pins that must change on purpose, and how QA proves each still bites

Found by grep at 1e312b5. Rule from the story and D-038: change **to allow the one exception, keep failing for everything else, never delete or loosen**.

| Pin | Today | Expected change | QA proof (scratch clone S) |
|-----|-------|-----------------|----------------------------|
| P-1 `e2e/nut-14-qa-tokens-theme.spec.ts` AC2-03 (360 and 1280; fields with a value count) | any size outside 12/14/18/24 fails | an `input` with a value may be 16 px at 360, must be 14 px at 1280; no other element changes | `label {font-size:16px}`, `h2 {font-size:16px}` at 360, and an input at 14 px at 360 and 16 px at 1280 are each still reported |
| P-2 `tests/acceptance/nut-14/ac2-ac4-source.test.ts` AC2-03 `@theme` regex | allows `var(--fs-(h1\|h2\|body\|small))` only | add exactly `input` if a `--text-input` alias is made; nothing wider | a `--text-foo: 16px` and `--text-bar: var(--fs-anything)` are still rejected |
| P-3 `e2e/nut-15-qa-no-sideways-scroll.spec.ts` AC10-07 (four widths, `body *` own text) | inputs have no text node, so not read today | unchanged now; changed when the first `select` or `textarea` (own text nodes) reaches a screen (AC4-05) | an `option` at 16 px on a non-field element still fails |
| P-4 `e2e/nut-14-design-tokens.spec.ts` AC-2 "type scale" (`main *`, own text nodes) | gallery at the default desktop viewport (the test sets none) | unaffected (inputs have no text node and the width is 1280); confirm at execution | n/a |
| P-5 `tests/design/token-oracle.ts`, `tests/acceptance/nut-14/ux-tokens.ts`, `ac1-tokens.test.ts` AC1-10 | no `--fs-input` | add `--fs-input` (16 px base, 14 px at 768) | change the CSS value, the test goes red (AC2-06) |
| `e2e/nut-17-register.spec.ts:87-92` "the inputs stay 14 px" | passes at the default 1280 viewport | title or width made explicit (it is a desktop assertion); not weakened | n/a |

## 10. Mutation set (scratch clone, never committed)

M1 `text-base md:text-sm` on Input (R-1) must fail AC1-01. M2 `--text-base: var(--fs-input)` must fail AC5-05. M3 `--fs-input: 16px` at every width must fail AC2-01. M4 switch at 767 (`max-width: 767px`) and at 769 must fail AC2-02/03. M5 `maximumScale: 1` in the viewport export must fail AC7-01/02. M6 `py-3` on Input must fail AC6-03/01. M7 token removed from `Input` must fail AC1, AC4-01, AC9. M8 `className="text-sm"` on a field in a page must fail AC9-01. M9 `placeholder:text-sm` must fail AC3-01 (Chromium). M10 line height changed to 1.25 must fail AC1-05/AC6-03. M11 the `(pointer: coarse) and (max-height: 500px)` block placed **before** the `min-width: 768px` block (same specificity, later wins) must fail AC11-01 at 844 x 390 and AC11-06. M12 the condition written as `(max-height: 500px)` without `pointer: coarse` must fail AC12-03 (a mouse window of 1280 x 400 turns 16 px). M13 the condition copied into `Input` as a per-component class instead of the one token declaration must fail AC11-07 and AC9.

## 11. Execution plan (to be run at the execution phase; nothing was run for this design)

1. Baseline: check out the merge-base, `npm ci`, `npm run build`, run the measure spec with `--grep @baseline`, store goldens.
2. Story head: `npm run build` (hold the shared build lock), `npx vitest run tests/acceptance/nut-115`, then `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-115-*.spec.ts --retries=0` (use `--workers=2` on a loaded machine and record both runs).
3. Full regression: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e` (Chromium) and the all-browser run. Review the six pins of section 9 in the diff.
4. S-level mutations M1..M13 in a scratch clone. M-level screenshots. Exploratory charters. Report and defects (Jira Bug linked to NUT-115 plus a GitHub issue, DEF numbers checked on every branch first, test-plan section 11).
5. Severity guide: AC-1/2/6/7 failing in any engine Sev-2; AC-9 scan finding Sev-3 (also a review finding); engine difference Sev-2; text clipping Sev-2; AC-5 drift of a non-field element Sev-2; ellipsis (OQ-5) and invalid height (OQ-7) Sev-4 observations.

## 12. Open questions and issues for other roles

| ID | To | Question or issue | QA treatment meanwhile |
|----|----|-------------------|------------------------|
| OQ-1 | product-owner | **CLOSED: the PO confirmed the two-half reading of AC-10 and AC-5 (Jira, 2026-12-15).** Original question: AC-10 reads "NUT-107/108 behaviour is unchanged", but NUT-115 lands first (Jira: NUT-115 blocks NUT-107). At NUT-115's head there is no `aria-required` or line to keep. Confirm the two-half reading (AC10-01 now, AC10-02 in the combined run) | Half A recorded PASS or FAIL on its own, half B "pending combined run" |
| OQ-2 | ux-expert, product-owner | **CLOSED by ux-spec 0.9.8 4.6.1 and Jira AC-11, AC-12 and AC-8 (landscape).** Remaining condition: the ruling is assumption A-PO-115 until Santhosh confirms | AC-11 and AC-12 cases run and are labelled "A-PO-115" in the report; if declined they are removed as not applicable and AC-8 is portrait only |
| OQ-3 | product-owner, developer | AC-3 has no real subject on the in-scope screens (F-4). Suggest a placeholder sample in the gallery so the rule has a standing instance | QA injects a placeholder (AC3-01) |
| OQ-4 | ux-expert | AC-4: should a native `<select>` option follow the select's 16 px or stay 14 px? The OS popup ignores both | Recorded per engine |
| OQ-5 | ux-expert, developer | ux-spec 4.6 "Width impact" says long values and placeholders end with an ellipsis. `Input` sets no `text-overflow`; a focused input scrolls instead | Observation only (AC3-02) |
| OQ-6 | developer (via PO) | Dev Context suggests `text-base md:text-sm`, which gives 14 px in this repo (F-1); the token must be applied some other way (a `text-(length:--fs-input)` utility, an `@utility`, or a rule in `globals.css`) | Flagged now so it does not cost a review round |
| OQ-7 | product-owner | Baseline invalid inputs may be 41 px high at 768 px and more (F-2, prediction) which is 1 px over the AC-6 figure, and the 1 px growth on invalid is a small shift | Confirmed or dropped by AC5-00 / AC6-02; pre-existing, not charged to NUT-115 |
| OQ-8 | product-owner, developer | R-13: under the new condition AC-12 and 4.6.1 say box heights stay as AC-6 (40 px at 844 x 390, by width), but with `py-2` the natural height of a 24 px line is 42 px (44 when invalid). The developer must reduce vertical padding under the same condition (4.6: "padding reduced to fit, never added") or the box-height criterion fails | AC11-04 reads the height; predicted failure if the padding is unchanged |
| OQ-9 | ux-expert | R-14 and R-15: the 4.6.1 ruling can be verified by emulation in Chromium (and in WebKit only if a coarse pointer can be matched there); Firefox cannot emulate `isMobile`. Android tablets with the soft keyboard open may cross 500 px high | Per-engine evidence labels in the report; EXP-6 observation |

## 13. Traceability

| AC | Cases |
|----|-------|
| AC-1 | AC1-01..08, CMB-03, M1, M3, M7 |
| AC-2 | AC2-01..06, M3, M4 |
| AC-3 | AC3-01..04, M9 |
| AC-4 | AC4-01..05 (pattern; instance pending) |
| AC-5 | AC5-00..06, CMB-02 |
| AC-6 | AC6-01..08, CMB-05, M6, M10 |
| AC-7 | AC7-01..05, M5 |
| AC-8 | AC8-01..05 and section 8 (pending human check; portrait and landscape recorded separately) |
| AC-11 (A-PO-115) | AC11-00..09, CMB-03, CMB-06, M11, M13 |
| AC-12 (A-PO-115) | AC12-01..05, M12 |
| AC-9 | AC9-01..06, M7, M8 |
| AC-10 | AC10-01..03, CMB-01 (two halves confirmed by the PO) |
| Also (axe, ring, target, contrast, NUT-16) | NF1-01..07 |

### Proposed additions to `docs/07-qa/test-plan.md` (to merge at execution, section 16)

Baseline-golden comparison for "unchanged" claims; a registry-driven "every typed-text control" size check; layout-shift entries read with `hadRecentInput` included; the placeholder vacuity guard; the human-check status "pending, never PASS" for device-only criteria.
