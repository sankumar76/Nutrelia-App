# Review Report — NUT-15 (STORY-01.05) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-15-app-shell-diary` (PR #46) |
| Commit reviewed | a6b14bf |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The ADR-007 CSP change is exactly the one directive the ADR allows. `style-src-attr 'unsafe-inline'` is added with no
nonce or hash, and nothing else in the policy changes. `style-src` in production is still `'self' 'nonce-…'`, there
is still no `style-src-elem`, and `script-src` is unchanged. The tests that pin the CSP were tightened to the new
exact value, not loosened. The C30 SEC-07 deferral is sound. Rail and menu-button **Tooltips do open** in this
story, but Radix Tooltip never injects a `<style>` element (checked in the installed source). The phone Sheet branch
was removed, so no Sheet, Dialog, Popover, Select or other scroll-lock overlay can mount at any width. The
`sidebar_state` cookie, preview banner, error page, date parameter and placeholder user are all handled safely.
There is one Minor finding: the SEC-07 guard test checks the wrong thing. The rest are Info notes.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (SEC-01) |
| Info | 4 (SEC-02 to SEC-05) |

## Rulings requested by the orchestrator

### CSP change (ADR-007, C30 / NUT-14 SEC-02 CSP half): **ACCEPTED**
| ADR-007 requirement | Evidence | Result |
|---|---|---|
| Exactly one new directive, `style-src-attr 'unsafe-inline'`, with no nonce or hash | `src/lib/security-headers.ts:27`; unit test `security-headers.test.ts` checks it appears exactly once and has the exact value, for both prod and dev | Pass |
| Production `style-src` stays `'self' 'nonce-…'`, no `'unsafe-inline'` | `security-headers.ts:17` unchanged; `ac8-security-header-builder.test.ts` AC8-03 pins `["'self'", "'nonce-…'"]` | Pass |
| No `style-src-elem`; `<style>` elements stay nonce-only | unit `not.toContain("style-src-elem")`; e2e `nut-14-qa-tokens-theme` `directives["style-src-elem"]` is undefined | Pass |
| `script-src`, `default-src`, `img-src`, `font-src`, `connect-src` and the rest unchanged | diff of `security-headers.ts` adds 4 lines (comment plus directive) and nothing else; `proxy.ts` and `next.config.ts` untouched | Pass |
| The `url()` exfiltration channel stays closed | `img-src 'self' blob: data:`, `font-src 'self'`, `default-src 'self'` unchanged, so a style attribute cannot load from another origin | Pass |
| NUT-11 AC8-03 exemption is narrow | the loop skips only `style-src-attr`, and pins it to exactly `["'unsafe-inline'"]` first | Pass, not weakened |
| SEC-03 allowance in NUT-14 e2e relaxed as ADR-007 says | `nut-14-design-tokens.spec.ts`: CSP must contain `style-src-attr 'unsafe-inline'` exactly once, and the gallery must log zero issues (`toEqual([])`). `nut-14-qa-toast` and `nut-14-qa-tokens-theme`: zero console lines and zero violations on every page | Pass. Stricter than before: the 1–3 tolerated violations are now 0 |
| The `(?:script-src\|style-src)\s[^;]*unsafe-inline` regex | `\s` after the name excludes `style-src-attr`/`-elem`; `-elem` is caught by its own "undefined" assertion | Pass |
| Redirect responses carry the CSP | e2e "/diary and / open today's Diary": 307 has `style-src-attr` and `nosniff` | Pass |
| App code adds no `style` value from user data (ADR-007 Major rule) | `git grep "style={"` in `src/app`, `src/components/app-shell`: none. The trimmed sidebar renders no `style` attribute at all | Pass |
| No Checkbox in a production `<form>` (gate rule) | no Checkbox outside `/dev/components` | Pass |

Note: the trimmed sidebar no longer server-renders `--sidebar-width`, so in this story no production page needs
the relaxation. Only the `/dev` gallery checkboxes do. The directive is still correct to land now as ADR-007
scheduled it, and NUT-17's consent checkbox depends on it. ADR-007's hydration proof (hidden input `opacity: 0`
inside a `<form>`) is QA's G-11 and is not repeated here.

