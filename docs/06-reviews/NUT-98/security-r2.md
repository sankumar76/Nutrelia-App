# Review Report — NUT-98 (STORY-02.11 Preview outbox hardening) — Security, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 |
| Base…branch | delta `92bc4ab..e453c9f` on `feat/NUT-98-preview-outbox-hardening` (PR [#138](https://github.com/sankumar76/Nutrelia-App/pull/138)); `.env*` excluded |
| Commit reviewed | `e453c9f` for `src/`. The branch head is now `f5cf36b`, a QA test-only commit (`tests/config/c44-raw-sql-guard.test.ts`, `tests/integration/qa-nut-98-register-preview.test.ts`) that touches no `src/` file, so I did not review it |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
Both round-1 Minors are fixed as the architect ruled in v1.0.26 (§8 "Hosted signal", Jira 15591). The gate now
treats a blank key, or one shorter than 43 characters, as unset. A Vercel deployment counts as hosted whatever
`APP_ENV` says, in the gate config and in the schema refusal at build and boot. The PRF-01 rewrite of the path walk
adds no bypass. In a 400,000-case differential fuzz it never gates fewer paths than round 1. It gates 8 more paths,
all of which hold a broken escape. The proxy's new import, `dev-pages-config.ts`, has no Zod and no runtime import.
There are no new findings.

| Severity | Count (open) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 0 new. Round-1 Info SEC-03, SEC-04 and SEC-05 are carried, see below |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta review | `git diff 92bc4ab..e453c9f -- . ':(exclude).env*'` (23 files). `src/` changes read in full: `dev-pages-gate.ts`, `dev-pages-config.ts` (new), `env-schema.ts`, `proxy.ts`, `services/email.ts`, `services/auth-service.ts` (comment only) | done |
| Path-walk differential fuzz (scratch copies of the round-1 and round-2 `isDevPagesPath`, Node type-stripping, outside the repo) | 400,000 random paths built from `/ \ %2F %5C %64 %44 %65 %76 % %z %2 %2e %00 %20 d e v D E V x .` | **0 cases** where round 1 gated and round 2 does not. 8 cases where round 2 now gates and round 1 did not (e.g. `/%44ev\%z%2F%2f`), all with a broken escape, so `hasMalformedPercentEncoding` would answer 404 anyway |
| Over-match set | same probe | Still gated: `/DEV/outbox`, `/%64ev/outbox`, `/%44%45%56/outbox`, `//dev/x`, `/dev%2Fx`, `/%2Fdev`, `/%2F/dev/x`, `/%5Cdev`, `/\dev/x`, `/dev`, `/dev/`. Still not gated, and not routed to `src/app/dev/*`: `/developer`, `/dev-tools`, `/%2564ev/x`, `/%20dev`, `/dev%20`, `/%E2%80%8Bdev` (zero-width space), `/x/dev` |
| Path-walk cost | same probe | 1,000,000-character path: 1 ms. A 900,000-character broken first segment: 39 ms. 2,000,000 slashes then `dev`: 65 ms, still gated. The walk stops at the first name, so cost is linear and there is at most one decode exception per request |
| Key handling | same probe | 43-character key with the right password: allowed. 42-character key with a matching password on a hosted server: **refused**. 42-character key locally: gate off (same as no key). 43 spaces: refused. Wrong password: refused |
| Hosted signal | same probe on `devPagesGateConfig` / `isVercelDeployment` | `VERCEL=1` with `VERCEL_ENV` `preview`, `production` or unset, and `APP_ENV` `local` or `ci`: **hosted**. `VERCEL=1, VERCEL_ENV=development` (or ` Development `): not hosted (the ruled exception for `vercel dev`). `VERCEL="0"`: hosted (fails closed) |
| Targeted unit tests at `f5cf36b` | `npx vitest run src/server/security/dev-pages-gate.test.ts src/server/config/env.test.ts src/proxy.test.ts tests/acceptance/nut-98/c46-gate.test.ts tests/scripts/vercel-build.test.ts --maxWorkers=1 --coverage.enabled=false` | 5 files, **406 passed** |
| Dependency audit | `package.json` and `package-lock.json` | unchanged in the delta. Round 1's `npm audit --omit=dev` found 0, so I did not run it again |
| Secret scan (no gitleaks or trufflehog installed) | pattern grep over the lines the delta adds in `src/`, `tests/` and `e2e/` | Only placeholders: `postgresql://u:p@localhost:5432/app` and `postgresql://u:p@h/db`, used in test fixtures and as a redaction sentinel. No real secret |
| `.env*` | excluded by instruction (`':(exclude).env*'`) | not reviewed. The round-1 note stands: a person must confirm that `.env.example` (3e107df) holds key names only |

## Findings
None new.

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| SEC-01 | Minor | **Fixed** (708f761) | At `dev-pages-gate.ts:108-114`, a key that is `undefined`, shorter than `MIN_DEV_PAGES_KEY_LENGTH` or blank is treated as unset, which means refused on a hosted server. The constant has a single source, `dev-pages-config.ts:13`, used by both the gate and the schema. Unit tests at `dev-pages-gate.test.ts:264+` cover a short key whose password matches. |
| SEC-02 | Minor | **Fixed** (48d8c00, per architecture v1.0.26 "Hosted signal") | `isVercelDeployment` is at `dev-pages-config.ts:45-47`. `devPagesGateConfig` returns `hosted = isHostedEnv(APP_ENV) \|\| isVercelDeployment(source)` (`:57-65`), so the gate stays shut even if validation never ran. The schema refusal sits in the `env-schema.ts` `superRefine` (`VERCEL_HOSTED_RULE`) and names variables only. That covers the NUT-97 throttle too, because boot and `vercel-build` fail (`tests/scripts/vercel-build.test.ts`, SEC-02 cases). Residual: the refinement runs only when the base object is otherwise valid. Any base failure stops the boot anyway, so this is fail-closed. |
| SEC-03 | Info | **Addressed by QA** | `e2e/nut-98-qa-dev-gate.spec.ts:208-212` now probes `/_next/image?url=…/dev/outbox` (encoded, raw, double-encoded and absolute forms). I did not run it (no e2e under the memory cap); QA's result is the evidence. |
| SEC-04 | Info | Unchanged, accepted | Percent-hack local parts on reserved domains stay in the outbox and are never sent. |
| SEC-05 | Info | Unchanged | Good-practice notes still hold. The purge-failure line is now `logError("email_outbox_purge_failed")` (`services/email.ts`): it is a fixed event with no fields and no error object, so nothing leaks. |

## Issues for other roles
- **orchestrator / delivery lead:** the `.env.example` content check (round 1) is still open for a person. Nothing
  else is routed.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE**. Blocker 0, Critical 0, Major 0, Minor 0, Info 0 new (SEC-01 and SEC-02 fixed; SEC-03 to SEC-05 carried as Info)
- Recommended next agent: orchestrator, for the story gate once the other round-2 reviewers and QA report.
