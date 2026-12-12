# ADR-007: Allow inline style attributes (`style-src-attr 'unsafe-inline'`) for shadcn/Radix primitives

| Field | Value |
|-------|-------|
| Status | Accepted |
| Date | 2026-12-05 |
| Deciders | solution-architect (architecture §8 requires this ADR before the relaxation can merge) |
| Related | NFR-03, NFR-05, NFR-07; ADR-005; architecture §8 (CSP style rule); GitHub [#33](https://github.com/sankumar76/Nutrelia-App/issues/33) item 1, [#13](https://github.com/sankumar76/Nutrelia-App/issues/13); NUT-14 (PR #32), NUT-15, NUT-17 |

## Context
The production CSP is `style-src 'self' 'nonce-…'` with no `'unsafe-inline'` (`src/lib/security-headers.ts`, NUT-11).
A nonce cannot be put on a `style="…"` attribute, so the browser blocks every attribute that comes in the server HTML.
Styles that React sets in the browser go through the CSSOM (`element.style`), and the CSP does not block those.

NUT-14 found that the Radix Checkbox (`radix-ui` 1.8.2, `@radix-ui/react-checkbox` 1.4.2) server-renders a hidden
"bubble" `<input type="checkbox">` with
`style="position:absolute;pointer-events:none;opacity:0;margin:0;transform:translateX(-100%)"`. Radix renders it
during SSR whatever the context (`isFormControl` is `true` until the control mounts), then keeps it after hydration
only when the checkbox sits inside a `<form>`. Reading the source (index.mjs lines 42-45 and 260-292) shows what
happens when the CSP blocks that attribute:
- outside a form, a native checkbox may show for a moment before hydration and is then removed (the `/dev/components` case);
- **inside a form, the input stays in the DOM, visible and clickable.** React does not re-apply style values that
  have not changed when it hydrates, so the blocked values are never applied. The registration consent checkbox
  (S2 PROF-03 and the consent notice enabler; not NUT-17, which has no checkbox per AS-SM-05; wording corrected
  2026-12-11, architecture v1.0.7) sits in a form, so users would see a second native checkbox next to it.

This is read from the source and has not been checked in a browser. QA checks it (Verification).

The same pattern exists in other primitives that v1.0 needs. Their hidden form inputs carry inline styles: RadioGroup
(onboarding, TGT-07 Lose option, S2/S3), Switch, Select and Slider. Their `VisuallyHidden` helper does the same. The
shadcn `sidebar` (C01 shell, NUT-15) sets `--sidebar-width` through a server-rendered `style` attribute. Replacing each
of these by hand is ADR-005's rejected Option C.

## Decision Drivers
- NFR-03: keep `script-src` strict. An XSS route through styles must not open up.
- NFR-05: native and Radix accessibility must keep working; no hand-built focus or keyboard logic.
- ADR-005: components come from the CLI; local edits only for tokens, accessibility or CSP fixes.
- Simplicity: one policy for every page. No per-component workarounds that each need their own review.
- NFR-07 browsers (latest 2 of Chrome, Edge, Firefox, Safari) all support CSP Level 3 `style-src-attr`.

## Considered Options
### Option A: `style-src-attr 'unsafe-inline'` (attributes only)
- Pros: fixes every current and future Radix or shadcn case at once. It is a one-line change in
  `buildContentSecurityPolicy`. `<style>` elements (`style-src-elem`, falling back to `style-src`) stay nonce-only, and
  `script-src`, `default-src`, `img-src`, `font-src` and `connect-src` do not change.
- Cons: an attacker who can inject HTML could also add style attributes. That still needs an HTML injection point,
  and React escapes all output (no `dangerouslySetInnerHTML`, §8). A style attribute cannot run script in a current
  browser and cannot use selectors. Any `url()` it loads is limited by `img-src 'self' blob: data:` and
  `font-src 'self'`, so it cannot send data to another origin. What is left is UI redressing on a page that already
  has an injection bug.
- Cost / effort: about 0.5 h, plus updating the tests that pin the CSP string.

### Option B: native `<input type="checkbox">` in `ui/checkbox.tsx` (and later native radio, switch, select)
- Pros: no relaxation. Native controls are fully accessible and work without JavaScript.
- Cons: it fixes only the checkbox. RadioGroup, Switch, Select, Slider and the Sidebar each need their own rewrite
  and their own a11y re-test. This is ADR-005 Option C, rejected for its accessibility risk. It also drifts from the
  approved UX mapping and from CLI updates.
- Cost / effort: about 1 day for the checkbox, then a similar amount for each later component.

### Option C: render affected primitives only on the client (`next/dynamic` with `ssr: false` or a mounted gate)
- Pros: no relaxation. Styles set after mount go through the CSSOM.
- Cons: the control appears late, causing layout shift and a flash on the sign-up form. The form fails without
  JavaScript. Every use site has to remember the wrapper, and the Sidebar cannot be deferred that way.
- Cost / effort: small per component, but the cost recurs and the errors are easy to make.

### Option D: keep the block and re-hide the bubble input with a stylesheet rule
- Pros: no relaxation.
- Cons: each blocked attribute still logs a CSP violation (AC-4 "no console errors" fails). It depends on private
  Radix markup, and the Sidebar's CSS variables cannot be expressed this way.

## Decision
Use **Option A**. In production, the CSP gains exactly one directive: `style-src-attr 'unsafe-inline'`.
- `style-src` stays `'self' 'nonce-…'`. No `style-src-elem` directive is added (it falls back to `style-src`).
  `script-src`, `default-src` and the other directives do not change. Development keeps its current `style-src`, and
  the same `style-src-attr` is added there too, so both environments use one policy shape.
- **Never add a nonce or a hash to `style-src-attr`.** Under CSP rules, either one makes the browser ignore
  `'unsafe-inline'`, and the attributes would be blocked again.
- **Named components (architecture §8 rule):** the Radix hidden form inputs (Checkbox, RadioGroup, Switch, Select,
  Slider), Radix `VisuallyHidden`, and the shadcn `sidebar` CSS-variable wrapper. Any other CLI component that needs a
  style attribute is covered and is listed in the PR. No new ADR is needed for it.
- **App code still prefers classes.** In our own components, a `style` prop is allowed only for computed numbers or
  CSS custom properties (for example a ring percentage as `--value`), never for a string that comes from user input or
  from the database. Reviewers raise a Major finding for a `style` value built from user data.
- The NUT-14 local edit that replaced the Checkbox Indicator with an icon may stay. It is not reverted.

**When it lands:** in the first commit of **NUT-15** (STORY-01.05, next in sprint order), because its shadcn Sidebar
is the first affected component on a page outside `/dev`. If NUT-17 starts first, the change goes there instead.
NUT-14 does not change its CSP.

## Consequences
- Positive: Radix and shadcn components work as designed (focus, forms, no visible stray inputs). There is one
  policy, `script-src` stays strict, and the per-component CSP stop rule in §8 is no longer needed.
- Negative / trade-offs accepted: style attributes are no longer a second line of defence against HTML injection.
  The residual risk (UI redressing after an injection bug) is low, because React escapes output and `img-src`,
  `font-src` and `connect-src` stay `'self'`.
- Follow-up actions (with owners):
  - developer (NUT-15): add the directive in `src/lib/security-headers.ts` and update `security-headers.test.ts`.
    In `e2e/nut-14-design-tokens.spec.ts`, the CSP must now contain exactly `style-src-attr 'unsafe-inline'` (it
    currently checks that the CSP does not contain `style-src-attr`), and the gallery console check must allow zero
    violations.
  - qa-engineer: update the NUT-11 CSP acceptance and e2e assertions in the same PR. Add the hydration check below.
  - reviewer-security: check that the diff adds no other source and that `style-src` still has no `'unsafe-inline'`
    in production.
  - solution-architect: remove the `style-src-attr` item from #13.

## Verification
- Unit: `buildContentSecurityPolicy({ isDevelopment: false })` contains `style-src-attr 'unsafe-inline'`. `style-src`
  is exactly `'self' 'nonce-…'`, and `script-src` is unchanged.
- e2e (Chromium in PRs, all three browsers on `master`): `/dev/components` and every later page with a checkbox, radio
  or sidebar log zero CSP violations.
- e2e (QA, NUT-15 or NUT-17, whichever lands the change): for a checkbox inside a `<form>`, Radix's hidden
  `input[aria-hidden="true"]` has computed `opacity: 0` and `position: absolute`. This proves the attribute applies.
  Without this ADR, the same check would fail; that confirms the source reading in Context.
- Review date: if Radix or shadcn stop server-rendering style attributes, revisit this decision and remove the
  directive.
