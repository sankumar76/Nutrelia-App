# Review Report — NUT-97 (STORY-02.05) — Quality, round 3 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 3 (delta re-review) |
| Base…branch | `075bebe..ab95635` on `feat/NUT-97-login-lockout-signup-throttle` (PR #100). Story commits 7d553f2 (dev fixes 21–25), 2a15b28 and a86e586 (QA); merge ab95635 (`origin/master` 3def068, NUT-19 C73 and the architecture sync) |
| Commit reviewed | `ab95635` |
| Date | 2026-12-16 |
| Previous reports | `quality.md` (round 1), `quality-r2.md` (round 2) |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 0 Minor, 2 Info) |

## Summary
- **QLT-12 is fixed.** Focus on the Show password button now counts as focus in the password field, so the lock moves focus to User ID. A new e2e case covers the path and passes in CI.
- **Items 23–25 keep their behaviour.** The refactors move code without changing logic. No assertion was removed or loosened. The rate-limit split moves the 8 sign-up tests byte for byte.
- **Item 23 (SEC-09) is correct.** `isHostedEnv` fails closed, and the prototype keys cannot make it relaxed.
- The master merge touches no NUT-97 source.

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta read | `git diff 075bebe ab95635 -- src e2e tests/acceptance/nut-97 src/server/services/throttle-login.test.ts tests/integration` | All story changes read in full. The other 30 files come from the master merge (NUT-19 C73 Sentry tests, architecture) and are outside this story |
| Split identity (STD-19) | old `rate-limit.test.ts` lines 294–423 vs new `rate-limit-signup.test.ts` lines 47–176, `diff` | **IDENTICAL**. `it(` count: 22 before; 15 + 8 = 23 after (the 1 new case is PRF-02, fix #21). Each file starts its own harness, which makes its own migrated database (`auth-harness.ts:44`), so the split adds no shared state between parallel files |
| CI on head | `gh run view 49741197491` | headSha `ab95635`, **success**: prettier, lint, `tsc --noEmit`, migration drift, `npm test` **177 files, 4775 passed, 1 skipped (pre-existing), 1 todo**, build, both Chromium e2e shards. `rate-limit.test.ts` 15 tests and `rate-limit-signup.test.ts` 8 tests green. The new QLT-12 e2e case (`nut-97-login-lockout.spec.ts:172`) passed |
| Targeted unit run (1 worker) | `npx vitest run --maxWorkers=1` on throttle-login, login-service, env, auth-lock, login-form, ac18-env-result-config | **6 files, 151 passed** |
| Build, e2e, full ESLint locally | not run (brief: build lock, low memory) | CI above is the evidence |

## Findings
| ID | Severity | File:line | Issue | Impact | Suggested fix |
|----|----------|-----------|-------|--------|---------------|
| QLT-16 | Info | `e2e/nut-97-qa-login-locked.spec.ts:80` (QA AC1-14) | The QLT-12 focus rule is pinned only by the developer spec, and CI runs Chromium only. QA's AC1-14 follows the same click path but still asserts no focus. Round 2 (QLT-12) asked QA to add the assertion | None today. The `closest()` check works the same in every engine, and the round 2 probe showed that Firefox reaches this path in the same way | **qa-engineer:** add `await expect(identifierInput(page)).toBeFocused()` after the lock in AC1-14, and run it on Firefox in the re-verification |
| QLT-17 | Info | `src/components/auth/password-field.tsx:95-97`, `src/components/auth/use-login-form.ts:119-122` | The STD-17 justification `//` comments sit between the JSDoc block and the `export function` | Style only. Editors still show the JSDoc on hover. Standards' lane | Optional: move the note inside the JSDoc as a last paragraph. Cross-ref reviewer-standards |

## Previous Findings (re-review)
| ID / item | Round 2 status | Now | Evidence |
|-----------|----------------|-----|----------|
| QLT-12 (#22) | Minor, open | **Resolved** | `password-field.tsx:130`: the row that holds the input and its toggle carries `data-password-controls`. `use-login-form.ts:55`: `active.closest(PASSWORD_CONTROLS_SELECTOR) === null ? "other" : "password"`. Focus on the input or on the toggle gives `"password"`, and `useFocusAfterLock` (`:74`) then focuses User ID. Focus on the submit button still matches the earlier check (`:53`), so the button case is unchanged. The submit button is outside the row, so it can never be read as `"password"`. `CURRENT_PASSWORD` is still used for `autoComplete` (`login-form.tsx:54`), so it is not dead. Test `nut-97-login-lockout.spec.ts:172-184` focuses the toggle, then clicks Log in, then asserts focus on User ID. It would fail on 075bebe: the toggle is disabled and focus falls to `<body>` (round 2 probe), and on WebKit too, because `.focus()` there is programmatic. Green in CI |
| QLT-13 | Minor, routed to the architect and QA | Architecture half closed (v1.0.22 a453a55, per consolidated round 2); QA half is QA's | Not code; no change in this delta |
| QLT-14, QLT-15 | Info | Unchanged | Carried to next touch / master at the gate, as routed |

## Behaviour-preservation check (items 23–25)
| Item | Change | Verdict |
|------|--------|---------|
| 23 SEC-09 `isHostedEnv` (`env-schema.ts:24-27`) | `HOSTED[appEnv]` becomes `!(Object.hasOwn(HOSTED, appEnv) && !HOSTED[appEnv])` | **Same for every real value**: local and ci → false, preview → true (unit loop `throttle-login.test.ts:172-180`, QA `ac18…:74-78`). An unknown value returns true (new assertion `:182`, `"staging"`). The own-property check means prototype keys (`toString`, `constructor`) also return true rather than reading an inherited member. `Object.hasOwn` is fine: Node 24, and the module is server-only. The `EMAIL_TRANSPORTS` line only moves up |
| 25 `parseEnv` → `invalidNames` (`env-schema.ts:182-190`) | Inline spread becomes `[base, resend].flatMap(...)` and then `Set` | **Same**: same order (base issues first, then resend), dedup kept, and `undefined` or success adds nothing. The ternary binds after `\|\|`, as intended. `missing` and the error are unchanged. `env.test.ts` is green |
| 25 `loginUser` → `signIn`, `failureOutcome` (`login-service.ts:142-170`) | Better Auth dispatch and the catch mapping are extracted | **Same**: `await signIn(...)` stays inside the `try`, so a throw from it still reaches `failureOutcome`. The `<500`/`SESSION_FAILED_CODE` rule, the log fields and the return values are byte-identical. `login-service.test.ts` is green, and so are the integration rate-limit tests in CI |
| 25 `PasswordField` → `PasswordToggle` (`password-field.tsx:65-87`) | The toggle `Button` is extracted. `onClick` becomes `onToggle`, with the same updater | **Same** props: `type`, `variant`, `className`, `aria-label`, `aria-pressed`, `disabled={locked}`, icons. `auth-lock.test.tsx`, `login-form.test.tsx` and the e2e axe and lock cases are green |
| 25 `useLoginForm` | Justification comment only | No code change |
| 24 STD-19 rate-limit split | Sign-up `describe`s and their helpers (`newSignup`, `address`, `counter`) move to `rate-limit-signup.test.ts` | **No test changed** (byte-identical, see Checks). The `counter` is no longer shared with the log-in half, but the log-in half never used it, and the sign-up names stay unique within their file |
| 21 PRF-02 (performance's lane, checked only for correctness) | `orderBy: { attemptedAt: "desc" }` on the capped `count` | The counted set and the `counted > limit` decision are unchanged. Order does not matter to a count under `take`, because the rows satisfy the same `where`. The new SQL assertion (`rate-limit.test.ts:161-179`) can fail |

## AC conformance (delta only; round 2 table otherwise unchanged)
| AC | Round 2 | Now | Evidence |
|----|---------|-----|----------|
| AC-1 locked UI | Met; QLT-12 open | **Met** | `use-login-form.ts:55`; `nut-97-login-lockout.spec.ts:172` |
| AC-12 / AC-13 hosted rules | Met | **Met**, and an unknown `APP_ENV` now fails closed | `env-schema.ts:24-27`; `throttle-login.test.ts:182` |
| Others | Met | **Met** (refactors only) | CI 49741197491 |

## Issues for other roles
- **qa-engineer:** QLT-16. Add the User ID focus assertion to AC1-14, and run it on Firefox.
- **reviewer-standards:** QLT-17, the placement of the justification comments, if you want it changed.
- **master (story gate):** no quality objection. QLT-15 (the preview `BETTER_AUTH_SECRET` strength at AC-20) still stands, from round 2.
