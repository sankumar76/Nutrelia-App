# Review Report — NUT-214 — Security (re-review)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (fix pass) |
| Base…branch | `7895979..origin/test/NUT-214-c83-tripwire-v1023` (PR #127) |
| Commit reviewed | `ca4937c` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
SEC-01 is **resolved**. The member-write target is now normalised before the `globalThis` / `global` test, so every
cast, paren, `!` and chain spelling from round 1 fails with PROCESS. Eight must-fail cases cover it, each at module level
and in `register()`, and QA's three DEF-037 cases moved from `it.fails` to `it`. The forms that stay out of the rule match
architecture §8 T4 v1.0.24: an alias, a computed key, and `Object.defineProperty` / `Object.assign` / `Reflect.set`. The
SEC-02 run-time condition on NUT-116 T7 backs them. I found one new Minor item while tracing the write side.
`isAssignedTo` looks through `as`, `satisfies`, `!` and parentheses, but not through a `<T>` cast **around the written
target** (SEC-R2-01). This adds nothing beyond the accepted residual, and the SEC-02 backstop catches it. The diff has
no secrets, no `src/` change and no dependency change.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat 7895979..origin/test/NUT-214-c83-tripwire-v1023` | 20 files: `tests/**` and docs only (architecture v1.0.24 comes from the master merge 68d570b, the QA report and DEF-039 from a9eba13). No `src/`, config, workflow, `package*.json` or lockfile change |
| Code-path trace (by reading, no probes per brief) | `sentry-boot-process.ts:22-65`, `sentry-boot-names.ts:33-97` at `ca4937c` | See the table under SEC-01 |
| ESLint cast style | `git show …:eslint.config.mjs \| grep consistent-type-assertions` | Not set. `strictTypeChecked` does not include it, so `<T>x` casts pass lint in `.ts` files. `parseSource` parses `.ts` as `ScriptKind.TS`, where angle-bracket casts are legal (`sentry-source.ts:26-32`) |
| CI on head | `gh pr view 127 --json statusCheckRollup` | quality, security, e2e 1/2 and 2/2 SUCCESS |
| Secret scan | gitleaks / trufflehog not installed; `git diff 7895979..… \| grep '^+' \| grep -iE "dsn\|https?://…@\|api.?key\|secret\|password\|ghp_\|AKIA\|PRIVATE KEY\|eyJ…"` | No hits. Fixtures are synthetic |
| Dependency audit | n/a | No dependency or lockfile change |

## Prior findings
| ID | Round-1 severity | Status | Evidence |
|----|------------------|--------|----------|
| SEC-01 | Minor | **Resolved** | `tests/support/sentry-boot-process.ts:22-30`: `stripped` removes parentheses, `as`, `satisfies`, `!` and `<T>`. `:33-41`: `isGlobalObject` accepts `globalThis` / `global` or a property chain of them, and strips each link. `:44-56`: `memberOf` + `isGlobalMember` apply this to both `x.process` and `x["process"]`. Tests: `tests/config/sentry-contract-process.test.ts:138-162` (8 shapes × `both`, reason PROCESS); `tests/acceptance/nut-214/c83-qa.test.ts:265-276` (`it.fails` → `it`) |
| SEC-02 | Info (ruling + condition) | **Closed for #127** | Architecture §8 T4 v1.0.24 records the residual and its rationale, plus the binding condition for NUT-116 T7 (stub `process.exit` first, then identity, called with `1`, no client). It also adopts `"no-eval": "error"`, which lands with NUT-116. Verify it there, not here |
| SEC-03, SEC-04 | Info | No change | `sentry-boot-env.ts` changed only in a comment (STD-06) |

### SEC-01: round-1 spellings traced against `ca4937c`
| Shape | Path through the code | Result |
|---|---|---|
| `(globalThis as unknown as { process: unknown }).process = {}` | `memberOf` → object `Paren(As(As(globalThis)))` → `stripped` → `globalThis`. `isAssignedTo`: parent `BinaryExpression`, left, `=` | PROCESS (tested) |
| `(globalThis).process = …`, `globalThis!.process = …`, `(globalThis satisfies object).process = …`, `(<{…}>globalThis).process = …` | same, through `stripped` | PROCESS (tested) |
| `globalThis.globalThis.process = …`, `global.globalThis.process = …` | `isGlobalObject` recursion on `PropertyAccess` named `globalThis`, root identifier | PROCESS (tested). `globalThis.global.process` also matches (untested, correct) |
| `(globalThis as X)["process"] = …`, ``globalThis[`process`]`` | `memberOf` element branch, `isStringLiteralLike` (includes no-substitution templates) | PROCESS (first tested) |
| `(globalThis.process as never) = …`, `[ (globalThis as X).process ] = …`, `({ a: globalThis!.process } = …)` | `isAssignedTo` → `writtenThrough` via `PASS_THROUGH` (`As`, `Paren`, array/object literal, `PropertyAssignment` initializer) | PROCESS |
| `const g = globalThis; g.process = …`, `globalThis["pro" + "cess"]`, `globalThis["globalThis"].process` | identifier `g` / non-literal key / element-access link: not matched | Passes: accepted residual (§8 T4 v1.0.24, alias and computed key) |
| `Object.defineProperty / Object.assign / Reflect.set(globalThis, "process", …)` | call forms: not matched | Passes: accepted residual (§8 T4 v1.0.24, "Calls that replace the global"); SEC-02 backstop |
| `(<unknown>globalThis.process) = …`, `(<unknown>process) = …` | `writtenThrough`: parent `TypeAssertionExpression` is not in `PASS_THROUGH` → `undefined` → `isAssignedTo` false | **Passes**: SEC-R2-01 |

There are no false positives or duplicate reports. Reads of `(globalThis as X).process` fail `isAssignedTo`. The
`process` identifier inside `globalThis.process` has a `PropertyAccessExpression` parent, which is not a pass-through,
so each write is reported once.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-R2-01 | Minor | `tests/support/sentry-boot-names.ts:33-42` (`PASS_THROUGH`), used by `isAssignedTo` `:78-97` | §8 T4 v1.0.24 "matched after looking through parentheses, `as` and `satisfies` casts and `!`"; A04 / CWE-1023 (incomplete comparison) | The fix pass added `<T>` casts to the **object** side (`stripped`, `sentry-boot-process.ts:27`), but the **write** side lists only `Paren`, `!`, `as` and `satisfies`. `(<unknown>process) = {…}` and `(<unknown>globalThis.process) = {…}` are valid TypeScript assignment targets (the checker skips type assertions on the left side), and lint allows them because `consistent-type-assertions` is not enabled. Both pass the PROCESS check, so the file passes T4. The gap was already there at `103e774` for the identifier form, and I missed it in round 1. The fix pass made the asymmetry visible | A boot module that replaces the global with a no-op `exit` makes the catch's `process.exit(1)` a no-op (S6 bypass). It gives nothing beyond the accepted `process.exit = …` residual, it is conspicuous in review, and the SEC-02 condition on NUT-116 T7 (live `globalThis.process.exit` must still be the stub) catches it at run time. So it is Minor, not Major. The same gap on `getEnv` (`(<unknown>getEnv) = …`) has no impact, because the run-time `const` / import binding throws (SEC-03) | Add `ts.SyntaxKind.TypeAssertionExpression` to `PASS_THROUGH`, so the write side matches `stripped`. Add must-fail cases with reason PROCESS: `...both("an angle-bracket cast process assignment", "(<unknown>process) = {};")` and `...both("an angle-bracket cast globalThis.process assignment", "(<unknown>globalThis.process) = {};")`. A one-line change. If it is not fixed in #127, carry it to C54 (c) with SEC-01's history (D-046 (6)), not to tech-debt #119 |
| SEC-R2-02 | Info | `tests/support/sentry-assertions.ts:13-30` | C83 (3), AC-3 | Good: `expectProblem` now refuses a T4 problem whose every match carries a boot-order label, so a boot-order case cannot assert only "T4 + file" again. The labels are fixed uppercase words, and `REASON_LABELS` (`:13`) is built from them with no regex metacharacters. Assertion strength is otherwise reviewer-quality's area (QLT-02) | — | — |

## Issues for other roles
- **developer:** SEC-R2-01, a one-line `PASS_THROUGH` addition plus two `both(...)` cases. Fix it in #127 if a fix pass
  happens for another reason. Otherwise the orchestrator routes it to C54 (c).
- **qa-engineer:** a test idea for SEC-R2-01: `(<unknown>process) = {};` and `(<unknown>globalThis.process) = {};`
  beside a valid boot function must fail with exactly `["PROCESS"]`.
- **solution-architect:** no change needed. The §8 T4 v1.0.24 wording ("parentheses, `as` and `satisfies` casts
  and `!`") already implies `<T>` casts. Add "`<T>`" only if the list is meant to be exhaustive.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**: Blocker 0, Critical 0, Major 0, Minor 1 (SEC-R2-01), Info 1 (SEC-R2-02). SEC-01 resolved; SEC-02 closed for #127 (condition lives in NUT-116 T7)
- Artefacts written/updated: `docs/06-reviews/NUT-214/security-r2.md`
- Jira / GitHub updates: Jira NUT-214 summary comment; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator: consolidate with the quality and standards re-reviews and QA, then decide whether SEC-R2-01 rides a fix pass in #127 or goes to C54 (c)
