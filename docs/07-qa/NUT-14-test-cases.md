# Test Cases: NUT-14 / STORY-01.04 Design tokens and base components (DS-01 part 1)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.2 (2026-12-06, phase 2 run: results in `docs/07-qa/NUT-14-test-report.md`; refreshed against the PO refinement of 2026-12-04 (AC-9, `--on-error`, hex rule), UX 0.7.2 (toast look and toast focus ring) and architecture v1.0.5 (rulings #33); automation run against `c50c7ec`; test corrections made in phase 2 are listed in section 17). 0.1 was design only |
| Story | NUT-14, PR #32, branch `feat/NUT-14-design-tokens-components`, ACs AC-1..AC-9 (Jira is the source of the ACs; AC-9 and the AC-1/3/5/6 clarifications are PO 2026-12-04), blocked by NUT-11 (Done); blocks NUT-13, NUT-15, NUT-17 |
| Based on | UX spec **0.7.2** (`origin/docs/NUT-1-status-sprint-01-c`) §7 incl. "Toast look" and "Toast focus ring", §8 Keyboard row, §4.1 (responsive), §6 global rules; architecture **v1.0.5** §8 (CSP style rule, Sonner bridge), §10 (UI conventions 1 to 5), §11, ADR-005 (amended), ADR-007; `docs/06-reviews/NUT-14/consolidated.md` (round-1 fix list); previously: `docs/03-ux/wireframes/nutrelia-screens.html` `:root` block (the exact token names, see 1); ADR-005; architecture §4 C01, §7 NFR-04/05/06/10, §8 (CSP style rule), §10 (strings on the client, PRF-07), §11, §13; PRD NFR-04, NFR-05, NFR-06, NFR-07, NFR-10 |
| Builds on | `docs/07-qa/NUT-11-test-cases.md` (security headers and CSP specs, a11y basics, lint guards, coverage gate); `docs/07-qa/NUT-12-test-cases.md` (scratch-clone method, mutation checks) |
| Next step | **Phase 1 done (this version): every designed case is automated (section 16 maps case to file).** Phase 2, after the developer pushes the round-1 fixes: merge `qa/NUT-14-automation` into the story branch, run the full regression, the scratch-clone mutation checks (AC5-02, AC6-03, AC3-03) and the Firefox/WebKit run, write `docs/07-qa/NUT-14-test-report.md`, raise defects. Original note: This is the first UI story: the customer-visible look of Sprint 1 (Santhosh approves palette B "Calm Teal" through it) |

## 1. Approach

- **Independent oracle.** The developer's own `tests/design/tokens.test.ts` is reviewed, not trusted. QA keeps its own
  expected-value fixture `tests/acceptance/nut-14/ux-tokens.ts`, typed in from UX §7 and the wireframe `:root` block
  (token name, light value, dark value). It does not import anything from the developer's code. If the UX spec changes,
  the fixture is updated deliberately.
- **Token names.** UX §7 says the tokens are "defined once in the HTML". The wireframe `:root` gives the exact names:
  `--font`, `--fs-h1/-h2/-body/-small`, `--fw-regular/-semibold/-bold`, `--s1..--s8`, `--radius`, `--radius-full`,
  `--tap`, `--shadow`, `--blur`, `--bg`, `--surface`, `--surface-solid`, `--surface-2`, `--border`, `--field-border`,
  `--text`, `--text-2`, `--brand`, `--brand-hover`, `--on-brand`, `--brand-ink`, `--logo-a/-b/-ink`, `--success`,
  `--warning`, `--error`, **`--on-error`**, `--carbs`, `--fat`, `--protein`, `--fiber`, `--calories`, `--nav-bg`,
  `--nav-text`, `--nav-muted`, `--nav-active-bg`, `--nav-active-text`, `--nav-bar`, `--nav-cta-bg`, `--nav-cta-text`,
  `--nav-border`, `--th-bg`, `--th-text`, `--th-line`, `--band-bg`, `--zebra`, `--row-hover`, `--foot-bg`. The UX §7
  table and the story's colour list omit `--on-error` and `--calories` (they exist in the wireframe). A name that
  differs in the build is reported to the developer as a finding, not failed silently.
- **Levels:** A = Vitest acceptance (`tests/acceptance/nut-14/*.test.ts`) parsing `globals.css`, component sources and
  using `react-dom/server` static markup for structure (the project has no DOM test library and no jsdom, and QA adds
  none); E = Playwright on `next build && next start`, Chromium on PRs, Firefox and WebKit run once by QA
  (`E2E_ALL_BROWSERS=true`; NFR-07 and Tailwind 4 needs modern CSS), files `e2e/nut-14-ac<n>-*.spec.ts`; AX = axe via
  `@axe-core/playwright` (installed, 4.14.1, OQ-7 resolved); S = scripted check in a scratch clone of the branch head under the
  scratchpad, never committed on the developer's branch; M = QA visual review with screenshots in both themes at 360 and
  1440 px; H = a check only Santhosh can do on the preview (section 12).
- **Render surface (OQ-1 resolved by AC-9).** `/dev/components` exists (gallery, 200 when `APP_ENV` is `local`, `ci` or `preview`; the e2e server runs `APP_ENV=ci`). It renders every component and state, the Logo and the tabular sample. The 404 branch cannot be reached on a running server (architecture v1.0.5 §10 UI rule 5: `APP_ENV` allows no production value yet), so the unit test with a mocked env covers it and the story that adds a production value adds the running-server test.
- **Rendered results beat token results.** Tokens passing contrast does not prove the component uses them. Every
  visual AC therefore has a token-level case (A) and a rendered computed-style case (E).
- **Priority (impact x likelihood):** P1 = AC-5 including the rendered destructive pair, AC-4 (CSP nonce, no flash, no
  console or CSP errors), AC-1 fidelity to the approved palette, AC-6 not vacuous, AC-7 focus ring. P2 = AC-2, AC-3,
  AC-8. P3 = forced colours, zoom, text-spacing, cross-browser.
- **Known shadcn default clashes (risk signals).** shadcn CLI output differs from UX §7 in several places, so the
  UX-specified values are tested explicitly rather than trusted: Button default height 36 px (spec 40/44), Button
  `secondary` and `link` variants and `sm/lg/icon` sizes (spec four variants, one size), `font-medium` weight 500
  (spec 400/600/700), Input `text-base` 16 px on phone (spec 14 px), Card padding 24 and gap 24 (spec 16 and 12), `rounded-md`
  10 px (spec 12 px), `shadow-xs/sm` (spec one shadow), focus as a 50 % alpha box-shadow ring (spec 3 px solid
  outline), `text-white` on the destructive button (dark theme 2.77:1), Sonner default duration 4 s (UX global rule 5 s).

### 1.1 Pre-computed contrast (QA calculation from the UX §7 values, WCAG 2.x relative luminance)

Computed before the code exists so the expectations are fixed. Thresholds are 4.5 for text and 3 for UI and graphics.

| Pair (token on token) | Light | Dark | Verdict |
|-----------------------|-------|------|---------|
| `--text` on `--bg` / `--surface-solid` | 16.78 / 17.85 | 17.09 / 15.54 | pass |
| `--text-2` on `--bg` / `--surface-2` | 7.12 / 6.74 | 10.39 / 8.26 | pass |
| `--brand-ink` (link) on `--bg` / `--surface-solid` | 5.14 / 5.47 | 10.06 / 9.15 | pass |
| `--on-brand` on `--brand` / `--brand-hover` | 5.47 / 7.58 | 7.77 / 9.78 | pass |
| `--field-border` on `--bg` / `--surface-solid` (3:1) | 4.47 / 4.76 | 5.50 / 5.00 | pass |
| `--brand-ink` ring on `--bg` / `--surface-2` (3:1) | 5.14 / 4.87 | 10.06 / 8.00 | pass |
| `--th-text` on `--th-bg` | 13.98 | 11.78 | pass |
| `--nav-text` / `--nav-muted` on `--nav-bg` | 13.35 / 5.68 | 14.48 / 7.40 | pass |
| `--nav-active-text` on `--nav-active-bg` | 8.33 | 8.41 | pass |
| `--success` / `--warning` / `--error` on `--bg` | 5.79 / 5.57 / 7.12 | 10.74 / 11.22 / 6.77 | pass |
| status words on `--surface-2` | 5.48 / 5.27 / 6.73 | 8.54 / 8.92 / 5.38 | pass |
| `--warning` on `--band-bg` (tightest tinted case) | 5.16 | 7.43 | pass |
| `--text` on 80 % / 78 % glass over `--bg` | 17.67 | 15.89 | pass |
| macro colours on `--bg` (3:1, never text) | 4.86, 4.87, 11.80, 4.43 | 10.29, 8.27, 4.40, 7.28 | pass |
| `--logo-ink` on `--logo-a` / `--logo-b` (3:1) | 3.74 / 5.47 | 7.77 / 5.81 | pass |
| **white on dark `--error` (`text-white` default of the shadcn destructive Button)** | 7.57 (on light error) | **2.77** | **fail in dark** |
| `--on-error` on `--error` (wireframe values `#ffffff` / `#450a0a`) | 7.57 | 5.84 | pass |
| `--nav-muted` on `--nav-active-bg` (not a designed pair, informational) | 5.14 | 3.93 | note |

