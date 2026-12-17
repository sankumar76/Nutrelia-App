# Review Report — NUT-97 (STORY-02.05) — Quality, round 2 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (delta re-review) |
| Base…branch | `34ea7a6..075bebe` on `feat/NUT-97-login-lockout-signup-throttle` (PR #100). Fix commits 4edf0c7, 64963bc, b3242bf, 2b7e0b6, 075bebe; merges 45bb760 and b44ad00 (`origin/master` 98a79b4) |
| Commit reviewed | `075bebe` |
| Date | 2026-12-15 |
| Round 1 report | `quality.md` (bd16fd0) |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 2 Minor, 2 Info) |

## Summary
Every round 1 quality finding is resolved, and so are the three QA defects:
- **DEF-030 / QLT-01.** The cap now applies to the lower-cased form before the throttle (`login-service.ts:130-131`).
- **DEF-032 / QLT-03.** The GLOBAL reservation is released when its count throws (`throttle.ts:192-207`).
- **DEF-031 / QLT-05 / QLT-06.** The toggle is natively `disabled` while locked, and the hide signal resets it after every register refusal.

The three QA pins that the developer edited keep their intent, and AC12-05 is stricter than before. The merge with master is clean. The NUT-149 tests gained only an env variable, and master's by-name `_profile` scan is kept.

The fix pass introduced two Minor issues:
- **QLT-12.** Disabling the toggle creates a focus-loss path, and that path is the DEF-031 repro path: click Show password, then click Log in. I confirmed the focus loss in a browser probe.
- **QLT-13.** The new `auth.throttle.fault` event is not in architecture §8. QA's "no `auth.throttle.failed`" assertions do not see it.

