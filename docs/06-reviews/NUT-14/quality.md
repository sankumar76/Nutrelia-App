# Review Report — NUT-14 (STORY-01.04) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | `2d8960de272fa4d4dcfd976e054686b616445d5f` |
| Date | 2026-12-05 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The token layer, Button, theme, CSP handling and the tests behind AC-1, AC-5 and AC-6 are well built. The token test compares against a typed-in oracle and includes mutation checks and a file-count guard, which is the right approach. Three defects stop the story, and all three come from cascade or merge rules that the current tests do not exercise:
- **(1)** Sonner's own unlayered CSS overrides the global focus ring, so the toast and its Undo action do not meet AC-7.
- **(2)** The toast token variables in `globals.css` have lower specificity than Sonner's theme rules, so the toast renders in Sonner's own colours, 8 px radius and system font.
- **(3)** The `cn` helper treats the new type-scale classes (`text-h1/h2/body/small`) as text colours, so it silently removes colour classes when later stories compose components.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 1 |
| Major | 2 |
| Minor | 6 |
| Info | 3 |

## Checks Run
Read-only, per the brief: no build, unit, e2e or coverage run (QA runs them). The developer's results in the PR body (578 unit tests and 75 e2e tests passed, lint, tsc and build exit 0) are **reported, not verified** by this review.

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff and changed files | `git diff origin/master...origin/feat/NUT-14-design-tokens-components`; full read of all 41 changed files' source and tests | — |
| Sonner CSS cascade | `node_modules/sonner/dist/styles.css` and `index.mjs` (`__insertCSS` appends `<style>` to the **end** of `<head>`, unlayered) | `[data-sonner-toast]{outline:none}`, `[data-button]{outline:none}`, `[data-sonner-toaster][data-sonner-theme='light'\|'dark']{--normal-bg:#fff\|#000 …}` (specificity 0,2,0), `[data-sonner-toaster]{font-family:ui-sans-serif…;--border-radius:8px}` |
| Built CSS layering | `.next/static/chunks/19xf6apmcws2q.css` (existing build at 2d8960d) | `:focus-visible{outline:3px …}` is inside `@layer base`; `[data-sonner-toaster]{--normal-bg:var(--text)…}` is unlayered at specificity 0,1,0 |
| `cn` merge probe | `node -e "import { cn } from 'cn'; …"` (read-only) | `cn("text-foreground","text-h2")` → `"text-h2"`; `cn("text-primary-foreground text-sm","text-small")` → `"text-sm text-small"` |
| Contrast probe | WCAG formula (node) | dark `--brand-ink` on `--text` (inverted toast) = **1.70:1**; light = 3.26:1 |

## AC Conformance

| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 tokens once, light and dark, shadcn mapping, radius 12 | `src/app/globals.css:18-177` | `tests/design/tokens.test.ts:123-187` (oracle values, declared once, aliases, removed tokens) | **Pass** |
| AC-2 Inter self-hosted, 24/18/14/12, 3 weights, tabular, spacing | `layout.tsx:16-22`, `globals.css:21-39,190-221,307-309` | e2e `font`, `type scale and tabular` | **Pass with comments**: the spacing scale is not enforced (QLT-08); the toast is not in Inter (QLT-02) |
| AC-3 base components through the CLI, Button 4 variants, 1 size, destructive `--on-error` | `src/components/ui/*` | `button.test.tsx`, e2e heights, toast, tooltip | **Pass with comments**: `form` → `field` substitute awaits the architect (#33); toast styling misses the tokens (QLT-02) |
| AC-4 system theme, no flash, no CSP or console errors | `theme-provider.tsx`, `layout.tsx:32-44`, `style-nonce/*`, `zod-config.ts` | e2e theme ×2 schemes, no-flash, nonce on inline scripts, strict CSP | **Pass** (code review; QA runs the e2e). The known `style-src-attr` from the Radix checkbox is recorded in #33 |
| AC-5 contrast pairs + destructive pair; rendered AA failures are defects | tokens | `tokens.test.ts:320-362`, e2e button contrast, axe | **Pass at token level.** The toast is not measured, and the inverted-toast focus ring would fail in dark (QLT-11) |
| AC-6 no hex outside `globals.css` | `tests/design/hex-scan.ts` | `tokens.test.ts:372-434` | **Pass** |
| AC-7 3 px `--brand-ink` outline with 2 px offset on **any** focusable component; reduced motion | `globals.css:348-363` | e2e `:286-333` (first Tab stop only) | **FAIL (partial)**: toast and toast action (QLT-01); the test covers one element (QLT-07) |
| AC-8 Logo gradient `--logo-a/-b`, text "Nutrelia", gradient nowhere else | `common/logo.tsx` | `logo.test.tsx`, e2e stops | **Pass**: "nowhere else" is not tested (QLT-07) |
| AC-9 `/dev/components` with every state, env gate, 404 otherwise | `app/dev/components/page.tsx`, `components/dev/*` | `page.test.tsx`, e2e gallery | **Pass**: the 404 branch is reachable only with a mocked env, because no other valid `APP_ENV` exists yet (#33 item 5); typing gap (QLT-06) |

## Findings

| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Critical** | `src/app/globals.css:348-351`; `src/components/ui/sonner.tsx:26-38` | AC-7, NFR-05 (WCAG 2.4.7 / 1.4.11), UX §8 "Undo reachable with Tab" | The global ring sits in `@layer base`. Sonner injects unlayered CSS with `[data-sonner-toast]{outline:none}` and `[data-sonner-toast][data-styled='true'] [data-button]{outline:none}`, and unlayered rules beat layered ones whatever their specificity. The toast (`tabIndex=0`) and its action button instead get a `0 0 0 2px rgba(0,0,0,.4)` (or `.2`) box-shadow. On Sonner's dark toast (`#000`) that ring is invisible; on the light toast it is under 3:1. | Keyboard users cannot see focus on the Undo action that the diary delete flow depends on (LOG-UI-04). The story's own AC-7 is unmet, and AC-5 counts a rendered AA failure as a defect in this story. | Add an **unlayered** rule in `globals.css` that beats Sonner's specificity: `:root [data-sonner-toaster] [data-sonner-toast]:focus-visible, :root [data-sonner-toaster] [data-sonner-toast] [data-button]:focus-visible, :root [data-sonner-toaster] [data-sonner-toast] [data-close-button]:focus-visible { outline: 3px solid var(--brand-ink); outline-offset: 2px; box-shadow: none; }`. Agree the ring colour on the inverted toast with ux-expert (QLT-11). **Test:** e2e that shows a toast, Tabs or focuses `[data-sonner-toast] [data-button]` and asserts `outlineStyle/Width/Offset/Color` in light and dark (QA case AC7-01 already lists "toast action and close"). |
| QLT-02 | **Major** | `src/app/globals.css:367-373`; `src/components/ui/sonner.tsx:18-20` | UX §7 (one radius, tokens), AC-2 (Inter), AC-3 / QA AC3-14 "uses tokens" | Upstream shadcn sets `--normal-bg` and the other toast variables through an inline `style` on the Toaster, which beats any selector. The CSP edit moved them to `[data-sonner-toaster]` (0,1,0). Sonner's `[data-sonner-toaster][data-sonner-theme='light'\|'dark']` (0,2,0) overrides `--normal-bg/-text/-border` with `#fff`/`#000`/grays. Sonner's own `[data-sonner-toaster]{font-family:…;--border-radius:8px}` has equal specificity and is appended later, so it wins too. The block is dead code, and its comment ("an inverted toast on the one radius") is not what renders. | Every toast in the app (saves, Undo, errors) ignores the design system: wrong colours, 8 px corners, system font. Later stories will inherit this and assume it works. The e2e "toast is styled" check only asserts `position: fixed`, so it cannot catch this. | Raise the specificity above Sonner's: `:root [data-sonner-toaster][data-sonner-theme] { --normal-bg: …; --normal-text: …; --normal-border: …; --border-radius: var(--radius); font-family: var(--font); }` (0,3,0). The alternative is `toastOptions.classNames` with token utilities. **Test:** e2e asserting the computed `backgroundColor`, `borderRadius` (`12px`) and `fontFamily` (`/Inter/`) of `[data-sonner-toast]` in both themes, plus the rendered text contrast of the toast (QA AC5-04). |
| QLT-03 | **Major** | `src/lib/utils.ts:1`; `src/app/globals.css:196-204,233-234`; every `src/components/ui/*.tsx` (`import { cn } from "cn"`) | Correctness of the shared composition helper; NFR-05 | `cn` (shadcn-ui/cn, zero-config) does not know the custom theme. It classifies `text-h1`, `text-h2`, `text-body` and `text-small` as **text colours** and `shadow-elevated` as unknown. Verified: `cn("text-foreground","text-h2")` → `"text-h2"` (colour dropped); `cn("text-primary-foreground text-sm","text-small")` → `"text-sm text-small"` (colour dropped, two sizes kept, so the CSS source order decides the size). | The first later story that writes `<Button className="text-small">` or `<CardDescription className="text-body">` loses the component's text colour. That gives wrong-colour text, possibly below AA, with no error. No current call site triggers it, but this story defines both the type-scale API and the helper. | Configure the helper once and route components through it: `import { createCn } from "cn/config"; export const cn = createCn({ extend: { classGroups: { "font-size": [{ text: ["h1", "h2", "body", "small"] }], shadow: [{ shadow: ["elevated"] }] } } });` in `src/lib/utils.ts`. Change the `ui/*` imports to `@/lib/utils` (the `components.json` `utils` alias, a lint/type-only edit). **Test:** in `utils.test.ts`, assert `cn("text-foreground","text-h2") === "text-foreground text-h2"` and `cn("text-sm","text-small") === "text-small"`. |
| QLT-04 | Minor | `src/components/ui/tooltip.tsx:20-22`; `src/components/dev/gallery-feedback.tsx:28` | Design / maintainability | `TooltipProvider` was correctly taken out of the root layout (it costs about 30 KB), but `Tooltip` still requires a provider ancestor, and none exists app-wide. The next story that uses `<Tooltip>` without adding a provider gets a runtime throw ("`Tooltip` must be used within `TooltipProvider`") on that page. | A latent crash for later stories, enforced only by a PR note. | Wrap the provider inside `Tooltip` (the upstream shadcn v4 pattern: `<TooltipProvider><TooltipPrimitive.Root …/></TooltipProvider>`). The cost stays scoped to pages that use a tooltip, and callers need nothing extra. **Test:** `renderToStaticMarkup(<Tooltip><TooltipTrigger>x</TooltipTrigger></Tooltip>)` does not throw. |
| QLT-05 | Minor | `src/components/ui/sonner.tsx:4-9`; `src/lib/zod-config.ts:6`; `src/components/dev/gallery-form.tsx:3` | Maintainability (hidden ordering contracts) | Two correctness rules exist only as comments. (a) Nobody may import from `"sonner"` except `ui/sonner.tsx`, or the nonce bridge no longer brackets the module's evaluation. (b) Every client module that builds a Zod schema must import `@/lib/zod-config` first. | Breaking either rule brings CSP violation reports back on whichever pages QA's e2e does not visit. | Add ESLint `no-restricted-imports`: block `"sonner"` everywhere except `src/components/ui/sonner.tsx`. Then either add a `@/lib/zod` module (`import "./zod-config"; export { z } from "zod";`) and restrict direct `"zod"` imports in `src/components/**` and `src/app/**/*.tsx`, or import `zod-config` once from a root client module. **Test:** the lint run fails on a fixture import. |
| QLT-06 | Minor | `src/app/dev/components/page.tsx:18,25` | AC-9, type safety | `GALLERY_ENVS: readonly string[]` repeats values from `APP_ENVS` without the type link, so a typo (`"previw"`) compiles and silently gives 404 on the preview. Also, an `APP_ENV` outside the schema makes `getEnv()` throw (500), not 404. The instrumentation start-up check makes this theoretical for now. | Santhosh could lose the review page on the preview through a one-character edit, with no failing check. | `const GALLERY_ENVS: ReadonlySet<(typeof APP_ENVS)[number]> = new Set(["local", "ci", "preview"]);` (import `APP_ENVS` from `@/server/config/env`). When a `production` value is added to the schema, the existing unit test covers it. |
| QLT-07 | Minor | `e2e/nut-14-design-tokens.spec.ts:286-305,378-384,169`; `tests/design/tokens.test.ts` | Test adequacy (AC-7, AC-8, AC-9) | AC-7 says "any focusable component", but the e2e checks only the first Tab stop (the Primary button). Input, Checkbox, tooltip trigger and the toast action are not checked, which is how QLT-01 got through. AC-8 "gradient appears nowhere else" has no check. AC-9 "built only from `ui/` and `common/`" is named in a test title but not verified. The page imports `components/dev/*`, which is acceptable composition of `ui/` parts, but the claim is untested. | Regressions in these AC clauses would not be detected. | Loop the focus assertion over one element per component (QA AC7-01). Add a unit scan: no `--logo-a`, `--logo-b` or `gradient` in `src/**` outside `common/logo.tsx` and `globals.css`. Add a check that `components/dev/*` import only from `@/components/ui`, `@/components/common`, `@/lib` and libraries. |
| QLT-08 | Minor | `src/app/globals.css:31-39`; e.g. `src/components/ui/field.tsx:88` (`gap-0.5`), `tooltip.tsx:40` (`py-1.5`, `gap-1.5`), `alert.tsx:6` (`pr-18`), `field.tsx:99` (`p-2.5`) | AC-2 (spacing scale 4…64) | `--s1…--s8` are declared but no utility uses them (only `scroll-padding-top`). Tailwind's `--spacing` multiplier still allows any step, and the CLI output uses 2, 6, 10, 14 and 72 px. AC-2's scale exists only as unused tokens. | Spacing drifts from the scale from the first story onward. Cross-reference reviewer-standards. | Either constrain Tailwind spacing to the scale in `@theme` (`--spacing-*: initial;` plus named steps), or document that the CLI's sub-steps are accepted inside `ui/` primitives only and add a lint or scan for feature code. Record the decision in the PR. |
| QLT-09 | Minor | `components.json:9` | ADR-005 (`baseColor: "slate"`) | `baseColor` is `"neutral"`. This is not listed in the PR deviations or in #33 (only `style: radix-nova` is). | A later `npx shadcn add` that writes CSS variables (sidebar, chart) would produce neutral-based values and break the "tokens once" rule. Cross-reference reviewer-standards. | Set `"baseColor": "slate"`, or add the deviation to #33 for architect sign-off. |
| QLT-10 | Info | `src/lib/utils.ts:1`; `package-lock.json:8528` | Consistency | `@/lib/utils` is used by no component, because all `ui/*` import `"cn"` directly and bypass the `components.json` alias. The lockfile holds `cn@0.5.2` (app) and `cn@^0.2.4` (from the `shadcn` devDependency). | Two ways to reach the same helper. Fixing QLT-03 resolves this. | See QLT-03. |
| QLT-11 | Info | `src/app/globals.css:367-370` (design intent) | UX §6/§8, AC-5 | Once QLT-02 makes the toast inverted, the 3 px `--brand-ink` ring with 2 px offset around the action button sits on the toast background. In dark that is `--text` `#f1f5f9`: `#2dd4bf` on it is **1.70:1** (light: 3.26:1, passes). The UX §8 focus-ring pairs do not include this surface. | The QLT-01 fix would still fail 3:1 in dark. | ux-expert to choose the ring colour inside the inverted toast, for example the toast's own `--normal-text`, or an inset ring. Add the pair to `tokens.test.ts`. |
| QLT-12 | Info | `src/components/common/style-nonce/bridge.ts`; `tests/design/*` | Praise / note | Good practice: the nonce bridge is tightly scoped (one synchronous module evaluation, reads the nonce from `script.nonce` so nonce hiding is respected, restores the prototype by deleting the own property). The token test uses an independent oracle, measures both themes, has mutation and vacuity guards, and the hex scan has a file-count guard. Note: if `sonner` threw during evaluation, `end.ts` would never run and `createElement` would stay patched. The effect is benign (it only stamps the nonce on style elements). | — | None required. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01 / QLT-02: toast cascade
**Current** (`globals.css`)
```css
@layer base { :focus-visible { outline: 3px solid var(--brand-ink); outline-offset: 2px; } }
[data-sonner-toaster] { --normal-bg: var(--text); --normal-text: var(--bg); --normal-border: var(--text); --border-radius: var(--radius); font-family: var(--font); }
```
**Suggested** (unlayered, specificity 0,3,0 or higher, so it wins over Sonner's 0,2,0 rules that are appended later)
```css
:root [data-sonner-toaster][data-sonner-theme] {
  --normal-bg: var(--text);
  --normal-text: var(--bg);
  --normal-border: var(--text);
  --border-radius: var(--radius);
  font-family: var(--font);
}
:root [data-sonner-toaster] [data-sonner-toast]:focus-visible,
:root [data-sonner-toaster] [data-sonner-toast] [data-button]:focus-visible,
:root [data-sonner-toaster] [data-sonner-toast] [data-close-button]:focus-visible {
  outline: 3px solid var(--brand-ink); /* colour on the inverted toast: see QLT-11 */
  outline-offset: 2px;
  box-shadow: none;
}
```
Sonner's action button also sets `font-weight: 500`. Inter ships only 400/600/700, so the browser falls back to 400; consider `font-weight: var(--fw-semibold)` in the same block.

### QLT-03: `cn` and the custom type scale
**Suggested** `src/lib/utils.ts`
```ts
import { createCn } from "cn/config";

// The design system's own size and shadow names (globals.css @theme), so cn merges them as sizes
// and shadows instead of treating `text-h2` as a colour.
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["h1", "h2", "body", "small"] }],
      shadow: [{ shadow: ["elevated"] }],
    },
  },
});
```
</details>

## Issues for other roles
- **ux-expert:** focus-ring colour on the inverted toast in dark (QLT-11). Dark `--error` on `--band-bg` is 4.49:1 (already in #34).
- **solution-architect:** `components.json` `baseColor` deviation (QLT-09), to add to #33 if kept.
- **qa-engineer:** QA cases AC7-01 and AC3-14/AC5-04 will reproduce QLT-01 and QLT-02 in a browser; please attach computed values.
- **reviewer-standards:** cross-reference QLT-08 and QLT-09.

## Previous Findings (re-review only)
n/a (round 1).
