# DEF-028: Sentry tripwire does not see an npm-aliased @sentry package

| Field | Value |
|-------|-------|
| Story / AC | NUT-19 C54 (a) (GitHub #82, PR #95) / AC-7 Sentry half, NFR-04 |
| Severity | Sev-4 Minor |
| Priority | P3 |
| Type | Test (tripwire coverage) |
| Status | Closed (verified 2026-12-15 on ffdad2c) |
| Found by / date | qa-engineer, 2026-12-15 |
| Build / commit | 8af7a04 on `test/NUT-19-c54a-sentry-tripwire` |
| Environment | Windows 11, Node 24, Vitest 5.1.2 |
| Links | Jira Bug NUT-151 (relates to NUT-19); GitHub issue #97 |

## Steps to Reproduce
1. Add `"errs": "npm:@sentry/nextjs@^11.0.0"` to `package.json` dependencies (probe P5; code importing `errs` would hold no `@sentry/` text).
2. `npx vitest run tests/config/age-gate-redaction.test.ts`; revert with `git checkout -- package.json`.

## Expected Result
The tripwire arms (fails without scrubbing).

## Actual Result
39 passed. `sentryDependencyNames` tests only the key against `/^@sentry(-internal)?\//`.

## Evidence
`docs/07-qa/NUT-19-c54a-test-report.md`, row P5. Mitigations that remain: D-033 (1) hard stop (reviewer-security reads `package.json` diffs) and the STORY-01.08 runtime test. Fix: also test the dependency value against `/@sentry\//`.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | ffdad2c (T1 activates on `npm:@sentry/` values; T2 rejects aliases) |
| Regression test added | developer | 2026-12-15 | ffdad2c: T1 "activates on an npm: alias value (probe P5)", T2 alias fixtures |
| Verified | qa-engineer | 2026-12-15 | Fixtures green; real `package.json` with an `errs` alias went red (T2, T8) and was reverted; alias-regex mutant killed. See report, Round 2 |
