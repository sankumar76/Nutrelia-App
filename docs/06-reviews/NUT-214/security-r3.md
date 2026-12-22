# Review Report: NUT-214, Security (re-review)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 3 (delta, limited to SEC-R2-01) |
| Base…branch | `a11a93a..5a37e7c` on `test/NUT-214-c83-tripwire-v1023` (PR #127) |
| Commit reviewed | `5a37e7c` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
SEC-R2-01 is **resolved**. `TypeAssertionExpression` is now in `PASS_THROUGH`, so the write side looks through `<T>`
casts the same way the object side (`stripped`) already did. `(<unknown>process) = {}` and
`(<unknown>globalThis.process) = {}` now fail with PROCESS, at module level and in `register()`. The delta has no new
findings. `a11a93a` is the NUT-97 master merge and is out of scope, as the brief says.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat a11a93a 5a37e7c` | 4 files, +25/-0, all in `tests/**`: `sentry-boot-names.ts` (+1), `sentry-contract-process.test.ts` (+6), `sentry-contract-boot.test.ts` (+17, QLT-R2-02), `sentry-assertions.ts` (+1 comment). No `src/`, config, workflow, `package*.json` or lockfile change |
| Code-path trace | `git show 5a37e7c:tests/support/sentry-boot-names.ts` lines 33-97 | See the table under "Prior findings" |
| Targeted unit run (one file, filtered) | `npx vitest run tests/config/sentry-contract-process.test.ts -t "angle-bracket"` in wt-s2-dev1 at `5a37e7c` | 6 passed, 86 skipped. These are the 3 angle-bracket shapes × `both` (module level and `register()`), each asserting `REASON.process` through `expectBootProblem`. Worktree still clean afterwards |
| CI on head | `gh pr view 127 --json headRefOid,statusCheckRollup` | head `5a37e7c`: quality, security, e2e 1/2 and e2e 2/2 SUCCESS |
| Developer's evidence (reported, not re-run by me) | locked lint / tsc / unit | lint 0, tsc 0, unit 5277 passed, 0 failed (CI run 50779013586) |
| Secret scan | gitleaks / trufflehog not installed; `git diff a11a93a 5a37e7c \| grep '^+' \| grep -iE "dsn\|https?://…@\|api.?key\|secret\|password\|ghp_\|AKIA\|PRIVATE KEY\|eyJ"` | No hits |
| Dependency audit | n/a | No dependency or lockfile change |

## Prior findings
| ID | Round-2 severity | Status | Evidence |
|----|------------------|--------|----------|
| SEC-R2-01 | Minor | **Resolved** | `tests/support/sentry-boot-names.ts:38` adds `ts.SyntaxKind.TypeAssertionExpression` to `PASS_THROUGH`. In `isAssignedTo` (`:79-97`), `writtenThrough` (`:65-72`) now climbs from `process` / `globalThis.process` through `TypeAssertion` → `Paren` to the `BinaryExpression` left side, so `=` returns true. Must-fail cases: `tests/config/sentry-contract-process.test.ts:159-163`, both forms × `both(...)`, reason PROCESS. They pass (run above) |
| SEC-R2-02 | Info | No change | `sentry-assertions.ts:25` adds only a comment. QLT-R2-02 added tests for the guard in `sentry-contract-boot.test.ts:204-218`. Assertion strength is reviewer-quality's area |
| SEC-01, SEC-02, SEC-03, SEC-04 | — | As recorded in round 2 | Not touched by the delta |

### False-positive and side-effect check of the new pass-through
| Shape | Path | Result |
|---|---|---|
| `x = <T>process`, `f(<T>process)`, `(<Fn>getEnv)()` | climbs to `TypeAssertion`, whose parent (`Binary` right side, `Call`, `Paren` → `Call`) is not an assignment target and not in `PASS_THROUGH` | Not a write (correct, no false positive) |
| `<process>x` (a type named `process`) | the identifier's parent is `TypeReference`, not a pass-through | Not a write (correct) |
| `(<unknown>getEnv) = …` (other caller: `sentry-boot-env.ts:202`) | now counts as a write, so `isBoundFromEnvModule` returns false | Stricter: fails closed. Round 2 noted this shape had no run-time impact (a `const` or import binding throws); the contract now reports it as well |
| `.tsx` files | angle-bracket casts parse as JSX there, so the shape cannot occur | n/a |

The change only adds failures. It cannot make a case that failed before now pass.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-R3-01 | Info | `tests/support/sentry-boot-names.ts:33-43`, `tests/support/sentry-boot-process.ts:22-30` | §8 T4 v1.0.24 | Good: the write side (`PASS_THROUGH`) and the object side (`stripped`) now accept the same wrappers (parentheses, `!`, `as`, `satisfies`, `<T>`). The aliases, computed keys and call forms that stay out are the accepted residual (§8 T4 v1.0.24), and the SEC-02 condition on NUT-116 T7 backs them at run time | — | — |

## Issues for other roles
- none

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE**: Blocker 0, Critical 0, Major 0, Minor 0, Info 1 (SEC-R3-01). SEC-R2-01 resolved
- Artefacts written/updated: `docs/06-reviews/NUT-214/security-r3.md`
- Jira / GitHub updates: Jira NUT-214 summary comment; PR #127 summary comment
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator: security has no open items on #127; continue to the story gate with the other round-3 verdicts and QA
