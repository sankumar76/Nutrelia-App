# Review Report — NUT-97 (STORY-02.05) — Standards, round 2 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta re-review) |
| Delta | `git diff 34ea7a6 075bebe` on `feat/NUT-97-login-lockout-signup-throttle` (PR #100). NUT-97 commits `4edf0c7`, `64963bc`, `b3242bf`, `2b7e0b6`, `075bebe`. The master merge (`45bb760`, `b44ad00`: NUT-149, NUT-114, NUT-210, design docs) is not reviewed here |
| Prior report | `standards.md` (round 1, head `bd16fd0`) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 4 Minor, 4 Info) |

## Summary
Of the 16 round 1 items, 13 are fixed, 1 is rebutted and accepted (STD-07 c), 1 is fixed only in part (STD-02, STD-03: the function limits), and 1 is outside the delta (STD-14, `.env.example`, left to the orchestrator and security as before). The fixes follow the standards: the throttle moved to named, smaller units; the exports shrank; `ClientAddress` lives once in `throttle.ts`; the throttle tests split by action with the store in `tests/support/`; the e2e `withDb` helper replaced three copies; the hosted rule is one exhaustive map. The new log event `auth.throttle.fault` conforms to the logging rules. The remaining findings are Minor: three functions still over the complexity or line limit with no inline justification, a test file that grew over 400 lines, an architecture sentence that names one throttle event where there are now two, and a missing doc comment on `isHostedEnv`. None blocks the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 4 |

## Checks Run
Read-only, in the developer worktree at `075bebe` (clean, HEAD equals the PR head). The project lint, Prettier and type-check were not run, as briefed: CI run 49706162937 (quality job, includes lint and Prettier) is green and the orchestrator runs lint locally.

| Check | Command | Result |
|-------|---------|--------|
| Size and complexity (extra rules, not in the project config) | `npx eslint --rule max-lines-per-function:40 complexity:10 max-lines:400` (blank lines and comments not counted) on the changed `src`, `e2e` and `tests/support` files | Overages listed in STD-17 and STD-19; `mappedIpv4` and `throttle.ts` are clean; `useLoginForm` fell from 62 to 44 lines |
| File sizes | `wc -l` | `throttle.ts` 335, `throttle-login.test.ts` 272, `throttle-signup.test.ts` 287, `auth-attempt-store.ts` 98, `login-service.ts` 191: all under 400. `tests/integration/rate-limit.test.ts` 423 (was 384): STD-19 |
| Dead code and debug | `git diff -U0` scan for `console.`, `debugger`, `TODO/FIXME`, `.only`, `eslint-disable`, `@ts-ignore`, `any`, `!` | none. The only `as` forms are `as const` |
| Secrets | read `.gitleaksignore`, the `ac18` fixture change, CI step names | no value committed; the new fixture repeats 8 characters; `.env.example` not in the delta and not read |
| Commit hygiene | `git log 34ea7a6..075bebe` | see STD-21 |
| Not run | lint, Prettier, tsc, tests, build, e2e | CI and G5 cover them |

