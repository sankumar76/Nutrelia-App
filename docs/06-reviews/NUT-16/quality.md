# Review Report — NUT-16 (STORY-01.06) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `c58c952...feat/NUT-16-four-width-a11y` (PR #71) |
| Commit reviewed | 574836f |
| Date | 2026-12-13 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The harness is well built: one registry drives four specs, `openRoute` refuses to measure a page with the wrong status or final path, and the AC-1, AC-3 and AC-5 helpers each have a test that proves they can fail. Two defects stop it. The focus-ring detector in the keyboard helper passes elements that show no ring (checked in Chromium below). The registry unit test will fail on the first non-404 row, so following the README (AC-6) breaks CI. The Minors are smaller gaps in what the checks can see.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 |
| Minor | 5 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit (registry) | `npx vitest run tests/e2e-harness/routes.test.ts` | 9/9 passed |
| Focus-ring detector probe | standalone Chromium page (`setContent`, no app server) with the exact `ringOf` logic from `e2e/support/keyboard.ts:78-82`, Tab through 4 buttons | **All 4 reported `ring: true`.** 3 of them have no visible ring: `outline: none` with Tailwind's `0 0 #0000` shadow, `outline: none` with a `shadow-xs` resting shadow, and a 3 px **transparent** outline (evidence for QLT-02) |
| New e2e specs, Chromium | `npx playwright test viewport-matrix a11y keyboard reduced-motion --project=chromium --workers=2` under `locked3.sh` (prebuilt `.next` of 574836f, DB `nutrelia_e2e_nut16`) | **138 passed, 0 failed (2.4 min).** The four new specs account for 63: viewport-matrix 29, a11y 16, keyboard 9, reduced-motion 9. The other 75 come from existing specs that the name filter also matched (nut-11/14/15 a11y and keyboard), all green |
| Dev-reported (not re-run) | `E2E_ALL_BROWSERS=true`, PR #71 Dev Record | new specs 189/189 on chromium, firefox, webkit |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 | `e2e/routes.ts`, `support/registry.ts`, `support/overflow.ts`, `support/viewports.ts` | `viewport-matrix.spec.ts`: rows x 6 widths; negatives at `:26-77` (2000 px block, hidden overflow on html/body, a 404 row, a redirecting row, a wrong-status row) | Met for the rows that exist. The Register, Log in and More rows are the agreed delta after NUT-17/18/19, not a finding. See QLT-04 (client-side redirect) |
| AC-2 | `support/axe.ts`, `support/theme.ts` | `a11y.spec.ts:17-55`: rows x {360, 1440} x {light, dark}. Checks that the theme really painted before it scans. Uses no `disableRules`, `include` or `exclude` | Met |
| AC-3 | `a11y.spec.ts:57-130` (`setContent` fixture) | inverted assertion: the test passes because the helper throws, and the message must name `button-name (critical)`, `color-contrast (serious)` and both node ids. A clean page and a moderate-only page are controls. No `test.fail()` | Met |
| AC-4 | `support/keyboard.ts`, `keyboard.spec.ts` | DOM plan vs recorded Tab stops, Shift+Tab reverse, skip link first, `mainTabOrder`, no positive tabindex, Enter/Esc on the skip link | **Partial.** The "focus ring is visible" check can pass with no visible ring (QLT-02), and no negative test proves the keyboard checks can fail (QLT-03). Form tab orders are the agreed delta |
| AC-5 | `support/motion.ts`, `reduced-motion.spec.ts` | strict reader (0.01 ms is reported), `::before`/`::after`, `scroll-behavior`, `getAnimations()`. Sensitivity: motion is found with no preference, `animate-spin` gives `spin` and then `none`, collapsing the menu starts no transition or animation | Met |
| AC-6 | `routes.ts`, README "Adding a screen to the matrix" | `tests/e2e-harness/routes.test.ts`; the specs contain no route literals | **Not met in practice.** Adding the README's own example row (`/register`, status 200) fails `npm test` at `routes.test.ts:18-19`, so a second file must change (QLT-01) |
| AC-7 | no config change needed: `testDir: ./e2e` with no `testMatch`, `grep` or `testIgnore`; CI runs `npm run test:e2e` | Assertions are deterministic, so `retries: 1` can only mark a real violation as flaky, never hide it. No `skip`, `fixme` or `browserName` branch | Met |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `tests/e2e-harness/routes.test.ts:18-19` | AC-6 | The test requires every row except the Diary to have `status === 404`. The first planned row (`/register`, `/login` or `/more`, all status 200) and the README example at `README.md` "Adding a screen to the matrix" fail this unit test. | NUT-17/18/19 cannot "add a row and nothing else": `npm test` goes red in the CI `quality` job. AC-6 is not met as written. | Assert only on the rows that this test is about. For example, check that the two not-found paths have status 404 by looking them up by path. Do not assert on all rows except one. |
| QLT-02 | **Major** | `e2e/support/keyboard.ts:78-82` (`ringOf`) | AC-4, UX §8 ("an outline, not a box-shadow"), QA AC4-04 | The ring test is `outline-style != none && width >= 2` **or** `boxShadow !== "none"`. It ignores the outline colour, and it accepts any box-shadow, including Tailwind v4's always-present `0 0 #0000` layer and resting `shadow-xs`. Probe result: `outline:none` plus `shadow-xs`, `outline:none` plus `0 0 #0000`, and a 3 px transparent outline all return `ring: true`. | False pass on AC-4's "focus ring is visible" for every later UI story. Example: a shadcn component added with `outline-none` and `shadow-xs` (the shadcn default for Button outline and Input) would pass the gate with no visible focus. | Follow the project rule: require `outlineStyle !== "none"`, `parseFloat(outlineWidth) >= 2` and an outline colour with alpha > 0. Optionally also compare with the same element's style after `blur()`, so a change is required. Drop the bare box-shadow fallback, or accept a box-shadow only when it differs from the unfocused value and has a non-transparent colour with spread >= 2 px. Add a `setContent` negative test with the three probe elements above that expects all three in the "no ring" list. |
| QLT-03 | Minor | `e2e/keyboard.spec.ts` (whole file) | AC-4, test adequacy | AC-1, AC-3 and AC-5 each have a sensitivity test, but the keyboard helper has none. Nothing proves that a positive `tabindex`, a skip link that is not first, a skipped control or a missing ring is reported. | A later refactor of `armFocusRecorder` could make the check vacuous without anyone noticing. | Add a "can fail" describe block using `setContent` fixtures: a positive tabindex, a button before the skip link, and an element with no ring (QLT-02). For each, assert that the plan or the recorded stops show the fault. |
| QLT-04 | Minor | `e2e/support/registry.ts:41-48` | AC-1, QA OQ-4 | The final path is checked **before** `waitForAppReady`. A redirect done on the client after hydration (a client auth guard, or `router.replace`) leaves the measurement and scan running on whatever page it lands on, such as Log in. | Today every redirect is server-side, so nothing fails yet. Once auth lands (NUT-17), a client-side "dead session" redirect could be scanned as the row and pass. | After `waitForAppReady` and `fonts.ready`, check `new URL(page.url()).pathname` against `expectedPath` again, with the same error message. |
| QLT-05 | Minor | `e2e/support/keyboard.ts:68-77`, `e2e/keyboard.spec.ts:46-53` | AC-4 "every control is reachable" | The expected list comes from the same DOM query that defines "tabbable", so the reachability check partly confirms itself. (a) It does not see a control that should be focusable but is not: `[role=button\|link\|tab\|menuitem\|checkbox\|switch]` with no `tabindex`, or `div` click handlers. (b) Tab is pressed exactly `expected.length` times, so an extra stop or a focus trap after the last expected control is never seen. (c) `contenteditable`, `iframe`, `audio/video[controls]` and keyboard-focusable scrollers are not in the selector. | Later screens could have a custom widget that the keyboard cannot reach, or a trap at the end, and still pass. | (a) List ARIA-role widgets that are not tabbable and expect `[]`. (b) Press Tab once more and assert that focus leaves the expected set: it goes to `body`, wraps to the skip link, or `recordedStops` does not grow with an unknown label. (c) Extend the selector. |
| QLT-06 | Minor | `e2e/support/keyboard.ts:53-65`, `README.md` ("pins the order ... by accessible name") | AC-4, AC-6 | `labelOf` uses `aria-label`, then the first `<label>` textContent, then the element's textContent. That is not the accessible name: it ignores `aria-labelledby`, `alt` and `title`, and for links and buttons it adds sr-only text. The README tells authors to use accessible names, and the follow-up rows in PR #71 (for example "Date of birth" for a field that may be segmented) may not match. | Failures will be confusing when the NUT-17/18/19 rows are added. These are loud failures, not false passes. | Either compute the name with Playwright (`locator.ariaSnapshot()`, or a `getByRole` walk after the Tab), or say in the README and the `mainTabOrder` docblock exactly which text `labelOf` uses. |
| QLT-07 | Minor | `e2e/routes.ts:66-69` | AC-6 | `registryProblems` accepts 3xx statuses. `page.goto` follows redirects, so a row with `status: 301` can never pass, and the message ("expected HTTP 301, got 200") hides the reason. | An author who models a redirect as a status gets a confusing failure. | Reject `status` below 200 or in the 300-399 range, and point the author to `finalPath` in the problem text. Add a case to `routes.test.ts`. |
| QLT-08 | Info | `e2e/support/keyboard.ts:38-47`, `e2e/keyboard.spec.ts:38-39` | AC-4, D-022 | Positive. The WebKit difference in Tab-to-links is measured with a probe page, with no `browserName` branch and no skip. If the probe were wrong, the recorded stops would differ from the plan and the test would fail loudly, so it cannot silently weaken Chromium. On WebKit, links (including the skip link as first stop, and rings on links) are checked only in the DOM. Chromium in PR CI and Firefox on `master` cover those. | none | none |
| QLT-09 | Info | `e2e/reduced-motion.spec.ts:40-43` | AC-5 | The sensitivity check relies on the Diary shell having CSS transitions when there is no preference. If the shell ever loses every transition, this test fails even though nothing is wrong (brittle, not a false pass). | low | If that happens, add one element with a known transition through `page.evaluate`, as the spinner test does. |
| QLT-10 | Info | `e2e/keyboard.spec.ts:72-91` | AC-4 "Esc/Enter behave as native" | Esc is checked only as "changes nothing on the skip link". No route in the registry has a dialog or popover yet. | none now | When the first dialog or menu row lands, add an Esc-closes-and-returns-focus check (QA's AC-4 cases). |
| QLT-11 | Info | `support/registry.ts`, `support/overflow.ts`, `support/axe.ts`, `support/motion.ts` | — | Good practice: status and final-path guard (QA OQ-4); hidden `overflow-x` on html/body is reported; overflow is read twice and the worse reading kept; a dark scan is refused unless dark was really painted; axe output names the rule, impact and node, and the full results are attached; the motion reader is strict (0.01 ms is an offender). Helpers are small and documented, and each spec is under 135 lines. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`tests/e2e-harness/routes.test.ts:18-19`)
```ts
const notFound = ROUTES.filter((route) => route.path !== "/diary/2026-11-18");
expect(notFound.every((route) => route.status === 404)).toBe(true);
```
**Suggested**
```ts
const statusOf = (path: string) => ROUTES.find((route) => route.path === path)?.status;
expect(statusOf("/diary/not-a-date")).toBe(404);
expect(statusOf("/qa-missing")).toBe(404);
```
Test that would catch it: add `{ name: "Register", path: "/register", auth: false }` locally and run `npx vitest run tests/e2e-harness`. It fails today.

