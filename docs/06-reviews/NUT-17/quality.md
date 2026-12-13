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

---

## Round 2 (8dcf9e3)

| Field | Value |
|-------|-------|
| Review round | 2 (delta: `a0380cd..8dcf9e3`, the developer's commits 88be29b..bf16f33, 4c3cfeb, 399f9e6, 25553fa, e9d1154, 8dcf9e3 and the merge resolutions; the NUT-13 code that came in from master was not re-reviewed) |
| Date | 2026-12-13 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major; 3 new Minor, 1 new Info) |

### Checks run
| Check | Command | Result |
|-------|---------|--------|
| Unit + integration for the changed code (real Postgres) | `npx vitest run --maxWorkers=2 --coverage.enabled=false src/components/auth src/lib/safe-next.test.ts src/server/auth/origins.test.ts "src/app/(auth)/register/page.test.tsx" src/lib/password-strength.test.ts src/lib/contracts tests/integration/auth-register.test.ts src/actions/auth.test.ts` | **11 files, 201 tests passed**, 0 failed, 0 skipped (54 s) |
| Library behaviour checked at source | `next` 16.5.0 `server-action-reducer.js:244-272`; `react-hook-form` 7.92.0 `index.esm.mjs:3493-3504` (`handleSubmit`) | Evidence for QLT-01 and QLT-11 |
| e2e, build | not run (brief) | The e2e results quoted below come from the PR #63 Dev Record and were not re-run here |

### Prior findings
| ID | Sev (r1) | Status | Evidence (file:line at 8dcf9e3) |
|----|----------|--------|--------------------------------|
| QLT-01 | Major | **Resolved** | `register-outcome.ts:47-54` classifies the rejection with `unstable_rethrow` in a local try/catch. `:76-82` maps it to `navigating`, and `use-register-form.ts:78-81,109,130` sets `leaving`, so no summary is set and the button stays disabled and `aria-busy`. The redirect is not rethrown out of the submit handler, and that is correct. In Next 16.5 the reducer performs the SPA navigation itself and rejects the action promise only to inform the caller (`server-action-reducer.js:247-268`). A rethrow from an event handler never reaches `RedirectBoundary`; it would only become an unhandled rejection. Tests: `register-outcome.test.ts:14-41` (digest `NEXT_REDIRECT;push;/diary;307;` → navigating; network, plain, other-digest, string and `undefined` → not navigating). The e2e `nut-17-register.spec.ts:65-83` records every form alert with a `MutationObserver` across the client navigation and expects none. |
| QLT-02 | Major | **Resolved** | `use-register-form.ts:59-69`: the focus effect runs only after `isSubmitting` is false, so it targets the enabled button. The e2e `nut-17-register.spec.ts:240-257` submits with Enter from the password field (so focus does not start on the button) and asserts `toBeEnabled()` and `toBeFocused()` on the thrown path. The INTERNAL-Result path maps to the same `summary = "internal"` (`register-outcome.test.ts:72-79`), so it runs the same focus effect. A separate e2e for it is not needed. |
| QLT-03 | Minor | **Resolved** | `safe-next.ts:40-50` `signedInTarget` refuses `/register` and `/login`, with or without `?`, `#` or `/`, and does not catch `/registered`. Used at `register/page.tsx:69`. Tests: `safe-next.test.ts` (new block), `page.test.tsx:88-94`, e2e `nut-17-register.spec.ts:301-307`. |
| QLT-04 | Minor | **Resolved** | `nut-15-qa-routes.spec.ts:320-327`: `maxRedirects: 0`; every value except the 8 KB one must return 200 and so runs the content checks. The 8 KB value must not redirect to `/login`. The test is back to full strength. |
| QLT-05 | Minor | **Resolved** | `tests/integration/auth-register.test.ts:273-291`: the four losers must be exactly `username_taken` (User ID race) or exactly `account_conflict` (email race). Passed against real Postgres in this run. |
| QLT-06 | Minor | **Resolved** | `nut-17-register.spec.ts:319-337` with `e2e/support/db.ts:12-25`. It registers in a guest context, deletes the session row (asserts that exactly 1 row went), then checks `/register` 200 with the form and `/diary` 307 to `/login?next=/diary`. The validly signed, revoked cookie case is now covered end to end. |
| QLT-07..10 | Info | Unchanged | No action was asked. |

