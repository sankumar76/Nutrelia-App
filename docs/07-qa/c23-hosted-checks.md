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
| H-03 | Settings, Functions: region Singapore (`sin1`) | `sin1` | **Reported 2026-12-23 (D-081 A2): found `iad1` in the dashboard, corrected by Santhosh** to `sin1`. **D-083 (1), 2026-12-24:** Pass once Part 2 (C116) reports `sin1` only for the functions of the `01f4dcf` Preview; not yet reported (section 8). (Not reported on 2026-12-15.) **2026-12-27 (D-083 Part 2):** `sin1` only (section 8.3). | Santhosh, relayed by the coordinator | **Pass** (owner-reported) |
| H-04 | `<preview>/api/health` while signed in to Vercel | `{"status":"ok","db":"ok"}` and nothing else | **2026-12-23 (D-081 A3):** exactly `{"status":"ok","db":"ok"}` | Santhosh, relayed by the coordinator | **Pass** (owner-reported) |
| H-05 | `/api/health` again after more than 5 minutes idle (Neon scale-to-zero) | Still `ok`; first call may be 0.5 to 1 s slower | **2026-12-23 (D-081 A4):** after 6 minutes idle the first response took about 20 s. The body was exact. **D-083 (2):** Pass on the written criterion (exact body); the ~20 s is an **observation**, cause not proven (section 8.1). **2026-12-27 (D-083 Part 3):** 2.43 s first wait after idle, 1.08 s after a reload (section 8.3). | Santhosh, relayed by the coordinator | **Pass** (owner-reported), with observation |
| H-06 | Second build with no new commits | "No pending migrations to apply"; seed finishes; build succeeds | Not reported. **D-081 A5:** to be read from the build log of the next sync that adds no database change. **2026-12-28 (C120 sync, `9d2909d`):** "No pending migrations to apply" and the build succeeded (section 8.8) | Santhosh, relayed by the coordinator | **Pass** (owner-reported) |
| H-07 | Neon console, `nutrelia-preview` / `preview/master`: `_prisma_migrations` has one migration, no other tables (**D-081 A6 now expects 6 rows**, newest `_database_timezone_utc`; see section 6.2) | As stated | **2026-12-23 (D-081 A6):** 6 rows; every `finished_at` set; `rolled_back_at` empty; newest ends `_database_timezone_utc` | Santhosh, relayed by the coordinator (one read-only `SELECT` in the Neon SQL Editor) | **Pass** (owner-reported) |
| H-08 | Vercel Environment Variables: `DATABASE_URL` (host has `-pooler`) and `DATABASE_URL_UNPOOLED` exist for Preview. **Added 2026-12-23 (gate-log `4d76e6e`, D-077): both are NOT set for Production** (never paste values); see section 4 | Both exist for Preview, and neither exists for Production | **2026-12-23 (D-081 A7):** `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are set for "Production and Preview". No `SENTRY_` name. `-pooler` not checkable (value shows empty in the UI). **D-083 (3):** Fail; passes only when Part 1 (C114) and Part 4 (C116) both pass. **2026-12-27 (D-083 Parts 1 and 4):** both variables show Preview only and no variable shows Production (scope half Pass); the pooler chart was empty (pooler half Inconclusive) (section 8). **D-084 (1), (6):** scope half met; pooler recheck with the next sync (section 8.6). **2026-12-28 (recheck B):** Pooler client connections above 0, so the pooler half passes (section 8.8). | Santhosh, relayed by the coordinator | **Pass** (owner-reported): scope and pooler |
| H-09 | Do not create a Production deployment or `release` branch to test the guard | n/a; guard tested locally by QA | Santhosh did not run a test. A Production build happened by accident (Production Branch was `master`) and the guard refused it. Per D-034 (rejected alternative c) this does not close H-09: it is a do-not-test instruction, not a check | D-034; gate-log addendum 3 | **n/a** (see Production refusal row) |
| QLT-10 | `Generated Prisma Client` appears in the Vercel build log (install part) | Text present | Yes | Santhosh 2026-12-15; feedback form row | **Pass** |
| Production refusal (AC-4, hosted) | The Production build is refused by the guard, with the AC-4 wording | `vercel-build refuses to run when VERCEL_ENV is production...` | Seen in Santhosh's earlier Production build log, as recorded in D-034 and gate-log addendum 3. The full line was not pasted into this record. **The feedback form's "refusal message" row holds `[NEXT_NO_VERSION] No Next.js version detected...`. That is a different build error (Root Directory misconfiguration) and is unrelated to the guard. It is not the refusal and is not counted as evidence either way** | Santhosh 2026-12-15 via the earlier Production build log; D-034; gate-log addendum 3. Not the feedback row | **Pass** for "guard refused a Production build" (AC-4 hosted corroboration; local AC4 tests remain the primary evidence). The exact wording was not compared here |
| SEC-12 | "Enable access to System Environment Variables" (Vercel's current name for "Automatically expose System Environment Variables") is on | On | Yes. The feedback form still uses the old name | Santhosh 2026-12-15; feedback form row | **Pass**. Supported by the fact that the guard saw `VERCEL_ENV` and refused |
| C19 / SEC-10 | `curl -sI <preview>/abc/` (the trailing-slash 308): does it carry `Strict-Transport-Security`? | Recorded, whatever the result (the review expected the 308 to lack static headers on `next start`) | **Yes, the 308 carries `Strict-Transport-Security`** | Santhosh 2026-12-15; feedback form row | **Pass** (recorded) |

## 2. What the evidence does and does not show

- **C19:** the HSTS gap that SEC-10 expected on a self-hosted `next start` is not present on the Vercel preview. Not recorded: the header value, whether it was added by Vercel's edge or by the app, and whether the other static headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`) are on the 308. The condition asks for HSTS only. The preview needs a Vercel sign-in, so the exact preview address is not written here.
- **H-01:** the feedback row says "Same as described". The description is log order plus no secrets. The `pg_trgm` migration line was not reported on its own.
- **H-02..H-08:** the feedback form has no row for them, so they were never asked in the review package and had no evidence on 2026-12-15. **Answered on 2026-12-23 (sections 6 and 7):** H-02, H-04 and H-07 pass; H-08 fails on scope; H-03 and H-05 waited for a ruling; H-06 waits for the next sync. **Ruled by D-083 on 2026-12-24 (section 8):** H-05 passes; H-03 is pending C116; H-08 fails until C114 and C116.
- **Environment note:** the Sprint 1 "C23 hosted checks" table asks "Refusal message text from the first build that ran as Production". The `NEXT_NO_VERSION` answer there came from a different, misconfigured build. Product-owner may want to reword the row. The guard's own message is defined in `scripts/vercel-build.ts` (`vercel-build refuses to run...`).
- **Update 2026-12-27:** H-03 passes. H-08 passes its scope half; its pooler half is Inconclusive. H-06 still waits for the next sync (section 8). D-084 closed A2 and A4; A7 stays open for the pooler half (section 8.6).
- **Update 2026-12-28:** H-06 and the H-08 pooler half pass (C120 sync and recheck B, section 8.8). No check is left open (section 8.9).
- **Defects:** none raised. No check had failed when this list was written; H-08 failed on 2026-12-23 (section 7.2).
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
| (c) | Branch Tracking shows `release` (set before a Preview is created), no `release` branch exists, and Create Deployment offers `master` as **Preview** | `master` offered as Preview | After the reset and a hard reload, Create Deployment still offers `master` only as Production (D-074, relayed 2026-12-23). No `release` branch was created. **Later (Step 8, after D-079):** the deployment from a single fork sync was Preview, READY, commit `01f4dcf` | Santhosh 2026-12-23, relayed; D-074 (2); D-081 | **Closed 2026-12-23** (D-081 (1): met by the Step 8 Preview). The D-074 (2) fork-sync stop ended |
| (d), first half | What Branch Tracking showed before the reset | Recorded, whatever it was | It showed `master`. The 2026-12-15 reset (D-034) did not hold or was undone | Santhosh 2026-12-23, relayed; D-074 | **Answered** (recorded) |
| (d), second half | Did the build come from the sync push or from a Redeploy? | Recorded, whatever it was | **The failed Production build started by itself after Sync fork. He did not click Redeploy** | Santhosh, relayed 2026-12-23 (answer to D-076 Step 2 question 5) | **Closed 2026-12-23** (D-078 (1): a push build from Sync fork; the setting in force was `master`, cause B; the Redeploy hypothesis is ruled out) |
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