Findings from this table: (1) the UX §8 pair list passes, so AC-5 as worded will pass; (2) the **destructive Button in
dark fails AA** unless the build uses `--on-error` (present in the wireframe, absent from UX §7 and the story's colour
list) or another dark text colour, and AC-5 does not name that pair; QA tests it under NFR-05 (WCAG 2.2 AA) via the
rendered check AC5-04 and raises OQ-3; (3) the UX §8 decimals cannot all be reproduced (dark body text is 15.5 to 17.1
here, UX says 14.0; light input border is 4.76 on white, 4.47 on `--bg`); QA asserts thresholds, never the decimals.

## 2. What needs which environment

| Check | Vitest (node) | Playwright on `next start` | Scratch clone | Preview (Santhosh) |
|-------|---------------|----------------------------|---------------|--------------------|
| Token values, hex scan, mapping, source rules (AC-1, AC-3, AC-6, AC-8 grep) | yes | no | mutation proofs | no |
| Computed styles, theme, font, focus, motion, CSP (AC-2, AC-4, AC-5 rendered, AC-7, AC-8) | no | yes (needs the render surface, OQ-1) | no | look only |
| shadcn CLI provenance, `tsc` negative fixtures (AC-3) | no | no | yes (network for `npx shadcn@latest`; a tooling gap if offline) | no |
| Cross-browser rendering | no | once with all three browsers | no | phone and laptop by Santhosh |

