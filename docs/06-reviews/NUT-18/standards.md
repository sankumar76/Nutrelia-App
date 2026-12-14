# Review Report — NUT-18 (STORY-02.02) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `ac9c5b4...feat/NUT-18-login-logout` (stacked on NUT-17, PR #63; 50 files) |
| Commit reviewed | `5dccd71` |
| Date | 2026-12-13 |
| **Verdict** | **REQUEST CHANGES** (1 Major) |

## Summary
The change follows the architecture well: thin Server Actions with an exhaustive `never` switch, the service/`server/auth` layering, no Better Auth route handler, `server-only` on server modules, a closed-set logger that cannot carry the identifier or password, all copy in `en.json`, the seed guard reusing `decideBuild` instead of copying it, and README / `.env.example` updated. The one finding to fix before merge is `LoginForm` (STD-01): the same shape that was a Major in NUT-17 (STD-01), now 145 lines with an `onValid` of complexity about 15, written again instead of reusing the register form's hook, outcome and summary modules. The rest are Minor or Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 5 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `npx tsc --noEmit` | exit 0, no errors |
| Lint + format | `npm run lint` (`eslint . && prettier --check .`) | exit 0: ESLint clean, "All matched files use Prettier code style!" |
| Size and complexity (not enforced by ESLint) | TypeScript-AST script over the changed non-test `src`, `prisma`, `scripts` files; §1 thresholds (40 lines, complexity 10; `if`, `?:`, loops, `case`, `catch`, `&&`, `\|\|`, `??`, `??=` counted) | 7 functions over a threshold: STD-01, STD-03 |
| File size | `wc -l` over changed `.ts/.tsx/.md` | 2 files over 400 lines (STD-04) |
| Dead code, debug, TODO, `any`, `eslint-disable`, `@ts-ignore`, hex colours | grep over the diff | none; `console.log` only in the seed CLI (acceptable, as in NUT-17), `as const` only |
| Secrets / dependencies | read diff; `PREVIEW_DEMO_PASSWORD` appears by name only; `package.json` / lockfile not in the diff | no secret, no new dependency. **`.env.example` diff not read** (the git read was blocked by a deny rule; not worked around, STD-10). Gitleaks / Semgrep not run here (CI) |

