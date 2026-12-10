# Review Report — NUT-14 (STORY-01.04) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (delta check; round 1 at 2d8960d was APPROVE WITH COMMENTS) |
| Base…branch | `3a0ccc9..c50c7ec` on `feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | c50c7ec |
| Date | 2026-12-06 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
SEC-01 (both halves), SEC-03 and SEC-06 are fixed and proved by tests that pass in CI run 47661511761.
- **SEC-01 (a):** one `no-restricted-imports` rule lets only `ui/sonner.tsx` import `sonner`, and only
  `lib/utils.ts` import `cn` or `cn/config`. The lint probe proves the rule rejects the import elsewhere and
  allows it in those two files.
- **SEC-01 (b):** the microtask failsafe leaves the normal path unchanged, and it cannot leave
  `createElement` patched. If a microtask ever ran early, the bridge would fail closed (a CSP violation that
  the e2e tests report), not open.
- **SEC-03:** the e2e now asserts the exact allowed set. Every other violation stays fatal.

The rest of the delta adds no new security surface: no new dependency, no CSP or header change, no new
injection sink, no `url()`, `@import`, `attr()` or `content:` in the new CSS, and no secret. The
`/dev/components` gate is still an allow-list that denies by default. SEC-02 and SEC-07 stay deferred with
owners (consolidated §C). SEC-04 was resolved by the architecture §11 v1.0.5 ruling. There are two new Info
notes and no new Minor or higher finding.

Open after round 2:

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (SEC-02, deferred to NUT-15 / NUT-17) |
| Info | 5 (SEC-05, SEC-07, SEC-08, SEC-09, SEC-10) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit (prod) | `npm audit --omit=dev` | 0 vulnerabilities |
| Dependency / config change | `git diff --name-only 3a0ccc9..c50c7ec` for `package*.json`, `.github`, `next.config`, `proxy`, `security-headers` | None changed, so there is no new dependency and no CSP or header change |
| Secret scan | gitleaks / trufflehog not installed locally. Grep of the delta's added lines for secret, password, bearer, private key, AKIA, ghp_/gho_, sk_live/sk_test, re_, api key, credentialed postgres URLs, PEM headers. CI run 47661511761 Gitleaks (head c50c7ec) | Grep: no hits. CI: "No leaks detected" |
| SAST | Semgrep not installed locally; CI run 47661511761 Semgrep | 74 rules on 62 files, 0 findings |
| Injection sinks in the delta | grep of added `src` lines for `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `setAttribute`, `style=`, `href=`, `process.env`, `fetch(`, `localStorage`, `postMessage`; grep of the `globals.css` delta for `url(`, `@import`, `content:`, `attr(`, `nonce`, `http` | Only one hit, a comment in `checkbox.tsx`. The CSS hit is a comment |
| Direct or dynamic vendor imports | `git grep` at c50c7ec for `from "sonner"`, `from "cn"`, `from "cn/config"`, `import("…")`, `require("…")` | Only `ui/sonner.tsx:8` and `lib/utils.ts:1`, plus the lint fixtures. No dynamic imports |
| Sonner subpaths | `node_modules/sonner/package.json` `exports` | Only `.` and `./dist/styles.css`, so no other JS entry point can get around the exact-name rule |
| ESLint rule order | `eslint.config.mjs` | No later block redefines `no-restricted-imports`. Each override drops only its own file's package and still restricts the other |
| Lint probe | CI run 47661511761, `tests/lint/vendor-imports.test.ts` | 13 tests passed |
| Bridge failsafe | read `style-nonce/bridge.ts`, `begin.ts`, `end.ts`, `bridge.test.ts`; CI `npm test` green | See SEC-01 below |
| Exact CSP set | CI run 47661511761 e2e, `nut-14-design-tokens.spec.ts:193` | Passed: 3 × `[csp] style-src-attr inline INPUT`, nothing else |
| `/dev/components` gate | `src/app/dev/components/page.tsx` delta | `ReadonlySet` typed from `APP_ENVS`; `notFound()` unless the env is `local`, `ci` or `preview`; same semantics as round 1 |
| Not run (per brief) | build, unit, e2e locally | QA owns them. CI run 47661511761 on c50c7ec is green (security, quality, e2e) |

## Findings (new in round 2)
| ID | Severity | File:line | OWASP / CWE | Issue | Attack / impact | Suggested fix |
|----|----------|-----------|-------------|-------|-----------------|---------------|
| SEC-09 | Info | `eslint.config.mjs:155-168` | A05 / CWE-693 | `no-restricted-imports` checks static `import` and `export … from` declarations only. A dynamic `import("sonner")` would get past it, and the block covers `*.ts`/`*.tsx` only, so `.js`/`.mjs` files are not checked. Nothing in the repo does either today | Fails closed, as in SEC-01 (a): a CSP violation and broken toast styling, which the AC-4/AC-9 e2e reports. There is no exposure | Optional: add `no-restricted-syntax` with the selector `ImportExpression[source.value=/^(sonner\|cn(\/config)?)$/]` to the same block |
| SEC-10 | Info | `e2e/nut-14-design-tokens.spec.ts:395-563` | A05 | The new toast look and focus-ring tests do not use `watchPage`. Nothing asserts "no CSP violation" after a toast is shown and its buttons get focus. Sonner's injected `<style>` is covered by the AC-9 gallery test, because it is created at module load, and React applies toast `style` props through CSSOM, which `style-src-attr` does not govern | None today | QA idea: call `watchPage` in `showToastByKeyboard` and assert `issues()` is empty after the focus loop (allowing the 3 Radix entries) |

