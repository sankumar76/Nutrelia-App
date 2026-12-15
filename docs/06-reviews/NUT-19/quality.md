# Review Report — NUT-19 (STORY-03.01) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master...feat/NUT-19-age-gate` (PR #80) |
| Commit reviewed | `fcf7545` (base `6d18ad7`) |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All nine ACs are implemented as written and tested. Two parts are especially solid. The age rule (`src/lib/age.ts`) is a pure string comparison that covers AC-3 (a) to (e) and the IST/UTC edge. The atomic write uses the first-choice route: a `profile` insert inside Better Auth's sign-up transaction, shown by matching `xmin` values and by failure injection on both `profile` and `auth_session`. The age check runs first in `registerAction`, before the schema and any lookup. The service checks it again, and so does `runAsAdultRegistration`. A lock test proves that a minor's attempt never touches the tables. I found no Blocker, Critical or Major issue. The three Minor findings are about future-proofing: the profile hook assumes every credential-account insert is a sign-up, the client recognises the block by matching message text, and one e2e case does not really type the year.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit (story files) | `npx vitest run src/lib/age.test.ts src/actions/auth.test.ts src/lib/contracts/auth.test.ts src/components/auth/auth-outcome.test.ts src/components/auth/register-form.test.tsx tests/config/age-gate-redaction.test.ts --coverage.enabled=false` | 6 files, 282 passed, 1 todo (Sentry `beforeSend`, agreed STORY-01.08) |
| Integration + seed (real PostgreSQL) | `npx vitest run tests/integration/age-gate.test.ts tests/integration/age-gate-atomic.test.ts tests/integration/seed-demo.test.ts tests/acceptance/nut-18/ac8-seed.test.ts --coverage.enabled=false` | 4 files, 72 passed (135 s) |
| Full suite / coverage / e2e | not run | Brief constraint: low memory, and QA holds the build/e2e lock. The Dev Record reports `npm test` 2827 passed, `src/**` coverage 98.45 % statements and 93.71 % branches. QA confirms the full run. |
| Library behaviour check | read `node_modules/better-auth/dist/api/routes/sign-up.mjs` and `update-user.mjs` | sign-up runs in `runWithTransaction` (l.144) and calls `createUser` then `linkAccount`, which confirms the hook route. `setPassword` also calls `linkAccount` with `providerId: "credential"` (l.210), see QLT-01 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `src/server/auth/registration.ts:64-69` | Design (hidden coupling), arch §5.1 rule 1 | `account.create.before` throws on **every** credential-account insert made outside a registration context. Better Auth makes such inserts outside sign-up too: `setPassword` (`update-user.mjs:210`) links a credential account to an existing user. | Not reachable today: no HTTP handler is mounted and nothing calls `setPassword`. A later story that lets a user set a password (for example after social sign-in, or an admin flow) would fail with an opaque `internal` error. That would surface far from this code. | `user.create.before` already guarantees that no new user exists outside the context. So skip the profile write when there is no registration context, and throw only when a context exists but the transaction scope is missing. See the snippet below. |
| QLT-02 | Minor | `src/components/auth/auth-outcome.ts:86` (paired with `src/actions/auth.ts:61`, `src/app/(auth)/register/page.tsx:60`) | Design (protocol by display text), AC-8 | The client recognises the 18+ block by comparing `fieldErrors.dateOfBirth[0]` with the `underAge` sentence it got from the page. Two copies of a display string act as the protocol. | If the two texts ever differ, the outcome silently falls back to `fields`. Causes include a copy edit deployed while an old `/register` page is still open, a second locale, or ICU or rich-text formatting on only one side. The long sentence then shows as an inline date error, focus does not move to an alert, and `aria-describedby` does not point at the block. AC-8 would regress for screen-reader users, and no test would fail. | Use a machine-readable signal and keep `code: "VALIDATION"` (AC-5). One option is an optional `reason?: "UNDERAGE"` on `ResultError` (architecture §6 contract, architect to approve). Another is a reserved `fieldErrors` key such as `_block`. Until then, add a code comment saying the two strings must stay identical, and add a unit test that pins `refusal("underage")` to the page label key. |
| QLT-03 | Minor | `e2e/nut-19-age-gate.spec.ts:100` | Test adequacy, UX 0.9 §4.4 ("a typed full year works in Chromium, Firefox and WebKit") | The test "a typed full year works in the date field" uses `fill()`. On a `type="date"` input, `fill()` sets the ISO value directly and bypasses the segmented year/month/day editor, so the assertion is true by construction. | The real risk is not covered: a browser whose date segments reject or truncate a typed 4-digit year. | Click the field and type with `pressSequentially` (or `keyboard.type`) in the segment order of the browser locale, then assert `toHaveValue`. This test is QA's to own; please cross-check with qa-engineer. |
| QLT-04 | Info | `tests/integration/age-gate.test.ts:302`, `:374` | Test clarity | (a) The test at line 302 says "a blocked, an adult and a **failing** registration", but it runs only the first two. The failing case's log check is in the failure-injection test, so coverage exists and only the name is wrong. (b) At line 374, `INSERT INTO profile (user_id) VALUES ('nobody')` fails on the FK as well as on NOT NULL, so it does not isolate NOT NULL. The catalogue test at line 330 covers NOT NULL properly. The name "a minimal insert works" also claims something the test never asserts. | A reader may over-trust these two tests. | Rename both tests, or for (b) insert the missing-date row for an existing user. |
| QLT-05 | Info | `src/server/auth/registration.ts:78` | Observability | `catch { throw new Error("profile write failed") }` removes everything, including the Prisma error code (`P2002`, `P2003`, ...). The code never contains values. | A production profile-write failure is logged only as `internal`. | Carry `error.code` when it matches `/^P\d{4}$/`, for example `profile write failed (P2002)`. The redaction test pattern would need a matching update. |
| QLT-06 | Info | `src/lib/age.test.ts:148` | Determinism | The wall-clock assertion `< 50 ms` on a 1 MB string can flake on a loaded runner. The risk is low because the length guard in `isValidDateParam` is O(1). | Possible flaky red CI. | Raise the bound, or assert the behaviour (`invalid`) and keep timing in the performance suite. |
| QLT-07 | Info | `tests/acceptance/nut-18/ac8-seed.test.ts:96-97` | Brief question: NUT-18 AC8-01 change | **Confirmed not a weakening.** The check is still an exact set equality, now `["app_user","auth_account","profile"]` instead of two tables, plus a new exact `profile` row count (2). Any other table changing still fails it. `tests/integration/seed-demo.test.ts` adds the value checks: constant date, nothing else set, idempotent snapshot equality, no overwrite of an edited profile, no profile for a skipped real account, and no clock in the seed file. | — | None. |
| QLT-08 | Info | `src/components/auth/register-login-link.tsx:18`, `keep-focus-on-press.ts` | DEF-021 / C50 | The fix targets the root cause: blur-validation shifts the layout between press and release. Calling `preventDefault` on `mousedown` keeps the click, middle-click and keyboard use. One side effect is that a mouse user cannot start a text selection or drag on the link. That is acceptable. The `test.fail` marker was removed and two new no-shift cases were added. | — | None. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current**
```ts
if (account.providerId !== CREDENTIAL_PROVIDER) return;
const registration = registrations.getStore();
const transaction = transactions.getStore();
if (registration === undefined || transaction === undefined) {
  throw new Error("profile write refused: no registration context or no transaction");
}
```
**Suggested**
```ts
if (account.providerId !== CREDENTIAL_PROVIDER) return;
const registration = registrations.getStore();
// Outside sign-up (e.g. Better Auth setPassword for an existing user) there is no new user:
// user.create.before already refuses every user insert without a registration context.
if (registration === undefined) return;
const transaction = transactions.getStore();
if (transaction === undefined) throw new Error("profile write refused: no transaction");
```
**Test that would catch it:** in `age-gate-atomic.test.ts`, register an adult. Then, outside any context, call the hook (or `auth.api.setPassword` for a session without a credential account) and expect no error and no second `profile` row.

