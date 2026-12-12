# Review Report — NUT-13 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...feat/NUT-13-email-transport` (PR #48) |
| Commit reviewed | a1ae8417426e3eb536988efda7c1be169aab80cd |
| Date | 2026-12-12 |
| **Verdict** | **REQUEST CHANGES** (one open Major, PRF-01) |

## Summary
The database design is sound: one composite index `(created_at DESC, id DESC)` serves both the newest-100 page query and the retention range delete, the migration only creates a new table, and every write is a single statement. The send path is correct for the architecture's NFR-16 design (synchronous in the action, 10 s timeout, no work on page-render paths, SDK loaded lazily). Bundle impact on product routes is nil: `/` is 146.9 KB gzip, identical to the NUT-14 baseline, and the new `table` component is in the `/dev/outbox` chunk set only. One real problem: the link-detection helper used by the mailbox page is quadratic on a long run of `)` and can block the server for seconds (PRF-01); it is made reachable by the missing size cap on the message body (PRF-02).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Production build of the reviewed commit (scratch worktree, shared lock held) | `npm run build` with `APP_ENV=ci EMAIL_TRANSPORT=outbox` and a dummy `DATABASE_URL` | Passes. Routes: `/`, `/_not-found`, `/api/health`, `/api/live`, `/dev/components`, `/dev/outbox`, all dynamic. The `process.exit` Edge-runtime warning is the existing one (`instrumentation.ts`) |
| First-load JS per route | gzip level 6 of every `.js` file in the route's `firstLoadChunkPaths` in `.next/diagnostics/route-bundle-stats.json`, `nomodule` polyfill excluded (same method as the NUT-14 performance and standards reviews) | See "Bundle" below |
| Is `table` reachable from a product route | `git grep` for `ui/table`, `dev/outbox-`, `server/email`, `services/(email\|outbox)` on the branch; grep of the built chunks for the table markup (`data-slot="table"`) | Only `src/components/dev/outbox-table.tsx` imports `ui/table`; only `src/app/dev/outbox/page.tsx` imports `outbox-table`; the table markup is in one chunk (`40_617u6949-k.js`, 0.6 KB gzip), listed for `/dev/outbox` only |
| Client string payload | `git grep NextIntlClientProvider` on the branch | None in `src/` (only the comment in `layout.tsx`); the 19 new `en.json` lines are server-side only, so no per-response cost (architecture section 10, PRF-07 rule holds) |
| Link-detection cost | Node micro-benchmark of `trimTrailing` (copied from `src/lib/linkify.ts:16-24`, scratch file) | Quadratic, see PRF-01 |
| Query plan | Read `tests/integration/email-outbox.test.ts:219-236` (EXPLAIN with `enable_seqscan = off`, 2,000 rows: index scan, no Sort). I did not run it: no local test database was provided in the brief | Plan test exists; not re-run by me |

## Bundle (C31: first-load figures)
| Route | First-load JS (gzip 6, polyfill excluded) | Chunks | NUT-14 baseline | Change |
|-------|-------------------------------------------|--------|-----------------|--------|
| `/` (and `/_not-found`) | **146.9 KB** | 6 | 146.9 KB | **0.0 KB**, same chunk hashes |
| `/diary/[date]` | not measurable: the route does not exist on this branch (the shell and Diary arrive with NUT-15) | | | n/a |
| `/dev/outbox` (exempt from the budget) | 174.7 KB | 8 | new | adds one 0.6 KB `table` chunk plus a shared dev chunk; still under 200 KB |
| `/dev/components` (exempt) | 248.2 KB | 8 | 236.6 KB (NUT-14 review, a different build) | not caused by this PR: no gallery file changed |

