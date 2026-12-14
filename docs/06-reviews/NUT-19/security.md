# Review Report — NUT-19 (STORY-03.01) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `6d18ad7...feat/NUT-19-age-gate` (PR #80) |
| Commit reviewed | fcf7545 |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
I found no way around the 18+ gate on the server. The gate has three layers, and each one alone stops a minor:
1. **The action** (`src/actions/auth.ts:79-84`). It reads `today` once on the server, in Asia/Kolkata. It decides `minor` from the raw input **before** the schema, before any lookup and before the service is called.
2. **The service** (`src/server/services/auth-service.ts:87`). It runs `isAdult` again before the common-password check and the User ID lookup.
3. **The database hooks** (`src/server/auth/registration.ts`):
   - `user.create.before` refuses every user insert made outside the `AsyncLocalStorage` registration context.
   - `runAsAdultRegistration` will not open that context for a date that is not adult.
   - The `profile` row is written in `account.create.before`, inside the sign-up transaction.

No `/api/auth/*` route exists, and the e2e spec asserts the 404. Nothing on the register path logs, returns or reports the date of birth:
- The logger only accepts fixed fields.
- The hook throws an error with no cause.
- The Better Auth logger is off.

The seed change is narrow: it is idempotent, never overwrites a profile and stays behind the unchanged guard. The migration cascades from `app_user`.

The one Minor finding (SEC-01): nothing durable tracks the Sentry `beforeSend` control. It exists only as an `it.todo`, and STORY-01.08 does not exist in Jira yet.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (SEC-01) |
| Info | 6 (SEC-02 to SEC-07) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit | `npm audit --json` in the worktree at fcf7545 | **0 vulnerabilities** (info, low, moderate, high and critical all 0) |
| New dependencies | `git diff --stat 6d18ad7...fcf7545 -- package.json package-lock.json` | **None.** No date library was added, and `tests/config/age-gate-redaction.test.ts` pins that. |
| Secret scan | gitleaks, trufflehog and semgrep are **not installed** locally. Instead I grepped the added diff lines for key, token, password, private-key, connection-string and provider-key patterns. CI `security` job (Gitleaks, `npm audit`, Semgrep) on PR #80 at fcf7545 | Grep hits are labelled synthetic fixtures only: the `Tr0ub4dor&3 horse` test password, `TEST_AUTH_SECRET`, generated `PREVIEW_DEMO_PASSWORD` values in `seed-demo.test.ts`, and the placeholder `"spike-secret-…"` (SEC-06). **No real secret.** CI `security` **pass** (run 49302406580). |
| Bypass paths | `git grep` for `toNextJsHandler`, `betterAuth(`, `signUpEmail` and `auth.api.`; `git ls-tree` for `src/app/api/**` | Only `api/health` and `api/live` exist. `signUpEmail` has exactly one caller, `auth-service.ts:107`, inside `runAsAdultRegistration`. No admin, anonymous, social or OTP plugin, so no other user-creation path in Better Auth. |
| Hostile-path tests (read, not run) | `tests/integration/age-gate.test.ts`, `age-gate-atomic.test.ts`, `e2e/nut-19-age-gate.spec.ts`, `src/actions/auth.test.ts` | They cover: a direct `auth.api.signUpEmail` with no context writes 0 rows; the context refuses a minor's date; `POST /api/auth/sign-up/email` answers 404 and writes 0 rows; a minor with a taken ID or email gets only the block, with no table touched (proved with an ACCESS EXCLUSIVE lock); captured console output contains no date of birth; failure injection rolls back all four tables; deleting a user cascades. |
| Logging and reporting | Read `log-event.ts`, `auth.ts` (Better Auth `logger.disabled`) and `db.ts` (no Prisma `log` option); `package.json` | Log fields are limited to `code`, `reason` and `status`. No Sentry SDK is installed yet (see SEC-01). |
| `.env*` | not inspected | A local deny rule blocks reading these files. Gitleaks in CI covers them. |

## Findings
| ID | Severity | File:line | OWASP / CWE · Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|--------------------|-------|--------|---------------|
| SEC-01 | Minor | `tests/config/age-gate-redaction.test.ts:79` | A09 · CWE-532 · NFR-04, AC-7 (Sentry half) | The Sentry `beforeSend` control is an `it.todo`. Its only record is the NUT-19 description (PO 14730). STORY-01.08 is not in Jira, and the S2 tech-debt issue #77 does not mention it. | When `@sentry/nextjs` arrives in S2, an error thrown in `registerAction` could send the Server Action request (date of birth, password, email) to a third-party processor if request data is not stripped. That would put Restricted data outside the system (DPDP). | Replace the todo with a tripwire that fails as soon as a `@sentry/*` dependency is added without a scrubbing `beforeSend` (snippet below). Also record the AC durably: a `follow-up` GitHub issue, or a line on #77 / C53, for the scrum-master to fold into STORY-01.08. |
| SEC-02 | Info | `src/server/auth/registration.ts:64-69` | A04 · architecture §8 rule 2 | `account.create.before` throws for **any** `credential` account created outside a registration context. That is correct, because it fails closed. | A later story that creates a credential account for an existing user (set password, account linking) will hit "profile write refused". The tempting fix is to loosen the guard. | Solution architect: record in §8 rule 2 that the guard must not be relaxed, and that such flows need their own explicit context. |
| SEC-03 | Info | `prisma/schema.prisma` (`Profile.dateOfBirth`); `migration.sql:7` | A04 · CWE-20 · §5.1 rule 2 | The 18+ invariant holds only on **create**. No DB constraint or hook covers a later **update** of `date_of_birth`. | A future profile-edit story (S3 onboarding, PROF-03) could store a minor's date for an existing account. | Solution architect: add to §5.1 that any write to `date_of_birth` re-runs the server `isAdult`, and that the PO decides what happens to an account whose edited date is under 18. Optional: `CHECK (date_of_birth >= DATE '1900-01-01')`. |
| SEC-04 | Info | `src/server/services/auth-service.ts:87` | A04 · CWE-807 | `registerUser(input, today)` trusts its caller for `today`. Its only caller computes `today` on the server (`auth.ts:79`), so it is safe now. | A future caller that passed a browser-supplied date could shift the gate. | Hardening only: brand the type (`type ServerToday = string & { __brand: "ServerToday" }`) returned only by `todayInZone`, or derive `today` inside the service. |
| SEC-05 | Info | `src/actions/auth.ts:84` | A04 · PRD 18+ | The gate is self-declared, and a blocked person can retry with another date. This is accepted in the story's UX references. Retries are unthrottled until NUT-97 (C48/HS-5 already covers the sign-up throttle). | Residual, by design. | None for this PR. Keep AS-PO-02 (legal review) before any public launch. |
| SEC-06 | Info | `tests/integration/age-gate-atomic.test.ts:28` | A02 · CWE-798 (test only) | Inline placeholder secret `"spike-secret-spike-secret-spike-secret-0123456789"` in a test Better Auth instance. It is not a real secret. | None. Scanners may flag it later. | Use the existing `TEST_AUTH_SECRET` helper, as `age-gate.test.ts` does (style cross-reference: reviewer-standards). |
| SEC-07 | Info | — | — | Good practice, verified (detail below). | — | — |

