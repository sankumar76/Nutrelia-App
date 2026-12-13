# Review Report — NUT-14 C35 (PR #44, GitHub #42) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...ee13f16` (`fix/NUT-14-c35-e2e-networkidle`, PR #44) |
| Commit reviewed | ee13f16 |
| Date | 2026-12-11 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The PR changes tests only: no `src/` change, no dependency change, no secret. The AC6 teardown guard is sound. But
replacing `networkidle` with `waitForAppReady` shrinks the window in which AC8-13 looks for third-party requests,
and it shrinks it exactly where the CSP gives no protection. AC8-13 is the "Playwright network check" that NFR-04
names. With that shorter window the test no longer reliably detects the default way analytics are added to a
Next.js app. That weakens the assertion, which condition C35 / D-023 forbids, even though the assertion text has
not changed. The fix is small and avoids the Firefox flake (SEC-01).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 1 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Secret scan (diff) | `git diff origin/master...ee13f16` grepped for key/token/password/private-key/connection-string patterns | Clean. The only hits are the variable name `password` and test titles in `e2e/nut-12-ac6-health.spec.ts` (value read from `adminUrl()` at runtime, never a literal). gitleaks and trufflehog are not installed locally |
| CI security job | `gh run view 48775546465` | `security: success` (Gitleaks, `npm audit --audit-level=high`, Semgrep per NUT-11 AC-1); `quality`, `e2e` success |
| Dependency audit | `git diff --name-only ... -- package.json package-lock.json` | No dependency change, so no new audit surface; `npm audit` not re-run locally |
| SAST | semgrep not installed locally | Covered by the CI security job above; manual review of the 4 files |
| Remaining `networkidle` uses | `git grep networkidle ee13f16 -- e2e tests` | None left (all 4 on master replaced) |
| Library behaviour | Context7: Playwright `waitForLoadState`, Next.js `next/script` | `networkidle` = "no network connections for at least 500 ms". `afterInteractive` (the default) loads "after some (or all) hydration" and is the strategy the docs suggest for analytics and tag managers; `lazyOnload` loads at browser idle after all resources |
| Build / suites | not run (instruction: others run them serially) | — |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | **Major** | `e2e/nut-11-ac8-headers-extended.spec.ts:252`; `e2e/support/app-ready.ts:14-22` | OWASP A04 / A09; CWE-359; NFR-04; NUT-11 AC-8; C35 / D-023 | AC8-13 now stops watching for third-party requests once hydration has *started* (first `__reactFiber$` key appears in the hydration render phase, before commit and effects). Before, it watched until 500 ms with no connections. Third-party scripts loaded by `next/script` (`afterInteractive`, `lazyOnload`) or from `useEffect` start after that point | A future change that adds a tracker the default way can pass CI. The CSP does not stop it: `script-src` has `'strict-dynamic'`, so a script inserted by trusted code loads from any host (AC8-10 "observation" documents this). AC8-13 is the only automated guard for NFR-04's "0 third-party trackers" on this path, and C35 requires no assertion to be weakened | After `waitForAppReady`, keep observing until no new request has *started* for 500 ms, capped at e.g. 5 s, and do not fail when the cap is reached. See the snippet below. Add the negative control described below |
| SEC-02 | Minor | `e2e/nut-11-ac8-headers-extended.spec.ts:166`; `e2e/security-headers.spec.ts:45` | OWASP A05; NUT-11 AC-8 (AC8-09) | The two "no CSP violation" checks share the shortened window. A violation raised by code that runs after hydration starts (effects, `afterInteractive` scripts) is no longer recorded before `expect(...)` | Enforcement is unchanged: the browser still blocks the request, so this is detection only. A CSP break after hydration would surface as a silent functional failure, not as a red test. That invites a later policy relaxation | Call the same helper before the assertions |
| SEC-03 | Info | `e2e/nut-12-ac6-health.spec.ts:219-240` | OWASP A09 | Good: `database?.drop()` in `finally` means a failing `app.stop()` no longer leaves a QA database behind. `running()` fails loudly instead of letting a test run against nothing. The AC6-05 log-leak list (password, `postgresql://`, error codes) is unchanged | — | none |
| SEC-04 | Info | `e2e/nut-11-ac8-headers-extended.spec.ts:211` | NUT-11 AC8-10 | The parser-inserted script negative control is not weakened. Its violation is raised during parsing, before `load`. It now also requires the app to boot, which makes it slightly stronger | — | none |
| SEC-05 | Info | `e2e/support/app-ready.ts:10-12` | — | The doc comment says the helper waits until "React has attached". That is accurate, but callers should not read it as "the page has settled". Clarify it when fixing SEC-01 so later specs do not reuse it as a quiet-window wait | — | Wording: "hydration has started; effects and `next/script` may still be pending" |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01 — why this is a real narrowing and not only a theoretical one
- **Old window:** `goto` (waits for `load`), then `networkidle`, so it waited at least 500 ms after the last
  connection closed. Requests from hydration, from `useEffect`, from `afterInteractive` and from idle-time
  `lazyOnload` all start inside that window, so any third-party one was recorded.