- **Not shown by this log:** which Production-scoped database variables exist. The guard refuses before `parseEnv`, so the log cannot show them. That half of (e) moved to **H-08**, which now also asks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are **not** set for Production (gate-log `4d76e6e` ruling 1; D-077 (1)). H-08 was reported on 2026-12-23 and **fails on scope** (section 7.2); it stays open, hard limit G8. ~~If H-08 fails, Santhosh copies the `vercel-build` script lines of each of the 4 Error logs and master rules under D-073 (2) (ii).~~ **Superseded by D-083 (5)**: replaced by Part 5 (C115, section 8); these log reads are only the fallback if Part 5 cannot be run. Only the `23556ab` log has been read against the rule.
- **Not shown:** the logs of the other 3 Error records, and the 2026-12-15 line beyond what D-034 and D-037 (9) record.

### 4.3 Expected results for the HS-4 incident (D-076 ruling 2) and the closing rulings

- **A CANCELED Production deployment is an expected result and holds HS-4** (D-076 (2)). It is what Ignored Build Step "Only build pre-production" (option (d)) should produce, and it applies to the optional single test sync (D-077 (4)) and to option (f1). It never reaches READY, has no build output and serves nothing. This holds only while it is never Redeployed or Promoted, and while Production shows no READY deployment (C112 (b)).
- **An ERROR Production deployment whose log meets the §9.5 point 3 rule (R1 to R4) holds HS-4 in the same way.** That is the case for the build of `23556ab` above.
- **Not expected, and not a pass:** a READY Production deployment (D-073 (2) (iii): HS-4 breached; note time and commit, remove it, report, master re-rules) and any line that starts `vercel-build: ` (D-073 (2) (ii): QA files a defect against NUT-12, Sev-1 if a `prisma migrate deploy` line appears, Sev-2 otherwise).
- **Do not delete** a CANCELED or ERROR Production record, and do not empty the Deployments list (D-076 (5)).
- **(d) Ignored Build Step:** it is a standing HS-4 control once on, until G8 (D-076 (5)). Nothing has been reported yet on whether it is on, whether it held after a reload, or whether "Enable access to System Environment Variables" is still on (D-076 (1)). **Not recorded.**
- **Ruled (updated 2026-12-24):** D-078 (1) closed C112 (d): the 22 Dec Production build came from the Sync fork push while the setting in force was `master` (cause B). D-081 (1) then closed **C112 in full** ((a) to (e) all met), after the single Step 8 sync built `01f4dcf` as a READY Preview. The standing checks around every fork sync apply until G8 (D-081 (2)), and the separate D-083 (4) no-sync hold applies now (section 8).
- **Defects:** none raised. The guard refused as designed, and no `vercel-build: ` line was reported.

