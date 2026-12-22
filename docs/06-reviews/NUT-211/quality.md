# Review Report — NUT-211 C82 (PR #120): Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Diff | `origin/master...dbb2166` (12 files, all under `tests/`; +1191 / -274) |
| Branch | `test/NUT-211-c82-tripwire-v1021` |
| Contract | architecture §8 T4 and §16 v1.0.21 (on `master`, 7f7e1de) |
| Prior ledger | `docs/06-reviews/NUT-19-c73/quality-r2.md` (QLT-R2-01, QLT-R2-02 = SEC-R2-01), D-046 / C82 |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Both of my round 2 findings are resolved. I re-ran the R3a to R3g probes in their original shapes against `dbb2166`:

- R3a (the real `src/instrumentation.ts` plus the import after its `try`), R3b and R3c now pass.
- R3d, R3e, R3f and R3g now fail with the right message.

All 23 guard must-fail cases fail with the guard message. 29 of the 30 getEnv placement and catch cases fail with the "always runs getEnv()" message. 14 of the 15 binding cases fail with the "must be bound from" message. The one exception is QLT-03. So the cases test the rule they are named for, not some other T4 problem. The QA T-2 flips are stricter than before: they now also assert the "is not a boot module … section 8 T4 (v1.0.21)" reason. The moved describes match their originals line by line, apart from the intended changes.

There are three Minor findings. Two are fail-open shapes outside the architecture's must-fail list: a reassignable `let`/`var` destructuring of `getEnv`, and a shadowed `process`. The third is one binding case that fails for the wrong reason. There are no Blocker, Critical or Major findings.

## AC conformance

| AC | Code | Tests | Result |
|----|------|-------|--------|
| AC-1 guard shapes | `sentry-boot-guard.ts:35-121` | `sentry-contract-guard.test.ts:34-56` (11 cases: (a) `===`/`==`, swapped, element access, parenthesised; (b) `!==`/`!=`, swapped, element access, block-only return, statement before the guard) | Met |
| AC-2 guard must-fail | `sentry-boot-guard.ts:57-117`, message `sentry-boot.ts:48-49` | `sentry-contract-guard.test.ts:71-214` (23 cases, each fails with the GUARD message, file and line checked) | Met |
| AC-3 real file passes | as above | `sentry-contract-guard.test.ts:57-68`, which reads the real file from disk and edits only a copy; my R3a probe is clean too | Met |
| AC-4 getEnv statement | `sentry-boot-env.ts:52-116, 221-234` | `sentry-contract-env.test.ts:54-84`: 10 cases, each run under both guard shapes | Met |
| AC-5 getEnv must-fail | same | `sentry-contract-env.test.ts:86-194`: 30 cases (R3d ×3, catch return/continue/break, no catch, `finally` return, R3f ×2, R3g, `if (false)` ×2, `&&` `\|\|` `??`, conditional, switch, loops, boundary around the import). All fail with the MISSING message | Met |
| AC-6 binding | `sentry-boot-env.ts:118-212` | `sentry-contract-env.test.ts:196-304`: 4 pass cases and 15 fail cases. 14 fail with UNBOUND; one fails for another reason (QLT-03) | Met (QLT-01, QLT-03) |
| AC-7 instrumentation-node non-boot | `sentry-contract-core.ts` `BOOT_MODULES = [src/instrumentation.ts]`, `sentry-boot.ts:54-59` | `sentry-contract-boot.test.ts:108-130`, `c73-boot.test.ts` | Met |
| AC-8 QA T-2 | `c73-boot.test.ts` | "accepts … as the one boot module" flipped to fail. The three "fails %s" cases are tightened to assert the not-a-boot-module reason. "Two boot modules" is kept, with its reason in the name and a comment. Nothing deleted | Met |
| AC-9 split and scope | the new `sentry-contract-boot.test.ts` | Both describes moved; the diff of removed against moved lines shows only the intended changes. Largest touched test file: 319 lines. Diff is under `tests/` only, with no manifest or lockfile change | Met |
| AC-10 messages | `T4_V1021` in the guard, MISSING, UNBOUND and not-boot messages | `sentry-contract-guard.test.ts:216-232` and `sentry-contract-env.test.ts:306-319` assert the file, the import line and "section 8 T4 (v1.0.21)" | Met |

