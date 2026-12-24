# Review Report — NUT-255 (with NUT-96) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `01f4dcf...4bf4290` (PR #165, DEF-045, DEF-023) |
| Commit reviewed | 4bf4290 |
| Date | 2026-12-24 |
| **Verdict** | APPROVE |

## Summary
This change touches tests only. Five Playwright specs gain `test.slow()`, which triples the per-test timeout. One AC10 loop is split into one test per theme and path. No production code, dependency, lockfile, CI or config file changed. The security-relevant specs (login axe, login-page axe across widths, age gate) keep every assertion and their `expect` timeouts. Only the overall test time budget grows. No secrets or personal data were added.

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
| Diff scope | `git diff --stat 01f4dcf...4bf4290`; merge base = 01f4dcf | 5 files, all under `e2e/`; +33 / -4 lines |
| Secret scan | gitleaks / trufflehog **not installed**. Instead, the same grep of the added lines for key, token, password, bearer and private-key shapes, connection strings, e-mail addresses and phone-length numbers | No hits |
| Personal data in fixtures | Read every added line | None. Comments and `test.slow()` calls only. |
| Dependencies / lockfile | Diff file list | Not changed. No audit needed. |
| CI / config | Diff file list (`playwright.config.ts` retries and timeouts, `.github/`, etc.) | Not changed. The global timeout and retries (`retries: CI ? 1 : 0`) are unchanged. |
| Weakening of tests | Counted `expect(`/`toBe`/`toEqual` in the 5 specs at base and head; listed removed lines; grep for `skip`/`fixme`/`fail`/`.only`/`retries`/`setTimeout` in the diff | 243 assertions before and 243 after. The only removed lines are the old AC10 loop wrapper. No skip, fixme, only or retry was added. |
| `test.slow()` semantics | Playwright docs (Context7, `/websites/playwright_dev`) | Triples the test timeout. It is allowed in `beforeEach` and not allowed in `beforeAll`/`afterAll`, and every use here is in a `beforeEach` or a test body. Assertion (`expect`) timeouts are not changed. |
| Test-only code reaching production | Diff scope | Not applicable: no `src/` change |
| SAST | semgrep **not installed** | Not needed: test-only diff |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `e2e/nut-18-login-a11y.spec.ts:148`, `e2e/nut-18-qa-shell.spec.ts:236` | Accessibility and auth evidence | The login axe tests (with and without errors, wrong credentials, password shown) get only a longer time budget. The `violations` assertions are unchanged. | No weakening | None |
| SEC-02 | Info | `e2e/nut-19-qa-age-gate.spec.ts:32` | Age gate (under-18 block) | `test.slow()` applies to the whole file through `beforeEach`. Every age-gate assertion is unchanged, and each test still fails on a hang, now after 90 s instead of 30 s. | No weakening. A 90 s budget could hide a slow registration path, but that is a performance concern for `reviewer-performance` and QA, not a security one. | None for security. If the WebKit flake is fixed later, consider scoping it with `test.slow(({ browserName }) => browserName === "webkit", "…")`. |
| SEC-03 | Info | `e2e/nut-15-qa-no-sideways-scroll.spec.ts:34` | AC10 coverage | The single per-theme test over three paths is split into one test per theme and path (3 x 3). The same widths and the same `noSidewaysScroll` assertion remain, and `/qa-missing-nut15` is an existing test-only URL. | Coverage unchanged, failures easier to isolate | None |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE (Blocker 0, Critical 0, Major 0, Minor 0, Info 3)
- Tooling gaps: gitleaks, trufflehog, semgrep not installed (a manual grep scan was used instead)
