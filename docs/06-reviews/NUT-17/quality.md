# Review Report — NUT-17 (STORY-02.01) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-17-register` (PR #63) |
| Commit reviewed | a0380cd |
| Date | 2026-12-12 |
| **Verdict** | **REQUEST CHANGES** (2 Major) |

## Summary
The server side is solid. The action is thin. The service maps outcomes to Results exactly as PO ruling 14729 asks, including the race (it checks the tables after `FAILED_TO_CREATE_USER`). Better Auth runs inside a transaction, guards deny by default, and the integration tests run against real Postgres. `zodFormResolver` follows architecture v1.0.8 §7 "Form routes" rules 1–3: one import in flight, a failed load is not cached, a failed load falls through to the server, and the form preloads on mount.

The two Major findings are both in the client's handling of the action outcome. **QLT-01:** Next 16.5 rejects the action promise with a redirect error on *success*. The form catches that error and shows the "Something went wrong" alert during navigation. **QLT-02:** the binding 500-path focus rule is not implemented reliably, and the e2e test named after it does not assert focus.

The adapted NUT-15 QA specs keep their assertions, with one exception: the hostile-cookie block in `nut-15-qa-routes` can now pass with no content checks (QLT-04).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 |
| Minor | 4 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit + integration (NUT-17 scope, real Postgres) | `npx vitest run --maxWorkers=2 --coverage.enabled=false src/lib/zod-form-resolver.test.ts src/lib/contracts src/lib/password-strength.test.ts src/lib/safe-next.test.ts src/lib/zod-config.test.ts src/components/auth src/actions/auth.test.ts "src/app/(auth)" "src/app/(app)" src/server/auth tests/lint tests/integration/auth-register.test.ts tests/acceptance/nut-15/source-scans.test.ts` | **22 files, 304 tests passed**, 0 failed, 0 skipped (152 s) |
| Full suite and coverage | not re-run (brief: targeted files only) | PR reports 91 files, 1381 passed; 99.14 % statements, 92.42 % branches |
| Build, e2e | not run (brief: no build or e2e) | — |
| Library behaviour checked at source | `node_modules/next` 16.5.0 `server-action-reducer.js:247-268`; `better-auth` 1.7.30 `api/routes/sign-up.mjs:144-280`, `integrations/next-js.mjs:80-96` | Evidence for QLT-01, the race mapping and QLT-06 |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 account, Argon2id, session, `/diary`, cascade | `src/server/auth/auth.ts`, `argon2.ts`, `src/server/services/auth-service.ts:76-114`, `src/actions/auth.ts:53-65`, migration `20261212120000_auth_tables` | `tests/integration/auth-register.test.ts:84-203` (shape, hash, session 24 h, no IP/UA, cascade, logs), `src/actions/auth.test.ts:32-45`, e2e `nut-17-register.spec.ts:53-63` | Met. Success UX defect: QLT-01 |
| AC-2 length/letter/number, blur and submit, focus first invalid | `src/lib/contracts/auth.ts:35-40`, `register-form.tsx:61-65,117-119` | `auth.test.ts` (contracts), e2e `:80-125` | Met |
| AC-3 common list, server-side, licence | `src/server/auth/common-passwords.ts`, `auth-service.ts:77-83`, `data/auth/README.md` (SecLists, MIT, text included) | `common-passwords.test.ts`, integration `:206-217`, e2e `:127-139`, `tests/scripts/check-build-trace.test.ts` | Met |
| AC-4 live meter, text, name/value/max | `src/lib/password-strength.ts`, `components/auth/password-strength.tsx` (`role="meter"`, `aria-valuetext`) | `password-strength.test.ts(x)`, e2e `:141-177` | Met |
| AC-5 User ID taken | `auth-service.ts:85-92`, `classifyFailure` `:52,57` | integration `:219-241`, action test `:95-106`, e2e `:179-195` | Met (case-insensitive already, a superset of "same case") |
| AC-6 existing email: generic CONFLICT, no change | `auth-service.ts:53,58,66`, `actions/auth.ts:35-38` | integration `:243-263` (hash unchanged), race `:281-300`, action tests `:108-127`, e2e `:197-218` | Met. Race test permissive: QLT-05 |
| AC-7 server re-validates, privileged fields ignored | `actions/auth.ts:55-58`, body built field by field `auth-service.ts:95-103`, `input: false` fields | action tests `:39-80`, integration `:147-180`, e2e | Met |
| AC-8 guest `/diary` → 307 `/login?next=/diary`, guards, placeholder removed | `src/server/auth/guards.ts`, `(app)/layout.tsx`, both diary pages, `src/proxy.ts:32` | `guards.test.ts`, `tests/lint/auth-guards.test.ts`, e2e `nut-17-auth-surface.spec.ts:18-55` | Met |
| AC-9 cookie flags, cross-origin refusal, no PII in logs | `auth.ts:88-95`, `origins.ts`, `log-event.ts` | `origins.test.ts`, e2e auth-surface `:84-153`, integration `:193-203` | Met (in-depth check: reviewer-security) |
| AC-10 labels, autocomplete, show/hide `aria-pressed`, blur+submit, `role="alert"` summary, spinner | `register-form.tsx`, `password-field.tsx`, `register-text-field.tsx` | `register-form.test.tsx`, e2e `:236-345` | Met for the AC text. The UX 0.9 §4.4 500-path focus rule is not met: QLT-02 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `src/components/auth/register-form.tsx:79-84` | AC-1, AC-10, UX 0.9 §4.4 | On success the action calls `redirect("/diary")`. In Next 16.5 the client then **rejects** the action promise with a redirect error while the router navigates (`next/dist/client/components/router-reducer/reducers/server-action-reducer.js:247-268`). The `catch` treats every rejection as a failure and runs `setSummary("internal")`. | On every successful sign-up, the destructive alert "Something went wrong on our side…" (`role="alert"`) renders and is announced by screen readers. It appears as an urgent update, before the router's transition to `/diary` commits, and stays up while the `/diary` chunks load. The submit button is also enabled again, so a second click can send a duplicate request that then gets "That User ID is taken". The e2e happy path only checks the final URL, so it does not catch this. | Treat a Next navigation error as success in progress, with no alert, and keep the form busy (detail below). Add a test that a successful submit never shows `formAlert` (detail below). |
| QLT-02 | **Major** | `src/components/auth/register-form.tsx:79-84,103`; `e2e/nut-17-register.spec.ts:220-233` | UX 0.9 §4.4 (binding, Dev Context): "500: … focus stays on the enabled submit button" | (a) The network-failure path (`catch`) never moves focus. (b) The `INTERNAL` Result path calls `submitRef.current?.focus()` inside `onValid`. At that point `formState.isSubmitting` is still true, so the button is still `disabled` and the focus call does nothing. (c) The e2e test is titled "…leaves focus on the enabled button" but only asserts `toBeEnabled()`. | After a 500, a keyboard or screen-reader user who submitted with Enter stays in the password field, or loses focus to `body`, instead of landing on the button as the UX rule requires. The test name claims coverage it does not have. | Move the focus in an effect that runs once submitting ends. Assert `toBeFocused()`. Cover the `INTERNAL` Result path as well as `route.abort` (detail below). |
| QLT-03 | Minor | `src/app/(auth)/register/page.tsx:67-70` | UX 0.9 §4.4 signed-in redirect; correctness | `safeNextPath` accepts `/register` (and `/login` from NUT-18). A signed-in visitor on `/register?next=/register` is redirected to `/register`, again and again. | A crafted or stale link gives a signed-in person `ERR_TOO_MANY_REDIRECTS` instead of the Diary. NUT-18 will inherit the same pattern. | Treat the auth pages as unsafe targets for this redirect, e.g. `const target = safeNextPath(n); redirect(target === undefined \|\| /^\/(register\|login)(\?\|$)/.test(target) ? "/diary" : target)`, or put the rule inside a shared `postAuthPath()` for NUT-18 to reuse. Test: e2e `request.get("/register?next=/register", { maxRedirects: 0 })` → `location: /diary`. |
| QLT-04 | Minor | `e2e/nut-15-qa-routes.spec.ts:313-327` | Brief: adapted NUT-15 QA specs at full strength | All content assertions in the hostile-cookie loop sit under `if (response.status() === 200)`. Before NUT-17 these requests always reached the page. Now they reach it only if the session in `cookieWithSession` is accepted. If a hostile value stops the session from being read, `request.get` follows the 307 to `/login`, which returns 404, and the test passes with **zero** content checks. | A regression in cookie parsing (the very thing AC9-05 probes) could hide behind a silent skip. The test is weaker than before. | Use `maxRedirects: 0` and require `status === 200` for every value except `"x".repeat(8_000)`. For that one, keep `< 500` and assert it is not a 307 to `/login`. |
| QLT-05 | Minor | `tests/integration/auth-register.test.ts:272-274, 287-289` | AC-5, AC-6 (PO ruling 14729 item 1) | The race tests accept either `username_taken` or `account_conflict` for every refusal. The ruling makes each outcome exact: a User ID race is AC-5 `username_taken`, and an email race (the usernames differ) is `account_conflict`. | A regression in `classifyFailure` would pass, e.g. the email race reported as User ID taken, or a User ID race given the generic conflict. That is exactly the mapping this test exists to protect. | User ID race: `expect(result.failure).toBe("username_taken")`. Email race: `toBe("account_conflict")`. |
| QLT-06 | Minor | `e2e/nut-17-register.spec.ts:397-412` | UX 0.9 §4.4 / Dev Context: "a session cookie whose server session no longer exists counts as signed out" | The "stale cookie" test sets `stale.value`, which fails signature verification before any database lookup. The ruled case (a validly signed cookie whose `auth_session` row was deleted or expired) goes through another path: Better Auth tries to clear the cookie during an RSC render, and `nextCookies` swallows the error (`better-auth/dist/integrations/next-js.mjs:91-95`). That path is not tested anywhere (`guards.test.ts` mocks `getSession`). | It probably works, but a library upgrade that stops swallowing that error would turn `/register` and every `(app)` page into a 500 for anyone whose session was revoked. Nothing would catch it. | Add an e2e (or integration) case: register in a guest context, delete its `auth_session` row (the e2e server shares `DATABASE_URL`), then open `/register` → form renders, status 200; open `/diary` → 307 to `/login?next=/diary`. |
| QLT-07 | Info | `src/lib/zod-form-resolver.ts:35-75` | Arch. v1.0.8 §7 "Form routes" rules 1-3 | Reviewed as the brief asked. One import in flight (`pending ??=`), success kept, failure cleared in the `catch` before any awaiting resolver resumes, a sync-throwing loader handled (`Promise.resolve().then(load)`), preload failures silent, fall-through returns raw values. Unit tests cover all of these. Two notes: (1) the retry is proven only with a mocked loader; whether the bundler's `import()` retries a failed chunk fetch is runtime behaviour that no test covers (impact is limited, since the server stays authoritative); (2) errors are keyed on `path[0]` only, which is fine for flat forms; a nested form would need the full path. | — | Optional: one e2e that aborts the schema chunk, submits invalid data and expects the server `fieldErrors` on the fields (rule 3 end to end). |
| QLT-08 | Info | `e2e/nut-15-qa-banner-cookie.spec.ts:188,195,272`; `nut-15-qa-keyboard-a11y.spec.ts:218`; `nut-15-app-shell-layout.spec.ts:160-188` | Brief | Checked, and strength is kept. `withoutSession(...)` still asserts the app sets no cookie of its own before the click, and the strict "loading the Diary sets no cookie at all" check (`nut-15-qa-routes.spec.ts:343-347`, `set-cookie` undefined) still runs with the session, so a session re-issue would still be caught. The scoped `clearCookies({ name })` calls clear only the cookie under test, which is the original intent. The `noCookie`/`fresh` controls rely on the `request` fixture carrying `storageState`, and they would fail loudly (not silently) if it did not. | — | Optional: in `banner-cookie:188`, also assert that the session cookie equals the one in `AUTH_STATE_PATH`, unchanged. |
| QLT-09 | Info | `src/server/services/auth-service.ts:77-92` | UX | The common-password check runs before the User ID lookup and both return early. Someone whose password is common and whose User ID is taken learns about the second problem only on the next submit. This is acceptable, since both are field errors and the server stays cheap. | — | None required. |
| QLT-10 | Info | `better-auth` `api/routes/sign-up.mjs:144,217` + `auth.ts:41` (`transaction: true`) | Cross-ref reviewer-performance | With `transaction: true`, Better Auth's `runWithTransaction` wraps the whole sign-up, so the Argon2id hash (19 MiB, t=2) runs while a pooled connection holds an open interactive transaction. That is required for atomicity (architecture §5.1), but under load or a Neon cold start it adds pool pressure and exposure to the Prisma interactive-transaction time limit. | — | For reviewer-performance to confirm. No change asked here. |