## Round 1 items: status
| Round 1 ID | Status | Evidence |
|------------|--------|----------|
| STD-01 (placement comments) | **Fixed** | `rate-limits.ts:5-6` and the `AuthAttempt` comment in `schema.prisma:194` name `services/throttle.ts` and the repository; architecture v1.0.18 §4 C15 and the §10 tree carry the placement |
| STD-02 (function size, complexity) | **Partly fixed** | `mappedIpv4` is clean (`slice(0, 5).every(...)` plus named constants). `loginUser` is now short but complexity 13 (was 14). `parseEnv` complexity 11 (was 12). No inline justification: carried as STD-17 |
| STD-03 (UI function size) | **Partly fixed** | `useLoginForm` 62 to 44 lines through `loginAttemptHandler`. `PasswordField` 65 to 68 lines, its `render` callback 44 lines, complexity 11. Round 1 allowed `PasswordField` to wait, but this fix touched the file again: carried as STD-17 |
| STD-04 (swallowed error class) | **Fixed** | `failClosed` catches the error and picks `auth.throttle.fault` for `RangeError`, `TypeError`, `ReferenceError` and `SyntaxError`, else `auth.throttle.failed`. No message is logged, no new field. Pinned by `throttle-login.test.ts:234` with a message that carries an IP, which proves it is not logged. See STD-18 and STD-22 |
| STD-05 (duplicate `ClientAddress`) | **Fixed** | One `ClientAddress` and `NO_CLIENT_ADDRESS` in `throttle.ts`, imported by both services. The repeated catch block waits for the third caller, as agreed |
| STD-06 (unused exports) | **Fixed** | `ThrottledAction`, `ThrottleContext`, `RecordedKeys`, `beginThrottle`, `recordAndCount`, `Settlement`, `settleAttempts` are module-private. `Settle`, `ClientAddress` and `NO_CLIENT_ADDRESS` are exported and used by both services |
| STD-07 (naming) | **Fixed except (c), which is rebutted and accepted** | (a) `recordAndCount`; (b) `RecordedKeys`; (d) `{ reservation: true }` option object; (e) named constants in `mappedIpv4`. See the ruling on (c) below |
| STD-08 (attribute string) | **Fixed** | `CURRENT_PASSWORD` exported from `password-field.tsx`, used by `login-form.tsx` and `use-login-form.ts`. The coupling is now a compile-time import |
| STD-09 (comment order) | **Fixed** | `className` and its comment sit above the DEF-019 block, which is again next to `onMouseDown` |
| STD-10 (db boilerplate) | **Fixed** | `withDb` in `e2e/support/db.ts`; the three helpers call it. The parameter is `work`, a neutral name |
| STD-11 (test file size) | **Fixed for the named files** | `throttle.test.ts` (507) split into 272 + 287 lines with a 98-line store in `tests/support/auth-attempt-store.ts`; the sign-up fail-closed case moved with its action. `src/actions/auth.test.ts` (467) was already over on master and is not touched by this delta. A different test file went over the limit: STD-19 |
| STD-12 (CI step names) | **Fixed** | "Generate throwaway auth and throttle secrets" in `ci.yml` and `nfr.yml` |
| STD-13 (WIP commit) | Info, no action | Unchanged. Use a Conventional Commit subject for the squash |
| STD-14 (`.env.example`) | **Not in the delta** | Still not read by this reviewer. Stays with the orchestrator and security |
| STD-15, STD-16 | Info, accepted | Unchanged |

### Ruling on STD-07 (c): `counts` not renamed to `countedRows`
**Accepted, no change needed.** The rule behind the finding (§2, names reveal intent) is met well enough: the field is documented where it is declared (the `CountedRows` type comment in `rate-limits.ts` says "which rows of a key a window counts"), it is typed, and a read like `rule.counts` inside `countWithinLimit` is passed straight to `countAttempts(…, rule.counts, …)`, whose parameter is also named `counts` and documented. The cost of the rename is real: six QA assertions pin the config field name, and the QA acceptance tests are QA's artefact. The developer did edit QA pins elsewhere in this fix (AC12-05, AC12-08, AC18-05), each because the pinned text could not stay; here the pin could stay, so leaving it is the smaller change. It is Minor naming only. If QA edits those assertions in a later story, the rename can ride along; no follow-up issue is needed.

## Findings
New in round 2. IDs continue from round 1.

| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-17 | Minor | `src/server/services/login-service.ts:121` (`loginUser`, complexity 13); `src/server/config/env-schema.ts:179` (`parseEnv`, complexity 11); `src/components/auth/use-login-form.ts:118` (`useLoginForm`, 44 lines); `src/components/auth/password-field.tsx:65` (`PasswordField` 68 lines) and `:87` (`render` callback 44 lines, complexity 11) | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10, "justify exceptions inline") | The round 1 splits reduced the overages but did not clear them, and no function has an inline justification. `loginUser` still holds the length guard, the folded-length guard, the call to `runThrottle`, the credential check with its three-way `if`, and the catch with a two-part condition. `parseEnv` is one over. `useLoginForm` is four lines over. `PasswordField` and its `render` callback grew again in this fix (`disabled={locked}`, `hideSignal`), although round 1 only allowed deferring them until the file was next touched, and it was. | The sign-in service is the most security-relevant function of the story and NUT-118 will add to it. Drift continues in `PasswordField`. | `loginUser`: extract `verifyCredentials(routed, password)` (the `try` body: hash for a malformed value, then `signInEmail` or `signInUsername`) and `outcomeOfFailure(error)` (the catch body); target complexity ≤ 10. `parseEnv` and `useLoginForm`: either trim a few lines, or add the one-line `// §1: kept together because <reason>` the standard allows. `PasswordField`: move the toggle button into `PasswordToggle({ visible, locked, label, onToggle })` (one file, same folder), which also removes the complexity-11 callback. If the team prefers to defer again, add the inline justification now so the overage is a recorded decision. |
| STD-18 | Minor | `docs/04-architecture/architecture.md:1469` (§8 "Throttle failure is fail closed") | Coding Standards §8 (docs match behaviour); §4 (log events are the contract an operator reads) | The text says the action "logs one `auth.throttle.failed` event". `throttle.ts` now logs `auth.throttle.fault` when the cause is a JavaScript fault in our own code (`throttle.ts:55`, `:106`). The developer routed this to the architect, but the architecture still names one event. The event name itself conforms (see the ruling below). | An operator reading the architecture will not know the second event exists, so an alert on `auth.throttle.failed` alone misses code faults. | solution-architect: in the next architecture version, name both events at line 1469 ("`auth.throttle.failed` for a store error, `auth.throttle.fault` for a JavaScript fault class; same fixed fields") and list `auth.throttle.fault` beside the other throttle events in the log tables. Owner: solution-architect, not the developer. |
| STD-19 | Minor | `tests/integration/rate-limit.test.ts` (423 lines; 384 before this delta) | Coding Standards §1 (files ≤ 400 lines); §6 (tests grouped by what they test) | The fix pass added 39 lines (the PRF-02 boundary test, the reworked IPv6 test, `parseClientIp` import) and pushed the file 23 lines over the limit, in the same pass that split `throttle.test.ts` for the same reason (STD-11). Master has other large test files, so this is consistent with the repository, but it is a new overage caused by this delta. | A failing case points at a large file. | Move the window and count cases (the sliding window, the strict `>` boundary, the new cap test) into `tests/integration/rate-limit-window.test.ts`, or the IP-key block into `rate-limit-ip.test.ts`. The shared harness import is already in `auth-harness`. |
| STD-20 | Minor | `src/server/config/env-schema.ts:16-20` (`isHostedEnv`) | Coding Standards §8 (public functions have doc comments); §1 (cohesion) | `isHostedEnv` (line 18) is exported and has no doc comment of its own. The comment above `HOSTED` explains the map, not the function. The function and the map also sit between `APP_ENVS` / `AppEnv` and `EMAIL_TRANSPORTS`, so the two related constants of the file are separated. | Small; the function is the public entry used by `client-ip.ts` and `throttle.ts`. | Add `/** True for an environment other people can reach; see HOSTED. */` above `isHostedEnv`, and place `HOSTED` and `isHostedEnv` after the `EMAIL_TRANSPORTS` line, so the two constant lists stay together. |
| STD-21 | Info | `git log 34ea7a6..075bebe` (`4edf0c7`, `64963bc`, the two merge commits) | Coding Standards §9 (Conventional Commits with the story ID; one logical change per commit) | All five fix commits use a valid type and scope and end with `[NUT-97]`; `b3242bf` (style) and `075bebe` (fix(security)) are correct. Two commits bundle many findings: `4edf0c7` has 23 files (3 behaviour fixes, splits, renames, the test split) and `64963bc` has 11 files (two UI fixes plus the e2e `withDb` and the PRF-05 move). The two merges are `merge: origin/master into feat/NUT-97` and git's default "Merge remote-tracking branch" text, not Conventional Commits. | None after a squash merge. The behaviour fixes are hard to bisect on the branch. | No change. Use `feat(auth): login lockout and sign-up throttle (AUTH-06) [NUT-97]` for the squash subject. |
| STD-22 | Info | `src/server/services/throttle.ts:88` (`isCodeFault`) | Coding Standards §4 (log at the right level, actionable context) | The class split is the right idea and uses no message. One caveat for the log reader: a `TypeError` can also come from a failed network call in some drivers, so `auth.throttle.fault` means "a JavaScript error class", not always "our bug". The doc comment says "a bug in our code", which is slightly stronger than the check. Reliability of the classification is reviewer-quality's lane. | An on-call person may chase a code bug for what was an outage. | Soften the comment to "a JavaScript error class (most often a bug in our code)" and say so in the architecture text of STD-18. |
| STD-23 | Info | `src/server/repositories/auth-attempt-repository.ts:22` (`insertAttempt(key, success = false)`) | Coding Standards §2 | The positional boolean named in round 1 STD-07 (d) is fixed in `recordAndCount` but remains in the repository signature. The only call site passes a variable named `reservation`, so it reads well. | None today. | Leave; change to an options object only when a second caller appears. |
| STD-24 | Info | `.gitleaksignore:14-18`; `tests/integration/rate-limit.test.ts:9`; `prisma/schema.prisma:194` | Coding Standards §11 (Gitleaks on every push), §8 | **Ruling on the comment style: conforms.** The new entry has the same shape as the three earlier ones: what the finding was (a synthetic 32-character boundary fixture in a unit test, "a made-up value that opens nothing"), where it was fixed, why the exact fingerprint is listed (the commit stays in PR history), and the line "Do not add a pattern or a path here". It names the commit, PR and file, and adds no pattern or path. Two notes. (1) Unlike the earlier three, this commit will not reach master, because the PR is squash-merged, so the entry is only needed while the PR runs and can be dropped in a later clean-up. (2) Two comment lines added in this delta run past the Prettier width of 100 (`rate-limit.test.ts:9` about 134 characters, the `schema.prisma:194` comment about 170). Prettier does not wrap comments, so CI is green. | None. | Optional: wrap the two comment lines at 100 characters. |