### C30 SEC-07 deferral of `get-nonce` `setNonce`: **ACCEPTED, with the wording corrected**
The developer's claim "no Radix overlay opens in this story" is not literally true. Radix Tooltips open on the rail
items (`ui/sidebar.tsx:239-244`, rail from 768 px, and on a collapsed desktop) and on the menu button
(`menu-toggle.tsx:24-40`, from 768 px). Both render through `TooltipPrimitive.Portal` and the popper. What the
SEC-07 rule actually protects against is a Radix-injected `<style>` element without a nonce. That never happens in
this story:

| Check | Evidence | Result |
|---|---|---|
| Tooltip's import graph has no style injector | `@radix-ui/react-tooltip` 1.4.2 imports dismissable-layer, focus-scope, popper, portal, presence, visually-hidden and others. None of them imports `react-remove-scroll`, `react-style-singleton` or `get-nonce` (grep of each `dist/index.mjs`). `react-dismissable-layer` lists `react-remove-scroll` in package.json but does **not** import it | No `<style>` injection |
| Tooltip positioning styles | popper and floating-ui set `element.style` through the CSSOM, which CSP never blocks | Not affected |
| Phone Sheet branch (below 768 px) | `useIsMobile` and `Sheet` removed from `ui/sidebar.tsx` (header lines 13-15); `sheet.tsx` and `use-mobile.ts` do not exist on the branch; below 768 px the menu is `hidden md:block` and the bottom bar is plain links | Cannot open |
| Any other overlay at any width | `src/components/ui/` has only alert, button, card, checkbox, field, input, label, separator, sidebar, skeleton, sonner, tooltip. `git grep` for Dialog, Sheet, Popover, DropdownMenu, Select, AlertDialog, HoverCard, `react-remove-scroll`, `get-nonce`: no product use | None |
| Toaster (sonner) | only in `/dev/components` (C31); not in the shell | Out of shell |
| Empirical | the NUT-14 gallery spec opens a Tooltip under the zero-violation watcher and passes in CI on a6b14bf | No violation |

