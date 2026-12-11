# Review Report — NUT-14 (STORY-01.04) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 3 (delta re-review, story gate attempt 1 fix list F1, F3, F4) |
| Base…branch | `c337f1e..c65aa58` on `feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | `c65aa584546cc1465d07796ed8d7ce7475d1bcfb` |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** |

# Round 3 (delta `c337f1e..c65aa58`)

## Summary
F1, F3 and F4 are fixed, and each fix has a test that fails on the old code. I found **no new Minor or higher finding** (exit criterion E5). There are three new Info notes. Two are optional hardening of the new `<head>` script, and one records good practice.

| Severity | New in round 3 | Open after round 3 (all rounds) |
|----------|----------------|---------------------------------|
| Blocker | 0 | 0 |
| Critical | 0 | 0 |
| Major | 0 | 0 |
| Minor | 0 | 1 (QLT-13, carried over; waits for a ux-expert ruling; `closeButton` is marked gallery-only in the PR body) |
| Info | 3 (QLT-17, QLT-18, QLT-19) | 4 (QLT-15, QLT-17, QLT-18; QLT-19 is praise) |

## Checks Run
This review was read-only, per the brief. I ran no build, unit, e2e or coverage suite, because QA is running them on this head in parallel. The test results below come from **G5, the PR body and CI. I report them but did not reproduce them.**

| Check | Command / source | Result |
|-------|------------------|--------|
| Delta diff | `git diff c337f1e..c65aa58` (16 files). I read in full: `theme-init-script.tsx` and its test, `theme-constants.ts`, `theme-provider.tsx`, `layout.tsx`, the `globals.css` toast block (:367-451), `field.tsx`, `ac3-components.test.ts` (AC7-02), `toast-selectors-qlt14.test.ts`, the e2e QLT-14 case (`e2e/nut-14-toast.spec.ts:185-211`) | — |
| Parity with next-themes 0.4.6 | `node_modules/next-themes/dist/index.mjs`, the inline `M(...)` script | Same result for this app's settings (`attribute: "class"`, `defaultTheme: "system"`, `enableSystem`, `enableColorScheme` default true, `themes` default `["light","dark"]`, no `value` map, no `forcedTheme`). Both remove `light`/`dark` and add the resolved name, and both set `color-scheme` only for `light`/`dark`. One difference, which is an improvement: if `localStorage` throws, next-themes leaves the class unset, while the head script falls back to the system theme (QA AC4-07 expects `DARK_BG` on a dark system with blocked storage). The two scripts are idempotent, so running both is harmless |
| Toast focus rule scope | Sonner `index.mjs`: `[data-sonner-toast]:focus-visible{box-shadow:…}` has no `data-styled` | `globals.css:437` stays unscoped on purpose. It replaces Sonner's own unscoped toast focus ring, so custom and unstyled toasts keep the AC-7 outline. This is correct and is not a QLT-14 residual |
| Remaining presence selectors | `grep -n data-styled src/app/globals.css` | All 7 toast-look selectors use `[data-styled="true"]`. None matches by presence |
| Scan robustness | `tests/design/css-tokens.ts` `parseBlocks` | Collapses whitespace, so the selectors that Prettier wraps (:425-428, :444-447) are still seen. The non-vacuity floor of ≥ 5 is met by 7 blocks |
| DEF-004 regression strength | Regexes in `ac3-components.test.ts:225-239` vs. old `field.tsx:99` | The general AC7-02 regex (`ring-ring`) now runs on `field.tsx` with no allowance, and the new case's `focus-visible\]?:(?:[\w/-]*:)?(?:ring\|border)` matches `has-[:focus-visible]:border-ring` and `:ring-3`. **Both fail on the old code.** The test count is the same (`it.fails` replaced by an `it`, plus 0) |
| G5 / CI (reported) | Orchestrator G5; PR #32 checks | lint 0, tsc 0, unit 764/764, coverage 100 % (23/23 lines); CI run 48738075469: `e2e`, `quality` and `security` pass |

## Fix-list verdicts

| # | Item | Verdict | Evidence |
|---|------|---------|----------|
| F1 | DEF-006: first frame matches the system theme | **Fixed (code review); QA owns the race measurement (F7)** | `layout.tsx:43-45` renders `ThemeInitScript` in `<head>`, so `.dark`/`.light` and `color-scheme` are set before the parser creates `<body>`. That closes the window DEF-006 describes (next-themes' script is the first child *inside* `<body>`). The constraints hold: nonce from `x-nonce` (`theme-init-script.tsx:23`), no `unsafe-inline`, no CSP or header change, no second token declaration (`globals.css` change is QLT-14 only). The storage key is shared through `theme-constants.ts` and set explicitly on the provider (`theme-provider.tsx:18`), so the two scripts cannot read different keys. React writes script children unescaped apart from `</script`; the unit test at `:80-85` asserts the whole text is present verbatim. `suppressHydrationWarning` on the `<script>` covers the browser's nonce hiding. Tests: 8 unit cases in `theme-init-script.test.tsx` (system dark/light, stored `system`/`light`/`dark`, blocked storage, unknown name, nonce on/off) run the real script text in a `vm` context. QA's AC4-03 and its sensitivity case are unchanged and strict. The PR body reports 6/6 on Firefox and 6/6 on Chromium |
| F3 | DEF-004: FieldLabel second focus ring | **Fixed** | `field.tsx:94-103`: the three `has-[:focus-visible]` border and ring classes are gone. The ADR-005 local-edit comment is present. The remaining `has-data-checked:*` classes style the checked state, not focus. The resting `border` takes `--border` from the base layer (`globals.css:315`). The allowance and `it.fails` are removed, and a plain `it` (`ac3-components.test.ts:235`) guards the regression |
| F4 | QLT-14: `[data-styled="true"]` | **Fixed** | `globals.css:385-451`: every look rule matches by value, and specificity is unchanged, so the round-2 cascade analysis still holds. The header comment (:374-376) records why. Tests: a stylesheet scan (`tests/design/toast-selectors-qlt14.test.ts`, non-vacuous, rejects `[data-styled]` by presence) and a behavioural e2e (`e2e/nut-14-toast.spec.ts:186-210`) that flips the live toast to `"false"` and expects padding `0px`, no shadow and no underline. The PR body says it failed before the change. Flipping the attribute is a fair stand-in for `toast.custom`, because the CSS sees only the attribute |

## Findings (new in round 3)

| ID | Severity | File:line | Issue | Impact | Suggested fix / test |
|----|----------|-----------|-------|--------|----------------|
| QLT-17 | Info | `src/components/common/theme-init-script.tsx:11`; `src/components/common/theme-provider.tsx:14-19` | Only the storage key is shared. The head script hard-codes the other settings it mirrors (`"system"` default, class strategy, the `light`/`dark` pair). If someone later changes `THEME_SETTINGS` (for example `defaultTheme`, `themes`, a `value` map or a `forcedTheme`), the two scripts disagree silently, and the first frame is wrong again in the opposite direction. Separately, `reads.every(...)` in the test (`theme-init-script.test.tsx:40`) passes even when nothing is read. | Nothing breaks today; the settings are fixed and match. This is a maintenance trap of the same kind as DEF-006. | Optional. Move `defaultTheme` (and the theme pair) into `theme-constants.ts` and interpolate them into the script the same way as the key. Or export `THEME_SETTINGS` and add a unit case asserting `{attribute:"class", defaultTheme:"system", enableSystem:true}` with a comment "change the head script too". In the test, assert `reads` equals `[THEME_STORAGE_KEY]` |
| QLT-18 | Info | `src/components/common/theme-init-script.tsx:11` | Only `localStorage.getItem` is inside `try`. A stored value with whitespace (for example `"a b"`) makes `classList.add` throw an uncaught `InvalidCharacterError`, which is a console error, and the page renders light. next-themes wraps its whole script in `try`, but its provider effect later calls `classList.add` with the same value unguarded. The app therefore already threw on such a value, so this is **not a regression**. QA's AC4-07 (`"purple"`) is unaffected. | Reachable only by hand-editing storage in devtools, since `setTheme` is not exposed yet. | Optional. Wrap the body in one `try{…}catch(e){}`, or ignore any stored value that is not `light`, `dark` or `system`. Do the latter when the theme switcher story (with `setTheme`) lands. Test: a unit case with `stored: "a b"` that expects no throw |
| QLT-19 | Info (praise) | `theme-init-script.test.tsx`, `toast-selectors-qlt14.test.ts`, `e2e/nut-14-toast.spec.ts:186-210` | The unit test runs the shipped script string itself in a `vm` sandbox, not a re-implementation. The QLT-14 fix has both a fast stylesheet guard and a behavioural check. The DEF-004 fix keeps the strict general assertion and adds a spelling-tolerant one. | — | None |

## Previous findings (round 3 status)

| ID | Round-2 severity | Status | Evidence |
|----|------------------|--------|----------|
| QLT-13 | Minor | **Open, tracked** (needs ux-expert ruling) | The PR body note after deviation (c) says "`closeButton` is gallery-only" (F6). There is no code change, as intended. It must be ruled on before any story enables `closeButton` |
| QLT-14 | Minor | **Fixed** | See F4 |
| QLT-15 | Info | **Open, deferred** to the Undo story (LOG-UI-04) | No change in scope |
| QLT-16 | Info (praise) | Closed | — |

## Issues for other roles
- **qa-engineer (F7):** AC4-03 dark × 10 on Firefox and Chromium is the evidence that confirms F1. This review confirms only the mechanism.
- **reviewer-security:** F1 adds a nonce'd inline `<script>` and changes the `<head>` (brief: "+ security if script/nonce/CSP code changes"). I found no CSP or header change, but the nonce handling is yours to sign off.
- **developer (optional, any later story):** QLT-17 and QLT-18. Do QLT-18 together with the theme-switcher story.

---

# Round 2 report (`3a0ccc9..c50c7ec`, kept for the record)

## Summary
All three blocking findings from round 1 are fixed, and each fix has a test that would have caught the original defect.
- **Toast cascade (QLT-01, QLT-02, QLT-11).** Every toast rule is now unlayered, and each one sits at a higher specificity than the Sonner rule it overrides (checked against `node_modules/sonner/dist/styles.css` below). The look and the focus rings follow UX 0.7.2 §7, and the e2e test checks the computed values in both themes.
- **`cn` (QLT-03).** The helper is configured for the custom type scale and shadow names. Every `ui/*` component goes through `@/lib/utils`, and lint enforces it.
- **New findings.** There are two Minor findings and one Info. The main one (QLT-13): Sonner places the close button over the toast's top-left corner. About two thirds of its `--bg` focus ring therefore falls on the page, where `--bg` is invisible. UX §7 assumed the close button sits on the toast surface. No product screen shows a close button yet, and the third of the ring that sits on the toast has 17:1 contrast. So this does not block the story, but ux-expert needs to make a ruling before any story turns the close button on.

| Severity | Count (open, round 2) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 |

## Checks Run
Read-only, per the brief. I ran no build, unit, e2e or coverage suite, because QA runs them serially on this head. The PR body reports the test results. This review **reports them but has not verified them**.

| Check | Command / source | Result |
|-------|------------------|--------|
| Delta diff | `git diff 3a0ccc9..c50c7ec` (38 files), full read of `globals.css` toast block, `sonner.tsx`, `utils.ts`, `bridge.ts`, `tooltip.tsx`, `eslint.config.mjs`, gallery files, new tests | — |
| Specificity vs Sonner | `node_modules/sonner/dist/styles.css` | Variables `:root [data-sonner-toaster][data-sonner-theme]` (0,3,0) > `[data-sonner-toaster][data-sonner-theme='dark']` (0,2,0); toast (0,4,0) > (0,2,0); action (0,5,0) > (0,3,0); action focus (0,6,0) > (0,4,0); close (0,5,0) > dark close (0,4,0); close hover (0,7,0) > (0,5,0); toast focus (0,4,0) > `[data-sonner-toast]:focus-visible` (0,2,0). All unlayered. **Wins in every case.** |
| Close-button geometry | Sonner CSS: `[data-close-button]{position:absolute;top:0;left:var(--toast-close-button-start);width:20px;transform:translate(-35%,-35%)}` | The button overhangs the toast corner by 7 px. Ring (2 px offset + 3 px) runs at a radius of 12–15 px around a centre 3 px inside the corner, so only about 115°/360° of it lies over the toast (QLT-13) |
| `data-styled` value | `index.mjs`: `"data-styled": !Boolean(toast.jsx \|\| toast.unstyled \|\| unstyled)` | React renders `"false"`, so the attribute is present on custom and unstyled toasts (QLT-14) |
| Sonner hotkey | `index.mjs` 1108-1115, 1153-1157 | Alt+T focuses `ol[data-sonner-toaster]` (`tabIndex=-1`). Sonner's unlayered `outline:none` on it beats the base ring (QLT-15) |
| B4 typo probe | `tsc --strict` on a scratch file (scratchpad, not the repo): `ReadonlySet<(typeof APP_ENVS)[number]> = new Set([... "previw"])` | **TS2322** `Did you mean '"preview"'`. The typed allow-list catches typos |
| Remaining direct vendor imports | `grep -rn 'from "(cn\|sonner)"' src` excluding the two entry files | none |
| ESLint override safety | `grep no-restricted-imports eslint.config.mjs` | No earlier `no-restricted-imports` block that the new blocks could silently replace |
| Test split (STD-03, no weakening) | `it(` count: old `tokens.test.ts` 17 → `tokens-ac1` 8 + `contrast-ac5` 6 + `no-hex-ac6` 3 | 17 = 17, plus new toast pairs |

## AC Conformance (at `c50c7ec`)

| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 tokens | `globals.css` | `tests/design/tokens-ac1.test.ts`, `token-oracle.ts` | **Pass** |
| AC-2 Inter, scale, spacing | `layout.tsx`, `globals.css` (spacing decision comment :31-33) | e2e font / type scale; toast `fontFamily` /Inter/ | **Pass**: QLT-08 decision recorded; the toast now renders in Inter |
| AC-3 base components | `src/components/ui/*` via `@/lib/utils`; toast block `globals.css:367-443` | `button.test.tsx`, `utils.test.ts`, e2e `toast: light/dark` look and Undo tests | **Pass** |
| AC-4 theme, no flash, no CSP/console errors | `theme-provider.tsx`, `style-nonce/*` (microtask failsafe) | `bridge.test.ts` SEC-01 b, e2e gallery exact allowed set | **Pass** (code review; QA runs e2e) |
| AC-5 contrast pairs | tokens | `contrast-ac5.test.ts` incl. toast text, toast action/close ring, action hover mix; e2e computed toast colours | **Pass**: note QLT-13 for the overhanging part of the close-button ring |
| AC-6 no hex | `hex-scan.ts` | `no-hex-ac6.test.ts` | **Pass** |
| AC-7 focus ring on any focusable component | base layer + unlayered toast rules `globals.css:432-443` | e2e toast / Undo / close ring (style, width, offset, colour, no Sonner box-shadow), both themes; per-component loop = QA AC7-01 | **Pass with comments**: QLT-13 (close button, not shown in product), QLT-15 (toaster region on Alt+T) |
| AC-8 logo gradient nowhere else | `common/logo.tsx` | `scans-ac8-ac9.test.ts` (non-vacuous, positive control) | **Pass** |
| AC-9 gallery, env gate | `app/dev/components/page.tsx` (typed `GALLERY_ENVS`), `components/dev/*` | `page.test.tsx`, `scans-ac8-ac9.test.ts` import check, e2e | **Pass** |

## Findings (new in round 2)

| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-13 | Minor (needs ux-expert ruling) | `src/app/globals.css:417-421,438-443`; `src/components/dev/gallery-feedback.tsx:27`; `e2e/nut-14-design-tokens.spec.ts` (close-ring contrast assertion) | AC-7, UX 0.7.2 §7 "Toast focus ring", WCAG 1.4.11 | Sonner positions the close button at `top:0; left:0; transform: translate(-35%,-35%)`, so it overhangs the toast's top-left corner. The `--bg` ring (3 px, 2 px offset) around it is about 68 % over the **page** (`--bg`), where it is about 1:1 in both themes and invisible. Only the arc over the toast (about 32 %, 16.8 / 17.1:1) shows. UX §7 assumed the close button sits on the toast surface. The developer saw the overlap for the button's fill (deviation b) but not for the ring. The e2e computes contrast against an *assumed* background (`expected.surface`), so it cannot detect this. | No product screen sets `closeButton` yet (UX "if shown"), and the visible arc meets 3:1, so this is not a hard AA failure today. The first story that turns the close button on would ship a mostly invisible focus ring. | **ux-expert to rule** on one of these options: (a) keep the close button inside the toast surface, e.g. `--toast-close-button-transform: none` plus `top/left: var(--s2)` with matching toast padding; or (b) another ring colour or a double ring for the close button. Until the ruling, record in the PR that `closeButton` is gallery-only. **Test:** e2e that reads `getBoundingClientRect()` of the toast and of the close button, expanded by 5 px (offset + width), and asserts that the expanded close-button rectangle lies inside the toast rectangle (or whatever the ruling defines). |
| QLT-14 | Minor | `src/app/globals.css:383,390-391,399,411,417,423,438-439` | Correctness of selectors | The toast-look rules match `[data-styled]` by **presence**. Sonner writes `data-styled="false"` for `toast.custom(...)` and `unstyled` toasts, so those also get the padding, gap, font size, shadow and button and close overrides that `unstyled` is meant to switch off. | Nothing breaks today because no custom or unstyled toast exists. A later story that uses `toast.custom` for a richer Undo row would inherit styles it opted out of, which is hard to trace. | Use `[data-styled="true"]` in every toast-look selector. Specificity is unchanged, so the cascade analysis above still holds. **Test:** e2e or component test that `toast.custom(() => <div/>)` renders with `padding: 0px` (Sonner's unstyled default). |
| QLT-15 | Info | Sonner `index.mjs:1108-1115` (hotkey), `globals.css` (no rule for `[data-sonner-toaster]:focus-visible`) | AC-7 / WCAG 2.4.7 (edge) | Sonner's hotkey (Alt+T) focuses the `ol[data-sonner-toaster]` region (`tabIndex=-1`). Its unlayered `outline: none` beats the base ring, so the focused region shows no indicator. The next Tab reaches the toast, which shows a ring. | Low: the hotkey is undocumented to users and the region is not in the Tab order. | For the Undo story (LOG-UI-04): ux-expert to decide whether the region gets a `--brand-ink` ring or the hotkey is disabled (`hotkey={[]}`). No change needed in this story. |
| QLT-16 | Info | `src/lib/utils.ts`, `tests/lint/vendor-imports.test.ts`, `bridge.ts:44-51`, `page.tsx:20` | Praise | Good fixes. The `cn` tests cover colour+size coexistence, size-replaces-size, colour-replaces-colour and the shadow step. The lint probe proves each rule both rejects and allows, including the cross-restriction between the two entry files. The microtask failsafe compares the restore function by identity, so it never ends a bridge that a later `begin` started. The AC-8 and AC-9 scans have non-vacuity guards and a positive control. | — | None. |

<details><summary>Detailed notes</summary>

### UX 0.7.2 deviations listed by the developer (PR #32 body, "Small deviations inside the fix pass")
| # | Deviation | Quality view |
|---|-----------|--------------|
| (a) | The toast keeps its resting `--shadow` on focus instead of `box-shadow: none` | **Acceptable, no ruling needed.** UX §7 asks that *Sonner's* focus box-shadow ring be removed (it is: the e2e asserts no `0px 0px 0px 2px`). The resting `--shadow` is part of the UX "Shape and depth" row, so keeping it is consistent with the spec. |
| (b) | The close button keeps the toast surface (`--text` fill) instead of "transparent" | **Acceptable as an interim; ux-expert to ratify together with QLT-13.** Where the button overlaps the toast it looks identical to transparent. Where it overhangs, a transparent button would leave part of the `--bg` icon invisible on the page. This is the same geometry problem as QLT-13, and one ruling should settle both. |
| (c) | The gallery toast shows a close button | **Acceptable.** The gallery is the place to show every state, and this is what made the close ring testable. It is also what exposes QLT-13. |
| (d) | Radix checkbox console lines are allowed up to one per checkbox | **Acceptable** (security owns B2). The CSP violations are asserted exactly (3 on `INPUT`), and every other line stays fatal. `<=` only allows for browsers that fold repeated console lines. |

### QLT-13 geometry
Close button 20 px, translated −35 % → spans −7…13 px from the toast's top-left corner, centre (3, 3). With `border-radius: 50%` the outline follows a circle of radius 12–15 px. The points with x ≥ 0 and y ≥ 0 cover the angles from about −13° to 103°. The toast's 12 px corner radius removes none of that arc at these distances.
</details>

## Issues for other roles
- **ux-expert:** QLT-13 together with developer deviation (b): where the close button sits and what colour its ring is. QLT-15 can wait for the Undo story.
- **qa-engineer:** add the close-button geometry check from QLT-13 to AC7-01 evidence if you capture screenshots of the focused close button.
- **developer (optional, same PR or follow-up):** QLT-14 is a one-word selector change.

## Previous Findings (re-review only)

| ID | Round-1 severity | Status | Evidence |
|----|------------------|--------|----------|
| QLT-01 | Critical | **Fixed** | `globals.css:432-443`: unlayered rules at (0,4,0) and (0,6,0) beat Sonner's `outline:none` and its focus box-shadows. Colours follow UX 0.7.2 (`--brand-ink` on the toast, `--bg` on Undo and close). e2e `toast: light/dark` asserts style, width, offset and colour, and that Sonner's ring is gone, for all three elements. Residual for the close button: QLT-13. |
| QLT-02 | Major | **Fixed** | `globals.css:375-430`: variables at (0,3,0) > Sonner's (0,2,0); radius, font, padding, shadow, title weight and the ghost-style action follow UX §7. The misleading comment has been replaced. e2e asserts the computed background, colour, border, 12 px radius, 14 px, Inter and shadow, plus the Undo colour, transparency, radius, 600 weight, underline, 40 px height and hover tint, in both themes. |
| QLT-03 | Major | **Fixed** | `utils.ts` uses `createCn` with the `font-size` and `shadow` groups extended. All `ui/*` import from `@/lib/utils`, and lint enforces it (`eslint.config.mjs:152-168`). `utils.test.ts` contains the requested cases plus colour-replacement and two shadow cases. |
| QLT-04 | Minor | **Fixed as ruled** (B14) | `tooltip.tsx:20-25` JSDoc states the provider requirement and that the `(app)` layout adds it in NUT-15, per architecture v1.0.5. No behaviour change, as the ruling says. |
| QLT-05 | Minor | **Fixed (sonner half); zod half Accepted-deferred** | The `sonner` single entry point is lint-enforced, with allow and deny probes in `tests/lint/vendor-imports.test.ts`. The zod half is deferred to NUT-17 (consolidated §C). |
| QLT-06 | Minor | **Fixed** | `page.tsx:20` `ReadonlySet<(typeof APP_ENVS)[number]>`. A tsc probe confirmed that a typo fails with TS2322. |
| QLT-07 | Minor | **Fixed** | `tests/design/scans-ac8-ac9.test.ts` (AC-8 gradient scan, AC-9 import check, both non-vacuous). AC-7 toast elements are covered in the e2e. The per-component loop stays with QA AC7-01, as agreed. |
| QLT-08 | Minor | **Fixed (decision recorded)** | `globals.css:31-33` comment and the PR body: CLI sub-steps are allowed only inside `components/ui`. |
| QLT-09 | Minor | **Accepted** | ADR-005 amended in architecture v1.0.5. Listed as accepted deviation 13 in the PR body (A5). |
| QLT-10 | Info | **Fixed** | Resolved with QLT-03. There is a single path to `cn`. |
| QLT-11 | Info | **Fixed** | UX 0.7.2 ruling implemented (`--bg` ring inside the toast). The oracle pairs "toast text", "toast action and close ring" and the hover mix are in `contrast-ac5.test.ts`. |
| QLT-12 | Info | **Fixed (note addressed)** | The `bridge.ts:44-51` microtask failsafe has a unit test (`bridge.test.ts` "SEC-01 b"). |