### QLT-02
**Test that would catch it:** in `auth-outcome.test.ts`, use the sentence the server returned with a trailing-space variant as the page's `underAge`. Today the result is `kind: "fields"`. With a reason code, the result is `underage` whatever the texts say.
</details>

## Reviewer-specific tables

### AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 adult: account + `profile` in one transaction | `registration.ts` (`withTransactionScope`, `account.create.before`), `auth.ts:44-50,107`, `auth-service.ts:106-116` | `age-gate.test.ts` (rows, same `xmin` for user/account/profile, DB session zones UTC/+14/−8 keep the typed day, failure injection = 0 rows, concurrent same User ID = 1 user + 1 profile, no orphans); `age-gate-atomic.test.ts` (failure after profile on `auth_session` rolls profile back); e2e AC-1 | Pass |
| AC-2 17y364d blocked, verbatim message, 4 tables unchanged, no cookie | `actions/auth.ts:76-85`, `en.json underAge`, `auth-error-summary.tsx` | `actions/auth.test.ts` (block, service not called, no redirect); `age-gate.test.ts` (counts incl. sessions/verifications unchanged); e2e (exact text, single alert, URL stays `/register`) | Pass |
| AC-3 (a)–(e) + IST | `lib/age.ts isAdult` (28 Feb substitution on leap-day today; 29 Feb birth counted on 1 Mar by string order), `todayInZone(DEFAULT_TIME_ZONE)` = Asia/Kolkata | `age.test.ts` golden D-01..D-18 incl. c, d, e, century leap, monotonicity sweep; T-01..T-05 18:29/18:30 UTC; action test fakes 18:29/18:31 UTC; e2e uses IST "today" | Pass. I checked the boundaries by hand: (c) 2008-02-29 vs threshold 2008-02-28 gives blocked; (d) vs 2008-03-01 gives allowed; (e) threshold 2010-02-28 |
| AC-4 future / <1900 / empty / malformed gives the field message, nothing stored | `contracts/auth.ts` (clock-free part), `actions/auth.ts:87-95` (future date added on server) | contract + action tests (28 bad shapes, non-strings, Date, array, combined with other field errors); e2e AC-4 | Pass |
| AC-5 crafted request / no second door | action gate before schema; `registerUser` re-check; `runAsAdultRegistration` re-check; `user.create.before` refusal | `age-gate.test.ts` direct `signUpEmail` = 0 rows; atomic test: context refuses a minor DOB; e2e `/api/auth` 404 | Pass |
| AC-6 age check before any write or lookup; block wins | `actions/auth.ts:83-85` (before `safeParse` and service) | action tests (block over all field errors; taken ID/email → block, service not called); `age-gate.test.ts` ACCESS EXCLUSIVE lock test with an adult sensitivity control | Pass |
| AC-7 DOB never logged / reported / echoed | no logging on the path; hook error has no cause or message | `age-gate-redaction.test.ts` (source scan, `logError` args, log field list); action test (no echo for 4 inputs); integration console capture with canaries incl. failure injection; Sentry half `it.todo` per PO 14730 | Pass (Sentry part pending by agreement) |
| AC-8 alert role, focus, not colour-only, values kept | `auth-outcome.ts focusTargetFor`, `auth-error-summary.tsx` (`id`, icon + text), `auth-text-field.tsx blockedBy`, `use-register-form.ts` (no reset, `key={blocks}` re-hides password) | `auth-outcome.test.ts`, `register-form.test.tsx`; e2e focus, second block refocuses, values kept, Tab to date ≤ 3 | Pass. See QLT-02 for a fragility |
| AC-9 cascade, nullable rest | migration `20261213051221_profile`, `schema.prisma` | catalogue test (nullable/defaulted, FK `fk_profile_app_user` `confdeltype = c`), cascade delete in both integration files | Pass |

