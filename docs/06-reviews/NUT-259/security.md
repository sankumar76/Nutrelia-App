# Review Report — NUT-259 (DEF-047, C128) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master` (`fc49def`) `...test/NUT-259-g02-prefetch-quiet` (PR #175) |
| Commit reviewed | `4cd934e` (fix `da95e23` + merge of `master`) |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change: one file, +6 / −0 (`e2e/nut-15-qa-no-sideways-scroll.spec.ts:8, 155-158, 162`). No `src/`, configuration, CSP, header, dependency or CI change. The change cannot suppress a CSP violation or a page error. It adds no filter, it changes no assertion, and it removes no listener other than its own. It only makes the observation window longer on each of the 16 page loads. No secrets, no real personal data, no new network target. No CSP check in a related spec is touched. One pre-existing Minor in the shared test harness, not introduced here (SEC-01): `watch.violations()` reads the CSP events of the **last** document only. It is a follow-up, not a merge condition.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (pre-existing) |
| Info | 4 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Scope of the diff | `git diff origin/master...4cd934e --stat` / `--name-only` | 1 file, +6 / −0. No `package.json`/lockfile, `src/`, `next.config`, middleware, `playwright.config.ts` or `.github/` change |
| Secret scan (CI) | CI run 53073116059, job `security`, Gitleaks | "no leaks found" (log reports 1 commit scanned) |
| Secret scan (local) | Gitleaks and trufflehog are not installed locally. Instead: `git diff origin/master...4cd934e \| grep -inE "secret\|token\|password\|api[_-]?key\|bearer\|https?://\|@host"` | 0 matches. The diff holds no URL, host, credential or e-mail |
| Filter / suppression scan | the added lines grepped for `filter\|ignore\|allow\|skip\|catch\|.off(\|test.skip/fixme/fail\|expect.soft` | 1 match only: the comment "No page error is filtered." (`:158`) |
| Dependency audit (CI) | `npm audit --audit-level=high`, same run | Passed: 0 high/critical. 7 **moderate** advisories, all pre-existing build-time transitive deps (`glob` via `@sentry/bundler-plugins`, `minimatch`, `@isaacs/nonrecursive-glob-match`). Not changed by this PR, which has no dependency change. CI audit scheduling is already tracked in #182 |
| SAST (CI) | Semgrep 1.188.0, `p/typescript p/react p/nextjs` over `src e2e tests scripts prisma` | 74 rules, 361 files: **0 findings** |
| SAST (local) | Semgrep is not installed locally | CI result used |
| CI on the exact head | `gh run view 53073116059` | `headSha` = `4cd934e`; `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all success |
| Error and CSP capture path | read `tests/acceptance/nut-14/browser.ts:50-91`, `e2e/support/app-ready.ts:52-71`, `e2e/support/qa-shell.ts:14-88` | See "G-02 security-check integrity" below |
| Mutants M1–M3 (page error is still caught) | QA, PR #175 body (not re-run by this reviewer: read-only brief) | 9 of 9 runs failed on the injected error, on 3 engines. M2 shows that the DEF-047 wording itself is not tolerated |

## G-02 security-check integrity
| Question | Evidence | Result |
|----------|----------|--------|
| Is a new filter applied to `watch.logged` or the violations? | The diff adds no code between `watchPage` (`:138`) and the assertions (`:165-179`). The only filters stay as they were: one 404 note per 404 document (`withoutDocument404Notes`) and the DEF-018 Firefox `<script>` warning for a settled same-origin `/_next/static/chunks/` URL (`:166-177`). Neither can match a `[pageerror] …` line or a CSP violation record | No new filter |
| Are the assertions unchanged? | `:165` `subresourceFailures()`, `:178` `notAbortedByUs`, `:179` `watch.violations()`, all `toEqual([])`: not in the diff | Unchanged |
| Can `waitForRequestQuiet` detach or mute a listener? | `app-ready.ts:62/69`: it adds its own `request` handler and `page.off`s that same function reference only. The `console`, `pageerror`, `response` and `requestfailed` listeners are untouched | No |
| Can the 5 s cap hide an error? | When the cap is reached, the helper returns without throwing, and the assertions still run afterwards over the whole run. The wait can only add observed events | No |
| Does the longer wait widen the DEF-018 tolerance? | More prefetches may now finish `200` and enter `settled`. The tolerance still needs a Firefox "Loading failed for the `<script>`" warning for a `/_next/static/chunks/` URL. Before this change both outcomes (aborted and `200`) were already in `settled`, so the tolerated set has the same shape. Fewer own-navigation aborts make the tolerance apply less often, not more | Not widened |
| Any retry, `skip`, `fixme`, `test.fail`, timeout or config change? | None in the diff | None |
| New network targets? | The helper only listens to `request` events. It starts no request and no navigation. The paths are the same four same-origin relative paths as before | None |
| Secrets or personal data? | The fixtures are synthetic: `DIARY = "/diary/2026-11-18"`, `/qa-missing-nut15`, and no user data | None |
| Weakening of CSP checks in related specs? | Only one file changed. `e2e/nut-15-qa-csp-render.spec.ts`, `nut-11-ac8-headers-extended.spec.ts`, `nut-14-design-tokens.spec.ts` and `nut-15-app-shell-layout.spec.ts` are unchanged | None |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor (pre-existing, not in this diff) | `tests/acceptance/nut-14/browser.ts:58-59, 90`; used at `e2e/nut-15-qa-no-sideways-scroll.spec.ts:179` and `e2e/nut-15-qa-csp-render.spec.ts:48` | OWASP A05 / A09; CWE-778 analogue (a detection gap in the CSP regression check) | `window.__qaViolations` lives in the page and is reset on every new document (`addInitScript` sets `[]`). `violations()` evaluates only the document open at assertion time. In G-02, 15 of 16 loads are never read through this path; in the CSP render spec, 8 of 9 loads | A CSP regression on an earlier page (for example a new inline script on `/diary/not-a-date`) is caught only if the engine also emits a console error for it. Whether every engine does so was not verified by this reviewer. The dedicated CSP assertion is weaker than its name suggests | Collect the violations on the Node side so that every document counts (snippet below). Follow-up issue, or add to #174. Not a merge condition for PR #175 |
| SEC-02 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:155-162` | A09 (detection integrity) | "Wait, do not filter" is the secure choice of the two that D-088 allowed. A page-error filter for `?_rsc= … access control checks` could have hidden a real CORS or CSP error with the same wording. M2 confirms that the wording is still reported | Positive | none |
| SEC-03 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:162` | — | The wait makes the window of the last document longer (`/` at the widest width), so more post-hydration events reach `violations()` and `pageerror`. This partly helps SEC-01 for the last page | Positive | none |
| SEC-04 | Info | CI `security` job | A06 | 7 moderate advisories (`glob`, `minimatch`, via `@sentry/*` build plugins) pass `--audit-level=high`. They are pre-existing and unrelated to this PR | Build-time only; no runtime exposure was found by this review | Track with #182, or in a dependency-hygiene item |
| SEC-05 | Info | PR #175 follow-ups | — | The developer notes that the G-02 cases in `nut-15-qa-csp-render.spec.ts` also navigate on without a quiet wait. From a security point of view, a wait there would also lengthen each CSP observation window. Worth doing together with SEC-01 | — | Add to #174 |

<details><summary>SEC-01 code suggestion</summary>

**Current** (`tests/acceptance/nut-14/browser.ts:58-60, 90`)
```ts
await page.addInitScript(() => {
  window.__qaViolations = [];
  document.addEventListener("securitypolicyviolation", (event) => { window.__qaViolations?.push({...}); });
...
violations: () => page.evaluate(() => window.__qaViolations ?? []),
```
**Suggested**: also report each event to the test process, so earlier documents count
```ts
const seen: Violation[] = [];
await page.exposeBinding("__qaReportViolation", (_source, v: Violation) => { seen.push(v); });
await page.addInitScript(() => {
  document.addEventListener("securitypolicyviolation", (event) => {
    const v = { directive: event.violatedDirective, blocked: event.blockedURI,
      tag: event.target instanceof Element ? event.target.tagName : "(document)" };
    window.__qaViolations?.push(v);          // keep for existing callers
    void window.__qaReportViolation?.(v);    // survives navigation
  });
});
...
violations: async () => [...seen],
```
Idea for the QA test: inject one inline `<script>` on the first of the four paths only. G-02 and the CSP render test should then fail. Today they pass on any engine that emits no console message for the violation.
</details>

## Issues for other roles
- **qa-engineer:** SEC-01 / SEC-05. Harness follow-up (Node-side violation collection; quiet wait in the CSP render spec). Suggest adding it to #174 or opening a `follow-up` issue.
- **solution-architect:** none.