<details><summary>Detailed notes and code suggestions</summary>

### SEC-01 — tripwire for the dormant Sentry half
**Current** (`tests/config/age-gate-redaction.test.ts:79`)
```ts
it.todo("Sentry beforeSend drops request bodies, so no date of birth can be reported");
```
**Suggested:** this fails the moment Sentry is added without scrubbing, so the control cannot be forgotten.
```ts
it("Sentry, once installed, has a beforeSend that drops request data (AC-7, NFR-04)", () => {
  const manifest = read("package.json");
  if (!/"@sentry\//.test(manifest)) return; // dormant until STORY-01.08
  const configs = ["sentry.server.config.ts", "src/instrumentation.ts", "instrumentation-client.ts"]
    .filter((path) => existsSync(join(ROOT, path)))
    .map(read)
    .join("\n");
  expect(configs).toMatch(/beforeSend/);
  expect(configs).toMatch(/request\.data|delete\s+event\.request/);
  expect(configs).not.toMatch(/sendDefaultPii:\s*true/);
});
```
STORY-01.08 then owns a real runtime test: an event built from a failing `registerAction` contains no `dateOfBirth`, `password` or `email`.

### SEC-07 — controls verified
- **Order of checks (AC-6, no enumeration):** `checkDateOfBirth(submittedDateOfBirth(input), today)` runs before `registerSchema.safeParse`. A `minor` result returns `underAge` with no lookup, so a minor's request cannot reveal whether an ID or email is taken. Timing also reveals nothing: the minor path does no Argon2 work and no query for any input. `submittedDateOfBirth` uses `Object.hasOwn` + `Reflect.get`, so prototype tricks and getters on non-own keys are ignored. `checkDateOfBirth` never coerces (`{ toString }` is invalid). It is bounded on a 1 MB string.
- **Defence in depth:** the service runs `isAdult` again, and `runAsAdultRegistration` runs it a third time before opening the context. `allowUserCreate()` returns `false` outside the context, so Better Auth aborts the insert. The `AsyncLocalStorage` values cannot be reached from a request body.
- **Atomicity:** `withTransactionScope` changes only `$transaction(callback)`. The profile insert shares the user's transaction; the same-`xmin` test and failure-injection triggers on `profile` and `auth_session` prove the rollback. No session cookie can be issued for a rolled-back user.
- **Personal data (NFR-04):**
  - The date never appears in a `Result`; a test serialises every refusal and searches for the sent value.
  - The hook replaces any Prisma error (which may quote arguments) with a fixed message and no `cause`.
  - `logError` callers pass only fixed `reason`/`code` values.
  - The date is write-only in this story; a source scan asserts that no repository or guard selects it.
  - The form posts by `method="post"`, so the date never appears in a URL. `autocomplete="bday"` stays in the user's own browser.
- **Seed (C48, HS-4):**
  - `assertSeedAllowed` (unchanged) is still the first statement in `prisma/seed/index.ts`, so Production is still refused before any connection is opened.
  - `resolveDemoPassword` is unchanged: at least 16 characters, never printed.
  - `ensureDemoProfile` only writes for users the seed owns (`skipped` gets nothing). `skipDuplicates` (`ON CONFLICT DO NOTHING`) never overwrites an existing profile. The date is a synthetic constant, `1990-01-01` (D-005), and no secret or real data was added.
- **Migration:** `profile.user_id` is the PK (one profile per user) with `fk_profile_app_user ON DELETE CASCADE`, so account purge removes the date of birth (NFR-17, EPIC-02 EAC-7). No backfill invents a date (§5.1 rule 2). `ON UPDATE CASCADE` is harmless, because `app_user.id` is never updated.
</details>

## Issues for other roles
- **solution-architect:** SEC-02 and SEC-03, two invariants to write into architecture §8 rule 2 and §5.1 rule 2 before S2/S3 stories touch credential accounts or `profile.date_of_birth`.
- **scrum-master / product-owner:** SEC-01, give the Sentry `beforeSend` AC a durable home (STORY-01.08 when it is written; until then a `follow-up` issue or #77/C53).
- **reviewer-standards:** SEC-06 (test secret helper consistency).
</content>
</invoke>
