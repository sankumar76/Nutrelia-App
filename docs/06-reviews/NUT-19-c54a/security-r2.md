# Review Report: NUT-19 C54 (a), PR #95, Security (round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (re-review of round 1: [security.md](security.md)) |
| Base…branch | round 2 diff `0fb3fa2..ffdad2c`; full PR `origin/master...test/NUT-19-c54a-sentry-tripwire` |
| Commit reviewed | ffdad2c |
| Contract | architecture v1.0.16, §8 "Sentry contract" S1 to S5, tripwire rules T1 to T8; §7 NFR-04 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix pass applies the §8 contract as written. All four round 1 findings are fixed. The detector now reads the TypeScript syntax tree, so comments and strings no longer matter. It checks each `init` on its own and requires major 11 and an exact pin. It requires the full S3 `dataCollection` literal with `satisfies ExhaustiveDataCollection`, and it rejects a spread, an `as` cast or a computed key anywhere in the `init` argument. `beforeSend` must be `scrubSentryEvent`, imported from the allow-list module. The forbidden S3 and S5 names are rejected, imports are limited to the allow-list, client and Edge init are rejected, npm aliases and lock-file keys activate the tripwire, and T8 requires the runtime proof file. Every rule has a failing fixture that checks for that rule and file. The tripwire is dormant on today's repository.

Three new Minor gaps remain. None is exploitable today because no `@sentry/*` package exists.
1. T4 finds an `init` call only by the shape of its callee. Any indirection runs an unchecked `init` with v11's default data collection (SEC-R2-01).
2. The scan never reads some locations: directories outside `src/` and the repository root, and any directory named `generated` (SEC-R2-02).
3. The contract does not cover the SDK's environment-variable fallbacks or the `spotlight` option, which can turn on paths that bypass `beforeSend` (SEC-R2-03, for the architect).

| Severity | Count (new) |
|----------|-------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 2 |

## Round 1 findings

