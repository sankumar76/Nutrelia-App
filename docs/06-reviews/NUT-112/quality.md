# Review Report — NUT-112 (DEF-025, fix-forward for NUT-16) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-112-global-setup-browser` (PR #90) |
| Commit reviewed | 7c62468 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix is correct and as small as it can be. Global setup now launches the first project's browser, read from `use.defaultBrowserType`. Every CI combination resolves to the browser that the job installed, and local behaviour does not change. The new unit test fails against the old hard-coded `chromium.launch()`. It is the only check on a pull request that guards the Firefox and WebKit jobs. One cheap improvement to the test (QLT-01). The other items are notes.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| New and related unit tests | `npx vitest run tests/e2e-harness` (worktree wt-fix-m4, 7c62468) | 3 files, 26 tests passed (9.7 s) |
| Red against old code | Planned to run the new test against `origin/master:e2e/global-setup.ts` in a scratch copy | **Not run: permission denied.** I did not try another way. The result below comes from reading the code (see QLT-05) |
| Playwright facts | Read `@playwright/test` 1.65.2 in node_modules | `devices["Desktop Chrome"/"Desktop Firefox"/"Desktop Safari"].defaultBrowserType` = `chromium`/`firefox`/`webkit`, with no `channel`. A config with `projects: []` resolves to zero projects (no default project is added) |
| PR CI | `gh pr checks 90` | quality pass, security pass, e2e (chromium) pending when I checked |
| Full `npm test`, e2e | not run by reviewer | Developer evidence is in the PR body. I did not run e2e, so I did not need the free-memory check or the lock |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| Firefox and WebKit jobs get past global setup with only their own browser installed | `e2e/global-setup.ts:20-21` | `global-setup-browser.test.ts:58-67` (firefox, webkit cases), plus the developer's local runs with only Firefox or only WebKit installed. The real proof is the next master push run | Met (pending master-run confirmation, owned by QA) |
| A PR (Chromium-only CI) fails if setup hard-codes one browser again | same | `global-setup-browser.test.ts:58-67`. A hard-coded browser fails 2 of the 3 cases (QLT-05) | Met |
| Chromium job and local runs unchanged | same, and `playwright.config.ts:33-49` (not changed) | `:69-74` fallback, `:84-90` local all-browsers order, the Chromium case | Met. The PR-CI env pair is not asserted directly (QLT-01) |

### Env combinations (playwright.config.ts:6-9, 36-43, and ci.yml:97, 116-117)
| E2E_ALL_BROWSERS | E2E_BROWSER | projects | Setup launches | Where it occurs |
|---|---|---|---|---|
| unset or false | unset or "" | [chromium] | chromium | local default |
| false | chromium | [chromium] | chromium | PR CI |
| true | chromium / firefox / webkit | [that one] | that one | master push, one job per browser |
| true | unset or "" | [chromium, firefox, webkit] | chromium (state shared by all three) | local full run |
| false | firefox / webkit / typo | [] | throws "no baseURL" (behaviour from before this PR) | never in CI. See QLT-02 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | tests/e2e-harness/global-setup-browser.test.ts:42-46, 78-90 | AC2 / test adequacy | The two describes test the two halves on their own. The first gives setup a hand-made `defaultBrowserType`. The second checks project **names**. Nothing asserts that the project `E2E_BROWSER=x` leaves has `use.defaultBrowserType === x`, and that link is what the fix relies on. The PR-CI pair (`E2E_ALL_BROWSERS=false`, `E2E_BROWSER=chromium`) is also not asserted | Suppose someone renames a project, or builds one from a device or `use` whose type differs from its name, or drops `...devices[...]`. Both describes stay green while the Firefox or WebKit master job breaks again, and only a master push would show it | Return the browser type as well as the name, and add the PR pair: `.map(({ name, use }) => [name, use?.defaultBrowserType])`, expect `[[browser, browser]]`. Add `it("PR CI: chromium only", …)` with `{ E2E_ALL_BROWSERS: "false", E2E_BROWSER: "chromium" }` → `[["chromium","chromium"]]` |
| QLT-02 | Info | e2e/global-setup.ts:18-19 (cause: playwright.config.ts:43) | Error clarity (existed before this PR) | If `E2E_BROWSER` names a browser that the project list does not contain (`E2E_ALL_BROWSERS` not `true`, or a typo), the list is `[]` and setup throws "The Playwright config has no baseURL." That message points at the wrong cause | Only a developer is affected, by a confusing message. CI never sets this pair | Follow-up (not for this PR): make `playwright.config.ts` throw `E2E_BROWSER=<x> selects no project` when the filter leaves nothing |
| QLT-03 | Info | e2e/global-setup.ts:20 | Design | `?? "chromium"` is a silent fallback. Today it cannot be reached, because every project spreads a `devices[...]` entry. If a project without a browser type (an API-only or "setup" project) were ever placed first, a Firefox or WebKit job would fall back to Chromium. It would then fail exactly as DEF-025 did, but QLT-01's extra assertion would catch it on the PR | None today | Accept as written. The fallback keeps the local default, and the test at `:69-74` documents it |
| QLT-04 | Info | e2e/global-setup.ts:13-15 | Design / documented deviation | A local `--project=firefox` run with `E2E_ALL_BROWSERS=true` still registers with Chromium, because Playwright passes the unfiltered `config.projects` to global setup. The PR's "Decisions" section states this on purpose | Only a developer machine without Chromium is affected. The standard local setup installs all three browsers | None. The doc comment explains why the first project is used |
| QLT-05 | Info | e2e/global-setup.ts:21; tests/e2e-harness/global-setup-browser.test.ts:58-67 | Praise / test can fail | Read against the old code: `chromium.launch()` meets a mock that rejects with `NOT_INSTALLED`. The firefox and webkit cases then fail on both `rejects.toThrow("reached")` and the call counts. Any other single hard-coded browser fails the other two cases. Setup state is still valid for the other browsers. Each CI job registers with its own browser, on its own runner, and keeps `E2E_SETUP_USERNAME` in its own process. A local full run reuses the Chromium cookie, as before. Specs assert `secure: false` (nut-17-auth-surface.spec.ts:113), and WebKit already registers through the form in nut-17-register and nut-19 specs on master runs. `try/finally` still closes the browser when the launch succeeds and registration then fails | n/a | n/a |

<details><summary>QLT-01 suggested test change</summary>

**Current** (`:42-46`)
```ts
return (config.projects ?? []).map(({ name }) => name ?? "");
```
**Suggested**
```ts
return (config.projects ?? []).map(({ name, use }) => [name, use?.defaultBrowserType]);
// E2E_BROWSER=x  → toEqual([[x, x]])
// PR CI          → { E2E_ALL_BROWSERS: "false", E2E_BROWSER: "chromium" } → [["chromium", "chromium"]]
```
</details>

## Cross-references
- Standards, performance and security are out of scope here. This PR adds no performance concern: one browser launch per run, as before.