Neither issue blocks the merge. QLT-12 is a one-line change, so I recommend fixing it in this PR.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta read by SHA | `git diff 34ea7a6 075bebe`; `git show` of each fix commit; `git diff origin/master 075bebe` for the merge | All `src/` changes read in full; QA pin diffs, `.gitleaksignore`, NUT-149 test edits |
| Merge check | `git merge-base --is-ancestor origin/master 075bebe`; `git show --cc b44ad00`; `git diff origin/master 075bebe -- tests/acceptance/nut-19/source-scans.test.ts` | Master is an ancestor. b44ad00 merged with no conflict. nut-19 scan: only the `registerUser` 3-argument shape differs from master; the by-name `_profile` form is master's. Migrations `20261215180000_auth_attempt` (TIMESTAMPTZ) and `20261215190000_database_timezone_utc` both exist and are independent |
| Defect markers | `git grep "it\.fails\|test\.fail(" 075bebe -- tests e2e src` | No NUT-97 marker is left (AC4-06, AC12-09, AC1-14, AC19-04 and AC15-04 run unmarked) |
| CI on head | `gh run view 49706162937` | headSha `075bebe`, **success**. quality: **164 files, 3825 passed, 1 skipped (pre-existing `skipIf(!baseBranchReachable)` in nut-11), 1 todo**. security and both Chromium e2e shards: success |
| Browser focus probe (QLT-12) | static HTML in `.claude/tmp/qlt-r2-probe/focus-probe.cjs` (not the app, not the e2e suite), Playwright 3 engines: focus the toggle by click, then click a submit button whose mousedown is cancelled (`keepFocusOnPress`), then disable the toggle | Chromium: toggle, then **BODY**. Firefox: toggle, then **BODY**. WebKit: a click does not focus buttons, so the case does not arise |
| Targeted unit run in a scratch copy | `git archive 075bebe` into `.claude/tmp` | **Not run.** The setup command was denied by the permission system, and I did not work around the denial. CI's full unit and integration run on the same SHA is the evidence |
| Full suite, coverage, e2e | not run (brief) | CI above; developer: NUT-97 e2e specs on Chromium, 45 passed |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-12 | Minor | `src/components/auth/use-login-form.ts:50-55`, `:74-75` with `password-field.tsx:113` | AC-1, AC-19; ux-spec 0.9.11 §4.7.2 Focus ("Focus is never dropped to the page") | `focusAtSubmit` knows 3 places: button, password input, other. When focus is on the **Show password toggle** at submit, it returns `"other"` and the lock effect does nothing. The lock now disables the toggle (64963bc), so the browser drops focus to `<body>`. This happens on the DEF-031 repro path: click Show password (Chromium and Firefox focus the button), then click Log in (`keepFocusOnPress` keeps focus on the toggle). QA AC1-14 follows this exact path but does not assert focus | Keyboard and screen-reader users lose their place after the lock: the next Tab starts from the top of the page. This is a new path, introduced by the fix. Mouse-only users notice nothing | Treat the toggle as part of the password field. In `focusAtSubmit`, return `"password"` when the active element is the password input **or its toggle**, for example by matching `aria-label` = the show label, or by passing a toggle ref. Then the lock moves focus to User ID, as in case (2). **Test:** in AC1-14 (or the developer spec), after the lock: `await expect(identifierInput(page)).toBeFocused()` on Chromium and Firefox. **ux-expert:** add this case to the 4.7.2 Focus row |
| QLT-13 | Minor | `src/server/services/throttle.ts:88-95`, `:106`; `tests/integration/qa-nut-97-login-throttle.test.ts:391` | Architecture v1.0.19 §8 ("It logs one `auth.throttle.failed` event (fixed event name …)"); QA X-04 | STD-04 is fixed with a second event word: `auth.throttle.fault` for `RangeError`, `TypeError`, `ReferenceError` or `SyntaxError`. That word is in neither architecture §8 nor the log catalogue. The PR says the architect will add it, but no amendment exists on master yet. QA's log assertions count only `auth.throttle.failed`. AC4-06's `failedEvents: 0` therefore cannot see the DEF-030 class: that class was a `RangeError` and now logs `fault`. AC4-06 would still catch a DEF-030 regression through its `outcome` assertion. The heuristic is also only approximate: a config bug (`throw new Error("no limit is configured…")`) logs as `failed`, so it looks like a store outage | Any alert or dashboard keyed on `auth.throttle.failed` misses fail-closed refusals caused by code faults. The decision itself is unaffected: it still fails closed, gives `INTERNAL` and makes 0 Argon2 calls | **solution-architect:** amend §8 so that it names both events (a store error gives `failed`, a code fault gives `fault`; same fixed fields). Do this before the story gate, or the developer reverts to one event word. **qa-engineer:** in AC4-06 and the X-04 matrix, count `auth.throttle.failed` plus `auth.throttle.fault`, so the "exactly one event" assertion covers both |
| QLT-14 | Info | `src/server/services/login-service.ts:130` and `src/server/rate-limit/keys.ts:34` | Maintainability (root cause of DEF-030) | The identifier normalisation is written twice: `routed.value.toLowerCase()` in the service, which checks the cap, and `identifier.trim().toLowerCase()` in `unknownIdentifierKey`, which hashes. Today they agree. If one changes (for example NFKC is added in `keys.ts`), the cap and the key can drift apart again. `hashKey` then throws, the request fails closed, and the event is `auth.throttle.fault` | None today | When this code is next touched, export one `normaliseIdentifier()` from `keys.ts` and use it in both places |
| QLT-15 | Info | `src/server/config/env-schema.ts:41-46`, `:87` | Backward compatibility, AC-20 note | SEC-02 now also tightens `BETTER_AUTH_SECRET`: at least 32 characters after trimming, and at least 8 different characters. CI passes. The Vercel preview value cannot be checked from the repository, and a weak value now stops the app at start | A preview deploy could fail at boot if its existing secret is weak. A random secret passes | Add the existing `BETTER_AUTH_SECRET` to master's AC-20 pre-merge checklist, next to the new `RATE_LIMIT_HMAC_SECRET` |

<details><summary>Detailed notes</summary>

