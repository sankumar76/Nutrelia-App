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
