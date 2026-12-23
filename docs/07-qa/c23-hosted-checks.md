# C23 hosted checks (NUT-12 H-01..H-09, QLT-10, SEC-12) and C19 (NUT-11 SEC-10) - evidence record

- **Recorded by:** qa-engineer, 2026-12-15 (Sprint 1 customer review; fork at `master` `fa4ef99`, D-034)
- **Evidence from:** Santhosh (delivery lead), who ran the checks on the fork's Vercel project and reported them on 2026-12-15 (task brief relayed by the orchestrator, and his answers in the "C23 hosted checks" table of `docs/08-sprint-reviews/sprint-01-feedback.md`). QA has no access to the hosted preview (NFR-20), so nothing here was seen first-hand (D-002a). Nothing was run for this record; it is documentation only.
- **Test design source:** `docs/07-qa/NUT-12-test-cases.md` section 12 (H-01..H-09); `docs/06-reviews/NUT-11/security.md` SEC-10; `docs/06-reviews/NUT-12/quality.md` QLT-10; `docs/06-reviews/NUT-12/security.md` SEC-12.
- **Result key:** Pass = reported as expected. Not recorded = no evidence was given; it is **not** passed and is **not** a failure. n/a = the design says not to test it.

## 1. Results

| ID | Check | Expected | Observed | Source | Result |
|----|-------|----------|----------|--------|--------|
| H-01 | Build log order on the Preview build of `fa4ef99` | `prisma migrate deploy`, then `prisma db seed`, then the Next.js build; build Ready; no connection string or password in the log | Log order correct; no secrets in the log; Preview deployment READY (also in D-034). The feedback row reads "Same as described" | Santhosh 2026-12-15; feedback form row "H-01 log order"; D-034 for "READY" | **Pass** for log order and no secrets. Not separately reported: that the `..._enable_pg_trgm` migration line shows as applied (covered by H-07) |
| H-02 | Settings, Build and Deployment: Build Command is the default (no Override); log shows `vercel-build` ran | `vercel-build` script runs, not plain `build` | **Answered 2026-12-23 (D-081 A1), owner-reported, on the Preview at `01f4dcf`:** Override is off; log shows `Running "npm run vercel-build"`, then `vercel-build: prisma migrate deploy`, `vercel-build: prisma db seed`, `vercel-build: next build`, in that order. Details in section 6. (On 2026-12-15 there was no row in the feedback form and nothing was reported.) | Santhosh, relayed by the coordinator 2026-12-23 (D-081 Part A, A1) | **Pass** (owner-reported). Supersedes the 2026-12-15 "Not recorded" |
| H-03 | Settings, Functions: region Singapore (`sin1`) | `sin1` | Not reported | none | **Not recorded** |
| H-04 | `<preview>/api/health` while signed in to Vercel | `{"status":"ok","db":"ok"}` and nothing else | Not reported | none | **Not recorded** |
| H-05 | `/api/health` again after more than 5 minutes idle (Neon scale-to-zero) | Still `ok`; first call may be 0.5 to 1 s slower | Not reported | none | **Not recorded** |
| H-06 | Second build with no new commits | "No pending migrations to apply"; seed finishes; build succeeds | Not reported | none | **Not recorded** |
| H-07 | Neon console, `nutrelia-preview` / `preview/master`: `_prisma_migrations` has one migration, no other tables (**D-081 A6 now expects 6 rows**, newest `_database_timezone_utc`; see section 6.2) | As stated | Not reported | none | **Not recorded** |
| H-08 | Vercel Environment Variables: `DATABASE_URL` (host has `-pooler`) and `DATABASE_URL_UNPOOLED` exist for Preview. **Added 2026-12-23 (gate-log `4d76e6e`, D-077): both are NOT set for Production** (never paste values); see section 4 | Both exist for Preview, and neither exists for Production | Not reported. Indirect support only: the migration step ran and the build is READY, which needs the direct URL. The variable list was not checked | none | **Not recorded** |
| H-09 | Do not create a Production deployment or `release` branch to test the guard | n/a; guard tested locally by QA | Santhosh did not run a test. A Production build happened by accident (Production Branch was `master`) and the guard refused it. Per D-034 (rejected alternative c) this does not close H-09: it is a do-not-test instruction, not a check | D-034; gate-log addendum 3 | **n/a** (see Production refusal row) |
| QLT-10 | `Generated Prisma Client` appears in the Vercel build log (install part) | Text present | Yes | Santhosh 2026-12-15; feedback form row | **Pass** |
| Production refusal (AC-4, hosted) | The Production build is refused by the guard, with the AC-4 wording | `vercel-build refuses to run when VERCEL_ENV is production...` | Seen in Santhosh's earlier Production build log, as recorded in D-034 and gate-log addendum 3. The full line was not pasted into this record. **The feedback form's "refusal message" row holds `[NEXT_NO_VERSION] No Next.js version detected...`. That is a different build error (Root Directory misconfiguration) and is unrelated to the guard. It is not the refusal and is not counted as evidence either way** | Santhosh 2026-12-15 via the earlier Production build log; D-034; gate-log addendum 3. Not the feedback row | **Pass** for "guard refused a Production build" (AC-4 hosted corroboration; local AC4 tests remain the primary evidence). The exact wording was not compared here |
| SEC-12 | "Enable access to System Environment Variables" (Vercel's current name for "Automatically expose System Environment Variables") is on | On | Yes. The feedback form still uses the old name | Santhosh 2026-12-15; feedback form row | **Pass**. Supported by the fact that the guard saw `VERCEL_ENV` and refused |
| C19 / SEC-10 | `curl -sI <preview>/abc/` (the trailing-slash 308): does it carry `Strict-Transport-Security`? | Recorded, whatever the result (the review expected the 308 to lack static headers on `next start`) | **Yes, the 308 carries `Strict-Transport-Security`** | Santhosh 2026-12-15; feedback form row | **Pass** (recorded) |

## 2. What the evidence does and does not show

- **C19:** the HSTS gap that SEC-10 expected on a self-hosted `next start` is not present on the Vercel preview. Not recorded: the header value, whether it was added by Vercel's edge or by the app, and whether the other static headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`) are on the 308. The condition asks for HSTS only. The preview needs a Vercel sign-in, so the exact preview address is not written here.
- **H-01:** the feedback row says "Same as described". The description is log order plus no secrets. The `pg_trgm` migration line was not reported on its own.
- **H-02..H-08:** the feedback form has no row for them, so they were never asked in the review package and had no evidence on 2026-12-15. They are not failures. **H-02 was answered on 2026-12-23 (section 6); H-03..H-08 remain pending.**
- **Environment note:** the Sprint 1 "C23 hosted checks" table asks "Refusal message text from the first build that ran as Production". The `NEXT_NO_VERSION` answer there came from a different, misconfigured build. Product-owner may want to reword the row. The guard's own message is defined in `scripts/vercel-build.ts` (`vercel-build refuses to run...`).
- **Defects:** none raised. No check failed.
- **C112 (Vercel Production build incident, 2026-12-22/23):** recorded in section 4.

## 3. Recommendation per condition

| Condition | Recommendation | Reason |
|-----------|----------------|--------|
| **C19** (NUT-11 SEC-10, due Sat 12 Dec) | **Close.** | It asked for one measurement: record HSTS on the 308. It is recorded (present), with Santhosh as source. GitHub #14 stays open for its other items (QLT-12 / C21). Optional: the architect notes that the NUT-11 comment about redirects not carrying headers applies to `next start`, not Vercel. |
| **C23** (NUT-12 H-01..H-09, QLT-10, SEC-12, with C19) | **Do not close yet. Narrow it** to H-02..H-08 (seven checks, all in Vercel and Neon settings plus `/api/health`; about 10 minutes for Santhosh). H-01, QLT-10, SEC-12 and the hosted guard refusal are done; H-09 is n/a. | Seven of the nine H-rows have no evidence, and "not asked" cannot be recorded as passed. Master decides whether to close C23 with H-02..H-08 carried as a named residual (for example to the S2 first story gate) or to hold it open. QA's view: no risk is known to be hanging on them, because H-02, H-04 and H-08 are indirectly supported by a READY build, but indirect support is not a pass. |

**Suggested ask to Santhosh for the narrowed C23** (add as rows to the review package or reply on NUT-1): H-02 Build Command has no Override; H-03 Functions region is Singapore; H-04 `/api/health` returns `{"status":"ok","db":"ok"}`; H-05 same after 5+ minutes idle, note the delay; H-06 second build says "No pending migrations to apply"; H-07 Neon `_prisma_migrations` has one migration, no other tables; H-08 `DATABASE_URL` and `DATABASE_URL_UNPOOLED` exist for Preview, the pooled host has `-pooler`.

## 4. C112 (Vercel Production build incident, D-073): hosted-check results, 2026-12-23

- **Recorded by:** qa-engineer, 2026-12-23. Documentation only: nothing was run, and QA did not touch Vercel.
- **Evidence from:** Santhosh (delivery lead), relayed by the coordinator and master. QA has no access to the Vercel project (NFR-20, D-002a), so nothing here was seen first-hand. The evidence standard is the same as D-034 and D-037 (9).
- **Rulings applied:** D-073 (C112 defined), D-074, D-076 (`8dce728`), D-077 (`64dcc73`). Gate-log records: "C112 (a) and (e) closed" (`4d76e6e`), "Rulings on the D-074 (3) findings" (D-076) and "C112 (b) met, HS-4 confirmed held" (D-077).
- **Related NUT-12 AC:** AC-4 (Production refusal). This is the second hosted instance, after 2026-12-15.

### 4.1 C112 results

| C112 | Check | Expected | Observed | Source | Result |
|------|-------|----------|----------|--------|--------|
| (a) | The refusal log line, copied from the failed Production build of `23556ab` | `vercel-build refuses to run when VERCEL_ENV is production...` and no step line | The line is present, printed once by the script (see 4.2). No line starts `vercel-build: ` | Santhosh, pasted log lines relayed 2026-12-23; `4d76e6e` ruling 1 | **Closed** (met) |
| (b) | Deployments filtered to Environment = Production show no READY deployment | None READY | **4 deployments, all Error, none READY** | Santhosh 2026-12-23, relayed; D-077 (1) | **Met.** HS-4 is confirmed held (D-077 (2)). The 4 Error records are kept and never deleted (D-076 (5)) |
| (c) | Branch Tracking shows `release` (set before a Preview is created), no `release` branch exists, and Create Deployment offers `master` as **Preview** | `master` offered as Preview | After the reset and a hard reload, Create Deployment still offers `master` only as Production (D-074, relayed 2026-12-23). No `release` branch was created | Santhosh 2026-12-23, relayed; D-074 (2) | **Open. Not met.** This is the only item that still stops a fork sync, Create Deployment, Redeploy or Promote (D-077 (2)) |
| (d), first half | What Branch Tracking showed before the reset | Recorded, whatever it was | It showed `master`. The 2026-12-15 reset (D-034) did not hold or was undone | Santhosh 2026-12-23, relayed; D-074 | **Answered** (recorded) |
| (d), second half | Did the build come from the sync push or from a Redeploy? | Recorded, whatever it was | **The failed Production build started by itself after Sync fork. He did not click Redeploy** | Santhosh, relayed 2026-12-23 (answer to D-076 Step 2 question 5) | **Answered by the user. Master's ruling on this evidence is pending** (see 4.3). QA records it and does not rule |
| (e) | No migration ran | No `prisma migrate deploy`, no seed, no build step | None ran: the log has no `vercel-build: ` step line, and the guard refuses before `parseEnv` | Same log lines as (a); `4d76e6e` ruling 1 | **Closed** (met) |

### 4.2 The (a) and (e) evidence: build of `23556ab`, relayed 2026-12-23

Lines as pasted by Santhosh (one unrelated npm warning, `Unknown env config "cache-dir"`, was left out by the relay; it is a Vercel build-image setting, not repository configuration, and no finding):

```
Running "npm run vercel-build"
> nutrelia@0.1.0 vercel-build
> node scripts/vercel-build.ts
vercel-build refuses to run when VERCEL_ENV is production: v1.0 has no production deployment, and migrations must never run there from a build. Nothing was changed.
Error: [BUILD_UTILS_SPAWN_1] Command "npm run vercel-build" exited with 1
```

Recognition rule (architecture §9.5 point 3), as applied by master in the `4d76e6e` record. QA reads the same lines and agrees:

| # | Rule | Result | Note |
|---|------|--------|------|
| R1 | Exactly one `vercel-build` line printed by the script | Pass (1) | The other 4 lines that contain the word are npm and Vercel framing (banner, two `>` echo lines, exit error). Architecture v1.0.37 narrowed the rule to script lines |
| R2 | It starts `vercel-build refuses to run when` and contains `is production` | Pass | Matches `PRODUCTION_REFUSAL` in `scripts/vercel-build.ts` at `23556ab`, plus " Nothing was changed." (master's reading; QA did not re-diff the file) |
| R3 | No line starts `vercel-build: ` | Pass (0) | The migrate, seed and build chain never started |
| R4 | The exit line belongs to the refusal | Pass | `exited with 1` follows the refusal line, with no Node error trace |

- **Not shown by this log:** which Production-scoped database variables exist. The guard refuses before `parseEnv`, so the log cannot show them. That half of (e) moved to **H-08**, which now also asks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are **not** set for Production (gate-log `4d76e6e` ruling 1; D-077 (1)). H-08 is **Not recorded** (section 1) and stays open, hard limit G8. If H-08 fails, Santhosh copies the `vercel-build` script lines of each of the 4 Error logs and master rules under D-073 (2) (ii). Only the `23556ab` log has been read against the rule.
- **Not shown:** the logs of the other 3 Error records, and the 2026-12-15 line beyond what D-034 and D-037 (9) record.

### 4.3 Expected results for the HS-4 incident (D-076 ruling 2) and rulings still pending

- **A CANCELED Production deployment is an expected result and holds HS-4** (D-076 (2)). It is what Ignored Build Step "Only build pre-production" (option (d)) should produce, and it applies to the optional single test sync (D-077 (4)) and to option (f1). It never reaches READY, has no build output and serves nothing. This holds only while it is never Redeployed or Promoted, and while Production shows no READY deployment (C112 (b)).
- **An ERROR Production deployment whose log meets the §9.5 point 3 rule (R1 to R4) holds HS-4 in the same way.** That is the case for the build of `23556ab` above.
- **Not expected, and not a pass:** a READY Production deployment (D-073 (2) (iii): HS-4 breached; note time and commit, remove it, report, master re-rules) and any line that starts `vercel-build: ` (D-073 (2) (ii): QA files a defect against NUT-12, Sev-1 if a `prisma migrate deploy` line appears, Sev-2 otherwise).
- **Do not delete** a CANCELED or ERROR Production record, and do not empty the Deployments list (D-076 (5)).
- **(d) Ignored Build Step:** it is a standing HS-4 control once on, until G8 (D-076 (5)). Nothing has been reported yet on whether it is on, whether it held after a reload, or whether "Enable access to System Environment Variables" is still on (D-076 (1)). **Not recorded.**
- **Pending, master:** a ruling on the latest evidence, the answer to C112 (d) second half (the build started by itself after Sync fork, no Redeploy). As of this record the gate log has no ruling on it. Until master rules, QA records the item as answered but not closed. QA's reading, for master to confirm or reject: it means the 22 Dec Production build came from the sync push, so a fork sync alone starts a Production build while Branch Tracking does not hold. That is consistent with D-074 (2) and with cause B. It is a reading, not a decision.
- **Defects:** none raised. The guard refused as designed, and no `vercel-build: ` line was reported.

## 5. Updates for other roles

- **orchestrator / project-state:** C112 (a), (b), (e) closed and (d) answered (second half pending master's ruling), recorded here 2026-12-23. C112 (c) stays Open and is the only item that stops a fork sync. QA's record obligation under D-073 (4), `4d76e6e` ruling 5 and D-077 is met by section 4.
- **orchestrator / project-state:** C19 to Closed 2026-12-15 (QA, this file). C23 stays Open, narrowed to H-02..H-08. Update 2026-12-23: H-02 passed (section 6), so C23 is narrowed to H-03..H-08.
- **product-owner:** the review package row "Refusal message text from the first build that ran as Production" invited the wrong build; reword or mark the item answered by D-034. Use the new setting name "Enable access to System Environment Variables" next to the old name.
- **QA:** `NUT-12-test-report.md` still says H-01..H-09 are not run. Left unchanged here; the update belongs with the C23 close.

## 6. D-081 Part A hosted checks (Preview `01f4dcf`): results as they arrive, 2026-12-23

- **Recorded by:** qa-engineer, 2026-12-23. Documentation only: nothing was run, QA did not touch Vercel or Neon and read no environment files.
- **Evidence from:** Santhosh (delivery lead), relayed by the coordinator on 2026-12-23. Owner-reported: QA has no access to the Vercel project or Neon (NFR-20, D-002a), so nothing here was seen first-hand. Migration names only; no values, connection strings or log bodies are recorded.
- **Step texts:** D-081 record in `docs/00-governance/gate-log.md`, Part A. This section records only what has been reported. Anything not listed as reported is **Pending**, not failed.

| D-081 | Maps to | Result | Notes |
|-------|---------|--------|-------|
| A1 | H-02 | **Pass** (owner-reported) | See 6.1 |
| A2 to A4 | H-03 to H-05 | **Pending** | Not reported yet |
| A5 | H-06 | **Pending, "later" by design** | Read from the build log of the next sync that adds no database change; do not Redeploy to test it |
| A6 | H-07 | **Pending** | See 6.2 |
| A7 | H-08 | **Pending** | Not reported yet |

### 6.1 A1 (H-02): reported result

| Item | Expected (D-081 A1) | Reported |
|------|---------------------|----------|
| Settings, Build and Deployment, Build Command | Override switch off | Off |
| Build log, build step | `Running "npm run vercel-build"` | Present |
| Step lines, in order | `vercel-build: prisma migrate deploy`, then `vercel-build: prisma db seed`, then `vercel-build: next build` | Present, in that order |
| Migrations applied (names only) | Write down the names, or "none listed" | `20261215180000_auth_attempt` and `20261215190000_database_timezone_utc` |
| Migrate result line | Not asked by A1 | "All migrations have been successfully applied.", followed by `vercel-build: prisma db seed` |

- **Reading (QA):** the Override is off and the build ran the `vercel-build` script, not plain `build`, so H-02 passes as owner-reported. The order matches the H-01 order. A Preview build is the case where the three step lines are expected; this is not the Production refusal case of section 4.
- **Not shown by A1:** the final result of `next build` and the deployment status. READY at `01f4dcf` is recorded elsewhere (D-080 Step 8, D-081), not by this check.

### 6.2 A6 (H-07): note, still Pending

- The two applies in 6.1 mean the Preview database was **2 migrations behind** before this build: it had not received `20261215180000_auth_attempt` or `20261215190000_database_timezone_utc` until the `01f4dcf` build.
- A6 still expects **6 rows**, every row with `finished_at` set, `rolled_back_at` empty, and the newest `migration_name` ending `_database_timezone_utc`. The 6 comes from `prisma/migrations` at `01f4dcf` (D-081 record). It supersedes the "one migration" in the 2026-12-15 H-07 row.
- The A1 log is consistent with the newest-row part but does not replace A6: a log line is not the table. A6 stays Pending until the Neon row count is reported.

### 6.3 Updates for other roles

- **orchestrator / project-state:** C23 narrowed from H-02..H-08 to H-03..H-08 (H-02 Pass, owner-reported, 2026-12-23). C23 stays Open, hard limit G8.
- **master:** no ruling needed for A1. For the A6 reading, note that the Preview database was 2 migrations behind before the `01f4dcf` build.
- **Defects:** none raised. No check failed.
