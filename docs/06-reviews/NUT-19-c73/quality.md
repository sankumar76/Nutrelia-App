# Review Report — NUT-19 C73 (PR #110, issue #101) — Quality, round 1

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...test/NUT-19-c73-tripwire-hardening` (base 1e312b5, 1 commit) |
| Commit reviewed | f99460c (CI run 49675114772 green) |
| Contract | architecture v1.0.19 §8 "Sentry contract" S1 to S6, tripwire rules T1 to T8. The rules are as amended in v1.0.17. v1.0.18 and v1.0.19 do not touch §8 Sentry |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** (1 Major) |

## Summary
This is a strong, test-only hardening. T4 now reports every non-call use of `init`. It finds that use through a syntax-tree walk of each file on its own. It checks location, count and importers, and reports any Sentry import outside `src/`. T5 adds the S6 flags, T7 adds the S2/S6 names and T8 adds the S6 variables. The F3 must-fail tests are present. Every must-fail case asserts the specific rule and file, not just "some problem". The tripwire is still dormant on today's repository.

One scan-scope gap remains, and it is the class F2 was meant to close. The reader skips every path that contains `.test.`, which goes beyond the exclusion list in architecture T4, and the Dev Record does not mention it. A bare second `init` in an app module such as `src/lib/monitor.test.helpers.ts` passes the whole tripwire (QLT-01, Major, one-line fix).

reviewer-security found the same gap independently (SEC-02) and rated it Minor. I rate it Major on AC conformance. F2's acceptance criterion is "skip only the listed exclusions", and it is implemented differently from that while the Dev Record says it is exact. Because C73 exists to close F2, leaving this open would mean carrying F2 forward a second time, so master should rule on the severity. A cheaper gap needs deliberate obfuscation: an escaped module specifier gets past the text pre-filter (QLT-02, Minor). The F4 deferral to NUT-116 is stated in three places, not silently dropped (QLT-04).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 1 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff --stat origin/master...HEAD` (wt-s2-dev1) | 15 files under `tests/` only, +1901 / −819; no `src/`, config or dependency change |
| Target files | `npx vitest run tests/config/sentry-*.test.ts tests/config/age-gate-redaction.test.ts --maxWorkers=2` | **6 files, 315 / 315 pass** (18.0 s) |
| Full unit suite | `npx vitest run --maxWorkers=2` (wt-s2-dev1) | **Incomplete.** The run was stopped by my 580 s shell timeout. Before that, one failure was reported in a file this PR does not touch: `tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts` AC3-04 (69 s; the file took 371 s while another vitest ran in the same worktree). The re-run on its own (`-t "AC3-04"`) **passed** (2 passed, 45 skipped), so it is load-related and has nothing to do with this diff. Full-suite evidence: the Dev Record (146 files, 3448 passed, 1 todo) and the green CI `quality` job on f99460c |
| Dormancy | `grep -c @sentry package.json package-lock.json` | 0 / 0; repository check passes (T1 dormant) |
| Probes | The 9 `tests/support/sentry-*.ts` files were copied to `.claude/tmp/qlt-c73/` (scratch, D-041 (4)) and run with probe tests through the main checkout's vitest. The shared worktree was not touched | P1 to P4 below |
| PR CI | `pull_request_read get_check_runs` #110 | quality, security, e2e chromium 1/2 and 2/2: success |
| Lint, tsc, build, e2e | not run (brief) | G5 evidence in the Dev Record: tsc 0, lint 0 |

**Probe results (scratch copy, f99460c detector)**

| # | Shape | Result |
|---|-------|--------|
| P1e | `readRepository` on a temporary repository: compliant init file, `src/instrumentation.ts` importer, a bare `Sentry.init({ tracesSampleRate: 1, sendDefaultPii: true })` in `src/lib/monitor.test.helpers.ts`, imported by `src/app/page.ts` | **`[]`, passes** |
| P1f | Same file renamed `src/lib/monitor.helpers.ts` (control) | 7 problems (T4, T5, T6, T7) |
| P1a-d | `isScannedSource`: `monitor.test-utils.ts` true; `monitor.test.helpers.ts` **false**; `src/app/a.test.b/page.ts` **false** (directory name); `x.spec.ts` true | The `.test.` filter matches on the full path, not just the file name |
| P2b | `import * as S from "\u0040sentry/nextjs"; S.init({ dsn: "x" });` in `src/lib/rogue.ts` | **`[]`, passes** |
| P2c | `require("\u0040sentry/nextjs").setUser(…)` | **`[]`, passes** |
| P3 | `import "@/sentry\u002eserver.config";` in `src/lib/again.ts` | **`[]`, passes** (second importer) |
| P2 | As P2b, plus `sendDefaultPii` in the options | Caught: the forbidden name makes the pre-filter parse the file |
| P4 | `import S = require(…)`, `export { init } from "@sentry/nextjs"`, `export * from "@sentry/nextjs"`, `(init satisfies …)()`, `Reflect.apply(init, …)`, `{ init }` holder, `typeof init` | All refused (T4 or T7) |
| P4 | `type O = Parameters<typeof Sentry.init>[0]` | Not reported (QLT-03, Info) |

## Findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-01 (= SEC-02) | **Major** | `tests/support/sentry-snapshot.ts:10, 26`; `tests/config/sentry-snapshot.test.ts:66-67` | T4 scan scope (#101 F2, SEC-R2-02) | `TEST_FILE = /\.test\./` is tested against the **whole path**. Any file whose name or directory contains `.test.` is left out of the T4/T5/T6/T7 scan. Examples: `src/lib/monitor.test.helpers.ts`, or anything under `src/app/a.test.b/`. Architecture T4 lists exact exclusions, and test files are not among them. The PR body says "exact exclusions per architecture" and does not mention this filter. It was carried over from the old reader, which applied it to the file name only, and it is now wider | A bare second `init` (tracing on, PII on, no scrubber) in an importable app module passes the whole tripwire (P1e `[]` vs control P1f, 7 problems). This is the bypass class that C73 exists to close before NUT-116 adds `@sentry/*` | Match only the Vitest test files, by file name: `const TEST_FILE = /\.test\.tsx?$/;` and `!TEST_FILE.test(posix.basename(path))`. Add `src/lib/monitor.test.helpers.ts` and `src/app/a.test.b/page.ts` to the "reads" table, and a `readRepository` case with a bare init in such a file that must fail T4. **solution-architect:** add "co-located Vitest files `*.test.ts(x)`" to the T4 exclusion list, so the rule and the code agree |
| QLT-02 | Minor | `tests/support/sentry-contract-core.ts:46-48, 78` | T4/T7 fail closed | The text pre-filter `worthParsing` runs on raw source (`@sentry`, `sentry\.server\.config`, forbidden names). A module specifier written with escapes (`"\u0040sentry/nextjs"`, `"@/sentry\u002eserver.config"`) is valid JS, and the bundler resolves it, but the file is never parsed | A bare second init (P2b), a `require` of `setUser` (P2c) and a second importer of the init file (P3) all pass. This needs deliberate obfuscation, so it is unlikely by accident | Also parse any file whose source contains `\u` or `\x` (add a pattern alternative for a backslash followed by `u` or `x`), or parse every scanned file under `src/` if reviewer-performance accepts the cost. Add the three probes as must-fail fixtures (T4 / T7). Related, but a different root cause: SEC-01 (unrecognised `createRequire`, computed and `module.require` references) |
| QLT-03 | Info | `tests/support/sentry-init.ts:26-36` | T4 consistency | `typeof init` is reported (a documented fail-closed choice), but `typeof Sentry.init` (a `QualifiedName` in a type) is not. T7 allows it because `init` is an allowed member | Type position only, so nothing runs. It is an inconsistency, not a bypass | Either treat `QualifiedName` `<namespace>.init` like `isNamespaceInit`, or accept type queries for both spellings. Record the choice |
| QLT-04 | Info | PR #110 body ("Findings addressed" F4 row, "Decisions", "Follow-ups"); #101 comment 7753662082; architecture §8 S6 | F4 (SEC-R2-03) deferral | **Confirmed stated, not silently dropped.** F4's `parseEnv` allow-list is `src/` code. The PR says three times that it is out of scope and goes to STORY-01.08 / NUT-116, and architecture S6 assigns the env-schema unit tests to STORY-01.08. The tripwire's own share of S6 (T5 `spotlight`/`debug`, T8 variables) is done and tested | Small risk: NUT-116 is not yet written, and C73 says "F1–F5 on `master` before any PR that adds `@sentry/*`". The code part of F4 can only land **in** that PR | **scrum-master:** make the S6 env allow-list and its unit tests (each S6 name, an empty value, a lower-case name, `SENTRY_DSN` alone accepted) explicit ACs of NUT-116. **master:** state that C73's F4 code part closes with the NUT-116 PR, not before it |
| QLT-05 | Info | PR #110 body | Traceability | The Dev Record cites architecture v1.0.17. The current version is v1.0.19 | None: v1.0.18 and v1.0.19 change no part of §8 Sentry | None |
| QLT-06 | Info (praise) | `tests/support/sentry-assertions.ts:13-31`; `tests/config/sentry-contract-init.test.ts`; `tests/config/sentry-snapshot.test.ts:104-114` | Test adequacy | Anchored rule-and-file assertions. 26 indirect shapes and 7 looked-through callee forms, with compliant spellings that must pass. Lazy fixtures, so a throwing detector fails one named case. The walk test uses `mkdtempSync(tmpdir())` with cleanup. Modules are split under 400 lines (F6) | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`tests/support/sentry-snapshot.ts`)
```ts
const TEST_FILE = /\.test\./;
...
    !TEST_FILE.test(path) &&
```
**Suggested**
```ts
/** Vitest test files (vitest.config include: src/**/*.test.ts(x)); matched on the file name only. */
const TEST_FILE = /\.test\.tsx?$/;
...
    !TEST_FILE.test(posix.basename(path)) &&
```
Test to add (`tests/config/sentry-snapshot.test.ts`): put `"src/lib/monitor.test.helpers.ts"` and `"src/app/a.test.b/page.ts"` in the "reads" table. In the throw-away layout, add `"src/lib/m.test.helpers.ts": 'import { init } from "@sentry/nextjs";\ninit({});'` and expect a `^T4 .*src\/lib\/m\.test\.helpers\.ts` problem.

