# C23 hosted checks (NUT-12 H-01..H-09, QLT-10, SEC-12) and C19 (NUT-11 SEC-10) - evidence record

- **Recorded by:** qa-engineer, 2026-12-15 (Sprint 1 customer review; fork at `master` `fa4ef99`, D-034)
- **Evidence from:** Santhosh (delivery lead), who ran the checks on the fork's Vercel project and reported them on 2026-12-15 (task brief relayed by the orchestrator, and his answers in the "C23 hosted checks" table of `docs/08-sprint-reviews/sprint-01-feedback.md`). QA has no access to the hosted preview (NFR-20), so nothing here was seen first-hand (D-002a). Nothing was run for this record; it is documentation only.
- **Test design source:** `docs/07-qa/NUT-12-test-cases.md` section 12 (H-01..H-09); `docs/06-reviews/NUT-11/security.md` SEC-10; `docs/06-reviews/NUT-12/quality.md` QLT-10; `docs/06-reviews/NUT-12/security.md` SEC-12.
- **Result key:** Pass = reported as expected. Not recorded = no evidence was given; it is **not** passed and is **not** a failure. n/a = the design says not to test it.

## 1. Results

| ID | Check | Expected | Observed | Source | Result |
|----|-------|----------|----------|--------|--------|
| H-01 | Build log order on the Preview build of `fa4ef99` | `prisma migrate deploy`, then `prisma db seed`, then the Next.js build; build Ready; no connection string or password in the log | Log order correct; no secrets in the log; Preview deployment READY (also in D-034). The feedback row reads "Same as described" | Santhosh 2026-12-15; feedback form row "H-01 log order"; D-034 for "READY" | **Pass** for log order and no secrets. Not separately reported: that the `..._enable_pg_trgm` migration line shows as applied (covered by H-07) |
| H-02 | Settings, Build and Deployment: Build Command is the default (no Override); log shows `vercel-build` ran | `vercel-build` script runs, not plain `build` | No row in the feedback form and nothing reported. Indirect support only: the H-01 order and the Production refusal both come from `vercel-build`. Indirect support is not the check | none | **Not recorded** |
| H-03 | Settings, Functions: region Singapore (`sin1`) | `sin1` | Not reported | none | **Not recorded** |
| H-04 | `<preview>/api/health` while signed in to Vercel | `{"status":"ok","db":"ok"}` and nothing else | Not reported | none | **Not recorded** |
| H-05 | `/api/health` again after more than 5 minutes idle (Neon scale-to-zero) | Still `ok`; first call may be 0.5 to 1 s slower | Not reported | none | **Not recorded** |
| H-06 | Second build with no new commits | "No pending migrations to apply"; seed finishes; build succeeds | Not reported | none | **Not recorded** |
| H-07 | Neon console, `nutrelia-preview` / `preview/master`: `_prisma_migrations` has one migration, no other tables | As stated | Not reported | none | **Not recorded** |
| H-08 | Vercel Environment Variables: `DATABASE_URL` (host has `-pooler`) and `DATABASE_URL_UNPOOLED` exist for Preview | Both exist | Not reported. Indirect support only: the migration step ran and the build is READY, which needs the direct URL. The variable list was not checked | none | **Not recorded** |
| H-09 | Do not create a Production deployment or `release` branch to test the guard | n/a; guard tested locally by QA | Santhosh did not run a test. A Production build happened by accident (Production Branch was `master`) and the guard refused it. Per D-034 (rejected alternative c) this does not close H-09: it is a do-not-test instruction, not a check | D-034; gate-log addendum 3 | **n/a** (see Production refusal row) |
| QLT-10 | `Generated Prisma Client` appears in the Vercel build log (install part) | Text present | Yes | Santhosh 2026-12-15; feedback form row | **Pass** |
| Production refusal (AC-4, hosted) | The Production build is refused by the guard, with the AC-4 wording | `vercel-build refuses to run when VERCEL_ENV is production...` | Seen in Santhosh's earlier Production build log, as recorded in D-034 and gate-log addendum 3. The full line was not pasted into this record. **The feedback form's "refusal message" row holds `[NEXT_NO_VERSION] No Next.js version detected...`. That is a different build error (Root Directory misconfiguration) and is unrelated to the guard. It is not the refusal and is not counted as evidence either way** | Santhosh 2026-12-15 via the earlier Production build log; D-034; gate-log addendum 3. Not the feedback row | **Pass** for "guard refused a Production build" (AC-4 hosted corroboration; local AC4 tests remain the primary evidence). The exact wording was not compared here |
| SEC-12 | "Enable access to System Environment Variables" (Vercel's current name for "Automatically expose System Environment Variables") is on | On | Yes. The feedback form still uses the old name | Santhosh 2026-12-15; feedback form row | **Pass**. Supported by the fact that the guard saw `VERCEL_ENV` and refused |
| C19 / SEC-10 | `curl -sI <preview>/abc/` (the trailing-slash 308): does it carry `Strict-Transport-Security`? | Recorded, whatever the result (the review expected the 308 to lack static headers on `next start`) | **Yes, the 308 carries `Strict-Transport-Security`** | Santhosh 2026-12-15; feedback form row | **Pass** (recorded) |

## 2. What the evidence does and does not show

- **C19:** the HSTS gap that SEC-10 expected on a self-hosted `next start` is not present on the Vercel preview. Not recorded: the header value, whether it was added by Vercel's edge or by the app, and whether the other static headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`) are on the 308. The condition asks for HSTS only. The preview needs a Vercel sign-in, so the exact preview address is not written here.
- **H-01:** the feedback row says "Same as described". The description is log order plus no secrets. The `pg_trgm` migration line was not reported on its own.
- **H-02..H-08:** the feedback form has no row for them, so they were never asked in the review package and have no evidence. They are not failures.
- **Environment note:** the Sprint 1 "C23 hosted checks" table asks "Refusal message text from the first build that ran as Production". The `NEXT_NO_VERSION` answer there came from a different, misconfigured build. Product-owner may want to reword the row. The guard's own message is defined in `scripts/vercel-build.ts` (`vercel-build refuses to run...`).
- **Defects:** none raised. No check failed.

## 3. Recommendation per condition

| Condition | Recommendation | Reason |
|-----------|----------------|--------|
| **C19** (NUT-11 SEC-10, due Sat 12 Dec) | **Close.** | It asked for one measurement: record HSTS on the 308. It is recorded (present), with Santhosh as source. GitHub #14 stays open for its other items (QLT-12 / C21). Optional: the architect notes that the NUT-11 comment about redirects not carrying headers applies to `next start`, not Vercel. |
| **C23** (NUT-12 H-01..H-09, QLT-10, SEC-12, with C19) | **Do not close yet. Narrow it** to H-02..H-08 (seven checks, all in Vercel and Neon settings plus `/api/health`; about 10 minutes for Santhosh). H-01, QLT-10, SEC-12 and the hosted guard refusal are done; H-09 is n/a. | Seven of the nine H-rows have no evidence, and "not asked" cannot be recorded as passed. Master decides whether to close C23 with H-02..H-08 carried as a named residual (for example to the S2 first story gate) or to hold it open. QA's view: no risk is known to be hanging on them, because H-02, H-04 and H-08 are indirectly supported by a READY build, but indirect support is not a pass. |

**Suggested ask to Santhosh for the narrowed C23** (add as rows to the review package or reply on NUT-1): H-02 Build Command has no Override; H-03 Functions region is Singapore; H-04 `/api/health` returns `{"status":"ok","db":"ok"}`; H-05 same after 5+ minutes idle, note the delay; H-06 second build says "No pending migrations to apply"; H-07 Neon `_prisma_migrations` has one migration, no other tables; H-08 `DATABASE_URL` and `DATABASE_URL_UNPOOLED` exist for Preview, the pooled host has `-pooler`.

## 4. Updates for other roles

- **orchestrator / project-state:** C19 to Closed 2026-12-15 (QA, this file). C23 stays Open, narrowed to H-02..H-08.
- **product-owner:** the review package row "Refusal message text from the first build that ran as Production" invited the wrong build; reword or mark the item answered by D-034. Use the new setting name "Enable access to System Environment Variables" next to the old name.
- **QA:** `NUT-12-test-report.md` still says H-01..H-09 are not run. Left unchanged here; the update belongs with the C23 close.
