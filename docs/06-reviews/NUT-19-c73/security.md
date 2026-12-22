# Review Report: NUT-19 C73 (#101), PR #110, Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 (closure check of C73; earlier rounds: [NUT-19-c54a/security-r2.md](../NUT-19-c54a/security-r2.md)) |
| Base…branch | `origin/master...test/NUT-19-c73-tripwire-hardening` (merge base 1e312b5) |
| Commit reviewed | f99460c (CI 49675114772 green) |
| Contract | architecture v1.0.19 (ledger branch), §8 "Sentry contract" S1 to S6, T1 to T8 (S6/T4/T5/T7/T8 amended in v1.0.17); D-041; #101 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The PR is test-only: 15 files under `tests/`, no `src/`, configuration, manifest or lock-file change, and no new dependency. It does what #101 F1 to F3 and the architect's v1.0.17 rulings ask. All 13 indirect-`init` shapes from round 2 (SEC-R2-01) now fail T4 with a file and line. The scan reads the whole repository minus the listed exclusions (SEC-R2-02), with one deviation (SEC-02 below). F3 has a must-fail test and its negative case. T5 requires `spotlight: false` and `debug: false`. T7 refuses `withSentryConfig` and `spotlightIntegration`. T8 requires the S6 variables in the runtime proof. The tripwire is still dormant on today's repository.

Three new Minor gaps, none exploitable while no `@sentry/*` package exists:
1. A Sentry module loaded by something other than a literal `import`, `require` or `import()` is invisible to T4 and T7 (SEC-01).
2. Every path that contains `.test.` is left out of the scan, which the architecture's exclusion list does not allow (SEC-02).
3. T4 accepts any import of the init file by `src/instrumentation.ts`, including a top-level static import. Such an import runs `init` before the S6 boot check (SEC-03, architect).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 2 |

