# Review Report: NUT-19 C73 (#101), PR #110, Security (round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (delta re-review of round 1: [security.md](security.md)) |
| Base…branch | delta `f99460c..e274c0a` (sentry files only; 52de70b adds a merge of `master` 98a79b4 that touches no tripwire file) |
| Commit reviewed | 52de70b (code e274c0a), CI 49701932174 green |
| Contract | architecture v1.0.20 (ledger 55018a5), §8 "Sentry contract" T4 (exclusions, SEC-03 boot rule), T5 (SEC-04 key allow-list); fix list [consolidated.md](consolidated.md) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All four round 1 items are fixed as architecture v1.0.20 rules them.
- **SEC-01 (stray Sentry module names).** A Sentry module name written anywhere other than a static import now fails T7. This covers `createRequire`, `module.require`, `require.call`, concatenation, templates and escaped text.
- **SEC-02 (= QLT-01, test-file scan gap).** No path is skipped for `.test.` any more.
- **SEC-03 (boot order).** The init file can only be reached by a dynamic `import()` in `register()`, inside the `nodejs` branch, after `getEnv()`, and not in a `catch`.
- **SEC-04 (`init` options).** The `init` argument is an allow-list of seven keys.

The developer's tighter module-name pattern opens no bypass that an honest mistake could produce. It only lets through deliberate string manipulation, which is the same class as the `"@sen" + "try/"` split we already accepted (Info SEC-R2-03). The delta changes no `src/`, manifest or lock file.

Two new Minor gaps remain. Both sit in the boot check, both are dormant, and the C54 (b) S6 runtime case covers both. They go to C54 (c):
- **SEC-R2-01.** The env-check test accepts a `getEnv()` that never stops the import. Examples: a `try { getEnv() } catch { log }` that swallows the refusal, a call inside a nested arrow function, or a call under `if (false)`.
- **SEC-R2-02.** `src/instrumentation-node.ts` gets no guard and no ordering check yet. This is the deferral the orchestrator named.

