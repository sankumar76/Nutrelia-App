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

---

# Round 3 (F2 delta) — Security review of the DEF-009 fix

| Field | Value |
|-------|-------|
| Review round | 3 (F2 delta, exit criterion E2) |
| Base…branch | `aadc88d..5a160ec` (`origin/feat/NUT-15-app-shell-diary`, PR #46). Scope: F2 (`src/lib/dates.ts`, `src/proxy.ts` and their tests). F3 (`skip-link.tsx`, class change only) checked: no security relevance |
| Commit reviewed | 5a160ec |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

IDs in this file are NUT-15 scoped. SEC-07 is skipped because this file already cites NUT-14's SEC-07.

## Prior findings
| ID | Status | Evidence |
|----|--------|----------|
| SEC-05 (A03, request-path parsing, AC5-06) | **Fixed for the documented paths; one residual bypass (SEC-08)** | Malformed percent-encoding in the date segment no longer reaches Next's param decoder through the proxy. CI run 48964543517 on 5a160ec (production build): AC5-06 "lone percent" (`/diary/%`) and "bad utf-8" (`/diary/%E0%A4%A`) now pass every assertion (status in 400/404, no echo, security headers and CSP nonce present, `x-nonce` not leaked, < 1 s). They show as red only as "Expected to fail, but passed", because the two `test.fail` markers are stale. QA removes them under F2 |
| SEC-02 to SEC-04, SEC-06 | Unchanged | Not touched by this delta |

## Focus checks requested by the orchestrator
| Check | Evidence | Result |
|-------|----------|--------|
| Are other errors swallowed? | `src/lib/dates.ts:101-107`: the `try` holds only `decodeURIComponent(segment)`. `catch` returns `true` only for `instanceof URIError` and rethrows anything else. `decodeURIComponent` can throw only `URIError` (ECMA-262), so the rethrow is defensive. If a non-URIError were thrown, the proxy would fail closed with a 500 and the error would not be hidden | Pass (CWE-390 / CWE-755 not present) |
| Same decoder as Next.js | Next 16.5.0 `shared/lib/router/utils/route-matcher.js:17-21` decodes each param with `decodeURIComponent` and throws `DecodeError` on failure. The guard uses the same function, so the set of rejected inputs is identical: no input is accepted by the guard and then rejected by Next. Probed: `%`, `%ED%A0%80` (lone surrogate), `%F4%90%80%80` (> U+10FFFF) and `%FF` all throw `URIError`; `%00`, `%2F` and `%252F` decode | Pass |
| Is hostile input reflected? | Rewrite target is the constant `NOT_FOUND_REWRITE_PATH` (`src/proxy.ts:6`, `:32`), and `target.search = ""` (`:33`) drops the query. Next returns `x-middleware-rewrite: /not-found-malformed-path` to the client (`resolve-routes.js:496`); that is a constant and reveals nothing useful. Root `not-found.tsx` and `NotFoundContent` read no params, pathname, headers or search params. The unit test `proxy.test.ts` "does not echo the hostile path" and the CI AC5-06 body checks agree | Pass (A03, CWE-79 / CWE-113) |
| Headers and CSP nonce intact on the rewrite | `NextResponse.rewrite(target, init)` gets the same `init` as `next()` (`src/proxy.ts:28`, `:34`), so `x-nonce` and the request CSP reach the rendered 404, and `:38` sets the response CSP on both branches. Unit test: `x-middleware-request-x-nonce` and the request CSP are present. CI AC5-06 `expectSecurityHeaders` passes for both malformed paths: HSTS, nosniff, XFO, referrer, permissions, CSP with a nonce, no `x-powered-by`, no leaked `x-nonce`. ADR-007 policy unchanged (`security-headers.ts` not in the diff) | Pass (A05) |
| Open redirect / SSRF through the rewrite | It is a rewrite, not a redirect: no `Location` header and no 3xx. The target is `request.nextUrl.clone()`, so it has the request's own origin. Next relativizes it against `initURL` (`resolve-routes.js:495`, `relativize-url.js` `parseRelativeURL`). Middleware's `request.url` is that same `initURL` (`next-server.js:1171`), and `initURL` is built from the configured hostname and port, not the `Host` header (`resolve-routes.js:119`; `trustHostHeader` is not set in `next.config.ts`). The origins always match, so the destination is relative, `parsedUrl.protocol` is empty, and the external-proxy branch (`:498`) is never taken. No user input reaches host, path or query | Pass (A10, CWE-601 / CWE-918) |
| Matcher bypass: encoded slash | `/diary/%2F%` gives segment `%2F%`, which is flagged. `/diary/%2F` decodes, then `isValidDateParam` sends it to 404 (pre-existing). Splitting at a literal `/` never cuts a valid escape, because escapes contain no `/` | Pass |
| Double encoding | `%25%` is flagged and `%25` passes (unit tests `dates.test.ts`). Next decodes only once, so `%252F` gives `%2F` as a string, which is rejected by date validation | Pass |
| Trailing segment | `/diary/<seg>/…` checks only the first segment. That matches the router: `/diary/[date]` binds one segment, and `/diary/2026-11-18/%` cannot match it, so the router never decodes it and gives 404. `/diary/%/x` is flagged, which is stricter but harmless. A trailing slash (`/diary/%/`) gets Next's built-in 308 before the proxy runs (accepted exception, #14), and the follow-up request is then caught | Pass |
| Case | `/DIARY/%` and `/Diary/%` are not flagged, but App Router matching is case-sensitive and no root dynamic or catch-all route exists. The route tree at 5a160ec has exactly one dynamic segment, `(app)/diary/[date]`, so the router never decodes them. AC4-19 asserts that case variants give 404 | Pass |
| Dot segments and backslashes | `nextUrl.pathname` is WHATWG-normalized (`/x/../diary/%` and `/diary\%` both become `/diary/%`), so in these cases the guard is stricter than the raw router. Next also 308-normalizes `\` and `//` before middleware runs | Pass |
| Matcher exclusions | `_next/static`, `_next/image` and `favicon.ico` skip the proxy, but none of those prefixes can match `/diary/[date]` in the raw router | Pass |
| Request header that disables the proxy | See **SEC-08** | Minor |
| Guard only on `/diary/` | See **SEC-09**. Correct for today's route tree, but it does not carry over to future dynamic routes | Minor |

## New findings
| ID | Severity | File:line | OWASP / CWE | Issue | Attack / impact | Suggested fix |
|----|----------|-----------|-------------|-------|-----------------|---------------|
| SEC-08 | Minor | `src/proxy.ts:44-49` (matcher `missing`), with the guard at `:30` | A04 / CWE-755 (also CWE-436, interpretation conflict) | The DEF-009 guard runs only when the proxy runs. The matcher skips the proxy for any request that carries `Next-Router-Prefetch` (any value) or `Purpose: prefetch`. These are client-controlled request headers. **Verified locally** on the server at :3100 (an earlier build with the same matcher): `GET /` with either header returns no `Content-Security-Policy`, so the proxy did not run. **Inferred, not run** (no NUT-15 build allowed in this review): `GET /diary/%` with either header reaches the route matcher unguarded and answers 500, exactly as before the fix | An anonymous client adds one header and gets a 500 again. No data is exposed: the error page is static (`error.tsx`, SEC checks round 2). But AC5-06 ("hostile paths never 5xx") is met only for header-less requests. Once STORY-01.08's 5xx alert is live (NFR-13), anyone can raise error alarms and Sentry events at will, which was master's reason for fixing DEF-009. A real browser never prefetches a malformed URL, because `<Link>` emits valid encoding | Make the guard independent of the prefetch exclusion. Option A, the smallest change: add a second matcher entry with no `missing`, so that no header can opt a diary path out of the guard:<br>`matcher: [ { source: "/((?!_next/static\|_next/image\|favicon.ico).*)", missing: [...] }, { source: "/diary/:path*" } ]`<br>Prefetches of `/diary/*` then also get a fresh nonce and CSP, which is harmless and cheap. Option B, if SEC-09 is adopted: put the route-agnostic check under its own matcher entry without `missing`. **QA test idea:** extend AC5-06 to send `/diary/%` and `/diary/%E0%A4%A` once with `Next-Router-Prefetch: 1` and once with `Purpose: prefetch`, and expect a status in 400/404 and never 5xx. Fix it in this pass if F2 is reopened; otherwise the orchestrator adds it to #58 (E5 rule) |
| SEC-09 | Minor | `src/lib/dates.ts:97-100` (`/diary/` prefix), `src/proxy.ts:30` | A04 / CWE-755 | The guard is route-specific. The developer notes that every future dynamic route (`[id]`, catch-all `[...x]`, `app/api/**/[param]/route.ts`) has the same Next.js decode-then-500 behaviour, and Next's matcher decodes catch-all params per segment (`route-matcher.js:29`). The first story that adds a dynamic segment silently brings DEF-009 back unless someone remembers this helper | The same as DEF-009 on every new dynamic route, including API routes, where a 500 would also hit the NFR-13 alerting | **Yes, this should become an architecture rule rather than a per-route habit.** Make the check route-agnostic in `src/proxy.ts`, and keep the URIError-only catch:<br>`export function hasMalformedPercentEncoding(pathname: string): boolean { try { decodeURIComponent(pathname); return false; } catch (error) { if (error instanceof URIError) return true; throw error; } }`<br>Decoding the whole pathname rejects exactly the paths that have a malformed escape in some segment, because valid escapes never contain `/`. It needs no route list. Side effect: `/api/...%` gets the HTML 404 instead of a JSON 404, which is acceptable because no API route can serve such a path. Proposed rule for architecture §8 (C15): *"Request paths that are not valid percent-encoding are answered with the standard 404 by `src/proxy.ts` before routing, for every route; no request header may exempt a path from this check (SEC-08)."* Owner: solution-architect (rule), developer (implementation). Due: before the gate of the first story that adds a dynamic route segment. It may land in this pass together with SEC-08 |

No Blocker, Critical or Major findings in the F2 delta.

## Checks Run (round 3)
| Check | Command / method | Result |
|-------|------------------|--------|
| Delta review | `git diff aadc88d..5a160ec` (6 files). Read `src/proxy.ts` in full at 5a160ec, plus `src/lib/dates.ts`, `security-headers.ts`, `next.config.ts`, root `not-found.tsx` and the AC5-06 spec and fixtures | See above |
| Next.js internals (16.5.0, installed) | Read `route-matcher.js`, `resolve-routes.js` (middleware rewrite handling, `initURL`), `relativize-url.js` and `next-server.js` (middleware request URL) | Same decoder; rewrite stays same-origin |
| Unit tests | `npx vitest run src/proxy.test.ts src/lib/dates.test.ts --coverage.enabled=false` | 2 files, 97 tests passed |
| Decoder and URL probes | `node -e` with `decodeURIComponent` and `new URL()` on the edge cases above | As recorded |
| Prefetch-header proxy skip | `curl -H "Next-Router-Prefetch: 1"` and `-H "Purpose: prefetch"` against the already-running local build on :3100 (an earlier build with the same matcher; nothing was started or built) | No CSP header on either request, so the proxy was skipped (basis of SEC-08) |
| CI on head | `gh run view 48964543517` | security: success; quality: success. e2e: 445 passed, 3 "failed", each of them **"Expected to fail, but passed"**: AC7-09 skip link (F3) and AC5-06 lone percent and bad utf-8 (F2). Stale markers only; QA removes them (F2/F3). All other AC5-06 hostile paths pass |
| Dependency change | `git diff --name-only aadc88d..5a160ec -- package.json package-lock.json` | Empty. No audit needed; CI `security` job (includes `npm audit --audit-level=high`) succeeded |
| Secret scan | gitleaks, trufflehog and semgrep are not installed locally. Grepped the added lines for key, secret, token, password, PEM, `ghp_`, `github_pat_`, `sk-`, AKIA, `xox` and credentialed DB URLs | No match. CI Gitleaks and Semgrep (security job) succeeded on 5a160ec |
| Not run (per brief) | build, e2e, NUT-15 server | Prefetch-header 500 on `/diary/%` is inferred; QA test idea given in SEC-08 |

## Issues for other roles
- **solution-architect:** adopt the SEC-09 rule in architecture §8 / C15. Also note for NUT-17 / NUT-59 (SEC-04): because of the prefetch `missing` clause, `src/proxy.ts` does not see every request. The planned auth redirect in the proxy must stay a convenience only, with `requireUser()` in every page, action and route remaining the enforcing control (as §8 already says).
- **developer:** SEC-08 (matcher entry) and, if the architect agrees, SEC-09 (route-agnostic helper). Both are small.
- **qa-engineer:** remove the two AC5-06 `test.fail` markers and the AC7-09 marker, which are now stale and keep CI red. Add the prefetch-header variants from SEC-08.
- **orchestrator:** if F2 is not reopened, add SEC-08 and SEC-09 to #58 (E5 rule).

## Hand-off (round 3)
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (F2 delta). Blocker 0, Critical 0, Major 0, Minor 2 (SEC-08, SEC-09), Info 0 new. SEC-05 is fixed for the documented paths
- Artefacts written/updated: `docs/06-reviews/NUT-15/security.md` (Round 3 appended, uncommitted)
- Jira / GitHub updates: hand-off comment on NUT-15; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (SEC-09 is proposed as an architecture rule)
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally (CI evidence used); no NUT-15 build was available to confirm SEC-08 at runtime
- Recommended next agent: orchestrator, to record security E2 as satisfied and route SEC-08/SEC-09 (fix in pass, or #58)

---

# Round 3 addendum — SEC-08 / SEC-09 fix (`5a160ec..812c186`)

| Field | Value |
|-------|-------|
| Commit reviewed | 812c186 (`origin/feat/NUT-15-app-shell-diary`) |
| Diff | `src/proxy.ts`, new `src/lib/request-path.ts`; tests in `src/proxy.test.ts` and `src/lib/request-path.test.ts`. `hasMalformedDiaryDate` and its tests were removed from `dates.ts` / `dates.test.ts`. No docs, config or dependency change |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE** |

## Prior findings
| ID | Status | Evidence |
|----|--------|----------|
| SEC-08 | **Fixed** | `src/proxy.ts:47-49`: the matcher is now the plain string `"/((?!_next/static\|_next/image\|favicon.ico).*)"`, with no `has` or `missing` condition, so no request header can opt a page path out of the proxy. Unit tests `proxy.test.ts` run three prefetch header sets (`next-router-prefetch`, `purpose: prefetch`, both plus `rsc: 1`). They show that a malformed path is still rewritten and a valid path still gets a nonce and CSP. A test pins `config.matcher` to that exact string, so re-adding `missing` (which Next's CSP guide example contains) fails CI. The developer reports a production-build check: 404 with CSP with no header, with `Next-Router-Prefetch: 1` and with `Purpose: prefetch`. I could not repeat it, because no local server was running and builds are out of scope. The unit evidence and the matcher pin are enough to close the finding |
| SEC-09 | **Fixed** | `src/lib/request-path.ts:10-17` decodes the whole pathname, catches only `URIError` and rethrows anything else. It is called for every proxied path (`src/proxy.ts:31`). Whole-path decoding rejects exactly the paths with a broken escape in some segment, because a valid escape never contains `/` (as stated in round 3). Covered: `/%`, `/%/diary`, `/diary/2026-11-18/%`, `/qa-missing/%E0%A4%A`, `/api/health%`. Still passed through: `/caf%C3%A9`, `/diary/%2F`, `/diary/%25`, `/diary/%E0%A4%A4`. The rewrite target, the cleared query (with a new `?x=1` non-echo test), the nonce hand-off and the response CSP are unchanged from round 3 |

## Side effects of removing `missing`
| Concern | Analysis | Result |
|---------|----------|--------|
| Static assets now proxied? | No. The negative lookahead for `_next/static`, `_next/image` and `favicon.ico` is unchanged. Only requests that carry a prefetch header are newly proxied. `public/` has no files at 812c186. Asset paths that were proxied before (anything outside those three prefixes) are unchanged | No change |
| Nonce and CSP on prefetch responses | Prefetches now get a fresh nonce: `x-nonce` reaches `RootLayout` (`src/app/layout.tsx:44`), and the response gets a CSP header. Prefetch responses are RSC payloads fetched by the client router. A browser ignores a CSP header on a `fetch` response, and the client never executes `<script>` elements decoded from a payload. Non-prefetch RSC navigations (`RSC: 1`) already went through the proxy with a fresh nonce per request; that was verified by the SEC-01 and AC-10 e2e checks with zero CSP violations. Prefetches now behave the same way. Before this change they rendered with no `x-nonce` at all, which was no better for the document's nonce. `strict-dynamic` keeps trusting scripts loaded by Next's nonce-trusted runtime. `x-nonce` and `x-middleware-request-*` are stripped from responses as before; AC5-06 asserts no `x-nonce` leak | No security regression |
| Caching | Pages already render per request (`connection()` in the root layout, and a nonce on every non-prefetch request). The response already carries `Vary: rsc, next-router-prefetch, …` and `Cache-Control: private, no-cache, no-store`. A per-request CSP on a prefetch adds no shared-cache risk, because nothing cacheable carries the nonce. The only cost is one proxy invocation per prefetch (a UUID and header copies). That is a performance and billing question, not a security one; see reviewer-performance | No security side effect |
| Other bypass headers | No `has`/`missing` remains. Next 16.5.0 is not affected by the `x-middleware-subrequest` middleware bypass (CVE-2025-29927, fixed in 15.2.3) | Pass |
| `/api/*` with a broken escape | Answers the HTML root 404 instead of a JSON 404. No API route can serve such a path, so nothing is lost | Accepted |

## Is the C15 / architecture §8 rule still needed?
The code now enforces the rule centrally, and the matcher pin test stops the most likely regression. The architecture does not yet say why the matcher must stay unconditional or what the proxy guarantees. A later story (the NUT-17/NUT-59 auth redirect, or the STORY-01.08 request ID) could copy Next's documented `missing` example or move the guard. I therefore keep the rule as a **documentation follow-up, not a merge condition**. It is recorded as **SEC-10 (Info)**:

| ID | Severity | File:line | OWASP / CWE | Issue | Suggested fix |
|----|----------|-----------|-------------|-------|---------------|
| SEC-10 | Info | `docs/04-architecture/architecture.md` §8 / C15 (no text yet); code at `src/proxy.ts:43-49`, `src/lib/request-path.ts` | A04 | The proxy's two guarantees are not written in the architecture: every page path is checked for malformed percent-encoding, and no request header can skip the proxy | solution-architect adds one sentence to §8 (C15): *"`src/proxy.ts` runs for every path except `_next/static`, `_next/image` and `favicon.ico`, with no `has`/`missing` condition, and answers the standard 404 for any path that is not valid percent-encoding (DEF-009, SEC-08/09). Auth checks in the proxy are a convenience only; `requireUser()` in each page, action and route is the control."* Owner: solution-architect, through #58; it is not needed for this merge |

## Checks Run (addendum)
| Check | Result |
|-------|--------|
| `git diff 5a160ec..812c186` (6 files, all read) | See above |
| `npx vitest run src/proxy.test.ts src/lib/request-path.test.ts src/lib/dates.test.ts --coverage.enabled=false` | 3 files, 112 tests passed |
| CI run 48970829731 on 812c186 | security: success (`npm audit`, Gitleaks, Semgrep); quality: success. e2e: the only 3 failures are again "Expected to fail, but passed" (AC7-09 and AC5-06 lone percent / bad utf-8). These are stale `test.fail` markers that QA must remove; they are not regressions |
| Dependencies / secrets | No `package*.json` change. I grepped the added lines for secret patterns: none found |
| Not run (per brief) | build, e2e, a runtime probe of 812c186 (no server running) |

## Hand-off (round 3 addendum)
- Status: COMPLETE
- Verdict: **APPROVE**. Open: Blocker 0, Critical 0, Major 0, Minor 0 (SEC-08 and SEC-09 fixed), Info 1 new (SEC-10, documentation)
- Artefacts written/updated: `docs/06-reviews/NUT-15/security.md` (addendum appended, uncommitted)
- Jira / GitHub updates: one-line comment on NUT-15
- Open questions: none · Risks raised: none new
- Recommended next agent: qa-engineer to remove the 3 stale `test.fail` markers so that CI turns green (E4); orchestrator to record security E2 and add SEC-10 to #58
