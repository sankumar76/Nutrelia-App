# Review Report — NUT-113 (DEF-026, fix-forward under D-036) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-113-webkit-date-focus-ring` (PR #92) |
| Commit reviewed | 7f729c7 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

## Summary
The change is one CSS rule (`src/app/globals.css:385-390`), a recorder tweak in `e2e/support/keyboard.ts`, one fixture line and one pin test. The rule is paint-only (outline), matches one element type, and ships on `/register` only, so Diary LCP, CLS and the per-route JS budget are untouched. The recorder's `reconcile()` rides inside the `page.evaluate` that `recordedStops` already made, so it adds no browser round trip per press. No finding above Info. Nothing was built or run (memory WARN); all figures below are estimates from the diff and from figures already in the repo.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff review | `git diff origin/master...HEAD` (4 files, +57 / -6) | CSS + e2e support + one fixture line + one unit pin |
| Existing `:focus-within` use | `grep -rn "focus-within" src` (css, ts, tsx, excluding tests) | None. This is the first `:focus-within` rule in the product |
| Date input consumers | `grep -rn 'type="date"' src` | One: `register-form.tsx:59` (`/register`). Not on the Diary |
| Recorder call sites | `grep` of `recordedStops` / `pressTab` | `recordedStops` is called only from `pressTab` (`keyboard.ts:203,215`) and once in `expectKeyboardWalk` (`:254`); no new call site |
| JS budget | Diff contains no `src/**/*.ts(x)` change | Not applicable; no client code added. `/register` stays at the NUT-19 figure, 202,626 B (197.88 KiB) |
| Build / e2e / Lighthouse | not run (memory WARN, read-only brief) | Estimates only. `nfr.yml` after merge remains the authoritative LCP figure (D-024 (3)) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `src/app/globals.css:385-390` | NFR-01, NFR-05, architecture §7 | First `:focus-within` rule in the stylesheet. It is cheap because the key selector is `input[type="date"]`. A bare `:focus-within` (or a container such as `form:focus-within`) would be a different cost class | See "CSS cost" below. Per focus change the engine re-evaluates style on the focus-within ancestor chain (about 15 to 25 elements, estimate) and repaints one 3 px outline on one element. No layout, no CLS, no LCP effect. Added CSS is about 85 B minified, about 50 B gzipped (estimate) | None for this PR. Keep the selector anchored to the input type if time, `datetime-local` or `month` are added later, and keep rejecting a bare `:focus-within` (D-036 alternative (b) already does) |
| PRF-02 | Info | `e2e/support/keyboard.ts:131-139,178-184` | RISK-014; NUT-16 PRF-02 (CI time budget, open with the architect) | `reconcile()` is added inside the existing `page.evaluate` in `recordedStops`, so the number of protocol round trips per key press is unchanged. The in-page work is one `document.activeElement` comparison, O(1). `record()` (one `getComputedStyle` for `ringOf`) runs only when a focus event was missed, once per WebKit date stop | No change in e2e wall time on Chromium or Firefox. WebKit: the recorded date stop now lets the walk proceed instead of failing early, so affected tests run their remaining presses (see "Recorder cost"). Estimate: under 1 s per WebKit `/register` keyboard test, about 2 tests (360 and 1440 px) | None. No new e2e cases are added, so the registry cost per row in NUT-16 PRF-02 does not move. The CI time budget itself is still owed by the solution-architect |

<details><summary>Detailed notes</summary>

### CSS cost (PRF-01)
**Selector.** `input[type="date"]:focus-within` has specificity (0,2,1) and is matched right to left. The browser first checks the pseudo-class and the tag/attribute on the candidate element, so only elements that are `<input type=date>` can match. There is one such element in the app (`register-form.tsx:59`). The rule sits in `@layer base` (`globals.css:336`), the same layer as the `:focus-visible` rule it mirrors, so it adds no new cascade layer and no unlayered override.

**Invalidation.** With any `:focus-within` rule present, engines (Blink, WebKit, Gecko) schedule a style recalc for elements whose focus-within state changes on a focus move. That is the ancestor chain of the old and new focus targets, so cost scales with DOM depth, not DOM size. The shell is a shallow tree (about 15 to 25 ancestors, estimate), so this is microseconds per focus change (estimate, not measured). It happens on user input, not on load, so it is outside the LCP window.

