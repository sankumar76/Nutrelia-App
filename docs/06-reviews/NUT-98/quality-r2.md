# Review Report — NUT-98 (STORY-02.11) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 |
| Base…branch | `92bc4ab..f5cf36b` on `feat/NUT-98-preview-outbox-hardening` (PR #138); `.env*` excluded |
| Commit reviewed | `f5cf36b` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major) |

## Summary
QLT-01 to QLT-06 are all closed. QLT-04 is closed with an accepted rebuttal on the "link" wording; see QLT-12.

The new code is correct and well tested:
- **`firstName` path walk (PRF-01):** it matches the round-1 matcher on a generated corpus, and its cost stays bounded on 4,000 broken segments.
- **Short key counts as unset (SEC-01):** this fails closed on a hosted environment.
- **`isVercelDeployment` (SEC-02):** the schema and the gate config both use it.
- **`dev-pages-config.ts` split (PRF-03):** the proxy no longer loads Zod. The circular reference with `env-schema.ts` is type-only.

QA's `f5cf36b` does not weaken any scan:
- No scanner, pattern or allow-list changed.
- In the C44 test, the sensitivity inputs are the same strings at run time.
- The one real `$queryRawUnsafe` call was replaced by a single parameter-free statement, instead of adding the file to an allow-list.

**New Minor finding (QLT-11):** the new Vercel rule sits in the base `superRefine`. It is therefore skipped when another base variable is missing, which is the same diagnostic gap as QLT-01. The build and boot are still refused.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta read | `git diff 92bc4ab..f5cf36b -- . ':(exclude).env*'` (23 files); `git show f5cf36b` | I read all the source, the developer's test edits and the QA scan change. I did not review QA's new acceptance and e2e files line by line; they are run below |
| Targeted unit and scan tests | `npx vitest run --maxWorkers=1` on `env`, `dev-pages-gate`, `proxy`, `vercel-build`, `c44-raw-sql-guard`, `nut-12-config`, `nut-13/static-checks`, `nut-98/ac1-predicate`, `nut-98/source-scans`, `nut-98/c46-gate`, `email-policy`, `auth-service`, `throttle-login` | **13 files, 795 passed, 0 failed** |
| Targeted integration tests | `npx vitest run --maxWorkers=1` on `nut-98-register-preview`, `qa-nut-98-register-preview`, `email-outbox`, `qa-nut-98-sender` | **4 files, 100 passed, 0 failed** (local PostgreSQL) |
| QLT-01 re-probe | scratch Node script calling `parseEnv` at `f5cf36b` | Preview with no key and no `BETTER_AUTH_SECRET` now gives **`BETTER_AUTH_SECRET (missing), DEV_PAGES_KEY (missing)`** |
| QLT-11 probe | same script | With `VERCEL=1`, `VERCEL_ENV=preview` and `APP_ENV=ci`: `APP_ENV (invalid)` plus the Vercel note. **Also without `BETTER_AUTH_SECRET`: only `BETTER_AUTH_SECRET (missing)`** |
| Scan inputs unchanged | `git show --stat f5cf36b` | 2 files: `tests/config/c44-raw-sql-guard.test.ts` and `qa-nut-98-register-preview.test.ts`. The scanners (`nut-12-config.test.ts:61-75`, `nut-13/static-checks.test.ts:73-80`, the C44 `RAW_SQL` and `ALLOWED`) are untouched |
| Build, e2e, full suite | not run (brief) | Rely on the developer's runs and CI |

## Previous Findings (re-review)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 | Minor | **Fixed** | `previewSchema` (`env-schema.ts:139`, applied at `:226`) runs whatever the base result, like `resendSchema`. Tests: `env.test.ts:333` (missing key named together with a missing secret) and `:343` (too short, invalid, next to another bad variable). Confirmed by probe |
| QLT-02 | Minor | **Fixed** | `nut-98-register-preview.test.ts:142-143` asserts exactly one `GLOBAL` row with `success: false` |
| QLT-03 | Minor | **Fixed** | `written()` (`:62-72`) counts user, session, account, verification, profile and outbox rows, asserted at `:106`. QA also added a full-table row-count snapshot in `qa-nut-98-register-preview.test.ts` (AC4-14) |
| QLT-04 | Minor | **Fixed, rebuttal accepted** | `e2e/nut-98-preview-register.spec.ts:66-69`: one `role="alert"` summary with exactly one `li` reading `Email: <copy>`. The shared NUT-17 summary names the field in text and moves focus to it, but has no anchor links. That is the existing pattern, not a defect of this story (see QLT-12) |
| QLT-05 | Minor | **Fixed** | `e2e/nut-13-dev-outbox.spec.ts:44`: `newest` is computed once and used for both the seed and the assertion |
| QLT-06 | Minor | **Fixed** | Renamed. The no-raw-SQL claim now rests on the C44 source scan, as the new name says |
| QLT-07 | Info | Open (Info) | The dev-route guard's handling of edge folders is unchanged. No such route exists yet |
| QLT-08 | Info | Open (Info) | Architect decision needed when `production` joins `APP_ENVS`. SEC-02 now makes any Vercel deployment hosted, so a production deployment would answer 401 on `/dev/*` |
| QLT-09 | Info | Open (Info) | Copy only |
| QLT-10 | Info | Open (Info) | Still no 65-character reserved-domain local-part case. Harmless |

