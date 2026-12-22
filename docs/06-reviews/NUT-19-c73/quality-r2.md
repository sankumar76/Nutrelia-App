# Review Report — NUT-19 C73 (PR #110, issue #101) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (fix-pass delta only) |
| Delta | `4348521..e274c0a` (the developer's fix commit, 16 files under `tests/`). `f99460c..e274c0a` also carries master merges. Head 52de70b adds a merge of master 98a79b4, which touches no tripwire file (`git diff --quiet e274c0a 52de70b -- tests/support tests/config/sentry-* tests/acceptance/nut-19`) |
| Commit reviewed | e274c0a (head 52de70b, CI 49701932174 green) |
| Contract | architecture v1.0.20 §8 (55018a5): T4 exclusion list without a test-file filter, SEC-03 boot rule, SEC-04 key allow-list |
| Fix list | `docs/06-reviews/NUT-19-c73/consolidated.md` (08cb6c9) |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
QLT-01 (Major) is fixed the way master preferred: every `.test.` filter is gone. A bare second `init` in `src/lib/monitor.test.helpers.ts`, `src/app/a.test.b/page.ts` or `src/lib/x.test.ts` now fails T4, both on disk and in the fixtures. QLT-02 is fixed: any file that contains a backslash is parsed, so escaped specifiers are seen after decoding. SEC-04 matches v1.0.20 exactly. SEC-03 is built for `src/instrumentation.ts` with 13 must-fail cases.

The QA test edits change only what the v1.0.20 rulings changed, and each one makes a case stricter, never weaker.

Two new Minors are in the SEC-03 check, and both are fail-closed or dormant:
- **QLT-R2-01:** the check refuses the guard style that the real `src/instrumentation.ts` uses today (early return, `process.env["NEXT_RUNTIME"]`). NUT-116 will hit this when it adds the import.
- **QLT-R2-02:** "after `getEnv()`" is matched by name and position only.

One Minor is not code: the PR body's Dev Record is garbled (QLT-R2-03). No Blocker, Critical or Major is open.

| Severity | Open |
|----------|------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 4 (QLT-03 carried, QLT-R2-04..06) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta | `git diff --stat 4348521 e274c0a` | 16 files, all under `tests/`, +765 / −123; no `src/`, config or dependency change |
| Tripwire and QA tests | `npx vitest run tests/config tests/acceptance/nut-19 --maxWorkers=2` (wt-s2-dev1 at 52de70b) | **18 files, 1170 passed, 1 todo**. This includes two untracked QA files that appeared during the review (`c73-boot.test.ts`, `c73-keys.test.ts`), also green |
| Probes | The 10 `tests/support/sentry-*.ts` files at e274c0a (`git show`) and `src/instrumentation.ts` were copied to `.claude/tmp/qlt-c73-r2/` (scratch, D-041 (4)) and run through the main checkout's vitest | R1 to R4 below. The baseline compliant repository returns `[]` |
| PR CI | per the orchestrator brief | 49701932174 green |
| Lint, tsc, full suite, build, e2e | not run (delta re-review) | Dev Record round 2: tsc 0, lint 0, full suite 157 files, 4192 passed |

**Probe results (e274c0a detector)**

| # | Shape | Result |
|---|-------|--------|
| R1 | `readRepository` on disk: a bare `Sentry.init` in `src/lib/monitor.test.helpers.ts`, `src/app/a.test.b/page.ts` or `src/lib/x.test.ts` | Each fails **T4** plus T5/T6 (was `[]` in round 1) |
| R2 | Escaped specifiers: P2b second init, P2c `require` of `setUser`, P3 second importer | **T4** / **T7** / **T4** (all were `[]` in round 1) |
| R3a | The real `src/instrumentation.ts` with `await import("./sentry.server.config")` added after its `try` block | **T4 fails** ("must be in the NEXT_RUNTIME === "nodejs" branch"): QLT-R2-01 |
| R3b | `if (process.env.NEXT_RUNTIME !== "nodejs") return;` then `getEnv()` and the import | **T4 fails**: QLT-R2-01 |
| R3c | `if (process.env["NEXT_RUNTIME"] === "nodejs") { getEnv(); import }` | **T4 fails**: QLT-R2-01 |
| R3d | `try { getEnv(); } catch { console.error(…) }` then the import, in the nodejs branch | `[]`: QLT-R2-02 |
| R3e | A local no-op `const getEnv = () => undefined` | `[]`: QLT-R2-02 |
| R3f | `getEnv()` only inside a nested arrow that is never called | `[]`: QLT-R2-02 |
| R3g | `getEnv()` in an `edge` branch, the import in a later `else if (… === "nodejs")` | `[]`: QLT-R2-02 (the env check never runs on Node) |
| R3h-i | Import before `getEnv()`; import inside a `setTimeout` arrow | T4 fails (correct) |
| R4a | `src/instrumentation-node.ts` `boot()` with the dynamic import, statically imported and called at load by `src/app/layout.ts` | `[]`: the stated limit, moved to C54 (c) (QLT-R2-05) |
| R4b | Both boot modules import the init file | T4 "more than one boot module" (correct) |
| R4c | Stray names: `"@sentry/" + "nextjs"` and `declare module "@sentry/nextjs"` fail T7; prose `"@sentry/nextjs is not installed"` passes; `"@sentry" + "/nextjs"` and `"@sentry/nextjs ".trim()` pass | QLT-R2-04 |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 (= SEC-02, DEF-033) | Major (master) | **Fixed** | `sentry-snapshot.ts`: `TEST_FILE` removed; `NOT_APP_CODE` is exactly `src/generated`, `tests`, `e2e`, matching v1.0.20 T4. `sentry-snapshot.test.ts`: `src/a.test.ts`, `src/lib/x.test.ts`, `src/lib/monitor.test.helpers.ts` and `src/app/a.test.b/page.ts` are "reads" rows, and a disk walk fails T4 on each. Probe R1 confirms. The dormant check on the real repository is still green, with `src/instrumentation.test.ts` now scanned |
| QLT-02 (DEF-033 rest) | Minor | **Fixed** | `sentry-contract-core.ts:51-58`: a backslash makes a file worth parsing. Fixtures cover unicode, hex and line-continuation escapes, an escaped importer, an escaped `require` and an escaped import outside `src/`, plus a clean file with an unrelated escape. Probe R2 confirms |
| QLT-03 | Info | Open (not in the fix list) | `typeof Sentry.init` is still not reported while `typeof init` is. Type position only |
| QLT-04 | Info | **Done** | NUT-116 ordering and S6 ACs: scrum-master comment 15327 (NUT-116 AC-6); F4 code under C54 (c) |
| QLT-05, QLT-06 | Info | n/a | — |

## Findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-R2-01 | Minor | `tests/support/sentry-boot.ts:31-58` (`mentionsRuntime`, `isNodeRuntimeCheck`, `insideNodeBranch`) | v1.0.20 T4 / SEC-03 ("after the `NEXT_RUNTIME === "nodejs"` guard") | The guard is recognised only as an `if (… NEXT_RUNTIME === "nodejs") { … }` **then-branch**, with `NEXT_RUNTIME` as an **identifier**. Today's `src/instrumentation.ts:7` uses an early return, `if (process.env["NEXT_RUNTIME"] !== "nodejs") return;`, with an element access. Both forms are refused (R3a to R3c), so adding the import to the existing `register()` fails T4. The compliant fixtures (`BOOT_BODY`, QA `INSTRUMENTATION`) use a shape the real file does not have | It fails closed, so there is no security impact. But NUT-116's first green run requires rewriting a working boot function. Under that pressure the likely shortcut is to loosen the tripwire. The architecture wording ("after the guard") fits the early return too | Accept `process.env["NEXT_RUNTIME"]` (a string-literal element access) in `mentionsRuntime`. Accept an early-return guard: an earlier statement in the same function body, `if (<runtime> !== "nodejs") return;` (also `!=`, swapped operands), with no `else`. Add a pass case built from the real `src/instrumentation.ts` plus the import, and must-fail cases for `!== "edge"` and for a guard that does not return. If the architect prefers one canonical shape, **scrum-master** writes it into the NUT-116 Dev Context instead |
| QLT-R2-02 | Minor | `tests/support/sentry-boot.ts:66-76` (`calledBefore`) | v1.0.20 T4: "in source order **in that body**, after the statement that calls `getEnv()` (the S6 boot check)" | Any call whose callee is named `getEnv` and that appears earlier anywhere inside the function counts. That includes a nested arrow that never runs (R3f), a sibling `edge` branch that never runs on Node (R3g) and a local no-op `getEnv` (R3e). A `try { getEnv() } catch {}` that swallows the refusal also passes (R3d). The architecture's wording allows that last one, since it constrains only where the import sits | A refused environment can still reach `init`, so this is the bypass SEC-03 exists to stop. It is dormant until NUT-116. The C54 (b) S6 runtime case ("no Sentry client exists after `register()` refuses") would catch R3d, R3e and R3g at run time, provided it drives the real `register()` | Require the `getEnv()` call to be a statement, or the `try` block of a statement, in a **block that encloses the import**, earlier in that block, and not inside a nested function. Require `getEnv` to be bound from `@/server/config/env` (a static import, or destructured from `await import("@/server/config/env")` as the real file does). Add R3e to R3g as must-fail cases. **solution-architect:** rule on whether a catch that does not exit or rethrow is allowed (R3d). Per v1.0.20 this may carry to C54 (c) if not done here |
| QLT-R2-03 | Minor | PR #110 description, "Dev Record, round 2", row 3 (SEC-01) | §7.1: the PR description is the Dev Record, the system of record | The cell's regex `…(/\S*)?$` was followed by a backtick, and the body update treated `` $` `` as a replacement pattern ("text before the match"). A **full copy of the round 1 PR body** was inserted mid-table, and the rest of row 3 ("not the bare prefix, so prose … does not fail", plus the test column) is stranded after it | The round 2 Dev Record is hard to read, and the PR body contains the round 1 text twice. Anyone auditing the SEC-01 deviation from the PR has to dig it out | Developer: rewrite the PR body with the full text (`update_pull_request` / `gh pr edit --body-file`), not a `String.replace` whose replacement contains `$` |
| QLT-R2-04 | Info | `tests/support/sentry-source.ts:109` (`SENTRY_NAME`) | SEC-01 deviation (tighter stray-name pattern) | Accepted: prose is no longer refused, and every name the bare prefix caught in realistic code still fails (`"@sentry/"` prefix concatenation, templates, `createRequire`, ambient modules). Computed specifiers remain undetectable, as stated since round 1 (`"@sentry" + "/nextjs"`). One case only the bare prefix caught: a trailing space, `"@sentry/nextjs ".trim()` | Deliberate obfuscation only | Optional: allow trailing whitespace, `/^@sentry(-internal)?\/[\w.-]*(\/\S*)?\s*$/`. Prose still passes, because it has words after the space |
| QLT-R2-05 | Info | `tests/support/sentry-boot.ts:78-97`; PR body "ruled SEC-03 … Limit" | Deviation: `src/instrumentation-node.ts` checks moved to C54 (c) | Stated in the Dev Record. For the node-only boot module, T4 checks only "a dynamic `import()` inside some function, not in a catch". The guard, the `getEnv()` order and whether `register()` is the only caller are unchecked (R4a: a node module called at load from `src/app/layout.ts` returns `[]`). The file does not exist yet (NUT-116 AC-10) | None today. NUT-116 must not land AC-10 without it | **orchestrator / master:** write this residual by name into the C54 (c) row in `project-state.md` at C73 closure ("instrumentation-node.ts: guard, `getEnv()` order, reached only from `register()`"), together with QLT-R2-01/02 if they are deferred |
| QLT-R2-06 | Info (praise) | `tests/acceptance/nut-19/c73-fixtures.ts`, `c73-init.test.ts`, `c73-options.test.ts`; `sentry-contract-init.ts:48-58, 283-303` | QA tests not weakened; SEC-04 | QA edits: (a) the compliant `INSTRUMENTATION` gains the guard and `getEnv()`, as SEC-03 requires. (b) "static, dynamic or require are fine" became 3 pass cases (dynamic import only) plus 3 **must-fail** cases (static, `require`, module level). (c) "quoted keys accepted" became a **must-fail** case. The `environment`/`release` pass case is kept, and only the "benign extra options" wording went, because the allow-list now forbids extras. No assertion was removed or loosened. The SEC-04 allow-list is exactly the 7 v1.0.20 keys; quoted, numeric and repeated keys fail. The SEC-03 suite has 13 must-fail cases, 3 guard spellings that pass and a node-module pair. The PRF-01 folders are exact root names, with look-alikes deeper in the tree still scanned | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-R2-01
`mentionsRuntime` (`sentry-boot.ts:31`) accepts only `ts.isIdentifier(item) && item.text === "NEXT_RUNTIME"`. Suggested:
```ts
const isRuntimeName = (item: ts.Node): boolean =>
  (ts.isIdentifier(item) || ts.isStringLiteralLike(item)) && item.text === RUNTIME_VARIABLE;
```
Early-return guard (in the function body, before the import):
```ts
function earlyReturnGuard(statement: ts.Statement): boolean {
  return ts.isIfStatement(statement) && statement.elseStatement === undefined &&
    isNotNodeRuntimeCheck(statement.expression) && // `!==` / `!=`, either operand order
    (ts.isReturnStatement(statement.thenStatement) ||
      (ts.isBlock(statement.thenStatement) && statement.thenStatement.statements.length === 1 &&
        ts.isReturnStatement(statement.thenStatement.statements[0]!)));
}
```
Pass case: `readFileSync("src/instrumentation.ts")` with `await import("./sentry.server.config");` added before the closing brace of `register`. It must return `[]` once NUT-116's import is in place.

### QLT-R2-02
Probe sources (each returns `[]` at e274c0a):
```ts
// R3e
const getEnv = () => undefined;
export async function register() { if (process.env.NEXT_RUNTIME === "nodejs") { getEnv(); await import("./sentry.server.config"); } }
// R3g
export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") { getEnv(); }
  else if (process.env.NEXT_RUNTIME === "nodejs") { await import("./sentry.server.config"); }
}
```
</details>

## Reviewer-specific tables

### AC conformance (fix list items 1 to 6 and the v1.0.20 rulings)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| 1 QLT-01: no `.test.` filter; three must-fail paths | `sentry-snapshot.ts:28-44` | `sentry-snapshot.test.ts` reads rows and disk walk | Pass (R1) |
| 2 QLT-02: escaped specifiers parsed | `sentry-contract-core.ts:51-58` | `sentry-contract-init.test.ts` "see through escaped specifiers" | Pass (R2) |
| 3 SEC-01: Sentry names outside a static import fail T7 | `sentry-source.ts:109-151`, `sentry-contract-names.ts:65-74`, `sentry-contract.ts:264` | `sentry-contract-names.test.ts` "outside a static import" (11 fail, 5 pass) | Pass. Tighter-pattern deviation accepted (QLT-R2-04) |
| 4 STD-C73-01: `dataCollectionProblems` split | `sentry-contract-init.ts` `blockProblems` | existing T5 cases | Pass |
| 5 STD-C73-02..05 | fixtures `COMPLIANT_BODY`, `COMPLIANT_CALL`, `INSTRUMENTATION_SOURCE`/`_PATH` | — | Partial, and the skipped items are declared in the Dev Record (standards' call) |
| 6 PRF-01: six root folders | `sentry-snapshot.ts:15-27` | `sentry-snapshot.test.ts` root and deeper look-alikes | Pass |
| v1.0.20 SEC-03: dynamic `import()` in `register()`, nodejs branch, after `getEnv()`, not in a catch; one boot module | `sentry-boot.ts` | `sentry-contract-init.test.ts` "reached only by a dynamic import" | **Pass with QLT-R2-01, QLT-R2-02**; the node-module part is deferred and stated (QLT-R2-05) |
| v1.0.20 SEC-04: top-level key allow-list | `sentry-contract-init.ts:48-58, 283-303` | `sentry-contract-options.test.ts` "top-level keys" (12 fail, 3 pass) | Pass |
| QA tests kept green, changed only where the old behaviour was encoded | `tests/acceptance/nut-19/c73-*` | 18 files green | Pass (QLT-R2-06) |
| Dormant today | `age-gate-redaction.test.ts` | repository check | Pass |

## Issues for other roles
- **developer:** QLT-R2-03 (PR body). QLT-R2-01 and QLT-R2-02 if done in this PR.
- **solution-architect:** QLT-R2-01 (is an early-return guard allowed, or one canonical shape?). QLT-R2-02 (a `getEnv()` catch that does not exit or rethrow).
- **scrum-master:** if QLT-R2-01 is not fixed here, the NUT-116 Dev Context must say that `register()` is restructured to `if (process.env.NEXT_RUNTIME === "nodejs") { …getEnv… await import("./sentry.server.config") }`.
- **orchestrator / master:** QLT-R2-05. Record the C54 (c) residuals by name at C73 closure. Untracked QA files `tests/acceptance/nut-19/c73-boot.test.ts` and `c73-keys.test.ts` are in `wt-s2-dev1`.