<details><summary>Detailed notes and code suggestions</summary>

### QLT-01: redirect on success handled as a failure
**Current** (`register-form.tsx:76-86`)
```tsx
async function onValid(values: RegisterInput): Promise<void> {
  setSummary(null);
  let result: Result<never> | undefined;
  try {
    result = await registerAction(values);
  } catch {
    result = undefined;
    setSummary("internal");
  }
```
**Suggested** (public API only. `unstable_rethrow` throws if and only if the error is a Next navigation error. Do not rethrow out of `onValid`: react-hook-form would pass it on to the `void`-ed submit promise and log an unhandled rejection.)
```tsx
import { unstable_rethrow } from "next/navigation";

/** True when the action "failed" only because it redirected: Next is already navigating. */
function isNavigation(error: unknown): boolean {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
}

const [leaving, setLeaving] = useState(false); // keeps the button busy until /diary renders
…
} catch (error) {
  if (isNavigation(error)) {
    setLeaving(true);
    return;
  }
  setSummary("internal");
}
…
<Button disabled={formState.isSubmitting || leaving} aria-busy={formState.isSubmitting || leaving}>
```
**Test that would catch it:** e2e happy path. Before clicking, install an observer with `page.addInitScript` / `page.evaluate`: a `MutationObserver` that records any `[data-slot="alert"][role="alert"]` added under `form`. After `toHaveURL(/diary/…)`, assert that the record is empty. Alternatively, move the outcome mapping (`Result | thrown error` → summary/focus) into a pure function and unit-test it with an error whose `digest` is `"NEXT_REDIRECT;push;/diary;307;"`.