| Severity | Count (new) |
|----------|-------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Round 1 findings
| ID | Round 1 | Status | Evidence (e274c0a) |
|----|---------|--------|--------------------|
| SEC-01 | Minor | **Fixed** | `strayModuleNames` (`tests/support/sentry-source.ts:109-152`) runs for every scanned file (`sentry-contract.ts:264`, no longer only files with references) and reports through T7 (`sentry-contract-names.ts:65-74`). Probes B1–B5 from round 1 are all detected, plus a template (`` `@sentry/${p}` ``) and an escaped name (`"@sentry/nextjs"`). The backslash in `worthParsing` (`sentry-contract-core.ts:56-60`) makes sure escaped files get parsed. On the tighter pattern, see SEC-R2-03 |
| SEC-02 (= QLT-01) | Minor (Major per master) | **Fixed** | `TEST_FILE` removed (`sentry-snapshot.ts:39-45`). `src/lib/monitor.test.helpers.ts`, `src/app/a.test.b/x.ts` and `src/lib/x.test.ts` with a bare `init` all fail T4. The exclusions match v1.0.20 (`ROOT_EXCLUDED` at the root only, plus `src/generated`, `tests`, `e2e`), apart from SEC-R2-04 |
| SEC-03 | Minor (contract) | **Fixed for `src/instrumentation.ts`** | `tests/support/sentry-boot.ts:78-96`. These now fail: a static import, a re-export or `require`, an import outside a function, an import in a `catch`, an import outside `register`, an import outside the `NEXT_RUNTIME === "nodejs"` branch, and an import before `getEnv()`. More than one boot module and any non-boot importer also fail (`:98-130`). Remaining gaps: SEC-R2-01 and SEC-R2-02 |
| SEC-04 | Info | **Fixed** | `keyProblems` (`sentry-contract-init.ts:283-303`) allows `dsn`, `dataCollection`, `beforeSend`, `spotlight`, `debug`, `environment` and `release`. Any other key fails, and so does a quoted or numeric key or a repeated key. Probes: `transport`, a quoted `"tunnel"` and `__proto__` are detected; `environment` plus `release` pass |
| SEC-05 | Info | Still true | Fails closed; rule-tagged messages; placeholder fixtures only |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope | `git diff --stat 4348521 e274c0a -- src package.json package-lock.json` | Empty: test-only |
| Tripwire tests | `npx vitest run` on the six `tests/config/sentry-*` and `age-gate-redaction` files, `--maxWorkers=2`, at 52de70b | **6 files, 418 passed** |
| With QA acceptance | Same run plus `tests/acceptance/nut-19/` | 15 files, 1080 passed, 1 todo. The run included two **uncommitted** QA files (`c73-boot.test.ts`, `c73-keys.test.ts`) that QA was writing in the worktree. The committed-only figure is the row above |
| Bypass probes | Detector at e274c0a copied out with `git show` to `.claude/tmp/c73-sec-probe-r2/` (scratch, D-041 (4)); `probe.ts` under Node 24 | 30 cases. **Detected:** all of SEC-01/02/04 above; for SEC-03, a static top-level import, an import before `getEnv`, no runtime guard, an import in a `catch`. **Not detected:** a `getEnv()` swallowed by `try/catch`, a `getEnv()` in a nested arrow function that is never called, `if (false) getEnv()`, an always-true guard `(NEXT_RUNTIME, "nodejs") === "nodejs"` (SEC-R2-01); `instrumentation-node.ts` running its boot function at module load (SEC-R2-02); `import(p)` with a variable path (known limit, Info); `.trim()`, `.split()`, `.toLowerCase()`, `.slice()` spellings and `"@sen" + "try/"` (SEC-R2-03). Prose `"see @sentry/nextjs docs"` correctly passes |
| Architecture on `master` | `git show origin/master:docs/04-architecture/architecture.md` | v1.0.19 (PR #113, b8bc212): §8 is on `master`, so ≥ v1.0.17 is met. v1.0.20 is not on `master` yet |
| Secret scan | gitleaks, trufflehog: not installed. Grep of added lines in `tests/support`, `tests/config`, `tests/acceptance/nut-19` for key, secret, token, password, private-key, Sentry ingest, `AKIA`, `ghp_` patterns | Only false positives (`operatorToken`, `TemplateLiteralToken`). No secrets |
| Dependency audit | Not run | No dependency change |

## Findings (new in round 2)
| ID | Severity | File:line | OWASP / CWE | Finding | Fix |
|----|----------|-----------|-------------|---------|-----|
| SEC-R2-01 | Minor | `tests/support/sentry-boot.ts:66-76` (`calledBefore`); architecture §8 T4 SEC-03 bullet | A05; CWE-696, CWE-390 | `calledBefore` accepts **any** `getEnv()` call that appears earlier in the source anywhere in `register`'s subtree. The call does not have to be a statement that runs and can stop the import. So these pass: `try { getEnv(); } catch (e) { console.error(e); }` followed by the import (the refusal is swallowed, and S6's only control for tracing is gone); `const later = () => getEnv();`; `if (false) getEnv();`. The guard check has the same looseness: `(process.env.NEXT_RUNTIME, "nodejs") === "nodejs"` passes. The architecture's "not inside its catch" covers the import, not a swallowing `try` around the check. **Scenario:** a developer wraps the env check in try/catch "so a bad variable only logs" and boots with `SENTRY_TRACES_SAMPLE_RATE=1`. Spans then stream without `beforeSend`, and T4 stays green. The C54 (b) S6 case (`register()` must refuse with `EnvValidationError`, no client) catches it at run time | Architect: T4 requires the `getEnv()` call to be an `ExpressionStatement` (or `await`/`const x =` statement) whose block is an ancestor of the import, with no function, conditional, loop or `try` that has a `catch` between them. Developer: walk from the call to `fn` and accept only `Block`, `ExpressionStatement`, `AwaitExpression`, `VariableStatement`/`VariableDeclarationList`/`VariableDeclaration` and an `if` whose then-branch is the guard. Add must-fail fixtures for the three shapes. **Carry to C54 (c)** if it is not done here |
| SEC-R2-02 | Minor (deferred) | `tests/support/sentry-boot.ts:85`; `sentry-contract-core.ts:44-47` | A05; CWE-696 | For `src/instrumentation-node.ts` (allowed by v1.0.20, created by NUT-153 AC-10), `badReference` only requires a dynamic import inside some function, not in a `catch`. It does not check that the function is the one `register` awaits, the guard, or the order after `getEnv()`. Probe: `instrumentation.ts` does `import "./instrumentation-node"` and `instrumentation-node.ts` does `async function boot() { await import("./sentry.server.config"); } void boot();`. That passes and runs `init` at module load, before S6. Harmless until the file exists | **Carry to C54 (c)** (the orchestrator's stated deferral). Before the PR that creates `src/instrumentation-node.ts` merges (NUT-153 / NUT-116 AC-10), apply the same checks: the helper is reached from `register` only by a dynamic import after the guard; its boot function holds the init-file import after a `getEnv()` statement (SEC-R2-01 form); it has no top-level call of that function. Optional and cheaper now: fail closed while the helper is absent, by dropping it from `BOOT_MODULES` until NUT-153 adds it together with the check |
| SEC-R2-03 | Info | `tests/support/sentry-source.ts:109` | CWE-693 | The developer's pattern `^@sentry(-internal)?/[\w.-]*(/\S*)?$` only lets through names that need deliberate string manipulation to become loadable: `"@sentry/nextjs ".trim()`, `"…#".split("#")[0]`, `"@SENTRY/…".toLowerCase()`, `"x@sentry/…".slice(1)`. It still catches every literal that a loader could use as written, the `"@sentry/"` concatenation prefix and template heads. That is the same deliberate-evasion class as `"@sen" + "try/"`, which round 1 left to human review. In exchange, prose strings in `src/` raise no false positive. **Judgement: acceptable, no bypass by honest mistake** | None now. If the stricter form is ever wanted, flag any literal that *contains* `@sentry/` and is a call argument or the receiver of a string method. That stays prose-safe for log messages and UI copy |
| SEC-R2-04 | Info | `tests/support/sentry-snapshot.ts:10, 36`; architecture §8 T4 exclusions | — | v1.0.20 lists `node_modules` among the folders "matched as exact names at the repository root only (a folder of the same name deeper in the tree is scanned)". The code skips `node_modules` at **any** depth, and `tests/config/sentry-snapshot.test.ts:15-17, 192-193` deliberately tests that. The risk is negligible, because `.gitignore:14` (`node_modules`, any depth) keeps such a folder out of the CI checkout unless someone force-adds it. But the contract text and the code disagree | Architect: reword so that `node_modules` is excluded at any depth (gitignored), separately from the root-only list. Or the developer narrows `isEntered` to the root. Either is fine; record which |
| SEC-R2-05 | Info | whole delta | — | Good practice. Every v1.0.20 rule has must-fail fixtures that name the rule and line. The boot rule's messages explain *why* a static import is unsafe. The key allow-list rejects quoted, numeric and repeated keys. The `\\` pre-filter answers QLT-02 without decoding. Still test-only and dependency-free. `import(p)` with a variable path stays undetectable by a source scan. Next.js cannot bundle that for a local file anyway, so it is not a working route to the init file | — |

## C73 closure statement
**C73 can close when #110 merges.** Every part of the rule in [security.md](security.md) and the consolidated record is met:

| Part | Status |
|------|--------|
| F1–F3 (and F6) | Met on the merge of #110, with F2 now conforming to v1.0.20 (SEC-02 = QLT-01 fixed) |
| F4, F5 decisions | Met in architecture v1.0.17, with v1.0.20 refinements |
| Architecture ≥ v1.0.17 on `master` | Met: v1.0.19 by PR #113 (b8bc212) |

**Moves to C54 (c)** (hard stop: before the PR that adds `@sentry/*`, NUT-116 T6, merges; item 4 before the PR that creates `src/instrumentation-node.ts` merges):
1. **F4 code:** the `parseEnv` S6 allow-list at build and boot (NUT-116 AC-6).
2. **SEC-R2-01:** `getEnv()` must be an executed, non-swallowed statement before the import. This needs the architect's wording and a detector fix, unless the C54 (b) S6 case is accepted as the only control.
3. **Architecture v1.0.20 on `master`.** The tripwire now enforces the v1.0.20 boot rule and key allow-list, but `master` §8 (v1.0.19) does not describe them, so a failure message would point to text that is missing there.
4. **SEC-R2-02:** the `instrumentation-node.ts` guard and order checks, before the PR that creates that file merges.
5. SEC-R2-04 wording (Info, architect).

Nothing from round 1 is still open: SEC-01 to SEC-04 are fixed, and the F5 tests-tree line is in v1.0.20.

## Issues for other roles
- **master:** record C73 closed on the #110 merge and the C54 (c) transfers 1 to 5 above.
- **solution-architect:** SEC-R2-01 (rewrite the T4 SEC-03 bullet so `getEnv()` is a statement that runs and is not inside a `try` with a `catch`, and the guard is a plain comparison); SEC-R2-04 (`node_modules` depth wording); bring v1.0.20 to `master` before NUT-116 T6.
- **developer (NUT-116 or a follow-up):** the SEC-R2-01 detector change and fixtures; SEC-R2-02 before NUT-153 AC-10.
- **qa-engineer:** two uncommitted files (`tests/acceptance/nut-19/c73-boot.test.ts`, `c73-keys.test.ts`) were in `wt-s2-dev1` during this review. Commit or remove them, and consider must-fail cases for the SEC-R2-01 shapes in the C54 (b) S6 runtime case.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Round 1: SEC-01, SEC-02, SEC-03 (for `instrumentation.ts`) and SEC-04 Fixed. New: Blocker 0, Critical 0, Major 0, Minor 2 (SEC-R2-01, SEC-R2-02), Info 3 (SEC-R2-03, SEC-R2-04, SEC-R2-05)
- C73: **can close when #110 merges**; items 1 to 5 move to C54 (c)
- Artefacts written/updated: `docs/06-reviews/NUT-19-c73/security-r2.md`
- Jira / GitHub updates: PR #110 summary comment; Jira NUT-19 hand-off comment
- Open questions: none
- Risks raised: v1.0.20 rules are enforced by the tripwire but not yet described in `master` §8
- Tooling gaps: gitleaks, trufflehog and semgrep not installed locally (CI runs Gitleaks)
- Recommended next agent: orchestrator (story gate for #110); master (record the C73 closure and the C54 (c) transfers); solution-architect (SEC-R2-01, SEC-R2-04)
