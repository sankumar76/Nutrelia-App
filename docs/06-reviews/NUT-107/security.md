# Review Report — NUT-107 (STORY-02.12) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-107-required-field-convention` (PR #136) |
| Commit reviewed | `13daf60` (includes merges `ac720cc` with NUT-97 `08eb44b` and `13daf60` with NUT-115 `79e1209`) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
The change is presentation only: a static "All fields are required." paragraph, `aria-required="true"` on the
Register and Log in inputs, and removal of the R-1 test waiver. It adds no endpoint, server code, data flow,
dependency or trust boundary, so the threat model (architecture v1.0.25) needs no update. The NUT-97 merge in
`password-field.tsx` is resolved correctly: the locked password input stays natively `disabled`, the toggle and
submit stay locked, and the new markup is identical in every state, so it adds no account signal and leaves the
SEC-12 / D-057 residual exactly as accepted. Server validation (`src/actions/auth.ts`) is untouched.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...13daf60` | 18 files: 9 `src/components/auth` and `src/app/(auth)` UI files, 1 line in `en.json`, tests and e2e harness. No `src/actions`, `src/server`, `src/lib/contracts`, middleware, config or IaC change |
| Merge resolution | `git show --cc ac720cc -- src`, `git show --cc 13daf60 -- src` | `ac720cc`: one conflict in `password-field.tsx`; both prop sets and both attribute sets kept (`disabled={locked}` and `aria-required`). `13daf60`: no conflict in `src` |
| Server validation still authoritative | `git grep loginSchema\|registerSchema 13daf60 -- src` | `registerSchema.safeParse` at `src/actions/auth.ts:96`, `loginSchema.safeParse` at `src/actions/auth.ts:142`, unchanged by the PR |
| Secret scan | gitleaks, trufflehog: not installed. Grep of every added line for password/secret/token/API-key assignments, private-key headers, `postgres://`, `sk_`, `re_` keys | No matches. Tests render empty forms or test-authored static HTML; no credentials, no real personal data |
| Dependency audit | `git diff --name-only` for `package.json` / `package-lock.json` | No manifest change, so no new component to audit (`npm audit` not needed for this diff) |
| SAST | semgrep / CodeQL: not installed | Manual review of the full diff and of the changed files at `13daf60` |
| No builds or e2e | per brief | Not run; QA owns execution |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `src/components/auth/password-field.tsx:139-140`; `src/components/auth/login-form.tsx:38,42,59,67` | OWASP A04/A07, CWE-204; SEC-12 / D-057 | Lockout merge verified. While `lockId` is set the password input keeps `disabled={locked}` (139) and gets `aria-required` (140); the toggle and the submit stay `disabled`; the summary keeps `id={form.lockId}`. `AllFieldsRequired` (42) renders a constant string with no props from form or server state, and `aria-required` defaults to `true` whatever the outcome. The DOM delta between a known and an unknown identifier is therefore exactly what it was on `master`; no error copy changed (`en.json` gains only `Auth.allFieldsRequired`). Pinned by `src/components/auth/required-field.test.tsx` ("keeps aria-required on the natively disabled input while the log-in is locked"). | None. SEC-12 stays at its D-057 status and expiry; no new account signal. | None. Keep the lock test when NUT-219 (C72 silent cap) reworks the login form. |
| SEC-02 | Info | `src/components/auth/auth-text-field.tsx:74`; `src/components/auth/password-field.tsx:140`; `src/actions/auth.ts:96,142` | OWASP A04, CWE-602 | Client-side marking is additive only. The forms stay `noValidate`, the native `required` attribute is never used (tests assert it), and the server actions still parse every submission with the Zod schemas. A client that strips `aria-required` or posts directly to the action gains nothing. | None. | None. |
| SEC-03 | Info | `e2e/required-fields.spec.ts` (new `NOT_READABLE` fixtures); `e2e/support/forms.ts:52-80` | OWASP A03 (test code only) | `page.setContent` interpolates test-authored constant style strings into HTML, and `allRequiredLineProblems` runs `getComputedStyle` in the page. Both run only in the Playwright harness against fixed content, never on user input, and ship nothing to the app bundle. | None. | None. |

## Issues for other roles
- none

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE (Blocker 0, Critical 0, Major 0, Minor 0, Info 3)
- Artefacts written/updated: `docs/06-reviews/NUT-107/security.md`
- Tooling gaps: gitleaks, trufflehog, semgrep and CodeQL CLI not installed; manual review and grep used instead
- Recommended next agent: orchestrator — consolidate the NUT-107 review wave
