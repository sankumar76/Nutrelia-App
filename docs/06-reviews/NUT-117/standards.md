# Review Report — NUT-117 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-117-email-verification` (PR #171, 93 files) |
| Commit reviewed | `277080706000fda417e618714a1f87a8fb710c81` |
| Date | 2026-12-27 |
| **Verdict** | **APPROVE WITH COMMENTS** (standards only; the story gate still waits on SEC-01) |

## Summary
Layering, strict typing, exhaustive switches, boundary validation, string resources and test structure follow the
standards. No added line carries a lint or type suppression, a TODO or debug output. The findings are reuse, size and
documentation items, all cheap to fix. The red CI `security` job is SEC-01 in `security.md` and is not counted here.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 7 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format, lint, type-check | CI `quality` job (`prettier --check`, `npm run lint`, `tsc --noEmit`, test, build) | Pass on PR #171 |
| Same, local | Not re-run (one heavy run at a time) | Developer's locked runs on `2770807`, per Dev Record |
| Suppressions, casts, debug code | grep over added lines | None outside tests |
| Function length (§1) | TypeScript AST over changed `src` files | STD-02 |
| CI `security` | `gh pr checks 171` | **Fail**: see SEC-01 |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | Minor | `src/components/auth/send-new-link-form.tsx:115-124` | §1 DRY; §10 Frontend "repeated patterns are reusable components" | The "Log in" line rebuilds `RegisterLoginLink` (same `href` and classes) and drops its `onMouseDown={keepFocusOnPress}`. The field above validates on blur (`:53`). | The DEF-021 pattern can return: the blur message moves the link and the first click is lost. Read from code, not reproduced in a browser (cross-ref reviewer-quality). | Rename `register-login-link.tsx` to a shared `AuthLoginLink` and use it in both forms. |
| STD-02 | Minor | `src/components/auth/verify-email-screen.tsx:55` (77 lines); `src/server/services/auth-service.ts:163` (58); `src/components/auth/resend-link.tsx:29` (49); `src/components/auth/send-new-link-form.tsx:82` (45) | §1: functions ≤ 40 lines, justify exceptions inline | Over the limit with no inline justification. | Harder to read and test. | Extract the per-state renders; move the `signUpEmail` call of `createAccount` into a helper (and declare `profile` after the early returns, `:169`); STD-01 and STD-03 shorten the other two. A one-line justification, as in `register-form.tsx`, is acceptable for the declarative switch. |
| STD-03 | Minor | `src/components/auth/resend-link.tsx:35-42`; `send-new-link-form.tsx:91-98` | §1 DRY | The destructive alert and the `rateLimited` / `internal` text choice are written twice. | The two can drift. | One `SendErrorAlert({ error, labels })` component. |
| STD-04 | Minor | `src/components/auth/use-resend.ts:9` | §1: no magic numbers | `* 1000`, while `MS_PER_SECOND` already exists in `resend-state.ts:7`. | Duplicate constant. | Export `MS_PER_SECOND` and use it. |
| STD-05 | Minor | `src/components/auth/email-template.tsx:5` | §2 intent-revealing names; architecture §10 (kebab-case file per component) | The file holds `SentenceWithEmail`. "Email template" reads as a mail template, next to `server/email/verification-mail.ts`. | Misleading in search and review. | Rename to `sentence-with-email.tsx`. |
| STD-06 | Minor | `README.md:69`, `README.md:208` | §8: update README when behaviour changes | `:69` gives `verify/<token row id>`; there is no token row and the code uses `verify/<SHA-256 of token>`. `:208` says the e2e session comes from registering through the form; it now also verifies in the database and logs in. | Stale guidance for the NUT-118 and NUT-171 authors. | `:69`: "such as `verify/<digest of the token>`". `:208`: "after registering, verifying and logging in a synthetic user". |
| STD-07 | Minor | `e2e/support/verification.ts:50-55` | §2, §3 | `isVerified` reads `app_user` through `withOutboxDb`; its counterpart `markEmailVerified` is in `support/db.ts`. | A user-table helper hides behind an outbox name. | Move `isVerified` to `db.ts` and use `withDb`. |
| STD-08 | Info | `tests/acceptance/nut-13/static-checks.test.ts:255` | §8 | "consistency report 8.30" is on `docs/NUT-1-status-sprint-02` (`0aa3329`), not on `master` or this branch. | The citation dangles until that branch merges. | Merge the docs branch before or with #171. There or in the Dev Record, note that the security view (16055) followed the ruling, which says none had been posted. |
| STD-09 | Info (praise) | PR #171 Dev Record | §6, §8 | The four approved deviations are well documented. Firefox locator: inline comment, #169, and role/name still asserted (`nut-117-banner.spec.ts`, `diary/[date]/page.test.tsx:88`). Redirect test: moved to `loginAction`, no-redirect asserted in `auth.test.ts:99-102`. Register mock: both flag values tested. `/dev/outbox` guard: exact one-file list with the ruling cited, plus a plain-anchor check. | — | None. |
| STD-10 | Info | architecture §10 source tree; commit `92c957d` body | §3; §9 | The tree lists `components/auth/` file by file and lacks this story's files, `config/verification.ts`, `verification-service.ts` and `mail-delivery.ts`. The commit body still says "Work in progress". | Tree drifts; the note could reach `master`. | solution-architect: update the tree. orchestrator: drop that paragraph from the squash message. |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 7, Info 3
- Cross-references: SEC-01 (CI Gitleaks); STD-01 for reviewer-quality
