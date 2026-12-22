# DEF-033: Sentry tripwire T4 scan skips every `*.test.*` file and any file whose Sentry specifier is written with an escape

| Field | Value |
|-------|-------|
| Story / AC | NUT-19 C73 (GitHub #101 F2; architecture v1.0.17 section 8 T4 scan scope) |
| Severity | Sev-4 Minor |
| Priority | P3 (not exploitable today: no `@sentry/*` in the repository; fix before NUT-116 adds one) |
| Type | Product (test-support code) / Requirement (architecture exclusion list is narrower than the code) |
| Status | Closed: fixed and verified by QA on 2026-12-15 (round 2, head 52de70b; NUT-198, GitHub #111) |
| Found by / date | qa-engineer, 2026-12-15 |
| Build / commit | f99460c (PR #110) |
| Environment | Windows 11, Node 24, Vitest 5.1.2, scratch copy of `tests/support/sentry-*.ts` |

## Steps to Reproduce
1. Build a Sentry-bearing repository on disk that follows the contract (dependency, lock entry, `src/sentry.server.config.ts`, `src/instrumentation.ts`, proof file); `readRepository(root)` then `sentryContractProblems` returns `[]`.
2. Add `src/lib/zz.test.ts` (or `src/zz.test.tsx`, imported from `src/app/page.tsx`) containing `import * as Sentry from "@sentry/nextjs"; Sentry.init({});`.
3. Run `sentryContractProblems(readRepository(root))`.
4. Variant B (in memory): add `src/lib/a.ts` with `import { init } from "@sentry/nextjs"; init({});` (escape in the specifier) or `import "../sentry.server.config";`.

## Expected Result
Step 3: a T4 problem ("init is called outside src/sentry.server.config.ts"). The architecture T4 exclusion list is `node_modules`, `.next`, `coverage`, `.claude`, `claude-agent-team-kit`, `src/generated`, `tests/` and `e2e/`; a `*.test.*` file in `src/` is not on it. (The same file renamed `zz.spec.ts` is detected.)
Variant B: the file is parsed and the init call, or the importer of the init file, is reported (section 8 says the reader is the AST, "comments and strings are ignored").

## Actual Result
Step 3 returns `[]` (probe P1, P1c). `isScannedSource` in `tests/support/sentry-snapshot.ts` drops every path matching `/\.test\./`. The same exclusion also hides the file from T1 (activation), T7 (names, import allow-list) and the importer rule. Variant B returns `[]` (probes P2, P2b): `worthParsing` applies a plain-text filter (`@sentry`, `sentry\.server\.config`, forbidden names) before the AST is read, so an escaped specifier never reaches the parser.

## Evidence
`.claude/tmp/qa-nut19-c73/mut/probe-out.txt` (scratch, not committed): `P1 second init in src/lib/zz.test.ts (disk): CLEAN (undetected)`, `P1b ... zz.spec.ts: DETECTED`, `P1c init in src/zz.test.tsx imported by app: CLEAN`, `P2 unicode-escaped module specifier: CLEAN`, `P2b escaped init-file import: CLEAN`.

## Suspected Area
`tests/support/sentry-snapshot.ts` `TEST_FILE` and `isScannedSource`; `tests/support/sentry-contract-core.ts` `worthParsing`.

## Notes for the architect (ruling needed, not QA's to decide)
- Co-located tests exist in `src/` (`src/**/*.test.ts`, vitest include), so excluding them may be intended. If so, the architecture T4 exclusion list should say "`*.test.*` files" and state that an init inside one is accepted; if not, the exclusion should be dropped and T7 import rules checked against co-located tests (type imports from `@sentry/nextjs` are on the allow-list).
- The text pre-filter is a design choice for speed. Variant B needs a deliberately obfuscated specifier, which is outside what a backstop tripwire stops; record it as a known limit, or parse every file that mentions `sentry` case-insensitively.
- Related observation, no defect: the walk never enters `.claude`, `claude-agent-team-kit`, `coverage` or `.next`, so the T3 file-name check also does not see client or Edge init names there. Architecture T3 says "outside `node_modules`".

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Ruling | solution-architect | 2026-12-15 | Architecture v1.0.20 section 8 T4: co-located tests are scanned, no `.test.`/`.spec.` filter; escaped specifiers parsed |
| Fixed | developer | 2026-12-15 | e274c0a: `TEST_FILE` filter removed, `worthParsing` parses any file with a backslash, `strayModuleNames` flags a Sentry module name outside a static import |
| Regression test added | developer and qa-engineer | 2026-12-15 | Developer: `tests/config/sentry-*.test.ts`. QA: `tests/acceptance/nut-19/c73-round2.test.ts` (82 tests: 7 co-located paths, 11 test-file shapes incl. `vi.mock`, 11 escaped or indirect specifiers each in an app file and in a co-located test, exact-root folder exclusions) |
| Verified | qa-engineer | 2026-12-15 | Probes Q1a to Q1d (second init in `src/lib/monitor.test.helpers.ts`, `src/app/a.test.b/x.ts`, `src/lib/x.test.ts`, `.tsx`): detected. Q2, Q2b (`vi.mock`, `jest.mock` of `@sentry/nextjs`): detected (T7). Q4a to Q4e, Q4g, Q4h (unicode and hex escapes, line continuation, template, `createRequire`, concatenation): detected. Residual, by design: a name split across two string literals (`"@sen" + "try/nextjs"`, Q4f) is not detected |
