# DEF-022: A `next` value whose dot segments collapse to `//host` passes the check and the browser leaves the site after log-in (open redirect)

| Field | Value |
|-------|-------|
| Story / AC | STORY-02.02 (NUT-18) / AC-5 (no open redirect: only a path on this site is ever followed), UX SCR-04; architecture §8 redirect rule |
| Severity | Sev-2 Major |
| Priority | P1 (fix in this PR; the G6 security review lists it as SEC-02, Major) |
| Type | Product |
| Status | Closed (verified fixed 2026-12-14) |
| Tracking | Jira NUT-95, GitHub issue #73 |
| Found by / date | qa-engineer, 2026-12-13 (independently of, and confirming, reviewer-security SEC-02, which was found by reading the source) |
| Build / commit | `5dccd71` on `feat/NUT-18-login-logout` (QA branch `qa/NUT-18-test-design`) |
| Environment | `next build && next start`, `APP_ENV=ci`, Chromium, Firefox and WebKit (Playwright 1.65.2), local PostgreSQL 17 |

## Steps to Reproduce
1. As a guest, open `http://localhost:<port>/login?next=/.//evil.example` (also `/%2e//evil.example`, `/%2E//evil.example`, `/..//evil.example`, `/%2e%2e//evil.example`, `/a/..//evil.example`, `/././/evil.example`, `/diary/..//evil.example`).
2. Log in with a valid User ID and password.
3. Watch the network: the browser requests `http://evil.example/` (the e2e run aborts that request with a route handler, so the page ends on a browser error page instead of the Diary).

Automated, three engines: `e2e/nut-18-qa-journey.spec.ts`, "DEF-022 next=... never leaves the site" (marked `test.fail` until fixed) and `tests/acceptance/nut-18/ac5-safe-redirect.test.ts`, "AC5-08 ... (DEF-022)" (`it.fails` until fixed).

## Expected Result
Only a same-site path is followed (AC-5): a value that is not a plain single-slash path is dropped and the person lands on today's Diary, never on another site. Whatever is sent in the redirect must not start with `//` after URL normalisation.

## Actual Result
`safeNextPath` (`src/lib/safe-next.ts`) refuses a value that starts with `//` or contains a backslash, then checks that `new URL(value, probeOrigin).origin` equals the probe origin. `/.//evil.example` starts with a single slash and stays on the origin when resolved, so it is accepted and returned unchanged. A URL parser removes the dot segment and leaves the pathname `//evil.example`. The Server Action redirect then hands that normalised path to the browser, which reads it as protocol-relative and navigates to `http://evil.example/`. A crafted link to the login page therefore sends a person to an attacker's site right after they typed their password (phishing).

Node's WHATWG parser confirms the normalisation (probe by QA): `/.//evil.example`, `/%2e//evil.example`, `/%2E//evil.example`, `/..//evil.example`, `/%2e%2e//evil.example`, `/a/..//evil.example`, `/././/evil.example` and `/diary/..//evil.example` all give origin `same-origin.invalid` and pathname `//evil.example`. By contrast `/%2Fevil.example`, `/.%2F/evil.example` and `/;/evil.example` keep a single leading slash and stay on the site in all three engines (recorded).

## Evidence
- Vitest (`ac5-safe-redirect.test.ts`): AC5-02 (50,000 random strings, origin oracle) passes because the origin never changes; the stricter AC5-08 oracle (pathname after normalisation must not start with `//`) fails for all eight values (written as `it.fails`: 8 expected failures).
- First full e2e run (all three engines): the case "same-site look-alikes that are real paths stay on the origin" failed with the aborted `evil.example` request (Chromium `net::ERR_FAILED`, Firefox `NS_ERROR_FAILURE`, WebKit "Blocked by Web Inspector"). The case was then split per value: `/.//evil.example`, `/%2e//evil.example`, `/..//evil.example` and `/a/..//evil.example` each leave the site in Chromium, Firefox and WebKit (12 of 12 expected failures fired; re-run of 2026-12-13); `/%2Fevil.example` and `/diary?x=1#a` stay on the site in all three.
- Reviewer-security report `docs/06-reviews/NUT-18/security.md`, SEC-02 (CWE-601), reached the same finding from the Next.js source (`location.assign` on the hard-navigation branch).

## Suspected Area
`src/lib/safe-next.ts`: `safeNextPath` / `postLoginPath` / `signedInTarget` / `loginPath`. Fix: normalise first (`const u = new URL(value, PROBE_ORIGIN)`, then `u.pathname + u.search + u.hash`), re-apply the single-slash and no-backslash checks to the NORMALISED path, and return the normalised value (or refuse). The same function feeds `/login`, `/register` and the action, so one fix covers every entry. Add the eight values to the developer's AC-5 table.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-13 | `3e5b53e` (`src/lib/safe-next.ts`), story head `0b5c117` |
| Regression test added | qa-engineer | 2026-12-13 | `ac5-safe-redirect.test.ts` AC5-08 (`it.fails`), `nut-18-qa-journey.spec.ts` DEF-022 cases (`test.fail`); both flip red when the fix lands, then remove the markers |
| Verified | qa-engineer | 2026-12-14 | markers removed (`cd4921f`); Vitest `ac5-safe-redirect.test.ts` 68/68; Playwright AC5-03 incl. the 4 DEF-022 cases 23/23 in Chromium, Firefox and WebKit, no off-site request recorded |
