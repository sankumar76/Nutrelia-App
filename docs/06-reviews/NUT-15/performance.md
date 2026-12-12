# Review Report — NUT-15 (STORY-01.05) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...feat/NUT-15-app-shell-diary` (PR #46) |
| Commit reviewed | `a6b14bf0a713442b7127d7d65901f07d7a584975` |
| Date | 2026-12-11 |
| **Verdict** | **REQUEST CHANGES** (one Major, PRF-01). It becomes APPROVE WITH COMMENTS if master explicitly accepts PRF-01 with the two conditions in "Plain answer" below, or if the developer lands PRF-02 in this PR |

## Plain answer on the 1 KB headroom
The story passes the 200 KB rule as written: `/diary/[date]` is **199.03 KiB** gzip (203,804 bytes), 996 bytes under 200 KiB. One KB of headroom is **not acceptable as the starting point for Sprint 2**, so it needs a decision now, not at the first S2 gate:

1. The first S2 story that touches `/diary/[date]` will cross the budget. Putting `<Toaster>` back (for the Undo toast the v1.0 journey needs, NFR-09) costs about 10 KiB gzip by itself (estimate: Sonner module 10.1 KiB measured in the gallery chunk), before any meal card, form or `DateNav` code.
2. Two things already in the route are cheap to take out and make up 57 KiB (29%) of it: Radix Tooltip shipped to phones that cannot use it (28.8 KiB, PRF-02) and the `cn` merge runtime (27.0 KiB, PRF-03).
3. "200 KB" has no stated unit. In KiB (1024 bytes, which is what the developer and I both used) the route passes; in kB (1000 bytes) it is 203.8 kB and fails. The architecture and coding standards must say which (PRF-01).

