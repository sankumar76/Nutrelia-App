# Review Report — NUT-112 (DEF-025) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-112-global-setup-browser` (PR #90) |
| Commit reviewed | 7c62468 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

## Summary
The change is test harness only. It touches two files, `e2e/global-setup.ts` and the new `tests/e2e-harness/global-setup-browser.test.ts`. No application code, route, configuration, workflow or dependency changes. Global setup now launches the browser of the first project instead of always launching Chromium. The browser name comes from the checked-in Playwright config (`defaultBrowserType` from `devices[...]`), not from user input. Credentials, the saved state path and the fixtures are unchanged.

What I checked on the credentials and the saved session:
- **Credentials.** The setup user is still synthetic. `uniqueCredentials`: random hex User ID, `@example.test` email, the test-only `STRONG_PASSWORD`.
- **Saved session.** `AUTH_STATE_PATH` is `playwright/.auth/user.json`, which is git-ignored (`.gitignore:31`, confirmed with `git check-ignore`). The new unit test mocks every `launch` to reject, so it never reaches `storageState` and writes no file.

No findings above Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff review | `git diff origin/master...HEAD` (2 files, +97 / -3) | Harness only; no `src/`, config, workflow or IaC change |
| Secret scan (local) | gitleaks / trufflehog not installed; grep of the diff for `secret\|token\|passw\|api_key\|bearer\|PRIVATE KEY\|AKIA\|ghp_\|sk_\|postgres://` | No matches |
| Secret scan (CI) | `gh pr checks 90`, `security` job (Gitleaks + npm audit) | **pass** |
| Saved-state location | `git check-ignore -v playwright/.auth/user.json` | Ignored by `.gitignore:31` `playwright/.auth/`; nothing under `playwright/` is tracked |
| Dependency audit | No change to `package.json` or `package-lock.json` | Not affected; CI `npm audit` passed in the `security` job |
| SAST | semgrep / CodeQL CLI not installed | Manual review of the diff instead |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `e2e/global-setup.ts:20-21` | A03 / CWE-1321 (considered, not present) | The object-literal lookup `{ chromium, firefox, webkit }[browserName]` is keyed by `defaultBrowserType`. That value comes only from the checked-in `devices[...]` descriptors. `E2E_BROWSER` only filters project names. An unexpected value leaves zero projects, so line 19 throws before the lookup. | None: no untrusted input reaches the key, and the code fails closed. | None needed. |
| SEC-02 | Info | `.github/workflows/ci.yml:162-167` (not changed), `playwright.config.ts:32` | A02 / A09 | Before this change, Firefox and WebKit jobs stopped in global setup. Now their specs run. On failure the job uploads `playwright-report-<browser>` (7-day retention). With `trace: "retain-on-failure"` the traces can hold the setup user's session cookie. That is already true for the Chromium job. | Negligible: throwaway user, per-job `openssl rand` auth secret (masked), service-container database discarded with the runner. Same risk class as before. | None for this PR. |

## Issues for other roles
- none

## Tooling gaps
- gitleaks, trufflehog and semgrep are not installed locally. I relied on a grep of the diff and on the CI `security` job (Gitleaks + npm audit), which passed.
