# DEF-027: Sentry tripwire passes a bare second init and a partial delete written with optional chaining

| Field | Value |
|-------|-------|
| Story / AC | NUT-19 C54 (a) (GitHub #82, PR #95) / AC-7 Sentry half, NFR-04, D-033 (1) |
| Severity | Sev-2 Major (the tripwire's acceptance condition is not met) |
| Priority | P2 |
| Type | Test (tripwire code in `tests/config/age-gate-redaction.test.ts`; no production code) |
| Status | Closed (verified 2026-12-15 on ffdad2c) |
| Found by / date | qa-engineer, 2026-12-15 (same gaps as reviewer-quality QLT-01 and QLT-02, referenced not duplicated) |
| Build / commit | 8af7a04 on `test/NUT-19-c54a-sentry-tripwire` |
| Environment | Windows 11, Node 24, Vitest 5.1.2, single test file |
| Links | Jira Bug NUT-150 (relates to NUT-19); GitHub issue #96 |

## Steps to Reproduce
Probe P8 (bare second init):
1. Add `"@sentry/nextjs": "^11.0.0"` to `package.json` dependencies.
2. Create `src/zz-probe.ts`: `Sentry.init({ sendDefaultPii: false, beforeSend(event) { delete event.request; return event; } });`
3. Create root `sentry.server.config.ts`: `Sentry.init({ dsn: "https://placeholder@example.invalid/1" });` (no scrubbing).
4. `npx vitest run tests/config/age-gate-redaction.test.ts`; then delete both files and `git checkout -- package.json`.

Probe P9 (partial delete): only `src/zz-probe.ts` with `sendDefaultPii: false` and `beforeSend(event) { delete event.request?.data; return event; }`; same command.

## Expected Result
Both probes fail the repository check "any @sentry/* dependency or import comes with ...".

## Actual Result
Both: `Test Files 1 passed, Tests 39 passed (39)`.

## Evidence
`docs/07-qa/NUT-19-c54a-test-report.md`, mutation table rows P8 and P9. Cause: `sentryScrubbingProblems` joins every Sentry-mentioning file and tests each condition once on the joined text; `dropsRequestData` first regex `/delete\s+[\w.]+\.request\b(?!\s*\.)/` lets `?.` follow `request`. The standard Next.js layout has three inits (client, server, edge), so P8 is the normal shape.

## Suggested Area
`sentryScrubbingProblems`, `dropsRequestData` (lines 115 to 145 of the test file).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-15 | ffdad2c (per-init syntax-tree check, T4 to T6; only `beforeSend: scrubSentryEvent` passes) |
| Regression test added (detector tests for both shapes) | developer | 2026-12-15 | ffdad2c: `tests/config/sentry-contract.test.ts` T4 (P7, P8), T6 (P9) |
| Verified (rerun P8 and P9, expect red; compliant probe, expect green) | qa-engineer | 2026-12-15 | P7, P8, P9 fixtures red on the named rule and file; P3 green; 160 tests passed (`--maxWorkers=1`); first-init-only mutant killed by the P7 fixture. See report, Round 2 |