Not run, by instruction: `npm run build`, `npm run test:e2e`, the unit suite.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | **Major** | `src/components/auth/login-form.tsx:44-188` (`LoginForm`, 145 lines), `:83-117` (`onValid`, complexity about 15) | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10, "justify exceptions inline"), §3 (no logic in UI components); NUT-17 STD-01 (same class, Major, fixed in its round 2) | One component holds the resolver, the schema preload, the focus rule, the `Result`-to-form mapping (ternary on `settled`, `\|\|` chains, a loop with `??=`, `??` chain), the summary state and the alert markup. No inline justification. The register form already has these as `use-register-form.ts`, `register-outcome.ts` (`outcomeOf`, `focusTargetFor`, `isSummaryVisible`) and `register-error-summary.tsx`; `listMessages` (`:26-35`) is a second copy of `summaryItems`, and the `useEffect` at `:79-81` is a second copy of `useFocusAfterRefusal`. | The hardest code to read and test in the story, and the exact shape this team already paid to remove. Branches (`thrown`, `INTERNAL`, `VALIDATION`, credentials) are only reachable through the component, not unit-testable. Two forms will drift. | Add `use-login-form.ts` and a pure `login-outcome.ts` (or make `register-outcome.ts` generic over the field list), reuse `RegisterErrorSummary` for the alert and `settle` / `isNavigationError` as they are. Target: `LoginForm` ≤ 40 lines of markup, `onValid` ≤ 8 lines. Sketch below. |
| STD-02 | Minor | `src/components/auth/login-form.tsx:15-16,180` | §2 (names reveal intent, consistent) | `LoginForm` imports `isNavigationError`, `settle` from `./register-outcome` and renders `RegisterSubmitButton`. Names say "register" but the code is shared. The Dev Record lists the rename as a follow-up for after #63 merges. | Misleading names in two forms; the longer it waits the more call sites. | Do the rename in the same pass as STD-01 once #63 is merged: `AuthSubmitButton`, `auth-outcome.ts`, `auth-submit-button.tsx` (one `refactor` commit, as the Dev Record proposes). |
| STD-03 | Minor | `src/server/services/login-service.ts:47-81` (`loginUser`, complexity 12); `prisma/seed/demo-accounts.ts:67-128` (`seedAccount`, 62 lines); `prisma/seed/index.ts:25-66` (`main`, 42 lines, complexity 11); `src/components/auth/password-field.tsx:56-104` (render callback, 49 lines, complexity 11) | §1 (size and complexity, "justify exceptions inline") | Four more functions over a threshold, none with an inline justification. `loginUser` is one guard chain and reads well; `seedAccount` mixes create, skip and password-refresh. | Low: each is readable. The standard asks for the exception to be stated or the function split. | `seedAccount`: extract `createDemoAccount` and `refreshDemoPassword`. `main`: extract `resolveSeedPlan(env)` (guard + demo password) returning a result. `loginUser`: move the length guard into `isOverLimit(input)`. `PasswordField`: move the `describedBy` build into a small helper shared with `AuthTextField` (same 6 lines in both, `password-field.tsx:57-63`, `auth-text-field.tsx:46-52`). Or add a one-line justification comment. |
| STD-04 | Minor | `e2e/nut-18-login-logout.spec.ts` (637 lines); `tests/integration/auth-login.test.ts` (448 lines) | §1 (files ≤ 400 lines) | Both new test files are over the limit; the e2e spec by 59 %. NUT-17 STD-04 (413 lines) and the NUT-15 specs (`a098592`) were split for the same reason. | Convention only; harder to find a test and to run one AC. | Split by AC group, for example `nut-18-login.spec.ts` (AC-1, 3, 4, 5), `nut-18-logout-more.spec.ts` (AC-6, 7), `nut-18-a11y.spec.ts` (AC-9); and `auth-login.test.ts` into login and logout files. |
| STD-05 | Minor | `tests/integration/seed-demo.test.ts:162,165,177,179,262,276` (`SELECT *`, `u.*`); `tests/integration/auth-login.test.ts:55,120,127,157,162,173,322,347,355,373,444` (raw reads of `app_user`, `auth_session`) | §10 SQL ("Prisma queries by default"; raw SQL only for trigram search, `SELECT 1`, test-harness catalogue and DDL; "No `SELECT *`") | The tests read application tables through `$queryRaw`, and `seed-demo.test.ts` uses `SELECT *`. All are parameterised (`Prisma.sql`), so it is safe. Only the `pg_indexes` / `pg_constraint` queries at `auth-login.test.ts:405,409` are in the allowed catalogue class. NUT-17 STD-09 raised this and `auth-register.test.ts` was moved to Prisma reads with a listed `USER_COLUMNS`. | Repeats a finding already fixed once; the allow-list in §10 (D-018) is the rule. | Read through `database.db.appUser` / `authSession` / `authAccount` with an explicit `select`, reusing the `USER_COLUMNS` helper from `auth-register.test.ts` (move it to `tests/integration/setup.ts`). Keep raw SQL only for the catalogue checks. |
| STD-06 | Minor | `src/lib/safe-next.ts:12` (`DIARY_PATH = "/diary"`), `:58` (`"/login"`), `:44` (`AUTH_PAGE` regex); `src/actions/auth.ts:123` (`redirect("/login")`); `src/app/(auth)/login/page.tsx:64` (`"/register"`) | §1 (no magic strings) | `safe-next.ts` now imports `DIARY_ROOT` from `@/lib/dates` (`dates.ts:8`, also `"/diary"`) but keeps its own `DIARY_PATH` copy. `/login` is a literal in three files and `/register` in two. | A route rename needs a grep; two constants for the same path can drift. | Use `DIARY_ROOT` in `safe-next.ts`; add `export const LOGIN_PATH = "/login"` (and `REGISTER_PATH`) next to `PATHNAME_HEADER` in `safe-next.ts` or in `src/config/`, and use them in the action, the page, `loginPath` and the `AUTH_PAGE` regex source. |
| STD-07 | Info | `tests/integration/auth-login.test.ts:10-12`; `e2e/nut-18-login-logout.spec.ts:634` | §8 (comments explain why) | (a) Line 11 of the header comment is 143 characters, unwrapped. (b) `await page.waitForTimeout(500)` is a deliberate quiet window (CSP / hydration errors surface late) but has no comment saying so; precedent exists in `nut-13-qa-page.spec.ts:247`. | None functional. | Wrap the comment; add `// quiet window: CSP and hydration errors arrive after load, there is no event to wait for`. |
| STD-08 | Info | `git log ac9c5b4..5dccd71` | §9 (Conventional Commits with story ID) | `191a377` is `WIP: e2e for the DEF-019 ...` (no type, no scope; the Dev Record discloses it), and four subjects use `merge:` (`5d0e1c7`, `77b8ff9`, `706a84c`, `f8f0439`). All carry `[NUT-18]`; branch name is correct. | None: the PR is squash-merged, so only the PR title lands. | Keep the squash title `NUT-18: Log in and log out (AUTH-10, AUTH-11)`. No rewrite of pushed history. |
| STD-09 | Info | `docs/04-architecture/architecture.md` §10 source tree; `README.md` Layout | §8, §3 (source tree is the reference) | The new files are not in the §10 tree: `login-service.ts`, `login-identifier.ts`, `login-fields.ts`, `login-labels.ts`, `logout-button.tsx`, `auth-text-field.tsx`, `argon2-core.ts`, `prisma/seed/guard.ts`, `demo-accounts.ts`, `(app)/more/page.tsx`. Same drift as NUT-17 STD-07 (routed to the architect). | Reference tree drifts from the code. | Architect: add the rows with the NUT-17 batch (not a developer fix in this PR). |
| STD-10 | Info | `.env.example` | §5 (secrets never committed), §8 (config documented) | The diff of this file could not be read here (deny rule on the path; not worked around). The Dev Record says it adds the variable name `PREVIEW_DEMO_PASSWORD` only, and the README section matches. | Unverified by this review. | `reviewer-security` or CI Gitleaks to confirm no value is written; orchestrator to note it at the gate. |
| STD-11 | Info (praise) | `src/actions/auth.ts:77-124`, `src/server/services/login-service.ts`, `prisma/seed/guard.ts`, `src/server/auth/argon2-core.ts` + `argon2.ts`, `src/lib/safe-next.ts`, `src/components/auth/auth-text-field.tsx` / `password-field.tsx` | §3, §4, §5, §10 | Good practice worth keeping: the thin actions with the `never`-checked `switch`; one answer for every credential failure and a closed `LoginFailure` type; `logError` called with a code only; the seed guard calling `decideBuild` and `APP_ENVS` (no copy) before any connection; the hasher split so the seed and the app share one implementation, with `server-only` kept on the app path; `safeNextPath` as a total function with the origin probe and named constants; the login field set kept Zod-free for the browser bundle; `AuthTextField` / `PasswordField` generalised without duplicating markup; the shared-test edits in the NUT-17 scan are narrowed (name rule relaxed for three files, value rule kept), not weakened. | None. | Keep. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`login-form.tsx:83-117`, abridged)
```tsx
async function onValid(values: LoginFormValues): Promise<void> {
  setSummary(null);
  const settled = await settle(loginAction(next === undefined ? values : { ...values, next }));
  if ("thrown" in settled ? isNavigationError(settled.thrown) : settled.result.ok) { setLeaving(true); return; }
  if ("thrown" in settled || settled.result.ok || settled.result.error.code === "INTERNAL") { setSummary("internal"); return; }
  const { code, fieldErrors } = settled.result.error;
  if (code === "VALIDATION" && fieldErrors !== undefined) {
    let first: LoginField | undefined;
    for (const [name, messages] of Object.entries(fieldErrors)) { /* setError, first ??= name */ }
    setSummary("fields");
    setFocus(LOGIN_FIELDS.find((field) => fieldErrors[field] !== undefined) ?? first ?? "identifier");
    return;
  }
  setValue("password", "");
  setSummary("credentials");
  setFocus("password");
}
```
**Suggested**: the same split NUT-17 used, with the decision in a pure module and the hook only touching react-hook-form:
```ts
// login-outcome.ts (pure; unit-tested without React)
export type LoginOutcome =
  | { kind: "navigating" }
  | { kind: "internal" }
  | { kind: "credentials" }
  | { kind: "fields"; messages: ReadonlyArray<{ field: LoginField; message: string }>; focus: LoginField };
export function loginOutcomeOf(settled: Settled): LoginOutcome { /* the branches above */ }

// use-login-form.ts
const onValid = async (values: LoginFormValues): Promise<void> => {
  setSummary(null);
  showLoginOutcome(loginOutcomeOf(await settle(loginAction(withNext(values, next)))), form, setSummary, leave);
};
```
`login-form.tsx` then keeps only the markup: `RegisterErrorSummary` (renamed per STD-02), `AuthTextField`, `PasswordField`, the submit button. The existing `login-form.test.tsx` keeps working; add branch tests for `loginOutcomeOf`.

