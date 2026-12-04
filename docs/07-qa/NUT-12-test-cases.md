# Test Cases: NUT-12 / STORY-01.02 Prisma, Neon, first migration, vercel-build

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (design only, no code; written while NUT-11 is in review and before the developer starts) |
| Story | NUT-12, branch `feat/NUT-12-prisma-neon-vercel-build`, ACs AC-1..AC-8 (Jira is the source of the ACs), blocked by NUT-11 |
| Based on | architecture.md §5.3 (migrations), §6 (health), §9.1/9.2/9.5 (environments, CI, Vercel), §10, §13 (test strategy, test data rules); ADR-001, ADR-003; coding-standards §10 SQL; PRD NFR-08, NFR-19, NFR-20, NFR-04 |
| Builds on | `docs/07-qa/NUT-11-test-cases.md` (env validation AC6-xx, CI structure AC1-xx, lint/Gitleaks AC4-xx are re-checked here where this story touches them) |
| Next step | Automate and execute in the review wave once the story is In Review; results go to `docs/07-qa/NUT-12-test-report.md` |

## 1. Approach

- **Levels:** U = Vitest unit (no DB); I = Vitest integration against **real Postgres 17, no DB mocks**
  (`tests/integration/`, harness `tests/integration/setup.ts` from the developer); QA's acceptance cases live in
  `tests/acceptance/nut-12/*.test.ts`, named with the AC ID, and reuse that harness. E = Playwright against
  `next build && next start` with a DB (`e2e/nut-12-ac6-*.spec.ts`; the developer's specs are never edited).
  CI = evidence from GitHub Actions (job graph, logs, run URLs). S = scripted check in a **scratch clone** of the
  branch head under the scratchpad (never `git add/commit` on the developer's branch). L = same as S but inside a
  `node:24` Linux container, because Vercel and CI run Linux and this machine is Windows. H = a check only Santhosh
  can do on the hosted preview (section 12).
- **Database safety rules (non-negotiable):**
  1. The existing container `accucut-demo-db` (postgres:17, `127.0.0.1:55460`) belongs to another project. QA never
     connects to it, never stops it, never reuses it as a "free Postgres 17". All QA databases come from the story's
     own `docker-compose.yml` or from a scratch compose project named `nutrelia-qa` on a different host port.
  2. Test and scratch databases are named `nutrelia_qa_<random>` and dropped afterwards. No test runs against a
     Neon URL, ever (agents have no access to the hosted preview, architecture §13).
  3. Destructive negatives (edit an applied migration, add a model without a migration, stop the DB, kill sessions)
     happen only in the scratch clone or in a throwaway database.
- **Priority** (impact x likelihood): P1 = AC-4 (production guard), AC-3 order and pooled/unpooled use, AC-2 negative
  (silent drift), AC-6 (no leak, no hang), test-harness safety (no run against non-local DB), build-script command
  injection. P2 = AC-1, AC-5, AC-7, AC-8. P3 = optional exploratory (pooler simulation).
- **Vacuity watch (important for this story):** S1 has **no tables**. Row-count idempotency (AC-5) and "nothing else
  created" (AC-1) pass trivially unless the test is shown to be able to fail. Each such case therefore has a
  sensitivity (mutation) check: the same assertion must fail against a deliberately non-idempotent seed or an extra table
  in the scratch clone.

## 2. What needs which database

| Check | Local Docker Postgres 17 | CI service container | Real Neon | Vercel preview (Santhosh) |
|-------|--------------------------|----------------------|-----------|---------------------------|
| All AC-1..AC-8 automated cases | yes (QA execution, dev) | yes (the gate) | **never** | no |
| Linux behaviour of `scripts/vercel-build.ts` (spawn, paths, line endings) | L-level container | yes, if CI runs the script (see OQ-3) | no | yes (the real run) |
| `pg_trgm` available to the non-superuser database owner (Neon role is not superuser) | yes, test with a non-superuser owner role | yes, same | yes | yes (build log) |
| Pooled vs unpooled behaviour (PgBouncer transaction mode, advisory lock for `migrate deploy`) | only by an optional local PgBouncer container (P3) | no | yes | yes |
| TLS and Neon URL parameters (`sslmode=require`, `channel_binding=require`, `-pooler` host) | URL parsing only | URL parsing only | yes | yes (first real proof) |
| Cold start after scale-to-zero (~0.5 to 1 s) and idle-connection termination | simulated with `pg_terminate_backend` | simulated | yes | yes |
| Function region `sin1` actually applied | file content only | file content only | no | yes (Settings, Functions) |
| `VERCEL_ENV` real values | simulated by env var | simulated | no | yes (preview only; production never happens in v1.0) |

## 3. AC-1 Migration 0001 on an empty PostgreSQL 17 database (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | Empty database (`CREATE DATABASE nutrelia_qa_x`): `prisma migrate deploy` exits 0, output lists exactly one migration applied; `_prisma_migrations` has one row, `finished_at` not null, `rolled_back_at` null, `applied_steps_count` 1 | I | Row assertion |
| AC1-02 | `SELECT extname FROM pg_extension` contains `pg_trgm`; it works: `SELECT similarity('chapathi','chapati') > 0` and `SELECT 'abc' % 'abd'` run without error; extension schema is `public` (later `gin_trgm_ops` indexes find the operator class) | I | Query results |
| AC1-03 | **Second run changes nothing:** `migrate deploy` again exits 0 with "No pending migrations"; a `pg_dump --schema-only` hash and the `_prisma_migrations` rows (id, checksum, started_at, finished_at) are identical before and after | I + S | Equal hashes and rows |
| AC1-04 | Sensitivity: after a third run with an added dummy migration in the scratch clone, the same comparison reports a difference (proves the "changes nothing" assertion can fail) | S | Failing comparison captured |
| AC1-05 | **Nothing extra:** public schema holds only `_prisma_migrations` (no tables, no trigger, no partial index from the later `food` story); Dev Context says "do not add tables"; `schema.prisma` has no `model` blocks | I | `information_schema.tables` list |
| AC1-06 | Migration folder is `prisma/migrations/<14-digit timestamp>_enable_pg_trgm/migration.sql`, plus `migration_lock.toml` with `provider = "postgresql"`; the SQL is exactly one `CREATE EXTENSION IF NOT EXISTS pg_trgm` statement (no `DROP`, no data) | U | File assertions |
| AC1-07 | Pre-existing extension: create `pg_trgm` by hand in a fresh DB, then `migrate deploy` still exits 0 (`IF NOT EXISTS`) | I | Exit code |
| AC1-08 | **Non-superuser owner (Neon-like):** create role `qa_owner` with `CREATEDB` but not superuser, own a fresh DB, run `migrate deploy` as that role: succeeds (`pg_trgm` is a trusted extension). If it fails with a permission error, raise as a defect against AC-1, because Neon will behave the same | I | Exit code, role attributes shown |
| AC1-09 | PostgreSQL version: `SHOW server_version_num` starts with 17 on the compose DB and on the CI service container; `docker-compose.yml` pins `postgres:17` (major, no `latest`); CI `services.postgres.image` = `postgres:17` | I + U | Version string; parsed YAML |
| AC1-10 | **Line endings / checksum:** `git ls-files --eol prisma/migrations` shows `i/lf` for `migration.sql` and the lock file; apply once from an LF checkout and once from a CRLF checkout (Windows `core.autocrlf=true`, relates to NUT-11 G5-OBS-1 / STD-01): the stored `checksum` is identical, or the developer has pinned `*.sql eol=lf` in `.gitattributes`. A difference would make the persistent `preview/master` database disagree with a later Linux build | S | Two checksums |
| AC1-11 | Concurrency (error guessing, Vercel can start two builds): two `migrate deploy` at the same moment on an empty DB: both exit 0, or one reports the Prisma advisory-lock timeout and a rerun succeeds; in every case exactly one `_prisma_migrations` row and one extension | S | Row count |
| AC1-12 | Failure leaves no half state: point `migrate deploy` at an unreachable host (closed port): exit non-zero within a bounded time with a connection error, nothing created | S | Exit code, duration |
| AC1-13 | Timing (record, no formal NFR): `migrate deploy` plus seed on an empty DB, local and CI; the whole `vercel-build` minus `next build` should be a few seconds. Used for the Vercel 3-5 min build estimate (architecture §9.5) | I + CI | Durations |
| AC1-14 | README commands (T6) work verbatim from a fresh clone: start DB, create `.env` from the example, migrate, seed, stop and reset (`down -v`). Document-as-test: every command copied literally; any command that needs an unwritten step is a defect (Sev-3) | S | Terminal log |
| AC1-15 | `docker-compose.yml`: valid (`docker compose config` exit 0); image `postgres:17`; healthcheck with `pg_isready` and `up --wait` returns only when ready; host port bound to `127.0.0.1` (not `0.0.0.0`) and **not** 55460; unique container and project name (no clash with `accucut-demo-db`); named volume; dummy credentials only, never a real secret; no `POSTGRES_HOST_AUTH_METHOD=trust` on a port exposed beyond loopback; LF line endings | S + U | `docker compose config` output, parsed file |

## 4. AC-2 Drift check in CI (P1)

Semantics: Prisma `migrate diff --exit-code` returns 0 for no difference, **2** for a difference and **1** for an
error. The negative case must prove exit 2 (a real diff), not 1 (a broken command), otherwise a misconfigured check
"fails" for the wrong reason and would also fail on a clean tree.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | Clean branch: the drift command (exactly as written in `ci.yml`, run locally with the same shadow DB setup) exits 0 and prints an empty diff | S | Exit code 0 |
| AC2-02 | **Negative A:** in the scratch clone add a `model QaProbe { id Int @id }` to `schema.prisma` without a migration: the drift command exits **2** and the diff shows `CREATE TABLE "qa_probe"` | S | Exit 2, diff text |
| AC2-03 | **Negative B (CI):** same change on the one throwaway branch and PR: the `quality` job fails at the drift step (named step, not at an earlier or later one), later steps do not run, `e2e` is skipped. Red run URL goes to the report | CI | Run URL, failing step name |
| AC2-04 | Not sticky: revert the probe, check is green again (both locally and on the throwaway PR) | S + CI | Exit 0 |
| AC2-05 | Reverse drift: a migration with SQL that the schema does not describe (add `ALTER TABLE ... ADD COLUMN` in a new migration folder without schema change) also fails (exit 2). Edge: whitespace/comment-only change to schema is **not** drift | S | Exit codes |
| AC2-06 | Edited merged migration: change one byte in the applied `migration.sql` in the scratch clone and run `migrate status`/`migrate dev` against the DB where it was applied; record Prisma's report (checksum mismatch). Goal: the "never edit a merged migration" rule has a visible tripwire; if CI has none, record as an observation to the architect, not a defect | S | Output |
| AC2-07 | Step is wired correctly in `ci.yml` (parsed YAML): in job `quality`, after `tsc` and before `npm test`; shadow DB is a **separate** database on the service container (a shadow URL equal to the target URL would wipe it); no `continue-on-error`, `|| true`, `exit 0`, or `--exit-code` omitted; the service container has `image: postgres:17`, health options, port mapping; credentials are placeholders | U | Parsed workflow assertions |
| AC2-08 | The drift step does not depend on a Vercel or Neon secret (NUT-11 rule: CI holds none); `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in the workflow point at the service container | U | Workflow env block |
| AC2-09 | Env validation interplay: `prisma generate` (build script and CI) and `prisma migrate diff` run with the datasource URL variables **unset** where the story intends (generate must not need a DB); record which commands need which variable. A `prisma.config.ts` that throws on a missing `env("DATABASE_URL_UNPOOLED")` during `npm run build` breaks NUT-11 AC1-09 and the existing `quality` job | S | Per-command result with and without variables |
| AC2-10 | `e2e` job (NUT-11 AC3 behaviour kept): still `needs: quality`; now has a Postgres service container, runs `migrate deploy` and the seed **before** `next start`, and passes `DATABASE_URL`/`DATABASE_URL_UNPOOLED`; otherwise the boot-time env validation fails the server in CI | CI + U | Green run, job env block |

## 5. AC-3 `vercel-build` order when `VERCEL_ENV` is not production (P1)

Design hint to the developer (not a requirement): a pure `shouldRunBuild(env)` plus a step runner that takes the
command executor as a parameter makes the order and error handling testable without a 60-second `next build`.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | **Order:** with a recording fake executor and `VERCEL_ENV=preview`, the calls are, in order: `prisma migrate deploy`, `prisma db seed`, `next build` (three calls, nothing else, no reordering) | U | Recorded call list |
| AC3-02 | **Real order, once:** run the real `npm run vercel-build` with `VERCEL_ENV=preview` and valid local URLs on an empty DB: log shows migrate, then seed, then the Next.js build; exit 0; `.next` produced; DB has `pg_trgm` | S (and L) | Terminal log, timestamps |
| AC3-03 | `package.json` `scripts."vercel-build"` exists and calls `scripts/vercel-build.ts` (through the project's TS runner); `scripts.build` is **not** changed (NUT-11 AC1-02: `prisma generate && next build`); the file `scripts/vercel-build.ts` exists. `vercel.json` has no `buildCommand` override that would bypass the script (or it equals `npm run vercel-build`), because architecture §9.5 says Vercel's Build Command stays default | U | Assertions |
| AC3-04 | **Unpooled for migrations:** `DATABASE_URL` = unreachable/sentinel URL, `DATABASE_URL_UNPOOLED` = valid: migrate succeeds. Inverse: `DATABASE_URL` valid, `DATABASE_URL_UNPOOLED` unreachable: the build **fails**, with no silent fallback to the pooled URL | S | Two exit codes |
| AC3-05 | **Fail fast and propagate the exit code:** migrate fails: seed and `next build` are never called, exit code non-zero. Seed fails: `next build` not called, non-zero. `next build` fails: non-zero. A step killed by a signal is also a failure | U | Fake executor per case |
| AC3-06 | **Missing `DATABASE_URL_UNPOOLED`** (unset, empty, whitespace only) during `vercel-build` (preview): fails before any child process starts; the message names `DATABASE_URL_UNPOOLED` and shows no URL value (edge case from the story) | U + S | Message and exit code |
| AC3-07 | Missing `DATABASE_URL` (pooled) at build time: record behaviour. The build does not need it for migrate, but the runtime does (NUT-11 AC-6 boot check); a clear failure early is better than a broken preview. Observation only unless the script silently succeeds and the deployed app then fails to boot | S | Note |
| AC3-08 | **Decision table `VERCEL_ENV`** for the guard function: `preview` runs; `development` runs; unset runs (local and CI), per AC wording "not `production`"; `production` refuses. Unknown values (`staging`, `prod`, empty string): record the behaviour and raise OQ-1 (ADR-001 says "only when `VERCEL_ENV=preview`", AC-3 says "not production") | U | One assertion per row |
| AC3-09 | **Command injection:** `DATABASE_URL_UNPOOLED` set to a value containing shell metacharacters and a marker command (for example `postgresql://u:p@127.0.0.1:1/d;touch QA_PWNED`, `` `touch QA_PWNED` ``, `$(touch QA_PWNED)`, `& echo`, a newline): the marker file is never created in any working directory; values reach child processes only through the environment, never concatenated into a shell string; spawn does not use `shell: true` with interpolated text | S (L) | No marker file; code review of spawn call |
| AC3-10 | **No secret in build logs:** with a sentinel password (`SENTINEL_SECRET_7f3a9c`) in both URLs and an unreachable host, the full stdout and stderr of `vercel-build` contain no sentinel and no full connection string (Vercel build logs are visible to anyone with project access). Prisma's own error text is included in the capture; if Prisma itself echoes the URL, report as a finding with the exact line | S | Grep result |
| AC3-11 | Linux and Windows: the script runs from `npm run vercel-build` on Git Bash (this machine) and inside `node:24` (L). Windows-specific spawn failures (`npx`/`.cmd`, backslash paths) are Sev-3 if only Windows breaks, Sev-1 if Linux breaks | S + L | Both logs |
| AC3-12 | Interrupt safety: kill the run while the migration is mid-flight (scratch DB, add `pg_sleep` migration in the scratch clone): rerun completes; no half-applied state recorded as success (Prisma marks failed migrations; `migrate deploy` then reports the failed one) | S | Rerun output |
| AC3-13 | The seed step connects with the **same variable policy** as documented (pooled vs unpooled, OQ-2) and closes its connection: `prisma db seed` returns within a few seconds and the process exits (no hanging pool) | I | Duration, `pg_stat_activity` empty afterwards |
| AC3-14 | Optional CI evidence (OQ-3): a CI step that runs `npm run vercel-build` with `VERCEL_ENV=preview` against the service container is the only place where the whole chain runs on Linux before Santhosh's first sync. If the developer does not add it, QA runs it once in L and puts the log in the report | CI / L | Log |

## 6. AC-4 Production guard (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | `VERCEL_ENV=production`: `shouldRunBuild` refuses; the message states that `vercel-build` refuses to run for production and names `VERCEL_ENV`; exit code non-zero (not 0, not a warning) | U | Assertion on result and message |
| AC4-02 | **Before any migration or seed:** run the real script as a child process with `VERCEL_ENV=production`, valid `DATABASE_URL_UNPOOLED` pointing at a fresh local DB: exit non-zero; afterwards the DB has **no** `_prisma_migrations` table and no extension; `.next` was not (re)built; no child `prisma` or `next` process was started (executor spy or timestamps) | S + I | DB inspection, exit code |
| AC4-03 | The same guard result when `DATABASE_URL_UNPOOLED` is also missing: the production refusal comes **first** (clear message about production, not about the missing variable) | U | Message order |
| AC4-04 | **Case and whitespace variants** `Production`, `PRODUCTION`, ` production`, `production ` and `production\n`: must all refuse (fail closed). A strict `=== "production"` that lets `Production` through is a Sev-3 defect (guard against misconfiguration is the stated purpose, ADR-001); confirm with product-owner before filing if the developer cites the AC wording | U | Table of inputs and results |
| AC4-05 | Production guard cannot be bypassed by another variable: `VERCEL_ENV=production` with `APP_ENV=preview` or `APP_ENV=local`, with `VERCEL_TARGET_ENV=production`, with `CI=true`: still refuses | U | Assertions |
| AC4-06 | Message hygiene: no URL, no password, no stack trace; one or two readable lines. Output when run by npm shows the message, not only `npm ERR!` noise (UX of the Vercel build log for Santhosh) | S | Captured output |
| AC4-07 | Direct entry points: `npm run vercel-build` and `npx tsx scripts/vercel-build.ts` (or the project's runner) both enforce the guard; there is no second code path (for example a `postinstall` or `build` script) that migrates without the guard | U + S | Grep of `package.json` scripts, `vercel.json`, workflows for `migrate deploy` and `db seed`; each occurrence listed and justified |
| AC4-08 | Observation: `prisma db seed` and `prisma migrate deploy` invoked by hand against a production-looking URL are outside this guard (only `vercel-build` is guarded, per AC). QA records this and recommends that the seed itself refuses when `APP_ENV` is not `local`, `ci` or `preview` | none | Note |
| AC4-09 | Production is not testable on the hosted preview and **must not be tried** (no `release` branch exists, v1.0 has no production deploy, D-010); this AC is verified by U/S only | none | Note in report |

## 7. AC-5 Seed is idempotent (P2, vacuity risk)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | Run `prisma db seed` twice on a migrated DB: both exit 0; for **every** table in `public` except `_prisma_migrations` (enumerated dynamically from `pg_tables`, so later stories are covered without editing the test) row counts and a content hash (`md5` of `row_to_json` ordered by primary key) are equal after run 1 and run 2 | I | Counts and hashes |
| AC5-02 | **Sensitivity (mutation) check:** in the scratch clone add a table and a seed that blindly `INSERT`s: the same comparison fails. Without this, AC5-01 passes vacuously in S1 (zero tables) | S | Failing comparison |
| AC5-03 | Empty seed (edge from the story): runner with the empty `preview.ts` exits 0, prints what it ran (or "nothing to seed"), does not touch the DB beyond connecting, does not error on zero tables | I | Exit code |
| AC5-04 | Runner structure: `prisma/seed/index.ts` calls `preview.ts` (S1) and is ready for `reference.ts` (S5); `preview.ts` exports **a function** that is idempotent when called twice in one process (call it twice with the real client, counts equal) | U + I | Assertions |
| AC5-05 | Seed hooked up: `prisma db seed` finds the command (Prisma 7 reads it from `prisma.config.ts` `migrations.seed`; the story text says `package.json` `prisma.seed`, which Prisma 7 no longer uses, see OQ-4). Test by running `npx prisma db seed` and seeing the runner execute, not "No seed command found" | S | Output |
| AC5-06 | Seed failure handling: make the preview function throw: runner exits non-zero, the client is disconnected, the error message contains no connection string | I | Exit code, no sentinel |
| AC5-07 | Seed after migrate on the CI service container and in `e2e` job (architecture §9.2): `migrate deploy` then seed then `next start` works; seed is run **after** migrate, never before (seed before migrate on an empty DB must fail clearly or no-op) | CI | Job log order |
| AC5-08 | Concurrent seeds (two at once): final state equals a single run; no duplicate-key crash that fails the Vercel build. Meaningful from STORY-02.02 (demo accounts); in S1 recorded as a note and re-tested then | I | Note now, test later |
| AC5-09 | Seed data is synthetic: `preview.ts` and the runner contain no real names, phone numbers, or non-`example.test` emails (see AC-7); no reference data (INDB/IFCT) is read or imported (H4 licence evidence not on record) | U | Scan result |

## 8. AC-6 `GET /api/health` (P1)

Run in E against `next build && next start` with a real DB; handler-level cases in I with the module loaded against a
chosen `DATABASE_URL`. A "bad DATABASE_URL" must be a **valid, well-formed but unreachable** URL. A malformed URL
fails the boot-time validation from NUT-11 AC-6 before any request is served.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | DB up: status 200, `Content-Type: application/json`, body exactly `{"status":"ok","db":"ok"}` (no extra keys: no version, no latency, no host, no timestamp, no env name) | E + I | Parsed body, key list |
| AC6-02 | DB unreachable (valid URL, closed port): status **503**, body exactly `{"status":"error","db":"down"}` | E + I | Same |
| AC6-03 | **No leak, 503 case:** URL with sentinel password and host `qa-secret-host.invalid`: response body, response headers, and the test runner's captured console contain none of: sentinel, host name, `postgresql://`, `P1001`, `Error`, stack text, `Prisma`, `pg`, port. Same check for wrong password (reachable host, auth fails), nonexistent database, and a TLS-required failure | I + E | Grep over body and headers |
| AC6-04 | No leak, 200 case: body has no row data; the query is a constant probe (`SELECT 1` through `Prisma.sql`/`$queryRaw` tagged template; `$queryRawUnsafe`/`$executeRawUnsafe` do not appear anywhere in `src/`, `prisma/`, `scripts/`, `tests/`: coding-standards §10) | U | Static grep |
| AC6-05 | Server logs: the 503 path logs a short, non-secret line (or nothing) and never the connection string or password; record what is logged (Sentry arrives later and will receive it) | E | Captured server stderr |
| AC6-06 | **Not frozen at build time (P1):** the route is dynamic. After `next build` with the DB **down**, start the server with the DB **up**: first call returns 200. Then stop the DB: next call returns 503 (not a cached 200). Check `.next` output has no prerendered `api/health` body, and `Cache-Control` is `no-store` (or equivalent) so no CDN or monitor sees a stale "ok" | E | Two responses and headers |
| AC6-07 | **Bounded time when the DB hangs:** a local TCP listener that accepts connections and never answers: 503 within the budget (ASSUMPTION: <= 5 s, coding-standards §7 cold start <= 3 s; developer sets the exact figure, OQ-5). A request that waits for the platform timeout is a Sev-2 (an uptime monitor on `/api/health` is planned, H6b) | I | Duration and status |
| AC6-08 | **Recovery after DB restart:** stop and start the **QA-owned** Postgres container: during outage 503; after restart a 200 within at most two calls; the Node process stays alive (no unhandled `error` event from an idle pool client) | E | Status sequence |
| AC6-09 | **Neon-style idle disconnect:** while the pool is idle, run `pg_terminate_backend` for the app's sessions: the next call is 200 or a single 503 followed by 200; the process does not crash. This simulates Neon scale-to-zero closing idle connections | E | Status sequence, server alive |
| AC6-10 | Pool size: fire 30 parallel health calls with a slow probe (or `pg_sleep` on the DB side): `pg_stat_activity` for the app never shows more than 5 connections (the "connection_limit 5" intent; with `@prisma/adapter-pg` this is the pool `max`, not the URL parameter, see OQ-6) | I | Max connection count |
| AC6-11 | Public, no auth, no cookies: works without a session and without any header; `Set-Cookie` absent. Still public after later auth stories add the auth redirect in `proxy.ts` (regression note for NUT-17/18: health must stay public) | E | Header list |
| AC6-12 | Methods and shapes: `HEAD` returns the same status with no body; `POST`/`PUT`/`DELETE` return 405 with the leak-free body or empty; `GET /api/health/` (slash), `/api/health?x=<script>`, `/API/health` behave consistently (query ignored and not reflected) | E | Table |
| AC6-13 | Security headers still present on `/api/health` (NUT-11 AC-8 matcher covers `/api/*`): CSP, HSTS, `nosniff`, `Referrer-Policy`; no `x-nonce` response header | E | Header dump |
| AC6-14 | Repeatability: 100 sequential calls give 100 identical bodies; response time p95 recorded locally (informational: no NFR for health) | E | Summary |
| AC6-15 | Boot-time env validation (NUT-11 AC-6) now includes the database URLs: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` required (the comment in `env.ts` says they become required in this story); each missing in turn, malformed (`http://x`, `not-a-url-SENTINEL_SECRET_7f3a9c`, empty, whitespace): `EnvValidationError` naming the variable, **no sentinel** in message, stack, `cause`; a valid Neon-shaped URL with `?sslmode=require&channel_binding=require` and a `-pooler` host passes; `postgres://` and `postgresql://` both pass; percent-encoded password characters pass. Existing NUT-11 `env` tests still pass without edits that weaken them | U | Named tests |
| AC6-16 | Observation (swap detection): if Santhosh swaps the two Neon variables, the app runs but migrations over the pooler misbehave. QA records whether a cheap check exists (for example `DATABASE_URL_UNPOOLED` host must not contain `-pooler`); suggestion, not a requirement | U | Note |

## 9. AC-7 Seed-data scan test (P2)

The test is `tests/seed-scan.test.ts`; the negative fixture lives **inside** the test (story note). QA cases
exercise the scanning function and the wiring around it.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | Positive: a sample with `a@example.test`, `delivered@resend.dev`, `delivered+tester1@resend.dev`, `bounced@resend.dev`, `complained@resend.dev`, `ana.k+1@example.test` passes | U | Pass |
| AC7-02 | Negative (AC): `person@gmail.com` fails and the failure message names the file and offending address (but see AC7-12 on message content) | U | Failure text |
| AC7-03 | Look-alike domains that must **fail**: `x@example.com`, `x@example.org`, `x@test.com`, `x@example.test.com`, `x@notexample.test`, `x@example.test.evil.io`, `x@resend.dev.evil.io`, `x@myresend.dev`, `x@sub.example.test` (subdomain: ASSUMPTION fail, see OQ-7), `x@exаmple.test` (Cyrillic `а`), `x@example.test.` | U | One assertion per input |
| AC7-04 | Case and format variants that must **pass**: `X@EXAMPLE.TEST`, `x@Resend.dev` (domains are case-insensitive); that must **fail**: the same with a bad domain in upper case (`X@GMAIL.COM`) | U | Assertions |
| AC7-05 | Several addresses on one line, one good one bad: fails. Address inside a JSON value, a CSV cell, a SQL `INSERT`, a TS template literal, a comment, a `mailto:` link: bad domain is found in each | U | Assertions |
| AC7-06 | No false positives on non-emails in scanned files: `@types/node`, `@prisma/adapter-pg`, `@/lib/x`, `@vitest`, `1.2.3@latest`, decorator-like `@Injectable`, a Twitter-style `@handle` | U | Pass |
| AC7-07 | **Scope is not vacuous:** the scanner reports the number of files it examined; the test asserts `prisma/seed/index.ts` and `prisma/seed/preview.ts` were among them and the count is >= 2; empty directories (`tests/factories/.gitkeep`) do not fail it; a typo in a glob that matches nothing makes the test fail | U | File list |
| AC7-08 | Scanned locations: `prisma/seed/**`, `tests/fixtures/**`, `tests/factories/**` (and later `data/**` that is not reference data). Not scanned: `docs/`, `node_modules`, `package-lock.json`, `.git`. A file added to each scanned directory with a bad address makes the real scan fail (scratch clone) | S | Failing run per directory |
| AC7-09 | Runs in CI: `npm test` picks `tests/seed-scan.test.ts` (vitest `include` covers `tests/**/*.test.ts`); the job log lists it. NFR-20 says "seed-data scan in CI" | CI | Log line |
| AC7-10 | Negative fixture is in the test file and **not** under `tests/fixtures` (otherwise the scan finds it and the whole suite fails or the scan is told to skip it). The negative fixture string is built so Gitleaks and the scan itself do not trip on the committed test (for example concatenation) | U | File check |
| AC7-11 | Known limit, record only: an address assembled at runtime (`` `${name}@${DOMAIN}` `` with `DOMAIN = "gmail.com"`) cannot be found by a text scan. Seed code should keep literal addresses; the report notes it | none | Note |
| AC7-12 | The scan's failure message does not print more than the address (no file content dump); synthetic data only in the fixture | U | Message check |
| AC7-13 | Wider hygiene (D-005, NFR-20 is stricter than the AC, informational): grep seed, fixtures and factories for phone-number patterns, `+91`, real-looking names lists, Aadhaar-like 12-digit numbers | S | Grep output |

## 10. AC-8 Region and connection configuration (P2)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC8-01 | `vercel.json` is valid JSON and contains `"regions": ["sin1"]` exactly (array with the one value; no other region; Hobby allows a single region). No `env` block, no secrets, no `buildCommand`/`installCommand`/`outputDirectory` override (see AC3-03) | U | Parsed file |
| AC8-02 | `vercel.json` is committed (not gitignored) and at the repository root (`git ls-files vercel.json`), because Root Directory is `./` (architecture §9.5) | S | Output |
| AC8-03 | `src/server/db.ts`: first line `import "server-only"`; builds the client with `PrismaPg` from `@prisma/adapter-pg` and the **pooled** `DATABASE_URL` (through the validated `getEnv()` or equivalent), never `DATABASE_URL_UNPOOLED`; importing it from a client component fails the build or lint (NUT-11 AC4-10 layering) | U + S | Source assertions, failing build in scratch |
| AC8-04 | **Static scan, pooled vs unpooled:** every use of `DATABASE_URL_UNPOOLED` is in migration/seed paths (`prisma.config.ts`, `scripts/vercel-build.ts`, CI migrate steps, `tests/integration/setup.ts`); every use of bare `DATABASE_URL` (regex `\bDATABASE_URL\b(?!_)`) is in runtime paths (`src/server/db.ts`, `env.ts`, `.env.example`, docs). `prisma.config.ts` datasource URL = `DATABASE_URL_UNPOOLED`. Each hit listed in the report | S | Grep table |
| AC8-05 | Runtime query path works through the adapter: a repository-style call (`$queryRaw` through `Prisma.sql`) returns a value against the real DB; client is a **singleton** per process (import the module twice with `vi.resetModules`; connection count does not double); in dev the client is cached on `globalThis` so hot reload does not exhaust connections | I | `pg_stat_activity` counts |
| AC8-06 | Importing `src/server/db.ts` does not open a connection and does not throw when the DB is down (lazy connect): `next build` with `DATABASE_URL` pointing at a closed port still succeeds, so a DB blip never fails an unrelated build | S | Build exit code |
| AC8-07 | Dependency placement: `@prisma/adapter-pg` (and `pg` as its dependency, `@prisma/client` runtime) are in `dependencies`, not only `devDependencies` (currently `@prisma/client` is a devDependency in NUT-11). Check with `npm ci --omit=dev` in the scratch clone followed by `next build` or a module load. Observation to developer/architect if the build only works because Vercel installs dev dependencies; every new top-level package appears in architecture §11 (`@prisma/adapter-pg` does; `pg` types, `tsx`, `dotenv` need the architect's sign-off) | S | `npm ls --depth=0` vs §11 |
| AC8-08 | `.env.example` (names only, NUT-11 AC6-10 still holds): contains `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, key set equals the env schema keys (no drift), values empty or an obviously local placeholder; if the developer adds a local Docker URL with a password, it is the dummy compose credential and says so. Any `neon.tech` host or real-looking secret fails | U | Parsed file |
| AC8-09 | Local Docker URL in the example and compose file agree (port, user, database) so the README steps work (see AC1-14) | S | Cross-check |
| AC8-10 | Pooler simulation, optional (P3): a local PgBouncer container in transaction mode on a QA-owned port; runtime queries (health, seed) work through it; `migrate deploy` through it is recorded (expected to fail or hang because of advisory locks), which documents why `UNPOOLED` is mandatory. Skipped if tooling is not available, reported as a tooling gap | S | Notes |
| AC8-11 | Naming rules ready for the next story: `schema.prisma` generator/datasource unchanged apart from the URL wiring; no model without `@@map` (none exist yet); recorded as a re-check item for STORY-02.01 | none | Note |

## 11. Cross-cutting checks

### 11.1 Test harness safety (P1, protects Neon)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| X-01 | `tests/integration/setup.ts` refuses to run against any host that is not `localhost`, `127.0.0.1`, `::1` or the CI service host: feed a fake `postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/db` (no connection is made) and assert it aborts **before** any connect, drop or truncate; message names the reason, not the URL | U | Abort message |
| X-02 | Integration tests use their **own** database (`nutrelia_qa_<random>` or `_test`), not the developer's dev database: running the integration suite does not delete rows a developer seeded locally (seed locally, run suite, compare counts) | I | Counts equal |
| X-03 | Isolation and determinism: the suite passes three runs in a row, with random file order (`--sequence.shuffle`) and in parallel (default threads); no shared mutable DB between files; cleanup also happens when a test fails | I | Three green runs |
| X-04 | **No silent skip:** in CI the integration tests execute (Vitest summary shows N passed, 0 skipped for `tests/integration` and `tests/acceptance/nut-12`); locally, a missing `DATABASE_URL` or no Docker fails loudly with a message that says how to start the DB, never a green run with skipped tests. If `npm test` stays one command for unit and integration (architecture §9.2), say so in the README | CI + S | Summary counts |
| X-05 | `vitest.config.ts` coverage gate unchanged in intent (NUT-11 AC5): `src/lib/**` 80 % per file; new files in `src/server`, `scripts`, `prisma` neither inflate nor break it. If `shouldRunBuild` is placed in `src/lib`, it is pure (no `process.env` read inside) and covered | U + S | Coverage table |
| X-06 | Regression integrity: the NUT-11 tests (unit, `e2e/smoke.spec.ts`, `e2e/security-headers.spec.ts`) are present and unchanged in meaning (diff shows only additions or the unavoidable env fixture update, nothing skipped or loosened) | S | `git diff` of test files |

### 11.2 Security

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| SEC-01 | Gitleaks passes on the story branch with the new compose file, workflow env and README containing local dummy credentials; `.gitleaks.toml` unchanged, or any allowlist is narrow (single path or regex, justified), never `src/**` / `tests/**` / `*.yml` wholesale (NUT-11 AC4-12) | CI | Security job green, config diff |
| SEC-02 | Semgrep scope: the job scans `src e2e tests` only, so `scripts/` (spawn code), `prisma/` (seed) and `vercel.json` are **not** scanned. Recommend adding `scripts prisma`; if the developer does not, record as an observation to reviewer-security | CI | Workflow text |
| SEC-03 | No secrets or real URLs anywhere new: grep the diff for `neon.tech`, `ep-`, `postgres://` with a non-localhost host, `npg_`, long base64; none | S | Grep output |
| SEC-04 | `npm audit --audit-level=high` still green after adding Prisma adapter, `pg`, any TS runner; record the advisory count and the lockfile diff (new packages only the ones expected) | CI | Audit output |
| SEC-05 | The health route is the first unauthenticated route that touches the DB: no input is read from the request (query, headers) into the query; no reflection of input; CSRF not applicable (GET). Rate-limit absent by design (architecture §6); QA notes that 100 rapid calls do not exhaust the pool (AC6-10) | E | Note |
| SEC-06 | `src/server/db.ts` and the seed never log `process.env` or URLs; no `console.log` of the client or config | U (grep) | Grep |

### 11.3 Non-functional and exploratory

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| NFR-01 | Timings recorded: `migrate deploy` empty to 0001, seed, `vercel-build` without `next build`, `next build` with the new route, CI `quality` before and after (RISK-014 CI minutes: the service container and drift step should add well under 2 minutes) | CI | Durations |
| NFR-02 | Accessibility and UI: none (machine-facing route, no UX); the existing axe and four-width checks from NUT-11 and later stories must still pass | none | Statement |
| EXP-1 | Charter, 45 min: "Break the build chain" (wrong, empty, swapped, trailing-space and quoted env values; Windows path; DB down at each step; second sync with an unchanged DB; leftover `.next`). Report findings and defects | S | Session notes |
| EXP-2 | Charter, 30 min: "Break the health route" (slow DB, restart, kill sessions, HEAD/OPTIONS, huge query string, concurrent bursts, `Accept` headers) | E | Session notes |
| EXP-3 | Charter, 20 min: "Developer experience" (fresh clone to green test run following only the README; time it; list every unwritten step) | S | Timed log |

## 12. Checks only Santhosh can do on the Vercel preview (H1 and H2 needed first)

Agents have no access to the hosted preview (NFR-20, architecture §13). These steps go into the NUT-1 sprint review
package in plain language; QA re-runs the equivalent on a local build of the named `master` commit (AC1-14, AC3-02,
AC6-01) as the agent-side evidence. Missing H1/H2 means these are **not run** and recorded as such; they do not block
the story gate (the story's own Dependencies section).

| ID | What Santhosh does | What he should see | AC |
|----|--------------------|--------------------|----|
| H-01 | After the story is on `sankumar76` `master`: Sync fork, wait for the Vercel build, open the build log | Log lines show, in order, `prisma migrate deploy`, `prisma db seed`, then the Next.js build; build "Ready"; migration `..._enable_pg_trgm` applied; no connection string or password anywhere in the log | AC-1, AC-3, AC-4 |
| H-02 | Vercel project, Settings, Build and Deployment: Build Command shows the default (no Override) | Log says it ran the `vercel-build` script, not plain `build` | AC-3 |
| H-03 | Vercel project, Settings, Functions | Region shows Singapore (`sin1`) | AC-8 |
| H-04 | Open `<preview-url>/api/health` in the browser where he is logged in to Vercel (Vercel Authentication is on) | `{"status":"ok","db":"ok"}` and nothing else | AC-6 |
| H-05 | Wait more than 5 minutes (Neon scale-to-zero), open `/api/health` again, note how long it takes | Still `ok`; the first call may take about 0.5 to 1 s longer (expected, not a defect); no error page | AC-6 |
| H-06 | Sync the fork again **without** new commits (or after a docs-only change), read the second build log | "No pending migrations to apply"; seed runs and finishes; build succeeds | AC-1, AC-5 |
| H-07 | Neon console, project `nutrelia-preview`, branch `preview/master`, Tables view | Table `_prisma_migrations` exists with one migration; no other tables yet; (extensions list shows `pg_trgm` if the console shows it) | AC-1 |
| H-08 | Vercel Settings, Environment Variables: confirm `DATABASE_URL` and `DATABASE_URL_UNPOOLED` exist for Preview and that the pooled one has `-pooler` in its host name (do not paste values anywhere) | Both exist; the build log shows migrations succeeded, which proves the direct one is used for them | AC-8 |
| H-09 | Do **not** create a production deployment or a `release` branch to test the production guard | n/a: guard is tested by QA locally | AC-4 |

Known and expected, not defects: the first Vercel build before this story merges fails (architecture §9.5); the very
first Neon call after idle is slower.

## 13. Test data and environment

- Node 24, Windows 11 Git Bash locally; `ubuntu-latest` and `postgres:17` service container in CI; `node:24` container
  for L cases. Ports: QA scratch DB on a free host port other than 55460 (`accucut-demo-db`), the developer's compose
  port, and 3000-3010. QA scratch compose project name `nutrelia-qa`.
- Sentinel `SENTINEL_SECRET_7f3a9c`, always inside otherwise plausible values. Fake hosts use `.invalid`. Fake secrets
  are assembled at runtime so no committed test text trips Gitleaks.
- Email samples exactly as listed in AC7-01/03/04 (all synthetic). No real names, diaries, MyFitnessPal files or
  reference data.
- Tools to check at execution: Docker Desktop and `docker compose`, `psql` or `docker exec psql`, `pg_dump` (via
  container), `actionlint` if present, Playwright Chromium, `gitleaks` binary (else CI evidence), PgBouncer image for
  AC8-10. Missing tools are reported as tooling gaps.

## 14. Evidence expected in the test report

AC matrix (AC ID, test IDs above, Pass/Fail, evidence); full `npm test` (with the integration run counts: passed,
skipped = 0) and `npm run test:e2e` output; CI run URLs (green, red drift run AC2-03, jobs and durations); terminal
logs for AC1-03, AC3-02, AC4-02, AC6-06..09; the pooled/unpooled grep table (AC8-04); mutation-check proof (AC1-04,
AC5-02); defect list (Jira Bug plus GitHub issue); observations (AC4-08, AC3-07, AC6-16, SEC-02, AC8-07); the section
12 table with "run by Santhosh / not run" per row.

## 15. Open questions and issues for other roles

| # | To | Item |
|---|----|------|
| OQ-1 | product-owner / architect | AC-3 says the build runs when `VERCEL_ENV` is "not production". ADR-001 says migrations run "only when `VERCEL_ENV=preview`". Differences: `development`, unset (local, CI) and unknown values. ASSUMPTION used here: AC wins (run unless production); unknown strings are recorded, and case variants of `production` must refuse (AC4-04). Please confirm. |
| OQ-2 | architect | Which URL does `prisma db seed` use, pooled or unpooled? Not stated. QA expects the unpooled one inside `vercel-build` (same session-safe path as migrate) and the doc to say so. |
| OQ-3 | developer / architect | Add a CI step that runs `npm run vercel-build` with `VERCEL_ENV=preview` on the service container? It is the only automated proof of the whole chain before Santhosh's first sync. Otherwise QA runs it once in a Linux container. |
| OQ-4 | developer / architect | Dev Context says `package.json` `prisma.seed`; Prisma 7 reads the seed command from `prisma.config.ts` (`migrations.seed`) and does not load `.env` by itself. Developer to follow the Prisma 7 behaviour and note the deviation in the Dev Record. QA tests the behaviour (AC5-05), not the location. |
| OQ-5 | developer | Define a timeout for the health probe (QA assumes <= 5 s) and the pool settings (connect timeout, max 5). The Dev Context's "`connection_limit` 5" is a Prisma-engine URL parameter; with `@prisma/adapter-pg` the equivalent is the pool `max`. |
| OQ-6 | developer | `@prisma/client` is currently a devDependency (NUT-11). Move runtime packages to `dependencies` when the app imports them (AC8-07). |
| OQ-7 | product-owner | AC-7 "every email uses `example.test`": are subdomains such as `a@sub.example.test` allowed? QA assumes not (strict, safer). |
| OQ-8 | orchestrator | `npm test` currently runs `vitest run --coverage` over `src/**` and `tests/**`. Integration tests will join it and need a database, so every developer and the e2e/quality jobs need `DATABASE_URL`. Confirm one `npm test` (architecture §9.2) rather than a separate `test:integration`; QA's X-04 depends on the answer. |
| OQ-9 | reviewer-security | Semgrep job scans `src e2e tests` only (SEC-02); new spawn code is in `scripts/`. |
| OQ-10 | orchestrator | `docs/07-qa/test-plan.md` does not exist yet (project-level plan). QA will create it in the first execution run; this design run touched only this file. |
| OQ-11 | developer | `.gitattributes` fix for line endings (STD-01) should include `*.sql`, `*.prisma`, `*.yml` before the first migration is committed (AC1-10). |