- **New window:** `load`, then the first animation frame on which `window.next.version` is set and one body node
  has a `__reactFiber$` key. Fiber keys are written while hydration renders, before commit, so effects and
  `next/script` injection come later. The assertion runs straight after that, with no quiet period, and
  Playwright's `request` events may still be in transit.
- **Where the CSP leaves the gap:** `connect-src 'self'` and `img-src 'self' blob: data:` already stop fetch,
  beacon and pixel requests to third parties, whatever the test does. The open path is
  `script-src ... 'strict-dynamic'`: a script element created by trusted, nonced code (`next/script` or an SDK
  loader) loads from any origin. That path is the one now outside the window.
- **Attack / regression scenario:** a developer, or a compromised dependency, adds
  `<Script src="https://<third-party>/tag.js" />` with the default `afterInteractive` strategy to the root layout.
  Every visitor's browser loads a third-party tracker on a health-data app (NFR-04, D-009 privacy promise). AC8-01/02/03
  still pass, because the policy text has no third-party origin. Before this PR, AC8-13 would almost certainly fail.
  After it, AC8-13 can pass depending on timing.

**Current** (`e2e/nut-11-ac8-headers-extended.spec.ts:251-253`)
```ts
await page.goto("/");
await waitForAppReady(page);
expect(foreign).toEqual([]);
```
**Suggested.** Count when requests *start*, not which connections are open. Long-lived or repeated same-origin
Next.js requests then cannot block it the way they blocked `networkidle` on Firefox, and the cap ends the wait
without failing:
```ts
// e2e/support/app-ready.ts
/**
 * After the app is ready, keeps the page under observation until no new request has started for
 * `quietMs` (never shorter than the old `networkidle` window), capped at `maxMs`. Reaching the cap is
 * not a failure: the caller's assertion then covers an even longer window.
 */
export async function waitForRequestQuiet(page: Page, quietMs = 500, maxMs = 5_000): Promise<void> {
  let lastStart = Date.now();
  const onRequest = (): void => {
    lastStart = Date.now();
  };
  page.on("request", onRequest);
  try {
    const deadline = Date.now() + maxMs;
    while (Date.now() - lastStart < quietMs && Date.now() < deadline) {
      await new Promise((done) => setTimeout(done, 50));
    }
  } finally {
    page.off("request", onRequest);
  }
}

// AC8-13 (and AC8-09, security-headers "renders without CSP violations" for SEC-02)
await page.goto("/");
await waitForAppReady(page);
await waitForRequestQuiet(page);
expect(foreign).toEqual([]);
```

