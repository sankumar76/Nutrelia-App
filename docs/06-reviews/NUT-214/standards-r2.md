# Review Report — NUT-214 — Standards (re-review, round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (fix pass) |
| Base…branch | `7895979..origin/test/NUT-214-c83-tripwire-v1023` (PR #127) |
| Commit reviewed | ca4937c9a3abca732a535d88cba2823a7d1c22d8 |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All eight round-1 Minor findings are resolved. STD-01 and STD-02 are in architecture v1.0.24 (docs sync #134). STD-03 to STD-08 are fixed in code at the cited lines. STD-09 is an action for the squash step and is still open. The fix pass adds no new Minor, Major or Critical finding. The diff stays under `tests/` and `docs/` (no `src/`, `package.json` or lockfile change); the largest touched test file is 352 lines (`c82-getenv.test.ts`), under the 400 limit. Two residual Info items remain (copies in QA's black-box acceptance files, which round 1 already treated as deliberate).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 (STD-09 open, R2-01, R2-02) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint, type-check, format | Not re-run by me (brief: read-only, no builds). The orchestrator reports the locked `npm run lint` and `npx tsc --noEmit` green at ca4937c. | accepted as reported |
| Dead code / debug / TODO | grep of added lines in `7895979..ca4937c` for TODO, FIXME, debugger, `console.`, `eslint-disable`, `@ts-`, `as any`, `it.fails`, `.only(` | none (one `console.error` is text inside a fixture string at `sentry-contract-env.test.ts:91`, as in round 1; the only `it.fails` was removed from `c83-qa.test.ts`) |
| Scope | `git diff --name-only 7895979..ca4937c` outside `tests/` and `docs/` | 0 files |
| Size | `wc -l` on touched test files | max 352 lines |
| Complexity | Hand count on the new or changed functions (no ESLint run): `writtenThrough` now about 7, `stripped` 6, `memberOf` 4, `isGlobalObject` 4, `isAssignedTo` unchanged shape (loop header only). `declares` (14) and `destructuring` (13) are unchanged and now justified inline. | no new function over 10 |

## Round-1 findings: status
| ID | Round-1 sev | Status | Evidence |
|----|-------------|--------|----------|
| STD-01 | Minor | **Resolved** (architect, docs) | `docs/04-architecture/architecture.md` v1.0.24 changelog (line 5) "STD-01: §8 T4 lists seven reason labels"; the rule text at line 1256-1257 names STATIC, PLACEMENT and NOT_BOOT. |
| STD-02 | Minor | **Resolved** (architect, docs) | `architecture.md:2410-2431` lists `sentry-contract-const.test.ts`, `sentry-contract-process.test.ts`, `sentry-boot-names.ts`, `sentry-boot-process.ts`; line 2419 says "fourteen files"; changelog line 5 "STD-02". |
| STD-03 | Minor | **Resolved** | `INIT_IMPORT`, `EARLY_RETURN_GUARD` and `registerFixture` now live in `tests/support/sentry-fixtures.ts:66-80`. Used in `sentry-contract-const.test.ts:10-16,34`, `sentry-contract-env.test.ts:6-13,32,38`, `sentry-contract-process.test.ts:11-18,27,33`, `sentry-contract-guard.test.ts:7,32,36`. The local `IMPORT` and `GUARD` constants and the `boot()` / `early()` header builders are gone from those files. Remaining copies: see R2-01 (Info). |
| STD-04 | Minor | **Resolved** | `lineOfText(fixture, path, needle)` at `sentry-fixtures.ts:82-86`; the hand-written `find(...)?.source ?? ""` lookups are replaced at `sentry-contract-const.test.ts:143`, `-env.test.ts:337`, `-guard.test.ts:233`, `-process.test.ts:167`. `lineOfImport` in `acceptance/nut-211/c82-fixtures.ts` is the one named copy left (QA file, see R2-01). |
| STD-05 | Minor | **Resolved** | `sentry-contract-process.test.ts:2,54` and `sentry-contract-guard.test.ts:2,64` use `readText("src/instrumentation.ts")`; the `\r\n` normalisation is kept at `process.test.ts:54` as asked. `node:fs` and `node:url` imports are gone from both. `c82-guard.test.ts:185` still uses `readFileSync` (QA file, R2-01). |
| STD-06 | Minor | **Resolved** | Both options taken. `writtenThrough` (`sentry-boot-names.ts:64-72`) now tests `PASS_THROUGH.has(parent.kind)` against the `ReadonlySet` at `:32-41` and keeps only the two conditional clauses, so it drops below 10. `declares` (`:7-12`) and `destructuring` (`sentry-boot-env.ts:161-166`) carry an inline "Complexity over 10 is deliberate" justification with the reason (flat fail-closed allow-list). |
| STD-07 | Minor | **Resolved** | `tests/support/sentry-boot.ts:86-88`: `shadowed` is now `bindingProblems`, with both uses renamed. |
| STD-08 | Minor | **Resolved** | `export { REASON };` removed from `c82-fixtures.ts` (it now imports `type Reason` only, line 3, so no unused import; the last lint failure was fixed in ca4937c). The three C82 tests import `REASON` from `../../support/sentry-contract-core`: `c82-boot-modules.test.ts:2`, `c82-getenv.test.ts:2`, `c82-guard.test.ts:4`. No importer of `REASON` from the fixtures file remains. |
| STD-09 | Info | **Not yet resolved** (action at squash, not a code finding) | PR #127 title is `NUT-214: Sentry tripwire C83 rules (test-only)`, which GitHub uses as the default squash subject, and it is not a Conventional Commit. The fix-pass commit `e7df906` subject also says "WIP ... paused for low memory" (non-green checkpoint; harmless under squash). The orchestrator must set the squash subject, for example `test(security): Sentry tripwire C83 rules, reasons asserted on every boot-order case [NUT-214] (#127)`. Note `CLAUDE.md` §7.3 asks for the `<KEY>: <title>` PR title, so the squash message has to be edited at merge, not the PR title. |
| STD-10 | Info | **Resolved** | `isAssignedTo` is a `while (current !== undefined)` loop (`sentry-boot-names.ts:79-80`, advancing at the bottom with `current = writtenThrough(current)`); `bindings()` returns `ReadonlyArray<ts.Node>` (`sentry-boot-process.ts:59`). |
| STD-11 | Info | **No action** | Unchanged, accepted as table-driven `describe` callbacks. |
| STD-12 | Info (praise) | **Still holds** | The new `expectProblem` guard (`sentry-assertions.ts:13-30`) refuses a bare T4 assertion for a labelled problem, which extends the "reason is required" idea to the legacy helper; `BootCase` is now used for the C73 importer and NOT_BOOT tables in `sentry-contract-init.test.ts:114-170` and `sentry-contract-boot.test.ts:187-201`. |

## New findings from the fix pass (diff only)
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| R2-01 | Info | `tests/acceptance/nut-214/c83-qa.test.ts:11-12,19` (`IMPORT`, `GUARD`, own `boot`); `tests/acceptance/nut-211/c82-fixtures.ts:12,38-41` (`IMPORT`, `lineOfImport`); `tests/acceptance/nut-211/c82-guard.test.ts:185-188` (`readFileSync` of `src/instrumentation.ts`); `tests/config/sentry-contract-boot.test.ts:25` (`IMPORT` indented four spaces) | Coding Standards §1 (DRY) | After the shared helpers were added, five copies remain, all in QA's independent acceptance suites or a differently indented literal. Round 1 accepted `c73-*` as deliberately self-contained; the same reasoning covers the QA files. | None now; a change to the import statement would still need hand edits in these files. | No action for #127. If the architect wants it written down, one sentence in §10 that `tests/acceptance/**` is self-contained by design (black-box, independent of `tests/support/` fixtures). Optionally move `boot.test.ts:25` to use `INIT_IMPORT` with `.padStart` or a template in the next touch. |
| R2-02 | Info | `tests/support/sentry-boot-process.ts:5-15` header, `sentry-assertions.ts:13-17` docblock | Coding Standards §6 (comments explain why) | Both comments were extended for v1.0.24 and are accurate. The `process` header now runs as one long run-on sentence of shapes ("also through parentheses, casts, `!` and `globalThis` / `global` chains, v1.0.24") inside a parenthesised list of binding kinds. | Readability only. | None required; if touched again, split the shape list into a bullet-style comment. |

No Blocker, Critical, Major or Minor finding is raised by the fix pass. No `any`, `as`, `!` or `@ts-` was added to production-style test code; the new helpers (`stripped`, `isGlobalObject`, `memberOf`, `registerFixture`, `lineOfText`) are named, typed and documented.

## Issues for other roles
| For | Item |
|-----|------|
| orchestrator | STD-09: set the squash subject to a Conventional Commit with `[NUT-214]` when merging #127. |
| reviewer-quality / reviewer-security | Correctness of the widened `process` rule (SEC-01, QLT-01) and of the `expectProblem` refusal regex (`sentry-assertions.ts:13-30`) is theirs; not assessed here. |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS
- Counts: Blocker 0, Critical 0, Major 0, Minor 0, Info 3 (STD-09 still open for the squash message; R2-01; R2-02). Round-1 Minors STD-01 to STD-08: all resolved.
- Artefacts written/updated: `docs/06-reviews/NUT-214/standards-r2.md`
- Jira / GitHub updates: summary comment on NUT-214 (see below); no inline PR comments (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to record the standards re-review in the story gate once the security and quality re-reviews and QA re-verification are in, and to set the squash message.
