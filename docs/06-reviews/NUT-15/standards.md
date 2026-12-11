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
