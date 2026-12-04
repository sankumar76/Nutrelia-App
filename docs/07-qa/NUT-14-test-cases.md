# Test Cases: NUT-14 / STORY-01.04 Design tokens and base components (DS-01 part 1)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (design only, no code; written while NUT-12 is in development) |
| Story | NUT-14, branch `feat/NUT-14-design-tokens-components`, ACs AC-1..AC-8 (Jira is the source of the ACs), blocked by NUT-11 (Done); blocks NUT-13, NUT-15, NUT-17 |
| Based on | `docs/03-ux/ux-spec.md` §7 (tokens, components), §8 (accessibility), §4.1 (responsive), §6 global rules; `docs/03-ux/wireframes/nutrelia-screens.html` `:root` block (the exact token names, see 1); ADR-005; architecture §4 C01, §7 NFR-04/05/06/10, §8 (CSP style rule), §10 (strings on the client, PRF-07), §11, §13; PRD NFR-04, NFR-05, NFR-06, NFR-07, NFR-10 |
| Builds on | `docs/07-qa/NUT-11-test-cases.md` (security headers and CSP specs, a11y basics, lint guards, coverage gate); `docs/07-qa/NUT-12-test-cases.md` (scratch-clone method, mutation checks) |
| Next step | Automate and execute in the review wave once the story is In Review; results go to `docs/07-qa/NUT-14-test-report.md`. This is the first UI story: the customer-visible look of Sprint 1 (Santhosh approves palette B "Calm Teal" through it) |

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
  (`E_ALL_BROWSERS=true`; NFR-07 and Tailwind 4 needs modern CSS), files `e2e/nut-14-ac<n>-*.spec.ts`; AX = axe via
  `@axe-core/playwright` (not installed, OQ-7); S = scripted check in a scratch clone of the branch head under the
  scratchpad, never committed on the developer's branch; M = QA visual review with screenshots in both themes at 360 and
  1440 px; H = a check only Santhosh can do on the preview (section 12).
