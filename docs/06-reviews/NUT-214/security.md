# Review Report — NUT-214 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...103e774` (PR #127, `test/NUT-214-c83-tripwire-v1023`) |
| Commit reviewed | `103e774` |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
C83 (1) and C83 (2) are built as architecture §8 T4 v1.0.23 writes them, and C83 (3) labels every must-fail case.
The UNBOUND rule is sound: 20 in-memory bypass probes found no gap. `let`, `var`, `using`, rebinding by assignment,
a unicode-escaped name, `import type`, computed keys, defaults, nested patterns and `.then()` all fail. The one
form that passes the detector, a direct `eval` rebind, throws `TypeError` at run time because the binding is
`const`. The PROCESS rule catches every listed shape. It misses the TypeScript-idiomatic spelling of the listed
`globalThis.process = …` (a cast or parenthesised target) and aliases of `globalThis` (SEC-01, Minor). This
gives an attacker nothing beyond the accepted residual, which already allows `process.exit = …`. I **accept the
residual** with one condition on the NUT-116 run-time proof (SEC-02). There are no secrets in the fixtures.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...103e774` | 15 files, all under `tests/` (test-only); no `src/`, config, workflow, `package*.json` change |
| Targeted tests (1 worker) | `npx vitest run tests/config/sentry-contract-process.test.ts tests/config/sentry-contract-const.test.ts --maxWorkers=1` | 2 files, 90 tests passed |
| Bypass probes, PROCESS (in memory, no files written) | `node -` + `jiti` importing `tests/support/sentry-contract.ts`, fixtures from `sentry-fixtures.ts` | 30 shapes; see the table under SEC-01 |
| Bypass probes, UNBOUND (in memory) | same harness | 20 shapes; only a direct `eval` rebind passes, and it throws at run time (below) |
| Run-time semantics | `node --input-type=module -e` | (a) `(globalThis).process = {…}` rebinds `process` for the module (`exit` became a no-op); (b) `eval("a = …")` on a `const` throws `TypeError` |
| Lint coverage of dynamic code | `npx eslint --print-config src/instrumentation.ts` | `@typescript-eslint/no-implied-eval` = error (bans `Function(...)`); `no-eval`, `no-global-assign`, `no-restricted-properties` not set |
| Secret scan | gitleaks / trufflehog / semgrep not installed; `git diff … \| grep -iE "dsn\|https?://…@\|api.?key\|secret\|token\|password\|ghp_\|AKIA\|PRIVATE\|eyJ…"` | No hits other than `ts.SyntaxKind.*Token` names. Fixtures are synthetic (no DSN, key or personal data) |
| Dependency audit | n/a | No dependency or lockfile change |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `tests/support/sentry-boot-process.ts:21-36` (`isGlobalMember`), `:44` | §8 T4 v1.0.23 "`process` is the Node.js global" (assignment `globalThis.process = …`); A04 Insecure design / CWE-1023 (incomplete comparison) | The global-write check needs the target to be the bare identifier `globalThis` or `global`. These forms pass with no problem: `(globalThis as unknown as { process: unknown }).process = …` (passes lint and type-check, and is the form `tsc` pushes a developer to, because `globalThis.process` is typed `NodeJS.Process`), `(globalThis).process`, `globalThis!.process`, `globalThis.globalThis.process`, `global.globalThis.process`, `const g = globalThis; g.process = …`, `Object.defineProperty / Object.assign / Reflect.set(globalThis, "process", …)`, `globalThis["pro" + "cess"]`. A run-time probe confirmed that the cast form rebinds `process` for the module | A boot module that replaces the global with `{ ...env, exit: () => undefined }` makes the catch's `process.exit(1)` a no-op, so a refused environment falls through to the init import (S6 bypass). The gain over the residual is **none** (`process.exit = …` is simpler and is accepted below), so Minor, not Major | Strip `ParenthesizedExpression`, `AsExpression`, `SatisfiesExpression`, `NonNullExpression` and `TypeAssertion` from the target, and accept a chain of `globalThis` / `global` members as the root. Optionally also fail `Object.defineProperty(ies)` / `Object.assign` / `Reflect.set` / `Reflect.defineProperty` whose first argument (stripped the same way) is `globalThis` / `global`. Add must-fail cases for the cast and paren forms (snippet below). Per D-046 (6), this changes what the control detects, so if it is not fixed in #127 it carries to C54 (c), not to tech-debt #119 |
| SEC-02 | Info (ruling + condition) | architecture §8 T4 "Not covered (known residual)"; `tests/support/sentry-boot.ts:86` | §8 S6, C54 (b) / T8 | **Ruling: residual ACCEPTED for C83** (reasons below), with one condition for NUT-116. The C54 (b) S6 case is the residual's backstop, and as described it can be blinded. A top-level `process.exit = () => undefined` in the boot module runs at import. If the test then installs its own `process.exit` stub (as it must, or the Vitest worker exits), the stub silently replaces the patch: `register()` throws, no client exists, and the test passes | Without the condition, the "C54 (b) fails if the environment check no longer stops the import" argument holds only for patches inside `register()`, not for module-level ones | **Condition (to solution-architect for the NUT-116 Dev Context / §8 C54 (b)):** the S6 run-time case installs its `process.exit` stub **before** it imports `src/instrumentation.ts`, asserts after `register()` that `process.exit` is still the same stub function (identity) and was called with `1`, and asserts that no Sentry client exists. Recommended, not required: fail T4 on any write whose target is rooted at `process` in a boot module (`process.exit = …`, `process.env.X = …`, `Object.defineProperty(process, …)`), and add `no-eval: "error"` to `eslint.config.mjs` |
| SEC-03 | Info | `tests/support/sentry-boot-env.ts:147`, `:156-159`, `:193-199` | §8 T4 v1.0.23 C83 (1); A04 | UNBOUND verified sound. `import type { getEnv }` fails (the `phaseModifier` check), any assignment anywhere fails first, the `BlockScoped & ~Const` mask rejects `using` / `await using`, and a unicode-escaped `getEnv = …` is caught (TypeScript decodes identifier escapes). A direct `eval("getEnv = …")` is invisible to the scan but throws `TypeError` against the required `const` or import binding, so the import never runs. That is exactly why the exactly-`const` rule matters | None. The only remaining path is editing `src/server/config/env.ts` itself, which is outside a boot-module rule and plain in review | None |
| SEC-04 | Info | `tests/config/sentry-contract-process.test.ts:58-93`, `:95-148`; `tests/support/sentry-boot.ts:86-87` | C83 (2), (3); AC-2, AC-3 | Good: the PROCESS check runs first and returns only PROCESS. The rule applies at any scope, including uncalled functions and type-only imports. The real `src/instrumentation.ts` plus the import passes. Each case asserts its reason through `expectBootProblem`. Negative cases (a property, a method or a renamed destructure named `process`, a read of `globalThis.process`, a call of `process.exit`) keep false positives out. Unicode-escaped `process`, `using process`, `declare global { var process }`, `({ ...process } = …)` and `[process = x] = []` also fail (probed) | — | — |

<details><summary>Detailed notes and code suggestions</summary>

### SEC-01: probe results (detector at `103e774`, valid guard, `getEnv()` and import in every fixture)
| Shape (in `register()` unless noted) | Result |
|---|---|
| `const process = {}` (control) | PROCESS |
| ``globalThis[`process`] = …``, `globalThis.process = …`, `const process` (module level) | PROCESS |
| `({ x: globalThis.process } = …)`, `[globalThis.process] = …`, `for (globalThis.process of …)` | PROCESS |
| `(globalThis as unknown as { process: unknown }).process = {}` | **passes** |
| `(globalThis).process = {}`, `globalThis!.process = …` | **passes** |
| `globalThis.globalThis.process = …`, `global.globalThis.process = …` | **passes** |
| `const g = globalThis; g.process = {}` (module level) | **passes** |
| `Object.defineProperty(globalThis, "process", …)`, `Object.assign(globalThis, { process })`, `Reflect.set(globalThis, "process", …)` | **passes** |
| `globalThis["pro" + "cess"] = …` | **passes** |
| `eval("globalThis.process = …")` | passes (dynamic code; residual, SEC-02). `Function(...)` is banned by `@typescript-eslint/no-implied-eval` |
| `process.exit = …`, `process.env.NEXT_RUNTIME = …`, `Object.defineProperty(process, "exit", …)` | passes (the documented residual) |
| `delete globalThis.process` | passes. It fails safe: `process.env` then throws, so `register()` rejects before the import |

**Current** (`tests/support/sentry-boot-process.ts:21-36`)
```ts
const target =
  ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)
    ? node.expression
    : undefined;
