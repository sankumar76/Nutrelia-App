# DEF-039: `nut-12` AC3-04 (real build script against unreachable DB) exceeds its 60 s timeout on a loaded full run (test defect, flaky)

| Field | Value |
|-------|-------|
| Story / AC | Found during NUT-214 QA; belongs to NUT-12 / AC-3 (`AC3-04`). Not caused by NUT-214 |
| Severity | Sev-4 Minor |
| Priority | P4 |
| Type | Test (timing margin, flaky) |
| Status | New |
| Found by / date | qa-engineer, 2026-12-17 |
| Build / commit | `7895979` on `test/NUT-214-c83-tripwire-v1023` (PR #127); the NUT-214 diff touches nothing under `tests/acceptance/nut-12`, `scripts/` or `src/` |
| Environment | Windows 11, Node 24, Vitest 5.1.2, `npm test -- --maxWorkers=1`, other agents' builds and e2e runs sharing the machine; the full run took 2,704 s |

## Steps to Reproduce
1. Run the full unit suite under heavy machine load: `npm test -- --maxWorkers=1` (locked3, 01:09 to 01:55 on 2026-12-17).
2. Watch `tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts` > "AC3-04 migrations use the unpooled URL and never fall back to the pooled one".

## Expected Result
The test passes (it drives `scripts/vercel-build.ts` and two prisma child processes against a local test database).

## Actual Result
`TestTimeoutError: Test timed out in 60000ms` (65,071 ms). The file took 362,863 ms in total. Run alone with `-t AC3-04` the same case passes (2 passed, 60 s file duration including set-up). The developer's earlier locked full run (4,760 tests) passed it. Full run result: 1 failed, 4,841 passed, 3 expected fail, 1 todo.

## Evidence
`.claude/tmp/qa-nut214-unit.log` (lines 12 and 25 to 37); targeted rerun at 01:55:54. Same class as #128 (`nut-19` ac3-age-rules, QLT-05).

## Suspected Area
`tests/acceptance/nut-12/ac3-ac4-vercel-build.test.ts:217`: one test spawns the build script (which runs `prisma migrate deploy` against `127.0.0.1:1`) and then two more prisma commands; the 60 s global `testTimeout` has too little margin under load. Fix: give this test its own, larger timeout with a comment, or split the inverse case into its own test. Do not weaken the assertions.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | n/a (timing) |
| Verified | qa-engineer | | |