The rule moves on, re-worded as SEC-03 below. SEC-01 asks for a guard test that checks the real property.

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff review | `git diff origin/master...origin/feat/NUT-15-app-shell-diary` (66 files) plus full reads of every changed file under `src/` | See findings |
| Dependency change | `git diff --stat … -- package.json package-lock.json` | Empty: no new or updated dependency |
| Dependency audit | local `npm audit`: timed out after 100 s (network), no result. CI `security` job on a6b14bf runs `npm audit --audit-level=high` | CI: success (run 48832174267). Lockfile unchanged from master |
| Secret scan | gitleaks and trufflehog are not installed locally. I grepped the added lines for key, secret, token, password, PEM, `ghp_`, `github_pat_`, `sk-`, AKIA, `xox`, and credentialed postgres URLs. CI Gitleaks step | Grep: no real secret. The `nutrelia_local_only` URL in `e2e/nut-15-app-shell.spec.ts` is the documented local Docker dummy (README.md:25-32, docker-compose.yml:15) and is not a finding. CI Gitleaks: success |
| SAST | Semgrep is not installed locally; CI step `semgrep scan --error` with p/typescript, p/react and p/nextjs over `src e2e tests scripts prisma` | CI: success |
| Injection sinks | grep of the added lines for `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `style=`, `document.cookie`, `process.env`, `console.` | Only `document.cookie` (`sidebar.tsx:90`, a constant name and a boolean value) and a test assertion |
| Radix overlay / style injection | source read of `node_modules/@radix-ui/react-{tooltip,popper,dismissable-layer,portal,visually-hidden,focus-scope}` | No `<style>` creation and no get-nonce |
| Not run (per brief) | build and e2e: an e2e run is in progress in the main worktree, and static evidence was enough | CI e2e on a6b14bf: success |

## Verified without findings
| Area | Evidence | Result |
|---|---|---|
| `sidebar_state` cookie | `lib/sidebar-state.ts:19-28`: `Path=/`, `Max-Age` 1 year, `SameSite=Lax`, `Secure` when the page is HTTPS. The name is constant and the value is `String(boolean)`, so nothing can be injected into the cookie. Not HttpOnly because client JS writes it (architect ruling 14697). Written only at 1024 px and wider (`sidebar.tsx:87-93`) | Matches the architecture cookie inventory and AC-9 |
| Cookie read | `parseSidebarState` (`sidebar-state.ts:15`) uses an exact allow-list. The raw value never reaches HTML; the only output is `data-nav-desktop="expanded\|collapsed"`. The e2e test sends `<script>`, `garbage` and empty values, and all render expanded | No reflection (A03) |
| Preview banner | `preview-banner.tsx`: `getEnv()` from the `server-only` env module, `APP_ENV` is a zod enum (`local\|ci\|preview`); static copy only, with no environment name, host, version or build id | No information leak (A05) |
| Error page | `app/error.tsx` takes only `reset`; it never reads `error`, `message`, `digest` or `stack`; copy comes from a static JSON file. Next.js also redacts server error messages in production | No stack or code leak (A05, CWE-209) |
| Date parameter | `isValidDateParam` (`lib/dates.ts`): type check, exact length 10, ASCII-only `^\d{4}-\d{2}-\d{2}$` (no `u` flag, so no Unicode digits), range and calendar checks. Invalid input calls `notFound()` before any use. The H1 and title use the reformatted date, never the raw input. Not-found content never echoes the URL | No injection or reflection (A03) |
| Redirects `/`, `/diary` | target is built on the server from `todayInZone(DEFAULT_TIME_ZONE)`, with no user input | No open redirect (CWE-601) |
| Route focus, skip link | constant selectors and a constant `href="#main-content"` | No sink |
| `/dev/components` | only change is the Toaster mount; the existing APP_ENV gate is unchanged | n/a |

## Findings
| ID | Severity | File:line | OWASP / CWE | Issue | Attack / impact | Suggested fix |
|----|----------|-----------|-------------|-------|-----------------|---------------|
| SEC-01 | Minor | `e2e/nut-15-app-shell.spec.ts:229-239`; `src/components/ui/sidebar.tsx:15` | A05 / CWE-693 (regression guard) | The SEC-07 test is named "no Radix overlay opens", but it only counts `[role=dialog]` and popper wrappers **before any interaction**. It never opens the rail or menu-button Tooltip, which do open. It also never checks the property SEC-07 protects: no `<style>` element without a nonce, and no CSP violation. The comment at `sidebar.tsx:15` makes the same inaccurate claim. The AC-10 "clean page" test loads the six widths but opens no tooltip either | No exploit today, because Tooltip injects no style. But if a later story adds an overlay to the shell (for example a user-card DropdownMenu or the "Add food" chooser), this test would still pass while Radix's injected `<style>` is blocked, and nothing would remind the developer about `setNonce` | Change the test so it checks the property: install the `securitypolicyviolation` listener and a `MutationObserver` that records every added `<style>` and whether it has a nonce. Then focus a rail item at 768 px, focus the menu button at 1440 px, collapse the menu and focus a rail item again. Assert zero violations and zero `<style>` elements without a nonce. Rename it "no un-nonced `<style>` and no CSP violation while shell tooltips are open (SEC-07)". Correct the `sidebar.tsx:15` comment to "only Tooltip opens; it injects no `<style>`". Optional: a Vitest source guard that fails if `src/` imports `sheet`, `dialog`, `popover`, `select`, `dropdown-menu` or `react-remove-scroll` while `setNonce` is not wired |
| SEC-02 | Info | `src/lib/security-headers.ts:27` | A05 | ADR-007 is applied exactly (see the ruling above). Residual risk as the ADR accepts: after an HTML-injection bug, style attributes allow UI redressing. React escapes output and `img-src`/`font-src`/`connect-src` stay `'self'` | Accepted risk | None. Reviewers keep enforcing the ADR-007 rule that no `style` value is built from user data |
| SEC-03 | Info | Story Dev Context C30 SEC-07 (carry forward) | A05 | The trigger of the carried-forward rule should be precise. It applies to the first story that **mounts a component using `react-remove-scroll` / `react-style-singleton`**: Dialog, AlertDialog, Sheet, Popover, DropdownMenu, ContextMenu, Menubar, Select, and the Radix Toast viewport if it is ever used. It does not apply to Tooltip, HoverCard without modal, or Toaster (sonner) | Without that precision, the next story might wire `setNonce` needlessly, or skip it believing "only a tooltip" | scrum-master: reword the carried-forward line in the first such story (likely NUT-17 if it uses Select, or the S2/S5 meal chooser). When `setNonce` is wired, re-check the NUT-14 SEC-06 concern (a nonce attribute on a `<style>` readable by CSS selectors) against how `react-style-singleton` sets the attribute |
| SEC-04 | Info | `src/app/(app)/layout.tsx:18-24`; `src/components/app-shell/placeholder-user.ts` | A01 / CWE-862 (deferred by PO OQ-12) | `(app)` has no authentication guard, and the shell shows the synthetic user `demo_tester`. It reads no data and holds no personal data, so nothing is exposed now. Accepted by the PO for the S1 preview | When the first `(app)` route that reads user data lands, an unguarded layout would expose it | NUT-17 / subtask NUT-59: add a deny-by-default session check in `(app)/layout.tsx`, or in the proxy for `(app)` paths, **before** any data-reading page merges, and delete the placeholder. reviewer-security will check this in NUT-17 |
| SEC-05 | Info | `docs/07-qa/NUT-15-test-cases.md` AC5-06 | A03 | The hostile-path cases (`<script>`, `%00`, `%0d%0a`, `..%2F`, 100 KB path, broken `%` encoding) are designed but are not in the developer's spec. Static reading shows they are safe: strict validation, `notFound()`, and no echo of the input | None expected | qa-engineer: automate AC5-06 in this wave, as planned |

<details><summary>SEC-01 suggested test (sketch)</summary>

```ts
test("no un-nonced <style> and no CSP violation while shell tooltips are open (SEC-07)", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__sec07 = [] as string[];
    document.addEventListener("securitypolicyviolation", (e) => (window as any).__sec07.push(`[csp] ${e.violatedDirective}`));
    new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes)
        if (n instanceof HTMLStyleElement && !n.nonce) (window as any).__sec07.push("[style] no nonce");
    }).observe(document, { childList: true, subtree: true });
  });
  await openDiary(page, WIDTHS.tablet768);
  await sideMenu(page).getByRole("link", { name: "Diary", exact: true }).focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await openDiary(page, WIDTHS.site1440);
  await page.getByRole("button", { name: "Collapse menu" }).focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__sec07)).toEqual([]);
});
```
</details>

## Issues for other roles
- **scrum-master:** SEC-03, re-word the SEC-07 carry-forward trigger in the next overlay story.
- **developer (NUT-17 / NUT-59):** SEC-04, deny-by-default guard on `(app)` before any data route.
- **qa-engineer:** SEC-05 (AC5-06 hostile paths) and the ADR-007 G-11 hydration proof.
- **solution-architect:** none. ADR-007 follow-up "remove the `style-src-attr` item from #13" is still open on their side.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**: Blocker 0, Critical 0, Major 0, Minor 1 (SEC-01), Info 4
- CSP ruling: ADR-007 change accepted as implemented
- SEC-07 ruling: deferral accepted; Tooltips open but inject no `<style>`; no Sheet or other scroll-lock overlay at any width
- Artefacts written/updated: `docs/06-reviews/NUT-15/security.md` (uncommitted)
- Jira / GitHub updates: hand-off comment on NUT-15; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (SEC-04 is tracked by NUT-59)
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally (CI evidence used); local `npm audit` timed out
- Recommended next agent: orchestrator, to consolidate SEC-01 into the fix list with the other reviews

---

# Round 2 — Security delta review

| Field | Value |
|-------|-------|
| Review round | 2 |
| Base…branch | `5eb25ce..origin/feat/NUT-15-app-shell-diary` (42 files, +1264 / -457) |
| Commit reviewed | 9036e58 |
| Also reviewed | `qa/NUT-15-automation` (116eebd): `.github/workflows/nfr.yml`, `.github/lighthouserc.json` (QA may merge them) |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE** |

## Prior findings
| ID | Round-1 severity | Status | Evidence |
|----|------------------|--------|----------|
| SEC-01 | Minor | **Fixed** | `e2e/nut-15-app-shell-layout.spec.ts:286-334` now installs a `securitypolicyviolation` listener and a `MutationObserver` that records every added `<style>` whose `nonce` is empty. It then opens real tooltips: the rail item at 768 px, the menu button at 1440 px, and the rail item again after collapsing. It asserts `toEqual([])` and that no `[role=dialog]` exists. `expectTooltipLive` (`e2e/support/shell.ts:56`) waits for Radix's `data-state` on the trigger, so focus lands on the live trigger and not the pre-chunk element. The comment at `ui/sidebar.tsx:15-17` now says "only a Tooltip opens, and it injects no `<style>` element". CI e2e passed on 9036e58 (run 48933575353). One small gap: the watcher starts after `waitForAppReady`, so a style injected while the chunk is evaluating would escape the observer. The AC-10 test (`:352-373`) closes that gap. It registers the CSP listener with `addInitScript` before load and waits for the tooltip chunk at every width from 768 px, and in production any un-nonced `<style>` is a `style-src` violation. No action needed |
| SEC-02 to SEC-05 | Info | Unchanged and still valid | SEC-04 (no auth guard on `(app)`) stays with NUT-17 / NUT-59. SEC-05: QA's `35f18d2` adds the hostile-path specs on the QA branch |

## Focus checks requested by the orchestrator
| Check | Evidence | Result |
|-------|----------|--------|
| The lazy Tooltip chunk injects no un-nonced `<style>` | `label-tooltip-impl.tsx` imports only `ui/tooltip` (Radix Tooltip + Provider). The lockfile is unchanged (`@radix-ui/react-tooltip` 1.4.2). Grepping the installed `dist` of react-tooltip, popper, visually-hidden and presence for `createElement('style')`, `insertRule`, `get-nonce` and `setNonce` finds nothing. Popper positions through `element.style` (CSSOM), which CSP does not govern. VisuallyHidden uses a `style` attribute, which `style-src-attr 'unsafe-inline'` allows (ADR-007) | Pass |
| The chunk loads under the CSP | `script-src 'self' 'nonce-…' 'strict-dynamic'` (`security-headers.ts:16`, unchanged). The chunk comes from a static `import("./label-tooltip-impl")` (`label-tooltip.tsx:13`). Next's runtime, itself trusted by the nonce, inserts the `<script>` element, and `'strict-dynamic'` trusts it. The chunk is served from `/_next/static` on the same origin. Empirical proof: `expectTooltipLive` can only pass if the chunk ran, and the AC-10 init-script CSP listener reports zero violations at 768, 1023, 1024 and 1440 px. The PRF-02 spec confirms the chunk is fetched (`chunksWithTooltip() >= 1`) and is absent on a phone | Pass |
| `createLazyModule` | Fixed loader closure. No user-controlled specifier, no `eval` or `new Function`. A failed load is swallowed, so the page keeps working without tooltips, and the next request retries. Labels keep `aria-label`, so nothing depends on the chunk | Pass |
| `redirectToTodayDiary` (`src/server/redirect-to-today.ts`) open redirect (CWE-601) | The target is `todayDiaryPath(DEFAULT_TIME_ZONE)`, which yields `"/diary/" + todayInZone(...)`. It reads no request input (no `searchParams`, header, cookie or `next`/`returnTo` parameter). The constant `/diary/` prefix means the value can never become a protocol-relative `//host` or an absolute URL. `connection()` forces a per-request value, so no build-time date gets cached | Pass, no open redirect |
| Server-side "today" links (`navTargetHref`, `diaryDayPath`; layout, header, sidebar, bottom bar) | `today` is computed once in `(app)/layout.tsx:22` from server time and a constant zone. `navTargetHref` (`config/nav.ts:84`) joins it to a constant `href`. Nothing comes from the URL or the cookie. `isActivePath` now compares the pathname to the constant `activePath`, a string comparison and not a sink | Pass |
| Menu button `hydrated` state | `useSyncExternalStore` with a no-op subscribe. It changes only `aria-label` and `aria-expanded` | n/a, not security-relevant |
| Error page `retry` | Still never reads `error`, `message`, `digest` or `stack`, and its copy is static JSON. `message-files.test.ts` adds a guard: only the two allowed message files, only `error.tsx` and `global-error.tsx` may import the error copy, and values are strings only | Pass (A05, CWE-209) |
| `/dev/components` | Adds only `id="main-content"`, `tabIndex`. The APP_ENV gate is unchanged | Pass |
| Preview e2e second server (`e2e/nut-15-app-shell-preview.spec.ts`) | `spawn(process.execPath, [...])` with an argument array and no shell, so nothing can be injected. It runs on localhost only, with `stdio: "ignore"` so the env does not reach logs, and kills the server in `afterAll`. `LOCAL_DATABASE_URL` is the same documented local Docker dummy, now exported from `playwright.config.ts` instead of duplicated | Pass |