### QLT-12: suggested change
```ts
// use-login-form.ts — the toggle belongs to the password field: the lock disables both.
function focusAtSubmit(refs: AuthFormRefs, showLabel: string): FocusAtSubmit {
  const active = document.activeElement;
  if (active === null) return "other";
  if (active === refs.submit.current) return "submit";
  const inPasswordField =
    active.getAttribute("autocomplete") === CURRENT_PASSWORD ||
    active.getAttribute("aria-label") === showLabel;
  return inPasswordField ? "password" : "other";
}
```
Probe output (static page, Playwright 1.x engines installed locally):
```
chromium focus before submit: toggle | after lock: BODY
firefox  focus before submit: toggle | after lock: BODY
webkit   focus before submit: BODY   | after lock: BODY   (a click does not focus buttons)
```
</details>

## Previous Findings (re-review)
| ID | Round 1 severity | Status | Evidence |
|----|------------------|--------|----------|
| QLT-01 = DEF-030 | Major | **Resolved** | `login-service.ts:130-131`: `folded = routed.value.toLowerCase()`, and `folded.length > IDENTIFIER_MAX_LENGTH` gives `refused("malformed")` before `runThrottle`, so there is no row, no hash and no log line. Tests: `login-service.test.ts` "lower-case form is over the cap" (128 × U+0130, which folds to 256: throttle not called, `logs.error` not called) and "folds to exactly the cap" (127 × U+0130 = 254: throttle called). QA AC4-06 is unmarked and green in CI. `hashKey` still throws as a last line of defence. Note QLT-14 |
| QLT-02 = SEC-03 | Minor | **Resolved** | `throttle.ts:275` sets `progress.keyType = "ACCOUNT"` before `findAccountId()`. `throttle-login.test.ts:225` asserts the exact log fields `{ key_type: "ACCOUNT" }` |
| QLT-03 = DEF-032 | Minor | **Resolved** | `countWithinLimit` (`throttle.ts:192-207`): a count throw after a reservation insert calls `settleAttempts({ kept: [], reservations: [id] }, false)`, then rethrows, so the request still fails closed. A release failure logs `bookkeeping_failed` and the original error continues. Identifier rows pass `undefined` and are not touched. Tests: `throttle-signup.test.ts:48`, `:60`, `:73`; QA AC12-09 (fault at the 4th `SELECT`, real Postgres) is unmarked and green |
| QLT-04 = SEC-01 | Minor | **Resolved** | `env-schema.ts:16` `HOSTED: Record<AppEnv, boolean>` (exhaustive, so a new `APP_ENV` does not compile until it is classified); used in `client-ip.ts` and `recordDailyCap`. `throttle-login.test.ts:172-180` loops over `APP_ENVS` and pins `["local", "ci"]` as the only non-hosted ones |
| QLT-05 = DEF-031 | Minor | **Resolved**, with the new edge case QLT-12 | `password-field.tsx:113` `disabled={locked}`. `useVisibility` adjusts state during render, so the value is never shown in a locked frame and no effect is needed. `auth-lock.test.tsx`; QA AC1-14 and AC19-04 are unmarked |
| QLT-06 = DEF-031 | Minor | **Resolved** | `use-register-form.ts:66` raises `refusals` for every outcome other than `navigating`, and `hideSignal` replaces the old `key` remount, so focus stays and the under-18 re-hide (NUT-19 AC-8) still works. QA AC15-04 is unmarked |
| QLT-07 | Minor | **Resolved** | `rate-limit.test.ts`: `[hashesBefore, verifiesBefore]` captured before the 6th attempt. The /64 test sends raw addresses through `parseClientIp`: 5 hosts in one /64, a 6th host is LIMITED, and another /64 is FAILED. Both tests can now fail |
| QLT-08 | Info | **Resolved** | ux-spec 0.9.6 and later rule the mouse-click case. The developer spec covers it (64963bc) |
| QLT-09 | Info | **Resolved** | Test names corrected (AC-6, AC-5). The PR AC table now maps the locked UI to AC-1, AC-15 and AC-19, and the secret to AC-18 (b) |
| QLT-10 | Info | Accepted (unchanged) | Sev-4 class, QA-OQ-6 |
| QLT-11 | Info | n/a | Good practice still holds after the split |

