# Review Report — NUT-16 (STORY-01.06) — Security, round 2 (delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (delta since round 1 head `574836f`) |
| Base…branch | `4ea7415...ab170da` (PR #71, draft) |
| Commit reviewed | `ab170da` |
| Date | 2026-12-14 |
| **Verdict** | APPROVE |

## Prior findings
| ID | Round 1 | Status | Evidence |
|----|---------|--------|----------|
| SEC-01 | Minor | **Fixed** | `README.md` "Adding a screen to the matrix": `auth: true` now says the session comes from `e2e/global-setup.ts`, which registers a synthetic user through the form and saves the state to the git-ignored `playwright/.auth/` ("no real account, no committed credential"). `.gitignore:31` has `playwright/.auth/`. `git ls-files` lists no `*auth*.json` or storageState file. |
| SEC-02 | Info | **Done** | `e2e/signed-out.spec.ts` + `e2e/support/guest.ts`. Every `ROUTES` row with `auth: true` (Diary, Diary bad date, More) is requested with `GUEST_STATE` (no cookies) and `maxRedirects: 0`. The spec expects exactly `307` and `Location: /login?next=<path>`. A guard on the row count stops the loop from passing when there are no rows. Two negative tests prove the check can fail: a public path (`/api/live`) and a redirect to somewhere other than Log in (`/`). The check uses plain HTTP, so a guest cannot pass it by client-side rendering. |
| SEC-03 | Info | Still applies (no action) | `/more` and the Diary now render the synthetic user's card. The e2e user stays synthetic, so a failure artefact holds no real data. |
| SEC-04 | Info (praise) | Still holds | No `disableRules`, `exclude` or `bypassCSP` was added. |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope | `git diff --name-only 4ea7415...ab170da` | `e2e/**`, `tests/e2e-harness/**`, `playwright.config.ts`, `.github/workflows/ci.yml`, `README.md`, `docs/06-reviews/NUT-16/**`. **No `src/`**, and no `package.json`, lockfile, `next.config` or `.env*` change. |
| CI workflow | `git diff ... -- .github/workflows/ci.yml`; `grep permissions\|uses:` | Top-level `permissions: contents: read` is unchanged, and no job-level permission was added. Every action is still pinned to a full SHA. The new matrix values are fixed literals (`chromium`, `firefox`, `webkit`), chosen by `github.event_name`. They reach the shell only through the `E2E_BROWSER` env var and are quoted (`"$E2E_BROWSER"`), so the run script has no `${{ }}` interpolation. The failure artefact is renamed per browser and still uploads only on failure, with 7-day retention. No secrets are used. |
| Playwright config | diff of `playwright.config.ts` | Only a project filter on `E2E_BROWSER` was added. `storageState: AUTH_STATE_PATH` is unchanged, and `bypassCSP` does not appear. |
| Secret scan | gitleaks/trufflehog are not installed locally. I grepped the added lines (docs excluded) for password, secret, token, api key, bearer, private key, `postgres://`, `re_`, `sk_` and `AKIA`. | Hits are form labels and `storageState` names only. No secret. CI `security` job (Gitleaks, `npm audit --audit-level=high`, Semgrep) **passed** on `ab170da`. |
| Dependency audit | n/a | No manifest or lockfile change. |
| CI e2e on head | `gh pr checks 71` | `quality` was still pending when I checked, so the e2e result for `signed-out.spec.ts` on `ab170da` is **not yet observed**. The orchestrator confirms it at the story gate. |

## Findings
No new findings. The delta adds only test code (registry rows, a guest deny check, a required-fields check, keyboard and motion helpers), a refactor that moves `WIDTHS`/`DIARY_PATH`, the per-browser CI matrix, and README text.

## Hand-off note
Open: 0 Blocker, 0 Critical, 0 Major, 0 Minor. One Info item (SEC-03) carries forward with no action needed.
