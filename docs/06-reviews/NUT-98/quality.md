# Review Report — NUT-98 (STORY-02.11) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-98-preview-outbox-hardening` (PR #138) |
| Commit reviewed | `92bc4ab` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major) |

## Summary
All seven ACs are implemented as written, including the PO rulings in Jira 15534 and 15543 and the architect's sink label rule (v1.0.25, Jira 15541). The PR is ready to merge on correctness. The main points:

- **Predicate.** It is pure and fails closed. The ASCII check runs before lower-casing, so the Kelvin sign is refused. The 254/255 boundary and the 64-character sink local part are tested exactly at the edge.
- **Throttle placement.** The preview address check sits inside `registerUser`'s `try/finally`, after the throttle and before every other step, so a refusal settles `false` and releases the `GLOBAL` reservation (QA-OQ-2).
- **Retention.** `deleteMany({ createdAt: { lt } })` keeps the `days` and `now` validation and the exact-cutoff-kept boundary. The read filter uses `>=`, so the read and the purge agree on the 7-day boundary.
- **Key gate.** It is decided by a small pure function compared through SHA-256 digests. The proxy wires it in front of the malformed-encoding rewrite.

The fixture changes in the QA and acceptance tests follow the contract changes and weaken no assertion (see "Test-change audit").

The findings are all Minor or Info:
- One schema diagnostic gap (QLT-01).
- Four test-precision gaps (QLT-02 to QLT-04, QLT-06).
- One midnight flake (QLT-05).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 6 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read by SHA | `git -C wt-s2-dev8 diff origin/master...92bc4ab` (52 files) | I read the full source diff, every changed test and fixture, and `registerUser`/`throttle.ts` settle semantics for context |
| Targeted unit tests | `npx vitest run --maxWorkers=1` on `email-policy`, `dev-pages-gate`, `proxy`, `create-email-sender`, `env`, `auth-service`, `actions/auth`, `tests/config/dev-routes-guard` | **8 files, 464 passed, 0 failed** (vitest 5.1.2) |
| Targeted integration and acceptance tests | `npx vitest run --maxWorkers=1 tests/integration/email-outbox.test.ts tests/integration/nut-98-register-preview.test.ts tests/acceptance/nut-13/db-outbox.test.ts tests/acceptance/nut-13/static-checks.test.ts` | **4 files, 115 passed, 0 failed** (local PostgreSQL) |
| QLT-01 probe | scratch Node script calling `parseEnv` from the PR head with `APP_ENV=preview` and no `DEV_PAGES_KEY` | No other fault: `DEV_PAGES_KEY (missing)`. With `DATABASE_URL=x`: both named. With `BETTER_AUTH_SECRET` removed: **only `BETTER_AUTH_SECRET (missing)`**, and the missing key is not reported |
| Raw SQL in `src/` | `git grep '$executeRaw\|$queryRaw\|Prisma.sql' 92bc4ab -- src prisma` | Only `src/server/health.ts` and `prisma/seed/preview.ts` (`SELECT 1`), so the D-025 (2) exception (d) has lapsed as the story requires |
| Callers | `git grep` for `listNewestOutboxMessages`, `listOutboxMessages`, `deleteOutboxOlderThan`, `isHostedEnv` | One reader (the page, through the service) and one purge caller (`services/email.ts`). `isHostedEnv(string)` stays compatible with `client-ip.ts` and `throttle.ts` |
| Full suite, coverage, build, e2e | not run (brief) | Developer evidence: 5686 passed, coverage gate met, 141 Chromium e2e, 6 three-engine e2e, and CI run 50853312026 green. I did not re-verify these |
| `.env.example` SEC-05 line | `git diff -- .env.example` | **Blocked by a deny rule** (not worked around). The README line is verified. The `.env.example` content is left to standards and QA |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 predicate | `src/server/email/email-policy.ts:36-123` | `email-policy.test.ts`: every listed true and false example, bare reserved names, empty label, label grammar, non-string input, no trim, look-alikes, 254/255 (`:205-210`) and 64/65 local part (`:192-196`) | **Pass** |
| AC-2 routing, both transports | `create-email-sender.ts:18-60` (once, after `validateMessage`; reserved domains go to the outbox only, sinks to `delivery`) | `create-email-sender.test.ts` preview table, `tests/integration/email-outbox.test.ts` "NUT-98 AC-2" (no row, no SDK call, fixed log line, local and ci unchanged) | **Pass** |
| AC-3 read path | `services/outbox.ts:23-32` (7 days with `>=` on every env, synthetic only on the preview) | integration "NUT-98 AC-3": hand-seeded real row hidden; row at exactly 7 days listed and 1 ms older hidden, on local, ci and preview | **Pass** (QLT-06 is a test-name nit) |
| AC-4 sign-up check | `auth-service.ts:142-155` (inside the `try/finally` at `:132-139`), `actions/auth.ts:44-49`, `en.json` `previewEmail` | `auth-service.test.ts` (order, `settle(false)`, throttle wins, under-18 wins, no enumeration, off on local and ci), `actions/auth.test.ts` (Zod alone, format message), `nut-98-register-preview.test.ts` (real DB), `e2e/nut-98-preview-register.spec.ts` (3 engines) | **Pass** (QLT-02, QLT-03 and QLT-04 are test-precision gaps) |
| AC-5 purge and docs | `repositories/email-outbox.ts:70-89` (`deleteMany`, `lt`, validation kept), `services/email.ts:18-31` (after the insert; failure logs a fixed line and never fails the send), README | integration "NUT-98 AC-5" (all three envs, purge after insert, none when the insert fails, purge failure logged once); AC-8 boundary under UTC | **Pass** (`.env.example` not read, see Checks Run) |
| AC-6 key gate | `security/dev-pages-gate.ts`, `proxy.ts:41-46`, `env-schema.ts:37-42,129,134-138` | `dev-pages-gate.test.ts`, `proxy.test.ts`, `env.test.ts`, `vercel-build.test.ts`, `e2e/nut-98-dev-gate.spec.ts` (`/%64ev`, `/DEV`, Server Action and RSC, browser prompt) | **Pass** (QLT-01 covers the diagnostics only) |
| AC-7 tests, DEF-015 replaced | see the rows above; `tests/config/dev-routes-guard.test.ts` | DEF-015 three-zone case replaced by the four boundary rows with a `SHOW TIME ZONE = UTC` premise (`email-outbox.test.ts`); AC8-08 non-UTC cases retired with a comment | **Pass** |

