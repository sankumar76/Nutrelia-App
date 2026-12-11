# Review Report — NUT-14-C35 (GitHub #42, PR #44) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master (731cac8)...fix/NUT-14-c35-e2e-networkidle` |
| Commit reviewed | ee13f16 |
| Date | 2026-12-11 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The AC6-05 teardown guard is correct and well reasoned. The `networkidle` replacement removes the flake, but the new ready signal does not mean what its comment says. React writes `__reactFiber$` onto DOM nodes in the hydration **render** phase, before commit and before any `useEffect` runs. So the observation window of four "nothing bad happened" checks (AC8-09, AC8-13, and both "renders without CSP violations" cases) now ends earlier than before, and earlier than "the app booted". A violation, page error or foreign request that happens at commit or effect time would now be caught only by timing luck. The developer disclosed this for AC8-13 only. It conflicts with the C35 / D-023 rule "no assertion weakened". The fix is cheap and stays test-only.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff origin/master...ee13f16` | 4 files, +48 / -8, test-only (no `src/`) |
| CI | `gh run view 48775546465` | green (security, quality, e2e). **e2e is Chromium only on PRs** (`ci.yml:101`) |
| Test suites | not run | The orchestrator asked for a read-only review: no builds or suites. The developer's local three-browser evidence (PR body) was not reproduced |
| Library behaviour checked in `node_modules` | react-dom 19.3.1 (Next 16.5.0 compiled), Playwright 1.65.2 | `__reactFiber$` is set in `prepareToHydrateHostInstance` (`next/dist/compiled/react-dom/cjs/react-dom-client.production.js:2985`), which runs during completeWork (render phase). `window.next` is set at module evaluation in `next/dist/client/app-bootstrap.js:28`, before hydration starts. `hydrateRoot(document, …)` stores the HostRoot fiber on `document.__reactContainer$…` (`:18732`). The root's `memoizedState.isDehydrated` becomes `false` only when the hydration commits (`:7931-7935`) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Major | `e2e/support/app-ready.ts:14-23`; used at `e2e/nut-11-ac8-headers-extended.spec.ts:166, 252`, `e2e/security-headers.spec.ts:45` | C35 / D-023 "no assertion weakened"; NUT-11 AC-8 (AC8-09, AC8-13) | The helper finishes when *any* body node has `__reactFiber$`. React sets that key during the hydration render phase, before commit and before passive effects. The render is a transition (`startTransition(() => hydrateRoot(...))`, `app-index.js:369`), so it can yield part way, and a rAF poll can then see the key on some nodes while hydration is unfinished. `networkidle` used to add a 500 ms quiet period after load. The helper's header claims it "waits for the same thing", which is not true. Assertions that check for *absence* (`consoleViolations`, `__qaViolations`, `pageerror` `problems`, `foreign`) now stop observing before commit-time and effect-time work. The PR only discloses the AC8-13 case. The same narrowing applies to AC8-09 and both `security-headers` "renders without CSP violations" cases. AC8-10 (parser-inserted script) is not affected, because that violation happens at parse time | No present defect escapes. In the current layout, the next-themes and Sonner effects only write CSSOM styles, which CSP allows, and `/` has no links to prefetch. The loss is regression power. A future effect-time regression would pass these tests nondeterministically instead of failing them. Examples: someone enables `disableTransitionOnChange`, which injects a `<style nonce>` (warned against in `theme-provider.tsx`), a provider fetches a third-party URL in `useEffect`, or a component throws after hydration. These are the regressions AC8-09 and AC8-13 exist to catch | (1) Make the ready signal "hydration committed": `document.__reactContainer$….stateNode.current.memoizedState.isDehydrated === false`, together with `window.next.version`. (2) Give the absence checks a fixed settle window after ready (for example 500 ms, the same quiet period `networkidle` used). A fixed window cannot make an "is empty" assertion flaky. It can only catch more. (3) Correct the helper comment. Snippet below. The test that would catch the gap is a temporary control: a client component that calls `fetch("https://example.invalid")` in `useEffect` must make AC8-13 fail on every run |
| QLT-02 | Minor | `e2e/nut-11-ac8-headers-extended.spec.ts:165-174`; `e2e/security-headers.spec.ts:44-46` | Test design (diagnosability) | `waitForAppReady` now blocks until `window.next.version` is set. If a CSP regression blocks the Next.js scripts, the test dies in `waitForFunction` at the test timeout. It never reaches `expect(consoleViolations)` / `violationsOf(page)`, which would name the blocked directive. The `clientBooted` assertion at line 174 can no longer fail, because the helper already guaranteed it. The test still fails, so nothing is weakened, but the useful failure message is lost. Related to PRF-01 (no own timeout), but this is a different problem: the order of the assertions | A CSP regression shows up as "Timeout 30000ms exceeded" instead of "script-src blocked …". This costs a debugging round | In these tests, catch the readiness error, assert the violation lists first, then assert that readiness succeeded: `const ready = await waitForAppReady(page).then(() => true, () => false); expect(consoleViolations).toEqual([]); expect(await violationsOf(page)).toEqual([]); expect(ready, "Next.js client booted and hydrated").toBe(true);`. Combine with PRF-01's bounded timeout |
| QLT-03 | Minor | `e2e/support/app-ready.ts:3-13` | Coding Standards §8 (comments must be accurate) | Both the header ("waits for the same thing [as networkidle]") and the JSDoc ("React has attached to the server-rendered DOM", "the Next.js client has booted") overstate the signal. It actually means "hydration render has reached at least one node". | Future callers (the helper is shared) will rely on the stated guarantee. One example is a test that clicks right after the helper returns. If the click lands before commit, the event is lost. That is the flake `waitForHydration` in `tests/acceptance/nut-14/browser.ts:184-187` already documents | Fix as part of QLT-01. If the signal is not changed, at least state the real guarantee and the narrowed window in the comment |
| QLT-04 | Info | `e2e/nut-12-ac6-health.spec.ts:217-240` | #42 AC6-05 root cause | Good fix, and verified. `app?.stop()` comes before `database?.drop()` in `finally`, so a failing stop cannot leak the database, and the error still propagates. `password` is assigned before `app`, so in every test after `running()` passes, `password` is set. `running()` gives the tests non-null types without a `!` or a lint suppression. If both `stop` and `drop` throw, the `drop` error hides the `stop` error. This is acceptable for teardown. Naming and shadowing are covered by STD-01 and STD-02 (not repeated here) | None | None |
| QLT-05 | Info | `e2e/support/app-ready.ts:15` | — | `waitForLoadState("load")` adds nothing after `page.goto` with the default `waitUntil: "load"`. It does make the helper safe for a caller that navigates with another `waitUntil`. It is harmless | None | Optional: keep it, with a comment saying why |
| QLT-06 | Info | `tests/acceptance/nut-14/browser.ts:188-194` vs `e2e/support/app-ready.ts` | Reuse | The brief asks whether `waitForHydration` could have been reused. It could not. It needs a `button` (the 404 page has none), and it uses the same render-phase marker (`__reactProps$` is set on the same line as `__reactFiber$`), so it has the same weakness. The reasons in the PR for not reusing it are valid. After QLT-01, QA can make `waitForHydration` call the fixed helper, so one commit-based helper exists (see STD-06). Cross-browser proof for #42 is local Windows only (see PRF-02). QA should confirm on a Linux run on all three browsers before closing #42 | None for this PR | Follow-up for QA. No developer action |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`e2e/support/app-ready.ts:14-23`)
```ts
export async function waitForAppReady(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.waitForFunction(
    () =>
      (window as unknown as { next?: { version?: string } }).next?.version !== undefined &&
      [...document.body.querySelectorAll("*")].some((node) =>
        Object.keys(node).some((key) => key.startsWith("__reactFiber$")),
      ),
  );
}
```
**Suggested** (still test-only; it relies on React internals no more than the current helper does)
```ts
/**
 * Waits for `load`, then until the Next.js client has booted (`window.next.version`) and React has
 * COMMITTED hydration of the document (the HostRoot that `hydrateRoot(document)` stores on
 * `document.__reactContainer$…` is no longer dehydrated). Works on any route, including the 404 page.
 */
