# Review Report — NUT-16 (STORY-01.06) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `c58c952...feat/NUT-16-four-width-a11y` (PR #71) |
| Commit reviewed | `574836f` |
| Date | 2026-12-13 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
The diff changes only the test harness and the README: 15 files under `e2e/`, `tests/e2e-harness/` and `README.md`. It does not touch `src/`, configuration, `package.json` or `package-lock.json`. Nothing in the diff can reach a production build: `src/` imports nothing from `e2e/`, the test-only window globals (`__nutFocusStops`, `__nutTransitions`) are created inside test-time `page.evaluate` calls, and no flag or environment switch was added. axe needs no change to the CSP. `@axe-core/playwright` loads axe through Playwright's protocol-level `page.evaluate`, not a `<script>` tag. `bypassCSP` is not set anywhere. CI ran the axe specs on this commit against the production build and its strict nonce CSP (no `'unsafe-eval'`), and they passed. No secrets were found and no dependency changed. There are two hardening notes for the time the sign-in story (STORY-02.01) lands, and one data-hygiene note.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope of diff | `git diff --name-only c58c952 574836f` | Only `e2e/**`, `tests/e2e-harness/**` and `README.md`. **No product code, config, manifest or lockfile.** |
| Dependency audit | `npm audit --json` and `npm audit --omit=dev --json` | 0 vulnerabilities (prod and all). `package.json` and the lockfile are unchanged; `@axe-core/playwright` 4.14.1 / `axe-core` 4.14.1 were already pinned devDependencies |
| Secret scan (local) | gitleaks, trufflehog and semgrep are **not installed** locally. I grepped the diff instead for password, secret, token, api key, bearer, private key, `postgres://`, `re_`, `sk_` and `AKIA` | No hits |
| Secret scan, SAST, audit (CI) | `gh pr checks 71`: `security` job (Gitleaks action, `npm audit --audit-level=high`, Semgrep) | pass on `574836f` |
| CSP impact of axe | Read `node_modules/@axe-core/playwright/dist/index.js` (injection via `page.evaluate` / `frame.evaluate`), `src/lib/security-headers.ts`, `playwright.config.ts` | No `bypassCSP`; production CSP unchanged (`script-src 'self' 'nonce-…' 'strict-dynamic'`, no `'unsafe-eval'`). CI `e2e` job ran against the production build: `a11y.spec.ts` rows passed, 583 passed, 7 skipped (none from the new specs) |
| Leak into build | `grep` of `src/` and `next.config.ts` for imports of `e2e/` and test hooks (`__nut`, `E2E`, `isTest`) | None. The only `e2e/` mention in `src/` is a comment in `src/app/layout.tsx` |
| Artefact hygiene | `.gitignore`, `.github/workflows/ci.yml` | `test-results` and `playwright-report` are ignored. The report is uploaded only on failure, with 7-day retention |

