# NUT-117 — Consolidated review, round 1

PR #171 · head `277080706000fda417e618714a1f87a8fb710c81` · branch `feat/NUT-117-email-verification`
Reports: [standards](standards.md) (7c9af78) · [performance](performance.md) (d7ea98d) · [security](security.md) (dea4031) · [quality](quality.md) (5e517a5)

| Reviewer | Verdict | Blocker | Critical | Major | Minor | Info |
|---|---|---|---|---|---|---|
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 7 | 3 |
| performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 6 |
| security | REQUEST CHANGES | 0 | 0 | 1 | 3 | 3 |
| quality | REQUEST CHANGES | 0 | 0 | 1 | 4 | 3 |

Story gate is **not** passable as is: 2 open Majors (SEC-01, QLT-01). QA verification has not run yet; it runs on the fixed head together with the re-reviews.

## Fix list for the developer (one pass)

Sorted by severity. Each item names the finding it closes.

| # | Sev | Finding | Fix |
|---|---|---|---|
| F1 | Major | SEC-01 | Replace the JWT-shaped fixture in `src/server/email/verification-mail.test.ts:12` with a value not shaped like a JWT. Add the fingerprint `92c957df9eb3dcbb16137183d6d98251e3d06c46:src/server/email/verification-mail.test.ts:jwt:12` to `.gitleaksignore` (the old commit stays in history). Confirm on the PR that Gitleaks, npm audit and Semgrep all **ran** and passed. |
| F2 | Major | QLT-01 | Diary banner: rate-limit and failure messages go in the banner's single polite `role="status"` region (AC-10, ux-spec 4.9.1). Give `ResendLink` an option (e.g. `messages="status"`) used by `unverified-banner.tsx`; Check your email keeps its alert (ux-spec 4.8.2). Add a test for both modes. Do not reword AC-10. |
| F3 | Minor | D-086 guard + QLT-04 + SEC-02 (part) | Add a test that fails if any exported `ActionLimits` has two rules with the same `keyType` (D-086). Extend the retention invariant in `src/config/rate-limits.test.ts:65-69` to the resend limits. Do **not** add the daily cap or change `recordAndCount`; that is #172 / NUT-260. |
| F4 | Minor | QLT-02 | Tests for AC-3: the 300 ms delay and "Checking your link..." state, focus on the result H1, retry after a fault, the stale-answer drop, and a link pasted into the same tab (`use-verify-link.ts`, `use-fragment-token.ts`). |
| F5 | Minor | QLT-03 | Test that the existing-email sign-up path runs the password hash (AC-1). |
| F6 | Minor | QLT-05 | On "Send a new link", a signed-in unverified visitor: the next screen must name the address the mail actually goes to (the session address, AC-6 session-email rule), not the typed one. Add a test. |
| F7 | Minor | STD-01 | Reuse `RegisterLoginLink` for the "Log in" line in `send-new-link-form.tsx:115-124` (keeps `keepFocusOnPress`, DEF-021). |
| F8 | Minor | STD-03 | One shared send-error alert component for `resend-link.tsx` and `send-new-link-form.tsx` (do together with F2). |
| F9 | Minor | STD-04 | Export and use `MS_PER_SECOND` in `use-resend.ts:9`. |
| F10 | Minor | STD-02 | Split the four functions over 40 lines (`verify-email-screen.tsx:55`, `auth-service.ts:163`, `resend-link.tsx:29`, `send-new-link-form.tsx:82`). No behaviour change. |
| F11 | Minor | STD-05 | Rename `email-template.tsx` to match `SentenceWithEmail` (kebab-case). |
| F12 | Minor | STD-06 | README `:69` (`verify/<SHA-256 of token>`) and `:208` corrected. |
| F13 | Minor | STD-07 | Move `isVerified` from `e2e/support/verification.ts` to `e2e/support/db.ts`. |
| F14 | Minor | PRF-01 | Add `/verify-email` to the first-load JS budget test (`e2e/nut-18-qa-shell.spec.ts`, G-03/G-05). It must stay ≤ 200 KiB. |

Info items need no code change. PRF-05 and PRF-06 may be done if trivial; say so in the Dev Record.

## Outcome of the three automated-scan findings (coordinator, 2026-12-27)

None is dropped. Each has a fix or a recorded ruling:

| Scan finding | Review ID | Outcome |
|---|---|---|
| 1. Account pre-hijacking | SEC-07 (Minor) | Ruled **D-086 / D-087**: follow-up #173 and story **NUT-261** (C127, option (b) "log in to finish"). Hard stop: on master before HS-6 lifts or G8; becomes Major and blocking at the C122 trigger unless master re-rules. Not fixed in NUT-117. |
| 2. Account enumeration, uniform-response bypass | SEC-04 (Info) | Covered by **D-085** (#167 accepted as a Minor residual under HS-6). AC-1 unchanged; PO note added. No code change. |
| 3. No cumulative resend limit + `recordAndCount` keys.find defect | SEC-02 (Minor) | Ruled **D-086 / D-087**: daily caps and the one-rule-per-key-type fix go to #172 / **NUT-260** (hard stop C125). In NUT-117 now: the guard test (F3). Counting refused requests accepted under HS-6 (D-087 (3)). |

## Not for the developer (routed)

| Finding | Owner | Route |
|---|---|---|
| SEC-03 log events | developer, later | #166 |
| STD-08 dangling §8.30 citation | orchestrator | Resolves when docs PR #153 merges |
| STD-10 source tree, commit body | solution-architect | Arch §10 update (queued) |
| PRF-04 IP-refused write cost | solution-architect | With NUT-260 (#172) |
| PRF-07 no latency NFR | product-manager | PRD follow-up |
| QLT-06 refused press counted | — | Accepted, D-087 (3) |
| PRF-02, PRF-03, SEC-05, SEC-06, STD-09, QLT-07, QLT-08 | — | Info / praise, no action |

## Re-review plan

After the fix pass: **security** (F1) and **quality** (F2–F6) re-review the delta; standards and performance approved and are not re-run. QA verifies all ACs on the new head with the full regression. Loop 1 of 3.
