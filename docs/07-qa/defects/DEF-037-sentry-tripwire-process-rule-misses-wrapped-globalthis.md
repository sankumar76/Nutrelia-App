# DEF-037: T4 `process` rule misses `globalThis.process = ...` when `globalThis` is wrapped in a cast, `!` or `satisfies`

| Field | Value |
|-------|-------|
| Story / AC | NUT-214 (C83) / AC-2 (architecture section 8 T4 v1.0.23, "`process` is the Node.js global") |
| Severity | Sev-3 Moderate |
| Priority | P3 |
| Type | Product (test support code: the tripwire detector `tests/support/sentry-boot-process.ts`) |
| Status | Closed (verified at `5a37e7c`, 2026-12-21) |
| Found by / date | qa-engineer, 2026-12-16 |
| Build / commit | `103e774` on `test/NUT-214-c83-tripwire-v1023` (PR #127) |
| Environment | Windows 11, Node 24, Vitest 5.1.2, in-memory fixtures, 1 worker |

## Steps to Reproduce
1. Build a repository fixture whose `src/instrumentation.ts` has a valid `register()` (guard `if (process.env["NEXT_RUNTIME"] !== "nodejs") return;`, `getEnv()` bound by a static import and called, then `await import("./sentry.server.config");`) and, inside `register()` before the guard, one of:
   - `(globalThis as never as { process: unknown }).process = {};`
   - `globalThis!.process = {} as never;`
   - `(globalThis satisfies object).process = {};`
2. Call `sentryContractProblems(repository)`.

## Expected Result
Each is the listed must-fail shape `globalThis.process = ...` (architecture section 8 T4 v1.0.23: "assignment that rebinds the name ... `globalThis.process = ...;` or `globalThis["process"] = ...;`"): a T4 problem with reason PROCESS naming the file and line. The bare spellings `globalThis.process = ...`, `globalThis["process"] = ...` and `global.process = ...` do fail with PROCESS.

## Actual Result
No T4 problem at all (`[]`). Overwriting the global this way makes the runtime guard always true and the catch's `process.exit(...)` a no-op, which is exactly the bypass C83 (2) closes, so a deliberate rewrite of the boot module still gets through the static layer.

## Evidence
`tests/acceptance/nut-214/c83-qa.test.ts`, describe "AC-2 writes to the global through a wrapped globalThis (DEF-037)": 3 `it.fails` cases. They are green while the defect is open and turn red when the rule catches the spelling, which is the signal to remove `.fails`. The sibling case `global.process = ...` is a normal passing test.

## Suspected Area
`tests/support/sentry-boot-process.ts`, `isGlobalMember`: it requires the object of the member access to be a bare `Identifier` (`ts.isIdentifier(target)`). Peeling parentheses, `as`, `satisfies` and non-null expressions off `target` first (the helper `unwrap` in `sentry-source.ts` is already used by `sentry-boot-env.ts`) would catch all three.

Severity reasoning: the C54 (b) S6 run-time case still fails if the environment check stops stopping the import, and the architecture accepts other member writes as a residual, so this is not a blocker for NUT-214; it is a hole in a listed shape, to be fixed before NUT-116 T6.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-21 | `e7df906`, `5a37e7c` (`<T>` cast on the write side) |
| Regression test added | developer | | remove `.fails` from the 3 cases in `c83-qa.test.ts` |
| Verified | qa-engineer | 2026-12-21 | targeted run 624 passed at `5a37e7c`; CI 50779013586 green |