| ID | Round 1 | Status | Evidence (ffdad2c) |
|----|---------|--------|--------------------|
| SEC-01 | Major | **Fixed** | v10 model removed. T2 `versionProblems` (`tests/support/sentry-contract.ts:231-257`) requires major 11 from the lock file, or from `package.json` when there is no lock entry. T5 `dataCollectionProblems`/`bypassProblems` (`:372-436`) require the exact S3 block plus `satisfies ExhaustiveDataCollection` imported from the SDK, and reject a spread, an `as` cast, `<T>x` and computed keys anywhere in the argument. T6 (`:316-348`) requires `beforeSend: scrubSentryEvent`, not a `delete`. T7 (`:90-100`, `:458-470`) bans `sendDefaultPii`, `includeLocalVariables`, `localVariablesIntegration` and the S5 tracing and log names. Fixtures: SEC-01 spread plus cast (`tests/config/sentry-contract.test.ts:350-356`), v10 and v12 lock entries (`:188-199`), each S3 key changed or missing (`:315-337`). The failure messages no longer point to `sendDefaultPii` (`:576-580`; `age-gate-redaction.test.ts` `FAILURE_MESSAGE`) |
| SEC-02 | Minor | **Fixed** | No joined text: `initProblems` runs per file and per call (`sentry-contract.ts:439-455`). T3 (`:260-287`) rejects `instrumentation-client.*`, `sentry.client.config.*` and `sentry.edge.config.*`, and rejects a Sentry import in a `"use client"` file, in `global-error.tsx` or under `src/components/`. Fixtures: second bare `init` in the same file and in another file (`sentry-contract.test.ts:258-273`), client, Edge and browser files (`:224-248`). One new indirection gap is in SEC-R2-01 |
| SEC-03 | Minor | **Fixed** | T1 (`sentry-contract.ts:147-189`) checks keys and `npm:@sentry(-internal)/` values in all four dependency sections and in `overrides` (at any depth), checks every `node_modules/@sentry(-internal)/` lock key (nested too) and checks `@sentry-internal/` imports. T2 fails an alias under another name (`sentry-contract.test.ts:176-181`). Any real install pulls `@sentry/core` into the lock file, so tarball and git installs also activate the tripwire |
| SEC-04 | Minor | **Fixed** | T8 `proofProblems` (`sentry-contract.ts:505-531`): once T1 is active, `tests/integration/sentry-envelope.test.ts` must exist and contain the identifiers `registerAction` and `*transport*`. Comment-only mentions fail (`sentry-contract.test.ts:545-550`). The check is "present and referenced", as T8 specifies; the content of the proof is reviewed in STORY-01.08 |
| SEC-05 | Info | **Resolved** | Regexes replaced by the TypeScript AST (`tests/support/sentry-source.ts`). The comment-in-string and URL `//` tricks are fixtures (`sentry-contract.test.ts:298-307`) |
| SEC-06 | Info | Still true | Fails closed, adds no dependency (`typescript` is already a devDependency), no secrets, placeholder fixtures only |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope | `git diff --stat 0fb3fa2..ffdad2c` | 4 test files (+1471/−196): `tests/config/sentry-contract.test.ts` (new), `tests/support/sentry-contract.ts` (new), `tests/support/sentry-source.ts` (new), `tests/config/age-gate-redaction.test.ts`. No source, config, manifest or lock-file change |
| Tripwire tests | `npx vitest run tests/config/sentry-contract.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=1` | **160 passed** on a clean tree at ffdad2c. The first run showed 1 failure while another agent had an uncommitted edit in `tests/support/sentry-contract.ts`. That edit was gone a minute later, and the rerun on the clean tree passed. QA was also editing `docs/07-qa/**` in the same worktree at the time |
| Dormant today | `grep sentry package.json`; count `node_modules/@sentry` in `package-lock.json` | 0 and 0. The repository check passes because T1 finds no Sentry |
| Rule-specific fixtures | Read `expectProblem` (`sentry-contract.test.ts:75-78`) | Each must-fail case checks for `^<rule> (…) <file>(:line)?: `, so a fixture that fails for another rule does not pass. T1 to T8 each have at least one case |
| Bypass probes | Both support modules copied outside the repository (scratchpad, imports pointed at the worktree's `typescript`), then run under Node 24 type stripping against the compliant fixture plus one extra file each | 12 cases not detected (SEC-R2-01: parenthesised, non-null, comma and `as` callee; `.call`, `.apply`; local alias of `init` and of `Sentry.init`; object holder; wrapper module `export { init }`; SEC-R2-04 shadowed `scrubSentryEvent`). Detected: `init?.()`, a destructured namespace, and all round 1 probes P1 to P8 (now fixtures). The repository was not changed |
| SDK environment fallbacks | `npm pack @sentry/node@11.27.0` into the scratchpad (read only, nothing installed); read `build/esm/sdk/index.js:120-165`, `build/esm/utils/spotlight.js`, `build/esm/integrations/spotlight.js`; Context7 `/getsentry/sentry-javascript` | `tracesSampleRate` falls back to `process.env.SENTRY_TRACES_SAMPLE_RATE`. `traceLifecycle` falls back to `SENTRY_TRACE_LIFECYCLE` and defaults to `"stream"`. `spotlight` falls back to `SENTRY_SPOTLIGHT` (true or a URL), and the Spotlight integration then POSTs every envelope to that URL (`client.on("beforeEnvelope")`). See SEC-R2-03 |
| Secret scan | gitleaks/trufflehog not installed; grep of the round 2 diff for DSN, key, token, password and private-key patterns | No matches. Fixtures use `env.sentryDsn` and placeholder names only |
| Dependency audit | not run | No dependency change. `npm audit --audit-level=high` runs in CI |
| SAST | semgrep not installed | Manual review of the diff and AST probes |

## Findings (new in round 2)
| ID | Severity | File:line | OWASP / CWE | Issue and attack scenario | Suggested fix |
|----|----------|-----------|-------------|---------------------------|---------------|
| SEC-R2-01 | Minor | `tests/support/sentry-source.ts:150-170`; `tests/support/sentry-contract.ts:439-455`, `:473-501` | A04 Insecure design; CWE-693 | T4 recognises an `init` call only when the callee is exactly `init`, an alias of `init`, `S.init` or `S["init"]`. The `init` binding and the `Sentry.init` member are allowed in every other position too. So `const start = Sentry.init; start({ dsn })`, `(init)({ dsn })`, `init!({ dsn })`, `(0, init)(…)`, `Sentry.init.call(undefined, { dsn })`, `init.apply(…)`, `{ init }.init(…)`, and a wrapper module `import { init } from "@sentry/nextjs"; export { init };` called from another file all pass with no T5 or T6 check. The wrapper module is a common "one Sentry module" pattern; the T7 fixture rejects `export { init } from "@sentry/nextjs"` but not the two-line form. **Scenario:** a later story adds a second `init` (a job or worker) through such a module. CI stays green. That `init` runs with v11 defaults (cookies, headers, all HTTP bodies, user info and stack-frame variables) and no allow-list scrubber, which is the outcome C54 exists to stop. The C54 (b) runtime test does not see it because it uses the main `init`. Not exploitable today (dormant) | Allow `init` (named binding) and `<namespace>.init` only as the direct callee of a call; any other reference is a T4 problem naming the file and line. Look through parentheses and `!` on the callee, so `(init)(…)` and `init!(…)` are still checked as calls. Add failing fixtures for the local alias, `.call`, a parenthesised callee and the wrapper `export { init }`. About 15 lines in `importProblems`/`namespaceUses` |
| SEC-R2-02 | Minor | `tests/config/age-gate-redaction.test.ts:89`, `:96-109` | A04; CWE-693 | The repository snapshot reads only `src/**` and files directly in the root. It skips **every** directory named `generated` or `node_modules`, at any depth, not just `src/generated`. T3 says "outside `node_modules`" and T4 says "each file that calls `init(`" with no location limit. A `src/lib/generated/sentry.ts` or a `config/sentry.ts` (outside `src/`, imported by `src/instrumentation.ts` through a relative path; `tsconfig` includes `**/*.ts`) is never checked by T3 to T7. T1 and T8 still apply, so CI stays green. No such file exists today: `src/generated` is the only match, and `src/` imports nothing from outside `src/` | Skip only the exact path `src/generated` (Prisma output) and `node_modules`. Run T3's file-name check repository-wide (excluding `node_modules`, `.next`, `coverage`, `.claude`, `claude-agent-team-kit`). Either scan the remaining top-level code directories (`scripts`, `prisma`, `data`) for T4 to T7, or add a T4 check that no file outside the scanned set imports `@sentry/`. Add a fixture-level test of `sourcePaths` pruning |
| SEC-R2-03 | Minor (contract) | architecture §8 S5 and T7; no PR file | A05 Security misconfiguration; CWE-359 | The tripwire is source-only and the contract has no rule for SDK settings that come from the environment or from an option it does not name. Checked in `@sentry/node@11.27.0`: (1) without `tracesSampleRate` in code (which T7 requires), setting `SENTRY_TRACES_SAMPLE_RATE` in the Vercel environment turns tracing on, and spans stream (`traceLifecycle` defaults to `"stream"`) without passing `beforeSend`, which S5 forbids. (2) `SENTRY_SPOTLIGHT=<url>`, or a `spotlight` option (not banned by T7), makes the SDK POST every envelope to that URL. **Scenario:** an engineer follows Sentry's setup docs and adds `SENTRY_TRACES_SAMPLE_RATE` to Vercel. Spans with route, URL path and Prisma span data then leave without the allow-list scrubber, while CI and the C54 (b) test (run without that variable) stay green | Architect, in §8 S5 and T7: (a) add `spotlight` to the forbidden names, or require `spotlight: false` in every `init`; (b) make the validated env schema (`src/server/config/env-schema.ts`) reject `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACE_LIFECYCLE` and `SENTRY_SPOTLIGHT` at startup, or state another way that S5 holds whatever the environment says; (c) have the C54 (b) runtime test set `SENTRY_TRACES_SAMPLE_RATE=1` and assert that the envelope has no span or transaction item. Not a blocker for #95 |
| SEC-R2-04 | Info | `tests/support/sentry-contract.ts:316-348` | CWE-693 | T6 checks that the name `scrubSentryEvent` is used and imported, but not that the use refers to the import. A block-scoped `const scrubSentryEvent = (e) => e` before `init` passes (probe B9). T8 checks only that the identifiers are present. Both are odd code that a reviewer would see, and C54 (b) proves the behaviour | No change needed. Optionally, resolve the identifier with `ts.createProgram` checker symbols if the module grows |
| SEC-R2-05 | Info | whole diff | — | Good practice. The detector uses the AST, so comments and strings have no effect. It fails closed on anything it cannot evaluate (`UNSUPPORTED`, a non-literal argument, duplicate keys, getters, shorthand properties). Problems are rule-tagged and name the file and line. Fixtures check for the specific rule. The detector is a pure function over a snapshot, adds no dependency and stores no secrets | — |

<details><summary>Detailed notes and code suggestions</summary>

### SEC-R2-01: `init` only as a direct callee
```ts
// in importProblems: after collecting namespaceUses / named imports
const initLocals = new Set(imports.named.filter((n) => n.imported === "init").map((n) => n.local));
const checked = new Set(initCalls(tree, imports).map((call) => calleeRoot(call.expression)));
for (const node of descendants(tree)) {
  const isInitRef =
    (ts.isIdentifier(node) && initLocals.has(node.text) && !isBindingOrPropertyName(node)) ||
    (ts.isPropertyAccessExpression(node) && node.name.text === "init" && isNamespace(node.expression, imports.namespaces));
  if (isInitRef && !checked.has(node)) found.push(problem(RULE.init, file.path, "init may only be called directly", lineOf(tree, node)));
}
```
`calleeRoot` looks through `ParenthesizedExpression` and `NonNullExpression`, and `isInitCallee` should do the same. Then `(init)(…)` and `init!(…)` are checked as real calls instead of being rejected.

### SEC-R2-03: evidence
`@sentry/node@11.27.0` `build/esm/sdk/index.js`:
```js
function getTracesSampleRate(tracesSampleRate) {
  if (tracesSampleRate !== void 0) return tracesSampleRate;
  const sampleRateFromEnv = process.env.SENTRY_TRACES_SAMPLE_RATE;
  ...
```
`build/esm/utils/spotlight.js`: `undefined` option defers to `SENTRY_SPOTLIGHT` (bool or URL); `build/esm/sdk/index.js:106` pushes `spotlightIntegration({ sidecarUrl })`, which sends each envelope with `http.request` on `beforeEnvelope`.
</details>

## Issues for other roles
- **solution-architect:** SEC-R2-03. Amend §8 S5 and T7 to cover the `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACE_LIFECYCLE` and `SENTRY_SPOTLIGHT` environment fallbacks and the `spotlight` option. Also note that S2 allows `withSentryConfig` in `next.config.ts`, but T7's import allow-list does not include it. A STORY-01.08 source-map upload would then fail T7 (fail closed, not a leak). Either add it to the allow-list with a `tunnelRoute` check, or state that it is out of scope for v1.0.
- **scrum-master (STORY-01.08, C54 (b)):** run the whole-envelope test once with `SENTRY_TRACES_SAMPLE_RATE=1` set, and assert that no span or transaction item is sent.
- **developer / orchestrator:** SEC-R2-01 and SEC-R2-02 are small. Fix them in this PR if a fix pass runs for other reviewers. Otherwise they become a condition on C54 (c): no `@sentry/*` PR merges until both are closed.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Round 1: SEC-01, SEC-02, SEC-03 and SEC-04 Fixed; SEC-05 Resolved. Round 2 new findings: Blocker 0, Critical 0, Major 0, Minor 3 (SEC-R2-01, SEC-R2-02, SEC-R2-03), Info 2
- Artefacts written/updated: `docs/06-reviews/NUT-19-c54a/security-r2.md`
- Jira / GitHub updates: NUT-19 hand-off comment; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: SEC-R2-03 (contract gap on SDK environment fallbacks), for the solution-architect
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally (CI runs Gitleaks)
- Recommended next agent: orchestrator (consolidate round 2); solution-architect for SEC-R2-03