### New log event name: `auth.throttle.fault` (ruling)
**Conforms.** It follows the existing pattern: lower-case, dot-separated `area.component.word`, with `snake_case` words (`auth.throttle.failed`, `auth.throttle.bookkeeping_failed`, `auth.login.succeeded`). It is logged at `error`, right for a defect that needs action (§4). It uses the fixed `LogFields` only (`key_type` when known), so no message, error object, IP or identifier can ride in it; the unit test proves this with a message that contains an IP. The event words are now named constants (`THROTTLE_FAILED_EVENT`, `THROTTLE_FAULT_EVENT`, `BOOKKEEPING_FAILED_EVENT`), which also removes three repeated string literals (§1). The one gap is documentation: STD-18. Request-ID correlation is the logger story's (the existing events carry none yet, so this one is consistent).

### Other checks in the delta
- **Layering (§3):** `isHostedEnv` lives in the env module and is used by `rate-limit/client-ip.ts` and `services/throttle.ts`, an inward dependency. The UI fix keeps logic in hooks, not in the component. No repository import outside `services/`.
- **No magic values (§1):** `MAPPED_ZERO_GROUPS`, `MAPPED_MARKER`, `MIN_DISTINCT_SECRET_CHARACTERS`, the event constants and `CURRENT_PASSWORD` are named. The `cap` argument is `limit + 1` with a comment that says why (PRF-02).
- **Secrets and security hygiene (§5):** secret validation reports the variable name only; no fixture holds a real value; CI secrets are per-job and masked. In-depth review is reviewer-security's (`security-r2.md`).
- **Tests (§6):** the new tests keep the project's naming (AC and finding IDs in the title), one behaviour each, no real data (documentation IPs, `example.test`). The `.fails` and `test.fail` QA markers were removed in the fixing commits, as the consolidated list asked.
- **Documentation (§8):** README and CI comments updated for the secret rule and the sharding; the `countAttempts` doc comment explains the cap.

## Cross-references (no duplicate findings)
- reviewer-quality (`quality-r2.md`): classification reliability of `isCodeFault` (STD-22), the focus and hide behaviour of the new `useVisibility` hook.
- reviewer-security (`security-r2.md`): `isStrongSecret` and the `.gitleaksignore` entry.
- reviewer-performance (`performance-r2.md`): the `take: cap` count.
- solution-architect: STD-18.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-97/standards-r2.md` (wt-status, branch `docs/NUT-1-status-sprint-02`)
- Jira / GitHub updates: PR #100 summary comment (round 2 verdict and findings table); no inline review (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — round 2 verdict is APPROVE WITH COMMENTS; STD-17, STD-19 and STD-20 can go into the developer's next pass or the squash, STD-18 to solution-architect; STD-14 (`.env.example`) is still unreviewed by this reviewer
