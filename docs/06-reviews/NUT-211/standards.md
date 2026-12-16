# Review Report — NUT-211 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...test/NUT-211-c82-tripwire-v1021` (PR #120) |
| Commit reviewed | dbb21664c53b013a59fcf2b7e160fbeb473281ba |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only change (12 files under `tests/`, nothing in `src/`, no dependency or lockfile change). All tooling gates are green, no file exceeds 400 lines (largest 319), and STD-C73-13 (the 465-line `sentry-contract-init.test.ts`) is fixed (now 306 lines). The new support modules are small, documented with the rule they implement, and typed without `any`, `as` or `!`. Three Minor findings (undocumented complexity over 10 in three helpers, a wrong comment, duplicated assertion helpers) and four Info items; none blocks merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format | `npx prettier --check <12 changed files>` | pass |
| Lint | `npx eslint <12 changed files>` (project config; full lint not run, memory limit) | 0 errors, 0 warnings |
| Type-check | `npx tsc --noEmit --incremental false` | exit 0 |
| Complexity / size (ad hoc, not in project config) | `npx eslint --rule complexity=10, max-lines-per-function=40, max-lines=400 <12 files>` | 3 functions over 10 (STD-C82-01); no file over 400; only `describe` data-table callbacks over 40 lines (see Info STD-C82-05) |
| Complexity precedent | same rule on `tests/support`, `src/lib`, `src/server` | only 1 other hit, pre-existing: `sentryImports` 11 in `sentry-source.ts:186` |
| Dead code / debug / TODO / secrets | grep of added lines for TODO, FIXME, console.log, debugger, key, secret, password, token, dsn | none (the `dsn` hit is a moved placeholder fixture string) |
| Scope | `git diff --name-only` outside `tests/` | 0 files |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-C82-01 | Minor | `tests/support/sentry-boot-env.ts:52` (`checkCall`, 12), `:124` (`declares`, 14), `:173` (`destructuring`, 12) | Coding Standards §1 (cyclomatic complexity ≤ 10, justify exceptions inline) | Three new functions exceed 10 and carry no inline justification. The project ESLint config has no `complexity` rule, so CI does not flag them. | A reader cannot tell whether the long `&&`/`\|\|` chains are deliberate. Each extra clause in a security tripwire is a place to misread a fail-closed condition. | Cheapest: add a one-line comment above each (for example "flat chain of type guards; one clause per accepted syntax, split would hide the allow-list"). Better for `declares`: a `const DECLARATION_GUARDS: ReadonlyArray<(n: ts.Node) => boolean>` of the 13 `ts.isX` predicates and `GUARDS.some((is) => is(parent)) && "name" in parent && parent.name === identifier`. For `destructuring`, split the shape test (pattern, declaration, statement) from the key test (not rest, no initializer, key is `getEnv`). |
| STD-C82-02 | Minor | `tests/config/sentry-contract-guard.test.ts:218-219` | §8 (comments explain why and are correct) | The comment says "Line 1 is the getEnv import, then register(), getEnv(); the import is the fifth statement line". The import is on line 6 of the module (1 import, 2 `register()`, 3 `getEnv();`, 4 blank entry, 5 guard, 6 `await import`), and "fifth statement line" matches neither count. The empty-string entry on line 218 also yields a whitespace-only line with no stated purpose. | A misleading comment on the one test that pins the line number. The test passes because it computes the line, but the next editor will trust the comment. | Replace with "The line is computed from the source, not hard-coded", or drop the comment. Remove the `""` entry or say why a blank line is there (for example "a blank line proves the line number counts them"). |
| STD-C82-03 | Minor | `sentry-contract-guard.test.ts:216-231`, `sentry-contract-env.test.ts:306-319`, `sentry-contract-boot.test.ts:112-113`, `c73-boot.test.ts:27-34`; `IMPORT` constant at `guard.test.ts:14`, `env.test.ts:17`, `boot.test.ts:20`, `c73-boot.test.ts:25` | §1 (DRY; rule of three) | The AC-10 assertion (find the import's line, build the `^T4 .*src/instrumentation\.ts:<line>: .*section 8 T4 \(v1\.0\.21\)` regex) is written out twice in full and a third and fourth time as a regex variant. The dynamic-import statement is redefined four times, once with different indentation. | Three copies is the point where the rule says to extract. If the message format moves (for example `T4_V1021` wording), several places change by hand. | Add `expectProblemAtImport(problems, path)` (or similar) to `tests/support/sentry-assertions.ts` and use it in the guard, env and boot tests; export one `INIT_IMPORT` from `tests/support/sentry-fixtures.ts`. Keep `c73-*` self-contained: it is the deliberate black-box suite, so its copy is acceptable. |
| STD-C82-04 | Info | `tests/config/sentry-contract-boot.test.ts:133` | §3 (structure), §2 (names reveal intent) | The describe "T4 and T7 see through escaped specifiers (QLT-02)" has T5 and T7 cases and is not about boot order, but sits in a file named `sentry-contract-boot`. AC-9 named this describe for the move, so the placement follows the AC. | A future reader looking for escaped-specifier tests will not look in a "boot" file. | When the architect updates the tests tree (see the PR's note), list this describe under the boot file or give it its own small file (`sentry-contract-escapes.test.ts`, about 55 lines). Not needed for merge. |
| STD-C82-05 | Info | `sentry-contract-env.test.ts:297`; `sentry-contract-guard.test.ts:22`; `describe` callbacks across the new test files | §10 TypeScript (`ReadonlyArray`), §1 (≤ 40 lines) | (1) Line 297 builds a string with `+` while the rest of the file uses template literals. (2) `register = (...lines: string[])` takes a mutable array type; `ReadonlyArray<string>` is the standard and is used elsewhere in the same PR. (3) Several `describe` callbacks are 100 lines or more. They are `it.each` / `expectEveryCaseToFail` data tables with no logic, the same shape as the existing `sentry-contract-init.test.ts` and `c73-*` files, so they are not counted as a violation. | Style consistency only. | Use `` `if (ready) {\n    ${DESTRUCTURED}\n  }` `` and `...lines: ReadonlyArray<string>` if touching the lines again. |
| STD-C82-06 | Info | PR branch `test/NUT-211-c82-tripwire-v1021`; commit body | §9 (branch names, commit text) | `test/<id>-...` is not one of the two prefixes in §9 (`feat/`, `fix/`). It has precedent in #110, #95 and #78, and the title and commit subject do follow Conventional Commits with the story ID. The commit body says "465 to 304 and 172 lines"; the files are 306 and 184 (the PR body is correct). | None for merge: the squash commit takes the PR title. Minor drift between standards and practice. | Owner of the standards (solution-architect): add `test/<id>-short-name` to §9. Developer: use the PR body's figures if the commit text is reused. |
| STD-C82-07 | Info (praise) | `sentry-boot-guard.ts`, `sentry-boot-env.ts`, `sentry-boot.ts` | §1, §8 | Each support module opens with a comment naming the architecture rule and version it implements (section 8 T4, v1.0.21), the accepted shapes and the fail-closed default; error messages cite the same section through one constant (`T4_V1021`). `sentry-boot.ts` went from 130 to 71 lines; the 465-line file is split with no test deleted. | | Keep this pattern for the NUT-116 additions. |

<details><summary>Detailed notes</summary>

### STD-C82-01
Complexity as counted by ESLint's `complexity` rule at threshold 10: `checkCall` 12, `declares` 14, `destructuring` 12. The only other hit in `tests/support`, `src/lib` and `src/server` is `sentryImports` (11, `sentry-source.ts:186`, not in this diff), so the new code is the main source of overruns. Because the rule is not in `eslint.config.mjs`, adding the justification comments is the minimum; enabling `complexity: ["warn", 10]` is a separate decision for the architect.

**Suggested shape for `declares`**
```ts
const DECLARATION_PARENTS: ReadonlyArray<(node: ts.Node) => node is ts.Node & { name?: ts.Node }> = [
  ts.isFunctionDeclaration, ts.isFunctionExpression, ts.isClassDeclaration, /* ... */
];
function declares(identifier: ts.Identifier): boolean {
  const parent = identifier.parent;
  return DECLARATION_PARENTS.some((is) => is(parent)) && parent.name === identifier;
}
```
(Typing the predicate list needs care under `strict-type-checked`; a justification comment is the lower-risk fix.)
</details>

## Previous Findings (carried from NUT-19 round, in scope for this PR)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-C73-13 | Major (465-line file, limit 400) | Fixed | `sentry-contract-init.test.ts` is 306 lines; new files 184, 232, 319; support files 71, 122, 234. All under 400. |
| STD-C73-14 to 16 | | Out of scope | Tracked in tech-debt #119 (D-046 (3)). |

## Cross-references
- Test adequacy of the new must-fail fixtures, and the mutation checks the developer could not run (scratch copy denied): reviewer-quality and qa-engineer.
- The `getEnv` and guard rules as a security control (SEC-R2-01, SEC-R2-02): reviewer-security.
- Architecture section 10 tests tree needs the five new files listed (raised by the developer; owner solution-architect). No test reads the tree.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 3, Info 4)
- Artefacts written/updated: `docs/06-reviews/NUT-211/standards.md`
- Jira / GitHub updates: summary comment on NUT-211; no PR comments (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate with the other reviews and QA
