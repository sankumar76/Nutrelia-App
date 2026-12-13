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

---

# Round 2 (delta re-review)

| Field | Value |
|-------|-------|
| Review round | 2 |
| Diff reviewed | `git diff 9b41457..4acb885` (developer round 2 fix pass) |
| **Head reviewed** | **4acb8850ac921c755347158abfe88bf76d23b63b** (`origin/feat/NUT-13-email-transport` unchanged during the review; the working tree also holds QA's uncommitted `tests/acceptance/nut-13/*`, which I did not review) |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** (PRF-01, PRF-02, PRF-03 closed; no open Blocker, Critical, Major or Minor) |

| Severity (new in round 2) | Count |
|---------------------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 4 (PRF-06 to PRF-09) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit tests, three files | `npx vitest run src/lib/linkify.test.ts src/server/email/resend-adapter.test.ts src/server/email/email-sender.test.ts` | 3 files, 118 tests passed |
| Integration tests on the local compose PostgreSQL (throwaway database created and dropped by the harness; no build, no e2e, no lock) | `npx vitest run tests/integration/email-outbox.test.ts` | 41 of 41 passed, including the newest-first plan test (index scan, no Sort), the index-name test and the three session-time-zone cases for the retention delete |
| Link-detection cost, old (`9b41457`) against new (`4acb885`) code | Node micro-benchmark on both `linkify.ts` versions (scratch files, not in the repo) | See table below |
| Does the installed SDK honour `signal` and `idempotencyKey` | Read `node_modules/resend/dist/index.mjs` (6.43.2): `Emails.send` -> `create` -> `post("/emails", body, requestOptions)`; `post` sets the `Idempotency-Key` header and spreads the options (including `signal`) into `fetch` | Both are supported by 6.43.2 |

### Link-detection benchmark (measured, Node, same machine)
| Input | Old code | New code | Links found |
|-------|----------|----------|-------------|
| `https://a.test/` + 2,000 `)` (one candidate just under the cap) | 159.7 ms | 0.7 ms | 1 |
| `https://a.test/` + 50,000 `)` | 82,483 ms | 0.6 ms | 0 (over the cap, left as text) |
| 20,000 characters of `https://a.test/x) ` (1,111 short links) | 10.2 ms | 9.0 ms | 1,111 |
| 20,000 characters, nine candidates of 2,047 characters | 0.6 ms | 2.2 ms | 9 |
| 20,000 characters of `http://` with no spaces | 0.3 ms | 0.1 ms | 0 |
| 20,000 characters of `http:// ` | 0.1 ms | 0.0 ms | 0 |

## Previous findings
| ID | Round 1 | Round 2 | Evidence |
|----|---------|---------|----------|
| PRF-01 | Major | **Closed** | `src/lib/linkify.ts:21-39`: `trimTrailing` counts `(` and `)` once (one pass), then strips from the end with the two counters adjusted; punctuation is dropped by decrementing `end` and one `slice` at the end. Linear in the candidate, and the candidate is capped (below). The 98 s case is now 0.6 ms |
| PRF-02 | Minor | **Closed** | URL candidates over 2,048 characters are skipped before any trimming (`linkify.ts:15,55`); the boundary has a test (2,048 linked, 2,049 text). The body is capped at 20,000 characters at the port (`email-sender.ts:43,59`), applied in `createEmailSender` before any transport, so the outbox row and the provider both see it; the integration test covers 20,000 stored and 20,001 refused with no row written |
| PRF-03 | Minor | **Closed** | `resend-adapter.ts:119-146`: one `AbortController` per call; at the 10 s deadline the timer aborts it and rejects the race, and `finally` clears the timer, so no timer leaks on success. `idempotencyKey` is optional on `EmailMessage`, validated (visible ASCII, at most 256), and passed as the SDK request option, not in the payload. Tests cover signal passed, aborted at the deadline, not aborted after a normal answer, key passed, no key when absent. Verified against the installed SDK that both options take effect (see Checks Run). A call that is still loading the SDK at the deadline would get an already aborted signal, and `fetch` then rejects without sending |
| PRF-04 | Info | Carried | Retention job still not wired; backlog (EPIC-02/13, S2). The delete itself is now explicitly UTC (see the A1/A2/DEF-015 notes) |
| PRF-05 | Info | Carried | `duration_ms` in send logs: backlog |

## Round 2 checks you asked for
- **A1, regenerated index.** Only the name changed (`idx_email_outbox_created_at_id`); columns, sort directions and order are identical, so the plan is the same: newest-100 is an index scan with no Sort (test passes), the retention delete is a range on the leading column. The migration only creates a table and an index on an empty table, so there is still no lock on anything that exists.
- **A2, explicit `select`.** The table has exactly five columns and `OUTBOX_SELECT` names all five, so the list query payload is unchanged (up to 100 rows; about 200 KB at 2 KB a body, 2 MB at the new 20,000-character cap). The insert now asks for `id` only, so the database no longer returns the full row (up to 20 KB) after each write: a small gain on the preview send path, no downside.
- **DEF-015 retention delete (new code, `email-outbox.ts:69-88`).** `DELETE FROM email_outbox WHERE created_at < $1::timestamptz`: the cast is on the bound parameter, the column is bare, so the predicate can use the index; one statement, no transaction; the cutoff is a bound parameter (no injection). I did not run EXPLAIN on the delete (estimate: index range scan on the leading column; at tens of rows a day the planner may legitimately choose a sequential scan, which is cheaper there).
- **New hotspot scan.** No new query, no loop around I/O, no new dependency, no client code. Nothing added to any product route (`/` unchanged: the diff touches no client component outside `/dev/outbox`; I did not rebuild, per the brief). `getEnv()` is still memoised, so the new `MAILBOX_ENVS` check in `isMailboxOpen` is one set lookup.

## Findings (round 2)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-06 | Info | `src/lib/linkify.test.ts:98-107` | AC-4, PRF-01 | The 50,000-character cases pass because the URL cap skips the candidate before `trimTrailing` runs, so they guard the cap, not the linear trim. Measured: the old quadratic trim on a 2,000-`)` candidate (inside the cap) takes 160 ms, which is under the 250 ms threshold, so the old code would also pass the 2,000 case | The linear trim has no regression guard at all; the real exposure left is at most about 160 ms if someone reverted it, because the cap bounds n at 2,048 | Add one case with a candidate just under the cap (`https://a.test/` plus 2,000 `)`) and a tighter bound (for example 50 ms: new code 0.7 ms, old 160 ms). Optional |
| PRF-07 | Info | `src/components/dev/outbox-message-body.tsx:10-28`, `src/app/dev/outbox/page.tsx` | AC-4 | The page still renders 100 full bodies, now capped at 20,000 characters each. Worst case is a body made of about 1,100 short links: measured 9 ms of render-side splitting per body, so an estimated 0.9 s of CPU and roughly 110,000 anchors for a full page of such rows | Reachable only through a template bug or a user-supplied string inside a template (S2); the page is dev/preview only; bounded, not a risk of outage | None required. If the mailbox ever holds large bodies, show the first 2,000 characters with a "shortened" note |
| PRF-08 | Info | `src/server/email/resend-adapter.ts:133-135`; `email-sender.ts:11-16` | NFR-16, AC-6 | No caller passes `idempotencyKey` yet (S2). Two things S2 must get right: the key must identify one logical message with one payload (a new token or a changed body needs a new key), and a retry that arrives while the provider is still processing the first request may be answered with a conflict error, which this adapter reports as an ordinary failure (`sendFailed`) | No cost today; avoids a double send after a timeout once AUTH-03/04 use it | In the S2 stories, derive the key from the token id and note the conflict case in the retry copy. Check the provider's key retention window in its docs; I did not verify it |
| PRF-09 | Info | `prisma/migrations/20261211180000_create_email_outbox/migration.sql:13` | STD-01 | The migration was edited in place to the new index name. Any database that already applied the old version (for example the shared Neon preview database, if `migrate deploy` ran on this branch) keeps `email_outbox_created_at_id_idx` and gets no rename | No performance effect: the index definition is the same, and the plan does not depend on its name. Only the naming rule and the schema drift check differ on such a database | Confirm no shared database has applied the old migration; if one has, drop and recreate that table (it only holds disposable test mail) or add a rename migration. Owner: developer |

## NFR impact (round 2)
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (JS <= 200 KB per route, LCP) | None: no client code changed outside `/dev/outbox` | none |
| NFR-12 (Active CPU / cost) | None open: the quadratic scan is gone (82 s to 0.6 ms) and body and URL sizes are capped | PRF-06, PRF-07 (Info) |
| NFR-16 (email p95 <= 60 s) | Low: 10 s deadline now cancels the request; duplicate delivery after a timeout is prevented once S2 passes a key | PRF-08 (Info), PRF-05 (carried) |
| NFR-20 / architecture section 5.1 (7-day retention) | Low: delete is explicit UTC, single statement, index-backed; scheduler still not wired | PRF-04 (carried), PRF-09 |

## Issues for other roles
- **developer:** PRF-09 (confirm the in-place migration edit did not reach a shared database).
- **solution-architect / product-manager:** none.

## Tooling gaps
- No EXPLAIN of the retention delete; the integration suite has a plan test for the list query only.
- I did not rebuild, so first-load JS is argued from the diff (no client file changed), not measured.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. New findings: Blocker 0, Critical 0, Major 0, Minor 0, Info 4 (PRF-06, PRF-07, PRF-08, PRF-09). Round 1 findings PRF-01, PRF-02, PRF-03 closed; PRF-04 and PRF-05 carried to the backlog
- Head reviewed: `4acb8850ac921c755347158abfe88bf76d23b63b`
- Artefacts written/updated: `docs/06-reviews/NUT-13/performance.md` (Round 2 section appended, uncommitted)
- Jira / GitHub updates: one short comment on NUT-13 (see orchestrator note); no PR comment (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator, for the story gate once the other re-reviews and QA are in
