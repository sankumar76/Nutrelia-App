# Review Report — NUT-14-C35 (GitHub #42, PR #44) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1, then 2 (see "Round 2" at the end) |
| Base…branch | `origin/master (731cac8)...fix/NUT-14-c35-e2e-networkidle` |
| Commit reviewed | ee13f16 (round 1); 9aedc13, delta `9f1a870..9aedc13` (round 2) |
| Date | 2026-12-11 |
| **Verdict** | Round 1: REQUEST CHANGES. **Round 2: APPROVE WITH COMMENTS** |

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

---

## Round 2 — delta `9f1a870..9aedc13` (commit 9aedc13)

**Verdict: APPROVE WITH COMMENTS.** QLT-01 is fixed properly: the ready signal now means "hydration committed", and every absence check gets a quiet window of at least 500 ms after that point. QLT-02 and QLT-03 are fixed. B4, B5 and B6 are done. Two new findings are Minor and do not block.

| Severity (open after round 2) | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 (QLT-07, QLT-08, both new) |
| Info | 2 new (QLT-09, QLT-10); QLT-04..06 unchanged |

### Checks run
| Check | Command / source | Result |
|-------|------------------|--------|
| Diff | `git diff 9f1a870..9aedc13` | 4 files, +101 / -33. Test-only: `e2e/support/app-ready.ts`, 2 call-site specs, `nut-12-ac6-health.spec.ts` |
| CI | `gh run view 48790532142` | `success` on head 9aedc13 (quality, security, e2e). e2e is Chromium only on PRs |
| Suites | not run | The brief asked for a read-only review. G5 evidence comes from the orchestrator: lint 0, tsc 0, unit 764/764. QA runs Firefox/WebKit repeats and AC8-13b in parallel |
| Ready signal checked against library source | `node_modules/next` 16.5.0, compiled react-dom | See QLT-01 below |

### Status of earlier findings
| ID | Status | Evidence |
|----|--------|----------|
| QLT-01 (Major) | **Resolved** | `app-ready.ts:32-50` reads `document.__reactContainer$…` → `.stateNode.current.memoizedState.isDehydrated === false`, plus `window.next.version`. I checked this against the library source. `hydrateRoot` stores the initial HostRoot fiber on the container (`react-dom-client.production.js:18732`), and Next calls it with `appElement = document` (`next/dist/client/app-index.js:33, 370`). The root is created with `isDehydrated: hydrate`, so the value is `true` until hydration finishes (`:17889`). The render phase assigns a **new** `{isDehydrated: false}` object to the work-in-progress fiber only (`:7931-7939`) and never mutates the shared object. `stateNode.current` points at that fiber only after commit. So the value cannot read `false` during render. The hydration-mismatch path (`mountHostRootWithoutHydrating`) also commits `false`, so a recoverable mismatch does not hang the wait. Passive effects can still run after the poll sees `false`: the hydration runs in a transition, so effects are scheduled, not flushed. `settleAfterLoad` covers that with a quiet window of at least 500 ms (`:57-71`). The window starts only after ready and is capped at 5 s, and reaching the cap is not a failure. All four absence checks use it: AC8-09 `nut-11…spec.ts:166`, AC8-13 `:254`, and the two security-headers render cases `security-headers.spec.ts:45`. Assertion text is unchanged. One residual gap remains, see QLT-08 |
| QLT-02 (Minor) | **Resolved** | `settleAfterLoad` returns `ready: boolean` and does not throw (`app-ready.ts:79-86`). The violation and `problems` / `foreign` lists are asserted first, then `ready` (`nut-11…:168-170`, `:255-256`; `security-headers.spec.ts:46-47`). A CSP block on the Next.js scripts now fails with the directive. A cost of this is that the readiness error itself is lost, see QLT-07 |
| QLT-03 (Minor) | **Resolved** | Header `:3-6` and JSDoc `:22-31` state the real guarantee ("COMMITTED", "does not mean the page has settled", "must also call `waitForRequestQuiet`") |
| B4 / PRF-01 | **Done** | `{ timeout: READY_TIMEOUT_MS }` = 10 s (`:15, :48`). Worst case is load + 10 s + 5 s, which fits the 30 s default test timeout |
| B5 / STD-01, STD-02 | **Done** | `requireRunningInstance()`; outer variables are `startedDatabase` / `startedApp` (`nut-12-ac6-health.spec.ts:219-226`). No shadowing is left: test-local `app` / `database` come only from destructuring. `afterAll` keeps the round-1 order (stop before drop, inside `finally`) |
| B6 / STD-03 | **Done** in the helper (`:8-13`, `:45`). Side effect noted in QLT-09 |

