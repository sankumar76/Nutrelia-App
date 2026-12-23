# Review Report — NUT-19 C54 (a) (PR #95) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (fix-pass delta only) |
| Delta | `0fb3fa2..ffdad2c`: new `tests/support/sentry-source.ts`, `tests/support/sentry-contract.ts`, `tests/config/sentry-contract.test.ts`; Sentry half of `tests/config/age-gate-redaction.test.ts` rewritten |
| Commit reviewed | ffdad2c (PR head is now 40a131b, which adds QA docs only, with code identical to ffdad2c) |
| Contract | architecture v1.0.15+ §8 "Sentry contract" S1 to S5, tripwire rules T1 to T8 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All six round 1 quality findings are fixed or no longer apply under the v11 contract. The detector now reads the TypeScript syntax tree, so comments and strings can neither hide a call nor fake one. It checks each `init` call on its own, from its own file. Every rule T2 to T8 has must-fail fixtures that assert the **specific rule and file** (`expectProblem`, anchored regex `^T<n> \(…\) <file>(:line)?: `), not just "some problem". The compliant fixture returns `[]`, and the tripwire is dormant on today's repository. One new Minor: the `init` binding used in any way other than a direct call is never checked, so a bare init through an alias, a local re-export or a parenthesised callee passes (QLT-R2-01). The C54 (b) runtime proof that T8 requires backs this up. One Minor test gap (QLT-R2-02).

| Severity | Open |
|----------|------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff --stat 0fb3fa2..ffdad2c` | 4 files, +1471 / −196, test code only, no `src/` |
| Target files | `npx vitest run tests/config/sentry-contract.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=1` (wt-s2-dev1) | 2 files, **160 / 160 pass** (16.1 s). Run on a clean tree at 40a131b, with `git status` empty before and after |
| Detector probes | The committed `sentry-source.ts` and `sentry-contract.ts` were copied with `git show ffdad2c:` into the session scratchpad (outside the repo) and run with `jiti`, on 17 cases (Q0 to Q16) | Cited per finding. Q0, the compliant repository, returns `[]` |
| Dormancy evidence | `grep -c @sentry package.json package-lock.json` | 0 / 0. The repository check passes (T1 dormant) |
| PR CI | `gh pr view 95 --json statusCheckRollup` | quality SUCCESS, security SUCCESS, e2e in progress on 40a131b (a QA docs-only push) |
| Lint, tsc, full suite | not run (brief: no full-repo checks) | G5 evidence from the orchestrator |

Note for the orchestrator: during this review an **uncommitted** mutation appeared in wt-s2-dev1 (`initCalls(…).slice(0, 1)` in `sentry-contract.ts:440`, mtime 14:32:52). Another agent made it, probably as a mutation probe. It had been reverted before the second test run. The result above comes from the clean tree.

## Prior findings
| ID | Severity (r1) | Status | Evidence |
|----|---------------|--------|----------|
| QLT-01 | Major | **Fixed** | `sentry-contract.ts:439-455`: every `initCalls` hit is checked from its own file's tree (T4). Fixtures `sentry-contract.test.ts:258-296`: one file with a compliant init plus a bare init (P7) fails T5. A compliant file plus a bare `Sentry.init` in another file (P8) fails T5. An aliased init, `S["init"]` and a non-literal argument each fail. The client and Edge files are banned by T3 (`:224-248`) |
| QLT-02 | Major | **Resolved by the contract** | S4/T6 accepts only `beforeSend: scrubSentryEvent` imported from `@/server/log/sentry-scrub` (`sentry-contract.ts:316-348`). `delete event.request?.data` is now a T6 failing fixture (`sentry-contract.test.ts:410-414`), and so are the v10 `delete event.request` and identity hooks |
| QLT-03 | Minor | **Fixed** | Detection works on the AST (`sentry-source.ts` header). Fixtures cover `"/*"` inside a string (`:298-302`) and `//` in a URL string (`:304-307`). Each still trips T7 |
| QLT-04 | Minor | **Fixed** | A comment that mentions `@sentry/nextjs` and a `"@sentry/*"` string both stay dormant (`:99-110`). `@sentry-internal/` activates through the manifest, the lock file and imports (`:126-142`) |
| QLT-05 | Minor | **Fixed (S5)** | Tracing and logs are forbidden instead of hooked. The T7 names include `tracesSampleRate`, `tracesSampler`, `traceLifecycle`, `enableLogs` and the logging integrations (`:463-469`). `logger`, `metrics` and `startSpan` fail the import and namespace allow-list (`:477-499`) |
| QLT-06 | Minor | **Fixed / moot** | Multi-init and `?.` cases are covered (above). The `= undefined` branches no longer exist |
| QLT-07 | Info | Superseded | Destructuring and quoted-key hook shapes are non-compliant by contract (S4 names the hook) |
| QLT-08 | Info | Addressed | Architecture §8 C54 (b) now asserts on the whole serialised envelope. T8 (`:505-531`) requires `tests/integration/sentry-envelope.test.ts` with `registerAction` and a transport |
| QLT-09 | Info | — | Praise; still applies |