## QA's `.github/workflows/nfr.yml` and `.github/lighthouserc.json` (if they land)
| Check | Evidence | Result |
|-------|----------|--------|
| Trigger | `on: workflow_dispatch` only. No `pull_request_target`, no `workflow_run`, no `issue_comment`, no fork-controlled input | Pass |
| Token scope | `permissions: contents: read` at the top level, and `actions/checkout` sets `persist-credentials: false` | Pass (least privilege) |
| Secrets | No `secrets.*` reference. The DB URLs are `nutrelia_ci_only` placeholders on localhost, the same as `ci.yml` | Pass |
| Action pinning | checkout `3d3c42e…`, setup-node `8fccf15…` and upload-artifact `cf430e0…` are full SHAs, identical to `ci.yml` | Pass |
| Script injection | No `${{ github.event.* }}` or other untrusted context inside `run:` (only `env.NODE_VERSION`) | Pass |
| Report upload | `upload.target: "filesystem"`, not `temporary-public-storage`, so reports never go to Google's public LHCI storage. They are a private workflow artifact for 7 days. `server.log` is not uploaded | Pass |
| Lighthouse targets | `localhost:3100` only, no external URL | Pass |
| Supply chain | `npx --yes @lhci/cli@0.17.0` pins the top-level version, but its dependencies resolve fresh, without a lockfile, on each dispatch. See SEC-06 | Info |

