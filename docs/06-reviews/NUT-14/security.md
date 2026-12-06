# Review Report — NUT-14 (STORY-01.04) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | 2d8960d |
| Date | 2026-12-05 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
No exploitable vulnerability and no committed secret. The CSP is unchanged: `script-src` and `style-src` stay
nonce-only, and `style-src-attr` is not added. The Sonner nonce bridge is sound. It sets the nonce through the IDL
property, so the nonce never becomes a CSS-readable attribute. It is active only for one synchronous module
evaluation, and it fails closed when there is no nonce. The next-themes script carries the nonce, and its arguments
are static configuration only. The `/dev/components` gate is an allow-list checked on every request (the root layout
calls `connection()`), so any future production value answers 404. Inter is self-hosted with `font-src 'self'`, and
the e2e test proves no request leaves the origin. All new dependencies are exact-pinned, come from the npm registry
with integrity hashes, have no install scripts and use permissive licences. `npm audit` is clean.

There are four Minor hardening items:
- SEC-01: the bridge's import-order rule is not enforced.
- SEC-02: the Radix Checkbox hidden input. This is harmless here, but it is a consent-integrity risk once a Checkbox
  sits inside a production form. A stylesheet-only fix is offered for #33.
- SEC-03: the e2e CSP allow-list is too broad.
- SEC-04: architect sign-off for `cn`, `radix-ui` and the `shadcn` devDependency is still open.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit (all) | `npm audit --json` | 0 vulnerabilities (1,160 packages) |
| Dependency audit (prod) | `npm audit --omit=dev` | 0 vulnerabilities |
| Exact pins | `package.json` scan for `^ ~ * >` | None; all 13 new direct dependencies exact |
| Lockfile diff (482 new/changed entries) | node script against `origin/master:package-lock.json` | Licences: MIT 459, ISC 7, Apache-2.0 5, BSD-3 4, BSD-2 3, MPL-2.0 1 (`@axe-core/playwright`, dev), BlueOak, 0BSD, MIT/CC0 (`type-fest`, dev). No `hasInstallScript`. All `resolved` from `registry.npmjs.org`. The only entries without integrity are 6 `inBundle` optional deps of `@tailwindcss/oxide-wasm32-wasi` (covered by the parent tarball's hash) |
| `cn` provenance | `node_modules/cn/package.json`, lockfile | `cn@0.5.2`, MIT, repo `shadcn-ui/cn`; the `shadcn` CLI itself depends on `cn@0.2.6`, which corroborates the publisher |
| Secret scan | gitleaks / trufflehog not installed locally. Manual grep of the diff (lockfile excluded) for key, secret, token, password, bearer, private-key, AKIA, ghp_, sk_live, re_, credentialed postgres URLs. CI run 47603703541 (head 2d8960d) Gitleaks | Grep: no hits beyond the words "tokens" (design tokens). CI: "No leaks detected" |
| SAST | Semgrep not installed locally; CI run 47603703541 Semgrep | 74 rules on 59 files, 0 findings |
| CSP builder / proxy | read `src/lib/security-headers.ts`, `src/proxy.ts` (unchanged by this PR) | Production `style-src 'self' 'nonce-…'`; no `style-src-attr`; e2e asserts both |
| Sonner injection | read `node_modules/sonner/dist/index.mjs` 2.0.8 | `__insertCSS` runs synchronously at module top level through `document.createElement('style')`, so the bridge brackets it |
| next-themes 0.4.6 script | read `node_modules/next-themes/dist/index.mjs` | Inline script = `JSON.stringify` of static config, `nonce` set on the server only (`""` on the client). `disableTransitionOnChange` would `setAttribute("nonce", …)` on a `<style>` (see SEC-06) |
| Radix Checkbox 1.4.2 | read `@radix-ui/react-checkbox/dist/index.mjs` | `isFormControl` defaults to `true` before hydration, so the SSR HTML always contains the bubble input with an inline `style`; after hydration it is kept only inside a `<form>` (SEC-02) |
| `dangerouslySetInnerHTML`, direct `sonner` imports, inline `style=` in `src` | `git grep` on the branch | None in app code (only the vendor next-themes script) |
| Not run (per brief) | build, unit, e2e | QA owns them; CI run 47603703541 is green (quality, e2e, security) |

## Findings
| ID | Severity | File:line | OWASP / CWE | Issue | Attack / impact | Suggested fix |
|----|----------|-----------|-------------|-------|-----------------|---------------|
| SEC-01 | Minor | `src/components/ui/sonner.tsx:4-9`, `src/components/common/style-nonce/begin.ts:5` | A05 / CWE-693 | Two weaknesses in the bridge. (a) The rule "every other module imports `toast` from here, never from `sonner`" is only a comment. A direct `import … from "sonner"` that is evaluated first makes Sonner load outside the bracket. (b) If evaluating `sonner` ever throws, `end.ts` never runs. `document.createElement` then stays patched for the page's lifetime and stamps the real nonce on **every** `<style>` that any script creates later | (a) fails closed: CSP violation, broken toast styling, and pressure to relax `style-src`. (b) A later library that builds a `<style>` from attacker-influenced text (for example a theming or markdown widget) would get past `style-src`, which allows CSS injection or exfiltration. Not reachable today | Enforce (a) with ESLint `no-restricted-imports` (`sonner` allowed only in `src/components/ui/sonner.tsx`). For (b), add a failsafe in `begin.ts`: `queueMicrotask(endStyleNonce)`. Synchronous module evaluation finishes before microtasks run, so the normal path is unchanged |
| SEC-02 | Minor | `src/components/ui/checkbox.tsx:7-27` (Radix `CheckboxBubbleInput`) | A04 / CWE-451 | The CSP blocks the SSR `style` of Radix's hidden `<input type="checkbox" aria-hidden tabindex="-1">`. Before hydration it is visible and clickable (no `pointer-events:none`, no `opacity:0`). **Inside a `<form>` it stays that way after hydration**, and it is the element whose value is submitted | Not exploitable here: the gallery Checkboxes are outside any form, so the input is removed at hydration. On STORY-02.01's consent checkbox, a user (or a clickjacking-style overlay mistake) can toggle the native input without changing the visible control. The submitted consent then differs from what the UI shows, an integrity issue for GDPR Art. 9 explicit consent | Before any Checkbox goes inside a production form, #33 must be decided. Extra option for the architect that needs **no CSP relaxation**: reproduce the blocked declarations in `globals.css` (a `'self'` stylesheet). This fixes the behaviour, but the violation report still fires, so AC-4 still needs the ADR or a client-only render. Whatever is chosen, the server must validate consent explicitly (`z.literal(true)`) and never rely on client state |
| SEC-03 | Minor | `e2e/nut-14-design-tokens.spec.ts:209`, `:213` | A05 / CWE-1068 | The gallery test drops **every** `[csp] style-src-attr` violation and every console line matching `/inline style violates/`. The PR states "exactly 3" Checkbox violations, but the test does not assert that number or the source element | A new inline-style regression from any other component on the gallery (the page where every base component is rendered) passes silently, so the CSP check that AC-4 depends on loses its value for the component library | In `watchPage`, record the element: `(event.target as Element \| null)?.tagName`. Then assert the allowed set exactly, for example `expect(attrViolations).toEqual(Array(3).fill("style-src-attr INPUT"))`, and keep every other violation fatal |
| SEC-04 | Minor | `package.json:31-48`, `:67` | A06 / CWE-1104 | Dependencies outside architecture §11 are still waiting for sign-off (#33 item 3). They are `cn@0.5.2` (pre-1.0, replaces the approved `clsx` + `tailwind-merge`), the unified `radix-ui@1.8.2` (puts about 50 primitives in the prod tree), and `shadcn@4.24.1` as a devDependency. Through `shadcn`, every CI and Vercel `npm ci` now installs the CLI tree, about 150 packages including `@dotenvx/dotenvx`, `@modelcontextprotocol/server`, `undici`, `socks` and `ts-morph` | Larger supply-chain surface on the build machine, which holds the Vercel build-time env. Today there are no install scripts and the audit is clean, so the risk is latent | Merge condition: solution-architect closes #33 item 3 and records the packages in §11 (coding standards §5). The architect could consider whether only `shadcn/tailwind.css` is needed at build time (copy it through the CLI into `src/`, or pin it in a separate small package) so the CLI tree stays off CI and Vercel |
| SEC-05 | Info | `src/app/layout.tsx:32`, `:41` | A02 / CWE-200 | The nonce now also appears as text in the inline RSC flight data, because it is a prop of a Client Component. This is the documented next-themes pattern. Flight text cannot be selected by CSS, `img-src`/`form-action`/`base-uri` limit dangling-markup exfiltration, and the response is dynamic and same-origin. On paths that the proxy matcher skips (prefetch), a client-supplied `x-nonce` is reflected into the attacker's own response only, escaped by React | No action | QA idea: on `/`, assert that the nonce value appears only in `nonce="…"` script attributes and the flight text, and in no other response header |
| SEC-06 | Info | `src/components/common/theme-provider.tsx:22` | A05 | The comment's reason is inaccurate. With the nonce passed, next-themes' `disableTransitionOnChange` would **not** be blocked. Instead it calls `style.setAttribute("nonce", nonce)`, which writes the nonce into a content attribute that CSS can read and defeats nonce hiding | A future developer may "fix" it by enabling the option | Reword: "Never enable `disableTransitionOnChange`: next-themes writes the nonce as a `<style nonce>` attribute, which exposes it to CSS selectors." |
| SEC-07 | Info | lockfile: `react-remove-scroll`, `react-style-singleton`, `get-nonce` | A05 | Radix Dialog, Sheet, Select, Popover and Dropdown (future stories) inject `<style>` elements through `react-style-singleton`, which reads its nonce from `get-nonce` | Future CSP violations, and pressure to relax `style-src` | For #33: when the first such component lands, call `setNonce(pageNonce)` from `get-nonce` on the client (same source as `readPageNonce`) instead of relaxing the CSP |
| SEC-08 | Info | `src/lib/zod-config.ts:7`, `src/components/dev/gallery-form.tsx:3` | A08 | Positive: jitless Zod removes the `new Function` path, so no client code depends on `unsafe-eval`. The import-order rule ("import first in every client module that builds a schema") fails closed: a forgotten import only produces a violation report | No action | Optionally import `@/lib/zod-config` once from a module that always loads first, so the rule cannot be forgotten |

<details><summary>Code suggestions</summary>

### SEC-01 (ESLint, flat config)
```js
{
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["src/components/ui/sonner.tsx"],
  rules: {
    "no-restricted-imports": ["error", { paths: [{ name: "sonner",
      message: "Import toast/Toaster from @/components/ui/sonner (CSP nonce bridge)." }] }],
  },
},
```
`src/components/common/style-nonce/begin.ts`
```ts
if (typeof document !== "undefined") {
  beginStyleNonce(document);
  // Failsafe: never leave createElement patched if the bracketed module throws.
  queueMicrotask(endStyleNonce);
}
```

### SEC-02 (stylesheet option for #33; no CSP change)
```css
@layer base {
  [data-slot="checkbox"] + input[type="checkbox"][aria-hidden="true"] {
    position: absolute; pointer-events: none; opacity: 0; margin: 0; transform: translateX(-100%);
  }
}
```

### SEC-03
```ts
document.addEventListener("securitypolicyviolation", (event) => {
  const tag = event.target instanceof Element ? event.target.tagName : "";
  window.__cspViolations?.push(`${event.violatedDirective} ${event.blockedURI} ${tag}`.trim());
});
// gallery test
const attr = violations.filter((v) => v.startsWith("style-src-attr"));
expect(attr).toEqual(Array(3).fill("style-src-attr inline INPUT"));
expect(violations.filter((v) => !v.startsWith("style-src-attr"))).toEqual([]);
```
</details>

## Issues for other roles
- **solution-architect (#33):** decide items 1 to 3. For item 1, consider the stylesheet option in SEC-02, and add
  the consent-integrity note to the STORY-02.01 Dev Context. For item 3, decide SEC-04. Accept the bridge (item 2)
  with SEC-01 applied. Record the `get-nonce` approach (SEC-07) in §8.
- **qa-engineer:** SEC-03 assertion and the SEC-05 test idea.
- **reviewer-standards / reviewer-quality:** no overlap raised; SEC-01(a) is a lint rule, which reviewer-standards may own.
</content>
</invoke>
