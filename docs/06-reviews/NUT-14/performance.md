# Review Report — NUT-14 (STORY-01.04) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...feat/NUT-14-design-tokens-components` (PR #32) |
| Commit reviewed | `2d8960de272fa4d4dcfd976e054686b616445d5f` |
| Date | 2026-12-05 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The story stays inside the 200 KB per-route JS budget (coding-standards §7, architecture §7 NFR-01) and adds no server cost: no new queries, no I/O, no extra server work beyond rendering static markup. The developer's two main performance decisions hold up against the production build in `.next/` (built from 2d8960d): the `TooltipProvider` scope keeps about 30 KB gzipped off every route, and the gallery chunks (Radix, Zod, react-hook-form, about 86 KB gzipped) are not in `/` or the 404. No finding blocks the story. The comments are about headroom (the budget is not enforced anywhere yet), the fixed cost of Sonner on every route, and the unmeasured effect of `preload: false` on font swap. All are measurable at the first `nfr.yml` run.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 3 |

## Checks Run
Read-only inspection only. No build, test, e2e or server run (per brief). All sizes come from the existing `.next/` production build at 2d8960d; sizes are measured with Node `zlib` on the emitted chunks (gzip level 6, brotli 11 for comparison).

| Check | Command / source | Result |
|-------|------------------|--------|
| First-load JS for `/` (and `/_not-found`, same chunk set) | `.next/diagnostics/route-bundle-stats.json` chunk list, gzip of each chunk | **150.3 KB gzip** (main 4 chunks 133.8 KB + 2 route chunks 16.5 KB). With the `nomodule` polyfill chunk (39.6 KB) it is **190.0 KB**. Brotli: 128.0 KB / 163.2 KB |
| First-load JS for `/dev/components` | same, plus chunk `06c9mijmj79k7.js` (86.3 KB) | **236.6 KB gzip** (276.3 KB with polyfill). Developer reports 185.5 KB and 270 KB; I could not reproduce those exact figures (see PRF-01) |
| Gallery code leaking into `/` | `page_client-reference-manifest.js` for `/` and the gallery | Not present in `/`; Radix Tooltip, Zod and react-hook-form sit only in the gallery chunk |
| Layout client modules on every route | same manifest | `theme-provider.tsx` and `ui/sonner.tsx` are the only NUT-14 client modules; chunks `06idm5ch7oigk.js` (12.9 KB gzip, Sonner runtime, its injected CSS and icons) and `0v6azi0b0kcsw.js` (3.7 KB gzip) |
| CSS | `.next/static/chunks/19xf6apmcws2q.css` | 40.3 KB raw, **8.5 KB gzip**, one render-blocking file. 5.4 KB raw of it is the 21 `@font-face` rules. Keyframes limited to `enter`, `exit`, `pulse`, `spin` |
| Font files | `.next/static/media/*.woff2`, `@font-face` rules | One variable file per unicode-range subset, shared by weights 400/600/700. Latin file 38.4 KB; latin-ext 61.8 KB; Cyrillic 13.7 KB, Cyrillic-ext 18.4 KB, Greek 13.6 KB, Greek-ext 8.2 KB, Vietnamese 7.8 KB (the non-Latin files are never fetched for Latin text). Fallback face `Inter Fallback` with `size-adjust: 107.12%` and ascent/descent overrides is emitted |
| Polyfill chunk | `build-manifest.json` `polyfillFiles` | Listed as a polyfill, which Next.js serves with `nomodule` (from knowledge of the framework, not verified in a response); the browsers in NFR-07 do not download it |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `.github/workflows/ci.yml` (no check); `docs/04-architecture/architecture.md` §7 NFR-01 row | NFR-01; coding-standards §7 (initial JS ≤ 200 KB gzip per route) | The 200 KB budget is checked only by a one-off manual figure in the PR. Nothing in CI fails when a route crosses it, and the method is undefined: the developer's 185.5 KB does not match my 150.3 KB (without the `nomodule` polyfill chunk) or 190.0 KB (with it). The stories that follow add client code to every route (01.05 shell, 02.01 forms with react-hook-form and Zod, `next-intl` client messages, TanStack Query for search). | Headroom is 10 KB if the polyfill counts, 50 KB if not. A silent overrun is likely within Sprint 1 to 2, and at the NFR-01 profile (1.6 Mbps) each 10 KB gzipped costs about 50 ms of transfer on a route. Estimate. | Define the measure once (suggest: gzip of every chunk in the route's first-load list from `route-bundle-stats.json`, polyfill excluded because it is `nomodule`) and add a small script to `ci.yml` or `nfr.yml` that fails above 200 KB per route. Record the definition in architecture §7 (solution-architect, with #33). |
| PRF-02 | Minor | `src/app/layout.tsx:9,43`; `src/components/ui/sonner.tsx:7-9` | NFR-01; coding-standards §7 | `<Toaster />` is in the root layout, so Sonner (12.9 KB gzip chunk) plus the ThemeProvider and Toaster glue (3.7 KB) ship to and hydrate on every route, including the 404 and legal pages that never show a toast. That is 16.5 KB of the 200 KB budget (about 8%) and about 11% of the `/` first-load JS. | On a mid-range phone the extra 45 KB or so of raw JS adds an estimated 10 to 20 ms of parse and run time and about 80 ms of transfer at 1.6 Mbps. It is parallel to LCP (the page is server-rendered), so no LCP breach; it uses budget that later stories need. | Not required for this story. When 01.05 builds the shell, either mount `<Toaster>` only in the route groups that raise toasts, or load it on first use (dynamic import; the nonce bridge is synchronous per module, so it keeps working). Re-measure after. |
| PRF-03 | Minor | `src/app/layout.tsx:12-20` | NFR-01 (LCP p75 ≤ 2.0 s, CLS ≤ 0.1); architecture §7 ("self-hosted Inter") | `preload: false` is a sound security trade-off (the NUT-11 AC8-11 test forbids the nonce in any response header), but its cost was not measured. The font request now starts only after the stylesheet arrives and text is laid out, instead of in parallel with it. | Estimate at the NFR-01 profile (150 ms RTT, 1.6 Mbps): the 38.4 KB Latin file starts one RTT (150 ms) after CSS arrives and takes about 190 ms to download, so text shows in the fallback face for up to about 0.35 s longer than with a preload (flash of fallback text, FOUT). With `display: swap` the text paints in the fallback at once, so LCP is not delayed. CLS is bounded by `Inter Fallback` (`size-adjust: 107.12%`), but weights 600 and 700 both fall back to one Arial face, so the swap can still shift lines slightly. Unmeasured. | Keep as is. Add two assertions to the NFR-01 Lighthouse run in `nfr.yml`: CLS ≤ 0.1 on `/` and the Diary, and the LCP element's render delay. If either fails, revisit (options to evaluate then: a manually written `<link rel="preload" as="font">` without a nonce, or accepting the Link-header nonce is not possible under AC8-11). Record the trade-off in architecture §7 (#33). |
| PRF-04 | Info | `src/app/layout.tsx:16-21` (`subsets: ["latin"]`); `.next/static/media/7c86a42db747e570-s.2dzkh57136yxp.woff2` | NFR-01, NFR-10 (Tamil/Hindi later) | Next emits `@font-face` rules for all seven Google subsets (the `subsets` option only controls preloading), so the browser picks files by `unicode-range`. A typical Latin page downloads one 38.4 KB file serving all three weights (good). Any character in the latin-ext range pulls a second 61.8 KB file and causes a second swap. Examples: "ā" or "ṇ" in an Indian food name (U+100-2BA), the rupee sign (U+20B9). The Latin file already covers "·", "–", "−", "½". | One extra 61.8 KB request is about 310 ms at 1.6 Mbps plus a second reflow, on the pages that show such text. Likely rare; unknown until the INDB/IFCT names are loaded. | When the INDB/IFCT seed data lands (S3/S5), scan the food names and UI strings for code points outside the Latin range. If they occur, subset or self-host a latin-ext cut. No action now. |
| PRF-05 | Info | `src/app/globals.css:298-302` (`@utility glass`); `src/components/ui/card.tsx:14` | NFR-01 (INP), coding-standards §7 (INP ≤ 200 ms) | Every `Card` applies `backdrop-filter: blur(12px)`. UX §7 mandates the one glass style, so this is not a defect. Each blurred element becomes its own compositing layer and a blur pass per frame while it scrolls. On a flat `--bg` the blur has no visible effect. | Negligible for the gallery's 8 cards on a laptop. On a mid-range phone, a Diary with many stacked cards could drop frames while scrolling. Not measured; no device test was possible. | Measure scroll smoothness when the Diary lands (NUT-15 and later). If it janks, keep the blur only on overlays (sheets, sticky bars) where it shows, and give cards the 80% surface colour without blur. |
| PRF-06 | Info | `src/lib/zod-config.ts:7`; `src/components/dev/gallery-form.tsx:3` | NFR-03, NFR-11 (server Zod on 100% of inputs) | `z.config({ jitless: true })` is a global setting of whichever Zod instance imports it. It is correctly limited to client modules today. If a schema module that a Server Action also imports ever imports it (the comment says to import it "in every client module that builds a Zod schema"), server-side validation drops the fast path as well. The file's own comment says the parser is "a little slower"; I did not measure the size of the gap. | None now. Risk is a silent server-side slowdown on the NFR-11 parse-and-match path later. | Add one line to the file's comment: never import it from shared or server schema modules. Consider an ESLint `no-restricted-imports` rule when the first shared schema appears. |

<details><summary>Detailed notes</summary>

### What was checked and found sound
- **TooltipProvider scope** (`src/components/dev/gallery-feedback.tsx:27-35`): confirmed. `/` has no Radix chunk; the gallery chunk (86.3 KB gzip) holds Radix, Zod and react-hook-form. Any future story that adds tooltips must add the provider locally, as the developer notes in the PR (decision 7).
- **Gallery in the production build**: the route is built but its client chunk is requested only when `/dev/components` renders (`local`, `ci`, `preview`). No cost for production users.
- **Nonce bridge** (`src/components/common/style-nonce/bridge.ts`): runs once per page load, one `querySelector`, patches and restores `document.createElement` within the synchronous evaluation of the `sonner` module. Negligible; no listeners, timers or retained closures after `endStyleNonce()`.
- **ThemeProvider**: client wrapper around server-rendered `children`, so pages stay server components. `useTheme` is read only in `Toaster`, so a theme change re-renders that component, not the tree. next-themes' inline script is a few hundred bytes and carries the nonce.
- **CSS**: single 8.5 KB gzip file; `tw-animate-css` and `shadcn/tailwind.css` add only four keyframes. Transitions default to 200 ms ease-out and are switched off under `prefers-reduced-motion` (`globals.css:354-360`).
- **Rendering mode**: the layout's `await connection()` keeps every page dynamic. That was accepted in NUT-11 (PRF-04 there, architecture §7), and NUT-14 does not change it.
- **Server cost**: `getTranslations` on the gallery reads `en.json`; 76 added lines; nothing at NFR-12 scale. No `NextIntlClientProvider`, so no message payload goes to the client (the layout comment points to NUT-11 PRF-07).
- **Skeleton and spinner**: `animate-pulse` and `animate-spin` only; both honour reduced motion through the global rule.

### How the 150.3 / 190.0 KB figures were derived
`route-bundle-stats.json` for `/` lists six chunks: `0v6azi0b0kcsw` (3.7), `06idm5ch7oigk` (12.9), `0yqdxqiidp7wp` (7.0), `3f59deov-4q1z` (72.3), `3y7kaqev8cabl` (49.9), `turbopack-27u243h3tbor7` (4.6), each in KB gzip level 6. Adding `0cz1d0mv5g_q7` (39.6, `polyfillFiles`) gives 190.0. The developer's 185.5 KB is probably a different compression level or counting rule; ask them to state the method (PRF-01).
</details>

## Reviewer-specific tables
**Performance: NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP p75 ≤ 2.0 s on 4G; JS ≤ 200 KB per route) | Low now: `/` at 150.3 KB gzip (190.0 KB with the `nomodule` polyfill), LCP not on the font or JS path. Medium for later stories if the budget stays unenforced | PRF-01, PRF-02, PRF-03, PRF-04, PRF-05 |
| NFR-04 (self-hosted font, no third-party requests) | None: Inter is served from `/_next/static/media`, no Google request at runtime | none |
| NFR-05 (reduced motion) | None for performance: animations and transitions off under `prefers-reduced-motion` | none |
| NFR-06 (responsive) | None | none |
| NFR-12 (capacity, Neon and Vercel free tiers) | None: no new DB access, no extra function time | none |
| coding-standards §7 (INP ≤ 200 ms, CLS ≤ 0.1) | Low; unmeasured on a real device | PRF-03, PRF-05 |

## Issues for other roles
- **solution-architect** (with #33): record in architecture §7 the font loading mode (`preload: false`, reason and expected cost), the JS-budget measurement definition, and the Sonner and `TooltipProvider` placement rules.
- **qa-engineer / `nfr.yml`**: add CLS and LCP render-delay assertions on `/` for the NFR-01 run, and the per-route JS budget check (PRF-01, PRF-03).
- **developer**: state how the 185.5 KB and 270 KB figures were measured (PRF-01).

## Previous Findings (re-review only)
Not applicable: first review round.