return member === NAME && target !== undefined && ts.isIdentifier(target) && GLOBAL_OBJECTS.has(target.text);
```
**Suggested**
```ts
/** Strips parentheses, `as`, `satisfies`, `!` and `<T>` casts: none of them change the object written to. */
function stripped(node: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) ||
    ts.isNonNullExpression(node) || ts.isTypeAssertionExpression(node)
    ? stripped(node.expression)
    : node;
}

/** `globalThis`, `global`, or a member chain of them (`globalThis.globalThis`, `global.globalThis`). */
function isGlobalObject(node: ts.Expression): boolean {
  const bare = stripped(node);
  if (ts.isIdentifier(bare)) return GLOBAL_OBJECTS.has(bare.text);
  return ts.isPropertyAccessExpression(bare) && GLOBAL_OBJECTS.has(bare.name.text) && isGlobalObject(bare.expression);
}
// in isGlobalMember: `member === NAME && target !== undefined && isGlobalObject(target)`
```
Must-fail cases to add (reason PROCESS, `both(...)`):
`(globalThis as unknown as { process: unknown }).process = {};`, `(globalThis).process = {} as never;`,
`globalThis!.process = {} as never;`, `globalThis.globalThis.process = {} as never;`. If the optional call form is
built: `Object.defineProperty(globalThis, "process", { value: {} });` and `Reflect.set(globalThis, "process", {});`.
A `const g = globalThis` alias and a computed key are covered by the residual ruling. A file-local scan cannot
close them without data flow, and they are as plain in review as `process.exit = …`.

### SEC-02: ruling on the known residual
**ACCEPTED** as out of C83 scope, for these reasons:
1. **No extra capability.** Every residual form (`process.exit = …`, `process.env.NEXT_RUNTIME = …`,
   `Object.defineProperty(process, …)`, a write from another module, `eval`) needs code that deliberately disables a
   server-wide primitive. It does not shadow a local name. Each form is a one-line, conspicuous change in a file that four
   reviewers read, and it would also break or alter the whole server.
2. **Not closable by this control.** A per-file syntactic scan cannot see writes from another module that loads
   earlier, or dynamic code. Closing the in-file forms alone would not change the threat level.
3. **Partly closed already.** `Function(...)` is banned by lint, and `getEnv` cannot be rebound at run time
   (const or import binding, SEC-03). A computed `import()` stays the separate residual SEC-03 (architecture).
4. **Run-time backstop.** It holds only with the SEC-02 condition: stub first, then check identity and the call.
   That condition is cheap, belongs to NUT-116 (C54 (b) / T8), and must be in its Dev Context before T6.

Accepting does not lower the bar for NUT-116. When `src/instrumentation-node.ts` joins the boot-module set, the same
PROCESS rule and the SEC-02 run-time condition apply to it.
</details>

## Issues for other roles
- **solution-architect:** add the SEC-02 condition to §8 C54 (b) (S6 run-time case: stub `process.exit` before
  importing the boot module, check its identity and that it was called with `1` after `register()`, and no Sentry
  client). Decide whether to adopt the optional hardening: member writes rooted at `process` in a boot module fail T4,
  and `no-eval` goes in ESLint. If SEC-01 is deferred, record it under C54 (c) (D-046 (6)).
- **scrum-master:** quote the SEC-02 condition in the NUT-116 Dev Context (C54 (b) S6 case).
- **qa-engineer:** a test idea for SEC-01: the four cast and paren fixtures above must fail with PROCESS.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**: Blocker 0, Critical 0, Major 0, Minor 1 (SEC-01), Info 3 (SEC-02 ruling + condition, SEC-03, SEC-04)
- Artefacts written/updated: `docs/06-reviews/NUT-214/security.md`
- Jira / GitHub updates: Jira NUT-214 summary comment; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new; the residual is accepted with the SEC-02 condition for NUT-116
- Recommended next agent: orchestrator: consolidate with the other three reviews and QA; route SEC-01 (fix in #127, or carry it to C54 (c)) and SEC-02 (architect, scrum-master)
