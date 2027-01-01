# Review Report — NUT-153 (STORY-01.08b) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-153-error-surfaces` (PR #185; `master` merged in at `66d211c`) |
| Commit reviewed | `1ee1baaa410b7f185ceb44e4f17bb9c905d6ebdd` |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All five ACs are implemented as the architect ruled in v1.0.46: closed `/dev/*` pages are rewritten in the proxy, a bad Diary day gets a 404 on `next()`, and `request.failed` is logged in a `finally`. They are covered by tests that are as strong as before or stronger. I found no Blocker, Critical or Major issue.

Five Minor findings:
- one edge-case correctness gap (QLT-01: a percent-encoded valid date gets a 404 status);
- one loss of fidelity in the WebKit sign-in helper (QLT-02);
- one drift risk from the native button in `global-error.tsx` (QLT-03);
- one loosened assertion among the rewritten tripwire tests (QLT-04);
- the `/register` budget headroom (QLT-05).

Good practice worth keeping:
- DEF-016 is now checked in three request forms plus the server HTML, and the old `toBe(unknown.status())` check became two explicit 404s.
- `mutate()` in `c82-guard` fails when a mutant would not apply, so no mutant can pass vacuously.
- Diary and outbox tests now assert `__next_error__` is absent.
- The `finally` in `onRequestError` has a dedicated test.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 6 |