### QLT-02
**Current** (`tests/support/sentry-contract-core.ts`)
```ts
return new RegExp(["@sentry", String.raw`sentry\.server\.config`, ...names].join("|"));
```
**Suggested**
```ts
// An escaped specifier ("\u0040sentry/…") is still a Sentry import: parse any file with an escape.
return new RegExp(["@sentry", String.raw`sentry\.server\.config`, String.raw`\\[ux]`, ...names].join("|"));
```
</details>

## Reviewer-specific tables

### AC conformance (issue #101 F1 to F6, architecture §8 v1.0.17 T1 to T8)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| T1 activation (unchanged, now over the wider scan) | `sentry-contract.ts:87-102` | `sentry-contract.test.ts` T1 block | Pass |
| T2 version, exact pin, only `@sentry/nextjs` | `sentry-contract.ts:109-172` | `sentry-contract.test.ts` T2 block | Pass |
| T3 client/Edge file names repository-wide (F2) | `sentry-contract.ts:175-200`, `Repository.paths` | `sentry-contract.test.ts` T3; `sentry-snapshot.test.ts:128-153` | Pass |
| T4 exactly one `init`, in `src/sentry.server.config.ts` (F5) | `sentry-contract-init.ts:48-76` | `sentry-contract-init.test.ts` "T4 one init, in one file" (10 must-fail, 1 pass) | Pass |
| T4 init file imported only by `src/instrumentation.ts` | `sentry-contract-init.ts:101-112`, `sentry-init.ts:89-109` | "T4 the init file is imported only by…" (9 cases plus pass cases) | Pass. Escaped specifier: QLT-02 |
| T4 no `@sentry/` import outside `src/` | `sentry-contract-init.ts:89-100` | "T4 no @sentry/ import outside src/" | Pass |
| T4 `init` only as the direct callee (F1) | `sentry-init.ts:64-86` | "T4 init only as the direct callee" (26 shapes, 7 looked-through forms, 5 compliant) | Pass. Type-query inconsistency: QLT-03 |
| T4 scan = repository minus the listed exclusions (F2) | `sentry-snapshot.ts:9-29` | `sentry-snapshot.test.ts` | **Partial: QLT-01** (extra `.test.` exclusion on the full path) |
| T5 S3 block, no spread/cast, `spotlight: false`, `debug: false` (S6) | `sentry-contract-init.ts:177-296` | `sentry-contract-options.test.ts` (12 S6 cases) | Pass |
| T6 `beforeSend: scrubSentryEvent` from the allow-list module | `sentry-contract-init.ts:116-175` | `sentry-contract-options.test.ts` T6 | Pass |
| T7 forbidden names; import allow-list incl. `withSentryConfig`, `spotlightIntegration` refused | `sentry-contract-names.ts` | `sentry-contract-names.test.ts` | Pass |
| F3 T7 on init files outside `src/` (must-fail and negative side) | `sentry-contract-names.ts:37-49` | `sentry-contract-names.test.ts:64-100` | Pass |
| T8 proof references `registerAction`, a transport, `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_SPOTLIGHT` | `sentry-contract.ts:202-248` | `sentry-contract.test.ts` T8 block | Pass |
| F4 S6 `parseEnv` allow-list | Not in scope; NUT-116 | — | **Deferred, stated** (QLT-04) |
| F5 tests-tree line | architect | — | Out of scope for the developer (stated) |
| F6 STD-R2-01..04 | split modules (largest 321 lines), verb names, constants, lazy fixtures | — | Pass |
| Dormant today | `age-gate-redaction.test.ts` uses `readRepository(ROOT)` | repository check | Pass |

## Issues for other roles
- **solution-architect:** T4 exclusion list: decide on co-located `*.test.ts(x)` under `src/` (QLT-01). Record the type-query choice (QLT-03).
- **scrum-master:** NUT-116 ACs for the S6 env allow-list and its unit tests (QLT-04).
- **master:** clarify C73 F4 closure timing (QLT-04).
- **orchestrator:** untracked `tests/acceptance/nut-19/c73-*.ts` files appeared in `wt-s2-dev1` during this review (QA work in progress, presumably). The review evidence above is from the committed f99460c files.

## Re-review scope
QLT-01 (and QLT-02 if fixed in the same pass): the `sentry-snapshot.ts` / `sentry-contract-core.ts` delta and its new cases only.