## 3. AC-1 Tokens defined once, light and dark, mapped to shadcn (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | **Inventory:** every token of the QA fixture exists in the `:root` block of `src/app/globals.css` and again in the `.dark` block wherever the UX value differs between themes (brand, brand-ink, logo, neutrals, field-border, text, status, macros, nav, table, band, zebra, row-hover, foot-bg). A missing token is named in the failure | A | Missing list empty |
| AC1-02 | **Values:** each light and dark value equals the UX value (hex compared case-insensitively; `--surface` is white at 80 % light and `#131c2e` at 78 % dark; `--zebra`, `--row-hover` match their rgba values after parsing; the dark `--shadow` is compared with the wireframe, not UX §7, see OQ-6) | A | Per-token table |
| AC1-03 | **Defined once:** each custom property is declared exactly once in `:root` and at most once in `.dark`; no second declaration in any other selector, `@media (prefers-color-scheme)` block or layer; the `.dark` block holds no token that is absent from `:root`; Tailwind `@theme inline` entries are aliases (`var(--x)`), never second literal values | A | Duplicate list empty |
| AC1-04 | **Removed tokens absent:** `--accent-green`, `--accent-blue`, `--nav-top`, `--nav-bot`, `--nav-fill`, `--nav-fill-2`, `--nav-outline`, `--nav-divider`, `--nav-hover` do not exist; the stale coding-standards §10 examples (`#22c55e`, `#3b82f6`, a gradient button) appear nowhere (D-012) | A | Grep empty |
| AC1-05 | **shadcn mapping (AC):** `--primary` is `var(--brand)`, `--ring` is `var(--brand-ink)`, `--destructive` is `var(--error)`, `--destructive-foreground` is `var(--on-error)`, `--radius` is 12 px (`12px` or `0.75rem` accepted), and every `--sidebar-*` variable is an alias of a `--nav-*` token: `--sidebar` to `--nav-bg`, `--sidebar-foreground` to `--nav-text`, `--sidebar-accent` to `--nav-active-bg`, `--sidebar-accent-foreground` to `--nav-active-text`, `--sidebar-border` to `--nav-border`, `--sidebar-primary` to `--nav-cta-bg`, `--sidebar-primary-foreground` to `--nav-cta-text`, `--sidebar-ring` to `--brand-ink`. Aliases, not copied hex | A | Mapping table |
| AC1-06 | **Other shadcn variables (QA expectation from UX §7 usage, a deviation is a finding, not a failure; `--destructive` and `--destructive-foreground` moved into AC-1 itself on 2026-12-04 and are asserted in AC1-05):** `--background` to `--bg`, `--foreground` to `--text`, `--primary-foreground` to `--on-brand`, `--muted-foreground` to `--text-2`, **`--input` to `--field-border`** (the UX input border; shadcn's default `--input` is a pale border that would break the 3:1 rule), `--border` to `--border`, `--card` and `--popover` to a surface token | A | Mapping table |
| AC1-07 | **Resolved in the browser:** `getComputedStyle(documentElement)` returns, for each mapped variable, the value of the token it aliases, in light and in dark (emulated); catches typos such as `var(--brnd)` that a text match would pass | E | Equal values, both themes |
| AC1-08 | Dark strategy: `.dark` on `<html>` activates the dark values and Tailwind `dark:` utilities follow the class (custom variant on `.dark`), not only the media query; toggling the class by script switches colours without reload | E | Computed colour before and after |
| AC1-09 | Shape and depth (UX §7): `--radius` 12 px and `--radius-full`; **one** shadow `0 4px 24px rgba(15,23,42,.08)` and one blur 12 px; rendered Card, Button, Input and Alert have computed `border-radius` 12 px and `box-shadow` either `none` or that one shadow (shadcn's `shadow-xs` and `shadow-sm` are not allowed); focus is an outline, not a shadow. Checkbox corner radius and pills/switch full radius are recorded, not failed | E + A | Computed values |
| AC1-10 | Typography and spacing variables exist with the UX values: `--fs-h1` 24px, `--fs-h2` 18px, `--fs-body` 14px, `--fs-small` 12px, `--fw-*` 400/600/700, `--s1..--s8` 4, 8, 12, 16, 24, 32, 48, 64, `--tap` 44px (phone default) and 40px from 768 px | A | Variable table |
| AC1-11 | `components.json` is **not** a second token source and `globals.css` is the only stylesheet under `src` (no CSS module or `<style>` template with colours) | A | File list |

## 4. AC-2 Inter self-hosted, type scale, tabular numbers, spacing (P2; no third-party request is P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | **No Google request (NFR-04):** Playwright records every request on `/` and on a 404, light and dark: all are same-origin; none to `fonts.googleapis.com` or `fonts.gstatic.com`; the font files are under `/_next/static/media/`; `.next` build output (HTML, CSS, JS) and `src` contain neither host nor an `@import url(https://...)` | E + S | Request list, grep |
| AC2-02 | Inter applied: `getComputedStyle(body).fontFamily` starts with Inter (the `next/font` generated family), `document.fonts.check("14px Inter")` is true, the faces used are weights 400, 600, 700 only (no 500, no 300), `font-display: swap`, a system fallback stack with adjusted metrics follows; the CSP `font-src 'self'` is unchanged and produces no violation | E | Computed values, console |
| AC2-03 | Type scale: rendered text across every component and state on the render surface uses only the four sizes 12, 14, 18, 24 px (computed `font-size` set is a subset), and only weights 400, 600, 700; any other value is reported with the element and class (expected offenders: shadcn `text-base` on Input at 16 px, `font-medium` 500 on Button, Label, Alert; OQ-4, OQ-5) | E (or A on class names) | Offender list |
| AC2-04 | Line heights: body 1.5, `h1` and `h2` 1.25, small text 12 px with a line height that does not clip descenders | E | Computed values |
| AC2-05 | **Tabular numbers utility:** the utility exists in the compiled CSS (a rule with `font-variant-numeric: tabular-nums` or the `tnum` feature) and is used somewhere so it is not purged; behavioural proof with a **sensitivity check**: elements containing `1111111` and `0000000` have equal width with the utility and different widths without it (Inter has proportional digits by default); fails if the font subset lacks the feature | E | Four widths |
| AC2-06 | Spacing: Card padding 16 px and gap inside 12 px, gap between form fields 16 px (UX §7), page padding variables or utilities for 16 phone and 24 desktop if provided; all spacing in the new components is a multiple of 4 and drawn from the scale (a value of 20 px or 10 px reported) | E | Computed values |
| AC2-07 | Strings (NFR-10): `npm run lint` passes on every new `.tsx` under `src/app` and `src/components` with `i18next/no-literal-string`; generated shadcn files hold no literal user-visible text, or any exception is listed in the PR | S | Lint output |
| AC2-08 | Build-time dependency on Google: if the developer uses `next/font/google`, the font is fetched from Google at **build** time (self-hosted at runtime). Record whether `npm run build` works offline and in CI; report the build-time dependency to the architect (OQ-9); a font file committed locally is the alternative | S + CI | Build log |
| AC2-09 | Performance record (informational, NFR-01): font file sizes (`woff2`, latin subset), `<link rel="preload">` present for the used face, CLS during the font swap <= 0.1 (Lighthouse on the local build, mobile), no layout jump of the body text | E | Lighthouse numbers |

## 5. AC-3 Base components and Button rules (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | `components.json` has exactly the ADR-005 values: `rsc` true, `tsx` true, `tailwind.css` `src/app/globals.css`, `baseColor` **`neutral`** (ADR-005 amended in v1.0.5; the PR lists it as a deviation, fix A5), `cssVariables` true, `iconLibrary` `lucide`, aliases `components`, `ui`, `lib`, `hooks`, `utils` as listed in the story | A | Parsed file |
| AC3-02 | Files exist with named exports: `button`, `input`, `label`, `checkbox`, `card`, `alert`, **`field` (+ `separator`, its dependency) in place of the empty `form` stub** (architecture v1.0.5 §10 UI rule 1), `skeleton`, `sonner`, `tooltip` under `src/components/ui/`; `src/lib/utils.ts` exports the configured `cn` (`createCn` from `cn/config`, extended with `text-h1/h2/body/small` and `shadow-elevated`; fix A3), every `ui/*` file imports it from `@/lib/utils`; `cn` has unit tests that keep **per-file 80 % line coverage** (the gate covers `src/lib/**` per file, so an untested `utils.ts` fails `npm test`); the coverage config is not loosened or the file excluded | A + S | File list, coverage table |
| AC3-03 | **Only through the CLI:** in the scratch clone `npx shadcn@latest diff` (or `view` and a file compare) shows the generated files differ from the registry only by token or accessibility edits; the PR lists those edits (ADR-005). Hand-written lookalikes, copied files with changed structure, or components not in the list found in `components/ui` are findings | S | CLI output, PR note |
| AC3-04 | **Button variants exactly four:** the `cva` config has `default`, `outline`, `ghost`, `destructive` and no other (`secondary`, `link` removed); the TypeScript props reject others: a scratch file with `<Button variant="secondary" />` and `variant="link"` fails `npx tsc --noEmit` (`@ts-expect-error` fixture proves it) | A + S | Parsed config, `tsc` failure |
| AC3-05 | **One size:** PO assumption 1 and UX §7: `default` only; `icon` arrives with the story that builds the round quick-add. No size variant at all is the expected state; any `sm`, `lg` or `icon` now is a finding | A | Parsed config |
| AC3-06 | **Heights:** rendered Button and Input are 44 px high below 768 px and 40 px from 768 px, at widths 360, 767, 768, 1023, 1024, 1440 (the 767/768 pair is the boundary; ASSUMPTION the phone/website switch is the UX 768 px breakpoint, OQ-8); `min-height` rather than a fixed `height`, so larger text or text-spacing overrides (WCAG 1.4.12: line height 1.5, letter spacing 0.12 em, word spacing 0.16 em) do not clip the label | E | Heights per width |
| AC3-07 | **Variant look from tokens:** `default` is solid `--brand` with `--on-brand` text and `--brand-hover` on hover (no gradient); `outline` has a `--field-border` border and `--brand-ink` text; `ghost` has no border; `destructive` uses `--error` with `--on-error` (or other AA text). Computed colours compared with the tokens in light and dark. Disabled: opacity 0.5, not focusable, `pointer-events` none | E | Computed colours |
| AC3-08 | Input: type, value and `aria-invalid="true"` styling use `--error` for the border; border is `--field-border` at rest (1 px or more, AC1-06 `--input`); text 14 px; disabled 50 %; placeholder is not the only label (documented usage) | E | Computed values |
| AC3-09 | Label: `htmlFor` association (clicking the label focuses the input; the input's accessible name equals the label text) | E | Role query by name |
| AC3-10 | Checkbox: Space toggles, `aria-checked` and form value follow; the clickable area including its label is at least 24 by 24 CSS px (WCAG 2.5.8; UX target 40/44 px applies to the label row); checked state has 3:1 against its surround; the Radix hidden input inside a `<form>` does not produce a CSP violation (AC4-06) | E | Interaction log |
| AC3-11 | Card and Alert: structure (title, description, content); Alert has `role="alert"` (or documented live-region), an icon with an accessible name or `aria-hidden`, default and destructive variants readable in both themes; Card padding and radius per AC1-09 and AC2-06 | A + E | DOM, computed values |
| AC3-12 | **Form (v1.0.5 rule: `Controller` plus `Field`, `FieldLabel`, `FieldDescription`, `FieldError` from `ui/field`, replacing the empty CLI `form` item):** react-hook-form with `zodResolver`. A rendered form with one invalid field after submit: input has `aria-invalid="true"`, `aria-describedby` lists the description and the message ids, the message text is shown, the first invalid field receives focus (UX global "Error" rule), the message is announced (`role="alert"` or live region, UX §8 Forms). The substitute is approved (v1.0.5) | E + A | DOM, focus target |
| AC3-13 | Skeleton: renders a plain block with the token surface colour, no text content, hidden from assistive tech or inside a region marked `aria-busy`; shimmer is a CSS animation (so AC-7 can switch it off) | A + E | Markup, computed animation |
| AC3-14 | **Sonner toast** (look and rings are in section 6a, cases TO-01 to TO-12): `Toaster` is mounted once in the root layout; `toast` is imported only from `@/components/ui/sonner` (lint rule, fix A4); a toast appears in a polite live region, auto-dismisses after 5 s (`TOAST_DURATION_MS = 5000`, exported, fix B10; Sonner's default is 4 s), pauses while hovered or focused (UX A-07), has a keyboard-reachable action, and is **styled** (position fixed, readable). Sonner injects its CSS at runtime: with the nonce-only `style-src` that injection can be blocked, giving an unstyled toast and a CSP violation; this case is the check (see AC4-06) | E | Screenshot, violations |
| AC3-15 | **Tooltip:** opens on hover and on keyboard focus, closes with `Esc` and on blur, `role="tooltip"` with `aria-describedby` on the trigger, content never the only carrier of key information (UX §8), works with reduced motion; on touch the trigger still works without the tooltip | E | Interaction log |
| AC3-16 | Dependencies and licences: new packages are exact-pinned and limited to what the CLI needs (Radix, `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` or successor, `tailwindcss`, `@tailwindcss/postcss`, `next-themes`, `sonner`, `react-hook-form`, `@hookform/resolvers`); each is MIT/ISC; `npm audit --audit-level=high` clean; the `shadcn` CLI is a **devDependency** only (approved v1.0.5), `cn` 0.5.2 replaces `clsx` + `tailwind-merge` (neither may be present), unified `radix-ui`; all helper packages are approved in architecture §11 (OQ-10 resolved) | S + CI | `npm ls --depth=0`, audit |
| AC3-17 | Lint and format on generated code: `npm run lint` passes with the NUT-11 guards on `src/components/ui/**` (jsx-a11y errors, named exports, import order, `react/no-danger`, i18n); the `eslint.config.mjs` diff holds **no** blanket ignore of `src/components/ui` (ADR-005: generated code is still linted); each `eslint-disable` is listed and justified; Prettier passes with the Tailwind plugin pointed at `globals.css`; LF endings (NUT-12 OQ-11) | S | Config diff, lint output |
| AC3-18 | Client bundle: First Load JS of `/` and of the 404 page before and after the story (gzip sum of the route's chunks); ThemeProvider and Toaster are client code in the root layout, Radix components used on no page are not in the bundle; budget 200 KB per route (coding-standards §7); record numbers | S | Sizes |

## 6. AC-4 Theme follows the system, no flash, no console or CSP errors (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | `colorScheme: "dark"` context: `<html>` has class `dark`, computed `--bg` is `#0b1220`, body background `rgb(11, 18, 32)`; `colorScheme: "light"`: no `dark` class, background `rgb(246, 248, 251)`. On `/` and on the 404 page | E | Computed values |
| AC4-02 | `ThemeProvider` uses `attribute="class"`, `defaultTheme="system"`, system detection on; with no stored choice the page follows the OS; **live change:** emulating the OS switching dark to light and back while the page is open updates the theme without reload | E + A | Class sequence |
| AC4-03 | **No flash:** an init script records the body background at the first animation frame and at `DOMContentLoaded`: it already equals the final theme (dark context never shows `#f6f8fb`); with the app's JS chunks delayed by 2 s through `page.route`, the theme is still correct before hydration (the inline theme script is not deferred); `color-scheme` is set on `html` (`dark` or `light`) so the browser canvas and scrollbars match. **Sensitivity:** when the inline script is stripped by the route handler the same test sees the wrong colour, proving it can fail | E | Colour at first frame |
| AC4-04 | **Clean console:** zero `console.error` and `console.warn`, zero `pageerror`, zero `securitypolicyviolation` events, and no "Refused to apply/execute" message, on `/` and a 404, both schemes, including after a live theme switch; in the dark context explicitly, because hydration mismatches from the class set before React runs appear only there | E | Event log |
| AC4-05 | **Nonce on the theme script:** the raw HTML of `/` (fetched with the request API, not the DOM, because browsers hide `nonce`) has the theme `<script>` with `nonce` equal to the nonce in the response `Content-Security-Policy`; two requests give two different nonces and the script follows; **every** inline `<script>` carries a nonce; no inline script without one | E | HTML and header compare |
| AC4-06 | **CSP not weakened:** production `script-src` has no `'unsafe-inline'`; `style-src` has no `'unsafe-inline'`; `style-src-attr` is **absent in this story** and becomes exactly `'unsafe-inline'` in the first commit of NUT-15 (ADR-007; the browser assertion accepts both states, and the one unit assertion that pins absence is marked to flip there). Never a nonce or hash on that directive; `style-src-elem`, `script-src`, `default-src` never relaxed. **Exact violation set on `/dev/components` until NUT-15: three `style-src-attr` events, each on an `INPUT` (the three Radix Checkbox hidden inputs); every other violation, console error, console warning and page error is fatal (fix B2).** Sonner's runtime `<style>` must carry the nonce through the bridge (fix B1: `createElement` is restored even if the `sonner` import throws). Violations to look for on the render surface: Sonner's runtime `<style>` (no nonce), the Radix checkbox hidden input and other server-rendered `style="..."` attributes, next-themes' runtime style used to disable transitions. NUT-11 specs `e2e/security-headers.spec.ts` and `e2e/nut-11-ac8-headers-extended.spec.ts` pass unmodified | E | CSP text, violation log |
| AC4-07 | Stored choice: `localStorage.theme = "dark"` with an OS in light shows dark; `"light"` with dark OS shows light; an invalid value (`"purple"`) falls back to the system theme; `localStorage` blocked (access throws) leaves the page rendering with the system theme and no uncaught error | E | Class per case |
| AC4-08 | JavaScript disabled with an OS in dark: record what happens (expectation: readable light page; no dark fallback because the theme is class based; add a media-query fallback only if the architect wants one). Observation, not failure | E | Screenshot |
| AC4-09 | Edge: back/forward cache restore and a second tab open while the OS theme changes both end up with the right theme; rapid toggling 20 times leaves the class and `color-scheme` consistent | E | Final state |
| AC4-10 | The root layout stays dynamic (`await connection()` unchanged, nonce read from the request header), the page does not expose `x-nonce` as a response header (NUT-11 AC6-13), and PRF-07 holds: no `NextIntlClientProvider` in the root layout and the HTML of `/` does not contain unrelated `en.json` strings (for example "We could not find the page" on the home page) | E + S | Header dump, text search |
| AC4-11 | Cross-browser, once by QA (all three engines): theme follows the scheme, font loads from `/_next`, tokens resolve, no console error; Tailwind 4 needs modern CSS (`@layer`, `@property`, `color-mix`), so a broken WebKit or Firefox render is a Sev-2 (NFR-07: latest two of Chrome, Edge, Safari/iOS, Firefox) | E | Three green runs, screenshots |

## 6a. Toast, UX 0.7.2 "Toast look" and "Toast focus ring" (fixes A1, A2; P1 for the ring, P2 for the look)

The toast is inverted on purpose: surface `--text`, text `--bg`. Sonner's own theme (white or black, 8 px radius, system font,
2 px black box-shadow focus) sits at a higher specificity than a plain override, so the rendered values, not the variable
names, are tested (UX note QLT-02). Every case runs in light and in dark on the gallery's "Show a toast" button (text
"Entry added to Breakfast", action "Undo"). Expected colours come from QA's own fixture, not from the build.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| TO-01 | **Look:** `[data-sonner-toast]` computed `background-color` = `--text` (light #0f172a, dark #f1f5f9), `color` = `--bg` (#f6f8fb, #0b1220), `border-radius` 12px, `font-family` matches Inter, `font-size` 14px, `font-weight` 400, `box-shadow` the one shadow of the theme (`rgba(15, 23, 42, 0.08) 0 4px 24px` light, `rgba(0, 0, 0, 0.4) 0 4px 24px` dark), padding 12 / 16 / 12 / 16 (`--s3`, `--s4`), gap 12px (`--s3`), border none or equal to the surface | E | Computed values both themes |
| TO-02 | **Rendered contrast:** toast text and `[data-title]` against the toast surface at least 4.5:1 (16.8 light, 17.1 dark by calculation) | E | Ratios |
| TO-03 | **Action looks like ghost:** transparent at rest, no visible border, radius 12px, height at least `--tap` (40 px website, 44 px phone), 14px, weight 600, colour `--bg`, underlined, never filled | E | Computed values |
| TO-04 | **Action hover:** background `--bg` at 16% over the surface (`color-mix(in srgb, var(--bg) 16%, transparent)`, read back as `color(srgb ... / 0.16)` or rgba), underline kept, text still at least 4.5:1 on the hovered surface | E | Computed values, ratio |
| TO-05 | **Close button (if shown):** icon `--bg`, transparent, same ring as the action. The gallery toast does not enable a close button (Sonner `closeButton` off), so the case reports "not exercised" and the e2e test skips with an annotation; it runs unchanged the day a toast shows one | E | Annotation |
| TO-06 | **Tokens only:** no hex, no new token, no new Button variant: the toast CSS in `globals.css` has no colour literal and the Button `cva` still has four variants | A | Source scan |
| TO-07 | **Ring on the toast itself** (tabbable, A-07): `:focus-visible` matches after keyboard use; computed outline 3px solid, offset 2px, colour `--brand-ink` (rgb(15, 118, 110) light, rgb(45, 212, 191) dark); `box-shadow` is the toast's one resting shadow and no second layer (UX 0.7.2 removes Sonner's own focus shadow, not the toast's `--shadow`; corrected in phase 2 from "none") | E | Computed values |
| TO-08 | **Ring on the Undo action:** reached with Tab from the toast; outline 3px solid, offset 2px, colour `--bg` (not `--brand-ink`), `box-shadow` none; contrast of `--bg` on `--text` at least 3:1 | E | Computed values, ratio |
| TO-09 | **Ring on the close button (if shown):** as TO-08 | E | Annotation if not shown |
| TO-10 | **Ring visibility:** the toast's ring colour has at least 3:1 against the page behind it (`--bg` and `--surface-solid`, token pairs in AC5-01); neither ring is clipped by an `overflow` ancestor (5 px reach) | E + A | Geometry, ratios |
| TO-11 | **Why `--brand-ink` is not used inside the toast:** on the toast surface it is below 3:1 in dark (1.70:1 by calculation) and only just 3:1 in light, so the exception is real | A | Ratio |
| TO-12 | **Source rule (fix A1):** the toast focus rules sit in an **unlayered** block of `globals.css` (Sonner's CSS is unlayered, so a layered rule always loses), one for the toast (`--brand-ink`) and one for `[data-button]` and `[data-close-button]` (`--bg`), each 3px solid, offset 2px, `box-shadow: none`, none with `outline: none` | A | Parsed rules |
| TO-13 | **Behaviour:** polite live region (`aria-live="polite"`), Sonner's own CSS applied (`position: fixed`), auto-dismiss after 5 s (visible at 4.2 s, gone between 4.6 and 7.5 s), hover pauses the timer, keyboard focus on the toast pauses it (A-07), Undo is operable with Enter and closes the toast | E | Timings |
| TO-14 | **Reduced motion and phone:** under `prefers-reduced-motion` toast and action have `transition-duration` 0s and no animation; at 360 px the action is 44 px high and the toast lies inside the viewport | E | Computed values |

## 7. AC-5 Token contrast test (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **QA contrast calculator** (own implementation of the WCAG formula, alpha composited over the underlying surface) run against the **built `globals.css`** values for every UX §8 pair in light and dark: body text, secondary text, link, primary button text (rest and hover), input border (3:1), focus ring (3:1 against `--bg`, `--surface-solid`, `--surface-2`), table header text, nav text, nav muted, nav active, nav CTA, status words on `--bg`, `--surface-2`, `--band-bg`, `--foot-bg`, and on `--zebra` and `--row-hover` composited; macro colours (3:1 as graphics); logo ink on both logo colours, **the destructive pair `--on-error` on `--error` (now in AC-5), and the toast pairs (`--bg` on `--text` at 4.5:1 for text and 3:1 for the ring; `--brand-ink` on `--bg` and `--surface-solid` at 3:1; fix A1)**. Expected: all pass, with the values in 1.1. QA's table has 40 pairs (`tests/acceptance/nut-14/ux-tokens.ts`) | A | Table of ratios |
| AC5-02 | **Developer's test is not vacuous (mutation, scratch clone):** (a) lower dark `--text-2` to a value under 4.5:1, (b) set light `--field-border` to `#cbd5e1` (about 1.4:1), (c) change a dark-only token while light stays valid, (d) remove one pair from the list: the developer's `tests/design/tokens.test.ts` fails for (a), (b), (c) naming the pair and theme; restored, it passes. The test reads both `:root` and `.dark`, handles `rgba` tokens, and reports ratios | S | Failing and passing runs |
| AC5-03 | The test fails loudly if `globals.css` cannot be parsed or a referenced token is missing (no silent pass on `undefined`), and it asserts the number of pairs checked (> 0) | A | Assertion on count |
| AC5-04 | **Rendered contrast (E, plus axe `color-contrast`, 0 violations):** computed text colour against the effective background for every component and state on the render surface, both themes: Button four variants at rest and hover, Input text and border, Label, Checkbox border and checked mark, Card text, Alert default and destructive, Tooltip, toast text and toast action (section 6a), Logo text. **The destructive Button in dark must be at least 4.5:1** (shadcn default white on `#f87171` is 2.77); hover colours are tested as rendered (shadcn's `hover:bg-primary/90` blends with the page; the UX token is `--brand-hover`). Sev-2 if rendered text fails WCAG 2.2 AA (NFR-05) even though AC-5's token list passes | E + AX | Ratios per element |
| AC5-05 | Worst case glass (UX §8: "test the worst case, surface is 80 % opaque"): text on `--surface` over `--bg` passes (17.67 / 15.89 here). Over the page background blobs of the wireframe the result depends on blob colour; deferred to NUT-15 where the blobs exist, noted in the report | A | Ratios, note |
| AC5-06 | Disabled controls (50 % opacity) are exempt from contrast, but the page must give the reason (UX global "Disabled" rule); verified when a story uses it. Forced colours: controls keep a visible border (AC7-09) | none | Note |
| AC5-07 | UX §8 decimals are informational: the test asserts thresholds only, so a harmless rounding difference (4.47 against 4.8 for the input border on `--bg`) is not a failure; the report lists any pair whose UX figure differs by more than 0.5 as an issue for ux-expert (OQ-6) | none | Note |

## 8. AC-6 "No hex outside `globals.css`" check (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | **Real code base passes:** the developer's check and QA's independent scanner (`tests/acceptance/nut-14/ac6-no-hex.test.ts`) find zero hex colours in `src/**` (`.ts`, `.tsx`, `.css`, `.mdx`) except `src/app/globals.css`, and in root config other than `components.json` | A | Zero hits |
| AC6-02 | **Negative fixture (AC):** a component source string containing `#fff`, `#FFF`, `#ffff`, `#ffffff`, `#FFFFFF`, `#ffffff80` (3, 4, 6, 8 digits, both cases) makes the check fail and names file and line; the fixture lives **inside the test** (a string), not under `src`, so the real scan stays green (same rule as NUT-12 AC7-10) | A | One assertion per form |
| AC6-03 | **Mutation in the scratch clone:** add `src/components/ui/qa-probe.tsx` with `style={{ color: "#0f766e" }}`, then a variant in `dark:bg-[#0b1220]`, then `fill="#0d9488"` in an SVG: `npm test` fails each time with file and line; remove the file and it passes | S | Red then green runs |
| AC6-04 | **Scope is not vacuous:** the check reports how many files it scanned, asserts that known files (`src/components/ui/button.tsx`, `src/components/common/logo.tsx`) were among them, and fails on an empty or mistyped glob; `globals.css` is the only excluded source file | A | File count |
| AC6-05 | **False positives (AC-6 wording since 2026-12-04: the check matches colour literals only, 3, 4, 6 or 8 hex digits not followed by a word character or `-`, not preceded by `&` or a word character; anchors, entities and `url(#id)` are not flagged):** a naive `#[0-9a-fA-F]{3,8}` matches URL fragments and entities that later stories will contain: `href="#add-food"` (matches `#add`), `#accessibility` (`#acce`), `#a11y`, `#decimal`, `#face`, `#main-content` (not a match), HTML entities `&#39;` and `&#x27;`, SVG `url(#a1b2)`, and comments such as `issue #1234`. Expected: either not flagged, or the developer documents the rule. If anchors like `#add-food` are flagged, that is a Sev-3 test defect, because NUT-15 adds a skip link and later screens use anchors. **Documented limits, recorded not failed:** an anchor that is exactly 3, 4, 6 or 8 hex letters (`#face`) and a three-digit issue reference in a comment (`// issue #123`) look like colours and are flagged; Sev-4 at most, no such text exists in `src` today, and the real-code-base case guards it | A | Table of inputs and results |
| AC6-06 | **Colours that are not hex** (record, not an AC failure): `rgb(`, `rgba(`, `hsl(`, `oklch(`, `color-mix(`, named colours, `text-white`, `bg-black/50`, `bg-[rgb(1,2,3)]`, URL-encoded `%23fff` inside a data URI. QA lists every hard-coded non-token colour in the real code base in the report (expected: `text-white` on the destructive Button; AC5-04) and recommends extending the check to colour functions and named colours | A | Offender list |
| AC6-07 | Runs in CI inside `npm test` (Vitest `include` covers `tests/**/*.test.ts`) and appears in the job log; a deleted or skipped test fails the gate (NUT-11 coverage and guard tests unchanged) | CI | Log line |

## 9. AC-7 Focus ring and reduced motion (P1 for focus)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | **Focus ring on every focusable component** (one element per component, both themes): Tab through the whole gallery and, for every stop (Button four variants, Input, Checkbox, tooltip trigger, Save, toast trigger) and for a link added to the DOM, computed `outline-style` solid, `outline-width` 3px, `outline-offset` 2px, `outline-color` equal to `--brand-ink` (`rgb(15, 118, 110)` light, `rgb(45, 212, 191)` dark), `box-shadow` `none`. **Toast, per UX 0.7.2 "Toast focus ring" (cases TO-07 to TO-09): the toast itself `--brand-ink` (on the page behind it); the Undo action and the close button, if shown, `--bg` (on the `--text` toast surface); Sonner's own `outline: none` and box-shadow focus style no longer render.** Not clipped: no ancestor with `overflow` other than visible cuts the 5 px ring reach (geometry check; no image library is installed for a pixel sample) | E | Computed values, geometry |
| AC7-02 | Not a faint substitute: no 50 % alpha ring (shadcn default `ring-[3px] ring-ring/50`) is the only indicator; `box-shadow` carries no focus ring colour; the ring is `outline` so it survives forced colours | E | Computed `box-shadow` |
| AC7-03 | Keyboard versus mouse: ring appears on Tab (`:focus-visible`); a mouse click on a Button does not leave a ring; a text input shows it on click and Tab | E | Both cases |
| AC7-04 | Ring contrast 3:1 against the adjacent colour on `--bg`, `--surface-solid`, `--surface-2` in both themes (token calculation in AC5-01, rendered sample here) | E | Ratios |
| AC7-05 | **Reduced motion:** with `reducedMotion: "reduce"`, Skeleton's computed `animation-name` is `none` (or duration under 1 ms and a single iteration) and Button, Input, Tooltip and toast transitions are 0 s; the global `@media (prefers-reduced-motion: reduce)` block in `globals.css` covers `animation`, `transition` and `scroll-behavior`. **Sensitivity:** without the emulation the skeleton animation is active, so the check can fail | E + A | Computed values, both modes |
| AC7-06 | Live change: switching `prefers-reduced-motion` while the page is open stops and starts the shimmer without reload | E | Computed values |
| AC7-07 | Disabled controls are not focusable and keep 50 % opacity; focus order on the render surface follows reading order and returns to the start after the last stop (no trap) | E | Tab sequence |
| AC7-08 | Zoom and reflow: render surface at 320 px width and at 200 % zoom (viewport 640 px at device scale 2): no page-level horizontal scroll, controls not clipped, focus ring not clipped; NFR-06 widths 360, 768, 1024, 1440 pass `scrollWidth <= clientWidth` on `<html>` | E | Metrics |
| AC7-09 | Forced colours (`forcedColors: "active"`): Button, Input and Checkbox keep a visible border, the focus outline is not `none`, nothing disappears (the story's edge case) | E | Screenshots, computed values |

## 10. AC-8 Logo component (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | The text is "Nutrelia" and comes from `en.json` (`App.name`): changing the value in the scratch clone changes the rendered text; `npm run lint` (no literal string) passes; the accessible name "Nutrelia" is exposed exactly once | E + S | Role query, scratch diff |
| AC8-02 | The mark is decorative: `aria-hidden="true"`, not focusable, no `<title>` that duplicates the name | A + E | Attribute check |
| AC8-03 | **Gradient from tokens:** the mark's gradient stops resolve to `--logo-a` then `--logo-b` (`#0d9488` to `#0f766e` light, `#2dd4bf` to `#14b8a6` dark), the glyph uses `--logo-ink`; switching theme at runtime changes them without reload; no hex in the file (AC6-01); no inline `style` attribute that a nonce-only CSP would block (CSP console is clean, AC4-04) | E + A | Computed `stop-color` per theme |
| AC8-04 | **Gradient nowhere else:** grep for `linear-gradient`, `radial-gradient`, `bg-gradient`, `bg-linear`, `<linearGradient`, `--logo-a`, `--logo-b`, `from-`/`to-` utilities outside `logo.tsx` and `globals.css` returns nothing; rendered `background-image` of every component other than the mark is `none`. Note: the wireframe page background blobs use `--logo-a` through `color-mix`, which conflicts with "nowhere else" if NUT-15 builds them; recorded for NUT-15 (OQ-11) | A + E | Grep, computed values |
| AC8-05 | **Two logos on one page:** rendered twice (shell and auth page later), with the first hidden by `display: none`: the second still shows its gradient (unique gradient ids per instance, for example `useId`; duplicate SVG ids make the second disappear); no hydration warning | E | Screenshot, console |
| AC8-06 | Contrast and size: glyph on the gradient at least 3:1 (3.74 light worst case, 5.81 dark); text colour from `--text`; single line, not clipped at 200 % zoom, 320 and 1440 px; no horizontal overflow | E | Ratios, metrics |
| AC8-07 | Visual review (M): screenshots of the Logo in light and dark at 360 and 1440 px compared with `.logo` in the wireframe (rounded square mark, 135 degree gradient, "Nutrelia" in 18 px semibold or bold). The mark's glyph and the wireframe's extra glow shadow (`0 0 16px` of `--logo-a`) are not in UX §7 text, so QA asks the ux-expert whether the glow is part of the logo (OQ-11) | M | Screenshots |
| AC8-08 | Usable from a Server Component without a client provider (PRF-07): `logo.tsx` gets its text on the server or as a prop, adds no `NextIntlClientProvider`, and imports nothing from `server/*` | A | Source assertions |

## 11. Cross-cutting checks

### 11.1 Regression and quality loop

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | Full regression on an LF checkout: `npm test` (coverage gate green, includes `src/lib/utils.ts`), `npm run lint`, `npx tsc --noEmit`, `npm run build` (Tailwind 4 and PostCSS build cleanly, no warning about unknown classes), `npm run test:e2e`; NUT-11 and NUT-12 specs present and unchanged in meaning | S + CI | Command output |
| X-02 | NUT-11 lint guard tests (`tests/lint/guards.test.ts`) still catch their probes after Tailwind and the generated components are added (layering, i18n, a11y, no default exports); the generated files are inside the lint scope | A | Green guard tests |
| X-03 | NFR-04 whole-app network check: every page loads with zero third-party requests and zero tracker; no analytics; fonts self-hosted (AC2-01) | E | Request list |
| X-04 | Responsiveness NFR-06: `/` and the 404 page at 320, 360, 768, 1024, 1440 px, light and dark, no page-level horizontal scroll (also at 767 and 1023 px for UX §4.1 "no overlap or clipped text") | E | Metrics |
| X-05 | Accessibility baseline (AX): axe 0 serious and critical on `/`, the 404 page and the render surface at 360 and 1440 px in both themes; NUT-11's structural a11y specs still pass; one `h1`, `lang="en"`, title present | AX + E | Axe results |
| X-06 | Supply chain: lockfile diff shows only the expected packages (AC3-16); `npm audit --audit-level=high` clean; no `postinstall` script added by a new package that is not understood (record); Gitleaks green | CI | Audit, lockfile diff |
| X-07 | Performance record (informational until `nfr.yml` exists): CSS size gzip, JS per route (AC3-18), Lighthouse mobile on the local build (performance, accessibility, best practices), LCP and CLS, no console issue. Tailwind purged unused CSS (record size) | E | Numbers |
| X-08 | Git hygiene: no `node_modules`, `.next` or screenshot artefacts committed; generated shadcn files LF; `.gitattributes` covers `*.css`, `*.tsx`, `*.json` (NUT-12 OQ-11) | S | `git ls-files --eol` |
| EXP-1 | Charter, 45 min: "Break the theme" (rapid OS toggles, corrupt `localStorage`, bfcache, two tabs, print preview, Windows high contrast, browser zoom 200 to 500 %, WCAG 1.4.12 text-spacing bookmarklet on Button, Input, Alert, Card) | E | Session notes |
| EXP-2 | Charter, 30 min: "Break the components" (very long labels, 50 toasts at once, Tooltip on touch emulation, nested forms, disabled plus focus, RTL text in an Input, autofill styling in dark, mobile Safari input zoom at 14 px text) | E | Session notes |
| EXP-3 | Charter, 30 min: "Does it look like the approved design" (side by side with `docs/03-ux/wireframes/nutrelia-screens.html` in both themes at 360 and 1440 px: colours, radius, spacing, type, shadow, focus) | M | Screenshots, findings |

### 11.2 Round-1 fix verification (consolidated fix list, `docs/06-reviews/NUT-14/consolidated.md`)

| Fix | What QA verifies | How |
|-----|------------------|-----|
| A1 (QLT-01, QLT-11) toast focus ring | TO-07 to TO-12, AC7-01 | e2e + source |
| A2 (QLT-02) toast look | TO-01 to TO-06, TO-13, TO-14 | e2e |
| A3 (QLT-03, STD-08, QLT-10) configured `cn` | `cn("text-foreground","text-h2")` keeps both, `cn("text-sm","text-small")` is `text-small`, shadow case; every `ui/*` imports `@/lib/utils`; the package is imported only in `utils.ts`; `utils.ts` carries the explanation | unit (`ac3-components.test.ts`) |
| A4 (QLT-05, SEC-01 a) `no-restricted-imports` | A probe per rule: `sonner` rejected outside `ui/sonner.tsx`, allowed in it; `cn` and `cn/config` rejected outside `lib/utils.ts`, allowed in it; the alias imports pass | lint probe (`lint-guards.test.ts`) |
| A5 (QLT-09 = STD-07) PR body lists `baseColor: "neutral"` | `components.json` says `neutral` (AC3-01); the PR text is checked in phase 2 with `gh pr view 32` | unit + manual |
| B1 (SEC-01 b) bridge failsafe | after importing `begin.ts` without `end.ts`, `createElement` is restored by the next task; `end.ts` restores at once | unit with a fake Document (`bridge-failsafe.test.ts`) |
| B2 (SEC-03) exact CSP violation set | three `style-src-attr` events on three `INPUT` elements, nothing else, on `/dev/components`, both themes | e2e (AC4-04) |
| B3 (SEC-06) provider comment | no `disableTransitionOnChange` as code, and the comment names it and the nonce | unit |
| B4 (QLT-06 = STD-10) typed allow-list | the page names `typeof APP_ENVS`; `npx tsc --noEmit` proves a typo fails | unit + phase 2 |
| B5 (QLT-07) scans | QA's own scans: no `--logo-a/-b` or gradient outside `logo.tsx`/`globals.css` (AC8-04); `components/dev` imports only `ui`, `common`, `lib` and packages (AC-9) | unit |
| B10 (STD-05) `TOAST_DURATION_MS` | exported constant 5000 used by the Toaster; 5 s measured in the browser (TO-13) | unit + e2e |
| B6, B7, B8, B9, B11, B12, B13, B14 | reviewers' re-review (documentation, structure, comments); QA confirms `npm run lint`, `tsc` and the whole suite stay green on the fixed head | phase 2 |

## 12. Checks only Santhosh can do on the Vercel preview (after the fork is synced)

This story changes how the whole preview looks, so it is the first look-and-feel review. Agents have no access to the
protected preview; QA runs the same steps on a local build of the named `master` commit. If the render surface exists
(OQ-1), Santhosh sees every component on one page; if not, only the placeholder home page and the 404 page.

| ID | What Santhosh does | What he should see | AC |
|----|--------------------|--------------------|----|
| H-01 | Open the preview on the laptop and on the phone | Calm teal look: light grey-blue page, deep teal accents, Inter text, readable; the same on phone | AC-1, AC-2 |
| H-02 | Switch the laptop or phone to dark mode (system setting), reload | Dark teal theme appears at once, no white flash while loading | AC-4 |
| H-03 | Press Tab repeatedly on a page with buttons or links | A clear teal outline of about 3 px moves with the focus | AC-7 |
| H-04 | Browser developer tools, Network tab, reload | Every request goes to the preview's own address (no Google fonts, nothing else) | AC-2 |
| H-05 | If the component page exists: look at buttons (four kinds), inputs, checkbox, card, alert, toast, tooltip and the logo in both themes | Matches the approved wireframes; the red (destructive) button is readable in dark mode | AC-3, AC-5, AC-8 |

## 13. Test data and environment

- Node 24, Windows 11 Git Bash locally (line-ending caveat: QA runs on an LF checkout); `ubuntu-latest` in CI; Chromium for
  all E cases, Firefox and WebKit once. No user data and no database are needed by this story's tests (the app boots with
  `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`, and the NUT-12 database URLs from the CI service container).
- Fixtures: the QA token table (`ux-tokens.ts`), colour-pair list, negative strings for the hex check, sentinel-free.
  No real names, addresses or images; the Logo is the only graphic.
- Tools to check at execution: `@axe-core/playwright` (OQ-7), `npx shadcn@latest` (network), Lighthouse (the Chrome
  DevTools audit tool), Docker not needed, `gitleaks` (else CI). Missing tools are reported as tooling gaps.

## 14. Evidence expected in the test report

AC matrix (AC ID, test IDs above, Pass/Fail, evidence); the contrast table with measured ratios next to section 1.1;
mutation proofs for AC5-02 and AC6-03; computed-style dumps for AC1-09, AC2-03, AC3-06, AC7-01, AC8-03; the request
list for AC2-01; console and CSP violation logs for AC4-04 and AC4-06; screenshots (both themes, 360 and 1440 px) for the
render surface and the Logo; full `npm test`, lint, `tsc`, build and `npm run test:e2e` output; Lighthouse and bundle
numbers; defect list (Jira Bug plus GitHub issue); section 12 table with "run by Santhosh / not run" per row.

## 15. Open questions and issues for other roles

| # | To | Item |
|---|----|------|
| OQ-1 | product-owner / scrum-master / developer | **No render surface.** AC-3, AC-7 and AC-8 describe rendered components, but the story creates no page that renders them, and QA may not add production code. Request: a gallery route (for example `/dev/components`, 404 outside `local`, `ci`, `preview`, built only from `ui/` components) showing every component, state, the Logo and the tabular-number utility in both themes. It also lets Santhosh approve the look on the preview. Without it AC-3, AC-7 and AC-8 can be checked only in static markup and on the placeholder pages. |
| OQ-2 | product-owner / ux-expert | AC-3 says Button has "one size", UX §7 also uses `size="icon"` for the round quick-add "+". QA accepts `default` only or `default` plus `icon`; please confirm which is intended and remove `sm`, `lg`, `secondary`, `link` from the CLI output. |
| OQ-3 | ux-expert / product-owner | **Destructive Button in dark fails AA with the shadcn default** (white on `#f87171`, 2.77:1). The wireframe has `--on-error` (`#ffffff` light, `#450a0a` dark, 7.57 and 5.84), but UX §7 and the story's token list omit it, and AC-5's pair list does not name the pair. Please add `--on-error` (and `--calories`) to UX §7 and the AC-5 pair list. QA tests the rendered pair under NFR-05 either way (AC5-04). |
| OQ-4 | ux-expert | Input text: shadcn uses 16 px on phone (`text-base md:text-sm`) to stop iOS Safari zooming on focus, UX allows only 24/18/14/12 px and says inputs are 14 px. Which wins on phone? |
| OQ-5 | ux-expert / developer | shadcn uses `font-medium` (500) for Button, Label and Alert; UX allows weights 400, 600, 700 only. Expect the developer to map these to 600. |
| OQ-6 | ux-expert / developer | (a) Toast duration: UX global rule 5 s, Sonner default 4 s. (b) Dark shadow: UX §7 gives one shadow `rgba(15,23,42,.08)`, the wireframe dark block uses `rgba(0,0,0,.4)`. (c) Some UX §8 contrast decimals do not reproduce (1.1). Confirm the intended values. |
| OQ-7 | solution-architect / developer | `@axe-core/playwright` is not installed. Architecture §11 and the test plan assign axe to "STORY-01.04 on". Add it as a pinned devDependency in this story (or tell QA to do so in a QA-owned change). |
| OQ-8 | ux-expert | Confirm the 44 px to 40 px switch is the 768 px breakpoint of UX §4.1 (QA assumes: below 768 is 44, from 768 is 40). Touch tablets at 768 px and wider then get 40 px, above the 24 px WCAG minimum. |
| OQ-9 | solution-architect | If Inter comes through `next/font/google`, the build downloads it from Google (runtime stays self-hosted). That makes builds depend on Google being reachable from GitHub Actions and Vercel. Accept, or commit the font file (OFL licence) and use `next/font/local`. |
| OQ-10 | solution-architect | `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` and `@tailwindcss/postcss` are pulled in by shadcn and Tailwind 4 but are not named in architecture §11 (which lists "shadcn, Tailwind, Radix, Lucide, next-themes, sonner"). Please record them as approved. |
| OQ-11 | ux-expert | Logo: the wireframe `.logo .mark` has a glow shadow and the page background blobs use `--logo-a`, while AC-8 says the gradient appears nowhere but the logo (and rings later). Confirm the glow is part of the logo and whether blobs are in scope for NUT-15. |
| OQ-12 | developer | If a CSP violation from a shadcn or Radix component forces `style-src-attr 'unsafe-inline'`, record it in the PR and ask the architect to update §8 (the CSP style rule requires both). |
| OQ-13 | product-owner | AC-5 lists only the pairs "named in UX §8". Rendered states outside that list (destructive text, ghost and outline hover, placeholder text, toast and tooltip text) are tested by QA under NFR-05; please confirm that a failure there is in scope for this story rather than a later one. |
| OQ-14 | developer / architect | AC-6 covers hex only. QA recommends the check also flag `rgb()`, `hsl()`, `oklch()` and named colours in components, and QA lists the existing offenders (AC6-06). |

### 15.1 Status of the open questions in version 0.2

| # | Status |
|---|--------|
| OQ-1 | Resolved: `/dev/components` (AC-9) |
| OQ-2 | Resolved by PO assumption 1: one size, no `icon` yet (AC3-05) |
| OQ-3 | Resolved: `--on-error` and `--calories` are in AC-1, the destructive pair is in AC-5; QA still tests the rendered pair (AC5-04) |
| OQ-4, OQ-5 | Resolved by PO: 14 px inputs, weights mapped to 600 |
| OQ-6 | Resolved: 5 s toast, UX shadow in light and wireframe shadow in dark (assumptions 3, 4); the UX 0.7.2 toast look is now specified (section 6a) |
| OQ-7 | Resolved: `@axe-core/playwright` 4.14.1 is installed; QA writes the axe specs |
| OQ-8, OQ-9, OQ-10 | Resolved by assumptions 5, 6, 7 and architecture v1.0.5 §11 |
| OQ-11 | Open for ux-expert: Logo glow (UX 0.7.2 says the glow is part of the logo mark); QA reviews it visually (AC8-07), not in an automated check |
| OQ-12 | Resolved: ADR-007 (`style-src-attr 'unsafe-inline'`, NUT-15) |
| OQ-13 | Resolved: AC-5 text states that a failing rendered state is a defect in this story |
| OQ-14 | Tracked as GitHub #23 (extend the hex check); QA keeps the colour-function guard in `ac6-no-hex.test.ts` |

## 16. Automation map (version 0.2; run on 2026-12-10, results in NUT-14-test-report.md)

Vitest, `tests/acceptance/nut-14/` (picked up by `tests/**/*.test.ts`; helpers are not tests):

| File | Cases |
|------|-------|
| `ac1-tokens.test.ts` | AC1-01 to AC1-06, AC1-10, AC1-11 (QA's own oracle: `ux-tokens.ts`, `css.ts`, `colour.ts`) |
| `ac2-ac4-source.test.ts` | AC2-01 (source), AC2-02, AC2-03 (theme resets), AC2-04, AC2-05 (utility), AC2-06 (scale), AC4-02, AC4-06 (builder), AC4-10 (source), B3 |
| `ac3-components.test.ts` | AC3-01, AC3-02, AC3-04 to AC3-11 (class and markup level), AC3-13, AC3-14 (source), AC3-16, AC3-17 (ignore list), A3, AC7-02 (source), AC1-09 (no shadow steps), AC2-03 (weights) |
| `ac5-contrast.test.ts` | AC5-01, AC5-03, AC5-04 (derived hover states), TO-11, QA-side sensitivity checks (analogue of AC5-02) |
| `ac6-no-hex.test.ts` | AC6-01, AC6-02, AC6-04, AC6-05 (incl. documented limits), AC6-06 |
| `ac7-ac8-ac9-source.test.ts` | AC7-01 (source), AC7-02, AC7-05 (source), TO-06, TO-12, AC8-01 to AC8-05, AC8-08, AC8-04 (grep), AC-9 structure, B4, B5 |
| `lint-guards.test.ts` | A4 |
| `bridge-failsafe.test.ts` | B1 |

Playwright, `e2e/nut-14-qa-*.spec.ts` (Chromium in PRs; the same files run on Firefox and WebKit with `E2E_ALL_BROWSERS=true`, AC4-11):

| File | Cases |
|------|-------|
| `nut-14-qa-toast.spec.ts` | TO-01 to TO-10, TO-13, TO-14, AC3-14, AC5-04 (toast), AC7-01 (toast, action, close) |
| `nut-14-qa-focus-motion.spec.ts` | AC7-01 (every Tab stop, light and dark, plus a link), AC7-02, AC7-03, AC7-04, AC7-05, AC7-06, AC7-07, AC7-08, AC7-09, X-04, WCAG 1.4.12 spacing |
| `nut-14-qa-tokens-theme.spec.ts` | AC1-07, AC1-08, AC1-09, AC2-01 to AC2-06, AC3-06 to AC3-08, AC3-10, AC3-11, AC3-13, AC4-03 (with a sensitivity case), AC4-04 (exact violation set), AC4-05, AC4-06, AC4-07, AC4-09, AC4-10, AC8-03 |
| `nut-14-qa-components.spec.ts` | AC9-01 to AC9-04, AC3-08, AC3-09, AC3-10, AC3-12, AC3-15, AC4-08 (observation, JS off) |
| `nut-14-qa-contrast-a11y.spec.ts` | AC5-04 (every text element, hover states, destructive, tooltip, checkbox graphics), X-05 (axe: no serious or critical, no colour-contrast violation, with toast and tooltip open), AC8-06, AC8-07 and EXP-3 evidence (screenshots attached) |

Phase 2 only, not automatable inside these files: AC3-03 (shadcn CLI provenance, scratch clone), AC5-02 and AC6-03 (mutation of the developer's tests, scratch clone), AC2-07 and AC3-17 (`npm run lint`), AC2-08 (offline build note), AC2-09, AC3-18 and X-07 (Lighthouse and bundle numbers; PRF-03 CLS/LCP waits for the Diary route), X-01 (full regression), X-06 (audit, lockfile), X-08 (line endings), EXP-1 to EXP-3 (exploratory sessions), H-01 to H-05 (Santhosh).

Known gaps found while designing the automation (to report, not to hide): (1) [closed in phase 2: the gallery toast does have a close button, so TO-05 and TO-09 run]; (2) a pixel sample of the ring needs an image library that is not installed, so ring visibility is proved by computed colour, contrast and a geometry clip check; (3) `AC4-07` with an unknown stored theme is an observation (next-themes applies it as a class, recorded by the developer in the PR), not a pass or fail; (4) the 404 branch of `/dev/components` is not reachable on a running server (architecture v1.0.5 §10 UI rule 5).

Developer-owned token tests that QA mutates in phase 2 (AC5-02, AC6-03): `tests/design/tokens-ac1.test.ts`, `tests/design/contrast-ac5.test.ts`, `tests/design/no-hex-ac6.test.ts`, `tests/design/scans-ac8-ac9.test.ts` with the helper `tests/design/token-oracle.ts` (split by AC in `c50c7ec`; QA's own files are under `tests/acceptance/nut-14/` and never import them except `hex-scan.ts`).

## 17. Test corrections made in phase 2 (first run against `c50c7ec`)

Each is a flaw in a QA test that the first execution exposed, not a product change. None weakens a check; the stricter form is kept where one exists.

| Case | What was wrong | Correction |
|------|----------------|------------|
| AC1-03 | Sonner's four variables (`--normal-*`, `--border-radius`) are set in `:root [data-sonner-toaster][data-sonner-theme]` as UX 0.7.2 requires | exact allowance: that one selector, those four names, each must be `var(--token)` of an existing token |
| AC4-10, AC3-10 (source), AC3-14 (order) | matched words in explanatory comments | scan code with comments removed (`source.ts`) |
| B5 | forbade the gallery's own sibling files | siblings `./name` that exist in `src/components/dev` are allowed; anything else relative still fails |
| TO-07, A1 | expected `box-shadow: none` on the focused toast | UX removes only Sonner's focus shadow; the toast keeps its one resting `--shadow`; the check now requires that shadow and no second colour layer |
| B1 | `await import()` let the failsafe microtask run before the first assertion | microtasks held back with a stub, then drained; two new cases (stale failsafe, no nonce) |
| AC6 quoted `url('#a1b2')` | outside the AC wording; the developer's scanner flags it (OBS-1) | QA scanner must be clean; the developer's result is recorded, not asserted |
| AC7-02 | latent ring in `field.tsx` (DEF-004) | exact 3-class allowance plus a strict `it.fails` that turns red when fixed |
| AC3-14 keyboard focus | focus does not pause the Sonner timer (DEF-005) | kept strict, marked `test.fail` |
| Toast Tab order | assumed Undo directly after the toast; the close button comes first | `tabTo` presses Tab until the target has focus |
| AC3-10 size | demanded a 24 px label row | WCAG 2.5.8 as written: each control 24 px or the spacing exception (24 px circle test) |
| AC3-10 stray input | looked before hydration | wait for hydration (Radix drops the hidden input then) |
| AC3-15, AC5-04, AC7-05 tooltip | pointer jump and `focus()` scroll closed the tooltip (Radix closes on scroll and keeps a grace area) | scroll first, leave in steps, wait for hydration |
| AC1-08 / AC8-03 | toggled the class by hand, but next-themes sets an inline `color-scheme` | class toggle checks tokens and Logo; a second case changes the system setting and checks `color-scheme` too |
| AC4-03 sensitivity | DOMContentLoaded came before the stylesheet | delay only scripts and read the first painted body colour |
| AC2-02 | counted `Inter Fallback` (no weight) | the size-adjusted fallback face is excluded |
| 1.4.12 spacing | flagged checkboxes (no text) | only elements that hold text |
| AC3-15, AC5-04, AC7-05, X-05 tooltip on CI (Linux) | one `focus()` left the tooltip closed or closed it again after a late scroll (first CI runs, 2026-12-10) | `openTooltipByFocus` retries blur/scroll/focus until the tooltip exists; contrast case measures only opaque samples |
