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
