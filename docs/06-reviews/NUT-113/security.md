# Review Report — NUT-113 (DEF-026, fix-forward under D-036) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-113-webkit-date-focus-ring` (PR #92) |
| Commit reviewed | 7f729c7 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

## Summary
There are four files: one CSS rule in `src/app/globals.css`, the e2e focus recorder (`e2e/support/keyboard.ts`), one e2e fixture (`e2e/keyboard.spec.ts`) and a unit pin test. No route, middleware, CSP or security-header builder, workflow, IaC or dependency changes. The only production change is a static selector, `input[type="date"]:focus-within`, with the same outline as `:focus-visible`. It ships inside the bundled stylesheet, which is served from `'self'`, so it does not touch the ADR-007 posture (`style-src 'self' 'nonce-…'` plus `style-src-attr 'unsafe-inline'`). No findings above Info.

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
| Diff review | `git diff origin/master...HEAD` (4 files, +57 / -6) | `src/` change is CSS only; `src/lib/security-headers.ts` and its test are unchanged |
| CSP / ADR-007 | Read `docs/04-architecture/adr/ADR-007-csp-style-src-attr.md` and the `style-src` assertions in `src/lib/security-headers.test.ts` | No directive changes. The new rule is in the global stylesheet, not an inline `<style>` or `style=` attribute |
| Test-code isolation | `grep -rn "e2e/\|nutKeyboard" src` | No import from `src/` (one comment only). `window.nutKeyboard` exists only in Playwright pages through `page.evaluate` |
| Secret scan (local) | gitleaks / trufflehog not installed; grep of the diff for `secret\|token\|password\|api_key\|bearer\|PRIVATE KEY\|AKIA\|sk_\|ghp_\|postgres://` | No matches |
| Secret scan + audit (CI) | `gh pr checks 92`, `security` job (Gitleaks + npm audit) | **pass** (`quality` still pending when I checked) |
| Dependency audit | No change to `package.json` or `package-lock.json` | Not affected; CI `npm audit` passed |
| SAST | semgrep / CodeQL CLI not installed | Manual review of the diff instead |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `e2e/keyboard.spec.ts:169-173` | A03 / CWE-79 (considered, not present); ADR-007 | The negative fixture adds a second inline `<style>` through `page.setContent`. This follows the existing `FIXTURE_FOCUS_STYLE` pattern. The string is a constant literal with no interpolated input. It loads into Playwright's `about:blank` document, which has no app CSP, so it neither tests nor weakens the production `style-src`. | None. Test-only markup, no untrusted data. | None needed. |
| SEC-02 | Info | `e2e/support/keyboard.ts:111-140`, `179-182` | A08 (considered, not present) | `reconcile()` reads `document.activeElement` and appends to the in-page `stops` array. It has no `eval`, network calls, storage access or reading of form values. Only labels, ring state and the control type are recorded. The helper is installed with `page.evaluate` (not `addInitScript`), so it stays in the test browser. | None. | None needed. |

## Issues for other roles
- none

## Tooling gaps
- gitleaks, trufflehog and semgrep are not installed locally. I relied on a grep of the diff and on the CI `security` job (Gitleaks + npm audit), which passed.