### QLT-02
**Current** (`e2e/support/keyboard.ts:78-82`)
```ts
const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
return outline || style.boxShadow !== "none";
```
**Suggested**
```ts
const visibleColour = (colour: string): boolean =>
  !/rgba\([^)]*,\s*0\)$/.test(colour) && colour !== "transparent";
const outline =
  style.outlineStyle !== "none" &&
  parseFloat(style.outlineWidth) >= 2 &&
  visibleColour(style.outlineColor);
return outline; // UX §8: the ring is an outline, never a box-shadow
```
Test that would catch it (new, in `keyboard.spec.ts`, "the keyboard check can fail"):
```ts
await page.setContent(`<style>:focus-visible{outline:3px solid #123}
  #a{outline:none!important;box-shadow:0 0 #0000,0 1px 2px 0 rgb(0 0 0/.05)}
  #b{outline:none!important;box-shadow:0 0 #0000}
  #c:focus-visible{outline:3px solid transparent}</style>
  <a href="#m">Skip to main content</a><button id="a">A</button><button id="b">B</button>
  <button id="c">C</button><button>D</button><main id="m" tabindex="-1"></main>`);
// arm, Tab through, then:
expect(stops.filter((s) => !s.ring).map((s) => s.label)).toEqual(["A", "B", "C"]);
```

### QLT-04
**Suggested** (`e2e/support/registry.ts`, after line 49)
```ts
const settledPath = new URL(page.url()).pathname;
if (settledPath !== expectedPath) {
  throw new Error(`${route.name} (${route.path}): moved to ${settledPath} after hydration, expected ${expectedPath}`);
}
```
</details>

## Issues for other roles
- **qa-engineer:** QA design AC4-04 expects `box-shadow: none` and a 3 px `--brand-ink` outline. The harness does not assert either (QLT-02), so QA's own focus-ring cases are still needed until it is fixed.
- **reviewer-standards / reviewer-performance / reviewer-security:** no overlap raised here.

## Previous Findings (re-review only)
n/a (round 1)