Budget 200 KB gzip per route (coding standards section 7): `/` has 53 KB of headroom. The `resend` SDK (and `postal-mime`, `standardwebhooks`, `fast-sha256`, `@stablelib/base64`) is imported with `import("resend")` inside a `server-only` module, so none of it can reach a client chunk (no chunk contains "resend").

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | **Major** | `src/lib/linkify.ts:11-24` (called from `src/components/dev/outbox-message-body.tsx` for every row of `/dev/outbox`) | AC-4; NFR-12 (CPU); coding standards section 7 | `trimTrailing` strips a trailing `)` one character at a time and, on each step, calls `count(url, ")")` and `count(url, "(")`, each a full `split` of the URL. A URL candidate that ends in k closing parentheses costs O(k x n). The URL regex `[^\s<>"'\`]+` has no length limit, so the candidate is as long as the body. Trailing punctuation (`.,;:!?`) is quadratic too through `slice`, but only a few ms at the same sizes | **Measured** (Node, same code): `https://a.test/` + 1,000 `)` = 72 ms; + 10,000 `)` = **3.98 s**; + 50,000 `)` = **98 s** of synchronous CPU on the server render of the page. It blocks the event loop of the whole function instance, including concurrent product requests on a shared instance, and every view of `/dev/outbox` pays it again until the row is purged (7 days, and the purge job is not wired yet, see PRF-04). A 10 KB body is plausible only if some email text carries a user-supplied string (S2 templates are not written yet), so reachability is conditional, but the page is public on the preview and the fix is small | Make the trim linear. Count `(` and `)` once, then strip while adjusting the two counters, and strip trailing punctuation with one regex: `const m = /[.,;:!?]*$/.exec(url)`; or cap the candidate length (for example 2,048 characters, the practical URL limit) before trimming and treat longer candidates as text. Add a unit test with 100,000 `)` that must finish in well under 100 ms |
| PRF-02 | Minor | `src/server/email/email-sender.ts:41` (`text: z.string().refine(...)` has no `.max`); `src/app/dev/outbox/page.tsx` renders `OutboxTable` with all 100 full bodies | AC-1, AC-4 | `to` (254) and `subject` (998) are bounded at the port; `text` is not. One message can store and later render any size, and the page renders 100 full bodies. It also lets PRF-01 reach large inputs | Estimate: templates are under 2 KB, so normal use is a few hundred KB of HTML at most; a bug or hostile name in a template could store megabytes (Postgres `text` takes up to 1 GB) and the page, the query and the RSC payload grow with it | Add `.max(20_000)` (or similar, set well above the S2 templates) to `text` in `messageSchema`, with a `VALIDATION` test. Optionally truncate bodies on the page with a "shortened" note |
| PRF-03 | Minor | `src/server/email/resend-adapter.ts:104-111` | AC-6; NFR-16 | The 10 s limit is a `Promise.race`: the SDK request is not cancelled and is not sent with an idempotency key. After a timeout the caller sees a failure ("Send the link again") while the provider may still accept the first request | One slow provider response can lead to two delivered emails after a user retry (preview and production, S2 onward). Held function time is bounded by the timeout; no resource problem | Pass an abort signal to the provider call if resend 6.43.2 supports one, and send an idempotency key per logical message (for example the token id) so a retry within the provider's window is not delivered twice. Check both options in the SDK docs before coding; I did not verify the 6.43.2 API. Not required to pass this story: a follow-up for S2 (AUTH-03/04) is enough |
| PRF-04 | Info | `src/server/repositories/email-outbox.ts:51-60` | architecture section 5.1, section 4 C16 | `deleteOutboxOlderThan` is correct and cheap (one `DELETE ... WHERE created_at < cutoff`, a range scan on the new index, one statement, no long transaction), but nothing calls it yet (developer follow-up 2, EPIC-02/13). Until the daily job exists the preview table has no cap | Estimate: tens of messages a day at under 2 KB is below 1 MB a week against Neon's 0.5 GB; the index adds a small write cost per insert. No action needed now; deleting 10^4 rows in one statement is fine, so no batching is required | Keep the purge in the same sprint as the first real sender (S2). If the preview ever receives bulk mail, add a hard row cap at write time |
| PRF-05 | Info | `src/server/email/resend-adapter.ts:119,132` | NFR-16 (p95 <= 60 s), NFR-04 | The adapter logs a fixed line with the status only, which is right under NFR-04, but not how long the provider call took. NFR-16 is later verified by hand from the Resend log | None today | Add `duration_ms` to the two log lines (durations are on the allow-list in architecture section 7 NFR-04) so the send latency can be read from the logs once the redacting logger exists |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (JS <= 200 KB per route, LCP) | None: `/` unchanged at 146.9 KB; the `table` component and all new client code are in `/dev/outbox` only | none |
| NFR-12 (Active CPU / cost) | Low, one case: event-loop CPU burn in the mailbox page on pathological bodies | PRF-01, PRF-02 |
| NFR-16 (email p95 <= 60 s to provider acceptance) | Low: synchronous send, 10 s cap, lazy SDK load, one extra DB insert on the preview copy path. Retry after a timeout can duplicate | PRF-03, PRF-05 |
| NFR-20 / architecture section 5.1 (outbox 7-day retention) | Low: delete is index-backed and single-statement; the scheduler is not wired yet | PRF-04 |

## What was checked and is fine
- **Index and queries.** `listNewestOutboxMessages` is `ORDER BY created_at DESC, id DESC LIMIT 100` on exactly the index's column order and sort direction, so no sort step. The retention delete filters on the leading index column. The insert maintains two small b-trees.
- **Transactions.** Every outbox operation is one statement; there are no multi-statement transactions or lock scopes.
- **Migration.** `CREATE TABLE` and `CREATE INDEX` on an empty new table: no lock on existing tables, expand-only.
- **Row cap.** The page reads at most 100 rows (`take: 100`, enforced in the integration test with 101 rows).
- **Send path.** The Resend client is built once per instance and reused (connection reuse); the SDK is loaded on first send only; a timeout is armed and cleared in `finally`; no timer or listener leaks. `getEnv()` is memoised, so the per-request gate in `/dev/outbox` costs one object read. `connection()` makes the page dynamic by design.
- **Preview copy.** The outbox row is written after the provider answers, adding one insert (estimate 5 to 20 ms on a warm Neon connection) to the preview send path only. Not worth a parallel write.
- **Request paths.** No import of `server/email`, `services/email` or `services/outbox` from any route other than `/dev/outbox` today; the sender is built lazily on first `getEmailSender()` call.

## Issues for other roles
- **security (cross-reference):** the unbounded `text` plus the quadratic scan (PRF-01, PRF-02) is also a denial-of-service shape on a publicly reachable preview page. Not rated here.
- **solution-architect:** none.

## Previous Findings (re-review only)
Not applicable (round 1).

## Tooling gaps
- No local or test database was provided, so the query-plan test was read, not run.
- Cleanup was **not completed**: Bash denied `rm` and `git worktree remove` in this session (see Hand-off). The build lock is still held and the scratch worktree still exists.

## Hand-off
- Status: PARTIAL (review complete; cleanup and the Jira comment could not be completed, see below)
- Verdict: **REQUEST CHANGES**. Blocker 0, Critical 0, Major 1 (PRF-01), Minor 2 (PRF-02, PRF-03), Info 2 (PRF-04, PRF-05)
- Artefacts written/updated: `docs/06-reviews/NUT-13/performance.md` (uncommitted, in `wt-nut13-dev`)
- Jira / GitHub updates: none posted (see orchestrator note)
- Open questions: none
- Risks raised: PRF-01 (event-loop CPU on long link runs)
- Recommended next agent: developer, to fix PRF-01 (and PRF-02 with it), then reviewer-performance for a re-review of the new diff only
