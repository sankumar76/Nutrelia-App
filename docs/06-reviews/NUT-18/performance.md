# Review Report — NUT-18 (STORY-02.02, AUTH-10, AUTH-11, log in / log out) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `ac9c5b4...5dccd71` (`feat/NUT-18-login-logout`, stacked on NUT-17, PR #63) |
| Commit reviewed | `5dccd71` (tree read in `wt-nut18-dev`; `.next` build BUILD_ID written 07:01, after the 06:59 commit) |
| Date | 2026-12-13 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker, Critical or Major; three Minor and five Info) |

## Summary
The developer's JS figures reproduce byte for byte. `/login` is **202,147 B = 197.40 KiB**, 2,653 B under the 204,800 B line and in the architect's 190–200 KiB Info band (v1.0.8 §7). Zod is in no first-load chunk of any route, the `/login` schema is a 416 B deferred stub that pulls the shared 30,218 B Zod chunk after mount, and `/more` and `/diary/[date]` are 183,788 B, identical to NUT-17: the Log out form, user card and More page add no client JavaScript. Server cost is what the story's design implies: one Argon2id operation per credential attempt (0 for over-length or empty input) and 2 to 3 indexed round trips, no N+1, no unbounded read. The three Minor findings are about things this story makes real: the NFR-01 Lighthouse job now silently measures the login page (PRF-01), the unused password-strength meter is in the `/login` bundle (PRF-02), and the unthrottled hash can occupy the libuv thread pool (PRF-03, covered by master's exposure condition).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 5 |

## First-load JS by the architecture §7 method
Method: sum of gzip level 9 of every file in the route's `firstLoadChunkPaths` (`.claude/tmp/n18-route-stats.json`), read from the existing `.next`; 1 KiB = 1,024 B; compared in bytes. I re-summed the files myself with Node `zlib` level 9, and scanned each first-load chunk for the `_zod` marker. No rebuild was run, so the build lock was not used.

| Route | Chunks | gzip bytes | KiB | vs 204,800 B | `_zod` in a first-load chunk | Developer's figure |
|-------|--------|-----------|-----|--------------|------------------------------|--------------------|
| `/login` | 12 | **202,147** | **197.40** | 2,653 B under (1.3 %) | none | 202,147 (matches) |
| `/register` | 12 | **202,064** | **197.33** | 2,736 B under | none | 202,064 (matches) |
| `/diary`, `/diary/[date]`, `/more` | 11 | **183,788** | **179.48** | 21,012 B under | none | 183,788 (matches) |
| `/` and `/_not-found` (floor) | 9 | **174,431** | **170.34** | 30,369 B under | none | 174,431 (matches) |
| `/dev/outbox` | | 178,209 | 174.03 | | none | n/a |
| `/dev/components` (excluded, §7) | 14 | 264,799 | 258.59 | | yes, expected | n/a |

- `/login` over the shared floor: 27,716 B. Its own page chunk `2vkex_qg2vmzm.js` is 1,604 B; the form fields and password control chunk `1disoi50vufr2.js` (9,678 B) is shared with `/register`.
- `/register` is 633 B above its figure at `ac9c5b4` (201,431 B) because the generalised `PasswordField` (name, label, hint and strength props) is shared. 1 KiB of that route's remaining 2,736 B is already spoken for by the S2 consent checkbox (see PRF-04).
- Deferred on `/login` (listed, not counted, §7 rule 4): `3ckbavhzo8kie.js` 416 B (login schema) plus the Zod chunk `2i00wt_6h7060.js` 30,218 B, so **30,634 B** is fetched after mount by `resolver.preload()`. Total transfer after hydration is about 228 KiB, but none of it is on the first-load or LCP path.
- Not-measured limits: no Next server was started (constraint), so no TTFB, LCP or INP number for `/login`. The Lighthouse job does not cover `/login` anyway (PRF-01).

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| First-load sizes, all routes | Node `zlib.gzipSync(level 9)` over `firstLoadChunkPaths` of `n18-route-stats.json` | Table above; every figure matches the developer's |
| Zod marker per first-load chunk | `/_zod/` scan of each listed chunk | 0 chunks on every route except `/dev/components` |
| Deferred chunk sizes | gzip of `3ckbavhzo8kie.js`, `2i00wt_6h7060.js` | 416 B and 30,218 B |
| Strength meter cost in `/login` | gzip of `1disoi50vufr2.js` with and without the meter code (`role:"meter"` block, 1,402 B raw) | 9,678 B vs 9,128 B: **550 B** (standalone snippet 762 B) |
| Argon2id cost | Node 24, `@node-rs/argon2` with `ARGON2_OPTIONS` (m 19,456 KiB, t 2, p 1); 10 serial `verify`, then 4 / 16 / 64 concurrent | See PRF-03. Machine shared with other agents, so ranges, not point values |
| Query count | Read `better-auth` 1.7.30 `plugins/username/index.mjs:166-225`, `api/routes/sign-in.mjs:243-360`, `api/routes/sign-out.mjs:41-60`, `db/internal-adapter.mjs` | See PRF-05 |
| Index coverage | Read `prisma/schema.prisma` and `20261212120000_auth_tables/migration.sql` | Every lookup is on a unique or btree index (PRF-05) |
| Workflow inspection | Read `.github/workflows/nfr.yml`, `.github/lighthouserc.json` (no change in this diff) | PRF-01 |

