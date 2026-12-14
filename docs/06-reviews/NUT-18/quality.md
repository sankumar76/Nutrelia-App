# Review Report — NUT-18 (STORY-02.02) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `ac9c5b4...feat/NUT-18-login-logout` (stacked on NUT-17, PR #63) |
| Commit reviewed | `5dccd71` |
| Date | 2026-12-13 |
| **Verdict** | Round 1 (`5dccd71`): REQUEST CHANGES (1 Major). **Round 2 (`3e5b53e`): APPROVE WITH COMMENTS**, see "Round 2" at the end |

## Summary
The login, logout and seed code is correct and well tested. The AC-3 counting spy covers every identifier
path. Redirects are total and property-tested. The seed guard runs before any connection and is tested as a
child process. I found no correctness defect in the production login path.
The Major is test strictness. Commit `5dccd71` narrowed a NUT-17 secrets scan, and in practice the narrowed rule
checks nothing in the three exempted files: they alias the variable name, so the value regex can never match.
The Minors are a seed race under concurrent builds, login-form outcome logic that is duplicated and not
unit-tested (the 500 state is tested nowhere), logout that cannot detect a failed session delete, and missing
login and logout audit events.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 5 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit and acceptance tests for the changed files | `npx vitest run src/actions/auth.test.ts src/lib/contracts/login.test.ts src/lib/login-identifier.test.ts src/lib/safe-next.test.ts "src/app/(auth)/login/page.test.tsx" "src/app/(app)/more/page.test.tsx" src/components/auth/login-form.test.tsx src/components/app-shell/app-sidebar.test.tsx src/config/nav.test.ts tests/acceptance/nut-17/source-scans.test.ts` | 10 files, 254 tests passed |
| Integration (real Postgres), in parallel | `npx vitest run tests/integration/auth-login.test.ts tests/integration/seed-demo.test.ts tests/integration/seed-guard.test.ts tests/acceptance/nut-12/ac5-seed.test.ts` | Run 1 (files in parallel, machine under load from other agents): 53 passed, 1 failed, 71 skipped. The three skipped files hit `createMigratedDatabase` `beforeAll` timeouts, and AC5-02 timed out at 60 s. These are environment timeouts, not assertions |
| Integration, serial re-run | same files with `--no-file-parallelism` | 4 files, 125 tests: **124 passed**, 1 failed. The only failure is AC5-02, again at 60 s: `TestTimeoutError`, not an assertion. `auth-login`, `seed-demo` and `seed-guard` all passed |
| AC5-02 alone, branch vs master | `npx vitest run tests/acceptance/nut-12/ac5-seed.test.ts -t "AC5-02" --testTimeout=300000` at `5dccd71` and at master `c979b6c` | Passes on both: 112.9 s on the branch, 104.0 s on master. It is slow on master too under this load, so this is not a NUT-18 regression (QLT-10) |
| Library source check | `node_modules/better-auth` 1.7.30: `dist/api/routes/sign-in.mjs`, `dist/plugins/username/index.mjs`, `dist/api/routes/sign-out.mjs` | Confirmed the AC-3 primitive table in the Dev Record. Found the logout behaviour in QLT-04 |
| Build, e2e | not run (brief: locked, not needed for this review) | The developer's evidence is in the Dev Record |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `tests/acceptance/nut-17/source-scans.test.ts:243-248`; `tests/integration/seed-demo.test.ts:12,54`; `tests/integration/seed-guard.test.ts:13`; `tests/integration/auth-login.test.ts:422` | NUT-17 AC9-09; lean §1 "tests are never weakened" | The exemption for the three seed tests keeps one rule: no `PREVIEW_DEMO_PASSWORD["'`]?\s*[:=]\s*["'`]`. `seed-demo` and `seed-guard` name the variable once (`const PASSWORD_VARIABLE = "PREVIEW_DEMO_PASSWORD"`) and then pass values as `{ [PASSWORD_VARIABLE]: … }`, which the regex can never match. The exempted files are therefore effectively unscanned. The comment's claim "a generated one only" is already untrue: `seed-demo.test.ts:54` passes the literal `" abc-12345 "` (harmless, but nothing caught it) | The guard that keeps the real preview demo password out of test code no longer covers the three files most likely to hold it. A pasted real value (`{ [PASSWORD_VARIABLE]: "<real>" }`) passes the scan | Remove the need for the exemption. In all three tests, import `DEMO_PASSWORD_VARIABLE` from `prisma/seed/demo-accounts.ts` (already imported by `seed-demo.test.ts`) instead of spelling the name. Then restore the original single rule `expect(text, file).not.toMatch(/PREVIEW_DEMO_PASSWORD/)` for every file. Add one rule that sees through the alias: in any test, `\[(DEMO_)?PASSWORD_VARIABLE\]\s*:\s*["'`][^"'`$]{8,}` must not match (a literal of 8+ characters, the minimum usable password). Build the whitespace case at line 54 from `generated()` |
| QLT-02 | Minor | `prisma/seed/demo-accounts.ts:72-104` (find, then `appUser.create` at :84); `prisma/seed/preview.ts:4-7`; `tests/acceptance/nut-12/ac5-seed.test.ts:50-59` | NUT-12 AC5-08 (concurrent seeds never crash); preview.ts rule "never a bare insert"; PO rule d (a clash never fails a preview build) | `seedAccount` reads by name and email, hashes (tens of ms), then runs a bare `create`. Two seeds started together against an empty demo slot both see `null`, and the second dies with P2002, so the build exits 1. AC5-08 runs the two concurrent seeds without `PREVIEW_DEMO_PASSWORD`, so the new path is never raced in tests | The first preview build after a database reset, or two overlapping builds on the shared preview database, can fail. A rerun fixes it | On `create`, catch `Prisma.PrismaClientKnownRequestError` with `code === "P2002"` and run `seedAccount` once more, so it takes the verify path and returns `unchanged` or `skipped`. Add an AC5-08 variant with a generated `PREVIEW_DEMO_PASSWORD` and `APP_ENV=ci`: two concurrent runs, both exit 0, two demo users |
| QLT-03 | Minor | `src/components/auth/login-form.tsx:79-117`; `src/components/auth/login-form.test.tsx:5-6` | Coding standards §6 (test pyramid), §1 DRY; UX 4.4 500 state; consistency with `register-outcome.ts` | `onValid` and the focus effect re-implement inline what NUT-17 extracted into the pure, unit-tested `outcomeOf` / `focusTargetFor` / `isSummaryVisible` after QLT-01, QLT-02 and QLT-11 in that review. The login form's post-submit branches (navigating, internal, field errors, credentials) have no unit test. The UX 4.4 500 state (summary text, focus on the enabled button, values kept) is covered nowhere: not in the unit tests, not in the e2e spec (no test matches "went wrong"), and QA AC3-07 needs a stopped database | The same class of focus and summary bugs that NUT-17 needed three rounds to fix can come back on `/login` without any test failing | In the planned `Register*` to `Auth*` rename, make `register-outcome.ts` generic over the field list (`outcomeOf(settled, fields)`), with `credentials` as the 4xx `UNAUTHENTICATED` outcome, and use it from both forms. If the rename is later, add `login-outcome.ts` now with unit cases for: thrown navigation leads to navigating; thrown other or `INTERNAL` leads to internal; `VALIDATION` with fields leads to the first field in tab order; `UNAUTHENTICATED` leads to credentials. Also add a focus-target case for internal (not submitting) leading to submit |
| QLT-04 | Minor | `src/server/services/login-service.ts:88-90`; `src/actions/auth.test.ts:251-255` | AC-6 (server session row deleted); coding standards §1 (never swallow silently) | Better Auth 1.7.30 `signOut` (`dist/api/routes/sign-out.mjs`) wraps `deleteSession` in try/catch, logs to its logger (disabled in `auth.ts`), still clears the cookie and resolves. So `logoutUser` resolves after a failed delete: the person is told they are logged out while the row stays valid for up to 24 h, and nothing is logged. The unit test "does not claim success when ending the session fails" mocks a rejection that the real library never produces, so it passes but does not cover this case | Rare (a database fault exactly at logout). The stale row is reachable only with a copied token, because the browser's cookie is cleared. It still contradicts AC-6 and leaves no trace | In `logoutUser`, read the session first (`api.getSession({ headers })`). After `signOut`, confirm the row is gone, for example with `getDb().authSession.count({ where: { id } }) === 0`, or delete it yourself with `deleteMany({ where: { id } })`, which throws on a fault. Otherwise call `logError("logout.failed", { reason: "session_not_deleted" })` and throw. Add an integration case that makes `deleteSession` fail and asserts the action does not redirect |
| QLT-05 | Minor | `src/server/services/login-service.ts:47-79`, `:88-90` | Architecture §8 "Audit logging: security events (login success/failure …) logged as structured events with user ID and request ID, no PII"; story Dev Context "Coding standards emphasis: §4 logging" | No event is written for a login success, a refused login or a logout; only `login.failed` for faults. The Dev Record's "Known gaps" does not mention it. QA AC6-08 records the absence "not failed" and points to STORY-01.08 | The audit trail for the first authentication surface is missing with no owned follow-up | Either emit `login.succeeded` / `login.refused` / `logout` now (no identifier; the user ID needs a `userId` field added to `LogFields`, or wait for the STORY-01.08 logger), or record it in the Dev Record as a known gap with a `follow-up` GitHub issue linked to STORY-01.08. Cross-reference: reviewer-security |
| QLT-06 | Minor | `prisma/seed/demo-accounts.ts:19-21` | Coding standards §1 (no duplicated constants, one source of the password rules) | `MIN_PASSWORD_LENGTH = 8` and `MAX_PASSWORD_LENGTH = 128` copy `PASSWORD_MIN_LENGTH` and `PASSWORD_MAX_LENGTH` from `src/lib/contracts/auth-fields.ts`, which is Zod-free and importable by relative `.ts` path, like `env-schema.ts`. The comment says "The password rules of sign-up", but only the lengths are checked | If the sign-up limits change, the seed can accept a value that sign-up and Better Auth's `maxPasswordLength` refuse | `import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "../../src/lib/contracts/auth-fields.ts"`, add it to `SEED_DEPENDENCIES` in `tests/acceptance/nut-12/helpers.ts`, and change the comment to "the length rules of sign-up" |
| QLT-07 | Info | `src/components/auth/login-labels.ts:16`; `src/app/(auth)/login/page.tsx:36` | Maintainability | `labels.validation` is built on the server and serialised to the browser, but `LoginForm` never reads it | Dead prop and a few bytes on a route 2.6 KB under budget | Drop it from `LoginFormLabels` and the page, or use it |
| QLT-08 | Info | `node_modules/better-auth/dist/plugins/username/index.mjs:187-191` vs `login-service.ts:37-45` | AC-3 "every path performs exactly one operation" | On the username path, a known user with no credential account (or a null password) gets **zero** Argon2 operations. The email path hashes in the same case. This cannot happen today: registration uses `transaction: true` and the seed creates or repairs the credential row. The service docstring says every path does one | A future story that adds users without a password (social sign-in, an admin import) would reopen a timing difference on the username path | Note it in the docstring, or add a check in `loginUser`. No change needed for S1 |
| QLT-09 | Info | `src/app/(app)/more/page.tsx`, `src/components/app-shell/user-card.tsx` | AC-7, UX 4.4 vs QA AC7-05 | From 768 px, `/more` shows two Log out buttons (the page's and the card's). This follows UX 4.4 ("renders the same list at every width"). The Dev Record correctly routes it for a UX ruling | none functionally | UX ruling, then align QA AC7-05 |
| QLT-10 | Info | `tests/acceptance/nut-12/ac5-seed.test.ts:127` (AC5-02) | Coding standards §6 (deterministic tests) | AC5-02 runs migrate plus four seed spawns. On this loaded machine it took more than its 60 s timeout on both the branch and master (see Checks Run). NUT-18's extra seed imports add little to that time | A flaky red run can hide real failures in the regression suite | Pre-existing, so not this story's to fix. QA can rerun it on a quiet machine, or a follow-up can raise its timeout |

Good practice: the AC-3 integration test counts `hash` and `verify` separately per path and covers the 254 and 128 edges plus the zero-work validation paths. `postLoginPath` is total, with a 20,000-case property check. `routeIdentifier` refuses non-ASCII look-alikes (Kelvin sign) before any case fold. The seed guard reuses `decideBuild` and `APP_ENVS`, not copies, and a child-process test proves no connection is opened. Logout is a POST-only Server Component form that adds no client JavaScript.

<details><summary>Detailed notes and code suggestions</summary>

### QLT-01
**Current** (`source-scans.test.ts:245-248`)
```ts
if (/tests\/integration\/(seed-demo|seed-guard|auth-login)\.test\.ts$/.test(file)) {
  expect(text, file).not.toMatch(/PREVIEW_DEMO_PASSWORD["'`]?\s*[:=]\s*["'`]/);
  continue;
}
```
**Suggested**
```ts
// tests: import { DEMO_PASSWORD_VARIABLE } from "../../prisma/seed/demo-accounts";
//        runSeed({ ..., [DEMO_PASSWORD_VARIABLE]: generated() })
// scan, for every test file (no per-file exemption):
expect(text, file).not.toMatch(/PREVIEW_DEMO_PASSWORD/);
expect(text, file).not.toMatch(/\[(DEMO_)?PASSWORD_VARIABLE\]\s*:\s*["'`][^"'`$]{8,}/);
```
The test that would catch a regression is the scan itself. Add a mutation self-test that runs it on an in-memory
string `{ [DEMO_PASSWORD_VARIABLE]: "RealPassw0rd" }` and expects a match.

### QLT-02
```ts
try {
  await db.appUser.create({ ... });
  return "created";
} catch (error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && !retried) {
    return seedAccount(db, account, password, true); // the other seed won; re-check
  }
  throw error;
}
```

### QLT-04
```ts
export async function logoutUser(): Promise<void> {
  const requestHeaders = await headers();
  const { api } = getAuth();
  const current = await api.getSession({ headers: requestHeaders });
  await api.signOut({ headers: requestHeaders });
  if (current !== null && (await getDb().authSession.count({ where: { id: current.session.id } })) > 0) {
    logError("logout.failed", { reason: "session_not_deleted" });
    throw new Error("logout.failed");
  }
}
```
</details>

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 identifier routing (`@` = email), any case, lands on `/diary` (`/diary/<today>`) or `next` | `login-identifier.ts:24-28`, `login-service.ts:47-79`, `actions/auth.ts` `loginAction`, `safe-next.ts` `postLoginPath` | `login-identifier.test.ts`; `auth-login.test.ts` AC-1 (ID and email in three cases, unverified email, exact password); `auth.test.ts` loginAction; e2e AC-1 | Met. Lands on `/diary/<today>`, which is what `/diary` itself redirects to (Info) |
| AC-2 one row, lower-case unique index, displayed as typed | NUT-17 `username` plugin (no change) | `auth-login.test.ts` AC-2 (case variants both orders, parallel race, index on the lower-case value) | Met |
| AC-3 one message and status; exactly one Argon2id op per credential path; none on validation | `login-service.ts:51-79`, `argon2.ts` re-export of `argon2-core.ts`, `loginRefusal` | `auth-login.test.ts:199-296` (counting spy per path, primitive recorded, validation paths zero, production params, INTERNAL not mistaken for wrong password, no identifier or password in logs) | Met (see QLT-08 for a path that cannot happen today) |
| AC-4 empty fields, messages, focus on first invalid | `contracts/login.ts`, `login-form.tsx` | `login.test.ts`, `auth.test.ts` (VALIDATION texts), e2e AC-4 incl. DEF-019 | Met |
| AC-5 no open redirect | `safe-next.ts` (`safeNextPath`, `signedInTarget`, `postLoginPath`), login page `optionalNext`, action re-check | `safe-next.test.ts` (23 unsafe forms + property test), `auth.test.ts` loginAction `next` table, e2e AC-5 | Met |
| AC-6 row deleted, cookie cleared, `/login`, Back guarded | `logoutAction`, `logout-button.tsx`, `logoutUser` | `auth-login.test.ts` AC-6 (row deleted, others kept, stale/no cookie, cross-user), e2e AC-6 | Met on the normal path. QLT-04: a failed delete is not detected |
| AC-7 More tab, `/more` lists Log out, card Log out from 768 px (hidden in the rail) | `nav.ts`, `more/page.tsx`, `user-card.tsx` | `nav.test.ts`, `more/page.test.tsx`, `app-sidebar.test.tsx`, e2e AC-7 | Met (QLT-09 for the UX ruling) |
| AC-8 + rules a to d: two demo accounts, idempotent, fail on preview if missing, never logged | `demo-accounts.ts`, `preview.ts`, `index.ts` | `seed-demo.test.ts` (rules a to d, twice, rotation, logs), `auth-login.test.ts` AC-8 | Met when seeds run one at a time. QLT-02 for concurrent runs |
| AC-9 labels, autocomplete, show/hide `aria-pressed`, `role="alert"`, spinner, paste | `login-form.tsx`, `auth-text-field.tsx`, `password-field.tsx`, `register-submit-button.tsx` | `login-form.test.tsx`, e2e AC-9 (axe, tab order, JS off, CSP) | Met |
| AC-10 seed refuses outside the allow-list before any connection | `guard.ts` `assertSeedAllowed`, first call in `index.ts` `main()` | `seed-guard.test.ts` (unit cases, source-order check, child process with a listening port that sees no connection) | Met |

## Hand-off
- Status: COMPLETE
- Verdict: REQUEST CHANGES — Blocker 0, Critical 0, Major 1, Minor 5, Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-18/quality.md` (worktree `wt-nut18-dev`, not committed)
- Jira / GitHub updates: Jira NUT-18 hand-off comment; nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (QLT-05 overlaps the AS-SM-04 and STORY-01.08 audit-trail scope; for reviewer-security)
- Recommended next agent: orchestrator — merge into `consolidated.md`. The developer fixes QLT-01 (and the cheap Minors) in the one fix pass, then reviewer-quality re-reviews QLT-01

---

## Round 2

| Field | Value |
|-------|-------|
| Review round | 2 |
| Commits reviewed | `2e64285`, `6e38510`, `70381e6`, `e6ab98e`, `cd4921f`, `3e5b53e` (fix commits only; merged master and QA content not reviewed) |
| Head | `3e5b53e` (PR #76) |
| Date | 2026-12-13 |
| **Verdict** | **APPROVE WITH COMMENTS** — Blocker 0, Critical 0, Major 0, Minor 1 (new), Info 3 (QLT-09, QLT-10 carried; QLT-12 new) |

### Checks run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Unit and acceptance tests | `npx vitest run src/components/auth src/lib/safe-next.test.ts src/lib/contracts src/lib/login-identifier.test.ts src/actions/auth.test.ts "src/app/(auth)" "src/app/(app)/more" src/components/app-shell tests/acceptance/nut-17/source-scans.test.ts tests/acceptance/nut-18` | 23 files, **603 passed** |
| Integration (real Postgres), serial | `npx vitest run --no-file-parallelism tests/integration/auth-login.test.ts tests/integration/auth-session.test.ts tests/integration/seed-demo.test.ts tests/integration/seed-guard.test.ts` | 4 files, **130 passed** |
| Attempt to defeat the QLT-01 scan | `node -e` with both scan regexes against 8 crafted snippets | Caught: `{ [PASSWORD_VARIABLE]: "…" }`, `{ [DEMO_PASSWORD_VARIABLE]: "…" }`, and the same with backticks. Not caught: a literal held in a const and then passed through the alias; a second alias name; `vi.stubEnv(DEMO_PASSWORD_VARIABLE, "…")`; a concatenated name; a template literal containing `${…}` (QLT-12) |
| Build, e2e | not run (brief) | — |

### Previous findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 | Major | **Fixed** | `e6ab98e`: the three tests take the name from `DEMO_PASSWORD_VARIABLE`. The original rule `not.toMatch(/PREVIEW_DEMO_PASSWORD/)` is back for every file with no exemption, which is as strict as before NUT-18. A new test rejects a literal of 8 or more characters passed through `[PASSWORD_VARIABLE]` or `[DEMO_PASSWORD_VARIABLE]`. The `" abc-12345 "` literal is now `` ` ${generated()} ` ``. The remaining bypasses need deliberate indirection, which no regex can see. The pre-NUT-18 rule had the same weakness (a concatenated name). The demo password must now also be at least 16 characters with a letter and a number (`70381e6`), so a usable password also needs that shape. Residual noted as QLT-12 (Info) |
| QLT-02 | Minor | **Fixed** | `demo-accounts.ts` `seedAccount` catches `P2002` on the create and re-runs the lookup once (`mayRetry`), taking the verify path. `seed-demo.test.ts:330` makes a rival insert win the race during the hash against the real unique index: both rows end up correct and the call resolves |
| QLT-03 | Minor | **Fixed** | `6e38510`: `auth-outcome.ts` is generic over the field list and adds a `credentials` outcome (`UNAUTHENTICATED`). `use-auth-form.ts` shares the focus rules, `showOutcome` and the summary items. `use-login-form.ts` keeps only what is specific to login (clear the password and focus it). `auth-outcome.test.ts` now has login cases, including the UX 4.4 server-error state (a network failure, `INTERNAL`, or `VALIDATION` without fields all lead to internal; the internal summary moves focus to submit). The register form's behaviour is unchanged (same `outcomeOf` with no credentials code) |
| QLT-04 | Minor | **Fixed** | `logoutUser` reads the session first, then calls `signOut`, then `deleteSessionById`. A row the library left behind is deleted and logged as `auth.logout.repaired`. If the delete fails, it logs `logout.failed` and throws, so there is no redirect. `auth-session.test.ts:122-165` simulates the library's behaviour (`signOut` resolves while the row stays), replacing the round-1 over-mock |
| QLT-05 | Minor | **Fixed** | `auth.login.succeeded` (info), `auth.login.failed` with reason `malformed` or `invalid_credentials` (warn), `auth.logout` (info): fixed words only, tested in `auth-login.test.ts:266-300` and `auth-session.test.ts:111`. The user ID and request ID are still deferred to the STORY-01.08 logger, as the `logInfo` doc comment says (accepted: `LogFields` deliberately has no user field until then) |
| QLT-06 | Minor | **Fixed** | The seed uses `PASSWORD_MAX_LENGTH` and the new `meetsPasswordRules` from `auth-fields.ts` (no imports, safe under plain Node), plus a demo-specific minimum of 16 characters. `auth-fields.ts` was added to `SEED_DEPENDENCIES` |
| QLT-07 | Info | **Fixed** | `validation` removed from `LoginFormLabels` and the page |
| QLT-08 | Info | **Fixed** (documented) | The gap is written into the `loginUser` doc comment, as suggested |
| QLT-09 | Info | Open (no action expected from the developer) | Two Log out buttons on `/more` from 768 px. The UX ruling is still pending. Unchanged in round 2 |
| QLT-10 | Info | Open (pre-existing) | The NUT-12 AC5-02 60 s timeout under load. Not in this story's scope |

### New findings (round 2)
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| QLT-11 | Minor | `src/server/services/login-service.ts:23,97,114,130` | Coding standards §4 (structured logs); maintainability | The new events use the `auth.` prefix (`auth.login.failed` for a refusal, `auth.logout`, `auth.logout.repaired`), but the faults on the same paths keep unprefixed names: `login.failed` for an internal error and `logout.failed` for a failed delete. A refusal and a fault differ only by the prefix, so a log search or alert on `login.failed` matches both, and the wrong-password warnings (one per failed attempt) bury the real faults | Confusing alerting and dashboards once STORY-01.08 adds Sentry and alert rules | Use one scheme, for example `auth.login.error` and `auth.logout.error` for faults (and `auth.register.error` when NUT-17's events are next touched), and keep `auth.login.failed` for refusals. Update the two assertions in `auth-login.test.ts` and `auth-session.test.ts`. Can be done in this PR or the logger story |
| QLT-12 | Info | `tests/acceptance/nut-17/source-scans.test.ts` (new alias rule) | — | The alias rule covers only `tests/`, not `e2e/`, and only the bracketed form. A literal reached through a const, another alias, `vi.stubEnv(DEMO_PASSWORD_VARIABLE, "…")` or a `${}` template passes. This is acceptable for a regex check. Gitleaks and the new 16-character rule are the other layers | Low | Optional: run the alias rule over `e2e/` as well and add `stubEnv\(\s*(?:DEMO_)?PASSWORD_VARIABLE\s*,\s*["'`]` |

### Hand-off (round 2)
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** — Blocker 0, Critical 0, Major 0, Minor 1 (QLT-11, new), Info 3 (QLT-09, QLT-10 carried; QLT-12 new). Round-1 findings: QLT-01 to QLT-08 fixed
- Artefacts written/updated: `docs/06-reviews/NUT-18/quality.md` (round 2 appended, not committed)
- Jira / GitHub updates: Jira NUT-18 round-2 hand-off comment; nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — the quality review no longer blocks the story gate. QLT-11 is optional before merge (cheap) or can go to STORY-01.08 as a `follow-up`