### QLT-02: 500-path focus
**Suggested**
```tsx
// UX 4.4: after a server failure, focus lands on the (re-enabled) submit button.
useEffect(() => {
  if (summary === "internal" && !formState.isSubmitting) submitRef.current?.focus();
}, [summary, formState.isSubmitting]);
```
Then delete the line `if (code !== "CONFLICT") submitRef.current?.focus();` (line 103).
**Test:** in `nut-17-register.spec.ts:220-233`, submit with **Enter from the password field** (so focus does not start on the button) and add `await expect(page.getByRole("button", { name: t.submit })).toBeFocused();`. Add a second case for the `INTERNAL` Result, not a thrown one. For example, start the e2e server's register with the common-password file unavailable, or `route.fulfill` a recorded action response with code `INTERNAL`. If neither is practical, cover it with the pure-function unit test suggested for QLT-01.

</details>

## Issues for other roles
- **reviewer-performance:** QLT-10 (hash inside the interactive transaction).
- **reviewer-security:** cross-origin refusal of `registerAction` relies on Next's built-in Server Action origin check. `signUpEmail` is called without request headers, so Better Auth's `trustedOrigins` never applies to it. The e2e at `nut-17-auth-surface.spec.ts:123-153` covers the behaviour; the configuration is yours to judge.
- **qa-engineer / NUT-18 developer:** every e2e project shares one session (`e2e/global-setup.ts`). A NUT-18 logout spec must use its own context, or it will sign out every parallel spec.
