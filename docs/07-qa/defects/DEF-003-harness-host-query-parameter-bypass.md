# DEF-003: the integration harness's local-host check can be bypassed with a `host` query parameter

| Field | Value |
|-------|-------|
| Story / AC | NUT-12 (STORY-01.02) / test strategy X-01 (harness must never touch a hosted database), NFR-20 |
| Severity | Sev-4 Minor (needs a deliberately odd URL in a developer's shell; the harness drops databases, so the blast radius would be a hosted database) |
| Priority | P3 |
| Type | Test (harness hardening) |
| Status | Verified fixed and closed (round 2, 2026-12-05) |
| Found by / date | qa-engineer, 2026-12-04 |
| Build / commit | `06ae229` on `feat/NUT-12-prisma-neon-vercel-build` |
| Environment | Windows 11, Node 24.19.0, `pg-connection-string` as installed with `@prisma/adapter-pg` 7.10.1 |

## Steps to Reproduce
1. `assertLocalDatabase("postgresql://u:p@localhost/db?host=ep-quiet-1234.example.test")` in `tests/integration/setup.ts`.
2. Parse the same string with `pg-connection-string` (what the pg adapter uses): `parse(url).host` is `ep-quiet-1234.example.test`.

## Expected Result
The check refuses the URL (it names a non-local host to the driver).

## Actual Result
The check passes: it reads only `new URL(url).hostname`, which is `localhost`, while the driver connects to the `host` parameter. A copied connection string with such a parameter would let the suite create and drop `nutrelia_test_*` databases on a hosted server.

## Evidence
`tests/acceptance/nut-12/x-harness-safety.test.ts`, case "DEF-003 refuses a URL whose host query parameter points elsewhere", is committed as `it.fails`: green while the gap exists, red the day it is fixed (change it to a plain `it` then).

## Suspected Area
`assertLocalDatabase` in `tests/integration/setup.ts`: also reject any `host` / `hostaddr` query parameter (or any query parameter that is not `sslmode` / `connect_timeout`), or compare the host that `pg-connection-string` returns.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | switch the `it.fails` to `it` |
| Verified | qa-engineer | | |