**Paint.** `outline` and `outline-offset` do not affect layout. They need a repaint of the one input and its outline rectangle, with no compositing-layer promotion and no layout pass. So there is no CLS contribution (NFR-01 and the CLS budget in coding standards §7 are unaffected). In Chromium and Firefox both `:focus-visible` and `:focus-within` match the same element with identical declarations, so the result is one outline, not two.

**Bytes.** Rule text is about 85 B minified (`input[type=date]:focus-within{outline:3px solid var(--brand-ink);outline-offset:2px}`), about 50 B gzipped, and less if the CSS minifier merges the identical declarations into the `:focus-visible` rule. The CSS file is render-blocking, but a delta of this size is below the noise of a Lighthouse run. It is not counted in the JS budget (architecture §7).

**Route exposure.** The input exists only on `/register`. The NFR-01 binding target is the Diary document `/diary/<date>` (D-024 (3)), and the Diary has no date input. The stylesheet is shared, so the Diary downloads about 50 B more CSS (estimate), which is not measurable.

### Recorder cost (PRF-02)
**Round trips.** `pressTab` calls `recordedStops` once before the loop and once after every key press. Before this PR each call was one `page.evaluate` that returned `stops`; after it each call is still one `page.evaluate` that calls `reconcile()` and returns `stops`. Per press the protocol cost is unchanged. Typical local Playwright evaluate latency is 1 to 5 ms on Chromium and a few ms more on Firefox and WebKit (estimate); NUT-16 measured 0.35 s (Chromium), 0.54 s (Firefox) and 0.49 s (WebKit) per whole test, so the recorder is a small share of any test.

**Per-test volume (estimate).** For `/register` with about 8 to 10 controls: forward walk n presses, back walk n-1, one trailing Tab, plus up to 6 presses on the date stop in each direction. That is about 25 to 35 evaluates, 0.1 to 0.2 s in total, unchanged by this PR except for the extra date presses on WebKit that previously never ran.

**Payload.** `recordedStops` returns the whole `stops` array on every call, so the payload over a walk grows as O(n²) stop objects (n of about 10 gives about 55 objects, about 5 KB per walk; n of about 40 on the busiest route gives about 800 objects, about 80 KB). This is pre-existing and not made worse by `reconcile()`. It is below any threshold that matters, so it is recorded here only as context, not as a finding.

**Listeners.** The new `focusout` capture listener on `document` lives in the test page only (`window.nutKeyboard` is installed through `page.evaluate`; reviewer-security confirmed no `src/` import). It does a single assignment and has no timer, so there is no leak.

**RISK-014 / CI minutes.** The PR run is Chromium only, where `focusin` already fires, so `reconcile()` finds `active === current` and does nothing. The WebKit path runs on `master` pushes. This PR adds one `it` to an existing Vitest file (a rules lookup on an already-parsed array, under 1 ms) and no Playwright test. Billed minutes per PR and per push do not change. The score of RISK-014 (9, yellow) is unchanged.

**Out of lane (for reviewer-quality).** `focusout` sets `current = null` in the capture phase. If an engine fires `focusout` between the inner parts of a date field with no following `focusin`, `reconcile()` would record the same control again as a new stop, which would end the press loop early. I did not run it. If that happens it shows as a duplicated stop label, not as a time cost.
</details>

## Performance-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 Diary LCP p75 ≤ 2.0 s | None. No client code and no Diary DOM change; about 50 B of shared CSS (estimate) | PRF-01 |
| CLS budget (coding standards §7) | None. Outline is paint-only and takes no layout space | PRF-01 |
| JS budget 204,800 B per route (architecture §7) | None. No `src/**/*.ts(x)` change | n/a |
| NFR-05 WCAG 2.2 AA (focus visible) | Positive effect: the ring now shows on the WebKit date field. Cost of the rule is negligible | PRF-01 |
| NFR-07 Chromium, Firefox, WebKit | No new browser-specific API; one selector all three engines support | n/a |
| RISK-014 CI minutes / NUT-16 PRF-02 CI time budget | Unchanged. Same evaluates per press, no new e2e tests | PRF-02 |

## Previous Findings (re-review only)
Not applicable. This is round 1.

## Issues for other roles
- **solution-architect (existing, NUT-16 PRF-02, tracked in #88):** the CI time budget under RISK-014 is still not written. This PR does not move the figure, so it is not a new finding against NUT-113.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE
- Counts: Blocker 0, Critical 0, Major 0, Minor 0, Info 2
- Artefacts written: `docs/06-reviews/NUT-113/performance.md`
- Recommended next agent: orchestrator, to consolidate the four reviews
