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

---

# Round 2

| Field | Value |
|-------|-------|
| Review round | 2 |
| Diff reviewed | `git diff 5eb25ce..origin/feat/NUT-15-app-shell-diary` (4 commits, 42 files) |
| Commit reviewed | `9036e5813154a05574db1ee25c8923649e6cd16c` |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Checks Run (round 2)
| Check | Command / source | Result |
|-------|------------------|--------|
| Fix diff | `git diff 5eb25ce..origin/feat/NUT-15-app-shell-diary`. Read in full: `src/**`, `e2e/nut-15-app-shell-{layout,pages,preview}.spec.ts`, `e2e/support/shell.ts`, `e2e/support/app-ready.ts`, the `nut-14-qa-components` change | — |
| Unit tests (round-2 scope) | `npx vitest run` on lazy-module, route-focus, error, app-sidebar, nav, dates, redirect-to-today, `page`, `(app)/diary/page`, `tests/config/message-files` (main worktree at 9036e58, `src/` and `tests/` clean) | **10 files, 111 tests, all passed** (30 s) |
| Full suite, coverage, e2e | Not run (brief: the machine is shared with QA's e2e run). The PR body reports `npm test` 68 files / 938 passed with the coverage gate met, and the NUT-15 e2e specs 106 passed / 8 skipped on 3 browsers | Reported, not reproduced |
| Radix aria wiring | `node_modules/@radix-ui/react-tooltip/dist/index.mjs:187` | `aria-describedby` is set only when `context.open`. A tooltip held shut by `open={false}` leaves none |
| QA automation | `origin/qa/NUT-15-automation` 35f18d2 and the QA worktree's 116eebd (round 2 merged in). **Not yet merged into the feature branch** | Read: `tests/acceptance/nut-15/ac6-error-page.test.ts`, `e2e/nut-15-qa-keyboard-a11y.spec.ts` AC7-06, `e2e/nut-15-qa-banner-cookie.spec.ts` AC8-05 |
| A6 evidence | PR #46 body, "Round 2" section; `git merge-base origin/master <branch>` = d6727c9; `git diff origin/master...<branch> -- e2e/nut-14-toast.spec.ts` (empty) | See A6 below |
| Browser check | Playwright and Chrome DevTools MCP failed to connect this session | Geometry not re-measured by me. I rely on the e2e evidence |

## Round-1 findings
| ID | Sev | Status | Evidence |
|----|-----|--------|----------|
| QLT-01 | Major | **Resolved** | `src/app/error.tsx:19,24`: the page takes `retry` and the button calls it. `error.test.tsx:69-82` asserts `onClick === retry` and `!== reset`. QA's `ac6-error-page.test.ts` AC6-03 also calls the handler and checks that `retry` ran once and `reset` never did. There is no end-to-end running proof (AC6-05) because PO OQ-2 gives the story no production trigger, so wiring the prop is the strongest check available |
| QLT-02 | Major | **Resolved** | `src/components/ui/sidebar.tsx:143` is now `h-full max-h-svh`, the fix I suggested. Developer e2e `nut-15-app-shell-preview.spec.ts` on a preview server at 1440×900 and 768×900 checks `scrollHeight − innerHeight ≤ 0` and footer bottom ≤ `innerHeight`. QA AC8-05 (1440) adds sidebar bottom ≤ 900 and banner-above-sidebar. Both pass per the PR body. Not re-measured by me (no browser tool) |
| QLT-03 | Major | **Resolved** | The rule is extracted to `src/lib/route-focus.ts` with 4 unit tests (moved, first load, same path, no H1). The developer e2e (`nut-15-app-shell-pages.spec.ts:159-174`) checks that focus stays on `body` at first load and moves to the H1 after "Back to Diary". QA AC7-06 adds 4 more cases: nav click, the bad-date button, Back/Forward, and hash change or same path keeping focus on the link. That is adequate |
| QLT-04 | Minor | **Resolved** | `sidebar.tsx:94-98`: `hydrated` comes from `useSyncExternalStore` (server false, client true). `menu-toggle.tsx`: "Menu" with no `aria-expanded` until hydration. Server HTML is pinned in `app-sidebar.test.tsx`. This is correct: React re-renders right after hydration when the client snapshot differs, and it never mismatches |
| QLT-05 | Minor | **Resolved** | `label-tooltip-impl.tsx`: controlled `open={open && !suppressed}`, and `onOpenChange` never stores an open state while suppressed. It never switches between controlled and uncontrolled. Together with the Radix line 187 above, no `aria-describedby` appears. Covered by the e2e "an expanded menu item never opens a tooltip and has no aria-describedby" |
| QLT-06 | Minor | **Resolved** | `src/app/dev/components/page.tsx:128-136`: `main#main-content tabIndex=-1` and H1 `tabIndex=-1`. Covered by the e2e at `pages.spec.ts:176` and QA AC7-01..03 on `/dev/components` |
| QLT-07 | Minor | **Resolved** | `src/server/redirect-to-today.ts`: `await connection()` comes before `redirect(todayDiaryPath(...))`. Both pages use it. A unit test asserts the call order `connection` → `redirect`. The shell links now also take `today` from the layout (`navTargetHref`), and the active state still keys on `/diary` (`nav.test.ts`) |
| QLT-08 | Info | Open (Info, S3) | Unchanged, as expected |
| QLT-09 | Info | — | Praise; still applies |

## A6: the WebKit `nut-14-toast.spec.ts:129` failures. **The evidence holds.**
- **Right baseline.** d6727c9 is the merge base of the branch, so the A/B compares this story's change and nothing else. The branch does not touch `nut-14-toast.spec.ts` (empty diff against master), so no assertion was weakened.
- **The rates do not differ.** Master failed 9/148 (0/24, 0/24, 6/50, 3/50) and the branch failed 10/148 (3/24, 1/24, 3/50, 3/50). For 9/148 against 10/148 the difference is noise (Fisher exact p ≈ 1). Every failure on both trees has the same signature ("the close button").
- **The mechanism fits.** The test focuses three targets in turn and polls a 200 ms transition on each, all inside the toast's 5 s life. Keyboard focus does not pause that timer (DEF-005, Sev-3, NUT-77 / #37, documented in `docs/07-qa/NUT-14-test-report.md:76`). Under load the toast can expire before the third target, which gives exactly "element(s) not found" for the close button.
- **Caveats.** The runs are self-reported, and the master worktree has since been removed. The rows do not say which branch run was the idle one: master's idle run was 0/24, and the branch's first run (3/24) is unlabelled. Even if that run was idle, 0/24 against 3/24 is not significant (p ≈ 0.12). I could not reproduce it, because the brief rules out e2e in the main worktree. Nothing in the round-2 diff reaches Sonner's timer or the toast markup. The only NUT-15 effect on the gallery is about 2.7 KiB more first-load JS, which cannot plausibly move a 5 s timer.
- **Recommendation (QA / NUT-14 owner, not NUT-15):** make AC-7 QLT-01 deterministic by pausing the toast before focusing its parts, for example by hovering it first (hover pause is verified in NUT-14), until DEF-005 is fixed. Track this under DEF-005 rather than as a NUT-15 finding.

## Lazy tooltip (`label-tooltip.tsx`, `label-tooltip-impl.tsx`, `lazy-module.ts`)
| Path | Assessment |
|------|------------|
| SSR / hydration | The server snapshot is `() => null`, so the server and the hydrating client both render the bare child and there is no mismatch. A hydration that happens after the module arrived (a later Suspense boundary) also hydrates from the null server snapshot, and `useSyncExternalStore` then re-renders. That is correct |
| Loading | Requested in a mount effect only when `(min-width: 768px)` matches, and again on a breakpoint change. `request()` is idempotent (`loaded`/`pending` guard), so N triggers mean one `import()` (unit-tested) |
| Missed notification | If a subscriber attaches after the load resolves, `useSyncExternalStore` re-reads `get()` on subscribe, so a late subscriber cannot miss the module. Deleting from the `Set` during iteration is safe |
| Error / retry | A failed `import()` resets `pending`, and the next `request()` retries (unit-tested). The next request only comes from a breakpoint change or a new mount, because the `(app)` layout persists across navigations. Until then, tooltips stay absent and the page works. See QLT-11 |
| Suppression | Correct, see QLT-05 |
| **Swap of the trigger** | **Defect, see QLT-10.** When the module arrives, the child moves under `TooltipProvider > Tooltip > TooltipTrigger(Slot)`. React unmounts and remounts it, which creates a new DOM node |

## New findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-10 | Minor | `src/components/common/label-tooltip.tsx:41-42`; `e2e/nut-15-app-shell-pages.spec.ts:123-147` | AC-7 keyboard; WCAG 2.4.3; test determinism | When the lazy module resolves, `LabelTooltip` swaps the bare child for `<LabelTooltipImpl>{child}</…>`. The element's position and type in the React tree change, so the rail link or menu button is **remounted**. If it had keyboard focus, focus falls to `body`. The developer's own helper documents this (`e2e/support/shell.ts:53`: "a `focus()` made before that would be lost with the old element"), and the specs that call `.focus()` wait with `expectTooltipLive`. The "Tab order on the website" test does not wait, and neither do QA's AC7 `tabStops` runs at 768 and 1440. Both are racy against the chunk under load | **Users:** from 768 px, a keyboard or screen-reader user who tabs onto "Diary" or the menu button before the ~29 KiB chunk arrives loses focus once per full page load. The next Tab restarts at the skip link. The window is short on fast networks but can be seconds on slow mobile. **CI:** an intermittent Tab-order failure under load, the same class of noise as A6 | Keep focus across the swap. Hold the trigger node with a callback ref (merged through `cloneElement`). During the render that flips `loaded`, record `node === document.activeElement`. In a `useLayoutEffect([loaded])`, call `focus({ preventScroll: true })` on the new node if it was focused. Alternatively, defer the swap while the trigger has focus (apply it on `blur`). **Test:** in Playwright, `page.route` holds the tooltip chunk, focus the rail "Diary" link, release the route, `expectTooltipLive`, and assert the link is still focused. Also add `expectTooltipLive` (or the fix) before the Tab loop at `pages.spec.ts:128` |
| QLT-11 | Info | `src/lib/lazy-module.ts:36-39` | Coding standards: no silently swallowed errors | The rejection handler drops the error without a trace. The intent is documented and the feature is optional, so this is not a defect | A chunk that always fails (CSP, deploy skew) would be invisible in logs | Optionally `console.warn` once in non-production, or report through the future error reporter. Retrying on `visibilitychange` or the next pointer focus would also recover sooner than a breakpoint change |
| QLT-12 | Info | `src/components/app-shell/menu-toggle.tsx:28` | UX §8 | The menu button's tooltip text equals its `aria-label`, so when it is open Radix adds `aria-describedby` and some readers say "Collapse menu" twice. This is deliberate for an icon-only button (sighted users need the label) and common practice | Mild verbosity only | Accept as is, or give the tooltip content `aria-hidden` and drop the describedby if UX prefers |

## Test adequacy for QLT-01..03 (developer and QA)
- **QLT-01:** both the developer and QA unit tests pin `retry` and exclude `reset`. QA also invokes the handler. Adequate given OQ-2.
- **QLT-02:** the preview-server geometry is checked at two widths (dev) and with banner-above-sidebar plus menu bottom (QA). The assertions are meaningful (`≤ 0` overflow, `≤ innerHeight`). Adequate.
- **QLT-03:** the helper is unit-tested for every guard, and e2e covers first load, client navigation, Back/Forward, hash, and same path on 3 browsers. Adequate. Note QLT-10 for the Tab-based tests.
- The `nut-14-qa-components` target-size check now polls `measure` until it returns `[]`. That is a wait for the same strict end state, not a weaker assertion. Acceptable.

## Round 2 counts (open)
| Severity | Open |
|----------|------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 (QLT-01..03 resolved) |
| Minor | 1 (QLT-10, new) |
| Info | 3 (QLT-08, QLT-11, QLT-12) |

**Verdict: APPROVE WITH COMMENTS.** All three Majors and all four Minors from round 1 are resolved. QLT-10 is cheap to fix and I recommend doing it in this story, because it also removes a load-sensitive e2e race. If it is deferred, open a `tech-debt` issue that names it.

---

# Round 3 (delta)

| Field | Value |
|-------|-------|
| Review round | 3 (delta, exit criterion E2 of master's NUT-15 story gate, 2026-12-12) |
| Diff reviewed | `git diff 9036e58..5a160ec -- src/` (8 files, +159 / −6): `16cb9f3` (QLT-10/PRF-07 focus restore, STD-14 `server-only`), F2 (DEF-009) and F3 (DEF-010) in `5a160ec` |
| Commit reviewed | `5a160ecfb062cbcd37a307e9e04d38d6c0dd4115` |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Checks Run (round 3)
| Check | Command / source | Result |
|-------|------------------|--------|
| Delta | `git diff 9036e58..5a160ec -- src/`, read in full. Also read: the `16cb9f3` e2e (`nut-15-app-shell-pages.spec.ts` QLT-10 cases, `e2e/support/shell.ts` `holdTooltipChunk`), QA `nut-15-qa-routes.spec.ts` AC5-06 and `HOSTILE_PATHS`, the `LabelTooltip` callers (`menu-toggle.tsx:28`, `sidebar.tsx:253`, `side-nav-link.tsx:31`) | — |
| Unit tests (delta scope) | `npx vitest run src/lib/dates.test.ts src/proxy.test.ts src/components/app-shell/skip-link.test.tsx src/server/redirect-to-today.test.ts src/lib/security-headers.test.ts` (main worktree at `5a160ec`; `src/`, `tests/` and `e2e/` clean) | **5 files, 112 tests, all passed** (22 s) |
| PR CI on `5a160ec` | Run 48964543517 | `quality` ✅ (prettier, lint, tsc, `npm test` with the coverage gate, build), `security` ✅. `e2e` ❌: **3 failed, all "Expected to fail, but passed"** on both attempts. They are the DEF-009 markers (AC5-06 "lone percent" `/diary/%` and "bad utf-8" `/diary/%E0%A4%A`) and the DEF-010 marker (`nut-15-qa-keyboard-a11y.spec.ts:63`, AC7-09). No assertion failed; 445 passed. This is real-browser proof that F2 and F3 work on a production build. CI goes green once QA removes the 3 markers (D-024 ruling (b)); that is E4, not a quality finding |
| PR CI on `16cb9f3` | Run 48945063911 | Green, including the new QLT-10 e2e cases |
| React commit order | `node_modules/react-dom/cjs/react-dom-client.development.js:15478-15500` (19.3.1) | On a deleted HostComponent, `safelyDetachRef` runs **before** `removeChild`, so the ref callback sees `null` while the old node is still in the page and still `document.activeElement`. Refs attach in the layout phase, after placement |
| Radix ref composition | `@radix-ui/react-slot` `index.mjs:38`, `@radix-ui/react-compose-refs` | Slot builds `composeRefs(forwardedRef, childrenRef)` on every render, so React calls the ref with `null` and then the same node on each Slot re-render. See the focus-restore table: this is harmless |
| Build, full e2e | Not run (brief: no build lock, no e2e) | CI evidence above |

## The four questions in the brief
| Question | Answer | Evidence |
|----------|--------|----------|
| Is `URIError` the only error caught? | **Yes.** | `src/lib/dates.ts:103-107`: `catch (error) { if (error instanceof URIError) return true; throw error; }`. Nothing else is swallowed. For a string argument, `decodeURIComponent` can only throw `URIError`, so the rethrow is defensive and unreachable. Its branch is uncovered, which is acceptable (the `quality` job's coverage gate passes) |
| Does the rewrite keep the CSP and nonce, and avoid echoing input? | **Yes.** | `src/proxy.ts:28-38`: the same `init` (`x-nonce` and the CSP in the request headers) goes to `NextResponse.rewrite` as to `NextResponse.next`, and `Content-Security-Policy` is set on the response in both branches. The target is the fixed constant `NOT_FOUND_REWRITE_PATH` (`:6`), with `search` cleared (`:33`). `request.nextUrl.clone()` keeps the request origin, so the rewrite stays internal (the documented pattern; the SSRF angle is security's). Tests: `proxy.test.ts:12-19` (exact rewrite URL + CSP nonce), `:21-25` (`x-middleware-request-x-nonce` and the request CSP), `:27-29` (no echo). In CI, AC5-06 checks the real 404 for the CSP nonce, the full header set, no `x-nonce` leak, no `set-cookie`, no markup echo, and < 1 s |
| Is there a test for the decode path? | **Yes, at three levels.** | Unit: `dates.test.ts:203-233`, 7 malformed cases (lone `%`, `%zz`, truncated UTF-8, trailing `%`, overlong `%c0%af%`, `%25%`) and 13 pass-through cases (valid encodings, `%25`, other prefixes, deeper segments, `/diaryx/%`). Proxy: `proxy.test.ts`, 5 rewrite cases and 5 pass-through cases. Real browser: the AC5-06 markers now pass (CI above) |
| Is the focus-restore logic correct? | **Yes.** | `label-tooltip.tsx:46-58`, see the table below |

### Focus restore (`src/components/common/label-tooltip.tsx:46-64`)
| Path | Assessment |
|------|------------|
| Swap (bare child → `<LabelTooltipImpl>{child}</…>`) | Old host node: ref `null` → `hadFocus = (old === activeElement)` while the node is still attached (react-dom order above). New host node: ref `node` in the layout phase → `focus({ preventScroll: true })`. This is correct and does not scroll |
| Ref churn from Radix Slot (every re-render of the trigger) | The ref gets `null` and then the same node. If that node has focus, `focus()` on it is a no-op and fires no events; if not, nothing happens. No stray focus moves |
| Not focused at swap time | `hadFocus` stays false, so no `focus()` call. Focus is never stolen from elsewhere |
| Unmount of the whole `LabelTooltip` | `hadFocus` may become true, but the hook instance is gone with it. No effect |
| StrictMode double-invoke (dev) | At mount the ref goes `node` → `null` → `node`, with nothing focused at first mount. No effect |
| Tooltip opening on the restored focus | Radix opens on keyboard focus, so it now appears when the chunk arrives. That matches what a keyboard user gets on any focused trigger, and `suppressed` still holds (QLT-05). Correct |
| Test | `nut-15-app-shell-pages.spec.ts` (QLT-10 cases, Diary link and menu button): holds the chunk, focuses, releases, and asserts **`before.isConnected === false`** (the swap really happened, so the test cannot pass vacuously) and that focus is on the new node. Green in CI 48945063911. The chunk is found by a body marker (`"tooltip-content"`); if minification ever drops it, `expect.poll(requested).toBe(1)` fails loudly rather than passing. Good |
| `server-only` in `src/server/redirect-to-today.ts:1` | Correct; `vitest.config.ts:10-11` stubs it, and `redirect-to-today.test.ts` passes |

### F3 skip link (`src/components/app-shell/skip-link.tsx:6`)
The un-prefixed `px-4 py-2` were dead (both `sr-only` and `focus:not-sr-only` set `padding: 0`), and `focus:px-4 focus:py-2` now apply after `focus:not-sr-only`. The unit test (`skip-link.test.tsx`) pins the class contract and that no un-prefixed padding returns. The size itself is proven in a real browser by the DEF-010 marker that now passes. Correct.

## QLT-10 (round 2) status
| ID | Sev | Status | Evidence |
|----|-----|--------|----------|
| QLT-10 | Minor | **Resolved** | The fix suggested in round 2 (a callback ref via `cloneElement`) is implemented as above. The e2e I asked for (hold the chunk, focus, release, still focused) exists for both triggers and is green on 3 browsers (CI and QA's run on `16cb9f3`). With focus now kept, the racy Tab-order tests are no longer exposed to the swap |
| QLT-11, QLT-12, QLT-08 | Info | Unchanged | Tracked in #58 per master's record |

## New findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-----------|-------|--------|---------------|----------------------|
| QLT-13 | Minor | `src/lib/dates.ts:97-108`; `src/proxy.ts:30` | AC5-06, SEC-05; design (the guard sits at the wrong level) | The guard checks only the first segment under `/diary/`. DEF-009 is not Diary-specific: Next.js fails while it decodes the param of **any** dynamic segment it matches. Today `/diary/[date]` is the only dynamic route, so AC5-06 is met. The developer's pass-through cases `/%` and `/diary/2026-11-18/%` (`proxy.test.ts:31`, `dates.test.ts:225,227`) are proven only at unit level: no e2e request checks that they really answer 404 and not 5xx | The first S2 story with a dynamic route (for example a food or meal id) brings the 500 back on `/<route>/%`, and nothing fails, because `HOSTILE_PATHS` covers `/diary/` only. Once STORY-01.08 reports 500s, every hit is a false alert | Make the check route-agnostic and move it out of the date module, e.g. in `src/lib/request-path.ts`:<br>`export function hasMalformedPercentEncoding(pathname: string): boolean { try { decodeURIComponent(pathname); return false; } catch (error) { if (error instanceof URIError) return true; throw error; } }`<br>Then use it in `proxy.ts:30`. Any path with broken encoding is an unknown URL, so the same 404 is right everywhere. The catch stays `URIError`-only | QA: add `/%`, `/diary/2026-11-18/%` and `/qa-missing/%E0%A4%A` to `HOSTILE_PATHS`. Developer: unit cases for a non-Diary path. **Not merge-blocking.** Either do it in this pass (about 10 lines) or put it in #58 with the due point "DoR of the first story that adds a dynamic route" |
| QLT-14 | Info | `src/components/common/label-tooltip.tsx:43-44,64` | Maintainability | `cloneElement(children, { ref: keepFocus })` silently replaces any ref the trigger already has. The doc comment says so, and no caller passes one today (`menu-toggle.tsx:29` `Button`, `side-nav-link.tsx:31` `SidebarMenuButton` + `Link`). But `SidebarMenuButton` accepts `ref` through `React.ComponentProps<"button">`, so a later caller could lose its ref with no error | A future `ref` on a tooltip trigger is null at run time, and it is hard to trace | Compose rather than replace: `cloneElement(children, { ref: composeRefs(children.props.ref, keepFocus) })` with a memoised compose (Radix `useComposedRefs` is already in the tree), or narrow `TriggerProps` to `ref?: never` so it fails at compile time | Unit: render `LabelTooltip` with a child that has an object ref and assert `ref.current` is the element |
| QLT-15 | Info | `e2e/nut-15-qa-routes.spec.ts:206` (QA) | F2 "the same 404 page as every other unknown path" | AC5-06 accepts `[400, 404, 414, 431]` for every hostile path, which is right for the oversized ones. For the two DEF-009 paths, the required result is exactly 404 with the not-found page. A future regression to a bare 400 would pass | Weak guard only; today's result is correct (the CSP assertions run only on 404, and they ran) | For `lone percent` and `bad utf-8`, assert `status === 404` and `h1Of(body) === COPY.notFoundTitle` when QA removes the markers | — (this is the test) |
| QLT-16 | Info (praise) | `src/proxy.ts:28-38`; `label-tooltip.tsx:46-58` | — | Both fixes are minimal, and each keeps one code path: the CSP header logic is shared by both branches, and the focus hook is stable (`useCallback([])`) and needs no effect. Each fix is tested at both the unit and the real-browser level, and the QLT-10 e2e cannot pass without the swap actually happening | — | — | — |

## Round 3 counts (open)
| Severity | Open |
|----------|------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (QLT-13, new, not merge-blocking) |
| Info | 6 (QLT-08, QLT-11, QLT-12 unchanged; QLT-14, QLT-15, QLT-16 new) |

**Verdict: APPROVE WITH COMMENTS.** E2 (quality) holds: 0 Blocker, Critical or Major. QLT-10 is resolved. F2 catches only `URIError`, keeps the CSP and nonce, does not echo input and is tested. F3 is correct. The red e2e job on `5a160ec` is the expected stale-marker signal for DEF-009 and DEF-010; it clears when QA removes the markers. QLT-13 is a code Minor: fix it in this pass if cheap, otherwise the orchestrator adds it to #58 under the due point above.

## Issues for other roles (round 3)
- **qa-engineer:** remove the DEF-009 (×2) and DEF-010 markers (CI 48964543517 shows them passing on both attempts). Consider QLT-15 (pin 404 for the two DEF-009 paths) and the QLT-13 extra hostile paths.
- **reviewer-security:** the F2 rewrite keeps the origin via `request.nextUrl.clone()`, which is the documented internal-rewrite pattern. I cross-reference the host-header and SSRF angle and the JSON-escaped path in the RSC payload to SEC-05; I did not assess them in depth.
- **orchestrator:** if QLT-13 is not fixed in this pass, add it to #58 with the due point "DoR of the first story that adds a dynamic route".

## Round 3 addendum (`5a160ec..812c186`, 2026-12-12)

| Field | Value |
|-------|-------|
| Diff reviewed | `git diff 5a160ec..812c186 -- src/` (`812c186`, 6 files, +128 / −85) |
| Checks | `npx vitest run src/lib/request-path.test.ts src/proxy.test.ts src/lib/dates.test.ts` at `812c186` (main worktree, `src/` clean): **3 files, 112 tests, all passed**. `git grep hasMalformedDiaryDate` at `812c186` finds nothing left. PR CI 48970829731: `quality` ✅ (lint, tsc, `npm test` with coverage, build), `security` ✅, `e2e` ❌ with the same 3 "Expected to fail, but passed" markers as on `5a160ec` (DEF-009 ×2, DEF-010), and 445 passed. Nothing else is red, including every navigation and prefetch-driven spec |
| **Verdict** | **APPROVE WITH COMMENTS** (unchanged) |

| Item | Result | Evidence |
|------|--------|----------|
| **QLT-13** | **Resolved** | `src/lib/request-path.ts:10-18` decodes the whole path. That equals a per-segment check, because `/` (0x2F) can be neither a hex digit nor a UTF-8 continuation byte, so no valid escape spans it, and the whole path fails exactly when some segment fails. The catch is still `URIError`-only with a rethrow. The guard now lives in a request-path module instead of `dates.ts`, as suggested. `proxy.ts:31` uses it |
| Removed `dates.test.ts` cases are covered (nothing weakened) | **Yes** | All 7 former "flag" cases are in `request-path.test.ts:7-23`. All 8 former Diary "leave" cases are in `:25-39` (`/diary/2026-11-18`, `%32026-11-18`, `not-a-date`, `%25`, `%E0%A4%A4`, `/diary/`, `/diary`, `/diary/2026-11-18/extra`). Of the 5 former "leave" cases outside `/diary/`, `/` stays a leave case. `/%`, `/api/health%` and `/diary/2026-11-18/%` move to "flag", which is the intended QLT-13 change, not a weakening. `/diaryx/%` is the same class as `/%` and `/%/diary`. New cases: `/diary/%2F` (an encoded slash stays legal), `/caf%C3%A9` (valid multi-byte), `/qa-missing/%E0%A4%A`. The proxy tests went from 5 to 8 rewrite cases and from 5 to 6 pass-through cases, and the no-echo test now also checks the query |
| Matcher change (SEC-08) | **Correct** | `proxy.ts:47-49` is the same source pattern as a plain string, with no `missing` clause. Before, a client could send `Purpose: prefetch` or `Next-Router-Prefetch` to skip the proxy and reach the 500 again. Those headers are client-controlled, so removing the exclusion is the only sound option. The side effects are benign: prefetch RSC responses now also carry a fresh nonce and the CSP header, which fits architecture C15 ("every page response") and changes no rendered markup. The cost is one nonce and one CSP string per prefetch (performance's area, cross-referenced). Tests: `proxy.test.ts` runs 3 header variants on a malformed path (still rewritten) and on a valid path (still nonce + CSP). It also pins `config.matcher` to the exact string array, so re-adding a `has`/`missing` clause fails the unit suite. The proxy calls only show that the function body ignores the headers; the real opt-out lived in the matcher, and the pinned-matcher test is what guards it. That is adequate |
| New findings | None | — |

**Counts (open, round 3 + addendum):** Blocker 0 · Critical 0 · Major 0 · Minor 0 (QLT-13 resolved) · Info 6 (QLT-08, 11, 12, 14, 15, 16). QLT-15 still applies to QA: when the DEF-009 markers are removed, pin `status === 404` for `lone percent` and `bad utf-8`, and add `/%` and `/qa-missing/%E0%A4%A` to `HOSTILE_PATHS` so the route-agnostic guard has e2e cover. **#58 should drop QLT-13 (resolved in `812c186`).**
