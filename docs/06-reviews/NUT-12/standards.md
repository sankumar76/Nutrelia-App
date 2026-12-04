# Review Report — NUT-12 (STORY-01.02) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-12-prisma-neon-vercel-build` (PR #24) |
| Commit reviewed | `06ae2294145f3bccc43f3f574f566f6b6e00416a` (4 commits, 40 files, +2053 / -228) |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker, Critical or Major; 10 Minor, 7 Info) |

## Summary
The change follows the standards and the architecture v1.0.2 rules that govern this story: the `vercel-build` order and the single `VERCEL_ENV` allow-list (§9.2 rules 1 and 2), the split of `env-schema.ts` from `env.ts`, the pooled/unpooled connection separation (ADR-001), no tables in migration 0001 (§5.3), synthetic data only (§13), and no new dependency outside §11 (`@prisma/adapter-pg`, with `pg` and `@types/pg` transitive; the lockfile adds only those packages). Error output names variables or error classes and never values, the script spawns without a shell, and the comments explain why. All findings are Minor or Info: a few magic numbers, a silent failure path in `spawnStep`, helper duplication in tests, story-scoped assertions that the next story will have to edit, and architecture-tree gaps. D-017 holds: the PR touches only NUT-12 files (see Checks Run). One heads-up on QA's uncommitted tests, which currently fail lint (STD-13).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 10 |
| Info | 7 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| ESLint, PR files | `npx eslint prisma.config.ts prisma scripts src tests/config tests/integration tests/scripts tests/support tests/seed-scan.test.ts tests/acceptance/nut-11 e2e playwright.config.ts vitest.config.ts` | **Pass**, 0 errors, 0 warnings |
| `npm run lint` on the working copy | `eslint . && prettier --check .` | **Fails, but only because of QA's untracked `tests/acceptance/nut-12/*`** (5 ESLint errors, 4 Prettier files; see STD-13). None of the failing files is in the PR at 06ae229 (`git status -uall tests` lists them as `??`) |
| Prettier | `npx prettier --check .` | Pass for every file in the PR. `scripts/vercel-build.ts` is ignored by `.prettierignore:19`; run with `--ignore-path .gitignore` it **passes** (STD-10) |
| Type check | `npx tsc --noEmit` | **Pass** (exit 0, no output) |
| Tests / build / e2e | `npm test`, `npm run build`, `npm run test:e2e` | **Not run by this reviewer** (need Docker Postgres and are QA's wave). Relying on the Dev Record (244 passed locally) and CI run 47364092538 (quality, e2e, security green) as stated in PR #24; not independently verified |
| D-017 scope | `git diff --stat origin/master...06ae229` | 40 files, all NUT-12: migration, seed, db client, health, vercel-build, CI, compose, README, env schema split, new tests. No `docs/`, `.claude/`, `Setup-Update.txt` or `settings.json` in the PR. Four NUT-11 test files and two unit tests (`src/instrumentation.test.ts`, `src/server/config/env.test.ts`) are edited because the DB URLs became required and the CI quality steps gained the drift step; reviewed line by line, **none weakened** (ac3 AC3-07 still forbids a hosted database: both URLs must contain `@localhost:5432/`). `package-lock.json` change is limited to the pg packages and dev→prod flags. D-017 itself is not in `docs/` on this branch; I applied the brief's wording |
| Dependency approval | `package.json` vs architecture §11 | `@prisma/adapter-pg` 7.10.1 is listed in §11 (line 663). `@prisma/client` moved dev→prod (correct, runtime import). Exact pins, in line with NUT-11 |
| Secrets / hard-coded URLs | read of the full diff | No real secret. Local-only dummy credentials appear in `docker-compose.yml`, `ci.yml`, README, `playwright.config.ts`, `tests/integration/setup.ts` (STD-15). `.env.example` could **not** be read by this reviewer (permission denied on secret-pattern files); the Dev Record says names only and `tests/config/nut-12-config.test.ts:208-214` asserts it. Gap listed in the hand-off |
| Dead code / debug | grep `console.`, `TODO`, `FIXME`, `debugger` in `src prisma scripts e2e` | Only intentional CLI output in `prisma/seed/index.ts` and the health log line (STD-01). No TODO, no commented-out code, no unused imports (ESLint clean) |
| Size / complexity | read | Largest PR file `tests/config/nut-12-config.test.ts` 215 lines, `scripts/vercel-build.ts` 103; longest function `snapshotDatabase` ~21 lines. All within §1 |
| Version control | `git log origin/master..06ae229` | Branch name matches CLAUDE.md §7.3. 4 Conventional Commits, each with `[NUT-12]`. PR title `NUT-12: ...`. See STD-14 on commit size |
| SQL naming (§10) | read of migration and schema | No tables, indexes or FKs yet, so nothing to name. Migration folder `20261204120000_enable_pg_trgm`, `IF NOT EXISTS`, explanatory comment. Raw SQL only through `Prisma.sql` (see STD-05) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `src/app/api/health/route.ts:14`, `src/server/health.ts:22-24` | Coding Standards §4 (structured logs, actionable context) | The 503 path writes the fixed string `health: database check failed` with `console.error`: no error class or code, no request ID, not structured. `prisma/seed/index.ts:29-31` already logs `error.name` and `code` and calls that safe, so the two are inconsistent. | An operator cannot tell a timeout from bad credentials from an unreachable host; the monitor alert is not actionable. | Return a reason from `isDatabaseUp` (`"timeout"` or the Prisma `code` / error `name` only, never `message`) and log it. When the logger from the observability enabler lands (architecture §9.3, `server/log/`), switch to it with the request ID. Keep the response body fixed (AC-6). |
| STD-02 | Minor | `prisma/seed/index.ts:23`; `tests/integration/setup.ts:61` | Coding Standards §1 (no magic numbers) | Pool `max: 2` and `connectionTimeoutMillis: 10_000` are inline literals. `src/server/db.ts:9-14` does the same job with named, commented constants. | Unexplained limits; two places to change. | Add `SEED_POOL_MAX = 2` and `SEED_CONNECT_TIMEOUT_MS = 10_000` with a one-line why (one connection is enough for a serial seed; Neon wake-up), and the same for the test harness. |
| STD-03 | Minor | `scripts/vercel-build.ts:94-98` | Coding Standards §4 (actionable messages), §1 (fail loudly) | `spawnStep` returns `1` when the Prisma or Next binary is missing, with no message; the caller only logs `"<step>" failed, stopping.` The path is also resolved from `process.cwd()` and hard-codes package internals (`node_modules/next/dist/bin/next`). | A missing install or a wrong working directory looks like a failed migration in the Vercel log. | Log first: `` `vercel-build: cannot find ${step.bin} in node_modules (run from the repository root after npm ci)` `` and resolve against the script location (`import.meta.dirname`). Design alternatives (`require.resolve`) belong to reviewer-quality. |
| STD-04 | Minor | `.github/workflows/ci.yml:32` | Coding Standards §5 (secrets handling, least privilege) | `PGPASSWORD` is set at workflow level, so every job and every step (including the `security` job and third-party actions) receives it. Only the `psql` step at line 70 needs it. | Throwaway value, so low risk, but it widens the pattern for later real secrets. | Move it to the step: `env: { PGPASSWORD: nutrelia_ci_only }` under "Create shadow database". |
| STD-05 | Minor | `src/server/health.ts:21`; `prisma/seed/preview.ts:12`; `tests/integration/*.ts` | Coding Standards §10 SQL ("raw SQL only for trigram/full-text search") | `$queryRaw(Prisma.sql\`SELECT 1\`)` is raw SQL outside the one allowed use. It is parameter-safe (`Prisma.sql`) and there is no model-based way to ping, so the use is reasonable, but the standard does not list it. Tests also use raw SQL for catalogue queries and `CREATE DATABASE`. | The rule reads as absolute; the next reviewer cannot tell whether this is an accepted exception. | Ask master to add one line to §10: "connectivity probes (`SELECT 1`) and test harness catalogue queries are allowed, always via `Prisma.sql`". No code change. |
| STD-06 | Minor | `src/server/db.ts:16`; `tests/config/nut-12-config.test.ts:14,17,123,194`; `tests/integration/drift.test.ts:59`; `tests/integration/health.test.ts:27` | Coding Standards §10 TS (no `as` except on validated data) | `globalThis as typeof globalThis & {...}` and several casts on unvalidated `JSON.parse` / YAML results. The `db.ts` cast is the usual singleton pattern; the test casts have no narrowing. | Weakens the "no unvalidated cast" rule that §10 sets for external data. | `db.ts`: keep, add `// cast: globalThis has no typed slot for the hot-reload singleton` justification. Tests: reuse a validating helper (see STD-07) instead of casting. |
| STD-07 | Minor | `tests/config/nut-12-config.test.ts:10-31` vs `tests/acceptance/nut-11/helpers.ts:14-31` | Coding Standards §1 (DRY, rule of three) | `json`, `yaml`, `record` helpers are copied from NUT-11's helpers; `drift.test.ts:58-62` and QA's untracked nut-12 tests parse `package.json` a third and fourth time. | Four copies of the same readers; a fix lands in one. | Move them once to `tests/support/files.ts` (next to `seed-scan.ts`) and import from NUT-11, NUT-12 and the integration tests. |
| STD-08 | Minor | `tests/integration/migrations.test.ts:26,50-54,83`; `tests/config/nut-12-config.test.ts:113-115` | Coding Standards §6 (maintainable tests); cross-reference reviewer-quality | These assertions pin the *current* state (exactly one migration, zero tables, no `model` in the schema). The next story that adds a migration or model (STORY-01.03 `email_outbox`, STORY-02.01 auth) must edit them to pass; nothing says so. | Predictable red CI on NUT-13/NUT-17 for a reason that is not a regression. | Test the property, not the count: assert migration `0001` exists, is a lone `CREATE EXTENSION IF NOT EXISTS pg_trgm`, and applies; drop the "no tables" and "no model" checks (the story scope is enforced by review) or tie them to the migration name. |
| STD-09 | Minor | architecture §10 tree (lines 603-632) vs `tests/config/`, `tests/scripts/`, `tests/support/`, `tests/seed-scan.test.ts`, `src/server/health.ts` | Architecture §10 (source tree; unit tests sit next to the code) | New locations are not in the tree: `tests/config`, `tests/scripts`, `tests/support`, a top-level `tests/seed-scan.test.ts`, and `src/server/health.ts` (the tree lists `server/db.ts, auth/, services/ ...`). Placing the `scripts/` unit tests in `tests/` is justified (Vitest `include` covers `src` and `tests` only), but it is undocumented. | The tree stops being the map; later stories copy whichever layout they see. | Solution-architect: add these paths to §10 in v1.0.3, or move `seed-scan.test.ts` under `tests/support`-style grouping. The developer's follow-up #25 already tracks the architecture 5.3 drift; add this to it. |
| STD-10 | Minor | `.prettierignore:19` (`scripts`, pre-existing from NUT-11, not in this diff) | Coding Standards §11 (CI runs `prettier --check .`) | `scripts/vercel-build.ts` is the first real source file in `scripts/` and is excluded from the format check. I confirmed it is Prettier-clean today. | Format drift can creep in unseen; the developer says it was formatted by hand. | Already acknowledged as follow-up [#25](https://github.com/sankumar76/Nutrelia-App/issues/25). Accepted; do it with the CI `vercel-build` step. |
| STD-11 | Info | `tests/config/nut-12-config.test.ts:193,197` | Coding Standards §1 | A test asserts the compose port is not `55460` "used by another project". It bakes the author's workstation into the repo. | Meaningless to other contributors and CI. | Delete the `not.toContain("55460")` assertion; keep the loopback and single-port checks. |
| STD-12 | Info | `playwright.config.ts:6`; `tests/integration/setup.ts:16` | Coding Standards §1 | The local compose URL is written twice (plus the README), kept in sync by a test (`nut-12-config.test.ts:200-205`). Below the rule-of-three for code, so acceptable. | None now. | If a third use appears, export one constant from a shared test-config module. |
| STD-13 | Info | `tests/acceptance/nut-12/ac2-drift.test.ts:132-133`, `ac5-seed.test.ts:148`, `helpers.ts:5,64` (QA, **untracked, not in PR #24**) | Coding Standards §11 (lint must pass) | 5 ESLint errors (`restrict-template-expressions` x2, `require-await`, `import/order` x2) and Prettier failures in 4 of the 5 files. | If QA commits them as they are, the CI quality job fails (would be Blocker). | QA: run `npx eslint --fix tests/acceptance/nut-12` and `npx prettier --write tests/acceptance/nut-12`, fix the two template expressions (`String(...)`) and the empty `async`, then re-run `npm run lint` before committing. |
| STD-14 | Info | commit `de83e18` | Coding Standards §9 (one logical change per commit) | One commit holds the migration, db client, seed runner, compose file, env schema split, test harness and seed scan (26 files, +1145). The later three commits are well scoped. | Harder to bisect; the squash merge (CLAUDE.md §1) removes the long-term cost. | None needed; split next time if cheap. |
| STD-15 | Info | `docker-compose.yml:14`, `ci.yml:26-31`, `README.md`, `playwright.config.ts:7` | Coding Standards §5 (no committed secrets); cross-reference reviewer-security | Dummy credentials (`nutrelia_local_only`, `nutrelia_ci_only`) are committed. Each is labelled local-only, the compose port is bound to `127.0.0.1`, CI uses a service container, and the test harness refuses any non-local host (`setup.ts:25-38`). Gitleaks is green per the Dev Record. | Acceptable as designed. | None. reviewer-security to confirm no Gitleaks allow-list was needed. |
| STD-16 | Info | `prisma.config.ts:21` (default export); `src/app/api/health/route.ts:12-15` (body shape) | Coding Standards §10 TS (named exports only; `{ error: { code, message } }` envelope) | Accepted deviations, both mandated elsewhere: Prisma reads the default export of its config; AC-6 and architecture §6 fix the health body as `{ status, db }`. | None. | No change. Recorded so later reviews do not re-raise them. |
| STD-17 | Info | whole PR | Good practice | Worth keeping: env and seed errors name variables or error classes and never values (tested with a sentinel); `spawnSync` without a shell and with a fixed argument list; lazy client creation so `next build` needs no database; named, commented constants in `db.ts`; the integration harness refuses non-local hosts and drops its own databases; Semgrep widened to `scripts prisma`; README, `.env.example` and a migration rollback note updated with the behaviour change. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current**
```ts
// route.ts
console.error("health: database check failed");
```
**Suggested**
```ts
// health.ts: never return error.message, it can carry host names
export type ProbeResult = { up: true } | { up: false; reason: string };
// reason: "timeout" | error.name | Prisma `code`, e.g. "P1001"
// route.ts
console.error(`health: database check failed (${result.reason})`);
```

### STD-03
**Current**
```ts
const script = resolve(process.cwd(), ...BIN_PATHS[step.bin]);
if (!existsSync(script)) return 1;
```
**Suggested**
```ts
const script = resolve(import.meta.dirname, "..", ...BIN_PATHS[step.bin]);
if (!existsSync(script)) {
  console.error(`vercel-build: ${step.bin} is not installed (run npm ci first).`);
  return 1;
}
```

### STD-04
```yaml
      - name: Create shadow database
        env:
          PGPASSWORD: nutrelia_ci_only
        run: psql -h localhost -U nutrelia -d nutrelia -c "CREATE DATABASE nutrelia_shadow"
```

### STD-08
Replace the count checks with a property check, for example:
```ts
const first = folders.find((name) => name.endsWith("_enable_pg_trgm"));
expect(first).toBeDefined();
```
and remove `expect(snapshot.tables).toEqual({})` and the `not.toMatch(/^\s*model\s/m)` test, or the next migration breaks them.
</details>

## Reviewer-specific notes
- **Cross-references, not duplicated:** test adequacy and the STD-08 coupling to reviewer-quality; credential handling (STD-15), `importFileExtension = "ts"` plus `allowImportingTsExtensions`, and the `Prisma.raw` identifier quoting in `tests/integration/setup.ts:64-67` to reviewer-security; pool size, probe timeout and connect timeout to reviewer-performance.
- **Architecture v1.0.3** (draft PR #16) was not applied; v1.0.2 on master governs. Nothing above depends on a v1.0.3-only rule.

## Previous Findings (re-review only)
Not applicable (round 1).
