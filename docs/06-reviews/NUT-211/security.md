# Review Report: NUT-211 (C82), PR #120, Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 (re-check of [NUT-19-c73/security-r2.md](../NUT-19-c73/security-r2.md) SEC-R2-01, SEC-R2-02) |
| Base…branch | `origin/master...dbb2166` (one commit, `test/NUT-211-c82-tripwire-v1021`) |
| Commit reviewed | dbb2166; CI run 49746594702 green (quality, security, e2e) |
| Contract | architecture v1.0.21, §8 "Sentry contract" T4: "Runtime guard shapes", "The `getEnv()` check", SEC-R2-02 boot-module rule (on `master`) |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The v1.0.21 rules are built as written, and they fail closed for every shape the architecture lists and for every other shape I tried (21 probes). SEC-R2-01 and SEC-R2-02 are **Fixed**.

Narrowing `BOOT_MODULES` to `src/instrumentation.ts` only removes accepted cases. It cannot open a bypass. Every module that references the init file is now either the one boot module, which gets every check, or a failure. The old `path !== INSTRUMENTATION_FILE` early return, which let `instrumentation-node.ts` skip the guard and order checks, is gone.

The diff touches only `tests/`. Nothing under `src/` changed, and nothing in `package.json` or the lockfile.

The probe found two Minor gaps. Both are deliberate-only: an honest mistake does not produce them. Both are dormant until `@sentry/*` lands, and the C54 (b) S6 runtime case still guards against them. They are in the same class and get the same severity as SEC-R2-01's R3e (a local `getEnv`).
- **SEC-01.** A `let` or `var` destructured `getEnv` passes the binding rule and can be reassigned before the call.
- **SEC-02.** `process` is matched by name, so a module-level `const process = {…}` turns `process.exit(1)` in the catch into a no-op, or makes the runtime guard always true.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

**C82 security part: met.** Every v1.0.21 must-fail case fails, the required pass case passes, and `instrumentation-node.ts` fails closed. SEC-01 and SEC-02 are small hardening items. Fix them in this PR if a fix round runs anyway; otherwise close them before NUT-116 T6 adds `@sentry/*`.

## Prior findings
| ID | Was | Status | Evidence |
|----|-----|--------|----------|
| SEC-R2-01 | Minor | **Fixed** | `tests/support/sentry-boot-env.ts:221-234` (`envCheckProblem`) walks from the import up to `register` and stops at the first boundary. Each check runs only in blocks on that path and looks only at earlier statements. `guaranteedCheck` (`:106-116`) accepts a `try` only when the catch ends in `throw` or `process.exit` with no jump, and the `finally` does not jump. Probes: swallowing catch, nested arrow, `if (false)`, labelled `break` over `getEnv`, labelled `try`, switch fall-through, import in `finally`, `finally { return }`, import as an argument of `getEnv`, comma statement: **all fail** |
| SEC-R2-02 | Minor (deferred) | **Fixed** | `tests/support/sentry-contract-core.ts:50` `BOOT_MODULES = [INSTRUMENTATION_FILE]`. `sentry-boot.ts:62-71`: every importer that is not a boot module fails with "is not a boot module until the PR that creates it adds its own checks". QA T-2 flipped in `c73-boot.test.ts`, with the reason asserted |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope | `git diff --name-only origin/master...dbb2166` | 12 files, all under `tests/`. No `src/`, `package.json` or `package-lock.json` |
| Dependency audit | n/a | No dependency added or changed. `npm audit` not run (nothing to audit in this diff) |
| Secret scan | gitleaks and trufflehog are **not installed**. Grep of the added lines for key, token, password, private-key, DSN-URL, `ghp_`, `AKIA` and `sk_live` patterns | 0 real hits (the only matches are `ts.SyntaxKind.*Token` names). Fixtures hold no DSN or personal data |
| CI | `gh pr checks 120` | quality, security, e2e chromium 1/2 and 2/2: pass |
| Bypass probes | Copied the detector at dbb2166 with `git show` to `.claude/tmp/nut211-sec-probe/` (scratch; imports rewritten to `.ts`). Ran `probe.ts` under Node 24 type stripping on `sentryContractProblems(addFiles(...))` | 26 cases. **Correct:** the real `register()` plus the import after its `try` passes. A `try { getEnv(); import } catch {}` passes, which is safe because a throw skips the import. The 19 bypass shapes in the SEC-R2-01 row, plus the comma guard, `!(R === "nodejs")`, an import in a default parameter, a local `function getEnv`, a catch parameter named `getEnv`, a default import, `{ other as getEnv }` and `import type`, all fail. **Not detected:** `let` / `var` destructured `getEnv` reassigned (3 shapes, SEC-01); shadowed `process` in the catch and in the guard (SEC-02); a computed `import()` specifier (Info SEC-03, already known) |
| Tests | Not run by me (low-memory guard; the developer ran 1351 tests with 0 failures on one worker, and CI is green) | n/a |

