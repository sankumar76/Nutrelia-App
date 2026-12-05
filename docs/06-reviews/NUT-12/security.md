# Review Report — NUT-12 (STORY-01.02) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-12-prisma-neon-vercel-build` (PR #24) |
| Commit reviewed | 06ae229 |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
No exploitable vulnerabilities and no committed secrets. The production guard normalises casing and padding and fails
closed on unknown values. The env check runs before any database step. `/api/health` returns fixed bodies, drops the
error cause and is tested with a sentinel password against both response and log. The seed error output is reduced to
name and code. Every child process runs without a shell and with fixed arguments. The compose database binds to
loopback, and the CI and compose credentials are throwaway values. Five Minor hardening items. The one to schedule
first is SEC-02: the seed has no environment guard of its own, and it needs one before STORY-02.02 adds demo accounts.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit (prod) | `npm audit --omit=dev` | 0 vulnerabilities |
| Dependency audit (all) | `npm audit` | 0 vulnerabilities |
| New packages / licences | lockfile diff | `@prisma/adapter-pg` 7.10.1, `@prisma/driver-adapter-utils`, `pg` 8.23.1, `pg-pool`, `pg-protocol`, `pg-connection-string` 2.14.1, `pg-types`, `pgpass`, `postgres-*`, `split2`, `xtend`, `@types/pg`: Apache-2.0 / MIT / ISC; all resolved from registry.npmjs.org; no new `hasInstallScript` entries; versions pinned exactly in `package.json` |
| Secret scan | gitleaks / trufflehog not installed locally; CI run 47364092538 Gitleaks green. Manual grep of the diff (excluding lockfile) for connection strings, password, secret, token | Only throwaway values: `nutrelia_ci_only` (CI service container), `nutrelia_local_only` (compose), `user:password@localhost` / `example.test` test fixtures. No real secret. `.env.example` could not be read (permission deny rule); it is covered by CI Gitleaks only |
| SAST | Semgrep not installed locally; CI run 47364092538 Semgrep green, scope now includes `scripts` and `prisma` | Pass (CI) |
| Raw SQL | grep for `RawUnsafe`, `Prisma.raw`, `exec(`, `shell: true` | No `*RawUnsafe`. Runtime SQL is only `Prisma.sql\`SELECT 1\``. `Prisma.raw` used once, in the test harness, for quoted identifiers built from random hex or the catalogue (safe) |
| Host-guard probe | `node -e` with `pg-connection-string.parse("postgresql://u:x@localhost:5432/db?host=remote.example.invalid")` | Resolved host `remote.example.invalid`, so the `?host=` query parameter overrides the URL host (SEC-03) |
| Adapter pool errors | read `@prisma/adapter-pg` dist | Pool `error` listener present, so an idle client dropped by Neon does not crash the function |
| TLS | read `pg-connection-string` 2.14.1 | `sslmode=require` (Neon's injected URLs) is treated as `verify-full`; Neon rejects non-TLS connections |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `scripts/vercel-build.ts:18-28` | A04 / A05, CWE-636 (fail open); arch 9.2 rule 1; AC-4 | Unset or empty `VERCEL_ENV` means "local run", even when the script runs on Vercel. If "Automatically expose System Environment Variables" is turned off in the Vercel project, a production build has no `VERCEL_ENV` and the guard passes. `VERCEL_TARGET_ENV` (custom environments) is not checked | Today a second layer exists: Neon variables are scoped to Preview and Development, and `APP_ENV` has no `production` value, so `parseEnv` would stop a production build. When a production project gets its own DB variables, the guard depends only on one Vercel setting | Treat `VERCEL === "1"` with an empty `VERCEL_ENV` as unknown (refuse), and also refuse when `VERCEL_TARGET_ENV` normalises to `production`. Add two unit cases |
| SEC-02 | Minor | `prisma/seed/index.ts:14-21` | A04 / A05, CWE-1188; D-005; arch 9.2 | The seed entry point has no environment guard. Only `vercel-build` checks `VERCEL_ENV`; `prisma db seed` / `npm run db:seed` with a hosted `DATABASE_URL_UNPOOLED` seeds anything. Harmless now (`SELECT 1`) | When STORY-02.02 adds demo accounts with `PREVIEW_DEMO_PASSWORD`, seeding a non-preview database would create accounts with a shared known password (a backdoor). Must not reach S2 unguarded | Reuse `shouldRunBuild(process.env.VERCEL_ENV)` at the top of `main()` and also refuse `APP_ENV` outside `local \| ci \| preview`. Add a test with `VERCEL_ENV=production` showing exit 1 and no connection. Record as a DoR condition on STORY-02.02 if not done here |
| SEC-03 | Minor | `tests/integration/setup.ts:25-37` (also `urlForDatabase` :53) | A04, CWE-20 / CWE-183 | `assertLocalDatabase` checks only `new URL(url).hostname`. `pg-connection-string` lets a `host` (or `hostaddr`) query parameter override it (verified above), and `urlForDatabase` keeps the query | An accidental URL such as `…@localhost/db?host=<hosted>` passes the guard. The harness then runs `CREATE DATABASE` / `DROP DATABASE … WITH (FORCE)` against a hosted server. Risk is accidental misuse, not an attacker | Resolve the host the same way the driver does: `const { host } = parse(url)` from `pg-connection-string` and check it against `LOCAL_HOSTS` (also allow a Unix socket path that starts with `/`). Or reject any URL whose `searchParams` has `host` or `hostaddr`. Add a negative test |
| SEC-04 | Minor | `docker-compose.yml:7`; `.github/workflows/ci.yml:42`, `:84` | A08, CWE-829 / CWE-494 | `postgres:17` is a mutable tag; actions in the same workflow are pinned by SHA | A re-tagged or compromised image runs in CI and on the developer machine with the throwaway credentials. Low impact, but the policy is inconsistent | Pin by digest (`postgres:17@sha256:…`) in all three places and let Dependabot (`docker` ecosystem) bump it |
| SEC-05 | Minor | `tests/config/nut-12-config.test.ts` (test "no unsafe raw SQL") | A03, CWE-89; coding standards §10 | The static guard forbids `$queryRawUnsafe` / `$executeRawUnsafe` but not `Prisma.raw`, the remaining way to put unparameterised text into `Prisma.sql` | A later story could put `Prisma.raw(userInput)` in `src/` and the guard would stay green | Add `Prisma.raw` (built from parts) to the forbidden list, with `tests/integration/setup.ts` as the only allowed file |
| SEC-06 | Info | `src/app/api/health/route.ts:9`, `src/server/health.ts:21` | A04 (abuse), arch §6 / §8 B1 | Public, uncached endpoint that runs a DB query per call | On the preview, Vercel Authentication blocks the public. Before any public launch, add a Vercel WAF rate rule for `/api/health`, or a ~5 s in-process cache of the result, so the endpoint cannot keep Neon awake or fill the pool. Cross-ref reviewer-performance | — |
| SEC-07 | Info | `tests/support/seed-scan.ts:8` | D-005, NFR-20, AC-7 | The scan covers `prisma/seed`, `tests/fixtures` and `tests/factories` as AC-7 requires. `e2e/` and `tests/integration/` are not scanned | S2 registration specs will contain email addresses | Consider adding `e2e` and `tests/integration` to `SCANNED_DIRECTORIES` when S2 starts. The negative tests are good: one per directory, look-alikes, a Cyrillic homoglyph, a trailing dot and upper case |
| SEC-08 | Info | `scripts/vercel-build.ts` (spawned `prisma migrate deploy`) | A09 | Prisma CLI prints the datasource host and database name (never the password) to the Vercel build log | Build logs are visible only to Vercel project members. Acceptable | — |

### Focus items checked with no finding
- **Production guard:** trim and lower-case before matching. `production` and unknown values refuse. The env check (names only) runs before any step. A recording executor proves zero steps run. `spawnSync` uses `process.execPath` with fixed arguments and no shell, so no command injection comes from the environment.
- **No migration or seed against production:** only through `vercel-build` (see SEC-01 and SEC-02 for hardening). CI migrates and seeds only its own service container.
- **`/api/health`:** fixed bodies, `no-store`, a fixed log line, and the cause dropped. `getEnv()` failures are inside the `try`. The timeout rejection is handled by `Promise.race`, so there is no unhandled rejection that would log the cause. Sentinel tests cover response, headers and log. CSP and `nosniff` are checked on the route in e2e.
- **Credentials:** CI holds only throwaway service-container values, at workflow level. No repository secrets are used, and the e2e job stays secret-free (SEC-09 rule, arch §13). Compose binds to `127.0.0.1:55432`. `prisma.config.ts` loads `.env.local` without overriding variables that are already set. Seed errors print only name and code.
- **Shadow DB init SQL:** a single `CREATE DATABASE nutrelia_shadow`. It runs only on a fresh volume, with no grants or roles.
- **`allowImportingTsExtensions`:** type-check only (Next uses `noEmit`). Running `.ts` through Node 24 type stripping avoids adding a `tsx` or `dotenv` dependency, which reduces supply-chain risk. No security side effect.
- **Runtime client:** `server-only`, pooled URL only, pool `max` 5, connect and idle timeouts set. The adapter attaches a pool error listener.

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Suggested** (`scripts/vercel-build.ts`)
```ts
export function shouldRunBuild(env: EnvSource): BuildDecision {
  const norm = (v: string | undefined) => (v ?? "").trim().toLowerCase();
  const vercelEnv = norm(env["VERCEL_ENV"]);
  const target = norm(env["VERCEL_TARGET_ENV"]);
  if (vercelEnv === "production" || target === "production") return refuse(PRODUCTION_MSG);
  // On Vercel, an empty VERCEL_ENV means system variables are hidden: fail closed.
  if (vercelEnv === "" && norm(env["VERCEL"]) === "1") return refuse(UNKNOWN_MSG);
  if (["", "preview", "development"].includes(vercelEnv)) return { run: true };
  return refuse(UNKNOWN_MSG);
}
```

### SEC-02
**Suggested** (`prisma/seed/index.ts`, top of `main()`)
```ts
const decision = shouldRunBuild(process.env); // shared guard
if (!decision.run) { console.error(`Seed refused. ${decision.reason}`); process.exitCode = 1; return; }
```

### SEC-03
**Suggested** (`tests/integration/setup.ts`)
```ts
import { parse } from "pg-connection-string";
export function assertLocalDatabase(url: string): void {
  let host: string | undefined;
  try { host = parse(url).host ?? undefined; } catch { throw new Error("Refusing to run: the database URL is not a valid URL."); }
  const local = host !== undefined && (LOCAL_HOSTS.has(host) || host.startsWith("/"));
  if (!local) throw new Error("Refusing to run integration tests: the database host is not local. …");
}
```
QA test idea: `assertLocalDatabase("postgresql://u:p@localhost/db?host=db.example.invalid")` must throw.
</details>

## Issues for other roles
- **solution-architect:** in arch §9.2 rule 1, add that `VERCEL_TARGET_ENV` is also checked, and say whether an empty `VERCEL_ENV` on Vercel (`VERCEL=1`) counts as unknown (SEC-01). In §9.5 action 1, consider asking Santhosh to keep "Automatically expose System Environment Variables" on.
- **scrum-master:** STORY-02.02 Dev Context: the seed guard (SEC-02) is a precondition for adding demo accounts.
- **reviewer-performance:** SEC-06 (health probe cost under load once public).

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 5, Info 3)
- Artefacts written/updated: `docs/06-reviews/NUT-12/security.md`
- Jira / GitHub updates: Jira NUT-12 hand-off comment; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (SEC-02 must be closed before STORY-02.02)
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally (relied on CI run 47364092538); `.env.example` is unreadable under the permission deny rule
- Recommended next agent: orchestrator — consolidate with the other three reviews and QA