- **Render surface (OQ-1, decides what E can do).** AC-3, AC-7 and AC-8 need a page that renders every component and the
  Logo. The story creates none (the home page is a placeholder). **ASSUMPTION used for the E cases:** a gallery route
  (for example `/dev/components`, gated like `/dev/outbox`) exists and renders every component, state and utility. If
  it does not, the E cases that need it fall back to (a) static markup in A and (b) the home page, the 404 page and
  elements QA injects into a real page, and those cases are reported as "not verified in a browser".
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
| AC1-05 | **shadcn mapping (AC):** `--primary` is `var(--brand)`, `--ring` is `var(--brand-ink)`, `--radius` is 12 px (`12px` or `0.75rem` accepted), and every `--sidebar-*` variable is an alias of a `--nav-*` token: `--sidebar` to `--nav-bg`, `--sidebar-foreground` to `--nav-text`, `--sidebar-accent` to `--nav-active-bg`, `--sidebar-accent-foreground` to `--nav-active-text`, `--sidebar-border` to `--nav-border`, `--sidebar-primary` to `--nav-cta-bg`, `--sidebar-primary-foreground` to `--nav-cta-text`, `--sidebar-ring` to `--brand-ink`. Aliases, not copied hex | A | Mapping table |
| AC1-06 | **Other shadcn variables (QA expectation from UX §7 usage, a deviation is a finding, not a failure):** `--background` to `--bg`, `--foreground` to `--text`, `--primary-foreground` to `--on-brand`, `--muted-foreground` to `--text-2`, `--destructive` to `--error`, `--destructive-foreground` (if used) to `--on-error`, **`--input` to `--field-border`** (the UX input border; shadcn's default `--input` is a pale border that would break the 3:1 rule), `--border` to `--border`, `--card` and `--popover` to a surface token | A | Mapping table |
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
| AC3-01 | `components.json` has exactly the ADR-005 values: `rsc` true, `tsx` true, `tailwind.css` `src/app/globals.css`, `baseColor` `slate`, `cssVariables` true, `iconLibrary` `lucide`, aliases `components`, `ui`, `lib`, `hooks`, `utils` as listed in the story | A | Parsed file |
| AC3-02 | Files exist with named exports: `button`, `input`, `label`, `checkbox`, `card`, `alert`, `form`, `skeleton`, `sonner`, `tooltip` under `src/components/ui/`; `src/lib/utils.ts` exports `cn`; `cn` has unit tests that keep **per-file 80 % line coverage** (the gate covers `src/lib/**` per file, so an untested `utils.ts` fails `npm test`); the coverage config is not loosened or the file excluded | A + S | File list, coverage table |
| AC3-03 | **Only through the CLI:** in the scratch clone `npx shadcn@latest diff` (or `view` and a file compare) shows the generated files differ from the registry only by token or accessibility edits; the PR lists those edits (ADR-005). Hand-written lookalikes, copied files with changed structure, or components not in the list found in `components/ui` are findings | S | CLI output, PR note |
| AC3-04 | **Button variants exactly four:** the `cva` config has `default`, `outline`, `ghost`, `destructive` and no other (`secondary`, `link` removed); the TypeScript props reject others: a scratch file with `<Button variant="secondary" />` and `variant="link"` fails `npx tsc --noEmit` (`@ts-expect-error` fixture proves it) | A + S | Parsed config, `tsc` failure |
| AC3-05 | **One size:** the story says one size; UX §7 also names `size="icon"` for the round "+" quick-add. Assert sizes are `default` only, or `default` plus `icon` if the developer follows UX; any `sm` or `lg` fails. Record which; OQ-2 | A | Parsed config |
| AC3-06 | **Heights:** rendered Button and Input are 44 px high below 768 px and 40 px from 768 px, at widths 360, 767, 768, 1023, 1024, 1440 (the 767/768 pair is the boundary; ASSUMPTION the phone/website switch is the UX 768 px breakpoint, OQ-8); `min-height` rather than a fixed `height`, so larger text or text-spacing overrides (WCAG 1.4.12: line height 1.5, letter spacing 0.12 em, word spacing 0.16 em) do not clip the label | E | Heights per width |
| AC3-07 | **Variant look from tokens:** `default` is solid `--brand` with `--on-brand` text and `--brand-hover` on hover (no gradient); `outline` has a `--field-border` border and `--brand-ink` text; `ghost` has no border; `destructive` uses `--error` with `--on-error` (or other AA text). Computed colours compared with the tokens in light and dark. Disabled: opacity 0.5, not focusable, `pointer-events` none | E | Computed colours |
| AC3-08 | Input: type, value and `aria-invalid="true"` styling use `--error` for the border; border is `--field-border` at rest (1 px or more, AC1-06 `--input`); text 14 px; disabled 50 %; placeholder is not the only label (documented usage) | E | Computed values |
| AC3-09 | Label: `htmlFor` association (clicking the label focuses the input; the input's accessible name equals the label text) | E | Role query by name |
| AC3-10 | Checkbox: Space toggles, `aria-checked` and form value follow; the clickable area including its label is at least 24 by 24 CSS px (WCAG 2.5.8; UX target 40/44 px applies to the label row); checked state has 3:1 against its surround; the Radix hidden input inside a `<form>` does not produce a CSP violation (AC4-06) | E | Interaction log |
| AC3-11 | Card and Alert: structure (title, description, content); Alert has `role="alert"` (or documented live-region), an icon with an accessible name or `aria-hidden`, default and destructive variants readable in both themes; Card padding and radius per AC1-09 and AC2-06 | A + E | DOM, computed values |
| AC3-12 | **Form:** `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormDescription`, `FormMessage` with react-hook-form and Zod. A rendered form with one invalid field after submit: input has `aria-invalid="true"`, `aria-describedby` lists the description and the message ids, the message text is shown, the first invalid field receives focus (UX global "Error" rule), the message is announced (`role="alert"` or live region, UX §8 Forms). Note: shadcn has been moving from `Form` to `Field`; if the CLI no longer offers `form`, record the substitute and ask the architect (story Risks) | E + A | DOM, focus target |
| AC3-13 | Skeleton: renders a plain block with the token surface colour, no text content, hidden from assistive tech or inside a region marked `aria-busy`; shimmer is a CSS animation (so AC-7 can switch it off) | A + E | Markup, computed animation |
| AC3-14 | **Sonner toast:** `Toaster` is mounted once in the root layout; a toast appears in a polite live region, uses tokens, auto-dismisses after 5 s (UX global rule, default is 4 s; OQ-6), pauses while hovered or focused (UX A-07), has a keyboard-reachable close or action, and is **styled** (position fixed, readable). Sonner injects its CSS at runtime: with the nonce-only `style-src` that injection can be blocked, giving an unstyled toast and a CSP violation; this case is the check (see AC4-06) | E | Screenshot, violations |
| AC3-15 | **Tooltip:** opens on hover and on keyboard focus, closes with `Esc` and on blur, `role="tooltip"` with `aria-describedby` on the trigger, content never the only carrier of key information (UX §8), works with reduced motion; on touch the trigger still works without the tooltip | E | Interaction log |
| AC3-16 | Dependencies and licences: new packages are exact-pinned and limited to what the CLI needs (Radix, `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` or successor, `tailwindcss`, `@tailwindcss/postcss`, `next-themes`, `sonner`, `react-hook-form`, `@hookform/resolvers`); each is MIT/ISC; `npm audit --audit-level=high` clean; the `shadcn` CLI is **not** a dependency; names not listed in architecture §11 (`class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`, `@tailwindcss/postcss`) are reported to the architect as an implicit approval question (OQ-10) | S + CI | `npm ls --depth=0`, audit |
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
| AC4-06 | **CSP not weakened:** production `script-src` has no `'unsafe-inline'`; `style-src` has no `'unsafe-inline'`; `style-src-attr` is absent unless the PR and architecture §8 record the relaxation, in which case it is exactly `'unsafe-inline'` and nothing else changed (`style-src-elem`, `script-src`, `default-src` never relaxed). Violations to look for on the render surface: Sonner's runtime `<style>` (no nonce), the Radix checkbox hidden input and other server-rendered `style="..."` attributes, next-themes' runtime style used to disable transitions. NUT-11 specs `e2e/security-headers.spec.ts` and `e2e/nut-11-ac8-headers-extended.spec.ts` pass unmodified | E | CSP text, violation log |
| AC4-07 | Stored choice: `localStorage.theme = "dark"` with an OS in light shows dark; `"light"` with dark OS shows light; an invalid value (`"purple"`) falls back to the system theme; `localStorage` blocked (access throws) leaves the page rendering with the system theme and no uncaught error | E | Class per case |
| AC4-08 | JavaScript disabled with an OS in dark: record what happens (expectation: readable light page; no dark fallback because the theme is class based; add a media-query fallback only if the architect wants one). Observation, not failure | E | Screenshot |
| AC4-09 | Edge: back/forward cache restore and a second tab open while the OS theme changes both end up with the right theme; rapid toggling 20 times leaves the class and `color-scheme` consistent | E | Final state |
| AC4-10 | The root layout stays dynamic (`await connection()` unchanged, nonce read from the request header), the page does not expose `x-nonce` as a response header (NUT-11 AC6-13), and PRF-07 holds: no `NextIntlClientProvider` in the root layout and the HTML of `/` does not contain unrelated `en.json` strings (for example "We could not find the page" on the home page) | E + S | Header dump, text search |
| AC4-11 | Cross-browser, once by QA (all three engines): theme follows the scheme, font loads from `/_next`, tokens resolve, no console error; Tailwind 4 needs modern CSS (`@layer`, `@property`, `color-mix`), so a broken WebKit or Firefox render is a Sev-2 (NFR-07: latest two of Chrome, Edge, Safari/iOS, Firefox) | E | Three green runs, screenshots |

## 7. AC-5 Token contrast test (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **QA contrast calculator** (own implementation of the WCAG formula, alpha composited over the underlying surface) run against the **built `globals.css`** values for every UX §8 pair in light and dark: body text, secondary text, link, primary button text (rest and hover), input border (3:1), focus ring (3:1 against `--bg`, `--surface-solid`, `--surface-2`), table header text, nav text, nav muted, nav active, nav CTA, status words on `--bg`, `--surface-2`, `--band-bg`, `--foot-bg`, and on `--zebra` and `--row-hover` composited; macro colours (3:1 as graphics); logo ink on both logo colours. Expected: all pass, with the values in 1.1 | A | Table of ratios |
| AC5-02 | **Developer's test is not vacuous (mutation, scratch clone):** (a) lower dark `--text-2` to a value under 4.5:1, (b) set light `--field-border` to `#cbd5e1` (about 1.4:1), (c) change a dark-only token while light stays valid, (d) remove one pair from the list: the developer's `tests/design/tokens.test.ts` fails for (a), (b), (c) naming the pair and theme; restored, it passes. The test reads both `:root` and `.dark`, handles `rgba` tokens, and reports ratios | S | Failing and passing runs |
| AC5-03 | The test fails loudly if `globals.css` cannot be parsed or a referenced token is missing (no silent pass on `undefined`), and it asserts the number of pairs checked (> 0) | A | Assertion on count |
| AC5-04 | **Rendered contrast (E, plus axe `color-contrast`, 0 violations):** computed text colour against the effective background for every component and state on the render surface, both themes: Button four variants at rest and hover, Input text and border, Label, Checkbox border and checked mark, Card text, Alert default and destructive, Tooltip, toast, Logo text. **The destructive Button in dark must be at least 4.5:1** (shadcn default white on `#f87171` is 2.77); hover colours are tested as rendered (shadcn's `hover:bg-primary/90` blends with the page; the UX token is `--brand-hover`). Sev-2 if rendered text fails WCAG 2.2 AA (NFR-05) even though AC-5's token list passes | E + AX | Ratios per element |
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
| AC6-05 | **False positives (error guessing):** a naive `#[0-9a-fA-F]{3,8}` matches URL fragments and entities that later stories will contain: `href="#add-food"` (matches `#add`), `#accessibility` (`#acce`), `#a11y`, `#decimal`, `#face`, `#main-content` (not a match), HTML entities `&#39;` and `&#x27;`, SVG `url(#a1b2)`, and comments such as `issue #1234`. Expected: either not flagged, or the developer documents the rule. If anchors like `#add-food` are flagged, that is a Sev-3 test defect, because NUT-15 adds a skip link and later screens use anchors | A | Table of inputs and results |
| AC6-06 | **Colours that are not hex** (record, not an AC failure): `rgb(`, `rgba(`, `hsl(`, `oklch(`, `color-mix(`, named colours, `text-white`, `bg-black/50`, `bg-[rgb(1,2,3)]`, URL-encoded `%23fff` inside a data URI. QA lists every hard-coded non-token colour in the real code base in the report (expected: `text-white` on the destructive Button; AC5-04) and recommends extending the check to colour functions and named colours | A | Offender list |
| AC6-07 | Runs in CI inside `npm test` (Vitest `include` covers `tests/**/*.test.ts`) and appears in the job log; a deleted or skipped test fails the gate (NUT-11 coverage and guard tests unchanged) | CI | Log line |

## 9. AC-7 Focus ring and reduced motion (P1 for focus)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | **Focus ring on every focusable component:** Tab to each of Button (four variants), Input, Checkbox, tooltip trigger, toast action and close, links: computed `outline-style` solid, `outline-width` 3px, `outline-offset` 2px, `outline-color` equal to `--brand-ink` (`rgb(15, 118, 110)` light, `rgb(45, 212, 191)` dark). A pixel sample of a screenshot around the element shows the ring colour (so it is not clipped by an `overflow: hidden` parent) | E | Computed values, pixel sample |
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
