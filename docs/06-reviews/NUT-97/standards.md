# Review Report — NUT-97 (STORY-02.05) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-97-login-lockout-signup-throttle` (PR #100, 13 commits, 86 files) |
| Commit reviewed | `bd16fd0` (read by SHA; no shared worktree was edited or probed) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 12 Minor, 4 Info) |

## Summary
The change follows the architecture and the coding standards well. Layering is respected, all limits sit in `src/config/rate-limits.ts`, user-facing strings are in `en.json`, no key, IP, e-mail or User ID is stored or logged (`key_type` is typed as the enum), CI uses masked throwaway secrets, there is no new dependency, and ESLint, Prettier and `tsc` are clean. The three deviations the developer flagged are acceptable: the throttle in `services/` is required by the ESLint layering zone (STD-01 asks only that the documents catch up), the `--no-verify` commit is disclosed and I confirmed the head is clean (STD-13), and the 5-attempt race tests are test-adequacy, which is reviewer-quality's lane. The findings are Minor: new functions that pass the §1 size and complexity limits only with a fix (STD-02, STD-03), duplicated or over-exported code (STD-05, STD-06), a few naming and comment issues, and test file size. One file, `.env.example`, could not be read here (STD-14).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 12 |
| Info | 4 |

## Checks Run
Read-only, on a scratch copy of `bd16fd0` made with `git archive` in the session scratchpad (the worktree's `node_modules` was linked, nothing was written to any worktree).

| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint <every changed .ts/.tsx/.mjs file>` (project config, includes the layering zones and `jsx-a11y`) | exit 0, 0 errors, 0 warnings |
| Format | `npx prettier --check <changed files>` (the `.prisma` file has no Prettier parser, so it was left out) | "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit` | exit 0, no output |
| Size and complexity (extra rules, not in the project config) | `eslint --rule max-lines-per-function:40 complexity:10 max-lines:400` on changed `src` files, then the same on `origin/master` for comparison | new or grown overages listed in STD-02, STD-03 |
| Debug and dead code | `git diff -U0` scan for `console.`, `debugger`, `TODO/FIXME`, `.only`, `eslint-disable`, `@ts-ignore`, `any`, non-null `!`, `as` casts, `Prisma.raw`, `*Unsafe` | none found; the bare `$executeRaw` tagged templates in `tests/integration/rate-limit.test.ts` are parameterised and match `qa-nut-19-catalogue.test.ts`; the §10 raw-SQL guard in `tests/config/nut-12-config.test.ts` still passes by construction |
| Secrets and dependencies | read `package.json` diff (none), CI workflow diffs, constants in tests and `playwright.config.ts` | no new dependency; secrets are labelled test constants or per-job masked throwaway values |
| Not run | full test suite, build, e2e (G5 is the orchestrator's) | n/a |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `src/config/rate-limits.ts:5`; `prisma/schema.prisma` (comment above `model AuthAttempt`); architecture §4 C15 and §10 tree (`rate-limit/` "record, count and purge on write") | Coding Standards §3 (follow the layering and source tree of the architecture), §8 (comments and docs match the code) | The throttle lives in `src/server/services/throttle.ts`, which is right: `eslint.config.mjs:38-43` lets only `src/server/services` import repositories, and `rate-limit/` is a listed target of that zone. But the architecture text still places "record, count and purge" in `rate-limit/`, and two comments in the PR repeat it: `rate-limits.ts:5` ("`src/server/rate-limit` reads this file") and the schema comment ("deleted on write by `src/server/rate-limit`"). | A reader following the architecture looks in the wrong folder; the deviation is recorded only in the PR body. | (1) Fix the two comments to name `services/throttle.ts` and `repositories/auth-attempt-repository.ts`. (2) Issue for solution-architect: amend §4 C15 and the §10 tree (`services/` gains `throttle.ts`; `rate-limit/` keeps `keys`, `client-ip`, `request-ip`) in the next architecture version. The placement itself is accepted. |
| STD-02 | Minor | `src/server/services/login-service.ts:90-149` (`loginUser`); `src/server/rate-limit/client-ip.ts:40-44` (`mappedIpv4`); `src/server/config/env-schema.ts:140` (`parseEnv`) | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10, "justify exceptions inline") | Three functions cross the §1 limits in this PR and none has an inline justification. `loginUser`: 50 code lines, complexity 14 (on `origin/master` it was within both). `mappedIpv4`: complexity 15, mostly from the `= 1` / `= 0` default values and the six-way `||` chain. `parseEnv`: complexity 12 (was within 10). Not flagged by the project ESLint config. | `loginUser` is the most security-relevant function of the story and now mixes five steps (length guard, routing, throttle with its two failure paths, the refused log, credential check). Harder to review and to extend for NUT-118 (IP short-circuit). | `loginUser`: move the throttle block into `runLoginThrottle(routed, client)` returning `"allowed" \| "limited" \| "unavailable"` plus the settle callback, and keep the credential check in `verifyCredentials(...)`; target ≤ 40 lines each. `mappedIpv4`: test the prefix with `groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff`, then read `groups[6]` and `groups[7]` (`?? 0`), which removes the six-way `\|\|` chain and the default values. `parseEnv`: move the `clash` computation into `isKeySeparationClash(base)`. |
| STD-03 | Minor | `src/components/auth/use-login-form.ts:89` (`useLoginForm`, 52 → 62 lines); `src/components/auth/login-form.tsx:16` (46 → 49); `src/components/auth/password-field.tsx:42` (62 → 65) and the `render` callback `:62` (41 → 43 lines, complexity 11); `src/app/(auth)/register/page.tsx:22` (`loadLabels`, 42 → 43) | Coding Standards §1 (size limits; §3 no logic in UI components) | These were already over 40 lines on `origin/master` and this PR makes each longer, still with no inline justification. Not new violations, but the log-in hook gained about 10 lines of lock and focus logic. | Cumulative drift; the hook is the next place NUT-118 will add to. | Extract `onValid` (about 20 lines) from `useLoginForm` into a small `useLoginSubmit(form, next, setSummary)` hook, or add a one-line `// §1: kept together because ...` where the team prefers one unit. `loadLabels` and `PasswordField` can wait for the next story that touches them. |
| STD-04 | Minor | `src/server/services/throttle.ts:66-76` (`failClosed`); `src/server/services/login-service.ts:115-120`; `src/server/services/auth-service.ts:118-123` | Coding Standards §1 and §4 ("never swallow exceptions silently", "actionable context") | `catch {` binds no error, so the log line cannot say what failed. A database outage and a bug in our own code (for example the `RangeError` from `hashKey` that reviewer-quality reproduced as QLT-01) produce the same `auth.throttle.failed` line with only `key_type`. The behaviour (fail closed, generic `INTERNAL`) is right and the "no new log field" ruling of architecture v1.0.15 is respected. | During a real incident the line cannot tell an operator whether to look at Neon or at the code. | Use the existing `reason` field (a closed word list, not a new field), set from the error class: `const reason = error instanceof RangeError ? "key_invalid" : "store_unavailable"; logError("auth.throttle.failed", { reason, ...(keyType === undefined ? {} : { key_type: keyType }) });`. Never put `error.message` in the line (it can carry SQL or host text). See Detailed notes. |
| STD-05 | Minor | `src/server/services/login-service.ts:56-63` and `src/server/services/auth-service.ts:84-89` | Coding Standards §1 (DRY; two copies are tolerated, but the type is identical and exported twice) | `ClientAddress` and `NO_ADDRESS` are defined, with the same shape and nearly the same comment, in both services. The `try { throttle… } catch (error) { if (!(error instanceof ThrottleUnavailableError)) logError(…) ; return INTERNAL }` block is also repeated. | Two exports with one name from sibling modules invite a wrong import; the third action (NUT-118, `VERIFY_RESEND`) would make three copies. | Export `ClientAddress` once from `throttle.ts` (or `rate-limit/client-ip.ts`) and import it in both services. The repeated catch can wait for the third caller. |
| STD-06 | Minor | `src/server/services/throttle.ts:79`, `:82`, `:92`, `:102`, `:126`, `:155`, `:164` | Coding Standards §1 (small units; no speculative API) | `ThrottledAction`, `ThrottleContext`, `Step`, `beginThrottle`, `recordStep`, `Settlement` and `settleAttempts` are exported but imported by no other file, test or e2e spec (only `throttleLogin`, `throttleSignup`, `ThrottleDecision` and `ThrottleUnavailableError` are used elsewhere). The header says they are for NUT-118 and the verify-resend story. | A wider public surface than the two callers need; later changes must keep it stable. | Drop `export` from the seven names now and export again in the story that needs them. |
| STD-07 | Minor | `src/server/services/throttle.ts:126` (`recordStep`), `:92` (`Step`), `:142`; `src/config/rate-limits.ts:21` (`counts`); `src/server/repositories/auth-attempt-repository.ts:22`; `src/server/rate-limit/client-ip.ts:41` | Coding Standards §2 (names reveal intent; booleans as predicates), §8 (comments explain why) | (a) `recordStep` inserts and counts and decides a trip, but its name says only "record". (b) `Step` is too general for a type that holds inserted ids and the tripped key. (c) `KeyLimit.counts: CountedRows` reads as a verb; the value is a rule ("failures", "all", "successes"). (d) `recordStep(context, keys, reservation = false)` and `insertAttempt(key, success = false)` take a positional boolean; a call site reads `recordStep(context, [globalSignupKey()], true)`. (e) `mappedIpv4` relies on default values of `1` so that a short array fails the zero test, with no comment saying so. | Small, but the throttle is meant to be reused by two more actions. | Rename `recordStep` to `recordAndCount`, `Step` to `RecordedKeys`, `counts` to `countedRows`; take `{ reservation: true }` or a named `insertAs: "reservation"` option; in `mappedIpv4` use the rewrite of STD-02 or add "defaults of 1 make a short array fail the zero test". |
| STD-08 | Minor | `src/components/auth/use-login-form.ts:53` | Coding Standards §1 (no magic strings), §3 | `focusAtSubmit` finds the password input by `active.getAttribute("autocomplete") === "current-password"`, a string that is set in a different file (`login-form.tsx`, `autoComplete="current-password"`). If the attribute changes, the lock's focus rule breaks silently while all unit tests that set it themselves still pass. | Hidden coupling between two files. Related to reviewer-quality QLT-08. | Give `AuthFormRefs` a `password` ref (the other refs are already passed in) and compare `active === refs.password.current`, or compare to a named constant exported from the field. |
| STD-09 | Minor | `src/components/auth/auth-submit-button.tsx:41-47` | Coding Standards §8 (comments explain why, and sit with the code they explain) | The new `className` and its comment were inserted between the DEF-019 comment (lines 41-44, which explains `onMouseDown`) and `onMouseDown` (line 47). The DEF-019 text now sits above `className`. | Misleading when someone reads the props. | Move `className` and its one-line comment above the DEF-019 block, or below `onMouseDown`. |
| STD-10 | Minor | `e2e/support/db.ts:14`, `:38`, `:58` | Coding Standards §1 (DRY, rule of three) | `deleteSessionsOf`, `readAuthAttempts` and `clearLoginAttemptsOf` each build the adapter, the `PrismaClient` and a `try/finally $disconnect`. Three copies. (Performance also noted the cost of a client per call as PRF-07.) | Boilerplate to keep in step; a fourth helper is likely in NUT-118. | Add `async function withDb<T>(use: (db: PrismaClient) => Promise<T>): Promise<T>` in the file and call it from the three helpers. |
| STD-11 | Minor | `src/server/services/throttle.test.ts` (507 lines; the `it` at `:289`); `src/actions/auth.test.ts` (402 → 467 lines) | Coding Standards §1 (files ≤ 400 lines); §6 (one behaviour per test, tests grouped by what they test) | `throttle.test.ts` is 107 lines over the limit and holds the fake repository plus both throttles. `"fails closed for sign-up too"` (`:289`) sits inside `describe("throttleLogin")`, and `"keeps LOGIN and SIGNUP rows apart"` is at the end of the sign-up block. `auth.test.ts` was already over and grew by 65 lines. Other large test files exist on master, so this is consistent with the repository, but still above the rule. | Hard to find a case; a failing test points at a large file. | Split into `throttle-login.test.ts` and `throttle-signup.test.ts`, with the in-memory repository in `tests/support/auth-attempt-store.ts`. Move the sign-up fail-closed case into the sign-up file. |
| STD-12 | Minor | `.github/workflows/ci.yml:130`; `.github/workflows/nfr.yml:65` | Coding Standards §8 (docs match behaviour) | The step is still named "Generate a throwaway auth secret" but now generates two secrets (auth and rate-limit key). The comments above were updated; the step names were not. | A person scanning the Actions log expects one secret. | Rename to "Generate throwaway auth and throttle secrets". |
| STD-13 | Info | commit `83d6947` (`wip(auth): auth_attempt table and ErrorDetails refactor`) | Coding Standards §9 (Conventional Commits, one logical change per commit), §11 (Husky + lint-staged pre-commit) | The first commit uses the type `wip`, mixes the migration with the `ErrorDetails` refactor, and was made with `--no-verify`. The PR discloses it. At `bd16fd0` the lint, Prettier and type-check results are clean (above), so nothing it skipped remains. Branch name, scopes, `[NUT-97]` suffixes and the rest of the commits conform; the merge commit `5480ef5` is the normal trunk sync. | None after squash-merge. | Use a Conventional Commit subject for the squash: `feat(auth): login lockout and sign-up throttle (AUTH-06) [NUT-97]`. No history rewrite. |
| STD-14 | Info | `.env.example` (6 lines changed in the diff) | Coding Standards §5 (no committed secrets) | **Tooling gap.** The permission system denied `git diff` on a path list that contained `.env.example`, so I did not read this file's diff and did not look for another way to read it. The PR states a placeholder only, and the README and CI changes I did read show an empty value. | Unreviewed file. | Orchestrator or reviewer-security to confirm that `RATE_LIMIT_HMAC_SECRET=` has an empty value and the generate hint only. |
| STD-15 | Info | `src/lib/result.ts:36-46`; `src/lib/errors.ts:22-30` | Coding Standards §1 (DRY) | `fail` and `failFromError` each repeat the three-way "copy only if set" spread. This is required by `exactOptionalPropertyTypes` as the types are written (`ErrorDetails` fields are `?: T`, while `AppError` holds `T \| undefined`). | Six near-identical ternaries. | Optional: declare the `ErrorDetails` fields as `?: T \| undefined` so `failFromError` can call `fail(error.code, error.message, error)`; keep the "no `undefined` key" copy inside `fail` only. |
| STD-16 | Info | whole PR | — | **Good practice.** All limits, windows, `retryAfter` values and the retention period are named constants in one config file (§1). Log events carry a closed set of fields and `key_type` is the enum type, so no value can ride in it; the `age-gate-redaction` pin was extended, not loosened (§4). `RATE_LIMIT_HMAC_SECRET` validation names both variables and never a value. Test data uses documentation IPs (`203.0.113.x`), `example.test` addresses and labelled test-only secrets (§6). The migration is additive, named by the §10 SQL convention, and has an index for the window count and one for the purge. | — | Keep. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-02 (loginUser)
**Current** (`login-service.ts:101-124`)
```ts
let decision: Awaited<ReturnType<typeof throttleLogin>>;
try {
  decision = await throttleLogin({ ... });
} catch (error) {
  if (!(error instanceof ThrottleUnavailableError))
    logError("login.failed", { reason: "unexpected" });
  return INTERNAL;
}
if (!decision.allowed) {
  logWarn(LOGIN_THROTTLED_EVENT, { key_type: decision.keyType });
  return RATE_LIMITED;
}
```
**Suggested**
```ts
type Gate =
  | { readonly open: true; readonly settle: (success: boolean) => Promise<void> }
  | { readonly open: false; readonly outcome: LoginOutcome };

async function passThrottle(routed: RoutedIdentifier, client: ClientAddress): Promise<Gate> {
  try {
    const decision = await throttleLogin({ /* as today */ });
    if (decision.allowed) return { open: true, settle: decision.settle };
    logWarn(LOGIN_THROTTLED_EVENT, { key_type: decision.keyType });
    return { open: false, outcome: RATE_LIMITED };
  } catch (error) {
    if (!(error instanceof ThrottleUnavailableError)) logError("login.failed", { reason: "unexpected" });
    return { open: false, outcome: INTERNAL };
  }
}
```
`loginUser` then reads: guard, route, `const gate = await passThrottle(...)`, `if (!gate.open) return gate.outcome`, credential check.

### STD-04 (failClosed)
**Current**
```ts
} catch {
  logError("auth.throttle.failed", progress.keyType === undefined ? {} : { key_type: progress.keyType });
  throw new ThrottleUnavailableError();
}
```
**Suggested**
```ts
} catch (error) {
  // A closed word, never the message: a driver message can carry SQL or a host name.
  const reason = error instanceof RangeError ? "key_invalid" : "store_unavailable";
  logError("auth.throttle.failed", {
    reason,
    ...(progress.keyType === undefined ? {} : { key_type: progress.keyType }),
  });
  throw new ThrottleUnavailableError();
}
```
`reason` is already a `LogFields` member, so the redaction pin does not change.
</details>

## Cross-references (no duplicate findings)
- reviewer-quality QLT-01 (Major, over-length identifier after case folding), QLT-02, QLT-05, QLT-06, QLT-08: design and behaviour; STD-04 and STD-08 only add the standards angle.
- reviewer-performance PRF-07 (client per call in `e2e/support/db.ts`) relates to STD-10.
- reviewer-security SEC-02 (weak HMAC secret passes `min(32)`) relates to `env-schema.ts:64`; not repeated here.
- Note for the developer: ux-spec 0.9.6 (commit `5534f20` on the ledger branch) landed after the PR head and adds rulings for NUT-97 (focus rule for mouse and keyboard, Show password toggle while locked, re-hide after a sign-up refusal). That is quality's lane, but it will land in the same fix pass.

## Hand-off
- Status: PARTIAL (report complete; `.env.example` could not be read because of a permission denial, STD-14)
- Artefacts written/updated: `docs/06-reviews/NUT-97/standards.md` (wt-status, branch `docs/NUT-1-status-sprint-02`)
- Jira / GitHub updates: Jira hand-off comment on NUT-97; no GitHub post (`PR_REVIEW_STYLE = summary`, the orchestrator posts the consolidated comment)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate with quality, performance and security; solution-architect for the §4 C15 / §10 tree amendment (STD-01)