## New findings
| ID | Severity | File:line | OWASP / CWE | Issue | Attack / impact | Suggested fix |
|----|----------|-----------|-------------|-------|-----------------|---------------|
| SEC-06 | Info | `qa/NUT-15-automation: .github/workflows/nfr.yml` (step "Lighthouse (mobile, 3 runs per URL, median)") | A08 / CWE-829 | `npx --yes @lhci/cli@0.17.0` installs an unlocked transitive tree on each manual run. This is the same pattern `ci.yml` already accepts for Playwright and Semgrep tooling | Low. A compromised transitive release could run code in a job that has a read-only token, no secrets and no persisted credentials, and that only a maintainer can start. Nothing to steal, nothing to push | Optional, no action for this story. If the job ever gains secrets or write permissions, move `@lhci/cli` into `devDependencies` (lockfile-pinned, audited by `npm audit`) or install it with `npm ci` from a dedicated lockfile |

No Blocker, Critical, Major or Minor findings in the round-2 diff.

## Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Delta review | `git diff 5eb25ce..origin/feat/NUT-15-app-shell-diary` (42 files). I read in full every changed `src/` file, `e2e/support/shell.ts`, the SEC-07 and AC-10 specs and the preview spec | See above |
| CSP config | `security-headers.ts`, `proxy.ts`, `next.config.ts` at 9036e58 | Unchanged since round 1 |
| Dependency change | `git diff … -- package.json package-lock.json` | Empty. No new dependency, so the audit result from round 1 stands. CI `security` job (includes `npm audit --audit-level=high`) on 9036e58: success |
| Secret scan | gitleaks and trufflehog are not installed locally. I grepped the added lines for key, secret, token, password, PEM, `ghp_`, `github_pat_`, `sk-`, AKIA, `xox` and credentialed DB URLs, and also read `nfr.yml` and `lighthouserc.json` | Only the documented `nutrelia_local_only` local Docker dummy (moved, not new). CI Gitleaks on 9036e58: success |
| SAST | Semgrep is not installed locally; I relied on the CI `security` job | CI: success |
| Injection sinks | grep of the added `src` lines for `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `style={`, `document.cookie`, `process.env`, `searchParams`, `headers()`, `import(` | Only the static `import("./label-tooltip-impl")` and a test import |
| Radix style injection | grep of `node_modules/@radix-ui/react-{tooltip,popper,visually-hidden,presence}/dist` for `<style>` creation and get-nonce | None |
| CI on head | `gh run view 48933575353` | quality, security, e2e: success |
| Not run (per brief) | local build and e2e (read-only review, main worktree) | CI evidence used |

## Issues for other roles
- **qa-engineer:** SEC-06 is optional and needs no change before merging `nfr.yml`.
- **developer (NUT-17 / NUT-59):** SEC-04 still applies: a deny-by-default guard on `(app)` before any data-reading route.
- **solution-architect / scrum-master:** SEC-03 carry-forward (wire `setNonce` in the first story that mounts a scroll-lock overlay) is unchanged. `LabelTooltip` does not change that trigger.

## Hand-off (round 2)
- Status: COMPLETE
- Verdict: **APPROVE**. Open: Blocker 0, Critical 0, Major 0, Minor 0. Info 5 (SEC-02 to SEC-06). SEC-01 verified fixed
- Artefacts written/updated: `docs/06-reviews/NUT-15/security.md` (round 2 appended, uncommitted)
- Jira / GitHub updates: hand-off comment on NUT-15; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally (CI evidence used)
- Recommended next agent: orchestrator, to record security APPROVE in the story gate