### New findings
| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that would catch it |
|----|----------|-----------|-------|--------|---------------|--------------------------|
| QLT-07 | Minor | `e2e/support/app-ready.ts:80-83` | `settleAfterLoad` turns every readiness failure into `false` and discards the reason. A timeout, "execution context was destroyed" and "page closed" all end up as the same message: `expected true, received false — the Next.js client booted and hydrated` | Diagnosability only. Nothing is weakened, and the trace (`retain-on-failure`) still shows the `waitForFunction` error. A failure on CI's retry run costs a trace download to understand | Resolve to the error instead of a boolean: `const notReady = await waitForAppReady(page).then(() => undefined, (error: unknown) => error);` … `expect(notReady, "the Next.js client booted and hydrated").toBeUndefined();` The failure output then prints the error | Block `**/_next/static/**` with `page.route` in a throw-away run. The AC8-09 failure must name the timeout |
| QLT-08 | Minor | `e2e/support/app-ready.ts:57-71` (comment `:3-6`) | The quiet window resets only on request **starts**. `networkidle` also waited for in-flight requests to finish. Work that follows a same-origin response slower than 500 ms falls outside the window: for example `fetch("/api/x").then(() => loadThirdParty())`, or a throw in that callback. This was a deliberate choice in consolidated A1, because a request that never finishes is what made Firefox flake. But the window can also reset on `requestfinished` / `requestfailed`, which a request that never finishes never fires. That keeps the flake fix and closes the chained-response gap | Regression power only. No such chain exists in the current layout. AC8-13 and the CSP checks would miss this kind of regression, or catch it only by timing | Two listeners: `page.on("requestfinished", onActivity); page.on("requestfailed", onActivity);` (and the matching `off`). Rename `onRequest` → `onActivity` and say "request starts and completions" in the comment. Cap and semantics are otherwise unchanged | AC8-13b variant: `page.route("**/api/live", …)` delays the response by 1 s. An init script calls `fetch("/api/live").then(() => fetch("https://qa.invalid/x"))` 300 ms after load. AC8-13 must fail on every run (`--repeat-each=10`) |
| QLT-09 | Info | `e2e/support/app-ready.ts:8-13`; `nut-11…spec.ts:171-175` | `declare global { interface Window { next? } }` sits in a file that `tsconfig.json` includes (`**/*.ts`), so `src/` code also sees a typed `window.next`, which is a Next.js internal. Separately, the `clientBooted` check in AC8-09 is now redundant: `ready === true` already implies `window.next.version` was set, and the spec still uses the old `as unknown as` cast | None today | Optional: move the augmentation into an `e2e/`-only `.d.ts`, or accept it. Drop `clientBooted`, or keep it as explicit AC8-09 evidence. Cross-reference: reviewer-standards (STD-03) | — |
| QLT-10 | Info | `nut-11…spec.ts:212` | The AC8-10 parser-inserted control is a **presence** check, but it now also waits for the quiet window (+0.5–5 s). That is acceptable and helps a little: the `securitypolicyviolation` event has more time to arrive. "Hydration committed" means the root shell committed. A Suspense boundary could hydrate later, but the app has no `loading.tsx` or explicit `Suspense` in `src/app`, and the quiet window covers that case anyway | None | None | — |

### C35 conditions (round 2)
| Condition | Result |
|-----------|--------|
| C35-a `load` + app-ready instead of `networkidle` | **Met.** No `networkidle` left in `e2e/` or `tests/` (grep). The ready signal is the hydration commit |
| C35-b No assertion weakened (D-023) | **Met.** Assertions are unchanged. Every absence check now observes past commit and effects, for at least 500 ms after ready. Residual gap (chained slow responses) is QLT-08, Minor |
| C35-c NUT-12 AC6-05 teardown guard | **Met** (unchanged; renamed per B5) |
| C35-d 0 Firefox failures | **Not verified by this review.** This is with QA (repeat-each, AC8-13b), because PR CI runs Chromium only |

### Hand-off (round 2)
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 2, Info 2 new)
- Artefacts written/updated: `docs/06-reviews/NUT-14-C35/quality.md`
- Recommended next agent: orchestrator — story gate once QA reports. QLT-07 and QLT-08 are cheap and could go into any further fix pass. They do not block the gate