## Findings (new)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-11 | Minor | `src/server/config/env-schema.ts:111-116` | SEC-02; NUT-13 AC9-05 (one message names every offender); same class as QLT-01 | The Vercel-must-be-hosted rule is an issue added in the base object's `superRefine`. Zod skips that refinement when a base field is missing. A Vercel build with `APP_ENV=ci` and a missing `BETTER_AUTH_SECRET` therefore reports only the secret (probe). The pre-existing key-separation rule has the same limit | Still fails closed: the build and boot are refused. Santhosh learns about the wrong `APP_ENV` only after fixing the other variable and redeploying | Run it beside `previewSchema` in `parseEnv`, on `cleaned`: `const vercelClash = isVercelDeployment(cleaned) && !isHostedEnv(cleaned["APP_ENV"]);` then add `APP_ENV` and the note when it is true. **Test:** `failureOf({ ...valid, VERCEL: "1", VERCEL_ENV: "preview", APP_ENV: "ci", BETTER_AUTH_SECRET: undefined })` names `APP_ENV` and `BETTER_AUTH_SECRET` |
| QLT-12 | Info | `e2e/nut-98-preview-register.spec.ts:66-69`; NUT-98 AC-4 text | AC-4 ("an entry in the error summary … that links to the field") | The AC wording says the summary links to the field. The NUT-17 summary the story reuses (ux-spec 4.7.1 "existing pattern") names the field and moves focus, with no link. The test now pins what the component does | None for this story. Wording drift between the AC and the design system | product-owner and ux-expert: align the AC-4 wording, or raise a follow-up if links are wanted for every auth form |
| QLT-13 | Info | `src/server/config/dev-pages-config.ts:45-47` | SEC-02 | `isVercelDeployment` treats any `VERCEL_ENV` other than `development` as a deployment. `vercel env pull --environment=preview` writes `VERCEL=1` and `VERCEL_ENV=preview` into `.env.local`, so a developer machine with `APP_ENV=local` would then refuse to boot | Developer friction only. The error note names `VERCEL` and `VERCEL_ENV`, so the cause is visible | Optional: one README line ("pull the development environment, or remove `VERCEL*` from `.env.local`") |

Notes on the new code (no finding):
- **`firstName`** walks the raw separators, decodes one segment at a time and splits the decoded text on `/` and `\`. So `/%2Fdev`, `/dev%2Fx` and `/\dev` still name `dev`. Segments that decode to separators only are skipped, so the cost is linear in the path in the worst case. A differential test against the round-1 matcher pins equivalence.
- **Short key (SEC-01).** A key shorter than 43 characters counts as unset. On `local` and `ci` that leaves the gate off where it was previously enforced, but the schema refuses such a key at boot on every environment, so the proxy only meets it if boot validation was bypassed. On hosted environments it fails closed. The cases are tested: exact minimum, short, and spaces only.
- **Hosted on Vercel.** `devPagesGateConfig.hosted` now ORs `isHostedEnv` with `isVercelDeployment`, as defence in depth behind the schema rule. The throttle still uses `isHostedEnv(getEnv().APP_ENV)`, which is consistent because the schema refuses a Vercel deployment with `local` or `ci`.
- **Purge log.** `logError("email_outbox_purge_failed")` follows standards STD-01. The integration assertion was updated to the JSON line, not loosened.

## Test-change audit (QA `f5cf36b`)
| Change | Verdict |
|--------|---------|
| C44 sensitivity inputs written as `"db.$query" + "RawUnsafe(...)"` and similar | The strings are identical at run time, so `RAW_SQL` is still proven to flag the Unsafe and `Prisma.raw` spellings. This is the convention `nut-12-config.test.ts:62-64` already uses. **Not weakened** |
| Full-table snapshot rewritten from a `$queryRawUnsafe` loop to one `$queryRaw` with `query_to_xml(format('… %I.%I', …))` | Identifiers are quoted server-side by `format('%I')`, with no parameters and no text built by the test. It still covers every `public` base table except `_prisma_migrations`, keeps the `> 5 tables` sanity check and compares `before` with `after`. **Not weakened, and safer** (it removes an allow-list pressure instead of adding a file to `nut-12-config`'s allowed set) |
| Scanners and allow-lists | Unchanged at `f5cf36b` |

## Cross-references
- **reviewer-security:** SEC-01 and SEC-02 behaviour; QLT-13's developer-machine case.
- **reviewer-standards:** `create-email-sender.ts:24` still calls `console.error` directly (STD-01 scope).