## Checks Run
Read-only review: no npm, test or build runs (brief). Evidence comes from CI at the reviewed head.

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff read | `git diff origin/master...origin/feat/NUT-153-error-surfaces` (53 files), plus full reads of the changed source and its callers | Done |
| CI at head | GitHub Actions run 53116021114 on `1ee1baa`: `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` | 4/4 success |
| Unit and integration tests | CI `quality` job, `npm test` | 250 files; 6772 passed, 1 skipped, 1 todo. The skip is `nut-11/ac1-ci-quality-loop` (`skipIf(!baseBranchReachable)`), a CI condition that has nothing to do with this story |
| Prettier, lint, type-check | CI `quality` job | Pass at head. This closes the PR's "some ran on earlier commits" gap |
| Build, AC-10 warning | CI `quality` job log, `npm run build` | Pass. The log has no "Edge Runtime" or `process.exit` warning (0 matches) |
| e2e, Chromium | CI `npm run test:e2e` (includes G-03 and `nut-17` guest redirect) | Pass at head |
| e2e, WebKit and Firefox (AC-11) | Developer's local run only (220 passed, 0 failed) | **Not in CI**; QA to re-run |
| Whitespace and line endings of the 12 script-edited files | `git diff --check`; CR/BOM scan of the branch blobs | Clean (LF, no BOM) |
| Next.js param handling (QLT-01) | Read `node_modules/next` 16.5.0: `shared/lib/router/utils/route-matcher.js` (decode) and `get-dynamic-param.js:58` (`encodeURIComponent`) | See QLT-01 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `src/server/security/closed-pages.ts:30-35`; `src/server/security/closed-pages.test.ts:46` | AC-9 (BR: a real day is never a not-found) | `isBadDiaryDay` tests the raw, still-encoded segment. The page's `params.date` is different: Next.js 16.5 decodes the match (`route-matcher.js`) and then re-encodes it with `encodeURIComponent` (`get-dynamic-param.js:58`). Digits and `-` are unreserved, so `/diary/2026%2D11%2D18` counts as bad in the proxy (404) while the page sees `2026-11-18` and renders the real Diary. The unit test pins this mismatch as intended, and the doc comment at :30 ("like the page's own route parameter") is wrong for unreserved characters. | A signed-in person gets their real Diary day with HTTP 404 (soft-error pages, monitoring noise, a wrong status in the network panel). This happens only for a hand-typed encoded URL, and nothing leaks. | Normalise as Next.js does before validating: `isValidDateParam(encodeURIComponent(decodeURIComponent(day)))`. Decoding is safe because the proxy checks for a malformed path first; keep the precondition in the doc comment. Flip the test row to `false` and add `"/diary/2026%2D13%2D45"` as `true`. **Test that catches it:** an e2e row in `nut-15-qa-routes` saying `/diary/2026%2D11%2D18` answers 200. |
| QLT-02 | Minor | `e2e/support/auth.ts:105` | AC-11 ("no check is deleted or weakened") | `route.fetch` follows redirects by default (`maxRedirects` 20), and `route.fulfill` serves the final response at the *original* URL. If the injected session stopped working, WebKit would get `/login` content at `/diary/...` and never see the redirect. The banner is on every page, so checks that look only at the banner (`nut-15-qa-banner-cookie` AC8-01 for the `/diary` paths; `nut-15-app-shell-preview` "the banner is on every page") would still pass. Checks that need the shell (menu, user card) would fail, so the suite as a whole still catches it. | WebKit checks prove less than the same checks on Chromium and Firefox. A broken sign-in would fail only some WebKit checks, with a misleading signal. | `await route.fetch({ headers: { ...headers, cookie }, maxRedirects: 0 })`. The browser then follows any 3xx itself, the follow-up request is routed again and gets the cookie, and `page.url()` behaves as on other engines. **Test that catches it:** point the helper at a bad session value on WebKit; the banner-on-Diary check must fail. |
| QLT-03 | Minor | `src/app/global-error.tsx:49-55` | AC-8; standards §10 Frontend ("repeated patterns are reusable components, not repeated class strings"); user rule "reusable components / shadcn" | **Trade-off (focus 4): the native `<button>` is justified.** AC-8 itself asks for a native `button type="button"`. The file sits in the root client bundle of every route, and importing `Button` (cva, `cn`/tailwind-merge, the radix `Slot`) took the chunk from 1,617 B to 3,644 B, which put `/login`, `/register` and `/verify-email` over the 204,800 B budget. The deviation is documented in the file and the PR. **Remaining problem:** the copied class string has already drifted from `buttonVariants` default. It lacks `border border-transparent`, `shrink-0`, `gap-2`, `whitespace-nowrap`, `select-none` and the `[&_svg]` and `disabled:` rules, and no test links the two. | Today the only visible difference is 2 px of width (no transparent border). Any later restyle of `Button` will silently miss the error page. | Move the base and default-variant class strings to a dependency-free module (for example `src/components/ui/button-classes.ts`, plain string constants). `buttonVariants` (cva accepts strings) and `global-error.tsx` (template literal) both import them. This costs a few bytes, not cva or tailwind-merge. At minimum, add a unit test that every class on the global-error button appears in `buttonVariants({ variant: "default" })`. reviewer-standards owns the rule question. |
| QLT-04 | Minor | `tests/acceptance/nut-19/c73-boot.test.ts:181-188` | Focus 2 (no assertion loosened) | The static import / require / re-export cases dropped `expectNotBoot(fixture)` and added nothing in its place. The test now passes on *any* T4 problem in `src/instrumentation-node.ts`, whatever the reason. Dropping the old message check is correct, because the file is now the boot module, but the reason should have been replaced with `REASON.static`. | A regression that reports these cases for the wrong reason (for example `placement`) would not fail here. `c82-boot-modules.test.ts:29-32` asserts `REASON.static` for the same three shapes, so overall coverage holds, but this file's assertion is weaker than on `master`. | `expect(problemsOf(fixture)).toContainEqual(expect.stringMatching(new RegExp(\`src/instrumentation-node\\.ts:\\d+: ${REASON.static}: \`)))`. |
| QLT-05 | Minor | build output, `/register` first load (PR Dev Record) | NFR, §7 budget (204,800 B gzip); focus 5 | `/register` is 204,701 B against 204,800 B, so 99 B (0.05 %) of headroom, up from about 203,100 B before this story. CI G-03 passes at head, so the budget is met today. | The next client-side change on `/register`, `/login` or `/verify-email` (NUT-119 consent is the obvious one) will fail G-03. NUT-119's #47 change, not yet merged, reduces the figure, but only on its own branch, so the merge order decides whether `master` stays green. CI will catch a breach (no silent regression); the risk is to the schedule, not to quality. | No change needed in this PR. Orchestrator: after NUT-153 merges, rebase NUT-119 with its #47 reduction and require G-03 green on the rebased head before merging. Applying QLT-03 must not add bytes. reviewer-performance owns the budget call. |
| QLT-06 | Info | `tests/support/sentry-boot.ts:141-162` | Architecture §8 T4 (SEC-R2-02: "no top-level call of that function") | `topLevelCallProblems` flags only a direct `registerNode()` call with no function ancestor. A module-level IIFE (`void (async () => { await registerNode(); })();`) or an alias (`const r = registerNode; r();`) would pass. | Tripwire gap only. The real file is compliant, and a double run would be harmless (cached import). | Optionally also flag a module-level call whose callee is a function or arrow expression, or any reference to `registerNode` outside its declaration. |
| QLT-07 | Info | `src/app/global-error.tsx:40` | AC-8 dark mode | `useSyncExternalStore` uses `false` as the server snapshot, so the server HTML is light and switches to dark only after hydration. A dark-scheme user sees a light flash, and if the scripts fail the page stays light. This meets the AC (the PR states `prefers-color-scheme`). | Cosmetic, on a rare page. | Accept. Revisit only if the theme tokens get a CSS-only `prefers-color-scheme` variant. |
| QLT-08 | Info | `src/server/config/env-schema.ts:17`; `src/server/security/closed-pages.ts` | AC-9, C40 hard stop | `APP_ENVS` is `local`, `ci` and `preview`, and `/dev/components` and `/dev/fail` are open in all three. The closed branch for them is reachable only in proxy unit tests. e2e can close only `/dev/outbox` (by transport, on `next start`), and on the preview the outbox is open. What Vercel does with a closed-page rewrite (document, RSC, prefetch) can only be observed once a `production` `APP_ENV` exists. | C40 depends on behaviour that no hosted environment can show yet. This is not a defect in this PR. | Product-owner or architect: the story that adds `production` to `APP_ENVS` adds a hosted check of the three request forms for a closed `/dev/*` page, before the C40 hard stop is lifted. |
| QLT-09 | Info | `e2e/nut-15-app-shell-preview.spec.ts:40` | Test robustness | If `startVariantServer` throws in `beforeAll`, `preview` is undefined and `afterAll` throws a second `TypeError` that buries the real boot error. | Harder triage of a flaky boot only. | `preview?.stop();` (this also makes the Firefox guard unnecessary). |
| QLT-10 | Info | `src/instrumentation.ts:21` | AC-7 log line; NFR-13 | For a fault in the proxy itself (`routeType: "middleware"`), `onRequestError` receives the client's headers before the proxy overwrote `x-request-id`. A client-chosen ID of valid format could then appear on the `request.failed` line. `runWithRequestId` checks the format, so the line cannot be forged or injected, only its correlation value mislabelled. | Only if `proxy()` throws. Affects correlation, not data. | Cross-reference for reviewer-security. Optionally skip the ID when `args[2].routeType === "middleware"`. |
| QLT-11 | Info | `src/app/dev/components/page.tsx:17`; `src/app/dev/fail/page.tsx:5` | Consistency | The two pages import `isDevPageEnv` from different modules: the `env-schema` re-export (kept for the NUT-14 import allow-list) and `dev-pages-config`. `isMailboxOpen` also lost its `Env`-typed parameter, because the proxy passes raw strings. | None at run time. A reader may wonder which source is canonical. | Optional: import both from `env-schema`, or add `dev-pages-config` to the NUT-14 allow-list and use it in both. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`closed-pages.ts:33-35`)
```ts
export function isBadDiaryDay(pathname: string): boolean {
  const day = DIARY_DAY.exec(pathname)?.[1];
  return day !== undefined && !isValidDateParam(day);
}
```
**Suggested**
```ts
/** `pathname` must be valid percent-encoding (the proxy checks that first). The day is normalised the
 * way Next.js builds the page's `params.date`: decoded, then `encodeURIComponent` again. */
export function isBadDiaryDay(pathname: string): boolean {
  const raw = DIARY_DAY.exec(pathname)?.[1];
  return raw !== undefined && !isValidDateParam(encodeURIComponent(decodeURIComponent(raw)));
}
```
Evidence: Next.js 16.5.0 `route-matcher.js` decodes each group, and `get-dynamic-param.js:58` (`getParamValue`) calls `encodeURIComponent(value)` before the value reaches the page. This is read from the framework source and was not run; QA can confirm with one `request.get("/diary/2026%2D11%2D18")`.