## Test-change audit (the developer's contract changes)
| Change | Verdict |
|--------|---------|
| `capture.ts` `ADDR` is now `delivered+sentinel.addr@resend.dev` | **Not weakened.** On the preview, Resend is called only for a sink (AC-2), so the old address would have stopped reaching the provider. The new address keeps every "provider called" and "sentinel never logged" assertion meaningful |
| `db-outbox.test.ts` AC8-08: three non-UTC zones removed, UTC kept | **Contract change as recorded in AC-7**, not a weakening. The UTC case keeps all four boundary rows and the exact count. The premise is guarded by `tests/integration/database-timezone.test.ts` and `tests/config/session-zone-guard.test.ts`, both present at `92bc4ab`. DEF-029 (gaps in that guard) still applies |
| `email-outbox.test.ts` DEF-015 `it.each` of three zones replaced by one UTC case | Same boundary rows and expectations, plus an explicit premise assertion. **Matches AC-7** |
| `static-checks.test.ts`: callers changed from `[]` to `["src/server/services/email.ts"]` | Still an exact-equality assertion. A second caller would fail it. **Not weakened** |
| Outbox fixtures dated relative to now (`recentUtc`, `now() - interval '1 day'`) | Forced by the 7-day read filter. The order, count and formatting assertions are unchanged. See QLT-05 for one recomputation |
| `DEV_PAGES_KEY` added to preview env fixtures; `as AppEnv` cast dropped | Mechanical. No assertion changed |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `src/server/config/env-schema.ts:134-138` | AC-6; architecture §8 "Developer pages" (checked "the same way as the Resend settings"); NUT-13 AC9-05 (one message names every offender) | The preview requirement for `DEV_PAGES_KEY` sits in the base schema's `superRefine`. Zod skips that refinement when a base field is missing, so a preview with no `BETTER_AUTH_SECRET` and no key reports only the secret (probe in Checks Run) | Still fails closed. Santhosh fixes one variable, redeploys, and only then learns the next one is missing. The architecture asked for the Resend-style separate check, which always runs | Check the key outside the base schema, as `resendSchema` is checked: in `parseEnv`, add `DEV_PAGES_KEY` to `names` and `missing` when `cleaned.APP_ENV === "preview" && cleaned.DEV_PAGES_KEY === undefined`, whatever `base.success` is. **Test:** `failureOf({ ...preview, BETTER_AUTH_SECRET: undefined })` must name both variables |
| QLT-02 | Minor | `tests/integration/nut-98-register-preview.test.ts:119-129` | AC-4, QA-OQ-2 | "GLOBAL reservation is released" asserts only `count(GLOBAL, success: true) === 0`. That also passes if no GLOBAL row was ever written, for example if the hosted cap stopped being keyed on the preview | A regression that moved the check outside the `try/finally` would still be caught. A regression that skipped the reservation would not | Add `expect(byType("GLOBAL")).toHaveLength(1)` and `expect(byType("GLOBAL")[0]?.success).toBe(false)` |
| QLT-03 | Minor | `tests/integration/nut-98-register-preview.test.ts:88-96` | AC-4 ("no `app_user`, session, consent, date-of-birth or `email_outbox` row") | "nothing is saved" counts `app_user` and Argon2 operations only | Correct today, because the refusal returns before `signUpEmail` (unit test). The integration test does not prove the full AC list | Compare `snapshotDatabase` (already used in `db-outbox.test.ts`) before and after, ignoring `auth_attempt`, or count `authSession`, the consent and DOB tables and `emailOutbox` |
| QLT-04 | Minor | `e2e/nut-98-preview-register.spec.ts:64-65` | AC-4 ("one entry in the error summary (`role="alert"`) that links to the field") | The comment says "lists it once", but the check is `getByText(copy).not.toHaveCount(0)` (at least once, anywhere). The test does not check `role="alert"` or the link to the field | The summary is the shared NUT-17 component, so the risk is low. The AC's summary clause is still not verified for this message | `const summary = page.getByRole("alert"); await expect(summary.getByRole("link", { name: copy.previewEmail })).toHaveCount(1);` and check that its `href` targets the Email input's id |
| QLT-05 | Minor | `e2e/nut-13-dev-outbox.spec.ts:54,69` | Test determinism | The seed uses `recentUtc(1, 8)`, and the assertion recomputes `shownUtc(recentUtc(1, 8))`. If UTC midnight passes between the two calls, the expected date moves by one day | A rare red run near 00:00 UTC (CI runs at any hour). The other specs store the value once (`zoneAt`, `sentAt`) | `const newest = recentUtc(1, 8);` used in both places |
| QLT-06 | Minor | `tests/integration/email-outbox.test.ts:347-351` | Test clarity | "AC-3 adds no raw SQL: the read is one query-builder select" asserts only `toHaveLength(1)` | The name claims a guarantee that nothing checks. A reader may rely on it | Rename it ("lists a fresh synthetic row"), or record the SQL with `tests/support/sql-recorder` and assert a single `SELECT` with no raw text |
| QLT-07 | Info | `tests/config/dev-routes-guard.test.ts:17-21` | AC-6, AC-7 | `urlOf` handles `_private` and `(group)` folders, but not parallel-route `@slot` folders or intercepting `(.)x` folders. A dynamic `[id]` folder becomes a literal `/dev/[id]` that the e2e "right key gives 200" check cannot request. The guard also does not see a `dev` folder inside a route group (`src/app/(x)/dev/...`). The proxy gate still covers all of these | None today: only `/dev/components` and `/dev/outbox` exist | When the first such route lands, strip `@slot` folders as well, and let `DEV_ROUTES` entries carry a sample path for dynamic segments |
| QLT-08 | Info | `src/server/security/dev-pages-gate.ts:88-95` | Architecture §8, C40 | On a hosted env, any `/dev/*` path (including an unknown one) gets the 401 challenge, never the C40 "same as an unknown URL" 404. This is by design. When `production` joins `APP_ENVS`, it will answer `/dev/*` with a "Nutrelia dev pages" realm unless it is classified and set otherwise | Discoverability of `/dev` on a future production | For the architect: decide production's `/dev/*` answer when `production` is added to `HOSTED` (for example 404 before the gate when not preview) |
| QLT-09 | Info | `src/server/services/outbox.ts:23-32` | AC-3 | The filter runs after the newest-100 query (accepted, developer follow-up). When every row is filtered out, the page shows "No messages yet" | A tester could be misled after hand seeding. Pure test-tool copy | None needed now |
| QLT-10 | Info | `src/server/email/email-policy.ts:83-89` | AC-1 | The 64-character local-part limit applies to sinks only. A reserved-domain local part is not limited beyond the 254 cap and visible ASCII, and no test pins a 65-character reserved-domain case | Harmless: reserved domains never leave the outbox, and sign-up's Zod caps the local part at 64 | Optionally add a 65-character `@example.com` row to fix the intended answer |