Not done: no `npm run build`, e2e or Lighthouse run, no database query plan (no local database named in the brief), no Vercel or Neon measurement.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `.github/lighthouserc.json:4`; `.github/workflows/nfr.yml:17-18,26-40` (unchanged in this diff); `src/app/(auth)/login/page.tsx:46-60` | NFR-01 (Diary LCP p75 ≤ 2.0 s, server response ≤ 600 ms); architecture §7 `nfr.yml`; carried from NUT-17 PRF-01 | Both Lighthouse URLs (`/` and `/diary/2026-11-18`) are collected without a session, and the job has no database service, no seed and no cookie. At NUT-17 they redirected to a `/login` that did not exist (the job would have failed). With this story `/login` exists, so both URLs now end on the **login page with a 200**. The job would pass its three assertions while measuring a page with no database read, an H1 and one form, and report nothing about the Diary. The NFR-01 control turns from "visibly broken" into "silently green". The workflow comment ("the Diary touches no database") is also stale since NUT-17. Analysis of code and config; the job was not run (`workflow_dispatch` only). | The only automated NFR-01 control, dispatched by QA once per sprint, would produce a false pass for the Sprint 1 review. Not a breach today: the Diary's real server path is one session read (about 10 to 40 ms warm, estimate, §7 same-region figure) against a 600 ms assertion that had 37 ms margin without it at NUT-15. | Before QA dispatches `nfr.yml` for Sprint 1 (owner qa-engineer with solution-architect): add a Postgres service, `prisma migrate deploy` and the seed to the job; set `PREVIEW_DEMO_PASSWORD` to a throw-away value in the workflow env so the two demo accounts exist (the seed skips them when it is unset on `ci`, `prisma/seed/demo-accounts.ts:43-48`); sign in once with `loginAction` or `curl` against the production build and pass the cookie through `extraHeaders` in `lighthouserc.json`; add an assertion that the final URL starts with `/diary/`. Correct the comment. Until then record Diary LCP and server response as "not measured since NUT-17". |
| PRF-02 | Minor | `src/components/auth/password-field.tsx:9,86-92` (static `import { PasswordStrength }`); `src/components/auth/login-form.tsx:17,175-182` | NFR-01 (≤ 204,800 B per route); architecture §7 | The shared `PasswordField` imports `PasswordStrength` and `measurePasswordStrength` statically, and `strength` is optional. `/login` never passes `strength`, but the bundler cannot drop the import, so the meter and its scoring code (1,402 B raw) ship in the shared chunk that `/login` loads. Measured: **550 B gzip** (0.54 KiB) of the 2,653 B left on `/login`, which is 21 % of its remaining headroom. | `/login` is 1.3 % under the budget, and Sprint 2 adds client code to it (AUTH-06 locked state and AUTH-04 "Forgot password" link, per the form's own comment at `login/page.tsx:41-44`). An avoidable 550 B on a route that has none to spare. No breach now. | Let the register form supply the meter: `PasswordField` takes an optional `strengthSlot?: (value: string) => ReactNode` (or `children`), and `register-form.tsx` passes `(value) => <PasswordStrength password={value} .../>`. Then only `/register` imports the meter. Re-measure `/login` after the change; expect about 550 B less, `/register` unchanged. Optional, not a gate condition. |
| PRF-03 | Minor | `src/server/services/login-service.ts:57-72`; `src/server/auth/argon2-core.ts:11-17`; `src/actions/auth.ts:94-108` | NFR-12 (50 concurrent, free tiers); NFR-03; NUT-17 PRF-02; master's exposure condition on SEC-01 (gate log, NUT-17 consolidated) | Every credential attempt, right or wrong, well-formed or not, costs one Argon2id operation (m = 19 MiB, t = 2, p = 1) on the libuv thread pool (default 4 threads). Measured on this shared 8-CPU machine: serial `verify` 169 ms mean (NUT-17 best case 67 ms, median 142 ms); 4 concurrent 208 ms wall; 16 concurrent 1.1 s; 64 concurrent 2.8 s (about 15 to 23 hashes per second regardless of queue depth). While the queue is deep, anything else on that instance that needs the thread pool (the `dns.lookup` behind a new pooled database connection, file reads) waits behind it. At 4 concurrent about 55 to 76 MiB extra RSS (NUT-17 measured +55 MiB). The service correctly spends no hash on over-length or empty input, so the cost cannot be raised by input size, only by request count. There is no throttle (AUTH-06, Sprint 2, known; story risk AS-SM-04). | At the NFR-12 load (30 to 50 daily users, 100 DAU, a few logins per person per day, far below 1 per second) the queue never forms. Under an anonymous burst before AUTH-06, one instance saturates at roughly 15 to 20 attempts per second (estimate on this machine; a 1 vCPU function is lower) and the Diary on the same instance slows with it. **Severity assumes master's condition holds** (no reachable deployment before AUTH-06, including the Vercel preview with the demo password). If that deployment is reachable, this becomes Major (resource exhaustion). | No code change in this story. Keep the condition on the gate record and make AUTH-06 cover the login action and the sign-up action, keyed per identifier and per IP (the story's accepted risk already says so). When AUTH-06 is built, count a throttled attempt as zero hashes, so the throttle itself is cheap. Consider `UV_THREADPOOL_SIZE` only if measured thread-pool waits ever appear; do not pre-tune. |
| PRF-04 | Info | `src/components/auth/login-form.tsx` (route `/login`); architecture §7 "Form routes" (v1.0.8) | NFR-01; §7 gate treatment | `/login` is **197.40 KiB (202,147 B)**: under the Major line by 2,653 B, in the 190–200 KiB band that the architect's ruling sets as Info. The lazy-schema change (225.7 KiB before) is what keeps it there, and §7 rules 1 to 5 hold (no Zod or schema value in first load, schema deferred, preload on mount). `/register` is 197.33 KiB, 2,736 B under. The two routes share about 27 KiB of own code, so a change to one moves the other. | None now. Two stories are due to add client code to these routes (S2 consent on `/register`, AUTH-06 and AUTH-04 on `/login`) with 2.6 to 2.7 KiB left; #47 (compiled `cn`, about 3 KiB, per NUT-17 PRF-03) is the lever and should be a Definition-of-Ready item for the first of them. #35 (`check-js-budget.ts`) would turn the 200 KiB line into a red CI check; it is still unbuilt. | Scrum-master: put the starting figures (`/login` 202,147 B, `/register` 202,064 B) and #47 in the Dev Context of the S2 consent and AUTH-06 stories. No change to this PR. |
| PRF-05 | Info | `src/server/services/login-service.ts:57-72`; `src/actions/auth.ts:94-108`; `src/server/auth/guards.ts:36-45`; Better Auth `plugins/username/index.mjs:174,186,193,210`; `api/routes/sign-in.mjs:320,334,355`; `api/routes/sign-out.mjs:41-60` | NFR-01; NFR-12; coding-standards §7 | Server cost per call, from the library source (estimate; no database was run). **Log in by User ID:** `user` by `uq_app_user_username`, `auth_account` by `idx_auth_account_user_id`, then one `auth_session` insert = **3 round trips** plus 1 Argon2 `verify`. **By email:** `user` with the credential account in one joined read on `uq_app_user_email` (1 to 2 queries in the Prisma adapter), then the insert = **2 to 3**. **Unknown account:** 1 read plus 1 `hash`, no insert. **Malformed or over-length value:** 0 to 1 hash, 0 queries. **Log out:** `findSession` (token on `uq_auth_session_token`, plus its user), then `deleteSession` = **2 to 3**. The landing redirect goes straight to `/diary/<today>` (`postLoginPath`), so there is no hop through `/diary`, and the Diary's own session read is the one `cache()`-deduplicated read per request. `/login` for a guest with no cookie costs no query; with a stale cookie, one. No `SELECT *` concern (Prisma selects the model's columns, and the user and account rows are narrow), no N+1, no unbounded read, no transaction held across the hash on this path (unlike sign-up, NUT-17 PRF-02). | Server time per successful login is about **0.1 to 0.3 s** (70 to 170 ms Argon2 measured here plus 3 round trips at 10 to 40 ms estimate), dominated by the hash by design. Nothing breaches NFR-01 or NFR-12. Session rows are removed by the daily purge (C16, architecture §3 row C16); that cron does not run on the preview, and at 100 DAU about 36,500 rows a year (about 9 MB, estimate) are immaterial. | None. |
| PRF-06 | Info | `docs/02-product/prd.md` §5 (NFR table) | PRD gap (owner: product-manager) | The PRD has no latency or throughput target for log in or log out. NFR-01 covers the Diary, search and external lookups only. I judged the story against an **assumption**: server time for the log-in action p95 ≤ 1 s warm (excluding a Neon wake), and Log in must not make the following Diary load miss its own NFR-01 numbers. The measured and estimated 0.1 to 0.3 s meets that with room. | No decision depends on it today; a future change to Argon2 parameters (the OWASP minimum is already in use) would need a number to be judged against. | Product-manager: add a log-in server-time line to the NFR table, or confirm the assumption in the decision log. |
| PRF-07 | Info | `src/server/services/login-service.ts:57-86`; `src/actions/auth.ts:94-108` | NFR-13 (observability); review checklist item 8 | The new critical path (the one that spends Argon2 CPU) has no timing signal: failures log a code through `logError("login.failed", …)` and success logs nothing, so the real hash and round-trip time on Vercel and Neon will not be visible in any log or span. The logger allow-list already accepts durations. | When PRF-03's throttle or any Argon2 retune is judged later, the only evidence will be this report's estimates. | With AUTH-06, or earlier if cheap: log one `login.timing` event (duration in ms, outcome class `ok` / `refused` / `internal`, no identifier) or add a Sentry span around `loginUser`. Not needed for this gate. |
| PRF-08 | Info | `prisma/seed/demo-accounts.ts:61-114`; `prisma/seed/index.ts:24-60`; `prisma/seed/guard.ts:22-40` | NFR-20; architecture §9.5 (seed runs on every Vercel build) | The seed now adds, per build, for two demo accounts: 2 `findUnique` reads each and, when the account exists, one `verify` (about 70 to 170 ms) to decide that nothing changed; a first run adds one `hash` and a transaction insert per account. About **0.3 to 0.5 s** added to a preview build, then constant. It writes nothing when unchanged (no write amplification, `updated_at` untouched), runs on a 2-connection pool, and the guard decides before any connection is opened. | Immaterial to the build budget. The `skipped` branch (name or email taken) costs two reads and no hash. | None. |

<details><summary>Detailed notes</summary>

### PRF-01 evidence
`nfr.yml` has `APP_ENV: ci`, a placeholder `DATABASE_URL`, and the steps `npm ci`, `npm run build`, `npm run start`, then `lhci autorun`. There is no `services: postgres`, no `prisma migrate deploy`, no `prisma db seed`, and no `PREVIEW_DEMO_PASSWORD`. `.github/lighthouserc.json` lists `http://localhost:3100/` and `http://localhost:3100/diary/2026-11-18` and sets no `extraHeaders`. `requireUser()` redirects a guest to `/login?next=…`. At `ac9c5b4` the build has no `/login` route (NUT-17 PRF-01 checked this), at `5dccd71` it has one, and `LoginPage` renders for a guest with `getSessionUser()` returning `null` without a query. The three assertions (LCP ≤ 2,000 ms, CLS ≤ 0.1, server response ≤ 600 ms) are on a page that is lighter than the Diary, so they pass. Also note the production build cannot reach a database here, so a signed-in run needs the Postgres service before the cookie step makes sense.

### PRF-02 evidence
In `.next/static/chunks/1disoi50vufr2.js`, the block from `let r={empty:"bg-border",…` to the end of function `t` (the meter, `role:"meter"`, `aria-valuemax:4`) and the scoring function inside it is 1,402 B raw. The chunk is 9,678 B gzip; with that block removed it is 9,128 B, so 550 B. The remaining headroom is 204,800 − 202,147 = 2,653 B. This is a lower bound on what a source-level split saves (a removed call site also drops a few bytes of glue).

### PRF-03 raw numbers (Node 24, 8 CPUs, machine shared with other builds)
Serial x10 `verify`: mean 169 ms. Concurrent wall time: 4 → 208 ms, 16 → 1,100 ms, 64 → 2,814 ms. Throughput 14.5 to 22.7 operations per second. `UV_THREADPOOL_SIZE` unset (default 4). Compare NUT-17 PRF-06: serial min 67 ms, median 142 ms, and 4 concurrent 133 ms on a quieter machine. Use the best-case figure for CPU cost and the median for planning.

### PRF-05 query map (Better Auth 1.7.30)
- User ID path (`plugins/username/index.mjs`): `findOne user` (174), no hit → `hash` (182); hit → `findCredentialAccount(user.id)` (186, filters on `userId`, `providerId`, `accountId`; served by `idx_auth_account_user_id`), `verify` (193), `createSession` (insert, ~210), `setSessionCookie`. The `session.create.before` hook only blanks two columns in memory.
- Email path (`sign-in.mjs`): `findUserByEmail(…, { includeAccounts: true })` (320), no hit or no password → `hash` (323, 330), `verify` (334), `createSession` (355).
- Sign out (`sign-out.mjs:41-60`): `findSession`, `deleteSession`.
- Service-level shortcuts (`login-service.ts:57-72`): over-length or empty → return before any work; malformed identifier → one `hashPassword`, no query.
</details>

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (JS ≤ 200 KiB / 204,800 B per route; Diary LCP p75 ≤ 2.0 s; server response ≤ 600 ms) | **Low** for the budget: `/login` 197.40 KiB (2,653 B under), `/register` 197.33 KiB, Diary and More 179.48 KiB, floor 170.34 KiB, Zod in no first-load chunk, no client JS added to the Diary. **Medium** for the verification control: the Lighthouse job now measures the login page, not the Diary, and would pass | PRF-01, PRF-02, PRF-04 |
| NFR-03 (Argon2id at the OWASP minimum) | Met on cost grounds: unchanged parameters (m 19,456 KiB, t 2, p 1), one operation per credential path, 0 for over-length input; hash 67 to 170 ms | PRF-03, PRF-05 |
| NFR-12 (30 to 50 daily users, 100 DAU, 50 concurrent, free tiers) | **Low** at the expected load (3 round trips and one hash per login). **Rises to Major** if login is reachable before the AUTH-06 throttle (thread-pool and memory exhaustion by anonymous attempts) | PRF-03, PRF-05, PRF-08 |
| NFR-13 (server errors logged, no PII) | Met for failures; no timing signal for the Argon2 path | PRF-07 |
| NFR-20 (preview seed, demo accounts) | **Low**: about 0.3 to 0.5 s added per build, idempotent | PRF-08 |
| PRD gap: no log-in latency target | Assumption recorded (p95 ≤ 1 s, warm) | PRF-06 |
| NFR-02, NFR-11, NFR-15, NFR-17 | Not touched by this story | none |

## Previous Findings (re-review only)
Not applicable: first round. Carried context: NUT-17 PRF-01 (nfr.yml cannot reach the Diary) changes character in this story and is PRF-01 here; NUT-17 PRF-02 (unthrottled Argon2) continues as PRF-03 and is covered by master's exposure condition; NUT-17 PRF-03 (route headroom, #47) continues as PRF-04; NUT-17 PRF-04 (deferred schema fetched on mount) holds unchanged for `/login`.

## Issues for other roles
- qa-engineer / solution-architect: PRF-01 (give `nfr.yml` a database, the seeded demo accounts and a session cookie, and assert the final URL, before the Sprint 1 NFR dispatch).
- developer: PRF-02 (optional; move the strength meter out of the shared `PasswordField` import).
- scrum-master: PRF-04 (starting figures and #47 into the S2 consent and AUTH-06 Dev Context); PRF-03 (AUTH-06 must cover login and sign-up, and the exposure condition stays until it merges).
- product-manager: PRF-06 (no log-in latency NFR).
- reviewer-security: on the User ID path an unknown name does 1 read then `hash`, while a known name does 2 reads then `verify` (and an insert on success), so the unknown path skips one round trip (about 10 to 40 ms against a 70 to 170 ms hash, estimate). The email path is closer (one joined read in both cases). The hash cost is equalised as AC-3 asks; whether the one-query difference is observable through the network is your call.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-18/performance.md` (in `wt-nut18-dev`, not committed)
- Jira / GitHub updates: Jira NUT-18 hand-off comment (see the run output); nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: PRF-01 (NFR-01 control now false-passes), PRF-03 (unthrottled Argon2 until AUTH-06; rises to Major if login is reachable)
- Recommended next agent: orchestrator — consolidate with the other three reviews; no performance Blocker, Critical or Major for the story gate
