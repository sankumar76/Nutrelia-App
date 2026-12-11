# Review Report — NUT-15 (STORY-01.05) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-15-app-shell-diary` (PR #46) |
| Commit reviewed | `a6b14bf0a713442b7127d7d65901f07d7a584975` |
| Date | 2026-12-11 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The build is solid. Date handling never uses `Date`, has an exact year range of 0001 to 9999, and is tested against an independent calendar for every month of every year. The cookie has an exact allow-list and is written only when the toggle runs at 1024 px or wider (checked at click time). The layout is chosen by CSS alone, so nothing flashes and there is no hydration mismatch. Each page has exactly one `main` and one H1, also when not-found renders inside the shell. These points are all checked against the PO decisions. Three Majors block approval:
- **QLT-01:** "Try again" calls `reset`, which in Next 16.5 does not re-fetch. For the server error that AC-6 describes, the button therefore does nothing.
- **QLT-02:** in `APP_ENV=preview`, the 100svh sticky menu sits below the banner. Short pages then scroll, and the user card falls partly below the fold. I reproduced this in Chromium. Preview is the environment the customer reviews.
- **QLT-03:** the AC-7 rule "on route change focus moves to the page H1" has no automated test.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 3 |
| Minor | 4 |
| Info | 2 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Diff | `git diff origin/master...origin/feat/NUT-15-app-shell-diary` (66 files). I read all of `src/**` in full, plus the unit tests, `e2e/nut-15-app-shell.spec.ts` and the changed NUT-11/NUT-14 pins | — |
| Story, decisions | Jira NUT-15 description, comments 14692–14697, 14709; PR #46 body; `docs/07-qa/NUT-15-test-cases.md` (branch) | — |
| Unit tests + coverage (full) | `npm test` (`vitest run --coverage`) at a6b14bf (main worktree, HEAD = a6b14bf), run while the orchestrator's e2e run was using the same machine (35 node processes) | **Not conclusive:** 64 files, 918 tests, 847 passed, 33 failed, 38 skipped; 1212 s. The visible failures are 60 s hook and test timeouts in `tests/acceptance/nut-12/*` (database and scratch-project harness), so they look like load. The output was cut off, and I cannot prove the other failed files are load-only, so I do not report this run as green. The orchestrator's G5 run on an idle machine is the gate evidence. Coverage figure not read (output cut off) |
| Unit tests (NUT-15 scope) | `npx vitest run` on the 17 new or changed unit test files (dates, sidebar-state, initials, nav, `(app)/diary/**`, error, page, app-shell/*, security-headers, NUT-11 AC3/AC8, NUT-14 AC2-4/AC3) | **17 files, 232 tests, all passed** |
| Next.js error-boundary API | `node_modules/next/dist/client/components/error-boundary.js:39-48` (v16.5.0); Context7 `/vercel/next.js` error.mdx | `reset` = `setState({error:null})` only; `retry` = `startTransition(() => { router.refresh(); reset(); })`. Docs: "`reset()` … won't recover from Server Component errors" |
| Banner + menu layout | Chromium (Playwright MCP), minimal page with the same CSS as `body`/wrapper/`Sidebar` at 1440×900 | With the banner (36.8 px): `scrollHeight` 937 > 900, user-card bottom at 920.8 px. Without the banner: 900 / 900. With the suggested fix (`h-full max-h-svh`): short page 900 / footer at 900; long page sticky at `top:0`, footer bottom at 900 |
| Radix Tooltip a11y | `node_modules/@radix-ui/react-tooltip/dist/index.mjs:187,351-369` | When open, the trigger gets `aria-describedby` that points to the content id, even if the content has `hidden` (see QLT-05) |
| Build, e2e | Not run. The orchestrator's e2e run is in progress in the main worktree (brief). The PR body reports e2e Chromium 275 passed, Firefox and WebKit 505 passed with 3 WebKit issues fixed afterwards | Reported, not reproduced |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 ≥1024: 224 px menu, logo, Track group, user card, active pill + edge bar + `aria-current` | `ui/sidebar.tsx`, `app-sidebar.tsx`, `side-nav-link.tsx`, `user-card.tsx`, `lib/text/initials.ts` | `app-sidebar.test.tsx`, `initials.test.ts`, e2e "website 1024 and 1440" | **Pass with a defect in preview:** the user card is pinned to the bottom only without the banner (QLT-02) |
| AC-2 768–1023: 64 px rail, tooltips, expands to 224 | `ui/sidebar.tsx` (`data-nav-tablet`, `nav-rail:` variant), `menu-toggle.tsx` | e2e "tablet 768 and 1023", "tablet: the rail opens …" | Pass (Minor QLT-04: label and `aria-expanded` are wrong before hydration) |
| AC-3 <768: no menu, 64 px bar, 56×32 pill, 16 px padding | `bottom-bar.tsx`, `bottom-bar-tab.tsx`, `page-container.tsx`, `globals.css` scroll-padding | `app-sidebar.test.tsx`, e2e phone tests | Pass |
| AC-4 `/`, `/diary` → today (307); H1 "18 Nov 2026"; one sentence; no controls | `app/page.tsx`, `(app)/diary/page.tsx`, `[date]/page.tsx`, `lib/dates.ts`, `config/app.ts` | `dates.test.ts`, `page.test.ts`, `diary/page.test.ts`, `[date]/page.test.tsx`, e2e "the Diary page" | Pass (Minor QLT-07) |
| AC-5 bad date → SCR-24 not-found inside the shell; 0001–9999; leap rules; round-trip | `isValidDateParam`, `(app)/not-found.tsx`, `not-found-content.tsx`, `generateMetadata` | `dates.test.ts` (whole-calendar sweep), `[date]/page.test.tsx`, `not-found-content.test.tsx`, e2e AC-5 (5 bad dates, one `main`, nav present) | Pass. The round-trip holds by construction: no `Date`, so years below 100 cannot be remapped |
| AC-6 error page, plain words, "Try again", no codes or stack | `app/error.tsx`, `messages/error-page.en.json`, `message-page.tsx` | `error.test.tsx` (renders it with a leaky error) | **Fail in function:** the button calls `reset`, which cannot recover from a server error (QLT-01). The text, no-leak and title parts pass |
| AC-7 skip link first; one `main` + one H1; `header`/`nav` on shell pages only; `role="group"` + label; focus to H1 on route change | `skip-link.tsx`, `page-container.tsx`, `page-heading.tsx`, `route-focus.tsx`, `app-header.tsx`, `app-sidebar.tsx` | `skip-link.test.tsx`, `app-sidebar.test.tsx`, e2e "keyboard and focus" | **Partly tested:** route-change focus has no test (QLT-03). The skip link has no target on `/dev/components` (QLT-06) |
| AC-8 banner in preview only, not dismissible, on every page | `preview-banner.tsx` in the root layout | `preview-banner.test.tsx`, e2e second server `APP_ENV=preview` | Pass. The banner itself is correct; its interaction with the menu is QLT-02 |
| AC-9 cookie `sidebar_state` at ≥1024 only, 1 year, `Path=/`, `SameSite=Lax`, no flash; 768–1023 starts as rail | `lib/sidebar-state.ts`, `(app)/layout.tsx`, `ui/sidebar.tsx:86-94` (width read at click time) | `sidebar-state.test.ts`, e2e "remembered … server HTML", "any cookie value other than false", "tablet … not remembered" | Pass |
| AC-10 no horizontal scroll at 360/768/1024/1440 | CSS (`min-w-0`, `max-w-[1280px]`) | e2e "never scrolls sideways" at six widths, plus banner at 360 | Pass |

PO decisions checked: OQ-1 (shell only under `(app)`, one `main`/H1), OQ-2 (no `/dev/fail`, no `global-error.tsx`), OQ-3 (0001–9999, round-trip, an invalid zone throws: `dates.ts:42-55`, tested), OQ-5 (64 px rail, no cookie below 1024, push layout), OQ-7 (UX removed the shortcut and the drag rail: both gone, e2e covered), OQ-9 (initials rule), and the architect's cookie attributes (`Secure` on HTTPS only). All are followed.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Major | `src/app/error.tsx:17,22`; `src/app/error.test.tsx:61-71` | AC-6; UX §6 "Try again where retrying helps" | "Try again" is wired to `reset`. In Next 16.5, `reset` only clears the boundary state and re-renders the cached RSC payload. It does not re-fetch, so the Server Component throws again (Next docs: "won't recover from Server Component errors"). The `retry` prop (`router.refresh()` + reset in a transition) is the one that re-fetches | AC-6 is about "an unhandled server error". For that case, the user's one action on the page does nothing, and they stay on the error page until they reload by hand. The test pins the wrong call (`onClick === reset`) | Take `retry` from the props and use it for `onClick`. Update the test to assert `onClick === retry`. QA AC6-03 also says `reset` and needs the same change |
| QLT-02 | Major | `src/components/ui/sidebar.tsx:129` (`h-svh max-h-full`) with `src/app/layout.tsx:62-65` | AC-1 "user card pinned to the bottom"; AC-8 (preview); QA AC8-05 | The menu panel is `sticky top-0 h-svh` inside a row that starts below the in-flow banner. Page height = banner + 100svh, so every short page scrolls vertically by the banner height (≈37 px from 768 px). The user card starts below the fold: in Chromium at 1440×900 its bottom is at 920.8 px. `max-h-full` has no effect, because the row is already ≥ 100svh tall | This happens only with `APP_ENV=preview`, which is the Vercel build the customer reviews each sprint. Every shell page has a stray scrollbar and a clipped user card at first paint. No current e2e test checks geometry with the banner (only that the banner is visible) | Change to `h-full max-h-svh` (verified: short page has no scroll and the footer sits at 900; long page stays sticky at full viewport height). Add an e2e test on the preview server at 1440×900: `scrollHeight <= innerHeight` on `/diary/2026-11-18`, and the user-card bottom ≤ `innerHeight` (QA AC8-05) |
| QLT-03 | Major | `src/components/app-shell/route-focus.tsx:11-21` (no test) | AC-7 "on route change focus moves to the page H1"; checklist §7 | The only automated evidence for this AC-7 clause would come from tests, and there is none: no unit test and no e2e test. The helper has guard logic that no test exercises: skip on first load, skip on the same path, the module-level `querySelector("h1")`, and the need for `tabIndex=-1` on the H1. | A regression, such as dropping `tabIndex` from `PageHeading` or the helper running before the new H1 is in the DOM, would pass CI. The PR's AC table maps AC-7 to e2e "keyboard and focus", which does not cover this | Add an e2e test: open `/diary/not-a-date`, click "Back to Diary", expect the URL to be today's diary and the H1 to be focused. Add a negative case: initial load does not focus the H1. Or confirm that QA's AC7-06 lands on this branch before the gate |
| QLT-04 | Minor | `src/components/ui/sidebar.tsx:37-40,84,96`; `menu-toggle.tsx:21,30` | AC-2; UX §8 | The server snapshot assumes desktop, so at 768–1023 px with the default cookie, the server HTML has the toggle as "Collapse menu" with `aria-expanded="true"` while CSS shows the rail. It corrects itself only after hydration | Screen-reader users who reach the button before hydration (slow networks) hear the wrong state. It is brief, but it is the exact "no flash" property the story aims for | Make the pre-hydration name state-neutral, for example a static "Menu" label with `aria-expanded` omitted until mounted (`useSyncExternalStore` already says when the client snapshot is live). Or document the trade-off |
| QLT-05 | Minor | `src/components/ui/sidebar.tsx:238-244` | AC-2 tooltips; UX §8 | With the menu expanded, the Tooltip still opens on hover or focus, and only its content is `hidden`. Radix then sets `aria-describedby` on the link to point at the hidden content (`react-tooltip index.mjs:187`), and hidden nodes referenced by `aria-describedby` are still read. A mounted popper wrapper also appears | Screen readers announce "Diary … Diary" on the expanded menu. The SEC-07 e2e check for `data-radix-popper-content-wrapper` runs only at 360 px, so it does not catch this | `<Tooltip open={expanded ? false : undefined}>` (and drop `hidden`), so the tooltip never opens while the label is visible. Add a unit or e2e assertion that the expanded item has no `aria-describedby` after focus |
| QLT-06 | Minor | `src/app/dev/components/page.tsx:37,40` | AC-7 "every page"; AC-8 lists `/dev/components` | The root layout now adds the skip link to the gallery, but the gallery's `<main>` has no `id="main-content"` and its H1 has no `tabIndex=-1`. The skip link is the first Tab stop there and goes nowhere, and `RouteFocus` cannot focus that H1 | Gallery only (local, ci, preview), but it is a page in AC-8's list and is visible on the preview | Use `PageContainer` and `PageHeading` in the gallery, or add `id="main-content" tabIndex={-1}` to its `main` and `tabIndex={-1}` to its H1 |
| QLT-07 | Minor | `src/app/page.tsx:6-8`; `src/app/(app)/diary/page.tsx:6-8` | AC-4; maintainability | (a) The two pages are identical copies of the "today's Diary" rule. (b) They are dynamic only because the root layout calls `connection()`. If that changes (for example, the nonce moves or `cacheComponents` is enabled), Next would prerender the redirect with the **build** date, and nothing local makes that dependency visible | A future, unrelated layout change could silently pin "today" to the deploy date. The rule also has to change in two places when `profile.time_zone` arrives (STORY-03.01) | Add `todayDiaryPath(timeZone)` in `lib/dates.ts` (or a `redirectToToday()` helper), and make both pages `async` with `await connection()` before `redirect(...)`. Keep the two existing redirect unit tests |
| QLT-08 | Info | `src/lib/text/initials.ts:1` | OQ-9 | Splits on the ASCII space only. A tab or no-break space in a future profile name gives one initial | None today (usernames). Revisit with the profile name (S3) | Optionally use `/[\s_.-]+/u` when the profile name arrives |
| QLT-09 | Info (praise) | `lib/dates.ts`, `lib/sidebar-state.ts`, `ui/sidebar.tsx:86-94`, `dates.test.ts` | — | Days are plain `YYYY-MM-DD` strings (no time-zone drift). The calendar test sweeps all 9999 years. The cookie allow-list is exact and never reflected. The width is read at click time, so the cookie cannot be written below 1024 px. The edits to the generated sidebar are documented in its header. The changed NUT-11 and NUT-14 pins are stricter, not weaker | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`src/app/error.tsx`)
```tsx
export default function ErrorPage({ reset }: { readonly reset: () => void }) {
  ...
        <Button type="button" onClick={reset}>
```
**Suggested**
```tsx
export default function ErrorPage({ retry }: { readonly retry: () => void }) {
  ...
        <Button type="button" onClick={retry}>
```
Test: in `error.test.tsx`, pass `{ error, reset, retry }` and assert `onClick` is `retry` and `reset` is not called. QA's running proof AC6-05 ("after the route stops throwing, a click re-renders the page") would fail on the current code.

### QLT-02
**Current** (`src/components/ui/sidebar.tsx:129`)
```
"... sticky top-0 flex h-svh max-h-full w-full flex-col overflow-hidden border-r"
```
**Suggested**
```
"... sticky top-0 flex h-full max-h-svh w-full flex-col overflow-hidden border-r"
```
The outer `data-slot="sidebar"` div is stretched by the flex row, so `h-full` resolves. For short pages the row is `100svh − banner`, so the panel fits. For long pages `max-h-svh` keeps it one viewport tall and sticky. I checked both cases in Chromium with equivalent CSS, but not in the real app. Re-run the AC-1 e2e tests and the CLS check after the change.

### QLT-03
Sketch:
```ts
test("a client route change moves focus to the new page's H1", async ({ page }) => {
  await page.goto("/diary/not-a-date");
  await waitForAppReady(page);
  await expect(page.getByRole("heading", { level: 1 })).not.toBeFocused(); // not on first load
  await page.getByRole("link", { name: "Back to Diary" }).click();
  await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});
```

### QLT-07
```ts
// lib/dates.ts
export function todayDiaryPath(timeZone: string, now?: Date): string {
  return `/diary/${todayInZone(timeZone, now)}`;
}
// app/page.tsx and (app)/diary/page.tsx
export default async function HomePage(): Promise<never> {
  await connection(); // "today" must never be prerendered
  redirect(todayDiaryPath(DEFAULT_TIME_ZONE));
}
```
</details>

## Issues for other roles
- **qa-engineer:** test case AC6-03 says "`onClick` calls `reset`". Change it to `retry` together with QLT-01. AC8-05 already describes QLT-02, so please automate it on the preview server. AC7-06 covers QLT-03.
- **reviewer-standards / reviewer-security:** I did not assess the ADR-007 CSP change or the duplicate tooltip announcement (QLT-05) under the a11y rules beyond correctness; I cross-reference them here.
- **reviewer-performance:** QLT-01's fix adds no import (it is a prop), so the 199.0 KB `/diary/[date]` figure is not affected. QLT-05's fix also adds no dependency.