## Findings
| ID | Severity | File:line | OWASP / CWE | Finding | Fix |
|----|----------|-----------|-------------|---------|-----|
| SEC-01 | Minor | `tests/support/sentry-boot-env.ts:173-197` (`destructuring`) | A05, A08; CWE-1287 (improper validation of specified type), CWE-670 | `destructuring()` checks the pattern and the `await import("@/server/config/env")` initialiser, but not the declaration kind. With `let { getEnv } = await import("@/server/config/env");` and then `getEnv = () => ({}) as never;` (or `({ getEnv } = {...})`, or `var`), the following `getEnv();` passes the binding rule and the import of the init file is accepted. The reassignment is an assignment, not a declaration, so `declares()` does not see it. `tsc` accepts it. A named import cannot be reassigned (a TS error), so only this form is affected. **Scenario:** a change in `register()` swaps `getEnv` for a stub "for local dev". The S6 check never runs, `SENTRY_TRACES_SAMPLE_RATE` is not refused, and T4 stays green. It is deliberate and visible in review, and the C54 (b) S6 runtime case still catches it | In `destructuring()`, require a plain `const`: `const list = declaration.parent; if ((list.flags & ts.NodeFlags.BlockScoped) !== ts.NodeFlags.Const) return undefined;`. This refuses `let`, `var`, `using` and `await using`. Optionally also fail any assignment target named `getEnv` (`ts.isBinaryExpression` with an `=` operator and `left` = `getEnv`, or a shorthand property in an assignment pattern). Add must-fail fixtures: `let` plus reassignment, `var`, and a destructuring assignment |
| SEC-02 | Minor | `tests/support/sentry-boot-env.ts:81-92` (`isProcessExit`), `:95-103`; `tests/support/sentry-boot-guard.ts:24-32` (`isProcessEnv`) | A05; CWE-1287, CWE-670 | `process.exit(…)` and `process.env.NEXT_RUNTIME` are matched by the name `process` only. A module-level (or function-level) `const process = { env: globalThis.process.env, exit: () => undefined };` makes the catch of `try { getEnv() } catch { …; process.exit(1); }` fall through, so the import runs after a refused environment. `const process = { env: { NEXT_RUNTIME: "nodejs" }, … }` makes the guard always true, so the import also runs in the edge runtime. Both probes passed T4. This is the `process` counterpart of the "local `getEnv`" rule (R3e). The architecture's wording ("the last statement is `process.exit(…);`") does not say how `process` must be bound, so this is also a gap in the spec | Fail closed when the boot module declares `process` anywhere: reuse `declares()` from `sentry-boot-env.ts` with a name parameter, e.g. `export function bindsName(file: ts.SourceFile, name: string): boolean { return [...descendants(file)].some((n) => ts.isIdentifier(n) && n.text === name && declares(n)); }`. Then return a T4 problem from `badReference` when `bindsName(file, "process")` holds. Do the same for `globalThis`, which `isProcessEnv` does not use, so it is optional. Add two must-fail fixtures (the exit no-op and the always-true guard). Architect: add "`process` is the global; a binding named `process` in the boot module fails" to §8 T4 |
| SEC-03 | Info | `tests/support/sentry-source.ts` (`callReference`); `sentry-init.ts:89-106` | A05; CWE-184 | Already known (security-r2 Info): `import("./sentry." + "server.config")` or `import(p)` is not seen as a reference to the init file, so none of the T4 order rules apply to it. Unchanged by this PR, and narrowing `BOOT_MODULES` neither widens nor narrows it | Carry as is. If ever needed: fail T4 for any `import()` or `require()` whose first argument is not a string literal in `src/instrumentation*.ts` |
| SEC-04 | Info | `tests/support/sentry-boot.ts:62-71` | n/a | The "more than one boot module" count check was removed as dead code, which is correct with one boot module. When NUT-116 adds `src/instrumentation-node.ts` back to `BOOT_MODULES`, the architecture still requires exactly one importer ("then `src/instrumentation.ts` does not import the init file"). That PR must restore the count check along with the SEC-R2-02 checks | NUT-116 Dev Context: "re-add the exactly-one-boot-module check when the list grows" |
| SEC-05 | Info | `tests/support/sentry-boot-env.ts:52-71` (`checkCall`) | n/a | Praise and one note. The binding rule, the no-boundary walk and the catch rule fail closed even beside a valid import, which goes beyond the spec. Note: `checkCall` tests `NodeFlags.Const` with `!== 0`, so `await using x = getEnv();` counts as `const`. This is harmless: the call runs, and a non-disposable value throws before the import, which `tsc` would also refuse. Use the same `BlockScoped === Const` test as in SEC-01 for consistency | Optional |

## Issues for other roles
- **solution-architect:** SEC-02. Add the `process` binding rule to §8 T4 "The `getEnv()` check" and "Runtime guard shapes". SEC-01 needs no wording change: "destructured from `await import(...)` as the real file does" already means `const`, but saying "`const` destructuring" would make it explicit.
- **developer (this PR, if a fix round runs; else before NUT-116 T6):** the SEC-01 and SEC-02 fixes and fixtures above.
- **scrum-master (NUT-116 Dev Context):** SEC-04. Re-adding `instrumentation-node.ts` brings back the exactly-one-importer check.
- **qa-engineer:** the C54 (b) S6 runtime case already covers SEC-01 and SEC-02 at run time. Optional: add the two SEC-02 shapes as must-fail fixtures in `c73-boot.test.ts`.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Prior SEC-R2-01 and SEC-R2-02 are Fixed. New: Blocker 0, Critical 0, Major 0, Minor 2 (SEC-01, SEC-02), Info 3 (SEC-03, SEC-04, SEC-05). C82 security part: **met**
- Artefacts written/updated: `docs/06-reviews/NUT-211/security.md`
- Recommended next agent: orchestrator (consolidate with the other reviews; story gate)