---

# Round 2 (d6ef1b5)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (delta) |
| Diff reviewed | `git diff 0e7033b..d6ef1b5` (commits `43a0c92`..`d6ef1b5`, PR #24) |
| Scope | A4 (SEC-01), B3 (SEC-03 = DEF-003), B4 (SEC-04), B5 (SEC-05), new `GET /api/live`, B6 health log reason, new devDependency `pg-connection-string` 2.14.1, `postinstall` hook, CI e2e now runs `vercel-build` |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Prior findings

| ID | Round 1 | Status | Evidence |
|----|---------|--------|----------|
| SEC-01 | Minor | **Fixed** | `scripts/vercel-build.ts:52-66` `decideBuild`: `VERCEL_TARGET_ENV=production` (trimmed, any case) refused first with the AC-4 production message; `VERCEL_ENV` allow-list unchanged; `VERCEL=1` with unset/empty/blank `VERCEL_ENV` refused; any `VERCEL_TARGET_ENV` other than empty/`preview`/`development` refused without echoing the value. `runVercelBuild` calls `decideBuild` before `parseEnv` and before any step (`:91`). Tests `tests/scripts/vercel-build.test.ts:80-209`: each case through `runVercelBuild` with a complete environment shows exit 1, `calls == []`, and no URL in the log; preview with `VERCEL=1` and target empty/preview/development still runs. Probed by hand: `VERCEL_TARGET_ENV="production\t"` refused, `development` + `staging` refused. Residual in SEC-12 (Info) |
| SEC-02 | Minor | **Deferred (accepted)** | Consolidated §C: seed guard ships with STORY-02.02 (arch §9.2 rule 4). Not in this diff; still a precondition for demo accounts |
| SEC-03 / DEF-003 | Minor / Sev-4 | **Fixed** | `tests/integration/setup.ts:29-56`: the check now collects the URL authority **and** the host and `hostaddr` that `pg-connection-string` resolves, and requires every one to be local (and at least one present). So `?host=`, `?hostaddr=`, a remote authority with a local `?host=`, and an empty authority all fail closed; a Unix-socket `?host=/path` is also refused (fail closed, acceptable). QA's `it.fails` pin is now a plain `it` plus four negative cases and one positive case (`tests/acceptance/nut-12/x-harness-safety.test.ts:56-84`). `urlForDatabase` keeps the query, but only on a base URL that already passed the check. Lockfile: one hoisted `pg-connection-string` 2.14.1, which `pg` also uses (`^2.14.1`), so the harness and the driver parse with the same code. Probe: duplicate `host` parameters resolve last-wins in both the parser and `pg`'s `ConnectionParameters` (see SEC-11) |
| SEC-04 | Minor | **Fixed (pin)**; update path open → SEC-09 | `docker-compose.yml:8`, `.github/workflows/ci.yml:41`, `:87` all `postgres:17@sha256:97fb5337…af1a9`; static tests require the digest form and the same digest in all three (`tests/config/nut-12-config.test.ts:120-121, :199`; `tests/acceptance/nut-12/ac2-drift.test.ts:19, :192`). CI run 47419560266 pulled it, so the digest resolves in `library/postgres` |
| SEC-05 | Minor | **Fixed** | `tests/config/nut-12-config.test.ts:61-86`: forbidden list is `$queryRawUnsafe`, `$executeRawUnsafe`, `Prisma.raw(` over `src`, `prisma`, `scripts`, `tests`, `e2e`; allow-list is three test files, each checked to exist. All allowed uses quote identifiers or a password the test generated itself (random hex) against the local or CI server only. No hit in `src`, `prisma` or `scripts`. Residual in SEC-10 (Info) |
| SEC-06 | Info | Unchanged; **partly mitigated** | Monitors now target the DB-free `/api/live`; `/api/health` is documented as never polled (`route.ts:8-12`, README). The deep check is still public and uncached, so the WAF rate rule / short cache before public launch still applies |
| SEC-07, SEC-08 | Info | Unchanged | — |

## New code checked with no finding
- **`GET /api/live`** (`src/app/api/live/route.ts`): no `import` at all, fixed body `{ "status": "ok" }`, `no-store`, `force-dynamic`, no cookies, no version or error text. Unit tests prove the db and health modules are never loaded and that the file has no import (`route.test.ts`); e2e checks the CSP header is present on it and that it answers 200 while the database is dropped. Public by design (monitor target); on the preview it is behind Vercel Authentication (OQ-ARCH-12 covers the monitor bypass).
- **Health 503 log reason (B6)** (`src/server/health.ts:13-71`, `route.ts:19`): the logged reason is a closed union (`timeout | unreachable | authentication | error`) chosen by matching `code` and `meta.driverAdapterError.cause.kind` against fixed sets; the message, class name and raw code are never read or logged. A `getEnv()` failure and the new `query_timeout` rejection both fall to `error`. Response bodies unchanged. Tests pin the exact log lines (`unreachable`, `authentication`, `timeout`) and run the sentinel-password, host and database-name leak checks against response and log (`tests/integration/health.test.ts`, `tests/acceptance/nut-12/ac6-health.test.ts:139-162`). `authentication` vs `unreachable` in an operator-only log is not an enumeration oracle: the HTTP body does not change.
- **`spawnStep` / `resolveBinEntry`**: still no shell, `process.execPath` with fixed arguments; bin path comes from the installed package manifest (trusted). Error output is a fixed sentence plus the system error code (`ENOENT` etc.), never a path or value.
- **`postinstall: prisma generate`**: root lifecycle script only, no database access (static test forbids `migrate deploy` / `db seed` in every install/build hook). No dependency gained an install script. Required by arch §9.2 rule 3 (never `--ignore-scripts`); this keeps the existing posture where dependency install scripts run, it does not widen it.
- **CI**: `PGPASSWORD` moved from workflow level to the one step that needs it (static test: no workflow-level `PGPASSWORD`, no `secrets.*` other than `GITHUB_TOKEN`). The e2e job now runs `npm run vercel-build` with `VERCEL` unset against the service container only; still secret-free.
- **Pool `query_timeout`** (`src/server/db.ts:32`): client-side bound, no security effect beyond limiting slot starvation (cross-ref reviewer-performance).
- **New dependency** `pg-connection-string` 2.14.1: MIT, registry.npmjs.org with integrity hash, pinned exactly, devDependency only, already present transitively through `pg` (no new code enters the tree).

## New findings

| ID | Severity | File:line | OWASP / CWE | Issue | Impact | Suggested fix |
|----|----------|-----------|-------------|-------|--------|---------------|
| SEC-09 | Minor | `.github/dependabot.yml` (no container ecosystem); `docker-compose.yml:8`; `ci.yml:41`, `:87` | A06 / A08, CWE-1104 | The digest pin (SEC-04) has no update path: Dependabot covers only `npm` and `github-actions`. The pinned Postgres image will no longer receive PostgreSQL or Debian security patches unless someone bumps it by hand | CI and developer machines run an ageing image. Low impact (throwaway data and credentials, loopback-bound), but the round-1 fix asked for an automated bump | Add a Dependabot entry for the compose file (`package-ecosystem: docker-compose`, `directory: "/"`, same cooldown and labels). The CI service image is not covered by any ecosystem, so the existing "same digest in all three places" test turns red on the Dependabot PR until `ci.yml` is bumped in the same PR; say so in the comment above `image:` in `ci.yml`. Can be a follow-up issue |
| SEC-10 | Info | `tests/config/nut-12-config.test.ts:64-74` | A03, CWE-89 | The raw-SQL tripwire is a substring match. `const { raw } = Prisma`, `Prisma["raw"](…)` or `Prisma.raw (` would pass it. The allow-list is per file, so new raw SQL in one of the three allowed test files is also not flagged | A tripwire, not a boundary; review still catches these | When convenient, add a Semgrep rule in-repo (CI already runs Semgrep on `src`, `scripts`, `prisma`) matching `Prisma.raw(...)`, `$X.raw(...)` and `$X.$queryRawUnsafe(...)` / `$executeRawUnsafe(...)` with the same three-file allow-list, or widen the regex to `/\braw\s*\(|\[\s*["']raw["']\s*\]|RawUnsafe/` |
| SEC-11 | Info | `tests/integration/setup.ts:29-36` | A04, CWE-20 | Only the value the parser keeps is checked. With two `host` parameters (`?host=<remote>&host=localhost`) the first is never looked at. `pg-connection-string` and `pg` both keep the last, so the harness's own connections stay local; the Prisma schema engine used by `migrate deploy` parses the URL itself. Also, the harness and `pg` agree only while npm hoists a single `pg-connection-string` | Accidental-misuse only, and an unlikely URL | Also reject when `new URL(url).searchParams.getAll("host")` or `getAll("hostaddr")` holds any non-local value (or more than one value). Optionally a test that `require.resolve("pg-connection-string")` from `pg`'s directory equals the harness's copy |
| SEC-12 | Info | `scripts/vercel-build.ts:59` | A05, CWE-636 | Residual of SEC-01: the "Vercel with hidden system variables" case depends on `VERCEL` itself being exposed, and only the exact value `1` counts (`VERCEL=true` is treated as a local run). The `VERCEL_TARGET_ENV=production` refusal uses the "VERCEL_ENV is production" text, as arch v1.0.4 requires (the AC-4 message), which slightly misnames the variable | The second layer (Neon variables scoped to Preview/Development; `APP_ENV` has no `production` value) is unchanged, so no production run is reachable today | Keep arch §9.5 action 1 ("Automatically expose System Environment Variables" on) in the H-checklist. Optionally treat any non-empty `VERCEL` as a Vercel build |

## Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit | `npm audit --omit=dev`; `npm audit` | 0 vulnerabilities (both) |
| New packages | `git diff 0e7033b..d6ef1b5 -- package.json package-lock.json` | `pg-connection-string` 2.14.1 added as a pinned devDependency (MIT, already in the tree through `pg ^2.14.1`, one hoisted copy); root `hasInstallScript: true` from `postinstall`; no other lockfile change |
| Secret scan | gitleaks / trufflehog not installed locally; CI run 47419560266 Gitleaks green. Manual grep of the added lines (lockfile excluded) for password, secret, token, api key, connection strings, `npg_`, private keys | Only `nutrelia_ci_only` (CI service container, now step-scoped), `u:p@localhost` / `example.test` / `203.0.113.7` (TEST-NET) fixtures and sentinel strings. No real secret |
| SAST | Semgrep not installed locally; CI run 47419560266 Semgrep green (`src e2e tests scripts prisma`) | Pass (CI) |
| Guard unit tests | `npx vitest run tests/scripts/vercel-build.test.ts src/app/api/live/route.test.ts tests/config/nut-12-config.test.ts --coverage.enabled=false` | 3 files, 96 tests passed |
| Harness host check | `npx vitest run tests/acceptance/nut-12/x-harness-safety.test.ts -t X-01 --coverage.enabled=false` | 16 passed, 1 skipped (the DB-backed group outside X-01) |
| Guard edge probe | `node` import of `decideBuild` with `VERCEL=1`; `VERCEL=1,VERCEL_ENV=preview`; `VERCEL=true`; `VERCEL_TARGET_ENV="production\t"`; `development` + `staging`; `{}` | refuse; run; run (SEC-12); refuse; refuse; run |
| Host parsing probe | `pg-connection-string.parse` and `pg` `ConnectionParameters` on duplicate, upper-case, percent-encoded and socket `host` parameters | Duplicate: last wins in both; `HOST=` ignored by both; percent-encoded decoded to the remote host (refused); `/tmp` socket refused |

## Round 2 summary
| Severity | Open | Notes |
|----------|------|-------|
| Blocker | 0 | |
| Critical | 0 | |
| Major | 0 | |
| Minor | 2 | SEC-02 (deferred to STORY-02.02 by decision), SEC-09 (new; follow-up acceptable) |
| Info | 6 | SEC-06, SEC-07, SEC-08, SEC-10, SEC-11, SEC-12 |

**Verdict: APPROVE WITH COMMENTS.** All four round-1 items in scope (A4, B3, B4, B5) are fixed and tested. `/api/live` and the B6 log reason leak nothing. No new dependency risk.

### Issues for other roles
- **orchestrator / developer:** SEC-09 can go to a `follow-up` GitHub issue if not fixed in this PR.
- **qa-engineer:** `tests/acceptance/nut-12/architecture-v104.test.ts` turns the SEC-01 rows on by feature detection; confirm they ran (not `todo`) in the re-verification run.
- **solution-architect:** SEC-12, arch §9.2 rule 1 could say which variable the production refusal names when it is `VERCEL_TARGET_ENV`.

## Hand-off (round 2)
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS (open: Blocker 0, Critical 0, Major 0, Minor 2, Info 6)
- Artefacts written/updated: `docs/06-reviews/NUT-12/security.md` (Round 2 appended; not committed)
- Jira / GitHub updates: Jira NUT-12 hand-off comment; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Tooling gaps: gitleaks, trufflehog and semgrep not installed locally (relied on CI run 47419560266)
- Recommended next agent: orchestrator — merge with the other delta reviews and QA re-verification for the story gate