export async function waitForAppReady(page: Page, timeout = 10_000): Promise<void> {
  await page.waitForLoadState("load");
  await page.waitForFunction(
    () => {
      const key = Object.keys(document).find((name) => name.startsWith("__reactContainer$"));
      const hostRoot = key === undefined ? undefined : (document as unknown as Record<string, {
        stateNode?: { current?: { memoizedState?: { isDehydrated?: boolean } } };
      } | undefined>)[key];
      return (
        window.next?.version !== undefined &&
        hostRoot?.stateNode?.current?.memoizedState?.isDehydrated === false
      );
    },
    undefined,
    { timeout },
  );
}

/** Quiet period after ready for "nothing happened" checks: commit-time and effect-time work, and
 *  async violation reports, land inside it. A fixed window can only catch more, never flake a pass. */
export const SETTLE_MS = 500;
```
Then, in AC8-09, AC8-13 and both `security-headers` render tests, add `await page.waitForTimeout(SETTLE_MS);` after `waitForAppReady(page)`. `tests/acceptance/nut-14/browser.ts:233` already uses `waitForTimeout` this way. If the internals-based check is not wanted, do (2) and (3) on their own. That brings the window back to roughly what `networkidle` gave, without depending on the network being quiet.

**Test that would catch it:** temporarily add a client component whose `useEffect` requests `https://example.invalid/x` (or inserts `<div style="color:red">` through `innerHTML`). AC8-13 (or AC8-09) must fail on every one of 20 runs with `--repeat-each=20`. With the current helper the result depends on timing.
</details>

