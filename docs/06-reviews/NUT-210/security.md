# Review Report: NUT-210 (DEF-034 / C78), PR #115, Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-210-age-gate-lock-test-await` |
| Commit reviewed | dd3e65f (CI 49688313357 `success`, head SHA confirmed with `gh run view`) |
| Scope | 1 file, test-only: `tests/integration/age-gate.test.ts` (+18 / -2) |
| Contract | NUT-19 AC-2, AC-5, AC-6; architecture §8 rule 2 (no way around the age gate); coding standards §10 (raw SQL); C78 (D-043, D-023 (1)) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The PR only changes test code. No `src/`, configuration, manifest or lock file changes. It keeps handles on the two registrations that the AC-6 lock test starts. It waits for both in `finally`, so the adult row commits inside this test and no longer lands in the AC-5 bypass test's count (the 11-row failure in CI 49673126172). The security checks keep their full strength:
- The minor still has to return `underage` within 3 s while all five tables are held under ACCESS EXCLUSIVE.
- The adult control still has to time out under the same lock.
- Both registrations start at the same moment as before.

The PR also adds a check after the lock is released. The user and profile counts go up by exactly one, so the minor's attempt wrote no user or profile row even after its promise settled. The new check does not cover `auth_account`, `auth_session` or `auth_verification` (SEC-01, Minor). AC-2/AC-5 already cover those tables with exact equality at `:189-196`. No secrets, no real personal data, no new raw SQL.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 2 |

## Security assertions: strength before and after
| Assertion | Where | Before (origin/master) | After (dd3e65f) | Result |
|-----------|-------|------------------------|-----------------|--------|
| A minor's answer needs no table (AC-6) | `:250-259` | `registerUser(minor)` raced against 3 s under the lock; `toEqual({ ok: false, failure: "underage" })` | Same call, same moment (assigned to `minorRegistration` on the line before the race), same 3 s, same matcher | Unchanged |
| The lock really blocks table access (sensitivity) | `:261-270` | Adult raced against 3 s; `toBe("timed out")` | Same | Unchanged |
| The minor wrote no user/profile row, even after the lock is released | `:230`, `:279-283` | Not asserted | `before` read before the lock; after the wait, users +1 and profiles +1 (adult only), orphans 0 | **Stronger** (but see SEC-01) |
| No row from this test leaks into later tests | `:271-277` | Adult promise was dropped, so it committed whenever the lock was released | `Promise.allSettled` in `finally`, also when an assertion failed | **Fixed** (C78) |
| A direct `signUpEmail` writes 0 rows (§8 rule 2) | `:288-302` | `toEqual(before)` over all five tables | Unchanged; no longer upset by a late row | Unchanged, now deterministic |
| A minor writes 0 rows in any table (AC-2, AC-5) | `:184-196` | Exact `Counts` equality | Unchanged | Unchanged |