### Brief-specific checks
| Item | Finding |
|------|---------|
| Merge resolution (shared `auth-*` pieces) | Sound. `formLevelText` maps each summary to a text with an `internal` fallback, which matches the old behaviour for `conflict`, `credentials` and `internal`. Log-in never produces `underage`. `describedByOf` gained an optional part, so the log-in call sites are unchanged. NUT-18 scaffolds go through a typed wrapper that adds a synthetic adult date, and no NUT-18 assertion changed. |
| DEF-021 fix (C50) | Root cause addressed. See QLT-08. |
| T5 seed idempotency | `createMany({ skipDuplicates })` (ON CONFLICT DO NOTHING) for each user the seed owns, including `unchanged`/`updated` accounts that predate the table. No overwrite and no clock. The retry path (`mayRetry`) still returns the `userId`. Verified by 7 passing tests. The Dev Context says "upsert"; insert-or-ignore is the safer reading because it never overwrites a real edit. |
| NUT-18 AC8-01 | Not weakened. See QLT-07. |
| Correctness notes, no finding | `submittedDateOfBirth` reads only own properties and treats a non-object as invalid. `checkDateOfBirth` fails closed on non-strings and on objects with `toString`. `withTransactionScope` forwards the array form of `$transaction` unchanged and only wraps the callback form. Using ALS per async context is safe under concurrent requests, and the concurrent-registration test passes. |

## Issues for other roles
- **qa-engineer:** QLT-03 (the e2e "typed year" case). Please also confirm the full suite and coverage on `fcf7545`, which I could not run here.
- **solution-architect:** QLT-02. Decide whether `ResultError` may carry a machine-readable `reason` (architecture §6).
- **reviewer-performance:** the `/register` first-load JS of 197.9 KiB, above the 190 KB architect line, is in your lane.
