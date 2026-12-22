# Review Report — NUT-115 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-115-field-text-16px` (PR #117) |
| Commit reviewed | 7e3fd16 |
| Date | 2026-12-16 |
| **Verdict** | APPROVE |

## Summary
This change touches presentation only: one token (`--fs-input`), one padding token (`--field-py`), one `@utility field-text` in `globals.css`, and a class swap in `Input`. No route, server code, auth flow, header, CSP, dependency or input attribute changes. The viewport export is unchanged and still allows user zoom, and a new e2e test now pins that. There are no exploitable or defence-in-depth issues. The four Info notes below record what was checked.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...7e3fd16` | 12 files: `globals.css`, `input.tsx`, plus tests and e2e. No `package.json`, lockfile, `next.config`, `src/proxy.ts`, `src/lib/security-headers.ts` or `src/components/auth/**` |
| `password-field.tsx` / auth components untouched | `git diff --name-only origin/master...7e3fd16 -- src/components/auth` | empty: no overlap with PR #100 (NUT-97) |
| Dependency audit (A06) | n/a | No dependency or lockfile change, so the audit result equals `master`'s. Not re-run, to save memory |
| Secret scan (A02 / CWE-798) | gitleaks, trufflehog and semgrep are **not installed**. Ran a manual grep of the full diff for key, secret, token, bearer, `sk_`/`pk_`, `AKIA`, PEM headers, `postgres://`, `DATABASE_URL`, `RESEND`, `AUTH_SECRET` | No secrets. The only matches were test identifiers, for example `tokens` (CSS tokens) |
| Viewport meta | `git show 7e3fd16:src/app/layout.tsx` | `{ width: "device-width", initialScale: 1, viewportFit: "cover" }`: unchanged, no `maximum-scale` or `user-scalable` |
| CSP impact | Read `src/lib/security-headers.ts` at 7e3fd16 and architecture §8 "CSP style rule" (ADR-007) | The new CSS is compiled into the `'self'` stylesheet. No `style=` attribute, `<style>` element or nonce use is added |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `src/components/ui/input.tsx:10-19` | A07 / credential autofill; NFR-03 | Only `className` changes (`text-sm py-2` becomes `field-text`). `type={type}`, `data-slot` and the `{...props}` spread (which carries `name` and `autoComplete` from `AuthTextField` and `PasswordField`) are byte-identical. | None. Password managers and autofill (`username`, `new-password`, `current-password`) behave as before, and the password masking and reveal path is unchanged. | None |
| SEC-02 | Info | `src/app/layout.tsx:29` (unchanged); `e2e/nut-115-field-text.spec.ts:337` "AC-7" | A05 (configuration) / WCAG 1.4.4 | The story fixes iOS focus zoom with a 16 px font rather than `maximum-scale=1` or `user-scalable=no`. The new AC-7 test fails if `maximum-scale`, `minimum-scale` or `user-scalable` ever appears in the viewport meta. | Positive: it guards against a later "fix" that disables zoom. | None |
| SEC-03 | Info | `src/app/globals.css:73-81, 213-230, 353-362` | A05 / CSP (NFR-03, ADR-007) | The new rules are custom properties, an `@media (pointer: coarse) and (max-height: 500px)` block and an `@utility`. All are static and build-time, with no user-controlled value and no `url()` or `@import`. Production `style-src 'self' 'nonce-…'` is unaffected, and `style-src-attr` gains no new use. | None. The CSP is not relaxed. | None |
| SEC-04 | Info | `e2e/nut-115-field-text.spec.ts:70-77` | Architecture §13 e2e secret-free rule (SEC-09); CLAUDE.md §6.7 | Typed fixtures are synthetic: `qa115`, `qa115@example.test` (the RFC 2606 reserved TLD), DOB `1990-01-01`, password `Qa115-passw0rd`. They are typed but never submitted: empty submits stop at client-side validation, and the context is `GUEST_STATE`. The placeholder injected via `setAttribute` is a literal string in the test's own page. | No real personal data and no credentials. No account is created in a shared database. | None |

## Issues for other roles
- **Tooling gap (orchestrator / housekeeper):** gitleaks, trufflehog and semgrep are not on this machine's PATH, so the CI scans (NFR-03) are the only automated secret and SAST check for this PR. Confirm that the CI `quality` run 49745081137 includes them.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE**. Blocker 0, Critical 0, Major 0, Minor 0, Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-115/security.md`
- Jira / GitHub updates: Jira NUT-115 comment (summary). No PR post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate with the other three reviews and QA for the story gate
