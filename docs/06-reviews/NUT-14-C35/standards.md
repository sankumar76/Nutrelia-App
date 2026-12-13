# Review Report — NUT-14-C35 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...fix/NUT-14-c35-e2e-networkidle` (PR #44, GitHub #42) |
| Commit reviewed | `ee13f168e45f7c55573ed8ad35e8e0885443d950` (base `731cac8`) |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change (4 files, +48/-8, no `src/`). It replaces four `networkidle` waits with one shared, documented helper and makes the NUT-12 AC6 teardown null-safe, without touching any assertion. Conforms to Coding Standards §1, §4, §5, §6, §9 and §11; the one commit is Conventional with the story ID, the branch and PR title follow the naming rules. Only Minor and Info items remain: two naming and readability points in the NUT-12 spec, one cast pattern, and PR-body deviations from the template. None blocks merge. Good practice: `try/finally` in `afterAll` so a failing `app.stop()` cannot leak the test database, and a "why" header comment that links C35 and #42.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format (changed files) | `npx prettier --check` on the 4 changed files | Pass |
| Lint (changed files) | `npx eslint --no-cache` on the 4 changed files | Pass, 0 errors, 0 warnings |
| Type-check | `npx tsc --noEmit` not run: `tsconfig.json` sets `incremental: true`, so it would write a build-info file (read-only brief). CI run 48775546465 is `success`, and the PR reports it clean | Relied on CI |
| Build / test suites | Not run (read-only brief) | n/a |
| Secrets / dependencies | Diff has no new dependency, URL or credential; `package.json` and lockfile untouched | Pass |
| Dead code | `grep networkidle e2e tests` leaves only the explanatory comment in `app-ready.ts`; no debug statements, no TODOs, no unused imports | Pass |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `e2e/nut-12-ac6-health.spec.ts:224` | Coding Standards §2 (functions are verbs; names reveal intent) | The accessor `running()` is not a verb phrase and does not say that it throws when `beforeAll` has not completed. | A reader seeing `const { app } = running();` has to open the definition to learn it is a guard. | Rename to `requireRunningInstance()` (or `getStartedInstance()`). Four call sites: lines 243, 248, 264, 291. |
| STD-02 | Minor | `e2e/nut-12-ac6-health.spec.ts:243, 248, 264, 291` | Coding Standards §1 (readability), §2 | `const { app, database } = running();` shadows the module-level `app` and `database` `let` bindings (lines 219-220) in each test. The shadowing is the intended design, but two identically named variables of different types (`App \| undefined` outside, `App` inside) invite using the wrong one in a later edit. | Maintainability. A future test that forgets the destructure compiles and uses the nullable binding. | Name the module-level variables `startedApp` and `startedDatabase`, or the accessor result `instance` (`const instance = requireRunningInstance(); instance.app`). Not worth a rework round on its own. |
| STD-03 | Minor | `e2e/support/app-ready.ts:18` | Coding Standards §10 TypeScript (no `as` casts except on validated data) | `window as unknown as { next?: { version?: string } }` is a double cast. The same pattern already exists in `e2e/nut-11-ac8-headers-extended.spec.ts:172` and 140-231, and the lint rules accept it, so it is consistent with current code. Test-only and read-only, so no security effect. | Standards drift in a new shared file that other specs will copy. `tests/acceptance/nut-14/browser.ts` already uses the cleaner `declare global { interface Window { ... } }` form. | In `app-ready.ts` add `declare global { interface Window { next?: { version?: string } } }` and read `window.next?.version` without a cast. Optional; see STD-06 for the shared-helper angle. |
| STD-04 | Minor | PR #44 body (vs `.github/pull_request_template.md`) | Coding Standards §9; PR template; `jira-github-playbook` §5.2 | The PR body differs from the template in these ways. (a) "Acceptance criteria coverage" uses a "Condition" column and `C35` rather than AC rows, which is acceptable for a condition-driven fix. (b) "Quality loop evidence" merges Format into Lint and omits the "Coverage (changed code)" row. (c) "Findings / defects addressed" is prose, not the Finding/Resolution/Commit/Test table. (d) "Epic" reads `NUT-14 follow-up`, which is not a key. (e) The G6 line drops "standards · quality · performance". (f) Labels are `ai-delivery` and `follow-up`; the playbook gives PRs `ai-delivery` plus a type label, and `follow-up` is the issue label. | Weakens the audit trail the Dev Record is meant to provide. Low risk for a 4-file test fix. | Edit the PR body: add Format and Coverage rows ("n/a, test-only; no `src/` lines"), turn the findings line into the table row (#42, commit `ee13f16`), put the real epic key in the header. Optionally swap `follow-up` for a type label. |
| STD-05 | Info | `e2e/nut-11-ac8-headers-extended.spec.ts`, `e2e/nut-12-ac6-health.spec.ts`, `e2e/support/app-ready.ts` | CLAUDE.md §2 (ownership); Coding Standards §9 | The "Writes to" table gives `developer` `src/**` and `tests/**`, and `qa-engineer` `e2e/**`. This commit edits QA-owned spec files and adds `e2e/support/app-ready.ts`. The `nut-11-ac8-headers-extended` header says QA never edits `security-headers.spec.ts`, which fits cross-editing under C35. | Governance only. The change is limited to wait and teardown mechanics, and the PR states "no assertion changed". | Master or the orchestrator confirms in the gate record that C35 authorised developer edits under `e2e/`. QA should still re-verify, as the PR says. |
| STD-06 | Info | `e2e/support/app-ready.ts:14` and `tests/acceptance/nut-14/browser.ts:188` | Coding Standards §1 (DRY vs the wrong abstraction; rule of three) | Two helpers now wait for hydration by different markers: `waitForAppReady` (`__reactFiber$` on any node plus `window.next`) and `waitForHydration` (`__reactProps$` on a `button`). Only two copies, and the PR explains why the QA-owned file was not reused (404 page has no buttons). | Divergence risk if one is changed later. | Add a one-line comment in each helper pointing to the other, or consolidate in a follow-up when a third caller appears. No action needed for this PR. |
| STD-07 | Info | `e2e/support/app-ready.ts:3-13` | Coding Standards §8 (comments explain why; doc comments on public functions) | Good practice. The header explains why `networkidle` was replaced, and the JSDoc states what the helper waits for and why it works on the 404 page. The NUT-12 comment at lines 217-218 does the same for the nullable bindings. | None. | None. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01 / STD-02
**Current** (`e2e/nut-12-ac6-health.spec.ts:219-226, 248`)
```ts
let database: TestDatabase | undefined;
let app: App | undefined;
...
function running(): { database: TestDatabase; app: App } { ... }
...
const { app, database } = running();
```
**Suggested**
```ts
let startedDatabase: TestDatabase | undefined;
let startedApp: App | undefined;
...
function requireRunningInstance(): { database: TestDatabase; app: App } {
  if (startedDatabase === undefined || startedApp === undefined)
    throw new Error("beforeAll did not complete");
  return { database: startedDatabase, app: startedApp };
}
...
const { app, database } = requireRunningInstance(); // no shadowing
```
`afterAll` then uses `startedApp?.stop()` and `startedDatabase?.drop()`.

### STD-03
**Suggested** (`e2e/support/app-ready.ts`)
```ts
declare global {
  interface Window {
    next?: { version?: string };
  }
}
...
() => window.next?.version !== undefined && [...]
```
Check that this does not clash with the `Window` augmentation in `tests/acceptance/nut-14/browser.ts`. Interface merging allows it, since the properties differ.
</details>

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 4, Info 3)
- Artefacts written/updated: `docs/06-reviews/NUT-14-C35/standards.md` (not committed)
- Jira / GitHub updates: no GitHub posting (`PR_REVIEW_STYLE = summary`; the orchestrator consolidates). Jira NUT-14 hand-off comment: see the final response.
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator. Consolidate with the other reviews and QA; STD-01 to STD-04 are optional, cheap fixes that can ride along with any other change.
