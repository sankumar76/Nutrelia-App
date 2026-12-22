# Review Report — NUT-19 (C54 (a), PR #95) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 |
| Base…branch | `0fb3fa2..ffdad2c` on `test/NUT-19-c54a-sentry-tripwire` (PR #95) |
| Commit reviewed | ffdad2c |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The detector was rewritten from a text scanner into a syntax-tree checker split over three new files (`tests/support/sentry-source.ts`, `tests/support/sentry-contract.ts`, `tests/config/sentry-contract.test.ts`); `age-gate-redaction.test.ts` shrank to a 130-line caller. Test-only: no `src/` change, no new dependency (`typescript` 6.0.3 is already an exact-pinned devDependency), no secret, no `any`, `as` or `!` in the new code. Round 1 findings STD-02 to STD-06 are fixed in substance. No Blocker, Critical or Major finding. The new findings are Minor: two files are over the 400-line limit without an inline justification, helper naming, one duplicated path constant, and a few tests that arrange at collection time or assert several things.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint --no-cache` on the 4 changed files | pass, no output (exit 0), run twice, second time on a tree identical to ffdad2c |
| Format | `npx prettier --check` on the 4 changed files | pass ("All matched files use Prettier code style") |
| Type-check | not run here (tsconfig is `incremental`, `tsc` writes `tsbuildinfo`; read-only). G5 and CI: `tsc` exit 0 | relied on G5 / CI |
| Secrets / deps | diff read; `package.json` and lock file untouched; fixtures use placeholders (`env.sentryDsn`, `11.27.0`) | pass |
| Casts / escapes | grep for ` as `, `!.`, `eslint-disable`, `TODO`, `console.`, `debugger` in the 4 files | none in code (only inside fixture strings) |
| File size (§1, 400) | `wc -l` | `age-gate-redaction.test.ts` 130, `sentry-source.ts` 299, **`sentry-contract.ts` 549, `sentry-contract.test.ts` 581** (STD-R2-01) |
| Function size (§1, 40) | read | all functions ≤ 40 lines (`dataCollectionProblems` is exactly 40); `describe` callbacks are data tables |
| Commit | `git log` | `test(security): ... [NUT-19]`, Conventional Commits with story ID; body maps each fix to its finding |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-R2-01 | Minor | `tests/support/sentry-contract.ts` (549 lines); `tests/config/sentry-contract.test.ts` (581 lines) | §1 (files ≤ 400, justify exceptions inline) | Both files exceed the limit and neither carries a justification. Other test files in the repo are also over 400 (up to 841), so the test file follows precedent. The support module is the first non-test helper above 400 and holds eight rules (T1 to T8) plus their data in one file. | Harder to review and edit rule by rule; later C54 (b) or v12 changes land in a 549-line file. | Cheapest: a one-line justification at the top of each file ("one file per contract so the rules and their fixtures stay in step"). Better: split the helper by rule group, e.g. `sentry-contract.ts` (entry, T1, `problem`), `sentry-contract-init.ts` (T4 to T6), `sentry-contract-names.ts` (T7, T8). Master may accept the test file as-is. |
| STD-R2-02 | Minor | `tests/config/sentry-contract.test.ts:37-63` (`initFile`, `repository`, `withFiles`, `plus`, `source`), `:154,:220,:311,:347,:400,:461,:493,:529` (`dependency`, `browser`, `block`, `body`, `hook`, `elsewhere`, `namespace`, `proof`); `tests/support/sentry-contract.ts:113` (`problem`) | §2 (functions are verbs; names reveal intent) | Fixture builders and the message formatter are named as nouns. `plus` and `source` say nothing about what they build (`source` also clashes with the `SourceFile.source` field); `problem(...)` returns a formatted string, not a problem. | A reader must open each helper to learn what it returns; the call sites `plus(source(...))` read as arithmetic. | Rename: `plus` to `addFiles`, `source` to `makeFile`, `repository` to `makeRepository`, `withFiles` to `repositoryWith`, `problem` to `formatProblem`; likewise `browser`/`hook`/`body`/`block` to `withBrowserFile`/`withBeforeSend`/`withInitExtras`/`withDataCollectionChange`. Mechanical, safe. |
| STD-R2-03 | Minor | `tests/config/age-gate-redaction.test.ts:90`; `tests/config/sentry-contract.test.ts:67`; `tests/support/sentry-contract.ts:67` | §1 (no magic strings; DRY, rule of three) | The path `"tests/integration/sentry-envelope.test.ts"` is a constant in three files under three names (`RUNTIME_PROOF`, `RUNTIME_PROOF_PATH`, `RUNTIME_PROOF_PATH`). In the support module, `"src/"` (`:460`), `"overrides"` (`:179`), `"node_modules/@sentry/"` and `"node_modules/@sentry-internal/"` (`:170`) are inline while sibling prefixes (`COMPONENTS_PREFIX`, `GLOBAL_ERROR_PATH`) are constants; `"init"` is written three times in `sentry-source.ts:152,155,160` and again in `ALLOWED_MEMBERS`. | If the proof file moves (STORY-01.08 owns it), three places must change or the tripwire checks the wrong file while still passing. | `export const RUNTIME_PROOF_PATH` from `sentry-contract.ts` and import it in both test files; add `SOURCE_ROOT = "src/"`, `OVERRIDES_SECTION`, `SENTRY_LOCK_PREFIXES`, `INIT_NAME` in the support modules. The tests may keep their own literals for the fixture texts (an independent oracle is intended). |
| STD-R2-04 | Minor | `tests/config/sentry-contract.test.ts:350-356`; `:558-565`; describe-level fixtures at `:164-212`, `:224-296`, `:358-396`, `:403-440`, `:496-514`, `:531-551` | §6 (AAA; one behaviour per test; deterministic) | (a) The test at `:350` has four assertions over two behaviours (T5 reports spread and cast; T7 reports the name) and builds the same fixture twice. (b) `describe("failure messages")` runs the detector at collection time (`:559`), so a throwing detector fails the file's collection instead of one named test; the same holds for every `expectEveryCaseToFail([...])` table, whose fixtures are built eagerly. (c) `block()` (`:311`) puts an `expect` inside a builder. | A detector regression reports "failed to collect tests" for the whole file rather than the case that broke; (a) names two behaviours under one title. | (a) split into "reports the spread and the cast (T5)" and "reports the forbidden name (T7)". (b) compute `problems` in `beforeAll` or a `function problems()` called in each test; for the tables, pass a builder function (`() => Repository`) instead of a built value. (c) move the `expect(DATA_COLLECTION).toContain(from)` guard into the `it` body. |
| STD-R2-05 | Info | `tests/config/sentry-contract.test.ts:81,83`; `tests/support/sentry-contract.ts:90-99` | §10 (prefer `readonly` / `ReadonlyArray`) | `Case[]` is a mutable parameter type and `S3_NAMES` and `S5_NAMES` are mutable module arrays. All other inputs in the new code are `ReadonlyArray` or `ReadonlySet`. | None in practice. | `ReadonlyArray<Case>`; `const S3_NAMES = [...] as const` (then `S3_NAMES.includes(hit.name)` needs a `ReadonlyArray<string>` widening, e.g. `new Set(S3_NAMES).has(...)`, or leave as is). |
| STD-R2-06 | Info | `tests/support/sentry-source.ts:23,34`; comments citing review IDs (`sentry-source.ts:4`, `sentry-contract.ts:413`, `sentry-contract.test.ts:177,298`) | §8 (public functions documented; comments explain why) | `parseSource` and `lineOf` are exported without a doc line (all other exports have one). Comments and titles cite review and QA identifiers; "probe P5" means the npm alias at `:127` and `:177` but the comment-opener case at `:298` ("probe P5 of NUT-19"). | The two meanings of P5 will confuse a later reader; QA probe numbers only exist in the QA report. | One-line docs on the two functions; cite finding IDs (QLT-03, SEC-05, DEF-028) only, and drop or disambiguate "probe P5" at `:298`. |
| STD-R2-07 | Info | `docs/04-architecture/architecture.md:~995` (tests tree); `tests/config/age-gate-redaction.test.ts:96-102` | §3 (follow the source tree in architecture); §1 (rule of three) | The `tests/support/` line lists `files.ts, seed-scan.ts, intl.ts, render.tsx`; `sentry-contract.ts` and `sentry-source.ts` are new there. Separately, `sourcePaths` is a second directory walker next to `filesUnder`; the pruning (PRF-01) justifies it, and the rule of three is not yet met. | Tree drifts from the repository (minor). | Issue for solution-architect: add the two files to the tree line at the next architecture touch. If a third walker appears, give `filesUnder` an optional skip set instead. |
| STD-R2-08 | Info | worktree `wt-s2-dev1`, `tests/support/sentry-contract.ts:440` | §9 (no unrelated or uncommitted changes), CLAUDE.md rule 8 | During this review, one read of the working tree showed `initCalls(...).slice(0, 1)` inside `initProblems`, a line that is not in ffdad2c. A later read, `git status` and `git diff ffdad2c` were clean, and `src/zz-probe.ts` (round 1 STD-10) is gone. It looks like a negative-control edit that was reverted. Nothing from it is in the commit. Lint and Prettier were re-run on the clean tree. | A leftover edit would silently weaken the "each init on its own" rule (T4). | Orchestrator: confirm `git status` is clean in the dev worktree before merge. No code change. |
| STD-R2-09 | Info | whole diff | §3, §6, §8, §9, §10 | Good practice: the rewrite reads the syntax tree, so comments and strings cannot hide or fake a Sentry call (closes QLT-03, SEC-05); the contract is a pure function over a `Repository` snapshot, so every rule has a failing fixture; rule labels live in one `RULE` object and the tests assert rule plus file, not message text; `recordOf` narrows `unknown` without a cast; named exports only; failure messages point to the contract section and never tell a developer to set `sendDefaultPii`; the limit (source-level, C54 (b) owns the runtime proof) is stated in both headers; PRF-01 pruning is in `sourcePaths` with a comment. | — | None. |

## Cross-references (not standards findings)
- reviewer-quality: `age-gate-redaction.test.ts:126-129` asserts properties of the test file's own `FAILURE_MESSAGE` constant, not of anything the detector produces; the check cannot fail on a detector regression. The detector's own message tests are at `sentry-contract.test.ts:567-580`.
- reviewer-quality: a repeat of round 1 STD-09: `docs/07-qa/test-plan.md` should keep C54 (b) pending. T8 now fails once Sentry exists without `tests/integration/sentry-envelope.test.ts`, which helps, but nothing lists the runtime proof as open today.

## Previous Findings (re-review)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-01 | Minor | Not fixed (accepted) | Branch `test/NUT-19-c54a-sentry-tripwire` unchanged; round 1 asked for no rename. Commit message conforms. |
| STD-02 | Minor | Fixed | `SENTRY_FILE` and `each` no longer exist. Same kind of issue in the new helpers: STD-R2-02. |
| STD-03 | Minor | Fixed | `it.each` tables replace the multi-behaviour tests; one case per row. Residual: STD-R2-04. |
| STD-04 | Minor | Fixed | Messages live in one `RULE` object; tests assert rule and file. Residual duplicate path: STD-R2-03. |
| STD-05 | Minor | Fixed | Inputs are `ReadonlyArray` / `ReadonlySet`. Residual: STD-R2-05 (Info). |
| STD-06 | Minor | Fixed | Doc lines on the detector entry points and key rules; no title near 108 characters. Residual: STD-R2-06 (Info). |
| STD-07 | Info | Done | The detector now lives in `tests/support/` as suggested; it grew to 549 lines (STD-R2-01). |
| STD-08 | Info | Closed | `stripComments` is gone; the syntax tree replaces it. |
| STD-09 | Info | Open (no code) | QA to keep C54 (b) in the pending list. |
| STD-10 | Info | Fixed | `src/zz-probe.ts` is absent and untracked files are none. See STD-R2-08 for a transient edit. |
| STD-11 | Info | Carried | Good practice retained, see STD-R2-09. |

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (Blocker 0, Critical 0, Major 0, Minor 4, Info 5)
- Artefacts written/updated: `docs/06-reviews/NUT-19-c54a/standards-r2.md`
- Jira / GitHub updates: Jira NUT-19 hand-off comment posted; nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator. Standards does not block the story gate. STD-R2-01 to STD-R2-04 are cheap, optional fixes (rename, one exported constant, one justification line, move two fixtures into tests); confirm a clean dev worktree before merge (STD-R2-08).