### STD-03 (PasswordField / AuthTextField)
The `describedBy` build is the same six lines in both fields:
```ts
// auth-field-ids.ts
export function describedByIds(...ids: ReadonlyArray<string | undefined>): string | undefined {
  const joined = ids.filter((id): id is string => id !== undefined).join(" ");
  return joined === "" ? undefined : joined;
}
```
</details>

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- **Architect:** STD-09 (source tree rows).
- **QA:** the Dev Record asks QA to review the NUT-12 / NUT-15 / NUT-17 test edits for strictness (QA AC7-09). From the standards side, the NUT-17 source-scan edit narrows a name rule to a value rule for three named files and keeps the value rule; no objection.
- **Security:** login throttling is a known, accepted gap (AS-SM-04, AUTH-06 in Sprint 2), not a standards finding.

## Hand-off
- Status: COMPLETE
- Verdict: **REQUEST CHANGES** (Blocker 0, Critical 0, Major 1, Minor 5, Info 5)
- Artefacts written: `docs/06-reviews/NUT-18/standards.md` (not committed)

---

# Round 2 (re-review of the fix commits)

| Field | Value |
|-------|-------|
| Review round | 2 |
| Commits reviewed | `6e38510`, `70381e6`, `e6ab98e`, `3e5b53e`, plus `2e64285` and `81862f5` (head `3e5b53e`, PR #76); merged master and QA content ignored |
| Date | 2026-12-13 |
| **Verdict** | **APPROVE WITH COMMENTS** (no open Blocker, Critical or Major) |

## Summary
`LoginForm` is now 50 lines of markup, with the behaviour in `use-login-form.ts` and `use-auth-form.ts` (focus rule, `showOutcome`, `summaryItemsFor`) shared with the register form; the outcome mapping is one pure module (`auth-outcome.ts`). The `Register*` names are `Auth*`, the specs and integration tests are split under 400 lines and read through Prisma, and the route literals are constants. One new Minor: the log event names added in `70381e6` are inconsistent (STD-12).

| Severity (open after round 2) | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (STD-12 new) |
| Info | 5 (STD-08, STD-09, STD-10 carried; STD-13, STD-14 new) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Type-check | `npx tsc --noEmit` | exit 0 |
| Lint + format | `npm run lint` | exit 0: ESLint clean, Prettier clean |
| Size and complexity | the round 1 AST script over the non-test files changed since `ac9c5b4` | over a threshold: `main` in `prisma/seed/index.ts` (42 lines, complexity 11, justified inline), `PasswordField` render callback (41 lines, complexity 9), and JSX-dominated components `LoginForm` 50, `RegisterForm` 60, `PasswordField` 63, `useLoginForm` 54, `useRegisterForm` 45 (complexity 2 to 3 each; the same shape accepted in NUT-17 round 2) |
| File size | `wc -l` over the changed `.ts/.tsx` | developer files all ≤ 400 (largest `e2e/nut-18-login.spec.ts` 296, `seed-demo.test.ts` 370). Two QA-owned files are over: STD-14 |
| Raw SQL / `SELECT *` in the NUT-18 tests | grep | none in `auth-login`, `seed-demo`, `auth-harness`; two catalogue queries (`pg_indexes`, `pg_constraint`) in `auth-session.test.ts:219,223`, the allowed class |

Not run, by instruction: build, e2e, the unit suite.

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-01 | Major | **Fixed** | `login-form.tsx` is markup only (`useLoginForm` + shared `use-auth-form.ts`, `auth-outcome.ts`, `auth-error-summary.tsx`). `onValid` in `use-login-form.ts:60-77` is 18 lines, complexity about 3; the branching moved into `outcomeOf` / `showOutcome`, with branch tests in `auth-outcome.test.ts`. `summaryItems` and the focus effect are no longer duplicated. |
| STD-02 | Minor | **Fixed** | `auth-outcome.ts`, `auth-submit-button.tsx`, `auth-error-summary.tsx`, `AuthSubmitButton`, `AuthErrorSummary` (renamed in `2e64285`, used from `6e38510`). The only `Register*` names left are `RegisterOutcome` / `RegisterFailure` in `auth-service.ts`, which are register-only types. |
| STD-03 | Minor | **Fixed** (one rebuttal accepted) | `loginUser` (now about 30 lines, complexity under 10, `isOverLimit` and `refused` extracted), `seedAccount` (`createDemoAccount`, `refreshDemoPassword`) and the `describedBy` copy (`described-by.ts`) are split. `main` in `seed/index.ts` stays 42 lines with a comment stating why (`3e5b53e`: the order of the stop conditions is the AC-10 contract and two source scans pin it in the function text). **Rebuttal accepted**: the standard allows a justified exception and the justification is specific. The `PasswordField` render callback is 41 lines, one over, JSX only; accepted. |
| STD-04 | Minor | **Fixed** | `e2e/nut-18-login.spec.ts` 296, `nut-18-login-a11y.spec.ts` 161, `nut-18-logout-more.spec.ts` 215; `auth-login.test.ts` 295, `auth-session.test.ts` 265, shared `auth-harness.ts`. |
| STD-05 | Minor | **Fixed** | Reads go through `database.db.*` with a listed column set; no `SELECT *`; only catalogue queries stay raw. |
| STD-06 | Minor | **Fixed** | `safe-next.ts` uses `DIARY_ROOT`; `LOGIN_PATH` and `REGISTER_PATH` are exported and used by the action, both pages, `loginPath` and `isAuthPage`. Residual, not a finding: `registerAction` still has `redirect("/diary")` (`src/actions/auth.ts:74`, NUT-17 code); use `DIARY_ROOT` if the file is touched again. |
| STD-07 | Info | **Fixed** | The quiet-window comment is in `nut-18-login-a11y.spec.ts:157`. |
| STD-08 | Info | Not changed (no action needed) | The new fix commits are Conventional Commits with `[NUT-18]`, except `2e64285` (`fix(auth): next is normalised ...`) which carries no story key in the subject. Squash merge makes this moot. |
| STD-09 | Info | Not fixed (architect-owned) | Source-tree rows are still missing; now also `auth-outcome.ts`, `use-auth-form.ts`, `use-login-form.ts`, `described-by.ts`, `session-repository.ts`, `auth-harness.ts`. |
| STD-10 | Info | Not verifiable here | `.env.example` still unreadable for this role (deny rule); `70381e6` does not touch it. Security / CI Gitleaks to confirm. |
| STD-11 | Info (praise) | n/a | Still true; the refactor keeps the thin-action and closed-set-logger shape. |

## New Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-12 | Minor | `src/server/services/login-service.ts:22-24,46,89,97,111,114,130` | §1 (no magic strings, one name for one thing), §4 (levels and consistent events) | The event names added for SEC-03 are not consistent. `auth.login.failed` (warn, credential refusal) is a constant, while its neighbours are literals: `"auth.login.succeeded"`, `"auth.logout"`, `"auth.logout.repaired"`. The fault events keep the older register style without the prefix: `"login.failed"` (error, `:97`) and `"logout.failed"` (error, `:114`). So `auth.login.failed` and `login.failed` differ only by the prefix and by level, which an operator filtering the log will mix up. The constants block also interleaves `INVALID`, `LOGIN_REFUSED_EVENT`, `INTERNAL`. | Alerting and log queries on a security event depend on exact names; two near-identical names for different things invite a wrong filter. | One `AUTH_EVENTS` const object in `log-event.ts` or the service (`loginSucceeded`, `loginRefused`, `loginFault`, `logout`, `logoutRepaired`, `logoutFault`), all prefixed `auth.`, `loginFault` named `auth.login.error` so it differs by more than the prefix. Register's `register.failed` stays as is or follows in its own story. |
| STD-13 | Info | `src/server/repositories/session-repository.ts:9-11` | §10 SQL (queries that touch user data filter by `user_id` from the session) | `deleteSessionById` deletes by session id only. The id comes from the caller's own session (`current.session.id`) and `auth-session.test.ts:103` proves one user's cookie cannot end another's sessions, so there is no leak today. A repository function that can be called with any id is one step from a cross-user delete. | Defence in depth only. | Take `{ id, userId }` and use `where: { id, userId }`; add a repository-level test with a second user's row. |
| STD-14 | Info | `e2e/nut-18-qa-journey.spec.ts` (421 lines), `tests/acceptance/nut-18/ac1-ac6-login-logout.test.ts` (595 lines) | §1 (files ≤ 400) | Two QA-authored files are over the limit (same as NUT-17 STD-15, QA-owned). | Convention only. | QA to split by AC group in the next QA pass; not a developer fix. |

## Hand-off (round 2)
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (Blocker 0, Critical 0, Major 0, Minor 1, Info 5 open)
- Artefacts updated: `docs/06-reviews/NUT-18/standards.md` (Round 2 section appended; not committed)