### QLT-02
**Current** (`auth.ts:105`)
```ts
await route.fulfill({ response: await route.fetch({ headers: { ...headers, cookie } }) });
```
**Suggested**
```ts
// The browser must see a redirect itself, as on the other engines (a followed redirect would serve
// the login page at the original URL).
await route.fulfill({
  response: await route.fetch({ headers: { ...headers, cookie }, maxRedirects: 0 }),
});
```

### QLT-03
**Suggested** (sketch)
```ts
// src/components/ui/button-classes.ts: no cva, no tailwind-merge, so global-error.tsx stays small.
export const BUTTON_BASE = "group/button inline-flex min-h-(--tap) shrink-0 items-center …";
export const BUTTON_DEFAULT = "bg-primary text-primary-foreground hover:bg-brand-hover";
```
`button.tsx`: `cva(BUTTON_BASE, { variants: { variant: { default: BUTTON_DEFAULT, … } } })`.
`global-error.tsx`: `className={`${BUTTON_BASE} ${BUTTON_DEFAULT}`}`.
The focus ring is global (`globals.css:417`, `:focus-visible` 3 px `--brand-ink`), so the native button already meets "visible focus ring". `min-h-(--tap)` gives 44 px below 768 px (`globals.css:72`, `:216`).
</details>

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-7 `/dev/fail` probe | `src/app/dev/fail/page.tsx` (fixed `Error("DEV_FAIL_PROBE")`, `connection()`, `isDevPageEnv`, `notFound()` second layer); `src/instrumentation.ts` `onRequestError` (Sentry first, `request.failed` in `finally`); `src/server/log/log-request-error.ts`; `ops-events.ts` `REQUEST_FAILED`; proxy rewrite when closed | `dev/fail/page.test.tsx` (open in 3 envs, closed in 3); `tests/integration/dev-fail-report.test.ts` (real `register()` and `init` with a stub transport: 1 event holding `DEV_FAIL_PROBE`, log line with the request ID); `tests/integration/on-request-error.test.ts` (SDK throws, line still written, error re-thrown); `log-request-error.test.ts` (ID only, array, malformed, missing); `e2e/nut-153-error-surfaces.spec.ts` (500, copy, no probe text, stack or request ID in the body, axe); `proxy.test.ts` closed on production in 5 request forms; `nut-98-dev-gate` (500 past the gate) | **Pass.** The request ID on a real server rests on the proxy's header override; e2e cannot read the server log, and the H6b preview check covers it. QLT-10 Info |
| AC-8 `global-error` | `src/app/global-error.tsx` (client, own `<html lang="en">`/`<body>`, no providers, no Sentry, strings only from `error-page.en.json`, React 19 `<title>`, native `button type="button"` reloading, `globals.css`, `prefers-color-scheme`) | `global-error.test.tsx` (own document, four strings, one H1, one main; no message, digest, status or ID, and no 3-digit number in the text; one native button without `autoFocus`, `min-h-(--tap)`, reload on click; dark on and off) | **Pass (code).** QA still to do (PR-stated): root-layout scratch throw, axe light and dark, focus ring and 44 px in a browser. First-load figure stated (QLT-05). Trade-off: QLT-03; cosmetic: QLT-07 |
| AC-9 closed pages and bad Diary day | `src/proxy.ts` step 5 (malformed check, then `isClosedDevPage` rewrite for every method with `search` cleared; `GET`/`HEAD` bad day gets `next({ status: 404 })`); `src/server/security/closed-pages.ts`; `dev-pages-config.ts` (`isDevPageEnv`, `isMailboxOpen` shared with the pages); Diary page returns `<NotFoundContent />` after `requireUser()`; `/dev/*` pages keep `notFound()` | `proxy.test.ts` (3 pages × GET/HEAD/POST/RSC/prefetch rewritten; `/dev/%6Futbox`; open page untouched; 401 before any rewrite; bad day 404 for GET and HEAD, not for POST; real date 200); `closed-pages.test.ts`; Diary `page.test.tsx`; `e2e/nut-13-qa-gate` (document, RSC and prefetch 404 with no leak; not-found server HTML; `test.fail` removed); `e2e/nut-15-qa-routes` (3 bad dates: 404 with one main and the H1 in the server HTML; RSC and prefetch 404; `test.fail` removed); `nut-107/ac-markup` now allows only 2 waivers | **Pass**, with the edge case QLT-01. The Diary 404 on Vercel rests on undocumented behaviour; tracked in #178 and checked by Santhosh at H6b. Hosted closed-page behaviour: QLT-08 |
| AC-10 boot check split | `src/instrumentation-node.ts` (`registerNode`: `getEnv()` in `try`, exit on `EnvValidationError`, then init import); `src/instrumentation.ts` `register()` (guard, then dynamic import) | Sentry contract suites rewritten for the split layout (`sentry-contract-boot`, `-guard`, `-process`, `c73-boot`, `c82-*`), with non-vacuous mutants on the real files; `src/instrumentation.test.ts` unchanged and passing; `e2e/env-fail-fast` in CI; CI build log without the warning | **Pass.** QLT-04 (one loosened assertion), QLT-06 (tripwire gap) |
| AC-11 WebKit banner checks | `e2e/support/auth.ts` `signInToPreview` (`route.fetch`/`route.fulfill` on WebKit; real `Secure` cookie elsewhere) | `nut-15-qa-banner-cookie` (3 WebKit skips removed, no assertion changed); `nut-15-app-shell-preview` (now Chromium and WebKit, shared `startVariantServer`) | **Pass** on the developer's local 3-engine run; WebKit is not in CI. QLT-02 (redirect fidelity), QLT-09 |