The old race could only add rows. The equality checks at `:195` and `:301` could therefore only fail falsely; they could never pass falsely. Even so, a security test that goes red at random teaches people to re-run and ignore it. Removing the race is a real defence-in-depth gain (Info SEC-02).

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...HEAD` | 1 file, `tests/integration/age-gate.test.ts`; no `src/`, config, workflow or manifest change |
| Dependencies (A06) | `git diff origin/master...HEAD -- package.json package-lock.json` | Empty: no new or changed dependency, so `npm audit` was not re-run for this PR |
| Secret scan | gitleaks / trufflehog / semgrep **not installed**. Instead: `git diff … \| grep -niE "secret\|token\|password\|api[_-]?key\|postgres(ql)?://\|PRIVATE KEY\|sk_"` | No match in the diff. The file's existing placeholders are unchanged: `PASSWORD` is a well-known example passphrase, emails use `@example.test` (reserved TLD), `TEST_AUTH_SECRET` is imported from `tests/support/auth-secret`, and dates of birth are computed from the fixed `TODAY` |
| Raw SQL (C44 / §10) | `git diff … \| grep -nE '^\+.*(\$(query\|execute)Raw\|Prisma\.(sql\|raw))'`; read `tests/config/nut-12-config.test.ts:60-84`; `grep -n "Unsafe\|Prisma\.raw" tests/integration/age-gate.test.ts` | The diff adds no raw SQL. The new lines reuse `counts()` / `orphans()` (`Prisma.sql` tagged templates, constant text, `:46-66`). The file has no `*Unsafe` call or `Prisma.raw(` and correctly stays off the §10 allow-list |
| Production database safety | Read `tests/integration/setup.ts:59-80` | `connect(database.url)` uses the per-file migrated test database. `adminUrl()` goes through `assertLocalDatabase` (unchanged) |
| CI | `gh run view 49688313357` | `success` on `dd3e65f` |
| Test execution | — | Not run here (brief: no build, e2e or full suite; QA owns the 20 clean runs C78 requires) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `tests/integration/age-gate.test.ts:280-283` | AC-2/AC-5 (minor writes nothing); OWASP A04; CWE-1068 (test does not cover the whole requirement) | The new post-release check covers only `users` and `profiles`. It would miss the minor's attempt writing to `auth_account`, `auth_session` or `auth_verification` once its promise settles, for example a verification token issued before the age check. | Low. Exact `Counts` equality at `:189-196` covers all five tables for a minor today. This test alone would not catch a regression in those three tables. | Tie the check to the minor's own identity, so it does not depend on how many rows an adult registration creates (snippet below). |
| SEC-02 | Info | `:243-247`, `:271-277` | C78; OWASP A09 (reliable detection) | Good: the drain in `finally` runs even when an assertion fails, so a failing gate cannot leak rows into the §8 rule 2 bypass test. That test is deterministic again. | Positive | None |
| SEC-03 | Info | `:250`, `:261` | AC-6 | Storing each promise before `Promise.race` does not change when the registration starts (it still starts synchronously at the same point). The 3 s window and the `underage` / `"timed out"` matchers are unchanged, so the lock test has not been weakened. | Positive | None |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`:246-283`, excerpt)
```ts
minorRegistration = service.registerUser(input({ dateOfBirth: MINOR_BY_A_DAY }), TODAY);
...
const after = await counts();
expect(after.users).toBe(before.users + 1);
expect(after.profiles).toBe(before.profiles + 1);
```
**Suggested** (keep the existing lines and add an identity-scoped check for the minor. Use constant SQL text with bound parameters, so `Prisma.sql` only and no allow-list change)
```ts
const minorData = input({ dateOfBirth: MINOR_BY_A_DAY });
minorRegistration = service.registerUser(minorData, TODAY);
...
const [trace] = await database.db.$queryRaw<{ users: number; verifications: number }[]>(Prisma.sql`SELECT
  (SELECT count(*)::int FROM app_user WHERE email = ${minorData.email} OR username = ${minorData.username.toLowerCase()}) AS users,
  (SELECT count(*)::int FROM auth_verification WHERE identifier LIKE ${"%" + minorData.email + "%"}) AS verifications`);
expect(trace).toEqual({ users: 0, verifications: 0 });
```
Also consider `expect(after.accounts).toBe(before.accounts + 1)`. AC-1 (`:110`) says one adult registration creates exactly one account. The column names were checked against `prisma/schema.prisma`: `app_user.username` is stored in lower case (`:44-45`), and `auth_verification.identifier` is at `:107`.
</details>

## Issues for other roles
- **qa-engineer:** C78 asks for 20 clean runs plus green CI. CI is green. This review did not run the file repeatedly. Failing-test idea for SEC-01: temporarily make a minor's registration insert an `auth_verification` row after it returns `underage`. `:189-196` must then go red. Today `:227-284` would stay green.

## Previous Findings (re-review only)
None (round 1).
