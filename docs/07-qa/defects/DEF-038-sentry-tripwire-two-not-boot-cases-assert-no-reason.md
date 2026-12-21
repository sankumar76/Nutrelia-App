# DEF-038: two NOT_BOOT must-fail cases in `sentry-contract-boot.test.ts` assert only "T4 + file" (AC-3, count 318 of 320)

| Field | Value |
|-------|-------|
| Story / AC | NUT-214 (C83) / AC-3 (QLT-03: "not only 'T4 + file'") |
| Severity | Sev-4 Minor |
| Priority | P4 |
| Type | Test |
| Status | Closed (verified at `5a37e7c`, 2026-12-21) |
| Found by / date | qa-engineer, 2026-12-16 |
| Build / commit | `103e774` on `test/NUT-214-c83-tripwire-v1023` (PR #127) |
| Environment | Windows 11, Node 24, Vitest 5.1.2 |

## Steps to Reproduce
1. Open `tests/config/sentry-contract-boot.test.ts`, describe "T4 and T7 see through escaped specifiers (QLT-02)" (`expectEveryCaseToFail`, lines 154 to 195).
2. Read the cases "an escaped alias import of the init file" (`src/lib/x.ts`, `import "@/sentry\u002eserver.config";`) and "an escaped relative import of the init file".

## Expected Result
They are T4 must-fail cases in a C82 file, and each fails because a non-boot module reaches the init file (reason NOT_BOOT, the label the developer added for the same class of failure in `sentry-contract-boot.test.ts` and `tests/acceptance/nut-211/`). AC-3 asks that such a case assert its reason, not only "T4 + file".

## Actual Result
They go through `expectEveryCaseToFail`, whose pattern is `^T4 (...) <file>(:n)?: ` with no reason. The PR scope note excludes the whole escaped-specifier group (8 must-fail cases plus 1 pass case) as "other rules (second init, T5, T7)", which is right for 6 of the 8; these 2 are non-boot importer cases. The true count of T4 boot-order must-fail cases in the C82 files is therefore 320, with 318 asserting a reason. The same gap exists in the C73 files (`sentry-contract-init.test.ts` importer table, `tests/acceptance/nut-19/`), which the PR declares out of scope.

## Evidence
`tests/acceptance/nut-214/c83-qa.test.ts`, describe "AC-3 reasons: escaped importers of the init file fail with NOT_BOOT": both cases fail with `NOT_BOOT` today, so the fix is only to assert it. PR body, "Must-fail versus reason-asserting".

## Suspected Area
`tests/config/sentry-contract-boot.test.ts` about lines 174 to 182: switch these two rows to the `BootCase` table with `REASON.notBoot` and the file `src/lib/x.ts`. Whether the C73 importer cases should follow is a question for product-owner (AC-3 scope wording), not a defect of this PR.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-21 | `e7df906` |
| Regression test added | developer | | QA's two cases already assert it |
| Verified | qa-engineer | 2026-12-21 | targeted run 624 passed at `5a37e7c`; CI 50779013586 green |