## Focus items from the brief
1. **Correctness against every AC:** see the table. No AC is missing or partly built. AC-8's browser checks are QA's, by the AC's own wording.
2. **The 31 post-merge failures:** every changed test was checked against the PR table.
   - `proxy.test` (16): assertions unchanged; the tests now pass the key gate.
   - `nut-107` AC6-02: the waiver list got *shorter*, which is stricter.
   - `nut-116` ac1 and `nut-14` no-hex: source comments were reworded; the tests are untouched.
   - `nut-116` ac3: `request.failed` added (ruled in §9.3), and the console allow-list moved from `instrumentation.ts` to `instrumentation-node.ts`, which is stricter for the old file.
   - `nut-14` allow-list: source import changed; test unchanged.
   - `nut-14` link scan: three named files excluded, narrow.
   - T7 move to `tests/integration/`: same assertions.
   - `c82-guard`: mutants retargeted at `register()`'s guard, still failing closed.
   - `sentry-contract-init` wording restored.
   - `sentry-contract-process`: reads both files and asserts more.
   - Diary `page.test`: `notFound` expectations replaced by `toMatchObject({ type: NotFoundContent })`, which follows from the AC-9 ruling.
   - `nut-98-dev-gate`: 500 for `/dev/fail`, which follows from AC-7.
   - No `skip`, `fail` or `todo` was added.
   - **One loosening:** QLT-04.