Praise:
- The predicate's ASCII-before-lower-case order.
- The `cutoffInstant` validation was kept.
- The purge failure log is static.
- The service-layer placement of the preview check is the only one that releases `GLOBAL` correctly.

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`env-schema.ts:134-138`)
```ts
.superRefine((env, context) => {
  if (env.APP_ENV === "preview" && env.DEV_PAGES_KEY === undefined) {
    context.addIssue({ code: "custom", path: ["DEV_PAGES_KEY"] });
  }
```
**Suggested** (in `parseEnv`, next to the Resend check)
```ts
const devKeyMissing = cleaned["APP_ENV"] === "preview" && cleaned["DEV_PAGES_KEY"] === undefined;
if (!base.success || devKeyMissing || (resend !== undefined && !resend.success)) {
  const names = [...new Set([...invalidNames(base, resend), ...(devKeyMissing ? ["DEV_PAGES_KEY"] : [])])];
  ...
}
```

### QLT-02
```ts
expect(byType("GLOBAL")).toHaveLength(1);
expect(byType("GLOBAL")[0]?.success).toBe(false);
```
</details>

## Cross-references (other reviewers)
- **reviewer-security:** `/dev` matching after URL dot-segment normalisation (`/%2e%2e/dev/outbox`) and `Authorization` parsing. The decision table is unit-tested. I did not test normalisation by Next.js on the wire.
- **reviewer-standards:** the `.env.example` SEC-05 and `DEV_PAGES_KEY` lines (I was blocked from reading the file). `auth-service.ts` imports `@/server/email/email-policy` directly, while `outbox.ts` uses the `@/server/email` barrel.
- **reviewer-performance:** a purge on every outbox write, and the filtered newest-100 read.