**Negative control (test idea for QA, so the restored window is proven and stays proven).** This is
"AC8-13b: a third-party script injected after hydration is caught". Serve the real `/` response through
`page.route` at a QA path, as AC8-10 already does. Insert one script before `</body>` that carries the nonce read
from that response's CSP header. After `load`, that script waits until the app has booted plus about 300 ms, then
appends a `<script>` element whose `src` is on a reserved `.invalid` host. Route every non-origin URL to
`route.abort()`, so nothing leaves the machine; the `request` event still fires. Then run the AC8-13 observation and
assert that the foreign list contains the `.invalid` URL. At ee13f16 the case is expected to miss the URL or be
flaky; with the fix it must catch it every time, on all three browsers.

### SEC-02
Same change at `nut-11-ac8-headers-extended.spec.ts:166` and `security-headers.spec.ts:45`: add
`await waitForRequestQuiet(page);` after `waitForAppReady(page)`. This also gives the `securitypolicyviolation`
listener and the console listener time to record events that post-hydration code raises.
</details>

## Issues for other roles
- **qa-engineer:** add AC8-13b (the negative control above) and re-run the Firefox repeat measurement
  (`--repeat-each=5`, retries 0) with the fix to confirm the flake stays at 0 / 165.
- **solution-architect (no action required by this PR):** `'strict-dynamic'` makes the network check, not the
  CSP, the guard against third-party scripts (NFR-04). Consider recording this in the threat model, so AC8-13 is
  treated as a security control and not as a smoke test.

---

## Round 2

| Field | Value |
|-------|-------|
| Review round | 2 (delta only) |
| Delta reviewed | `9f1a870..9aedc13` (4 files under `e2e/`, no `src/`, no dependency change) |
| Commit reviewed | 9aedc13 |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity (open) | Count |
|-----------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 4 (SEC-06 to SEC-09) |

### Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Secret scan (delta) | `git diff 9f1a870..9aedc13` added lines grepped for secret/token/api key/password/private key/connection string/`ghp_`/`AKIA` | Clean, no match. gitleaks and trufflehog are not installed locally |
| CI | `gh run view 48790532142` | `quality`, `security` (Gitleaks, `npm audit`, Semgrep), `e2e`: all success |
| Dependency audit | `git diff --name-only 9f1a870..9aedc13 -- package.json package-lock.json src` | 0 files, so no new audit surface |
| Remaining narrow waits | `git grep -n "waitForAppReady\|settleAfterLoad\|networkidle" 9aedc13 -- e2e tests` | All 4 absence checks call `settleAfterLoad`. `waitForAppReady` is no longer called directly by any spec. No `networkidle` left |
| Listener order | Read the 4 call sites | Each collector (`request`, `console`, `pageerror`, `addInitScript` violation store) is attached **before** `page.goto` |
| React readiness signal | `node_modules/react-dom/cjs/react-dom-client.development.js` (React 19.3.1) | `document[__reactContainer$…]` holds the HostRoot fiber. `stateNode.current` is the committed root. `memoizedState.isDehydrated: false` is written on the work-in-progress root and only becomes `current` at commit. The signal really is "hydration committed" |
| `next/script` timing | `node_modules/next/dist/client/script.js` (Next 16.5.0) | `afterInteractive` calls `loadScript` from a `useEffect`, and `lazyOnload` uses `requestIdleCallback` from one. Both run after the commit, so both fall inside the quiet window |
| Negative control | not run by me (read-only; QA runs AC8-13b in parallel) | See "Status of prior findings" |
| Build / suites | not run (instruction: QA is running them) | Developer reports G5 green, and CI confirms it |