### DEF-019 fix: `onMouseDown` preventDefault (`register-form.tsx:13-15,66`)
Assessed against UX 0.9 §4.4 and WCAG 2.2. **No harm found.**
- **Keyboard:** Enter and Space never fire `mousedown`. The tab order and implicit submission are unchanged.
- **Touch and pen:** the compatibility `mousedown` is cancelled, so focus stays in the field. The on-screen keyboard stays up until the outcome moves focus: to the first invalid field (AC-2), the summary (conflict), the button (500) or the Diary. `click` still fires.
- **Assistive technology:** screen-reader activation (AXPress, doDefaultAction, or NVDA/JAWS synthesised clicks), voice control and switch access all deliver `click`. Where they also synthesise `mousedown`, focus stays put, and the §4.4 focus rules then place it. **2.5.2 Pointer Cancellation:** the down event now does nothing except suppress focus; the action still runs on release. **2.1.1:** no change.
- **Focus visible (2.4.7, 2.4.11):** the button has no `:active` styles (`ui/button.tsx:10-24`), so Firefox suppressing `:active` after a cancelled press changes nothing visually. After a mouse submit that ends in a 500, the scripted focus on the button shows the global 3 px ring, because browsers show `:focus-visible` on a scripted move from a text input. This matches the §4.4 rule "focus … on the submit button" and is an improvement.
- **Behaviour:** the last field's blur validation does not run on a mouse press. Submit validates every field, so no message is lost. While the button is busy, Enter in the field that keeps focus cannot submit again, because implicit submission is blocked when the default button is disabled (HTML spec). So the change introduces no duplicate submit.
- **Coverage:** the regression test is `e2e/nut-17-qa-pointer-shift.spec.ts:26-34`, which the Dev Record reports as passing. It was not re-run here. Not fixed: the same pointer-shift class still affects other targets below a field being left (QLT-12).

### WebKit skips of the signed-in banner checks (`nut-15-qa-banner-cookie.spec.ts:54,110,141`)
These are **justified, and they hide no product defect.** SEC-02 correctly makes every preview cookie `Secure` with the `__Secure-` prefix (`origins.ts:51`; test `origins.test.ts:54-63`). WebKit does not store a Secure cookie from `http://localhost`, so the http variant server cannot be signed in on WebKit. A real preview is HTTPS, where all three engines behave the same. The skips are narrow: 4 loop cases on `/diary` paths plus 2 tests. The banner itself still runs on WebKit on `/qa-missing-nut15` and `/dev/components`, and the shell layout without the banner still runs on WebKit. **What is lost:** WebKit coverage of the banner and signed-in shell together (header offset, menu and user card inside the window). There is no follow-up issue yet (QLT-13).

### New findings
| ID | Severity | File:line | Issue | Impact | Suggested fix and test |
|----|----------|-----------|-------|--------|-----------------|
| QLT-11 | Minor | `src/components/auth/use-register-form.ts:66` | The QLT-02 refactor moved the conflict focus into the effect. That effect also re-runs when `isSubmitting` changes. RHF sets `isSubmitting: true` synchronously in the submit event (`react-hook-form` `index.esm.mjs:3502-3504`). `setSummary(null)` comes only later, in `onValid`, after the async resolver. So on a **retry after an AC-6 conflict**, the effect sees the stale `summary === "conflict"` and moves focus back to the old alert. The alert then unmounts and focus drops to `body` while the request is in flight. Deduced from the code and library source; not seen in a browser (e2e was not run). | A screen-reader user who fixes the email and presses Create account again hears "We could not create your account…" re-read at once, as if the new attempt had already failed, then loses their place. End states stay correct (field, summary, button or Diary), so this is transient. It was a regression from round 1, where the conflict focus ran once in `onValid`. | Gate it like the 500 path: `if (summary === "conflict" && !submitting) summaryRef.current?.focus();`. Test: e2e, cause a conflict, then delay the next action request with `page.route` (as `nut-17-register-a11y.spec.ts:30-34`), fix the email and press Enter in it. While the request is in flight, assert that the Email field is still focused and that the alert is not. |
| QLT-12 | Minor | `src/app/(auth)/register/page.tsx:81-86`; `register-text-field.tsx:54,66` | DEF-019's cause, a field message that appears on blur and moves what is below it, remains for the other pointer targets. Pressing the **Log in** link, or the **label** of a later field, right after typing an invalid value loses the first click. DEF-019's "Actual result" already notes the label case. | This is a second-click annoyance for mouse users. It does not block anyone: the link takes focus on press in Chromium and Firefox, and the keyboard is unaffected. | Not for this story. QA should record it on DEF-019 (NUT-92) as a known residual, or open a follow-up issue. The structural fix (a reserved message row, or an overlay) needs UX because of AC4-07. |
| QLT-13 | Minor | `e2e/nut-15-qa-banner-cookie.spec.ts:27-32,54,110,141` | The WebKit skips are justified (see above), but the coverage they drop has no tracking item. The Dev Record suggests an HTTPS variant server, but no issue exists (open `follow-up` issues checked). | A WebKit-only regression in the banner-plus-shell layout would go unnoticed until the manual Safari pass on a real preview. | Open a `follow-up` issue (developer or QA): serve the variant server over HTTPS, or sign WebKit in with `route.fetch({ headers: { cookie } })` + `route.fulfill`, and remove the skips. Until then, keep the Safari check in QA's H-01..H-06 preview pass. |
| QLT-14 | Info | `src/components/auth/register-outcome.ts:81` | `result.ok` maps to `navigating`. This cannot happen (`registerAction` returns `Result<never>` and redirects on success). If it ever did, the form would stay busy with no navigation. | None today. | Optional: map `ok` to `internal`, or comment why `navigating` is chosen. |

### Hand-off counts (round 2)
Prior findings: 6 of 6 resolved (QLT-01..06). New findings: Blocker 0 · Critical 0 · Major 0 · Minor 3 (QLT-11..13) · Info 1 (QLT-14). Verdict: **APPROVE WITH COMMENTS**. QLT-11 is a one-line fix, and the developer should take it if a further pass happens for any other reason.