3. **The 12 script-edited files:** read in full diff. No unrelated change, no stray whitespace, LF line endings, no BOM, and Prettier passes in CI. `src/app/dev/components/page.tsx` changes only the gate import, the gate call and one comment, and adds no `generateMetadata` (as ruled).
4. **Native button:** justified; keep it, but add the drift guard (QLT-03).
5. **`/register` budget:** QLT-05.
6. **Error paths and edge cases:**
   - Raw `process.env` in the proxy and validated `getEnv()` in the pages cannot disagree: no defaults, blanks count as missing, and the enum fails boot.
   - A malformed path is checked before `decodeURIComponent`.
   - A Server Action POST from a bad day keeps its status.
   - A guest on a bad day still gets the login redirect (CI e2e).
   - `onRequestError` re-throws the SDK error after logging.
   - Open gaps: QLT-01, QLT-10.

## Issues for other roles
- **reviewer-standards:** QLT-03 (repeated class string against standards §10 Frontend).
- **reviewer-performance:** QLT-05, and QLT-03's fix must stay byte-neutral.
- **reviewer-security:** QLT-10.
- **qa-engineer:** re-run AC-11 on WebKit (not in CI); run AC-8's scratch throw, axe light and dark, and the browser focus and 44 px checks; add the QLT-01 row.
- **orchestrator:** merge order NUT-153, then NUT-119 with G-03 on the rebased head (QLT-05).
- **product-owner / solution-architect:** QLT-08, for the story that introduces `production`.
