# Review Report — NUT-14 (STORY-01.04) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 3 (delta check; round 2 at c50c7ec was APPROVE WITH COMMENTS) |
| Base…branch | `c337f1e..c65aa58` on `feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | c65aa58 |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The F1 fix for DEF-006 meets every constraint master set for it. The F2 change to the SEC-03 assertions keeps them
at full strength in CI, which runs Chromium only, and on WebKit. On Firefox the allowed count is relaxed only by
the event-folding range, and any other violation is still fatal.

- **F1, the inline script in `<head>`:** the script is a fixed string. Its only interpolation is the constant
  `THEME_STORAGE_KEY = "theme"`, which is filled in when the module loads. Nothing from a cookie, header, query or
  `localStorage` goes into the script text, an HTML sink or an attribute. The value read from `localStorage` is
  used only as a `classList` token and for the `"light"`/`"dark"` colour-scheme check, so it cannot change what
  code runs. React renders the script as plain script text, with no `dangerouslySetInnerHTML`.
- **Nonce:** the script reuses the existing per-request nonce from `x-nonce`, which `src/proxy.ts` overwrites on
  every request it matches. The diff adds no `Link` or preload header, and the NUT-11 AC8-11 test (nonce only in
  the CSP header and the HTML) passes in CI. The `nonce` attribute is on a `<script>` element, so the browser hides
  it after parsing. One more copy of the nonce now appears in the RSC flight data, which is the same exposure
  class as SEC-05 (Info).
- **CSP:** `security-headers.ts`, `proxy.ts` and `next.config.ts` are unchanged. There is no `'unsafe-inline'`,
  no relaxation and no hash, and the tokens are still declared once.
- **Dependencies:** no change to `package.json` or `package-lock.json`. The unit test uses only the built-in
  `node:vm`, on a constant string.

There are two new Info notes and no new finding at Minor or above. SEC-02 (Minor) stays deferred by ruling.

Open after round 3:

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (SEC-02, deferred to NUT-15 / NUT-17) |
| Info | 7 (SEC-05, SEC-07, SEC-08, SEC-09, SEC-10, SEC-11, SEC-12) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit (prod) | `npm audit --omit=dev` | 0 vulnerabilities |
| Dependency / CSP / config change | `git diff --name-only c337f1e..c65aa58 -- package.json package-lock.json next.config.ts src/proxy.ts src/lib .github` | Empty. No new dependency and no CSP, header, proxy or CI change |
| Secret scan | gitleaks and trufflehog are not installed locally, so I grepped the delta's added lines for secret, password, bearer, private key, AKIA, ghp_/gho_, sk_live/sk_test, re_, api key, credentialed postgres URLs and PEM headers. I also checked the Gitleaks step of CI run 48738075469 (head c65aa58) | Grep: no hits. CI: "no leaks found" / "No leaks detected" |
| SAST | Semgrep is not installed locally, so I used the Semgrep step of CI run 48738075469 | 74 rules on 72 files, 0 findings |
| Injection sinks in the `src` delta | grep of added lines for `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `setAttribute`, `document.cookie`, `cookies(`, `headers(`, `process.env`, `fetch(`, `localStorage`, `postMessage`, `url(`, `@import`, `attr(`, `content:` | Only `localStorage` matched: the script's read of the theme key, plus a comment and the test stand-in. No HTML or JS sink, and no new CSS `url()`, `@import` or `attr()` |
| Script content | read `theme-init-script.tsx`, `theme-constants.ts`, `theme-init-script.test.tsx`, and compared with the next-themes 0.4.6 inline script in `node_modules` | Same logic as next-themes for class strategy, default `system`. The only difference is how far the `try` reaches (SEC-11) |
| Nonce source | `src/proxy.ts`, `src/app/layout.tsx:34` | Unchanged. The proxy always runs `requestHeaders.set("x-nonce", nonce)`. The only path where the proxy does not run (prefetch headers) predates this story and already applied to `ThemeProvider` |
| Nonce outside CSP and HTML | CI e2e (NUT-11 AC8-11) | Passed as part of 245 e2e tests on c65aa58 |
| Head script not blocked by CSP | `e2e/nut-14-design-tokens.spec.ts` AC-4 tests on `/` and the 404 page. `watchPage` attaches its CSP listener with `addInitScript`, which runs before `<head>` is parsed, and the test asserts `issues` equals `[]` | Passed in CI (Chromium) |
| SEC-03 strength | read `e2e/nut-14-design-tokens.spec.ts:13-18, 212-227`; `playwright.config.ts:19-24` (CI runs Chromium only) | Not weakened. See SEC-03 below and SEC-12 |
| Not run (per brief) | build, unit and e2e locally | QA is running these in the worktree. CI run 48738075469 on c65aa58 is green: quality (763 unit tests passed, 1 skipped), security, e2e (245 passed) |