Recommended action: land PRF-02 in this PR (it is in this story's own files). If master prefers to merge as is, accept PRF-01 with two conditions: (a) PRF-02 and a PRF-03 spike are scheduled before the first S2 story that adds client code to `/diary/[date]`; (b) `scripts/check-js-budget.ts` (#35) is in that story's Definition of Ready, not at its gate.

## Summary
No server cost problem: the story adds no database access, no external call and no loop over data; the shell is Server Components, and `cookies()`, `getTranslations()` and the date helpers are cheap per request. The risk is entirely client JavaScript. The route's first-load set is 66% framework (130.7 KiB, fixed), and the remaining 68.3 KiB is `cn`/cva/Button (29.4), Radix Tooltip (28.8) and shell glue (10.2). The developer's measurement (199.0) is reproduced exactly. NUT-14 PRF-02 (Toaster out of the shell) is verified. Good practice: error copy moved out of `en.json` to keep it off every route, Radix Avatar dropped, no client-side width switch (CSS-only layout, cookie read on the server, no flash).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 3 |
| Info | 2 |

## First-load JS by the architecture §7 method (C31 / NUT-14 PRF-01)
Method (architecture §7, v1.0.5+): sum of gzip level 9 sizes of every `.js` file in the route's `firstLoadChunkPaths` (`.next/diagnostics/route-bundle-stats.json`); `nomodule` polyfill excluded. Source: the production `.next/` of a6b14bf (build at 12:16, read-only). I cross-checked the stats file against that build's `page_client-reference-manifest.js` and `build-manifest.json` (same chunk names and the same per-segment chunk sets) because the stats file's own timestamp (11:30) is older than the build (12:16), see PRF-06.

| Route | Gzip level 9 | Bytes | Brotli (info) | Chunks | Against 200 KiB |
|-------|--------------|-------|---------------|--------|-----------------|
| `/diary/[date]` | **199.03 KiB** | 203,804 | 160.9 KiB | 11 | passes, 996 B headroom |
| `/diary` | 199.03 KiB | 203,804 | 160.9 KiB | 11 | same set; the page only redirects, no one renders it |
| `/` | **170.28 KiB** | 174,367 | 136.1 KiB | 9 | passes, 29.7 KiB headroom; the page only redirects (307), so a visitor never runs these chunks |
| `/_not-found` (unknown URL, root) | 170.28 KiB | 174,367 | 136.1 KiB | 9 | passes |
| `(app)` not-found (`/diary/not-a-date`) | 199.03 KiB | 203,804 | n/m | 11 | same chunk set as the Diary (its manifest lists the same four chunks); no separate stats row |
| `/dev/components` (exempt) | 254.16 KiB | 260,260 | 208.9 KiB | 12 | exempt (§7) |

The developer's figures (170.3, 199.0, 170.3, 254.2) match. The `nomodule` polyfill chunk (`0cz1d0mv5g_q7.js`, 39.6 KiB in the NUT-14 review, same chunk name) is not counted.

Where the 199.03 KiB goes on `/diary/[date]` (KiB gzip level 9, per chunk):

| Part | KiB | Chunks |
|------|-----|--------|
| React DOM 70.4, Next client/router 44.2 + 8.0 + 3.6, bundler runtime 4.5 | 130.7 | fixed floor, 66% |
| `cn` merge runtime 27.0 (module 75157) + cva, Slot, Button, Lucide `Icon` 2.4 | 29.4 | `3ow_ob1cac16i` (root `error.tsx` chunk, so on every route) |
| Radix Tooltip, Popper, floating-ui, Portal, DismissableLayer, Presence (module 46798) 20.8 + provider 2.4; sidebar, nav links, menu toggle, icons 5.6 | 28.8 | `0n0d3bw4r62xi` 23.2, `3jveex-h0jn3q` 5.6 |
| Root layout client: next-themes 4.6, `RouteFocus`, `ThemeProvider`, cn helper | 5.9 | `01nh6x4usg042` |
| not-found and error glue | 4.3 | `2-ue40fbvxqhl` 3.3, `39inbngj9-z3i` 1.0 |

Against NUT-14: `/` was 150.3 KiB (level 6, with the 16.5 KiB Toaster and theme glue) and is 170.3 now (level 9). Removing the Toaster saved about 10 to 16 KiB; the root `error.tsx` boundary (Button, cn, Lucide) added about 30 KiB to every route. Compression level differs between the two figures, so treat the delta as approximate.

## Checks Run
Read-only. No build, test, e2e or server run (an e2e run holds the build lock; I did not take it and did not build).

| Check | Command / source | Result |
|-------|------------------|--------|
| §7 figures, six routes | `.claude/tmp/gz.mjs` method on `.next/diagnostics/route-bundle-stats.json`; exact bytes and brotli with a one-line Node `zlib` script | Table above; matches the PR body |
| Stats vs build | `.next/server/app/**/page_client-reference-manifest.js`, `.next/build-manifest.json`, chunk timestamps | Chunk sets identical; all chunks written 12:16 |
| Per-module sizes in the big chunks | split of `.next/static/chunks/{3ow_ob1cac16i,0n0d3bw4r62xi,3jveex-h0jn3q,01nh6x4usg042,1v-16btcs8ws1}.js` by module id, gzip of each | module 75157 = `cn/config` runtime (162,039 B raw, 27.0 KiB gz); module 46798 = Radix primitives (77,808 B raw, 20.8 KiB gz); Sonner module 46696 = 10.1 KiB gz, only in the gallery chunk |
| NUT-14 PRF-02 (Toaster out of the shell) | grep of every shell chunk for `sonner`; `src/app/layout.tsx`; `src/app/dev/components/page.tsx:196-198` | Verified, see below |
| Client boundaries | `git diff` of `src/components/app-shell/*`, `src/components/ui/sidebar.tsx`, `(app)/layout.tsx` | Eight client modules: `route-focus`, `menu-toggle`, `side-nav-link`, `bottom-bar-tab`, `ui/sidebar`, `ui/tooltip`, `ui/separator`, theme provider. Everything else is a Server Component |
| Server cost | read `(app)/layout.tsx`, `dates.ts`, `preview-banner.tsx`, redirect pages | No DB, no I/O; `Intl.DateTimeFormat` built per redirect (microseconds) |
| Toast e2e in the gallery | not run by me | Developer reports 275 Chromium passes including the NUT-14 toast specs; the in-progress G5 e2e log lists them as running. Static check only on my side |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Major | `docs/04-architecture/architecture.md` §7 (JS budget paragraph); `docs/standards/coding-standards.md` §7; route `/diary/[date]` | NFR-01; coding-standards §7 (initial JS ≤ 200 KB gzip per route); architecture §7 "a route over budget is a Major finding" | `/diary/[date]` is at 199.03 KiB with 996 bytes of headroom, and the very next S2 story must add client code to this route (Toaster for Undo about +10 KiB estimated, meal cards, forms, `DateNav` in S5). A breach there is close to certain. The unit of "KB" is also undefined: 203,804 B is 199.03 KiB (pass) but 203.8 kB (fail). Nothing in CI enforces the budget yet (#35). | Likely NFR-01 breach at the very next story, which would be a Major finding on a story that cannot easily remove it (the cost is in shared shell code). At the NFR-01 profile (1.6 Mbps) each 10 KiB gzip is about 50 ms of transfer (estimate). | (1) Architecture §7 and coding standards §7: state the unit (KiB, 1024 B) and the exact method (already in §7). Owner solution-architect and reviewer-standards. (2) Land PRF-02 now; schedule the PRF-03 spike before the first S2 story that adds client code to the Diary. (3) Pull `scripts/check-js-budget.ts` (#35) into that story's Definition of Ready instead of its gate. (4) Record the headroom after the levers in the S2 story's Dev Context so the developer knows the budget they are working with: about 170 KiB after PRF-02, about 180 KiB with the Toaster back, leaving about 20 KiB for all S2 Diary client code. |
| PRF-02 | Minor | `src/components/app-shell/menu-toggle.tsx:25-40`; `src/components/ui/sidebar.tsx` (Tooltip import, `SidebarMenuButton`); `src/components/app-shell/side-nav-link.tsx:25`; `src/app/(app)/layout.tsx:21` | NFR-01; architecture §10 UI rule 4 (add `TooltipProvider` "only if the shell uses tooltips, and re-measure") | Radix Tooltip and its Popper/floating-ui stack (chunks `0n0d3bw4r62xi` 23.2 KiB and `3jveex-h0jn3q` 5.6 KiB, 28.8 KiB gzip, 14.5% of the budget) is in the first-load set of every `(app)` page. Below 768 px the side menu is `display: none` and the menu button is `hidden md:inline-flex`, so on a phone, the profile that Lighthouse mobile measures, none of it can ever show. Tooltips are hover and focus labels for the rail and the menu button, 768 px and up only. | About 150 ms of extra transfer at 1.6 Mbps and some parse and run time on a mid-range phone (estimates), for code that cannot run there. It is also the single largest controllable part of the route. | Keep the tooltip behaviour but load it only where it can appear: a small client wrapper that imports the tooltip code dynamically after hydration when `matchMedia("(min-width: 768px)")` matches (children render as plain links until then). That takes 28.8 KiB out of the first-load list (about 170.2 KiB) and phones never fetch it. Check the AC-2 and keyboard-focus tooltip e2e still pass, and note the trade-off: the code still downloads on tablet and desktop, after the first load, so this moves cost, it does not delete it. If ux-expert accepts a different rail-label pattern (for example a visible label in the expanded rail only, `title` plus accessible name on the collapsed rail), that removes Radix Tooltip entirely, but that is a UX decision (WCAG 1.4.13 applies to custom tooltips). |
| PRF-03 | Minor | `src/lib/utils.ts:12-18` (`createCn` from `cn/config`); `src/app/error.tsx:5` (imports `Button`, hence `cn`, into the root segment) | NFR-01; architecture §10 UI rule 2 (`cn` package, ADR-005 amended in v1.0.5) | The `cn` runtime is 162,039 B raw, 27.0 KiB gzip (13.6% of the budget) and is in the root `error.tsx` chunk `3ow_ob1cac16i`, so every route loads it, including `/` and the 404, and any client component that imports `cn` keeps it there. `createCn({ extend })` from `cn/config` ships the full class-group tables and validators at run time. The `cn` README (node_modules/cn/README.md) says its compiled mode, `cn build` with the `cn/next` config wrapper, produces "an even smaller bundle with the same performance" because the tables are compiled from your sources at build time. I did not try it, so the saving is unmeasured. | 27 KiB on every route is the biggest single piece the app controls after Tooltip; every later client component keeps it on every page. At 1.6 Mbps it is about 135 ms of transfer (estimate). | Spike, before S2: try `withCn` (`cn/next`) in `next.config.ts` with the same `extend` (custom `text-h1/h2/body/small` sizes and `shadow-elevated`), measure the root chunk and the route with the §7 method, and keep it only if it saves meaningfully and `utils.test.ts` still passes. Owner: solution-architect (ADR-005 amendment) with developer. If it cannot take the custom theme, record that as the reason and keep the budget plan in PRF-01. |
| PRF-04 | Minor | `src/config/nav.ts:29,49` (`href: "/diary"`); `src/app/(app)/diary/page.tsx:6`; `src/app/page.tsx:6`; `src/components/app-shell/app-header.tsx:17`, `app-sidebar.tsx:37` (logo links) | NFR-01 (Diary LCP p75 ≤ 2.0 s on 4G); AC-4 | Every Diary link in the shell (side item, bottom tab, both logo links) points at `/diary`, which is a server redirect to `/diary/<today>`. Each click, and every first visit to `/`, is two sequential requests, and the first one renders the root and `(app)` layouts only to be thrown away. Redirects are required by AC-4 and are right for typed URLs and bookmarks; they are not needed for links the app renders itself, because the server already knows today's date. | One extra network round trip per Diary click: about 150 ms at the NFR-01 profile (150 ms RTT, estimate) plus one more server render with no DB work (a few ms). No breach on its own; it eats into the 2.0 s LCP allowance on the page that is the landing. | Resolve the date on the server where the links are built (`todayInZone(DEFAULT_TIME_ZONE)` in `AppSidebar`, `BottomBar`, `AppHeader`) and link to `/diary/<today>`, keeping `/diary` as the active-path prefix (`isActivePath` then needs a separate `activeHref`). Keep the redirect routes for typed URLs. Not needed before S2; do it with the first story that adds a link to the Diary, or with `DateNav` (S5). |
| PRF-05 | Info | `src/components/ui/sidebar.tsx` (`transition-[width] duration-200`); `src/app/layout.tsx` (Inter `preload: false`) | NFR-01 (CLS ≤ 0.1, INP ≤ 200 ms, LCP render delay); C32; NUT-14 PRF-03 | Not measured: no Lighthouse or trace run was possible (build lock held, `nfr.yml` is QA's under C32). Two things to look at when it runs: the collapse animates the sidebar width, which re-lays-out the whole content column for 200 ms (trivial for an empty page, but the Diary will have long content); and the menu state changes re-render only the provider and consumers, since page content is passed as server-rendered children (verified in `sidebar.tsx`, no finding). The server reads the cookie, so there is no layout shift from the remembered state. | None now. | When `nfr.yml` lands (C32), read CLS on `/diary/<date>` at 360 and 1440 px and the INP of the collapse click once the Diary has content (S2). If the width transition janks, animate with `transform` or drop the animation under load. |
| PRF-06 | Info | `.next/diagnostics/route-bundle-stats.json` (tooling for #35) | architecture §7 enforcement | Design notes for `scripts/check-js-budget.ts`: (1) the stats file's mtime (11:30) was older than the build it describes (12:16), because the bundler appears not to rewrite it when the chunk sets are unchanged. The chunk sets did match this build, but a CI script must not trust file freshness: run it after a clean `next build` and fail if any listed chunk path is missing. (2) Compare against `204800` bytes of gzip level 9 (the KiB decision in PRF-01), print the per-route table, exclude `/dev/*`. (3) The root `error.tsx` and root `not-found.tsx` import graph is the floor of every route, so the script's table should show it separately; today `error.tsx` alone puts 29.4 KiB on every page. | None; avoids a silent miscount later. | Add to the #35 script spec. |

<details><summary>Detailed notes</summary>

### NUT-14 PRF-02 (C31): Toaster is not in the shell, gallery toasts still work
- `src/app/layout.tsx` no longer imports `Toaster`. No shell chunk contains `sonner` (string search over all 11 chunks of `/diary/[date]`: 0 hits).
- Sonner's code (module 46696, 10.1 KiB gzip, with the nonce bridge) sits only in the gallery chunk `1v-16btcs8ws1.js`, next to Zod (module 21448, 44.5 KiB gzip). The gallery is exempt from the budget.
- `<Toaster />` is mounted at `src/app/dev/components/page.tsx:196-198`, outside the cards. `GalleryFeedback` (client) calls `toast` from `@/components/ui/sonner`, which imports the same module, so the toast and the host load together on that route. Static evidence only; the e2e toast specs are the proof and are part of the G5 run.
- The stricter pin (NUT-14 AC3-14: Toaster only in the gallery page, never the root layout) is in `tests/acceptance/nut-14/ac3-components.test.ts`.
- Forward note: any story that raises a toast must mount the Toaster on its own route or in the `(app)` layout. The `(app)` layout puts it on every shell page for about 10 KiB; a route group or a lazy mount (nonce bridge is synchronous per module, so a dynamic import is safe) would limit it. Decide this in the S2 Diary story together with PRF-01.

### What was checked and found sound
- **Layout:** CSS-only (`hidden md:block`, `md:hidden`, `nav-rail:` variant), no JS width switch, so no hydration mismatch and no second render when the viewport is read. The remembered state is read from the cookie on the server (`cookies()` in `(app)/layout.tsx`); `readIsDesktop` is called inside the click handler and the media-query subscription (two listeners, removed on cleanup).
- **Client boundaries:** only the files that need `usePathname`, state or events are client modules. Icons are passed from the server as JSX (`icon={<item.icon />}`), and Lucide icons are tree-shaken to the single icon (each icon module is 0.4 to 0.9 KiB gzip).
- **Error page:** copy imported from `error-page.en.json`, not `en.json`, so the app's whole message file is not shipped to every route; the rationale in the `error.tsx` comment holds.
- **Radix Avatar** not used (about 1.6 KiB saved, per the PR). `sheet.tsx` and `use-mobile.ts` not added, so no Dialog/Sheet code.
- **CSS:** one file, 49,641 B raw, 9.8 KiB gzip (NUT-14: 8.5 KiB), single render-blocking request.
- **Server render cost:** `getTranslations` is called nine times in one Diary render (layout, header 2, sidebar 3, bottom bar 2, page); it is cached per request and reads a static JSON file, so the cost is microseconds. No DB, no `fetch`, no loop over data. No NFR-12 impact.
- **`RouteFocus`:** one `querySelector("h1")` per pathname change; no listeners or timers.
- **Redirects:** `todayInZone` builds one `Intl.DateTimeFormat` per redirect; negligible.

### Estimates
All transfer-time numbers use the NFR-01 profile (1.6 Mbps, 150 ms RTT, the same as the NUT-14 review) and are estimates. The Sonner "+10 KiB" is the gzip size of its module measured in the gallery chunk; its real contribution in a new chunk layout may differ by a few KiB.
</details>

## Reviewer-specific tables
**Performance: NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP p75 ≤ 2.0 s on 4G; JS ≤ 200 KB per route) | Medium. Passes today (199.03 KiB, 996 B headroom, unit undefined); near-certain breach at the next Diary story unless the levers land. LCP and CLS unmeasured until C32 | PRF-01, PRF-02, PRF-03, PRF-04, PRF-05, PRF-06 |
| NFR-05 (reduced motion) | None for performance; the collapse transition is covered by the global reduced-motion rule (NUT-14) | none |
| NFR-06 (no horizontal scroll) | None | none |
| NFR-12 (capacity, free tiers) | None: no DB access, no extra function work | none |
| NFR-20 (preview banner) | None: one env read per request in a Server Component | none |
| coding-standards §7 (INP ≤ 200 ms, CLS ≤ 0.1) | Low, unmeasured | PRF-05 |

## Issues for other roles
- **solution-architect:** state the KB unit in §7 (PRF-01); decide the `cn build` spike (PRF-03) and the Toaster placement rule for the Diary (PRF-01); add the notes in PRF-06 to the #35 script spec.
- **reviewer-standards:** the same unit in coding-standards §7.
- **ux-expert (optional):** whether a rail-label pattern without Radix Tooltip is acceptable (PRF-02).
- **product-owner / scrum-master:** put the budget headroom (about 170 KiB after PRF-02, about 180 KiB with the Toaster) and #35 in the DoR of the first S2 Diary story.
- **developer:** PRF-02 in this PR if master wants it fixed now.
- **qa-engineer:** C32 CLS and LCP render-delay assertions still due by this story's gate.

## Previous Findings (re-review only)
Not applicable: first round. Prior-story items touched here: NUT-14 PRF-02 (Toaster in root layout) fixed and verified; NUT-14 PRF-01 (budget measurement) method followed; enforcement (#35) still open.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/performance.md` (uncommitted)
- Jira / GitHub updates: hand-off comment on Jira NUT-15; nothing posted to GitHub (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: JS budget exhaustion on `/diary/[date]` at the next story (PRF-01)
- Verdict: REQUEST CHANGES; Blocker 0, Critical 0, Major 1, Minor 3, Info 2
- Recommended next agent: orchestrator — consolidate with the other three reviews; ask master whether to accept PRF-01 with conditions or have the developer land PRF-02 in this pass

---

# Round 2 (re-review of the fix diff)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 |
| Scope | `a6b14bf..9036e58` (src: `label-tooltip(-impl).tsx`, `lazy-module.ts`, `breakpoints.ts`, `menu-toggle.tsx`, `side-nav-link.tsx`, `ui/sidebar.tsx`, `ui/tooltip.tsx`, `(app)/layout.tsx`, `nav.ts`, `app-sidebar/header/bottom-bar`, `redirect-to-today.ts`) and my round-1 findings only |
| Commit reviewed | `9036e5813154a05574db1ee25c8923649e6cd16c` (PR #46 head) |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS**. Open: Blocker 0, Critical 0, Major 0, Minor 2 (PRF-03 deferred to #47, new PRF-07), Info 3 (PRF-05, PRF-06, PRF-08) |

## Round-1 findings: status
| ID | Round 1 | Round 2 status | Evidence |
|----|---------|----------------|----------|
| PRF-01 | Major | **Resolved for this PR.** Two carry-over conditions remain, neither blocks | Headroom on `/diary/[date]` is now **21,105 B (20.6 KiB)**, not 996 B (figures below). The unit is ruled: architecture v1.0.7 section 7 says KiB, 204,800 B of gzip level 9, compared in bytes. Still open outside this PR: (a) coding-standards section 7 line 59 still reads "initial JS <= 200 KB gzipped" (architecture lists it as an orchestrator hand-off to the owner of `docs/standards/`); (b) `scripts/check-js-budget.ts` (#35) is still unbuilt, so each PR keeps stating the figure by hand. Both belong in the DoR of the first S2 story that adds client code to `/diary/[date]` |
| PRF-02 | Minor | **Resolved and verified** (lazy tooltip, A4) | First-load list no longer contains Radix Tooltip. Phones never fetch it (measured below). No CLS; no INP regression against a no-tooltip baseline. One side effect, see PRF-07 |
| PRF-03 | Minor | **Deferred, accepted** (follow-up [#47](https://github.com/sankumar76/Nutrelia-App/issues/47)). Stays open as a Minor | The developer measured 18.97 KiB (`/`) and 20.49 KiB (`/diary/[date]`) saved with compiled tables, and gave real reasons not to land it in a fix pass: generation must run before `tsc`/ESLint/Vitest while `postinstall` is pinned by NUT-12 acceptance tests; `utils.test.ts` "shadow-elevated" premise needs rewriting; it amends ADR-005 (architect's call). I did not rebuild with `cn build`, so I have not reproduced the saving myself. It is consistent with my round-1 module split (runtime 27.0 KiB gz; the developer reports tables 3.0 KiB plus a small engine). #47 is correctly scoped and carries the due date (before the first S2 story that adds client code to the Diary) |
| PRF-04 | Minor | **Resolved and verified** | Live server HTML of `/diary/2026-12-12` has four Diary links (header logo, sidebar logo, side-menu item, bottom-bar tab), all `href="/diary/2026-12-12"`; none points at `/diary`. `curl -I /diary` still answers 307 (typed URLs keep working). `(app)/layout.tsx` already read `cookies()`, so computing `todayInZone` once per render adds microseconds and no new dynamic opt-out. One round trip saved per Diary click |
| PRF-05 | Info | Open, unchanged (C32 `nfr.yml` is QA's). New data point under PRF-08 | |
| PRF-06 | Info | Open, one addition | See PRF-08 note (lazy chunks are invisible to the section 7 method) |

## Independent verification of the section 7 figures
**Which build.** The main worktree's `.next` (BUILD_ID `8GFdGdazXS7Nd4NReABGU`, written 22:55 on 2026-12-11) is older than the commit timestamps (23:54 to 23:56), so I checked whether it represents `9036e58` before relying on it, and did **not** rebuild:
- `git diff HEAD -- src` is empty, and no file under `src/` (outside the generated Prisma client) has an mtime later than 22:55:07; the build log `r2-build-final.log` starts at 22:55:14. The three commits after the build (`4d80f82`..`9036e58`) are recorded as test and spec changes; `git diff 0de2f2f 9036e58 -- src` is empty.
- The build contains the round-2 code: the compiled CSS has `--bottom-bar-size:calc(var(--s8) + env(safe-area-inset-bottom))` (commit `0de2f2f`); chunk `3579qtnbrp584.js` is the lazy loader for `label-tooltip-impl`; the live server HTML carries the dated Diary hrefs.
- `route-bundle-stats.json` was rewritten at 22:55:19 (round 1's was stale; this one is fresh), and its chunk list equals the `<script>` list the live server sends (11 entries in HTML include the `nomodule` polyfill; `2-ue40fbvxqhl.js` is error/not-found glue that the stats count and a happy-path load does not request).
If the orchestrator wants a byte-level proof, a clean scratch build would be the next step; I judged it not needed because the three checks above tie the artefact to the head, and the figures reproduce the developer's to the byte.

**Method:** architecture section 7 (gzip level 9 of every `.js` in `firstLoadChunkPaths`, `nomodule` excluded), script `.claude/tmp/prf-r2-gz.mjs`.

| Route | Gzip level 9 (bytes) | KiB | Headroom to 204,800 B | Brotli (info) | Round 1 | PR body |
|-------|----------------------|-----|-----------------------|---------------|---------|---------|
| `/diary/[date]` | **183,695** | **179.39** | 21,105 B (20.6 KiB) | 144.2 KiB | 199.03 | 179.39 |
| `/diary` | 183,695 | 179.39 | same chunk set | 144.2 KiB | 199.03 | 179.39 |
| `/` | **174,429** | **170.34** | 30,371 B | 136.3 KiB | 170.28 | 170.34 |
| `/_not-found` | 174,429 | 170.34 | 30,371 B | 136.3 KiB | 170.28 | 170.34 |
| `/dev/components` (exempt) | 263,009 | 256.84 | exempt | 211.5 KiB | 254.16 | 256.84 |

All five match the developer's report exactly. Why `/diary/[date]` fell 19.64 KiB and not 28.8: the Radix primitives module is still imported by `Button` (Slot), so only Tooltip, Popper and floating-ui left. `/` does not move (it never carried the shell).

**Live transfer cross-check** (Chromium against `next start` of this `.next`, port 3189, my own process, stopped afterwards): 10 chunk requests at first load, 181,129 B encoded (176.9 KiB; server compression, 2-ue40 not requested), consistent with and below the level-9 figure.

## Lazy tooltip: where it loads, what it costs
Mechanism (read from the diff and the build): `LabelTooltip` renders its child as is; after hydration a `useEffect` checks `matchMedia("(min-width: 768px)")` and, on a match (now or on a later `change`), calls `createLazyModule(...).request()`. The loader stub `3579qtnbrp584.js` (248 B, in first load) pulls `1i5b29bdg2d0h.js` (the 491 B `LabelTooltipImpl`) and `3dhurzcqmzx6x.js`, which holds the Radix primitives, Popper and floating-ui and is the same chunk the exempt gallery route loads at first load. A failed fetch is not cached, so the next `request()` retries.

Measured with a Playwright Chromium script against the production server, 4x CPU throttle, fresh context per width (`.claude/tmp/prf-r2-measure.mjs`, `prf-r2-swap.mjs`, `prf-r2-inp.mjs`):

| Width (px) | Tooltip chunks fetched | When | Encoded bytes | CLS |
|-----------|------------------------|------|---------------|-----|
| 360 | none | n/a | 0 | 0 |
| 767 | none | n/a | 0 | 0 |
| 768 | `1i5b29bdg2d0h`, `3dhurzcqmzx6x` | 0.48 to 0.55 s after `load` | 23,483 B (22.9 KiB) | 0 |
| 1023 | same | 0.83 s after `load` | 23,483 B | 0 |
| 1024 | same | 0.79 to 0.84 s after `load` | 23,483 B | 0 |
| 1440 | same | 1.22 s after `load` | 23,483 B | 0 |

- **Phones never fetch it:** zero tooltip chunk requests at 360 and 767 px with a 3 s settle; the e2e "a phone never downloads the tooltip code" (layout spec line 261) is the same claim in CI. A phone later widened past 768 px fetches it then (the `change` listener), which is the intended behaviour.
- **Total JS at 768 px and up** is about 179.4 + 22.9 = 202.3 KiB over the page's life, but 22.9 KiB of it arrives after hydration, off the first-load path. As I wrote in round 1, this moves cost for tablet and desktop; it does not delete it.
- **CLS (768 to 1023 px, and 1024 and 1440):** 0 in every run. I also captured every wrapped element's bounding box before and after the swap with the tooltip chunk held back for a few seconds: all rectangles are identical (`Tooltip`, `TooltipProvider` and `TooltipTrigger asChild` add no DOM). No layout shift is possible from the swap.
- **INP (click on the menu button, 4x CPU, event-timing durations, 5 fresh runs per cell, no hover):**

| Width | Chunk blocked (no tooltip code), ms | Chunk loaded, ms |
|-------|-------------------------------------|------------------|
| 768 | first click 40 to 184, second 32 to 104 | first 56 to 120, second 48 to 96 |
| 1024 | first 96 to 144, second 16 | first 16 to 160, second 16 to 24 |

  Every value is below 200 ms and the ranges overlap, so lazy-loaded tooltip code does not worsen click latency. Not a regression, but see PRF-08 for the one case that is slow at 4x.
- **Server cost of PRF-04:** one `todayInZone` per render (the layout already reads `cookies()`); no DB, no fetch.

## New and carried findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-07 | Minor | `src/components/common/label-tooltip.tsx` (the `if (loaded === null) return children;` branch against `return <loaded.LabelTooltipImpl ...>`) | NFR-01 (INP); WCAG 2.4.3 / 3.2.x focus continuity (cross-reference reviewer-quality and QA); NUT-15 AC-7 | The lazy swap changes the element type at the child's position, so React unmounts the plain `Button` / link and mounts a new one inside `TooltipProvider > Tooltip > TooltipTrigger`. Measured at 768, 1023 and 1024 px: with the menu button focused before the chunk arrived, after the swap `document.activeElement` is `BODY`, the button node is disconnected (`isConnected` false), and one of the two rail/logo anchors I tracked was replaced too. Layout is unchanged (CLS 0). | A keyboard or screen-reader user who tabs to the menu button or a rail link within the first 0.5 to 1.2 s after hydration (measured at 4x CPU; longer on a slow network, since the fetch starts only after hydration) silently loses focus; the browser's focus-navigation start point usually lets the next Tab continue nearby, so it is a glitch, not a trap. No e2e covers focus during the swap. Not an NFR breach | Make the swap focus-safe: before rendering the Impl, remember whether the active element is inside the wrapped child (an `onFocus`/`onBlur` ref on the child or an id) and re-focus the new node in a layout effect; or defer the swap while a LabelTooltip child has focus and apply it on `blur`. Add one e2e: focus the menu button, hold the lazy chunk with `page.route`, release it, expect the same element still focused. Owner: developer |
| PRF-08 | Info | `src/components/ui/sidebar.tsx` (`transition-[width] duration-200`), `label-tooltip-impl.tsx` | NFR-01 (INP <= 200 ms); coding-standards section 7; continues PRF-05 | Click on the menu button while its tooltip is open (hover, then click). At 4x CPU, five runs at 1024 px: first-click event duration **192 to 320 ms** with the tooltip loaded and open, against **80 to 104 ms** with no tooltip code, because closing the popper and starting the width transition happen in the same frame. At 1x CPU the same path measured **24 to 32 ms**. The slow case also existed in round 1 (the tooltip was always loaded then); the lazy loading did not cause it, and the control exists only from 768 px, where 4x CPU is the pessimistic end | None at the NFR-01 profile (a phone has no menu button). A mid-range tablet could reach the 4x numbers | Read the INP of the collapse click in the C32 Lighthouse/trace run on a tablet profile once the Diary has content (S2). If it fails, close the tooltip on `pointerdown` (`onPointerDownCapture` on the trigger) or animate with `transform` |
| PRF-06 (addendum) | Info | `scripts/check-js-budget.ts` (#35) | architecture section 7 | The section 7 method counts only `firstLoadChunkPaths`, so a module that moves behind `createLazyModule` leaves the table and the script can never see it grow. After this PR the 22.9 KiB tooltip set (and anything later added the same way) is only visible by reading `3579qtnbrp584.js` | Future lazy chunks could grow unnoticed | When #35 is built, print a second column "lazy chunks (dynamic imports)" per route from the build manifest, with an informational ceiling |

## Reviewer-specific tables
**Performance: NFR impact (round 2)**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP p75 <= 2.0 s on 4G; JS <= 200 KiB per route) | **Low.** `/diary/[date]` 179.39 KiB, 21,105 B of headroom; the 10 KiB Toaster fits (about 189 KiB) but leaves about 11 KiB for all S2 Diary client code, so #47 (about 20.5 KiB) stays due before the first S2 story that adds client code. LCP and CLS still unmeasured by a tool until C32; CLS measured 0 in my runs | PRF-01 (closed), PRF-02 (closed), PRF-03 (deferred, #47), PRF-04 (closed), PRF-05, PRF-06, PRF-07, PRF-08 |
| NFR-05 | None | none |
| NFR-06 | None | none |
| NFR-12 (free tiers) | None; PRF-04 adds one string format per render | none |
| NFR-20 | None | none |
| coding-standards section 7 (INP <= 200 ms, CLS <= 0.1) | CLS: pass in my runs (0 at six widths). INP: pass for plain clicks; the hover-then-click case is over 200 ms only at a 4x CPU throttle | PRF-05, PRF-08 |

## Checks run (round 2)
| Check | Command / source | Result |
|-------|------------------|--------|
| Build identity | mtimes, `git diff HEAD -- src`, CSS marker, loader chunk, live HTML hrefs | The existing `.next` is the head's (see above); no rebuild, so no build lock was taken |
| Section 7 figures | `.claude/tmp/prf-r2-gz.mjs` on `.next/diagnostics/route-bundle-stats.json` | Table above; equals the PR body to the byte |
| Lazy chunk graph | read `3579qtnbrp584.js`, `1i5b29bdg2d0h.js`; gzip of `3dhurzcqmzx6x.js` (22.41 KiB) and `1i5b29bdg2d0h.js` (0.33 KiB) | Loaded only on demand |
| Live behaviour | `next start --port 3189` from the main worktree's `.next` (read-only; own process, env `APP_ENV=ci`, local test DB URL; stopped and port freed after) and Playwright Chromium scripts | Network, CLS, focus and INP tables above |
| Source | `git diff a6b14bf..9036e58 -- src`; the e2e at `e2e/nut-15-app-shell-layout.spec.ts:261` | Read only; no code or test changed by me |
| Not done | Full-route Lighthouse (C32), scratch-worktree build, `cn build` reproduction (PRF-03) | Reported as gaps |

## Issues for other roles
- **orchestrator / owner of `docs/standards/`:** change coding-standards section 7 (line 59) from "200 KB" to "200 KiB (204,800 bytes)"; architecture section 7 already says so (PRF-01 residual).
- **solution-architect:** decide #47 (generation point for compiled `cn` tables, ADR-005 amendment) and the Toaster placement for the Diary before the first S2 story that adds client code to `/diary/[date]`; add the "lazy chunks" column to the #35 spec (PRF-06 addendum).
- **scrum-master / product-owner:** the S2 Diary story's Dev Context records the starting figure (179.39 KiB, 21,105 B headroom) and puts #35 in its DoR.
- **reviewer-quality / qa-engineer:** PRF-07 is a focus-continuity behaviour (cross-check against AC-7 and WCAG 2.4.3). Also, outside my lane: the Diary links now carry the date from the `(app)` layout, which Next.js keeps mounted across client-side navigations, so a tab left open past midnight would keep linking to the previous day until a full reload. Worth a decision on whether that matters for the Diary, and a test either way.
- **developer:** PRF-07 (small fix plus one e2e); not needed to merge if master accepts it as a Minor, but cheap now.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/performance.md` (Round 2 appended, uncommitted); scratch scripts and a server log in `.claude/tmp/` (`prf-r2-*.mjs`, `prf-r2-server.log`)
- Jira / GitHub updates: hand-off comment on Jira NUT-15; nothing posted to GitHub (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none new at Major or above; budget risk on `/diary/[date]` reduced from near-certain breach to about 11 KiB left after the Toaster until #47 lands
- Verdict: **APPROVE WITH COMMENTS**; open: Blocker 0, Critical 0, Major 0, Minor 2 (PRF-03 deferred to #47, PRF-07 new), Info 3 (PRF-05, PRF-06, PRF-08)
- Measured first-load gzip level 9: `/diary/[date]` 183,695 B = 179.39 KiB; `/` 174,429 B = 170.34 KiB
- Recommended next agent: orchestrator, to consolidate round 2 with the other reviewers; developer for PRF-07 if master wants it in this PR

---

# Round 3 addendum (proxy delta)

Scope: `git diff 5a160ec..812c186 -- src/` (matcher no longer excludes prefetch requests; new route-agnostic `hasMalformedPercentEncoding`). Read-only: no build, no e2e, no server started, nothing checked out. The only thing I ran was a Node 24.19 microbenchmark of the guard in the scratchpad (not in the repo).

## Findings
| ID | Severity | File:line | Rule / NFR | Issue | Impact (estimate unless marked measured) | Suggested fix |
|----|----------|-----------|------------|-------|------------------------------------------|---------------|
| PRF-09 | Info | `src/proxy.ts:49` (matcher), `src/proxy.ts:18-25` | NFR-01 (server response <= 600 ms), NFR-12 (Vercel Active CPU trigger of 3 h / 30 days) | Prefetch requests (`Next-Router-Prefetch`, `Purpose: prefetch`) now run `proxy()`: one `createNonce()` (btoa of a UUID), one CSP string build, one `Headers` copy. Client-side navigation RSC requests and document loads already ran the proxy before this delta, so only the prefetch share is new. | **Own code per run is about 10 us** (measured: `createNonce` 3.7 us; the CSP build and header copy are the same order, unmeasured). The proxy adds no DB call, fetch or await (architecture section 7 rule, line 284). Enabled `Link` targets today are only the Diary (`src/config/nav.ts:11, 38`; Foods and More are `enabled: false`), so one nav item plus the logo and header links to the same URL; the router prefetches a URL once per session cache window. Per user session that is roughly 1 to 3 extra proxy runs. For the NFR-12 tier (30 to 50 DAU, assume 20 navigations, 3 prefetches each: about 3,000 runs a day) even at a pessimistic 5 ms billed per Vercel invocation that is about 15 s a day, about 8 minutes a month, against a 3 h trigger. The platform's per-invocation overhead on Vercel is **not measured here** (no preview access in this task). **TTFB/LCP: no effect.** The Lighthouse figure (server response 563 ms, Diary LCP 1888 ms) comes from a plain document request with no prefetch header; that request already ran the proxy before and after this change, so the 37 ms margin is neither used nor widened by this delta | None to merge. Keep the removal: the security reason (a client controls those headers) outweighs about 10 us. At the sprint review, read Vercel function invocations and Active CPU next to the Neon CU-h figure the PRD already asks for (NFR-12 measurement); re-open only if invocations per DAU look out of line |
| PRF-10 | Info | `src/lib/request-path.ts:10-18`, called at `src/proxy.ts:31` | NFR-01 | `decodeURIComponent(pathname)` over the whole path on every proxied request. O(L) in path length L, no allocation beyond the decoded string, no regex, no backtracking. | Measured, Node 24.19, warm: 17-char path **2.8 us**; 2,007-char path **24 us**; hostile 10-char `/diary/%zz` **33 us** (the cost of constructing the thrown `URIError`); hostile 2,008-char path with the bad escape at the end **68 us**. Real Diary paths are under 30 chars, so 3 us, below 0.1 % of the 600 ms budget. Hostile paths are bounded by the platform's URL length limit (assumed in the 8 to 16 KB range, so well under 0.5 ms worst case) and cost less than before: previously they reached the router, threw there and returned 500 (DEF-009); now they get a cached 404 rewrite with no error logging or Sentry event. A flood of `%zz` requests costs about 33 us of proxy CPU each, which is a rate-limit concern, not a complexity one (cross-reference reviewer-security) | None. Do not add a pre-check or cache; it would cost more than the call. The `catch` rethrows non-`URIError`, which cannot occur for a string input |

## NFR impact (round 3 delta only)
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (server response <= 600 ms; Diary LCP <= 2.0 s) | Unchanged by this delta. The 37 ms server-response margin (563 ms) stays thin, but it is a property of the document request and the redirect on `/` (DEF-013, master to rule), not of prefetch handling or the guard | PRF-09, PRF-10 |
| NFR-12 (free tiers, Vercel Active CPU) | Negligible: a few thousand extra ~10 us proxy runs a day at the expected DAU; platform overhead per invocation unmeasured | PRF-09 |
| coding-standards section 7 (INP, CLS) | No client code changed | none |

## Checks run (round 3)
| Check | Source | Result |
|-------|--------|--------|
| Diff reviewed | `git diff 5a160ec..812c186 -- src/`; `src/proxy.ts`, `src/lib/request-path.ts`, `src/lib/security-headers.ts` read in full | No await, DB access, fetch or logging in the proxy path; the `dates.ts` removal (`hasMalformedDiaryDate`) is replaced one-for-one |
| Guard cost | Node 24.19 loop of 2e4 to 2e5 calls after a 5,000-call warm-up (scratchpad script, not in the repo) | Figures in PRF-10 |
| Prefetch surface | `src/config/nav.ts` and the app-shell `Link` usages | Only the Diary target is enabled |
| Not done | Vercel preview invocation or Active CPU figures; Lighthouse re-run (not needed: the measured request type is unchanged) | Reported as gaps |

## Round 3 verdict
**APPROVE** (no change to my round 2 verdict of APPROVE WITH COMMENTS for the story as a whole; this delta adds no open finding above Info).
Open after round 3: Blocker 0, Critical 0, Major 0, Minor 2 (PRF-03 deferred to #47, PRF-07), Info 5 (PRF-05, PRF-06, PRF-08, PRF-09, PRF-10); PRF-09 and PRF-10 need no action.

## Hand-off (round 3)
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-15/performance.md` (Round 3 addendum appended, uncommitted)
- Jira / GitHub updates: one line on Jira NUT-15; nothing posted to GitHub (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate round 3 and continue to the story gate