## C73 closure statement
C73 (D-041 (1), #101, `project-state.md` C73) has five parts:

| Part | Requirement | Status at f99460c |
|------|-------------|-------------------|
| F1 (SEC-R2-01 = QLT-R2-01) | `init` only as the direct callee; indirect shapes fail | **Met on merge of #110.** All 13 round 2 shapes are detected (probe table below) and have fixtures in `tests/config/sentry-contract-init.test.ts` |
| F2 (SEC-R2-02) | Exact exclusions; T3 repository-wide | **Met on merge**, with SEC-02 below (an extra `.test.` exclusion). T3 reads `repository.paths` (every file outside `node_modules`, `.git`, `.next`, `coverage`, `.claude`, `claude-agent-team-kit`); `src/lib/generated/**` and `config/**` are scanned |
| F3 (QLT-R2-02) | Must-fail test for T7 on an init file outside `src/` | **Met on merge.** `tests/config/sentry-contract-names.test.ts:64-97` |
| F4 (SEC-R2-03) | D-041 (1): "F4 … in the architecture" before any `@sentry/*` PR merges | **Decision met** (architecture v1.0.17 S6, T5, T8). **Implementation not done and not due here.** The `parseEnv` allow-list is `src/` code, and architecture S6 assigns it to STORY-01.08. NUT-116 carries it as **AC-6**, task T4, sequenced before T6, the task that adds the pin. T8 already forces the S6 case into the runtime proof in that same PR |
| F5 | `withSentryConfig`, init location and count, tests tree | **Decision met** (v1.0.17 S2, T4); T4 and T7 implemented here. The §10 tests tree still lists only two of the eight support files (architect) |
| Ledger | master (#101 comment): architecture §8 v1.0.15+ on `master` before NUT-116 starts | **Not met.** `origin/master` has architecture **1.0.12** and no "Sentry contract" section (`git show origin/master:docs/04-architecture/architecture.md`). Every tripwire failure message points to a section that does not exist on `master` yet |

**Ruling (for master to record).** C73 can close with F4's implementation tracked under NUT-116. It does not have to stay open for the `parseEnv` code, because:
- D-041 (1) asks for the F4 decision in the architecture, and it is there.
- The risk F4 covers exists only once `@sentry/*` is installed. Its control lands in the same PR, through NUT-116 AC-6 (T4 before T6).
- C54 (b) and (c) already hard-stop that merge.
- T8 mechanically forces the S6 runtime case into that PR.

**C73 is not closed today, however.** It closes when **both** of these are true:
1. **#110 is merged** (F1 to F3, F6).
2. **The ledger docs PR, with architecture ≥ v1.0.17, is on `master`.**

When it closes, master should record two transfers explicitly:
- **(a)** F4 implementation → NUT-116 AC-6. Reviewer-security verifies it under C54 (c) at the NUT-116 gate. That check includes SEC-03: the init file must be imported only after the env check.
- **(b)** SEC-01 and SEC-02, if they are not fixed in this PR, become C54 (c) items with the same hard stop: closed before NUT-116 T6 merges.

C73 does not need to reopen for them. They are new gaps found in this round, not unfinished F1 or F2 work.

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope | `git diff --stat origin/master...HEAD` | 15 files, all under `tests/` (+1901/−819). `git diff … -- package.json package-lock.json src` is empty |
| Tripwire tests | `npx vitest run tests/config/sentry-*.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=2` in `wt-s2-dev1`, clean tree at f99460c | **6 files, 315 passed** |
| Dormant today | `tests/config/age-gate-redaction.test.ts` repository check (part of the run above) | Passes; T1 finds no Sentry |
| Round 2 bypass shapes | Detector copied to `.claude/tmp/c73-sec-probe/` (scratch copy, D-041 (4)); `probe2.ts` under Node 24 type stripping, compliant fixture plus one probe file each | **All detected:** parenthesised, `!`, `(0, init)`, `(0, Sentry.init)`, `as` callee, `.call`, `.apply`, local alias, alias of `Sentry.init`, object holder, wrapper module, `export default init`, `boot(init)`. Also detected: a default-import namespace destructured, a second importer of the init file, an init in `src/lib/generated/`, an init in `config/`, `Sentry?.init`, `` Sentry[`init`] ``, and a `with (Sentry)` block |
| New bypass probes | `probe.ts` in the same scratch copy | **Not detected:** B1 `createRequire(import.meta.url)("@sentry/nextjs").init(…)` in `src/`; B2 `import("@sentry/" + "nextjs")`; B3 `module.require(…)`; B4 `require.call(null, …)`; B5 `createRequire` in `scripts/`; B6 top-level `import "./sentry.server.config"` in `src/instrumentation.ts`; B9 extra `init` options (`transport`, `tunnel`, `integrations: (d) => d`). Detected: B7 `` require(`@sentry/nextjs`) ``, B8 `import S = require(…)`. Predicate: `isScannedSource` is false for `src/server/obs.test.helpers.ts` and `src/lib.test.x/sentry.ts` |
| NUT-116 coverage of F4 | Jira NUT-116 (Ready For Dev) | AC-6 = S6 env allow-list at build and boot; T4 (env) precedes T6 (pin); gate "#101 on `master` before T6" |
| Secret scan | gitleaks, trufflehog: not installed. `git diff origin/master...HEAD` added lines grepped for key, secret, token, password, private-key, Sentry DSN/ingest, `AKIA`, `ghp_` patterns | No matches. Fixtures use `env.sentryDsn` and `http://127.0.0.1:1` only |
| Dependency audit | Not run | No dependency change; CI runs `npm audit --audit-level=high` |
| SAST | semgrep not installed | Manual review of the diff plus the AST probes above |

## Findings
| ID | Severity | File:line | OWASP / CWE | Finding | Fix |
|----|----------|-----------|-------------|---------|-----|
| SEC-01 | Minor | `tests/support/sentry-source.ts:81-97` (`callReference`), `:100-107`; `tests/support/sentry-contract-names.ts:52-55` | A04 Insecure design; CWE-693 | Module references are recognised only as `import`/`export … from`, `import x = require(…)`, a bare `require("…")`, or `import("…")` with a literal specifier. A Sentry module loaded any other way produces no reference, so T4 counts no `init` and T7 sees no import. The cases are `createRequire(import.meta.url)("@sentry/nextjs")` (a normal pattern in `.mjs` scripts), `module.require`, `require.call`, and `import("@sentry/" + "nextjs")`. **Scenario:** a later job or script starts its own client this way. CI stays green (T1 is active through `package.json`, but no rule fires), and that client runs with v11 default data collection (headers, cookies, bodies, user info) and no `scrubSentryEvent`. The cause needs unusual code, so this is Minor (same class as SEC-R2-01). Probes B1 to B5 | Fail closed on the text. Any string or template literal whose text matches `/^@sentry(-internal)?\//` and is not the specifier of a static `ImportDeclaration` is a T7 problem: "a Sentry module may only be named in a static import". This also catches `"@sentry/" + "nextjs"`, because the literal `"@sentry/"` matches. Add must-fail fixtures for B1, B2 and B5 |
| SEC-02 | Minor | `tests/support/sentry-snapshot.ts:10`, `:23-29`; `tests/config/sentry-snapshot.test.ts:66-67` | A04; CWE-693 | `isScannedSource` drops every path matching `/\.test\./`, anywhere in the **full path**. The architecture's T4 exclusion list (`node_modules`, `.next`, `coverage`, `.claude`, `claude-agent-team-kit`, `src/generated`, `tests/`, `e2e/`) has no such entry. The PR body says "exact exclusions per architecture" and does not list this one. The old code matched the file name only; this match also drops whole directories such as `src/lib.test.x/`. **Scenario:** a module named `src/server/obs.test.helpers.ts`, or one in a `*.test.*` directory, imported by app code, holds a second `init`. T4 to T7 never read it | Preferred: scan colocated `src/**/*.test.*` too (fail closed; a unit test that imports allow-listed `@sentry/nextjs` types stays green, and one that calls `init` should fail). Otherwise match the basename only, with `/\.test\.(c\|m)?(t\|j)sx?$/`, and ask the architect to add "colocated `*.test.*` files" to the T4 exclusion list. Change the `skips src/a.test.ts` expectation to match |
| SEC-03 | Minor (contract) | `tests/support/sentry-contract-init.ts:101-112`; architecture §8 T4 | A05 Security misconfiguration; CWE-696 (incorrect behaviour order) | S2 and S6 require the init file to be imported **inside `register()`'s `NEXT_RUNTIME === "nodejs"` branch, after the env check**. T4 checks only *who* imports it. A top-level `import "./sentry.server.config"` in `src/instrumentation.ts` passes (probe B6). It runs `init` at module load, before `parseEnv` can refuse `SENTRY_TRACES_SAMPLE_RATE` or `SENTRY_SPOTLIGHT`, and in every runtime that loads `instrumentation.ts`. That defeats the boot leg of S6, which is tracing's only control. The C54 (b) S6 case should catch it at run time if it asserts that no client exists after `register()`. A static check is cheap defence in depth | Architect: amend T4 so the one reference from `src/instrumentation.ts` is a `dynamic-import` inside the body of `register`, after the env-check call. Developer (here or in NUT-116): `referenceLinesTo` already knows the `kind`; require `kind === "dynamic-import"` with an enclosing `FunctionDeclaration` named `register`, and add a must-fail fixture for the top-level form |
| SEC-04 | Info | `tests/support/sentry-contract-init.ts:299-320`; architecture §8 S3 | A05; CWE-183 | T5 checks that the required `init` keys are present and the forbidden names absent, but it has no allow-list of top-level option keys. `transport`, `tunnel`, `integrations: (d) => d`, `beforeSendTransaction` and similar pass (probe B9). Events still pass `beforeSend`, so nothing unscrubbed leaves today. Still, a custom `transport` or `tunnel` sends them to a destination the contract does not name. S3 says the argument "contains exactly" the block, which may or may not be meant as an allow-list | Architect: state whether S3 is an allow-list of top-level keys (for example `dsn`, `dataCollection`, `beforeSend`, `spotlight`, `debug`, `environment`, `release`). If it is, T5 refuses any other key. This is the same allow-list approach as S4 and S6 |
| SEC-05 | Info | whole diff | — | Good practice. Rule-tagged messages name the file and line. Exclusions are named constants with predicate tests, including look-alike directories (`src/generated-clients`, `tests-helpers`, `e2e2`). The walk fails closed on unreadable entries. Fixtures use placeholder values only. Mutation evidence: 24 of 24 mutants killed (Dev Record). The F4 split follows architecture S6. No secrets, no new dependency | — |

<details><summary>Code suggestions</summary>

SEC-01, in `moduleReferences` or as a T7 helper:
```ts
const specifiers = new Set(
  tree.statements.filter(ts.isImportDeclaration).map((s) => s.moduleSpecifier),
);
for (const node of descendants(tree)) {
  const text = ts.isStringLiteralLike(node) ? node.text
    : ts.isTemplateHead(node) ? node.text : undefined;
  if (text !== undefined && SENTRY_MODULE.test(text) && !specifiers.has(node as ts.Expression)) {
    found.push(formatProblem(RULE.names, path, "a Sentry module may only be named in a static import", lineOf(tree, node)));
  }
}
```

SEC-03:
```ts
const fromInstrumentation = referencesTo(INSTRUMENTATION_FILE, INIT_FILE);
const ok = fromInstrumentation.length === 1 && fromInstrumentation[0].kind === "dynamic-import"
  && enclosingFunctionName(fromInstrumentation[0].node) === "register";
```
</details>

## Issues for other roles
- **master:** record the C73 ruling above. C73 closes when #110 is merged **and** architecture ≥ v1.0.17 is on `master`. At closure, transfer F4's implementation to NUT-116 AC-6 under C54 (c), and SEC-01 and SEC-02 (if not fixed here) to C54 (c) as well.
- **solution-architect:** SEC-03 (T4 ordering amendment), SEC-04 (is S3 a top-level option allow-list?), the SEC-02 exclusion wording, and the §10 tests-tree line for the six new support files (F5 remainder).
- **developer:** SEC-01 and SEC-02 are about 20 lines plus fixtures. Fix them in this PR if any fix pass runs for another reviewer.
- **orchestrator:** the ledger docs PR (architecture v1.0.12 → v1.0.19 on `master`) is now on the critical path to closing C73 and to NUT-116 T6.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Blocker 0, Critical 0, Major 0, Minor 3 (SEC-01, SEC-02, SEC-03), Info 2 (SEC-04, SEC-05)
- C73: F1 to F3 met on the merge of #110; F4 and F5 decisions met (v1.0.17); F4 implementation transfers to NUT-116 AC-6 under C54 (c). **C73 closes only once #110 is merged and the ledger docs PR (architecture ≥ v1.0.17) is on `master`.**
- Artefacts written/updated: `docs/06-reviews/NUT-19-c73/security.md`
- Jira / GitHub updates: PR #110 summary comment; Jira NUT-19 hand-off comment
- Open questions: none
- Risks raised: architecture on `master` is 1.0.12, so the tripwire messages point to a section that is missing there (ledger PR)
- Tooling gaps: gitleaks, trufflehog and semgrep not installed locally (CI runs Gitleaks)
- Recommended next agent: orchestrator (consolidate the wave); master (C73 ruling); solution-architect (SEC-03, SEC-04)