## Findings
| ID | Severity | OWASP / CWE | File:line | Issue | Impact | Suggested fix |
|----|----------|-------------|-----------|-------|--------|---------------|
| SEC-01 | Minor | A01 / A07, CWE-1059 (incomplete documentation of a security-relevant fixture) | `README.md:149`, `e2e/routes.ts:13-17`, `e2e/support/registry.ts:12-15` | `auth: true` is documented as "opens the page signed in (the project's default context) … the one that carries the session". No context in `playwright.config.ts` carries a session, because sign-in does not exist yet (`src/app/(app)/layout.tsx:18`: "no session yet … until STORY-02.01"). The registry does not yet say how a signed-in state will be provided. | No exposure today. The risk comes when STORY-02.01 lands. The first developer who needs a session for these rows has no guidance, so a saved `storageState` JSON with a live session cookie, or a test user's password, could be committed to the repo or written into the README. The `finalPath` check fails closed when there is no session (a redirect to Log in fails the row), which is good. | Correct the wording now. For example: "`auth: true` marks a screen that will need a signed-in user; until STORY-02.01 these screens are open, and the row opens in the default context." Add one line to the README for the future. The session for `auth: true` rows will come from a Playwright setup project that signs in a seeded synthetic user, with the password taken from an env var. The saved state goes to `playwright/.auth/` (add it to `.gitignore`) and is never committed. The QA test idea is to assert that `git ls-files` contains no `*.auth*.json` / `storageState` file. |
| SEC-02 | Info | A01, CWE-862 | `e2e/support/registry.ts:12-15`, `e2e/routes.ts:17` | The registry already knows which screens are protected (`auth: true`), but nothing checks the reverse: that each protected row refuses a guest. | A registry-wide deny-by-default check would catch a new screen that forgets its auth guard. This is the most likely access-control regression once there are many screens. | Follow-up for STORY-02.01 (not this story): add one spec that opens every `auth: true` row with `storageState: { cookies: [], origins: [] }` and expects the redirect to Log in (or 401/404). Raise this with `solution-architect`/`scrum-master` as an AC on the sign-in story. |
| SEC-03 | Info | A09, CWE-532 | `e2e/a11y.spec.ts:31-50`, `e2e/support/axe.ts:44` | Every axe scan attaches the full `violations` JSON, and failures attach up to 140 chars of each offending node's HTML. The CI uploads `playwright-report` on failure, with traces on (`trace: "retain-on-failure"`). | Fine while screens show only placeholder data. Once signed-in screens render user content, a failing run could copy whatever the test user's page shows into a 7-day CI artefact. | Keep e2e users and fixtures synthetic (CLAUDE.md §6.7). No change needed now. Remind QA when the Diary renders real entries. |
| SEC-04 | Info (praise) | A05 / A08 | `e2e/support/axe.ts:10-27`, `README.md:164-165`, `e2e/routes.ts:61-63`, `e2e/support/registry.ts:34-48` | Good practice. axe runs over the whole page with no `disableRules`, `include` or `exclude`, and the README forbids silencing violations. The CSP was not weakened to make axe work. Faulty fixtures are built in-test with `setContent`, so no faulty route exists in the app or its build (AC-3). The registry rejects paths with a query or hash. `openRoute` checks the status and final path, so a redirect to Log in or a 500 is never scanned as the page. | — | — |

<details><summary>Detailed notes</summary>

### SEC-01
**Current** (`README.md:149`)
```
- `auth: true` opens the page signed in (the project's default context); `auth: false` opens it in a clean context with no cookies.
```
**Suggested**
```
- `auth: true` marks a screen that needs a signed-in user. Until sign-in exists (STORY-02.01) such screens are
  open and the row uses the default context; afterwards the session comes from a Playwright setup project that
  signs in a seeded test user (password from an env var) and saves its state under `playwright/.auth/`
  (git-ignored, never committed). `auth: false` opens the page in a clean context with no cookies.
```
Change the JSDoc at `e2e/routes.ts:13-14` to match.

### CSP verification (supports SEC-04)
`@axe-core/playwright` 4.14.1 calls `page.evaluate(this.script())` (dist line 254) and `frame.evaluate(...)` for iframes. These are protocol-level evaluations (CDP / Juggler / WebKit inspector) and are not subject to the page's `script-src`. axe-core does not use `eval` or `new Function`, so the production CSP (`'nonce-…' 'strict-dynamic'`, no `'unsafe-eval'`, verified by `e2e/nut-11-ac8-headers-extended.spec.ts:41`) is enough. CI confirms this: the axe rows passed against `npm run start` with `APP_ENV=ci`.
</details>

## Issues for other roles
- **solution-architect / scrum-master:** SEC-02. Add an AC to STORY-02.01: every `auth: true` registry row must deny a guest (redirect to Log in). It should run off the same `e2e/routes.ts` list.
- **reviewer-quality (cross-reference):** the "opens signed in" wording in SEC-01 is also a documentation-accuracy point. Please do not double-count it.

## Tooling gaps
- gitleaks, trufflehog and semgrep are not installed on this machine. Their results above come from the CI `security` job on `574836f`, plus a manual grep of the diff.