## AC conformance (C54 (a) = §8 T1 to T8)
| Rule | Implemented in (`tests/support/sentry-contract.ts`) | Must-fail / must-pass fixtures (`tests/config/sentry-contract.test.ts`) | Result |
|------|------------------------------------------------------|-------------------------------------------------------------------------|--------|
| T1 activation | `:166-189`, `sentry-source.ts:79-107` | dormant: `:95-114`; active: four sections, overrides, nested overrides, `npm:` alias, lock keys, six import forms `:116-150` | Met |
| T2 version (S1) | `:196-257` | six loose specs, another `@sentry/*`, an alias, no dependency, v10 and v12 lock, v10 without lock, a `@sentry/core` import `:157-212`; exact v11 without lock passes `:214` | Met |
| T3 client and Edge ban (S2) | `:260-287` | three file names, `"use client"`, `global-error.tsx`, `src/components/` `:224-248`; a server file passes `:250` | Met. Scans `src/` and the root only (the §8 scope) |
| T4 per init | `:439-455`, `sentry-source.ts:150-170` | `:258-296` | Met for direct calls. **Partial** for indirect use of `init` (QLT-R2-01) |
| T5 `dataCollection` (S3) | `:350-436` | each of the 11 entries changed, a missing entry, an extra key, `frameContextLines` as a string or missing (each also names the key) `:315-337`; spread with cast, cast, computed key, duplicate block, variable, missing, no `satisfies`, other type, type not imported `:350-396`; any number for `frameContextLines` passes `:339` | Met |
| T6 `beforeSend` (S4) | `:289-348` | missing, v10 delete, `?.` delete, identity, not imported, wrong module, type-only, renamed, duplicate `:403-440`; relative path passes `:442` | Met |
| T7 names and imports (S3, S5) | `:458-502` | 10 names as identifiers and as quoted keys, 8 named imports, namespace members, bare namespace, destructuring, re-export, `export *`, `require`, dynamic import `:463-514`; comment-only names and the allowed set pass `:471`, `:516` | Met. One branch untested (QLT-R2-02) |
| T8 runtime proof | `:505-531` | missing, no `registerAction`, no transport, comment only `:531-551`; a valid proof passes `:553` | Met |
| Messages name file + rule + §8, never `sendDefaultPii` | `:113-116`; `age-gate-redaction.test.ts:91-93` | `:558-581`; `age-gate-redaction.test.ts:126-129` | Met |
| Dormant on today's repository | `age-gate-redaction.test.ts:112-124` | repository check passes | Met |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| QLT-R2-01 | Minor | `tests/support/sentry-source.ts:150-170`; `sentry-contract.ts:439-455`, `:473-502` | T4 (§8 "testable, fail closed") | Only a direct call whose callee is exactly `init`, `NS.init` or `NS["init"]` is checked. Any other use of the `init` binding is never seen by T4 to T6, and T7 lets it through because `init` is on the allow-list. Probes that return `[]` with a **bare** `init({ dsn })`: Q1 `const start = init; start({…})`; Q2 `(init)({…})` (parentheses around the callee are not unwrapped); Q4 `(0, Sentry.init)({…})`; Q5 a local wrapper `src/lib/sentry.ts` that does `import { init } from "@sentry/nextjs"; export { init };`, called from `sentry.server.config.ts` through `@/lib/sentry`; Q6 `boot(init)`; Q16 `export default init`. | A wrapper module for `init` is a common pattern, and with it the tripwire goes green on an init that has no `dataCollection` or `beforeSend` (v11 defaults collect headers, cookies and bodies). Minor, not Major: the shapes need indirection that S2 rules out, and T8 forces the C54 (b) envelope test, which would fail at runtime on such an init. | Fail closed on every reference to the `init` binding that is not the direct callee. Unwrap parentheses on the callee, then treat any other reference to the named-import local `init`, or any read of `NS.init` / `NS["init"]` that is not the callee, as a T4 problem (sketch below). Add Q1, Q2, Q5 and Q16 as T4 fixtures. |
| QLT-R2-02 | Minor | `sentry-contract.ts:458-461`; tests `:448-475` | T7 | `nameProblems` has two scopes: files in `src/`, and init files anywhere else (for example a root `sentry.server.config.ts`). Every T7 name fixture is under `src/`, and the only init-file case (`:350-356`) uses `src/sentry.server.config.ts`. A mutant that drops `|| initCalls(...).length > 0` survives. The negative side, a root file such as `next.config.ts` that names `tracesSampleRate` but has no init and stays green, is also untested. | A regression in the root-init branch would go unnoticed. That branch matters, because Next.js puts Sentry configs in the repository root by default. | Add `plus(source("sentry.server.config.ts", <compliant init> + "tracesSampleRate: 1"))` → T7 on that file, and `plus(source("next.config.ts", "export const o = { tracesSampleRate: 1 };"))` → `[]`. |
| QLT-R2-03 | Info | `sentry-contract.ts:101-109` | S2 vs T7 | S2 allows `withSentryConfig` around `next.config.ts` ("`tunnelRoute` stays unset"). T7's import allow-list does not include it, so Q7 fails T7. The implementation follows T7 exactly. Fails safe. | STORY-01.08 hits a red tripwire if it uses `withSentryConfig` for source maps. | **solution-architect:** either add `withSentryConfig` to T7 (for `next.config.*` only) with a `tunnelRoute` check, or state in S2 that it is out of scope for v1.0. |
| QLT-R2-04 | Info | `sentry-contract.ts:260-287` (T3), `:439-455` (T4) | S2 | S2 says "one `Sentry.init`, in `src/sentry.server.config.ts`", and "no Edge init". T3 bans only the Edge file name. Q9, a **compliant** init inside a `NEXT_RUNTIME === "edge"` branch of `src/instrumentation.ts`, passes, and no rule checks the count or location of inits. The options are still fully enforced, so no data risk. | None today. | **solution-architect:** decide whether T4 should also pin the init's location and count. |
| QLT-R2-05 | Info | `sentry-contract.ts:350-352`, `:365-369`, `:489-492`, `:440`/`:460` | — | Small things, all safe in direction. (a) `satisfies Sentry.ExhaustiveDataCollection` through a namespace import is rejected (Q8). (b) An unsupported value produces "the block differs from S3 at: the block is not a plain literal" (Q14), which is awkward wording. (c) Disallowed named imports report the line of the file's first Sentry reference, not of their own import. (d) `initCalls` walks each tree twice. | Messages are a bit less precise. | Optional: store `initCalls` in `ScannedFile`; give each `ImportedName` its node for the line; reword (b). |
| QLT-R2-06 | Info | whole delta | — | Good practice. The pure `Repository` snapshot makes every rule testable on fixtures. The AST helpers in `sentry-source.ts` are small, documented and generic. `UNSUPPORTED` fails closed on anything that is not a literal. `expectProblem` asserts the rule and file. The `block()` helper asserts that its own search string exists (`:312`), so a typo in a fixture cannot pass silently. PRF-01's walk pruning is done. Comment-only and string-only cases are tested on both sides. | — | — |

