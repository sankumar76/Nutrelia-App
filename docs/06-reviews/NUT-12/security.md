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
