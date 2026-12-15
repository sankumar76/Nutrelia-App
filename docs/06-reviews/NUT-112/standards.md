# Review Report — NUT-112 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-112-global-setup-browser` (PR #90) |
| Commit reviewed | 7c62468 |
| Date | 2026-12-15 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
A small, well-scoped Sev-2 fix-forward (DEF-025): `e2e/global-setup.ts` now launches the browser of the first project instead of a hard-coded Chromium, and a new Vitest harness test pins it. The change follows the standards: branch, Conventional Commit with the Jira key, doc comment that explains why, no new dependency, no secrets, no dead code, and lint, Prettier and type-check are clean. Only two Minor readability and convention points and a few Info notes; none block the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| ESLint (changed files) | `npx eslint e2e/global-setup.ts tests/e2e-harness/global-setup-browser.test.ts` | exit 0, no errors or warnings |
| Prettier (changed files) | `npx prettier --check e2e/global-setup.ts tests/e2e-harness/global-setup-browser.test.ts` | exit 0, all files formatted |
| Type-check | `npx tsc --noEmit` | exit 0, no errors |
| Build / e2e / tests | not run (review constraint); PR Dev Record reports lint, tsc, `npx vitest run tests/e2e-harness` (26 passed) | not independently verified |
| Secret / dependency scan | no scanner run; diff touches no manifest or lockfile, and contains no credentials (one loopback URL `http://localhost:3100` in a test config) | clean by inspection |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | Minor | `e2e/global-setup.ts:20-21` | Coding Standards §1 (readability over cleverness, no magic strings), §2 | The browser lookup is an object literal built inline and awaited in the same expression (`await { chromium, firefox, webkit }[browserName].launch()`), and `"chromium"` is a bare fallback string. `config.projects[0]` is also read twice (lines 18 and 20). | Dense one-liner that is easy to misread; the lookup table and the default have no names. Cost is low, but this is the line the next person debugging a CI browser failure will read. | Name the table and the default, and read the project once (snippet below). |
| STD-02 | Minor | `tests/e2e-harness/global-setup-browser.test.ts:33` | Coding Standards §10 TypeScript (no `as` casts except on validated data) | `as unknown as FullConfig` is a double cast. It is confined to one helper and has a comment saying why (FullConfig has dozens of fields setup never reads), and the repo has the same pattern in other tests (`tests/acceptance/nut-14/bridge-failsafe.test.ts:80`), so this is a known, justified exception rather than a slip. | Rule is stated without a test exception; a reader auditing §10 will flag it. | Either accept as is (record the exception), or avoid the double cast by building the fixture from a typed partial, e.g. `const config: Pick<FullConfig, "projects"> = ...` and having `globalSetup` accept `Pick<FullConfig, "projects">` (smallest change: widen the parameter type only, no behaviour change). |
| STD-03 | Info | `tests/e2e-harness/global-setup-browser.test.ts:56-76` | Coding Standards §6 (test naming, AAA) | Test names are plain phrases (`"%s job: launches only its own browser"`) rather than `should_<behaviour>_when_<condition>`. They match the sibling harness test `tests/e2e-harness/ci-browsers.test.ts` and read as sentences in the Vitest output, so convention within the folder wins. | None. | No change; if §6 is meant literally for harness tests, amend the standard rather than this PR. |
| STD-04 | Info | `README.md:168` | Coding Standards §8 (docs updated when behaviour changes) | The only README mention of `e2e/global-setup.ts` describes the saved session and the synthetic user, which is still accurate. The browser choice is documented in the `globalSetup` doc comment (`e2e/global-setup.ts:9-16`), which is the right place. | None. | No change needed. |
| STD-05 | Info | whole PR | Coding Standards §9, §5, §6 | Good practice worth keeping: branch `fix/NUT-112-global-setup-browser` and commit `fix(e2e): global setup launches the browser of the job [NUT-112]` follow §9 and the CLAUDE.md naming rules; one logical change in one commit; no new dependency; the doc comment explains why (a CI job installs only its own browser) not what; the regression test is deterministic, makes no network call (browser launch is mocked), restores env stubs in `afterEach` and resets mocks in `beforeEach`, and a comment explains why a PR cannot catch this otherwise. | n/a | n/a |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`e2e/global-setup.ts:18-21`)
```ts
const baseURL = config.projects[0]?.use.baseURL;
if (baseURL === undefined) throw new Error("The Playwright config has no baseURL.");
const browserName = config.projects[0]?.use.defaultBrowserType ?? "chromium";
const browser = await { chromium, firefox, webkit }[browserName].launch();
```
**Suggested**
```ts
// Module scope, above globalSetup:
const BROWSER_TYPES = { chromium, firefox, webkit } as const;
const DEFAULT_BROWSER = "chromium";

// Inside globalSetup:
const use = config.projects[0]?.use;
const baseURL = use?.baseURL;
if (baseURL === undefined) throw new Error("The Playwright config has no baseURL.");
const browser = await BROWSER_TYPES[use?.defaultBrowserType ?? DEFAULT_BROWSER].launch();
```
Behaviour is identical (same error message, same fallback, same single launch). `defaultBrowserType` is typed as the `"chromium" | "firefox" | "webkit"` union, so the index stays type-safe without a cast. This snippet was not compiled by the reviewer; re-run `npx tsc --noEmit` and `npx vitest run tests/e2e-harness` after the change (the existing cases cover it).

### Out of lane (cross-references, not findings)
- Test adequacy and the `vi.resetModules()` / cached `playwright.config` import ordering inside `projectNamesFor`: reviewer-quality.
- The `export default` in `e2e/global-setup.ts` is required by Playwright's `globalSetup` option and pre-dates this diff; not raised.
- Security hygiene: nothing in this diff handles input, secrets or dependencies; in-depth review belongs to reviewer-security.
</details>

## Previous Findings (re-review only)
n/a (round 1)