## 5. Updates for other roles

- **orchestrator / project-state:** C112 (a), (b), (e) closed and (d) answered (second half pending master's ruling), recorded here 2026-12-23. C112 (c) stays Open and is the only item that stops a fork sync. QA's record obligation under D-073 (4), `4d76e6e` ruling 5 and D-077 is met by section 4. **Update 2026-12-24:** (d) was closed by D-078 and (c) by D-081, so **C112 is closed in full**.
- **orchestrator / project-state:** C19 to Closed 2026-12-15 (QA, this file). C23 stays Open, narrowed to H-02..H-08. Update 2026-12-23: H-02 passed (section 6), so C23 is narrowed to H-03..H-08. Update 2026-12-24: H-04 and H-07 passed (section 7), so C23 is narrowed to H-03, H-05, H-06 and H-08. Update 2026-12-24 (D-083): H-05 passed (section 8), so C23 is narrowed to H-03, H-06 and H-08.
- **product-owner:** the review package row "Refusal message text from the first build that ran as Production" invited the wrong build; reword or mark the item answered by D-034. Use the new setting name "Enable access to System Environment Variables" next to the old name.
- **QA:** `NUT-12-test-report.md` still says H-01..H-09 are not run. Left unchanged here; the update belongs with the C23 close.

## 6. D-081 Part A hosted checks (Preview `01f4dcf`): results as they arrive, 2026-12-23

- **Recorded by:** qa-engineer, 2026-12-23. Documentation only: nothing was run, QA did not touch Vercel or Neon and read no environment files.
- **Evidence from:** Santhosh (delivery lead), relayed by the coordinator on 2026-12-23. Owner-reported: QA has no access to the Vercel project or Neon (NFR-20, D-002a), so nothing here was seen first-hand. Migration names only; no values, connection strings or log bodies are recorded.
- **Step texts:** D-081 record in `docs/00-governance/gate-log.md`, Part A. This section records only what has been reported. Anything not listed as reported is **Pending**, not failed.

| D-081 | Maps to | Result | Notes |
|-------|---------|--------|-------|
| A1 | H-02 | **Pass** (owner-reported) | See 6.1 |
| A2 | H-03 | **Pending C116** (D-083 (1)) | Found `iad1` in the dashboard, corrected by Santhosh. See sections 7 and 8 |
| A3 | H-04 | **Pass** (owner-reported) | See section 7 |
| A4 | H-05 | **Pass** (D-083 (2)) | About 20 s after idle, recorded as an observation; body exact. See sections 7 and 8 |
| A5 | H-06 | **Pending, "later" by design** | Read from the build log of the next sync that adds no database change; do not Redeploy to test it |
| A6 | H-07 | **Pass** (owner-reported) | 6 rows. See 6.2 and section 7 |
| A7 | H-08 | **Fail** until C114 and C116 (D-083 (3)) | See 7.2 and section 8 |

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

### 6.2 A6 (H-07): note (Pass reported later, section 7)

- The two applies in 6.1 mean the Preview database was **2 migrations behind** before this build: it had not received `20261215180000_auth_attempt` or `20261215190000_database_timezone_utc` until the `01f4dcf` build.
- A6 still expects **6 rows**, every row with `finished_at` set, `rolled_back_at` empty, and the newest `migration_name` ending `_database_timezone_utc`. The 6 comes from `prisma/migrations` at `01f4dcf` (D-081 record). It supersedes the "one migration" in the 2026-12-15 H-07 row.
- The A1 log is consistent with the newest-row part but does not replace A6: a log line is not the table. The Neon row count was reported later on 2026-12-23: 6 rows, **Pass** (section 7).

### 6.3 Updates for other roles

- **orchestrator / project-state:** C23 narrowed from H-02..H-08 to H-03..H-08 (H-02 Pass, owner-reported, 2026-12-23). C23 stays Open, hard limit G8. (Current narrowing: section 7.3.)
- **master:** no ruling needed for A1. For the A6 reading, note that the Preview database was 2 migrations behind before the `01f4dcf` build.
- **Defects:** none raised. No check had failed at the time of A1.

## 7. D-081 Part A: A2 to A7 results (recorded 2026-12-24)

- **Recorded by:** qa-engineer, 2026-12-24. Documentation only: nothing was run, QA did not touch Vercel or Neon and read no environment files.
- **Evidence from:** Santhosh, on Vercel Preview `01f4dcf`, relayed by the coordinator (A2, A3, A4, A6, A7 on 2026-12-23). Owner-reported; agents did not see Vercel or Neon (D-002a).
- **Parts B and C of D-081** are recorded with their own items: B1 and B2 in `NUT-98-test-report.md`; C1 in `NUT-115-test-report.md`; C2 in `defects/DEF-046-*.md`; C3 (D-036) in `defects/DEF-026-*.md`.

### 7.1 Results

| D-081 | Maps to | Result | Reported |
|-------|---------|--------|----------|
| A2 | H-03 | **Pending C116** (D-083 (1)) | The dashboard region was Washington D.C. (`iad1`). Santhosh changed it to Singapore (`sin1`); nothing was deployed. `vercel.json` at `01f4dcf` sets `"regions": ["sin1"]` (checked by QA in git). Which region the `01f4dcf` deployment runs in was not reported |
| A3 | H-04 | **Pass** | Exactly `{"status":"ok","db":"ok"}` |
| A4 | H-05 | **Pass**, delay recorded as an observation (D-083 (2)) | After 6 minutes idle the first response took about 20 s, against an expected delay of up to about 1 s. The body was exact. The cause (Neon wake, function cold start, region) has not been measured |
| A5 | H-06 | **Pending** (next sync) | To be read from the build log of the next sync that adds no database change: "No pending migrations to apply" |
| A6 | H-07 | **Pass** | 6 rows, every `finished_at` set, `rolled_back_at` empty, newest `migration_name` ends `_database_timezone_utc`. The Tables view was missing, so Santhosh used one read-only `SELECT` in the Neon SQL Editor |
| A7 | H-08 | **Fail** (scope) until C114 and C116 (D-083 (3)) | See 7.2 |

### 7.2 A7 (H-08) in parts

| Part | Expected | Reported | Result |
|------|----------|----------|--------|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` set for Preview | Yes | Set for "Production and Preview" | Pass for Preview |
| Neither set for Production | Not set | **Both set for Production** | **Fail** |
| No name starts with `SENTRY_` | None | None | Pass |
| `DATABASE_URL` host contains `-pooler` | Yes, or "hidden" | The value shows empty in the UI (likely Sensitive or managed by the integration). No value reveal is allowed | Not checkable |

- **Classification (QA):** a hosted configuration deviation from the rule "not set for Production" (D-077; architecture A-ARCH-07: no production deployment), not a code defect. **D-083 (3):** H-08 = Fail; SEC-01 (`docs/06-reviews/D-081-A7/security.md`) is accepted as Major and its fix is tracked as C114. No DEF record is raised; a DEF is raised only if Part 5 fails (D-083 (5), against NUT-12, Sev-1).
- **Containment (from earlier records, not re-checked here):** the `vercel-build` guard refuses a Production build before any migration (section 4), and no READY Production deployment has been reported.
- **Follow-on (section 4.2), superseded by D-083 (5):** ~~"If H-08 fails, Santhosh copies the `vercel-build` script lines of each of the 4 Error logs and master rules under D-073 (2) (ii)."~~ Replaced by Part 5 (C115, section 8). The log reads are only the fallback if Part 5 cannot be run (copy only lines starting `vercel-build`, never a line with a connection string).

### 7.3 Open after these results

- **C23:** open for H-03 (pending C116), H-06 (next sync) and H-08 (fail until C114 and C116) (D-083). H-01, H-02, H-04, H-05, H-07, QLT-10 and SEC-12 pass; H-09 n/a. Hard limit G8.

## 8. D-083 rulings and Parts 1 to 5 (recorded 2026-12-24)

- **Recorded by:** qa-engineer, 2026-12-24. Source: D-083 in `docs/00-governance/gate-log.md` (`5547184`; NUT-148 comment 15939). Documentation only: nothing was run, QA did not touch Vercel or Neon and read no environment files.
- **Step texts:** D-083, "APPROVED TEXT FOR SANTHOSH". Only names, environments, Pass or Fail and numbers are recorded.

### 8.1 Rulings on the hosted rows

| Row | Ruling | What it means here |
|-----|--------|--------------------|
| H-03 | D-083 (1) | **Pending C116.** Pass once Part 2 reports `sin1` only; the `x-vercel-id` region codes from Part 3 are equal evidence if the Resources view is not available. Any `iad1` as the function region: Fail, and master re-rules against NFR-01/NFR-11. Not a sync prerequisite |
| H-05 | D-083 (2) | **Pass.** Observation: about 20 s for the first response after 6 minutes idle, cause not proven. The exact body means the database wake, connection and `SELECT 1` took under 3 s together (architect's bound, accepted by master). No PRD NFR fails. **C102 (cold start at most 3 s) is at risk, not failed** (RISK-026); Part 3 is the early re-measure, recorded on NUT-116 |
| H-08 | D-083 (3) | **Fail** until C114 (Part 1) and C116 (Part 4) both pass. No credential rotation; HS-4 not breached |
| Follow-on in 4.2 and 7.2 | D-083 (5) | **Superseded** by Part 5 (C115); the log reads are the fallback only |

- **No-sync hold (D-083 (4)):** no fork sync until Santhosh reports Part 1 step 8 Pass on all three lines and QA records it here. Parts 2 to 5 are not sync prerequisites.

### 8.2 Parts 1 to 5: results (recorded 2026-12-27)

- **Recorded by:** qa-engineer, 2026-12-27. Documentation only: nothing was run, QA did not touch Vercel or Neon and read no environment files.
- **Evidence from:** Santhosh, who checked Vercel and Neon; results relayed by the coordinator on 2026-12-27. Owner-reported: no agent saw them (D-002a). The date Santhosh ran the checks was not relayed.

**Part 1 step 8 Pass recorded by QA (2026-12-27).** All three lines pass: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` show Preview only; no variable shows Production; no name starts with `SENTRY_`. This is the record D-083 (4) requires to lift the no-sync hold (section 8.4).

| Part | D-083 condition and item | Result | Read against | What it meets, and what stays open |
|------|--------------------------|--------|--------------|------------------------------------|
| 1 | C114; A7 (H-08 scope half); SEC-01, SEC-06 | **Pass** | Step 8, all three lines | Meets the D-083 (3) closing test for C114, SEC-01 and SEC-06 (step 8 Pass recorded by QA). Lifts the no-sync hold |
| 2 | C116 (first half); A2 (H-03) | **Pass** | `sin1` only | H-03 meets D-083 (1). C116 is not complete until Part 4 |
| 3 | C102 early reading; A4 (H-05); RISK-026 | **Pass** (early reading only) | D-083 (2): first wait after idle at or under 3 s, region `sin1` | 2.43 s, so C102 stands for H6b. It does **not** close C102 or RISK-026; the formal figure is at H6b (Wed 13 Jan 2027) |
| 4 | C116 (second half); H-08 pooler half (SEC-08) | **Inconclusive**, pending the solution-architect's reading | At least one connection at about the time of Part 3 | Nothing closes: H-08 is not yet passed and C116 stays open. Not a sync prerequisite; hard limit G8 |
| 5 | C115 (replaces the SEC-04 log reads) | **Pass** | No `_prisma_migrations` on the default branch | Meets C115. The SEC-04 fallback log reads are not needed |

QA records which tests are met. Closure of conditions, findings and risks is master's.

### 8.3 Reported details

**Part 1 (Neon connection)**

- Step 2: the `nutrelia` connection showed **Preview**. QA observation: the A7 report of 2026-12-23 had both variables as "Production and Preview" (section 7.2). The relayed results do not explain the difference. The pass test is step 8, which passed.
- Step 7: after the save a **Preview** deployment appeared at commit `01f4dcf`; nothing appeared for Production. Its Ready state was not reported. The approved step text provides for this outcome ("Preview: tell the team its commit") and does not treat it as a stop. D-083 (3) has master re-rule if a step deviates (7 or 9); QA reads this as no deviation, for master to confirm.
- Step 8: all three lines Pass (above).
- Step 9: none.

**Part 2 (function region):** `sin1` only.

**Part 3 (first-load timing), for C102**

| Item | Reported |
|------|----------|
| Page text matched | Yes |
| Status | 200 |
| Entries before `health` | None |
| Waiting for server response, first load after the idle wait | **2.43 s** |
| Waiting for server response, after one reload | **1.08 s** |
| Network Finish | 2.9 min. Probably includes the time the panel stayed open, so it is not used as the first-load time; a total first-load time is therefore not established |
| Region in `x-vercel-id` | `sin1` |

- **Reading (QA):** with no entry before `health`, the 2.43 s holds no visible Vercel sign-in round trip. It is under the 3 s target by 0.57 s, on **one sample**. The about 20 s of A4 was not seen this time; its cause is still not proven.

**Part 4 (pooled connection):** the chart Neon Postgres Monitoring, Pooler client connections, for `preview/master` was **empty**, viewed about 35 minutes after Part 3. The time range may not have covered Part 3 (the step asked for a view within a few minutes, last hour). An empty chart shows neither that the pooled host is used nor that it is not. D-083 (3) sends a Part 4 with no data to the solution-architect (NFR-12 correctness).

**Part 5 (default branch)**

- Branches: `main` (Default, labelled Production in Neon) and `preview/master` (Preview).
- Default branch: no `_prisma_migrations` in Tables, and the `to_regclass` query named in the step returned NULL.

### 8.4 No-sync hold

- **Lifted by the record in 8.2** (D-083 (4): no further master call is needed). Parts 2 to 5 were never sync prerequisites.
- **Still applies until G8:** the standing checks around every fork sync (D-081 (2)), plus the D-083 line: after a reload, no variable in Settings, Environment Variables shows Production.
- **Once, at the first sync after this lift:** the new Preview is READY and `/api/health` answers `db ok`. **Not yet done.** Part 3 does not replace it.

### 8.5 Open after these results

This replaces the open lists in sections 5, 6.3 and 7.3. **Superseded by D-084: the current list is section 8.7.**

- **C23:** open for H-06 (next sync's build log) and the H-08 pooler half. H-03 now passes. Hard limit G8.
- **C116:** open for Part 4. **C102 and RISK-026:** open until H6b. **RISK-025:** D-083 also needs the next sync to be clean before it goes to P1.
- **Defects:** none raised. Part 5 passed, so no defect against NUT-12 under D-083 (5).
- **master:** record closure of C114, C115, SEC-01 and SEC-06; confirm the step 7 reading.
- **solution-architect:** read Part 4 (Inconclusive) and the Part 3 numbers. For the C117 record correction, the date of the Part 1 change was not relayed.
- **product-owner:** C118 (the pre-sync and after-sync lines) is due before the next fork sync request is relayed.
- **reviewer-security:** C114 names a SEC-01 status note in `docs/06-reviews/D-081-A7/security.md`; that file was not edited here.

### 8.6 D-084 rulings on Parts 1 to 5 (recorded 2026-12-27)

- **Source:** master's D-084 in `docs/00-governance/gate-log.md` and `decision-log.md` (`0bd78f0`). Recorded by qa-engineer. Documentation only: nothing was run.

| Item | D-084 | State |
|------|-------|-------|
| C114 (Part 1, step 8) | (1) | **Closed** |
| SEC-01, SEC-06 | (1) | **Closed.** The gate-log entry is the closure record; no security re-review |
| Step 7 (Preview after the save) | (2) | **No deviation.** Its state is read once, by approved text A, before the next sync |
| Step 2 (connection showed Preview) | (3) | **No deviation**, no further check |
| No-sync hold | (4) | **Lifted** (confirmed). No sync is asked until PR #164 (NUT-256) has merged and its M4 is green |
| A2, H-03 (Part 2) | (5) | **Closed; H-03 Pass.** C116 first half met |
| Part 4, H-08 pooler half | (6) | **Still Inconclusive**, neither Pass nor Fail. A7, H-08 and C116 stay open |
| A4, H-05 (Part 3) | (7) | **A4 closed.** The cold-start part is carried by C102 |
| C102 | (7) | Stands for H6b on one sample. **Open**; no start-up performance story |
| RISK-026 | (7) | Stays 9 (P3 x I3) |
| C115 (Part 5) | (8) | **Closed.** No defect against NUT-12; the SEC-04 fallback is not needed |
| RISK-025 | (8) | Stays 8; lowering it needs the next sync to be clean under the standing checks |
| C117, C118 | condition table | **Closed** |
| C120 (new) | (9) | **Open:** content of the next fork-sync request (draft: `docs/05-backlog/c120-sync-request-draft.md`) |

**Part 4 recheck: approved text B** (gate-log D-084, "APPROVED TEXT FOR SANTHOSH"; used as written there, not copied here).

- **When:** with the next fork-sync request, in the same sitting, and only after the after-sync check shows the new Preview Ready and `/api/health` ok. **If no sync request is sent before Wed 13 Jan, it goes with the H6b request instead.** Hard limit G8; not a sync prerequisite.
- **How QA reads the result (pre-ruled in D-084 (6)):**

| Reported | Record |
|----------|--------|
| Pooler client connections above 0 | **Pass**: H-08 pooler half met; C116 and A7 close |
| Pooler empty, Postgres connections count above 0 | Stop; solution-architect and master re-rule (NFR-12) |
| Both empty, also after the extra 10-minute wait (step 7) | Master accepts the document-and-code evidence with residual **R-D084-1** "pooled use on the hosted preview not observed" (non-blocking item at G8); C116 and A7 close on that basis |

**H6b cold-start note (architect, O-D083-1; architecture v1.0.44 section 9.5, "Re-measure method")**

- The first-load total is the `health` row's **Time** column. DevTools **Finish** is not used; it is not a load time.
- Take **three warm readings** (Waiting for server response; reload, about 15 seconds apart) as well as the cold one. If all three are above 1 s, no NFR fails, but the architect investigates the warm hosted path before G8.
- The steps run once before and once after `SENTRY_DSN` (Wed 13 Jan), each after its own idle wait.
- **RISK-026 (D-084 (7)):** P2 when the cold wait before `SENTRY_DSN` is at or under 3 s; close when the figure after it is at or under 3 s and no first load after idle above about 5 s has been reported; P4 and a performance story if any cold wait is above 3 s with `sin1`.

### 8.7 Open now

**Superseded on 2026-12-28 by the C120 results: the current list is section 8.9.**

- **C23:** H-06 (build log of the next sync that adds no database change) and the H-08 pooler half (text B). H-01, H-02, H-03, H-04, H-05, H-07, QLT-10 and SEC-12 pass; H-09 n/a. Hard limit G8.
- **A7 and C116:** pooler half only.
- **C102, RISK-026:** H6b. **RISK-025:** next clean sync.
- **Still to record as they arrive:** approved text A, the after-sync line (Preview Ready, `/api/health` `db ok`) and approved text B.
- **Defects:** none raised.

### 8.8 C120 fork sync: results (recorded 2026-12-28)

- **Recorded by:** qa-engineer, 2026-12-28. Documentation only: nothing was run, QA did not touch Vercel, GitHub's fork or Neon and read no environment files.
- **Evidence from:** Santhosh, who ran the request; results relayed by the coordinator on 2026-12-28. Owner-reported: no agent saw them (D-002a). The date Santhosh ran the checks was not relayed.
- **Request:** `docs/05-backlog/c120-sync-request-draft.md`, "Message to relay" (D-084 ruling 9). Step numbers below are that message's.

| Step | Expected | Reported | Result |
|------|----------|----------|--------|
| 1 to 6 (before the sync, standing checks; 6 is C47 / HS-6) | All as written | "Steps 1 to 6 all OK" (not reported line by line) | **Pass** |
| 7 (approved text A) | The newest `01f4dcf` Preview made after the Neon change is Ready or Canceled | Ready | **Pass** |
| 8 (the sync) | One **Sync fork > Update branch**, nothing else | Done once | **Pass** |
| 9 | New deployment is a Preview, Ready, at `9d2909d`; no Ready Production entry | Preview, Ready, `9d2909d`; no Ready Production entry | **Pass** |
| 10 | `/api/health` shows `{"status":"ok","db":"ok"}` | `{"status":"ok","db":"ok"}` | **Pass** |
| 11 (H-06) | Build log says "No pending migrations to apply" and the build succeeded | As expected | **Pass** |
| Recheck B (approved text B): reloads | About 12 reloads, all with the same ok text | Started about 11:52 IST (06:22 UTC); all about 12 reloads showed the same ok text | **Pass** |
| Recheck B: Pooler client connections | A line above 0 in the window | A line above 0 (1 to 3 active at that time) | **Pass** |
| Recheck B: Postgres connections count | Noted | A line above 0 | Recorded |
| Recheck B: step 7 (extra wait) | Only if both charts are empty | Not needed | n/a |
| C113, iPhone sideways, `/register` and `/login`, Page Zoom 100 %, Safari | No zoom in any box | PASS | **Pass** |
| C113, the same in Chrome for iOS | No zoom in any box | PASS | **Pass** |

**C113 device:** iPhone 17 Pro Max, iOS 27.0.1, on the Preview at `9d2909d` (the NUT-256 squash merge). The iPhone sideways result is no longer stale evidence (D-082, QA RD-3).

**Recheck B settles Part 4 (pooler): yes.** Part 4 was Inconclusive (8.2, D-084 (6)). D-084 (6) pre-ruled: Pooler client connections above 0 in the window is **Pass**; QA records it, the H-08 pooler half is met, and **C116 and A7 close**, with no further master call. Residual R-D084-1 is not needed. **H-08 now passes** (scope half 8.2, pooler half here).

**Other tests now met**

- **H-06:** passes. The synced range adds no migration. That the seed finished is inferred from the successful build (the seed runs before the build in `vercel-build`); it was not reported on its own.
- **First sync after the no-sync hold (8.4):** done, by steps 9 and 10.
- **RISK-025:** this sync was clean under the standing checks, which is what D-084 (8) asked for before lowering it. The score is master's to change.

**Differences from the request (none changes a result)**

- **Where the charts are:** approved text B step 1 says to open **Monitoring**. This Neon x Vercel console has no such menu: the charts are under **Observability > Postgres Metrics**, and the branch is chosen at the top of the sidebar. The chart names match the text, so QA reads the evidence as equal. Future requests (H6b) should use these menu names.
- **Not restated in the report:** the branch chosen (the text says `preview/master`; a line at the reload time is consistent with it), the chart period and the Refresh, and whether any Canceled or Error Production entry appeared (step 9 asks for a stop on any Production entry; no stop was reported).

**Master ruling needed: none.** No reported result deviates from its expected result.

### 8.9 Open now

- **C23:** no check is left open in this record. H-01 to H-08, QLT-10 and SEC-12 pass; H-09 n/a. Recording C23 as closed is master's.
- **A7, C116:** closed by the D-084 (6) pre-ruling (8.8).
- **C113:** result recorded here. Still to copy to the NUT-256 test report, the DEF-046 verification row and the Sprint 3 review package (D-082).
- **C120:** the request was relayed and run. Recording it as closed is master's.
- **C102, RISK-026:** H6b. **RISK-025:** master, on this clean sync.
- **Merge hold (C120):** Santhosh's report is recorded here. This record does not lift the hold.
- **Defects:** none raised.