## Test run
- `npx vitest run --maxWorkers=1` over `sentry-contract-{boot,env,guard,init}.test.ts` and `tests/acceptance/nut-19`: **14 files, 945 passed, 1 todo (pre-existing), 0 failed**.
- PR #120 CI run 49746594702: `quality` (lint, type-check, unit) passed; `security` passed; e2e chromium 1/2 and 2/2 passed.
- **Failure-reason audit (my substitute for the mutation run the developer could not do).** I ran copies of the guard and env test files in the session scratchpad against the unchanged detector, with stub `vitest` and assertion modules. The stub prints which T4 message each must-fail case produces. All 68 cases produce only their intended message, except the one in QLT-03. A case that trips only one rule's message goes green if that rule is removed, so this stands in for the mutation check the story asks for. Nothing was written to the dev worktree.
- I did not run the full unit suite locally (low-memory guard); CI's `quality` job ran it.

## Findings

| ID | Severity | File:line | Issue | Impact | Suggested fix | Test that catches it |
|----|----------|-----------|-------|--------|---------------|----------------------|
| QLT-01 | Minor | `tests/support/sentry-boot-env.ts:173-195` (`destructuring`) | The destructuring binding does not check that the declaration is `const`. A probe with `let { getEnv } = await import("@/server/config/env"); getEnv = () => {}; getEnv(); await import(...)` is **clean**, and so is the same probe with `var`. The binding comes from the env module, but the call runs a no-op. A named import cannot be reassigned, so only this path is open. It is the same class of hole as R3e, which v1.0.21 names as a must-fail. | Fail-open for a deliberate rewrite of `register()`; S6 could be skipped while T4 stays green. Not reachable by accident. | In `destructuring`, also require `(declaration.parent.flags & ts.NodeFlags.Const) !== 0`. Optionally, also fail on any assignment whose target is the identifier `getEnv`. | Add to the `unbound` list: `let { getEnv } = …` and `var { getEnv } = …`, each followed by `getEnv = () => {};` |
| QLT-02 | Minor | `tests/support/sentry-boot-guard.ts:24-32` (`isProcessEnv`), `tests/support/sentry-boot-env.ts:81-92` (`isProcessExit`) | Both checks match the text `process` and ignore what it is bound to. A local `const process = { env: { NEXT_RUNTIME: "nodejs" }, exit() {} };` in `register()`, or the same object at module level, gives a **clean** result: the guard always holds and `process.exit` becomes a no-op. The architecture says "R is exactly `process.env.NEXT_RUNTIME`", which this meets as text but not as a value. | Same class as QLT-01: deliberate only. The same blind spot covers both the runtime guard and the catch that cannot fall through. | Reuse the `declares()` scan: fail T4 if the boot module declares any binding named `process`. One helper, two call sites. | A must-fail case with a local `const process = …` in `register()` and one with a module-level `process`. |
| QLT-03 | Minor | `tests/config/sentry-contract-env.test.ts:250-254` ("R3e a local arrow beside a valid destructuring") | The `getEnv()` call sits in a nested `{ … }` block and the import comes after that block. So the case fails with the placement message (MISSING), not the binding message (UNBOUND). With the "any other declaration fails" rule removed, the case would still be red. Line 245 covers that rule for named imports, but this case does not cover it for destructuring. More generally, `expectEveryCaseToFail` (`sentry-assertions.ts:13-31`) checks only "T4 + file", so nothing in the suite pins the reason a case fails. | This case does not test what its name says. A later regression in the destructuring-plus-shadow path would go unnoticed. | Put the import inside the inner block: `[DESTRUCTURED, "{\n    const getEnv = () => ({});\n    getEnv();\n    " + IMPORT + "\n  }"]`. Better still, give `Case` an optional reason pattern and use it in the guard, env and binding suites (GUARD / MISSING / UNBOUND). | The fixed case then fails with UNBOUND, and it goes green if the shadow rule is removed. |
| QLT-04 | Info | `tests/support/sentry-boot.ts` (the old "is imported by more than one boot module" branch was removed) | Correct for now: with one boot module that branch is dead code. But §8 T4 says that once `src/instrumentation-node.ts` exists, "then `src/instrumentation.ts` does not import the init file". When NUT-116 adds a second entry to `BOOT_MODULES`, it must bring back a single-importer check. | A future gap, not a present one. | **scrum-master:** add a line to the NUT-116 Dev Context: "re-adding `src/instrumentation-node.ts` to `BOOT_MODULES` also restores the one-importer check, with a must-fail case for both files importing the init file". | Already covered today by "two modules that both import it" (`sentry-contract-boot.test.ts:73-87`), which fails on the not-boot rule. |
| QLT-05 | Info | `tests/support/sentry-boot-env.ts:31-40, 52-72, 95-116` | The developer's fail-closed readings, which I accept: a `try` without a `catch` fails; only `const <identifier> = getEnv();` counts (`const env = await getEnv();` fails); any other declaration named `getEnv` fails, even next to a valid import. One more reading follows from the code: `getEnv(); if (R === "nodejs") { import }` fails, because the guard's own `if` counts as an "if between". All four match the literal §8 text, and the real file (shape (b)) is unaffected. | NUT-116 must keep `getEnv()` after the guard, as the real file does. | **solution-architect** (optional): confirm the "if between" reading in §8 T4 so NUT-116 does not rediscover it. | Covered by "an if between the call and the import" (`sentry-contract-env.test.ts:165-168`). |
| QLT-06 | Info | `tests/support/sentry-boot.ts:22-28` (`functionName`, unchanged since v1.0.20) | Any function named `register` counts as the boot function, including one nested inside another function that is not the exported `register`. My probe with `export async function setup() { async function register() { … } }` is clean. This predates the PR. | Low: the module still has to pass every other T4 check. | Tech-debt #119 (orchestrator decides): require that the boot function is the module's exported top-level `register`. | — |
| QLT-07 | Info (praise) | `sentry-boot-guard.ts`, `sentry-boot-env.ts` | The split into a guard module and an env module, the named constants, and the comments that quote §8 make the rules easy to check against the architecture. Every must-fail case runs on the valid then-branch guard, so it fails on the getEnv rule alone. Every accept case runs under both guard shapes. | — | — | — |

