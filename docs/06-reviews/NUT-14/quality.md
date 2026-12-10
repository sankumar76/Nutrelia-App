# Review Report — NUT-14 (STORY-01.04) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (delta re-review) |
| Base…branch | `3a0ccc9..c50c7ec` on `feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | `c50c7ec25225398ae7d267b8072ae418801d64d0` |
| Date | 2026-12-06 |
| **Verdict** | **APPROVE WITH COMMENTS** |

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
