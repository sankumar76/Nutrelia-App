# Review Report — NUT-117 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-117-email-verification` (PR #171) |
| Commit reviewed | `277080706000fda417e618714a1f87a8fb710c81` |
| Date | 2026-12-27 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary

No performance blocker. The new paths use a bounded number of indexed statements, the schema does not change, the
mail leaves the request path through `after()`, and every measured route stays under the 204,800 B JS budget.
The one item to act on is that the new `/verify-email` route has no budget figure and no budget test.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 6 |

## Checks Run

No build, test or benchmark was run for this review. My queued gzip measurement was withdrawn while it waited for
`build-lock-3`; the figures below come from logs of runs already made.

| Check | Source | Result |
|-------|--------|--------|
| First-load JS, this head | `n117-e2e-final.log`, test G-03 (chromium, gzip 9) | `/login` 201,907 B · `/register` 203,089 B · `/more` 180,216 B · `/diary/<today>` 182,729 B |
| Same test without NUT-117 | QA and developer logs, 2026-12-22 to 27 (stable) | `/login` 202,039 B · `/register` 202,993 B · `/more` and `/diary` 180,631 B |
| Zod in first-load chunks | read of `.next` built after the head commit | `_zod` only in `/dev/components` chunks |
| Query plans | not run (no test database in the brief) | index use judged from `schema.prisma` |

## Findings

| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `e2e/nut-18-qa-shell.spec.ts:366-371`; `src/app/(auth)/verify-email/page.tsx:19` | NFR-01; coding standards §7 (≤ 200 KiB per route); architecture §7 "Enforcement" | The new `/verify-email` route is in no budget test (G-03, G-05), and the PR states no per-route figure. | Estimate from raw chunk sizes (722,277 B total, 2,836 B less than `/register`): about 202,000 B, so under 3 KB of headroom. A later client change could pass the budget with CI green. | Add `["/verify-email", await firstLoad(guest.request, "/verify-email")]` to the G-03 rows and state all route figures in the PR. |
| PRF-02 | Info | `src/components/auth/register-screen.tsx:30`; `src/app/(auth)/register/page.tsx:93` | NFR-01; §7 "Form routes" gate treatment (190–200 KiB is Info) | `/register` is **203,089 B (198.3 KiB)**, +96 B. Headroom is 1,711 B. `/login` is 197.2 KiB (−132 B). | Within budget. The next client change on `/register` can reach the Major line. | None in this PR. Refer to the architect again before the next story that adds client code there (#47, `scripts/check-js-budget.ts` #35). |
| PRF-03 | Info | `src/components/auth/unverified-banner.tsx:34`; `src/app/(app)/diary/[date]/page.tsx:53` | NFR-01 (Diary) | The banner's `ResendLink` chunk (5,698 B raw) is in the first-load list of `/diary/[date]` for everyone, verified users included, who never see it. | Diary 180,631 → **182,729 B** (+2,098 B; 178.4 KiB). About 10 ms of transfer at 1.6 Mbps (estimate). Under the 190 KiB planning line. | Accept for now. Load the control lazily from a client wrapper only if the Diary nears 190 KiB. |
| PRF-04 | Info (owner: solution-architect) | `src/server/services/throttle.ts:349-352` | NFR-12 (Neon compute and storage) | A resend refused on the `IP` key still writes and counts the `EMAIL` row: 5 statements and 2 rows kept 24 h per refused call, with no sign-in. | Only under abuse. Estimate at a steady 1 request/s: about 170,000 rows and 40 MB a day; at 10/s about 400 MB, against the 700 MB storage trigger. | With the SEC-02 change, stop after a tripped `IP` key, as STORY-02.04 does for log-in. It depends only on the caller's address, so it reveals nothing. |
| PRF-05 | Info | `src/components/auth/verify-email-screen.tsx:120`; `lazy-check-email.tsx:21` | NFR-01 profile (slow 4G) | `/verify-email` does not preload the Check your email chunk, and the Suspense fallback is `null`. | After "Send a new link" the content area is blank for one extra request (about 150–200 ms, estimate). | Call `usePreloadCheckEmail()` in `SendNewLinkForm`. |
| PRF-06 | Info | `src/components/auth/use-document-title.ts:15-19` | INP (§7) | `apply` sets the title from inside a `MutationObserver` on `head`. `document.title` collapses whitespace when read, so a title with a double or trailing space would never compare equal and would loop, freezing the tab. | Latent: the current English titles are safe. A later translation could trigger it. | After `document.title = title`, call `observer.takeRecords()` (create the observer before the first `apply`). |
| PRF-07 | Info (owner: product-manager) | `docs/02-product/prd.md` NFR-01, NFR-11 | PRD gap | No latency target for sign-up, log-in, verify or resend. Resend always takes at least 500 ms (the library's floor, by design, architecture §8 rule 3). | I assumed the 300 ms budget in §7 covers the Diary and food search only. Under another reading, resend would miss it by design. | State the target for account actions, or say they are excluded. |

## Database cost (no finding)

| Path | Statements in the request | Indexes |
|------|---------------------------|---------|
| Resend, guest | 6: purge `DELETE`, 2 `INSERT`, 2 capped `COUNT`, 1 user read by email. A signed-in caller adds the session read. | `idx_auth_attempt_attempted_at`, `idx_auth_attempt_action_key_type_key_hash_attempted_at`, `uq_app_user_email` |
| Verify | 0 for a malformed, forged or expired token; 1 read and 1 update on success; 1 read on replay | `uq_app_user_email`; no token table (stateless JWT) |
| Sign-up | Throttle as in NUT-97; one `INSERT` fewer (no session). An existing email now costs one Argon2id hash, bounded by the sign-up throttle. | unchanged |
| Log-in | unchanged | unchanged |
| Mail | none with Resend; on the outbox, 1 `INSERT` and 1 purge after the response | `idx_email_outbox_created_at_id` |

For the SEC-02 fix (not repeated here): a second window needs no migration. Insert one row per key and count it once
per window with `take: limit + 1`; the existing index serves both. A window longer than 24 h would be cut short by
the purge (`ATTEMPT_RETENTION_SECONDS`, `src/config/rate-limits.ts:84`).

## NFR impact

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (route JS, Diary) | Low. All measured routes under budget; `/register` and `/login` close to it | PRF-01, PRF-02, PRF-03, PRF-05 |
| NFR-12 (capacity, free tier) | Low at expected load | PRF-04 |
| NFR-16 (provider acceptance ≤ 60 s) | Low. Sent right after the response, 10 s provider timeout, no retry by design | — |
| Cold start (≤ 3 s, §7) | Low, not measured. No new dependency or migration | — |
| INP (§7) | Latent only | PRF-06 |
| Account action latency | Not quantified | PRF-07 |