## Findings (new in round 3)
| ID | Severity | File:line | OWASP / CWE | Issue | Attack / impact | Suggested fix |
|----|----------|-----------|-------------|-------|-----------------|---------------|
| SEC-11 | Info | `src/components/common/theme-init-script.tsx:11` | A04 / CWE-755 | Only `localStorage.getItem` is inside `try`. A stored value that is not a valid class token, such as one containing a space, makes `classList.add(t)` throw an uncaught `DOMException` after `light` and `dark` have been removed. next-themes wraps its whole body in `try{…}catch{}`. | No security impact. Only script running on this origin can write this `localStorage` key, so this is not a cross-user path, and the value never reaches code or markup. The worst case is a `pageerror` and no theme class until next-themes runs. Cross-reference: reviewer-quality (robustness) | Optional: wrap the whole body the way next-themes does, `(function(){try{…}catch(e){}})()`, and add a test with `stored: "a b"`. Restricting `t` to `light`/`dark` would also work, but it would change the documented "unknown name applied like next-themes" behaviour |
| SEC-12 | Info | `e2e/nut-14-design-tokens.spec.ts:17-18, 218-227` | A05 / CWE-1068 | The console-line regex is now broader. It also matches Chromium's `<style>`-element message ("Refused to apply inline style…") and WebKit's general stylesheet message. On Firefox the allowed event count is a range from 1 to 3. | No gap today. Every CSP violation also fires a `securitypolicyviolation` event, and any event other than `style-src-attr inline INPUT` fails line 219. A blocked `<style>` would therefore fail as `[csp] style-src-elem inline STYLE` even though its console line is tolerated. Theoretical residual, Firefox only: if an extra `INPUT` `style-src-attr` violation were folded into an existing event, Firefox would not catch it. Chromium (CI) and WebKit still assert exactly 3 | None required. If a browser starts reporting violations without events, add a check that console lines and events match one to one per engine |

## Previous Findings (re-review only)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| SEC-01 (a), (b) | Minor | Fixed (round 2) | No change in this delta |
| SEC-02 | Minor | Not fixed. **Deferred by ruling** | Consolidated §C: NUT-15 (ADR-007 `style-src-attr`) and NUT-17 (server `z.literal(true)`). It must be closed before any Checkbox goes inside a production `<form>`. The F3 `field.tsx` edit removes only ring classes and does not touch it |
| SEC-03 | Minor | **Fixed. Re-verified after F2: not weakened** | `e2e/nut-14-design-tokens.spec.ts:218-227`. (1) Every `[csp]` event other than `style-src-attr inline INPUT` is fatal, as in round 2. (2) There are at most 3 events, and exactly 3 on Chromium and WebKit, so CI keeps the round-2 exact-count check. Firefox allows 1 to 3 because it folds repeated events. That is an engine difference, not a looser allow-list. (3) A non-`[csp]` console line, page error or warning is fatal unless it matches the per-engine CSP wording, and at most 3 are allowed. Residuals are in SEC-12 (Info) |
| SEC-04 | Minor | Resolved by ruling | No dependency change in this delta |
| SEC-05 | Info | No action | The new `<head>` script is a host element rendered by a Server Component, so its `nonce` prop is also serialised into the RSC flight data. This is the same exposure class and the same mitigation as before: the nonce is per request, is never in a response header other than CSP, and is hidden from the DOM attribute after parsing |
| SEC-06 | Info | Fixed (round 2) | The `theme-provider.tsx` comment still forbids `disableTransitionOnChange`, and the new wording is accurate |
| SEC-07 | Info | Deferred | First story with Dialog, Sheet, Popover or Select |
| SEC-08 | Info | No action | Unchanged |
| SEC-09 | Info | Open (optional) | Unchanged. No dynamic `import("sonner")` in this delta |
| SEC-10 | Info | Open (optional) | The toast tests moved to `e2e/nut-14-toast.spec.ts` and still do not call `watchPage`. QA idea unchanged |

<details><summary>Round 1 and round 2 findings, kept for the audit trail</summary>

| ID | Round | Severity | File:line | OWASP / CWE | Issue |
|----|-------|----------|-----------|-------------|-------|
| SEC-01 | 1 | Minor | `src/components/ui/sonner.tsx:4-9`, `style-nonce/begin.ts:5` | A05 / CWE-693 | Import-order rule not enforced (a); `createElement` stays patched if `sonner` throws (b) |
| SEC-02 | 1 | Minor | `src/components/ui/checkbox.tsx:7-27` | A04 / CWE-451 | Radix hidden checkbox input is visible and clickable without its blocked inline style |
| SEC-03 | 1 | Minor | `e2e/nut-14-design-tokens.spec.ts:209`, `:213` | A05 / CWE-1068 | Every `style-src-attr` violation was filtered instead of the exact set being asserted |
| SEC-04 | 1 | Minor | `package.json:31-48`, `:67` | A06 / CWE-1104 | `cn`, unified `radix-ui` and `shadcn` awaiting architecture sign-off |
| SEC-05 | 1 | Info | `src/app/layout.tsx:32`, `:41` | A02 / CWE-200 | Nonce in RSC flight text (documented next-themes pattern) |
| SEC-06 | 1 | Info | `src/components/common/theme-provider.tsx:22` | A05 | Inaccurate reason in the `disableTransitionOnChange` comment |
| SEC-07 | 1 | Info | lockfile: `react-style-singleton`, `get-nonce` | A05 | Future Radix overlays inject `<style>`; use `get-nonce` `setNonce` |
| SEC-08 | 1 | Info | `src/lib/zod-config.ts:7` | A08 | Positive: jitless Zod, no `unsafe-eval` dependency |
| SEC-09 | 2 | Info | `eslint.config.mjs:155-168` | A05 / CWE-693 | `no-restricted-imports` misses dynamic `import()` and `.js`/`.mjs` |
| SEC-10 | 2 | Info | `e2e/nut-14-design-tokens.spec.ts:395-563` (now `e2e/nut-14-toast.spec.ts`) | A05 | Toast tests do not assert "no CSP violation" |
</details>

## Issues for other roles
- **reviewer-quality / developer:** SEC-11 is a robustness hardening item (wrap the whole head script in `try`). It is optional and does not block.
- **qa-engineer:** the SEC-10 test idea still applies to `e2e/nut-14-toast.spec.ts`. While running F7 cross-browser, confirm that the Firefox CSP event count for the gallery test is in the range 1 to 3 and that no `[csp]` entry other than the allowed one appears.
- **solution-architect / NUT-15, NUT-17 owners:** SEC-02 must be closed before a Checkbox goes inside a production form.
