# DEF-002: `npm run vercel-build` fails on a clean checkout (Prisma client is never generated before seed and next build)

| Field | Value |
|-------|-------|
| Story / AC | NUT-12 (STORY-01.02) / AC-3 (order migrate, seed, build); review items PRF-02 (performance, Major), QLT-01 (quality) |
| Severity | Sev-2 Major (AC not met on the target environment, no workaround without a code change; every Vercel preview build would fail at the seed step) |
| Priority | P1 |
| Type | Product |
| Status | Verified fixed and closed (round 2, 2026-12-05) |
| Found by / date | qa-engineer, 2026-12-04 (verification of PRF-02 requested by the review wave) |
| Build / commit | `06ae229` on `feat/NUT-12-prisma-neon-vercel-build` |
| Environment | Windows 11, Git Bash, Node 24.19.0, `git clone` of the repository checked out at `06ae229` in a scratch folder outside the working copy, `npm ci`, local `nutrelia-db` (a fresh throwaway database, dropped afterwards) |
| Jira / GitHub | Jira Bug and GitHub issue are linked from the NUT-12 test report |

## Steps to Reproduce
1. `git clone` the repository to an empty folder and check out `06ae229`. `src/generated` does not exist (it is gitignored).
2. `npm ci` (no `postinstall`, so nothing generates the client).
3. Create an empty database on `nutrelia-db` and set `VERCEL_ENV=preview`, `APP_ENV=preview`, `EMAIL_TRANSPORT=outbox`, `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to it.
4. `npm run vercel-build`.

## Expected Result
Migrate, seed and `next build` run in that order and the script exits 0 (AC-3). This is exactly what Vercel does on a fresh build: `npm install`, then `vercel-build`.

## Actual Result
`prisma migrate deploy` applies migration 0001, then `prisma db seed` stops:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '...\src\generated\prisma\client.ts'
  imported from '...\prisma\seed\index.ts'
vercel-build: "prisma db seed" failed, stopping.
```

Exit code 1, `next build` never starts. (`next build` would fail next for the same reason: `src/server/db.ts` imports `@/generated/prisma/client`.)

## Evidence
- Control, same clone: after `npx prisma generate` the chain passes end to end (migrate no-op, seed, `next build`, exit 0), also with the pooled `DATABASE_URL` pointing at a closed port (confirms AC-8 lazy connect and AC-3 unpooled-only migrations).
- Why CI and the developer's run did not see it: the CI `e2e` job runs `npm run build` (`prisma generate && next build`) before migrate and seed, the `quality` job runs an explicit `npx prisma generate`, and the developer's host already had `src/generated`. `vercel-build` bypasses the `build` script, so nothing generates the client.
- Linux behaviour of the guard paths was checked separately in a `node:24` container (see the test report); this defect is independent of the operating system.

## Suspected Area
`scripts/vercel-build.ts` / `package.json` scripts: no `prisma generate` between install and the first step that imports `src/generated`. Architecture v1.0.4 (§9.2 rule 3) rules `"postinstall": "prisma generate"` and dropping the CI generate step so every CI run proves a clean checkout builds. QA suggests the verification below.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | CI `quality` job without an explicit generate step; QA's dormant checks in `tests/acceptance/nut-12/architecture-v104.test.ts` ("PRF-02") switch on when `postinstall` exists |
| Verified | qa-engineer | | clean clone: `npm ci` then `VERCEL_ENV=preview npm run vercel-build` on a fresh database reaches and completes `next build` |
