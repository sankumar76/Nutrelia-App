# Review Report — NUT-15 (STORY-01.05) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-15-app-shell-diary` (PR #46, merge-base d6727c9) |
| Commit reviewed | a6b14bf0a713442b7127d7d65901f07d7a584975 |
| Date | 2026-12-11 |
| **Verdict** | **REQUEST CHANGES** (one Major; it clears with a recorded architect ruling, no code change needed) |

## Summary
The code is in good shape against the rule-book. Lint, Prettier and `tsc --noEmit` are clean on the reviewed commit. Naming, layering (`components/app-shell`, `config/`, `lib/` pure helpers, Server Components by default, `"use client"` only for the menu button, active-link and route-focus helpers), doc comments that explain why, strings from `en.json`, a synthetic placeholder user, no new dependency, and Conventional Commits with `[NUT-15]` are all as the standards ask. The one blocking item is a deliberate but unrecorded exception to the one-resource-file rule (NFR-10). The other findings are small consistency items (a duplicated 64 px value, an arbitrary 1280 px value, an out-of-date source-tree doc, a long e2e file, `as` casts in test helpers).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 7 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint .` (HEAD a6b14bf, main worktree) | exit 0, no errors or warnings |
| Format check | `npx prettier --check .` | exit 0, "All matched files use Prettier code style!" |
| Type check | `npx tsc --noEmit --incremental false` | exit 0 |
| Dependencies | `git diff` of `package.json` / lockfile | unchanged; no new library |
| Secret scan | manual grep of the diff for keys, tokens, URLs with credentials | no secrets; one local-only docker credential string duplicated (STD-07) |
| Gitleaks / Semgrep / `npm audit` | not run (CI jobs; not configured to run locally in this review) | n/a |
| Vitest, build, e2e | not run by me (quality loop evidence is in the PR Dev Record; e2e in progress in the main worktree) | n/a |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | **Major** | `src/messages/error-page.en.json` (new), `src/app/error.tsx:6,12` | Coding Standards §10 Frontend "All user-facing strings live in one resource file (NFR-10)"; Architecture §10 `messages/en.json` "every user-visible string" | The error page's four strings (and its document title) live in a second resource file. The reason (a root-segment Client Component cannot import `en.json` without shipping every string; 199.0 KB of a 200 KB budget on `/diary/[date]`) is sound and measured, but the exception exists only in the PR body and a code comment. Neither the architecture nor the decision log records it, and nothing stops a later story adding more copy to the "wrong" file or the two files drifting. | Rule-book exception without approval. Translators and copy editors find strings in two places; the next developer has no rule for when a string may leave `en.json`. | No code rework needed. (1) Architect adds a line to Architecture §10 "Strings on the client": strings used by Client Components in the root segment (`error.tsx`) may live in `src/messages/<name>.en.json`, each with a one-line reason, and records it in the decision log (or master accepts the PR rebuttal). (2) Add a Vitest guard in `tests/` that lists the allowed extra message files, so a new one fails the build until the list is edited deliberately. |
| STD-02 | Minor | `src/messages/error-page.en.json:2`, `src/app/error.test.tsx:50` | §1 "No magic numbers or strings"; §10 one source for copy | `documentTitle` hard-codes the brand and separator (`"Something went wrong \| Nutrelia"`), repeating `App.name` and `App.titleTemplate` (`"%s \| Nutrelia"`) in `en.json`. The test pins the literal, so a rename would pass in both places while the pages disagree. | Brand name now lives in two files; a rename or template change leaves the error page's tab title behind. | Keep the string, but add one assertion in `error.test.tsx`: `expect(copy.documentTitle).toBe(messages.App.titleTemplate.replace("%s", copy.title))`. The test then fails on any drift, and the second pin of the literal can go. |
| STD-03 | Minor | `src/app/(app)/layout.tsx:26`; `src/app/globals.css:346`; `src/components/app-shell/bottom-bar-tab.tsx:32` | §1 "No magic numbers"; §10 Frontend "design tokens ... defined once in the Tailwind config / CSS variables" | The bottom bar height (64 px plus the safe-area inset) is written four times: `[--bottom-bar-h:calc(4rem+env(...))]` in the layout, `calc(4rem + env(...))` in the `scroll-padding-bottom` rule, `h-16` on the tab, and `BOTTOM_BAR_PX` in the e2e spec. A token `--s8: 64px` already exists (`globals.css:61`). | If the bar height ever changes (UX §4.3), one of the copies is missed and the last line of a page hides under the bar, or focus scrolls under it. | Define `--bottom-bar-h` once in `globals.css`: `:root { --bottom-bar-h: calc(var(--s8) + env(safe-area-inset-bottom)); } @media (width >= 768px) { :root { --bottom-bar-h: 0px; } }`. Use it in the scroll-padding rule and in `PageContainer`; remove the arbitrary property from the layout. Give the tab `h-(--s8)` (or the same variable) so the bar and its tabs cannot diverge. |
| STD-04 | Minor | `src/components/app-shell/page-container.tsx:22` | §1 "No magic numbers"; §10 Frontend (Tailwind tokens) | `max-w-[1280px]` is an arbitrary value for UX §4.1's 1280 px container. | Arbitrary values hide the intent and are not found by a token search. | `max-w-7xl` is exactly 80rem = 1280 px; use it (or a named `--container-page` theme token if the UX spec should own the number). |
| STD-05 | Minor | `docs/04-architecture/architecture.md` §10 source tree (lines ~762-800) | §8 "README/config docs updated when behaviour changed"; Architecture §10 "New ... need a line in this tree" | The tree was not updated for files this story adds: `config/nav.ts`, `config/app.ts` (the `config/` line still lists only nutrition-guidelines, units, matching, features, diary-columns), `lib/sidebar-state.ts`, `lib/text/initials.ts` (only "text" is named), `messages/error-page.en.json` and `tests/support/{intl,render}.tsx` helpers. | The tree is the map reviewers use for the layering check; stale lines make the next layering review guess. | Architect adds the files to the §10 tree in one line each (issue for `solution-architect`; I only report). |
| STD-06 | Minor | `e2e/nut-15-app-shell.spec.ts` (476 lines) | §1 "files <= 400 lines" (justify exceptions inline) | The new spec is 76 lines over the limit and carries no inline justification. It already groups by AC (menu at each width, collapse, keyboard and focus, banner with a second server), which are natural split points. The three pre-existing NUT-14 specs that this diff touches (`nut-14-qa-tokens-theme.spec.ts` 651, `nut-14-qa-focus-motion.spec.ts` 426) are already over; I do not ask for those to be split here. | Long files are harder to review and to run selectively. | Split into `nut-15-app-shell-layout.spec.ts` (AC-1 to AC-3, AC-9, AC-10) and `nut-15-app-shell-a11y.spec.ts` (AC-5 to AC-8), sharing the helpers through `e2e/support/`; or add a one-line justification at the top. |
| STD-07 | Minor | `e2e/nut-15-app-shell.spec.ts:394-396` | §1 DRY; §5 "Secrets come from ... environment"; §11 Gitleaks | The fallback `postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia` is a second copy of `LOCAL_DATABASE_URL` in `playwright.config.ts:6`. It is the documented local-docker credential, not a secret, but a URL with a user and password string is what Gitleaks and Semgrep rules flag, and two copies can drift. | One more place to update, one more potential scanner hit. Cross-ref reviewer-security (Info there). | Export the constant from a shared `e2e/support/` module (or read it from `playwright.config.ts`) and import it. |
| STD-08 | Minor | `tests/support/render.tsx:17,21,22`; `src/app/error.test.tsx:14,18,28,64` | §10 TypeScript "no `as` casts except on validated data" | Test helpers use `as` casts: `type as (props) => Promise<ReactNode>`, `props["children"] as ReactNode`, `... as AnyElement`, `node as ReactNode[]`, and `{...({ error, reset } as { reset: () => void })}` (a cast to hide the `error` prop), plus `(onClick as () => void)()`. ESLint does not flag them, so this is a rule-book point, not a tool failure. | Casts in a shared helper spread to every test that imports it, and turn real type errors into silent passes. | Narrow instead of cast: `typeof onClick === "function"` before calling; `Array.isArray(node)` already narrows `node` to `any[]`/`unknown[]` (iterate with a type guard); for the `error` prop pass a real `Error & { digest?: string }` typed value rather than casting it away. For `resolveAsync`, a small `isAsyncComponent(type): type is (props) => Promise<ReactNode>` guard replaces the first cast. |
| STD-09 | Info | `src/app/(app)/diary/[date]/page.test.tsx:15`; `src/components/app-shell/app-sidebar.test.tsx:6,14`; `not-found-content.test.tsx:8`; `preview-banner.test.tsx:11` | §2 readability; Architecture §10 (tests/support) | Co-located tests reach `tests/support/*` with `../../../../../tests/support/intl`. Works and lint-clean, but the depth is fragile when a file moves. | Readability only. | Add a `@tests/*` path alias (tsconfig + Vitest `resolve.alias`) when the next story adds more of these. |
| STD-10 | Info | `src/components/ui/sidebar.tsx:58-115` | §1 function <= 40 lines; §10 "prefer `readonly` properties" | `SidebarProvider` is about 55 lines and the shadcn-derived prop types are not `readonly`. This is vendored shadcn code under ADR-005, and the file header lists every local edit and its reason, which is the "justify exceptions inline" the rule asks for. No action; praise for the edit list. If the state logic grows, move the two media-query hooks into `lib/` or a `use-sidebar-state.ts`. | none | none required |
| STD-11 | Info | `src/lib/dates.ts:58,82` | §1 "Fail fast and loudly" | Two unreachable fallbacks `?? ""` (`part()` in `todayInZone`, `month ?? ""` in `formatDiaryDate`) would produce a malformed string such as `0000--` rather than throw if ICU ever omitted a part. Rest of the module fails loudly (RangeError on bad zone or date). Cross-ref reviewer-quality. | Theoretical | Throw `new RangeError(...)` in the fallback branch so the module has one failure style. |
| STD-12 | Info | PR #46 scope (`docs/**`, `e2e/nut-14-*`, `tests/acceptance/nut-11,14/*`) | §9 "one logical change per commit; no unrelated changes" | The diff against `master` also contains docs authored by other roles (architecture v1.0.6, ux-spec 0.8, ADR-005/007, the QA test cases) that arrived by merging the docs and QA branches, and edits to NUT-11 / NUT-14 tests that pinned pre-NUT-15 behaviour. All are traceable to NUT-15 (ADR-007, C30/C31, UX rulings) and each commit has a Conventional Commit with `[NUT-15]`; the Dev Record lists the test edits. Noted so the squash message and the orchestrator's scope check mention them. | none | none required |
| STD-13 | Info | `src/app/error.tsx:17` | §4 "never swallow exceptions silently" | The boundary deliberately ignores `error` (correct: nothing may leak to the page). There is no reporting call, which is acceptable until Sentry lands (H6b); Next.js logs the server-side error. | none today | When error reporting is added, call it from a `useEffect` in this component and keep rendering none of the error. Track on the Sentry story, not here. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current**
```tsx
// src/app/error.tsx
import text from "@/messages/error-page.en.json";
```
**Suggested guard** (new `tests/config/message-files.test.ts`, names illustrative)
```ts
const ALLOWED = ["en.json", "error-page.en.json"]; // each extra file needs a reason in architecture section 10
it("keeps strings in the allowed message files only", () => {
  expect(readdirSync("src/messages").sort()).toEqual([...ALLOWED].sort());
});
```
Architecture §10 line: "Client Components in the root segment (`error.tsx`) take their strings from a dedicated `src/messages/<name>.en.json`: the bundler cannot tree-shake JSON and `en.json` would ship to every route (PRF-02, NUT-15)."

### STD-03
**Current**
```tsx
// (app)/layout.tsx
<div className="... [--bottom-bar-h:calc(4rem+env(safe-area-inset-bottom))] md:[--bottom-bar-h:0px]">
```
```css
/* globals.css:346 */
scroll-padding-bottom: calc(4rem + env(safe-area-inset-bottom));
```
**Suggested**
```css
:root { --bottom-bar-h: calc(var(--s8) + env(safe-area-inset-bottom)); }
@media (width >= 768px) { :root { --bottom-bar-h: 0px; } }
@media (width < 768px) { html:has([data-bottom-bar]) { scroll-padding-bottom: var(--bottom-bar-h); } }
```

### STD-08
**Current**
```tsx
(onClick as () => void)();
```
**Suggested**
```tsx
if (typeof onClick !== "function") throw new Error("Try again has no click handler");
onClick();
```
</details>

## What is done well
- Tooling gates are green on the first review round (lint, Prettier, `tsc`).
- `ui/sidebar.tsx` opens with the full list of local edits and why (ADR-005 practice); `placeholder-user.ts` names the story that deletes it; `DEFAULT_TIME_ZONE` names the story that replaces it.
- Named constants instead of numbers in `lib/dates.ts`, `lib/sidebar-state.ts`, `lib/text/initials.ts`; the cookie is parsed with an exact allow-list and never echoed.
- Layering is right: `lib/` stays pure, `config/nav.ts` is the only file that names feature items, and the root layout carries no translation provider (architecture §10 string rules).
- Commits are small, Conventional, and name `[NUT-15]`; the branch name follows `feat/<KEY>-<slug>`.

## Cross-references (not duplicated here)
- reviewer-security: `style-src-attr 'unsafe-inline'` is the ADR-007 decision, comment in `security-headers.ts` is clear; `sidebar_state` cookie is client-written (no `HttpOnly` possible by design); STD-07 credential duplication.
- reviewer-performance: `/diary/[date]` first-load JS 199.0 KB of 200 KB (Dev Record); STD-01's file split exists because of it.
- reviewer-quality: STD-11.

## Issues for other roles
- `solution-architect`: STD-01 ruling and STD-05 tree update.

## Previous Findings (re-review only)
n/a (round 1)

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/standards.md` (uncommitted)
- Jira / GitHub updates: Jira NUT-15 hand-off comment posted; no GitHub posting (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (JS budget headroom 1.0 KB is already in the Dev Record)
- Recommended next agent: orchestrator, to consolidate; developer for STD-02 to STD-08 plus the guard test; solution-architect for the STD-01 ruling and STD-05

---

# Round 2 — Standards re-review

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (fix diff only) |
| Diff reviewed | `5eb25ce..origin/feat/NUT-15-app-shell-diary` (c7a5540, 4d80f82, 0de2f2f, 9036e58; 42 files) |
| Commit reviewed | 9036e5813154a05574db1ee25c8923649e6cd16c (PR #46 head) |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker, Critical or Major open; two Minor and a few Info items) |

## Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint . --no-cache` (HEAD 9036e58; the main worktree is at the PR head) | exit 0, no errors or warnings |
| Format check | `npx prettier --check .` | exit 0, "All matched files use Prettier code style!" |
| Type check | `npx tsc --noEmit --incremental false` | exit 0 |
| Dependencies | `git diff` of `package.json` / lockfile | not in the fix diff; no new library |
| Debug / dead code scan | grep of added lines in `src`, `tests`, `e2e` for `console.`, `TODO`, `FIXME`, `eslint-disable`, `@ts-`, `as <Type>` | only `as const` (`e2e/support/shell.ts`); no hits otherwise |
| Vitest, build, e2e | not run by me (G5 evidence is the orchestrator's; build lock not taken) | n/a |

## Round 1 findings, verified

| ID | Round 1 severity | Status | Evidence |
|----|------------------|--------|----------|
| STD-01 | Major | **Accepted (exception recorded) and guarded** | Architecture v1.0.7 §10 "The one exception to the single message file" (a5f87c7) names the file, the reason and the scope, and lists the §4 C13, §7 NFR-10 and §10 tree entries. `tests/config/message-files.test.ts` (new, 42 lines) implements all three guard conditions of that ruling: only `en.json` + `error-page.en.json` in `src/messages` (readdir equality), importers of the file limited to `src/app/error.tsx` / `global-error.tsx` (test files excluded, and it asserts `error.tsx` really imports it so the allow-list is not dead), and flat string values only. The allow-list is a named constant with a comment saying a new file needs an architecture ruling. This is the fix I asked for. |
| STD-02 | Minor | **Resolved** | `error.test.tsx` now asserts `copy.documentTitle === messages.App.titleTemplate.replace("%s", copy.title)` and the second literal pin is gone, exactly the shape the architecture ruling (§10 scope item 2) requires. The string stays in the JSON by design, so the brand can no longer drift silently. |
| STD-03 | Minor | **Resolved** | One token: `--bottom-bar-size: calc(var(--s8) + env(safe-area-inset-bottom))` in `globals.css:64`, read by the scroll-padding rule (`globals.css:349`) and by `--bottom-bar-h` in the `(app)` layout (`layout.tsx:28`); the tab uses `h-(--s8)` (`bottom-bar-tab.tsx`); no `4rem`, `h-16` or second 64 px remains in `src` (grep). `BOTTOM_BAR_PX = 64` in `e2e/support/shell.ts` stays as the UX-spec expectation, which is correct for a test. `--bottom-bar-h` is still set as an arbitrary property in the layout, but from the token, so there is one value. |
| STD-04 | Minor | **Resolved** | `page-container.tsx:22` uses `max-w-7xl`. |
| STD-05 | Minor | **Resolved** (for the round-1 files) | Architecture v1.0.7 §10 tree lists `config/nav.ts`, `config/app.ts`, `lib/sidebar-state.ts`, `lib/text/initials.ts`, `messages/error-page.en.json` and the `tests/support` helpers. Files added by the fix pass are not yet in it: see STD-15. |
| STD-06 | Minor | **Resolved** | The 476-line spec is split: `nut-15-app-shell-layout.spec.ts` 374, `-pages.spec.ts` 187, `-preview.spec.ts` 114 lines; shared code in `e2e/support/shell.ts` (67). All under 400. Each header says what the sibling files cover. |
| STD-07 | Minor | **Resolved** | `LOCAL_DATABASE_URL` is exported from `playwright.config.ts:7` and imported by `nut-15-app-shell-preview.spec.ts:3,29`; the repeated credential string is gone from the spec. |
| STD-08 | Minor | **Resolved** | No `as` casts remain in `tests/support/render.tsx` or `error.test.tsx`: `isNodeList` and `isAsyncComponent` type guards, a `Probe` interface for element props, `cloneElement` instead of the spread-and-cast, and the test compares `onClick` to `retry` instead of calling a cast function. The `error` prop reaches the component through a spread of a typed object, with a comment saying why. |
| STD-09 | Info | Acknowledged, no action | Relative `tests/support` imports unchanged; still readable. |
| STD-10 | Info | Acknowledged, no action | The sidebar edit list in the file header was kept up to date for this pass (rail tooltip, `hydrated`, `h-full max-h-svh`); the SEC-07 note was corrected (SEC-01). |
| STD-11 | Info | Acknowledged, no action | `dates.ts` fallbacks untouched (cross-ref quality). |
| STD-12 | Info | Acknowledged, no action | Fix diff stays in scope; every commit is `type(scope): ... [NUT-15]`. |
| STD-13 | Info | Acknowledged, no action | `error.tsx` still ignores `error`; the new JSDoc explains why `retry` and not `reset`. |

## New findings (fix diff)
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-14 | Minor | `src/server/redirect-to-today.ts:1` | Architecture §10: `server/` is "server-only (`import "server-only"`)"; Coding Standards §3 layering | The new file sits in `src/server/` but, unlike its siblings (`db.ts`, `health.ts`, `config/env.ts`), has no `import "server-only";`. It imports `next/server` and `next/navigation`, so it is server code, but nothing stops a Client Component from importing it later. | The directory's guarantee ("never reaches the browser bundle") is not true for this one file. | Add `import "server-only";` as the first line; the Vitest stub in `tests/stubs` already covers it, so `redirect-to-today.test.ts` needs no change. |
| STD-15 | Minor | `docs/04-architecture/architecture.md` §10 tree | §8 docs updated with behaviour; Architecture §10 "new files need a line in this tree" | Files added by the fix pass are not in the tree: `lib/lazy-module.ts`, `lib/route-focus.ts`, `lib/breakpoints.ts` (the `lib/` line names only some files), `components/common/label-tooltip.tsx` and `label-tooltip-impl.tsx` (the `common/` line lists theme-provider, logo, style-nonce), `server/redirect-to-today.ts`, and `e2e/support/` helpers (`shell.ts`, `app-ready.ts`). Same cause as STD-05, new files. | The tree is the reviewers' map for the layering check. | Issue for `solution-architect` (I do not edit it): one line each in the v1.0.8 pass; no developer action. Not blocking. |
| STD-16 | Info | `src/components/ui/sidebar.tsx` (imports `@/components/common/label-tooltip`) | Architecture §10 `ui/` "CLI-generated only; local edits per ADR-005" | The vendored shadcn sidebar now depends on `components/common`. It is a documented local edit (file header, last bullets) and no lint zone forbids it, so it is accepted. | A `ui` primitive reaching "up" into `common` is a direction later contributors may copy. | Mention it where the architect records the tooltip decision (§10 UI rule 4 now describes a provider-less lazy tooltip), so the dependency is stated once as intended. |
| STD-17 | Info | `src/components/common/label-tooltip.tsx:15-42` | §8 "public APIs documented" | The rationale comment sits above the private `tooltipModule` constant; the exported `LabelTooltip` function has no JSDoc of its own (its props interface is documented). | Readers of the export in an editor tooltip see nothing. | Move or repeat the first two sentences as a JSDoc on `LabelTooltip`. |
| STD-18 | Info | `src/config/nav.ts` `navTargetHref` vs `src/lib/dates.ts` `diaryDayPath` | §1 DRY | "section path + day" is written twice: `` `${item.href}/${today}` `` in `nav.ts`, `` `${DIARY_ROOT}/${day}` `` in `dates.ts` (used by the header and sidebar logo). Both give the same string today. | A future change of the Diary route has two places to edit. | Let `navTargetHref` call `diaryDayPath(today)` for items with `opensToday`, or have the logo links use `navTargetHref` too. |

Good practice noted: `lazy-module.ts` is small, pure, documents its failure behaviour (a failed load is not cached) and has its own tests; the route-focus rule moved out of the component into a tested pure helper; the message-files guard and the shared e2e helpers carry the reason for each constant; named constants (`TABLET_QUERY`, `DESKTOP_QUERY`) now live in one module instead of two.

## QA branch preview (advisory, not in PR #46 yet)
QA's merge had not landed at the time of this review (`origin/qa/NUT-15-automation` at 35f18d2 is separate from the PR head). I read its new files against the standards so they can be fixed before they join the PR; they are **not** counted in the verdict.

| ID | Severity | File:line | Rule | Issue | Suggested fix |
|----|----------|-----------|------|-------|---------------|
| STD-19 | Minor | `e2e/nut-15-qa-shell-layout.spec.ts` (485 lines) | §1 files <= 400 lines | 85 lines over with no inline justification (same rule as STD-06; `nut-15-qa-keyboard-a11y.spec.ts` 371 and `-banner-cookie.spec.ts` 354 are fine). | Split along its AC groups (menu widths vs. tokens/theme), or justify at the top. |
| STD-20 | Minor | `e2e/nut-15-qa-shell-layout.spec.ts:413`; `e2e/perf/nut-15-qa-cls-lcp.spec.ts:50,100` | §10 TypeScript "no `as` casts"; §11 no debug statements | `as Element` and `as PerformanceNavigationTiming` casts in browser-side code; a `console.log` of the C32 figures next to a test annotation that already records them. | Narrow with an `instanceof` / null check (inside `page.evaluate`, `?.` with an early return); drop the `console.log` or add a one-line reason (CI log readers) if it is wanted. |
| STD-21 | Info | `.github/workflows/nfr.yml`, `.github/lighthouserc.json`, `e2e/support/variant-server.ts` | §5, §11 | Good: `workflow_dispatch` only, `permissions: contents: read`, actions pinned by SHA with version comments, `@lhci/cli@0.17.0` pinned exactly and run by `npx` (no new project dependency), placeholder database URLs, `persist-credentials: false`. The QA specs redefine `DIARY`, `sideMenu`, `bottomBar` that `e2e/support/shell.ts` already holds; their header says the geometry comes from QA's own fixture on purpose, which I accept. | none |

## Summary (round 2)
| Severity | Open on PR #46 | Round 1 → now |
|----------|----------------|---------------|
| Blocker | 0 | 0 → 0 |
| Critical | 0 | 0 → 0 |
| Major | 0 | 1 → 0 (STD-01 accepted as the recorded exception, guard in place) |
| Minor | 2 (STD-14, STD-15) | 7 → 2 (STD-02..08 resolved; two new) |
| Info | 3 new (STD-16..18) + STD-09..13 carried, no action | 5 → 8 |

QA branch advisory, not counted: Minor 2 (STD-19, STD-20), Info 1 (STD-21).

**Verdict: APPROVE WITH COMMENTS.** STD-14 is a one-line fix worth taking in this PR; STD-15 belongs to the architect and does not block.

## Issues for other roles (round 2)
- `solution-architect`: STD-15 (tree lines for the new `lib/`, `components/common/`, `server/`, `e2e/support/` files) and the STD-16 note in the next architecture revision.
- `qa-engineer`: STD-19, STD-20 before the QA branch merges.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/standards.md` (Round 2 section appended, uncommitted)
- Jira / GitHub updates: Jira NUT-15 hand-off comment (see below); no GitHub posting (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate round 2; developer for STD-14 (one line, optional but cheap); solution-architect for STD-15/16; qa-engineer for STD-19/20 before its branch merges

---

# Round 3 (QA delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 3 (QA automation delta only) |
| Diff reviewed | `c12adb6..origin/feat/NUT-15-app-shell-diary` (head 679b6c1; 24 files, +3068): `e2e/nut-15-qa-*` (6 specs), `e2e/perf/`, `e2e/support/{qa-shell,qa-globals.d,variant-server}`, `tests/acceptance/nut-15/*` (5 files), `.github/workflows/nfr.yml`, `.github/lighthouserc.json`, `docs/07-qa/**` |
| Date | 2026-12-12 |
| **Verdict** | **REQUEST CHANGES** (2 Major open: STD-22, STD-23; plus 3 Minor and 2 Info) |

## Checks Run (round 3)
| Check | How | Result |
|-------|-----|--------|
| Prettier | each of the 24 changed files read with `git show` and piped through `prettier --stdin-filepath` (no checkout, no file written in the repo) | all 24 formatted |
| ESLint, `tsc --noEmit` | not run locally (QA files are not in the working tree; no checkout allowed). Evidence: CI run 48957310410 on head 679b6c1, job `quality`: `prettier --check .` success, `npm run lint` success, `npx tsc --noEmit` success | pass |
| Vitest | CI step "Run npm test" on 679b6c1: **2 failed, 1070 passed, 1 skipped** (72 files) | **FAIL**, see STD-22. `build` skipped behind it; `e2e` job skipping |
| Added-line scan of the QA files | `console.`, `TODO`, `FIXME`, `eslint-disable`, `@ts-`, `any`, `!` non-null, `as <Type>`, `test.fail/skip/fixme` | one `console.log` (inside a child-process string, `ac4-dates.test.ts:69`, not a debug statement); `as` casts only in `ac6-error-page.test.ts` (STD-24); markers in STD-23 |
| File size | line counts of every added file | max 391 (`keyboard-a11y`); none over 400 |
| Dependencies | `package.json` / lockfile not in the delta; `@lhci/cli@0.17.0` runs through `npx` in a dispatch-only workflow | no new project dependency |

## Round 2 advisory items, verified
| ID | Status | Evidence |
|----|--------|----------|
| STD-19 (shell-layout spec 485 lines) | **Fixed** | `nut-15-qa-shell-layout.spec.ts` is 341 lines; the AC10 cases moved to `nut-15-qa-no-sideways-scroll.spec.ts` (136); helpers in `e2e/support/qa-shell.ts` (86). All QA files <= 391 lines (a098592). |
| STD-20 (`as` casts and `console.log` in QA specs) | **Fixed in `e2e/`, residue in `tests/acceptance`** | `as Element` / `as PerformanceNavigationTiming` replaced by `instanceof` guards (`cls-lcp.spec.ts` shows `last.element instanceof Element`, `nav instanceof PerformanceNavigationTiming`); `console.log` gone from the perf spec (the C32 figures go to `test.info().annotations` and an attachment); page globals declared once in `e2e/support/qa-globals.d.ts`. Four casts remain in `tests/acceptance/nut-15/ac6-error-page.test.ts`: STD-24. |
| STD-21 (nfr.yml, lighthouserc, variant server: praise) | Still holds | `workflow_dispatch` only, `permissions: contents: read`, SHA-pinned actions with version comments, `persist-credentials: false`, placeholder credentials, exact `@lhci/cli` pin, `upload-artifact` with 7-day retention. `variant-server.ts` documents why the port is per project and worker and kills the child on timeout. But see STD-22 for what the placeholder variables in `nfr.yml` break. |

## New findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-22 | **Major** | `.github/workflows/nfr.yml:17-18` against `tests/acceptance/nut-12/ac8-config.test.ts:23-43` (`UNPOOLED_ALLOWED`, `POOLED_ALLOWED`) | Tooling gate (§11: tests must pass in CI); Coding Standards §5 "secrets/config from the environment" (the NUT-12 AC-8 scan guards who may name a database variable) | PR #46 head 679b6c1 is red: `quality` > `npm test` fails the two `AC8-04` cases with `expected ['.github/workflows/nfr.yml'] to deeply equal []`. The new workflow names `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, and neither allow-list lists it. The `build` step is skipped behind it and the `e2e` job does not run. The QA report records "819 tests, 58 files" because the local run excluded `tests/acceptance/nut-12/**` and `tests/integration/**`; CI runs 1073 tests in 72 files, so the failing suite was the one left out. | The PR cannot merge (G5/CI). Round 2 was green on CI (16cb9f3); this delta is the cause. | Add `.github/workflows/nfr.yml` to both maps in `ac8-config.test.ts` with the same scope as `ci.yml` (`"migration"`, a comment saying it holds CI placeholders for the production build), or drop the two variables from `nfr.yml` if `next start` with `APP_ENV=ci` does not need them (it probably does, via the env contract). Then run the full `npm test` (with the CI database) before the next push, or state in the report that the nut-12 suites were not run locally and wait for CI. |
| STD-23 | **Major** | `e2e/nut-15-qa-routes.spec.ts:171,184` (DEF-011, DEF-009); `e2e/nut-15-qa-keyboard-a11y.spec.ts:82` (DEF-010); `e2e/nut-15-qa-no-sideways-scroll.spec.ts:80` (DEF-012); `docs/07-qa/test-plan.md` section 10 "Known-defect markers" | Decision log D-022 (1) and D-023 (known failure); project rule restated in `docs/07-qa/NUT-15-test-cases.md:34` and X-01 ("No `test.fail`... the only allowed marker is the existing DEF-005 one"); Coding Standards §1 (no silent weakening), lean §1 | Four new `test.fail` markers cover four defects that are all still **Open** (Jira NUT-82..85). D-022 (1) allows `test.fail` "only for a deterministic, deferred product defect that has a condition (DEF-005 / C29)". None of DEF-009..012 is deferred by master and none has a condition; QA's own report says they "need master's explicit decision to defer or fix". `test-plan.md` section 10 now states a different rule ("an open defect is tied to its test with `test.fail`"), which would widen D-022 without a decision. | Until a ruling exists the markers make the suite green on a known product defect, which is the exact case D-022 (1) closes. The wording in the test plan can also be read by later stories as a standing permission. | See "Ruling on `test.fail`" below. In short: keep the mechanism, but each marker needs either the fix (and the marker removed) or a master-recorded deferral with a condition (a C-number, an owner and the story where it bites), and `test-plan.md` section 10 must be reworded to match D-022 (deferred defects only, with the condition id). |
| STD-24 | Minor | `tests/acceptance/nut-15/ac6-error-page.test.ts:16,19,24-28,38` | §10 TypeScript "no `as` casts except on validated data"; same pattern as round-2 STD-08 | Four casts: `node as ReactNode[]`, `node.props["children"] as ReactNode`, `ErrorPage as unknown as (props...) => ReactElement` (double cast), and `buttons[0]?.props["onClick"] as (() => void) | undefined`. The developer removed exactly these from `tests/support/render.tsx` and `error.test.tsx` in the round-2 fix (type guards `isNodeList` / `isAsyncComponent`, a `Probe` interface, a spread of a typed object). The `as unknown as` has a comment, but it also hides a drift in `error.tsx`'s signature (the point of the test). | The cast defeats the type check that would flag a renamed `retry` prop; inconsistent with what the team just fixed. | Reuse the guards from `tests/support/render.tsx` (or add the two missing ones there), and pass the props as a typed object spread, as `error.test.tsx` does; compare `onClick` to `retry` without the cast (`expect(buttons[0]?.props["onClick"]).toBe(retry)` already does the work, the cast is only for calling it). |
| STD-25 | Minor | `.gitignore`, `.prettierignore` (not in the delta, needed by it); `docs/07-qa/test-plan.md` section 10 last-but-two bullet | §9 no generated artefacts committed; §11 `prettier --check .` must pass | `lhci autorun` writes `.lighthouseci/` (and `lhci-reports/` by the config), neither is ignored. QA's own notes record a stray `.lighthouseci/` that broke Prettier until moved out, and the test plan tells people to move it by hand. | A developer or QA run leaves a directory that fails lint and could be committed (`git add -A`). | Add `.lighthouseci` and `lhci-reports` to `.gitignore` and to `.prettierignore` (one line each), then drop the manual instruction from the test plan. |
| STD-26 | Minor | `e2e/nut-15-qa-banner-cookie.spec.ts:18,20,23-26`; `e2e/nut-15-qa-csp-render.spec.ts:10-11,13`; `e2e/nut-15-qa-keyboard-a11y.spec.ts:10-11,13` | §1 DRY (rule of three), §2 consistency | `DIARY`, `THEMES`, the menu locator and the toggle locator, and a local `open()` are re-declared in three specs although `e2e/support/qa-shell.ts` exports `DIARY`, `THEMES`, `sideMenu`, `toggle` and `open` for the NUT-15 QA specs (its header says it is shared; `banner-cookie` already imports `leftDay` from it). With `e2e/support/shell.ts` that is four copies of the Diary path. | A change of the sample date or the sidebar hook has to be made in four places; two of the copies are named differently (`menu` vs `sideMenu`). | Import from `./support/qa-shell` in the three specs and delete the local copies; keep a local `open()` only where its signature really differs, and name it for what it does. |
| STD-27 | Info | `e2e/nut-15-qa-keyboard-a11y.spec.ts:84-91`; `e2e/nut-15-qa-no-sideways-scroll.spec.ts:80-92` | §6 deterministic tests; defect markers | With `test.fail(true, ...)` the test also "passes" when it fails for a different reason. In DEF-010, `rect?.height ?? 0` turns a missing skip link into 0, which fails the `>= 24` check exactly as the defect does; in DEF-012 the first assertion (menu width) and the second (no sideways scroll) can both fail the marker. | A later regression (link removed, menu width changed) stays hidden behind the marker. | Assert the element exists before measuring (`await expect(link).toBeVisible()` after Tab), and put the unrelated assertion (menu width) before `test.fail` scope or in its own un-marked test. |
| STD-28 | Info | commits 116eebd, 9ea6128 | §9 Conventional Commits | `merge: ... [NUT-15]` is not a Conventional Commits type. The PR is squash-merged, so it has no effect on `master`. | none | Use `chore(merge): ...` next time. |

### Ruling on `test.fail` for DEF-009..012 (requested)
Answer: **`test.fail` is acceptable as the mechanism for these four defect tests, but not in the current state; it must change one of two ways before G6/G7.** It does not need to become an inverted assertion.

1. **Which rule applies.** D-022 (1) permits a `test.fail` marker "only for a deterministic, deferred product defect that has a condition (DEF-005 / C29)". D-023 only redefines "known failure" for the `master` push matrix (a case that stays red after CI's retry, or fails twice in a row, or at >= 10 %); it does not widen the marker rule. A `test.fail` test counts as passed, so it never makes `master` red, which is why the rule polices the marker itself instead of the result. All four defects are deterministic (DEF-009 every request, DEF-010 every run, DEF-011 every request, DEF-012 every run), so the first condition holds. The second does not: none is deferred. The third does not: none has a condition. The NUT-15 test cases (`NUT-15-test-cases.md:34`, X-01) said the same thing before the specs were written.
2. **Why not an inverted assertion.** The NUT-16 PO ruling concerns an *evidence test*: a test that proves a helper detects a violation, where nothing in the product is wrong and "the test passes because the violation is found" is its intended behaviour (NUT-16 AC-3-01; I read that case and its open question OQ-2 in `docs/07-qa/NUT-16-test-cases.md`, and I take the PO's answer from your brief; I did not find the ruling text itself on any branch I can read). The four NUT-15 tests are the opposite: acceptance tests for behaviour the product should have. An inverted assertion would encode the bug as the expected result (`expect(height).toBeLessThan(24)`), stay green if the page breaks differently, and hide the fix instead of flagging it. The `test.fail` form keeps the real assertion live and turns red the day it is fixed, which is what D-022 has already accepted for DEF-005. The two rulings are consistent: no failure marker for an evidence test, a marker with a condition for a deferred defect.
3. **What has to change (pick per defect).**
   - **Fix before merge** (the D-022 default, and cheap for DEF-009: a `decodeURIComponent` guard before the date check; DEF-010: the skip link's padding; DEF-011: the not-found body). Then remove the marker; Playwright reports a stale `test.fail` as a failure, so the removal is forced.
   - **Defer with a condition**: master records the deferral (C-number, owner, the story or gate where it becomes blocking, as C29 does for DEF-005), and the marker's reason string names that C-number. DEF-012 (Sev-4, latent: no screen currently shows 400 unbroken characters) is the natural candidate; DEF-009 is a 500 on hostile input (SEC-05), which I would not defer without reviewer-security's view.
   - **Either way**, reword `docs/07-qa/test-plan.md` section 10 "Known-defect markers" to say what D-022 says ("deferred, deterministic defects with a recorded condition only"), and have master amend the "only DEF-005" sentence in the NUT-15 test cases (and X-01) to name the new markers once they exist.
4. **Marker hygiene** (not a condition): STD-27.

## Summary (round 3)
| Severity | Open now (PR #46 including QA delta) | Round 2 → now |
|----------|--------------------------------------|---------------|
| Blocker | 0 | 0 → 0 |
| Critical | 0 | 0 → 0 |
| Major | 2 (STD-22, STD-23) | 0 → 2 (both from the QA delta) |
| Minor | 5 (STD-14, STD-15 from round 2, if not yet fixed on the branch; STD-24, STD-25, STD-26 new) | 2 → 5 |
| Info | STD-27, STD-28 new; STD-09..13, 16..18 carried, no action | |

STD-19 and STD-20 are closed (STD-20 leaves STD-24 behind). STD-14 and STD-15 were not part of this delta; I did not re-check them here and list them only because they were last open.

**Verdict: REQUEST CHANGES.** STD-22 is a one-line allow-list change plus a full local `npm test` (or a wait for CI). STD-23 needs a master decision per defect (fix or defer with a condition); until then the markers stand outside the rule. STD-24 to STD-26 are cheap and can ride on the same QA commit.

## Issues for other roles (round 3)
- `qa-engineer`: STD-22 (allow-list, and run or explicitly report the nut-12 and integration suites), STD-24, STD-25, STD-26, STD-27, and the `test-plan.md` section 10 wording (STD-23).
- `master`: STD-23, a deferral-with-condition or fix-before-merge ruling per DEF-009..012; DEF-013 is already with you per QA.
- `developer`: DEF-009, DEF-010, DEF-011 if the ruling is "fix before merge".
- `orchestrator`: do not read G5/G7 as clean while CI is red on 679b6c1.

## Hand-off (round 3)
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/standards.md` (Round 3 section appended, uncommitted)
- Jira / GitHub updates: Jira NUT-15 hand-off comment; no GitHub posting (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: CI red on the PR head (STD-22); test-marker rule drift (STD-23)
- Recommended next agent: qa-engineer (STD-22, 24-26 and the test-plan wording), master (STD-23 ruling per defect), then standards re-check of that delta

---

# Round 4 (F1-F3 delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 4 (delta only, exit criterion E2 as amended by master, gate-log "amendment 1") |
| Diff reviewed | `eee4909..5a160ec` (= `origin/feat/NUT-15-app-shell-diary`, **head reviewed 5a160ecfb062cbcd37a307e9e04d38d6c0dd4115**; 18 files, +252/-109). `aadc88d` is QA's F1; `5a160ec` is the developer's F2/F3. `git fetch` was repeated before writing: no F5 commit had landed. |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major; 1 Minor, 2 Info). STD-22..26 are resolved. |

## Checks Run (round 4)
| Check | How | Result |
|-------|-----|--------|
| Prettier | `prettier --check` on every changed `*.ts`, `*.tsx`, `*.md` file (working tree equals head 5a160ec for these files) | all formatted. `.gitignore` and `.prettierignore` have no Prettier parser; they are not checked by `prettier --check .` either |
| ESLint | `eslint` on all 14 changed `.ts`/`.tsx` files | 0 problems |
| Type-check | `npx tsc --noEmit --incremental false` (whole project) | 0 errors |
| Vitest (delta files only, no database needed) | `src/proxy.test.ts`, `src/lib/dates.test.ts`, `src/components/app-shell/skip-link.test.tsx`, `tests/acceptance/nut-15/ac6-error-page.test.ts`, `tests/acceptance/nut-12/ac8-config.test.ts` | 5 files, 114 tests passed. No build, no e2e, no full suite (the full suite and the PR CI run on this head are QA's evidence under D-024 (7)) |
| Added-line scan | `console.`, `TODO`, `FIXME`, `eslint-disable`, `@ts-`, `any`, non-null `!`, `as <Type>`, new `test.fail/skip/fixme` | none in the delta. The `as` casts in `ac6-error-page.test.ts` are gone |
| File size | longest changed source file `src/lib/dates.ts` (about 150 lines), `src/proxy.ts` 41 lines | well under the thresholds |
| Dependencies / secrets | `package.json` and lockfile not in the delta; no URLs, keys or tokens added | clean |

## Round 3 findings, verified
| ID | Status | Evidence |
|----|--------|----------|
| STD-22 (Major, red CI: `nfr.yml` not on the AC8-04 allow-lists) | **Fixed** | `tests/acceptance/nut-12/ac8-config.test.ts`: exactly **2 added lines** (`+  ".github/workflows/nfr.yml": "migration",` at line 29 in `UNPOOLED_ALLOWED` and line 40 in `POOLED_ALLOWED`), same scope as `ci.yml`, nothing else in the file changed. `ac8-config.test.ts` passes locally (114 tests above include it). `test-plan.md` section 10 now says AC8-04 is a static scan that always runs locally and names DEF-014. DEF-014 is written up with a Fix row; its "Verified" row is empty until a green PR CI run on the fix head is cited, which is QA's F5/D-024 (7) duty, not a standards item |
| STD-23 (Major, `test.fail` markers without a ruling) | **Fixed** (markers for DEF-011/012), **transitional by ruling** (DEF-009/010, see STD-30) | Marker reasons, read in the files at the head: `e2e/nut-15-qa-routes.spec.ts:171-174` "DEF-011 (NUT-84, #52), deferred under C36: ..."; `e2e/nut-15-qa-no-sideways-scroll.spec.ts:80-83` "DEF-012 (NUT-85, #53), deferred under C37: ...". Each names the DEF ID, the Jira key (and the GitHub issue) and the C-number, as ruling (b) F1 requires. The keys agree with the gate log (NUT-82..85 for DEF-009..012; DEF-011 = NUT-84, DEF-012 = NUT-85). `test-plan.md` section 10 "Known-defect markers" matches D-022 (1) and D-024 (4): deferred, deterministic defects with a recorded condition only; reason string names DEF ID, Jira key and condition (with a worked example); an unruled defect is fixed or goes to master, not marked; the assertion stays live; current markers listed as DEF-005 (C29), DEF-011 (C36), DEF-012 (C37) with DEF-009 and DEF-010 called transitional and removed with their fixes; DEF-013 needs none. The wording also removes the "an open defect is tied to its test" permission that I flagged in round 3 |
| STD-24 (Minor, four `as` casts in `ac6-error-page.test.ts`) | **Fixed** | `isNodeList` type guard and a `Probe` interface replace the casts; the double cast `ErrorPage as unknown as ...` is gone and `ErrorPage(props)` is called with a typed object variable, so a renamed `retry` prop now fails `tsc` (comment at line 38-40 says so). `expect(...onClick).toBe(retry)` plus `.not.toBe(reset)` keeps the intent. The call to `onClick` was dropped, which is fine: identity with `retry` is the assertion. `tsc` and the test pass |
| STD-25 (Minor, lhci output not ignored) | **Fixed** | `.gitignore` and `.prettierignore` each gain `.lighthouseci` and `lhci-reports` (with a comment in `.gitignore`); the manual "move it out" instruction is gone from `test-plan.md` section 10 |
| STD-26 (Minor, duplicated shell locators in three specs) | **Fixed, one small residue (STD-29)** | `banner-cookie`, `csp-render` and `keyboard-a11y` now import `DIARY`, `THEMES`, `sideMenu`, `toggle`, `openPage` from `./support/qa-shell` and the local copies are deleted (net -16 lines across the six e2e files). `qa-shell.ts` header updated to list its users |
| STD-27, STD-28 (Info) | No action by ruling | Orchestrator adds them to #58 |

## Developer delta (F2, F3) against the standards
| Area | Result |
|------|--------|
| Naming (§2) | `hasMalformedDiaryDate` reads as the predicate it is; `NOT_FOUND_REWRITE_PATH` is an exported named constant, not a magic string; test names state the behaviour and cite DEF-009 / AC IDs. Good |
| Error handling (§5) | `src/lib/dates.ts` `hasMalformedDiaryDate`: the `try`/`catch` catches only `URIError` (`if (error instanceof URIError) return true; throw error;`). Any other error is rethrown, nothing is swallowed, and no part of the hostile path is logged or echoed. This is the pattern §5 asks for |
| Comments (§8) | The JSDoc on `hasMalformedDiaryDate` and the extended JSDoc on `proxy` say **why** (Next.js decodes the segment while matching and answers 500 before page code runs, DEF-009) and what is deliberately narrow (only `URIError`). The skip-link unit test explains why the padding must be a `focus:` class (`sr-only` and `focus:not-sr-only` both reset padding). No commented-out code |
| Structure and layering (§3) | Pure helper in `src/lib/dates.ts` next to the other Diary-path helpers (`DIARY_ROOT` reused, no second `"/diary"` literal); `proxy.ts` only branches and rewrites; no business logic leaked to the proxy. `src/lib/dates.ts` has no imports, so the proxy's new dependency adds nothing to the edge bundle. The rewrite clears `search` and the target path is fixed, so nothing from the request reaches the 404 page |
| Security hygiene (§7) | Input is validated at the boundary (proxy) before routing; the rewrite keeps the nonce and CSP (asserted in `proxy.test.ts`). The proxy matcher excludes prefetch requests; a prefetch of a malformed `/diary/%` link would not be rewritten. That is not reachable from any link the app renders today, and it is reviewer-security's area: cross-reference only |
| Tests (§6) | `src/proxy.test.ts` is new and co-located, table-driven with `it.each`, arrange-act-assert, no real data. Cases cover the valid-looking edge (`%E0%A4%A4` passes, `%25` passes, `%25%` fails), the prefix boundary (`/diaryx/%`, `/diary/2026-11-18/%`, `/%`) and a no-echo assertion. `dates.test.ts` adds 7 + 13 cases. `skip-link.test.tsx` pins the focus padding classes; it is a class-string test, so the real 24 px proof stays with e2e AC7-09, as the comment's AC reference implies |
| Version control (§9) | `5a160ec` `fix(shell): ... [NUT-15]` and `aadc88d` `test(qa): ... [NUT-15]` are Conventional Commits with the story key; branch name follows the model; no generated files, no secrets; the delta contains only F1-F3 content |

## New findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-29 | Minor | `e2e/nut-15-qa-csp-render.spec.ts:33` and `:44` | §1 DRY (rule of three), residue of STD-26 | The spec still builds the menu-button locator inline twice: `const toggle = page.locator("header").getByRole("button", { name: /menu/i });` (line 33, which also shadows the name of the exported helper) and `page.locator("header").getByRole("button", { name: /menu/i }).click()` (line 44). `e2e/support/qa-shell.ts:12` exports `toggle(page)` for exactly this and the other two specs now use it. | A change to the menu button's accessible name has to be made here as well as in `qa-shell.ts`. Low risk, two lines. | Add `toggle` to the import list and use `await toggle(page).click();` at both places (delete the local `const toggle`, then call `toggle(page).click()` at the later use in the same test). Can ride on QA's F5 commit |
| STD-30 | Info | `e2e/nut-15-qa-routes.spec.ts:187-189` (DEF-009), `e2e/nut-15-qa-keyboard-a11y.spec.ts:66` (DEF-010) | D-024 (4), `test-plan.md` section 10 | Both markers are still in the head (5a160ec) although the fixes have landed (F2, F3). The test plan calls them "transitional", and the ruling says they are removed with their fixes. Playwright reports a `test.fail` whose test now passes as a failure, so e2e is red on this head until QA's F5 removes them. Their reason strings do not carry a C-number, correctly, because there is none. | Not a defect of the delta; recorded so the removal is checked. If F5 lands, I verify: no `test.fail` for DEF-009/010 and the assertions un-weakened | F5: delete the two `test.fail(...)` statements and keep the assertions as they are |
| STD-31 | Info | `e2e/support/qa-shell.ts:14` and `:28` | §2 naming | `open(page, width, height, path, theme)` and `openPage(page, width, path, theme)` are two helpers for the same action that differ only by an argument order and a fixed 800 px height. Documented in the JSDoc, and it keeps the three specs' call sites unchanged, so I do not ask for a change now. | A reader must know which one a spec imports | Later: give `openPage` a name that states the difference (`openAt800`) or take `height` as an options object in one helper. No action for this story |

Praise worth keeping: the DEF-009 fix is small and well placed (pure helper, narrow `catch`, fixed rewrite target, CSP and nonce preserved and tested); the test plan wording now says exactly what D-022 and D-024 say; DEF-014's report states honestly that the local exclusion of the nut-12 suite was the process cause.

## Summary (round 4)
| Severity | Open now (delta) | Round 3 → now |
|----------|------------------|---------------|
| Blocker | 0 | 0 → 0 |
| Critical | 0 | 0 → 0 |
| Major | 0 | 2 → 0 (STD-22, STD-23 fixed) |
| Minor | 1 (STD-29) | STD-24, 25, 26 fixed; STD-29 new |
| Info | 2 (STD-30, STD-31) | STD-27, 28 unchanged (ruled no action) |

STD-14 and STD-15 (round 2 Minors) and the carried Infos were not part of this delta; I did not re-check them here.

**Verdict: APPROVE WITH COMMENTS.** E2 holds: STD-22, STD-23, STD-24, STD-25 and STD-26 are resolved, with no new Blocker, Critical or Major. Remaining conditions that are not standards findings: the F5 marker removal (STD-30) and a green PR CI run on the final head (D-024 (7)), both QA's.

## Issues for other roles (round 4)
- `qa-engineer`: STD-30 (remove the DEF-009/010 markers in F5; I re-check on the F5 diff if asked), STD-29 (two lines, optional), the DEF-014 "Verified" row once CI is green on the head.
- `reviewer-security`: the proxy matcher's prefetch exclusion with the new malformed-path rewrite (cross-reference only, noted above).
- `orchestrator`: do not read the PR as merge-ready until F5 lands and CI is green on the head; STD-31 can go to #58.

## Hand-off (round 4)
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/standards.md` (Round 4 section appended, uncommitted)
- Jira / GitHub updates: Jira NUT-15 hand-off comment; no GitHub posting (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (DEF-009/010 stale markers go red in e2e until F5, STD-30)
- Recommended next agent: qa-engineer for F5 (remove DEF-009/010 markers, addendum, CI citation); orchestrator then records the E2 evidence

## Round 4 addendum (812c186 and QA's F5)

| Field | Value |
|-------|-------|
| Diff reviewed | `5a160ec..812c186` (developer: SEC-08, SEC-09, QLT-13) and `812c186..73b2f78` (QA F5: `9c2e2fa`, `73b2f78`). **Head reviewed: `73b2f78`** (`origin/feat/NUT-15-app-shell-diary` after `git fetch`). The F5 diff touches only `e2e/*` and `docs/07-qa/test-plan.md`, so `src/` at 73b2f78 equals `src/` at 812c186 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 0 Minor, 2 Info open) |

### Checks (addendum)
| Check | How | Result |
|-------|-----|--------|
| Prettier | `812c186` files in the working tree (which is at 812c186); the four F5 files through `git show` piped to `prettier --stdin-filepath` | all formatted |
| ESLint, `tsc --noEmit` | working tree at 812c186: ESLint on the 6 changed `src/` files, `tsc --noEmit --incremental false` for the project | 0 problems, 0 errors. ESLint was **not** run on the three F5 e2e files at 73b2f78 (no checkout allowed); CI on 73b2f78 is the evidence for those |
| Vitest | `src/proxy.test.ts`, `src/lib/request-path.test.ts`, `src/lib/dates.test.ts` at 812c186 | 3 files, 112 tests passed |
| Leftovers | `git grep hasMalformedDiaryDate` at 812c186: no source or test hit (only review reports) | clean |
| Markers | `git grep test.fail -- e2e` at 73b2f78: DEF-005 (`nut-14-qa-toast`), DEF-011 (`routes:171`), DEF-012 (`no-sideways-scroll:80`) only | as `test-plan.md` section 10 says |

### Round 4 items, re-verified
| ID | Status | Evidence |
|----|--------|----------|
| STD-29 (csp-render inline menu locators) | **Fixed** (`9c2e2fa`) | `toggle` imported from `./support/qa-shell`; the local `const toggle` and the inline `page.locator("header")...` are gone; three `toggle(page).click()` calls |
| STD-30 (stale DEF-009/010 markers) | **Fixed** (`9c2e2fa`) | No `test.fail` for either in `e2e/`. The DEF-009 test is a plain test; the DEF-010 spec keeps its assertions and a comment naming the fix. `test-plan.md` section 10 now says "DEF-009 and DEF-010 were fixed in the NUT-15 pass (5a160ec) and their markers removed", and the marker list is DEF-005, DEF-011, DEF-012 |
| STD-31 (`open` vs `openPage`) | Open, Info, no action | unchanged |

### Developer delta 812c186 against the standards
| Area | Result |
|------|--------|
| Naming and structure (§2, §3) | `hasMalformedPercentEncoding` in `src/lib/request-path.ts` replaces the Diary-specific helper; `dates.ts` loses its only non-date concern and `DIARY_ROOT` is untouched. A route-agnostic rule means no list of dynamic routes to maintain. `proxy.ts` still only branches and rewrites |
| Error handling (§5) | Unchanged pattern: only `URIError` is caught, anything else is rethrown; no path echoed or logged; the rewrite target stays fixed and `search` is cleared |
| Comments (§8) | The JSDoc on `hasMalformedPercentEncoding` says why (Next.js decodes params of every matched dynamic segment and answers 500 first) and why decoding the whole path is enough (an escape never contains `/`). The `config` comment says why the `missing` clause is gone (SEC-08: a client controls prefetch headers). The `proxy` JSDoc is updated from "Diary date segment" to "any path segment", so the comments match the behaviour |
| Tests (§6) | `request-path.test.ts` is co-located and table-driven with 12 flagged and 12 passing cases (including `%2F` and `%C3%A9`, which are valid). `proxy.test.ts` adds prefetch-header cases (three header sets, each for the rewrite and for the nonce and CSP) and pins the matcher with `toEqual`. Removed `dates.test.ts` cases are covered by the new file, with the old pass cases `/api/health%` and `/diaryx/%` now correctly flagged |
| Dead code, scope, VCS (§9) | No leftover export or import; commit `812c186` is `fix(shell): ... [NUT-15]`; F5 commits are `test(qa): ... [NUT-15]`; the delta stays in the files named in the brief |

### F5 e2e delta against the standards
Reasons and structure are clear. `MALFORMED_ENCODING` and the new prefetch describe block reuse `HOSTILE_PATHS` and `expectSecurityHeaders`; test names state path, header and expectation; comments say why (QLT-15: exactly 404 for a malformed encoding; SEC-08/SEC-09). One small coupling remains:

| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-32 | Info | `e2e/nut-15-qa-routes.spec.ts` (new `MALFORMED_ENCODING = new Set(["lone percent", "bad utf-8"])`, used in the AC5-06 loop and in `MALFORMED_PATHS`) | §2 naming, §6 deterministic tests | The set identifies two `HOSTILE_PATHS` entries by their display labels. If one label is renamed, the `has` check silently becomes false: the case falls back to the loose `[400, 404, 414, 431]` list and drops out of the prefetch matrix, with no failure. | A rename can quietly weaken the exact-404 check | Add a `malformedEncoding: true` flag to those two `HOSTILE_PATHS` entries and filter on it, or assert in the spec that `MALFORMED_PATHS` has the expected length. No action needed for this story |

### Summary (addendum)
| Severity | Open at 73b2f78 | Since the first Round 4 |
|----------|-----------------|--------------------------|
| Blocker / Critical / Major | 0 | 0 |
| Minor | 0 | STD-29 fixed |
| Info | 2 (STD-31, STD-32) | STD-30 fixed |

**Verdict: APPROVE WITH COMMENTS.** STD-22..26 stay resolved; STD-29 and STD-30 are fixed; 812c186 and F5 add no Blocker, Critical, Major or Minor. Not covered here: ESLint on the F5 e2e files and the CI run on 73b2f78 (QA's evidence under D-024 (7)).