## Previous Findings (re-review only)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| SEC-01 (a) | Minor | **Fixed** | `eslint.config.mjs:155-168` (a325eb9): `sonner` is allowed only in `ui/sonner.tsx`; `cn` and `cn/config` only in `lib/utils.ts`. The probe covers a component, a `ui` component, a page, a lib module and a test, plus both allowed files and the cross-file case. The repo lints clean, so no direct import remains. Gaps are in SEC-09 (Info) |
| SEC-01 (b) | Minor | **Fixed** | `bridge.ts:40-51` (a6030bb). **Normal path unchanged:** the microtask is queued in `begin.ts` and runs only after the synchronous evaluation of `begin` → `sonner` → `end`, when `restoreCreateElement` is already `undefined`, so it does nothing. **Cannot stay installed:** the microtask is queued *before* the vendor module runs, so it fires whatever that module does, including throwing. `restore` only deletes a `configurable` own property and cannot throw. The `restoreCreateElement === restore` identity check stops it from ending a later bridge, and that later bridge queues its own failsafe. **If a microtask ran early** (for example a future bundler async boundary between `begin` and `sonner`), the bridge would end before Sonner loads. That fails closed: the style is blocked and the violation is reported. Residual: on the throw path, synchronous code in the same job (the bundler's error propagation) still runs under the patch. No attacker-controlled CSS is built there, so this is negligible. Optional extra test: begin → end → begin, flush microtasks, and assert the second bridge is still active |
| SEC-02 | Minor | Not fixed — **deferred by ruling** | Consolidated §C: ADR-007 `style-src-attr` relaxation in NUT-15; server `z.literal(true)` consent check in NUT-17. Must close before any Checkbox goes inside a production `<form>` |
| SEC-03 | Minor | **Fixed** | `e2e/nut-14-design-tokens.spec.ts:13-14, 35-36, 210-223` (1bc5788). Each violation now records the target tag. The test asserts exactly 3 × `[csp] style-src-attr inline INPUT`, and every other entry is fatal. **Console allowance judged safe:** up to 3 console lines matching `/inline style violates/` are tolerated, but every such violation also fires a `securitypolicyviolation` event. An extra violation is therefore either a 4th `INPUT` entry (the count fails) or another tag or directive (`unexpected` fails). The console allowance cannot hide a violation. The regex does not match Chrome's `<style>`-element message ("…inline style because it violates…"), and that case is caught by the event anyway. Theoretical residual: one Radix input stops violating while another component's `INPUT` starts in the same change, so the count stays 3. That is negligible |
| SEC-04 | Minor | **Resolved by ruling** | `cn`, unified `radix-ui` and the `shadcn` devDependency are approved in architecture §11 v1.0.5 (consolidated note). No new dependency in this delta |
| SEC-05 | Info | No action | Unchanged |
| SEC-06 | Info | **Fixed** | `theme-provider.tsx:22-23` (a6030bb) now says to never enable `disableTransitionOnChange`, because next-themes would write the nonce into a CSS-readable `<style nonce>` attribute. The wording is accurate |
| SEC-07 | Info | Deferred | First story with Dialog, Sheet, Popover or Select (consolidated §C) |
| SEC-08 | Info | No action | `zod-config.ts` comment extended (PRF-06); the behaviour is unchanged |

<details><summary>Round 1 findings (2d8960d), kept for the audit trail</summary>

| ID | Severity | File:line | OWASP / CWE | Issue |
|----|----------|-----------|-------------|-------|
| SEC-01 | Minor | `src/components/ui/sonner.tsx:4-9`, `style-nonce/begin.ts:5` | A05 / CWE-693 | Import-order rule not enforced (a); `createElement` stays patched if `sonner` throws (b) |
| SEC-02 | Minor | `src/components/ui/checkbox.tsx:7-27` | A04 / CWE-451 | Radix hidden checkbox input is visible and clickable without its blocked inline style; inside a `<form>` it is the submitted value |
| SEC-03 | Minor | `e2e/nut-14-design-tokens.spec.ts:209`, `:213` | A05 / CWE-1068 | Every `style-src-attr` violation was filtered out instead of the exact set being asserted |
| SEC-04 | Minor | `package.json:31-48`, `:67` | A06 / CWE-1104 | `cn`, unified `radix-ui` and `shadcn` were awaiting architecture sign-off |
| SEC-05 | Info | `src/app/layout.tsx:32`, `:41` | A02 / CWE-200 | The nonce appears in RSC flight text (documented next-themes pattern) |
| SEC-06 | Info | `src/components/common/theme-provider.tsx:22` | A05 | Inaccurate reason in the `disableTransitionOnChange` comment |
| SEC-07 | Info | lockfile: `react-style-singleton`, `get-nonce` | A05 | Future Radix overlays inject `<style>`; use `get-nonce` `setNonce` |
| SEC-08 | Info | `src/lib/zod-config.ts:7` | A08 | Positive: jitless Zod, so no `unsafe-eval` dependency |
</details>

## Issues for other roles
- **qa-engineer:** SEC-10 test idea (CSP watch around the toast tests); optional bridge test in the SEC-01 (b) note.
- **solution-architect / NUT-15, NUT-17 owners:** SEC-02 must close before a Checkbox goes inside a production form.
- **reviewer-standards:** SEC-09 is a lint-rule hardening item if you want to take it.