### Status of prior findings
| ID | Round 1 | Status | Evidence |
|----|---------|--------|----------|
| SEC-01 | Major | **Closed (by construction)** | `e2e/support/app-ready.ts:32-50` now waits for the hydration **commit**. `:57-71` then requires 500 ms with no request **start**, capped at 5 s, and does not fail at the cap. `settleAfterLoad` (`:79-86`) is used by AC8-13 (`nut-11-ac8-headers-extended.spec.ts:254`). The window now runs from `goto` to at least 500 ms after the commit, and `afterInteractive`/`lazyOnload` script injection, the `strict-dynamic` path, falls inside it. The quiet timer starts when the listener is attached (`lastStart = Date.now()`, `:58`), so a request that starts between "ready" and the attach can only make the window longer. The `foreign` collector has been attached since before `goto` and sees every request. The assertion `expect(foreign).toEqual([])` is unchanged. Empirical proof is QA's AC8-13b (B8), and the story gate should see it pass on all three browsers |
| SEC-02 | Minor | **Closed** | AC8-09 (`:166`) and `security-headers.spec.ts:45` use the same `settleAfterLoad`. The `securitypolicyviolation` store and the console/pageerror listeners now record events that post-hydration code raises before the lists are read. Assertions unchanged |
| SEC-05 | Info | **Closed** | Doc comment `app-ready.ts:22-31` now says what the wait does and that it does not mean "settled" |
| SEC-03, SEC-04 | Info | Still valid | AC6 rename (`requireRunningInstance`, `startedApp`/`startedDatabase`) keeps `drop()` in `finally` (`nut-12-ac6-health.spec.ts:235-240`). The AC6-05 leak list is unchanged. The AC8-10 parser-inserted control keeps both assertions (`:217-218`) |

**Assertions:** none weakened. Every original `expect` is identical. Each absence check adds `expect(ready, …).toBe(true)` (`nut-11…:170, 219, 256`; `security-headers.spec.ts:47`), so a readiness failure caught inside `settleAfterLoad` still fails the test. It fails after the violation lists are reported (QLT-02 / B2), never silently.

### New findings (round 2)
| ID | Severity | File:line | OWASP / CWE | Note | Action |
|----|----------|-----------|-------------|------|--------|
| SEC-06 | Info | `e2e/support/app-ready.ts:58-66` | A04 | This is a design trade-off I proposed in round 1, now written down. Counting request **starts** rather than open connections avoids the Firefox flake. It means a page that injects a script only after a same-origin request that takes longer than 500 ms has *finished* is not covered, while `networkidle` would have waited for it. Locally, responses are well under 500 ms and the app has no such loader today | None for this PR. If a remote-config or consent loader is ever added, put a dedicated absence test on it |
| SEC-07 | Info | `e2e/support/app-ready.ts:41-45` | — | The signal reads React-internal fields (`__reactContainer$`, `isDehydrated`). If a React upgrade renames them, the check **fails closed**: `dehydrated` stays `undefined`, the wait times out, `ready` is false and the test is red. It can never pass falsely | None. Expect a red e2e, not a silent gap, on React upgrades |
| SEC-08 | Info | `e2e/support/app-ready.ts:45` | — | "Root committed" comes before the hydration of any inner dehydrated `<Suspense>` boundary (selective hydration). `src/` has no `Suspense`, `loading.tsx` or `next/script` today, so the root commit is the whole page, and the 500 ms quiet period follows it anyway | None now. Re-check if a Suspense-wrapped layout part ever loads scripts |
| SEC-09 | Info | `e2e/support/app-ready.ts:79-86` | A09 | Good: `settleAfterLoad` still observes the quiet window when readiness fails, so a CSP block on the Next.js bundle is reported with its directive before the `ready` assertion fails | — |

### Issues for other roles (round 2)
- **qa-engineer:** AC8-13b (B8) is the empirical proof for SEC-01. It should catch the `.invalid` script request on
  Chromium, Firefox and WebKit with retries 0. If it misses even once at 9aedc13, reopen SEC-01.
- **solution-architect:** the round 1 note stands. AC8-13 is the NFR-04 control for the `strict-dynamic` path, and
  SEC-06 records its window boundary for the threat model.