## Prior findings (ledger)
| ID | Status | Evidence |
|----|--------|----------|
| QLT-R2-01 (guard shapes) | **Resolved** | R3a, R3b and R3c are clean on `dbb2166`; AC-1, AC-2 and AC-3 tests as above |
| QLT-R2-02 = SEC-R2-01 (getEnv by name and position only) | **Resolved** | R3d, R3f and R3g fail with MISSING; R3e fails with UNBOUND; AC-4, AC-5 and AC-6 tests as above. Residual Minor gaps outside the v1.0.21 must-fail list: QLT-01, QLT-02 |

## Developer decisions
- A `try` with no `catch` fails closed: **agreed.** The architecture allows a `try` only "if the catch cannot fall through".
- `const x = getEnv()` is accepted only with an identifier name: **agreed.** It is the literal grammar, and destructuring the result adds nothing.
- Any other `getEnv` declaration fails, even beside a valid import: **agreed.** It is the conservative reading of "any other binding named `getEnv` fails". Note that the same strictness is not applied to `let`/`var` destructuring (QLT-01).
- QA T-2 flips and fixture changes: **no weakening.** Each flipped or kept test now also asserts the reason. The fixture changes only add the `getEnv` import line, and the one line-number change (2 to 3) follows from it.

## Issues for other roles
- **scrum-master:** QLT-04 line for the NUT-116 Dev Context.
- **reviewer-security:** QLT-01 and QLT-02 are deliberate-bypass shapes. Please give your threat-model judgement on whether they must close in this PR or can move to C54 (c).
- **solution-architect:** QLT-05 (optional confirmation); the developer's tests-tree note for §10.
