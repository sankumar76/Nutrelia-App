# DEF-041: nut-98-dev-gate.spec.ts teardown calls server.stop() on engines where the file is skipped

| Field | Value |
|-------|-------|
| Story / AC | NUT-98 / AC-6, AC-7 |
| Severity | Sev-3 Moderate |
| Priority | P3 |
| Type | Test (developer-owned spec) |
| Status | Closed: fixed at `b8eff11`, verified by QA |
| Found by / date | qa-engineer, 2026-12-21 |
| Build / commit | PR #138 at `b8dba23` |
| Environment | local, Firefox (WebKit expected), `E2E_ALL_BROWSERS=true`, 1 worker, `--retries=0`, private database |
| Links | Jira NUT-222 (relates to NUT-98), GitHub issue #144 |

## Steps to Reproduce
1. `E2E_ALL_BROWSERS=true npx playwright test e2e/nut-98-dev-gate.spec.ts --project=firefox --retries=0`, or the full Firefox run.

## Expected Result
The spec skips on Firefox and WebKit by design (request-only checks run once on Chromium, architecture 9.2 tactic 2). The run stays green.

## Actual Result
The last case (line 107, "AC-6 a real browser answers the prompt with the key and renders the page") is reported failed in 0 ms: `TypeError: Cannot read properties of undefined (reading 'stop')` at `e2e/nut-98-dev-gate.spec.ts:27`. `test.afterAll(() => { server.stop(); })` runs although `beforeAll` never ran on a skipped engine, so `server` is undefined.

## Evidence
Full Firefox run at `b8dba23`, retries 0, 1 worker: 1,470 tests, 1,246 passed (includes the two known `test.fail` waivers DEF-005 and DEF-012), 223 skipped, 1 failed (this case). Chromium and CI are green, so CI does not see it. This is the case D-022(1) wants the local Firefox and WebKit runs for.

## Suspected Area
`e2e/nut-98-dev-gate.spec.ts` lines 26-28 (developer). QA's own `e2e/nut-98-qa-dev-gate.spec.ts` had the same teardown and was fixed with a guard in `b8dba23`.

## Fix & Verification
Test-only, one line, no assertion weakened: `server?.stop()` (or skip before the server starts).

| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-21 | `b8eff11` (afterAll guarded by `browserName`, test-only) |
| Regression test added | n/a (the file itself) | | |
| Verified | qa-engineer | 2026-12-21 | rerun of both dev-gate specs on Firefox and WebKit at `b8eff11`: 56 skipped by design, no afterAll error, exit 0 |