**Also verified in this lane:**
- **PRF-02.** `countAttempts(…, cap)` uses Prisma `count({ take })`, and the throttle passes `limit + 1` (GLOBAL: 31). The decision `counted > limit` does not change. The real-Postgres test checks limit − 1, limit, limit + 1 and 200 rows, and also that `cap 1000` returns 200. The fake store mirrors this with `Math.min`.
- **PRF-03.** The rebuttal is for performance and master. No quality objection: "every write purges" is pinned by AC17-01 and AC17-07.

## QA pins edited by the developer (intent check)
| Pin | Change | Verdict |
|-----|--------|---------|
| AC12-05 (`tests/acceptance/nut-97/source-scans.test.ts`) | `'getEnv().APP_ENV === "preview"'` becomes `isHostedEnv(getEnv().APP_ENV)` in the throttle, plus `isHostedEnv(appEnv)` in `client-ip.ts`, plus **no `"preview"` literal** in the throttle. The `NODE_ENV`, `VERCEL` and `process.env` exclusion is unchanged | **Intent kept, stronger**: it now pins both call sites and forbids a literal comparison. The map's contents are pinned by the unit loop (`throttle-login.test.ts:180`) |
| AC12-08 (same file) | The regex follows the rename `recordStep(…, true)` → `recordAndCount(…, { reservation: true })`. It still requires exactly one reservation call, containing `globalSignupKey()`, and one `insertAttempt(row, reservation)` call, with the repository default `false` | **Intent kept** (a mechanical rename) |
| AC18-05 (`ac18-env-result-config.test.ts`) | Fixture `"k".repeat(n)` becomes `"abcdefgh".repeat(8).slice(0, n)` (8 different characters; lengths up to 64 fit) | **Intent kept**: the 8-distinct rule is met at every length, so only the length decides 31 refused / 32 accepted. Low entropy is needed because of Gitleaks (075bebe). The PR body says "16 different characters" for AC18-05; it is 8 (16 is `VARIED_32` in `env.test.ts`), a wording slip |
| NUT-149 (3 files) | `RATE_LIMIT_HMAC_SECRET` added to the stubbed env only | No assertion changed |

## AC conformance (delta only; round 1 table otherwise unchanged)
| AC | Round 1 | Now | Evidence |
|----|---------|-----|----------|
| AC-1 locked UI | Met, with QLT-05 | **Met**; QLT-12 (focus on the toggle path) open as Minor | `password-field.tsx:103,113`; AC1-14, AC19-04 |
| AC-4 unknown identifier, same answer | Met except QLT-01 | **Met** | `login-service.ts:131`; AC4-06 |
| AC-12 GLOBAL cap | Met, with QLT-03 and QLT-04 | **Met** | `throttle.ts:192-207`, `:295`; AC12-05, AC12-08, AC12-09 |
| AC-13 client IP | Met (integration /64 test vacuous) | **Met**, and the test can now fail | `rate-limit.test.ts` /64 case |
| AC-15 register refusal | Met, with QLT-06 | **Met** | `use-register-form.ts:66`; AC15-04 |
| AC-18 (b) secret | Met | **Met**, with SEC-02 strength (QLT-15 note) | `env-schema.ts:41-46`, `env.test.ts` |
| AC-20 NUT-149 present | pending merge | **Met** (master 98a79b4 merged) | `git merge-base --is-ancestor` |

## Issues for other roles
- **solution-architect:** QLT-13. Add `auth.throttle.fault` to §8 and the log catalogue, or rule that a single event word stays.
- **qa-engineer:** QLT-12. Add a focus assertion to AC1-14 on Chromium and Firefox. QLT-13: count both event words in AC4-06 and X-04.
- **ux-expert:** QLT-12. Add "focus on the Show password toggle when the lock engages: moves to User ID" to the 4.7.2 Focus row.
- **master (story gate):** QLT-15. Check the existing preview `BETTER_AUTH_SECRET` against the new strength rule before merge (AC-20).
