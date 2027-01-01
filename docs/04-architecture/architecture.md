# Solution Architecture — Nutrelia v1.0

| Field | Value |
|-------|-------|
| Version | 1.0.47 (2027-01-01: **DEF-050 ruling** (Jira NUT-264, GitHub [#183](https://github.com/sankumar76/Nutrelia-App/issues/183), D-093). Vercel sets `VERCEL_PROJECT_PRODUCTION_URL` on Previews too, and `origins.ts` put it first for `baseURL`, so Preview mail links pointed at the empty Production address. **ADR-002 amended (not a new ADR):** no v1.0 environment reads the Production alias, for `baseURL` or `trustedOrigins`; the hosted order is branch alias, then deployment URL, as an exhaustive `Record<AppEnv, …>` map; the future `production` row is the Production alias only and refuses boot without it (§9.5 HS-4 lift checklist item 5). New §8 "Auth base URL and link origin": the behaviour per environment, the four tests that change on purpose, and test rows U1 to U6 and I1 to I4 built from the DEF-050 local test condition. **D-093 (4):** new §13 "Hosted-only variables" rule. Docs only; no FR, AC text, scope or date change) |
| Previous | 1.0.46 (2026-12-28: **NUT-153 rulings and three queued items** (Jira NUT-153, NUT-1). **AC-9 (C40, DEF-016, DEF-011): redirected for `/dev/*`, confirmed for the Diary.** A closed developer page is rewritten in `src/proxy.ts` to the DEF-009 unknown-URL path (`NOT_FOUND_REWRITE_PATH`) for every method, after the C46 gate, and the page gates go back to `notFound()` as a second layer. Reason: the 404 status of a `NextResponse.next()` answer is not documented; it is applied only by Next.js's own router (`next/dist/server/lib/router-utils/resolve-routes.js:394` in 16.5.0), which does not run the proxy in minimal mode (`:349`), and nothing shows that Vercel copies it, so the CI result (`next start`) would not prove the preview; the rewrite is the documented way ("rewrite it to a not-found route") and gives the unknown-URL status and body on every platform. A bad Diary day keeps the developer's design (status 404 on `NextResponse.next()` for `GET` and `HEAD`, the page returns the not-found content inside the shell), the only design that also keeps NUT-15 AC5-05 (shell) and NUT-17 AC-8 (guest redirect); two owner checks on the preview and a recorded fallback. **AC-10 accepted:** `src/instrumentation-node.ts` as v1.0.21 planned; `onRequestError` becomes a function that passes its arguments unchanged to `Sentry.captureRequestError` and then logs the new `request.failed` (error, no fields, the forwarded request ID; §9.3), with the log step in a `finally`. **D-087 (2):** `RESET_REQUEST` `EMAIL` 10 per 24 h and hosted `GLOBAL` 20 reset mails per 24 h in `sendResetPassword` (§6, §8 rule 6 and "Reset-request throttle", threat row B1 → B3); NUT-257 notice-mail share 10, so every hosted cap together is 90, under the 100 quota; the §9.4 Resend trigger becomes inclusive (80 or more a day); the D-087 (3) residual line. **OQ-2 reload note** per ux-spec 0.9.15 (`e5fc0d8`): a reload of `/register` shows the empty form; only `/verify-email` without a fragment shows "Send a new link". **§10 tree:** NUT-117 files (STD-10) and NUT-153 files. **#176:** `withErrorBoundary` is not part of NUT-153; it comes with the first JSON route handler story (§9.3). New §15 row and GitHub [#178](https://github.com/sankumar76/Nutrelia-App/issues/178) for the Diary status risk. Docs only; no FR, AC text, scope or date change) |
| Earlier | 1.0.45 (2026-12-27: **D-086 C125 and C126** (Jira NUT-1, NUT-117; GitHub [#172](https://github.com/sankumar76/Nutrelia-App/issues/172), [#173](https://github.com/sankumar76/Nutrelia-App/issues/173)), in §8 "Email verification" rules 6 and 7, §6 "Rate limits" and two new threat rows. **C125 (SEC-02):** `VERIFY_RESEND` keeps its 60 s windows and gains `EMAIL` 5 per hour and 10 per 24 h, `IP` 20 per hour, and a hosted-only `GLOBAL` cap of 30 scheduled resend mails per 24 h, sized so that sign-up (30) plus resend (30) stays under the 80-a-day capacity alarm and leaves the reset mail room (the SEC-07 recovery path). `GLOBAL` is reserved inside the mail callback, only for a mail that is really scheduled, and never refuses visibly: at the cap the mail is skipped and the answer stays the uniform accepted answer, so it cannot become an existence oracle (the callback must never throw, because Better Auth 1.7.30 rethrows a callback error only on the unverified-account branch). `recordAndCount` evaluates every rule of a key type (one row per key, one count per window, no short-circuit), with a config validator that replaces the D-086 (4) tripwire. `retryAfter` stays 60. **C126 (SEC-07):** options note (a), (b) "log in to finish", (b-variant) "set your password" and the NUT-257/118/258 combination, with their effect on OQ-1, AC-3 and AC-10; **recommended (b) together with the planned NUT-257, NUT-118 and NUT-258** (changes AC-3 only; OQ-1 and AC-10 unchanged); the choice is the product-owner's with the product-manager. Checked in the Better Auth 1.7.30 source and Context7 `/better-auth/better-auth`. Docs only; no FR, AC text, scope or date change) |
| Earlier | 1.0.44 (2026-12-27: **D-084 (7) and the #167 security assessment** (Jira NUT-1). **H6b cold-start steps** (§9.5 block "D-081 A2, A4 and A7", the re-measure method, now marked as the H6b steps): three warm waits are taken after the cold one (O-D083-1), and the first-load total is the `health` row's **Time** column, never DevTools **Finish** (D-084 (7)); a reading line for the warm waits is added. **#167 (CWE-204, Minor):** a second sign-up with the same User ID shows whether the first one created an account, so it tells a new email from a registered one; a log-in with the chosen User ID and password does the same. Pre-existing, not a NUT-117 regression. Recorded in threat row B1 and in §15 next to SEC-12, accepted while every hosted deployment stays behind Vercel Authentication (HS-6), re-reviewed at G8 or when HS-6 changes. Source: `docs/06-reviews/NUT-117/pre-review-167-security.md` SEC-01. The follow-up story is the product owner's decision and is not ruled here; §8 "Email verification" gains a one-line placeholder for the notice-mail option. **C76 (product-manager, PRD v0.15 NFR-17):** never-verified accounts are deleted 7 days after creation; §5.2 gains the rule and the purge story's needs, C16 and the NFR-17 row follow. Trigger: the daily job where cron runs, plus purge on sign-up and log-in, which works on the preview; a quiet preview can keep a synthetic account past day 8, so acceptance on the preview is recommended to the product-manager. No ADR (cheap to reverse). Docs only; no FR, AC text, scope or date change; the NFR-17 target change is the PRD's) |
| Earlier | 1.0.43 (2026-12-27: **D-083 Part 3 and Part 4 read** (Jira NUT-1), in the new §9.5 block "D-083 Part 3 and Part 4: architecture reading". **Part 3:** the first `/api/health` after the idle wait waited **2.43 s** for the server (region `sin1`, no entries before it), so the cold-start target (≤ 3 s, C102) is met on one sample and stands for H6b; no start-up performance story is proposed. The reload's 1.08 s is an observation for H6b, not an NFR result. DevTools **Finish** (2.9 min) is not a load time and is discarded. **Part 4:** an empty Pooler client connections chart proves nothing either way; a value-free recheck is proposed for master (not a sync prerequisite; hard limit G8). The `-pooler` look stays impossible while the variables are Sensitive. Also: the Part 1 date placeholder filled with 2026-12-27 here and in ADR-001 (rev 5), and ADR-001's Production branch line aligned with D-079. Docs only; no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.42 (2026-12-24: **master's C117 (D-083) done** (Jira NUT-148), in ADR-001 (rev 4), the §9.5 Neon row, action 2, point 5, A-ARCH-07 and, for consistency, the §15 RISK-025 row. **Record correction:** the Neon connection was scoped **Production and Preview from setup** (the Vercel-managed integration's default) **until 2026-12-27**, not "Preview and Development only" as recorded (date filled in v1.0.43: the day Part 1 was reported; QA recorded the step 8 Pass that day, C114). **Design scope narrowed to Preview only** (SEC-07); Development is removed. Docs only; ADR-001 decision unchanged, and no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.41 (2026-12-24: **D-081 A2, A4 and A7 assessed for master** (Jira NUT-148), in the new §9.5 block "D-081 A2, A4 and A7: assessment and owner steps" and the Function region, Neon and action 2 rows. **A2:** `regions` in `vercel.json` overrides the dashboard Function Region (Vercel docs), so the `01f4dcf` Preview was built for `sin1`; recommended Pass after one read-only look at the deployment's Resources > Functions. **A4:** the 3 s `/api/health` probe budget bounds the Neon wake-up to under 3 s, so about 17 s of the ~20 s was spent outside the database path (most likely a function cold start plus a sign-in round trip; not proven). Recommended: H-05 Pass on its text criterion; no PRD NFR fails; the ≤ 3 s cold-start target (C102) is at risk and is re-measured with a value-free split method, once early and formally at H6b. **A7:** the Vercel-managed Neon connection ticks Production and Preview by default. The owner steps untick Production on the connection (Storage > `nutrelia-preview` > Projects > Update Project Connection), never on the Environment Variables page. The `-pooler` look is replaced by Neon's Pooler client connections graph. Docs only; no ADR, and no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.40 (2026-12-23: **A-ARCH-07 and §9.5 aligned with master's D-079** (Jira NUT-148). Cause B is confirmed and option 1 is approved: `release` exists on the fork at `23556ab`, locked, and is never pushed to, synced, merged into, renamed, deleted or Promoted, and is not built READY in Production until G8 GO and the delivery lead's approval. This replaces "`release` is never created" in A-ARCH-07, §9 and §9.5. Owner Steps 1–7 (gate-log D-079 record) are released; Step 8, the single test sync, waits for master's go. The pre-sync line now reads: Branch Tracking says `release`; Ignored Build Step says "Only build pre-production"; `release` is listed at `23556ab` and locked. **Record correction (D-079 (1)):** D-034's "set Production Branch = `release`" never took effect. Docs only; no ADR, and no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.39 (2026-12-23: **C112 (c) root cause and options** (Jira NUT-148), in the new §9.5 block of that name. Vercel refuses to save a Production branch that does not exist in the connected repository (`Branch "release" not found in the connected Git repository.`), so Branch Tracking has stayed `master` and cause B is confirmed. Options assessed with their HS-4 effect at each step. **Recommended:** option 1, `release` from the fork's `master` (`23556ab`, which has the guard; never before `a0e600f`), locked on GitHub and never pushed until G8. Owner steps are given for master to approve. Docs only; no ADR, and no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.38 (2026-12-23: **§9.5 aligned with master's HS-4 rulings D-076, D-077 and D-078** (Jira NUT-148), in the new block "HS-4 controls in force" and the affected rows. (1) Ignored Build Step "Only build pre-production" is a standing HS-4 control until G8 and is switched off only in the G8 release (D-076 (5)). (2) A CANCELED Production deployment, or an ERROR one whose log meets the point 3 rule, holds HS-4; Canceled and Error records are never deleted, and only a READY Production deployment is removed, after its time and commit are noted (D-076 (2), (5)). (3) Cause A is ruled out and cause B is the working cause; (f1) lapsed unused (D-077 (3)). (4) C112 (c) is tested by a Git push (a fork sync that builds `master` as Preview), not by the Create Deployment dialog, whose link to Branch Tracking is unproven (D-078 (3)); this answers the D-077 issue for the solution-architect. (5) A Preview Error with `vercel-build stopped before touching the database.` is a Preview environment-variable gap, not an HS matter (D-078 (4)). Docs only; no ADR, and no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.37 (2026-12-23: **wording after master closed C112 (a) and (e)** (4d76e6e; Jira NUT-148 15775), §9.5 only. **Point 3 recognition rule narrowed:** read literally, "lines that contain `vercel-build`" also counted the npm and Vercel echo lines (five in the real log). The rule now counts only the lines the script prints, those that **start** with `vercel-build`, as point 4 already meant. The result does not change: the 2026-12-22 log meets the rule. **Point 5:** the "Neon on Preview and Development only" check moved from C112 (e) to **C23 H-08**, which also asks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are not set for Production. The 22 Dec observation row records the refusal as proven, with HS-4 provisional only on C112 (b). No design change; no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.36 (2026-12-23: **D-074 (3) cause analysis and fix options** for the Production Branch that does not hold (C112 (c) not met; RISK-025), in the new §9.5 block "Why `master` stays Production, and the fix options". **Master's fallback hypothesis is not supported by the docs and is contradicted by 2026-12-15:** with `release` set and no `release` branch, a Preview of `master` was built READY (D-034). **Most likely, to be confirmed by Santhosh with three read-only checks:** (1) the project has **no remaining deployments** (if deployments were deleted, Vercel's documented "first deployment is always Production" rule applies again, whatever the branch); (2) the Branch Tracking value did not persist (it was found at `master` on 2026-12-22, cause unknown). The upstream repository and the default branch are unlikely causes. **Recommended:** set Ignored Build Step to **"Only build pre-production"** (a Vercel setting; Production builds are cancelled as they enter `BUILDING`, before `vercel-build`), then the read-only checks; then, only with master's ruling, one cancelled Production deployment of `master` as the "first deployment", never deleted. Creating `release`, changing the default branch and `git.deploymentEnabled` are not recommended now. Docs only; no ADR, and no FR, NFR target, AC text, scope or date change. Rulings and owners in §16) |
| Earlier | 1.0.35 (2026-12-22: **D-073 (5) architecture action (HS-4 incident; RISK-025; C112)** in §9.5 "Production Branch: observations and the pre-sync check", the Production Branch row and actions 1 and 6. The fork's Vercel Production Branch Tracking was observed **off `release` twice**: at `master` on 2026-12-15 (D-034; the guard refused the build) and on 2026-12-22 (D-073: the C69 fork sync started a Production build of `master` that failed with `npm run vercel-build exited with 1`; cause unknown, C112 pending). The setting is no longer treated as set once: it is **checked before and after every fork sync** (D-073 (5) wording). **Exit 1 alone does not prove a refusal:** the block lists every `vercel-build` exit-1 outcome and how to tell them apart in the log. **The production refusal message is distinct enough** for the owner to recognise (read at `origin/master` `23556ab`), so no code follow-up is raised; the open #30 wording item gets one constraint (§16). §15 gains a RISK-025 row. Docs only; no ADR, and no FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.34 (2026-12-22: **NUT-226 OQ-11 ruling** (QA `docs/07-qa/NUT-226-test-cases.md` v0.2 at 38d7f18; Jira NUT-226 comment 15731) in §9.7 "NUT-226 rulings" (new OQ-11 block, OQ-9 points 3 and 5) and §5.3 rule 2. **(a) The guard scope is widened** to what the scope rule already meant: `.github/` recursive and type-blind except Markdown (`.yaml` workflows, subfolders, the Lighthouse configs), root Compose files `{docker-,}compose*.{yml,yaml}` and root `*.config.{ts,mts,cts,js,mjs,cjs}`. JSON configs other than `vercel.json` and `.github/`, configs below the root and `*.bak` stay out on purpose. **(b) The second-database precondition is an exact `Asia/Kolkata`**, not "other than `UTC`", so a zero-offset zone such as `GMT` fails it; the drill and README checks match. **(c) Image risk:** QA AC7-18 is the pre-build check, and there is no design change unless it fails. The NUT-226 AC-7 and AC-9 (b) text changes (§16); no new AC, no re-point, no FR, NFR, scope or date change) |
| Earlier | 1.0.33 (2026-12-22: **C109 attempt budget (D-071 (2) Minor; Jira NUT-246)** in §9.2 "Setup-step bound" rules 3, 4 and 5 and acceptance checks 2 and 5. The 130 s attempt bound of v1.0.31 did not fit the 4m04s `master` install (run 51160736873, `e2e (chromium 2/2)`, 22.2 MB at 94.3 kB/s): attempt 2 deleted attempt 1's `.deb` files and started again, so both attempts would fail. Of 55 install steps in 21 CI runs of 21 and 22 Dec, three took over 120 s (172 s, 244 s, 801 s), and all three would fail both attempts, so about 4 new cache keys in 10 would need an infrastructure re-run. **Rule now:** both attempts share one 260 s budget (attempt 1 at most 130 s, attempt 2 the rest); the network-path delete runs once per step, so attempt 2 continues attempt 1's download; the log line adds `limit=<n>`. The 172 s and 244 s installs now pass; only the 801 s one fails (about 1 key in 7). The step `timeout-minutes: 5`, the 20 min job timeout, the cache key and the worst case are unchanged. No ADR, and no FR, NFR target, scope or date change. The NUT-246 AC-2 and AC-5 text and two sub-task descriptions change (§16)) |
| Earlier | 1.0.32 (2026-12-22: **NUT-226 (STORY-13.03) rulings OQ-5, OQ-8 and OQ-9** (`docs/07-qa/NUT-226-test-cases.md` §16; consistency-report §8.20.1), in the new §9.7 block "NUT-226 rulings". **OQ-5:** the manifest's row counts and latest migration are read in the snapshot that `pg_dump` uses. One `psql` session opens a `REPEATABLE READ READ ONLY` transaction, exports its snapshot, counts inside it, and stays open while `pg_dump --snapshot=<id>` runs. The fallback (count the rows inside the dump) is decided in advance and is used only if Neon refuses the import. **OQ-8:** yes. `backup.sh` refuses a Neon pooled address (`-pooler.` in the value) before it opens any connection, and `restore.sh` refuses one for `--target-url`. Neon's docs require a direct connection for `pg_dump` and `pg_restore`, and the OQ-5 snapshot needs one session. **OQ-9:** option (iii). The `selftest` Postgres service container starts with `TZ: Asia/Kolkata`, so initdb makes that the cluster default. The migrated source database is UTC by rule 1, a newly created second database is not, and the job asserts both before `restore.sh` runs. No third allow-list entry. `TZ` is not a session-zone pattern and does not become one (§5.3 rule 2). One new shared file, `ops/backup/lib.sh`. The AC-1, AC-4, AC-7 and AC-9 wording goes to the product-owner (§16). No ADR. No FR, NFR target, scope or date change) |
| Earlier | 1.0.31 (2026-12-22: **C109 rule (D-070 (3), NUT-225 PRF-03, GitHub [#156](https://github.com/sankumar76/Nutrelia-App/issues/156))** in §9.2 "Setup-step bound". On PR run 51124160365 the e2e step "Install Playwright browsers" took 13m21s on one runner (an `apt-get` mirror download at 29 kB/s), and the job ended 15 s short of the 20-minute kill. **Rule:** the step is split into "system packages" and "browser". Each has `timeout-minutes: 5` and makes at most two attempts of 130 s (plus a 10 s kill) inside that bound; the job timeout stays 20 min. **The per-job `apt-get` download stops through a `.deb` package cache** (the `actions/cache` SHA already pinned, an exact key over the runner's installed-package state, no `restore-keys`). The Playwright container image is rejected for now and recorded as the fallback. The interim D-070 (3) infrastructure-failure rule and six acceptance checks for the chore are in the same block. No ADR (CI only, reversed by one PR). No FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.30 (2026-12-22: **merge of `master` into docs PR #94** (D-067 (3)). `master` had the v1.0.20 to v1.0.24 syncs (#118, #124, #134); every `master` line is either kept or was already replaced on purpose by v1.0.25 to v1.0.29, so the merged text is this branch's text and no ruling changes. **SEC-I2 / QLT-I1 (NUT-223, D-063 (3)):** §11 no longer says `npm ls mysql2` "shows one path only". One copy is installed. `npm ls` lists it twice: `deduped` under `prisma` and `overridden` under `better-auth`'s optional-peer edge. Wording only, no design change. **D-066 (7)(c) ASSUMPTION confirmed:** H6b (Wed 13 Jan) does not need NUT-220's `route`, `durationMs` or opaque user ID. The Sentry alert, the `/dev/fail` test, the `/api/live` monitor and the C102 cold-start figure all use the v1.0 field set or timings taken outside the app (§9.3 "H6b and the target set"). So NUT-220 may go anywhere from S4 to S8. No FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.29 (2026-12-21: **C100 ruling (D-064 (7))** on the NUT-98 (PR #138, `989efa9`) / NUT-116 (PR #125, `083b037`) overlap. **Proxy order:** nonce and CSP, then the generated request ID, then the `/dev/*` gate (still the first decision), then the forwarded headers, the rewrite or `next`, and the response headers. **The `/dev/*` 401 carries `x-request-id`.** It is a fresh random UUID, like the nonce already on the 401, so it is derived from nothing in the request and cannot tell a wrong key from none. NUT-116 AC-1 ("every response") holds with no carve-out. **Two semantic conflicts outside the listed files:** NUT-98's `console.error("email: preview recipient refused")` and `logError("email_outbox_purge_failed")` fail NUT-116's QA-3.2 and QA-3.3 scans. They become the new `OPS_EVENTS` `email.preview.recipient_refused` and `email.outbox.purge_failed` (§9.3). This takes over C98's email-line part. **Env fixtures:** NUT-116's preview fixtures need the test `DEV_PAGES_KEY`, and QA-E5's `ci` with `VERCEL=1` uses `VERCEL_ENV=development`. **T10:** the auth-catalogue reader must stop at the ops table, whatever the merge order. File-by-file resolution, tests T1 to T12 and the merge order (**NUT-98 first, NUT-116 second with P3**) are in §16. No ADR (cheap to reverse). No FR, NFR target, AC text, scope or date change) |
| Earlier | 1.0.28 (2026-12-21: NUT-223 / DEF-042 ruling. CI `npm audit --audit-level=high` fails on GHSA-f763-mv98-7rv9 (mysql2 ≤ 3.24.6, high), reached only through `prisma` 7.10.1, which pins `mysql2` **exactly** `3.24.4`. **Fix: a scoped npm override `"prisma": { "mysql2": "3.27.0" }`, no audit exception, no Prisma bump.** No stable Prisma above 7.10.1 exists (8.x is RC only, and npm audit's `prisma@6.19.3` is a major downgrade), so a bump is not available. The override is safe outside Prisma's pin: `mysql2` is loaded only by a lazy `import("mysql2/promise")` in the `prisma` CLI's Studio MySQL executor; `@prisma/client` and `@prisma/adapter-pg` never reference it, and `prisma` is a devDependency. Recorded in §11 next to the `effect` exception, with its removal trigger and verification list; tracked with #13. No FR, NFR target, scope or date change) |
| Earlier | 1.0.27 (2026-12-21: NUT-116 rulings before its story gate (PR #125 at `e4a10a6`; `docs/06-reviews/NUT-116/security.md`, `standards.md`, `quality.md`; GitHub #140; Jira comment 15605). **#140 item 1 = SEC-02 = QLT-05:** release-health sessions are **switched off**. S3 gains one required `integrations` key with one exact shape (drop `ProcessSession`, replace `Http` by `httpIntegration({ disableIncomingRequestSpans: true, sessions: false })`); T5 and T7 are amended to allow exactly that and nothing more; the C54 (b) proof runs with a release known. In NUT-116, before H6b. **#140 item 2 = QLT-03:** the product-owner's AC-6 wording is confirmed, including the characterisation test (bypassed init plus `SENTRY_TRACES_SAMPLE_RATE=1` does trace). **SEC-01:** `transaction` and `fingerprint` leave the S4 allow-list; in NUT-116. **SEC-03:** the request ID is always generated; `x-vercel-id` is never read (§9.3); in NUT-116; AC-1 wording to the product-owner. **PO 15605 (b), (c):** §9.3 gains the email and health log events, and keeps `route`, `durationMs` and an opaque user ID as the target set (NUT-220). **STD-04:** §10 lists the NUT-116 files. **SEC-I3:** the FSL-1.1 licence of the build-time `sentry` CLI is accepted (§11). No FR, NFR target, scope or date change) |
| Earlier | 1.0.26 (2026-12-21: three rulings from the NUT-98 round 1 reviews (PR #138 at `92bc4ab`; `docs/06-reviews/NUT-98/consolidated.md`). **SEC-02 (security, Minor):** a Vercel deployment counts as hosted whatever `APP_ENV` says. New pure `isVercelDeployment(source)` in `env-schema.ts`: `VERCEL` non-empty after trim and lower-case, and `VERCEL_ENV` not `development`. The schema refuses `APP_ENV` `local` or `ci` on a Vercel deployment, so `vercel-build` and boot fail, naming the variables only. `devPagesGateConfig` treats such a deployment as hosted, so `/dev/*` stays shut even if validation never ran. `isHostedEnv(appEnv)` keeps its signature. Built in NUT-98's current fix pass (§8 "Developer pages", "Hosted signal"). **STD-03:** `src/server/security/` (`dev-pages-gate.ts`) is added to the §10 source tree and to the C15 row. **STD-09:** D-025 (2) exception (d) is **closed** by NUT-98: `deleteOutboxOlderThan` uses `emailOutbox.deleteMany` and the C44 guard allows raw SQL only in `src/server/health.ts` and `prisma/seed/preview.ts`. Coding standards §10 never carried a clause (d), so nothing is deleted there. The (d) text proposed in D-025 (2) is withdrawn (§5.3 point 5). No FR, NFR target, scope or date change) |
| Earlier | 1.0.25 (2026-12-21: three master conditions and one product-owner question. **C88 (D-056 (3), NUT-97 SEC-05 and SEC-09):** the HS-6 trigger and re-review scope now read "login, reset request **or sign-up**"; §15 gains the sign-up residual (the `EMAIL` / `USERNAME` 60-min refusal and the hosted `GLOBAL` 24-h cap of 30 valid sign-ups), accepted for v1.0 only behind Vercel Authentication, with RISK-022; new §9.5 "HS-4 lift checklist": when `production` joins `APP_ENVS`, `origins.ts` and `email-policy.ts` read the same exhaustive per-environment map as `isHostedEnv`, failing closed. **C91 (D-057 (5), SEC-12):** new §8 "Login lockout redesign (C72 with SEC-12)": the visible `RATE_LIMITED` lock is per spelling in one key space for known and unknown identifiers; the per-account cap stays 5 per 15 min but answers silently as an unknown identifier (one Argon2id `hash`, no verify, `UNAUTHENTICATED`), with a decoy row for equal database work; binding rule: no per-account key that spans IPs, and no key derived from the account read, ever answers `RATE_LIMITED`; T-ENUM-1..6 are the proof. Threat row B1, §8 rule 4, §15 and §16 OQ-ARCH-15 corrected ("no existence oracle" holds per spelling only; SEC-12 supersedes SEC-08). **OQ-C93-1 (ux-expert, ux-spec 0.9.13 4.7.4):** a completed password reset clears the silent per-account rows only, never the visible per-spelling rows; the ux-spec 4.7.2 reason "the lock is per account" is flagged for the fix story. **OQ-98-2 (NUT-98, product-owner comment 15534):** the `resend.dev` sink label alphabet and length are fixed in §8 C45, tighter than the product-owner's fail-closed minimum. **D-055:** §13 records that D-054 (CI-supplied Firefox and WebKit evidence) is withdrawn; local locked runs stay the three-engine evidence. No FR, NFR target, scope or date change) |
| Earlier | 1.0.24 (2026-12-17: documentation items routed from the NUT-214 reviews (PR #127, C83 tripwire; `docs/06-reviews/NUT-214/consolidated.md`, "Routed elsewhere"). **STD-01:** §8 T4 lists seven reason labels: PROCESS, GUARD, MISSING and UNBOUND for the v1.0.21 and v1.0.23 rules, and STATIC, PLACEMENT and NOT_BOOT for the older boot-reference checks (v1.0.20); every T4 boot-order must-fail case asserts one. **QLT-03:** the `process` rule applies to a boot module that reaches the init file; a boot module that does not is clean, because T4 has nothing to protect there. **Quality residuals:** `Object.defineProperty`, `Object.assign` and `Reflect.set` on `globalThis` with `"process"` stay outside the rule (known residual), with rationale; the C54 (b) S6 case catches them under the SEC-02 condition. **SEC-01 (text only):** the `globalThis.process = …` shapes are matched through parentheses, `as` and `satisfies` casts, `!` and `globalThis` / `global` chains (the NUT-214 fix pass builds it). **SEC-02:** new C54 (b) S6 condition for NUT-116 T7: stub `process.exit` before importing `src/instrumentation.ts`, then assert the live `globalThis.process.exit` is still that stub, was called with `1`, and no Sentry client exists. Optional hardening ruled: member writes rooted at `process` are allowed, not required; `"no-eval": "error"` is adopted and lands with NUT-116. **STD-02:** §10 lists `sentry-boot-names.ts`, `sentry-boot-process.ts`, `sentry-contract-const.test.ts`, `sentry-contract-process.test.ts` and `tests/acceptance/nut-214/`; the support count is fourteen. No FR, NFR target, scope or date change) |
| Earlier | 1.0.23 (2026-12-16: C83 rules from the NUT-211 story gate (D-047; PR #120 merged as `70ccc8f`; `docs/06-reviews/NUT-211/`). **C83 (2), SEC-02 = QLT-02:** new §8 T4 rule "`process` is the Node.js global": the boot module fails T4 if it declares or binds the name `process` anywhere in the file, at any scope (variable, parameter, catch variable, function, class, import, destructuring, enum, namespace, or an assignment that rebinds the name), with the must-fail shapes listed. **C83 (1), SEC-01 = QLT-01:** a destructured `getEnv` must be a plain `const`; `let`, `var`, `using`, `await using` and a destructuring assignment fail. **QLT-05:** the "if between" reading is confirmed: the guard's own `if` counts, so `getEnv()` comes after the guard. **N3:** the §10 tests tree lists `sentry-boot.ts`, `sentry-boot-guard.ts`, `sentry-boot-env.ts`, `sentry-contract-{boot,guard,env}.test.ts` and `tests/acceptance/nut-211/`. Test-only PRs use `test/<JIRA-KEY>-<slug>` (§10); coding-standards §9 needs the line (§16). No FR, NFR target, scope or date change) |
| Earlier | 1.0.22 (2026-12-15: NUT-97 round 1 fix pass (PR #100, 4edf0c7): new log event `auth.throttle.fault`, emitted instead of `auth.throttle.failed` when the throttle fails because of a JavaScript fault in our own code (`RangeError`, `TypeError`, `ReferenceError`, `SyntaxError`) rather than a store error. Same fields (`key_type` when known, request ID once STORY-01.08 adds it), no error object or message, same fail-closed outcome: it fits NFR-04 and NFR-13. New §9.3 "Auth log events" catalogue (§8 "Throttle failure is fail closed", §16). No FR, NFR target, scope or date change) |
| Earlier | 1.0.21 (2026-12-15: T4 boot-order rulings from PR #110 round 2 (`docs/06-reviews/NUT-19-c73/quality-r2.md`, `security-r2.md`). **QLT-R2-01:** the runtime guard may be the early return that `src/instrumentation.ts` uses today (`if (process.env["NEXT_RUNTIME"] !== "nodejs") return;`) as well as an `=== "nodejs"` then-branch; both spellings of the member access are accepted, every other shape (comma guard, `!== "edge"`, a guard that does not return) fails. **QLT-R2-02 = SEC-R2-01:** the `getEnv()` check is a statement of its own in a block that encloses the import, earlier in that block, with no function, condition or loop between; inside a `try` only if the catch cannot fall through (ends in `throw` or `process.exit(…)`); `getEnv` must be bound from `@/server/config/env`. **SEC-R2-02:** `src/instrumentation-node.ts` is not a boot module until the PR that creates it adds the same checks. **SEC-R2-04:** `node_modules` is excluded at any depth; the other names stay root-only. All may land in C54 (c), green before NUT-116 T6. No FR, NFR target, scope or date change) |
| Earlier | 1.0.20 (2026-12-15: Sentry contract rulings from the PR #110 (C73) review, `docs/06-reviews/NUT-19-c73/`. **(1) T4 exclusion list (QLT-01 = SEC-02 Major, DEF-033 / NUT-198, PRF-01):** co-located `*.test.ts(x)` files are **not** excluded: no `.test.` filter of any kind, so a module named or placed like a test is scanned as app code (fail closed, master's preferred fix); a test that must touch `init` or the init file lives under `tests/`. `.git`, `out`, `playwright-report`, `test-results`, `.lighthouseci`, `lhci-reports` and `.vercel` join the never-entered list as exact top-level folders. **(2) SEC-03:** yes, T4 now requires the one reference to the init file to be a dynamic `import()` in the boot function, after the Node.js runtime guard and after the `getEnv()` check, never a static import. **(3) SEC-04:** yes, S3 is an allow-list of top-level `init` keys (`dsn`, `dataCollection`, `beforeSend`, `spotlight`, `debug`, and optionally `environment`, `release`); T5 refuses any other key, so `transport`, `tunnel`, `integrations` and `beforeSendTransaction` fail. **(4) STD-C73-11:** the §10 tests tree lists the nine Sentry support files and the six tripwire config tests. No FR, NFR target, scope or date change) |
| Earlier | 1.0.19 (2026-12-15: two NUT-118 (STORY-02.04) rulings, checked in the Better Auth 1.7.30 source (`api/routes/password.mjs`, `utils/password.mjs`, `db/internal-adapter.mjs`, `db/verification-token-storage.mjs`) and its current docs (Context7). **Reset link:** the token travels in the URL **fragment**, as for verification. It holds no personal data, but it is a bearer credential: whoever reads it within 30 minutes can take over the account. The library's own link puts it in a path and then a `?token=` query, both of which reach Vercel's request logs; our `sendResetPassword` builds `/reset-password#token=…` and the page posts the token in a Server Action body. The mail is sent through `after()` (the library docs say not to await it). **`revokeSessionsOnPasswordReset: true`:** available in 1.7.30 and run in the same transaction as the token consume and the password write; no auto sign-in after a reset. It needs the emailed token, so it adds no unauthenticated way to sign a victim out; the `RESET_REQUEST` throttle, the D-040 residual and HS-6 are unchanged, and a reset does not clear `auth_attempt` rows. New §8 "Password reset link and session revocation"; §6, §16. No FR, NFR target, scope or date change) |
| Earlier | 1.0.18 (2026-12-15: NUT-117 blocking rulings and four routed items. **OQ-1 (NUT-117):** the UX and ADR-002 hold: an unverified user may sign in and browse, and diary writes answer `EMAIL_UNVERIFIED`. Checked in Better Auth 1.7.30 (the `package-lock.json` pin: `api/routes/sign-in.mjs:341`, `plugins/username/index.mjs:200`, `api/routes/sign-up.mjs:155-156`) and its current docs: `requireEmailVerification: true` refuses every email and User ID sign-in with 403 `EMAIL_NOT_VERIFIED`, while the uniform sign-up answer is also switched on by `autoSignIn: false`. So `requireEmailVerification` stays `false` and `autoSignIn` becomes `false`; the v1.0.9 §16 line is superseded. **Verification token:** in 1.7.30 it is a stateless HS256 JWT that carries the email and is never stored; the link carries it in the URL fragment and the page posts it to a Server Action, so no address reaches a request line or log, and earlier links stay valid until expiry. **OQ-2:** SCR-03 renders in place from the register form's client state; a reload falls back to the "Send a new link" state; no cookie, no URL parameter. **UX Q30 (ux-spec 0.9.7):** replacing an unverified account by registering again is rejected; "Wrong email?" becomes a change-email step that asks for the password, runs the existing login path and then Better Auth `changeEmail`. All in the new §8 "Email verification". **NUT-116 A-01:** confirmed, `x-vercel-id` read only on Vercel (§9.3). **NUT-149 SEC-03, QLT-05:** the session-zone guard widens to root config inputs, GitHub [#106](https://github.com/sankumar76/Nutrelia-App/issues/106) (§5.3 rule 2). **NUT-149 STD-06, SEC-05:** the A-ARCH-14 fallback runbook, with a `pg_db_role_setting` check before `resolve --applied`, now lives in §5.3 rule 1. **NUT-97 STD-01:** §4 C15 and the §10 tree place the throttle in `services/throttle.ts` and `repositories/auth-attempt-repository.ts`. No FR, NFR target, scope or date change; NUT-117 AC wording goes to the product-owner (§16)) |
| Earlier | 1.0.17 (2026-12-15: five short rulings. **#101 F4 (NUT-19 SEC-R2-03):** the SDK takes settings from the environment that bypass `beforeSend` (checked in `@sentry/node@11.27.0` `build/esm/sdk/index.js`: `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACE_LIFECYCLE`, `SENTRY_SPOTLIGHT`, `SENTRY_DEBUG` and more). New §8 S6: the env schema refuses every `SENTRY_*` or `NEXT_PUBLIC_SENTRY_*` variable except `SENTRY_DSN`, at build and at boot, before any Sentry import; S3 adds `spotlight: false` and `debug: false` to every `init`; T5, T7 and T8 extended. **#101 F5 (QLT-R2-03, QLT-R2-04, STD-R2-07):** `withSentryConfig` is out of scope for v1.0, so S2 now agrees with T7; T4 pins the init to one call in `src/sentry.server.config.ts`, with `init` referenced only as that call's callee (this also settles SEC-R2-01 and SEC-R2-02 as contract rules); the §10 tests tree adds `sentry-contract.ts` and `sentry-source.ts`. **NUT-114 PRF-04:** the §9.2 shard floor is judged on an engine's slowest shard on a green `master` push run, never on one shard; the end-of-S2 forecast is quoted as a range. **NUT-114 STD-06:** the stale `playwright.config.ts:7` comment is fixed by the next story that touches that file (§16). **NUT-149 OQ-2, OQ-3:** the session-zone guard also covers `SET LOCAL`/`SET SESSION` forms, `RESET` forms, `PGTZ` and `PGOPTIONS`; the migration allow-list matches path and normalised content (§5.3 rule 2). No FR, NFR target, scope, AC or date change) |
| Earlier | 1.0.16 (2026-12-15: applies reviewer-security's design conditions on OQ-ARCH-15 / NUT-118 AC-D (`docs/06-reviews/NUT-118-design/security.md`, 5181c46). **SEC-01:** the v1.0.15 claim "one IP then cannot keep another person's login locked" and the "5 or more IPs" residual were wrong. AC-D stops one IP from locking more than one account per window. One IP can still keep one known account's login and reset request locked indefinitely, and IPv6 /64 rotation makes more IPs cheap. That residual is acceptable only while every deployment that runs login or reset is behind Vercel Authentication; it is reviewed again before any such deployment is reachable without it, including the production domain (HS-6, D-040, RISK-022; §15, §16). **SEC-02:** corrected AC-D testable statement, cases (a) to (d) (§16). **SEC-03:** new §8 "Reset-request throttle": every request counts on each key it reaches, the `EMAIL` key is the submitted normalised email and never an account id, and the account is read only after the throttle decision. **SEC-04:** §8 rule 4 and "Login throttle order" reworded for the `IP` short-circuit from STORY-02.04. SEC-05 and SEC-06 become STORY-02.04 Dev Context lines (§16); SEC-08 and the pre-launch pair-key option go in §15. Residual wording aligned with master's D-040 (1). No FR, NFR target, scope or date change) |
| Earlier | 1.0.15 (2026-12-15: four Sprint 2 rulings. **Sentry: adopt v11, do not pin v10** (NUT-19 SEC-01, QLT-01, QLT-05; PR #95): new §8 "Sentry contract" S1 to S5 (exact pin of `@sentry/nextjs` 11; Node.js runtime only, no client or Edge init; the all-`false` `dataCollection` `satisfies ExhaustiveDataCollection` in every `init`; an allow-list `beforeSend: scrubSentryEvent`; tracing, logs and metrics off) and tripwire rules T1 to T8, which the C54 (a) fix pass implements. Option names checked against the `@sentry/core@11.27.0` type definitions and MIGRATION.md. NFR-04 row (§7), B3 threat row (§8), error surfaces, §10 tree and §11 updated. **QA-OQ-2:** `GLOBAL` is race-safe by a `success: true` reservation that is released on any outcome other than a created user; strict cap, no schema change. **QA-OQ-4:** throttle storage failure fails closed (`INTERNAL`, 0 Argon2id, no session, user or email); bookkeeping failures after the decision are logged and never change the outcome. **OQ-ARCH-15:** recommend an `IP` short-circuit in the shared helper, landing as one AC in STORY-02.04 (product-owner decides); residual distributed lockout in §15. QA-OQ-1 architecture view for the product-owner in §16. No FR, NFR target, scope, AC or date change) |
| Earlier | 1.0.14 (2026-12-15: Sprint 2 architecture rulings due Thu 17 Dec. **C41 (NUT-13 QLT-R2-03, #61): database sessions are UTC, enforced.** A migration sets the database default (`ALTER DATABASE <current database> SET timezone TO 'UTC'`), so every new session, pooled or direct, on every environment starts in UTC. An integration test asserts `SHOW TIME ZONE` = `UTC` through `getDb()`, `restore.sh` re-applies the setting and `verify.sh` checks it, and no code may change the session zone. It ships as a separate 1-point C41 enabler, STORY-01.12 (D-039 (4); amended by C66, next row), on `master` before NUT-97's story gate and before NUT-98 T4 (§5.3 "Database time zone"). **D-025 raw `DELETE`: returns to the query builder** in NUT-98 (STORY-02.11), which already edits the purge path. The D-025 (2) exception (d) lapses when NUT-98 merges, and the DEF-015 three-zone test is replaced by the invariant test. **A-ARCH-13 (sign-up limits): decided** as the architecture default, values unchanged, config only. `retryAfter` becomes a fixed value per action (the window length), never computed from the key that tripped, so it cannot show which key tripped (§8 "Sign-up throttle", §6). **NUT-97 Dev Context gaps:** `RATE_LIMIT_HMAC_SECRET` joins the env schema, required on every `APP_ENV`, at least 32 characters, never equal to `BETTER_AUTH_SECRET`. `ResultError.retryAfter` already exists in `src/lib/result.ts`; what is missing is a way to set it, so `fail` and `AppError` take one details object `{ fieldErrors?, reason?, retryAfter?, requestId? }` (§6). NUT-98's register order (Zod, throttle, preview address check, common-password, lookups, hash) is confirmed (§8). **C45 decision part:** already final in v1.0.9 (drop, typed `VALIDATION`, fixed log line); no change. **C55, C56:** decided in v1.0.12, nothing more from the architect; implementation stays with C57 (NUT-119), and the C56 hard limits sit in the DoR of the stories that trigger them. **C39 (NUT-15 STD-15, STD-16):** the §10 tree adds `components/common/label-tooltip*.tsx`, `theme-init-script.tsx` and `theme-constants.ts`, and records the one allowed `ui → common` import (§10 UI rule 6). Also §9.7, §15, §16. No FR, NFR target, scope or date change) |
| Change (C66) | 1.0.14 amended 2026-12-15 for G4 condition C66 (D-039 (4), consistency G-1). **G-1 written confirmation:** the login order is one indexed account read without hashing, the `IP` attempt recorded before it and the `ACCOUNT` attempt after it, both before any password verification, and an unknown identifier keyed on its normalised form; it matches the register order of UX 4.7.1, NUT-97 AC-14 and NUT-98 AC-4 (§8 "Login throttle order"). §8 rule 4 now says a throttled login refusal makes zero Argon2id operations (NUT-97 AC-5). **C41 placement:** the migration, the `database-timezone` integration test and the session-zone guard move out of NUT-97 into a separate 1-point C41 enabler, STORY-01.12 "Database sessions are UTC, enforced" (EPIC-01), on `master` before NUT-97's story gate and before NUT-98 T4; the `restore.sh`/`verify.sh` re-apply belongs to STORY-13.03 (S6). Touches §5.3, §8, §9.7, §15, §16. No FR, NFR target, scope or date change |
| Earlier | 1.0.13 (2026-12-15: sets the **CI time budget** (NUT-16 PRF-02, NUT-112 PRF-01, RISK-014, GitHub [#88](https://github.com/sankumar76/Nutrelia-App/issues/88)) before Sprint 2 adds e2e tests. Baseline master push run 49495335035: e2e Firefox 16m17s, WebKit 11m11s, Chromium 8m09s against `timeout-minutes: 20`. **One rule for every CI job:** Green up to 60% of its `timeout-minutes`, **Warn above 60%** (e2e 12 min), **Act above 70%** (e2e 14 min, stop the line for e2e-adding stories), and the timeout is never raised to absorb growth. **Tactics in order:** T1 shard each engine (`browser × shard` matrix, standing authority to add a shard), T2 engine-agnostic tests run once on Chromium (existing convention), T3 per-test cost hygiene, T4 architect review. Removing or sampling tests, assertions, viewports, registry rows or engines, more workers, fewer cross-browser runs and longer timeouts are not budget tactics. **Who checks:** reviewer-performance at each story gate that adds e2e tests or changes CI; QA in every sprint regression with a next-sprint forecast. Firefox is already in Act, so a **ci.yml enabler is needed now** (Chromium 2, WebKit 3, Firefox 4 shards), before the first Sprint 2 story that adds e2e tests merges (§9.2 "CI time budget", §7 NFR-07, §13, §15, §16). Also §9.5 action 1 names the Vercel setting by its new name, "Enable access to System Environment Variables" (formerly "Automatically expose System Environment Variables"; NUT-12 SEC-12). No FR, NFR target, scope or date change) |
| Earlier | 1.0.12 (2026-12-14: closes NUT-19 story-gate conditions C55 and C56 (D-033). **C55 (QLT-02):** a machine-readable refusal `reason` joins the §6 error contract: a closed, untranslated union in `src/lib/errors.ts`, one allowed `code` per reason. The 18+ block answers `{ code: "VALIDATION", message, reason: "UNDERAGE" }` with no `fieldErrors`. The client branches on code, then reason, and never on display text. TGT-07's refusal uses the same field (§4). **C56:** §8 rule 2 records that the credential-account profile hook stays fail-closed (D-033 (3), QLT-01/SEC-02), and how set-password, account-linking and other non-sign-up account flows get their own explicit context. §5.1 rule 2 adds that every later write of `profile.date_of_birth` re-runs the server 18+ check (SEC-03); the outcome for an existing account is OQ-ARCH-14 for the product-owner. §10 tree names `lib/age.ts`, `server/auth/registration.ts` and the NUT-18/19 auth files (STD-05). Developer work goes to C57 (§16). No FR, NFR target, scope or date change) |
| Earlier | 1.0.11 (2026-12-14: rules on the C51 measurement deviations (GitHub #70, PR #78, `nfr.yml` run 49293152104) and settles the architect part of C38 (DEF-013). **All three deviations accepted:** the 404 is timed by the `probe` command; `/` is guarded by the signed-in `entry` step (307 to `/diary/<date>` and hop time, both error level) and its LCP estimate becomes information only (reviewer-performance PRF-03), with a real-browser measurement as follow-up [#79](https://github.com/sankumar76/Nutrelia-App/issues/79); signed-in budgets are judged by `scripts/nfr-lighthouse.ts`. **Throttling corrected (PRF-01):** the `perf` preset applies devtools throttling (562.5 ms emulated latency per request), not simulated throttling. It stays for LCP and CLS, and a method guard fails the run if it changes. **PRF-04 server response moves from Lighthouse `server-response-time` to the unthrottled probe**, same 600 ms error, a new 200 ms warn, on every measured URL including the signed-in Diary (PRF-02) and the `/` hop. **Runner baselines (PRF-05):** a 1.2 × baseline LCP warn, and RISK-019 triggers re-derived from the runner. PRF-06 to PRF-09 dispositions recorded. PR #78 changes R1 to R6 (§7 "C51 measurement ruling", §9.2). **C38:** no rewrite; recommends closing DEF-013. No FR, NFR target, scope or date change; no budget loosened) |
| Earlier | 1.0.10 (2026-12-13: records two delivery-lead answers, no redesign. **OQ-ARCH-13 closed (D-030):** answered YES; on the preview the sign-up form accepts test domains only (C45 predicate); A-ARCH-12 is decided behaviour, built in the EPIC-02 "Preview outbox hardening" enabler per PRD v0.8; interim per D-032 (5) (§8 "Preview outbox", §16). **Standard Protection scope (D-031):** covers preview and generated deployment URLs, not production domains; the production `.vercel.app` domain and any custom domain are public, so HS-4 applies (§9.5 rows "Production Branch = `release`" and "Vercel Authentication on"). Also: merged `origin/master` (v1.0.8, PR #63) into PR #31; this file kept v1.0.9 whole per gate-log NUT-17 story gate ruling 9, which already contains v1.0.8. No FR, NFR target, scope or date change) |
| Earlier | 1.0.9 (2026-12-13: closes the architecture follow-ups of the NUT-13 post-merge ruling (D-026) and the NUT-17 reviews. **C45:** on the preview only synthetic recipients are stored, shown or sent, for both transports. A real-looking recipient is dropped (no send, no row) with a typed `VALIDATION` result and one fixed log line; it is never redacted and kept. Reserved-domain mail goes to the outbox only, never to Resend. Read path filters too (§4 C14, §5.1, §8 "Preview outbox"). **C46:** `DEV_PAGES_KEY` HTTP Basic gate on `/dev/*` in `proxy.ts`, required by the env schema on the preview, SHA-256 + `timingSafeEqual`; **OQ-ARCH-12 closed** (§8 "Developer pages", §9.5, §16). **C42 amended:** purge on write plus a 7-day read filter plus backup table-data exclusion; no scheduler (§4 C16, §9.7). **NUT-17 SEC-03:** §8 no longer says session tokens are stored hashed; `verification.storeIdentifier: "hashed"` binds STORY-02.03 (§8, §5.2). **NUT-17 SEC-01:** sign-up throttle designed next to AUTH-06: per IP, per email and per User ID, plus a hosted global cap, in `auth_attempt` with a new `action` column (§8 "Sign-up throttle", §5.1, §6). **STD-07:** §10 tree carries the NUT-13 and NUT-17 files. **PRF-01:** `nfr.yml` measures the Diary with a signed-in session in a second Lighthouse pass; `/` at warn level with a 2,600 ms entry-point budget (closes the D-024 (3) architect ruling) (§7). Carries v1.0.8 unchanged. No FR, NFR target, scope or date change; one product question (OQ-ARCH-13)) |
| Earlier | 1.0.8 (2026-12-12: JS budget ruling for NUT-17 `/register` (225.35 KiB) and NUT-18 `/login`. No budget exception and react-hook-form stays: the browser loads the form's Zod schema lazily inside the resolver, so Zod (about 29 KiB of the route's own 55 KiB) leaves the first-load JS; zod-free `*-fields.ts` contract files; a lint guard keeps Zod out of `src/components`; a failed schema load falls back to server validation; deferred-chunk rule and gate treatment for reviewer-performance (§7 "Form routes", §10 UI rule 1, §15, §16). Projected `/register` about 197 KiB, from analysis of the chunks; the developer's PR figure is the verification. #47 (compiled `cn`, −19 KiB floor) is the pre-decided fallback, and its generation point is ruled: a committed tables file with a staleness guard test (§10 UI rule 2). No FR, NFR target, scope or date change) |
| Earlier | 1.0.7 (2026-12-11: rulings on the NUT-15 reviews and the NUT-17 / NUT-19 prep questions. STD-01: `src/messages/error-page.en.json` is the one recorded exception to the single message file, for root error boundaries only, pinned by a guard test (§10, §4 C13, §7 NFR-10, §8 error surfaces). STD-05: §10 tree updated. SEC-03: the `get-nonce` duty belongs to the first story that mounts a `react-remove-scroll` component (§8, §16). PRF-01: the JS budget unit is KiB, 200 KiB = 204,800 bytes (§7). NUT-19 OQ-2 and NUT-17/18 QA questions: no Better Auth HTTP handler is mounted by default (a later one forwards an explicit allow-list), so `POST /api/auth/sign-up/email` answers 404 (NUT-17); every user insert is refused without a server-verified adult date of birth (NUT-19); `input: false` privileged fields, `username` limits 3-20, Better Auth limiter off, one-Argon2id login timing rule, common-password file traced into the bundle (§8 sign-up surface; ADR-002 amended); Prisma adapter `transaction: true`, no FK on `auth_verification`, no IP or user agent on sessions (§5.1). OQ-3: atomic outcome is the rule; one transaction first, compensating delete only as a tested fallback (§5.1). OQ-10: no backfill of `profile`; a missing row is tolerated (§5.1). NUT-17 prep: session cookie introduced by NUT-17, consent rule is for the first checkbox story (S2), Zod import wording for Node-run files (§8; ADR-007 wording amended). No FR, NFR target, scope or date change) |
| Earlier | 1.0.6 (2026-12-11: rulings on the NUT-15 QA open questions routed by product-owner. OQ-2: `/dev/fail` and `src/app/global-error.tsx` are owned by STORY-01.08 Observability (S2), gated like `/dev/components` (`local`, `ci`, `preview`), GitHub [#45](https://github.com/sankumar76/Nutrelia-App/issues/45) (§4 C15, §7 NFR-13, §8 error surfaces, §10). OQ-10: new §8 cookie inventory; `sidebar_state` is a functional preference cookie that needs no consent (feeds STORY-13.01, NFR-04, NFR-14). OQ-11: `nfr.yml` Lighthouse assertions fixed; LCP render delay is a diagnostic (300 ms target, warn only), not an assertion, because Lighthouse's simulated throttling does not compute it (§7). Carries v1.0.5 from PR #31 unchanged. No FR, NFR, scope or date change) |
| Earlier | 1.0.5 (2026-12-05: rulings on GitHub #33 and the NUT-14 review wave, plus gate condition C26. **New ADR-007:** production CSP gains `style-src-attr 'unsafe-inline'` (attributes only; `style-src`, `script-src` unchanged), landing in NUT-15 (§8). Approved: shadcn `field` replaces the empty `form` item, with the forms convention in §10. The `cn` package replaces `clsx` + `tailwind-merge`, configured once in `src/lib/utils.ts` (QLT-03). `shadcn` is a devDependency, `radix-ui` is the unified package, and `baseColor` is `neutral` (ADR-005 amended). The Sonner style-nonce bridge, `get-nonce` for Radix style singletons, Zod jitless and Inter `preload: false` are covered in §8 and §11. JS budget measurement is in §7 (PRF-01). C26: §10 tree (STD-09), §5.3 migration wording (QLT-07, closes #25), `pg-connection-string` approved (STD-18), npm `allow-scripts` watch item (QLT-10), production refusal names its variable (SEC-12, §9.2 rule 1). No FR, NFR target or date change) |
| Earlier | 1.0.4 (2026-12-04: rulings on the NUT-12 reviews. PRF-01: uptime monitors target a new DB-free `GET /api/live`; `/api/health` stays the deep check (AC-6 unchanged) and must never be polled on a schedule (§6, §7 NFR-08, §9.3, §9.4, §9.5 8b, §10). PRF-02: `postinstall: prisma generate`, CI drops its explicit generate step so every run proves a clean checkout builds (§9.2 rule 3). SEC-01: `vercel-build` guard also refuses `VERCEL=1` with empty `VERCEL_ENV` and a non-preview `VERCEL_TARGET_ENV` (§9.2 rule 1). SEC-02: seed environment guard due with STORY-02.02 (§9.2 rule 4). No FR or date change; NFR-08 measurement wording to product-manager (§16)) |
| Earlier | 1.0.3 (2026-12-04: gate condition C20 (D-017, SEC-10) and GitHub #22 (NUT-13/NUT-14). §8 redirect rule and `style-src-attr` position tightened (ADR required); §10 `/dev/components` gallery; §11 Inter via `next/font/google`, shadcn/Tailwind 4 helper packages, `@axe-core/playwright` and `yaml` dev dependencies. No FR, NFR or date change) |
| Earlier | 1.0.2 (2026-12-04: rulings from the NUT-11 reviews, consolidated list section C. §7 rendering trade-off of the per-request CSP nonce (PRF-04); §8 `style-src-attr` rule; §9.2 `vercel-build` env check fails the deploy (QLT-11), one `VERCEL_ENV` rule for NUT-12 OQ-1 (ADR-001 amended), single gate job when branch protection lands (PRF-08); §10 next-intl message rule (PRF-07); §11 ESLint 9.x and the `effect` override (STD-02); §13 e2e secret-free rule (SEC-09); §15 public repository note. No FR, NFR or date change) |
| Earlier | 1.0.1 (2026-12-03: closes PO consistency finding F-04. New §9.7 specifies the backup job: twice-daily `pg_dump` in GitHub Actions, `age`-encrypted, switched on by repository settings only. It proposes a 0.5-story enabler in S6, splits H6 so the backup credentials are due by Wed 6 Jan, and adds a one-command restore drill. Also records three §4 rulings on UX spec v0.7 §6.T: Gain gets maintenance targets (A-29), the refusal code is `CALORIES_BELOW_MAINTENANCE` (A-31), and a natively disabled Lose option is kept. Touches §3, §4, §7 NFR-08, §8, §9.2, §9.4, §9.5, §9.6, §10, §13, §14, §15, §16. No FR, NFR or date change) |
| Earlier | 1.0 (2026-12-03: aligned with PRD/release plan v0.5 for G2 condition C9: 59 v1.0 FRs incl. TGT-07 safety rule (§4 C05, §14), short S9 and moved sprints (AUTH-05 S4, LOG-03 S5, CAL S8), D-006 parser target, D-009 no no-match counter in v1.0, D-010 invite-only/legal review. Builds on 0.2: fork preview, §9.5 setup actions) |
| Owner | solution-architect |
| Status | In Review (input to lean G4 = G3 + G4 checklists) |
| Date | 2026-12-03 |
| Inputs | PRD v0.5 (59 v1.0 FRs, NFR-01..20), release plan v0.5 (S1-S9, G8-ready Tue 19 Jan 2027), UX spec v0.6 + review notes (approved 2026-11-19, binding), REQUIREMENTS.md §2.3/§10/§11, decision log D-001..D-012, gate-log G2 attempt 3 (condition C9) |
| Scope | Builds v1.0 (S1-S9). v1.1 items appear only where the design must leave room for them |
| ADRs | [ADR-001](adr/ADR-001-platform-hosting.md) platform/hosting · [ADR-002](adr/ADR-002-authentication.md) auth · [ADR-003](adr/ADR-003-food-data-model.md) food model · [ADR-004](adr/ADR-004-free-text-parser-matching.md) parser/matching · [ADR-005](adr/ADR-005-ui-library-shadcn.md) shadcn/ui · [ADR-006](adr/ADR-006-reference-data-ingestion.md) INDB/IFCT ingestion · [ADR-007](adr/ADR-007-csp-style-src-attr.md) CSP `style-src-attr` |

Gate condition C100 (D-064 (7), the NUT-98 / NUT-116 overlap) is answered in §8 "Developer pages" ("Proxy order with
the request ID"), §9.3 (two new `OPS_EVENTS` rows, "Request ID") and §16 "v1.0.29 ruling" (file resolutions, tests
T1 to T12, merge order) (v1.0.29).
The D-066 (7)(c) H6b and NUT-220 check is answered in §9.3 "H6b and the target set". The NUT-223 SEC-I2 / QLT-I1
wording is fixed in §11 "Approved temporary override" (v1.0.30).
The NUT-98 review items SEC-02, STD-03 and STD-09 (v1.0.26) are answered in §8 "Developer pages" ("Hosted signal"),
§4 C15, §10 and §5.3 point 5, and summarised in §16.
Gate conditions C88 (NUT-97 story gate, D-056) and C91 (SEC-12, D-057) are answered in §8 "Login lockout redesign
(C72 with SEC-12)", §8 "Login throttle order", threat row B1, §9.5 "HS-4 lift checklist", §15 and §16 (v1.0.25).
Gate condition C83 (NUT-211 story gate, D-047) is answered in §8 T4 for its architecture part: (1) "The destructuring
is a plain `const`" and (2) "`process` is the Node.js global" (v1.0.23); the tests tree (N3) is in §10.
The NUT-214 review items (v1.0.24) are answered in §8 T4 (reason labels, the `process` rule's scope and residuals),
§8 "C54 (b) runtime proof" (the SEC-02 condition for NUT-116 T7) and §10 (the new tripwire files).
GitHub #88 PRF-02 (CI time budget, RISK-014) is answered in §9.2 "CI time budget"; the enabler it needs is specified there.
Gate condition C109 (NUT-225 story gate, D-070 (3); GitHub #156, PRF-03) is answered in §9.2 "Setup-step bound" (v1.0.31; attempt budget amended in v1.0.33 for D-071 (2)).
The D-074 (3) cause and fix analysis is in §9.5 "Why `master` stays Production, and the fix options" (v1.0.36).
The D-073 (5) architecture action (HS-4 incident, RISK-025) is answered in §9.5 "Production Branch: observations and the pre-sync check" (v1.0.35).
Gate conditions C55 and C56 (NUT-19 story gate, D-033) are answered in §6 "Refusal reason" (C55), §8 "Sign-up and
sign-in surface" rule 2, §5.1 rule 2 and §10 (C56).
Gate condition C26 (NUT-12 story gate, D-019) is answered in §10 (1, STD-09), §5.3 (2, QLT-07), §11 (3, STD-18) and §9.2 rule 3 (4, QLT-10) and rule 1 (5, SEC-12).
Gate condition C5 is answered in §9.4 (a: capacity), §9.5 (b: preview setup), §9.6 (c: licences) and ADR-006 (d: load format).
Gate condition C9 is answered in §4 (C05 safety rule), §12 row 5 (date navigation across S5/S8), §14 (59 FRs with sprints) and §7 (NFR rows restated to PRD v0.5).

## 1. Architectural drivers

Ranked quality attributes: **(1) security and privacy of health data** (NFR-03/04/14/17, DPDP/GDPR, 18+ only) ·
**(2) speed of the primary flow** `Chapathi 2, Dal 1 cup` (NFR-01, NFR-11, GOAL-01) · **(3) delivery speed and
simplicity** (~80.5 stories in 8 five-day sprints plus a 3-story S9 to Tue 19 Jan 2027 (D-011), one developer agent, vertical slices D-001) · **(4) $0 hosting with
explicit upgrade triggers** (NFR-12) · **(5) accessibility** WCAG 2.2 AA (NFR-05) · **(6) v1.1 additive** (public DB,
sharing, activity, import, admin) without rework.

Constraints: stack in `CLAUDE.md` §1; Vercel Hobby + Neon Free; agents never deploy or configure hosting (D-002);
synthetic data only outside production (D-005, NFR-20); approved UX is binding.

## 2. System context (C4 L1)

```mermaid
C4Context
  title Nutrelia v1.0 — system context
  Person(user, "User (18+)", "Logs food, sets targets, phone or laptop browser")
  Person(owner, "Santhosh (owner)", "Sets up hosting, supplies reference data, holds backup key")
  System(nut, "Nutrelia web app", "Next.js on Vercel + PostgreSQL on Neon")
  System_Ext(mail, "Resend", "Transactional email (verify, reset)")
  System_Ext(sentry, "Sentry", "Server error tracking and alerts")
  System_Ext(gh, "GitHub", "Code, CI, encrypted backups")
  System_Ext(ref, "INDB / IFCT 2017 files", "Offline datasets, loaded by seed")
  Rel(user, nut, "Uses", "HTTPS")
  Rel(nut, mail, "Sends email", "HTTPS API")
  Rel(nut, sentry, "Error events (no PII)", "HTTPS")
  Rel(gh, nut, "Owner syncs his fork; fork master triggers a Vercel Preview build")
  Rel(owner, ref, "Supplies files")
```

Trust boundaries: **B1** browser ↔ Vercel (internet) · **B2** app ↔ Neon (TLS, credentialed) · **B3** app ↔ Resend /
Sentry (third-party processors) · **B4** GitHub ↔ Vercel build, npm supply chain, CI secrets · **B5** owner's machine
(reference files, backup private key). v1.1 adds **B6** app ↔ Open Food Facts / USDA (untrusted responses).

## 3. Containers (C4 L2)

| Container | Responsibility | Technology | Communicates with | Scaling approach | Owner |
|-----------|----------------|------------|-------------------|------------------|-------|
| Web client | Rendered pages, interactive islands (Add food live search, forms, ring), URL state | React 19 (RSC + client components), Tailwind 4, shadcn/ui, TanStack Query | Next.js app over HTTPS (RSC payloads, Server Actions, JSON route handlers) | Static assets on Vercel CDN | developer |
| Next.js app | Pages (RSC), Server Actions (mutations), route handlers (search, match, export, cron, auth, health), domain logic | Next.js 16 App Router on Vercel Functions (Node 24, Fluid compute), Prisma 7 | Neon (pooled TLS), Resend, Sentry | Vercel autoscaling per request; single region `sin1` (or `bom1`, ADR-001) | developer; hosting Santhosh |
| Database | System of record: users, sessions, profiles, targets, foods, diary, reference data | PostgreSQL 17 on Neon (Free), `pg_trgm` | Next.js app; GitHub Actions backup job (read-only role) | Neon autoscaling 0.25 CU (cap set by Santhosh); paid tier at §9.4 triggers | Santhosh (hosting), developer (schema via Prisma Migrate) |
| CI and backup runner | Lint, type-check, tests, build, security scans; twice-daily encrypted `pg_dump` (§9.7; built in S6, switched on by H6a) | GitHub Actions | GitHub, Postgres service container; Neon (backup only, read-only role) | Concurrency groups; path filters (§9.2) | developer (workflows), Santhosh (secrets) |
| Email provider | Verification and reset email | Resend (free) behind an `EmailSender` port; `outbox` adapter on preview/test | Next.js app | Provider-managed | Santhosh (account, domain) |
| Error tracking | Server error events with request ID, alert rules | Sentry SaaS (free) via `@sentry/nextjs`, server-side only | Next.js app | Provider-managed | Santhosh (account) |

```mermaid
flowchart LR
  B[Browser: RSC + client islands] -- HTTPS --> V[Vercel: Next.js app<br/>pages, Server Actions, route handlers, cron]
  V -- TLS pooled --> N[(Neon PostgreSQL 17<br/>pg_trgm)]
  V -- HTTPS --> R[Resend]
  V -- HTTPS --> S[Sentry]
  G[sankumar76 repo + Actions CI] -- owner presses Sync fork --> F[sanprojects76 fork: master]
  F -- Vercel Git integration, Preview build --> V
  G -- daily pg_dump, read-only role --> N
```

## 4. Components (C4 L3) — Next.js app

Layering (enforced, §10): `app` (routes, pages, components) → `actions` / route handlers → `server/services` →
`server/repositories` + `lib`. `lib` is pure (no I/O) and runs in browser and server.

| ID | Component | Location | Responsibility |
|----|-----------|----------|----------------|
| C01 | App shell and design system | `src/components/ui`, `src/components/app-shell`, `src/app/(app)/layout.tsx`, `globals.css` | shadcn/ui primitives, UX §7 tokens light/dark, sidebar (≥ 768 px) and bottom bar (< 768 px), skip link, toasts, error/not-found pages (SCR-24) |
| C02 | Auth | `src/server/auth`, `src/actions/auth.ts`, `src/app/(auth)/*` | Better Auth config (ADR-002), register (18+ gate, reserved IDs, common passwords, disclaimer + privacy consent), login by ID or email, throttle, verify, reset, change password, guards `requireUser()` / `requireVerifiedUser()` |
| C03 | Account and data rights | `src/server/services/account`, `src/app/api/me/export`, `src/actions/account.ts` | Streamed export JSON / CSV-zip, schedule and cancel deletion, deletion banner (SCR-31) |
| C04 | Profile and onboarding | `src/server/services/profile`, `src/app/(app)/onboarding/[step]`, `src/app/(app)/settings/profile` | 4-step wizard with resume, profile edit, BMI card |
| C05 | Targets engine | `src/lib/targets`, `src/config/nutrition-guidelines.ts`, `src/server/services/targets` | Mifflin-St Jeor, guideline constants (ICMR-NIN / General), floors, grams/percent, water 35 ml/kg, target history; **TGT-07 safety rule** (below) |
| C06 | Food catalogue | `src/server/repositories/food`, `src/server/services/food`, `src/components/food` | Personal food CRUD, serving units, aliases, shared editor (label layout, 15% calorie check, copy-from), My Foods |
| C07 | Reference data loader | `scripts/reference/*`, `prisma/seed/reference.ts`, `data/reference/` | INDB / IFCT canonical CSV, idempotent read-only load (ADR-006) |
| C08 | Food search | `src/app/api/foods/search/route.ts`, `src/server/services/search` | Live search across tiers with counts per source/tab, paging, per-source status (no no-match counter in v1.0: D-009, NFR-13; it comes with ADM-04 in v1.1) |
| C09 | Free-text parser | `src/lib/parser` | Pure parser (ADR-004), shared by browser and server |
| C10 | Matching | `src/server/services/matching`, `src/app/api/log/match/route.ts` | Memory → tiers → classify; unit to grams; remembered choices |
| C11 | Diary | `src/server/services/diary`, `src/actions/diary.ts`, `src/app/(app)/diary/[date]/**`, `src/components/diary` | Day view, meal tables, add (quick-add, several items, review), edit/move/delete with Undo, copy yesterday, day summary, source badges, meal chooser, date picker |
| C12 | Nutrition math | `src/lib/nutrition` | Scaling, unit conversion, rounding for display (LOG-12, FDB-03) |
| C13 | Text and strings | `src/lib/text`, `src/messages/en.json` | `toTitleCase()` (UI-CAP), normalisation for search keys, all UI strings (NFR-10; one recorded exception for root error boundaries, §10) |
| C14 | Email | `src/server/email` | `EmailSender` port; `resend` and `outbox` adapters (`EMAIL_TRANSPORT`); when `APP_ENV=preview` a message is copied to the outbox **only when its recipient is synthetic**, and a real-looking recipient is refused for both transports (v1.0.9, C45; §8 "Preview outbox"); templates from `en.json` |
| C15 | Platform services | `src/proxy.ts`, `src/server/security` (NUT-98: `dev-pages-gate.ts`, v1.0.26 STD-03), `src/server/log`, `src/server/config/env.ts`, `src/server/rate-limit`, `src/server/services/throttle.ts`, `src/server/repositories/auth-attempt-repository.ts` | Request ID, CSP nonce and security headers, the `/dev/*` key gate (v1.0.9, C46; §8 "Developer pages"; the pure decision with `node:crypto` lives in `security/dev-pages-gate.ts`, the thin request wrapper in `proxy.ts`), Zod-validated env, structured redacting logger, Sentry init (`instrumentation.ts` `onRequestError`), `global-error.tsx` and the `/dev/fail` probe (STORY-01.08, v1.0.6), `auth_attempt` throttle. **Throttle placement (v1.0.18, NUT-97 STD-01):** `rate-limit/` holds the pure and request-reading parts only (`keys.ts` HMAC key derivation, `client-ip.ts`, `request-ip.ts`); the decision, record, count and purge-on-write live in `services/throttle.ts`, the only caller of `repositories/auth-attempt-repository.ts`, because the ESLint layering zone lets only `src/server/services` import repositories |
| C16 | Scheduled jobs | `src/app/api/cron/daily/route.ts` | Daily (Vercel cron, `CRON_SECRET`; Vercel runs cron only on production deployments, so it is inactive on the v1.0 preview and tested in CI): purge accounts past grace, expired sessions/tokens, `auth_attempt` > 24 h, soft-deleted diary rows > 24 h, outbox > 7 days, never-verified accounts > 7 days (C76, v1.0.44). Because this job never runs on the preview, the outbox and `auth_attempt` also purge **on write** (v1.0.9, C42; §8), and never-verified accounts purge on sign-up and log-in (§5.2 "Never-verified accounts") |

**TGT-07 safety rule (D-007, BR-014; S3).** One pure function in C05, `evaluateTargetSafety(profile)` in
`src/lib/targets/safety.ts`, returns `{ applies, reasons: ('PREGNANCY' | 'BREASTFEEDING' | 'LOW_BMI')[] }`. The rule applies when
`profile.conditions` contains Pregnancy or Breastfeeding, or the BMI from `height_cm` and `current_weight_kg` (the same PROF-01
function) is below the threshold. The threshold is **`TARGET_SAFETY.lowBmiThreshold = 18.5`** in `src/config/nutrition-guidelines.ts`,
next to the other constants (NFR-18, PRD A-02). The dietitian may change it (D-008); the constants summary for the dietitian (S2 enabler)
lists it. It is enforced on the server, and the UI only mirrors it:
- `saveOnboardingStep` / `updateProfile`: when the rule applies, a goal of LOSE is refused with field error `GOAL_LOSE_BLOCKED`, which
  the UI shows next to the banner. A profile change that makes the rule apply while the goal is LOSE is refused the same way, so the user
  must choose "Stay the same" or Gain in the same form. No stored goal is changed silently.
- `previewTargets` / `saveTargets`: when the rule applies, recommended targets use maintenance energy (no deficit, weekly rate 0).
  **This holds for every goal, Gain included: no surplus while the rule applies** (confirms UX A-29, v1.0.1). Any energy change
  in pregnancy or breastfeeding is a clinical choice, and the dietitian may revise it (D-008, H5). The weekly rate is not
  required and is stored as 0, and a submitted rate is ignored. The user may still raise calories by hand (TGT-02).
  ASSUMPTION A-ARCH-09: custom calories (TGT-02) cannot go below maintenance while the rule applies (the safer reading of
  "targets equal maintenance"); every other custom value keeps its normal bounds and the BR-002 floor.
  - **Refusal code (UX A-31, v1.0.1; carried by `reason` from v1.0.12, §6):** `saveTargets` returns `VALIDATION` with
    `reason: "CALORIES_BELOW_MAINTENANCE"` and a field error on `calories` whose text the server renders from `en.json` with
    `{ entered, maintenance }` in whole kcal (field-error values are display texts, §6). It checks the effective calorie target in grams and
    in percent mode alike. Because the whole targets form is saved together, a save that changes only Water or another field
    is still refused while saved calories are below maintenance (UX 6.T SCR-21).
  - The targets read model returns `safety: { applies, reasons, maintenanceKcal }`, so SCR-07, SCR-20 and SCR-21 can fill
    `{maintenance}` and show the EAC-6 notice without computing anything in the browser.
  - The BR-002 floor message is shown only when maintenance itself is below the floor. When both rules apply, the refusal wins, as in UX 6.T.
- UI: the Lose option is disabled with its reason, and the advice banner ("talk to a doctor or dietitian") shows on SCR-06 step 3,
  SCR-07 Targets and SCR-20 Profile. It also shows on SCR-21 if product-owner accepts UX A-30; this has no technical impact.
  The banner text is in `en.json`. Colour is never the only cue (NFR-05).
  - **Disabled Lose (v1.0.1 ruling): keep the UX 6.T approach.** Use the shadcn `RadioGroupItem` with `disabled`, the
    visible reason linked to the group with `aria-describedby`, and the hidden label "Lose (not available)".
  - A focusable `aria-disabled` item is **not** used. Radix `RadioGroup` selects on arrow-key focus, so that item would need
    custom key and selection handling around the primitive. ADR-005 allows accessibility edits, but this one adds risk
    for no gain, because the spec's approach already gives the reason in text and in the group description. APG radio groups
    also skip disabled options.
  - Verification: axe on the three screens, plus the QA screen-reader pass (NFR-05).
- No schema change: the rule reads existing `profile` fields, and each `target` row keeps its `formula_version`.
- Tests: golden unit tests for each reason and the threshold edges (BMI 18.49 / 18.5), and an integration test that the action refuses
  LOSE even when the UI is bypassed (NFR-15).

## 5. Data architecture

### 5.1 Logical model (v1.0; Prisma models mapped to snake_case singular tables)

```mermaid
erDiagram
  app_user ||--o| profile : has
  app_user ||--o{ auth_session : has
  app_user ||--o{ auth_account : "credential (password hash)"
  app_user ||--o{ target : "history"
  app_user ||--o{ weight_entry : logs
  app_user ||--o{ food : "owns PERSONAL"
  app_user ||--o{ diary_entry : logs
  app_user ||--o{ match_memory : remembers
  app_user ||--o{ user_food_unit : remembers
  food ||--o{ food_serving_unit : has
  food ||--o{ food_alias : has
  food |o--o{ diary_entry : "food_id (nullable)"
  food |o--o{ food : "copied_from"
  food ||--o{ match_memory : target
  reference_dataset ||--o{ food : "loaded INDB/IFCT rows"
```

| Entity | Key attributes (beyond id, timestamps) | Notes |
|--------|----------------------------------------|-------|
| `app_user` | email (lowercase, unique), username (lowercase, unique, CHECK = lower), display_username, email_verified, role USER/ADMIN, status ACTIVE/DELETION_SCHEDULED/DEACTIVATED, deletion_requested_at, deletion_scheduled_for, consent_version, consent_at, disclaimer_at | Better Auth user table (ADR-002). Date of birth is written in the same transaction as the user, only after the 18+ check (PROF-04; v1.0.7 rule below the table) |
| `auth_session`, `auth_account`, `auth_verification` | Better Auth fields; password hash (Argon2id) lives in `auth_account`; `auth_session.token` is the raw random token (the cookie carries it HMAC-signed); `auth_verification.identifier` is stored hashed from STORY-02.03 (v1.0.9, §8) | Sessions 24 h; tokens 24 h (verify) / 30 min (reset) |
| `auth_attempt` | **action LOGIN/SIGNUP/RESET_REQUEST/VERIFY_RESEND** (v1.0.9), key_type ACCOUNT/EMAIL/USERNAME/IP/GLOBAL, key_hash (HMAC), success, attempted_at; index (action, key_type, key_hash, attempted_at DESC) | AUTH-06 and the sign-up throttle (§8); created by the first S2 throttle story, so no migration of existing rows; purged after 24 h on write and by the daily job |
| `profile` | first/last name (Title Case), date_of_birth, sex, country, guideline ICMR_NIN/GENERAL, height_cm, current_weight_kg, goal_weight_kg, goal, weekly_rate_kg, activity_level, diet_preference, allergies text[], conditions text[], units, time_zone, onboarding_step, onboarding_completed_at | PROF-05; photo deferred (§12 row 9) |
| `weight_entry` | entry_date, weight_kg; unique (user, date) | Onboarding writes the starting weight; PROF-02 chart is v1.1 |
| `target` | effective_from, calories, carbs_g, fat_g, protein_g, fiber_g, sugar_g, sat_fat_g, sodium_mg, cholesterol_mg, water_ml, is_custom, input_mode GRAMS/PERCENT, guideline, formula_version | History kept; the day's target = latest `effective_from` ≤ day. TGT-03/04 (v1.1) add rows, no schema change |
| `food` | see ADR-003 (catalog, owner, kind, names, normalized_key, base serving, 13 nutrients nullable, origin, origin_record_id, copied_from, status, merged_into, is_verified, edited_by/at) | One table for all catalogues |
| `food_serving_unit` | food, unit_key, label, grams; unique (food, unit_key) | FDB-03 |
| `food_alias` | food, alias, normalized_alias (trigram index) | FDB-11 |
| `user_food_unit` | user, food, unit_key, grams | Remembered grams for a unit on a non-owned food |
| `match_memory` | user, normalized_text, food, unit_key; unique (user, normalized_text) | LOG-09 |
| `diary_entry` | id (client-generated UUID), user, entry_date (local date), meal BREAKFAST/LUNCH/SNACKS/DINNER, food_id (nullable), quantity, unit_key, grams, food_name, serving_label, 13 nutrient values for the amount, source_path, origin_record_id, deleted_at | Snapshot (LOG-SRC-04); index (user_id, entry_date) WHERE deleted_at IS NULL |
| `reference_dataset` | source, version, file_sha256, row_count, attribution, loaded_at | ADR-006 |
| `email_outbox` | to_address, subject, body_text, created_at | Written when `EMAIL_TRANSPORT=outbox` (local, CI) or `APP_ENV=preview`; never in production. **On the preview only synthetic recipients are written or listed** (v1.0.9, C45, §8). 7-day retention: purged on write, hidden on read after 7 days, table data excluded from backups (C42) |

**Sign-up writes and the auth tables (v1.0.7; NUT-19 OQ-3 and OQ-10, NUT-17 QA OQ-2 and OQ-5c).**
1. **User and profile are created atomically (NUT-19 AC-1).** After any outcome, including a failure, there is never an
   `app_user` without its `profile` row or a `profile` without its user. The age check runs before any write.
   - **First choice: one database transaction.** Configure the Prisma adapter with `transaction: true`. Its default is
     `false`, and without it Better Auth's own user and account inserts are not atomic either, so this setting is
     required in NUT-17 whatever NUT-19 decides. Better Auth runs `/sign-up/email` inside that transaction. The spike
     writes `profile` from a database hook that runs **before** commit. **`databaseHooks.user.create.after` cannot do
     this:** Better Auth queues `after` hooks until the transaction commits (checked in the Better Auth source,
     2026-12-11).
   - **Fallback: a compensating delete.** Use it only if the spike shows that the in-transaction write needs
     undocumented internals. Conditions: the age check runs first; any failure after the user insert deletes the
     `app_user`, and the cascade removes its account and session; a failure-injection integration test proves 0 rows
     in `app_user`, `profile`, `auth_account` and `auth_session`; a failed compensation is logged as an error with the
     request ID and no date of birth; the PR records the choice and opens a `tech-debt` issue. What is left at risk is
     a process killed between the two writes. That leaves an adult user without a profile, which rule 2 already
     tolerates. Whether AC-1's words "one transaction" change if the fallback is used is the product-owner's decision.
2. **A missing `profile` row is tolerated, never backfilled (NUT-19 OQ-10).** Accounts created before the NUT-19
   migration are synthetic test accounts (D-005, A-ARCH-07). No migration invents a date of birth, because the 18+
   check was never made for them. Rules:
   - Log in, the shell and the Diary never need a `profile` row.
   - Any later read uses `findUnique` and handles `null`.
   - A `profile` row is created only with a date of birth that passed `isAdult` on the server. No code defaults one.
   - The S3 story that first requires a profile gets an AC for the missing-row case. The product-owner chooses the
     behaviour: ask for the date of birth with the 18+ check, or treat it as not onboarded.
   - The seed writes a `profile` for its demo accounts with a synthetic adult constant (D-005). It inserts or
     ignores and never overwrites an existing row (NUT-19, `skipDuplicates`).
   - The orchestrator does not sync the preview fork between the NUT-17 and NUT-19 merges (already in both stories),
     so the preview never holds such accounts.
   - **Every later write of `date_of_birth` re-runs the server 18+ check (v1.0.12, C56; NUT-19 SEC-03).** Sign-up is
     guarded three times (§8 rule 2). Nothing guards an update, and the 18+ rule cannot be a database `CHECK`
     because it depends on today. Rules for any path that sets or changes `profile.date_of_birth` after sign-up: the
     S3 missing-row case, onboarding, the settings profile edit, and any admin or import path.
     - Each path writes through **one server-only service function** (for example `setDateOfBirth(userId, value)` in
       `server/services`). It calls `checkDateOfBirth(value, today)`, where `today` is `todayInZone(...)` on the
       server, never a value from the client. It writes nothing unless the answer is `adult`. The browser check is help,
       not the gate.
     - A refused write is answered like the sign-up block: `VALIDATION` with `reason: "UNDERAGE"` (§6). The stored
       date stays as it was, so no row ever holds a minor's date.
     - Anything more for an existing account whose owner now gives an under-18 date is a product decision: sign-out,
       scheduled deletion, a support message or nothing. **OQ-ARCH-14, product-owner** (§16).
     - NUT-19 AC-7 applies on every such path: the date is never logged, reported or echoed, and only the service
       that needs it selects it.
     - The first such story adds `CHECK (date_of_birth >= DATE '1900-01-01')` (`ck_profile_date_of_birth`) in its
       migration. This is a database backstop for the clock-free half of the rule.
     - Its integration tests cover each write path. An adult date is stored. A minor's date is refused, no row
       changes and the old date is kept. A `today` value sent by the client is ignored.
     - Hard limit: no story that writes `date_of_birth` after sign-up is Ready until its Dev Context quotes this rule
       and OQ-ARCH-14 has an answer.
3. **`auth_verification` has no user foreign key (NUT-17 QA OQ-2).** It is Better Auth's token table, keyed by
   identifier and value. Do not add a `user_id` column to a Better Auth core table. Rows are short-lived (24 h verify,
   30 min reset). The daily job deletes expired rows. The S8 deletion purge also deletes the rows that reference the
   purged user, in whatever identifier and value format the pinned version uses. In S1 no row is written, because
   verification is S2. NUT-17 AC-1's cascade clause covers `auth_session` and `auth_account`. Dropping
   `auth_verification` from the clause is for the product-owner.
4. **No IP address or user agent on `auth_session` (NUT-17 QA OQ-5c; §8 minimisation).** By default Better Auth stores
   both on every session. Set `advanced.ipAddress.disableIpTracking: true`. Add a `databaseHooks.session.create.before`
   hook that stores both columns empty. An integration test asserts that a new session row holds neither. v1.0 has no
   "your devices" view. AUTH-06 keeps IP addresses only as an HMAC in `auth_attempt` (ADR-002).

**v1.1 additive extension points** (new tables or rows, no change to v1.0 tables): `audit_log` (actor, entity, entity_id,
before/after JSONB, ADM-02); PUBLIC `food` rows + review queue via `status` (FDB-10/17); `recipe_ingredient` (FDB-12);
`external_cache` (source, query hash, payload, expires_at; FDB-16, NFR-02); `friendship`, `share_scope`, `day_privacy`,
`reaction`, `comment`, `notification` (SHR-*); `search_miss` (day, normalized term, count; no user ID; ADM-04, held back from
v1.0 by D-009 / NFR-13); `activity_type`, `activity_log` (ACT-*; the diary summary already takes
a `burnedKcal` input that returns 0 in v1.0); `water_log`; `diary_preferences` (LOG-UI-02; v1.0 uses the fixed default 7
columns from config); `import_job` (IMP-06). Deletion "hidden from friends" uses `app_user.status`.

### 5.2 Classification, ownership, retention

| Class | Data | Retention / deletion |
|-------|------|----------------------|
| Restricted (health, special category) | profile health fields, DOB, weights, targets, diary entries, personal foods, match memory | Until account purge: deletion request → hidden at once (sessions revoked, status DELETION_SCHEDULED) → hard delete (FK `ON DELETE CASCADE`) by the daily job after 30 days (+1 day tolerance, NFR-17); backups age out ≤ 35 days later (A-08) |
| Confidential | email, username, password hash, session tokens (raw in the table, HMAC-signed in the cookie), verification identifiers (hashed from S2), HMAC'd attempt keys | Sessions 24 h; tokens at expiry; attempts 24 h; soft-deleted diary rows 24 h; **never-verified accounts: whole account deleted 7 days after creation, complete by day 8 (C76, NFR-17, v1.0.44; rule below)** |
| Internal | reference foods, config, outbox (preview, synthetic recipients only) | Reference until replaced; outbox 7 days, never in backups (C42) |
| Public | landing/legal pages, attribution | n/a |

**Never-verified accounts (C76, PRD v0.15 NFR-17, A-16; v1.0.44).** An `app_user` row with `email_verified = false`
and `created_at` more than 7 days ago is deleted with everything that belongs to it. Rules for the purge story:
1. **One function, three callers.** `purgeNeverVerifiedAccounts(now)` in a server service, with the 7 days as one
   config value (A-16: Santhosh may change it before G8). Callers: (a) the daily job (C16) wherever Vercel cron runs;
   (b) **sign-up**, after the throttle and before the email and User ID lookups, so an email or User ID held by an
   expired unverified account is free again (#167 SEC-02); (c) **log-in**, before the credential check, so an expired
   account answers the normal `invalid_credentials` and its owner never signs in after day 7. (b) and (c) are the
   preview trigger, the same purge-on-write pattern as the outbox (C42), because Vercel cron never runs on the preview
   (C16) and §9.2 forbids a database write secret in CI.
2. **What is deleted.** `app_user` with `ON DELETE CASCADE` to `profile`, `auth_session` and `auth_account`; the
   consent fields live on `app_user`. Rows that name the user without a foreign key (`auth_verification`, the preview
   `email_outbox`) are deleted in the same transaction; the story lists which ones name the user in Better Auth 1.7.30
   (checked against the installed source, not assumed). `auth_attempt` keys are HMACs and age out in 24 h.
3. **Query.** Query builder only (§5.3 "Database time zone" point 5; coding standards §10): select at most a
   configured batch of ids where `emailVerified: false` and `createdAt: { lt: cutoff }` (cutoff computed in the app,
   like the `auth_attempt` purge), then delete those ids with `emailVerified: false` repeated in the delete. A new
   index on (`email_verified`, `created_at`) keeps the per-request call to one index probe; it is one migration.
   **0 verified accounts** may ever match: the `email_verified = false` condition is in the delete itself, so a
   verification that lands first wins and a link opened after the delete shows the invalid-link state.
4. **Never fails the request.** A purge error logs one fixed `OPS_EVENTS` line (no email, no id) and the sign-up or
   log-in goes on, like the outbox purge. The call is the same for every identifier, so it adds no per-identifier
   answer; the few-ms gap when it deletes the account being probed is the SEC-03 row-write class, behind the throttles.
5. **Tests.** The PRD's integration test (day 6 kept, day 8 gone, also after a resend or an email change; verified
   account kept) calls the function directly and through sign-up and log-in; plus cascade completeness (no row left
   that names the user) and the invalid-link state after deletion.
6. **Preview limit (issue for product-manager).** On the preview the purge runs only when someone signs up or logs in.
   A quiet preview can keep a never-verified account past day 8 until the next sign-up or log-in. Preview accounts are
   synthetic only (D-005, C45), and production meets day 8 through the daily job. NFR-17 says "every deployment that
   keeps accounts", so this needs either acceptance for the preview or a scheduled trigger. The alternative, a GitHub
   Actions schedule that calls `/api/cron/daily` with `CRON_SECRET` and the Protection Bypass, puts the bypass in a
   second place (C47 line: "automation bypass only for the monitor") and needs reviewer-security and master.
   **Recommended: accept on the preview.**
7. **Account deletion (AUTH-09, S8) has the same preview gap** (30-day purge, daily job only). The AUTH-09 story
   reuses callers (b) and (c) or records the same acceptance; it is not decided here.
No ADR: one function, two new call sites and one index, cheap to reverse.

Owner of all personal data: the user (data principal); Nutrelia (Santhosh) is the data fiduciary/controller.
Processors: Vercel (compute, logs 1 h), Neon (storage, Singapore region), Resend (email address + message),
Sentry (error metadata, PII scrubbed), GitHub (encrypted backups). Listed in the privacy policy (NFR-14).

### 5.3 Migration approach
Prisma Migrate only (NFR-08): `migrate dev` locally, `migrate deploy` (over `DATABASE_URL_UNPOOLED`) in the
Vercel `vercel-build` script for Preview builds of the fork's `master` (ADR-001), never by hand. The first migration
(`20261204120000_enable_pg_trgm`, NUT-12) creates only the `pg_trgm` extension. Each object that needs raw SQL arrives
with the migration that creates its table (v1.0.5, QLT-07):
- the reference read-only trigger (ADR-003), the trigram indexes and the partial unique index come with the `food`
  migration (S4, FDB-01);
- the `diary_entry (user_id, entry_date) WHERE deleted_at IS NULL` partial index comes with the `diary_entry`
  migration (S5, LOG-18).

The raw SQL sits inside the Prisma migration file in each case. Changes follow **expand → contract**: additive in one release, destructive only after
the code no longer uses the column, so a Vercel rollback never meets an incompatible schema. Merged migrations are
never edited. CI fails on drift (`prisma migrate diff --exit-code` against the migrations on a shadow DB).

**Database time zone: sessions are UTC, enforced (v1.0.14, C41; NUT-13 QLT-R2-03, DEF-015, #61).** `@prisma/adapter-pg`
binds a JS `Date` without an offset, so PostgreSQL reads it in the **session** time zone. Every `timestamptz`
written or compared through the query builder is therefore right only when the session zone is UTC. This applies to
Better Auth's `expires_at` writes, the S2 throttle windows, the outbox purge and every later retention filter, not
just one statement. Today no row is wrong: Neon's default is `GMT` (Neon date-and-time docs, checked 2026-12-15) and
the local and CI Docker image starts in UTC. Nothing *enforces* it, though. A local server in another zone, a restore
into a fresh database or a new Neon project would silently shift every instant (DEF-015 showed wrong deletions under
`America/Los_Angeles` and `Asia/Kolkata`). The rule:
1. **The database default, set by a migration.** The C41 enabler STORY-01.12 (not NUT-97; D-039 (4)) adds
   `prisma/migrations/<timestamp>_database_timezone_utc/migration.sql`
   with only this statement (raw SQL inside a migration file, as in this section):
   `DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;`
   - It is a per-database setting, so it reaches every new session on that database, pooled through Neon's PgBouncer
     or direct, on local, CI test databases (each one is migrated by `createMigratedDatabase`), the shadow database
     and the preview. Neon's pooler cannot take a per-connection startup option (the `statement_timeout` note in
     `src/server/db.ts`), so a connection-string option is **rejected**. A per-role setting (`ALTER ROLE`) is also
     rejected: the role name differs per environment.
   - It runs inside the migration transaction, which is allowed for `ALTER DATABASE … SET`. It takes effect for
     sessions opened afterwards. `vercel-build` runs `migrate deploy` before `next build`, so no deployed code runs
     on a database without it. Server connections that the pooler opened earlier report `GMT`, which has the same
     zero offset.
   - ASSUMPTION A-ARCH-14: the role that runs migrations owns the database (Neon creates `neondb_owner` as the
     owner, and the local and CI role is the superuser). If not, `migrate deploy` fails with `must be owner of
     database`, the preview build fails closed and the previous deployment keeps running. Prisma records the failed
     migration, so every later build stops with **P3009** until it is resolved.
   - **A-ARCH-14 fallback runbook (v1.0.18; NUT-149 STD-06, SEC-05).** This is the durable home of the procedure;
     §9.7 and the STORY-13.03 `ops/backup/README.md` link here and do not copy it. Santhosh runs it; agents never
     touch a shared database.
     1. In the Neon SQL editor, connected to the preview database as its owner (`neondb_owner`), run the rule 1
        statement exactly as written above.
     2. In the same owner session, run
        `SELECT setconfig FROM pg_db_role_setting s JOIN pg_database d ON d.oid = s.setdatabase WHERE d.datname = current_database() AND s.setrole = 0;`
        and confirm that the array contains `TimeZone=UTC`. `SHOW TIME ZONE` alone is not enough: Neon's `GMT`
        default looks the same. **Stop here if the row is missing**; marking the migration applied without the
        setting would record a change that never happened.
     3. From a machine whose environment (never a committed file) holds the preview's `DATABASE_URL_UNPOOLED`, run
        `npx prisma migrate resolve --applied <folder name>`, where the folder name is the migration's
        (`20261215190000_database_timezone_utc` in NUT-149). `--rolled-back` first is not needed: `--applied`
        resolves the failed row directly (QA rehearsal AC1-09, NUT-149).
     4. Redeploy the latest `master` build; `migrate deploy` reports no pending migration. On a fresh connection,
        `SHOW TIME ZONE` returns `UTC`.
2. **Asserted by a test through the runtime path.** `tests/integration/database-timezone.test.ts` (STORY-01.12):
   - on a migrated test database, `SHOW TIME ZONE` through `getDb()` (the runtime client, pointed at that database)
     returns exactly `UTC`. Because a server whose own default is already UTC would pass that check too, the test
     also reads `pg_db_role_setting` for `current_database()` and expects `timezone=UTC` there, which only the
     migration writes;
   - the same through a second, direct connection;
   - a `Date` written through the query builder into a `timestamptz` column reads back as the same instant
     (`to_char(col AT TIME ZONE 'UTC', …)` equals the ISO text), and a query-builder `lt` filter on that column keeps
     the exact boundary row (equal is kept, 1 ms older is deleted);
   - a guard in `tests/config/` (with the C44 raw-SQL guard) fails if `src/`, `prisma/` or `scripts/` contain
     `SET TIME ZONE`, `SET timezone`, `set_config('timezone'` or a `TimeZone` / `options=` connection parameter.
     Tests may still open a zoned session on purpose.
   - **Guard scope and allow-list (v1.0.17; NUT-149 OQ-2, OQ-3; confirms the developer's assumptions).** All
     patterns are P1, matched case-insensitively, with any whitespace (newlines included) between words and word
     boundaries at both ends:
     - SQL: `SET [LOCAL | SESSION] TIME ZONE`, `SET [LOCAL | SESSION] timezone` (with `TO` or `=`, also inside
       `ALTER DATABASE` or `ALTER ROLE`), `RESET TIME ZONE`, `RESET timezone`, `set_config('timezone'`. `SET LOCAL`
       still changes what a query-builder comparison in that transaction reads. `RESET` hands the zone back to the
       server default, which is UTC only where rule 1 holds.
     - Connection parameters: `timezone` as a startup option (`-c TimeZone=`, `--timezone=`, URL-encoded or not) and
       a `TimeZone=` URL query key. `PGOPTIONS` and `PGTZ` as whole words: `pg` reads `PGOPTIONS` as startup options,
       and libpq tools (`psql`, `pg_dump`, `pg_restore`) read `PGTZ`.
     - Not matched: identifiers and unrelated syntax, such as `AT TIME ZONE` expressions, `Intl` `timeZone`
       options, the `time_zone` column, other `SET` statements and prose such as "offset time zone".
     - **Allow-list: one entry, matched on path and content.** The path is the single folder matching
       `prisma/migrations/<14 digits>_database_timezone_utc/migration.sql`. Its text, after removing whole-line `--`
       comments and collapsing whitespace, must equal the rule 1 statement exactly (block comments are not removed,
       so they fail). A match anywhere else, a second file in that folder or any added text in that file fails and
       names the file. A missing or renamed migration fails the guard; it never widens it.
     - Scan roots are `src/`, `prisma/` and `scripts/` (whole folders), skipping only `src/generated`, plus the
       root config inputs below. `ops/backup/` joins with
       STORY-13.03, and the `ALTER DATABASE` in `restore.sh` (rule 3) becomes a second path-and-content entry.
       **There is no third entry (v1.0.32, NUT-226 OQ-9).** The `selftest` job makes its second database non-UTC
       through the service container's server default (`TZ`, §9.7 "NUT-226 rulings"), not through a statement. `TZ`
       is not a session-zone pattern. initdb reads it once to write the cluster default, and rule 1 overrides that
       default for each database. libpq and `pg` read `PGTZ`, never `TZ`. A guard case pins this boundary: a workflow
       fixture with `TZ: Asia/Kolkata` is clean, and the same fixture with `PGTZ: Asia/Kolkata` is flagged.
     - **Root config inputs join (v1.0.18; NUT-149 SEC-03, QLT-05; GitHub
       [#106](https://github.com/sankumar76/Nutrelia-App/issues/106)).** `pg` reads `PGOPTIONS` from the environment
       and libpq tools read `PGTZ`, so every file that sets the environment or startup options of a runtime, test,
       seed or database session is in scope. The same patterns apply to: the values of `package.json` `scripts`
       (parsed as JSON, so dependency names are not scanned), root `*.config.{ts,mts,cts,js,mjs,cjs}`, `.env.example`,
       the root Compose files (`{docker-,}compose*.{yml,yaml}`, overrides included), `docker/postgres-init/`,
       `vercel.json` and every file under `.github/` except Markdown (recursive and type-blind: `*.yml` and `*.yaml`
       workflows, the Lighthouse configs, whose `startServerCommand` can set an environment, and any later composite
       action). The list was widened in v1.0.34 (NUT-226 OQ-11, §9.7). Not scanned:
       `node_modules`, `.next`, lockfiles and Markdown. One flagged fixture per new input kind; the scan floor counts
       them. It is built by the next story that edits `tests/config/session-zone-guard.test.ts`, and by STORY-13.03
       at the latest, not in NUT-149. Until then the rule 2 runtime test catches a zone that reaches the integration
       run through a workflow's test-job environment or the `test` script; a zone set only for `start`, `dev` or a
       seed script is the gap #106 closes (Minor: it needs a reviewed code change).
3. **Restore keeps it (§9.7).** `pg_dump` without `--create` does not carry database settings, and
   `_prisma_migrations` comes back with the data, so the migration would not run again. `restore.sh` therefore runs
   the same `ALTER DATABASE` on its target before `pg_restore`, and `verify.sh` asserts `SHOW TIME ZONE` = `UTC` on a
   fresh connection. A recovery into a new Neon project or branch is covered the same way. Built in STORY-13.03 (S6
   backup enabler, D-039 (4)), not in STORY-01.12.
4. **Code never changes the session zone.** No `SET`, no startup option, no per-query zone. Domain days are computed
   in the user's zone in code (`lib/dates.ts`, `todayInZone`), never by the database session. `date` columns
   (`profile.date_of_birth`) stay zone-free and keep their own zone tests (NUT-19).
5. **The D-025 raw `DELETE` returns to the query builder (ruling asked by D-025 (2)).** With the invariant enforced and
   tested, the explicit-instant SQL no longer protects anything that the rest of the schema does not already depend
   on: if UTC were lost, every Better Auth expiry and throttle window would be wrong too. One raw `timestamptz`
   statement would be the odd one out, a standards exception and a pattern to copy. So:
   - NUT-98 (STORY-02.11), which already edits the purge path (C42), rewrites `deleteOutboxOlderThan` as
     `emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })` and returns `count`. The `days` and `now`
     validation stays as it is, and the cutoff stays a `Date` computed in code. It may do this only once STORY-01.12
     (the C41 migration) is on `master`: NUT-98 T4 waits for it (D-039 (4)).
   - The DEF-015 three-zone case in `tests/integration/email-outbox.test.ts` changes from "the same rows whatever the
     session zone" to "the same rows under the enforced default". The C41 invariant test above guards the root
     cause. This is a recorded change of contract, not a weaker test: a session in another zone is now a
     configuration that point 2 refuses.
   - The D-025 (2) exception (d) **lapses when NUT-98 merges**. The C44 call-site guard's allow-list then becomes
     `src/server/health.ts` and `prisma/seed/preview.ts`. Any later raw `timestamptz` comparison still needs an
     architecture ruling.
   - **Closed (v1.0.26, NUT-98 STD-09).** At `92bc4ab` NUT-98 does both. `deleteOutboxOlderThan` calls
     `emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })`. `tests/config/c44-raw-sql-guard.test.ts`
     allows exactly `prisma/seed/preview.ts` and `src/server/health.ts`, and asserts that
     `src/server/repositories/email-outbox.ts` holds no raw SQL. The exception ends when that commit, or a later head
     of PR #138, squash-merges to `master`. "Exception (d)" was only ever the replacement text that D-025 (2) proposed
     for coding-standards §10. That text was never applied: §10 lists (a) trigram search, (b) the `SELECT 1` probe and
     (c) test-harness catalogue queries and DDL. So nothing is deleted from §10, and the proposed (d) text is withdrawn.
     Nobody may apply it later. The raw-SQL rules are now §10 (a) to (c) plus the D-018 `Prisma.raw` sentence.

**Placement (v1.0.14 amended, C66, D-039 (4)).** Points 1 and 2 (the migration, `tests/integration/database-timezone.test.ts`
and the `tests/config/` session-zone guard) are one separate 1-point enabler, STORY-01.12 "Database sessions are UTC,
enforced" (EPIC-01), not NUT-97 ACs. It is on `master` before NUT-97's story gate and before NUT-98 T4, and it keeps the
A-ARCH-14 failure mode (a refused `ALTER DATABASE` on Neon) out of the login-lockout story. Point 3 (`restore.sh`
re-applies, `verify.sh` checks) belongs to STORY-13.03 (S6). Point 5 stays in NUT-98. NUT-97's query-builder windows
rely on STORY-01.12 and do not repeat its tests.

**Sequencing at the data boundary (input to C12).** The first story that writes diary rows (S5, LOG-18 quick-add) creates
`diary_entry` with **all** snapshot columns (`food_name`, `serving_label`, 13 nutrients, `source_path`, `origin_record_id`).
`addEntries` writes the snapshot and the source path from that first entry, so BR-005 holds from S5 with no back-fill.
LOG-SRC-04 (S8) then only shows and tests the stored label. For BR-006, the architecture recommends that `addEntries` copy a chosen
INDB/IFCT food to My Foods from S5, as §6 already specifies. LOG-10 (S7) then adds the visible part (My Foods shows the copy with its
source path) and its ACs. The alternative is to log against the reference row in S5 and copy in S7. That needs a retrofit
migration that re-points S5 entries, which is more work and riskier. The final call belongs to the product owner (C12).

## 6. Interfaces

**Style.** Server Components read data directly through services. **Mutations are Server Actions** (Zod-validated,
return `Result<T> = { ok: true, data } | { ok: false, error: { code, message, fieldErrors?, reason?, retryAfter?, requestId? } }`;
`reason` from v1.0.12, see "Refusal reason" below). **Route handlers** are
used where the browser must fetch, abort or download: Server Actions run one at a time per client and cannot be
aborted, which does not suit 300 ms live search. No public API and no versioning in v1.0; DTOs live in
`src/lib/contracts` (Zod) and are shared by client and server.

| API | Method & path | Request | Response | Errors | AuthZ | Idempotent |
|-----|---------------|---------|----------|--------|-------|------------|
| Food search | `GET /api/foods/search?q&tab=all\|mine&sources=PERSONAL,INDB,IFCT2017&page` | q 0–100 chars | `{ items: FoodRow[], total, countsBySource, countsByTab, page, hasMore, sources: [{ source, status: ok\|timeout\|error }] }` (20 rows) | 400, 401 | session; PERSONAL rows of the caller only | yes (GET) |
| Match | `POST /api/log/match` | `{ text \| items[], date, meal }` (≤ 30 items) | `{ items: [{ raw, parsed, status: matched\|remembered\|choose\|notFound\|needsGrams, chosen?, candidates: FoodRow[] }] }` | 400, 401, 413 | session | yes (no writes) |
| Meal totals | `GET /api/diary/{date}/meals` | — | `[{ meal, count, kcal }]` for SCR-28 | 401 | own diary | yes |
| Export | `GET /api/me/export?format=json\|csv` | — | streamed attachment (JSON document or zip of CSVs, `schemaVersion: 1`) | 401 | own data | yes |
| Daily job | `GET /api/cron/daily` | `Authorization: Bearer CRON_SECRET` | `{ purged: {...} }` | 401 | secret | yes |
| Health (deep) | `GET /api/health` | — | `{ status, db }` (no data); runs `SELECT 1` on Neon | 503 | public | yes |
| Liveness (v1.0.4) | `GET /api/live` | — | `{ status: "ok" }`, 200, `no-store`; **no database access** | — | public | yes |
| Auth | `/api/auth/*` | **Not mounted in v1.0** (404); a later story mounts only an explicit allow-list (§8 rule 1, v1.0.7) | — | — | per Better Auth | — |

**Probe rule (v1.0.4, NUT-12 PRF-01).** Neon suspends compute after 5 min without queries, so anything that queries
the database on a schedule is a keep-warm pinger (§9.4). Uptime monitors and any other scheduled caller use
`/api/live`, which proves the function runtime and its env check are up and never imports `@/server/db` or
`@/server/health`. `/api/health` is for people, QA, CI and incident checks only and is never polled on a schedule.
Both are excluded from the auth redirect, and `src/proxy.ts` must not query the database for them (cookie check only).

`FoodRow` = `{ id, catalog, name, brand, isVerified, sourceLabel, originRecordId, base: { qty, unit, grams, nutrients },
units: [{ key, label, grams }], defaultUnitKey }`: everything the three-line row needs to recompute line 3 locally (UX round 4).

| Server Action (`src/actions/*`) | Input (Zod) | Effect |
|---------------------------------|-------------|--------|
| `register`, `signIn`, `signOut`, `verifyEmail`, `resendVerification`, `changeUnverifiedEmail`, `requestPasswordReset`, `checkResetLink`, `resetPassword`, `changePassword` | form schemas per UX SCR-02..05, 20; `verifyEmail` takes `{ token }` from the link fragment; `changeUnverifiedEmail` takes `{ username, password, newEmail }` (v1.0.18); `checkResetLink` takes `{ token }` and `resetPassword` takes `{ token, newPassword }`, the token from the link fragment (v1.0.19) | ADR-002; uniform responses for unknown email; verification per §8 "Email verification" (v1.0.18); reset per §8 "Password reset link and session revocation" (v1.0.19) |
| `saveOnboardingStep`, `updateProfile` | step schema, UX §6 ranges | Writes profile, starting weight; returns next step |
| `previewTargets`, `saveTargets`, `resetTargets` | grams/percent, guideline | Pure calc in `lib/targets`; saves a new `target` row |
| `createFood`, `updateFood`, `deleteFood` | editor schema (SCR-15) | Personal catalogue only; delete keeps diary snapshots |
| `addEntries` | `{ date, meal, items: [{ entryId (uuid), foodId, quantity, unitKey, grams?, rememberText?, rememberGrams? }] }` | Verified users only; copies reference foods to My Foods (LOG-10); writes snapshots; upserts memory/units; `ON CONFLICT (id) DO NOTHING` → **idempotent**, returned ids are the **Undo token** |
| `undoAdd`, `deleteEntry`, `restoreEntry`, `updateEntry`, `moveEntry`, `clearMeal` | ids, quantity, meal | Delete = soft delete (`deleted_at`) so Undo restores within 5 s; purged after 24 h |
| `copyYesterday` | `{ date, meal }` | Copies yesterday's entries (new ids, same snapshots) |
| `scheduleDeletion`, `cancelDeletion` | typed user ID | Status change, revoke sessions, confirmation email |

**Error codes:** `VALIDATION` 400, `UNAUTHENTICATED` 401, `EMAIL_UNVERIFIED` 403, `FORBIDDEN` 403, `NOT_FOUND` 404
(also used for another user's resource, never revealing existence), `CONFLICT` 409, `PAYLOAD_TOO_LARGE` 413,
`RATE_LIMITED` 429 (with `retryAfter`), `INTERNAL` 500 (generic message + request ID). Messages come from `en.json`.

**Setting the optional fields (v1.0.14; NUT-97 Dev Context gap).** `ResultError` already declares `retryAfter?` and
`requestId?` (`src/lib/result.ts`), but `fail(code, message, fieldErrors?)` and `AppError` can set only `fieldErrors`.
One shape for all optional fields, so that NUT-97 (`retryAfter`) and C57 / NUT-119 (`reason`) do not each add a
positional parameter:
- `src/lib/result.ts` exports `ErrorDetails = { fieldErrors?, reason?, retryAfter?, requestId? }`.
  `fail(code, message, details?: ErrorDetails)` copies only the keys that are set, so the serialised object holds no
  `undefined` keys and the existing `toEqual` assertions stay valid. `failFromError` passes the error's details
  through unchanged.
- `AppError` takes the same `details` as its third argument and exposes `fieldErrors`, `reason` and `retryAfter`.
  `requestId` is added at the action boundary by STORY-01.08, never by a service.
- NUT-97 makes the change (it lands first in lane A) and updates the existing call sites: about six in
  `src/actions/auth.ts` and `src/server/email/email-sender.ts`, from `fail(c, m, { field: [...] })` to
  `fail(c, m, { fieldErrors: { field: [...] } })`. NUT-97 adds `retryAfter`. C57 (NUT-119) adds `reason` and the
  `ErrorReason` type to the same object, as §6 "Refusal reason" says. Where v1.0.12 says "`fail` and `AppError` accept
  it", it means this object.
- `retryAfter` is a positive whole number of seconds, set only with `RATE_LIMITED`. `result.test.ts` pins `fail` with
  each field, and the throttle tests pin code and value together.

**Refusal reason (v1.0.12, C55; NUT-19 QLT-02, STD-08).** A client never works out what happened by comparing display
text. When one `code` covers outcomes that the client must handle differently, the server adds a `reason`:
- **Shape.** `ResultError` gains `reason?: ErrorReason`. `ErrorReason` is a closed union in `src/lib/errors.ts`, next
  to `ERROR_CODES`. In v1.0 the list is `ERROR_REASONS = ["UNDERAGE"] as const`; TGT-07 adds
  `CALORIES_BELOW_MAINTENANCE` (§4), and each later reason is added the same way, with no ruling needed. Values are
  `SCREAMING_SNAKE_CASE` constants. They are never translated, never shown, never built from input, and never carry a
  value (no date, no age). Route-handler JSON error bodies carry the same field. `fail` and `AppError` accept it, so
  `failFromError` keeps it.
- **A reason refines its code and never replaces it.** Each reason has exactly one allowed code, held in a
  `REASON_CODE` map in `errors.ts` and pinned by a unit test: `UNDERAGE` and `CALORIES_BELOW_MAINTENANCE` go with
  `VALIDATION` (400), as NUT-19 AC-5 requires. A client that does not know a reason falls back to the code's
  behaviour.
- **Where it is set.** Only in the refusal mapping of an action or route handler, from the service's typed failure
  (for example `RegisterFailure` `"underage"` becomes `reason: "UNDERAGE"`). Services and `lib/` keep returning their
  own typed failures and never build a `Result`.
- **The 18+ block (binding; implemented under C57).** `registerAction` answers a minor with exactly
  `{ code: "VALIDATION", message: t("underAge"), reason: "UNDERAGE" }` and **no `fieldErrors`**. The copy of the
  sentence on `dateOfBirth` existed only as a signal, so it goes. Any later action that refuses an under-18 date uses
  the same reason (§5.1 rule 2).
- **Client use.** `auth-outcome.ts` maps `code === "VALIDATION"` with `reason === "UNDERAGE"` to `underage`. It checks
  this before field errors and ignores what the message says. The page's `underAge` label is only the text shown, as
  for `conflict` and `internal`, never the key. Every form follows the same order: code, then reason, then
  `fieldErrors` keyed by field name. Comparing `message` or a field text with a label is a review finding.
- **i18n.** The display text stays in `message` and `fieldErrors`, from `en.json`. A copy edit, a second locale or
  rich-text formatting on one side changes no behaviour. The freeze on the `underAge` text (gate-log NUT-19 ruling 4)
  ends when C57 is on `master`.
- **Logging and privacy.** A reason adds no log line. The 18+ block stays unlogged (NUT-19 AC-7). Where an outcome is
  already logged, its reason may go in the closed `reason` field of `log-event.ts`.
- **Alternatives rejected.** A new `ErrorCode` `UNDERAGE`: it would add an HTTP status mapping for a domain detail
  and break AC-5's `VALIDATION`. A reserved `fieldErrors` key (`_block`): the display-text map would stay the
  protocol, and every field loop would have to skip the key. A comment plus a test pinning the two texts (the
  reviewer's interim): the protocol would still be two copies of one sentence.
- **Tests (C57).**
  - `errors.test.ts`: every reason has its code.
  - `result.test.ts`: `fail` with a reason.
  - Action test: the minor result equals the object above, with no `fieldErrors`, and the serialised result holds no
    date.
  - `auth-outcome.test.ts`: `UNDERAGE` gives `underage` with any message (equal, trailing space, empty). A
    `VALIDATION` whose `dateOfBirth` text equals the label but that has no reason does not give `underage`. An unknown
    reason gets the code's behaviour.
  - The existing AC-2 and AC-8 e2e cases pass unchanged.

**Rate limits (v1.0):** login per AUTH-06; **sign-up per §8 "Sign-up throttle" (v1.0.9)**; verification resend 60 s
cooldown, **plus the long windows and hosted `GLOBAL` cap of §8 "Email verification" rule 6 (v1.0.45, C125, #172; not
built yet)**; password reset 5 per hour per email key and per IP key, **plus `EMAIL` 10 per 24 h and a hosted `GLOBAL`
cap of 20 reset mails per 24 h (v1.0.46, D-087 (2), C125, NUT-260; not built yet)** (same `auth_attempt` table, each action counted
separately through its `action` column; order and counting rule in §8 "Reset-request throttle", v1.0.16). **`retryAfter` per action (v1.0.14):** the action's window in seconds, a
constant in `src/config/rate-limits.ts`: `LOGIN` 900, `SIGNUP` 3600, `RESET_REQUEST` 3600, `VERIFY_RESEND` 60. It is
never computed from the rows of the key that tripped (§8 "Sign-up throttle", Response), and the 24 h rules of
`VERIFY_RESEND` and `RESET_REQUEST` do not change it.
Search and match: no app limit in v1.0 (session required); Vercel WAF custom rule available if abused. **Pagination:** search page size 20 with "Show more" (offset; ≤ 20,000 rows).

## 7. NFR tactics

| NFR | Target (PRD §5) | Tactic(s) | Component(s) | Verification |
|-----|-----------------|-----------|--------------|--------------|
| NFR-01 | Diary LCP p75 ≤ 2.0 s (4G); local search p95 ≤ 300 ms @ 20k rows / 20 users; external ≤ 3 s (v1.1) | Diary is an RSC page: one indexed query (`user_id, entry_date`) + current target, no client fetch waterfall; app and DB co-located (ADR-001); self-hosted Inter; JS budget 200 KB/route (measured as defined below the table, v1.0.5); skeletons only after 300 ms. Search: GIN trigram + prefix, one query for rows + one grouped count, 20 rows, TanStack Query with abort and `keepPreviousData`, 300 ms debounce. External adapters (v1.1) behind 3 s timeout, partial results via `sources[].status` | C08, C11, C01 | CI `nfr.yml` (QA dispatches once per sprint) on a local production build: Lighthouse mobile, `perf` preset (applied devtools throttling, v1.0.11) on the **signed-in** Diary (v1.0.9, below), unthrottled server-response probe per URL (v1.0.11), k6 on `/api/foods/search` with 20,000 synthetic rows / 20 VUs; Vitest bench. The hosted preview is not measured automatically (§15) |
| NFR-02 | External failure → local results + notice; 3 s timeout; 24 h cache (v1.1) | v1.0: response already carries per-source status and the UI notice component; v1.1: `ExternalSource` adapter with `AbortSignal.timeout(3000)` + `external_cache` table | C08 | v1.1 fault-injection e2e; v1.0 unit test of the status contract |
| NFR-03 | OWASP Top 10, Argon2id, cookies, CSRF, Zod 100%, parameterised, cross-user tests, 0 High/Critical | ADR-002; Zod on every action/route (lint rule: actions must call `parse`); Prisma only, `Prisma.sql` for trigram; repositories take `userId` from the session, never from input; CSP with nonce, HSTS, `frame-ancestors 'none'`, `nosniff`, strict referrer; Server Action and Better Auth origin checks; npm audit, Semgrep, Gitleaks, Dependabot | C02, C15, all repositories | Cross-user test per repository function (0 failures); CI scans; ZAP baseline in `nfr.yml` against the local production build before G8 (0 High); reviewer-security per story |
| NFR-04 | No trackers before consent; 0 secrets; TLS 1.2+; 0 PII in logs; 0 real personal data in preview/test | No analytics in v1.0; **Sentry per §8 "Sentry contract" (v1.0.15): `@sentry/nextjs` 11 pinned exactly, Node.js runtime only, no client SDK; every `init` carries the all-`false` `dataCollection` (`satisfies ExhaustiveDataCollection`) and the allow-list `beforeSend: scrubSentryEvent`; tracing, logs and metrics off; no `SENTRY_*` variable other than `SENTRY_DSN` is accepted by the env schema (S6, v1.0.17)**; logger accepts an allow-list of fields only (IDs, codes, durations); Vercel HTTPS-only + HSTS, Neon `sslmode=require`; synthetic seed + outbox email on preview | C14, C15, seed | Gitleaks on every push; seed-data scan test (only `example.test` and `resend.dev` test addresses, no real names); Playwright check: no third-party network requests; log sample review per sprint; **C54 (a) tripwire enforces the §8 Sentry contract rules T1 to T8 in CI; C54 (b) whole-envelope stub-transport test (STORY-01.08)** |
| NFR-05 | WCAG 2.2 AA, axe 0 serious, keyboard, reduced motion, SR pass | shadcn/Radix (ADR-005); `eslint-plugin-jsx-a11y` as errors; focus management helpers (route change → H1); `motion-safe:` animations | C01, all UI | `@axe-core/playwright` on every v1.0 screen at 360 and 1440 px; QA manual SR pass (Log in, Add food, Diary) per sprint |
| NFR-06 | No page horizontal scroll at 360/768/1024/1440 | Fluid grid, max 1280 px container, per-table scroll wrapper with sticky first column, bottom bar < 768 px | C01, C11 | Playwright viewport matrix asserts `scrollWidth ≤ clientWidth` on `<html>` |
| NFR-07 | Latest 2 Chrome, Edge, Safari/iOS, Firefox | Baseline-2024 features only; no browser-specific APIs | all UI | Playwright Chromium/Firefox/WebKit on every push to `master`, sharded per engine and held to the §9.2 CI time budget (v1.0.13): the engine set and run frequency are never cut to save time; manual Edge + iOS Safari (Santhosh's phone on the preview) before G8 |
| NFR-08 | Daily backup, RPO ≤ 24 h, RTO ≤ 8 h, restore drill, ≥ 99.5%, Prisma only, 0 drift | `backup.yml` (§9.7): `pg_dump` twice a day (12 h apart, so one dropped or late scheduled run still keeps RPO ≤ 24 h), checked with `pg_restore --list`, encrypted with `age`, 35-day artifact retention; GitHub's failure email goes to Santhosh; Neon 6 h restore window covers recent mistakes; `restore.sh` runbook (RTO estimate < 1 h hands-on); drift check in CI; uptime monitor on the DB-free `/api/live` (§6 probe rule, v1.0.4), so the monitor does not keep Neon awake; database outages surface through Sentry 5xx alerts (§9.3) | DB, CI | Backup round-trip self-test in CI on every change to the backup files (S6 enabler); restore drill record from Santhosh's one-command drill (H6c, S8); CI drift job; monitor report on `/api/live` (3 to 5 min interval accepted, PRD v0.6; it measures app and platform availability, not database availability, see §16) |
| NFR-09 | ≥ 80% lines on `lib/`; named parser tests; journey in CI | Vitest coverage threshold on `src/lib/**`; one test per REQ §6.2 form; v1.0 journey per PRD v0.5: register → onboarding → log food by free text → edit or delete with Undo → export (Copy yesterday, S9, has its own e2e; copy-from-date and share journeys apply from v1.1) | tests | CI coverage gate; Playwright journey |
| NFR-10 | 100% strings in one file | `next-intl` (single locale `en`, no locale routing) with `src/messages/en.json`; `eslint-plugin-i18next` `no-literal-string` on `src/app` and `src/components`; one recorded exception, `src/messages/error-page.en.json`, for root error boundaries only (§10, v1.0.7) | C13 | ESLint in CI; guard test `tests/config/message-files.test.ts` (§10); review |
| NFR-11 | Parser p95 ≤ 20 ms; parse + match p95 ≤ 500 ms (5 items) / 1.5 s (30); ≥ 95% of typed meals parsed correctly, median ≤ 20 s to log a meal (D-006) | ADR-004: pure parser; one batched `LATERAL` trigram query for all items; memory first; thresholds in `config/matching.ts`, tuned in S6 (LOG-07 tuning story) against the phrase set; aliases (FDB-11, S5) lift recall | C09, C10 | Vitest bench; `Server-Timing` header asserted in e2e (warm DB); phrase suite ≥ 100 synthetic meals / ≥ 300 items from foods in the v1.0 data, scored per meal (PRD NFR-11 definition); timed walkthrough for the 20 s median |
| NFR-12 | 1,000 registered / 100 DAU / 50 concurrent; storage alert at 70% (PRD text still says 0.5 GB; restatement pending as C10 (a), see §9.4) | §9.4 capacity model and triggers; Neon pooled connections; `connection_limit` 5 per function instance | DB, ADR-001 | Neon usage page read by Santhosh at each review (agents have no hosting access); k6 at 50 VUs in `nfr.yml` before v1.0 |
| NFR-13 | 100% server errors logged with request ID, no PII; 5xx alert; no usage analytics or per-user search tracking (D-009); no-match counting waits for v1.1 | `proxy.ts` assigns `x-request-id` (always generated, v1.0.27, §9.3); every route/action wrapped by `withErrorBoundary` that logs + reports to Sentry with the ID; Sentry alert rule; search terms are never logged (the logger allow-list excludes `q`) | C15, C08 | Logging and Sentry reporting tested in CI with a stub transport; one alert test before G8 by Santhosh opening `/dev/fail` on the preview (H6b; built by STORY-01.08, §8 error surfaces); a permanent CI e2e check of `/dev/fail` (v1.0.6); log review |
| NFR-14 | Consent + privacy policy at sign-up; export/erasure; attribution page (INDB, IFCT 2017); licence terms recorded before launch; legal review before any public launch (D-010) | Versioned consent stored on `app_user`; consent notice and privacy policy draft (S2 enabler); licence and attribution record (S3 enabler, issue #4, H4); attributions and final privacy/terms pages (S8 enabler); source badges (LOG-SRC-01, S8) | C02, C03, C07 | G8 checklist; e2e on pages and consent capture; licence evidence reference in `data/reference/README.md` |
| NFR-15 | Targets 100% golden; scaling ≤ 0.5 kcal; MET exact (v1.1); constants validated in writing by a dietitian before G8 (D-008) | Pure functions in `lib/targets`, `lib/nutrition`; full precision stored, rounding only for display; every constant, including the TGT-07 BMI threshold, in `config/nutrition-guidelines.ts` so the dietitian reviews one file (S2 constants summary) | C05, C12 | Golden-value unit tests (reference profiles from config, incl. TGT-07 cases); dietitian sign-off record (H5, human action) |
| NFR-16 | Email p95 ≤ 60 s to provider acceptance; link expiry | Send synchronously in the action (provider call ~0.3 s), failures logged and retriable via "Send the link again" | C14 | Resend log check from S2 (sends to Resend test recipients `delivered+<label>@resend.dev`, A-ARCH-08); every preview mail to a synthetic recipient is also copied to `/dev/outbox` (C45) |
| NFR-17 | Export 12 months ≤ 60 s; hide at once; purge ≤ 30 d (+1); backups ≤ 35 d | Streamed export (cursor reads, `fflate` zip for CSV), well under 300 s function limit; deletion = status + session revoke; daily purge job; backup retention 35 days. **Never-verified accounts (C76, v1.0.44):** deleted after 7 days by the daily job and, on the preview, on every sign-up and log-in (§5.2 rule) | C03, C16 | e2e with date manipulation of `deletion_scheduled_for`; DB check; export timing test with 12 months of synthetic data; C76 integration test (day 6 kept, day 8 gone, verified kept) |
| NFR-18 | Constants in one config; ESLint + tsc 0 errors | `src/config/nutrition-guidelines.ts` only; grep test fails if a constant appears elsewhere | C05 | Unit grep test; CI |
| NFR-19 | Usable screens every sprint | Vertical-slice source tree (feature folders); stories merge to `master` after their story gate, and the fork sync turns `master` into the preview (§9.5) | all | Review package checklist (names the `master` commit) |
| NFR-20 | Preview per sprint, separate DB, 0 real personal data, owner-run setup | ADR-001 topology; §9.5 setup actions; synthetic seed (`prisma/seed/preview.ts`) with demo accounts; preview mail only to synthetic recipients, enforced in code (C45, v1.0.9); "test version" banner | DB, C14 | QA verifies the review steps on a local build of the named `master` commit; Santhosh confirms the synced preview opens (review step 3); seed-data scan in CI |

**JS budget measurement (v1.0.5, NUT-14 PRF-01).** "Initial JS per route" means the sum of the gzip sizes (level 9)
of every JavaScript file in that route's first-load list from the production `next build`. Use the build's per-route
bundle manifest, not the terminal summary. The `nomodule` polyfill chunk is excluded, because NFR-07 browsers never
load it. Shared chunks count for every route that loads them. Budget: ≤ 200 KB per route for every v1.0 route
except `/dev/*` (developer pages). Measured this way, `/` was 150.3 KB at NUT-14 head 2d8960d (reviewer-performance).
**Unit (v1.0.7, NUT-15 PRF-01):** "KB" in this budget, in NFR-01 and in coding standards §7 means **KiB (1,024
bytes)**. The budget is **204,800 bytes** of gzip level 9, compared in bytes with no rounding. Every figure recorded so
far used KiB (`/` 150.3, `/diary/[date]` 199.03 = 203,804 bytes at NUT-15 a6b14bf), so no past verdict changes. Reports
give bytes and KiB. **Headroom is not spare capacity.** A Diary route above 190 KiB at the start of a story that adds
client code to it is a planning risk. The scrum-master records the starting figure in that story's Dev Context.
**Enforcement:** a small script, `scripts/check-js-budget.ts`, runs after `npm run build` in the CI `quality` job.
It fails above 204,800 bytes and prints the per-route table. Built as a follow-up ([#35](https://github.com/sankumar76/Nutrelia-App/issues/35)); until then,
each PR that adds client code states the figure using this method. A route over budget is a Major finding. Script notes
(NUT-15 PRF-06):
- Run it after a clean `next build`. Do not trust file timestamps, and fail if a listed chunk is missing.
- List the root-segment floor (`error.tsx`, `not-found.tsx` graph) separately.
- Exclude `/dev/*`.
- (v1.0.8) Fail if a first-load chunk of any route holds Zod. The marker is the `_zod` property that every Zod 4 schema
  carries. List each route's deferred (dynamically imported) chunks with their gzip sizes, for information.

**Form routes: the schema loads lazily (v1.0.8, NUT-17 ruling, 2026-12-12; NFR-01).**
*Measured* (§7 method, Turbopack build of `feat/NUT-17-register` 24202b9):

| Part | KiB gzip |
|------|----------|
| `/register` total | 225.35 (230,756 B) |
| Floor shared by every route (`/`, `/_not-found`) | 170.34 (174,431 B) |
| `/register` own code | 55.0 |

The 55.0 KiB of own code breaks down as:
- Zod about 29 KiB. Zod 4 "classic" attaches every method to every schema, `toJSONSchema` included, so the named
  `zod-surface.ts` list cannot shake it further. A rolldown build of the same four calls gives 22.3 KiB for classic
  and 5.2 KiB for `zod/mini`.
- react-hook-form about 13 KiB.
- Field, label, separator, alert, button, icons and the form's own code about 13 KiB.

The strength meter is our own code in `src/lib/password-strength.ts`, not zxcvbn, and costs about 1 KiB. Dropping
react-hook-form alone gives about 212 KiB. It only gets under 190 KiB if client-side Zod goes too.

*Options weighed:*
- (a) **Drop react-hook-form on auth forms.** This means two form patterns, and client validation either disappears or
  becomes a hand copy of the server rules, which breaks the one-schema rule (§10 UI rule 1). Rejected.
- (b) **Budget exception with an expiry.** It defers the problem. The S2 consent checkbox lands on this route and adds
  more. Rejected.
- (c) **Lazy-load the strength meter.** It saves about 1 KiB. Not required.
- (d) **`zod/mini` for browser contracts.** It saves about 24 KiB but changes how every contract is written. Kept in
  reserve.
- (e) **Load the schema lazily inside the resolver.** **Chosen.** react-hook-form resolvers may be async. Zod is not
  needed for the first render (the H1 and the form are server-rendered) or for hydration, only at the first
  validation, which is on blur or submit. So Zod leaves the first-load list and the one-schema rule stands.
- (f) **Compiled `cn` tables** ([#47](https://github.com/sankumar76/Nutrelia-App/issues/47), −19 KiB on every
  route). This is the floor lever. It stays due before the first S2 story that adds client code to
  `/diary/[date]`. NUT-17 and NUT-18 need it only through the fallback below.

*Projection:* `/register` should come to about **197 KiB** (about 202,000 B).
- The Zod span in `/register`'s own chunk is 28.1 KiB. Without it the chunk goes from 45.28 to 17.21 KiB, cut at the
  first `_zod` helper.
- The async resolver adds a few hundred bytes.
- This is analysis, not a build. The architect's spike build did not run: `npm ci` in the spike worktree failed under
  machine load, and build-lock-3 was held. The developer's measurement in the PR is the verification.

`/login` has no strength meter and no email schema, so it should be at or below `/register`.
**Fallback, pre-decided:** if a route still measures above 204,800 B with rules 1 to 5 in place, the story pulls in
[#47](https://github.com/sankumar76/Nutrelia-App/issues/47) (generation point ruled in §10 UI rule 2). That brings
the floor down by about 19 KiB. It does not take a budget exception and does not drop react-hook-form.

*Rules (binding for every form route):*
1. A Client Component never imports a Zod value at runtime. It imports the zod-free `src/lib/contracts/<x>-fields.ts`
   (field names, message keys, length constants, key guards) and `import type` from `<x>.ts`. The schema module is
   reached only through `zodFormResolver(() => import("@/lib/contracts/<x>").then((m) => m.<x>Schema))`.
2. `zodFormResolver` caches the import promise. A form preloads the schema once it mounts (an effect), so it has
   normally arrived before the first blur.
3. If the import fails (offline, deploy skew), the resolver returns the raw values with no errors, so client
   validation is skipped. The Server Action parses with the same schema and stays authoritative, and its `fieldErrors`
   reach the form through `setError` (§10 UI rule 1). A failed import is not cached, so the next validation retries.
4. **Deferred chunks do not count toward the 204,800-byte first-load budget.** They must not be needed for the first
   render, LCP or hydration. The PR lists them with their gzip size.
5. Guard: ESLint `no-restricted-imports` in `src/components/**` bans `@/lib/zod-config`, `zod`, `zod/*` and
   `@/lib/contracts/*` (except `*-fields` and `field-errors`), with `allowTypeImports: true`. `@hookform/resolvers`
   is banned outside `src/components/dev/**`, where only the `/dev/components` gallery uses it. The rule excludes
   `src/components/dev/**`, because `/dev/*` is outside the budget and its gallery schema imports `z`. A probe in
   `tests/lint/` proves the rule. The #35 script adds the CI check (the `_zod` note above).

*Gate treatment (reviewer-performance):*
- The budget and its severities are unchanged. Over 204,800 bytes is **Major**.
- For `/register` (NUT-17) and `/login` (NUT-18) this ruling **is** the architect referral that the 190 KiB control
  asks for. Between 190 and 200 KiB, report the figure as **Info**, with no new referral, if rules 1 to 5 are met.
- A Zod marker in a first-load chunk, or a static schema import in a client module, is a **Major** finding (it breaks
  rule 1), whatever the total.
- The next story that adds client code to `/register` or `/login` (the S2 consent checkbox) re-measures and is
  referred again above 190 KiB.

**`nfr.yml` Lighthouse assertions (v1.0.6, NUT-15 OQ-11, C32).** QA creates `nfr.yml` (`workflow_dispatch` only) with
NUT-15. URLs on the local production build: `/` (follows the 307 to today's Diary), a fixed `/diary/<date>`, an unknown
URL, and Log in once STORY-02.02 exists. Lighthouse mobile defaults (simulated throttling, 4x CPU slowdown), 3 runs per
URL, judged on the median run. **Error-level assertions (fail the job):** `largest-contentful-paint` ≤ 2,000 ms
(NFR-01), `cumulative-layout-shift` ≤ 0.1 (C32), `server-response-time` ≤ 600 ms (PRF-04, above).
*Corrected in v1.0.11 (C51 ruling below):* `nfr.yml` has always run the `perf` preset, which applies devtools
throttling, not simulated throttling. The URL list and the server-response assertion are replaced by the C51 ruling.
**LCP render delay is a diagnostic, not an assertion.** Under simulated throttling Lighthouse does not compute the
render-delay part of its LCP breakdown (`core/computed/metrics/lcp-breakdown.js`, checked 2026-12-11), and the
breakdown insight takes its figure from the unthrottled trace, so asserting it against a throttled budget would test
nothing. QA's local G-08 run with DevTools throttling (Fast 4G, 4x CPU, median of 5) reports render delay as LCP minus
TTFB for the text LCP element (its resource parts are 0). Target ≤ 300 ms, as QA proposed. It is reported and never
fails a build; above 300 ms is a Minor finding for reviewer-performance with the trace attached; LCP above 2.0 s is Major
(NFR-01 miss). The risk the threshold watches (the H1 waiting for JavaScript, a streamed chunk or a client-only layout
switch) is asserted deterministically in e2e instead: the H1 is in the server HTML and visible with the JS chunks delayed.
**Tooling:** `@lhci/cli` (Apache-2.0), run with `npx` at a pinned exact version inside `nfr.yml`, not a devDependency.
Reports go to a workflow artifact with 7-day retention (§9.4); never the `temporary-public-storage` upload target, which
publishes reports at a public URL. **Timing assertions never run in the default CI run:** only in `nfr.yml` and in
`e2e/perf/` behind `E2E_PERF=true` (D-022, D-023), so they cannot turn `master` red.

**`nfr.yml` measures the signed-in Diary (v1.0.9, NUT-17 PRF-01; closes the architect part of D-024 (3)).** Since
NUT-17 every `(app)` page runs `requireUser()` before its first byte, so an unauthenticated Lighthouse run of `/` or
`/diary/<date>` measures a 307 to `/login` (a 404 until NUT-18), not the Diary. The job also lacks
`BETTER_AUTH_SECRET` and a database, so on the NUT-17 code it does not boot. Owner: **qa-engineer** (owns `nfr.yml`).
Due before the next `nfr.yml` dispatch, and at the latest before the Sprint 1 review evidence is filed. Until then QA
records the Diary LCP and server-response medians as "not measured since NUT-17".
1. **Boot like the CI `e2e` job.** Add a Postgres 17 service container and generate a throwaway `BETTER_AUTH_SECRET`
   in the job (`openssl rand -hex 32`, `::add-mask::`, written to `$GITHUB_ENV`), exactly as `ci.yml` does. Then run
   migrate, the synthetic seed and `next build`, and start the server on port 3100. No repository secret and no hosted
   credential (§13 SEC-09 rule). Fix the stale comment "the Diary touches no database".
2. **One signed-in session, made through the real form.** A step installs Playwright Chromium (already a
   devDependency) and runs a small QA script, for example `e2e/nfr/session.ts`. It reuses `registerThroughForm` and
   `uniqueCredentials("nfr")` from `e2e/support/auth.ts`, the same path `e2e/global-setup.ts` uses. From NUT-18 on it
   may log in a seeded demo account instead. It writes the `Cookie` header value (`better-auth.session_token=…`,
   unprefixed because `APP_ENV=ci` is plain http) to a masked job variable. Rejected: forging a cookie or inserting a
   session row by hand, because that re-implements Better Auth's cookie signing in a test and breaks on upgrade;
   LHCI `puppeteerScript`, because it needs `puppeteer` as a new dependency.
3. **Two Lighthouse passes, because `extraHeaders` applies to every URL in a run.**
   - **Guest pass** (`.github/lighthouserc.json`): `/register`, an unknown URL (PRF-04 server response), and `/login`
     once NUT-18 is merged.
   - **Signed-in pass** (new `.github/lighthouserc.signed-in.json`, run with
     `--collect.settings.extraHeaders='{"Cookie":"…"}'` from the masked variable): the fixed `/diary/2026-11-18`, which
     is the **binding NFR-01 URL** (D-024 (3)), and `/`.
   - Reports go to separate artifact folders, each kept 7 days.
4. **Proof that the session works,** so the job can never silently measure the login page again. Before the
   signed-in pass, `curl` with the cookie must get `200` from `/diary/2026-11-18` and a 307 from `/` whose `Location`
   is `/diary/<date>` and not `/login`. Otherwise the step fails. The guest pass checks that `/register` answers `200`.
5. **Assertions.** The Diary keeps the §7 error-level set: LCP ≤ 2,000 ms, CLS ≤ 0.1, server response ≤ 600 ms. The
   signed-in server response now includes one indexed session read (NUT-17 PRF-01, about 10–40 ms warm). A miss is
   the NFR-01 Major, as before. **`/` is asserted at warn level with an entry-point budget of LCP ≤ 2,600 ms**
   (the Diary budget plus one redirect at the 600 ms server-response budget). This is option (ii) of D-024 (3).
   Option (i), serving the Diary at `/` through a rewrite, is taken only if a runner measures `/` above about
   3,000 ms. Companion rule: the post-sign-in redirect and any start URL target `/diary/<today>` directly, never
   `/diary` (which costs a second hop). `/register` and `/login` keep the error-level set.

*Points 3 and 5 are amended by the C51 ruling below (v1.0.11): the unknown URL and `/` are not Lighthouse URLs, and the
server-response budget is judged on the unthrottled probe.*

**C51 measurement ruling (v1.0.11, 2026-12-14; GitHub #70, PR #78 at b73c4fa, `nfr.yml` run 49293152104; settles the
architect part of C38).** QA built the signed-in pass and reported three deviations from the v1.0.9 design, plus one
measurement finding; reviewer-performance (round 1, `docs/06-reviews/C51-PR78/performance.md`, REQUEST CHANGES) raised PRF-01 to PRF-09 on the same PR. Runner medians (ubuntu-latest, mobile, 3 runs):

| URL | LCP | CLS | Lighthouse server response | Unthrottled probe |
|-----|-----|-----|----------------------------|-------------------|
| `/diary/2026-11-18` (signed in, binding NFR-01 URL) | 1,353 ms (runs 1,346 to 1,358) | 0 | 563 ms | not probed yet (R3) |
| `/` (signed in, entry step + estimate) | 1,916 ms (v1.0.9 estimate; about 1,928 ms by the v1.0.11 formula) | n/a | n/a | 12 ms hop, 307 to `/diary/2026-12-14` |
| `/register` | 1,379 ms | 0 | 563 ms | not probed yet (R3) |
| `/login` | 1,340 ms | 0.001 | 563 ms | 10 ms |
| unknown URL (404) | n/a | n/a | n/a | 8 ms |

*Finding (confirmed; QA's finding = reviewer-performance PRF-01):* Lighthouse's `perf` preset sets
`throttlingMethod: 'devtools'` (`core/config/perf-config.js`, checked 2026-12-14). The LHRs of the run show
`requestLatencyMs: 562.5`. Applied mobile throttling adds 562.5 ms of request latency (150 ms RTT × 3.75), about 1.5 Mbps
down and 4x CPU to every request, and `server-response-time` reads the throttled document latency. So it was 563 ms in
every report, whatever the server did. The 600 ms assertion left about 37 ms for the server: it could not see a smaller
regression, and runner noise could fail it with no product change. Under simulated throttling, which v1.0.6 assumed, the
same audit reports the observed server time, so the 600 ms budget was always meant as server time.

*Throttling method (rules on PRF-01): keep devtools for LCP and CLS; measure server response with the probe.*
- (a) Switch to simulated throttling (reviewer's cheapest option). **Rejected.** LCP would become a Lantern model
  instead of an observed load. v1.0.6 found the simulated LCP breakdown incomplete. Every recorded figure (NUT-15 G-08,
  DEF-013, C51) would need a new baseline. It would fix only server response, which the probe measures directly anyway.
- (b) Keep devtools and assert Lighthouse server response at 600 + 562.5 ms. **Rejected.** The figure is still a
  constant floor with no resolution.
- (c) Keep devtools for LCP and CLS (budgets unchanged: LCP ≤ 2,000 ms, CLS ≤ 0.1, error). Judge server response on the
  unthrottled probe. **Chosen.**
- **Method guard (new):** the summary fails if any report's `configSettings.throttlingMethod` is not `devtools` or
  `configSettings.throttling.requestLatencyMs` is missing. A preset change then cannot silently change what is measured.
- The LCP render-delay rule (v1.0.6) stands whatever the method: diagnostic only, never an assertion.

*Server response (PRF-04; rules on PRF-01, PRF-02, PRF-04): judged on the unthrottled probe.*
- **Error:** `scripts/nfr-lighthouse.ts probe`, median of 10 warm requests after 2 warm-ups. The median must be
  ≤ **600 ms** and the status must be exactly the expected one, on **every** measured URL:
  - `/register` 200;
  - `/login` 200;
  - the unknown URL 404;
  - the signed-in `/diary/2026-11-18` **200**, with the session cookie (PRF-02, fixed in PR #78). A 307 fails, so this is
    a second session proof;
  - the signed-in `/` hop (the `entry` step), which must also answer 307 to `/diary/<date>`.

  Each request has a 10 s timeout, and a timeout fails the step (PRF-04).
- **Session-read cost:** the summary reports the Diary probe minus the `/login` probe, for information. This is the cost
  that NUT-17 PRF-01 added.
- **Warn (new, reported, never fails):** any probe median above **200 ms**. Reviewer-performance raises a warn as a
  Minor finding with an architect referral. On PRF-04's proposal of about 100 ms: the Diary probe has no runner baseline
  yet, so the warn starts at 200 ms. After two green dispatches on `master`, QA records each URL's runner median, and the
  architect lowers the warn to about 5 times the highest recorded median, never above 200 ms.
- **The error stays at 600 ms**, so PRF-04 means the same locally and on the hosted preview. The local tripwire is the
  warn.
- **Lighthouse `server-response-time`:** a diagnostic only, labelled "includes 562.5 ms emulated latency". It is not
  asserted.
- **Rationale, because the effective server allowance moves from about 37 ms to 600 ms:** this corrects a measurement
  error and does not loosen the budget. PRF-04 set 600 ms as server time. The 37 ms was an accident of the preset, and
  the old assertion measured runner timing, not the server; the 200 ms warn now gives the early signal that the old
  assertion never gave. The hosted check (Rendering trade-off, check 2: warm TTFB ≤ 800 ms) is unchanged.

*Deviation 1, the unknown URL (404) is timed by the probe: accepted.* Lighthouse refuses a 4xx document (OQ-15). PRF-04
only asks for the 404's server response, and the probe measures exactly that. The 404's LCP and CLS stay covered by the
`e2e/perf` spec (`E2E_PERF=true`).

*Deviation 2, `/` is not a Lighthouse URL: accepted (rules on PRF-03).* The Cookie sent through `extraHeaders` goes with
the first request only, so `/` ended on `/login` in all 3 runs of 49291402568. The final-URL guard caught it, which is
the false pass C51 exists to prevent. A browser cookie jar in Lighthouse would need an LHCI `puppeteerScript` and the
`puppeteer` dependency (rejected in v1.0.9, point 2). PRF-03 is right that the v1.0.9 estimate is circular: it can warn
only when the Diary already fails. Binding:
- **Independent guards on `/`, both error level:**
  - the `entry` step must answer **307 with `Location` matching `/diary/<date>`**. This guard is never relaxed, never set
    to warn level and never skipped;
  - its hop is judged by the probe rules above (≤ 600 ms error, > 200 ms warn).
- **The LCP estimate is information only (PRF-03 option a).** Estimate = Diary Lighthouse LCP median +
  `requestLatencyMs` from the Diary reports + the `/` hop probe median. So it uses the hop's own server time and no longer
  depends on the server-response audit. Reports label it "estimate; cannot fail on its own". It keeps the 2,600 ms
  warn of v1.0.9 point 5 as a label only, and never counts as evidence about `/`.
- **Real measurement (PRF-03 option b): follow-up, not in PR #78** ([#79](https://github.com/sankumar76/Nutrelia-App/issues/79)).
  A signed-in `/` case goes in the `e2e/perf` harness:
  - `storageState`, so the browser follows the real redirect;
  - CDP throttling matching the LHRs (562.5 ms latency, 4x CPU);
  - LCP from a `PerformanceObserver`, median of 5;
  - final URL asserted to start with `/diary/`;
  - error at 2,000 ms.

  Due before the first S2 story that adds code to the Diary.
- **Rewrite (PRF-03 option c, D-024 (3) option (i)): not taken.** It needs an ADR, which is triggered if:
  - the real `/` measurement is above 2,000 ms; or
  - the S2 hosted check reads a warm `/` hop above 800 ms.

  Product-owner adds a signed-in `/` to the S2 review package's hosted check: Santhosh opens `/` twice and reads "Waiting
  for server response" of the 307 on the second load.

*Deviation 3, signed-in budgets are judged by `scripts/nfr-lighthouse.ts`: accepted.* An LHCI `assert` block cannot
check the final URL. The summary is the one place that applies the final-URL guard, the run count of 3, the method guard
and the probe results. Conditions:
- The summary keeps failing on any run whose final URL is outside the expected path: `/diary/…` for the Diary, the
  page's own path for guest pages. It also fails on a runtime error, a missing metric or a run count other than 3.
- The guest pass may keep its LHCI assertions for LCP and CLS. Its `server-response-time` assertion goes (R1).
- Recommended, not required: judge both passes in the summary only, so each budget lives in one file.

*Runner baselines and RISK-019 (rules on PRF-05).*
- The runner is the baseline source. Laptop figures are not baselines.
- Baseline is run 49293152104. LCP medians: Diary 1,353 ms, `/register` 1,379 ms, `/login` 1,340 ms. Per-run spread is
  under 4%.
- The summary prints min, max and median per URL.
- **New warn: an LCP median above 1.2 × that URL's recorded baseline** (Diary 1,624 ms). Reviewer-performance raises it
  as a Minor finding with a referral; the 2,000 ms error is unchanged.
- Baselines are constants in the script, each with its run ID.
  - QA may lower a baseline with a test-plan line (run ID, reason).
  - Raising a baseline needs reviewer-performance acceptance at that story gate, so drift cannot be ratcheted away.
- **RISK-019 triggers (master updates the register):**
  - "Diary LCP 1,900 ms" becomes "runner Diary LCP median above 1,620 ms";
  - "server response above 570 ms" becomes "any probe median above the probe warn (200 ms)";
  - the 190 KiB JS trigger is unchanged.

*Other reviewer-performance findings.*
- **PRF-06 (empty Diary):** the first S2 story that adds data to the Diary carries a DoR item (owner scrum-master): the
  session step seeds a representative day for the `nfr` user, and the measured URL uses that date. The per-day volume
  comes from the PRD; if the PRD has none, that is a question for product-manager.
- **PRF-07 (critical path):** acknowledged. The Diary leaves room for one more serial request in this lab, so new Diary
  code stays off the critical path: server-rendered, with deferred JS.
- **PRF-08 (NFR-12):** the §7 CPU estimate assumed one invocation per view. At 4 (document, favicon 404, two RSC
  prefetches) it is at most about 40 min a month at 50 DAU, still under the 3 h trigger of §9.4, so no design change.
  The favicon becomes a static file (`app/favicon.ico` or `public/`), a developer follow-up in the next shell story.
- **PRF-09:** `timeout-minutes: 10` on the job is recommended.

*C38 (DEF-013, NUT-88/#57), architect part: settled.*
- `/` stays as in v1.0.9: guarded at error level by the entry checks above, LCP estimate at warn level. The rewrite is
  not taken.
- Runner evidence:
  - Diary 1,353 ms, 647 ms under budget;
  - `/` hop 12 ms;
  - `/` estimate about 1,928 ms with the new formula.
- DEF-013's 2.3 to 2.7 s for `/` came from a loaded developer machine (4 of 6 runs flagged slow CPU) under the same
  preset.
- NFR-01 binds the Diary document (D-024 (3)), and it passes. The architect **recommends closing DEF-013** (decision:
  qa-engineer / master). The real `/` measurement (#79) is the remaining check.
- C38's QA part stays open until PR #78 is merged and one `nfr.yml` dispatch on `master` is green. A Diary miss on that
  run is still Sev-2 and blocks the next merge.

*PR #78 changes required before its story gate (owner: qa-engineer):*
- **R1 (PRF-01)** `.github/lighthouserc.json`: remove the `server-response-time` assertion. LCP and CLS stay at error
  level.
- **R2 (PRF-01, PRF-05)** `scripts/nfr-lighthouse.ts` summary:
  - no server-response budget on Lighthouse figures; report them as a diagnostic labelled with the emulated latency;
  - add the method guard;
  - print min, max and median per URL;
  - add the baseline-relative LCP warn (1.2 ×; baselines as constants with run 49293152104).
- **R3 (PRF-02, PRF-04)** Probes:
  - add `/register` 200 and the signed-in `/diary/2026-11-18` 200. The Diary probe takes the Cookie from the 0600 file
    and never prints it;
  - judge the `entry` hop (600 ms error);
  - every probe: 200 ms warn and a 10 s per-request timeout;
  - write the probe results and the session-read cost into `summary.md`.
- **R4 (PRF-03)** `/` estimate = Diary LCP median + `requestLatencyMs` + hop median, labelled "estimate; cannot fail on
  its own", warn at 2,600 ms kept as a label.
- **R5** Unit tests in `tests/scripts/nfr-lighthouse.test.ts`:
  - wrong status fails, including a 307 on the Diary;
  - above 600 ms fails, above 200 ms warns, a timeout fails;
  - an entry hop above 600 ms fails;
  - a method other than `devtools`, or a missing `requestLatencyMs`, fails;
  - an LCP above 1.2 × baseline warns;
  - the estimate formula.
- **R6** Text:
  - in the `nfr.yml` header and test-plan §14, say "applied (devtools) throttling" and "accepted by architecture
    v1.0.11";
  - record the runner baselines and the new probe rows;
  - optional: `timeout-minutes: 10`.
- Then re-dispatch `nfr.yml` on the branch and post the medians on #70.

**Rendering trade-off: every page is dynamic (PRF-04, NUT-11, accepted 2026-12-04).** The CSP nonce (NFR-03) is new on
every request, and a nonce cannot go into prerendered HTML, so `await connection()` in the root layout renders every
route per request: sign-in, legal pages and the 404 included. Their HTML is never served from the CDN; each view is a
function call, and TTFB includes function start-up. Accepted because the signed-in pages (Diary, Add food, Settings)
are per-user and dynamic anyway, the CPU cost is small against NFR-12 (estimate: about 10 min of Active CPU per month
at 50 DAU, below the 3 h trigger in §9.4), and a hash-based CSP for static pages adds a second policy for little gain
in an invite-only v1.0. **Checks:** (1) `nfr.yml` probes the unthrottled server response (median of 10 warm requests,
error ≤ 600 ms, warn > 200 ms; v1.0.11 C51 ruling) on Log in, Register, the unknown URL (404), the signed-in Diary and
the `/` hop, on the local build (regression guard only; it cannot show the CDN difference). (2) Hosted check,
manual, because agents cannot reach the preview: at the S2 review Santhosh opens Log in and an unknown URL twice on
the preview and reads "Waiting for server response" for the second (warm) load in Chrome DevTools → Network; target
≤ 800 ms (web.dev "good" TTFB). Product-owner adds this step to the S2 review package. **If a public page misses
its budget:** write an ADR before changing anything. The option is to move `connection()` into the `(app)` route-group
layout and serve `(auth)`, `(legal)` and the 404 statically with Next.js SRI (`experimental.sri`). Its limits, checked
2026-12-04 in the Next.js source: SRI is experimental, built by a webpack plugin (Turbopack support unconfirmed) and
covers only external `src` scripts; inline RSC bootstrap scripts still need a nonce, so static pages would need a
weaker `script-src` (NFR-03). Do not relax `script-src` to gain TTFB.

## 8. Security and privacy architecture

**AuthN/AuthZ:** ADR-002. Deny by default: every page under `(app)` and every action/route calls `requireUser()`;
diary writes call `requireVerifiedUser()`; repositories receive `userId` from the session only and add it to every
`where`. Role `ADMIN` exists but grants nothing in v1.0 (no admin routes ship). **Secrets:** environment variables
only (Vercel env, GitHub secrets), validated at boot by `env.ts` (Zod); `.env.example` lists names; Gitleaks in CI.
**Encryption:** TLS everywhere (HSTS); Neon encrypts at rest; backups encrypted with `age` before upload (private key
held offline by Santhosh); Argon2id for passwords. **Tokens (corrected in v1.0.9, NUT-17 SEC-03):** session tokens
are random values stored **in plain text** in `auth_session.token`. The cookie carries the token HMAC-signed with
`BETTER_AUTH_SECRET`, so a database or backup read alone cannot forge a cookie; this is accepted. Verification and
reset identifiers are stored **hashed**. Better Auth's default is plain, so **STORY-02.03 (binding, the first story that
issues a token) sets `verification: { storeIdentifier: "hashed" }`**, and so does any later story that changes the
Better Auth config. An integration test asserts that no `auth_verification` row contains the token from the emailed
link in plain text. Without this, a database or backup read gives a working reset link, which means account takeover
within 30 minutes. *(v1.0.18: in Better Auth 1.7.30 the email-verification token is a stateless signed JWT that is never
stored, so this rule binds reset identifiers and any later stored identifier; STORY-02.03 still sets the option, and its
test asserts that verification writes no `auth_verification` row at all. See "Email verification" below.)*
**Input validation:** Zod at
every boundary (actions, routes, env, CSV seed); output encoding by React; no `dangerouslySetInnerHTML`. **Audit
logging:** security events (login success/failure, lockout, password change/reset, deletion scheduled/cancelled/purged,
export) logged as structured events with user ID and request ID, no PII; `audit_log` table for public-DB changes in
v1.1 (ADM-02). **Supply chain:** lockfile committed, `npm ci`, Dependabot weekly, `npm audit --audit-level=high`, Semgrep,
new dependencies need architect sign-off (coding standards §5). **Privacy baseline (DPDP Act 2023 / GDPR):** explicit
consent with notice at sign-up (versioned, timestamped) because health data is special-category under GDPR Art. 9;
purpose limitation (no marketing, no analytics in v1.0); minimisation (IP stored only as HMAC, no photo in v1.0);
rights: access/export (AUTH-09), correction (Settings), erasure (30-day grace; legal review before any public launch, D-010), grievance contact in
the privacy policy; 18+ only (avoids DPDP verifiable parental consent); cross-border hosting (Singapore) disclosed;
breach response: Santhosh notifies the Data Protection Board and affected users (runbook line in the release package).

**CSP style rule (NUT-11; v1.0.5, ADR-007).** Production `style-src` stays `'self' 'nonce-…'` with no `'unsafe-inline'`
(`src/lib/security-headers.ts`), so every `<style>` element needs the nonce. **Style attributes:**
[ADR-007](adr/ADR-007-csp-style-src-attr.md) adds `style-src-attr 'unsafe-inline'`. The reason is that Radix form
primitives (Checkbox, RadioGroup, Switch, Select, Slider), `VisuallyHidden` and the shadcn `sidebar` server-render
`style` attributes. When the CSP blocks them, they break, and inside a `<form>` the hidden checkbox input stays
visible and clickable (NUT-14 SEC-02). The directive lands in the first commit of NUT-15 (or NUT-17 if that starts
first), together with the tests that pin the CSP. Never add a nonce or hash to `style-src-attr`. In app code, a
`style` prop carries only computed numbers or CSS custom properties, never user or database text (Major finding).
`style-src-elem`, `script-src` and `default-src` never get `'unsafe-inline'`, and `script-src` never gets
`'unsafe-eval'`.

**Libraries that inject `<style>` or probe `eval` (v1.0.5, #33).** The CSP is not relaxed for them; each gets the
page nonce or is switched off, as follows:
- **Sonner** inserts its `<style>` while its module is evaluated, and it has no nonce option (2.0.8). The NUT-14 bridge
  `src/components/common/style-nonce/` is **approved**. `begin.ts` and `end.ts` bracket the `sonner` import in
  `src/components/ui/sonner.tsx`. While they are active, `document.createElement("style")` gets the nonce that the
  page's own scripts carry. It is safe because only code already running on the page can create elements in that
  synchronous window, and script execution is already gated by the nonce. **Conditions:**
  1. ESLint `no-restricted-imports` allows `sonner` only in `ui/sonner.tsx`. Everything else imports `toast` from
     `@/components/ui/sonner`.
  2. The e2e CSP console check on `/` stays. The Toaster is in the root layout, so a broken import order fails there.
  3. When Sonner gets a nonce option, or ships a CSS-only entry, remove the bridge.

  CSP hashes were rejected: they are brittle on every Sonner release, and they would change the `style-src` that
  NUT-11 pins.
- **Radix components that lock scrolling** inject `<style>` through `react-remove-scroll` / `react-style-singleton`,
  which reads `get-nonce` (NUT-14 SEC-07). **Trigger (v1.0.7, NUT-15 SEC-03):** the first story that **mounts** a
  component whose Radix source imports `react-remove-scroll`. Examples: Dialog, AlertDialog, Sheet, modal Popover,
  DropdownMenu, ContextMenu, Menubar, Select, and the Radix Toast viewport if it is ever used. Tooltip, non-modal
  HoverCard and the Sonner Toaster do not trigger it; the NUT-15 shell tooltips inject no `<style>`. That story:
  - calls `setNonce(readPageNonce(document))` once on the client, in `src/components/common/style-nonce/`, before those
    components mount, reusing `readPageNonce`;
  - adds `get-nonce` (1.0.1, MIT, already in the lockfile) as a direct dependency (pre-approved here);
  - re-checks NUT-14 SEC-06 (a nonce attribute readable by CSS selectors) against how `react-style-singleton` sets it;
  - extends the NUT-15 SEC-01 e2e check to open the new component: zero CSP violations and no `<style>` without a nonce.
  Recommended: a Vitest source guard that fails if `src/` imports one of these components while `setNonce` is not wired.
- **Zod 4** probes `new Function` on first use. `src/lib/zod-config.ts` sets `z.config({ jitless: true })` (approved;
  form-sized and seed parsing does not notice the speed difference). **From NUT-17**, `zod-config.ts` also re-exports
  `z`, and every module that builds a schema, in the client and the server, imports `z` from `zod-config.ts`.
  `no-restricted-imports` blocks `zod` and its subpaths (`zod/*`) everywhere except `src/lib/zod-config.ts`. That rule
  replaces "import it first", which is easy to forget. **Import path (v1.0.7, NUT-17 prep):** modules bundled by Next.js
  use `@/lib/zod-config`. Files that plain Node runs use a relative path with the `.ts` extension, because the `@/`
  alias does not resolve under Node. That covers `scripts/**`, `prisma/seed/**` and everything they import, such as
  `src/server/config/env-schema.ts` (imported by `scripts/vercel-build.ts`). Example:
  `import { z } from "../../lib/zod-config.ts"`. This is the same convention as the seed's imports. The lint rule needs
  no override, because it bans the `zod` package and not a path. `zod-config.ts` itself imports only `zod`. The comment
  in `zod-config.ts` that says not to import it from server schema modules is replaced in NUT-17 (QA OQ-5d).
- **Fonts:** Inter uses `preload: false` (see §11).

**Error surfaces (v1.0.6, NUT-15 OQ-2, [#45](https://github.com/sankumar76/Nutrelia-App/issues/45)).**
- `error.tsx` per route segment (NUT-15, SCR-24) handles faults below a layout. No error page shows a stack, the error
  message or request data.
- `src/app/global-error.tsx` (**STORY-01.08**, S2) handles faults in the root layout. It is a Client Component with its
  own `<html lang="en">` and `<body>`, no providers and no client Sentry SDK. Sentry stays server-side (NFR-04): server
  render faults reach it through `instrumentation.ts` `onRequestError` (`captureRequestError`). That function attaches
  request headers, so the headers never leave only because of the "Sentry contract" below (v1.0.15: `httpHeaders` and
  `cookies` are `false`, and `scrubSentryEvent` drops `request`).
  Its strings come from `src/messages/error-page.en.json`, the root error-boundary exception in §10 (v1.0.7), not
  from `en.json`. The developer states its first-load JS (§7 budget).
- `/dev/fail` (**STORY-01.08b**, NUT-153): `src/app/dev/fail/page.tsx`, a Server Component that throws a fixed
  `Error("DEV_FAIL_PROBE")` while rendering. Open only when `APP_ENV` is `local`, `ci` or `preview` (`isDevPageEnv`, the
  `/dev/components` rule); never in production. Closed, it answers like an unknown URL ("Closed pages" below). The
  nearest `error.tsx` renders; the `request.failed` line (§9.3) has the request ID; Sentry receives the event. A permanent CI e2e check asserts the status (500 expected), the error page and that neither the
  stack nor `DEV_FAIL_PROBE` is in the body; a stub-transport test proves the report. Santhosh's H6b alert test uses it.
- Until STORY-01.08 merges, a root-layout fault shows Next.js's default error page (generic text, no stack). Accepted for
  the synthetic S1 preview (product-owner, NUT-15).
- **`onRequestError` (v1.0.46, NUT-153).** A function in `src/instrumentation.ts`. It passes its three arguments
  unchanged to `Sentry.captureRequestError` (without a client this does nothing), then, only when `NEXT_RUNTIME` is
  `nodejs`, logs `request.failed` through `src/server/log/log-request-error.ts` (dynamic import, because the logger is
  Node.js-only): level `error`, no fields, the request ID taken only from the forwarded `x-request-id` header and
  re-checked by `runWithRequestId` (A-01; a missing or malformed ID gives a line without one). Never the error, its
  message or digest, the path, the method or any other header (NFR-04). **The log step runs in a `finally`** after the
  Sentry call, so a throw from the SDK cannot drop the line. Next.js does not call it for `notFound()` or a redirect.
  This line is AC-7's "the log line carries the request ID". The Sentry alert (§9.3) counts Sentry events, not log
  lines, so a fault is not counted twice. T7 is unchanged: the only Sentry name used is `captureRequestError`.
- **Closed pages answer like an unknown URL (v1.0.46; NUT-153 AC-9, C40, DEF-016, DEF-011; architect ruling on the
  `src/proxy.ts` change).** Root cause: the status of a response is fixed when it starts to stream, and a
  `notFound()` thrown in these pages after an awaited call answered an RSC request with 200 (DEF-016) and a bad Diary
  day with an empty error shell in the server HTML (DEF-011). Rules (`src/server/security/closed-pages.ts` holds the
  pure predicates; the proxy and the pages read the same `isDevPageEnv` / `isMailboxOpen` in
  `src/server/config/dev-pages-config.ts`):
  1. **A closed developer page** (`/dev/components` and `/dev/fail` outside `local`, `ci`, `preview`; `/dev/outbox`
     unless `isMailboxOpen`) is **rewritten** in the proxy to `NOT_FOUND_REWRITE_PATH`, the DEF-009 path that no route
     matches, with `search` cleared, for **every method**, after the C46 gate (step 5 of "Proxy order with the request
     ID"). The request is then the unknown URL: the same status (404 for a document, an RSC request and a prefetch),
     the same not-found page in the server HTML, on `next start` and on Vercel alike. The match uses the
     percent-decoded path (the malformed-path check runs first, so decoding cannot throw), so an encoded spelling of a
     closed page is rewritten too. The page's own gate stays as the second layer and calls `notFound()` as on
     `master`. **Accepted residual (Info):** the answer carries `x-middleware-rewrite`, as DEF-009 answers already do,
     so a caller can tell the proxy rewrote it; it holds no row, address or text, and the route list is in the source.
     **Rejected:** a 404 status on `NextResponse.next()` for these pages. It is not documented; in Next.js 16.5.0 it is
     applied only by the framework's own router (`next/dist/server/lib/router-utils/resolve-routes.js:394`), which
     skips the proxy in minimal mode (`:349`), and nothing shows that Vercel copies the status of a `next()` answer. CI
     runs `next start`, so it would pass while the preview could answer 200, and C40 is the production hard stop. The
     Next.js docs name the rewrite: "check the slug in Proxy, then rewrite it to a not-found route".
  2. **A bad Diary day** (`/diary/<day>` where `isValidDateParam` fails) keeps the not-found content **inside the
     shell** (NUT-15 AC5-05, product-owner OQ-1) and the **login redirect for a guest** (NUT-17 AC-8), so it cannot be
     rewritten to the unknown URL. For `GET` and `HEAD` only, the proxy answers `NextResponse.next({ ...init,
     status: 404 })`, and the page, after `requireUser()`, returns `<NotFoundContent />` instead of throwing
     `notFound()`, so the server HTML holds it. A guest's redirect status still wins on `next start` (the render sets
     it, `app-page-runtime.js:1457`). A `POST` (a Server Action such as sign-out from that page) keeps its own status.
     This uses the undocumented status of rule 1; it is accepted here because no documented design meets AC-9 and both
     Done ACs together, and the failure mode is a soft 404 (status 200, `noindex`, the not-found text, no data).
     **Owner checks on the preview** (Santhosh, with the H6b steps, Wed 13 Jan; agents cannot reach the preview):
     (a) signed in, open `/diary/not-a-date`: the browser's network panel shows **404** and the page shows the
     not-found text inside the shell; (b) signed out, open the same address: the login page. **Fallback if (a) shows
     200 or (b) fails:** the product-owner chooses between (i) the Diary goes back to `notFound()` (404 on every
     platform, shell kept, DEF-011's server-HTML part deferred again with #52; recommended, because status and browser
     content are right in all three engines) and (ii) a rewrite to the unknown URL for requests that carry a Better
     Auth session cookie (`getSessionCookie`, an optimistic check), which drops the shell and changes NUT-15 AC5-05.
     Neither is a security issue. Tracked in [#178](https://github.com/sankumar76/Nutrelia-App/issues/178) and §15.

**Sentry contract (v1.0.15; NFR-04, NFR-13, threat B3; NUT-19 SEC-01, QLT-01, QLT-02, QLT-05).** This replaces the v10
control (`sendDefaultPii: false` plus a `beforeSend` that deletes `event.request`). Sentry SDK v11 has no
`sendDefaultPii`. Its `dataCollection` option collects user info, cookies, headers, all HTTP bodies, database query
data and stack-frame variables **by default** (checked 2026-12-15: `@sentry/core@11.27.0`
`build/types/types/datacollection.d.ts` and `options.d.ts`, and the SDK's MIGRATION.md via Context7). Spans never pass
through `beforeSend`. STORY-01.08 builds the contract. The C54 (a) tripwire (PR #95) enforces S1 to S5 as rules T1 to
T8, and the C54 (b) runtime test proves it.
- **S1 Version: adopt v11, do not pin v10.** `@sentry/nextjs` major 11, exact version in `package.json` (for example
  `"11.27.0"`; no `^` or `~`, the project's pinning convention). v10 lives only on the `v10` dist-tag (10.78.1, with
  `latest` = 11.27.0, 2026-12-15), so pinning it means choosing an SDK line that is already in maintenance. v11 also
  exports the `ExhaustiveDataCollection` type: when a later SDK adds a data category, `satisfies
  ExhaustiveDataCollection` turns it into a type error, so nothing new is collected silently. `@sentry/nextjs` is the
  only direct `@sentry/*` dependency. Major 12 or later fails until the architecture rules on it again.
- **S2 Runtime: Node.js only, no client SDK.** One `Sentry.init`, in `src/sentry.server.config.ts`, imported by
  `src/instrumentation.ts` `register()` inside its existing `NEXT_RUNTIME === "nodejs"` branch (from NUT-153 through
  the boot function of `src/instrumentation-node.ts`, T4), plus `onRequestError` in `src/instrumentation.ts`, which
  calls `Sentry.captureRequestError` with its arguments unchanged (v1.0.46: then logs `request.failed`, §8 "Error
  surfaces"; until v1.0.45 it was `export const onRequestError = Sentry.captureRequestError`). `dsn` comes from the
  validated env (`SENTRY_DSN`), never a literal; without a DSN there is no init. **No client init:** no
  `instrumentation-client.*` and no `sentry.client.config.*`, and no `@sentry/` import in any `"use client"` file, in
  `src/app/global-error.tsx` or under `src/components/`. **No Edge init** (`sentry.edge.config.*`): v1.0 has no Edge
  runtime code. If Edge code appears, the architecture is amended first and the Edge init carries S3 to S5 unchanged.
  **No `withSentryConfig` in v1.0 (v1.0.17, QLT-R2-03; #101 F5).** It is the only reason to wrap `next.config.ts`,
  and what it brings is not needed for a Node.js-only error SDK: a source-map upload needs a Sentry auth token in every
  Vercel build (a B4 secret), and the wrapper adds build-time instrumentation and client and tunnel options that this
  contract would have to review again. v1.0 accepts stack frames that point into the compiled server bundle. T7's
  import allow-list therefore keeps refusing it, and adding it later needs an architecture amendment that also rules
  on `tunnelRoute` (unset), the token's scope and where it is stored.
- **S3 Restrictive `dataCollection` in every `init`.** The `init` argument is an object literal with no spread (`...`)
  and no `as` cast, and it contains exactly the block below. **"Exactly" is an allow-list of top-level keys (v1.0.20,
  SEC-04):** the block's keys plus `dsn` (S2) and, optionally, `environment` and `release` (S6); nothing else (T5). The
  block's `integrations` key is required (v1.0.27, #140, below). The
  C54 (b) runtime test lives under `tests/`; it captures the real argument (by mocking `init` and importing the init
  file) and adds its stub `transport` itself, so `transport` never appears in `src/`:
  ```ts
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5, // source lines only, no user data; any number is allowed
  } satisfies ExhaustiveDataCollection, // type imported from "@sentry/nextjs"
  beforeSend: scrubSentryEvent,
  spotlight: false, // v1.0.17: an explicit false beats SENTRY_SPOTLIGHT (S6)
  debug: false, // v1.0.17: an explicit false beats SENTRY_DEBUG (S6)
  // v1.0.27 (#140): no release-health sessions; they never pass beforeSend.
  integrations: (defaults) => [
    ...defaults.filter(
      (integration) => integration.name !== "ProcessSession" && integration.name !== "Http",
    ),
    httpIntegration({ disableIncomingRequestSpans: true, sessions: false }), // imported from "@sentry/nextjs"
  ],
  ```
  `sendDefaultPii`, `includeLocalVariables` and `localVariablesIntegration` do not appear (`sendDefaultPii` was removed
  in v11; keeping it through a cast is the SEC-01 bypass).
  **Release-health sessions are off (v1.0.27; #140 item 1, NUT-116 SEC-02 = QLT-05).** When a release is known, the
  SDK sends two kinds of session item that never pass `beforeSend`: the process `session` (default `ProcessSession`
  integration) and the request `sessions` aggregates (`Http` integration, `sessions` defaults to `true`). The release
  is known on Vercel even though the code sets none: the SDK reads `VERCEL_GIT_COMMIT_SHA` and about 40 other commit
  variables itself. Checked 2026-12-21 in `@sentry/nextjs@11.27.0` (`build/cjs/server/index.js`: the Next.js `init`
  replaces the default `Http` with `httpIntegration({ disableIncomingRequestSpans: true })`), `@sentry/node`
  (`getBaseDefaultIntegrations` lists `processSessionIntegration()`; `httpServerIntegration` has
  `sessions: options.sessions ?? true`), `@sentry/core` (`sendSession`; aggregates are sent on `client.flush`), and in
  the SDK docs via Context7 (`sessions` replaces v10 `trackIncomingRequestsAsSessions`; a default integration is
  removed only by the function form of `integrations`); `autoSessionTracking` is not an option in `@sentry/core@11.27.0`
  `build/types/types/options.d.ts`, so there is no single switch. The sessions hold no
  personal data today, but accepting them would make S4's rule ("nothing leaves without the allow-list") false for a
  channel we cannot scrub, and release health is not needed by any NFR (NFR-13 needs errors and the alert only). So
  the block above removes both. The replacement `Http` keeps the Next.js default option and changes only `sessions`.
  Error events still carry `release` (S4 keeps it).
- **S4 `scrubSentryEvent` is an allow-list,** in `src/server/log/sentry-scrub.ts` (a pure function, unit-tested). It
  builds a **new** event from these fields only: `event_id`, `timestamp`, `level`, `platform`, `environment`,
  `release`, `sdk`, `tags.request_id`, and
  `exception.values[]` with `type`, `mechanism.type`, `mechanism.handled` and `stacktrace.frames[]` limited to
  `filename`, `abs_path`, `module`, `function`, `lineno`, `colno`, `in_app`, `pre_context`, `context_line` and
  `post_context`. `exception.values[].value` and `message` are kept only when they match `^[A-Z][A-Z0-9_]{0,63}$` (a
  fixed code such as `DEV_FAIL_PROBE`). Any other value becomes the fixed string `REDACTED`, because Prisma and
  validation messages can echo call arguments. Everything else is dropped, including `request`, `user`, `contexts`,
  `extra`, `breadcrumbs`, `server_name`, `modules` and frame `vars`. Deleting known-bad fields is not acceptable, because
  it misses fields a new SDK adds.
  **`transaction` and `fingerprint` are dropped (v1.0.27, NUT-116 SEC-01).** The v1.0.15 list kept `transaction`
  "as the route pattern", but the SDK does not always send a pattern: `onRequestError` sets `POST /diary/[date]`, while
  the `Http` integration names a request by its raw path (`GET /diary/2026-12-20`), and that name reaches events from
  the default uncaught-exception and unhandled-rejection handlers. A shape check cannot tell a static word from a value
  (a User ID handle such as `/u/asha` looks like a static segment), and an exact route-pattern list would be one more
  moving part to keep in step with `src/app`. The route is not needed: the stack frames normally name the compiled
  route file (`.next/server/app/(app)/diary/[date]/page.js`), the log line carries the request ID, and Sentry groups
  by stack. `fingerprint` is never set by our code (T7 allows no
  scope API), so dropping it only restores default grouping. Both are now dropped like any other field. Adding either
  back needs an amendment here; for `transaction` it would be an exact list of `src/app` route patterns, with a test
  that compares the list to the route tree.
- **S5 Tracing, logs and metrics are off in v1.0.** In v11, tracing is on only when `tracesSampleRate` or
  `tracesSampler` is set, and logs are on only when a logging API or integration is used (`enableLogs` was removed).
  So none of these appear: `tracesSampleRate`, `tracesSampler`, `traceLifecycle`, `enableLogs`, `Sentry.logger`,
  `consoleLoggingIntegration`, `pinoIntegration`, `winstonIntegration`, `Sentry.metrics`, `startSpan`. Turning any of
  them on needs an architecture amendment first. It then also requires `beforeSendSpan: scrubSentrySpan` (wrapped in
  `Sentry.withStaticSpan` if `traceLifecycle: "static"`), `beforeSendLog: scrubSentryLog` or
  `beforeSendMetric: scrubSentryMetric`. Each is an allow-list in the same module, and the tripwire gets a matching
  rule.
- **S6 The environment cannot widen the contract (v1.0.17; #101 F4, NUT-19 SEC-R2-03).** When an option is absent
  from `init`, the SDK falls back to the environment (checked 2026-12-15 in `@sentry/node@11.27.0`
  `build/esm/sdk/index.js` and `utils/spotlight.js`): `SENTRY_TRACES_SAMPLE_RATE` turns tracing on, and its spans
  stream (`SENTRY_TRACE_LIFECYCLE`, default `"stream"`) without passing `beforeSend`; `SENTRY_SPOTLIGHT` (true or a URL)
  POSTs every envelope to a sidecar; `SENTRY_DEBUG` prints SDK internals to the logs. It also reads `SENTRY_DSN`,
  `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_NAME`, `SENTRY_TRACE`, `SENTRY_BAGGAGE` and
  `SENTRY_USE_ENVIRONMENT`. A source tripwire cannot see any of these, so:
  - **Env allow-list.** `parseEnv` in `src/server/config/env-schema.ts` fails with an `EnvValidationError` that names
    the variable (never its value) when any variable whose name starts with `SENTRY_` or `NEXT_PUBLIC_SENTRY_`
    (prefix compared case-insensitively) is present, with any value including empty, **except the exact name
    `SENTRY_DSN`**. It is an allow-list, like S4, so a name that a later SDK starts to read is refused by default.
    The check runs at build
    (`vercel-build`, so the deploy fails and the previous deployment keeps serving) and at boot in `register()`,
    before `src/sentry.server.config.ts` is imported, so a refused environment never reaches `init`.
    `environment` and `release`, if wanted, are set in code from `APP_ENV` and `VERCEL_GIT_COMMIT_SHA`.
  - **Options that beat the environment.** `spotlight: false` and `debug: false` in every `init` (S3), because the SDK
    honours an explicit `false` for both. Tracing has no such switch (`tracesSampleRate: 0` would turn the span
    machinery on), so the env allow-list is its only control. **(v1.0.27, #140 item 2, NUT-116 QLT-03)** The
    product-owner's AC-6 wording (Jira comment 15605) is confirmed: `SENTRY_TRACES_SAMPLE_RATE=1` is one of the
    build-time and boot-time refusal cases; under the bypass (direct `init`) only `spotlight: false` and
    `debug: false` are asserted; with no S6 variable set the envelope test shows no span; and a **characterisation
    test** pins that a bypassed `init` with the real options and `SENTRY_TRACES_SAMPLE_RATE=1` does send a span or
    transaction item. That test lives under `tests/`, uses the stub transport and no network, and its name says it
    records the S6 residual. If a later SDK stops reading the variable, the test fails and S6 is reviewed again; it is
    never deleted to make a bump pass.
  - **Names outside the prefix (v1.0.27, noted, not refused).** The Next.js `init` also reads `_sentryRelease` and
    `_sentryRewriteFramesDistDir`, which only `withSentryConfig` sets (absent in v1.0, S2). They change the release
    value and frame paths, not what is collected, and S4 checks `release` against its pattern. Accepted.
  - **Santhosh's setup (§9.5 action 8b).** Add `SENTRY_DSN` by hand. Do not install Vercel's Sentry marketplace
    integration: it adds further `SENTRY_*` variables, which this check refuses.
- **Tripwire rules (C54 (a), `tests/config/age-gate-redaction.test.ts` and `tests/config/sentry-contract.test.ts`,
  detector `tests/support/sentry-contract.ts`; testable, fail closed):**
  - **T1 Activation.** The tripwire is dormant unless one of these is found: a `@sentry/` or `@sentry-internal/` key in
    `dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies` or `overrides`; a value starting
    `npm:@sentry/` or `npm:@sentry-internal/` in any of them; a `node_modules/@sentry/` or
    `node_modules/@sentry-internal/` key in `package-lock.json` `packages`; or an import of `@sentry/` or
    `@sentry-internal/` outside comments.
  - **T2 Version (S1).** The major of `package-lock.json` `packages["node_modules/@sentry/nextjs"].version` is
    exactly 11 (if there is no lock entry, the `package.json` spec is used). The `package.json` spec is an exact version
    (no `^`, `~`, `*`, range or `npm:` alias). No direct `@sentry/*` dependency other than `@sentry/nextjs`.
  - **T3 Client ban (S2).** The test fails if `instrumentation-client.*`, `sentry.client.config.*` or
    `sentry.edge.config.*` exists outside `node_modules`. It also fails if a file with a `"use client"` directive,
    `src/app/global-error.tsx` or any file under `src/components/` imports `@sentry/`.
  - **T4 One init, called directly (S2; amended v1.0.17, QLT-R2-04, SEC-R2-01, SEC-R2-02; v1.0.20, QLT-01, SEC-02,
    SEC-03, PRF-01).** The scan covers the whole repository except these, and nothing else:
    - `node_modules` at **any** depth (v1.0.21, SEC-R2-04: the code and its test already do this; `.gitignore` also
      ignores it at any depth, so such a folder never reaches the CI checkout unless force-added);
    - top-level folders, matched as exact names at the repository root only (a folder of the same name deeper in the
      tree is scanned): `.git`, `.next`, `coverage`, `.claude`, `claude-agent-team-kit`, and
      (v1.0.20, PRF-01; build and report output) `out`, `playwright-report`, `test-results`, `.lighthouseci`,
      `lhci-reports`, `.vercel`;
    - the exact path `src/generated`;
    - the root folders `tests/` and `e2e/`, whose fixtures are not app code.

    **Co-located test files are scanned (v1.0.20, QLT-01 = SEC-02, DEF-033).** No path or file name is skipped because
    it contains `.test.`, `.spec.` or any other marker: a module such as `src/lib/monitor.test.helpers.ts`, a file under
    `src/app/a.test.b/`, and a real Vitest file `src/lib/x.test.ts` are all read as app code. A co-located test may
    import the T7-allowed type names; it may not call, mock or hold `init`, import the init file, or carry an
    `@sentry/` specifier outside a static import. A test that needs any of that lives under `tests/`. On `master` no
    co-located test mentions Sentry (checked 2026-12-15), so this costs no false positive. Must-fail cases: a bare
    second `init` in each of the three example paths. In the scan:
    - exactly one call of `init` from `@sentry/` exists, in `src/sentry.server.config.ts`, and that file is imported
      by exactly one module, the **boot module**: `src/instrumentation.ts`, or `src/instrumentation-node.ts` once
      NUT-116 AC-10 creates it (then `src/instrumentation.ts` does not import the init file). **(v1.0.21, SEC-R2-02)**
      `src/instrumentation-node.ts` joins the boot-module set only in the PR that creates it, and that PR adds these
      checks with it: `register` reaches it only by a dynamic `import()` after the runtime guard; its boot function
      holds the `getEnv()` statement and then the init-file import, by the rules below; the module makes no top-level
      call of that function. Until then the tripwire treats it as a non-boot module (fail closed);
    - **(v1.0.20, SEC-03) that one reference is a dynamic `import()`** whose nearest enclosing function is the boot
      function (`register` in `src/instrumentation.ts`, or the function in `src/instrumentation-node.ts` that
      `register` awaits). It comes after the `NEXT_RUNTIME === "nodejs"` guard and, in source order in that body,
      after the statement that calls `getEnv()` (the S6 boot check), not inside its `catch`. A static
      `import "./sentry.server.config"`, an `import … from`, a `require`, or a dynamic import before the check fails,
      naming the file and line: a static import runs `init` at module load, before S6 can refuse
      `SENTRY_TRACES_SAMPLE_RATE` or `SENTRY_SPOTLIGHT`, and in every runtime that loads the module. The C54 (b) S6 case
      also asserts at run time that no Sentry client exists after `register()` refuses the environment; it drives the
      real `register()`, not a copy;
    - **Runtime guard shapes (v1.0.21, QLT-R2-01).** `R` is exactly `process.env.NEXT_RUNTIME` or
      `process.env["NEXT_RUNTIME"]` (a string-literal element access), where `process` is the Node.js global (v1.0.23
      rule "`process` is the Node.js global" below), and the other operand is exactly the literal
      `"nodejs"`. Two shapes are accepted: (a) a then-branch, `if (R === "nodejs") { … }` (or `==`, operands either
      way), with the import inside the then-block; (b) an early return, an earlier statement directly in the boot
      function's body, `if (R !== "nodejs") return;` (or `!=`, operands either way), with no `else` and a then-branch
      that is only a bare `return` (or a block holding only that). Every other shape fails: the comma guard
      `(R, "nodejs") === "nodejs"`, a comparison with another runtime (`!== "edge"`), a guard that does not return, a
      guard inside a nested block, `R` read through a variable or destructuring. Required pass case: the real
      `src/instrumentation.ts` with the import added after its `try` statement. NUT-116 does not rewrite `register()`.
    - **The `getEnv()` check (v1.0.21, QLT-R2-02 = SEC-R2-01).** "After the statement that calls `getEnv()`" means all
      of the following, so the check always runs and its refusal always stops the import:
      - the call is a statement of its own: `getEnv();`, `await getEnv();` or `const <name> = getEnv();`;
      - it sits in a block that encloses the import's statement (the same block or an enclosing one inside the boot
        function), earlier in that block, with no function boundary, `if`, `switch`, conditional expression, `&&`,
        `||`, `??` or loop between the two. A call in a nested arrow, under `if (false)`, or in a sibling branch fails;
      - it may sit inside the `try` block of a `try` statement in such a block only if that statement's `catch` cannot
        fall through: the catch block's last statement is `throw …;` or `process.exit(…);`, and the catch contains no
        `return`, `break` or `continue` (an inner `if (…) throw error;` is fine). A `finally` containing `return` fails.
        Today's catch (rethrow anything that is not an `EnvValidationError`, log the names, `process.exit(1)`) passes;
        a catch that only logs fails, because S6 is tracing's only control;
      - `getEnv` is bound from `@/server/config/env`: a static named import, or destructured from
        `await import("@/server/config/env")` as the real file does. A local function, a parameter or any other
        binding named `getEnv` fails.
      - **(v1.0.23, C83 (1), SEC-01 = QLT-01) The destructuring is a plain `const`.** The declaration that destructures
        `getEnv` from `await import("@/server/config/env")` is exactly `const` (test: the declaration list's
        `BlockScoped` flags equal `Const`), as in the real file:
        `const { getEnv, EnvValidationError } = await import("@/server/config/env");`. `let`, `var`, `using` and
        `await using` fail, even when nothing reassigns the name, and so does any destructuring **assignment** that
        targets `getEnv` (`({ getEnv } = …);`, `[getEnv] = …;`). Must-fail cases, each with reason UNBOUND:
        `let { getEnv } = await import("@/server/config/env");` followed by `getEnv = () => ({}) as never;` and
        `getEnv();`; the same with `var` and no reassignment; `let { getEnv } = await import("@/server/config/env");`
        followed by `({ getEnv } = { getEnv: () => ({}) as never });` and `getEnv();`. Optional, not required: also fail
        a plain assignment `getEnv = …` on its own (with `const` or a named import it is already a TypeScript error
        and a run-time `TypeError`), and apply the same exactly-`const` test to `const <name> = getEnv();` (SEC-05).
      - **(v1.0.23, NUT-211 QLT-05) The guard's own `if` counts as an `if` between.** So
        `getEnv(); if (R === "nodejs") { await import(…) }` fails (MISSING). The `getEnv()` statement comes **after**
        the runtime guard: after the early return of shape (b), as the real file does, or inside the then-block of
        shape (a) before the import. This is also the safe order, because the env module is server-only and the Edge
        runtime has no `process.exit`. The other fail-closed readings of NUT-211 are confirmed: a `try` with no
        `catch` fails; the declaration form is only `const <identifier> = getEnv();` (`const env = await getEnv();`
        and `const { x } = getEnv();` fail); any other declaration named `getEnv` fails even beside a valid import.
    - **`process` is the Node.js global (v1.0.23, C83 (2), SEC-02 = QLT-02).** The guard reads
      `process.env.NEXT_RUNTIME` and the catch ends in `process.exit(…)`. Both rules match the name `process`, so they
      prove something only when that name is the Node.js global. A module- or function-level
      `const process = { env: { NEXT_RUNTIME: "nodejs" }, exit: () => undefined };` makes the guard always true (the
      import runs on Edge) and the exit a no-op (the import runs after a refused environment). Rule: **a boot module
      fails T4 if it declares or binds the name `process` anywhere in the file**: at any scope (module, `register()`,
      a nested block, any other function, including one the boot path never calls), whether or not the binding
      reaches the guard or the catch, and even beside a valid guard, check and import. Must-fail shapes, at module
      level and inside `register()` wherever the syntax allows:
      - **variable:** `const`, `let` or `var process = …` (the always-true guard object, and
        `{ env: globalThis.process.env, exit: () => undefined }`, the no-op exit), and `declare const process: …`;
      - **parameter:** `function helper(process) {}`, `(process) => …`, `register(process)`, a default-valued
        parameter, and the catch variable `catch (process) { … }`;
      - **function or class:** `function process() {}`, `class process {}`, and named expressions
        (`const f = function process() {};`, `const C = class process {};`);
      - **import:** `import process from "node:process"`, `import * as process from "node:process"`,
        `import { process } from "…"`, `import { default as process } from "node:process"`,
        `import process = require("node:process")`, and the `import type` forms (the declaration scan sees them; no
        exception is made for imports of the real module);
      - **destructuring:** `const { process } = globalThis;`, `const { p: process } = …;`, `const [process] = …;`,
        and the same patterns in a parameter list (`({ process }) => …`);
      - **enum or namespace:** `enum process {}`, `namespace process {}`;
      - **assignment that rebinds the name:** `process = …;`, `({ process } = …);`, `[process] = …;`, and
        `globalThis.process = …;` or `globalThis["process"] = …;` (Node.js lets a module overwrite the global, so
        these change what `process` means for the guard and the catch). **(v1.0.24, NUT-214 SEC-01 = QLT-01)** The
        object of that member write is matched after looking through parentheses, `as` and `satisfies` casts and
        `!`, and it may be `globalThis`, `global` or a chain of them. So `global.process = …`,
        `(globalThis as unknown as { process: unknown }).process = …`, `(globalThis).process = …`,
        `globalThis!.process = …` and `globalThis.globalThis.process = …` also fail with PROCESS. An alias
        (`const g = globalThis; g.process = …`) and a computed key stay in the residual below.

      A type-only `type process = …` or `interface process {}` binds no value and is not required to fail (failing it
      is allowed). A binding named `globalThis` is not part of the rule: the guard and the catch never read through it.
      The check runs **first**, before the guard-shape and `getEnv()` checks, so every case above fails with its own
      reason: the message says that `process` must be the Node.js global, names the file and line, and points to this
      rule. Each must-fail case asserts that reason (label PROCESS, beside C83 (3)'s GUARD, MISSING and UNBOUND; the
      full list of seven is under "Reason labels" below, v1.0.24).
      Required pass case: the real `src/instrumentation.ts`, which only reads `process.env["NEXT_RUNTIME"]` and calls
      `process.exit(1)`, with the init-file import added after its `try` statement. The rule applies to every boot
      module, so it covers `src/instrumentation-node.ts` from the PR that adds it to the set (SEC-R2-02).
      **Scope (v1.0.24, NUT-214 QLT-03):** the check runs for a boot module **that reaches the init file** (at least one
      reference to `src/sentry.server.config.ts`). A boot module with no such reference is clean under this rule, so
      `const process = {}; export async function register() {}` passes: the guard and the catch then protect nothing,
      and T4's other checks decide what happens to the file. NUT-116 must not read the rule as unconditional on the
      file. Once NUT-116 adds the import, the rule applies in full. A computed `import()` specifier is not a reference
      the scan can see, so it also skips this check; that is the SEC-03 residual below.
      **Not covered (known residual, not part of C83):** writes to members of the real global (`process.exit = …`,
      `process.env.NEXT_RUNTIME = …`, `Object.defineProperty(process, …)`) or to it from another module before boot.
      They change the whole server, not a name in the boot module, are plain in review, and the C54 (b) S6 run-time
      case fails if the environment check no longer stops the import (it holds only with the v1.0.24 SEC-02
      condition in "C54 (b) runtime proof" below). A computed `import()` specifier stays the separate known residual
      SEC-03.
      **(v1.0.24, NUT-214 quality residuals) Calls that replace the global are outside the rule too:**
      `Object.defineProperty(globalThis, "process", …)`, `Object.assign(globalThis, { process })` and
      `Reflect.set(globalThis, "process", …)`, and their relatives (`Object.defineProperties`,
      `Reflect.defineProperty`). The rule is not extended to them, because a syntactic list of call forms cannot be
      complete: the callee can be aliased (`const O = Object`), the key computed or built from a string, and the
      target aliased, so a longer list would only look complete. Each form is a deliberate one-line write that four
      reviewers read, and it replaces `process` for the whole server. The run-time backstop catches all of them: the
      SEC-02 condition reads the live `globalThis.process.exit` after `register()`, and a replaced global does not
      hold the test's stub. A developer may add the three literal call forms as extra must-fail cases (reason
      PROCESS) if cheap; that is allowed, not required.
      **Optional hardening (v1.0.24, NUT-214 SEC-02 ruling):** (a) failing T4 on any write rooted at `process` in a
      boot module (`process.exit = …`, `process.env.X = …`, `Object.defineProperty(process, …)`, `delete
      process.x`) is **allowed, not required**. The SEC-02 identity check already catches a replaced `exit`, a write
      to `process.env.NEXT_RUNTIME` only matters on Edge, where nothing is imported, and an alias
      (`const e = process.env`) escapes any file-local scan. If built, its cases use reason PROCESS. (b)
      **`"no-eval": "error"` is adopted** in `eslint.config.mjs` (core ESLint rule, default options), for all of
      `src/`: `eval` is the one dynamic-code path that `@typescript-eslint/no-implied-eval` (in `strictTypeChecked`,
      which already covers `new Function(…)` and string timers) does not cover. `src/` has no `eval` today (checked on
      `master` 2026-12-17), so it costs no change. It lands with NUT-116, in the PR that activates T1, or earlier in any
      chore that touches the lint config.
    - **Where the v1.0.21 rules land.** All of them may be built in PR #110 or carried to C54 (c). C54 (c) must be green
      before NUT-116 T6 adds `@sentry/*`. They are dormant until then, and the guard-shape rule fails closed.
      **(v1.0.23)** The C83 rules (the exactly-`const` destructuring, the `process` rule, and C83 (3): the "R3e local
      arrow" case fails with UNBOUND and every must-fail case asserts its reason) land in the C83 test-only PR. This
      text is on `master` before that PR merges (D-046 (4), D-047 (1)), and the PR merges before NUT-116 starts T6 and
      before any PR that adds `@sentry/*`, creates `src/sentry.server.config.ts` or `src/instrumentation-node.ts`, or
      imports the init file (C54 (c)); hard limit G8.
    - **Reason labels (v1.0.24, NUT-214 STD-01, QLT-02).** Every T4 boot-order message starts its detail with one of
      **seven** labels, and every T4 boot-order must-fail case asserts its label, not only that it fails:
      PROCESS ("`process` is the Node.js global", v1.0.23), GUARD (runtime guard shapes, v1.0.21), MISSING (no
      `getEnv()` statement that always runs before the import, including a `try` whose `catch` can fall through,
      v1.0.21) and UNBOUND (`getEnv` not bound from `@/server/config/env`, or not by a plain `const`, v1.0.21 and
      v1.0.23), plus three for the older boot-reference checks (v1.0.20, SEC-03):
      STATIC (the boot module reaches the init file by a static import, re-export or `require`), PLACEMENT (the dynamic
      `import()` is outside a function, in a `catch`, or in a function other than `register`) and NOT_BOOT (a module
      that is not a boot module reaches the init file, including `src/instrumentation-node.ts` before it joins the
      set). The three extra labels are intended; a later tripwire change keeps or renames them only with an amendment
      here. The labels live in `REASON` in `tests/support/sentry-contract-core.ts`, and the assertion helper takes the
      label as a required field. Checks outside the T4 boot order (T1 to T3, T5 to T8, and T4's single-init and
      direct-call checks) need no label.
    - no file outside `src/` imports `@sentry/`;
    - the `init` binding (a named import, or `<namespace>.init`) appears only as the direct callee of that one call.
      Parentheses and `!` around the callee are looked through. Any other reference fails, naming the file and line:
      an alias, `.call`, `.apply`, `(0, init)`, a property holder, a re-export, or passing it as an argument.

    The file with the init is checked on its own, never on joined text, and comments and strings are ignored (the AST
    reader in `tests/support/sentry-source.ts`).
  - **T5 `dataCollection` (S3).** In each such file, the `init` argument has no `...` and no `as`, and contains every
    S3 entry with exactly the value shown (`frameContextLines`: any number), followed by
    `satisfies ExhaustiveDataCollection`. It also contains `spotlight: false` and `debug: false` (v1.0.17, S6).
    **Top-level key allow-list (v1.0.20, SEC-04):** the argument's keys are exactly `dsn`, `dataCollection`,
    `beforeSend`, `spotlight` and `debug`, plus optionally `environment` and `release` (set in code from `APP_ENV` and
    `VERCEL_GIT_COMMIT_SHA`, S6). Any other key fails, and so does a computed or string-literal key. This refuses
    `transport` and `tunnel` (another destination for events), `defaultIntegrations` (and, from v1.0.27,
    `integrations` in any form but the one below),
    `beforeSendTransaction`, `beforeBreadcrumb` and any key a later SDK adds. Adding a key needs an architecture
    amendment, as for S4 and S6.
    **`integrations` (v1.0.27, #140 item 1; amends the v1.0.20 list).** `integrations` joins the allow-list as a
    **required** key, and its value must have exactly the S3 shape, checked on the AST:
    - an arrow function with one plain identifier parameter `P` (no default, no destructuring, no type annotation)
      and an expression body (no block, no `return`);
    - the body is an array literal with exactly two elements, in this order:
      (1) a spread of the call `P.filter(F)` with exactly one argument; `F` is an arrow function with one plain
      identifier parameter `Q` and the expression body `Q.name !== "ProcessSession" && Q.name !== "Http"` (the two
      comparisons in either order, each with `Q.name` on either side, `!==` only);
      (2) a call of `httpIntegration`, bound by a named import from `@sentry/nextjs`, with exactly one argument: an
      object literal whose keys are exactly `disableIncomingRequestSpans` and `sessions` (either order), with the
      literal values `true` and `false`;
    - no spread other than (1), no computed or string-literal key, no `as`, no `satisfies`, no identifier that refers
      to a value declared elsewhere.

    Every other form fails, naming the file and line and pointing to S3. Must-fail fixtures: `integrations` absent;
    the array form `integrations: [httpIntegration({ … })]` (it cannot drop `ProcessSession`); a variable
    (`integrations: list`); a block body with `return`; the `"Http"` or the `"ProcessSession"` comparison missing; `||`
    instead of `&&`; `sessions: true`; `sessions` absent; `disableIncomingRequestSpans` absent or `false`; a third key
    such as `sessionFlushingDelayMS`; a third array element (`spotlightIntegration()`, or any other factory call);
    `defaultIntegrations` present. Required pass case: the S3 block verbatim.
  - **T6 `beforeSend` (S4).** Each such file has `beforeSend: scrubSentryEvent`, with `scrubSentryEvent` imported from
    `@/server/log/sentry-scrub` (or the relative path to that file).
  - **T7 Forbidden and allowed names (S3, S5).** No Sentry init file and no file in `src/` contains, outside comments,
    `sendDefaultPii`, `includeLocalVariables`, `localVariablesIntegration` or any S5 name. Imports from `@sentry/` are
    limited to `init`, `captureRequestError`, `captureException` and `flush`, and to the types `ErrorEvent`,
    `EventHint` and `ExhaustiveDataCollection`. A namespace import may use only those members. **(v1.0.27, #140)**
    `httpIntegration` is added, and only for `src/sentry.server.config.ts`: it may appear only as the callee of
    element (2) in T5's `integrations` shape (one call, no alias, no other reference, the same rule T4 applies to
    `init`). Must-fail fixtures: an import of `httpIntegration` in any other `src/` file, and a second call or an
    alias in the init file. This keeps `setUser`,
    `setContext`, `setExtra` and `addBreadcrumb` out. It also keeps out `withSentryConfig` (S2) and
    `spotlightIntegration` (S6).
  - **T8 Runtime proof present (C54 (c), SEC-04).** Once T1 is active, `tests/integration/sentry-envelope.test.ts`
    exists and references `registerAction` and a stub transport. From v1.0.17 it also references
    `SENTRY_TRACES_SAMPLE_RATE` and `SENTRY_SPOTLIGHT` (the S6 case below).
  - Failure messages name the file and the rule (S1 to S6) and point to this section, never to `sendDefaultPii`.
    Each rule has at least one failing detector fixture, including SEC-01's
    `...({ sendDefaultPii: false } as object)` and QLT-01's case of one scrubbed init plus one bare second init.
- **C54 (b) runtime proof (STORY-01.08).** The test throws from `registerAction` with placeholder date of birth, email
  and password. It captures through a stub transport and asserts that none of the three strings appears anywhere in
  the serialised envelope. It also asserts that no `request`, `user`, `contexts`, `extra`, `breadcrumbs` or frame
  `vars` key appears. **S6 case (v1.0.17, SEC-R2-03 (c)):** with `SENTRY_TRACES_SAMPLE_RATE=1` and
  `SENTRY_SPOTLIGHT=http://127.0.0.1:<port>` set, the boot path that `register()` uses refuses with an
  `EnvValidationError` naming the variable, no Sentry client exists and the stub transport and the local port receive
  nothing. With only `SENTRY_SPOTLIGHT` set and the env check bypassed (direct `init`), `spotlight: false` holds: no
  Spotlight integration is installed and the port receives nothing. The env-schema unit tests (STORY-01.08) cover each
  S6 name, an empty value, a lower-case name and `SENTRY_DSN` alone being accepted.
  - **Condition for NUT-116 T7 (v1.0.24, NUT-214 SEC-02; binding, quoted in the NUT-116 Dev Context).** The S6 case
    must not be blinded by a `process` patch in the boot module. A module-level `process.exit = () => undefined` runs
    at import; if the test installed its own stub afterwards, the stub would silently replace the patch and the case
    would still pass. So, in the S6 case:
    1. install the `process.exit` stub (a spy that does not exit the Vitest worker) **before** the test imports
       `src/instrumentation.ts`, the boot module, by a fresh dynamic `import()` after `vi.resetModules()`. Keep a
       reference to the real `globalThis.process` and to the stub;
    2. call the real `register()` and let it refuse the environment;
    3. assert that the **live** `globalThis.process.exit` (read at assertion time, not through a reference taken
       before the import) is still the same stub function (identity, `toBe`), so neither `process.exit` nor the
       `process` global was replaced; that the stub was called with exactly `1`; and that no Sentry client exists;
    4. restore the real `process` and `process.exit` in a `finally` or `afterEach`, even when an assertion fails.

    The same applies to `src/instrumentation-node.ts` once it joins the boot-module set (drive `register()`, which
    reaches it). T8's presence check is unchanged; reviewer-security checks the four steps in the NUT-116 review.
  - **A release is always known in the proof (v1.0.27, #140, NUT-116 QLT-05).** The AC-5 cases must run in the
    configuration Vercel has, and must not depend on which of the SDK's commit variables the machine happens to set.
    So every AC-5 case stubs one commit variable (`VERCEL_GIT_COMMIT_SHA`, a fixed 40-hex placeholder) before the init
    file is imported, instead of clearing the ambient ones. Whatever other commit variable is set, a release is then
    known in every run. Assertions: every envelope item type is `event`, or `client_report` with only `timestamp` and
    `discarded_events[].{reason, category, quantity}`; no `session` or `sessions` item; no `transaction` or
    `fingerprint` key anywhere in the serialised envelope (SEC-01).
  - **Release-health case (v1.0.27, replaces the e4a10a6 "sessions carry no personal data" case).** With a release
    known and the real `init` options: (a) after one captured error and `Sentry.flush`, no `session` item; (b) one
    request through a real `node:http` server created after `init`, then `Sentry.flush` (aggregates are sent on
    flush), no `sessions` item. **Control:** the same probe on a direct `init` with the real options minus
    `integrations` must see a `session` item for (a) and a `sessions` item for (b), so a probe that never fires cannot
    pass. If (b)'s control cannot produce a `sessions` item in the Vitest worker, the developer records why in the Dev
    Record and (b) becomes: `Sentry.getClient()?.getIntegrationByName("ProcessSession")` is `undefined`, plus the T5
    shape for `sessions: false`. reviewer-security accepts or rejects that fallback.

**Cookie inventory (v1.0.6, NUT-15 OQ-10; input to STORY-13.01 privacy page, NFR-04, NFR-14).** v1.0 sets first-party
cookies only: no analytics, advertising or third-party cookies.

| Cookie | Introduced by | Set when | Contents | Attributes | Life | Category | Consent |
|--------|---------------|----------|----------|------------|------|----------|---------|
| `sidebar_state` | NUT-15 | Client JS, only when the user toggles the side menu at ≥ 1024 px (never on page load, never below 1024 px) | `true` or `false`; no identifier, no personal data | `Path=/`, `SameSite=Lax`, `Secure` on HTTPS (every hosted environment; omitted on plain-http localhost); not `HttpOnly` because client JS writes it | `Max-Age` 1 year | Functional preference (layout state) | Not needed: set only by the user's own action, read only by Nutrelia's server to render the chosen layout, never used to identify or track |
| Better Auth session cookie(s) | NUT-17 (STORY-02.01; corrected in v1.0.7) | Register (NUT-17) and Log in (STORY-02.02) | Opaque session token | `HttpOnly`, `Secure`, `SameSite=Lax` (B1 below); exact names and attributes recorded in the NUT-17 PR | Session life per ADR-002 | Strictly necessary | Not needed |

Rules: the server reads `sidebar_state` against an exact allow-list (`true`, `false`; anything else means the default,
expanded) and never reflects the value into HTML. The story that introduces a cookie adds it to this table, and
reviewer-security checks it. A cookie that is neither strictly necessary nor a functional preference needs a
decision-log entry and prior consent (NFR-04). STORY-13.01 lists this table on the privacy page; the legal review before
any public launch (D-010) confirms the classification.

**Consent integrity (NUT-14 SEC-02; v1.0.7 wording).** This rule binds the **first story that adds a consent or
disclaimer checkbox**: S2 PROF-03 and the consent notice enabler (AS-SM-05), or an earlier story if one adds it. It is
not a NUT-17 requirement, because NUT-17 has no checkbox and its schema has no consent field. The server never trusts
client UI state for consent. The action's schema in `src/lib/contracts/auth.ts` uses `z.literal(true)` for the
disclaimer and for privacy consent. It stores `consent_version` / `consent_at` / `disclaimer_at` only after that parse
succeeds (§5.1). A crafted request that omits the field or sends `false` is tested.

**Sign-up and sign-in surface (v1.0.7; NUT-19 QA OQ-2, NUT-17 QA OQ-1 and OQ-5a, NUT-18 QA OQ-1 and OQ-2).** Every
account rule lives in one place, our Server Actions, and no HTTP route reaches Better Auth around them:
1. **No Better Auth HTTP handler in v1.0 by default.** `registerAction`, the login action and the logout action call
   `auth.api.*` on the server, with `nextCookies()` as the last plugin so the session cookie is set. NUT-17 therefore
   does **not** create `src/app/api/auth/[...all]/route.ts`, and `POST /api/auth/sign-up/email`,
   `/sign-in/email`, `/sign-in/username`, `/update-user` and the rest answer 404. If a later story needs a Better Auth
   HTTP endpoint (for example an email link in S2), it mounts a route handler that forwards an **explicit allow-list**
   of paths and answers 404 for everything else. That fails closed, unlike `disabledPaths`, which fails open when a
   library upgrade adds an endpoint. The story records each allowed path and its threat in its PR, and
   reviewer-security checks it. `emailAndPassword.disableSignUp` is **not** used, because it also blocks the
   server-side `auth.api.signUpEmail` call.
2. **The invariants hold whatever the entry point (defence in depth):**
   - 18+: `databaseHooks.user.create.before` refuses to create any user unless a server-only registration context,
     set by the register service after `isAdult` passed, is present (an `AsyncLocalStorage` in `src/server/auth`). That
     context also carries the date of birth to the profile write (§5.1 rule 1). This lands with **NUT-19**. NUT-17
     lands rule 1. If the seed creates demo users through `auth.api`, it does so inside the same context with a
     synthetic adult date (D-005).
   - **Credential accounts created outside sign-up stay fail-closed (v1.0.12, C56; D-033 (3); NUT-19 QLT-01,
     SEC-02).** `databaseHooks.account.create.before` (`src/server/auth/registration.ts`) writes the `profile` row for
     a `credential` account inside the registration context and the transaction scope. It **throws for every
     credential-account insert made without them.** Better Auth makes such inserts outside sign-up too: `setPassword`
     links a credential account to an existing user. The throw is intended. It is never relaxed into a silent skip,
     because a skip would let a later flow add credentials without anyone deciding the profile rule for it. A later
     story that creates an account outside sign-up (set a password after social sign-in, account linking, an admin
     or import path) follows these rules:
     1. It runs through our Server Action. An allow-listed HTTP path (rule 1) is not enough on its own.
     2. It defines its own named, server-only context in `registration.ts`: a separate `AsyncLocalStorage` value,
        for example `runAsCredentialLink(userId, work)`. The action opens it only after checking that the signed-in
        user owns `userId`, and the hook recognises it explicitly. Inside it, the hook writes **no** `profile`,
        because the user already exists. A user without a `profile` stays without one (§5.1 rule 2). If the
        registration context and the new context are both present, the hook throws.
     3. A flow that creates a **new user** is a sign-up, whatever the provider. It runs inside
        `runAsAdultRegistration`, with a date of birth checked on the server before the user insert, and writes
        `profile` in the same transaction. Social sign-up is outside v1.0 (ADR-002). The story that adds it amends
        ADR-002 and ties the profile write to the registration context instead of the `credential` provider.
     4. Its integration tests cover three cases. Inside the new context, a credential account for an existing user
        is created and no `profile` row is added. Outside any context, the insert is still refused. With both
        contexts present, the hook throws.
     5. Hard limit: no such story is Ready until its Dev Context quotes this rule.
   - Later writes of the date of birth: §5.1 rule 2 (v1.0.12, SEC-03).
   - Privileged fields: `role`, `status`, `consent_*`, `disclaimer_at` and `deletion_*` are `additionalFields` with
     `input: false`. The action builds the `auth.api` body from the Zod output field by field, never by spreading
     input. An integration test sends `role: "ADMIN"` and `emailVerified: true` to `registerAction` and asserts that
     both are ignored.
   - User ID: the `username` plugin repeats ADR-002, with `minUsernameLength: 3`, `maxUsernameLength: 20` and a
     validator for `^[A-Za-z0-9_]+$`. Its defaults (30 characters, dots allowed) do not apply.
   - Common-password list and email enumeration: checked or mapped only in the action. Better Auth error messages are
     never passed to the browser.
3. **Rate limiting.** Better Auth's limiter runs only in its HTTP router, never for `auth.api` calls (checked in its
   docs and source, 2026-12-11). Set `rateLimit: { enabled: false }` so behaviour is the same on local, CI and preview.
   Throttling is AUTH-06's `auth_attempt` throttle in our actions (S2, ADR-002) **plus the sign-up throttle below
   (v1.0.9, NUT-17 SEC-01)**. AS-SM-04 (no throttle in S1) stands. The copy shown on a 429 belongs to AUTH-06.
4. **Timing (NUT-18 AC-3), binding:** every login outcome that reaches password verification (unknown identifier,
   wrong password, correct password) performs exactly **one** Argon2id operation with the production parameters
   (m = 19 MiB, t = 2, p = 1). The primitive may be `verify` against a fixed dummy hash made at module load, or `hash`;
   the PR records which. A counting spy on `src/server/auth/argon2.ts` proves it. Zero operations on any of these paths
   fails. **Amended v1.0.14 (C66, G-1; NUT-97 AC-5); reworded v1.0.16 (NUT-118 SEC-04):** a login refused by the
   throttle (from S2) performs **zero** Argon2id operations, for known and unknown identifiers alike. **From
   STORY-02.04 (NUT-118 AC-D):** an IP over its limit is refused after the `IP` row only (no `app_user` read, no
   `ACCOUNT` row, 0 Argon2id). Below the IP limit, known and unknown identifiers take one path and one timing class:
   the same indexed read and the same two attempt rows before any decision ("Login throttle order" below), so
   existence is not revealed. The shorter IP-trip path depends only on the caller's own IP counter, which the caller
   already knows (SEC-07). Until STORY-02.04 merges, NUT-97 as written applies: an IP trip also takes the read and
   both rows. This replaces the earlier wording "and locked from S2 on" in the list of one-operation outcomes:
   spending a hash on a refused attempt would undo the CPU protection the throttle exists for.
   **Corrected v1.0.25 (SEC-12, D-057 (4)):** "existence is not revealed" holds for one spelling only. Across the two
   spellings of one account (email and User ID) the shared `ACCOUNT` key is a pair-confirmation oracle until the
   C72 redesign ships ("Login lockout redesign" below). In that design a **visible** refusal (`RATE_LIMITED`) still
   performs zero Argon2id operations, and a **silent** per-account refusal performs exactly **one** (`hash`), because
   it must sit in the unknown-identifier timing class.
5. **The common-password list ships with the function.** The list is read from `data/auth/common-passwords.txt` at
   run time, so add `outputFileTracingIncludes` in `next.config.ts` for every route that runs a password-setting action
   (`/register` in NUT-17; the S2 reset and S4 change-password stories add theirs). A local `next start` cannot reveal
   a missing file, so a CI test after `next build` asserts that each such route's `.nft.json` lists it. Loading fails
   closed: if the list is missing, registration is refused with the generic `INTERNAL` result and an error log.

**Auth base URL and link origin (v1.0.47; DEF-050, Jira NUT-264, GitHub #183, D-093; ADR-002 amendment 2027-01-01;
binding on the DEF-050 fix).** Vercel sets `VERCEL_PROJECT_PRODUCTION_URL` on Previews too, so it is never read in v1.0.
1. **Behaviour of `buildAuthOrigins` (`src/server/auth/origins.ts`).** A host is used only if `toOrigin` accepts it
   (unchanged: trimmed, lower-cased, `HOST` pattern, else dropped).

   | `APP_ENV` | Hosted origins, in this order | `baseURL` | `trustedOrigins` | `secureCookies` |
   |-----------|-------------------------------|-----------|------------------|-----------------|
   | `local`, `ci` | branch alias (`VERCEL_BRANCH_URL`), then deployment URL (`VERCEL_URL`) | first hosted origin, else `http://localhost:3000` | hosted origins, then `http://localhost:3000`, `http://localhost:3100`, each once | `baseURL` is https (unchanged) |
   | `preview` | the same | the same | hosted origins only; none = empty list (fail closed, unchanged) | always `true` (unchanged, SEC-02) |
   | `production` (not in v1.0) | Production alias only | Production alias; none refuses boot | Production alias (+ a custom-domain variable named by that story) | `true` |

   - The order is a constant `Readonly<Record<AppEnv, readonly ("branch" | "deployment")[]>>`, every v1.0 row
     `["branch", "deployment"]`, so a new `APP_ENV` does not compile until it has a row. The localhost and
     `secureCookies` lines keep their current form; the HS-4 story converts them (§9.5 HS-4 lift checklist item 1).
   - `OriginInput.vercelProjectProductionUrl` stays, with the doc comment "Not read by any v1.0 environment (ADR-002
     amendment 2027-01-01, DEF-050); the only host of the future `production` row". It is kept on purpose, so that the
     tests can pass it and prove it is ignored, and `auth.ts` keeps one mapping of the three variables. Replace the
     comment on line 49 ("The first hosted origin wins: the production alias…") with the new order.
   - `auth.ts` is unchanged. `verification-mail.ts` `baseUrl` doc: "`buildAuthOrigins().baseURL`: the branch alias, else
     the deployment URL, never the Production alias". No other file reads `VERCEL_URL`, `VERCEL_BRANCH_URL` or
     `VERCEL_PROJECT_PRODUCTION_URL`; every absolute link in a mail (verification, NUT-118 reset, NUT-257 notices) takes
     its origin from `origins.baseURL`. A link path and token format stay accepted for the link's lifetime after any
     change.
   - No new log line, no new error path, no mail suppression. On a Preview with no usable host the link names
     `http://localhost:3000`, which is broken but leaks nothing (the token is in the fragment); that state already
     means the §9.5 action 1 setting is off.
2. **Tests changed on purpose** (they assert the old order): `src/server/auth/origins.test.ts` "on a preview trusts the
   deployment's own https origins…" and "falls back from the production alias…"; `tests/acceptance/nut-17/
   ac2-ac3-ac4-rules.test.ts` AC9-06 "builds https origins from the three variables"; `tests/acceptance/nut-17/
   ac1-ac9-integration.test.ts` AC9-01 stubs `VERCEL_PROJECT_PRODUCTION_URL` to get an https instance, so it switches
   to `VERCEL_BRANCH_URL` (same value, same assertions). The PR lists each one.
3. **Test rows (the DEF-050 local test condition, made exact).** Placeholders, one per variable: `VERCEL_URL` =
   `deploy-p1.example.test`, `VERCEL_BRANCH_URL` = `branch-p1.example.test`, `VERCEL_PROJECT_PRODUCTION_URL` =
   `prod-p1.example.test`. "No `prod-p1`" means `JSON.stringify` of the result (unit) or the outbox row's subject and
   body (integration) does not contain `prod-p1`.

   | # | Level | Input | Pass |
   |---|-------|-------|------|
   | U1 (defect 1) | Unit | `preview`, all three | `baseURL` `https://branch-p1.example.test`; `trustedOrigins` exactly `[https://branch-p1.example.test, https://deploy-p1.example.test]`; `secureCookies` `true`; no `prod-p1` |
   | U2 | Unit | `preview`, deployment and production, no branch | `baseURL` `https://deploy-p1.example.test`; `trustedOrigins` `[https://deploy-p1.example.test]`; no `prod-p1` |
   | U3 (defect 3) | Unit | `preview`, production only | `baseURL` `http://localhost:3000`; `trustedOrigins` `[]`; `secureCookies` `true`; no `prod-p1` |
   | U4 | Unit | `preview`, branch malformed (`branch p1.example.test`), deployment and production valid | as U2 |
   | U5 | Unit | each value of `APP_ENVS`, all three | `baseURL` `https://branch-p1.example.test`; no `prod-p1`; for `local` and `ci` `trustedOrigins` is branch, deployment, then the two localhost origins |
   | U6 | Unit | `local` and `ci`, production only | `baseURL` `http://localhost:3000`; `trustedOrigins` the two localhost origins; `secureCookies` `false` |
   | I1 (defect 2) | Integration, real Postgres | `APP_ENV=preview` with the existing preview env fixture (test `DEV_PAGES_KEY`, `EMAIL_TRANSPORT=outbox`), the three variables stubbed, modules reset so `getAuth()` is rebuilt; sign up with a synthetic `@example.test` address (C45); flush the `after()` send | The outbox row's body has the link line `^https://branch-p1\.example\.test/verify-email#token=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$`; no `prod-p1` |
   | I2 (defect 2) | Integration | I1, then `resendVerificationAction` for that address | A second outbox row, same link pattern, a different token; no `prod-p1` |
   | I3 (defect 2) | Integration | The token from I1's fragment to `verifyEmailAction` | Confirmed result; the user's `emailVerified` is `true`. QA may also open the path and fragment on the local server (e2e) |
   | I4 | Integration | I1 with `VERCEL_BRANCH_URL` unset | Link host `deploy-p1.example.test`; no `prod-p1` |

   NUT-118 carries I1 to I4 for the reset mail (its own path) in its DoR and ACs (D-093 (1)). The hosted proof stays
   P-13 on the Preview after Santhosh's one sync (C131): the link's host is the Preview's branch alias.

**Email verification (AUTH-03, STORY-02.03 / NUT-117; v1.0.18, NUT-117 OQ-1 and OQ-2, ux-spec 0.9.7 Q30).** Checked
against Better Auth **1.7.30**, the exact pin in `package-lock.json`: source `api/routes/sign-in.mjs:341-353`,
`plugins/username/index.mjs:200-211`, `api/routes/sign-up.mjs:155-264`, `api/routes/email-verification.mjs` and
`api/routes/update-user.mjs` (`changeEmail`), and the current docs (Context7 `/better-auth/better-auth`: "Require Email
Verification", "Email Enumeration Protection", `emailAndPassword` options). The Context7 pages are from 1.7.15 and agree
with the 1.7.30 source.
1. **OQ-1: an unverified user may sign in.** ADR-002 ("`requireEmailVerification: false`, sign-in allowed"), ux-spec
   SCR-09/SCR-28 and EPIC-02 EAC-1 hold. `requireEmailVerification: true` makes `signInEmail` **and** `signInUsername`
   refuse an unverified account with 403 `EMAIL_NOT_VERIFIED` and no session, so the SCR-09 banner could never show and
   UJ-01 ("sign in and browse, not log food") would break. The uniform sign-up answer does not need it: in 1.7.30 the
   library returns its generic duplicate answer when `requireEmailVerification || autoSignIn === false`. Config in
   `src/server/auth/auth.ts` from STORY-02.03:
   - `emailAndPassword`: `requireEmailVerification: false` (unchanged), **`autoSignIn: false`** (new). Sign-up then never
     creates a session, for a new or an existing email. A duplicate email gets the synthetic success with `token: null`,
     after an Argon2id hash on that path too, so the timing gap NUT-17 SEC-05 measured closes.
   - `emailVerification`: `sendVerificationEmail`, **`sendOnSignUp: true`** (it must be explicit: its default follows
     `requireEmailVerification`, so it would be off), `expiresIn: 86400`, `autoSignInAfterVerification: false` (a mailed
     link never acts as a login credential). `sendOnSignIn` is not set; it applies only when sign-in is refused.
   - `user.changeEmail: { enabled: true, updateEmailWithoutVerification: true }`, for rule 4 only; no
     `sendChangeEmailConfirmation` in v1.0. The library route is not mounted (§8 "Sign-up and sign-in surface"), so only
     our actions call it.
   - `registerAction` answers both cases with one constant success `Result`: no user id, no token, nothing copied from the
     library response, no `Set-Cookie`. The new-account path writes three more rows (user, account, profile) than the
     duplicate path; that residual gap of a few milliseconds is accepted behind the sign-up throttle (5 per hour per
     email key) and is part of the B1 row.
   - EAC-1 is a live state, not only defence in depth: `requireVerifiedUser()` (`server/auth/guards.ts`) answers
     `EMAIL_UNVERIFIED` on every diary write, and the SCR-09 banner reads `emailVerified` from `getSessionUser()`
     (database session, no cookie cache, so it changes on the first request after verification).
   - This supersedes the v1.0.9 §16 line "with `requireEmailVerification: true`, a duplicate email gets a synthetic
     success". That line described the library's mechanism, not a required setting.
2. **The verification token, as built in 1.7.30.** It is a stateless HS256 JWT signed with `BETTER_AUTH_SECRET`, payload
   `{ email, userId, iat, exp }`, and it is never written to `auth_verification`. So:
   - **The link carries the token in the URL fragment**, `<base URL>/verify-email#token=<jwt>`. The JWT payload is
     base64url, not encrypted: in a query string the address would reach Vercel's request logs (NFR-04). A fragment is
     never sent to a server. The `sendVerificationEmail` callback builds this URL from its `token` argument and ignores
     the library's `url`. The `(auth)/verify-email` page is a small client component that reads `location.hash`, removes
     it with `history.replaceState`, and posts the token to `verifyEmailAction`; with no fragment it shows the "Send a new
     link" state. Mail link scanners that prefetch the URL therefore verify nothing.
   - `verifyEmailAction`: Zod checks the token shape (three base64url parts, at most 2,048 characters), then calls
     `auth.api.verifyEmail({ query: { token } })` **without request headers**, so the outcome does not depend on who is
     signed in (NUT-117 AC-3 "in any browser"; the library reads a session only for change-of-email tokens). Success and
     "already verified" give the confirmed page. `TOKEN_EXPIRED`, `INVALID_TOKEN`, `USER_NOT_FOUND` and any other
     `APIError` give the one expired-link page with the same status (AC-4, AC-5). The log line is a fixed event name and
     the request ID, never the token or the library's error code.
   - **Several links can be live at once.** Each send signs a new JWT and earlier ones stay valid until their own expiry,
     because nothing is stored to revoke. This is accepted: a link can only verify the address it was sent to, and only
     while the account still has that address (the library compares the bound user's current email with the token's).
     NUT-117 AC-6 "one live link" cannot be built on 1.7.30 and goes back to the product-owner (§16).
   - Expiry is the JWT `exp`, computed from `Date.now()` inside `jose`. Tests control it with Vitest fake timers
     (`vi.setSystemTime`), not the app clock. No database timestamp is involved, so C41 does not apply to this token.
   - The `storeIdentifier: "hashed"` option is still set (the "Tokens" rule above, for STORY-02.04 reset links). The
     NUT-117 integration test asserts that issuing and using a verification link writes no `auth_verification` row.
   - **Mail leaves the request path.** `sendVerificationEmail` schedules the send with `after()` from `next/server` and
     returns at once, on sign-up, resend and change of email alike, so a provider round trip never shows in the response
     time of one branch only. `after()` is best effort and not retried; a lost send is recovered by "Send the link again".
     The C43 idempotency key, the 20,000-byte cap and the C45 recipient rule apply inside the scheduled send.
3. **OQ-2: the Check email screen gets the address from the form, nothing else.** The register form keeps the submitted
   email in client state. On the uniform success answer it renders SCR-03 **in place** at `/register` (no navigation;
   title and focus per ux-spec 4.8) and clears the password from state. "Send the link again" posts that email in the
   action body to `resendVerificationAction`. **(v1.0.46, ux-spec 0.9.15 `e5fc0d8`, NUT-117 QA-OQ-1)** A reload or a
   new tab of `/register` loses the state and shows the **empty Register form**, with no redirect and no notice; the
   link already sent keeps working, and a signed-in unverified person resends from the SCR-09 banner. Only
   `/verify-email` without a fragment (opened or reloaded, or reached from the Expired page) shows the "Send a new
   link" state, which asks for the email and gives the same uniform answer. No cookie (the
   §8 cookie inventory is unchanged), no URL parameter, no `sessionStorage`. A signed-in unverified user (SCR-09
   banner) resends for the session's email, and the action ignores any email in the body. `resendVerificationAction`
   order: Zod, the `VERIFY_RESEND` throttle (`IP`, then the `EMAIL` key of the submitted normalised address; NUT-97
   helper; before any account read), then `auth.api.sendVerificationEmail`, whose no-session path already pads every
   answer to a 500 ms floor; one answer for unknown, verified and unverified addresses.
4. **Q30: "Wrong email?" changes the email of the person's own unverified account, with the password.**
   - Option (a), a new register replacing an unverified account's email and password, is **rejected**: anyone who knows
     or guesses a User ID could take over an unverified account, including profile data entered after an unverified
     sign-in (rule 1), or squat on it. Option (b), purging never-verified accounts, does not fix this flow; it stays a
     product-owner backlog option (§16).
   - Chosen, option (c): SCR-03's "Wrong email?" opens an in-place step with **New email** and **Password**; the User ID
     comes from the form state and is shown, not editable. ux-spec 4.8.2 changes accordingly (it no longer returns to
     the Register form).
   - `changeUnverifiedEmailAction`: Zod, then the **existing login path** (`services/login-service.ts`, with the NUT-97
     `LOGIN` throttle, timing class and uniform failure; no second credential check is written), which leaves a session.
     If the account is already verified, nothing changes and the answer is the normal post-login redirect. Otherwise:
     the C45 preview address check on the new email, the `VERIFY_RESEND` throttle (`IP`, `EMAIL` of the new address),
     then `auth.api.changeEmail({ body: { newEmail }, headers })`. For an unverified session user, 1.7.30 updates the
     email directly and sends a link to the new address; when the new email already belongs to another account it
     changes nothing and answers the same `status: true`. The action shows SCR-03 for the new address either way.
   - Links sent to the wrong address stop working at once: the token's email no longer matches the account.
   - Size: an action, a form step and their tests. The product-owner decides whether this stays in NUT-117 or becomes
     its own story; until it ships, "Wrong email?" is not shown and the person can register again with another User ID.
5. **#167 notice mail (placeholder, v1.0.44).** If the product owner chooses the notice mail to the existing address
   (Better Auth `emailAndPassword.onExistingUserSignUp`, which the docs say is called on the duplicate-email path when
   `autoSignIn` is `false`), its architecture note is written here first; see
   [#167](https://github.com/sankumar76/Nutrelia-App/issues/167) and threat row B1.
6. **Cumulative resend limits and the mail budget (C125, D-086 (3), NUT-117 SEC-02,
   [#172](https://github.com/sankumar76/Nutrelia-App/issues/172); v1.0.45; not built yet).** Checked against Better
   Auth 1.7.30 `api/routes/email-verification.mjs:95-123` and Context7 `/better-auth/better-auth`
   (`sendVerificationEmail` endpoint). **Hard stop (D-086 (3)):** on `master` before the earliest of any deployment with
   `EMAIL_TRANSPORT=resend` reachable without Vercel Authentication, HS-6 lifted for any deployment, or G8.
   - **Mail budget (amended v1.0.46, D-087 (2) (b)).** Resend free sends 100 a day; the §9.4 Resend trigger is 80 or
     more a day. Hosted caps per sliding 24 h, each its own `GLOBAL` key: sign-up verification mail **30** (the
     `SIGNUP` cap); resend **30** (below; NUT-171's change-of-email mail runs in the resend context and uses this
     share); reset mail **20** ("Reset-request throttle"); the #167 / NUT-257 notice mail **10** (rule 5: reserved in
     its mail callback with the same never-throw rule as below, at most one notice per address per 24 h; its keys are
     written with NUT-257). The sum is **90**, under the 100 quota, so full use of every cap never exhausts it; the
     three caps built or in NUT-260 sum to 80. A new mail flow gets its own share here first, and the sum stays at or
     below 100. The security review's example of about 80 for
     resend alone is not taken: with 30 sign-up mails it passes the quota and would starve reset mail, which is the
     SEC-07 recovery path (rule 7).
   - **`VERIFY_RESEND_LIMITS`** (`src/config/rate-limits.ts`); refused when the count is greater than the limit, as for
     every action on the helper:

     | Key | Window | Limit | Counts | Reason |
     |-----|--------|-------|--------|--------|
     | `IP` | 60 s | 5 | all | unchanged (NUT-117): testers behind one address do not block each other |
     | `IP` | 60 min | **20** | all | new: one host can ask at most 20 times an hour whatever addresses it cycles (4 testers x 5 an hour behind one NAT); the daily total is bounded by `GLOBAL` |
     | `EMAIL` | 60 s | 1 | all | unchanged: the client cooldown (AC-6) |
     | `EMAIL` | 60 min | **5** | all | new: covers a slow or filtered inbox (five tries an hour) |
     | `EMAIL` | 24 h | **10** | all | new: flooding of one inbox stops at 10 a day, down from 1,440 |
     | `GLOBAL` | 24 h | **30** | successes (reservation) | new, **hosted only** (`APP_ENV=preview`, production later; off on `local` and `ci` as for sign-up): scheduled resend mails, see below. 30 matches the 30 sign-ups a day: about one resend per new account |

   - **Every rule of a key type counts (replaces the D-086 (4) tripwire).** `ActionLimits.keys` may hold several rules
     for one key type, each with its own window. `recordAndCount` takes **all** rules of the key type
     (`filter`, not `find`; none means the existing "no limit is configured" error), inserts **one** attempt row for the
     key, then counts once per rule in that rule's window, each count still capped at `limit + 1` (PRF-02). The key
     trips when any of its rules is over. Every rule is counted, with no short-circuit, so the steps are the same
     whatever the counts. Cost for a resend: 2 inserts and 5 indexed counts (index `action, key_type, key_hash,
     attempted_at DESC`), plus 1 insert and 1 count for `GLOBAL` when a mail is scheduled. A count error after a
     reservation still releases it (DEF-032). **Config validator**, a pure function run by a unit test over every
     exported `ActionLimits`: no two rules with the same key type **and** window; `limit` a positive integer;
     `windowSeconds` at most `ATTEMPT_RETENTION_SECONDS` (a longer window would undercount silently, because rows are
     purged on write after 24 h); all rules of one key type have the same `counts` (one row serves them all). The
     D-086 (4) "no duplicate key type" test is replaced by this validator and by throttle tests in which a quiet short
     window and a full long window of the same key give `RATE_LIMITED`.
   - **`IP` and `EMAIL` stay oracle-free.** All their rows are recorded and counted before any account read (rule 3
     order unchanged), for unknown, verified and unverified addresses alike, and the refusal is the one `RATE_LIMITED`
     answer. **`retryAfter` stays 60** (AC-6 unchanged) for every key: it is the window the client cooldown already
     shows, the screen shows no number (ux-spec 4.8.2 "Rate limited"), and one value for every key reveals nothing.
     It is not an upper bound for the hour and day windows; that is accepted for the same reason as the sign-up
     `GLOBAL` window being longer than its `retryAfter`. No UX copy changes.
   - **`GLOBAL` counts only scheduled mail and never refuses visibly.** Only an existing unverified account reaches the
     library's `sendVerificationEmail` callback (1.7.30 no-session path: `findUserByEmail`, then the callback only when
     the user exists and is unverified, all under a 500 ms floor). So `GLOBAL` lives **in the callback**, not in
     `throttleVerifyResend`:
     - The resend action (and NUT-171's change-email action) run the library call inside a server-only
       `AsyncLocalStorage` context naming the `VERIFY_RESEND` action (the D-033 named-context pattern). The callback
       reserves `GLOBAL` only inside that context, so sign-up mail (`sendOnSignUp`, already capped by `SIGNUP`
       `GLOBAL`) never uses the resend share.
     - Reservation as for sign-up (v1.0.15): insert the `GLOBAL` row with `success: true`, count the `success = true`
       rows in 24 h including it. At most 30: schedule the mail with `after()` as today; the reservation stays `true`
       (a later provider failure over-counts, fail closed). Over 30: set the reservation to `false`, **schedule
       nothing**, log `auth.verify_resend.suppressed` (fixed event name, request ID, `key_type` `GLOBAL`; added to the
       event catalogue with #166), and **return normally**.
     - **The callback never throws.** In 1.7.30 an error from the callback on the no-session path is held, the 500 ms
       floor is served, and then the error is rethrown; `resendVerification` maps it to `INTERNAL`. Only an unverified
       account reaches that branch, so a throw would answer `INTERNAL` for exactly the unverified addresses: a CWE-204
       existence oracle. Therefore a store failure of the reservation is fail closed **for the mail only**: no mail,
       one `auth.throttle.failed` line with `key_type` `GLOBAL`, normal return, and the caller gets the uniform accepted
       answer. The reservation is a few milliseconds and runs inside the floor (the database is already awake from
       the `IP` and `EMAIL` rows).
     - At the cap a real tester sees "A new link is on its way" and gets nothing until the window moves. Accepted on
       the invite-only service.
     - **How the delivery lead learns that caps are full (v1.0.46, D-087 (2) (c)).** The §9.4 Resend trigger is
       **inclusive: 80 or more mails in a day**, read on the Resend dashboard with the other §9.4 triggers, so a day
       on which the three caps of sign-up, resend and reset (30 + 30 + 20 = 80) are all full is flagged; with the
       NUT-257 share the caps reach 90, and 80 still flags a nearly full day. The `*.suppressed` lines are diagnostics
       only (Vercel keeps runtime logs for 1 h), not an alarm. One cap full on an otherwise quiet day is not
       signalled; accepted while HS-6 holds (a tester who gets no mail reports it) and re-reviewed with C122.
       Rejected: a Sentry event per suppressed mail. It spends the Sentry quota in exactly the abuse that causes it,
       and the reservation count cannot tell the first suppression from later ones (refused reservations are set to
       `false`), so it cannot be sent once per window without another query.
   - **Tests the product-owner can turn into ACs** (QA, real Postgres, clock moved, never slept): (1) the security
     review's abuse case: one unverified account, one request a minute from a new IP each time; mail scheduled stops at
     5 in the hour and 10 in 24 h, and the next request answers `RATE_LIMITED` with `retryAfter` 60. (2) One IP, many
     addresses: the 21st request in an hour answers `RATE_LIMITED`. (3) `GLOBAL` on a hosted `APP_ENV` with 30
     reservations in the window: requests for an unknown, a verified and an unverified address give byte-equal
     answers (apart from the request ID), and none schedules a mail; the unverified one writes the suppressed line.
     (4) A forced reservation failure gives the same accepted answer, no mail and `auth.throttle.failed`. (5) Sign-up
     mail is not counted in the resend `GLOBAL`. (6) `GLOBAL` is off on `local` and `ci`. (7) The validator test above,
     including a rule over 24 h being refused.
   - **`RESET_REQUEST` daily keys (v1.0.46, D-087 (2) (a); in NUT-260 under C125, same hard stop).** `RESET_REQUEST`
     had only hourly keys (5 per `IP`, 5 per `EMAIL`), so from many IPs one registered address could be sent up to 120
     reset mails a day, more than the quota on its own. It gains `EMAIL` 10 per 24 h and a hosted `GLOBAL` of 20 reset
     mails per 24 h reserved in `sendResetPassword` with the same never-throw rule ("Reset-request throttle").
   - **Accepted residual (D-087 (3)).** The per-address keys here and in `RESET_REQUEST` count refused requests too,
     so someone who knows an address can keep its resend, or its reset request, refused for the day with 11 requests;
     counting only scheduled mail would not remove this. D-040 lockout class (RISK-022): accepted only while every
     deployment that runs the resend or the reset request is behind Vercel Authentication, and on the HS-6 re-review
     list (C122, inside C95).
7. **Credential binding for verification: options note (C126, D-086 (1) and (2), NUT-117 SEC-07,
   [#173](https://github.com/sankumar76/Nutrelia-App/issues/173); v1.0.45; the choice is the product-owner's with the
   product-manager, due Tue 5 Jan).** Threat: someone signs up first with another person's address and their own
   password and User ID, and may sign in (OQ-1). The owner's later sign-up gets the uniform success; the owner then
   uses "Send the link again" or "Send a new link" and opens a link **for the squatter's account**, which becomes
   verified. Verification touches no session and no password (1.7.30 `verifyEmail` writes only `emailVerified`), so
   the squatter keeps both. Verification also takes the account out of the NUT-258 seven-day purge (§5.2), which
   deletes never-verified accounts only. Checked in 1.7.30 `email-verification.mjs:270-290` and Context7: after the
   token signature, expiry and `userId` binding checks and the "already verified" early return,
   `beforeEmailVerification(user, request)` runs before `emailVerified` is written, and a throw there stops the write;
   there is no built-in option that revokes sessions on verification. Our `verifyEmailAction` calls `verifyEmail`
   without headers (rule 2), so `request` is empty and the hook learns who is signed in only from a server-only context.

   | Option | What it does | Ends the squatter's access? | OQ-1 | AC-3 | AC-10 | Size and notes |
   |--------|--------------|-----------------------------|------|------|-------|----------------|
   | (a) Revoke on verification | `afterEmailVerification` deletes every session of the account (`internalAdapter.deleteUserSessions`) | **No**: the squatter logs in again with the password they chose (D-086 (1)) | Setting unchanged, but every unverified sign-in ends at verification | **Changes**: "Go to my diary" for a signed-in visitor goes; everyone gets "Log in" | **Changes**: the user who confirms in another tab is signed out instead of seeing the banner clear | Small. Not enough alone |
   | **(b) "Log in to finish"** | Verification completes only when the request holds a session of the token's account. The action reads `getSessionUser()` and puts its user id in a server-only context; `beforeEmailVerification` throws a typed error when the id is missing or different; the page then shows a log-in step (User ID or email and password through the **existing login path**, `LOGIN` throttle and timing class, as in rule 4) and posts the same token again (kept in memory; the fragment is already gone) | **Yes**: the owner does not know the squatter's password, so the squatter's account stays unverified, cannot save diary rows (EAC-1) and is purged on day 7 (NUT-258); the owner can take it over at once by reset (NUT-118, below) | **Unchanged**, and (b) depends on it: the log-in step needs `requireEmailVerification: false` | **Changes**: "in any browser, signed in or not" becomes "signed in as that account, or after logging in on the page"; the result is always "Go to my diary"; a second use on a verified account and the bad-link cases (AC-4, AC-5) are unchanged, because the library answers them before the hook | **Unchanged**: the signed-in user verifies with their own session and the banner clears on the next load | Small to medium (about the size of rule 4): one hook, one context, one page state reusing the log-in form, tests. Friction: opening the link on another device needs a log-in there. The log-in step appears only for a valid token, so it is shown only to the inbox owner and is no oracle |
   | (b-variant) "Set your password" | Opening the link of a never-verified account asks for a new password; the server checks the token, sets the password (Argon2id, common-password check), marks the email verified and deletes every session, in one transaction | **Yes**: password and sessions both replaced | Setting unchanged, but the sign-up password then lasts only until verification (a product question about asking for it at sign-up) | **Changes**: a password step in every browser; the result is "Log in" only | **Changes**: the signed-in user is signed out at verification | Largest, and **not recommended**: the verification JWT is stateless and reusable for 24 h, with nothing stored to revoke (rule 2, SEC-05), so it would become a password-setting credential that is neither single-use nor revocable, unlike the reset token (stored hashed, consumed once); no library API, so custom password and session writes |
   | (c) NUT-257 + NUT-118 + NUT-258 (acceptance route (B)) | Owner told at the duplicate sign-up (NUT-257); reset ends access (NUT-118); never-verified squats deleted on day 7 (NUT-258) | **Only when the owner resets.** If the owner opens the link instead, the squatter keeps a verified account in the owner's name, now outside the purge, until the owner resets; it can be permanent if the owner never does. The owner cannot log in without a reset, so none of the owner's data enters the account before that | Unchanged | Unchanged | Unchanged | No new story (all three are planned). Needs master's re-rule with a reviewer-security re-review (D-086 (1) (B)) |

   - **Recommendation: (b) together with NUT-257, NUT-118 and NUT-258** (all three are needed anyway: NUT-258 frees the
     address within 8 days, NUT-118 is the owner's immediate recovery, NUT-257 tells the owner). (b) is the only option
     that closes SEC-07 without turning the link into a credential; it keeps `autoSignInAfterVerification: false` (a
     mailed link is never a log-in), changes AC-3 only and leaves OQ-1 and AC-10 as they are. (a) is not needed with
     (b): the squatter's sessions stay unverified and cannot write diary rows. If the product-owner and the
     product-manager refuse the AC-3 change, the fallback is (c) as a recorded acceptance with its residual stated as
     above, for master to re-rule at the first C122 trigger.
   - **How the NUT-118 reset fits.** Under every option the reset is the owner's way back: it proves control of the
     inbox, replaces the password and, with `revokeSessionsOnPasswordReset: true` (Context7: all sessions revoked, in
     one transaction with the password change for database sessions when adapter transactions are on; ours are on,
     §8 "Password reset link and session revocation" rule 3), ends every squatter session. Under (b) the log-in step
     links to "Forgot your password?": the owner resets, logs in, and the same verification link still works, because
     the JWT binds the user id and email, not the password. The reset itself does not verify the email (1.7.30
     `resetPassword` writes no `emailVerified`), so the account still passes through the verification step. Binding
     (D-086 (1)): any change that sets `revokeSessionsOnPasswordReset` to false or lets a reset keep sessions is at
     least a Major pre-merge finding in any story. Under (b) the owner who takes a squatted account over by reset also
     inherits what the squatter entered (User ID, profile); they can change it in Settings, which is acceptable.
   - **Placement:** a follow-up story, not NUT-117 (D-086 (2)); counted in C123. Under (b), the story's tests: the link
     opened without a session shows the log-in step and verifies nothing; opened with another account's session, the
     same; after the log-in step it verifies; the squatter scenario end to end (owner cannot verify, reset, then
     verifies; squatter's session gone); AC-4 and AC-5 cases never show the log-in step.

**Login throttle order (AUTH-06, NUT-97; G-1 confirmed in writing, v1.0.14 amended, C66; `IP` short-circuit from
STORY-02.04, v1.0.16, NUT-118 AC-D and SEC-04).** **After the schema parse, the login action records and counts the
`IP` attempt; from STORY-02.04, if the `IP` key is over its limit the attempt is refused there. Otherwise it makes one
indexed read of `app_user` by the normalised
identifier (trimmed, lower-cased; no hashing; the same read for known and unknown identifiers), then records and counts
the `ACCOUNT` attempt (keyed on the account's id when the read finds one, so User ID case variants and the email share
one key, and on the normalised identifier when it finds none), so that both attempts are recorded before any password
verification, a refused attempt makes zero Argon2id calls, and the throttle runs before any hash or verify exactly as in
the register order of UX 4.7.1, NUT-97 AC-14 and NUT-98 AC-4 (Zod → throttle → preview address check → common-password
→ lookups → hash).** Notes for the developer and QA (no new AC; NUT-97 AC-2 to AC-5 and AC-8):
- Each attempt row is inserted in its own autocommit statement and then counted (insert-then-count, as for sign-up
  below). `success` is set once the outcome is known. Over either limit means `RATE_LIMITED` with `retryAfter` 900
  (§6) and the same answer whichever key tripped.
- **Paths and timing classes (reworded v1.0.16, NUT-118 SEC-04).** From STORY-02.04: an IP over its limit is refused
  after the `IP` row only (no read, no `ACCOUNT` row, 0 Argon2id). Below the IP limit, known and unknown identifiers
  take one path and one timing class: both rows and the read before the decision, whether the outcome is an
  `ACCOUNT` trip or a password check (AC-4, AC-8). The IP-trip path is shorter, but it reveals only that the caller's
  own IP is over its limit, never whether an account exists (SEC-07). NUT-97 AC-5 and AC-8, where they describe the
  IP-trip path, are superseded by NUT-118 AC-D (rule 4: the NUT-97 tests that pin the old order are rewritten in
  STORY-02.04). Until STORY-02.04 merges, every attempt that passed the schema takes all three steps (NUT-97 as
  written, D-039 (1)). See §16 OQ-ARCH-15 for what the short-circuit does and does not stop.
- The read is a lookup on the unique `username` or `email` index (`uq_app_user_username`, `uq_app_user_email`; both
  columns are kept lower-case by a CHECK). It never hashes the identifier or the password. The `ACCOUNT` key input is
  the account id, or the normalised identifier when no account matches, never the raw input. Identifiers longer than
  `IDENTIFIER_MAX_LENGTH` are already refused before this point (`login-service.ts`; the #74 decision stays in
  NUT-97's Dev Record).
- **Known residual of this order (SEC-12, v1.0.25, D-057; supersedes SEC-08).** A real account's two spellings
  (email and User ID) share one `ACCOUNT` key, while an unknown identifier's key covers one spelling. From 2 origins,
  an attacker holding an (email, User ID) pair can see whether the pair is one account (`RATE_LIMITED` versus
  `UNAUTHENTICATED`), and a yes proves the email is registered (`throttle.ts:276-281`, `keys.ts:27-35`,
  `login-service.ts:91-94`; `docs/06-reviews/NUT-97/security-r3-enumeration.md`). Accepted only while HS-6 holds,
  with a hard expiry: Major and blocking if still open at any HS-6 trigger or at G8, whichever is earlier (D-057 (2)).
  This order stays as built until the redesign below ships; QA's T-ENUM-2 characterisation test pins today's
  differing answers and is marked to flip (C90).

**Login lockout redesign (C72 with SEC-12; v1.0.25, C91, D-057 (5); binding on the C72 design; not built yet).**
The C72 lockout work (SEC-01 (3) pair-key decision, product-owner) and the SEC-12 fix are one design, built once in
one story (product-owner backlog item, C92), on `master` before the earlier of any HS-6 trigger and G8. Until then
"Login throttle order" above applies as written.
1. **Visible lock: per spelling, one key space.** The only keys that may answer `RATE_LIMITED` (`retryAfter` 900, the
   AUTH-06 text and locked form state, AC-1) are the caller's own `IP` key and a new per-spelling key: `key_type`
   `IDENTIFIER`, space `identifier`, value the normalised identifier as typed (trimmed, lower-cased, today's
   `unknownIdentifierKey` input), the **same** for known and unknown identifiers. Limit 5 failures per 15 min. A
   spelling's lock depends only on that spelling's own failures, whatever the account state.
2. **Silent per-account cap.** The `ACCOUNT` key on the account id (space `account-id`) stays, with the AC-3 bound:
   5 failures per 15 min across both spellings and all IPs. When it is over its limit and neither visible key is,
   the attempt is refused **as an unknown identifier would be**: exactly one Argon2id `hash` (§8 "Sign-up and sign-in
   surface" rule 4 timing class), no Better Auth verify, no session, `UNAUTHENTICATED` with the existing
   wrong-credentials text, no `retryAfter`, no extra result field. No password is tested, so the 5-per-account
   brute-force bound holds. A silent refusal counts as a failure on every key it reached, exactly like a wrong
   password.
3. **Equal work: decoy row.** When the read finds no account, the action inserts and counts a decoy row with
   `key_type` `ACCOUNT` in a separate space `account-absent` (HMAC of the normalised identifier), so every attempt
   below the `IP` limit makes the same statements in the same order: `IP` row, read, `IDENTIFIER` row, `ACCOUNT` row
   (real or decoy), each insert-then-count. A decoy over its limit gives the unknown-identifier answer, which that
   identifier gets anyway.
4. **Decision order:** `IP` over → `RATE_LIMITED` (AC-D short-circuit, unchanged) → `IDENTIFIER` over →
   `RATE_LIMITED` → `ACCOUNT` (real or decoy) over → silent refusal (rule 2) → password check.
5. **Binding rule: no per-account key that spans IPs may ever answer `RATE_LIMITED`.** More generally, no key whose
   input comes from the `app_user` read (an account id) may answer visibly; only keys built from what the caller sent
   (`IP`, `IDENTIFIER`) may. This covers the SEC-01 (3) options: an `ACCOUNT_IP` pair key and a higher per-account key
   across IPs (for example 20 per 15 min) are both silent if built. Otherwise an attacker fills the cross-IP key from
   about 4 origins through one spelling and probes the other spelling from a 5th (security-r3, Remedy rule 4).
   Reviewer-security checks this rule on the fix story's diff.
6. **Completed password reset (OQ-C93-1, ux-spec 0.9.13 4.7.4; answered here).** **Yes for the silent rows, no for the
   visible ones.** This replaces, for the silent rows only, the v1.0.19 rule "a reset does not delete or reset
   `auth_attempt` rows" (§8 "Password reset link and session revocation"). After `auth.api.resetPassword` succeeds
   (STORY-02.04 flow), the reset action deletes that account's `LOGIN` rows on the silent account-id key (and on any
   account-derived key of rule 5, if built; that story states how its rows are found, for example an account-id
   column or a reset epoch). The account id comes from the consumed reset token on the server, never from client
   input. The `IP` and `IDENTIFIER` rows are never cleared: clearing a
   visible lock early would make it depend on the account and reopen the oracle. The clear is bookkeeping after the
   decision: a failure logs `auth.throttle.bookkeeping_failed` and the reset still succeeds. Nothing the attacker
   sees changes (a silent refusal and a wrong password look alike before and after), so it adds no oracle. It is a way
   out, not a guarantee: an attacker can refill the cap with 5 more attempts. The fix story may say in its description
   (not in UI copy) that a reset followed by a login with a spelling that is not visibly locked lets the owner in.
7. **Migration and roll-out.** One additive enum value (`IDENTIFIER` in `auth_attempt_key_type`), no new table, no
   backfill: old-shape rows age out within the 15-min window and are purged on write after 24 h. Logs stay server-side:
   `auth.login.throttled` with `key_type` `IP` or `IDENTIFIER` for a visible refusal and `ACCOUNT` for a silent one (an
   input to the D-040 (3)(ii) alerting option); never an identifier or IP.
8. **Product and UX effects (not decided here).** Rule 2 keeps NUT-97 AC-3 at "5 per account"; the product-owner
   records the AC-3 wording (C92). The simpler option (a) of security-r3 (per-spelling keys only, 10 failures per
   account per 15 min) changes the AC-3 bound and needs a product-owner decision-log entry. The owner who types the
   other spelling with the right password during an attack is told "That ID or password is not right." (ux-spec
   0.9.13 4.7.4, C93: same string, no hint). **For the fix story:** ux-spec 4.7.2 gives "the lock is per account" as
   the reason the User ID or email field stays editable; after this redesign that reason is out of date (the visible
   lock is per spelling). The behaviour stays; the story asks the ux-expert to correct the sentence.
9. **Proof (story ACs, integration tests on real Postgres, moved timestamps, no sleeps):** T-ENUM-1 (a real pair and
   an unrelated pair, probed across 2 IPs, give the same `Result`, Argon2id count, row count and statement count),
   T-ENUM-2 (the 3 + 3 alternating SEC-08 case gives the same 6th answer; today's characterisation test flips),
   T-ENUM-3 (correct password during the silent cap: no session, 0 verify, 1 hash; login works once the window
   slides, AC-6), T-ENUM-4 (AC-1 regression: the 6th failure on one spelling from a second IP is `RATE_LIMITED`,
   `retryAfter` 900, 0 Argon2id), T-ENUM-5 (only if a cross-IP account key is built: filled from 4 origins, probed
   from a 5th, same answer as the unrelated-pair control), T-ENUM-6 (unit: a known account's visible key equals
   `unknownIdentifierKey` for the same string; the decoy row exists for unknown identifiers). Full Given / When /
   Then: `docs/06-reviews/NUT-97/security-r3-enumeration.md`, "Tests that prove the remedy". Plus one case for rule 6:
   after a completed reset the silent rows are gone and the `IDENTIFIER` and `IP` rows are untouched.

**Reset-request throttle (`RESET_REQUEST`; AUTH-04 STORY-02.04, NUT-118 AC-D rule 3; v1.0.16, NUT-118 SEC-03).** The
counting rule is fixed here so that the throttle itself cannot become an enumeration oracle (CWE-204):
- **Order:** Zod parse → `IP` row recorded and counted → **refuse if over** (no `EMAIL` row, no read, no mail) →
  `EMAIL` row recorded and counted → **refuse if over** → only then the `app_user` read and, for a known email, the
  mail (C43 idempotency key, C45 synthetic recipients). Nothing reads `app_user` before the throttle decision.
- **Key input:** the `EMAIL` key is the HMAC of the **submitted** email, trimmed and lower-cased. It is never an account
  id and never derived from a read, unlike the login `ACCOUNT` key.
- **Counting:** every request that passed Zod counts on each key it reaches (the `IP` row always; the `EMAIL` row
  unless the `IP` key refused first), whether the email exists, the mail was sent or the request was refused. The
  count is every row of the action and key in the sliding 60-minute window; **`success` is not read** for
  `RESET_REQUEST` (unlike `LOGIN`, which counts `success = false` rows only). Limits: 5 per key; refused when the
  count is greater than 5, as for login.
- **Daily keys (v1.0.46, D-087 (2) (a), C125, NUT-260; not built yet, NUT-260 is blocked by NUT-118).**
  The `RESET_REQUEST` `ActionLimits` in `src/config/rate-limits.ts` (added by NUT-118) gain a second `EMAIL` rule,
  **10 per sliding 24 h**, counted like the hourly one (every row,
  `success` not read; one row serves both rules, evaluated as in §8 "Email verification" rule 6, and the config
  validator applies). `retryAfter` stays 3600 for both. A hosted-only `GLOBAL` cap of **20 reset mails per 24 h**
  (`APP_ENV=preview`, production later; off on `local` and `ci`) is reserved **inside `sendResetPassword`**, the
  library's mail callback, which only a known email reaches: insert the `GLOBAL` row with `success: true` and count the
  `success = true` rows in 24 h; at most 20, schedule the mail as today; over 20, set the reservation to `false`,
  schedule nothing, log `auth.reset_request.suppressed` (fixed name, request ID, `key_type` `GLOBAL`; joins the
  catalogue with #166) and return normally. **The callback never throws**: a store failure of the reservation means no
  mail, one `auth.throttle.failed` line with `key_type` `GLOBAL`, and a normal return. So the answer is the uniform
  accepted answer for a known and an unknown email at the cap too, and the cap is no existence oracle (CWE-204). Tests
  as rule 6 (3), (4) and (6), with `sendResetPassword`. **Accepted residuals:** at the cap a real owner gets no reset
  mail for up to 24 h (availability only, behind HS-6; this also delays the SEC-07 recovery path), and the D-087 (3)
  refused-request residual of rule 6.
- **Answers:** a refusal is the identical `RATE_LIMITED` answer with `retryAfter` 3600 (§6), whichever key tripped. An
  accepted request gives the identical answer for a known and an unknown email (EAC-2). Insert-then-count, fail
  closed, purge on write and logging (`key_type` only, no IP or email) are as for the other actions on the helper.
- **Below the throttle**, a known and an unknown email must also share one timing class (SEC-06; STORY-02.04 Dev
  Context in §16).

**Password reset link and session revocation (AUTH-04, STORY-02.04 / NUT-118; v1.0.19, scrum-master open item 1 of
Jira comment 15294).** Checked against Better Auth **1.7.30** (the `package-lock.json` pin): `api/routes/password.mjs`
(`requestPasswordReset`, `requestPasswordResetCallback`, `resetPassword`), `utils/password.mjs`
(`resetCredentialPassword`), `db/internal-adapter.mjs` (`findVerificationValue`) and
`db/verification-token-storage.mjs`, and the current docs (Context7 `/better-auth/better-auth`, pages from 1.7.15 that
agree with the source).
1. **What the library does.** `requestPasswordReset` stores a row with `identifier` = `reset-password:<token>` and
   `value` = the user id. The token is `generateId(24)` (24 characters from 62, about 143 bits), and it is opaque: no
   email or user id inside it. With `verification: { storeIdentifier: "hashed" }` the stored identifier is the SHA-256
   (base64url) of that string, so a database or backup read gives no working link (B2); the NUT-118 AC-F test "no
   `auth_verification` row holds the emailed token in plain text" is right for reset. `resetPassword` looks the row up,
   checks `expiresAt` against `new Date()`, then hashes the new password, and consumes the row in the same transaction
   as the password write, so a link works once. An unknown or expired token costs one read and no Argon2id call.
   Expired rows are deleted on later reads with a query-builder `lt` on `expiresAt`, which C41 (UTC sessions) keeps
   right. The library's own link is `<base>/reset-password/<token>?callbackURL=…`, a route that then redirects to
   `callbackURL?token=<token>`: the token sits in a path and then in a query string, and that route is not mounted here
   anyway (§8 "Sign-up and sign-in surface").
2. **Ruling: the reset token travels in the URL fragment.** A query parameter is **not** allowed. The token holds no
   personal data, so the verification reason (an email in the payload) does not apply; this reason is stronger. The
   token is a bearer credential for account takeover for 30 minutes, and anything in a path or query string reaches
   Vercel's request logs (readable by anyone with project access, and by any later log drain), browser-to-server
   request lines and the browser history, and link scanners that prefetch the URL fetch it. NFR-04 and B2 treat a
   stored token as a takeover risk; a logged one is the same risk. So:
   - `sendResetPassword` builds `<base URL>/reset-password#token=<token>` from its `token` argument and ignores the
     library's `url`. `requestPasswordReset` is called without `redirectTo`.
   - The `(auth)/reset-password` page is a small client component, like `/verify-email` (§8 "Email verification"
     rule 2). It reads `location.hash`, removes it with `history.replaceState` before anything else runs, keeps the
     token in component state only (no storage, no cookie) and posts it with the new password to
     `resetPasswordAction`, which calls `auth.api.resetPassword({ body: { token, newPassword } })`. With no fragment the
     page shows the AC-H expired-link state.
   - **Checking the link when the page opens (AC-H "when opened"):** `checkResetLinkAction({ token })` may read
     `(await auth.$context).internalAdapter.findVerificationValue(`reset-password:${token}`)` and compare `expiresAt`
     with the current time. It reads only, never consumes, and applies the same identifier hashing as the library. Zod
     limits the token to the `generateId` alphabet and length 24. Every failed outcome (malformed, unknown, used,
     expired) gives the one AC-H page; the same mapping applies when `resetPassword` itself refuses.
   - **Logging (NFR-04, NFR-13):** the token appears only in the mail body and in a Server Action body. The logger's
     allow-list never takes a body, Sentry drops `request` and sends no bodies (§8 "Sentry contract"), and Better Auth's
     own logger is off (`logger: { disabled: true }`), so its "User not found" warning never prints. Reset outcomes log
     a fixed event name, the request ID and `code` only: never the token, the email or the library error text.
   - **Timing (SEC-06):** `sendResetPassword` schedules the send with `after()` and returns at once; the docs say not to
     await the send, to avoid a timing oracle. "Or both paths do equal work" (comment 15294, AC-E) is not an option:
     `after()` is required. In 1.7.30 the unknown-email path makes one dummy read and the known path one insert. That
     residual gap of a few milliseconds is accepted behind the `RESET_REQUEST` throttle, as for sign-up (B1).
3. **Ruling: `revokeSessionsOnPasswordReset: true`** (ADR-002 "sessions revoked on reset", AUTH-04, UJ-10, AC-I).
   - In 1.7.30 `resetCredentialPassword` consumes the token, deletes **every** `auth_session` row of the user
     (`deleteUserSessions`) and writes the password hash in **one transaction** (`transaction: true` on the adapter,
     §5.1), so a failure leaves all three unchanged and the link usable again. The person's current browser session,
     if any, is revoked too. `resetPassword` creates no session, so there is no auto sign-in, and the person lands on
     Log in (AC-G). The AC-I two-session test is the right proof; add an assertion that the token row is gone.
   - If the account has no credential row, the library would **create** one. In v1.0 every account has one (no social
     sign-in), and §8 rule 2 "Credential accounts created outside sign-up stay fail-closed" refuses that insert, so the
     branch stays dead (NUT-118 AC-L stands).
   - **Interaction with the `RESET_REQUEST` throttle:** none. The throttle limits the request step (mail sends);
     revocation happens at the submit step, which needs the emailed token. The submit step gets no throttle of its own:
     guessing a 143-bit token is not feasible, and a wrong token costs one read and no hash.
   - **D-040 and HS-6: unchanged.** Revocation needs the mailbox (a valid token), so it gives an attacker no new way to
     sign a victim out without one, and no availability risk is added to the B1 residual. A reset does **not** delete or
     reset `auth_attempt` rows (the throttle stays append-only). A victim whose login and reset request are held locked
     (the D-040 (1) residual) is not freed by an earlier link either: the login stays refused until the attacker's rows
     leave the window. That residual, its acceptance only behind Vercel Authentication and the HS-6 re-review trigger
     are exactly as recorded above; no new HS condition. **v1.0.25 (OQ-C93-1):** this append-only rule holds until
     the C72 / SEC-12 redesign ships; from that story, a completed reset deletes the account's **silent** per-account
     rows only ("Login lockout redesign" rule 6). `IP`, `IDENTIFIER` and `RESET_REQUEST` rows stay append-only.

**Sign-up throttle (v1.0.9, NUT-17 SEC-01; S2, built next to AUTH-06).** AUTH-06 counts failed logins only, so on its
own it never limits registration. Each accepted sign-up costs one Argon2id hash (about 19 MiB and 70–140 ms of CPU,
NUT-17 PRF-06) and three rows, and it can squat a User ID or an email address. ADR-002's decision is unchanged; this
extends its `auth_attempt` table, so no new ADR is needed.
- **Storage:** the AUTH-06 table, with the new `action` column (§5.1). Keys are HMAC-SHA256 with
  `RATE_LIMIT_HMAC_SECRET`. No raw IP address, email or User ID is stored.
- **The HMAC key (v1.0.14, NUT-97 Dev Context gap).** `RATE_LIMIT_HMAC_SECRET` joins the base object of
  `src/server/config/env-schema.ts`, so it is **required on every `APP_ENV`** (local, ci, preview), like
  `BETTER_AUTH_SECRET`. The throttle's identifier keys run everywhere, and a built-in fallback key would be a
  hard-coded secret. It must be at least `MIN_AUTH_SECRET_LENGTH` (32) characters, and a refinement refuses a value equal
  to `BETTER_AUTH_SECRET` (key separation), naming both variables and never echoing a value. CI creates a throwaway
  value per job exactly as `ci.yml` does for `BETTER_AUTH_SECRET` (also `nfr.yml`). Playwright and
  `e2e/support/next-server.ts` fall back to a labelled e2e constant, and Vitest to a labelled constant in
  `tests/support/` (next to `auth-secret.ts`). `.env.example` keeps the name with an empty value and the generate
  command. Rotating the secret only resets counters (rows age out in 24 h), so no rotation procedure is needed.
  Santhosh set it in Preview in H2. Re-confirm before the first sync, because a preview without it now fails
  `vercel-build` (§9.2 rule 2), naming the variable.
- **Keys and limits** (in `src/config/rate-limits.ts`, next to AUTH-06's 5 failures per 15 min). **A-ARCH-13 is
  decided (v1.0.14)** with the values below unchanged. They suit an invite-only preview with a handful of testers:
  Santhosh can register 10 test users an hour from home, and a script cannot run more than 30 Argon2 sign-ups a day.
  They are config, so a change asked for by the product-manager (for example before a public launch) is a config edit
  and a story AC, not an architecture change:

  | Key (`key_type`) | Input to the HMAC | Counts | Limit |
  |------------------|-------------------|--------|-------|
  | `IP` | client IP; IPv6 cut to its /64 prefix, because one host usually holds a whole /64 | every sign-up attempt that passed the schema, success or not | 10 per sliding 60 min |
  | `EMAIL` | email, trimmed and lower-cased | the same | 5 per sliding 60 min |
  | `USERNAME` | User ID, lower-cased | the same | 5 per sliding 60 min |
  | `GLOBAL` | the constant `signup` | successful sign-ups only; **hosted environments only** (`APP_ENV=preview`, and production later) | 30 per sliding 24 h (invite-only v1.0, D-010) |

- **Client IP:** the first value of `x-forwarded-for`. On Vercel the platform overwrites this header and does not
  forward client-supplied values (Vercel request-headers docs, checked 2026-12-13). On `local` and `ci`, which nobody
  else can reach, the header is trusted as sent: when it is absent there is no `IP` key, and e2e specs that test the
  IP limit send their own value. On the preview a missing header falls into one shared `IP` key (fail closed). The
  `GLOBAL` key is off on `local` and `ci`, so the e2e suite, which registers many unique users, is not throttled. The
  identifier keys apply everywhere. **Parsing (v1.0.14):** the first `x-forwarded-for` value is trimmed and checked
  with `node:net` `isIP`. An IPv4-mapped IPv6 address (`::ffff:a.b.c.d`) counts as its IPv4 address, and IPv6 is cut
  to its /64. A value that is not an IP counts as missing (shared key on the preview, no key on local and ci).
- **Order in `registerUser`:** Zod parse (in the action) → throttle → common-password check → User ID lookup → Better
  Auth (Argon2id). The throttle comes before every lookup and before the hash. **With NUT-98 (v1.0.14 confirms
  its AC-4 order):** Zod → throttle → preview address check (C45 predicate, preview only) → common-password → lookups
  → hash. A refused preview address still counts for the `IP`, `EMAIL` and `USERNAME` keys, so the check cannot be
  used to probe without limit. This is still "nothing written" in the D-030 sense: the attempt row holds only keyed
  HMACs, never the address, and it is purged within 24 h. When both apply, the throttle answer wins.
  Counting is race-safe: insert-then-count. The attempt row is inserted in its own statement (autocommit), then the rows in the window are
  counted, including that row. Over the limit means refused. Concurrent requests may over-count, which fails closed. The
  row's `success` is set after the outcome is known.
- **`GLOBAL` is race-safe by reservation (v1.0.15, NUT-97 QA-OQ-2).** A success is known only after the hash, so the
  `GLOBAL` row is inserted as a reservation that already counts as a success. On hosted environments, once the `IP`,
  `EMAIL` and `USERNAME` rows have been inserted and counted and none is over its limit, the action inserts the `GLOBAL`
  row with `success: true` in its own autocommit statement. It then counts the `GLOBAL` rows with `success = true` in
  the 24 h window, including its own. Over 30 means refused, and the action sets its own reservation to `false`. Every
  later outcome other than a created user (common-password refusal, conflict, Better Auth error, thrown error) also
  sets it to `false`; only a created user keeps it `true`. **Invariant (strict, no overshoot):** at most 30 users are
  created per sliding 24 h, also under parallel submits. Of any two allowed requests, the one that counted last saw the
  other's committed reservation. NUT-97 X-01 (e) stays a pass/fail check, not a measurement. A reservation that is
  never released (crash, timeout) keeps counting until it leaves the window: an over-count, so fail closed. No schema
  change: T1's `success Boolean @default(false)` stays. Only `GLOBAL` rows are inserted `true`. `ACCOUNT`, `IP`,
  `EMAIL` and `USERNAME` rows stay `false` while in flight.
- **Throttle failure is fail closed (v1.0.15, NUT-97 QA-OQ-4; every action on the helper, login and sign-up now,
  `VERIFY_RESEND` and `RESET_REQUEST` later).** The action fails closed if any of these throws: the attempt insert,
  the window count, the `GLOBAL` reservation, or the login account read (missing table, permission, timeout, lost
  connection). It answers the generic `INTERNAL` result (ux-spec 4.4 text; no SQL, host or stack), makes **0**
  Argon2id calls, and creates no session, no user row and no email. It logs one `auth.throttle.failed` event (fixed
  event name, request ID, `key_type` when known; no new log field). **(v1.0.22, NUT-97 fix pass 4edf0c7)** When the
  cause is a JavaScript fault in our own code (`RangeError`, `TypeError`, `ReferenceError`, `SyntaxError`) and not
  the store, the one line is `auth.throttle.fault` instead, with the same fields. The outcome is identical; only the
  name tells an outage from a defect, without logging the error. Fail open would switch the control off without
  anyone noticing. Fail closed costs no availability, because a database that cannot take an insert cannot sign
  anyone in either (users and sessions live in the same database). **Bookkeeping after the decision never changes a
  decided outcome.** A failed purge on write, a failed `success` update (login) or a failed reservation release
  (sign-up) is logged as `auth.throttle.bookkeeping_failed` and the request continues. Each of these leaves rows that
  over-count (a login row stays `false`, a reservation stays `true`), so they fail closed as well. This settles the
  "(or fails closed)" branch of QA AC17-07: a purge failure does not fail the request.
- **Response:** `RATE_LIMITED` (HTTP semantics 429) with `retryAfter` in whole seconds, rounded up to the next minute,
  and the AUTH-06 copy from `en.json`. The answer is the same whichever key tripped, so it never shows whether an email
  or User ID was tried before. **v1.0.14 (A-ARCH-13):** "the same answer" includes `retryAfter`. It is the action's
  fixed window (`SIGNUP` 3600 s, `LOGIN` 900 s; §6), never the time until the oldest row of the tripped key ages out.
  A computed value would differ between the `EMAIL`, `USERNAME`, `IP` and `GLOBAL` keys. A caller with a fresh IP
  could then tell that someone else tried this email within the hour, and a 24 h value would mark the `GLOBAL` cap.
  The fixed value is an upper bound for the sliding windows (`GLOBAL` may last longer, which is acceptable on an
  invite-only preview), and the UX shows no countdown. Tests assert the exact value for each key.
  No user row, no hash, no email. One structured log event, `auth.signup.throttled`, with `key_type` only: no IP
  address and no identifier.
- **Purge:** rows older than 24 h are deleted **on write**, by the same helper that AUTH-06 uses. The daily job
  (C16) never runs on the preview. It uses the query builder (`deleteMany` with `attemptedAt: { lt: cutoff }`, cutoff a
  `Date` from an injectable `now`). That is correct only because database sessions are UTC (C41, §5.3 "Database time
  zone"), and the C41 migration ships in STORY-01.12, which is on `master` before NUT-97's story gate (v1.0.14 amended,
  C66, D-039 (4)). `attempted_at` defaults to `now()` in the
  database. Window counts use the same query-builder comparison. No raw SQL.
- **Tests (QA):** from one IP, N+1 submits within the window; the (N+1)th answers `RATE_LIMITED` and creates no
  `app_user` row, and the Argon2 spy counts 0 calls for it. The same for one email across different IPs, and for one
  User ID. The window slides (timestamps are moved, never slept). The same answer whichever key tripped. No raw IP
  in `auth_attempt`. The `GLOBAL` key is off on `ci`.
- **Placement:** the product-owner adds it to the S2 backlog, in STORY-02.05 with AUTH-06 (same table, config and
  copy) or as its own S2 story. The NUT-17 SEC-01 condition lifts only when **both** throttles are on `master`. Until
  then no deployment that runs this code is reachable without Vercel Authentication (D-013 extended, master).

**Preview outbox: synthetic recipients only (v1.0.9, C45, D-026 (2), #67).** From STORY-02.03 the outbox holds live
verification and reset links. On the preview, the code, not the testers' discipline, keeps real people out of it.
- **Predicate** `isSyntheticRecipient(address)` in `src/server/email/email-policy.ts`, a pure function. It
  lower-cases the address and accepts only these:
  - a domain that is `example.com`, `example.net` or `example.org`, or a subdomain of one of them;
  - any domain under the reserved TLDs `.test`, `.example`, `.invalid` or `.localhost` (RFC 2606 / RFC 6761);
  - the Resend test sinks `delivered`, `bounced`, `complained` or `suppressed`, with an optional `+label`, at
    `@resend.dev` (A-ARCH-08).
  - **Sink label rule (v1.0.25, OQ-98-2; tighter than the product-owner's fail-closed minimum in NUT-98 comment
    15534, never looser).** Matched on the lower-cased input with no trim; the raw input must be ASCII **before** the
    fold, because `toLowerCase` maps U+212A KELVIN SIGN to `k`. The local part is the sink name, or the
    sink name, one `+` and a label. The label is **non-empty** and uses only `a-z`, `0-9`, `_`, `-`, `+` and `.`
    (the lower-case fold already maps `A-Z`); a `.` may not start or end it or follow another `.` (RFC 5321 dot-atom).
    Whitespace, control characters, `@`, quotes, `%`, `!`, `/`, any other punctuation and any non-ASCII character
    are refused. **Length:** the whole local part is at most **64** characters (RFC 5321 §4.5.3.1.1), so the label is
    at most 54 after `delivered+`, 56 after `bounced+` and 53 after `complained+` or `suppressed+`; the address is
    then far inside the 254-character limit, which still applies. Equivalent pattern on the folded input:
    `^(delivered|bounced|complained|suppressed)(\+[a-z0-9_+-]+(\.[a-z0-9_+-]+)*)?@resend\.dev$` plus the 64-character
    local-part check. Examples: true `delivered+t1@resend.dev`, `delivered++x@resend.dev`,
    `suppressed+a+b@resend.dev`, `bounced+label.with.dots@resend.dev`, `delivered+a.b-c_d@resend.dev`,
    `Complained+X@Resend.DEV`; false `delivered+@resend.dev`, `delivered+a b@resend.dev`, `delivered+.x@resend.dev`,
    `delivered+x.@resend.dev`, `delivered+a..b@resend.dev`, `delivered+é@resend.dev`, `delivered+\u212A@resend.dev`
    (Kelvin sign), a 55-character label after
    `delivered+`, and ` delivered@resend.dev` (leading space).

  Never `example.*` as a pattern, because `example.co.uk` is registrable. Anything that does not match is
  real-looking, a trailing dot included (fail closed).
- **Routing when `APP_ENV=preview`.** It is applied once, in `createEmailSender`, around both transports, after
  `validateMessage`:

  | Recipient | `EMAIL_TRANSPORT=outbox` | `EMAIL_TRANSPORT=resend` |
  |-----------|--------------------------|--------------------------|
  | Resend test sink | outbox row; `ok` | sent through Resend plus an outbox copy; the result is Resend's |
  | Reserved domain (`example.test`…) | outbox row; `ok` | **outbox row only**, never sent to Resend; `ok` (the test mailbox is that address's delivery). Sending would only bounce and hurt the sender's reputation |
  | Anything else | **dropped:** no send, no row | **dropped:** no send, no row |

- **What a real-looking recipient gets (decided with the product-manager view in D-026 (2)):** the message is
  **dropped**, never redacted and kept. A redacted row would still hold the subject and the body with the live link,
  which is the takeover vector, and it would be useless to a tester. `send` returns a typed `VALIDATION` failure with
  `fieldErrors: { to: ["Email.recipientNotAllowed"] }`, never a false `ok` (master's recommendation). It logs one fixed
  line, `email: preview recipient refused`, with no address, domain or subject. **(v1.0.29, C100)** Once NUT-98 and
  NUT-116 are both on `master`, that line is the event `email.preview.recipient_refused` (`OPS_EVENTS`, §9.3), written
  with `logError` and no fields; `console.error` is no longer used for it. Local and CI are unchanged: they keep
  every message, and they are not reachable.
- **The action's answer to the user.** The calling action maps the failure like any send failure, with one
  exception: flows that must not reveal whether an account exists (reset request, AUTH-04) still give their uniform
  answer. To keep real addresses out of `app_user` as well (NFR-20), **decided (A-ARCH-12, confirmed by D-030;
  OQ-ARCH-13 answered YES, v1.0.10):** on the preview the register action applies the same predicate to the email
  field before anything is written and answers with a field error (copy in `en.json`, wording by UX/PM). Production
  is unaffected. It is built in the EPIC-02 "Preview outbox hardening" enabler (PRD v0.8), not in NUT-17; until it is
  on `master`, only Santhosh registers on the preview, with test addresses only (D-032 (5), C48). The outbox rule above
  does not depend on it.
- **Read path:** `listOutboxMessages` (`src/server/services/outbox.ts`) drops rows older than 7 days and, on the
  preview, rows whose `to_address` is not synthetic. It filters in code after the newest-100 query, so no new raw
  `timestamptz` SQL is added. HS-1 keeps any pre-fix rows from existing on the preview; the filter is defence in
  depth.
- **Tests (QA, from review §4 (b)):** unit cases. False: `a@gmail.com`, `a@example.co.uk`, `a@testing.com`,
  `a@resend.dev`, `x@notexample.com`, `a@example.com.evil.io`, `a@example.test.`. True: `a@example.test`,
  `A@Sub.Example.ORG`, `delivered+t1@resend.dev`. A `preview` integration test for each transport: a send to
  `a@gmail.com` returns `VALIDATION`, leaves `email_outbox` unchanged and calls no SDK. A send to `a@example.test` with
  `resend` calls no SDK and writes one row. A row seeded by hand with a real-looking address is never listed by the
  page.

**Outbox retention without a scheduler (v1.0.9, C42 amended).** Vercel cron never runs on the preview, and a GitHub
Actions purge would need a database write secret in CI (§9.2 forbids it). So:
1. **Purge on write:** the `OutboxStore.add` in `src/server/services/email.ts` inserts the row, then calls
   `deleteOutboxOlderThan(7)` (the D-025 (2) statement until NUT-98 rewrites it with the query builder, v1.0.14, §5.3
   "Database time zone" point 5). A purge failure logs one fixed line and never fails the send. **(v1.0.29, C100)**
   With NUT-116 on `master`, the line is the event `email.outbox.purge_failed` (`OPS_EVENTS`, §9.3), not the literal
   `email_outbox_purge_failed`.
   Mail is sent a few times a day at most, so the indexed delete costs nothing measurable.
2. **Read filter:** the page never lists a row older than 7 days (above), so a quiet week cannot leave old links on
   show.
3. **Backups:** `backup.sh` dumps `email_outbox` structure but no rows (§9.7), so links never reach the 35-day
   artifacts.
4. SEC-05: README and `.env.example` carry the line "Never set `RESEND_DEBUG` or `RESEND_BASE_URL`" (§9.5).
5. SEC-04: the `proxy.ts` bypass-refusal option is **withdrawn** (SEC-PM-02: the app cannot tell how a request passed
   Vercel's perimeter). SEC-04 is closed by C46 below.

**Developer pages: `DEV_PAGES_KEY` gate (v1.0.9, C46, D-026 (3), #68).** Developer-only routes (`/dev/*`) carry an
app-level access check on every hosted environment, because a hosting perimeter alone is not enough (D-026). The
per-request `APP_ENV` gate of each page (C40) stays.
- **Where:** `src/proxy.ts`, at the start of `proxy()`, for every request whose decoded, case-folded first path segment is
  `dev`. The proxy matcher already covers every path except static assets, so documents, RSC and prefetch requests
  and any future `/dev/*` route are covered without per-page code. Next.js 16 runs `proxy.ts` on the Node.js runtime,
  so `node:crypto` is available. "At the start" means the gate is the first **decision** and the first branch that
  can end the request; the only work before it is the per-request values that read nothing from the request (the
  CSP nonce and the request ID), see "Proxy order with the request ID" below (v1.0.29, C100).
- **Proxy order with the request ID (v1.0.29, C100, D-064 (7); binding for the merged `src/proxy.ts` of NUT-98 and
  NUT-116).** `proxy()` runs these steps in this order, and only these:
  1. `createNonce()` and `buildContentSecurityPolicy(...)`.
  2. `generateRequestId()` (§9.3 "Request ID": `crypto.randomUUID()`, never read from a header).
  3. The `/dev/*` gate: `decideDevPagesAccess({ pathname, authorization, ...devPagesGateConfig(process.env) })`. If it
     answers `refused`, return `devPagesChallenge(csp, requestId)` at once.
  4. The forwarded request headers: copy `request.headers`, then set `x-nonce`, the request CSP, `x-pathname`
     (`PATHNAME_HEADER`) and `x-request-id` (`REQUEST_ID_HEADER`), each overwriting any client value.
  5. The rewrite to `NOT_FOUND_REWRITE_PATH` for a malformed path (DEF-009) or a closed developer page (v1.0.46,
     NUT-153 AC-9), else `NextResponse.next`, with status 404 for a `GET` or `HEAD` of a bad Diary day; all with the
     forwarded headers (§8 "Error surfaces", "Closed pages").
  6. On that response, set the CSP and `x-request-id`.

  **The `/dev/*` 401 carries `x-request-id`.** Its headers are exactly: `WWW-Authenticate` (the challenge),
  `Cache-Control: no-store`, `Content-Security-Policy`, `x-request-id`, plus the fixed headers from `next.config.ts`.
  The body is empty. There is no `x-middleware-next`, no `x-middleware-rewrite` and no `x-middleware-request-*`
  header, because nothing is forwarded and no page, rewrite or database runs. Why:
  - **NUT-98's security intent holds.** "Nothing in it depends on the request" (the `devPagesChallenge` comment at
    PR #138 head `989efa9`) protects one property: the 401 must not differ in any way that is a function of the
    key, the supplied credentials, the path or the failure kind (none, wrong, garbage, too long). Otherwise it
    becomes an oracle. The
    request ID is a fresh UUID v4 from the CSPRNG. Like the CSP nonce that the 401 already carries, it is derived
    from no input. It differs between any two responses, including two identical requests and the allowed and
    refused answers, so it says nothing about why a request was refused. It holds no secret, and the key is never
    near it.
  - **NUT-116 AC-1 holds without an exception.** "Every response carries `x-request-id`" stays one rule that one
    test can check over every path (QA-E1). An exemption for `/dev/*` would need an AC change by the product-owner,
    a carve-out in QA-E1 and a special case for every later reviewer, and it would buy no security.
  - **The value is modest, and that is stated plainly.** The proxy writes no log line, so a refused attempt has no
    server-side line to join on. The ID lets a tester who quotes a refused `/dev/*` answer name that response. It
    also keeps the header present wherever NFR-13 tooling expects it. This ruling does **not** add a log event for
    refusals: the browser's first prompt in every session is a 401, so such an event would be noise. If one is ever
    wanted, it is added to §9.3 first.
  - **The ID before the gate costs nothing that matters.** It is one `randomUUID()` call, with no I/O, no database
    and no environment parse. The gate is still the first decision, so an unauthorised request still never reaches
    a page, a rewrite or the database (C46).

  **Rejected:** (a) generate the ID only after the gate passes, so the 401 has none. This breaks AC-1 for no
  security gain, as shown above. (b) Put the gate after step 5, so the 401 is built from the normal response. That
  would build a forwarded header set and a rewrite target for a refused request, against C46's "first of all", and
  would risk the 401 carrying `x-middleware-*` headers.

  **Code comments.** `devPagesChallenge` says: "Nothing in it is derived from the request: the nonce and the request
  ID are fresh random values, so it tells a caller nothing about the key, the credentials or the page." The `proxy`
  comment drops "Request ID and logging are added by a later story".
- **Env schema** (`env-schema.ts`): `DEV_PAGES_KEY`, a string of at least 43 characters (32 random bytes in base64;
  generate with `openssl rand -base64 32`). It is **required when `APP_ENV=preview`** and optional on `local` and `ci`.
  It is checked the same way as the Resend settings, so `vercel-build` (§9.2 rule 2) and boot both refuse a preview
  without it, naming the variable only. It is never logged or printed.
- **Behaviour:**
  - Key set: the request needs `Authorization: Basic <base64(user:password)>`. The user part is ignored, and the
    password is the key. Missing, malformed or wrong credentials, or a header over 1 KiB, get `401` with
    `WWW-Authenticate: Basic realm="Nutrelia dev pages", charset="UTF-8"`, `Cache-Control: no-store`, the CSP, the
    generated `x-request-id` (v1.0.29, C100) and the fixed security headers, and an empty body. The page never
    renders and the database is never touched.
  - Key unset: on `local` and `ci` the gate is off (today's behaviour), so the developer flow and the existing e2e
    specs do not change. On the preview this cannot happen past the schema. The proxy still answers `401` if the key
    is absent while `APP_ENV=preview`, which fails closed.
  - Once the gate passes, a closed page is rewritten to the unknown-URL path in the same proxy step 5 (v1.0.46, C40;
    §8 "Error surfaces", "Closed pages"); the page's own `APP_ENV` gate stays as the second layer.
- **Hosted signal (v1.0.26, NUT-98 SEC-02; binding, built in NUT-98's current fix pass).** Before this ruling, "hosted"
  came from `APP_ENV` alone. A Vercel deployment given `APP_ENV=local` or `ci` by mistake, for example through a
  copied env block, with no key would leave `/dev/*` open and relax the throttle. Vercel's own variables are now also
  read, in two layers, both in `src/server/config/env-schema.ts`:
  1. **`isVercelDeployment(source)`**, pure and exported. `normalise` = trim, then lower-case, the same as
     `scripts/vercel-build.ts` (a local copy, because `src/` never imports from `scripts/`). It returns `true` when
     `normalise(VERCEL)` is not empty **and** `normalise(VERCEL_ENV)` is not `development`. So unset, empty or
     whitespace `VERCEL_ENV`, `preview`, `production` and any unknown value count as a deployment, which fails closed.
     A non-empty `VERCEL` other than `1` also counts, as in the v1.0.5 build rule. `development` is left out because
     `vercel dev` and `vercel env pull` set it on a developer's machine. Vercel never sets it on a deployment.
  2. **Schema refusal (build and boot).** The base object gains `VERCEL` and `VERCEL_ENV` as `z.string().optional()`,
     with no enum, because `vercel-build` rule 1 already polices their values. A new `superRefine` rule adds a custom
     issue on path `["APP_ENV"]` when `isVercelDeployment(env) && !isHostedEnv(env.APP_ENV)`. The message names
     `APP_ENV`, `VERCEL` and `VERCEL_ENV` and the rule ("APP_ENV must be a hosted environment on a Vercel
     deployment"), never a value. `vercel-build` (§9.2 rule 2) and boot both run `parseEnv`, so such a deployment never
     builds. The previous deployment keeps serving, as for a missing key. Every reader of the validated env is then
     covered: `services/throttle.ts` through `getEnv()` and `rate-limit/client-ip.ts` through its `appEnv` argument.
     `isHostedEnv(appEnv)` keeps its signature and its `HOSTED` map. With `APP_ENV=preview`, the existing rule then
     requires `DEV_PAGES_KEY`.
  3. **Gate (runtime, lenient).** `devPagesGateConfig(source)` returns
     `hosted: isHostedEnv(source["APP_ENV"]) || isVercelDeployment(source)`. The proxy does not validate, so this
     keeps `/dev/*` shut with no key on Vercel even if layer 2 never ran.

  Layers 2 and 3 need `VERCEL` and `VERCEL_ENV` at build time and at runtime. Vercel exposes both when "Enable access to
  System Environment Variables" is on (§9.5 action 1). If it is off, both layers fall back to `APP_ENV`, which was the
  behaviour before this ruling and is no weaker. **Tests (unit, in the existing env tests):**
  - `isVercelDeployment` table: `VERCEL` unset, empty or `"  "` gives `false`. `VERCEL` `1`, `" 1 "` or `true`, with
    `VERCEL_ENV` unset, empty, `preview`, `production`, `PREVIEW` or `staging`, gives `true`. `VERCEL=1` with
    `development` or `" Development "` gives `false`.
  - `parseEnv` refuses `APP_ENV` `local` and `ci` with `VERCEL=1` and `VERCEL_ENV=preview`. The issue path is `APP_ENV`
    and the message holds no value. It accepts `APP_ENV=local` with `VERCEL=1` and `VERCEL_ENV=development`, and
    `APP_ENV=preview` with `VERCEL=1`, `VERCEL_ENV=preview` and a valid key.
  - `devPagesGateConfig({ APP_ENV: "local", VERCEL: "1", VERCEL_ENV: "preview" }).hosted` is `true`, and the gate then
    answers `refused` with no key. With `VERCEL_ENV=development`, or with no `VERCEL`, it is `false`.
  - One `vercel-build` case: `VERCEL=1`, `VERCEL_ENV=preview`, `APP_ENV=ci` and otherwise valid gives exit 1 before any
    step, and the message names `APP_ENV`.

  Existing tests that combine `VERCEL=1` with `APP_ENV=preview` (NUT-12 round 2, NUT-18 C24, NUT-97 AC12-05) stay valid
  unchanged. If any fixture pairs `VERCEL=1` with `local` or `ci` and expects success, it describes the misconfiguration
  this rule refuses. The developer corrects it to `preview` and records it in the Dev Record. That is not a weakened
  test.
- **Comparison:** SHA-256 of the supplied password and of the key (the key's digest computed once per process), then
  `crypto.timingSafeEqual` on the two 32-byte digests. Hashing first gives equal lengths, so the length of the key does
  not leak. No throttle is needed: a 256-bit key cannot be guessed.
- **Santhosh:** keeps the key in his password manager next to `PREVIEW_DEMO_PASSWORD`. He sets it in Vercel Preview
  **before** the fork sync that brings this code; otherwise that build fails, which is safe, and the previous
  deployment keeps serving (§9.5 action 3). The browser asks once per session. The H6b alert test on `/dev/fail` uses
  the same prompt.
- **Tests:** unit tests of the header parser and comparison. e2e with a throwaway key on a `ci` server: no
  credentials, a wrong key and the right key, on every `/dev/*` route, plus `/%64ev/outbox` and `/DEV/outbox`. A guard
  test fails when a directory under `src/app/dev/` is missing from the e2e route list. e2e without the key stays as
  today.
- **Order (HS-3, C46):** on `master` and synced before any automation bypass, Shareable Link or Protection Exception
  exists, at the latest Wed 13 Jan (H6b). Recommended in the EPIC-02 "Preview outbox hardening" enabler, with C45 and
  C42.

**Redirect rule (C20, D-017, SEC-10; 2026-12-04).** Application redirects come from `src/proxy.ts`
(`NextResponse.redirect`), a route handler or a server action, never from `redirects()` in `next.config.ts`: Next.js
does not apply `headers()` to config-level redirects, so they would ship without HSTS and the framing headers. The
built-in trailing-slash 308 is the accepted exception ([#14](https://github.com/sankumar76/Nutrelia-App/issues/14)).
Reviewers flag any `redirects()` entry as a Major finding.

| Boundary | Threat | STRIDE | Mitigation |
|----------|--------|--------|------------|
| B1 browser ↔ app | Credential stuffing / brute force | S | AUTH-06 throttle per account + IP; common-password list; generic login error |
| B1 | Targeted lockout of a known account's login and reset request (v1.0.16, NUT-118 SEC-01) | D | `IP` short-circuit (STORY-02.04) limits one IP to one locked account per window; residual (one IP, one account, indefinitely) accepted only behind Vercel Authentication, HS-6 re-review trigger (D-040, RISK-022; §15, §16 OQ-ARCH-15). **v1.0.25 (C88, D-056 (3)):** sign-up has the same exposure (5 attempts refuse one email or User ID for 60 min; 30 valid sign-ups refuse all sign-ups for 24 h on hosted environments); same acceptance, and the HS-6 trigger names sign-up. **C72 redesign (C91):** the visible lock becomes per spelling and the per-account cap silent (§8 "Login lockout redesign"), so the availability residual stays while the existence oracle closes |
| B1 | Session theft, CSRF | S, T | HttpOnly Secure SameSite=Lax cookies; origin checks on actions and Better Auth; CSP with nonce |
| B1 | IDOR: reading another user's diary or food | I | `userId` from session in every repository; `NOT_FOUND` for others' IDs; cross-user test per function |
| B1 | Account / email enumeration | I | Uniform register/reset responses; login error does not say which field. **v1.0.18:** sign-up uniformity comes from `autoSignIn: false` (hash on both paths, no session either way); residual few-ms row-write gap accepted behind the sign-up throttle; resend and change-email answer alike for every address (§8 "Email verification"). **v1.0.25 (SEC-12, D-057; supersedes SEC-08):** login reveals no existence **per spelling** only. Today the shared `ACCOUNT` key lets an attacker with 2 origins confirm an (email, User ID) pair, and a yes proves the email is registered (CWE-204, Minor). Accepted only while HS-6 holds; Major and blocking at the earlier of any HS-6 trigger and G8. Fix: §8 "Login lockout redesign (C72 with SEC-12)": visible lock per spelling, silent per-account cap with a decoy row, no account-derived key ever answers `RATE_LIMITED`; proof T-ENUM-1..6. **v1.0.44 (#167, [GitHub #167](https://github.com/sankumar76/Nutrelia-App/issues/167); `docs/06-reviews/NUT-117/pre-review-167-security.md` SEC-01):** the sign-up answer is uniform (NUT-117 AC-1), but a new email creates an account under the chosen User ID and a registered email creates nothing, so a second sign-up with that User ID (`username_taken` or not), or a log-in with that User ID and the chosen password, tells which it was (CWE-204, Minor; two requests, throttled, noisy, capped by the hosted `GLOBAL` key). Pre-existing, not a NUT-117 regression. **Accepted while every hosted deployment stays behind Vercel Authentication (HS-6); re-reviewed at G8 or when HS-6 changes** (§15 row next to SEC-12). The follow-up is the product owner's decision (§8 "Email verification" placeholder) |
| B1 | XSS via food names | T, E | React escaping; Zod length/charset limits; CSP |
| B1 | Abuse of search/match (cost) | D | Session required; 30-item cap; WAF rule fallback; Vercel DDoS mitigation |
| B1 | Mass registration: Argon2 CPU and memory, Neon storage, User ID or email squatting (v1.0.9, NUT-17 SEC-01) | D, S | Sign-up throttle per IP, per email, per User ID and a hosted global cap, before any lookup or hash (above); Vercel Authentication on the preview until both throttles merge (D-013 extended); a Vercel WAF rule on `POST /register` as an interim fallback. **v1.0.25:** both throttles are on `master` and C48 lifted at NUT-97 M4 (D-056 (1)); the perimeter stays required for sign-up under HS-6 because of the griefing residual (§15, D-056 (3)) |
| B1 → B3 | **Mail-quota exhaustion and inbox flooding through "Send the link again"** (v1.0.45; NUT-117 SEC-02, Minor, CWE-770 / CWE-799; #172, C125). `VERIFY_RESEND` has 60 s windows only: one known unverified address can be sent 1,440 mails a day from rotating IPs, and five such addresses use up the Resend 100-a-day quota in about 20 minutes, after which no verification or reset mail reaches anyone that day. Same class for `RESET_REQUEST` (hourly keys only) | D | §8 "Email verification" rule 6: `EMAIL` 5 per hour and 10 per 24 h, `IP` 20 per hour, every rule of a key type evaluated, all before any account read; hosted `GLOBAL` 30 scheduled resend mails per 24 h, reserved in the mail callback inside the resend context, which at the cap skips the mail and keeps the uniform accepted answer and never throws (no CWE-204 oracle); mail budget 30 sign-up + 30 resend under the 80-a-day alarm; `auth.verify_resend.suppressed` and #166 events. Today: outbox transport and HS-6, so no outsider path. **Trigger (D-086 (3)):** on `master` before the earliest of `EMAIL_TRANSPORT=resend` reachable without Vercel Authentication, HS-6 lifted for any deployment, or G8; otherwise **Major and blocking**, with no acceptance exit. C59 (Resend on the preview behind Vercel Authentication) is not a trigger. **v1.0.46 (D-087 (2), (3)):** `RESET_REQUEST` gains `EMAIL` 10 per 24 h and a hosted `GLOBAL` of 20 reset mails per 24 h reserved in `sendResetPassword` with the same never-throw rule, in NUT-260 under the same trigger; hosted caps 30 + 30 + 20 + the NUT-257 share 10 = 90, under the 100 quota; the §9.4 trigger becomes 80 or more a day. Residual: the per-address keys count refused requests, so a known address's resend or reset request can be kept refused for a day (D-040 class), accepted behind HS-6 and on the C122 re-review list |
| B1 | **Account pre-hijacking through email verification** (v1.0.45; NUT-117 SEC-07, Minor, CWE-287 "unexpired session" variant; #173, C122 amended, C126). A squatter signs up with the owner's address and their own password and User ID and may stay signed in (OQ-1); the owner, after a uniform sign-up answer, resends and opens a link for the squatter's account, which becomes verified while the squatter keeps password and sessions, and leaves the NUT-258 purge | S, E | Today: HS-6 and synthetic data only (D-005); the squatting itself pre-exists on `master`. Recovery: NUT-118 reset with `revokeSessionsOnPasswordReset: true` (binding: turning it off or keeping sessions on reset is at least a Major pre-merge finding in any story, D-086 (1)); NUT-257 notice at the duplicate sign-up; NUT-258 seven-day purge of never-verified accounts. Mitigation options with their effect on OQ-1, AC-3 and AC-10: §8 "Email verification" rule 7; **recommended (b) "log in to finish"** (`beforeEmailVerification` refuses unless the request holds the token account's session), with NUT-257/118/258. **Trigger (D-086 (1), C122):** reviewer-security re-review and master re-rule before HS-6 lifts (inside C95) and at G8; **Major and blocking at the first trigger** unless master has re-ruled on (A) a merged credential-binding mitigation or (B) a recorded acceptance with NUT-118, NUT-257 and NUT-258 on `master` and a reviewer-security re-review |
| B1 | Reading the preview test mailbox, or other `/dev/*` pages, after passing Vercel's perimeter (bypass secret, Shareable Link, protection off) (v1.0.9, NUT-13 SEC-PM-01) | I, E | `DEV_PAGES_KEY` gate in `proxy.ts` (C46); only synthetic recipients stored or shown (C45); 7-day retention, no rows in backups (C42); owner checklist line in each review package (C47) |
| B2 app ↔ Neon | Credential leak, SQL injection | I, T | Secrets in Vercel env only; Prisma parameterisation; least-privilege backup role |
| B2 | Database or backup read yields a working reset link or session (v1.0.9, NUT-17 SEC-03) | I, E | Verification identifiers stored hashed (`storeIdentifier: "hashed"`, STORY-02.03); session cookie HMAC-signed with `BETTER_AUTH_SECRET`, so a stored token alone cannot be replayed; backups `age`-encrypted |
| B2 | Data loss / bad migration | T, D | Expand → contract; drift check; daily encrypted backup + restore drill |
| B3 Resend / Sentry | Health data leaving to processors | I | Email contains only link + name. **Sentry (v1.0.15, §8 "Sentry contract"):** SDK v11 pinned exactly; Node.js runtime only, no client or Edge init; every `init` sets the all-`false` `dataCollection` (`userInfo`, `cookies`, `httpHeaders`, `urlQueryParams`, `databaseQueryData`, `queues`, `stackFrameVariables` false, `httpBodies: []`, `graphQL`/`genAI`/`mcp` off) `satisfies ExhaustiveDataCollection`; `beforeSend: scrubSentryEvent` builds a new event from an allow-list (no `request`, `user`, `contexts`, `extra`, breadcrumbs or frame `vars`; free-text messages become `REDACTED`); tracing, logs and metrics off (no span, log or metric path that bypasses `beforeSend`); `setUser`/`setContext`/`setExtra`/`addBreadcrumb` not importable. Enforced by the C54 (a) tripwire T1 to T8, proven by the C54 (b) whole-envelope test |
| B4 CI / supply chain | Malicious dependency, secret in repo | T, E | Lockfile, Dependabot, npm audit, Semgrep, Gitleaks; Vercel builds only from Santhosh's fork, which changes only when he syncs it; agents hold no Vercel or Neon credentials |
| B4 | Cron endpoint called by anyone | E | `CRON_SECRET` bearer check, constant-time compare |
| B4 Actions ↔ Neon (backup) | `BACKUP_DATABASE_URL` read by a changed workflow; backup artifact read by someone with repo access | I | Read-only role (no write, no DDL); the secret is used only in the `backup` job, never on `pull_request`; reviewer-security checks every `.github/workflows/**` and `ops/backup/**` diff for secret use; artifacts are `age`-encrypted and the private key never enters GitHub (B5); preview data is synthetic (D-005) |
| B5 owner machine | Licence-restricted or personal files committed | I | `data/reference/incoming/` and `MyFitnessPal_*.pdf` gitignored; seed-data scan; D-005 |
| All | Repudiation of security actions | R | Structured security events with request ID; Better Auth session records |

## 9. Operational architecture

### 9.1 Environments
| Env | Purpose | Database | Email | Who changes it |
|-----|---------|----------|-------|----------------|
| Local | Development | Docker Compose Postgres 17 (`docker-compose.yml`) | outbox | developer |
| CI | Tests, build | Postgres 17 service container | outbox | workflows in repo |
| Preview (Vercel project `nutrelia` on the fork `sanprojects76/Nutrelia-App`; fork `master` → Preview; Production branch `release`, never built) | Sprint reviews (D-002) | `nutrelia-preview` via the native Neon integration, Neon branch `preview/master`, synthetic only | Resend from S2 + outbox copy (outbox only in S1); synthetic recipients only (C45) | Santhosh |
| Production | Not part of v1.0 delivery (v1.0 is invite-only on the preview, D-010). Any public launch needs the legal review and reopens hosting and licence decisions | New Neon project | Resend with verified domain | Santhosh |

Feature flags: plain env-driven booleans in `src/config/features.ts` (e.g. `FEATURE_EXTERNAL_SEARCH=false` until v1.1);
no flag service. Rollback (preview): Santhosh opens the previous preview deployment's URL from the Vercel
Deployments list; the schema stays compatible (expand → contract). Restore from backup only for data loss.
Instant Rollback applies to production deployments, from launch.

### 9.2 CI/CD (GitHub Actions; Vercel deploys from Git, agents never deploy)
**CI never depends on the hosted preview.** Every check runs in `sankumar76/Nutrelia-App` GitHub Actions against a
local production build (`next build && next start`) and an **ephemeral Postgres 17 service container**, migrated and
seeded with synthetic data in the job and discarded afterwards. No Vercel or Neon secret exists in the main repo for CI.

`ci.yml` on pull requests and pushes to `master`, `paths-ignore: docs/**`, `concurrency: cancel-in-progress`:
1. **quality**: `npm ci` (cached; its `postinstall` runs `prisma generate`, rule 3) → `prettier --check .` → `npm run lint` → `npx tsc --noEmit` →
   migration drift check → `npm test` (Vitest unit + integration against the service container, coverage gate) → `npm run build`.
2. **e2e** (needs quality): `prisma migrate deploy` + synthetic seed on the service container → `next start` with
   `EMAIL_TRANSPORT=outbox` → `npm run test:e2e` (Playwright + axe, viewport matrix). Chromium only on PRs;
   Chromium + Firefox + WebKit on pushes to `master`. One job per browser and shard, each held to the "CI time
   budget" below (v1.0.13).
3. **security** (parallel): Gitleaks, `npm audit --audit-level=high`, Semgrep (TypeScript/React/Next rules).

`nfr.yml` (`workflow_dispatch`, run by QA once per sprint and before G8; ~15 min): same local build and service
container, 20,000 synthetic foods → Lighthouse CI (mobile, `perf` preset = applied devtools throttling): a guest pass on
Register and Log in and a signed-in pass on Diary and Add food (§7, v1.0.9), plus the unthrottled server-response probe
and the signed-in `/` entry step (§7 C51 ruling, v1.0.11) → k6
search and match at 20 and 50 VUs → ZAP baseline. Reports are uploaded as artifacts and linked in the QA report.

`backup.yml` (S6 enabler, full specification in §9.7): a PR self-test of the backup files, plus a twice-daily
`pg_dump` of `preview/master` with the read-only secret `BACKUP_DATABASE_URL`. The dump is `age`-encrypted to the
repository variable `BACKUP_AGE_RECIPIENT` and kept as an artifact for 35 days. It runs only when the repository
variable `BACKUP_ENABLED` is `true`. `dependabot.yml`: weekly npm and Actions.

**Deployment (Vercel, owned by Santhosh):** the Vercel project `nutrelia` is connected to the fork
`sanprojects76/Nutrelia-App`, root directory `./`, Production Branch `release` (v1.0.40, D-079: `release` exists on the fork at `23556ab`, locked,
and is never pushed to or built READY in Production until G8; §9.5). Syncing the fork's
`master` produces a **Preview** deployment. Vercel's install step (`npm install`) runs `postinstall` → `prisma generate`
(no database access); then Vercel runs the `vercel-build` script from `package.json`:
`prisma migrate deploy` (over `DATABASE_URL_UNPOOLED`) → `prisma db seed` (idempotent, synthetic only) → `next build`.
It refuses to run when `VERCEL_ENV=production`. Function region `sin1` is set in `vercel.json`.

**`vercel-build` rules (binding for NUT-12, decided 2026-12-04):**
1. **`VERCEL_ENV` rule (NUT-12 OQ-1).** One allow-list governs; it replaces ADR-001's "only when `VERCEL_ENV=preview`"
   and matches AC-3 ("not production") for every value Vercel sets. Normalise with trim + lower-case, then:
   `production` → refuse (AC-4 message, exit 1); `preview`, `development`, unset or empty → run the full chain
   (unset/empty = local and CI, so QA and the OQ-3 CI step exercise the real script); **any other value → refuse,
   exit 1** ("unknown VERCEL_ENV"; fail closed, because Vercel never sets one, so it can only be a misconfiguration).
   The message names the variable and the rule, never other variable values.
   **Added in v1.0.4 (NUT-12 SEC-01), evaluated with the same normalisation; any refusal wins:** (i) `VERCEL=1` (set on
   every Vercel build) with `VERCEL_ENV` unset or empty → refuse, exit 1 ("VERCEL_ENV missing on a Vercel build"):
   unset/empty means local or CI **only when `VERCEL` is not `1`**. (ii) `VERCEL_TARGET_ENV`: unset, empty, `preview`
   or `development` → no effect; `production` → refuse (AC-4 message); any other value → refuse (custom environments
   do not exist on Hobby, so fail closed as above). Unit tests cover each new row of the table.
   **Message names the variable that triggered it (v1.0.5, NUT-12 SEC-12).**
   - `VERCEL_ENV=production` keeps the AC-4 message exactly.
   - `VERCEL_TARGET_ENV=production` uses the same sentence with `VERCEL_TARGET_ENV` in place of `VERCEL_ENV`, so the
     Vercel log points at the right setting.
   - Also, any non-empty `VERCEL` (after normalisation), not only `1`, counts as a Vercel build for row (i). Vercel sets
     `1`, but any other value can only come from a misconfiguration, so fail closed.

   This is a small code change in `scripts/vercel-build.ts` and its tests, added to tech-debt
   [#30](https://github.com/sankumar76/Nutrelia-App/issues/30) next to STD-20 (same function, same due date). It is not
   a NUT-14 change.
2. **Env check fails the deploy (QLT-11).** Yes: a Preview with a bad environment must fail its Vercel build, not
   deploy and then exit on every cold start. Order inside `scripts/vercel-build.ts`: (a) the `VERCEL_ENV` guard;
   (b) `parseEnv(process.env)` with the **same schema** the runtime uses, printing the `EnvValidationError` message
   (names only) and exiting 1; (c) migrate → seed → build. Nothing touches the database before (a) and (b) pass. To
   share the schema, split `src/server/config/env.ts`: a pure `env-schema.ts` (schema, `parseEnv`, `EnvValidationError`,
   no `server-only`, importable from `scripts/`) and `env.ts` (`import "server-only"`, `getEnv()`, re-exports). The
   runtime check in `src/instrumentation.ts` stays (defence in depth). `npm run build` (CI quality job) does not run
   this check; CI gets its env from the workflow. Tests: unit tests with a fake executor prove zero executor calls when
   (a) or (b) fails, and the message contains names and no values.
3. **Prisma client generation (v1.0.4, NUT-12 PRF-02).** `src/generated` is gitignored, so the client must be
   generated on every fresh install: `package.json` gets `"postinstall": "prisma generate"` (Vercel's documented
   pattern; `prisma.config.ts` already tolerates missing database URLs). It runs at install, before `vercel-build`, and
   touches no database, so rule 2's order (guard → env check → migrate → seed → build) is unchanged and `BUILD_STEPS`
   stays exactly migrate, seed, build (AC-3). `npm run build` keeps its explicit `prisma generate` (idempotent, ~1 s).
   The CI `quality` job **drops its separate `npx prisma generate` step**: CI checks out a clean tree, so every run then
   proves that install alone produces the client (the regression check for PRF-02). Never install with
   `--ignore-scripts` in CI or on Vercel.
   **Watch item (v1.0.5, NUT-12 QLT-10; RISK-017).** npm 11 now gates dependency install scripts. In npm 11.17 the
   config keys are `allow-scripts`, `strict-allow-scripts` (default `false`) and `dangerously-allow-all-scripts`. The CI
   runner already skips the install scripts of `@prisma/engines`, `prisma`, `@swc/core` and `@parcel/watcher`, but
   the root `postinstall` still runs.
   - **If a future npm on GitHub runners or on Vercel's build image also gates root scripts,** the client is not
     generated. That failure is loud, not silent: CI `tsc`, the integration tests and `prisma db seed` in
     `vercel-build` all fail.
   - **Response, in order of preference:** (a) allow the root script through npm's documented allow-list for the
     project; (b) only if that is impossible, add `prisma generate` as the first `vercel-build` step. Option (b)
     changes NUT-12 AC-3 (`BUILD_STEPS`), so it needs product-owner first.
   - **Who watches:** QA confirms `Generated Prisma Client` in the Vercel install log at each sprint review (C23
     H-01), and Dependabot PRs that move the npm or Node version get the same check.
4. **Seed environment guard (v1.0.4, NUT-12 SEC-02; due with STORY-02.02, not NUT-12).** `prisma db seed` can be run
   without `vercel-build`, so before the seed writes demo accounts (STORY-02.02) `prisma/seed/index.ts` must apply the
   same guard as rule 1 (shared function, not a copy) and require an `APP_ENV` from the env schema's allow-list
   (`local`, `ci`, `preview`), exiting 1 before it connects. Today's seed writes nothing, so NUT-12 needs no change for this rule.

**Branch protection and required checks (PRF-08).** `master` has none today. When it is enabled (playbook §6.3), the
workflow-level `paths-ignore` must go first: GitHub leaves required checks of a path-skipped workflow "pending", so a
docs-only PR could never merge. Pattern: a first `changes` job (plain `git diff --name-only` against the base, no
third-party action) outputs `code=true|false`; `quality`, `e2e` and `security` run `if: needs.changes.outputs.code ==
'true'`; a final `ci-gate` job with `if: always()` and `needs: [changes, quality, e2e, security]` fails when any needed
job is `failure` or `cancelled` and passes when they are `success` or `skipped`. **Only `ci-gate` is a required check**,
so job renames never break protection. Docs-only and `.claude/**`-only PRs then cost two short jobs. Owner: orchestrator
(enables protection); developer implements it in the same change.

**CI time budget (v1.0.13, 2026-12-15; NUT-16 PRF-02, NUT-112 PRF-01, RISK-014, GitHub
[#88](https://github.com/sankumar76/Nutrelia-App/issues/88)).**

*Baseline.* Master push run 49495335035 on `e3c4df7`: 1,237 tests per engine, 2 workers per job (the Playwright
default on the 4-vCPU public-repo runner).

| Engine | Job wall | `npm run test:e2e` step | Executed (passed) | Wall per executed test |
|--------|----------|-------------------------|-------------------|------------------------|
| Chromium | 8m09s | 6m55s | 1,226 | 0.34 s |
| WebKit | 11m11s | 9m50s | 1,030 | 0.57 s |
| Firefox | **16m17s** | 15m01s | 1,061 | 0.85 s |

Fixed overhead per job (containers, `npm ci`, `vercel-build`, browser cache restore) is about 1m15s. The Firefox cost
per test is 1.6 times the NUT-16 PRF-02 estimate. Sprint 1 added about 100 tests per story per engine, so without a
change Firefox grows by about 1.2 min per story and reaches the 20 min kill after about 3 more stories. **Firefox is
already in the Act band.**

*Rule: one formula for every CI job.* The figure is the job wall time, start to end. On `master` it is the slowest job
of each engine on the latest green push run. On a pull request it is the slowest Chromium job of that PR's run.

| Band | Threshold | e2e job (timeout 20 min) | `quality`, `security` (timeout 15 min) | Response |
|------|-----------|--------------------------|----------------------------------------|----------|
| Green | ≤ 60% of `timeout-minutes` | ≤ 12 min | ≤ 9 min | None |
| Warn | > 60% | > 12 min | > 9 min | e2e: apply T1 (one more shard for that engine); `quality` or `security`: architect review (T4) names the split. Either lands in the next story or chore, before the sprint's next story that adds e2e tests merges. reviewer-performance records a Minor finding |
| Act | > 70% | > 14 min | > 10.5 min | **Stop the line.** No story that adds e2e tests merges until the tactic lands and a master push run is back in Green. reviewer-performance records a Major finding on the story that crosses Act, unless its PR carries the shard bump |
| Kill | 100% | 20 min | 15 min | A timed-out job is a red `master` and is fixed first (RISK-018 rule) |

`timeout-minutes` is never raised to absorb growth. A raise is a stopgap that only an architect ruling can allow, as the
35 min NUT-18 stopgap was. PR feedback target: `quality` plus the slowest Chromium e2e job ≤ 15 min.

*Tactics, in this order. None of them removes an assertion, a viewport, a registry row or an engine.*
- **T1: shard each engine (primary).** Use a `browser × shard` matrix with `playwright test --shard=i/n`.
  `fullyParallel: true` is already set, so Playwright splits at test level and the shards balance with no test change.
  The enabler below starts at **Chromium 2, WebKit 3 and Firefox 4 shards** (9 e2e jobs on a push, 2 on a PR). That map
  gives about 4.5–5 min per job today. The forecast for the end of Sprint 2 (about 10 stories × 100 tests) is a range
  (v1.0.17, NUT-114 PRF-04): Chromium 7.5–9.7 min, WebKit 7.5–10.0 min, Firefox 8.5–11.1 min. The low end assumes
  perfectly balanced shards; the high end adds the imbalance and fan-out cost measured on NUT-114. All are Green.
  - **Standing authority:** when an engine's slowest job reaches Warn, or QA's next-sprint forecast does, raise that
    engine's shard count by one. This is a one-line matrix change and needs no new ruling. The developer makes it in
    any story or chore, and reviewer-performance confirms the next master figures.
  - **Floor (reworded v1.0.17, NUT-114 PRF-04):** lower an engine's count by one only when that engine's **slowest**
    shard has a test step under 3 min on the latest green `master` push run, because the fixed overhead then
    dominates. One quick shard is never a reason: shards are uneven (NUT-114: Chromium 2/2 ran 3m02s while 1/2 ran
    4m35s). A PR run never decides it. Before the cut, check that the engine's summed test-step time divided by the
    new count, plus about 1m15s overhead, stays in Green; if not, keep the count.
  - **Ceiling:** more than 5 shards for one engine, or more than 12 e2e jobs per push, goes to T4.
- **T2: run engine-agnostic tests once.** Some tests never render in the browser: they use only the `request` fixture, a
  second server boot, response headers or database state. These run on Chromium only, with the existing
  `test.skip(({ browserName }) => browserName !== "chromium")` convention. The engine plays no part in them, so no
  coverage is lost. This is required for new specs of that kind. A test that asserts rendering, layout, focus,
  keyboard, axe, in-browser CSP, cookies or storage stays on all three engines. It is never moved to Chromium only to
  save time. Engine-specific skips keep their written reason, as today.
- **T3: keep the cost per test honest.**
  - Use `mode: "serial"` only where tests share state, with a comment that says why.
  - No fixed waits (`waitForTimeout`). `test.slow()` only with a reason.
  - Two specs that repeat the same assertion on the same screen at the same viewport may be merged into one, with QA's
    agreement and with the AC traceability kept.
- **T4: architect review.** It is triggered by the T1 ceiling, or by a per-test cost that rises by more than 25% from one
  sprint to the next. The review profiles the slowest specs per engine and considers page reuse for read-only checks.
  A larger runner costs money and is Santhosh's decision under RISK-014.

*Not budget tactics (each one is a finding):*
- Removing or sampling tests, assertions, viewports, registry rows or engines.
- Moving browser-dependent tests to Chromium only.
- Running Firefox or WebKit less often than on every push to `master`.
- Raising `timeout-minutes` or per-test timeouts, or changing `retries`.
- Raising `workers` above the Playwright default. DEF-023 showed load timeouts at 2 workers, because the app server and
  Postgres share the runner. A raise needs a measured master run with no timeouts and reviewer-performance acceptance.

*Who checks.*
- **reviewer-performance, at every story gate whose PR adds or changes e2e tests or a CI workflow.** `performance.md`
  carries a table with one row per engine: shards, slowest job on the latest master push run, projected job time after
  this story, and band.
  - Projection = that slowest job + (tests this PR adds × the engine's wall per executed test) ÷ the engine's shard
    count. Use the per-test figures QA last recorded.
  - T2 misuse in either direction is a finding.
- **qa-engineer, in every sprint regression (`docs/07-qa/sprint-NN-regression.md`).** For each engine and shard:
  job wall, test-step time, executed and skipped counts. Also the refreshed per-test figures, the band, and a forecast
  for the next sprint from its planned story count. A forecast in Warn means the scrum-master puts a T1 chore in the
  next sprint plan.
- **orchestrator.** After each master push it merges, it reads the band (`gh run view`). Act triggers the stop-the-line
  rule above.

*Cost.* The repository is public, so the extra jobs cost no Actions minutes. If it ever goes private (the RISK-014 cap
returns), each shard adds about 1.3 min of fixed overhead: 9 jobs instead of 3 is about +8 billed minutes per master push.

*Enabler needed now (ci.yml change, developer; the architect does not edit ci.yml).* "CI e2e sharding (PRF-02)",
0.5 story or a chore. It must merge **before the first Sprint 2 story that adds e2e tests merges**.
- **Change:** turn the `e2e` job's matrix into `strategy.matrix.include` entries of `{ browser, shard, shards }`.
  - Push: chromium 1/2–2/2, webkit 1/3–3/3, firefox 1/4–4/4.
  - PR: chromium 1/2–2/2.
  - Choose between the two lists with the existing `github.event_name == 'push'` expression and `fromJSON`.
- Job name `e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})`.
- Job env `E2E_SHARD: ${{ matrix.shard }}/${{ matrix.shards }}`. The test step becomes
  `npm run test:e2e -- --shard="$E2E_SHARD"`, so the value reaches the shell through env, not inline.
- The failure artifact name becomes `playwright-report-${{ matrix.browser }}-${{ matrix.shard }}`, unique per shard.
  It is still uploaded on failure only (SEC-09).
- Everything else is unchanged:
  - `timeout-minutes: 20` and `fail-fast: false`;
  - `retries` and `workers`;
  - `E2E_BROWSER` and `E2E_ALL_BROWSERS`;
  - the per-browser cache key, the `vercel-build` step and the Postgres service.
  - `playwright.config.ts` needs no change.
- The job comment points to this section.
- **ACs:**
  1. A PR run shows the 2 Chromium jobs, and a push to `master` shows the 9 jobs.
  2. For each engine, passed plus skipped summed over its shards equals the unsharded total for the same commit, with
     0 failed. This proves nothing was dropped. QA checks it from the job logs against the last unsharded run.
  3. On the first green master push run, every e2e job is ≤ 12 min.
  4. The unchanged items above are confirmed in the diff.
- **Branch protection:** if the PRF-08 `ci-gate` lands later, `needs: e2e` already covers every matrix leg.

**Setup-step bound (v1.0.31, 2026-12-22; C109, D-070 (3), NUT-225 PRF-03, GitHub
[#156](https://github.com/sankumar76/Nutrelia-App/issues/156)).**

*Why.* On PR run 51124160365 `e2e (chromium 2/2)` took 19m45s, 15 s short of the 20 min kill. 13m21s of that was the
step "Install Playwright browsers": "Fetched 22.2 MB in 12min 37s (29.3 kB/s)". The tests took 5m15s. The same step
took 8 s on shard 1/2 of the same run and 22 s on the master baseline (`docs/06-reviews/NUT-225/performance.md` at
626d552, PRF-03). The cause is in the workflow, not the code. On a browser cache hit the step still runs
`npx playwright install-deps`, which means an `apt-get update` and a download from the Ubuntu mirror in every e2e job,
with no time limit of its own. A push runs 9 e2e jobs, so one slow mirror route can turn `master` red with no code
change.

*Decision: cache the system packages (`.deb` files) with the `actions/cache` action already pinned. Do not move the job
into the Playwright container image now.* No ADR: the change is CI only, has no product effect and is reversed by one PR.

| Option | For | Against |
|--------|-----|---------|
| **(a) `.deb` package cache (chosen)** | The host, the `localhost:5432` service mapping, the user, the Node setup, the fonts and the system libraries stay as they are, so no test runs in a new environment. One more `actions/cache` step at the SHA already pinned, no new action. Reverted by deleting the step | One mirror download per new cache key (a new runner image or a new Playwright version), bounded by the rules below. The cached files are installed without apt's signature check: the same trust as the browser cache the job already runs (see *Security*) |
| (b) Playwright container image `mcr.microsoft.com/playwright:v1.65.2-noble`, by digest | No `apt-get` at all. The browsers are in the image, so the browser cache step goes too | The image tag must equal `@playwright/test`, or Playwright cannot find the browser executables (Playwright docs, Docker "Image tags"). Every weekly Dependabot npm group that moves Playwright then needs a hand edit of the image. In a container job the services are reached by name, so `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `SHADOW_DATABASE_URL` move from `localhost` to `postgres`. The documented `--user 1001` and, for Chromium in Docker, `--ipc=host` are needed. The image's fonts and libraries replace the runner's on all three engines, so every viewport and layout assertion runs in a new environment. The large image pull happens in "Initialize containers", which no step timeout bounds |
| (c) Bound and retry only | Smallest diff | Keeps the per-job download. Does not meet D-070 (3) |

Option (b) is the fallback (see *After C109 lands*). Because it changes the runtime of every e2e test, it then needs an ADR.

*Rules for the e2e job (`ci.yml`, developer; the architect does not edit `ci.yml`).*
1. **The job timeout stays 20 min.** The job's `timeout-minutes`, the matrix, `fail-fast`, `retries`, `workers`, the
   job env, the Postgres service, the browser cache step (key and path), the test step and the artifact step do not
   change.
2. **Two bounded steps replace "Install Playwright browsers".**
   - "Install Playwright system packages": always runs, `timeout-minutes: 5`.
   - "Install Playwright browser": runs only on a browser cache miss
     (`if: steps.playwright-cache.outputs.cache-hit != 'true'`). It runs `npx playwright install "$E2E_BROWSER"`
     without `--with-deps`, under `timeout-minutes: 5`.
3. **One retry, inside the 5 minutes (amended v1.0.33, D-071 (2)).** Each step makes at most two attempts, in shell,
   with no new third-party action. The two attempts share **one attempt budget of 260 s**, counted from the start of
   attempt 1 (bash `SECONDS`, set to 0 just before it).
   - Attempt 1 runs under `timeout --kill-after=10s 130s`.
   - Attempt 2 runs under `timeout --kill-after=10s "$((260 - SECONDS))s"`: the rest of the budget. That is about
     115 to 125 s after an attempt 1 that used its full 130 s, and up to about 255 s after an attempt 1 that failed fast
     (a bad cache hit, a DNS or `apt-get update` error). If less than 30 s is left, attempt 2 does not start and the
     step fails with `result=fail`.
   - 260 s plus the 10 s kill plus the copy and the marker fit inside 300 s. The step's `timeout-minutes: 5` stays the
     hard outer bound.
   - Before attempt 2, no `apt-get` or `dpkg` process from attempt 1 is left running, and `sudo dpkg --configure -a`
     repairs an interrupted install. Attempt 2 **continues** attempt 1's download; it does not start again (rule 4,
     network path).
   - This is a setup retry. It is not the Playwright `retries` setting, and it does not use the D-023 (1) re-run.
   - **Why the budget is shared (v1.0.33).** With 130 s per attempt and attempt 2 starting from zero, as v1.0.31 read,
     a miss failed whenever one attempt could not finish the whole download. The 4m04s install on `master` (run
     51160736873, `e2e (chromium 2/2)`) downloaded 22.2 MB in 3m55s (94.3 kB/s). Under v1.0.31 both attempts fail on
     it. In 21 CI runs of 21 and 22 Dec 2026 (the last 25, less 4 cancelled), 55 "Install Playwright browsers" steps all took the network path (there is no package
     cache yet): median 16 s, 90th percentile 31 s, and three over 120 s, all Chromium: 172 s (137 kB/s, run
     51117635824), 244 s (94.3 kB/s, run 51160736873) and 801 s (29.3 kB/s, run 51124160365). Under v1.0.31 all three
     fail both attempts. That is about 1 network-path job in 18, and with 9 such jobs on a new key, about 4 new keys in
     10 would need an infrastructure re-run. With the shared budget, about 245 s of the 260 s is download time, after
     two `apt-get update` runs of about 4 s each, the install of about 4 s and the clean-up. The 172 s and 244 s
     installs pass, the 244 s one with about 10 s to spare. Only the 801 s install fails (about 1 job in 55, so about
     1 new key in 7 needs a re-run), and no bound under 5 min can pass it: that is what the package cache is for. The
     sample is small (two days); QA's fallback-trigger count (*After C109 lands*) watches the real rate.
   - **Lowest mirror rate a miss passes at** (download size from the run 51160736873 logs ÷ 245 s): Chromium 22.2 MB,
     about 91 kB/s; Firefox 54.7 MB, about 225 kB/s; WebKit 140 MB, about 570 kB/s. On that run the three engines
     fetched at 12.4 MB/s, 3.0 MB/s and 2.7 MB/s. A slower route fails both attempts, and (*After C109 lands*) the job
     gets its one infrastructure re-run. That re-run normally takes the hit path, because another shard of the same
     engine that passed has saved the key (the key has no shard).
4. **No per-job `apt-get` download.**
   - A second `actions/cache` step, at the SHA already pinned, holds a package directory (for example
     `~/.cache/playwright-debs`).
   - **Key:** `playwright-debs-${{ runner.os }}-${{ runner.arch }}-<Playwright version>-${{ matrix.browser }}-<dpkg state>`.
     `<dpkg state>` is the first 16 hex characters of the SHA-256 of
     `dpkg-query -W -f='${Package}=${Version}\n'`. It is computed in the "Resolve Playwright version" step, before any
     install. No shard in the key, as for the browser cache.
   - **Exact key only, no `restore-keys`.** Files cached on a different package state could downgrade or conflict. A
     new runner image or Playwright version misses once and is then cached again.
   - **Hit path** (cache hit and a `.complete` marker present): attempt 1 runs `sudo dpkg -i <dir>/*.deb`, with no
     `apt-get update` and no network. If it fails, attempt 2 takes the network path.
   - **Network path** (a miss, or a failed hit): **once per step, before the first network attempt** (v1.0.33), delete
     `/var/cache/apt/archives/*.deb` and set `APT::Keep-Downloaded-Packages "true";` in a file under
     `/etc/apt/apt.conf.d/`. Each network attempt then runs `npx playwright install-deps "$E2E_BROWSER"`; Playwright
     keeps its own package list, and we never copy it. **A second network attempt does not delete anything:** apt
     skips the `.deb` files attempt 1 finished and goes on with the partial file under
     `/var/cache/apt/archives/partial/`, so the two attempts add up to one download. After the attempt that succeeds,
     copy every `.deb` file in `/var/cache/apt/archives/` to the package directory and write `.complete` last. If
     nothing was downloaded, the marker alone is cached and the hit path does nothing.
   - The cache is saved only by a successful job (the default `actions/cache` post step), so a failed install never
     becomes a hit. Shards of one engine that miss at the same time each download once; the first save wins, which is
     harmless.
5. **One log line per attempt:**
   `playwright-setup step=<packages|browser> path=<cache|network> attempt=<1|2> limit=<n> seconds=<n> result=<ok|fail>`.
   `limit` is the attempt's `timeout` bound in seconds (130 for attempt 1, the rest of the 260 s budget for attempt 2;
   v1.0.33).
   reviewer-performance and QA read the setup time per job from it ("Who checks" above).
6. **Worst case** is 2 × 5 min of setup, plus about 1m15s of fixed overhead, plus today's largest test step of about
   5–6 min: about 17 min, under the 20 min kill. A normal hit path takes seconds.
7. The comments on both steps point to this section.

*Security.* Only this repository's workflow runs write these caches. A PR run writes caches scoped to its own ref, and
a `master` run never restores a PR's cache (GitHub cache scoping). The hit path installs `.deb` files as root without
apt's signature check. That is the same trust the job already gives the browser cache, whose binaries it runs. The e2e
job holds no real secret (throwaway values only), and `permissions: contents: read` and the triggers are unchanged
(no `pull_request_target`). reviewer-security confirms these points at the chore's gate.

*Until C109 lands (D-070 (3); due before the first Sprint 3 story merges to `master`, at the latest Wed 30 Dec 2026).*
- **A setup-step stall is an infrastructure failure.** This covers an e2e job that fails or is killed in a setup step
  before the Playwright test step, or whose install step takes more than 5 min. It has no test evidence and is re-run
  without using the D-023 (1) one re-run. After two such re-runs on the same commit, the orchestrator goes back to
  master. D-070 (3) wrote this for the NUT-225 M4 run; this section applies it to every e2e job until C109 lands.
- **The time-budget band is read from the clean re-run,** never from the stalled run.
- **Escalation:** if the install step again takes more than 5 min in any run first, C109 blocks the next story merge
  (D-070 (3), #156).

*After C109 lands.* The interim clause lapses: no setup step can now run longer than 5 min.
- A job that fails in a bounded setup step after both attempts still has no test evidence. It is re-run once as an
  infrastructure failure, not as the D-023 (1) re-run.
- A second setup failure on the same commit goes to solution-architect as a C109 regression.
- **Fallback trigger** (QA reads it in `sprint-NN-regression.md`): the architect reviews the design, with option (b)
  and an ADR, when either of these happens:
  - the network path runs in more than a third of the e2e jobs of a sprint's `master` push runs;
  - a setup step fails both attempts twice in one sprint.

*Acceptance checks for the chore.*
1. **Diff.** The item 1 list is unchanged. Both setup steps carry `timeout-minutes: 5`. There is no `container:`, and
   no `restore-keys` on the package cache. The only new `uses:` is a second `actions/cache` at the SHA already pinned.
   `permissions` and the triggers are unchanged.
2. **Shape tests.** `tests/e2e-harness/ci-browsers.test.ts` (or a sibling in `tests/e2e-harness/`) asserts check 1, the
   attempt bounds (attempt 1 `timeout --kill-after=10s 130s`, attempt 2 bounded by the rest of the 260 s budget, v1.0.33),
   that the `/var/cache/apt/archives/*.deb` delete runs once before the attempts and not inside the retry, and the
   package-cache key without a shard. It passes in `npm test`.
3. **Miss path.** The PR's first run shows `path=network` on both Chromium jobs. Each setup step takes 5 min or less,
   and the package cache is saved.
4. **Hit path.** A re-run of that PR run, or the next push on the PR, shows `path=cache attempt=1 result=ok` on both
   jobs. The step log has no `apt-get update`, `Get:` or `Fetched` line, and the step takes 60 s or less.
5. **Retry path.** One run on a temporary commit that makes attempt 1 fail (for example `false` in place of its
   command) shows attempt 2 running and the job green. Attempt 2's log line shows a `limit` above 130, because
   attempt 1 failed fast (v1.0.33). The commit is reverted before review, and both run links go in the PR's Dev Record.
6. **After merge (closes C109; does not block the merge).**
   - The first `master` push run is green in all 9 e2e jobs, with every setup step at 5 min or less. The network path is
     expected there, because `master` cannot read PR caches.
   - The next `master` push run shows the hit path on every job.
   - reviewer-performance records the setup-step time per job; this is D-070's evidence term of one PR run and one
     `master` push run. QA carries it into the Sprint 3 regression.

**Sprint increment flow (fork):** stories are squash-merged into `sankumar76` `master` after their story gate
(MERGE_POLICY all-auto), so at sprint end `master` holds the whole increment. The orchestrator writes the review
package naming the `master` commit (optionally a `sprint-NN` tag) and asks Santhosh to sync. `sprint/*` branches never
reach Vercel (only the fork's default branch is synced), so the preview must not depend on them. If stories of the
next sprint merge before Santhosh syncs, the preview also contains them; each has passed its story gate, and the
review package lists them as "also included".

### 9.3 Observability
**Auth log events (v1.0.22; the fixed names in the code at PR #100 head 075bebe, plus one committed by NUT-118).** Every line is one
JSON object written through `src/server/log/log-event.ts`, whose `LogFields` type is the allow-list: `code`,
`reason`, `status`, `key_type` (a Prisma enum word: `ACCOUNT`, `EMAIL`, `USERNAME`, `IP` or `GLOBAL`, never a
key value or hash), and from STORY-01.08 the request ID. No error object, message, email, User ID, IP or token is
ever a field. NUT-116 AC-3 moves these names into one prefixed constant set; a new auth event is added here first.

| Event | Level | Fields | Emitted when | Source |
|-------|-------|--------|--------------|--------|
| `auth.login.succeeded` | info | none | A login succeeds | NUT-18 |
| `auth.login.failed` | warn | `reason` | A login is refused (wrong credentials) | NUT-18 |
| `auth.login.throttled` | warn | `key_type` | A login is refused by the throttle | NUT-97 |
| `login.failed` | error | `code` or `reason` | A login fails unexpectedly (renamed `auth.login.error` by NUT-116 AC-3) | NUT-18 |
| `auth.logout` | info | none | A log-out succeeds | NUT-18 |
| `auth.logout.repaired` | warn | `reason` | The session row left by sign-out is deleted by our repository | NUT-18 |
| `logout.failed` | error | `reason` | The session row could not be deleted (renamed `auth.logout.error` by NUT-116 AC-3) | NUT-18 |
| `register.failed` | error | `code` or `reason` | A sign-up fails unexpectedly (lists, lookups, library) | NUT-17 |
| `auth.signup.throttled` | warn | `key_type` | A sign-up is refused by the throttle | NUT-97 |
| `auth.throttle.failed` | error | `key_type` when known | A throttle step fails because of the store (Prisma, driver, network); fail closed | NUT-97 (§8) |
| `auth.throttle.fault` | error | `key_type` when known | A throttle step fails because of a JavaScript fault in our code; fail closed, same outcome | NUT-97 fix pass (v1.0.22) |
| `auth.throttle.bookkeeping_failed` | error | none | Purge, `success` update or reservation release fails after the decision; outcome unchanged | NUT-97 (§8) |
| `auth.throttle.ip_fallback` | warn | none | A request has no `IP` key, so no `IP` short-circuit (not built yet) | NUT-118 (§16 v1.0.16) |

`auth.throttle.fault` (checked at PR #100 head 075bebe, `src/server/services/throttle.ts` `failClosed`,
`isCodeFault`): it logs `{ key_type }` or `{}` and never the caught error, so it carries no personal data (NFR-04)
and is a fixed name (NFR-13). The fault-or-store split is a diagnostic hint only: both names mean "the throttle
refused everything", and the Sentry alert and any log review treat them alike. A driver that wraps a network failure
in `TypeError` would log `fault` for an outage; that is accepted, because the response and the fail-closed rule do not
depend on the name.

**Email and health log events (v1.0.27; NUT-116 AC-1 (a) and (b) as ruled by the product-owner, Jira comment 15605,
QLT-01).** The same rules as the auth catalogue: one JSON line through `log-event.ts`, fields only from `LogFields`,
never the provider message, the thrown error, the address, the subject or a connection string. The names live in one
`as const` object `OPS_EVENTS` in `src/server/log/ops-events.ts`, beside `AUTH_EVENTS`, and the call sites use the
constant, never a string literal. A source-scan test like AC-3's is allowed, not required. A new event of this kind is
added to this table first.

| Event | Level | Fields | Emitted when | Replaces (file) |
|-------|-------|--------|--------------|-----------------|
| `email.outbox.write_failed` | error | none | The outbox transport cannot write its row; the send fails | `"email: outbox write failed"` (`outbox-adapter.ts`, `createOutboxAdapter`) |
| `email.outbox.copy_failed` | warn | none | The preview copy of a sent message cannot be written; the send result stands | `"email: preview outbox copy failed"` (`outbox-adapter.ts`, `withOutboxCopy`) |
| `email.provider.rejected` | error | `status` (the provider's HTTP status, a number) | Resend answers with an error, including 429 | `"email: provider rejected the message (status …)"` (`resend-adapter.ts`) |
| `email.provider.failed` | error | none | The provider call throws, times out or answers in an unreadable shape | `"email: provider call failed or timed out"` (`resend-adapter.ts`) |
| `health.db.failed` | error | `reason`: one of `timeout`, `unreachable`, `authentication`, `error` (`ProbeFailure`) | `/api/health` answers 503 | `"health: database check failed (…)"` (`src/app/api/health/route.ts`) |
| `email.preview.recipient_refused` | error | none | On the preview, `createEmailSender` drops a real-looking recipient (C45, §8 "Preview outbox"); the send answers `VALIDATION` (v1.0.29, C100) | `"email: preview recipient refused"` (`create-email-sender.ts`, `recipientRefused`; NUT-98) |
| `email.outbox.purge_failed` | error | none | The purge on write (`deleteOutboxOlderThan`) fails; the send result stands (C42, §8 "Outbox retention") (v1.0.29, C100) | `"email_outbox_purge_failed"` (`src/server/services/email.ts`, `outboxStore.add`; NUT-98) |
| `request.failed` | error | none; the request ID comes from the forwarded `x-request-id` header through `runWithRequestId` | Next.js calls `onRequestError` for a failed server request (a Server Component, route handler or Server Action fault; never `notFound()` or a redirect); logged after the Sentry report, in a `finally` (v1.0.46, NUT-153; §8 "Error surfaces") | new, no line before (`src/server/log/log-request-error.ts`, called from `src/instrumentation.ts`; constant key `REQUEST_FAILED`) |

**The `email.preview.recipient_refused` and `email.outbox.purge_failed` rows (v1.0.29, C100)** come from NUT-98. They join `OPS_EVENTS` in the merge resolution of whichever
of NUT-98 and NUT-116 reaches `master` second. Until then, each branch keeps its own form. The level stays `error`,
the same as the `console.error` and `logError` calls they replace, so nothing about alerting changes. The level and
the fields are the only things fixed here. The constant keys are `EMAIL_PREVIEW_RECIPIENT_REFUSED` and
`EMAIL_OUTBOX_PURGE_FAILED`. Readers of the §9.3 auth catalogue must stop at this table's heading, not at §9.4
(C100 item T10).

`/api/health` runs inside `withRequestContext`, so its line carries the request ID (AC-1 (a)). **The generic route
handler boundary (`withErrorBoundary`) is not part of NUT-153 (v1.0.46, ruling on
[#176](https://github.com/sankumar76/Nutrelia-App/issues/176)).** From NUT-153 an unhandled route handler fault already
reaches Sentry and the `request.failed` line through `onRequestError`, so the wrapper is needed only for the §6 error
model of JSON route handlers (a typed `INTERNAL` body instead of Next.js's bare 500). It is built with the first story
that adds such a handler (`api/foods/search`, `api/log/match` or `api/diary/[date]/meals`); the product-owner names it
in that story's Dev Context.

Structured JSON logs to stdout (Vercel keeps 1 h on Hobby). **v1.0 field set (NUT-116, product-owner ruling 15605
(1)):** `level`, `event`, `requestId` (from the request carrier, never a caller field), `status`, `code`, `reason`,
`key_type`. **Target set, deferred to NUT-220 (STORY-01.08c):** `route`, `durationMs` and an opaque user ID join with
their first producer, as typed values, with `tests/config/age-gate-redaction.test.ts` updated (NUT-19 pin). "Opaque"
means the internal `user.id`, never the User ID handle, the email or a name: the handle is chosen by the person and is
personal data.
**H6b and the target set (v1.0.30, D-066 (7)(c): ASSUMPTION confirmed).** H6b (Wed 13 Jan) does not need NUT-220's
fields. Each H6b check uses something other than them:
(1) The Sentry alert rule counts error events (below). Since v1.0.27 the S4 allow-list carries no `transaction`.
(2) The `/dev/fail` alert test checks the 500, the error page, the request ID on the log line and the Sentry event (§8).
(3) The uptime monitor on `/api/live` is an outside HTTP check.
(4) The C102 cold-start figure is a timing taken outside the app: the client's own timing (for example curl
`time_total` on the first request after an idle period) or Vercel's invocation duration. It never comes from a
`durationMs` log field.
So NUT-220 may go anywhere from S4 to S8, next to its first producer. If a later H6b step comes to depend on `route`,
`durationMs` or the user ID, NUT-220 must reach `master` before Wed 13 Jan, and the product-manager is told.
Never request bodies, emails, names or nutrient values. Sentry (server-side SDK) receives every 5xx with the
request ID; alert rule: error count ≥ 10 in 5 min (ASSUMPTION A-ARCH-03: a count threshold stands in for "5xx > 2%"
because request totals are not exported on Hobby; revisit with Vercel Pro log drains). `Server-Timing` headers on search
and match. Uptime monitor on the DB-free `/api/live` (§6 probe rule; v1.0.4, NUT-12 PRF-01); `/api/health` (deep,
queries Neon) is used by hand or by QA, never on a schedule. A database outage shows as Sentry 5xx alerts on real
requests. SLO for v1.0 preview: none formal; NFR-08 availability measured from launch.

**Request ID (v1.0.18; amended v1.0.27, NUT-116 SEC-03).** `proxy.ts` sets `x-request-id` on every response. The value
is **always generated** by the app, `crypto.randomUUID()`, in every environment. **No request header is an input:**
neither `x-request-id` nor `x-vercel-id` is read, trusted or echoed, and the proxy no longer reads `process.env.VERCEL`
for this. Why (v1.0.27): the v1.0.18 rule used `x-vercel-id` on Vercel on the assumption that the platform overwrites
a client-sent value on the way to the function. Neither the PR nor this document shows that (it was not verified
against Vercel), so a client might choose the ID of its own requests (reuse one ID across
many requests, or copy one quoted by a tester) and muddy correlation during an incident (STRIDE R, CWE-348). A
generated ID removes the assumption at no cost: Vercel's runtime log for the request still has its own ID, and our
JSON line in it carries `requestId`, so a tester's quoted ID is found by a text search in the Vercel log view. The
format rule A-01, `^[A-Za-z0-9:_-]{8,128}$` over the whole value (ASCII only, no trimming), stays as the check in
`runWithRequestId` and in the scrubber's `tags.request_id`, and a UUID fits it. The ID is used only in log lines, the
response header and the Sentry report (as §8 "Sentry contract" allows), never in HTML or a URL, so the character set
also rules out log and header injection. Tests: a client-sent `x-request-id` and a client-sent `x-vercel-id` (for
example `AAAAAAAA-spoof`) never become the ID, including with `VERCEL=1`; two requests get different IDs. The QA
preview check proposed in SEC-03 is no longer needed.
**(v1.0.29, C100)** "Every response" includes the `/dev/*` gate's 401 (§8 "Developer pages", "Proxy order with
the request ID"): the ID is generated before the gate decides, and the 401 carries it. The merged proxy reads
`process.env` through `devPagesGateConfig` for the gate's hosted signal (`APP_ENV`, `VERCEL`, `VERCEL_ENV`, §8
"Hosted signal"). That is a gate input, never an ID input. The NUT-116 source check (`process.env.VERCEL` is never
named in `proxy.ts`, and the `x-vercel-id` header is never read) stays as it is.

### 9.4 Free-tier validation and upgrade triggers (C5 a)
Figures checked on 2026-12-03 at neon.com/pricing, vercel.com/docs/plans/hobby and the Vercel cron docs. **Correction
to PRD NFR-12 / A-06: Neon Free storage is now 1 GB per project (not 0.5 GB).**

*Storage model (validates A-06).* A `diary_entry` row is about 285 B (UUIDs, date, meal, quantity, grams, two short
texts, 13 nullable numerics, source label, 3 timestamps) plus about 90 B of index entries: ~0.4–0.5 KB, so A-06's
1 KB is a safe 2× upper bound. Reference data (INDB ~2,100 rows + IFCT 528 rows, with trigram indexes) < 10 MB; auth,
profiles, targets, foods per user < 20 KB. At 100 DAU × 15 entries/day = 1,500 rows/day ≈ 0.75 MB/day → **storage is
not the binding limit**: 700 MB (70%) lasts ~2.5 years at 100 DAU.

*Compute is the binding limit.* 100 CU-h/month at 0.25 CU = 400 active hours (~13 h/day). Neon only suspends after
5 min without queries, so with 100 DAU spread over ~16 waking hours the compute stays awake ~15 h/day ≈ 112 CU-h:
**over the free allowance, and Neon then suspends compute until next month (an outage)**. The free tier safely carries
the preview and roughly **30–50 DAU**. A keep-warm pinger is not allowed (it would burn ~180 CU-h). **Any scheduled
request that queries the database counts as one** (v1.0.4, NUT-12 PRF-01): with a 5-min suspend, a poll every ≤ 5 min
costs ~182 CU-h, every 10 min ~90, every 30 min ~30. Uptime monitors therefore use the DB-free `/api/live` (§6); the
GitHub Actions backup (two short runs a day, §9.7) is the only scheduled database caller.

*Latency (NFR-01, NFR-11).* Parser: microseconds. Match: one SQL round trip (~10–40 ms warm, same region) + function
overhead → well inside 500 ms / 1.5 s. Search at 20,000 rows with a GIN trigram index: low tens of ms. All targets are
feasible **with a warm database**; the first request after 5 min idle adds a Neon resume (typically under 1 s) plus a
function cold start, excluded and tracked separately (≤ 3 s, coding standards §7). Vercel Active CPU 4 h/month ≈
360k requests at ~40 ms CPU (Argon2id ~60–100 ms per login): sufficient for 100 DAU (~180k requests/month).

| Limit (free) | Value | Trigger (action) |
|--------------|-------|------------------|
| Neon compute | 100 CU-h / project / month, then suspended | > 60 CU-h by day 20 of a month, or > 30 DAU sustained → **Neon Launch** (pay-as-you-go, ~$15/month cited by Neon) |
| Neon storage | 1 GB / project | 700 MB (70%) → Launch |
| Neon egress | 5 GB / project / month, then suspended | > 3.5 GB in a month (≈ 150 DAU of search traffic) → Launch |
| Neon restore window | 6 h | RPO 24 h met by daily `pg_dump` (§9.2), not by Neon history |
| Neon branches | 10 / project | The integration creates one branch per Git branch (`preview/<branch>`) and only the fork's `master` deploys, so 1 preview branch + default; one temporary branch per restore drill, deleted after |
| Vercel Active CPU | 4 h / month | > 3 h in 30 days → **Vercel Pro** ($20/month) |
| Vercel commercial use | Hobby = personal, non-commercial | Accepted for invite-only v1.0 (D-010); before any commercial or public launch → Pro |
| Vercel cron | Daily only, ±59 min | Any job needed more often → Pro or a GitHub Actions schedule |
| Vercel request body | 4.5 MB per function request | v1.1 uploads (MFP PDF 20 MB, bulk CSV 5 MB) must upload direct to storage (§12 row 12) |
| Vercel runtime logs | 1 h, no drains | NFR-13 met through Sentry |
| GitHub Actions (private repo, Free plan) | 2,000 min / month (now stated as a $12 monthly allowance, about 2,000 Linux minutes) | > 1,500 min used → cut matrix, or GitHub Pro / paid minutes (§15). The backup job uses at most ~120 min/month (§9.7) |
| GitHub artifact storage (Free) | 500 MB, shared with Packages | > 350 MB → shorten CI report retention first (Playwright and `nfr.yml` reports: 7 days), then backup retention (NFR-17 only sets a 35-day maximum). Backups need about 70 × < 1 MB |
| Resend free | ~3,000 / month, 100 / day (verify at setup) | **80 or more in a day** → paid (v1.0.46, D-087 (2) (c): inclusive, so a day on which the sign-up, resend and reset caps, 30 + 30 + 20, are all full is flagged; caps in §8 "Email verification" rule 6) |

### 9.5 Preview environment and Santhosh setup actions (C5 b)

Agents never do these steps (D-002) and never push to or change the fork. Enter secret values only in Vercel or
GitHub, never in chat, Jira or the repo. The design matches Santhosh's setup guide (2026-12-03):

| Setting in Santhosh's guide | Design | Difference and reason |
|-----------------------------|--------|-----------------------|
| Vercel project `nutrelia`, Next.js preset, root directory `./` | Same | None. The app is at the repo root; leave Build Command at its default so Vercel runs the `vercel-build` script (migrate → seed → build). No "Override" is needed |
| Production Branch = `release` | Same, **but not reliably held (v1.0.35, RISK-025)** | Design unchanged. **v1.0.40 (D-079):** cause B confirmed; option 1 approved. `release` exists on the fork at `23556ab`, locked. It is never pushed to, synced, merged into, renamed, deleted or Promoted, and it is not built READY in Production until G8 GO and the delivery lead's approval. Branch Tracking is set to `release` in owner Step 5 (gate-log D-079 record). **Record correction (D-079 (1)):** D-034's "set Production Branch = `release`" never took effect, so the rows below that record `release` as set were wrong in fact; the field was `master` from setup. **v1.0.39:** root cause found: Vercel refuses to save `release` while no such branch exists, so the field has stayed `master`. The options are in the block "C112 (c) root cause and options" below. **v1.0.38:** the controls now in force are in the block "HS-4 controls in force" below (D-076 to D-078). **v1.0.36 (D-074):** the 2026-12-23 reset did not make `master` a Preview either; causes and fix options are in the block "Why `master` stays Production, and the fix options" below. **Observed off `release` twice:** at `master` on 2026-12-15 (D-034, setting at `master` since setup) and again on 2026-12-22 (D-073, a Production build of `master` on the C69 sync; a Git push build from Sync fork, not a Redeploy, D-078 (1)). The value is therefore **checked before and after every fork sync** (block "Production Branch: observations and the pre-sync check" below), never assumed from an earlier confirmation. Every build of the fork's `master` is a Preview; no production deploy in v1.0. **Production is outside the perimeter (v1.0.10, D-031 (4), HS-4):** the production `.vercel.app` domain and any custom domain are public under Standard Protection, so nothing is deployed to Production (`release` stays locked at `23556ab` and is never pushed, D-079 (3)) and no custom domain is added until G8 GO and the delivery lead's approval. A `release` deployment never runs with a non-production `APP_ENV` such as `preview` (it would serve an open `/dev/*` publicly); C40 and the `production` `APP_ENV` hard stop apply |
| Neon `nutrelia-preview`, Singapore (aws ap-southeast-1), native Vercel integration, Preview + Development only, branch per preview | Same, but **Preview only** (v1.0.42, D-083 SEC-07). **Record correction (D-083, C117):** scoped **Production and Preview from setup** (the integration's default) **until 2026-12-27**, not Preview and Development as recorded (the day Part 1 was reported; QA recorded the step 8 Pass that day, C114) | Scope narrowed to Preview only: Development is removed, not just "not needed". The Vercel-managed connection ticks Production and Preview by default; the fix is on the connection, not on the variables (block "D-081 A2, A4 and A7" below; D-083 Part 1). The integration makes one branch per Git branch (`preview/master`), reused across sprints, so the test data carries over. Agents and local dev do not use the Development variables (local dev uses Docker Postgres) |
| `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (direct, migrations) | Same names, injected by the integration | None. Runtime uses `DATABASE_URL`; `prisma migrate deploy` uses `DATABASE_URL_UNPOOLED` |
| Vercel Authentication on | Same; confirmed by Santhosh 2026-12-13 with scope **Standard Protection** and no bypass, Shareable Link or Exception (D-031; a snapshot, re-confirmed in every review package, C47) | **Scope (v1.0.10, D-031):** Standard Protection covers preview URLs and generated deployment URLs only, **not** production domains: the `.vercel.app` domain assigned to Production and any custom domain stay public (HS-4; see the `release` row). Switching to "All Deployments" would not lift HS-4. Only Santhosh's Vercel login opens previews. The automation bypass secret is **dropped** for CI: CI never calls the preview (§9.2). The uptime monitor (action 8b, from Jan) is its only user, on `/api/live` only, and it is created only after C46 is synced (OQ-ARCH-12, closed in v1.0.9). **Never create a Shareable Link or a Deployment Protection Exception** (D-026) |
| Fork `sanprojects76/Nutrelia-App` connected to Vercel, synced by hand | Same | Addition: the sprint increment must be on `sankumar76` `master` before the sync (§9.2 sprint flow) |
| (not in the guide) Function region | `sin1`, set in the repo's `vercel.json` | Addition, no action needed. Vercel's default region (US East) would add ~200 ms per database query against Singapore and break NFR-01/11. **v1.0.41 (D-081 A2):** `regions` in `vercel.json` overrides Settings → Functions, which is only the fallback for a deployment without it (found at `iad1`, set to `sin1` by Santhosh on 2026-12-23; keep `sin1`). Check the region on the deployment: Deployments → the Preview → Resources → Functions |

**Santhosh setup actions**

| # | Action | Needed by |
|---|--------|-----------|
| 1 | Fork `sankumar76/Nutrelia-App` to `sanprojects76/Nutrelia-App`. Create the Vercel project `nutrelia` from the fork (Next.js preset, root `./`, Build Command default), and set Production Branch to `release` (Settings > Environments > Production > Branch Tracking). **v1.0.40 (D-079):** Vercel refuses this until `release` exists, so `release` is created on the fork at `23556ab` and locked first (owner Steps 2 and 3), then Branch Tracking is saved (Step 5). `release` is never pushed to, synced, merged into, renamed, deleted or Promoted, and it is not built READY in Production until G8 GO and the delivery lead's approval. D-034's 2026-12-15 "set `release`" never took effect (record correction). **v1.0.35 (D-034, D-073):** this setting was found off `release` on 2026-12-15 and 2026-12-22, so it is not a one-time step: it is re-checked before and after every fork sync (action 6 step 0, and the block below). Until the S1 setup story is merged, the first build is expected to fail. Keep the project setting **"Enable access to System Environment Variables"** on (v1.0.13: Vercel's new name for the setting formerly called "Automatically expose System Environment Variables"). The `vercel-build` guard reads `VERCEL`, `VERCEL_ENV` and `VERCEL_TARGET_ENV` from it (§9.2 rule 1, NUT-12 SEC-01/SEC-12); review packages use the new name | Tue 8 Dec |
| 2 | Vercel → Storage → add **Neon** (native integration): database `nutrelia-preview`, region AWS Singapore `ap-southeast-1`, environment **Preview only** (v1.0.42, D-083 SEC-07; Production and Development unticked), preview branching on for Preview only. This injects `DATABASE_URL` and `DATABASE_URL_UNPOOLED`. **Record correction (D-083, C117):** this step kept the dialog's default, so the connection was Production and Preview from setup until 2026-12-27 (the day Part 1 was reported; QA recorded the step 8 Pass that day, C114). **v1.0.41 (D-081 A7):** the Connect dialog has Production and Preview ticked by default, so untick Production there; to change it later use Storage → `nutrelia-preview` → Projects → ⋮ → Update Project Connection (block "D-081 A2, A4 and A7" below) | Tue 8 Dec |
| 3 | Vercel → Settings → Environment Variables, **Preview** environment. Enter names exactly as written; values are never written in docs: `BETTER_AUTH_SECRET`, `RATE_LIMIT_HMAC_SECRET`, `PREVIEW_DEMO_PASSWORD` (keep in your password manager; it opens the seeded demo accounts), `APP_ENV` = `preview`, `EMAIL_TRANSPORT` = `outbox`. For each secret, generate a value with `openssl rand -base64 32` (Git Bash). For `BETTER_AUTH_SECRET`, `npx @better-auth/cli secret` also works. Use a different value for each. **3b (v1.0.9, C46):** add `DEV_PAGES_KEY` the same way (keep it in your password manager; your browser asks for it on `/dev/*` pages, any user name). Set it **before** the sync that brings the hardening story; without it that build fails and the previous preview keeps running | Thu 10 Dec; 3b before the first sync after the EPIC-02 hardening story merges |
| 4 | Email provider **Resend** (free tier, about 3,000 emails/month, 100/day). Create an account and an API key with "sending access", then add to Preview: `RESEND_API_KEY` = the key, `EMAIL_FROM` = `Nutrelia <onboarding@resend.dev>` (until you verify your own domain), and change `EMAIL_TRANSPORT` to `resend`. On the preview every email to a test address is also copied to the `/dev/outbox` test mailbox. Register test accounts with Resend test addresses such as `delivered+tester1@resend.dev`, or addresses ending in `example.test`, never a real inbox: the preview refuses any other address (C45). Never set `RESEND_DEBUG` or `RESEND_BASE_URL` (C42, SEC-05) | Tue 15 Dec (S2 has AUTH-03/04; review 17 Dec). Until then: `/dev/outbox` only |
| 5 | Leave Deployment Protection → Vercel Authentication on. Sign in to Vercel once on your phone | Thu 10 Dec |
| 6 | **Opening each review package:** 0. **Pre-sync check (v1.0.40, D-079):** Branch Tracking says `release`; Ignored Build Step says "Only build pre-production"; `release` is listed at `23556ab` and locked. If any of these differs, do not sync: stop and report. Do not delete a Canceled or Error deployment, and do not empty the Deployments list. 1. Sync the fork (sanprojects76/Nutrelia-App → Sync fork → Update branch). 2. Wait for the Vercel build (Deployments shows "Ready", about 3–5 min; migrations and the synthetic seed run inside the build). **Then check that the new deployment is listed as Preview, and that Deployments filtered to Production show no READY deployment.** If a Production build appears, do not redeploy it; copy its `vercel-build` log line (block below) and report it on the review issue. Remove a Production deployment only if it is READY, after noting its time and commit; never delete a CANCELED or ERROR one (D-076 (5), which amends C59 (d)). 3. Open the preview link on laptop and phone and follow the package's steps. Then glance at the Neon usage figure (compute hours, storage) against §9.4 | Each review: 12, 17, 22, 27 Dec; 1, 6, 11, 15 Jan; S9 / release on Tue 19 Jan |
| 7 | INDB workbook, IFCT 2017 table and licence evidence (ADR-006). Put the files in `data/reference/incoming/` on this computer (gitignored) | Tue 22 Dec |
| 8a (H6a) | **Backup switch-on, about 20 min, no code change** (§9.7): 1. Install `age` (`winget install FiloSottile.age`), run `age-keygen -o nutrelia-backup.key`, and keep the key file in your password manager plus one offline copy, never in the repo or chat. 2. In the Neon SQL Editor on branch `preview/master`, run the role script from `ops/backup/README.md`, using your own strong password. 3. GitHub `sankumar76/Nutrelia-App` → Settings → Secrets and variables → Actions: add the secret `BACKUP_DATABASE_URL` (the role's **direct**, non-pooled connection string with `sslmode=require`); add the variables `BACKUP_AGE_RECIPIENT` (the `age1…` public key printed by `age-keygen`) and `BACKUP_ENABLED` = `true`. 4. Actions → backup → Run workflow once, and check it is green | **Wed 6 Jan (S6 review) at the latest. Recommended with the S5 review on Fri 1 Jan.** Steps 1 to 3 can be done any time, even before the S6 story merges |
| 8b (H6b) | Sentry project (`SENTRY_DSN` in Preview, added by hand; v1.0.17: no Vercel Sentry marketplace integration and no other `SENTRY_*` variable, which the env schema refuses, §8 "Sentry contract" S6), one alert test via `/dev/fail` on the preview, and an uptime monitor on **`/api/live`** (v1.0.4; never on `/api/health`, which wakes the database, §9.4). The preview is behind Vercel Authentication, so the monitor needs Vercel's Protection Bypass for Automation (sent as the `x-vercel-protection-bypass` header, or query parameter if the monitor cannot send headers); see OQ-ARCH-12 (closed in v1.0.9). **Create the bypass only after the `DEV_PAGES_KEY` gate (C46) is on `master` and synced (HS-3).** The `/dev/fail` alert test asks for `DEV_PAGES_KEY`. Setting the monitor up earlier gives more availability data for NFR-08. **C102 cold-start figure (v1.0.44, D-084 (7)):** the H6b cold-start steps in the §9.5 block "D-081 A2, A4 and A7" (point 2, re-measure method), before and after `SENTRY_DSN`: one cold wait, three warm waits (O-D083-1) and the `health` row's Time column, never Finish | Wed 13 Jan |
| 9 (H6c) | **Restore drill, one command, about 15 min, in Git Bash with Docker running:** `bash ops/backup/restore-drill.sh --key <path to nutrelia-backup.key>`. Pass the report file it prints (timings and row counts, no personal data) to QA | Tue 12 or Wed 13 Jan (S8), with a retry possible until Fri 15 Jan |

Migrations: yes, they run in the Vercel build (`prisma migrate deploy` over `DATABASE_URL_UNPOOLED`, then the
idempotent synthetic seed). Never run migrations or SQL by hand. The only exception is the one-off backup role script in H6a (§9.7). No `CRON_SECRET` is needed on the preview, because
Vercel cron runs only on production deployments; it is set at launch. Rules for the preview: made-up names and test
addresses only, no real health details (D-005, NFR-20); from the hardening story the code refuses real-looking email
addresses (C45). **Review-package checklist line (C47, every package):** "Vercel Authentication on; no Shareable Links or
Protection Exceptions; automation bypass only for the monitor, and only after C46". If the preview is not ready by 12 Dec, the review package
falls back to running the named `master` commit locally (RISK-008).

**Production Branch: observations and the pre-sync check (v1.0.35; D-034, D-073 (5), RISK-025, C112).** The app
cannot see the Production Branch setting (D-031 (3)), and the `vercel-build` guard is the only control between a
Production build and a public Production deployment (HS-4). The setting has been found off `release` twice:

| # | Date | What was observed | Outcome | Record |
|---|------|-------------------|---------|--------|
| 1 | 2026-12-15 | Production Branch was `master` (since setup, not `release` as this section recorded). The fork sync to `fa4ef99` built Production first | The guard refused it before migrate, seed or build; the refusal line was later seen in the build log (D-037 (9)). Santhosh set `release` and redeployed; the Preview of `fa4ef99` was READY. **Record correction (v1.0.40, D-079 (1)):** the `release` setting never took effect (Vercel refuses a branch that does not exist); the Preview of `fa4ef99` stays unexplained | D-034, D-037 (6), D-079 |
| 2 | 2026-12-22 | The C69 fork sync started a Production build of `master` that failed with `npm run vercel-build exited with 1` (relayed by the delivery lead, not yet verified by an agent) | HS-4 provisionally held. **Refusal proven on 2026-12-23** (C112 (a) and (e) closed by master; HS-4 is provisional only on C112 (b)). **v1.0.38:** HS-4 confirmed held (C112 (b) met, 4 Production records, all Error, none READY; D-077 (1)). The build was a Git push from Sync fork, not a Redeploy (C112 (d) closed, D-078 (1)); cause B is the working cause (D-077 (3)) | D-073, C112 (a)–(e), D-077, D-078 |

1. **Standing pre-sync check (every review package from 2026-12-22; Santhosh ticks it, product-owner writes the line in
   the C23 owner checklist).** The wording is D-079 (v1.0.40, replacing D-073 (5)): "Before a sync: Branch Tracking
   says `release`; Ignored Build Step says 'Only build pre-production'; `release` is listed at `23556ab` and locked.
   After a sync: the new deployment is Preview, and Production has no Ready deployment." It is §9.5 action 6 step 0
   and the check after step 2. A past confirmation never stands in for it.
2. **Until C112 (c) is met, no further fork sync or deployment is made** (D-073 (4); v1.0.38: the stop rests on (c)
   only, and the one exception is the single test sync, now D-079 (5): owner Step 8, after master's go). How (c) is tested is in "HS-4 controls in
   force" point 4 below.
3. **Exit 1 alone does not prove a refusal.** `npm run vercel-build exited with 1` says only that the script ran and
   failed. Every exit-1 path in `scripts/vercel-build.ts` (read at `origin/master` `23556ab`) prints its own line, and
   the line decides which path ran:

   | Line in the build log | What it means | Database touched by the build? |
   |-----------------------|---------------|--------------------------------|
   | `vercel-build refuses to run when VERCEL_ENV is production: v1.0 has no production deployment, and migrations must never run there from a build. Nothing was changed.` | **Production refusal** (NUT-12 AC-4). The same text is printed when `VERCEL_TARGET_ENV` is `production` (see point 4) | No |
   | `vercel-build refuses to run: unknown VERCEL_ENV value …`, `…: VERCEL_ENV is missing on a Vercel build …` or `…: unknown VERCEL_TARGET_ENV value …` | Another guard refusal. On a Production build it means the system variables are hidden or changed (§9.5 action 1 setting) | No |
   | `vercel-build stopped before touching the database.` followed by variable names | The guard passed and the environment check failed | No |
   | Any line that starts `vercel-build: ` (first `vercel-build: prisma migrate deploy`, then `"<step>" failed, stopping.`, `cannot find the … command` or `could not start …`) | The guard **and** the environment check passed, and the chain started | **Possibly**: migrate may have run |
   | No line printed by the script at all, only a Node error trace | The script failed outside the guard (for example a module that did not load) | Not by the chain, but the guard is not proven |

   **Recognition rule for C112 (a)** (Santhosh copies the line; qa-engineer records it): open the failed build's full
   build log, not the deployment summary. Look only at the lines the script itself prints, that is lines that
   **start** with `vercel-build` (amended v1.0.37). npm and Vercel also echo the script name: npm's `> …` header lines
   (the script name and `node scripts/vercel-build.ts`), and Vercel's `Running "npm run vercel-build"` and
   `… "npm run vercel-build" exited with 1`. These echo lines do not start with `vercel-build`, and they are not counted. The production refusal is proven when exactly one script line is present, it starts
   `vercel-build refuses to run when` and contains `is production`, and no line starts `vercel-build: `. Any other
   result is D-073 (2) (ii). (The 2026-12-22 log met this rule. Master closed C112 (a) and (e) on 2026-12-23.)
4. **Is the refusal distinct enough? Yes; no code follow-up.** On the production path the script prints one line, to
   standard error, just before exit 1. No other line contains `is production`; the other refusals continue with a colon
   (`refuses to run:`), and the environment-check and step lines have their own starts. The line names no variable
   value (NUT-12 SEC-12), so it is safe to paste into Jira. Two limits, neither of which stops recognition: (a) the
   Vercel summary shows only the exit line, so the full log must be opened (point 3); (b) a `VERCEL_TARGET_ENV=production`
   refusal also says "VERCEL_ENV is production". §9.2 rule 1 (v1.0.5) asks for the triggering variable's name; that
   wording is not built and stays in open tech-debt [#30](https://github.com/sankumar76/Nutrelia-App/issues/30).
   `decideBuild` checks `VERCEL_TARGET_ENV` first and both paths print the same text, so the line identifies a
   production refusal whichever variable triggered it. The constraint on the #30 change is in §16.
5. **What the check does not cover** (RISK-025): the guard stops only the script. A Build Command override (H-02), a
   later change that weakens `decideBuild`, or a push to `release` of a commit without the guard (before `a0e600f`; `release` exists at `23556ab`, locked, D-079) would bypass it, and a build could then run
   migrations against whatever database a Production-scoped `DATABASE_URL_UNPOOLED` points at. Neon stays
   connected to **Preview only** (action 2; v1.0.42, D-083 SEC-07). **Record correction (D-083, C117):** this layer
   was absent from setup until 2026-12-27, because the connection kept the integration's Production and Preview
   default (the day Part 1 was reported; QA recorded the step 8 Pass that day, C114). Since 2026-12-23 that check is **C23 H-08**: it also asks
   that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are **not** set for Production. It moved there from C112 (e),
   which master closed (v1.0.37). Reviewers flag any diff to
   `scripts/vercel-build.ts` `decideBuild` or the `vercel-build` npm script.

**Why `master` stays Production, and the fix options (v1.0.36; D-074 (3), C112 (c), RISK-025).** Facts (Santhosh,
2026-12-23, relayed by the coordinator): Branch Tracking showed `master`; he set `release` and hard-reloaded, and Create
Deployment still offers `master` only as Production. He did not deploy. The fork has no `release` branch. Sources are
Vercel's docs as of 2026-12-23 (list in §16); no agent saw the project.

1. **Causes, most likely first.** **v1.0.38:** A is ruled out and B is the working cause, not yet confirmed (D-077 (3),
   D-078 (1)). The table is kept as the v1.0.36 analysis.

   | # | Cause | Evidence | How Santhosh checks it (read-only) |
   |---|-------|----------|------------------------------------|
   | A | **Ruled out (D-077 (3): 4 Production records exist and were not deleted).** **The project has no deployments left, so the next one is a "first deployment".** Vercel documents that a project's first deployment is always Production, whatever the branch or `--target=preview`. Failed or cancelled deployments count; **deleted ones do not**, so deleting every deployment resets the rule. Several 2026 Vercel Community reports show exactly this after deletions. | It explains 2026-12-15: the first build went to Production and was refused, then a Preview of `master` built READY. It also fits today if the 15 Dec deployments and the failed 22 Dec Production build were removed (C59 (d) asked for any Production deployment to be removed under HS-4). | Deployments, all environments and all statuses: is the list empty? Did he delete any deployment, and which ones? |
   | B | **Working cause (D-077 (3); the 2026-12-22 push build fits it, D-078 (1)).** **The Branch Tracking value does not persist.** | It was `master` on 2026-12-22 after the 2026-12-15 reset (D-074 (2)). The docs only say "change the name … and click Save". They do not say whether a branch that does not exist is kept. **Master's fallback hypothesis is not documented, and 2026-12-15 contradicts it**: with `release` set and no `release` branch, `master` built as a Preview. A Git disconnect and reconnect may reset it (one unanswered community report; not documented). | After a reload, does Branch Tracking read `release`? Did Save show an error? Was Settings > Git ever disconnected and reconnected, or the project re-imported? |
   | C | The dialog shows a stale environment | Unlikely after a hard reload. The docs do not describe a Production or Preview choice in Create Deployment, only a branch or a SHA | Covered by A and B |
   | D | The project is connected to the upstream `sankumar76` repository, not the fork | Unlikely: the fork sync (a push to the fork) started the 22 Dec build, and every upstream merge would otherwise build | Settings > Git > Connected Git Repository reads `sanprojects76/Nutrelia-App` |
   | E | The connected repository's default branch is `master` | The docs use the default branch only when the project is created (`main`, then `master`, then the default branch). Not a cause after creation | None needed |

2. **Fix options and their HS-4 effect.** Every Vercel change and every branch is Santhosh's decision. Any deployment
   needs master to lift the D-074 (2) hard stop first.

   | Option | HS-4 effect | Steps for Santhosh | Verdict |
   |--------|-------------|--------------------|---------|
   | **(d) Ignored Build Step = "Only build pre-production"** | **Stronger.** Vercel runs the check when the deployment enters `BUILDING` and cancels any build whose `VERCEL_ENV` is `production` before `vercel-build` runs (status `CANCELED`). The guard becomes the second layer. The docs describe it for Git deployments; whether it covers Create Deployment and Redeploy is confirmed by the first status | Settings > Build and Deployment > Ignored Build Step > "Only build pre-production" > Save. Needs "Enable access to System Environment Variables" on (action 1). No deployment | **Do first.** It fixes nothing alone, but it makes the other steps safe. **v1.0.38: standing HS-4 control until G8 (D-076 (5))** |
   | **(f1) One cancelled Production deployment as the "first deployment" (cause A only)** | Creates a Production deployment record that is `CANCELED`: never READY, nothing served, no `vercel-build`, so no migrate. Needs a master ruling: it is a deliberate Production attempt, even though D-073 ruled that a refused build holds HS-4 | After (d), and only if the Deployments list is empty and master rules: Deployments > Create Deployment > `master` > create. Check it shows `CANCELED`. **Never delete it.** Then reload and open Create Deployment for `master`: it should offer Preview. Create the Preview and check C112 (b) and (c) | **Lapsed unused (D-077 (3)):** cause A is ruled out |
   | **(e) Vercel support** | None | vercel.com/help with the facts in the table (project name, Branch Tracking value, empty or non-empty deployment list, the dialog text). What Hobby support covers was not checked | **Next step, in parallel with the test sync (D-077 (3), D-078 (5))** |
   | (a) `release` branch on the fork at an old safe commit | **Weaker.** Creating the branch is a push, so Vercel builds Production at once. Only the guard (or (d)) stops it, and every later push to `release` builds Production again. The commit must already have the guard (after NUT-12) | Only with a master ruling, and only after (d) is on. GitHub fork > Branches > New branch `release` from that commit. Never push to it again | Not now. Fallback only on the D-076 (4) conditions and master's written confirmation |
   | (b) Change the fork's default branch | None documented. The default branch only matters when a project is created | — | Not recommended |
   | (c) `git.deploymentEnabled` in `vercel.json` | `{"release": false}` stops push builds of `release`, so it only helps with (a). `{"master": false}` would also stop every Preview of `master` | A repo change through the normal story flow | Not now. Only as a companion to (a) |
   | (f2) A fork-only preview branch, such as `preview-s2` | Neutral (Preview, behind Vercel Authentication). But if cause A holds, its first build is Production too. It also gets a new Neon branch, so the test data does not carry over | Santhosh declined it (D-074) | Not now |

3. **Recommended order.** Superseded in v1.0.38 by master's rulings. The current steps are in "HS-4 controls in force"
   below and in the gate-log record "Final owner steps" (D-078). Vercel's default retention is 30 days for every
   deployment state on Hobby, so a sync at least every 30 days keeps one deployment.
4. **Log reading with (d) on.** A Production build that (d) stops shows `CANCELED` with no `vercel-build` line. That
   is the expected result, not a failure. The point 3 table applies only to builds that were not cancelled.

**HS-4 controls in force (v1.0.38; D-076, D-077, D-078; RISK-025).** The rulings themselves are in the decision log.
This block only says how §9.5 applies them.

1. **Ignored Build Step "Only build pre-production" is a standing HS-4 control until G8** (D-076 (1), (5)). It is
   switched off only as part of the G8 release, after G8 GO and the delivery lead's approval. Action 6 step 0 checks it
   before every sync. The safety comes from (d) plus the `vercel-build` guard.
2. **Which Production records hold HS-4** (D-076 (2)): a CANCELED one, or an ERROR one whose log meets the point 3
   recognition rule above. Both hold only while they are never Redeployed or Promoted and Production shows no READY
   deployment. **Never delete a Canceled or Error deployment.** Remove only a READY Production deployment, after
   noting its time and commit (D-076 (5), amending C59 (d)). The 4 Error records of D-077 (1) stay; whether any of them
   reached a database is settled by C23 H-08.
3. **Cause A is ruled out; cause B is the working cause** (D-077 (3)); (f1) lapsed unused. Next steps are (e) Vercel
   support and the optional single test sync (D-078 (4), (5)). Option (a) stays on the D-076 (4) conditions.
4. **C112 (c) is tested by a Git push, not by the Create Deployment dialog** (D-078 (3)). The 2026-12-22 build was a
   push from Sync fork, the documented path for both Branch Tracking and the Ignored Build Step. Whether the dialog
   follows Branch Tracking is unproven (this answers the D-077 issue for the solution-architect), so a dialog that
   still offers only Production is not evidence for or against B. (c) is met when a fork sync builds `master` as a
   **Preview**. The test sync and its outcomes are D-077 (4) as amended by D-078 (4).
5. **A Preview Error reading `vercel-build stopped before touching the database.`** (point 3 table, third row) is a
   Preview environment-variable gap, not an HS matter (D-078 (4)). Santhosh reports the variable names only, never
   values, and C112 (c) counts as met because the build was a Preview.

**C112 (c) root cause and options (v1.0.39; NUT-148).** **v1.0.40: option 1 is approved (D-079).** Cause B is
confirmed, the D-076 (4) support wait is waived, and the fork is PUBLIC (verified by master, D-079 (7)), so the lock is
available. The steps Santhosh follows are the gate-log D-079 record "Final owner steps for option 1"; the list below
is the v1.0.39 draft. **Step 8, the single test sync, is held for master's go** after Step 7 is reported.

**Root cause.** Santhosh, relayed by the coordinator on 2026-12-23: when he saves Branch Tracking = `release`, Vercel
shows `Branch "release" not found in the connected Git repository.`, and after a reload the field still reads `master`.
Vercel **refuses** a Production branch that does not exist in the connected repository. The fork has one branch only,
`master` at `23556ab` (GitHub branch list, read-only, 2026-12-23). So the setting was never changed: cause B is
confirmed, in the form "refused on Save" rather than "not kept". `master` stayed the Production branch. That is why
every Sync fork was a Production push build (D-073, D-078 (1)) and why Create Deployment offers `master` as Production
(D-074). The 2026-12-15 record (D-034: `release` saved, then a Preview of `fa4ef99`) does not fit this rule. Whether
the check is newer than 15 Dec, or that Preview came another way, cannot be determined, and it changes no option.

**Vercel behaviour** (official docs read 2026-12-23; sources in §16 v1.0.39):

| # | Question | Finding | Status |
|---|----------|---------|--------|
| 1 | Must the Production branch exist? | **Yes, in practice:** the Save error above. The docs say only "change the name of the branch and click Save" | Product behaviour seen by Santhosh; the docs are silent (**UNVERIFIED in the docs**) |
| 2 | A branch is created on the connected repo while Branch Tracking is `master`: does it build, and as what? | GitHub sends a push for a new branch, and Vercel "will deploy every push by default". Every branch other than the Production branch is pre-production, so a build would be a **Preview**. It cannot be Production: Branch Tracking is still `master`, and the first-deployment rule does not apply because the project has deployments (D-077 (3)). Vercel also "returns the last matching deployment" when it has already deployed the same SHA, and one 2026 community report says a second branch at an already-deployed SHA created no deployment. `23556ab` was deployed on 2026-12-22, so **no new deployment is likely**. A Preview of `release` is the other possible result | Preview, not Production: documented. Same-SHA reuse across branches: **UNVERIFIED** (no staff reply) |
| 3 | Does changing Branch Tracking rebuild anything? | Not documented. The docs say a Production deployment is created "whenever a new commit is then pushed" to the configured branch, so only on the next push | No rebuild on Save: **UNVERIFIED** |
| 4 | Does "Only build pre-production" apply to Git builds? | **Yes.** It decides "whether a Git deployment should build", builds only when `VERCEL_ENV` is `preview`, and otherwise sets `CANCELED`. Redeploy applies it unless "Use project's Ignore Build Step" is unticked | Documented. Create Deployment: **UNVERIFIED** |
| 5 | How is the default branch used? | Only when a project is created (`main`, then `master`, then the repository's default branch). After that, Branch Tracking decides | Documented. Effect of a later default-branch change: not documented, none expected |

**Which commit `release` may start from.** The guard (the `decideBuild` production refusal) arrived in `a0e600f`
(NUT-12, 2026-12-05), and `scripts/vercel-build.ts` has not changed since: `git log --follow` shows that one commit.
It was read first-hand at `23556ab` and `1d4b355`. `45bc8c8` (NUT-11) and `4706640` have a `package.json` whose
`build` is `prisma generate && next build`, with no `vercel-build` script. A Production build of either would run with
no guard and could reach READY on the public production domain. Older commits have no app at all. **`release` must
never start before `a0e600f`.** The safe and simplest start is the fork's current `master` tip, `23556ab`, made with
"New branch" from `master`, so no SHA has to be typed.

**Options.**

| Option | HS-4 effect | Risks | Verdict |
|--------|-------------|-------|---------|
| **1. `release` from the fork's `master` (`23556ab`), locked on GitHub, never pushed until G8** | Held at every step (next table). **Net effect: fewer Production attempts than today.** Today every Sync fork is a Production attempt, stopped only by (d) and the guard. Afterwards only a push to a locked branch would be one | Creating the branch may build a Preview of `release` (behind Vercel Authentication; the Neon integration may make a `preview/release` branch). A repository admin bypasses the lock unless "Do not allow bypassing" is ticked. Protected branches need a public fork on GitHub Free (a private fork would need a paid plan; the fork's visibility was not checked, **UNVERIFIED**; v1.0.40: PUBLIC, D-079 (7)). What deleting `release` would do to Branch Tracking is **UNVERIFIED**; the lock forbids deletion | **Approved (D-079)** |
| 2. Another existing branch that stays frozen | Same as 1 | **No such branch exists:** the fork has only `master`. Any other name still means creating a branch, so this is option 1 under a name that D-031 (4), D-076 (4), A-ARCH-07 and the packages do not use | Not recommended |
| 3. Vercel support only; (c) stays open | Held (status quo). Every sync stays a Production attempt, so the stop stays and there is no preview | Support cannot change a validation rule. C69 AC-8 and C23 H-02..H-08 stay unrun, and RISK-008 stays at 12 | Not recommended as the path. Optional in parallel |
| 4a. GitHub lock on `release` | Adds a third layer in front of (d) and the guard | None | **Part of option 1** |
| 4b. Change the fork's default branch | None (row 5) | GitHub's docs do not say which fork branch Sync fork updates, so this risks syncing the wrong branch | Not recommended |
| 4c. `git.deploymentEnabled` `{"release": false}` in `vercel.json` | Stops push builds of `release` | Needs a story and a new commit, so `release` could not start at `23556ab`. It must be removed for G8. It adds nothing while (d), the guard and the lock stand | Not now |

**Option 1: HS-4 at each step.**

| Step | What Vercel may do | HS-4 |
|------|--------------------|------|
| Create `release` | Nothing, or a Preview of `release` | Neutral: a Preview sits behind Vercel Authentication, and the owner checklist is ticked first |
| A Production build appears anyway (not expected) | (d) cancels it (CANCELED); otherwise the guard refuses it (Error with the point 3 line) | Held (D-076 (2)). READY → D-073 (2) (iii) |
| Lock `release` | Nothing | Stronger |
| Save Branch Tracking = `release` | Nothing documented (row 3) | Held. Any Production build of `release` is cancelled by (d), and the guard refuses it |
| Single test Sync fork (D-079 (5); owner Step 8, after master's go) | Preview of `master` | Neutral. C112 (c) is met |
| Until G8 | No push to `release` | Held by three layers: the lock, (d) and the guard |
| G8 | Moving `release` is the Production deployment | Lifted only by G8 GO and the delivery lead's approval |

**Owner steps for option 1** (v1.0.39 draft, superseded by the D-079 gate-log steps; agents do not touch Vercel or the fork):
1. Vercel: reload Settings > Build and Deployment > Ignored Build Step and check it reads "Only build pre-production".
   Check that "Enable access to System Environment Variables" is on. Filter Deployments to Production and check that
   none is Ready. Tick the owner checklist (Vercel Authentication on; no Shareable Links, Protection Exceptions or
   bypass; the HS-6 line), because step 2 may build a Preview.
2. GitHub, fork `sanprojects76/Nutrelia-App` > Branches > **New branch**. Name `release`, source `master`. Check
   that `release` is listed at commit `23556ab`. Do not choose any other commit.
3. Fork > Settings > Branches > **Add branch protection rule**, pattern `release`. Tick **Lock branch** and **Do not
   allow bypassing the above settings**. Leave "Allow force pushes" and "Allow deletions" off. Save. If GitHub says
   protection is not available for this repository, stop and tell us.
4. Vercel > Deployments: wait 5 minutes. Expected: nothing new, or a **Preview** for `release`. Leave a Preview alone
   and never Promote it. If a **Production** entry appears: Canceled → leave it, stop and tell us. Error → copy the
   line that starts `vercel-build refuses`, stop and tell us. Ready → note its time and commit, remove it, and tell us
   at once.
5. Settings > Environments > Production > Branch Tracking: enter `release` and click Save. No error should appear.
   Reload: it should read `release`. If there is an error, or it reads `master`, stop and tell us.
6. Deployments again: no new Production entry should appear. If one does, follow the step 4 rules.
7. Report steps 4 to 6. When we tell you that the upstream commit is ready, do the single test sync of D-078 (4):
   open the fork's main page with `master` selected, click Sync fork > Update branch, **once**. Expected: Preview,
   Ready. Then send us the commit (C112 (c) is met; C69).
8. From then on: never push to, sync, merge into, rename or delete `release`, and never Promote. The pre-sync check
   reads (v1.0.40, D-079): Branch Tracking says `release`; Ignored Build Step says "Only build pre-production";
   `release` is listed at `23556ab` and locked.

**At G8.** Moving `release` is the deliberate Production deployment. It needs G8 GO and the delivery lead's approval;
the HS-4 lift checklist below, including a story that lets the guard allow production (every v1.0 commit refuses it);
(d) switched off as part of the release (D-076 (5)); then unlock, move `release` to the release commit, and lock
again. This belongs in the G8 release runbook, not now. Until then, `master` Previews are the only hosted builds.

**HS-4 lift checklist (v1.0.25, C88; items that must be done before production or any deployment outside Vercel
Authentication exists; checked at the G8 decision and by reviewer-security on the story that adds `production`).**
1. **One exhaustive environment map (NUT-97 SEC-09).** When `production` (or any new value) joins `APP_ENVS` in
   `src/server/config/env-schema.ts`, every environment-dependent decision in `src/server/auth/origins.ts` (localhost
   origins trusted, secure cookies) and `src/server/email/email-policy.ts` (`MAILBOX_ENVS`, `copiesToOutbox`,
   `isMailboxOpen`, the C45 recipient rule in `createEmailSender`) reads a `Readonly<Record<AppEnv, …>>` map that
   lists every environment, as `HOSTED` / `isHostedEnv` already do. Adding a value then fails to compile until each
   file classifies it. A value outside the map fails closed: no localhost origins, secure cookies on, no mailbox, no
   outbox copy, and the synthetic-recipient rule applied. The "`preview`, otherwise relaxed" pattern
   (`appEnv === "preview" ? … : …`) is not allowed in those files after that change. A unit test loops over
   `APP_ENVS` per file and asserts the classification.
2. **HS-6 re-review** (D-040 (3) as amended by D-056 (3)): login, reset request **and sign-up**; it includes SEC-12,
   which is Major and blocks if still open (D-057 (2), §15).
3. C40 and the `production` `APP_ENV` hard stop, as in the `release` row above.
4. **(v1.0.38, D-076 (5))** Ignored Build Step "Only build pre-production" is switched off only as part of the G8
   release, after G8 GO and the delivery lead's approval, never before.
5. **(v1.0.47, DEF-050, ADR-002 amendment 2027-01-01)** The `production` row of the `origins.ts` host map: `baseURL`
   and `trustedOrigins` are the Production alias only (plus any custom domain through a variable the story names),
   never a branch or deployment URL; no usable Production host refuses boot, with no localhost fallback. Its tests
   use the §13 "Hosted-only variables" rule.

**D-081 A2, A4 and A7: assessment and owner steps (v1.0.41; NUT-148).** Evidence: Santhosh's results on the `01f4dcf`
Preview, relayed by the coordinator (project-state Activity Log, 2026-12-23 07:22 to 07:46 and 2026-12-24 03:12). No
agent saw Vercel or Neon (D-002a). Vendor docs were read on 2026-12-24 through Context7; sources are at the end of this
block. These are recommendations; master rules.

1. **A2 (H-03), function region.** Facts: Settings > Functions showed Washington, D.C. (`iad1`). Santhosh changed it to
   Singapore (`sin1`) and saved; no deployment followed. `vercel.json` has been `{"regions": ["sin1"]}` since
   `a0e600f`, so `01f4dcf` carries it.
   - Vercel documents that `regions` in `vercel.json` "overrides the Vercel Function Region in Project Settings", and
     that the dashboard setting "is ignored" when a deployment defines `regions`. **So the `01f4dcf` Preview was built
     for `sin1`, whatever the dashboard said.** The dashboard value is only the fallback for a deployment without
     `regions`. Santhosh's change is harmless; keep it at `sin1` so the fallback matches.
   - The A2 step looked in a place that does not show what a deployment uses. **Recommended ruling: A2 Pass after one
     read-only look at the deployment** (about 2 minutes, no deployment): Deployments > the `01f4dcf` Preview >
     **Resources** (sidebar) > **Functions**, whose list shows each function's regions. Pass: `sin1` only. A second
     source comes free with the A4 re-measure: the `x-vercel-id` response header lists the regions the request hit and
     the region the function ran in. Any `iad1` → A2 Fail, and master re-rules (NFR-01/11).
2. **A4 (H-05), about 20 s for the first `/api/health` after 6 minutes idle, body exactly `{"status":"ok","db":"ok"}`.**
   - **The database part took under 3 s.** `isDatabaseUp` races `SELECT 1` against a 3 s budget
     (`src/server/health.ts`, `PROBE_TIMEOUT_MS`), and a miss answers 503 `{"status":"error","db":"down"}`
     (`src/app/api/health/route.ts`). The body was `ok`, so the Neon resume, the pooled connection and the query took
     under 3 s together. **Neon auto-suspend wake-up is not the cause of the 20 s**; it is at most 3 s of it.
   - **Cross-region latency is not the cause.** Point 1 says the function ran in `sin1`. Even in `iad1`, every round
     trip to Singapore sits inside the same 3 s budget.
   - **About 17 s or more were spent outside the database path:** before the handler ran (a function cold start: Node
     start, the `register()` environment check, loading Next.js, Prisma and Sentry; or the platform starting a new
     instance), or outside the function (a Vercel Authentication round trip through vercel.com after every tab was
     closed, DNS and TLS on the client, or the hand timing). The local boot is about 2.1 s (NUT-116 PRF-01), and no
     documented figure explains 17 s. **Most likely a function cold start plus a sign-in round trip; not proven.** One
     hand-timed page load cannot separate them.
   - **Recommended verdicts.** H-05: **Pass on its pass criterion** (D-081 A4: "Pass: the same text"); the latency is
     recorded as an observation outside the expected "about a second". **No PRD NFR fails:** NFR-01 and NFR-11 are
     targets with a warm database, and cold starts are excluded by definition (§9.4). **The cold-start target (≤ 3 s,
     coding standards §7; NUT-116 PRF-01; C102) is not failed yet but is at risk.** If the split measurement shows a
     server wait above 3 s, C102 fails, and a performance story (start-up cost of the function) is needed; master
     rules then.
   - **Re-measure method = the H6b cold-start steps (no value and no address is sent).** *(v1.0.44, D-084 (7): steps 3
     to 5 now take three warm waits (O-D083-1) and read the first-load total from the `health` row's **Time** column.
     DevTools **Finish** is never used; it is not a load time (§9.5 block "D-083 Part 3 and Part 4", point 1). The
     product-owner relays these steps as written.)* Santhosh, Chrome on the laptop, signed in to Vercel:
     1. Close every tab of the preview, and wait at least 6 minutes in which nobody opens it.
     2. Open a new tab, press F12, open **Network** and tick **Preserve log**. Then open `/api/health` on the preview.
     3. In the Network list, note whether any entries come before `health` (for example to `vercel.com`) and how long
        they took together. On the `health` row, note the number in the **Time** column (the total of the first
        load). Click the `health` row: note the **Status** (200) and, on **Timing**, **Waiting for server
        response** (the cold wait). On **Headers**, under Response Headers, find `x-vercel-id` and note only the
        region codes in it (four letters and a digit, such as `sin1`). Do not copy the rest.
     4. Reload, wait about 15 seconds, and do this three times. After each reload, click the newest `health` row and
        note **Waiting for server response** on **Timing** (three warm waits).
     5. Send: the time before `health`, the cold wait, the three warm waits, the `health` row's **Time** from step 3
        (not the **Finish** figure at the bottom of the panel), the Status and the region codes.
     Reading: cold wait above 3 s with function region `sin1` → server cold start, C102 fails. Most of the time in
     entries to `vercel.com` → the sign-in round trip, outside the app and excluded from the target. Cold wait at or
     under 3 s → the 20 s was on the client side, and C102 stands. A function region other than `sin1` → A2 Fail.
     All three warm waits above 1 s → no NFR fails, but the architect investigates the warm hosted path before G8
     (O-D083-1; it would use half of NFR-01's 2.0 s). RISK-026 moves by master's D-084 (7) rule.
   - **When.** Formally at **H6b, Wed 13 Jan**, as the C102 figure: steps 1 to 5 once before and once after
     `SENTRY_DSN`, as C102 already says, each after its own idle wait. **Recommended once earlier** (done: D-083
     Part 3, 2.43 s), the next time Santhosh opens the Preview for a review package: it needs no sync or deployment
     and takes about 10 minutes, and a real 20 s cold start found before 13 Jan leaves time to fix it. Hobby keeps
     runtime logs for 1 hour only, so the measurement cannot be rebuilt from logs later.
3. **A7 (H-08), `DATABASE_URL` and `DATABASE_URL_UNPOOLED` scoped "Production and Preview".**
   - **Cause.** Action 2 added the database through Vercel Storage, which is Neon's **Vercel-Managed Integration**. Its
     Connect dialog has **Production and Preview ticked by default** (Development unticked). The default was kept, not
     the design's "Preview and Development only". The empty values are expected: the dialog's **Sensitive** option is
     on by default, and sensitive variables cannot be read back from the dashboard or CLI. Leave it on.
   - **The integration manages these variables.** Vercel: when a project is connected, "select the environments that can use the resource. … The
     resource's environment variables in Project Settings apply to the selected environments", and the environments are changed in the
     resource's **Projects** section. Neon: Storage > the database > Projects > ⋮ > **Update Project Connection**.
     Whether the Environment Variables page lets anyone edit or delete them, and whether the connection would put them
     back, is not documented (**UNVERIFIED**). So the fix is made **only on the connection**, and no variable is
     deleted by hand.
   - **Exposure: none found, but a layer was missing.** Every Production build is cancelled by the Ignored Build Step
     or refused by the guard before the environment is parsed (point 3 above; D-076, D-077), and Production has no
     READY deployment. But point 5's fourth layer (no Production database variables) was absent. Per the Neon docs,
     the Production-scoped values point at the branch the integration uses for Production, normally the default branch
     (the parent of `preview/master`), not at `preview/master`.
   - **Did a Production build reach a database?** The `23556ab` log met the refusal rule (D-077); c23 §4.2 asks for the
     script lines of the other three Error records. A value-free check that covers all four at once is owner step 11:
     the default branch has no `_prisma_migrations` table, because migrations only ever ran on `preview/master`.
     Master chooses one or both.
   - **Replacement for the `-pooler` look.** Neon's **Monitoring** page has a **Pooler client connections** graph that
     "only displays data when you're using a pooled connection string (one that includes `-pooler` in the endpoint
     hostname)". Migrate and seed use the direct `DATABASE_URL_UNPOOLED` (`prisma.config.ts`), and the runtime is the
     only user of `DATABASE_URL` (`src/server/db.ts`). So data in that graph just after one `/api/health` request
     shows that the runtime's `DATABASE_URL` is pooled, with no value revealed. The Neon docs also state that the
     integration's `DATABASE_URL` is the pooled connection and `DATABASE_URL_UNPOOLED` the direct one.

**Owner steps for A7 (for master to approve; Santhosh only; agents do not touch Vercel or Neon).**
Before you start: do not sync, Redeploy, Create Deployment or Promote. Never reveal, copy or paste a variable value.
Do not delete any variable.
1. Vercel: open **Storage** and open the database `nutrelia-preview`. If it is not listed there, stop and tell us.
2. Open **Projects** for that database. Find the row for the project `nutrelia` and note which environments it shows.
3. Click **⋮** next to `nutrelia` and choose **Update Project Connection**. Do not choose anything that disconnects or
   removes the project.
4. Under **Environments**: untick **Production**. Keep **Preview** ticked. Leave **Development** as it is.
5. Under **Create database branch for deployment**: keep **Preview** ticked. **Production** stays unticked.
6. Leave **Custom Prefix** empty and **Sensitive** on. Confirm with the dialog's save button.
7. If Vercel or Neon suggests a redeploy, do not do it. Nothing needs a new deployment now: Preview stays connected,
   and the next normal sync builds with the new setting.
8. Check: project `nutrelia` > **Settings** > **Environment Variables**, then reload. Pass: `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED` show **Preview** (and Development only if it was there before), and **not Production**.
   Pass: no other variable that came from Neon (for example a name that starts `PG` or `POSTGRES_`) shows Production.
   Pass: still no name starts `SENTRY_`. Send names and environments only.
9. If Production cannot be unticked, or it is still shown after the reload, stop and tell us. Do not edit or delete
   the variables on the Environment Variables page.
10. **Pooler check (replaces the `-pooler` look).** Open `/api/health` on the preview once (this can be the A4
    re-measure). Within a few minutes, open the Neon console, project `nutrelia-preview`, **Monitoring**, choose the
    branch `preview/master`, and look at **Pooler client connections** for the last hour. Pass: it shows at least one
    connection at about that time. Do not use the SQL Editor during this check.
11. **Default-branch check (only if master asks for it).** Neon console, project `nutrelia-preview`, **Branches**: note
    the branch marked as the default (not `preview/master`). Open its **Tables** view; if that view is not in the menu
    (as in A6), use the SQL Editor with that branch selected and run only the read-only
    `SELECT to_regclass('public._prisma_migrations');`. Pass: no `_prisma_migrations` table (the query returns an empty
    or NULL value). Like A6, this is a read-only exception that master names; nothing else is run.

**Design effects.** None on ADR-001 or any NFR. The H-08 pass wording changes (QA records it in `c23-hosted-checks.md`):
"set for Preview, not for Production" plus the Pooler client connections graph instead of the `-pooler` look. The
H-03 check reads the deployment's Resources > Functions instead of Settings > Functions. The A7 setting joins the
standing pre-sync check after master's ruling ("database variables not set for Production").

**Sources (read 2026-12-24 through Context7).** Vercel: `vercel.json` `regions` (vercel.com/docs/project-configuration/vercel-json#regions);
"Unused Vercel Function region setting" (vercel.com/docs/errors/error-list); Configuring regions
(vercel.com/docs/functions/configuring-functions/region); Resources tab (vercel.com/docs/deployments#resources-tab-and-deployment-summary);
`x-vercel-id` (vercel.com/docs/headers/response-headers); native integration projects
(vercel.com/docs/integrations/install-an-integration/product-integration); marketplace resource scope
(vercel.com/docs/marketplace-storage); runtime log retention (vercel.com/docs/logs/runtime). Neon: Vercel-Managed
Integration, connecting, Sensitive and Update Project Connection (neon.com/docs/guides/vercel-managed-integration);
variables and the pooled `DATABASE_URL` (neon.com/docs/guides/neon-managed-vercel-integration); Pooler client
connections (neon.com/docs/introduction/monitoring-page).

**D-083 Part 3 and Part 4: architecture reading (v1.0.43, 2026-12-27; NUT-1).** Evidence: Santhosh's results, relayed
on 2026-12-27 and recorded by QA in `docs/07-qa/c23-hosted-checks.md` §8 (`2e2e5c9`). No agent saw Vercel or Neon
(D-002a). Vendor facts were read on 2026-12-27 (sources at the end). These are recommendations; master rules.

1. **Part 3, cold start (C102, RISK-026).** Reported: body matched, Status 200, no entries before `health`,
   `x-vercel-id` region `sin1`, **Waiting for server response 2.43 s** on the first load after the idle wait and
   **1.08 s** after one reload.
   - **The target is met on this sample.** The cold-start target is "≤ 3 s" for the first request after the database
     has gone idle (coding standards §7; §9.4), measured from the client (§9.3 (4)). 2.43 s is 0.57 s inside it, with
     the function in `sin1`. Under D-083 (2) this means **C102 stands for H6b and no start-up performance story is
     proposed.** It is one sample, and H6b adds Sentry start-up (`SENTRY_DSN`), so the formal figure at H6b is still
     needed and the margin is not large.
   - **It was a real database wake-up.** The wait was at least 6 minutes, longer than Neon's 5-minute scale-to-zero,
     and the cold wait is 1.35 s above the warm one, about a Neon resume (§9.4: typically under 1 s) plus a function
     start. Whether Vercel also started a new function instance cannot be seen from the client (**UNVERIFIED**; not
     needed for the target, which is the client's wait). The Preview that Part 1 step 7 built at `01f4dcf` may have
     served the request; that would make it a harsher case (a new deployment), not a milder one.
   - **No sign-in round trip this time.** With no entries before `health`, the A4 figure of about 20 s was not
     reproduced and its cause is still not proven. It stays an observation; RISK-026's trigger "any later first load
     after idle above about 5 s" stays.
   - **The 1.08 s warm wait meets no target and fails none.** No NFR covers `/api/health`, and NFR-01/NFR-11 are
     measured on the local build in CI (ADR-001). It is higher than a warm `SELECT 1` in the same region needs (an
     estimate of a few hundred ms including the India to Singapore round trip; not measured). One sample cannot tell
     a slow path from noise (a new connection, the Vercel Authentication check, a different instance). **Observation
     O-D083-1 for H6b:** take three warm waits as well as the cold one; if they stay above 1 s, the architect
     investigates before G8, because on the hosted path that would use half of NFR-01's 2.0 s.
   - **Finish (2.9 min) is not a load time; discard it.** In Chrome DevTools, Finish is the latest end time of any
     request in the log minus the start of the page's main document request. With Preserve log on, later requests
     (the reload, a favicon, anything the tab fetched while the panel stayed open) push it out. It says nothing about
     the first load. The first-load total is the `health` row's **Time** column. The fault is in the v1.0.41 step 5
     wording, which named Finish; the H6b text uses the `health` row's Time column (or curl `time_total`, §9.3 (4)).
   - **Recommended:** C102 early reading met; no recheck for Part 3; formal figure at H6b as planned. RISK-026: lower
     the likelihood from 3 to 2 (score 6), still open until H6b. Its written rule for lowering also asked for the 20 s
     to be found in `vercel.com` entries; that half was not seen, so this is master's call.
2. **Part 4, pooled connection (H-08 pooler half, C116, NFR-12).** Reported: the Pooler client connections chart for
   `preview/master` was empty, viewed about 35 minutes after Part 3.
   - **An empty chart proves neither use nor non-use of the pooler.** Neon: graphs show "There is no data to display
     at the moment" when the compute was idle or there has not been much activity, and drop to 0 while the compute is
     inactive. Part 3 made one or two short requests. Each opened at most one pooled connection, which the app closes
     after 30 s idle (`src/server/db.ts` `IDLE_TIMEOUT_MS`), and the compute then suspended after 5 minutes. How often
     the chart samples is not documented in what was read (**UNVERIFIED**), so a connection that lived about 30 s can
     fall between samples.
   - **The time range is unlikely to be the cause.** Neon Free shows the last day, and a "last hour" view 35 minutes
     later still covers Part 3. The charts are in UTC (India time minus 5 h 30 min), which matters only when looking for
     a point in time. Another compute or branch selected in the page's menus is possible but was not reported.
   - **What does show pooled use today (documents and code, not hosted evidence).** Neon documents that the
     integration's `DATABASE_URL` is the pooled (PgBouncer) string and `DATABASE_URL_UNPOOLED` the direct one. The
     runtime reads only `DATABASE_URL` (`src/server/db.ts`); migrate and seed read only `DATABASE_URL_UNPOOLED`
     (`prisma.config.ts`). So a non-pooled runtime would need the integration to break its documented mapping. Likely
     pooled; not shown on the hosted preview.
   - **Why not the `-pooler` look.** The variables are **Sensitive** (Part 1 step 6 kept it on), and Neon documents
     that sensitive variables "can't be read back from the Vercel dashboard or CLI". Santhosh cannot see the host
     without turning Sensitive off, which would expose the value; that is not asked. The Neon console's Connect dialog
     shows Neon's own strings, not the value Vercel holds, so it proves nothing about the deployment.
   - **Recheck: recommended, value-free, about 10 minutes** (steps 1 to 8 below, for master to approve). It keeps a
     pooled connection open for 3 minutes so a sample cannot miss it, and reads Postgres connections count next to it.
     Not a sync prerequisite (D-083 (3)); best done with the first sync after the lift, whose after-sync
     `/api/health` check needs the preview open anyway; hard limit G8.
   - **Reading of the recheck.** Pooler client connections above 0 in the window: **Pass**, H-08 pooler half met (QA
     records; C116 closes). Pooler chart empty but Postgres connections count above 0 in the window: the runtime may
     be connecting directly; stop, and the architect and master re-rule (NFR-12: direct connections have a much lower
     limit than the pooler's 10,000 clients). Both empty after the second look: the charts cannot show this traffic, and
     master chooses between accepting the document-and-code evidence above with a named residual at G8, or a small
     story that reports the pooled host as a yes/no without the value (for example one line in the start-up log).
   - **Recheck steps (Santhosh only; no value, address or password is ever revealed or sent):**
     1. Neon console, project `nutrelia-preview`. In the branch menu at the top of the sidebar choose `preview/master`,
        then open **Monitoring**. In the **Compute** menu on the page keep the compute that is shown. Choose the last
        hour as the period. Keep this tab open.
     2. Note the laptop clock time. The charts use UTC, which is India time minus 5 h 30 min (15:00 in India is 09:30
        on the chart).
     3. In a second tab (Chrome, signed in to Vercel), open the preview with `/api/health` at the end. Check that it
        shows `{"status":"ok","db":"ok"}`.
     4. Press reload about every 15 seconds for 3 minutes (about 12 reloads). Every reload should show the same text.
     5. Go back to the Neon tab, wait 2 minutes, then click the page's **Refresh** button.
     6. Look at **Pooler client connections** at the time noted in step 2 (as UTC) and the 3 minutes after it. Note one
        of: a line above 0; the message "There is no data to display at the moment"; or an empty chart. Then look at
        **Postgres connections count** for the same minutes and note whether it is above 0.
     7. If both are empty, wait 10 more minutes, click **Refresh** once more and look again.
     8. Do not open the SQL Editor or the Connect dialog, and do not change Sensitive. Send: what step 6 showed for each
        of the two charts, whether step 7 was needed and what it showed, and whether every reload showed the same text.

**Sources (read 2026-12-27).** Neon, through Context7: Monitoring dashboard (data range by plan, branch and Compute
menus, Refresh, "no data" message, 0 while inactive, UTC), Pooler client and server connections, Postgres
connections count (neon.com/docs/introduction/monitoring-page; neon.com/docs/connect/connection-pooling); Vercel-Managed
Integration, Sensitive variables cannot be read back, `DATABASE_URL` pooled (neon.com/docs/guides/vercel-managed-integration).
Chrome DevTools, the Finish figure: `front_end/panels/network/NetworkLogView.ts` (`#updateSummaryBar`, `finishS`) in
ChromeDevTools/devtools-frontend, read from GitHub because Context7 returned only the panel overview. **Not checked:**
the chart's sampling interval, and whether a Vercel function instance stays warm after 6 minutes; no vendor page read
states either.

### 9.6 Licence and terms constraints (C5 c, input to OQ-04)
| Item | Constraint found | Architecture response | Needs |
|------|------------------|-----------------------|-------|
| INDB (Anuvaad, 2024) | "Open-access", no formal data licence on the download page; article CC BY 4.0; built largely on IFCT data | Attribution page + badges; no bulk download/API; load real data only once licence evidence is on record (D-010, human action H4; ADR-006) | Santhosh: confirm Anuvaad's terms (commercial use, attribution wording) |
| IFCT 2017 (ICMR-NIN) | Reported prohibition on electronic storage/reproduction to build a product without NIN's prior written permission | Synthetic reference data until permission is on record; record the evidence reference in `data/reference/README.md` | Santhosh: NIN written permission (or confirmation the owner's earlier confirmation covers it); update RISK-005 |
| Vercel Hobby | Personal, non-commercial use | Fine for the private, invite-only v1.0 (D-010); Pro before any commercial or public launch | Decided (D-010) |
| Neon Free | No SLA; compute/egress suspension | Triggers in §9.4 | — |
| Resend, Sentry | Processor terms; data regions | Minimal data; EU or nearest region for Sentry; list in privacy policy | Accounts by Santhosh before G8 |
| Open Food Facts (v1.1) | ODbL database / DbCL content (share-alike on the database) | Store only user-selected copies + attribution (FDB-16) | Recheck at v1.1 |
| USDA FDC (v1.1) | Public domain (CC0); API key | Attribution courtesy; key in env | v1.1 |
| npm dependencies | All MIT / Apache-2.0 / ISC; `@axe-core/playwright` MPL-2.0 (dev only); Inter OFL-1.1 | Compatible with a closed-source product | Re-check new deps at review |
| Backup tools (not npm; run in the job container or on the owner's machine) | `age` BSD-3-Clause; PostgreSQL client tools PostgreSQL Licence; `postgres:17-bookworm` official image | No code is linked into the app | — |

### 9.7 Backup and restore (v1.0.1; NFR-08, NFR-17; closes F-04)

| Option | Verdict |
|--------|---------|
| **GitHub Actions scheduled `pg_dump` + `age`, stored as artifacts** | **Chosen.** $0, no new vendor (GitHub is already a listed processor, §5.2), PostgreSQL 17 client tools come from a container, about 6% of the Actions minutes |
| Vercel cron function running `pg_dump` | Rejected: the function runtime has no `pg_dump` binary, and Vercel cron runs only on production deployments, which v1.0 does not have (§9.5) |
| Neon restore window only | Rejected: 6 h on Free, which is not a daily backup; does not survive project deletion or a compute suspension |
| Automated drill in CI, with the private key as a GitHub secret | Rejected: the key would sit next to the encrypted backups, so encryption would no longer protect them if GitHub were compromised. The CI self-test uses a throwaway key instead |

No ADR: the design is one workflow and four scripts, cheap to reverse.

**Files (S6 enabler):** `.github/workflows/backup.yml`; `ops/backup/backup.sh` (dump, check, manifest, encrypt);
`ops/backup/restore.sh` (decrypt, restore into a target URL, verify); `ops/backup/verify.sh` (compares the row count of every table
and the latest migration with the manifest); `ops/backup/restore-drill.sh` (owner's one-command drill);
`ops/backup/lib.sh` (v1.0.32: the pooled-host refusal, the excluded-table list and the latest-migration query, sourced by
the other scripts, so each rule exists once);
`ops/backup/README.md` (role script, H6a switch-on, H6c drill, real recovery). Bash plus PostgreSQL client tools
only: the scheduled job needs no `npm ci`, which keeps it short.

| Trigger | Job | Behaviour |
|---------|-----|-----------|
| `pull_request`, `paths: [ops/backup/**, .github/workflows/backup.yml]` | `selftest` | Postgres 17 service container started with `TZ: Asia/Kolkata` (v1.0.32, OQ-9) → `prisma migrate deploy` + synthetic seed → zone preconditions (source UTC, new second database not UTC) → throwaway key pair from `age-keygen` → `backup.sh` → `restore.sh` into a second database → `verify.sh`. Fails on any mismatch. No secrets; about 3 min, and only when the backup files change |
| `schedule: '17 9,21 * * *'` (14:47 and 02:47 IST, 12 h apart, off the hour) and `workflow_dispatch` | `backup` | `if: vars.BACKUP_ENABLED == 'true' && github.event_name != 'pull_request'`: skipped, so it uses no minutes and sends no failure mail until H6a. `container: postgres:17-bookworm` (`pg_dump` major version must be ≥ the Neon server's, 17); `apt-get install --no-install-recommends age`; `backup.sh`; `actions/upload-artifact` with name `backup-<UTC timestamp>`, `retention-days: 35`, `if-no-files-found: error`; `timeout-minutes: 10` |

Workflow-wide: `permissions: contents: read`; `concurrency: backup` (no cancel-in-progress); actions pinned to commit
SHAs; `set -euo pipefail` in every script; no step echoes the connection string. **`backup.sh`:** `pg_dump
--format=custom --no-owner --no-privileges --exclude-table-data=email_outbox` over the direct (non-pooled) connection
(enforced from v1.0.32, OQ-8). (v1.0.9, C42: the table's structure is kept so a restore matches the migrations, but test-mailbox links never reach
an artifact; the manifest lists it as "data excluded") → `pg_restore --list` must succeed and
list `_prisma_migrations` (this catches an empty or truncated dump) → plaintext `manifest.txt` with the UTC time,
`pg_dump --version`, the latest applied migration and the exact row count per table (classification internal, no personal
data), both read in the dump's own snapshot (v1.0.32, OQ-5) → `age -r "$BACKUP_AGE_RECIPIENT"` → plaintext dump deleted → warning if the encrypted file is > 5 MB (§9.4 storage
row). Any failure fails the job, and GitHub emails the failure to the account that last changed the schedule (`sankumar76`, which is Santhosh).

**Read-only role** (in `ops/backup/README.md`; Santhosh runs it once in the Neon SQL Editor as the owner role that also runs
migrations, normally `neondb_owner`). It follows Neon's database-access guide (checked 2026-12-03). This access-control step is the only exception to "no SQL by hand" in §9.5:

```sql
CREATE ROLE nutrelia_backup WITH LOGIN PASSWORD '<strong password, never written down outside a password manager>';
GRANT CONNECT ON DATABASE <database, normally neondb> TO nutrelia_backup;
GRANT USAGE ON SCHEMA public TO nutrelia_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO nutrelia_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO nutrelia_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO nutrelia_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON SEQUENCES TO nutrelia_backup;
```

The default privileges make tables added by later migrations (S7, S8) readable with no further step. The self-test
cannot prove this against Neon, which is one reason H6a must come early.

**Restore.** `restore.sh --key <file> --target-url <url> [--clean]`: `age -d` → `pg_restore --no-owner --no-privileges
--exit-on-error` (`--clean --if-exists` only in a real recovery into the existing database) → `verify.sh`.
**Time zone (v1.0.14, C41):** before `pg_restore`, `restore.sh` runs the §5.3 statement
(`ALTER DATABASE <target> SET timezone TO 'UTC'`) on the target, because a dump without `--create` does not carry
database settings and the restored `_prisma_migrations` stops the migration from running again. `verify.sh` opens a
fresh connection and fails unless `SHOW TIME ZONE` returns `UTC`. The S6 backup enabler STORY-13.03 adds both to its
ACs (D-039 (4); STORY-01.12 ships only the migration, test and guard), and the `selftest` job covers them.
`restore-drill.sh --key <file>` (H6c) does the following:
1. Finds the latest successful `backup.yml` run with `gh run list` and downloads its artifact with `gh run download` into `.claude/tmp/restore-drill/`.
2. Starts a scratch `postgres:17-bookworm` container with a random password and no volume.
3. Decrypts and restores inside that container, with the key file mounted read-only. Docker and `gh` are the only tools needed on the machine. Under Git Bash, set `MSYS_NO_PATHCONV=1` for the Docker mounts.
4. Runs `verify.sh`.
5. Writes a report: backup time, backup age when the drill starts, the gaps between the last 14 successful runs (the largest must be ≤ 24 h, which is the RPO evidence), the duration of each step, and PASS or FAIL.
6. Removes the container and the decrypted data.

QA copies the report into the drill record for STORY-13.02.

**Real recovery (runbook).**
1. Data lost less than 6 h ago: use Neon's restore window in the console.
2. Otherwise: `restore.sh --clean` into the existing preview database, using the owner's direct URL. No Vercel variable changes.
3. Run the deletion purge (C16) once. Accounts purged after the dump were already `DELETION_SCHEDULED` with a past date in the dump, so they are removed again.

Deletion *requests* made after the dump are lost (a window of 12 h at most). v1.0 accepts this because it is invite-only with synthetic preview data. Before a public launch, keep a deletion-request ledger outside the database (§15).

RTO: download, decrypt and restore of a database under 50 MB take minutes, so about 1 h of hands-on work is far inside 8 h. The drill measures the same script path.

| Resource | Backup use | Free limit |
|----------|------------|------------|
| Actions minutes (RISK-014) | 62 runs × ≤ 2 min ≈ ≤ 124 min/month, plus about 3 min for each PR that changes backup files | 2,000 / month (≈ 6%) |
| Artifact storage | 70 artifacts × < 1 MB (compressed custom-format dump of synthetic data) | 500 MB shared |
| Neon compute | Each run wakes the compute for about 1 min, plus 5 min before it suspends: 0.25 CU × 0.1 h × 62 ≈ 1.6 CU-h/month | 100 CU-h (§9.4) |
| Neon egress | 62 × < 2 MB | 5 GB |

**Testable before H6.** The self-test and local runs against Docker Compose Postgres, with a throwaway key, prove every
step except the Neon grants and the real key pair. H6a only adds one secret and two variables. If the developer or QA want a dry run against Neon before H6a, they cannot have one: agents hold no Neon credentials (D-002).

**Recommended story (for product-owner / scrum-master).** New EPIC-13 enabler, *Daily encrypted backup job and restore
tooling*, **size 0.5**, in **S6** as a parallel lane. It touches only `ops/backup/**` and `.github/workflows/backup.yml`,
never app code, so it does not collide with the parser work. It depends only on the S1 setup enabler (CI, Prisma, Docker Compose, synthetic seed).

S6 goes from 9.5 to 10, which is at the cap. Fallback: the first slot of S7 (9.5 → 10), with H6a then due Fri 8 Jan.

STORY-13.02 keeps the restore drill record (from the H6c report), the e2e release package and ZAP, and loses the backup job.

Proposed ACs:
1. A PR that changes the backup files runs the self-test round trip on synthetic data with a throwaway key, and the self-test fails on any row-count or migration mismatch.
2. With `BACKUP_ENABLED` not set to `true`, a scheduled run skips the backup job: no failure and no minutes.
3. With the secret and variables set, a dispatched run uploads `backup-<UTC>` containing only the encrypted dump and the manifest, with 35-day retention. No plaintext dump or connection string appears in the artifacts or logs.
4. An empty or truncated dump, or an unreachable database, fails the job.
5. `restore-drill.sh` runs in Windows Git Bash with only Docker and `gh`, and writes the report described above.
6. The workflow has `contents: read`, actions are pinned to commit SHAs, and the secret is referenced only in the `backup` job.

**H6 split and new dates (proposal).** The old H6 (13 Jan) left two days to get a first backup and pass the drill. A wrong grant or connection string would have pushed the drill into S9. The new dates:
- **H6a (backup role, secret, variables, key pair) is due Wed 6 Jan**, the day the S6 story merges; recommended with the S5 review on Fri 1 Jan. Steps 1 to 3 do not depend on the story.
- Problems that only Neon can show then surface during S7 (7 to 11 Jan), where there is time to fix them.
- By the start of S8 on Tue 12 Jan there are about 10 scheduled backups, enough to show the cadence for RPO.
- **H6c (drill) on Tue 12 or Wed 13 Jan** leaves 14 and 15 Jan for one retry, so S9 stays free.
- **H6b (Sentry, monitor, alert test) stays at Wed 13 Jan.** It depends on STORY-01.08 (NUT-116), not on NUT-220
  (§9.3 "H6b and the target set", v1.0.30).

**NUT-226 rulings (v1.0.32, 2026-12-22; QA open questions OQ-5, OQ-8, OQ-9 in `docs/07-qa/NUT-226-test-cases.md` §16;
consistency-report §8.20.1).** These are binding for the developer. The AC wording that follows from them goes to the
product-owner (§16). Facts checked in the PostgreSQL 17 docs (`pg_dump --snapshot`, `pg_export_snapshot`, initdb
environment `TZ`, the `TimeZone` default) and in Neon's connection-pooling docs (PgBouncer transaction mode: no
session `SET`; "Always use a direct connection for `pg_dump`"; "Avoid using `pg_dump` over a pooled connection string.
Use an unpooled connection string when you run `pg_dump` or `pg_restore`"), all through Context7 on 2026-12-22.

*OQ-5: the counts come from the dump's own snapshot.* If `backup.sh` counted in a separate transaction, a write between
the count and the dump's snapshot would leave a permanent mismatch on that backup. The mismatch would not be seen until
`verify.sh` runs at drill time, and it could also hide a real gap (QA AC1-12). The rule:
1. `backup.sh` opens **one** `psql` session (`-X -q -A -t -v ON_ERROR_STOP=1`) on `BACKUP_DATABASE_URL`. It runs
   `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;` and then `SELECT pg_export_snapshot();`. In `REPEATABLE READ` the
   whole transaction uses that one snapshot.
2. In that same transaction it reads (a) the table list from `pg_catalog` for schema `public`, (b) `count(*)` for each
   table, generated with `format('… %I …')` and `\gexec` so no table name passes through the shell, and (c) the latest
   applied migration. The `email_outbox` count is skipped (data excluded, C42). The query for (c) and the excluded-table
   list live once in `ops/backup/lib.sh`. `backup.sh` uses the list for `--exclude-table-data` and for the manifest, and
   `verify.sh` uses the same migration query: `finished_at IS NOT NULL AND rolled_back_at IS NULL`, highest
   `migration_name` (QA AC1-13).
3. While that transaction is still open, `pg_dump --snapshot=<id>` runs with the flags above. The session commits only
   after `pg_dump` has exited 0. Any non-zero exit fails the job. So does an exporting session that ends early, because
   `pg_dump` then fails with an invalid snapshot. The script never sleeps for timing. The open session is kept as a
   bash `coproc` or a named pipe (the developer chooses). Bash 5 is in `postgres:17-bookworm`, and `restore-drill.sh`
   under Git Bash does not take this path.
4. Rejected: counting before and after the dump and retrying until the two agree. It false-fails, or retries for ever,
   on a busy database. Rejected as the primary method: deriving the counts from the dump itself (`pg_restore
   --data-only -f -`, one `COPY` line per row). It always agrees with itself, so it cannot catch a dump that lost a
   table's data, for example through a wrong `--exclude-table-data` pattern. **Fallback, decided now:** if the first
   hosted run after H6a shows that Neon refuses the snapshot import for `nutrelia_backup`, `backup.sh` switches to the
   count-the-dump method with a README note, and the developer or QA tells the architect. No AC changes in that case.
5. Cost: one extra connection held for the length of the dump, a few seconds on synthetic data. No new tool, and no
   Actions minutes beyond the existing budget (§9.2, RISK-014).

*OQ-8: refuse a pooled host. Yes.* Neon's pooler is PgBouncer in transaction mode. It drops the session `SET`s that
`pg_dump` and `pg_restore` issue, and the OQ-5 snapshot depends on one session that stays open. A pooled URL is
therefore a misconfiguration, not a preference. A refusal is about five lines, and it turns a confusing failure at
H6a, or a backup that silently works only in part, into one clear message.
1. `ops/backup/lib.sh` defines `refuse_pooled_url <VARIABLE NAME>`. It lower-cases the value and fails if the value
   contains `-pooler.` anywhere. Neon's pooled host is `<endpoint>-pooler.<region>…`, and matching the whole value
   also covers a `host=` query parameter. It runs before any connection is opened. The message names the variable and
   says to use the direct (unpooled) connection string from the Neon console (§9.7 H6a). It never prints the value
   (§9.3). A password that happens to contain `-pooler.` is also refused, which fails closed, and the message tells
   the owner why.
2. `backup.sh` calls it for `BACKUP_DATABASE_URL`, and `restore.sh` calls it for `--target-url`. A real recovery uses
   the owner's direct URL (runbook step 2), and `pg_restore` over the pooler has the same `SET` problem.
   `restore-drill.sh` restores into a local container, so it never calls it.
3. The README's H6a step keeps the owner check (QA O-5: no `-pooler`, `sslmode=require`), so the owner still learns
   the rule before the first run.

*OQ-9: how the self-test poisons the second database. Option (iii), the server default.* Rule 1 sets the zone per
database, so a database created on a server whose own default is not UTC starts in that zone. This is the realistic
failure: a fresh Neon project, or a local server in another zone (DEF-015). The self-test can reproduce it with no
statement at all.
1. In `backup.yml`, the `selftest` job's Postgres 17 service container has `env: TZ: Asia/Kolkata`. initdb runs on the
   container's first start and writes that zone as the cluster default (PostgreSQL 17 docs: initdb environment `TZ`
   "Specifies the default time zone of the created database cluster"). Use `Asia/Kolkata` (+05:30, the DEF-015 zone).
   Never use a zero-offset zone such as `GMT` or `Etc/UTC`: it would hide an instant shift in QA AC7-11.
2. The source database is migrated by `prisma migrate deploy`, whose rule 1 migration stores `UTC` for that database,
   and is then seeded. The second database is created with `createdb`, and `CREATE DATABASE` never copies
   per-database settings, so it inherits `Asia/Kolkata`.
3. **Preconditions, as a job step before `restore.sh`, each failing the job:** on a fresh connection, `SHOW TIME ZONE`
   on the source returns `UTC` (rule 1 works under a non-UTC server, which proves the migration on every PR that
   touches backup files), and `SHOW TIME ZONE` on the second database returns **exactly `Asia/Kolkata`**, the
   service container's `TZ` (v1.0.34, OQ-11 (b); v1.0.32 said "not `UTC`", which a zero-offset `GMT` or `Etc/UTC`
   would pass). The second check makes AC-7 non-vacuous by assertion, not by assumption. If an image change ever
   stopped initdb from honouring `TZ`, the job goes red with "the second database reports <value>, expected
   Asia/Kolkata: AC-7 would be vacuous". It never silently passes. Use `SHOW TIME ZONE` only, which matches no guard
   pattern.
4. Then `backup.sh`, `restore.sh` and `verify.sh` run as before. QA probe P-3 holds: if the `ALTER` is removed from
   `restore.sh`, `verify.sh` reads `Asia/Kolkata` and the job goes red.
5. The local self-test command in `ops/backup/README.md` (OQ-7) starts its throwaway container with the same
   `-e TZ=Asia/Kolkata` and runs the same two checks. **`restore-drill.sh` does the same for its scratch container**
   (one `-e` flag and the check before `restore.sh` that the new database reports exactly `Asia/Kolkata`, v1.0.34),
   so the H6c drill also proves C41 on real data. This is design inside AC-5 and adds no AC.
6. Why not the other options. (i) A third path-and-content allow-list entry would be the only allowed statement whose
   purpose is to set a *wrong* zone, in a scanned folder, with its exact text written into the guard as acceptable.
   The guard should allow only statements that set UTC. (ii) A `tests/` SQL file that the workflow feeds to `psql`
   would stretch the "tests may open a zoned session" exemption from test processes to files that a workflow runs,
   and the same workflow file holds the `backup` job. Option (iii) needs neither, so the allow-list stays at two
   entries.
7. **Guard consequence (AC-9):** no third entry, and `TZ` is not a pattern (§5.3 rule 2). `backup.yml` passes the
   guard with `TZ:` in it. The T6 boundary case is: a workflow fixture with `TZ: Asia/Kolkata` is clean, and the same
   line with `PGTZ` is flagged. That fixture is the `.github/workflows/*.yml` kind's flagged fixture, or one extra
   case next to it.

*OQ-11 (v1.0.34, 2026-12-22; QA `docs/07-qa/NUT-226-test-cases.md` v0.2 §16 at 38d7f18, Jira NUT-226 comment 15731).*
**(a) Guard scope: widened.** The scope rule is "every file that sets the environment or startup options of a
runtime, test, seed or database session" (§5.3 rule 2). The v1.0.18 list was written as file names, so it missed files
of the same kinds. GitHub runs `.yaml` workflows as well as `.yml`. Compose reads `compose.yaml`, `compose.yml` and
the override files. Node loads `*.config.cjs` and `*.config.cts`. A Lighthouse config's `startServerCommand` can start
a server with an environment. The list in §5.3 rule 2 is now:
1. **`.github/`: recursive and type-blind, Markdown excepted**, like `docker/postgres-init/`. This covers `*.yml` and
   `*.yaml` workflows, subfolders (GitHub does not run them, but scanning them costs nothing and needs no rule about
   which ones run), `lighthouserc*.json`, `dependabot.yml` and any later composite action. On `master` today that
   is 5 files (`git ls-tree origin/master`), and this story's `backup.yml` makes 6.
2. **Root Compose files:** every root file matching `{docker-,}compose*.{yml,yaml}`, which includes `compose.yaml`,
   `docker-compose.override.yml` and a `docker-compose.ci.yml` passed with `-f`. Today that is `docker-compose.yml`.
3. **Root configs:** `*.config.{ts,mts,cts,js,mjs,cjs}`.
4. **Unchanged:** `package.json` `scripts` values, `.env.example`, `docker/postgres-init/` and `vercel.json`.

Not scanned, on purpose:
- `*.config.json` other than `vercel.json` and the files under `.github/`. A JSON config cannot run a command or
  set an environment.
- A config below the root (for example `sub/a.config.ts`) outside the folders already scanned. Root tools load
  their config from the root, and a `--config` pointing elsewhere appears in a `scripts` value, which is scanned.
- `*.bak` and other files no tool loads.

QA asserts AC9-07 and AC9-08's boundary fixtures to match this list: `.yaml`, the subfolder workflow, `compose.yaml`,
the override and `.cjs` are flagged, and `a.config.json`, `sub/a.config.ts` and `a.config.ts.bak` are clean. The
flagged-fixture rule stays one fixture per input kind, and the new kinds are "`.github/` file" and "Compose file".

**(b) Precondition: an exact value, not "other than `UTC`".** The second database must report exactly
`Asia/Kolkata`, the value AC7-15 requires on the service container (OQ-9 point 3, as amended). An exact compare
fails `UTC`, `GMT`, `Etc/UTC` and any other zero-offset zone, and needs no offset arithmetic in shell. The source
check stays exactly `UTC`. The drill and the README local check use the same exact compare (OQ-9 point 5). If
AC7-18 shows that the image reports an alias for the same zone (for example `Asia/Calcutta`), the developer uses
the reported name in both the `TZ` value and the check, and tells the architect. The zone must keep a non-zero
offset in January and July.

**(c) Image risk (QA AC7-18): accepted as the pre-build check, no design change now.** initdb reads `TZ` for the
cluster default (PostgreSQL 17 initdb docs, as cited in point 1). The official image runs initdb from its
entrypoint in the container's environment, so a service-container `env: TZ` reaches it. AC7-18 proves this on
`postgres:17-bookworm` before any build. If it fails, QA raises the Sev-2 design defect as planned, and the architect
rules before the developer starts T3. A statement in a workflow or a `tests/` file stays ruled out (point 6).

## 10. Source tree and conventions

```
src/
  app/                       Next.js routes (Server Components by default)
    (auth)/                  layout.tsx (signed-out shell), register (NUT-17); login, verify-email, forgot-password,
                             reset-password (S2)
    (app)/                   signed-in shell: diary/[date], diary/[date]/add-food, foods, foods/new, foods/[id]/edit,
                             foods/find, onboarding/[step], settings/(profile|targets|security|data)
    (legal)/                 privacy, terms, attributions
    api/                     foods/search, log/match, diary/[date]/meals, me/export, cron/daily, health, live;
                             auth/[...all] only when a story mounts an allow-listed Better Auth handler (§8, v1.0.7)
    dev/                     every /dev/* route sits behind the DEV_PAGES_KEY gate in proxy.ts when the key is set
                             (required on the preview; v1.0.9, C46, §8); a closed one is rewritten there to the
                             unknown-URL path, and its page's own gate is the second layer (v1.0.46, NUT-153 AC-9)
    dev/outbox/              test mailbox (NUT-13; 404 unless EMAIL_TRANSPORT=outbox or APP_ENV=preview; on the
                             preview lists synthetic recipients of the last 7 days only, C45, C42)
    dev/fail/                alert-test probe (NUT-153; 404 unless APP_ENV is local, ci or preview; never production; §8)
    error.tsx                root error boundary (NUT-15, SCR-24); strings from messages/error-page.en.json (§10 exception)
    not-found.tsx            404 page (NUT-15)
    global-error.tsx         root-layout fault page (STORY-01.08; §8 error surfaces; same message file as error.tsx)
    dev/components/          shadcn component gallery (NUT-14; 404 unless APP_ENV is local, ci or preview; never production)
  actions/                   Server Actions per feature (thin: auth guard → Zod → service → Result);
                             auth.ts (registerAction, NUT-17; login and logout from NUT-18; verifyEmailAction,
                             resendVerificationAction and changeUnverifiedEmailAction from STORY-02.03, §8
                             "Email verification", v1.0.18)
  components/ui/             shadcn/ui (CLI-generated only; local edits per ADR-005)
  components/<feature>/      app-shell, diary, food, auth, targets, account
  components/auth/           (NUT-17, NUT-18, NUT-19; tree updated in v1.0.12) register-form.tsx and login-form.tsx
                             (markup only), use-auth-form.ts (shared form state, submit, preload of the lazy schema),
                             use-register-form.ts, use-login-form.ts, auth-outcome.ts (pure Result → form mapping:
                             code, then reason, never display text; §6 "Refusal reason"), auth-error-summary.tsx,
                             auth-text-field.tsx, auth-submit-button.tsx, described-by.ts, password-field.tsx,
                             password-strength.tsx (meter view), register-labels.ts, login-labels.ts,
                             logout-button.tsx, register-login-link.tsx + keep-focus-on-press.ts (DEF-021, NUT-19);
                             (v1.0.46, NUT-117) register-screen.tsx, check-email.tsx + lazy-check-email.tsx,
                             verify-email-screen.tsx, send-new-link-form.tsx, unverified-banner.tsx, resend-*.ts(x)
                             and use-resend.ts, use-verify-link.ts, use-fragment-token.ts, verification-labels.ts
                             + load-verification-labels.ts and small view parts (state-heading, send-error-alert,
                             sentence-with-email, test-mailbox-note, use-document-title);
                             values only from contracts/*-fields.ts, never a Zod schema (§7 "Form routes" rule 1)
  components/common/         theme-provider, theme-init-script.tsx and theme-constants.ts (pre-paint theme script),
                             logo, style-nonce/ (CSP nonce bridges, §8), label-tooltip.tsx + label-tooltip-impl.tsx
                             (provider-less tooltip loaded on demand from 768 px; also used by ui/sidebar.tsx, §10 UI
                             rule 6; v1.0.14, C39)
  components/dev/            parts of the /dev pages only (never imported outside src/app/dev)
  i18n/request.ts            next-intl request config
  lib/                       PURE domain code, no I/O, shared with the browser (≥ 80% coverage):
                             nutrition, parser, targets, text/ (initials.ts: avatar initials, NUT-15), dates.ts,
                             contracts/ (Zod DTOs: auth.ts holds the register schema; zod-free auth-fields.ts holds
                             field names, message keys, length constants and key guards for client modules;
                             field-errors.ts maps field-error keys; §7 "Form routes"; verification.ts, the
                             verification action schemas, NUT-117),
                             fragment-token.ts (builds and reads `#token=` mail links, §8 "Email verification" rule
                             2; NUT-117),
                             zod-form-resolver.ts (lazy-schema resolver), zod-config.ts (jitless `z`, the only zod
                             import, §8), zod-surface.ts (the named Zod calls the contracts use, NUT-17),
                             password-strength.ts (meter scoring, NUT-17), safe-next.ts (`next` path guard and the
                             `x-pathname` header name, NUT-17), request-path.ts (malformed percent-encoding check),
                             age.ts (the 18+ rule, NUT-19: `checkDateOfBirth` / `isAdult` on `YYYY-MM-DD` strings,
                             `today` passed in by the server, no clock and no message text; §5.1, §8 rule 2),
                             login-identifier.ts (User ID or email, NUT-18), request-id.ts (NUT-116: header name,
                             the A-01 format check `isValidRequestId`, `resolveRequestId` that always generates,
                             §9.3; pure, shared with proxy.ts), result.ts, errors.ts (`ERROR_CODES`,
                             `ERROR_REASONS`, `REASON_CODE`; §6), security-headers.ts (CSP builder),
                             utils.ts (configured `cn`),
                             sidebar-state.ts (side-menu cookie, NUT-15; §8 cookie inventory), breakpoints.ts,
                             route-focus.ts, lazy-module.ts, linkify.ts, format-utc-timestamp.ts
  server/                    server-only (`import "server-only"`): db.ts, health.ts (deep check behind /api/health),
                             config/ (env-schema.ts pure, env.ts server-only, sentry-env.ts (NUT-116: the pure S6
                             `SENTRY_*` name allow-list that `parseEnv` calls, so `scripts/vercel-build.ts` runs it
                             too; no `process.env` read, no `server-only`, §8 S6); dev-pages-config.ts (NUT-98 gate
                             config; from NUT-153 also `isDevPageEnv` and `isMailboxOpen`, read by the proxy and the
                             /dev pages, no `server-only`)), redirect-to-today.ts,
                             auth/ (NUT-17: auth.ts Better Auth config, argon2.ts, common-passwords.ts (fail-closed
                             loader), guards.ts (`requireUser`, `getSessionUser`), origins.ts (base URL, trusted
                             origins, `secureCookies`); NUT-19: registration.ts (server-only registration context and
                             transaction scope, the user-insert refusal and the in-transaction `profile` write, any
                             later account context; §5.1 rule 1, §8 rule 2)),
                             email/ (NUT-13: index.ts, email-sender.ts (port + `validateMessage`), email-policy.ts
                             (mailbox gate, `isSyntheticRecipient` C45), create-email-sender.ts (transport choice and
                             preview routing), outbox-adapter.ts, resend-adapter.ts; verification-mail.ts, the
                             verification message and its C43 key, NUT-117),
                             services/ (auth-service.ts, login-service.ts (NUT-18), email.ts (`OutboxStore`, purge
                             on write), outbox.ts, throttle.ts (NUT-97, v1.0.18 STD-01: decision, record, count and
                             purge on write of `auth_attempt`; generic in action and limits, §8 "Sign-up throttle";
                             here and not in rate-limit/ because only services may import repositories, ESLint zone);
                             verification-service.ts (verify and resend, Better Auth called without request headers,
                             §8 "Email verification" rules 2 and 3; NUT-117); mail-delivery.ts (`sendAfterResponse`:
                             auth mail scheduled with `after()`, reused by reset and change of email; NUT-117)),
                             repositories/ (user-repository.ts, email-outbox.ts, session-repository.ts,
                             auth-attempt-repository.ts (NUT-97; called only by services/throttle.ts)),
                             log/ (v1.0.27, STD-04: log-event.ts: `logError`/`logWarn`/`logInfo`, one JSON line,
                             closed `LogFields` `code`/`reason`/`status`/`key_type` plus the carrier's `requestId`,
                             never a caller field (NUT-17, NUT-97, NUT-116; target fields NUT-220, §9.3);
                             request-context.ts: the request-ID carrier (`runWithRequestId` re-validates,
                             `currentRequestId`), NUT-116; with-request-context.ts: wraps an action or route handler
                             so its lines carry the forwarded ID, NUT-116; auth-events.ts: `AUTH_EVENTS`, the §9.3
                             auth catalogue, NUT-116 AC-3; ops-events.ts: `OPS_EVENTS`, the §9.3 email and health
                             events, NUT-116 fix pass; sentry-scrub.ts: `scrubSentryEvent` allow-list, §8 S4;
                             log-request-error.ts: the `request.failed` line of `onRequestError`, NUT-153;
                             `import "server-only"` in all but the two event-name files),
                             rate-limit/ (NUT-97: keys.ts HMAC key derivation, client-ip.ts parsing,
                             request-ip.ts reads `x-forwarded-for`; no database access),
                             security/ (NUT-98, v1.0.26 STD-03: dev-pages-gate.ts, the pure decision half of the
                             `/dev/*` key gate, C46; it uses node:crypto, so it is not in lib/. `src/proxy.ts` imports
                             it, so it has no `import "server-only"`, like env-schema.ts, and its header says so;
                             closed-pages.ts, NUT-153: which closed /dev page or bad Diary day the proxy answers
                             as not found, pure, same rule)
  config/                    traced-files.ts (files traced into password-setting routes, §8 rule 5; NUT-17),
                             rate-limits.ts (S2: AUTH-06 and sign-up limits, §8),
                             verification.ts (link life and the `/verify-email` path; NUT-117, STD-10),
                             nutrition-guidelines.ts, units.ts, matching.ts, features.ts, diary-columns.ts,
                             app.ts (DEFAULT_TIME_ZONE until profile.time_zone, AS-SM-03),
                             nav.ts (shell navigation items; the only file that names feature items, NUT-15)
  messages/en.json           every user-visible string (NFR-10)
  messages/error-page.en.json  root error-boundary strings only (the single §10 exception, v1.0.7)
  generated/                 Prisma client (gitignored, `postinstall`, §9.2 rule 3)
  instrumentation.ts         `register()`: the runtime guard, then a dynamic import of instrumentation-node.ts;
                             `onRequestError`: Sentry report, then the `request.failed` line (NUT-153, §8)
  instrumentation-node.ts    the boot module from NUT-153 (AC-10): env check at boot (incl. the S6 `SENTRY_*`
                             allow-list) and `process.exit`, then the Sentry import (§8 T4)
  sentry.server.config.ts    the only `Sentry.init`, one call, imported only by the boot module (STORY-01.08;
                             §8 "Sentry contract" S2 to S6, T4)
  proxy.ts                   CSP nonce, security headers, malformed-path and closed-page rewrite, bad-Diary-day 404
                             (NUT-153, §8 "Closed pages"), `x-pathname` request header for
                             the guards (always overwritten), `/dev/*` key gate (C46); request ID (NUT-116: always
                             generated, set on the forwarded request and the response, §9.3 v1.0.27);
                             step order and the 401's headers per §8 "Proxy order with the request ID"
                             (v1.0.29, C100); never touches the database
prisma/                      schema.prisma, migrations/, seed/ (reference.ts, preview.ts, index.ts)
data/reference/              canonical CSVs (after H4 licence evidence) + README (attribution, versions); incoming/ gitignored
data/auth/                   common-passwords.txt + README.md (source and licence; NUT-17, §8 rule 5)
scripts/                     reference/convert-*.ts, vercel-build.ts (called by the `vercel-build` npm script),
                             check-build-trace.ts (asserts the traced files after `next build`, NUT-17);
                             check-js-budget.ts (#35, not built yet)
docker/postgres-init/        local and CI database init SQL (shadow database for the drift check)
vercel.json                  function region sin1
ops/backup/                  backup.sh, restore.sh, verify.sh, restore-drill.sh, lib.sh (sourced), README.md (bash; §9.7)
tests/                       tests that have no single source file to sit next to:
  integration/               real Postgres (setup.ts refuses non-local hosts)
  acceptance/<story-key>/    QA acceptance tests per story (qa-engineer); for the Sentry tripwire: nut-19/ (C73 cases,
                             c73-*.test.ts and c73-fixtures.ts) and (v1.0.23, N3) nut-211/ (C82 cases:
                             c82-boot-modules.test.ts, c82-getenv.test.ts, c82-guard.test.ts, c82-fixtures.ts) and
                             (v1.0.24, NUT-214 STD-02) nut-214/ (C83 QA cases: c83-qa.test.ts)
  config/                    assertions on repository config (workflows, compose, package.json); the Sentry tripwire
                             tests (v1.0.20, STD-C73-11): age-gate-redaction.test.ts, sentry-contract.test.ts,
                             sentry-contract-init.test.ts, sentry-contract-names.test.ts,
                             sentry-contract-options.test.ts, sentry-snapshot.test.ts; and (v1.0.23, N3; C82, PR #120)
                             sentry-contract-boot.test.ts (T4 boot module and dynamic import; also holds the T5/T7
                             escaped-specifier cases, STD-C82-04, #119), sentry-contract-guard.test.ts (T4 runtime
                             guard shapes) and sentry-contract-env.test.ts (T4 `getEnv()` check and binding); and
                             (v1.0.24, NUT-214 STD-02; C83, PR #127) sentry-contract-const.test.ts (T4 "The
                             destructuring is a plain `const`", UNBOUND) and sentry-contract-process.test.ts (T4
                             "`process` is the Node.js global", PROCESS); and (v1.0.27, NUT-116 STD-04)
                             sentry-env.test.ts (S6 name allow-list), instrumentation-sentry-env.test.ts (S6 refusal
                             at boot, before the init file), auth-events.test.ts (AC-3 catalogue and source scan)
  scripts/                   unit tests for scripts/** (Vitest `include` covers src and tests only); NUT-116:
                             vercel-build-sentry-env.test.ts (S6 refusal at build)
  design/                    token, contrast and hex-scan checks for globals.css (NUT-14)
  lint/                      ESLint rule probes and guards
  support/                   shared test helpers (no tests): files.ts, seed-scan.ts, intl.ts (en.json translator
                             for unit tests), render.tsx (renders async Server Components in Vitest),
                             auth-secret.ts (labelled test-only Vitest signing key, NUT-17),
                             the Sentry tripwire, fourteen files (NUT-19 C54 (a) and C73, NUT-211 C82, NUT-214 C83;
                             v1.0.17 STD-R2-07, v1.0.20 STD-C73-11, v1.0.23 N3, v1.0.24 STD-02; a third directory
                             walker next to `filesUnder` makes `filesUnder` take a skip set): sentry-contract.ts
                             (entry point, T1 to T8 over a repository snapshot, pure),
                             sentry-contract-core.ts (snapshot type, rule labels, the seven T4 reason labels
                             `REASON` (§8 T4 "Reason labels"), message format),
                             sentry-contract-init.ts (T4 to T6: where `init` is, how it is reached, its argument),
                             sentry-contract-names.ts (T7: forbidden names, import allow-list),
                             (v1.0.23, N3) sentry-boot.ts (T4: only the boot module reaches the init file, by a
                             dynamic `import()` in `register()`; C73), sentry-boot-guard.ts (T4 runtime guard shapes;
                             C82) and sentry-boot-env.ts (T4 `getEnv()` check, catch rule and binding; C82; the C83
                             `const` rule), (v1.0.24, STD-02; C83) sentry-boot-names.ts (shared `declares()` and
                             `isAssignedTo()`: where a name is declared or rebound) and sentry-boot-process.ts (T4
                             "`process` is the Node.js global", run first for a boot module that reaches the init file),
                             sentry-init.ts (finds `init` calls and indirect uses in a syntax tree),
                             sentry-source.ts (TypeScript-AST helpers), sentry-snapshot.ts (reads the repository from
                             disk with the §8 T4 exclusions as named constants), sentry-fixtures.ts (fixture
                             builders, no real DSN) and sentry-assertions.ts (shared assertions);
                             also adult-registration.ts and ci-matrix.ts
  stubs/                     module stubs for Vitest (e.g. server-only)
  fixtures/, factories/      synthetic data only (D-005)
  seed-scan.test.ts          repository-wide synthetic-data scan (NFR-04)
e2e/                         Playwright specs + axe (qa-engineer)
  global-setup.ts            registers one throwaway user through the real form and saves its cookies (NUT-17)
  support/                   e2e helpers (no specs): auth.ts (credentials, register helper, saved-session cookie),
                             db.ts (direct test-database access for state no page can change), next-server.ts and
                             variant-server.ts (extra servers with other env values, spawned with no shell),
                             local-database.ts, app-ready.ts, outbox-db.ts, shell.ts, gallery.ts, QA helpers
  nfr/                       (v1.0.9) session.ts: signed-in cookie for the `nfr.yml` Lighthouse pass (§7)
playwright/.auth/            saved e2e browser state (gitignored)
.github/workflows/           ci.yml, nfr.yml (`workflow_dispatch`, §7), backup.yml; dependabot.yml
.github/lighthouserc*.json   Lighthouse CI configs: guest pass and signed-in pass (§7, v1.0.9)
```

Rules: unit tests sit next to the code (`*.test.ts`, `*.test.tsx`). Tests go under `tests/` only when there is no
`src` file to sit next to: scripts, repository config, cross-cutting scans, integration and acceptance suites (STD-09,
v1.0.5). New top-level folders under `tests/` need a line in this tree. **Branch prefix for test-only PRs (v1.0.23,
NUT-211 STD-C82-06):** a PR that changes only `tests/**` or `e2e/**` (no `src/`, `package.json` or lockfile) uses
`test/<JIRA-KEY>-<slug>` with a `test(scope): … [<JIRA-KEY>]` commit, as #78, #95, #110 and #120 did; coding-standards §9
lists only `feat/` and `fix/` and needs this line (§16). `lib` imports nothing from `server`, `app` or `components`;
`components` never import `server/repositories`; only `services` call `repositories`; enforced with
`import/no-restricted-paths`. Files kebab-case, components PascalCase, one component per file, named exports
(except Next.js route files). Prisma models PascalCase mapped to snake_case singular tables (`@@map`). Every repository
function takes `userId` as its first argument when it reads user data. Money-free numerics: `numeric(10,2)`, grams base units.

**Strings on the client (PRF-07, NFR-01, NFR-10; decided 2026-12-04).** HTML is never CDN-cached (§7), so every byte
of messages sent to the browser is paid on every view. Rules: (1) Server Components translate on the server
(`getTranslations` / `useTranslations` in RSC); this needs no provider. (2) **No `NextIntlClientProvider` in the root
layout**, and never one without a `messages` prop: in next-intl 4 that serialises all of `en.json` into every response.
(3) A Client Component that needs one or two strings gets them as props from its server parent. (4) A client subtree that
needs more gets a provider at the **nearest route-group layout or server parent** with only its namespaces:
`messages={pick(messages, ["Diary", "Common"])}` (a small typed `pick` in `src/lib`, no new dependency). Namespaces in
`en.json` follow features (`Auth`, `Diary`, `Foods`, `Settings`, `Common`) so the pick stays short. Reviewers check this
under coding standards §7.

**The one exception to the single message file (v1.0.7, NUT-15 STD-01; NFR-10, PRF-02).** Root error boundaries are
Client Components in the root segment, so everything they import loads on every route. Next.js gives them only
`error` and `reset`, so a parent cannot pass strings in as props. Importing `en.json` there shipped every string of the
app to every page (NUT-15 measured `/diary/[date]` at 199.03 KiB with the split, §7). Rejected alternatives:
- `en.json` in `error.tsx`: over budget.
- A root-layout provider with a picked namespace: it breaks rule (2) and adds the next-intl client runtime to every route.
- A build step that generates the file from an `en.json` namespace: one more moving part for four strings.

**Exact scope:**
1. Exactly one extra file, `src/messages/error-page.en.json`. It holds a flat set of strings used only by
   `src/app/error.tsx` and, from STORY-01.08, `src/app/global-error.tsx`. No other file imports it, and no other
   string goes into it.
2. Its brand text must not drift from `en.json`. `documentTitle` must equal `App.titleTemplate` with `title` in place
   of `%s`, asserted in `error.test.tsx` (STD-02).
3. **Guard:** `tests/config/message-files.test.ts`, added in NUT-15, fails when:
   - `src/messages/` holds any file other than `en.json` and `error-page.en.json`;
   - any file other than the two boundaries imports `error-page.en.json`;
   - the file holds anything but string values.

A new message file needs a new architecture ruling and an edit to that test's allow-list. Copy editors and
translators are pointed to the error-page strings by this section and by the §10 tree. This is easy to reverse (move
four strings back), so it is recorded here, not in an ADR.

**UI conventions (v1.0.5, #33 and the NUT-14 reviews).**
1. **Forms.** The shadcn CLI 4.24.1 `form` item is an empty stub, and shadcn's own form guide now uses `field`. So a
   form is react-hook-form `useForm` with a Zod resolver (`zodFormResolver` from v1.0.8, last bullet; the same schema as the server action, from
   `src/lib/contracts`), with `Controller` around each control and `Field` / `FieldLabel` / `FieldDescription` /
   `FieldError` from `ui/field`.
   - Each control gets `aria-invalid` and `Field` gets `data-invalid`.
   - Server `fieldErrors` from a `Result` go back into the form with `setError`.
   - The `separator` component is a dependency of `field`.
   - (v1.0.8, NUT-17) The resolver is the project's own `zodFormResolver` (`src/lib/zod-form-resolver.ts`), not
     `@hookform/resolvers`, which bundles Zod 3 and Zod 4 support together (about 85 KiB). It takes a loader, and the
     browser gets the schema lazily. Client modules import only `contracts/<x>-fields.ts` values and types. The rules
     and the fallback are in §7 "Form routes".
2. **`cn`: one configured helper (QLT-03, STD-01).** `src/lib/utils.ts` builds `cn` with `createCn` from `cn/config`.
   It extends the class groups with every custom theme utility that could conflict:
   - `font-size`: `text-h1`, `text-h2`, `text-body`, `text-small`;
   - `shadow`: `shadow-elevated`;
   - any later custom size, colour or shadow step.

   Every file, `components/ui` included, imports `cn` from `@/lib/utils` (the `components.json` alias).
   `no-restricted-imports` allows `cn` / `cn/config` only in `utils.ts`. After each `shadcn add`, re-point the
   generated `cn` import; this counts as a lint-only edit (ADR-005). `utils.test.ts` asserts that a custom size never
   removes a colour, for example `cn("text-foreground", "text-h2")` keeps both.

   **Compiled tables, generation point ruled (v1.0.8, #47 / NUT-15 PRF-03).** When #47 lands (or earlier, as the
   §7 "Form routes" fallback), `utils.ts` uses `createCn` from `cn/engine` with tables from `cn build`, and keeps the
   same `extend`.
   - The tables are a **committed generated file**, `src/lib/cn-tables.generated.ts`. Its header names the command
     and the `cn` version.
   - An npm script `cn:build` regenerates it.
   - Rejected: generating at install. `postinstall` stays exactly `prisma generate`, pinned by the NUT-12 tests. Also,
     a gitignored file goes stale between installs, which would let class merges go silently wrong locally.
   - Rejected: generating with `withCn`. It runs only when Next starts, so `tsc`, ESLint and Vitest would not see the
     file.
   - **Staleness guard:** `tests/config/cn-tables.test.ts` runs `cn build` into a temp file and fails on any
     difference, with the message "run npm run cn:build". CI therefore catches a class added without regenerating.
   - `utils.test.ts` is rewritten against classes that are valid in our `@theme`, because `shadow-sm` is not a step
     in this project.
   - The ESLint allow-list adds `cn/engine` in `utils.ts` only.
   - Easy to reverse (one file plus a test), so there is no ADR. ADR-005's `cn` note still holds.
3. **Toasts.** Import `toast` from `@/components/ui/sonner`, never from `sonner` (§8 bridge).
4. **Providers.** `TooltipProvider` is not in the root layout (about 30 KB gzipped on every route). The app shell
   (`(app)` layout, NUT-15) adds it only if the shell uses tooltips, and the route budget (§7) is re-measured.
5. **Dev-only routes (#33 item 5).** `APP_ENV` allows only `local`, `ci` and `preview` today (v1.0 has no
   production, A-ARCH-07), so no running server can reach the 404 branch of the `/dev/*` gates. Unit tests with a
   mocked env prove those branches, which is accepted. The story that adds a production `APP_ENV` value must add a
   running-server 404 test for every `/dev/*` route.
6. **`ui` may import from `common` in one recorded case (v1.0.14, C39; NUT-15 STD-16).** `components/ui` is
   CLI-generated, and its files normally import only other `ui` files and `@/lib/utils`. The vendored shadcn
   `ui/sidebar.tsx` imports `LabelTooltip` from `components/common/label-tooltip`. This is intended: the generated
   sidebar would mount Radix Tooltip and its provider on every route (rule 4), and `LabelTooltip` loads it only from
   768 px (NUT-15 PRF-02). It is a documented local edit under ADR-005, so `shadcn add sidebar` must re-apply it.
   Nothing else in `ui` imports `common`. A second case needs the same note here, and `common` never imports
   `app-shell` or a feature folder.

## 11. Technology stack

Versions are the latest stable on 2026-12-03 (`npm view`); the S1 setup story pins exact versions in `package-lock.json`.

| Layer | Choice | Version | Rationale | Licence | ADR |
|-------|--------|---------|-----------|---------|-----|
| Runtime | Node.js | 24 LTS | Mandated | MIT | — |
| Language | TypeScript (strict) | 6.0.x (7.x not yet supported by typescript-eslint, peer < 6.1) | Mandated | Apache-2.0 | — |
| Framework | Next.js App Router, React | 16.5 / 19.3 | Mandated; RSC + Server Actions | MIT | ADR-001 |
| UI | shadcn/ui (CLI 4.24.1, style `radix-nova`), Tailwind CSS, `radix-ui` (unified package), `lucide-react`, `next-themes`, `sonner` | Tailwind 4.3.5; `radix-ui` 1.8.2; `lucide-react` 1.88.0; `next-themes` 0.4.6; `sonner` 2.0.8 (exact pins) | Approved UX mapping. The unified `radix-ui` package is what CLI 4 generates; it is tree-shaken per import, so only the primitives used ship (approved v1.0.5, SEC-04) | MIT / ISC (lucide) | ADR-005 |
| UI helpers (NUT-14, approved v1.0.5) | `class-variance-authority` 0.7.1; **`cn` 0.5.2** (shadcn-ui/cn, MIT, no dependencies, `sideEffects: false`; replaces `clsx` + `tailwind-merge`, which are **not** used); `tw-animate-css` 1.4.0; `@tailwindcss/postcss` 4.3.5 | Exact-pinned | Installed by CLI 4.24.1. `cn` is pre-1.0, so it is configured and wrapped once in `src/lib/utils.ts` (§10 UI rule 2). If it is ever abandoned, swapping back to `clsx` + `extendTailwindMerge` is a one-file change (STD-01, SEC-04) | MIT | ADR-005 |
| UI build-time dev dependency (approved v1.0.5) | `shadcn` 4.24.1 (devDependency) | Exact-pinned | `globals.css` imports `shadcn/tailwind.css` (16 KB of custom variants and keyframes that the generated components rely on); nothing else from the package is loaded. Accepted although it adds about 150 packages to CI and Vercel installs (SEC-04). Lockfile check on 2026-12-05: no package in its tree has an install script, and `npm audit --audit-level=high` reports 0. **Revisit trigger:** a high advisory or an install script in its tree. Then copy `tailwind.css` into `src/styles/` with the CLI version in a header comment, and drop the devDependency. Reviewer-security checks `hasInstallScript` in lockfile diffs for this tree | MIT | ADR-005 |
| Font | Inter via `next/font/google`, weights 400/600/700, `display: swap`, **`preload: false`** | bundled with Next.js | Downloaded at build time and self-hosted from `/_next/static` at runtime: no browser request to Google (NFR-04, §12 row 19). `preload: false` (approved v1.0.5) because Next.js sends the preload as a `Link` response header that repeats the CSP nonce (NUT-11 AC8-11). The font is found through the stylesheet, and swap with the adjusted fallback keeps CLS near zero. If `nfr.yml` Lighthouse shows font-related LCP or CLS misses, revisit. A build needs network access to Google Fonts; fallback if that breaks the build: commit the OFL file and use `next/font/local` | OFL-1.1 | ADR-005 |
| Forms / validation | react-hook-form, Zod, @hookform/resolvers; shadcn `field` (+ `separator`) instead of the empty `form` item (approved v1.0.5, §10 UI rule 1) | 7.92.0 / 4.6.7 / 7.0.12 | Coding standards. Zod runs jitless (§8). Production forms use the project's `zodFormResolver` with a lazily loaded schema; `@hookform/resolvers` is for the `/dev/components` gallery only (v1.0.8, §7 "Form routes") | MIT | — |
| Client data | TanStack Query | 5.x | Abortable live search | MIT | — |
| Strings | next-intl | 4.x | NFR-10 | MIT | — |
| ORM / DB | Prisma ORM + `@prisma/adapter-pg`, PostgreSQL 17 (Neon) with `pg_trgm` | Prisma 7.10 (8.x is RC only) | Mandated; trigram search | Apache-2.0 / PostgreSQL | ADR-001, ADR-003 |
| Auth | Better Auth (+ username plugin), `@node-rs/argon2` | 1.7.x / 2.x | ADR-002 | MIT | ADR-002 |
| Email | Resend SDK (+ outbox adapter) | 6.x | Free tier; REQUIREMENTS §2.3 | MIT | — |
| Errors | `@sentry/nextjs` (Node.js runtime only, §8 "Sentry contract") | 11, exact pin (11.27.0 on 2026-12-15; v1.0.15) | NFR-13 on Hobby; v11 `ExhaustiveDataCollection` turns new SDK data categories into a type error (NFR-04) | MIT. **v1.0.27 (NUT-116 SEC-I3, STD-10):** the 79 transitive packages are 72 MIT, 4 BlueOak-1.0.0, 2 Apache-2.0 and 1 FSL-1.1-Apache-2.0 (`sentry@0.50.0`, Sentry's CLI, pulled in by `@sentry/bundler-plugins`). Accepted for NFR-14: the CLI is a build-time tool that v1.0 never runs (no `withSentryConfig`, S2) and it is not served to users; FSL-1.1 limits competing commercial use only and converts to Apache-2.0 after two years. Re-check if `withSentryConfig` is ever adopted | — |
| Export zip | fflate | 0.8 | Small, streaming | MIT | — |
| Reference converters (dev) | exceljs | 4.4 | Read INDB/IFCT workbooks | MIT | ADR-006 |
| Tests | Vitest (+ coverage-v8), Playwright, @axe-core/playwright, k6 (QA, local/preview) | 5.x / 1.65 / 4.14 | Mandated tooling | MIT / Apache-2.0 / MPL-2.0 (dev only); k6 AGPL-3.0 (external tool, not shipped) | — |
| Test dev dependencies | `@axe-core/playwright` 4.14.1 (NUT-14); `yaml` 2.9.1 (parses workflow files in acceptance tests; accepted at NUT-11 by reviewer-standards); **`pg-connection-string` 2.14.1** (approved v1.0.5, C26 / STD-18: used by `tests/integration/setup.ts` to refuse non-local hosts. It was already installed through `pg` 8.23.1 (same maintainer). Declaring it directly is correct, because importing an undeclared transitive package would be a phantom dependency. Keep it inside `pg`'s range (`^2.14.1`) so the lockfile holds one copy) | as stated, devDependencies, exact-pinned | Accessibility checks (NFR-05); CI workflow assertions; integration-test safety | MPL-2.0 / ISC / MIT (dev only, not shipped) | — |
| Lint / format | ESLint (next, typescript-eslint strict-type-checked, jsx-a11y, import, i18next), Prettier + tailwind plugin, Husky + lint-staged | **ESLint 9.x until `eslint-plugin-import` and `eslint-plugin-jsx-a11y` support 10** (NUT-11 STD-02: `import/order` crashes on 10, `jsx-a11y` 6.10 peers `^9`); others latest | Coding standards §11 requires both plugins; they outweigh the major version | MIT | — |
| Security CI | Gitleaks, Semgrep CE, npm audit, Dependabot | latest | Coding standards §11 | MIT / LGPL (tools, not shipped) | — |

Not adopted for v1.0 (add when a v1.1 story needs it): Recharts (charts), `motion`, a PDF text extractor (IMP-01), Vercel Blob (uploads).
Vulnerability check: `npm audit --audit-level=high` runs in CI on every PR (clean at NUT-11, 2026-12-04).
**Approved temporary exception:** `overrides.effect = 3.22.1` in `package.json` (NUT-11) lifts `prisma` → `@prisma/config`'s
`effect` 3.20.0 past the high ReDoS advisory GHSA-7589-6fvf-x4pw instead of lowering the audit level. Remove it when
Prisma's own dependency reaches ≥ 3.22.1. The ESLint 10 move and this removal are tracked in
[#13](https://github.com/sankumar76/Nutrelia-App/issues/13). Its `style-src-attr` item is decided by ADR-007 (v1.0.5).
Audit for the NUT-14 lockfile (head 2d8960d), run 2026-12-05: `npm audit --audit-level=high` reports 0 vulnerabilities.

**Approved temporary override (v1.0.28, NUT-223 / DEF-042): `prisma` → `mysql2` 3.27.0.** Same policy as `effect`: lift the
transitive package, never lower the audit level or add an exception.

- **Trigger.** GHSA-f763-mv98-7rv9 (high, SQL injection under `NO_BACKSLASH_ESCAPES`) affects `mysql2` ≤ 3.24.6. On
  2026-12-21 one copy of `mysql2` is installed, `mysql2@3.24.4`. It is there because `prisma@7.10.1` depends on it and
  pins it **exactly** (`"mysql2": "3.24.4"`). `better-auth` also declares `mysql2 ^3.0.0` as an **optional peer**, and
  the same hoisted copy satisfies it. That is not a second way to reach vulnerable code: better-auth loads `mysql2`
  only from its unused `test-utils`, and our auth runs on the Prisma adapter with PostgreSQL. The package is
  `devOptional`, so `--omit=dev` does not install it (v1.0.30, SEC-I2 / QLT-I1). npm audit's own fix,
  `prisma@6.19.3`, is a major downgrade and is rejected.
- **Entry.** In `package.json`, next to `effect`:
  `"overrides": { "effect": "3.22.1", "prisma": { "mysql2": "3.27.0" } }`. Scoped, so it changes `mysql2` only below
  `prisma`. The object form does not override `prisma` itself, so the direct-dependency `EOVERRIDE` rule does not apply.
  Exact pin, as with every other dependency. 3.27.0 is the latest stable on 2026-12-21. No stable 3.24.7 exists, so the
  first patched stable is 3.25.0. Every version from 3.25.0 to 3.27.0 declares the same dependencies.
- **Why it is safe outside Prisma's pin.** `mysql2` is never loaded for our PostgreSQL datasource. In
  `node_modules/prisma/build/cli.js` its only use is a lazy `await import("mysql2/promise")` inside the Studio executor
  map's `mysql` entry (`postgres`/`postgresql` use the `postgres` package). `@prisma/client` and `@prisma/adapter-pg`
  contain no reference to it, and `prisma` is a devDependency, so it is not in the server bundle. The only code that
  could run the new version is `prisma studio` against a MySQL URL, which this project never does.
- **Bump instead? No.** No stable Prisma above 7.10.1 exists (`latest` is `8.0.0-rc.45`, which moves to
  `mysql2` 3.26.1). The move to 8.x is a separate, planned upgrade.
- **Expected lockfile diff.** Only the `node_modules/mysql2` entry (version, `resolved`, `integrity`, its dependency
  list) changes, and `node_modules/named-placeholders` is removed (3.25+ dropped it; nothing else uses it). The
  installed `sql-escaper` 1.10.3 and `lru.min` 1.1.5 already meet the new ranges. Any other changed package means the
  lockfile was regenerated too broadly; redo it.
- **Verification (developer, NUT-223).** (1) `npm install` after the edit, then a clean `npm ci` passes;
  (2) `npm ls mysql2` shows one installed copy, `mysql2@3.27.0`, listed under two edges: `deduped` under `prisma` and
  `overridden` under `better-auth`'s optional peer. npm prints the label on whichever edge it lists first, so the
  label's position does not matter. The pass condition is one copy, at 3.27.0, and no other `mysql2` version in the tree
  (v1.0.30, SEC-I2 / QLT-I1); (3) `npm audit --audit-level=high` exits 0;
  (4) `git diff package-lock.json` is limited as above; (5) `npx prisma validate`, `npx prisma generate` and
  `npm run db:drift` pass; (6) `npm run build`, `npm run lint`, `npx tsc --noEmit`; (7) `npm test`, including the
  PostgreSQL integration tests (they use `@prisma/adapter-pg` through `getDb()`); (8) CI green on the PR, including
  the `npm audit` step.
- **Removal trigger.** Remove the `prisma` key when the `prisma` version in use declares `mysql2` ≥ 3.25.0. Check it at
  every Prisma bump with `npm view prisma@<version> dependencies.mysql2`. Tracked in
  [#13](https://github.com/sankumar76/Nutrelia-App/issues/13) with the `effect` removal.

## 12. UX reconciliation (approved UX is binding; feasibility and v1.0 effects)

| # | UX item | Architecture answer |
|---|---------|---------------------|
| 1 | Live search: counts per source and tab, request cancellation on 300 ms debounce, state in URL (UX §11 issues) | Feasible: `GET /api/foods/search` returns `countsBySource`, `countsByTab`; TanStack Query aborts stale requests; `q`, `tab`, `source`, `meal` in `searchParams` (`router.replace`) |
| 2 | Rows recompute from Servings / Serving size without a round trip (round 4) | Feasible: `FoodRow` carries base nutrients + units; `lib/nutrition` runs in the browser, same code as the server |
| 3 | Quick-add returns an Undo token (round 4) | Client-generated entry UUIDs; `addEntries` is idempotent; Undo = `undoAdd(ids)` within 5 s |
| 4 | External sources 3 s timeout with partial results (Q9, NFR-02) | v1.1 (FDB-16). v1.0 searches local tiers only; the response's `sources[].status` and the notice UI are built now so v1.1 needs no UI change |
| 5 | Calendar drill-down on a bottom sheet (CAL-02); date navigation split across sprints | CAL-02/03/04 are v1.1. One `DateNav` component (`src/components/diary/date-nav`) grows in place, with no rework: **S2** LOG-01 serves `/diary/[date]` (today by default, other days by URL only, no controls). **S5** LOG-03 adds previous/next arrows, Today and a basic picker: shadcn Calendar (react-day-picker) in a Popover, writing the URL. **S8** CAL-01/05/06 complete it: opens on today, Today button and arrows inside the picker, keyboard grid, bottom Sheet on phone. Drill-down (v1.1) later wraps the same component. The release plan's S2 "date arrows / SCR-11 picker" text is stale (C10 (c), PM) |
| 6 | Offline read-only diary (PWA-02) | v1.1; RSC diary page and static assets allow a service worker later without change |
| 7 | 30-day deletion grace, banner, "hidden from friends" (Q13, Q25) | `app_user.status` + `deletion_scheduled_for`; daily purge job; banner on the first signed-in screen. Friends filter on status in v1.1 |
| 8 | Recipe totals from ingredients, past days unchanged (Q27) | v1.1: `kind = RECIPE` + `recipe_ingredient`; diary snapshots never change (ADR-003) |
| 9 | Admin merge repoints entries, audit before/after, bulk preview without writing | v1.1: `status = MERGED` + `merged_into_id`, repoint `diary_entry.food_id`, `audit_log` JSONB; bulk preview validated in memory, nothing written until confirm |
| 10 | **Home (SCR-08 Dashboard) is v1.1 (DASH-01)** | v1.0 signed-in landing is the Diary for today (`/diary` → `/diary/<today>`). The deletion banner (SCR-31) and first-time hint show on the Diary. Needs UX/PO acknowledgement (§16) |
| 11 | **Bottom bar Home / Diary / Activity / Foods / More (Q2)** with Home and Activity deferred | ASSUMPTION A-ARCH-04: v1.0 bar shows **Diary, Foods, More** (More = Settings, Log out); sidebar shows Track: Diary; Foods: My Foods. Tabs appear as their features ship (§16) |
| 12 | Upload limits A-04 (MFP 20 MB) and A-25 (bulk 5 MB) | Exceed Vercel's 4.5 MB request body limit. v1.1 must upload directly from the browser to object storage (e.g. Vercel Blob client upload) and parse server-side from there; flagged to PM/UX (§16) |
| 13 | Add food tabs All / Recent / Frequent / My Foods / Meals / Recipes | v1.0 shows **All** and **My Foods** only (Recent/Frequent LOG-05, Meals, Recipes FDB-12 are v1.1; LOG-19 Select several v1.1). Source filter lists Personal, INDB, IFCT 2017 |
| 14 | Profile photo on SCR-20 (JPG/PNG 2 MB, "shown to friends") | Needs file storage and is only seen by friends (v1.1). ASSUMPTION A-ARCH-05: initials avatar in v1.0; photo with SHR in v1.1 (§16, PROF-05 fit criterion) |
| 15 | Settings > Diary column chooser (LOG-UI-02) | v1.1; v1.0 uses the fixed default 7 columns from `config/diary-columns.ts` (a `diary_preferences` table later) |
| 16 | Meal chooser time-of-day highlight (A-19, A-21) | Uses `profile.time_zone`; totals from `/api/diary/{date}/meals`; rows usable before totals load |
| 17 | Unverified user banner and disabled Add food (SCR-09, SCR-28) | UI state from session; server rejects diary writes with `EMAIL_UNVERIFIED` |
| 18 | Undo toast pauses on hover/focus (A-07) | sonner toast with a custom 5 s timer that pauses; soft delete makes server-side Undo safe |
| 19 | Fonts (Inter) and no third-party calls before consent | `next/font` self-hosts Inter at build |
| 20 | Every v1.0 screen has a technical home | SCR-02/03/04/05 → C02; SCR-06/07 → C04/C05 (TGT-07 banner on SCR-06 step 3, SCR-07, SCR-20 Profile); SCR-09/11/28 → C11 (SCR-28 meal chooser, LOG-20, in S9); SCR-10/13 → C08/C09/C10/C11; SCR-14/15 → C06; SCR-20 (Profile, Security, My data) and SCR-21 Targets tab → C04/C05/C02/C03; SCR-24 → C01; SCR-27 More → C01; SCR-31 → C03; privacy/terms/attributions (no SCR id) → C03/C07 |

## 13. Test strategy

| Level | Scope | Tooling | Where / when | Data |
|-------|-------|---------|--------------|------|
| Unit | `lib/*`: parser (every REQ §6.2 form, units, fractions, issues), nutrition scaling/conversion (≤ 0.5 kcal), targets (golden reference profiles, floors, percent mode, TGT-07 safety rule and its BMI threshold edges), `toTitleCase` (UI-CAP-01/03 in S2; joiner, all-caps, apostrophe and hyphen cases for UI-CAP-02 in S9), Zod contracts | Vitest (+ bench for parser) | Every PR; ≥ 80% line coverage on `src/lib/**` (NFR-09) | Inline literals, builders |
| Integration | Repositories and services against real Postgres: cross-user access test **per repository function** (NFR-03), tier order and stop rule, idempotent `addEntries`, snapshot immutability, reference read-only trigger, seed idempotency, auth flows (throttle, expiry, revocation), purge job | Vitest + Prisma on a Postgres 17 service container (no DB mocks) | Every PR | Factories in `tests/factories`, synthetic only |
| End-to-end | Story journeys per AC; v1.0 regression journey (NFR-09, PRD v0.5): register → verify (outbox) → onboarding → free-text log `Chapathi 2, Dal 1 cup` → edit or delete with Undo → export; Copy yesterday (S9) and the meal chooser (S9) as separate specs; deletion with date manipulation | Playwright (Chromium on PRs; + Firefox, WebKit on pushes to `master`), `@axe-core/playwright` at 360 and 1440 px, viewport matrix | CI against a local production build and an ephemeral Postgres service container (never the hosted preview); QA re-runs the review-package steps on a local build of the named `master` commit | `prisma/seed/preview.ts` + per-test factories; outbox email |
| Non-functional | NFR-01 Lighthouse CI and k6 (20 / 50 VUs at 20,000 synthetic foods); NFR-11 server-timing + phrase suite (≥ 100 synthetic meals / ≥ 300 items, ≥ 95% of meals correct, D-006, A-09) + timed walkthrough (median ≤ 20 s); ZAP baseline (before G8); NFR-08 backup round trip (self-test, from S6) and restore drill (H6c, S8) | Lighthouse CI, k6, ZAP; `ops/backup/*.sh` | `nfr.yml` dispatched by QA once per sprint against a local production build (§9.2); `backup.yml` `selftest` on PRs that change the backup files; the drill report goes into the QA drill record (§9.7) | Synthetic 20k-row food generator; synthetic seed and a throwaway `age` key for the self-test |
| Static / security | Prettier, ESLint (a11y, i18n, import boundaries), `tsc`, drift check, Gitleaks, npm audit, Semgrep | CLI in CI | Every PR | — |

**Test data rules (D-005):** fixtures, seeds and factories are synthetic; emails use `example.test`; no real names,
diaries, MyFitnessPal exports or licence-restricted reference files in the repo or CI until the licence evidence is on
record (D-010, H4). A seed-data scan test fails on any other email domain. Time-dependent rules (token expiry, deletion purge) are
tested by moving stored timestamps, not by sleeping. **e2e stays secret-free and synthetic (SEC-09, 2026-12-04):** the
repository is public, so anyone signed in to GitHub can download the Playwright report and traces (network, DOM,
typed input) uploaded on failure. The `e2e` job and `nfr.yml` therefore receive no repository secret and no hosted
credential (for example no `PREVIEW_DEMO_PASSWORD`), and use only synthetic seed and factory data. If a story ever
needs a credential in a browser test, it must turn off trace, video and screenshots for that spec and drop the artifact
upload for that job, with reviewer-security approval in the PR. **Hosted-only variables (v1.0.47, D-093 (4),
DEF-050):** any code that reads a `VERCEL_*` system variable, directly, through `getEnv()` or through a value derived
from one, has a local test (unit or integration) that sets **every** `VERCEL_*` variable that code can see to a
**distinct** placeholder (one `*.example.test` host per `*_URL` variable, a fixed fake value for the others; never a
real host) and asserts which one the output uses and that the others appear nowhere in it. It also has a row with the
chosen variable absent. A test that sets one variable only, or two to the same value, does not meet the rule. QA lists
these rows in the story's test cases; reviewer-quality checks them on the diff and raises a missing row as Major.
Behaviour that still cannot be proved locally is named in the story as a hosted check for Santhosh (as P-13 is) before
the story gate, never left implicit. **Environments:** local Docker Postgres and CI service
container for all automated tests; the hosted preview is for Santhosh's manual review only (no agent access). **Pipeline:** §9.2. **CI time budget (v1.0.13):**
§9.2. Every CI job stays at or under 60% of its `timeout-minutes` (e2e 12 min). Growth is absorbed by sharding each
engine, never by removing tests. QA reports the per-engine figures and a next-sprint forecast in each sprint
regression, and reviewer-performance projects them at each story gate. **All-engine QA evidence (v1.0.25, D-055
(3)):** for a UI story's QA ACCEPT, the Firefox and WebKit evidence is the full default e2e suite run **locally** on
all three engines under the build lock (D-022 (1), D-024 (7), D-052); PR CI on the exact head counts as the Chromium
leg only (D-052 (3)). D-054 (GitHub Actions runs as Firefox and WebKit evidence, `e2e-all` label, `labeled` trigger)
was **withdrawn** by D-055 and is not in force; no such trigger or label is added to `ci.yml`. The `master` push run on
all three engines (§9.2) stays the post-merge regression signal (M4 in gate rulings), not story evidence. **Coverage targets:** `lib/` ≥ 80% lines (gate); changed code ≥ 80%
(review); every AC has at least one automated test; every repository function has a cross-user test.

## 14. Coverage matrix (v1.0: 59 FRs in S1-S9, 8.5 enabler stories, 20 NFRs)

Each FR carries the sprint in which PRD v0.5 §4 completes it. Moved since v0.2: AUTH-05 → S4, LOG-03 → S5, CAL-01/05/06 → S8;
S9 holds LOG-20, LOG-15, LOG-UI-09, UI-CAP-02 (D-011). New: TGT-07 (D-007).

| Requirement (sprint) | Component(s) | Notes |
|----------------------|--------------|-------|
| DS-01 (S1) | C01 | ADR-005 tokens, shell, 4 widths |
| AUTH-01 (S1), AUTH-02 (S1), AUTH-10 (S1), AUTH-11 (S1), PROF-04 (S1), AUTH-03 (S2), AUTH-04 (S2), AUTH-06 (S2), AUTH-12 (S2), PROF-03 (S2), AUTH-05 (S4) | C02 (+ C14 email; C15 throttle; C04 for the AUTH-01 wizard) | ADR-002; disclaimer and 18+ gate on register, nothing stored under 18. AUTH-05 (S4) revokes other sessions from the SCR-20 Security tab |
| AUTH-09 (S8) | C03, C16 | Export stream; 30-day grace; purge job |
| PROF-01 (S2), PROF-05 (S3) | C04 (+ C05 BMI calc in `lib/targets`) | Photo deferred (A-ARCH-05). The PROF-01 BMI function is reused by TGT-07 |
| TGT-01 (S3), TGT-02 (S3), TGT-05 (S3), TGT-06 (S3) | C05 | Constants only in `config/nutrition-guidelines.ts` |
| TGT-07 (S3) | C05 (`lib/targets/safety.ts`, enforced in the profile and target actions), C04 (disabled Lose option, banner) | **Config threshold `TARGET_SAFETY.lowBmiThreshold = 18.5`** in `config/nutrition-guidelines.ts` (PRD A-02; dietitian may change it, D-008). Server refuses LOSE (`GOAL_LOSE_BLOCKED`); maintenance targets; A-ARCH-09. §4 "TGT-07 safety rule" |
| UI-CAP-01 (S2), UI-CAP-03 (S2), UI-CAP-02 (S9) | C13 | One `toTitleCase()`, applied on save; S9 extends its rules and tests, no new call sites |
| FDB-01 (S4), FDB-02 (S4), FDB-03 (S4), FDB-04 (S4), FDB-09 (S4), FDB-13 (S4), FDB-11 (S5) | C06, C12 | ADR-003 |
| FDB-08 (S5) | C07, C08 | ADR-006; synthetic reference CSV until H4 licence evidence |
| LOG-17 (S5) | C08, C11 | Live search page (SCR-10/13) |
| LOG-07 (S6) | C09 | ADR-004; includes the D-006 tuning story |
| LOG-08 (S6), LOG-09 (S6), LOG-11 (S6) | C10 | ADR-004 |
| LOG-12 (S5) | C12 | Shared browser/server |
| LOG-01 (S2), LOG-03 (S5), LOG-18 (S5), LOG-02 (S7), LOG-04 (S7), LOG-10 (S7), LOG-13 (S7), LOG-15 (S9), LOG-20 (S9) | C11 | LOG-02 Exercise = 0 until v1.1. LOG-03 date controls: §12 row 5. LOG-18 creates the full `diary_entry` snapshot (§5.3, C12). LOG-20 meal chooser uses `/api/diary/{date}/meals` |
| CAL-01 (S8), CAL-05 (S8), CAL-06 (S8) | C11 (+ C01 Calendar) | Completes the S5 `DateNav` (§12 row 5) |
| LOG-SRC-01 (S8), LOG-SRC-04 (S8) | C11 (+ ADR-003 snapshot) | Source path stored per entry from S5 (§5.3) |
| LOG-UI-01 (S5), LOG-UI-03 (S7), LOG-UI-04 (S7), LOG-UI-05 (S7), LOG-UI-07 (S7), LOG-UI-08 (S7), LOG-UI-13 (S8), LOG-UI-09 (S9) | C11, C01 | Fixed 7 columns (§12 row 15). LOG-UI-09 ring and bars use `motion-safe:` (NFR-05) |
| NFR-01 … NFR-20 | §7 (one row each) | Each with tactic and verification |

| Enabler stories (release plan §3) | Component / section |
|-----------------------------------|---------------------|
| S1 (3): repo scaffold and CI; Prisma and Neon (`vercel-build`); email config | §9.2 `ci.yml`, §10; §5.3, ADR-001; C14 |
| S2 (3): observability (incl. `/dev/fail` and `global-error.tsx`, #45); consent notice and privacy policy draft; constants summary for the dietitian | C15, §9.3, §8 error surfaces; C02 + `(legal)` routes; C05 config (incl. TGT-07 threshold) |
| S3 (0.5): INDB/IFCT licence and attribution record | C07, ADR-006, `data/reference/README.md`, issue #4 |
| S6 (+0.5, proposed in v1.0.1, pending product-owner and scrum-master): daily encrypted backup job and restore tooling | `backup.yml`, `ops/backup/` (§9.7), NFR-08, NFR-17 |
| S8 (2): restore drill record (from the H6c report) and e2e/release package; attribution and privacy pages | §9.7, NFR-08; `(legal)` routes, C07 |

Count check (script, 2026-12-03): PRD v0.5 §4 rows marked `v1.0 · S<n>` = **59** (S1 6, S2 9, S3 6, S4 7, S5 7, S6 4, S7 9,
S8 7, S9 4). Rows above: 1 + 11 + 1 + 2 + 4 + 1 + 3 + 7 + 1 + 1 + 1 + 3 + 1 + 9 + 3 + 2 + 8 = **59**. Missing 0, extra 0;
the sprint in every cell matches the PRD.

## 15. Technical risks and debt

| Risk / debt | Impact | Mitigation | Addressed by |
|-------------|--------|------------|--------------|
| Database session zone not UTC (v1.0.14, C41; DEF-015, #61) | Every query-builder `timestamptz` write and filter shifts: wrong session and token expiry, wrong throttle windows, wrong purges | Migration sets the database default to UTC; integration test through `getDb()` plus a `pg_db_role_setting` check; no code changes the zone (config guard); `restore.sh` re-applies it and `verify.sh` checks it (§5.3, §9.7) | STORY-01.12 C41 enabler (migration, test, guard; on `master` before the NUT-97 story gate and NUT-98 T4, D-039 (4)), NUT-98 (outbox `DELETE` back to the query builder), STORY-13.03 S6 backup enabler (restore steps); [#61](https://github.com/sankumar76/Nutrelia-App/issues/61) |
| **Production Branch not reliably `release` (v1.0.35, D-034, D-073; RISK-025).** Found off `release` on 2026-12-15 and 2026-12-22; the setting is outside the app's view | A fork sync or Redeploy builds Production; if the guard is bypassed or weakened, or `release` (locked at `23556ab`, D-079) is pushed, a public Production deployment serves preview code outside Vercel Authentication (HS-4, HS-6) and a build may migrate the Production-scoped database | Fail-closed `vercel-build` guard (NUT-12 AC-4); Neon on Preview only (v1.0.42, D-083; Production-scoped until 2026-12-27, C117); standing pre-sync check and log recognition rule (§9.5 "Production Branch: observations and the pre-sync check"); C112 | Santhosh (setting, pre-sync check, C112); master (HS-4); RISK-025 |
| Neon free compute (100 CU-h) suspends the DB at ~30–50 DAU (§9.4) | Outage until month end once real users arrive | Triggers in §9.4; move to Launch before inviting > 30 users | Santhosh at launch planning; RISK-003; [#2](https://github.com/sankumar76/Nutrelia-App/issues/2) |
| GitHub Actions minutes (2,000/month on a private Free repo) vs ~80.5 stories with 3+ CI runs each | CI stops mid-sprint | `pull_request`-only triggers, path filters, cancel-in-progress, Chromium-only e2e on PRs, caching; watch usage weekly | S1 setup enabler; RISK-014; [#3](https://github.com/sankumar76/Nutrelia-App/issues/3). **Update 2026-12-04:** the repository is **public** (`gh api`, NUT-11 security review), and standard GitHub-hosted runners are free for public repositories, so the 2,000-minute cap does not bind while it stays public. Keep the mitigations (they also shorten feedback); master to decide whether RISK-014 / #3 is lowered. Public visibility also makes CI artifacts and `docs/` readable by anyone (§13 SEC-09 rule). **Update 2026-12-15 (v1.0.13, #88):** the binding limit is now job wall time, not minutes. Firefox e2e took 16m17s of 20 min (run 49495335035) and would be killed after about 3 more stories. The §9.2 "CI time budget" sets bands (Warn above 60%, Act above 70% of `timeout-minutes`) and per-engine sharding as the response, with the "CI e2e sharding (PRF-02)" enabler due before the first Sprint 2 story that adds e2e tests merges |
| e2e setup depends on the Ubuntu mirror (v1.0.31; NUT-225 PRF-03, D-070 (3)) | One slow mirror route made a setup step take 13m21s; the job ended 15 s before the 20 min kill. On a push to `master` that is a red `master` with no code change | §9.2 "Setup-step bound": two setup steps of 5 min each with one retry inside, a `.deb` package cache with an exact key, the job timeout kept at 20 min; an interim infrastructure-failure rule until it lands; fallback to the Playwright container image (with an ADR) on the stated trigger | C109 chore, developer, before the first Sprint 3 story merges, at the latest Wed 30 Dec 2026; RISK-018; [#156](https://github.com/sankumar76/Nutrelia-App/issues/156) |
| IFCT 2017 / INDB licence not evidenced (§9.6) | FDB-08 cannot use real data; launch exposure | Synthetic reference data until H4 evidence is on record; ADR-006 licence gate; S3 licence-record enabler | Santhosh (H4, by 22 Dec); RISK-005; [#4](https://github.com/sankumar76/Nutrelia-App/issues/4) |
| Parser target ≥ 95% of meals (D-006) not reached after S6 tuning | GOAL-01 not met at G8 | Thresholds in config, aliases (S5), match memory; "please choose" / "not found" count as correct when right; ADR-004 re-open trigger | S6 LOG-07 tuning story; RISK-013 |
| S9 is the only slack (3 stories, 16–19 Jan) | Late architecture work (restore drill, ZAP, release regression) competes with the S9 FRs | The backup job is built in S6 (§9.7); H6a is due by 6 Jan, so the drill (H6c) runs on 12 or 13 Jan with a retry possible until 15 Jan; the restore drill and the `nfr.yml` ZAP run stay in S8, not S9 | scrum-master plan; C8 re-forecast 17 Dec; consistency report F-04 |
| A scheduled backup run is delayed or dropped by GitHub, or fails | RPO gap | Twice-daily schedule (one missed run still keeps the gap ≤ 24 h); failure email to Santhosh; Santhosh checks Actions → backup at each review (§9.5 action 6); the drill report lists the largest gap | Santhosh; S6 enabler |
| Backup private key lost | Backups cannot be read | Two copies (password manager plus one offline); the drill proves the key works | Santhosh (H6a) |
| A restore loses deletion requests made after the dump | Privacy: an account the user asked to delete stays active | Purge rerun in the runbook covers completed purges; the ≤ 12 h gap is accepted for invite-only v1.0; before public launch, keep a deletion-request ledger outside the database | Before launch |
| Better Auth is a young library (ADR-002) | Security fixes or breaking changes | Pin version, Dependabot, reviewer-security per auth story | EPIC-02 stories |
| Cold start after 5 min idle (Neon + function) | First request ~1–2 s slower | Excluded from NFR-01/11 by definition; tracked separately (≤ 3 s) | QA measurement each sprint |
| 1-min uptime monitoring (NFR-08) not available on common free monitors (typically 3–5 min) | Measurement method gap | Use the finest free interval; availability still measurable | PM, C10 (b) |
| No automated measurement against the hosted preview (fork + Vercel Authentication; agents have no hosting access) | NFR-01/12 numbers come from a local build, not from Vercel + Neon | Same region keeps DB latency to a few ms; cold starts are excluded by definition; Santhosh reads the Neon usage figure at each review; optional manual Lighthouse run in Chrome on the preview | QA report per sprint |
| Fork flow: preview reflects `master` at sync time, not a frozen sprint cut | The review may include early next-sprint stories | Review package names the commit and lists "also included" stories; all have passed their story gate | orchestrator / product-owner per review |
| Sentry alert is a count threshold, not "5xx > 2%" (A-ARCH-03) | Weaker alert semantics on Hobby | Revisit with Vercel Pro log drains | Before launch |
| Sonner style-nonce bridge depends on import order (v1.0.5, §8) | If `sonner` is evaluated before `begin.ts` (for example after a direct import elsewhere), its `<style>` is blocked and toasts lose their layout | `no-restricted-imports` allows `sonner` only in `ui/sonner.tsx` (NUT-14); the e2e CSP console check on `/` fails on any violation; remove the bridge when Sonner supports a nonce | developer (NUT-14 lint rule); Dependabot PRs for `sonner` must pass e2e |
| `style-src-attr 'unsafe-inline'` (ADR-007) | Style attributes are no longer a second line of defence after an HTML-injection bug. The residual is UI redressing only: no script, no cross-origin `url()` | React escaping, no `dangerouslySetInnerHTML`, `img-src` / `font-src` / `connect-src` stay `'self'`; `style` props never carry user or database text (Major finding) | reviewer-security per story |
| JS budget creep (NUT-14 PRF-01; updated v1.0.8) | The floor shared by every route is 170.34 KiB of 200 (NUT-17 head 24202b9), so a route has about 30 KiB for its own code. `/register` was 225.35 KiB before the lazy-schema rule | Measurement in §7; lazy form schemas (§7 "Form routes"); compiled `cn` tables cut the floor by about 19 KiB; CI check with the Zod-in-first-load assertion | [#35](https://github.com/sankumar76/Nutrelia-App/issues/35) (first S2 enabler); [#47](https://github.com/sankumar76/Nutrelia-App/issues/47) (before the first S2 Diary client-code story) |
| Preview test mailbox readable after Vercel's perimeter is passed (NUT-13 SEC-PM-01, Major from STORY-02.03; RISK-020) | Takeover of preview accounts through live reset links; real addresses exposed | C45 synthetic recipients only, C46 `DEV_PAGES_KEY` gate, C42 retention and backup exclusion, C47 checklist line; HS-1 to HS-3 (§8, v1.0.9) | EPIC-02 "Preview outbox hardening" enabler before STORY-02.03; [#67](https://github.com/sankumar76/Nutrelia-App/issues/67), [#68](https://github.com/sankumar76/Nutrelia-App/issues/68), [#61](https://github.com/sankumar76/Nutrelia-App/issues/61) |
| Registration not throttled until S2 (NUT-17 SEC-01, Major accepted under D-013) | Argon2 CPU and memory exhaustion, Neon storage fill, User ID or email squatting | Sign-up throttle (§8, v1.0.9) with AUTH-06; preview behind Vercel Authentication until both merge | product-owner places it in S2 (STORY-02.05 or its own story). **Closed v1.0.25:** built in NUT-97; C48 / HS-5 lifted at NUT-97 M4 and RISK-021 closed (D-056 (1)). The perimeter stays for sign-up under HS-6 (sign-up griefing row below) |
| Targeted lockout of a known account (OQ-ARCH-15 residual; **corrected v1.0.16, NUT-118 SEC-01**; the v1.0.15 "5 or more IPs" wording was wrong). `LOGIN` `IP` and `ACCOUNT` limits are equal (5 per 15 min), so **one IP** keeps one known account's login locked indefinitely: 5 wrong passwords per window, repeated as the rows age out together, and the victim's own refused attempts extend the lock. `RESET_REQUEST` (5 per hour per `IP` and per `EMAIL`) lets the same IP block the "Reset my password" way out (NUT-118 AC-B). k IPs, or k IPv6 /64s (a host often holds a /56 = 256 or a /48 = 65,536 of them), lock k accounts. From the NUT-97 merge until NUT-118 AC-D is on `master`, one IP can do this to **any number** of known accounts; the `IP` short-circuit (AC-D) only stops one IP from locking more than one account per window (D-040 (1)) | The victim cannot log in or request a reset while the attack lasts | **Accepted only while every deployment that runs login or reset is behind Vercel Authentication** (Standard Protection, D-031): no outside party can reach `/login` or `/forgot-password`. **Pre-launch design option (SEC-01 (3); product-owner decides, an AUTH-06 interpretation; not a condition for STORY-02.04):** replace the single `ACCOUNT` key with an `ACCOUNT_IP` pair key (account id plus IP or IPv6 /64, 5 per 15 min) and add a per-account key across all IPs with a higher limit (config, for example 20 per 15 min); optionally a completed password reset starts a fresh account window. Cost: new `key_type` values (an enum migration), no new table. **v1.0.25 (C91):** whatever the product-owner chooses, it is built inside the §8 "Login lockout redesign (C72 with SEC-12)": every account-derived key (the `ACCOUNT_IP` pair key and the cross-IP key included) is **silent**, never `RATE_LIMITED`; a completed reset clears the silent rows only (OQ-C93-1, §8 rule 6) | **Re-review trigger HS-6 (D-040 (3), amended by D-056 (3)):** before any deployment that runs login, reset request **or sign-up** becomes reachable without Vercel Authentication, including the production domain (the HS-4 lift, §9.5), a Shareable Link, an Exception or protection off; not "before public launch" (reviewer-security re-reviews, master re-rules; product-owner decides the pair-key option). Accepted by master in D-040; RISK-022; C71 (wording), C72 (re-review, pair-key decision before the Sprint 3 plan is Ready) |
| **SEC-12 (v1.0.25, D-057; supersedes NUT-118 SEC-08, Info): cross-spelling enumeration oracle, Minor (CWE-204).** A real account's `ACCOUNT` key is shared by its email and its User ID; an unknown identifier's key covers one spelling. From 2 origins (2 IPs or 2 IPv6 /64s), an attacker with an (email, User ID) pair sees `RATE_LIMITED` for the second spelling only if the pair is one account (5 + 1, or the 3 + 3 alternating variant). A yes proves that the email is registered. One IP stays masked by its own `IP` key. After NUT-117 closes the sign-up email oracle, this is the cheapest existence check left | Confidentiality: confirms that an email is registered on a health-diary service and links it to a User ID; each positive test also locks the victim for 15 min. No takeover, no data read, brute-force bound unchanged | **Accepted only while HS-6 holds** (D-057 (2), D-040 (2) basis: Vercel Authentication, synthetic data, nothing in production). **Hard expiry: becomes Major and blocks if still open at the earlier of any HS-6 trigger and the G8 decision**, so the fix is v1.0 work. Fix: §8 "Login lockout redesign (C72 with SEC-12)" (visible lock per spelling, silent per-account cap with one `hash` and a decoy row, no account-derived key ever answers `RATE_LIMITED`); proof T-ENUM-1..6. Now: QA characterisation test T-ENUM-2, marked to flip (C90) | solution-architect (design, C91, this version); product-owner (AC-3 wording and backlog item before the Sprint 3 plan is Ready, C92; re-check at the NUT-117 gate); ux-expert (SCR-04 copy, C93, done in ux-spec 0.9.13 4.7.4); reviewer-security (re-check at the NUT-117 gate, C94); master (C72 (a) HS-6 re-review list); RISK-022 |
| **#167 sign-up existence residual (v1.0.44; [GitHub #167](https://github.com/sankumar76/Nutrelia-App/issues/167); `docs/06-reviews/NUT-117/pre-review-167-security.md` SEC-01): two-step enumeration oracle through the User ID, Minor (CWE-204).** After NUT-117 the sign-up answer is the same for a new and a registered email (AC-1). A new email creates an account under the chosen User ID; a registered email creates nothing and leaves the User ID free. A second sign-up with that User ID answers `username_taken` only if the first created an account, and a log-in with that User ID and the chosen password succeeds only then (OQ-1 lets an unverified user sign in). Pre-existing: on `master` the sign-up answer already differs in one request (F-14, D-013); NUT-117 turns that into this throttled two-request oracle | Confidentiality: confirms that an email is registered on a health-diary service (same impact as SEC-12). A "new email" probe also leaves an unverified account with the attacker's password on that email until it is reset or purged (SEC-02, C76). No takeover of an existing account, no data read | **Accepted as a residual while every hosted deployment stays behind Vercel Authentication (HS-6)** (reviewer-security option C; master records the acceptance), on the SEC-12 basis: synthetic data, nothing in production. Bounded by the sign-up throttle (10/h per IP, 5/h per email, 5/h per User ID) and the hosted `GLOBAL` cap of 30 created accounts a day; every "not registered" answer creates a real account and mails a link, so the probe is noisy. Unlike SEC-12 it has **no hard Major expiry**: no complete fix exists inside OQ-1. A full fix (User ID reservation plus no working credential before the mailbox is proven) reverses OQ-1 and is a product decision. Library logging stays disabled (`logger: { disabled: true }`, SEC-04) | **Re-review at G8 or when HS-6 changes** (D-040 (3) as amended by D-056 (3); reviewer-security re-reviews, master re-rules). Follow-up story (notice mail or the OQ-1 reversal): **product-owner decides**, not ruled here. C76 (7-day deletion of never-verified accounts, PRD v0.15) shortens how long a probe's account holds an email or User ID (§5.2). QA characterisation test from the pre-review, marked to flip if the full fix is chosen |
| **Sign-up griefing (v1.0.25, C88, D-056 (3); NUT-97 SEC-05).** The sign-up throttle (§8) refuses for 60 min any email or User ID that reached 5 attempts (`EMAIL` / `USERNAME` keys), whoever made them, and on hosted environments the `GLOBAL` key refuses **all** sign-ups for 24 h once 30 valid sign-ups were made in a day (for example 3 IPs × 10) | Availability only: a chosen person cannot register with their email or User ID for an hour; nobody can register for a day. No read, no takeover, invite-only v1.0 | **Accepted for v1.0 only while every deployment that runs sign-up is reachable only through Vercel Authentication**, on the same basis as RISK-022 (availability only, invite-only D-010, synthetic data D-005). No code change (D-039 (1)). The values are config (`src/config/rate-limits.ts`, A-ARCH-13). Inputs for the HS-6 re-review: a Vercel WAF rate rule on `POST /register`, alerting on `auth.signup.throttled` volume by `key_type`, and the purge-on-write row growth (PRF-04, D-056 (4)) | **HS-6** (D-040 (3) as amended by D-056 (3)): the trigger and the re-review scope read "login, reset request **or sign-up**". Reviewer-security re-reviews, master re-rules. RISK-022 carries these items. C88 |
| Throttle and outbox rows on the preview are never purged by the daily job (Vercel cron runs on production only) | `auth_attempt` and `email_outbox` grow; old links linger | Purge on write for both tables; read filter on the outbox (§8, v1.0.9) | The S2 throttle story and the hardening story |
| Debt: fixed diary columns, no Dashboard, local-only search, no no-match counter in v1.0 | Planned v1.1 work | Extension points in §5.1 | v1.1 backlog |
| Bad Diary day 404 relies on the undocumented status of a `NextResponse.next()` answer (v1.0.46, NUT-153 AC-9) | On Vercel the bad-date page may answer 200 (soft 404, `noindex`, no data); CI (`next start`) cannot show it | Closed `/dev/*` pages use the documented rewrite instead (C40 not affected); two owner checks on the preview and a recorded fallback (§8 "Error surfaces", "Closed pages" rule 2) | Santhosh (H6b, Wed 13 Jan); product-owner (fallback); [#178](https://github.com/sankumar76/Nutrelia-App/issues/178) |

## 16. Open questions, assumptions, issues for other roles

**Assumptions:** A-ARCH-01 IFCT rows may come from INDB's IFCT-sourced items if no separate table is supplied ·
A-ARCH-02 Neon region Singapore unless Mumbai is offered · A-ARCH-03 Sentry count-based alert stands in for "5xx > 2%" ·
A-ARCH-04 v1.0 bottom bar = Diary, Foods, More · A-ARCH-05 no profile photo in v1.0 (initials avatar) ·
A-ARCH-06 Santhosh's GitHub account is on the Free plan (2,000 Actions minutes) · A-ARCH-07 no production deployment in
v1.0 (v1.0.40, D-079: `release` exists on the fork at `23556ab`, locked. It is never pushed to, synced, merged into,
renamed, deleted or Promoted, and it is not built READY in Production until G8 GO and the delivery lead's approval;
Neon is connected to **Preview only**, v1.0.42, D-083 SEC-07. Record correction, C117: the connection was Production and
Preview from setup, the integration's default, until 2026-12-27, the day Part 1 was reported; QA recorded the step 8 Pass that day, C114) · A-ARCH-08 Resend
accepts its `delivered+<label>@resend.dev` test recipients from the shared `onboarding@resend.dev` sender without a verified
domain; if not, NFR-16 is measured once Santhosh verifies a domain, and the preview keeps using `/dev/outbox` ·
A-ARCH-09 while TGT-07 applies, custom calories (TGT-02) cannot go below maintenance (§4) · A-ARCH-10 Santhosh's machine has
Docker Desktop (already used for local development) and an authenticated `gh` CLI for the H6c drill (§9.7); if not, QA
gives him the two install commands · **A-ARCH-12 (v1.0.9): DECIDED in v1.0.10 (D-030), no longer an assumption.** On
the preview the register action refuses a real-looking email with a field error before anything is written (same
predicate as C45); production is unaffected; built in the EPIC-02 "Preview outbox hardening" enabler (PRD v0.8) · **A-ARCH-13
(v1.0.9): DECIDED in v1.0.14, no longer an assumption.** Sign-up limits: 10 per hour per IP, 5 per hour per email and
per User ID, 30 successful per 24 h on hosted environments (§8), with a fixed `retryAfter` per action (§6). They can be
changed in `src/config/rate-limits.ts` without an architecture change. The product-manager may still change the values
through a story AC (config only), so this does not hold up NUT-97's Ready · **A-ARCH-14 (v1.0.14)** the role that runs
`prisma migrate deploy` owns its database on every environment (Neon `neondb_owner`; the local and CI superuser), so the
C41 `ALTER DATABASE … SET timezone` migration succeeds. If not, the build fails closed and the §5.3 fallback applies.

**OQ-ARCH-14 (v1.0.12, C56; owner product-owner; needed before the first story that writes `date_of_birth` after
sign-up is Ready, S3 at the latest).** An existing user enters an under-18 date of birth in a later edit. The
architecture already fixes that the write is refused and the stored date is kept (§5.1 rule 2). What else should
happen: nothing beyond the block message, sign-out, scheduled deletion (EPIC-13 flow), or a message pointing to
support? The architecture default, if nothing is decided, is the block message only.

**OQ-ARCH-15 (v1.0.14 amended, C66; owner product-owner with reviewer-security; needed before STORY-02.04 is Ready,
not a NUT-97 blocker).** AUTH-06 locks per account as well as per IP. Under NUT-97 AC-5 every attempt records its
`ACCOUNT` row, even when its IP is already over the limit. So one IP can keep any number of known accounts locked
indefinitely (a lockout denial of service, threat B1). The architecture recommends refusing an over-limit `IP` before the account
read, so that a locked IP adds no further `ACCOUNT` rows. This reveals nothing about existence, because no account has
been read. It is a behaviour change, so it goes into a later story (STORY-02.04 reuses the helper) or a follow-up, never
as a new NUT-97 AC (D-039 (1)). The architecture default, if nothing is decided, is NUT-97 as written.
**v1.0.15 technical recommendation (placement: product-owner decides).** Put an **`IP` short-circuit** in the shared
helper, for every action whose first key is `IP` (`LOGIN`, `SIGNUP`, and `RESET_REQUEST` from STORY-02.04). The helper
inserts and counts the `IP` row first. When that row is over its limit, the attempt is refused at once with the
action's identical answer and fixed `retryAfter`: no account read, no `ACCOUNT`, `EMAIL`, `USERNAME` or `GLOBAL` row,
and 0 Argon2id. Existence stays hidden, because nothing has been read. The only thing the shorter timing reveals is
that the caller's own IP is over its limit, which the caller already knows. ~~One IP then cannot keep another
person's login, reset request or sign-up locked.~~ **Corrected v1.0.16 (NUT-118 SEC-01):** the short-circuit stops one
IP from locking **more than one** account per window; it does not stop one IP from locking one known account (§15).
The same many-account denial would otherwise arrive with `RESET_REQUEST`'s `EMAIL` key.
~~Testable statement: from an IP that is over its limit, 20 further attempts against a known account add 0 `ACCOUNT`
rows and that account still logs in from another IP.~~ (Superseded by the v1.0.16 statement below, SEC-02: it fails
when the IP went over its limit against that same account.) **Recommended landing:** one AC in STORY-02.04, which adds
`RESET_REQUEST` to the same helper and would otherwise ship the same denial. Fallback: a 1-point follow-up enabler
in the same sprint as STORY-02.04. Never a NUT-97 AC (D-039 (1)). The NUT-97 login order stays as written.
~~Residual risk: an attacker with 5 or more IPs can still keep a known account locked in 15-minute windows … reviewed
before any public launch.~~ (Superseded by the v1.0.16 residual below.)

**v1.0.16 status (2026-12-15).** Placed by the product-owner as NUT-118 AC-D (consistency-report §8.4).
reviewer-security confirmed rules 1 to 4 with conditions (`docs/06-reviews/NUT-118-design/security.md`, 5181c46: no
existence oracle, no timing leak of existence, no bypass, SEC-07). The architecture part of those conditions is
below; the AC-D text is the scrum-master's, the consistency report the product-owner's, and the risk acceptance
master's.

**Residual risk (corrected v1.0.16, SEC-01; wording per D-040 (1), RISK-022; this text and the statement below
meet the architect part of C71).** From the merge of NUT-97 until AC-D
is on `master`, every attempt writes its `ACCOUNT` row, so one IP can keep the login of **any number** of known
accounts locked for as long as it keeps sending. AC-D limits one IP to locking **one** account per window. The residual
after AC-D: **one IP can keep one known account's login and reset request locked indefinitely**, with 5 attempts per
window (login 15 min, reset 60 min), because the `IP` and per-account limits are equal and their rows age out
together; the victim's own refused attempts extend the lock; k IPs lock k accounts, and IPv6 /64 rotation makes that
cheap. The effect is availability only: no read, no takeover, no existence oracle (SEC-07) **for one spelling**.
**Corrected v1.0.25 (D-057 (4), SEC-12):** across the two spellings of one account (email and User ID), the shared
`ACCOUNT` key is a pair-confirmation oracle whose positive answer reveals that the account exists (§15 SEC-12 row; fixed
by §8 "Login lockout redesign (C72 with SEC-12)"). It is **acceptable only
while every deployment that runs login, reset request or sign-up is reachable only through Vercel Authentication**
(Standard Protection with no bypass, Shareable Link or Exception, D-031; today the preview only). **Re-review trigger
(HS-6, D-040 (3) as amended by D-056 (3), v1.0.25):** before any deployment that runs login, reset request **or
sign-up** becomes reachable without Vercel Authentication, including the production `.vercel.app` or a custom domain
(the HS-4 lift, §9.5 "HS-4 lift checklist"), a Shareable Link, an Exception, a scope change or protection switched off;
not "before public launch". The re-review covers the sign-up griefing items (the `EMAIL` / `USERNAME` 60-min refusal
and the hosted `GLOBAL` 24-h cap of 30 valid sign-ups; §15) and SEC-12, which is Major and blocks if still open
(D-057 (2)). HS-6 does not lift with C48 (C48 lifted at NUT-97 M4, D-056 (1)). The pre-launch design option, the
sign-up griefing row and SEC-12 are in §15.

**v1.0.25 rulings (C88, C91, OQ-C93-1, OQ-98-2).** C91: the C72 design with SEC-12 is §8 "Login lockout redesign";
the product-owner's SEC-01 (3) pair-key choice (C72 (b)) and the AC-3 wording (C92) are made inside it, before the
Sprint 3 plan is Ready. OQ-C93-1 (ux-expert, ux-spec 0.9.13 4.7.4): **answered**, rule 6 of that section (a completed
reset clears the silent per-account rows only). Issue for the fix story: ux-spec 4.7.2's reason "the lock is per
account" is out of date under the redesign (rule 8); the ux-expert corrects it in that story. OQ-98-2 (NUT-98):
**answered** in §8 C45 "Sink label rule". C88: §15 sign-up griefing row, the HS-6 wording above and §9.5 "HS-4 lift
checklist" (SEC-09).

**v1.0.29 ruling: C100, the NUT-98 / NUT-116 overlap (D-064 (7); Jira NUT-116 15631, NUT-98 15632; PR #138 at
`989efa9`, PR #125 at `083b037`).** Read first-hand: both `src/proxy.ts` files, `git diff 4f0e9bd <head>` of every
overlap file on both branches except `.env.example` (never read), and the tests named below. Binding for the merge
resolution of **whichever PR reaches `master` second**. The resolved content is the same in either order. Only the
person doing it changes.

*Proxy.* The order and the 401 headers are as in §8 "Developer pages", "Proxy order with the request ID". The 401
carries `x-request-id`.

*Overlap files: expected resolution.* Two of these have no textual conflict, but they still need the change named:
- `src/proxy.ts`: hand-merged to the §8 order. NUT-98's gate, its imports and its matcher comment stay. NUT-116's
  `generateRequestId` and `REQUEST_ID_HEADER` steps join. `devPagesChallenge(csp, requestId)` sets the ID. Both
  doc comments are merged into one, which names C46 and NFR-13.
- `src/server/config/env-schema.ts`:
  - Imports: `zod-config`, then `dev-pages-config` (NUT-98, with its re-export block), then `sentry-env` (NUT-116).
  - Base object, in this order: `DEV_PAGES_KEY`, `VERCEL`, `VERCEL_ENV`, the three `VERCEL_*URL` keys, `SENTRY_DSN`.
  - `superRefine`: NUT-98's `vercel-hosted` rule stays first, before the key-separation early return.
  - `parseEnv`: the S6 `forbiddenSentryVariables` check stays the first statement, and it throws on its own (§8 S6:
    a refused name stops the build or boot whatever else is wrong). The NUT-98 base, Resend and preview checks and
    their `notes` follow, unchanged.
  - `isHostedEnv` stays importable from `env-schema` through the re-export, for `services/throttle.ts`.
- `src/actions/auth.ts`: both. NUT-98's `email_not_allowed` case in `refusal`, and NUT-116's `atBoundary` and
  `withRequestContext` wrappers. The preview refusal is a `VALIDATION` result, so `attachRequestId` leaves it alone.
- `src/server/services/auth-service.ts`: both. The imports are `config/env`, `email/email-policy`, `log/auth-events`
  and `log/log-event`. Every log call uses `AUTH_EVENTS`. `isRefusedOnPreview` adds no log line.
- `src/actions/auth.test.ts`: both. NUT-116's `next/headers` mock covers NUT-98's new `describe`.
- `README.md`: both sections, as written. Add one clause to NUT-98's developer-pages paragraph: "...an empty `401`
  with a Basic challenge (it carries an `x-request-id` like every response)".
- `tests/acceptance/nut-12/helpers.ts`: `SEED_DEPENDENCIES` keeps both new lines, `dev-pages-config.ts` and
  `sentry-env.ts`, because `env-schema.ts` imports both.
- `tests/acceptance/nut-13/static-checks.test.ts`: both hunks, which are independent. NUT-116's widened
  `console|logError|logWarn` scan then also covers the converted lines in `create-email-sender.ts` and
  `services/email.ts`, and they pass it.
- `.env.example`: no agent reads or resolves it. On a conflict the agent stops, and Santhosh resolves it (D-064 P3
  step 2). The expected content is the union: NUT-98's blank `DEV_PAGES_KEY=` and SEC-05 line, and NUT-116's blank
  `SENTRY_DSN=`.
- **Not on the overlap list, but broken by the merge in either order:**
  - `src/server/email/create-email-sender.ts`: NUT-98 `console.error("email: preview recipient refused")`.
  - `src/server/services/email.ts`: NUT-98 `logError("email_outbox_purge_failed")`.

  Both fail NUT-116's QA-3.2 call-site scan (`ac3-events.test.ts`, "every logError... takes its event from
  AUTH_EVENTS or OPS_EVENTS"), and the first also fails QA-3.3 ("no console.error ... in src/"). The resolution is to
  use the two new §9.3 events through `OPS_EVENTS`. Two scans are not weakened, and no allow-list entry is added.
  This takes over the email-line part of C98 (#145, D-062 (1)): after the second merge, all five email-module lines
  are `OPS_EVENTS` events. Master decides whether C98 closes for that part.

*Tests and ACs that change.* No AC text changes: NUT-98 AC-6 and NUT-116 AC-1 both hold as written. No assertion is
removed or loosened.
- In NUT-98's specs:
  - **T1** `src/proxy.test.ts`, AC-6: the refused cases also assert:
    - a valid `x-request-id` (`isValidRequestId`);
    - no `x-middleware-next`, no `x-middleware-rewrite` and no `x-middleware-request-x-request-id`;
    - two refused requests get different IDs;
    - a client `x-request-id` sent with a refused request is not echoed.
  - **T2** `e2e/nut-98-dev-gate.spec.ts`, "without credentials": also asserts that `x-request-id` matches
    `^[A-Za-z0-9:_-]{8,128}$`. The title gains "a request ID".
  - **T3** `e2e/nut-98-qa-dev-gate.spec.ts`, AC6-15 (the 401-identity check). The none, wrong and garbage answers
    each carry a well-formed ID, and the three IDs differ. The identity comparison stays on status, body,
    `WWW-Authenticate` and `Cache-Control`. The ID is the one header that is unique per response by design.
  - **T5** `src/server/email/create-email-sender.test.ts:177`, **T6** `tests/integration/email-outbox.test.ts:248` and
    `:455`, **T7** `tests/integration/qa-nut-98-sender.test.ts:135`. Each asserts exactly one JSON line with
    `event: "email.preview.recipient_refused"` or `event: "email.outbox.purge_failed"` and `level: "error"`, in place
    of the old text. The no-address, no-domain, no-subject and no-SQL checks stay.
- In NUT-116's specs:
  - **T4** `src/proxy-request-id.test.ts`:
    - The `it.each` that includes `/dev/fail` pins `APP_ENV=ci` and `DEV_PAGES_KEY=""`. Today it passes only
      because CI sets `APP_ENV=ci` at workflow level. With no `APP_ENV`, the merged gate fails closed, and the
      `forwardedId` check would fail.
    - One new case: a hosted environment with the test key, and `/dev/outbox` with no credentials. It gives 401,
      a valid ID, and `forwardedId` `null`.
  - **QA-E1** (`e2e/nut-116-qa-request-id.spec.ts`) is **unchanged**. On the default `ci` server with no key, the
    gate is off, so `/dev/components` and `/dev/outbox` answer the page with an ID. T2 and T3 cover the gated 401.
  - **T8**: `tests/acceptance/nut-116/ac3-events.test.ts` `OPS_CATALOGUE` gains the two names, and its title says
    "seven". The `OPS` set in `e2e/nut-116-qa-server.spec.ts` gains them too.
  - **T9** The `VALID` fixture in `tests/acceptance/nut-116/ac6-environment.test.ts` and `validEnv` in
    `tests/scripts/vercel-build-sentry-env.test.ts` use `APP_ENV=preview`. Both gain
    `DEV_PAGES_KEY: TEST_DEV_PAGES_KEY` (`tests/support/auth-secret.ts`, synthetic). Without it, the "accepted" and
    `parseEnv` cases fail. The "bad DSN exits 1" case would pass vacuously, because of the missing key.
  - **T10** `tests/config/auth-events.test.ts`, `catalogueNames`: end the slice at `**Email and health log events`,
    not at `### 9.4`. This architecture file (v1.0.27 onwards) has the ops table inside that span, so the reader
    would return 13 + 7 names. This applies **whatever the merge order is**. Fix it in NUT-116 before its merge.
    Otherwise `master` goes red when docs PR #94 brings this file there.
  - **T11** QA-E5 in `e2e/nut-116-qa-server.spec.ts` spawns `APP_ENV=ci` with `VERCEL=1` and `VERCEL_ENV=preview`.
    That is the misconfiguration NUT-98 SEC-02 refuses at boot. Set `VERCEL_ENV: "development"` and keep `VERCEL=1`.
    The test is about `VERCEL=1` (the v1.0.18 trigger) never making `x-vercel-id` an input, and the server stays on
    `ci`. This refines §8 "Hosted signal" ("corrects it to `preview`") for this one spawned check. Record it in the
    Dev Record.
- In the second PR's merge resolution: **T12** `src/server/config/env.test.ts` gains three cases.
  - A preview environment with the key and a valid `SENTRY_DSN` parses.
  - The same with `SENTRY_ENVIRONMENT` set is refused, naming only that variable (S6 first).
  - `APP_ENV=ci`, `VERCEL=1`, `VERCEL_ENV=preview` with a `SENTRY_DSN` is refused on `APP_ENV` with the
    `vercel-hosted` note.

*Merge order.* **NUT-98 first, then NUT-116 with D-064 P3.** Reasons:
- NUT-98 has already merged NUT-223 (`989efa9`). It waits only on P1 and CI.
- Every conflict above that is not textual is detected by NUT-116's own tests: the source scans, the OPS catalogue,
  the env fixtures and QA-E5. So the resolution lands in the branch whose checks prove it, and the NUT-116
  developer owns those tests.
- NUT-98 then needs no P3 (D-062 unchanged, Jira 15632), and C45 and C42 close earlier.

If NUT-116 is ready first, the same content applies in NUT-98's merge of `master`. NUT-98 then follows P3, and its
developer edits the NUT-116 tests T4 and T8 to T11 as listed. T10 is in NUT-116 either way. No ADR: the proxy step
order is cheap to reverse and is fully stated in §8.

**v1.0.27 rulings (NUT-116; PR #125 at `e4a10a6`; GitHub #140; Jira comment 15605).** All are built in NUT-116's
current fix pass, not in a follow-up. Hard limit: before H6b sets a real `SENTRY_DSN` (Wed 13 Jan).
- **R1, #140 item 1 = SEC-02 = QLT-05: switch release-health sessions off.** Add the S3 `integrations` key exactly as
  shown, add `httpIntegration` to the init file's imports, amend the tripwire to T5's `integrations` shape and T7's
  `httpIntegration` rule (with the listed must-fail fixtures), and rewrite the proof per §8 C54 (b) "A release is
  always known" and "Release-health case". Accepting the sessions was rejected: it would leave a channel that never
  passes `beforeSend`, which S4's allow-list rule does not allow.
- **R2, #140 item 2 = QLT-03: the product-owner's AC-6 wording is confirmed**, including the characterisation test
  (§8 S6 "Options that beat the environment").
- **R3, SEC-01: `transaction` and `fingerprint` are dropped by `scrubSentryEvent`** (§8 S4). Unit cases:
  `transaction: "GET /diary/2026-12-20"` and `"POST /diary/[date]"` give no `transaction` key;
  `fingerprint: ["user@example.test"]` and `["{{ default }}"]` give no `fingerprint` key.
- **R4, SEC-03: the request ID is always generated; `x-vercel-id` is never read** (§9.3). Remove the `vercelId` and
  `onVercel` inputs and `VERCEL_ID_HEADER`; the proxy stops reading `process.env.VERCEL` for this, which also settles
  STD-10 (b).
- **R5, PO 15605 (b) and (c):** §9.3 gains the email and health events and the v1.0 and target field sets.
- **R6, STD-04:** §10 lists the NUT-116 files and the corrected `log/` entry. **SEC-I3:** licence accepted (§11).

**v1.0.26 rulings (NUT-98 SEC-02, STD-03, STD-09).**
- **SEC-02:** a Vercel deployment is hosted whatever `APP_ENV` says. The schema refuses `local` and `ci` there, and the
  gate treats such a deployment as hosted (§8 "Developer pages", "Hosted signal"). It is in NUT-98, not a follow-up. The
  story makes `/dev/*` depend on the hosted decision, the change stays inside `env-schema.ts` and its tests, and HS-3
  needs the gate complete before any bypass exists.
- **STD-03:** §4 C15 and §10 now list `src/server/security/`.
- **STD-09:** D-025 (2) exception (d) is closed (§5.3 point 5). The decision-log entry is for master.

**Corrected AC-D testable statement (v1.0.16, SEC-02; replaces the v1.0.15 statement; for the scrum-master to quote
in NUT-118 AC-D).** Limits as configured: `LOGIN` `IP` and `ACCOUNT` 5 per 15 min, `RESET_REQUEST` `IP` and `EMAIL`
5 per 60 min, refused when the count is greater than 5; an injectable clock moves the window.
- **(a) Short-circuit (login).** IP A makes 5 failed login attempts against identifiers other than known account K (a
  mix of known and unknown). Then 20 further login attempts from A against K each return the identical
  `RATE_LIMITED` answer (`retryAfter` 900, the NUT-97 AC-1 text), add 20 `IP` rows and 0 `ACCOUNT` rows, and make 0
  `app_user` reads and 0 Argon2id calls. K then logs in with the correct password from IP B.
- **(b) Residual pinned, not a defect (login).** IP A makes 5 failed login attempts against K. K's correct password
  from IP B is then refused with the identical `RATE_LIMITED` answer while A's 5 rows are in the window, and is
  accepted once they have left it.
- **(c) Parallel.** 10 simultaneous login attempts from one fresh IP make at most 5 `app_user` reads and write at
  most 5 `ACCOUNT` rows.
- **(d) Reset request, the same cases.** (a) IP A makes 5 reset requests for other emails (known and unknown); 20
  further requests from A for K's email each return the identical `RATE_LIMITED` answer (`retryAfter` 3600), add 20
  `IP` rows and 0 `EMAIL` rows, make 0 `app_user` reads and send no mail; a request for K's email from IP B is then
  accepted. (b) 5 requests from A for K's email; a request for K's email from IP B is refused while A's rows are in the
  window. (c) Known versus unknown email (SEC-03): 6 requests for a known email and 6 for an unknown email, each
  request from its own fresh IP: requests 1 to 5 of each get the identical accepted answer, request 6 of each gets the
  identical `RATE_LIMITED` answer (`retryAfter` 3600), and each email key then holds 6 rows. (d) Parallel: 10
  simultaneous reset requests from one fresh IP write at most 5 `EMAIL` rows and make at most 5 `app_user` reads.

**Open questions:** OQ-04 is closed by D-010; the licence evidence is human action H4 (by 22 Dec). OQ-09 file
formats are as in ADR-006 (by 22 Dec).
**OQ-ARCH-13: ANSWERED YES in v1.0.10 (Santhosh, 2026-12-13; D-030; PRD v0.8).** On the preview the sign-up form
accepts only test addresses (for example `example.com`, `example.org`, `*.test`), using the C45 predicate of §8, and
gives any other address a clear field message before anything is written. Production is unaffected. A-ARCH-12 is the
decided behaviour. Placement: the EPIC-02 "Preview outbox hardening" enabler, not NUT-17 (PRD v0.8). Interim until it
is on `master`: only Santhosh registers on the preview, with test addresses only (D-032 (5), C48). No design change.
History: *(v1.0.9; owner product-manager; needed by Thu 17 Dec, the D-026 decision date):* on the preview, may the
register form refuse a real-looking email address with a field error, for example "On the test version, use an
address ending in example.test or a Resend test address" (A-ARCH-12)? The architecture's outbox rule (C45: drop, typed
`VALIDATION`, fixed log line) does not depend on the answer; only the register-time check does.
**OQ-ARCH-12: CLOSED in v1.0.9 (C46, D-026).** The ruling:
1. The monitor is any free monitor that can send a custom request header. It sends `x-vercel-protection-bypass` and
   calls `/api/live` only. The query-parameter form is acceptable only if no header option exists, and then only on
   `/api/live`, because the secret then sits in the monitor's URL.
2. The bypass is created only after C46 is on `master` and synced (HS-3). With C46 the bypass no longer opens `/dev/*`,
   and with C45 the mailbox holds no real address.
3. Until the sign-up throttle and AUTH-06 are both merged, the bypass stays only in the monitor. If it leaks, the
   preview counts as reachable (D-013, NUT-17 SEC-01): Santhosh rotates it in Vercel.
4. No Shareable Link or Protection Exception is created in v1.0.
5. A-ARCH-11 stands: if no free monitor sends a header or parameter, NFR-08 availability comes from Vercel deployment
   status and Sentry until launch.

History: *(v1.0.4; owner solution-architect with Santhosh; needed by H6b,
Wed 13 Jan):* which free monitor Santhosh uses and whether it can send the `x-vercel-protection-bypass` header. Vercel
Authentication blocks unauthenticated requests before any function runs, so a monitor without the bypass sees only
401. The bypass secret then lives in the monitor's settings; it skips Deployment Protection only, not app sign-in, and
Santhosh rotates it in Vercel if the monitor account is closed. ASSUMPTION A-ARCH-11: the chosen free monitor accepts a
custom header or the query-parameter form; if neither works, NFR-08 availability is taken from Vercel's deployment
status and Sentry until launch, and product-manager is told.

**Issues for other roles**
- **v1.0.44 (2026-12-27; D-084 (7), #167, C76; NUT-1).**
  - **product-owner:** relay the H6b cold-start steps (§9.5 block "D-081 A2, A4 and A7", point 2) as written; decide
    the #167 follow-up (notice mail or the OQ-1 reversal; not ruled here); write the C76 purge item from §5.2
    "Never-verified accounts" rules 1 to 5.
  - **product-manager:** accept or reject the preview limit in §5.2 rule 6 (NFR-17 says "every deployment that keeps
    accounts").
  - **master:** record the #167 residual acceptance under HS-6 (§15 row); re-review at G8 or when HS-6 changes.
  - **qa-engineer:** for H6b record one cold wait, three warm waits and the `health` row's Time (never Finish).
- **v1.0.43 (2026-12-27; D-083 Parts 3 and 4; NUT-1).** §9.5 block "D-083 Part 3 and Part 4: architecture reading".
  - **master:** rule on C102's early reading (met, no story), RISK-026 likelihood 3 to 2, and the Part 4 recheck
    steps 1 to 8 (approve for the next sync request; C116 stays open until then).
  - **qa-engineer:** record the recheck as it arrives; for H6b, the first-load total is the `health` row's Time
    column, not Finish, and three warm waits are taken with the cold one (O-D083-1).
  - **product-owner:** if master approves, put recheck steps 1 to 8 in the next sync request after the after-sync
    `/api/health` line (C118).
- **v1.0.42 (2026-12-24; D-083 C117; NUT-148).** The Neon scope is "Preview only" in ADR-001 rev 4, §9.5 (Neon row,
  action 2, point 5), A-ARCH-07 and §15 RISK-025, with the record correction "Production and Preview from setup until
  2026-12-27" (date filled in v1.0.43).
  - **Done in v1.0.43:** the date is filled in this file and ADR-001 (rev 5), and ADR-001's Production branch line is
    aligned with D-079 and A-ARCH-07.
- **v1.0.40 (2026-12-23; D-079; NUT-148).** A-ARCH-07, §9 "Deployment", §9.5 (Production Branch row, actions 1 and 6,
  the observations block, the options block) and §15 RISK-025 now use the D-079 (3) wording: `release` exists on the
  fork at `23556ab`, locked; never pushed to, synced, merged into, renamed, deleted or Promoted; not built READY in
  Production until G8 GO and the delivery lead's approval. Option 1 is marked approved; owner Step 8 is held for
  master's go. The D-034 record correction (D-079 (1)) is noted in the Production Branch row, action 1 and observation
  row 1. The v1.0.39 master and architect items below are closed by D-079. No new item: the product-owner package line
  and the orchestrator C59 note are already assigned by D-079 (3).
- **v1.0.39 (2026-12-23; C112 (c), RISK-025; NUT-148).** §9.5 "C112 (c) root cause and options". The root cause is
  known: Vercel refuses to save a Production branch that does not exist in the connected repository, so Branch Tracking
  has stayed `master`. Option 1 is recommended: `release` from the fork's `master` (`23556ab`), locked on GitHub and
  never pushed until G8. No story is needed; option 4c would need one, and it is not proposed.
  - **master (rulings needed):** (1) cause B is confirmed in the form "refused on Save". (2) The D-076 (4) condition
    "(e) support fails or is silent for 7 days" no longer serves a purpose, because the cause is a product rule, not a
    fault. Waive it, or keep support as optional and in parallel. (3) Give the written confirmation that D-076 (4)
    requires for option 1, and make a one-branch exception to D-078 "no new branches on the fork". (4) Amend the
    wording "`release` is never created / stays uncreated" (A-ARCH-07, D-034 (2), C59 (c), §9.5 action 1) to
    "`release` exists at `23556ab`, is locked, and is never pushed before G8". The architect updates A-ARCH-07 and
    §9.5 after the ruling. (5) Re-score RISK-025.
  - **orchestrator:** confirm that `1d4b355` (NUT-246, CI only; `scripts/vercel-build.ts` unchanged) meets D-078 (4)
    (iv), with its story gate passed and CI green, before the test sync is relayed.
  - **product-owner (after the ruling):** the package's pre-sync line adds "`release` is listed at `23556ab` and locked".
  - **qa-engineer:** record the step 4 and step 6 results under C112 (c) in `c23-hosted-checks.md`.
  - **Sources (read 2026-12-23):** vercel.com/docs/git ("Production branch", "Default configuration", "Customizing
    the production branch", "Preview branches"); vercel.com/docs/git/vercel-for-github ("A Deployment for Each
    Push"); vercel.com/docs/project-configuration/project-settings ("Ignored Build Step", the same-SHA sentence,
    "Ignore Build Step on redeploy"); vercel.com/docs/deployments/environments ("First deployment", "What counts as
    the first deployment"); vercel.com/kb/guide/can-i-use-a-non-default-branch-for-production; Vercel Community
    threads 44782 (same SHA on a second branch, no staff reply) and 51911; docs.github.com "About protected branches"
    (Lock branch; admins bypass by default) and "Syncing a fork" (the branch it updates is not named). The Save error
    is not documented anywhere; it rests on Santhosh's report. Context7 was not used, because the official pages were
    fetched directly.
- **v1.0.38 (2026-12-23; D-076, D-077, D-078; NUT-148).** §9.5 "HS-4 controls in force" applies the rulings. The D-077
  issue for the solution-architect (does Create Deployment follow Branch Tracking?) is answered: unproven, and not
  needed, because D-078 (3) makes a Git push the test of C112 (c). No agent re-read Vercel's docs for this pass.
  Nothing new for other roles: the product-owner's package lines (pre-sync line and removal rule) are already assigned
  by D-076 (5), and qa-engineer records outcomes per D-077 (4) and D-078 (4).
- **v1.0.36 (2026-12-23; D-074 (3), C112 (c), RISK-025).** The analysis is in §9.5 "Why `master` stays Production, and
  the fix options". No story is needed for the recommended path: it uses Vercel settings only, which Santhosh owns.
  - **master (rulings needed):** (1) whether a `CANCELED` Production deployment, stopped by the Ignored Build Step,
    holds HS-4 as a refused build does (D-073 (2) (i)); (2) whether to lift the D-074 (2) hard stop for **one**
    Create Deployment of `master` (option f1), only after Santhosh confirms that the Deployments list is empty and (d)
    is on; (3) if cause B is confirmed and support does not help, option (a) (a `release` branch), which D-031 (4)
    and D-074 (3) reserve to master. Also consider whether (d) should become a standing HS-4 control: it is stronger
    than the pre-sync check alone.
  - **Santhosh, via the coordinator (read-only first):** the cause checks in §9.5 point 1 (deployment list empty or not,
    and what was deleted; Branch Tracking after reload; any Save error; any Git disconnect; the connected repository).
    Then (d), if he agrees. It is a setting change and deploys nothing.
  - **product-owner (after (d) is on):** the pre-sync check line adds "Ignored Build Step reads 'Only build
    pre-production', and the deployment list is never emptied" (§9.5 point 3 (iv)).
  - **qa-engineer:** a `CANCELED` Production deployment with no `vercel-build` line is the expected (d) result. Record
    it under C112 as such, not as a refusal line (§9.5 point 4).
  - **Option (c) only** (`git.deploymentEnabled`) would need a story, and only as a companion to (a). It is not
    proposed now.
  - **Sources (Vercel, read 2026-12-23):** vercel.com/docs/git ("Production branch", "Creating a deployment from a Git
    reference", troubleshooting); vercel.com/docs/deployments/environments ("First deployment", "What counts as the
    first deployment"); vercel.com/docs/project-configuration/project-settings ("Ignored Build Step");
    vercel.com/docs/project-configuration/git-configuration (`git.deploymentEnabled`);
    vercel.com/docs/deployment-retention (30-day defaults on Hobby); vercel.com/blog/custom-production-branch;
    vercel.com/kb/guide/can-i-use-a-non-default-branch-for-production; Vercel Community threads 45835, 48845 and
    49657 (2026; user reports, no staff confirmation except the first-deployment reply in 45835).
- **v1.0.35 (2026-12-22; D-073 (5), RISK-025, C112).** The record is in §9.5 "Production Branch: observations and the
  pre-sync check". The refusal message is distinct enough, so **no new code follow-up** is raised.
  - **product-owner:** the pre-sync check line uses the D-073 (5) wording as quoted in §9.5 point 1 (already assigned
    to you by D-073 (5); nothing new).
  - **qa-engineer (C112 (a), `docs/07-qa/c23-hosted-checks.md`):** record the copied line against the §9.5 point 3
    recognition rule, including that no line starts `vercel-build: `.
  - **developer (only when tech-debt [#30](https://github.com/sankumar76/Nutrelia-App/issues/30) is built; not a new
    item):** when the `VERCEL_TARGET_ENV=production` refusal gets its own variable name (§9.2 rule 1, v1.0.5), keep the
    start `vercel-build refuses to run when`, the words `is production` and the ending `Nothing was changed.` in both
    variants, and keep every other `vercel-build` line free of `is production`. Then the §9.5 rule still holds.
    Otherwise tell the architect so the rule is updated with the change.
- **v1.0.34 (2026-12-22; Jira NUT-226 comment 15731; QA OQ-11 in `docs/07-qa/NUT-226-test-cases.md` v0.2, 38d7f18;
  GitHub #106).** The ruling is in §9.7 "NUT-226 rulings", OQ-11, and §5.3 rule 2. Two ACs change in wording. No AC is
  added, and the count stays at 9.
  - **product-owner (Jira AC text; please replace as written):**
    - **AC-7:** replace "and a value other than `UTC` for the newly created second database." with "and exactly
      `Asia/Kolkata` (the service container's `TZ`) for the newly created second database, so a zero-offset value such
      as `GMT` or `Etc/UTC` fails it."
    - **AC-9 (b):** replace "the values of `package.json` `scripts`, root `*.config.{ts,mts,mjs,js}`, `.env.example`,
      `docker-compose.yml`, `docker/postgres-init/`, `vercel.json` and `.github/workflows/*.yml` are scanned with the
      existing patterns (not `node_modules`, `.next`, lockfiles, Markdown)" with "the values of `package.json`
      `scripts`, root `*.config.{ts,mts,cts,js,mjs,cjs}`, `.env.example`, the root Compose files
      `{docker-,}compose*.{yml,yaml}`, `docker/postgres-init/`, `vercel.json` and every non-Markdown file under
      `.github/` (recursive, so `.yml` and `.yaml` workflows and the Lighthouse configs) are scanned with the existing
      patterns (not `node_modules`, `.next`, lockfiles, Markdown, JSON configs other than `vercel.json` and
      `.github/`, or configs below the root)".
    - AC-9 (c) stays as written. "One flagged fixture per new input kind" now includes the `.github/` and Compose kinds.
  - **scrum-master (sub-task summaries; no re-point, the story stays at 3):** NUT-229 T3: "the second-database
    precondition is exactly `Asia/Kolkata`". NUT-230 T4: replace "the not-UTC check" with "the exact `Asia/Kolkata`
    check". NUT-254 T6: add "`.github/` recursive, root Compose glob, `.cts`/`.cjs` configs".
  - **developer:** build OQ-11 (a) and (b) as written. If AC7-18 shows an alias such as `Asia/Calcutta`, use the
    reported name in both the `TZ` value and the check, and tell the architect.
  - **qa-engineer:** turn the OQ-11 boundaries of AC9-07, AC9-08 and EX-6 into assertions, as in OQ-11 (a). In AC7-17,
    S2 also covers `GMT` and `Etc/UTC`: both must exit non-zero. AC7-18 stays the pre-build check; if it fails, raise
    the Sev-2 to the architect before T3. AC1-31 (the `AccessShareLock` held during the dump) is accepted as an
    observation, as QA proposes, with no fail. `pg_dump` takes the same `ACCESS SHARE` locks with or without the
    exported snapshot, so the OQ-5 rule adds only the count session's few seconds. A migration that runs during one of
    the two daily backups (02:47 and 14:47 IST) waits for the dump to end.
- **v1.0.33 (2026-12-22; C109, D-071 (2) Minor; Jira NUT-246; GitHub #156).** The 130 s bound is amended, not
  confirmed: see §9.2 "Setup-step bound" rule 3, "Why the budget is shared".
  - **product-owner / scrum-master (NUT-246; no re-point, it stays at 1 point):** in AC-2, replace "the per-attempt
    `timeout --kill-after=10s 130s`" with "the attempt bounds (attempt 1 `timeout --kill-after=10s 130s`, attempt 2
    bounded by the rest of a 260 s budget shared by both attempts), that the `/var/cache/apt/archives/*.deb` delete
    runs once before the attempts and not inside the retry". In AC-5, add after "the job is green": "; attempt 2's log
    line shows a `limit` above 130". In the Dev Context, re-quote rules 3, 4 (network path) and 5 from §9.2 v1.0.33.
    NUT-248 summary: replace "two attempts of 130s" with "two attempts in one 260 s budget (attempt 1 at most 130 s)".
    NUT-248 description: replace "`timeout --kill-after=10s 130s` per attempt" with "attempt 1
    `timeout --kill-after=10s 130s`, attempt 2 the rest of the 260 s budget; the archive delete once per step, so
    attempt 2 continues the download". NUT-250 description: replace "per-attempt `timeout --kill-after=10s 130s`" with
    the AC-2 wording above.
  - **developer (NUT-246):** build rules 3 to 5 as amended. Do not raise `timeout-minutes: 5` or the job timeout.
  - **reviewer-performance (NUT-246 gate):** read `limit` and `seconds` from the log lines. The two attempts of one
    step add up to 270 s or less.
  - **master:** for the record, D-071 (2)'s Minor item is answered here. The D-071 (3) re-run count is unchanged.
- **v1.0.32 (2026-12-22; Jira NUT-226; QA OQ-5, OQ-8, OQ-9; consistency-report §8.20.1; GitHub #106).** The rulings are
  in §9.7 "NUT-226 rulings". Four ACs change in wording. No AC is added, and the count stays at 9.
  - **product-owner (Jira AC text; please replace as written):**
    - **AC-1** Given a pull request that changes `ops/backup/**` or `.github/workflows/backup.yml`, when the `selftest`
      job runs, then it restores a synthetic dump made with a throwaway `age` key into a second database and
      `verify.sh` passes; the job fails on any row-count or latest-migration mismatch. The manifest's row counts and
      latest migration are read in the same snapshot as the dump (`pg_dump --snapshot`, architecture 9.7 OQ-5), so
      rows written while the backup runs never cause a mismatch.
    - **AC-4 (negative)** Given an empty or truncated dump, an unreachable database, or a `BACKUP_DATABASE_URL` that is
      Neon's pooled address (`-pooler.` in the value), when `backup.sh` runs, then the job fails (the
      `pg_restore --list` check must show `_prisma_migrations`; the pooled-address refusal comes before any connection
      and names the variable, never its value) and GitHub's failure mail goes to the account that last changed the
      schedule.
    - **AC-7 (C41)** Given a restore, when `restore.sh` runs, then it sets the target database time zone to UTC
      (`ALTER DATABASE ... SET timezone TO 'UTC'`, architecture 5.3) before `pg_restore`; the `selftest` job covers it
      non-vacuously: its Postgres service container starts with `TZ: Asia/Kolkata`, and before `restore.sh` runs the
      job fails unless `SHOW TIME ZONE` on a fresh connection returns `UTC` for the migrated source database and a
      value other than `UTC` for the newly created second database.
    - **AC-9 (guard, GitHub #106)** Given `tests/config/session-zone-guard.test.ts`, when this story adds `ops/backup/`
      and the root config inputs to its scan, then (a) `ops/backup/` is scanned and the `ALTER DATABASE` statement in
      `restore.sh` is the second and last allow-list entry, matched on path and content (the self-test's non-UTC zone
      comes from the service container's `TZ`, which is not a session-zone pattern, so it needs no entry), while
      `backup.sh`, `verify.sh`, `restore-drill.sh`, `lib.sh` and `backup.yml` carry no session-zone pattern; (b) the
      values of `package.json` `scripts`, root `*.config.{ts,mts,mjs,js}`, `.env.example`, `docker-compose.yml`,
      `docker/postgres-init/`, `vercel.json` and `.github/workflows/*.yml` are scanned with the existing patterns (not
      `node_modules`, `.next`, lockfiles, Markdown); (c) there is one flagged fixture per new input kind, red before and
      green after, the scan floor counts the new inputs, and one case shows that a workflow line `TZ: Asia/Kolkata` is
      clean while `PGTZ: Asia/Kolkata` is flagged; (d) negative: a session-zone pattern in any new input, or a changed
      `restore.sh` statement, fails the test and names the file. Test-only change; no app code.
    - Dev Context: add "Architecture 9.7 'NUT-226 rulings' (OQ-5 snapshot, OQ-8 pooled-host refusal, OQ-9 server-default
      poison) and the new `ops/backup/lib.sh`". In AC-5, nothing changes. The drill's scratch container also starts
      with `TZ=Asia/Kolkata` and checks that its zone is not UTC (9.7 OQ-9 point 5), but that is design inside AC-5.
  - **scrum-master (sub-task summaries; please confirm the points):** NUT-227 T1 adds "manifest counts and latest
    migration in the dump's exported snapshot; pooled-host refusal; `lib.sh`". NUT-228 T2 adds "`restore.sh` refuses
    a pooled `--target-url`". NUT-229 T3 adds "`selftest` service `TZ: Asia/Kolkata` and the two zone preconditions".
    NUT-230 T4 adds "drill scratch container `TZ` and the not-UTC check". NUT-254 T6 adds "the `TZ` / `PGTZ` boundary
    case". By my estimate this adds less than 1 point, so the story stays at 3. Re-point only if the developer
    disagrees.
  - **developer:** build §9.7 "NUT-226 rulings" as written. If Neon refuses the snapshot import on the first hosted run
    after H6a, switch to the fallback that is decided in advance (OQ-5 point 4), add a README note and tell the
    architect. Do not move the zone poison into a statement or into `tests/`.
  - **qa-engineer:** AC1-12 stays as designed, and the snapshot rule is its expected pass. AC3-13 is now firm: a URL
    with `-pooler.` fails `backup.sh` and `restore.sh --target-url` with a message that contains no part of the value.
    AC7-12 checks the service `TZ` and both preconditions, and P-3 is unchanged. AC7-14 adds `lib.sh` to the clean files
    and the `TZ` / `PGTZ` case. Add a static case that `pg_dump` is called with `--snapshot`, and that the count
    session's `BEGIN` uses `REPEATABLE READ`.
- **v1.0.31 (2026-12-22; C109, D-070 (3); GitHub #156; NUT-225 PRF-03).**
  - **scrum-master:** create the C109 chore as its **own Jira Story** (an enabler, as the sharding enabler was
    STORY-01.11 / NUT-114), not a sub-task. It changes `ci.yml` and the shape tests, so it needs its own PR, the four
    reviews, QA and a story gate, and NUT-225 is closing. Put it first in Sprint 3 so it merges before any other Sprint 3
    story. Size about 0.5 to 1 point. Its Dev Context quotes §9.2 "Setup-step bound", rules 1 to 7, and its ACs are the
    six acceptance checks there.
  - **developer:** implement §9.2 "Setup-step bound". Do not raise the job timeout, and do not add a container or a new
    third-party action.
  - **reviewer-performance, reviewer-security:** check the six acceptance checks and the *Security* paragraph at that
    story's gate.
  - **orchestrator:** until C109 lands, apply the interim infrastructure-failure rule to every e2e job, and read the
    band from the clean re-run.
  - **master:** please confirm two points. (1) The interim D-070 (3) rule, written for the NUT-225 M4 run, applies to
    every e2e job until C109 lands. (2) The standing "after C109 lands" rule: one infrastructure re-run after a setup
    step fails both attempts, and a second failure goes to the architect.
- **v1.0.29 (2026-12-21; C100, D-064 (7); Jira NUT-116, NUT-98; PR #125, PR #138).**
  - **developer (the second of NUT-98 / NUT-116; recommended NUT-116):** merge `origin/master` (never rebase).
    Resolve each file as listed in §16 "v1.0.29 ruling", and build the §8 proxy order and T1 to T12. Stop at any
    `.env.example` conflict.
  - **developer (NUT-116, before its merge, whatever the order):** T10, the `catalogueNames` end bound.
  - **reviewer-security, reviewer-quality (D-064 P3 step 3):** the delta review checks five things:
    - the step order in `proxy.ts`;
    - the 401's exact header set;
    - the S6 position in `parseEnv`;
    - the two new `OPS_EVENTS`;
    - that no scan or allow-list was widened.
  - **qa-engineer (P3 step 4):** T2, T3 and QA-E1 belong to the overlap set already named in D-064. No extra spec.
  - **master:** decide whether C98's email-line part (#145) closes at the second merge, and whether C100 closes when
    the merged proxy matches §8.
- **v1.0.27 (2026-12-21; Jira NUT-116, NUT-1; PR #125 at `e4a10a6`; GitHub #140).**
  - **developer (NUT-116 fix pass):** build R1, R3 and R4 above as written in §8 S3, S4, T5, T7, C54 (b) and §9.3, and
    use the `OPS_EVENTS` names of §9.3 for the AC-1 (a) and (b) lines. Do not edit the tripwire beyond the T5 and T7
    rules named here.
  - **product-owner (NUT-116 AC-1):** reword AC-1's ID sentence to: "The ID is always generated by the app
    (`crypto.randomUUID()`); no request header is an input, so a client-supplied `x-request-id` or `x-vercel-id` is
    never trusted or echoed." A-01 stays as the format check. AC-6 is confirmed as you wrote it (R2).
  - **reviewer-security (NUT-116 re-review):** SEC-01, SEC-02 and SEC-03 close when R3, R1 and R4 are on the PR head;
    rule on the C54 (b) fallback only if the developer uses it.
  - **qa-engineer:** the SEC-03 preview spoof check is not needed. Add the R3 unit cases and the R4 spoof cases to
    the NUT-116 test cases.
  - **orchestrator (docs sync):** sync this file to `master` with the Sprint 2 ledger docs PR. Not blocking PR #125.
- **v1.0.26 (2026-12-21; Jira NUT-98, NUT-1; PR #138 at `92bc4ab`; `docs/06-reviews/NUT-98/consolidated.md`).**
  - **developer (NUT-98 fix pass):** build SEC-02 as written in §8 "Developer pages", "Hosted signal" (layers 1 to 3
    and the tests listed there). Correct the Dev Record line "Coding standards section 10, delete clause (d)". It
    should read "D-025 (2) exception (d) closed: query builder `deleteMany`, C44 allow-list narrowed". Do not edit
    `docs/standards/coding-standards.md`.
  - **reviewer-security (NUT-98 re-review):** SEC-02 is closed when all three layers and their unit tests are on the
    PR head.
  - **master (decision log):** record that the D-025 (2) exception (d) is closed by NUT-98 (the evidence is in §5.3
    point 5). Record also that the "(d)" replacement text D-025 (2) proposed for coding-standards §10 is withdrawn and
    must not be applied. Record it as a new entry or a closing note, at or after the NUT-98 story gate. The architect
    does not edit the log.
  - **orchestrator (docs sync):** sync this file to `master` with the Sprint 2 ledger docs PR. This does not block
    PR #138.
- **v1.0.24 (2026-12-17; Jira NUT-214, NUT-116, NUT-1; PR #127; `docs/06-reviews/NUT-214/consolidated.md`).**
  - **orchestrator (docs sync):** sync this file to `master` with the ledger docs PR. Not blocking #127: the routed
    items are documentation, and the PR's code already follows them (seven labels, PROCESS scope).
  - **developer (NUT-214 fix pass, #127):** fix-list item 1 (SEC-01) matches the v1.0.24 text in §8 T4 "assignment
    that rebinds the name"; item 2 (QLT-02) makes the two NOT_BOOT cases assert their label (§8 T4 "Reason labels").
    The three `Object.*` / `Reflect.set` call forms on `globalThis` are allowed, not required.
  - **scrum-master (NUT-116 Dev Context; quote):** "§8 C54 (b) (v1.0.24, SEC-02): in the S6 case, install the
    `process.exit` stub before importing `src/instrumentation.ts`; after `register()`, assert the live
    `globalThis.process.exit` is still that stub (identity), was called with `1`, and no Sentry client exists;
    restore `process` afterwards. §8 T4 (v1.0.24): the `process` rule applies once the boot module imports the init
    file; add `"no-eval": "error"` to `eslint.config.mjs`."
  - **reviewer-security (NUT-116 review):** check the four SEC-02 steps and the `no-eval` rule.
  - **qa-engineer (NUT-214 re-verify):** no new test is required by v1.0.24; the SEC-01 fixtures in the fix list are
    the test ideas for DEF-037.
- **v1.0.23 (2026-12-16; Jira NUT-211, NUT-1; D-047, C83, gate-log N3; `docs/06-reviews/NUT-211/`).**
  - **orchestrator (docs sync, before the C83 PR merges):** sync this file to `master` with a docs-only PR (D-046 (4),
    D-047 (1)). The C83 PR's T4 messages may cite "architecture section 8 T4 (v1.0.23)".
  - **developer (C83 test-only PR, branch `test/<JIRA-KEY>-<slug>`):** §8 T4 "The destructuring is a plain `const`"
    (C83 (1), three must-fail cases, UNBOUND) and "`process` is the Node.js global" (C83 (2), the listed must-fail
    shapes at module level and in `register()`, reason PROCESS, checked first); C83 (3) "R3e local arrow" fails with
    UNBOUND and every must-fail case asserts GUARD, MISSING, UNBOUND or PROCESS. Required pass case: the real
    `src/instrumentation.ts` plus the import after its `try`. Name any new test or support file in the PR body, so
    the architect adds it to the §10 tree.
  - **qa-engineer (C83 verify):** each must-fail shape fails with its own reason; the real file still passes.
  - **reviewer-security (C83 delta, Info only):** the residual named in the `process` rule (member writes to the real
    `process`, writes from another module) is accepted as out of C83 scope on the strength of review and the C54 (b)
    S6 run-time case; say so in the delta review if you disagree.
  - **scrum-master (NUT-116 Dev Context; quote):** "§8 T4 (v1.0.23): no binding named `process` anywhere in a boot
    module, `instrumentation-node.ts` included once it joins; `getEnv` destructured with `const` only; the
    `getEnv()` statement comes after the runtime guard."
  - **owner of `docs/standards/coding-standards.md` (via orchestrator; STD-C82-06):** add
    `test/<story-id>-short-name` (test-only changes) to §9 beside `feat/` and `fix/`. Not edited here: the
    architect does not write outside `docs/04-architecture/`. Not merge-blocking.
- **v1.0.22 (2026-12-15; Jira NUT-97; PR #100 fix pass 4edf0c7, head 075bebe).**
  - **developer / reviewers (NUT-97):** `auth.throttle.fault` is accepted as implemented (§9.3 "Auth log events"); no
    code change.
  - **scrum-master (NUT-116 AC-3):** add `auth.throttle.fault` (and `auth.throttle.ip_fallback` from NUT-118) to the
    member list of the auth event constant set.
- **v1.0.21 (2026-12-15; Jira NUT-19 C73; PR #110 round 2, `quality-r2.md`, `security-r2.md`).**
  - **developer (PR #110 or C54 (c)):** §8 T4 "Runtime guard shapes", "The `getEnv()` check" and the SEC-R2-02
    boot-module rule. Pass case: the real `src/instrumentation.ts` plus the import. Must-fail cases: R3d (swallowing
    catch), R3e (local `getEnv`), R3f (nested arrow), R3g (sibling branch), `if (false) getEnv()`, the comma guard,
    `!== "edge"`, a guard without `return`, and `instrumentation-node.ts` that imports the init file before it is a
    boot module. Recommended in PR #110 because they are cheap and NUT-116's first run would otherwise be red on
    QLT-R2-01. SEC-R2-04 needs no code change. QLT-R2-03 (the PR body) is not an architecture item.
  - **scrum-master (NUT-116 Dev Context; quote):** "Keep `register()` as it is: the early-return guard and the
    `try { getEnv() } catch { …; process.exit(1) }` pass §8 T4 (v1.0.21). Add `await import("./sentry.server.config")`
    after the `try` statement. If AC-10 moves the boot code to `src/instrumentation-node.ts`, the same PR adds the
    SEC-R2-02 checks."
- **v1.0.20 (2026-12-15; Jira NUT-19 C73, NUT-198 DEF-033; PR #110 review, `docs/06-reviews/NUT-19-c73/`).**
  - **developer (PR #110, one pass):** item 1 = §8 T4 "Co-located test files are scanned": remove the `.test.` filter
    entirely (no basename variant), add the three must-fail cases and change `skips src/a.test.ts` to "scans". Item 6
    = PRF-01: the six folders join `ROOT_EXCLUDED` as exact root names, with a look-alike case deeper in the tree that
    is still scanned. SEC-03 (T4 dynamic import after `getEnv()`) and SEC-04 (T5 key allow-list) are contract rules
    now: build them in this PR if cheap, otherwise they move to C54 (c) with C73's closure and must be green before
    NUT-116 T6 adds `@sentry/*`. Recommended in the same pass if master accepts the scope: add `.vercel` to
    `.gitignore` (the other five folders are there already).
  - **qa-engineer:** DEF-033 (NUT-198) is fixed by item 1; re-verify with the three must-fail paths. Tests that
    encoded the old `.test.` skip change meaning; the Dev Record explains each.
  - **scrum-master (NUT-116 Dev Context; quote):** "§8 T4 (v1.0.20): `src/sentry.server.config.ts` is loaded only by a
    dynamic `import()` inside the boot function, after the `NEXT_RUNTIME` guard and after `getEnv()`; with AC-10 that
    boot function may be in `src/instrumentation-node.ts`. T5: `init` keys are only `dsn`, `dataCollection`,
    `beforeSend`, `spotlight`, `debug`, optional `environment`, `release`. The envelope test adds its stub `transport`
    under `tests/`."
  - **master:** none of these rulings changes the C73 closure rule.
- **v1.0.19 (2026-12-15; Jira NUT-118 comment 15294, open item 1).**
  - **scrum-master (NUT-118 Dev Context; quote):** "Reset link `/reset-password#token=<token>` (fragment, built in
    `sendResetPassword` from its `token` argument; never a query parameter or path). The page removes the fragment, keeps
    the token in state and posts it to `resetPasswordAction` (`auth.api.resetPassword`); `checkResetLinkAction` may
    pre-check it read-only. Send through `after()`. `resetPasswordTokenExpiresIn: 1800`,
    `revokeSessionsOnPasswordReset: true`, `storeIdentifier: "hashed"` (§8 'Password reset link and session
    revocation')." In AC-E, replace "or both paths do equal work" with "`after()` is required". AC-F stands. In AC-I,
    add "the token row is gone and no session is created".
  - **product-owner:** no AC is added by this ruling; the AC count question stays yours.
  - **qa-engineer:** the reset link opens with the token in the fragment; one case asserts that the token never appears
    in a request line (Playwright request log) and that the fragment is gone after load.
- **v1.0.18 (2026-12-15; Jira NUT-116, NUT-117, NUT-149, NUT-97; GitHub #106; ux-spec 0.9.7 Q30).**
  - **product-owner (NUT-117 ACs, before Ready):** OQ-1 is answered "(b) without its cost": unverified users **can**
    sign in, and the uniform sign-up answer comes from `autoSignIn: false`, not `requireEmailVerification` (§8 "Email
    verification" rule 1). AC-1 keeps "no session cookie is set" (now true because sign-up never signs in) and drops
    the "(OQ-1 (a))" tag. AC-2: replace "no `auth_verification` row contains the token" with "issuing and using a link
    writes no `auth_verification` row; `storeIdentifier: \"hashed\"` is set". AC-3: the link opens with the token in the
    URL fragment. AC-6: drop "one live link" (rule 2: not buildable on 1.7.30; earlier unexpired links still verify the
    same address). AC-7: EAC-1 is a live state, so the SCR-09 banner state is in scope wherever the story shows the
    signed-in shell; size it. Q30 (rule 4): decide whether the change-email step stays in NUT-117 or is split out;
    re-size the story either way. Option (b), purging never-verified accounts after N days, is yours to add or not.
  - **ux-expert:** ux-spec 4.8.2 "Wrong email? Go back" becomes the in-place change-email step (New email, Password,
    User ID shown read-only; §8 rule 4); the OQ-1-dependent line of 4.8 (verified page, signed-in visitor) resolves to
    "signed-in unverified visitors exist". Q30 can close.
  - **scrum-master (NUT-117 Dev Context; quote):** "Better Auth 1.7.30: `requireEmailVerification: false`,
    `autoSignIn: false`, `emailVerification { sendOnSignUp: true, expiresIn: 86400, autoSignInAfterVerification: false }`,
    `user.changeEmail { enabled: true, updateEmailWithoutVerification: true }`, `verification { storeIdentifier:
    \"hashed\" }`. Link `/verify-email#token=<jwt>` (fragment, built from the callback's `token`); `verifyEmailAction`
    calls `auth.api.verifyEmail` without headers; mail sent through `after()`; SCR-03 in place from form state (§8
    'Email verification' rules 1 to 4)." Replace the Dev Context line "this story sets `requireEmailVerification:
    true`".
  - **developer (NUT-116 A-01, confirmed):** §9.3 "Request ID". **developer / qa-engineer (NUT-149):** SEC-03 and QLT-05
    are not NUT-149 changes; they are GitHub #106 (§5.3 rule 2). STD-06 and SEC-05 are answered by the §5.3 rule 1
    runbook; QA's AC1-09 rehearsal adds the `pg_db_role_setting` step. **developer (NUT-97 STD-01):** the placement is
    the architecture now (§4 C15, §10); fix the two code comments as the finding says.
- **v1.0.17 (2026-12-15; Jira NUT-1, NUT-19, NUT-114, NUT-149; GitHub #101).**
  - **developer (#101 fix, before any `@sentry/*` dependency, i.e. before NUT-116 / STORY-01.08 adds one):**
    implement the amended T4 (one init in `src/sentry.server.config.ts`, imported only by `src/instrumentation.ts`;
    `init` only as a direct callee; repository-wide scan with the listed exclusions; no `@sentry/` import outside
    `src/`), T5 (`spotlight: false`, `debug: false`), T7 (`withSentryConfig`, `spotlightIntegration`) and T8 (the S6
    names), each with a failing fixture. This covers #101 F1 to F3 as contract rules.
  - **scrum-master (STORY-01.08 Dev Context; quote):** "§8 'Sentry contract' S6 (v1.0.17): `parseEnv` refuses every
    `SENTRY_*` / `NEXT_PUBLIC_SENTRY_*` variable except `SENTRY_DSN`, at build and at boot before the Sentry import;
    every `init` sets `spotlight: false` and `debug: false`; no `withSentryConfig` in v1.0; the C54 (b) test adds the
    S6 case." Santhosh's H6b step adds `SENTRY_DSN` by hand only (§9.5 8b).
  - **developer / scrum-master (NUT-114 STD-06):** the `playwright.config.ts:7` comment ("one job per browser") is
    corrected to "one job per browser shard" by the next story or chore that touches that file. No AC-4 waiver for
    NUT-114 is needed.
  - **reviewer-performance (NUT-114 PRF-04):** judge the shard floor by §9.2 "Floor" (slowest shard, green `master`
    push run, Green check after the cut).
  - **developer and qa-engineer (NUT-149 OQ-2, OQ-3):** both developer assumptions are confirmed by §5.3 rule 2 "Guard
    scope and allow-list": AC4-04 and AC4-05 extras, `RESET` forms included, become P1 must-fail cases; AC4-09
    "preferred" becomes required (path and normalised content). OQ-1 (comment lines) stays with the product-owner;
    the content compare already removes whole-line `--` comments.
- **v1.0.16 (2026-12-15; Jira NUT-118; reviewer-security design review 5181c46).**
  - **scrum-master (NUT-118 / STORY-02.04):** replace the AC-D testable statement with the §16 "Corrected AC-D
    testable statement" (a) to (d), and the AC-D residual-risk line with the §16 "Residual risk (corrected v1.0.16)"
    text (SEC-01, SEC-02). Add to AC-D rule 3 the §8 "Reset-request throttle" order and counting rule (SEC-03). Add
    these Dev Context lines (quote, do not re-derive):
    1. "**No `IP` key, no short-circuit (SEC-05):** when the request has no `IP` key (`local`, `ci`, header absent or
       not an IP), there is no short-circuit and the attempt goes to the account step (login) or the `EMAIL` step
       (reset); a missing key is never treated as over the limit. When the preview's shared fallback `IP` key is used,
       log one `auth.throttle.ip_fallback` event (fixed name; request ID and the existing fields only, no IP and no
       identifier), so a header misconfiguration that turns the short-circuit into a global refusal is visible in the
       logs and Sentry. A `ci` test covers the no-IP path for `LOGIN` and `RESET_REQUEST`."
    2. "**Reset request, one timing class below the throttle (SEC-06, EAC-2):** a known and an unknown email take one
       timing class, not only one response text. Either the send (outbox row or Resend call) runs off the response
       path, or both paths do equal work. QA records the medians for both, as for NUT-97 AC4-05. C45 synthetic
       recipients still apply."
    3. "**§8 wording (SEC-04):** §8 rule 4 and 'Login throttle order' (v1.0.16) already describe the `IP`
       short-circuit; NUT-97 AC-5 and AC-8, where they describe the IP-trip path, are superseded by AC-D."
  - **product-owner:** consistency-report §8.4, restate the AC-D claim and residual as in §16 (SEC-01 (1)). Re-accept
    the corrected residual, or choose the §15 `ACCOUNT_IP` pair-key option now (SEC-01 (3); not needed for 02.04).
  - **master:** SEC-01 (2) done in D-040, RISK-022 and HS-6 (0ad480f); this version uses the D-040 (1) wording.
  - **qa-engineer:** cases (a) to (d) above; SEC-06 timing medians; AC5-06 flips as AC-D rule 4 says.
- **v1.0.15 (2026-12-15; Jira NUT-1, NUT-19, NUT-97; PR #95).**
  - **developer (PR #95 fix pass, C54 (a)):** implement §8 "Sentry contract" rules T1 to T8 exactly as written. They
    replace the fix-list rows #1 (SEC-01), #2 (QLT-01), #4 (SEC-03), #5 (SEC-04) and #8 (QLT-05). Row #3 (QLT-02,
    `delete event.request?.data`) becomes moot, because S4 requires the allow-list `scrubSentryEvent` by name and no
    longer accepts a `delete` pattern. Its tests go, or are rewritten as T6 failing fixtures. The `sendDefaultPii` rule
    and its failure message are removed.
  - **scrum-master (STORY-01.08 Dev Context; quote, do not re-derive):** "Sentry per architecture §8 'Sentry contract'
    (v1.0.15): `@sentry/nextjs` 11 pinned exactly; one `Sentry.init` in `src/sentry.server.config.ts`, imported in the
    Node.js branch of `register()`, and `onRequestError = Sentry.captureRequestError`; the S3 `dataCollection` block
    verbatim with `satisfies ExhaustiveDataCollection`; `beforeSend: scrubSentryEvent` from
    `src/server/log/sentry-scrub.ts` (S4 allow-list, unit-tested); no client or Edge init; no tracing, logs or
    metrics. The C54 (b) test is `tests/integration/sentry-envelope.test.ts` (whole serialised envelope, §8)."
  - **NUT-97 developer and QA (Dev Context; no new AC):** `GLOBAL` reservation and fail-closed policy per §8
    "Sign-up throttle" (QA-OQ-2, QA-OQ-4). X-01 (e) stays strict. X-04 expectations are confirmed. AC17-07: a purge
    failure is logged as `auth.throttle.bookkeeping_failed` and does not fail the request.
  - **product-owner:** QA-OQ-1. Architecture view: count `success = false` rows only (failed or in flight, including
    the attempt being decided) per `ACCOUNT` and per `IP` key, refused when the count is greater than 5. A success is
    never counted and never deletes or resets rows; an `IP` reset on success would let one owned account unlock brute
    force against others. This matches T1's `@default(false)` and QA's A-1. OQ-ARCH-15 placement (recommendation above:
    one AC in STORY-02.04).
- **v1.0.14 (2026-12-15; Jira NUT-1, NUT-97, NUT-98, NUT-117, NUT-119; GitHub #61, #67). Exact lines for the
  scrum-master to add to each story's Dev Context. Quote them; do not re-derive.**
  - **STORY-01.12 "Database sessions are UTC, enforced" (C41 enabler, 1 pt, EPIC-01; D-039 (4), C64; amended by
    C66; this text was NUT-97 item 1 before the amendment):**
    1. "**C41, database sessions are UTC (architecture §5.3 'Database time zone', v1.0.14):** this story ships the
       migration `<timestamp>_database_timezone_utc` (one `DO` block: `ALTER DATABASE` current database
       `SET timezone TO 'UTC'`), `tests/integration/database-timezone.test.ts` (`SHOW TIME ZONE` = `UTC` through
       `getDb()` and through a direct connection; `pg_db_role_setting` holds `timezone=UTC`; a query-builder `Date`
       round trip and an `lt` boundary on a `timestamptz` column), and a `tests/config/` guard that no file in
       `src/`, `prisma/` or `scripts/` sets the session zone (`SET TIME ZONE`, `SET timezone`,
       `set_config('timezone'`, a `TimeZone` or `options=` connection parameter). On `master` before the NUT-97 story
       gate and before NUT-98 T4. If `migrate deploy` is refused on Neon, A-ARCH-14 and C67 apply. `restore.sh` and
       `verify.sh` are not in this story (STORY-13.03)."
  - **NUT-97 (STORY-02.05):**
    1. "**C41 (architecture §5.3 'Database time zone' Placement, D-039 (4)):** this story does **not** ship the C41
       migration, test or guard. They are STORY-01.12, which must be on `master` before this story's gate."
    2. Replace the Dev Context line "Timestamps: … no raw `timestamptz` SQL until C41 is ruled (D-025 (2))" and the
       AC-17 words "(no raw SQL, so C41 is not needed)" with: "Purge and window counts use the query builder with a
       `Date` cutoff from an injectable `now`; `attempted_at` defaults to `now()`. This is correct because of the C41
       enabler STORY-01.12, which is on `master` before this story's gate. No raw SQL."
    3. "**`RATE_LIMIT_HMAC_SECRET` (§8 'The HMAC key'):** add to the **base** env schema, required on every
       `APP_ENV` (not only preview and ci), at least `MIN_AUTH_SECRET_LENGTH`, refused when equal to
       `BETTER_AUTH_SECRET` (message names both variables, never a value). CI makes a throwaway value per job as
       `ci.yml` and `nfr.yml` do for `BETTER_AUTH_SECRET`. Playwright, `e2e/support/next-server.ts` and Vitest use
       labelled non-secret constants (as `tests/support/auth-secret.ts`). Update `env.test.ts`, whose
       missing-variable list changes on purpose. Santhosh re-confirms the Preview value before the first sync:
       without it `vercel-build` fails."
    4. Replace "`ResultError` in `src/lib/result.ts` has no `retryAfter` yet (add it…)" with: "`ResultError` already
       declares `retryAfter?` and `requestId?`. What is missing is a way to set them: per §6 'Setting the optional
       fields', change `fail` and `AppError` to take one `ErrorDetails` object `{ fieldErrors?, reason?, retryAfter?,
       requestId? }` (`reason` is typed by C57 in NUT-119; this story may leave it out of the type). Update the about
       6 existing call sites in `src/actions/auth.ts` and `src/server/email/email-sender.ts`. `fail` copies only keys
       that are set."
    5. "**`retryAfter` is fixed per action (§6, §8 Response, A-ARCH-13 decided):** `LOGIN` 900, `SIGNUP` 3600 (also
       when `GLOBAL` trips), constants in `src/config/rate-limits.ts`, never computed from the tripped key's rows.
       Tests assert the exact value for every key." For the product-owner: AC-1 and AC-9 read "with `retryAfter` 900"
       and "with `retryAfter` 3600, identical whichever key tripped".
    6. "**Client IP parsing (§8):** first `x-forwarded-for` value, trimmed, `node:net` `isIP`; `::ffff:a.b.c.d`
       counts as IPv4; IPv6 cut to /64; a non-IP value counts as missing."
    7. Dependencies line: "A-ARCH-13 is decided (architecture v1.0.14); values are config; no product-manager
       confirmation is needed for Ready."
    8. "**Login order, G-1 confirmed (§8 'Login throttle order', C66):** `IP` attempt recorded and counted → one
       indexed `app_user` read by the normalised identifier, without hashing, the same for known and unknown
       identifiers → `ACCOUNT` attempt recorded and counted (account id when found, else the normalised identifier)
       → password verification. A throttled refusal makes 0 Argon2id calls (§8 rule 4 amended); every other outcome
       makes exactly 1." (AC-3, AC-4, AC-5; no new AC.)
  - **NUT-98 (STORY-02.11):**
    1. "**C41 ruling on the D-025 raw `DELETE` (architecture §5.3 'Database time zone' point 5):** rewrite
       `deleteOutboxOlderThan` in `src/server/repositories/email-outbox.ts` with the query builder
       (`emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })`, return `count`). Keep the `days` and `now`
       validation. Do this (T4) only after STORY-01.12 (C41 migration) is on `master` (D-039 (4)). In
       `tests/integration/email-outbox.test.ts`, replace the three-zone DEF-015 case with the same boundary rows under
       the enforced default (the C41 invariant test in STORY-01.12 guards the root cause). Remove
       `src/server/repositories/email-outbox.ts` from the C44 raw-SQL call-site allow-list in the same PR, if that
       guard is already on `master`."
    2. "**Register order confirmed (§8, v1.0.14):** Zod → throttle → preview address check → common-password →
       lookups → hash. The attempt row holds only HMACs, so a refused preview address is still 'not saved' (D-030)."
    3. Sources line: "architecture v1.0.14" instead of "v1.0.13 … unchanged since v1.0.10 for this story" (§5.3 point 5
       and §8 'Sign-up throttle' order changed for this story; C45 and C46 are unchanged).
  - **NUT-117 (STORY-02.03):**
    1. Replace "NOT READY until C41 is ruled" with: "**C41 ruled (architecture v1.0.14 §5.3 'Database time zone'):**
       database sessions are UTC, enforced by STORY-01.12's migration and invariant test. Better Auth's `expires_at`
       writes and any expiry or cooldown filter in this story use the query builder with `Date` values. No raw
       `timestamptz` SQL and no session-zone change (config guard). STORY-01.12 and NUT-97 must be merged first
       (NUT-97 is already a dependency)."
    2. "**C44 guard:** after NUT-98 merges, the raw-SQL call-site allow-list is exactly `src/server/health.ts` and
       `prisma/seed/preview.ts` (D-025 (2) (d) lapsed, §5.3 point 5)."
    3. "**Resend cooldown:** `VERIFY_RESEND` uses the NUT-97 helper; a refusal is `RATE_LIMITED` with `retryAfter` 60
       (fixed, §6), set through `fail(..., { retryAfter })`."
  - **NUT-119 (STORY-02.07):**
    1. "**C55 implementation uses the §6 `ErrorDetails` object from NUT-97 (v1.0.14):** add `reason?: ErrorReason` to
       `ErrorDetails` and `ResultError`; the minor answer is `fail("VALIDATION", t("underAge"), { reason: "UNDERAGE" })`,
       with no `fieldErrors`. Do not add a positional parameter to `fail` or `AppError`."
    2. "**C56:** this story writes no `date_of_birth` after sign-up and creates no credential account outside sign-up,
       so §5.1 rule 2 'Every later write' and §8 rule 2 'Credential accounts created outside sign-up' do not apply.
       If a task changes that, stop: the story is not Ready without quoting them."
  - **product-owner:** NUT-97 AC-1, AC-9 and AC-17 wording above (items 2 and 5). STORY-01.12 per its block above
    (C64). OQ-ARCH-15 (lockout denial of service, §16). The S6 backup enabler STORY-13.03 (§9.7) gains two ACs:
    `restore.sh` sets the database time zone before `pg_restore`, and `verify.sh` fails unless `SHOW TIME ZONE` =
    `UTC`.
  - **qa-engineer:** C44 guard allow-list as above (three files until NUT-98 merges, then two). The session-zone
    guard sits next to it (STORY-01.12). The test design for NUT-97 asserts the exact `retryAfter` per key.
  - **orchestrator → Santhosh (C44 standards text, `docs/standards/coding-standards.md` §10):** apply the D-025 (2)
    line now as written. When NUT-98 merges, delete clause "(d) the outbox retention `DELETE` …" and add: "All
    `timestamptz` values go through the query builder; database sessions are UTC (architecture §5.3, C41) and code
    never changes the session zone." Re-confirm `RATE_LIMIT_HMAC_SECRET` in Vercel Preview before the first sync
    after NUT-97 merges.
  - **master:** C41 met (decision, enforcement and test owner set; the code lands with the C41 enabler STORY-01.12,
    D-039 (4)). C66 met by this amendment (G-1 in §8 "Login throttle order"; placement in §5.3). The D-025 (2)
    revisit is answered (back to the query builder in NUT-98; the exception lapses when it merges). C45's decision
    part was met in v1.0.9. C55 and C56 were met in v1.0.12, with implementation and hard limits in story DoRs. The
    architect parts of C39 (tree and STD-16) are met here; Santhosh's standards lines remain. Please record D-025's
    lapse in the decision log when NUT-98 merges.
- **v1.0.13 (2026-12-15; Jira NUT-1; GitHub #88; PRF-02, RISK-014):**
  - **scrum-master → developer:** put the "CI e2e sharding (PRF-02)" enabler (§9.2 "CI time budget", change and 4 ACs)
    first in Sprint 2. It must merge before any Sprint 2 story that adds e2e tests merges. Until it merges, every e2e
    story gate is under the Act stop-the-line rule. The Dev Context of every Sprint 2 story that adds e2e specs quotes
    T2 (engine-agnostic tests run on Chromium only; browser-dependent tests stay on all three engines).
  - **reviewer-performance:** from now on, every story gate whose PR adds or changes e2e tests or a CI workflow
    carries the per-engine budget table and projection in `performance.md` (§9.2 "Who checks"). NUT-16 PRF-02 and
    NUT-112 PRF-01 are answered.
  - **qa-engineer:** from the Sprint 2 regression on, each `sprint-NN-regression.md` records per-shard job times,
    test-step times, counts, the refreshed per-test figures, the band and a next-sprint forecast. Verify the enabler's
    AC 2 (passed + skipped per engine equals the unsharded total) from the job logs.
  - **orchestrator / master:** RISK-014 is re-scoped to job wall time (§15 row). Consider updating its trigger in the
    risk register from "> 1,000 minutes used by mid-month" to "any CI job above 70% of its `timeout-minutes` on a master
    push run" while the repository stays public. GitHub #88 keeps its other deferred Minors.
  - **orchestrator / product-owner:** the Vercel setting is now called "Enable access to System Environment Variables"
    (§9.5 action 1). Use the new name in future review packages and C23-style checks.
    `docs/08-sprint-reviews/sprint-01-review.md`, `sprint-01-feedback.md` and gate-log C23 keep the old name as
    historical record; do not rewrite them.
- **v1.0.12 (2026-12-14; Jira NUT-19; D-033 C55, C56):**
  - **scrum-master → developer (C57, the S2 consent-checkbox story's Dev Context and DoR), C55 implementation:**
    - `src/lib/errors.ts`: `ERROR_REASONS` (`UNDERAGE`), the `ErrorReason` type and the `REASON_CODE` map.
    - `src/lib/result.ts`: `reason?` on `ResultError`; `fail` and `AppError` accept it, and `failFromError` keeps it.
    - `registerAction`: the minor answer is `{ code: "VALIDATION", message: t("underAge"), reason: "UNDERAGE" }`
      with no `fieldErrors`.
    - `auth-outcome.ts`: detect the block by code and reason. The `underAge` label becomes display text only. Take the
      options-object signature from STD-08 together with the STD-02 `useUnderageBlock` extraction.
    - The §6 "Refusal reason" tests.
    - After merge, the `underAge` text freeze ends.
  - **scrum-master:** the stories that write `date_of_birth` after sign-up (S3 onboarding and missing-row case,
    settings profile edit) quote §5.1 rule 2 "Every later write". Any set-password, account-linking, admin or import
    account story quotes §8 rule 2 "Credential accounts created outside sign-up". Neither kind is Ready without
    the quote (C56 hard limit). The TGT-07 story (S3) quotes §4 "Refusal code": its signal is now
    `reason: "CALORIES_BELOW_MAINTENANCE"`.
  - **product-owner:** OQ-ARCH-14 (above).
  - **reviewer-quality / reviewer-standards:** comparing a server `message` or field text with a label to decide
    behaviour is a finding (§6).
  - **master:** C55 and C56 have their architecture decisions; C56's hard limits move into those stories' DoR.
- **v1.0.10 (2026-12-13; Jira NUT-1):** **scrum-master:** OQ-ARCH-13 is answered (D-030), so that Readiness
  condition of the EPIC-02 "Preview outbox hardening" enabler is met; its Dev Context also quotes the §8 register-time
  check (A-ARCH-12, decided). **product-manager:** OQ-ARCH-13 is done; A-ARCH-13 (sign-up limits) is still open to you.
- **v1.0.9 rulings (2026-12-13; Jira NUT-1, NUT-13, NUT-17; GitHub #61, #67, #68):**
  - **scrum-master:** the EPIC-02 "Preview outbox hardening" enabler (D-026 (7)) quotes §8 "Preview outbox", "Outbox
    retention without a scheduler" and "Developer pages", plus §9.5 action 3b and §9.7. It is Ready only after
    OQ-ARCH-13 is answered or A-ARCH-12 is accepted. STORY-02.03's Dev Context quotes the §8 token rule
    (`storeIdentifier: "hashed"` and its test) and NUT-17 SEC-05: with `requireEmailVerification: true`, a duplicate
    email gets a synthetic success with `token: null`, and both cases get one answer.
  - **product-owner:** add the §8 sign-up throttle to the **S2 backlog** (in STORY-02.05 with AUTH-06, or as its own
    S2 story). It is the exit criterion of the NUT-17 SEC-01 condition. The architect does not write the story.
  - **product-manager:** OQ-ARCH-13 by Thu 17 Dec. Confirm or change A-ARCH-13 (sign-up limits).
  - **qa-engineer:** `nfr.yml` per §7 "`nfr.yml` measures the signed-in Diary" (PRF-01), before the next dispatch.
    Test conditions for C45, C46 and the sign-up throttle are listed in §8.
  - **developer, NUT-17 or NUT-18 (one line):** the post-sign-in redirect targets `/diary/<today>`, not `/diary`
    (§7 item 5). Take it in whichever PR touches the action next.
  - **developer (hardening story):** C45 in `email-policy.ts`, `create-email-sender.ts` and `services/outbox.ts`;
    C42 purge on write in `services/email.ts`; C46 in `proxy.ts`, `env-schema.ts` and `.env.example`; SEC-05 lines in
    README and `.env.example`. **(S6 backup enabler):** `--exclude-table-data=email_outbox` (§9.7).
  - **master:** C42, C45 and C46 have their architecture decisions (D-026 asked for them by Thu 17 Dec). OQ-ARCH-12 is
    closed. Recommend the D-013 extension for NUT-17 SEC-01 with the exit criterion "sign-up throttle **and** AUTH-06
    on `master`".
  - **orchestrator → Santhosh:** §9.5 action 3b (`DEV_PAGES_KEY`) before the first sync after the hardening story.
    The C47 checklist line goes in every review package.
- **v1.0.8 JS budget ruling (2026-12-12; Jira NUT-17, NUT-18; §7 "Form routes"):**
  - **developer, NUT-17:**
    - Move the zod-free parts of `contracts/auth.ts` to `contracts/auth-fields.ts`: field names, message keys,
      `isRegisterErrorKey` and the length constants. `auth.ts` keeps the schema and re-exports them.
    - `zodFormResolver` takes a loader and caches the promise. A failed load passes the values through and is retried
      (rule 3).
    - `RegisterForm` preloads the schema on mount.
    - Add the lint guard and its probe (rule 5).
    - Tests: the resolver with a loader (success, failure falls through, a single import), and the existing form and
      e2e on-blur cases unchanged.
    - The PR states `/register`, `/login` (if present), `/diary/[date]` and `/` in bytes and KiB, plus the deferred
      schema chunk.
    - Only if `/register` is still above 204,800 B after this: implement #47 in this story, as ruled in §10 UI rule 2.
  - **developer, NUT-18:** build `/login` the same way from the first commit: `contracts/login.ts` (schema) plus
    `login-fields.ts` if the form needs constants. Same resolver, preload and PR figures.
  - **reviewer-performance:** gate treatment in §7 "Form routes". Check that no first-load chunk of `/register` or
    `/login` holds `_zod` (grep the chunk files listed in `.next/diagnostics/route-bundle-stats.json`).
  - **developer, #35:** add the Zod-in-first-load assertion and the deferred-chunk listing (§7 script notes).
  - **developer, #47:** the generation point is ruled (§10 UI rule 2): a committed `cn-tables.generated.ts`,
    `npm run cn:build`, and the staleness guard test. Due before the first S2 story that adds client code to
    `/diary/[date]`, or earlier through the NUT-17/18 fallback.
  - **scrum-master:** the S2 story that adds the consent checkbox to `/register` quotes the §7 re-measure rule.
- **v1.0.7 rulings (2026-12-11; Jira NUT-15, NUT-17, NUT-18, NUT-19):**
  - **developer, NUT-15:** add `tests/config/message-files.test.ts` and the STD-02 drift assertion (§10 exception). No
    other code change for STD-01.
  - **developer, NUT-17:**
    - §8 "Sign-up and sign-in surface" rules 1-3 and 5. Do not create `api/auth/[...all]`. Use `nextCookies()`.
    - Prisma adapter `transaction: true` (§5.1 rule 1).
    - `input: false` fields, `username` plugin limits, `rateLimit.enabled: false`.
    - No IP address or user agent on sessions (§5.1 rule 4).
    - The common-password file in `outputFileTracingIncludes`, with the `.nft.json` test.
    - Zod imports per §8 (relative `.ts` path in Node-run files).
    - Exact session cookie attributes in the PR (§8 inventory).
  - **developer, NUT-18:** login and logout through actions only (§8 rule 1); the one-Argon2id timing rule (§8 rule 4).
  - **developer, NUT-19:** the registration context and `user.create.before` guard (§8 rule 2). The atomic
    user-and-profile write: transaction first, the conditioned fallback only if the spike requires it (§5.1 rule 1).
    No backfill (§5.1 rule 2).
  - **qa-engineer:** NUT-17 AC-9 and NUT-19 AC-5: direct `/api/auth/*` requests now get 404, so assert 404 and 0 rows
    there. Test origin rejection on the Server Action. NUT-17 QA OQ-1 / NUT-19 OQ-2: a bypass stays a defect at the
    QA-proposed severity. NUT-18 OQ-1 default (one Argon2 operation per path) is the binding rule. NUT-19 OQ-7: the
    Sentry half of AC-7 stays a dormant check, carried into STORY-01.08.
  - **product-owner:** NUT-19 AC-1 wording only if the compensating-delete fallback is used (§5.1 rule 1). NUT-17 AC-1:
    drop `auth_verification` from the cascade clause (§5.1 rule 3).
  - **scrum-master:** the S3 story that first reads `profile` gets a missing-row AC (§5.1 rule 2). The first
    `react-remove-scroll` story quotes the §8 trigger.
  - **orchestrator:** coding standards §7 says "initial JS ≤ 200 KB gzipped". It needs the KiB wording from §7, through
    the owner of `docs/standards/` (NUT-15 PRF-01). Record the STD-01 exception in the decision log (master). Not ruled
    in this pass: PRF-03 (`cn` compiled-mode spike) and where the Toaster goes on the Diary. Both are due before the first
    S2 story that adds client code to `/diary/[date]`.
- **NUT-15 rulings (v1.0.6, 2026-12-11; Jira NUT-15):**
  - **scrum-master (S2 wave):** add `/dev/fail` and `global-error.tsx` to STORY-01.08's ACs as §8 error surfaces
    describes ([#45](https://github.com/sankumar76/Nutrelia-App/issues/45)). H6b (13 Jan) depends on STORY-01.08 being
    merged and synced.
  - **developer, NUT-15:** `sidebar_state` as in the §8 cookie inventory (`Secure` on HTTPS, allow-list read). No
    `/dev/fail` or `global-error.tsx` in NUT-15.
  - **qa-engineer, NUT-15:** `nfr.yml` with the §7 assertions; render delay ≤ 300 ms reported as a diagnostic only.
    AC9-02 expects `Max-Age` 1 year.
  - **developer / product-owner, STORY-13.01:** the privacy page lists the §8 cookie inventory.
- **NUT-14 / #33 rulings (v1.0.5, 2026-12-05):**
  - **developer, NUT-14 change required** (the consolidated fix pass):
    - (1) QLT-03: configure `cn` in `src/lib/utils.ts` with `createCn` from `cn/config`, extending `font-size`
      (`h1`, `h2`, `body`, `small`) and `shadow` (`elevated`). Re-point every `src/components/ui/*` import to
      `@/lib/utils`, and add the two `utils.test.ts` cases (§10 UI rule 2).
    - (2) One `no-restricted-imports` rule: `sonner` only in `src/components/ui/sonner.tsx`; `cn` and `cn/config`
      only in `src/lib/utils.ts`. Add a probe in `tests/lint` (§8, §10).
    - (3) List `baseColor: "neutral"` among the PR's deviations (STD-07; accepted, ADR-005 amended).

    Nothing else in NUT-14 changes: the CSP, `field`, Zod and Inter stay as they are.
  - **developer, NUT-15:** in the first commit, add `style-src-attr 'unsafe-inline'` and update the tests that pin
    the CSP (ADR-007). If the shell uses tooltips, add `TooltipProvider` in the `(app)` layout and re-measure the
    budget (§7).
  - **developer, NUT-17:**
    - `zod-config.ts` re-exports `z`, with `no-restricted-imports` on `zod` (§8);
    - consent uses `z.literal(true)` on the server (§8); v1.0.7: this binds the first story with a consent checkbox
      (S2), not NUT-17;
    - the form follows §10 UI rule 1.
  - **developer, the first story that mounts a `react-remove-scroll` component** (v1.0.7 trigger, NUT-15 SEC-03;
    list in §8): `setNonce` through `get-nonce` (§8).
  - **developer, #30:** add the SEC-12 message and `VERCEL` changes (§9.2 rule 1).
  - **qa-engineer:** update the NUT-11 and NUT-14 CSP assertions in the PR that lands ADR-007. Add the in-form hidden
    input check (computed `opacity: 0`) from ADR-007 Verification. Keep confirming `Generated Prisma Client` in the
    Vercel log (QLT-10).
  - **product-owner:** place [#35](https://github.com/sankumar76/Nutrelia-App/issues/35) (JS budget CI check),
    suggested with NUT-16 or as a Sprint 2 enabler.
  - **master:** STD-01 (Major) clears with the §11 approval plus NUT-14 change (1). SEC-04 is answered in §11. Lower
    RISK-017 only after the first fork build shows the generated client (C23).
- **NUT-12 rulings (v1.0.4, 2026-12-04):** *developer (NUT-12):* add `GET /api/live` and keep `/api/health` as is
  (§6 probe rule); `postinstall` and the CI step removal (§9.2 rule 3); the extra guard rows (§9.2 rule 1, SEC-01). The
  full list is on Jira NUT-12. AC-6 is unchanged; `/api/live` is an architecture addition recorded in the Dev Record, not
  a new AC. *qa-engineer:* add test conditions for `/api/live` (200, body exactly `{ "status": "ok" }`, `no-store`, still
  200 with the database stopped) and the SEC-01 guard rows; verify PRF-02 by the CI `quality` job passing without the
  explicit generate step (a clean checkout). *product-manager:* restate PRD NFR-08's measurement column: the 3–5 min
  monitor targets the DB-free `/api/live`, so it measures app and platform availability; database availability is
  evidenced by Sentry 5xx alerts and the backup runs (a scheduled database probe would exhaust Neon Free compute, §9.4).
  No target changes. *scrum-master (STORY-02.02):* quote §9.2 rule 4 (seed guard) in the Dev Context.
- **NUT-11 rulings (2026-12-04):** *product-owner:* add the warm-TTFB step (§7, PRF-04) to the S2 review package; NUT-12
  AC-3 stays as written, and the `vercel-build` rules in §9.2 (unknown `VERCEL_ENV` fails closed; env check before
  migrate) are its technical reading, no AC change needed. *developer (NUT-12):* follow §9.2 rules 1 and 2. *developer
  (NUT-11, B16):* remove the root-layout `NextIntlClientProvider` per §10. *orchestrator:* the `ci-gate` pattern (§9.2)
  when branch protection is enabled. *qa-engineer:* AC3-08 unknown values now expect refusal (exit 1).
- **product-manager (C10, in progress):** NFR-12 / A-06 still say Neon Free has 0.5 GB. It is now 1 GB per project, and compute
  (100 CU-h), not storage, is the binding limit (§9.4). NFR-08's "1-min external uptime monitor" likely needs a paid monitor:
  accept a 3–5 min interval or budget one. The release plan's S2 row still promises date arrows and the SCR-11 picker
  (§12 row 5). Carried: profile photo deferred (A-ARCH-05); UX A-04/A-25 upload limits exceed Vercel's 4.5 MB body limit
  (v1.1, §12 row 12).
- **product-owner (C12) / scrum-master:** please confirm A-ARCH-09 in the TGT-07 ACs (S3). §5.3 gives the architecture position
  on BR-005/BR-006 from S5: a full snapshot in LOG-18 and copy-to-My-Foods in `addEntries`. S1 needs the "project setup"
  enabler first (repo scaffold, CI per §9.2, `vercel.json`, env schema, Docker Compose, shadcn init, `vercel-build` script) so
  the first fork preview builds green by 10 Dec. FDB-08 (S5) ships with the synthetic reference CSV until H4. Keep the restore
  drill and the ZAP run in S8 so S9 stays free for its four FRs.
- **product-owner (F-04, v1.0.1):** add a 0.5-story EPIC-13 enabler, *Daily encrypted backup job and restore tooling*, with
  the six ACs in §9.7. Take the backup job out of STORY-13.02, which keeps the drill record (from the H6c report), the e2e
  release package and ZAP. EPIC-13 needs these updates:
  - EAC-1 names the drill source (H6c report) and the RPO evidence (largest gap between runs ≤ 24 h).
  - The dependencies line changes from "H6 by 13 Jan" to "H6a by 6 Jan, H6b by 13 Jan, H6c 12 or 13 Jan".
  - The enabler count goes from 8.5 to 9, and the epic's sprints become S6 and S8.
- **scrum-master (F-04):** place the new enabler in **S6** as a parallel lane next to the parser work (it touches only
  `ops/backup/**` and `backup.yml`). S6 goes from 9.5 to 10. Fallback: the first slot of S7, with H6a by Fri 8 Jan. Total ≈ 81 stories.
  Confirm in the 17 Dec re-forecast.
- **orchestrator / master:** replace H6 in `docs/project-state.md` and RISK-008 with H6a (backup switch-on, **Wed 6 Jan**;
  ask Santhosh with the S5 review on 1 Jan), H6b (Sentry, monitor, alert test, Wed 13 Jan) and H6c (restore drill, 12 or 13 Jan).
  The steps are in §9.5 actions 8a, 8b and 9. Close F-04 once product-owner and scrum-master apply the items above.
- **reviewer-security (S6 story):** check that `BACKUP_DATABASE_URL` is referenced only in the `backup` job, that no workflow
  prints it, and that no plaintext dump is uploaded.
- **ux-expert / product-owner:** v1.0 has no Dashboard: landing, first-time hint and SCR-31 banner sit on the Diary. The bottom
  bar and sidebar show only v1.0 destinations, and Add food tabs are limited to All / My Foods (§12 rows 10, 11, 13). TGT-07
  banner placement and the disabled Lose option are in §4. If UX wants different wording, it goes in `en.json`.
- **qa-engineer:** synthetic reference CSV (~60 rows) and the 20,000-row generator; phrase set ≥ 100 meals / ≥ 300 items,
  scored per meal (D-006), before S6. Dispatch `nfr.yml` once per sprint (Lighthouse, k6, ZAP on a local build). The hosted
  preview is not reachable by agents (Vercel Authentication on the fork), so verify review steps on a local build of the
  named commit.
- **orchestrator / product-owner:** each review package names the `sankumar76` `master` commit, lists any "also included"
  next-sprint stories, and opens with Santhosh's three steps (§9.5 action 6), including the S9 review on 19 Jan. `sprint/NN`
  branches do not reach the preview. Remind Santhosh of §9.5 actions 1–3 and 5 (H1, H2) by 10 Dec and action 4 (H3, Resend)
  by 15 Dec.