## Reviewer-specific tables
**AC conformance (C35 conditions, GitHub #42)**

| Condition | Implemented in | Tested by | Result |
|-----------|----------------|-----------|--------|
| C35-a Replace `networkidle` with `load` + app-ready signal | `e2e/support/app-ready.ts`; 4 call sites in 2 specs (no `networkidle` left in `e2e/` or `tests/`; verified with `git grep`) | AC8-09, AC8-10 (parser-inserted), AC8-13, security-headers render x2 | **Partial.** The flake mechanism is removed, but the ready signal fires before commit (QLT-01) |
| C35-b No assertion weakened (D-023) | same | same | **Partial.** Assertion text is identical. The observation window of 4 absence checks is narrower (QLT-01). AC8-10 is unaffected |
| C35-c Guard NUT-12 AC6-05 teardown | `e2e/nut-12-ac6-health.spec.ts:217-240` | AC6-01, 02/08, 05, 09 (Chromium) and their skip path on Firefox/WebKit | **Met** (QLT-04) |
| C35-d 0 Firefox failures | — | Developer's local Windows runs (0/165 Firefox, 0/165 WebKit, full suite 0 flaky) | **Not verified by this review.** PR CI is Chromium only (PRF-02, QLT-06) |

## Previous Findings (re-review only)
n/a (round 1)

## Hand-off
- Status: COMPLETE
- Verdict: REQUEST CHANGES (Blocker 0, Critical 0, Major 1, Minor 2, Info 3)
- Artefacts written/updated: `docs/06-reviews/NUT-14-C35/quality.md`
- Recommended next agent: developer — fix QLT-01 (with QLT-02 and QLT-03 in the same pass, together with PRF-01), then a quality re-review limited to `e2e/support/app-ready.ts` and its call sites