<details><summary>Suggested shape (QLT-R2-01)</summary>

```ts
// sentry-source.ts: every reference to Sentry's init that is not the direct callee of a call.
function directCallee(node: ts.Node): boolean {
  let outer: ts.Node = node;
  while (ts.isParenthesizedExpression(outer.parent)) outer = outer.parent;
  return ts.isCallExpression(outer.parent) && outer.parent.expression === outer;
}

export function indirectInitUses(sourceFile: ts.SourceFile, imports: SentryImports): ts.Node[] {
  const locals = new Set(imports.named.filter((n) => n.imported === "init").map((n) => n.local));
  return [...descendants(sourceFile)].filter((node) => {
    const isLocalInit =
      ts.isIdentifier(node) && locals.has(node.text) && !ts.isImportSpecifier(node.parent);
    const isMemberInit =
      (ts.isPropertyAccessExpression(node) && node.name.text === "init" &&
        ts.isIdentifier(node.expression) && imports.namespaces.has(node.expression.text)) ||
      (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) &&
        node.argumentExpression.text === "init" && ts.isIdentifier(node.expression) &&
        imports.namespaces.has(node.expression.text));
    return (isLocalInit || isMemberInit) && !directCallee(node);
  });
}
// isInitCallee: unwrap() the callee first, so `(init)({…})` is checked instead of skipped.
// initProblems: report each indirectInitUses hit as T4 "init may only be called directly".
```
</details>

## Issues for other roles
- **solution-architect:** QLT-R2-03 (`withSentryConfig` is allowed by S2 but banned by T7; `tunnelRoute` is unchecked) and QLT-R2-04 (where the init lives and how many there are).
- **developer:** QLT-R2-01 and QLT-R2-02 are cheap. Fix them in this PR if a fix pass happens for another reviewer, otherwise as a follow-up before STORY-01.08 adds Sentry.
