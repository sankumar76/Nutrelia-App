# Review Report — NUT-256 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `01f4dcf...53e1713` (PR #164, DEF-046) |
| Commit reviewed | 53e1713 |
| Date | 2026-12-24 |
| **Verdict** | APPROVE |

## Summary
This change only affects presentation. It adds a width bound (`and (max-width: 1023px)`) to one existing CSS media query that sets two design tokens (`--fs-input`, `--field-py`), updates the UX spec, and adds or updates unit and e2e tests. It touches no access control, data handling, server code, dependencies or configuration. No secrets or personal data were added. No security-relevant test was weakened.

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
| Diff scope | `git diff --stat 01f4dcf...53e1713`; merge base = 01f4dcf | 8 files: `src/app/globals.css`, `docs/03-ux/ux-spec.md`, 2 e2e specs, 4 Vitest files. Nothing in `src/` outside the stylesheet. |
| Secret scan | gitleaks / trufflehog **not installed**. Instead, a grep of the added lines for key, token, password, bearer, private-key, AWS/GitHub/Stripe/Resend key shapes, `postgres://`, e-mail addresses and 10-digit numbers | No secrets. The only hits are prose: "design token", "password" in old UX changelog text, and `@media` |
| Personal data in fixtures | Read the added e2e and unit test lines | None. The new DEF-046 e2e test opens `/login` and only focuses the identifier field. Nothing is typed and no account is used. |
| Dependencies / lockfile | Diff file list checked for `package*.json` | Not changed. No dependency audit needed for this diff. |
| CI / config | Diff file list checked for `.github/`, `playwright.config`, `vitest.config`, `next.config`, middleware, `prisma/`, `vercel`, `.env*` | None changed |
| Test-only code reaching production | Review of `src/app/globals.css` | Only the media condition and comments changed. No test hooks or flags. |
| Security-relevant tests (auth, axe, age gate) | Diff review | None touched. The existing `needsPointer` skip at `e2e/nut-115-field-text-landscape.spec.ts:99` is narrowed and gated on a coarse pointer. Skips are labelled `engine-limit` and never pass. |
| SAST | semgrep **not installed** | Not needed: there is no executable production code in the diff |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `src/app/globals.css:229` | OWASP A05 (no change) | The only production change is the media condition `(pointer: coarse) and (max-height: 500px) and (max-width: 1023px)` on `:root` token overrides. No `content:`, `url()`, imports or other security-relevant CSS. | None. Presentation only. | None |
| SEC-02 | Info | `e2e/nut-115-field-text-landscape.spec.ts:223` | Coding standards §5 (no real data in tests) | The new keyboard-state test drives `/login` with focus and viewport changes only. It types no credentials and creates no fixtures. | None. This is good practice. | None |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE (Blocker 0, Critical 0, Major 0, Minor 0, Info 2)
- Tooling gaps: gitleaks, trufflehog, semgrep not installed (a manual grep scan was used instead)
