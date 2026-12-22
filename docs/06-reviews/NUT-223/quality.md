# Review Report — NUT-223 (DEF-042) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master (4f0e9bd)...3517626` (PR #146, `fix/NUT-223-mysql2-audit-override`) |
| Commit reviewed | `3517626` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The PR does exactly what the architect ruled (Jira NUT-223 comment 15620, architecture v1.0.28 §11 at `81801f4`).
It adds one scoped, exact override, `"prisma": { "mysql2": "3.27.0" }`, next to `effect`. The lockfile diff is
the one §11 predicts. The defect's expected fix is met: an npm override, no audit exception, a minimal lockfile,
a clean audit, and Prisma still works with PostgreSQL. mysql2 3.25.0 to 3.27.0 has real behaviour changes, but no
code path here reaches any of them. Two Minor findings: the Dev Record does not record the CI results it points to,
and nothing automated enforces the removal trigger. Neither blocks the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git show --stat 3517626` | 2 files: `package.json` (+4/-1, `overrides` only), `package-lock.json` (+5/-19) |
| Lockfile content | `git show 3517626 -- package-lock.json` | Only `node_modules/mysql2` changes (version, resolved, integrity, deps `lru.min ^1.1.5`, `sql-escaper ^1.10.0`, `named-placeholders` dropped), and `node_modules/named-placeholders` is removed. The installed `lru.min` 1.1.5 (line 15019) and `sql-escaper` 1.10.3 (line 17705) satisfy the new ranges. Nothing else references `named-placeholders` |
| Resolved tree | `npm ls mysql2` | exit 0. One node, `mysql2@3.27.0`: `better-auth@1.7.30 → overridden`, `prisma@7.10.1 → deduped` |
| Prod tree | `npm ls --omit=dev mysql2` | exit 0. Reached only via `@prisma/client`'s optional peer `prisma` and better-auth's optional peer. No runtime import (see QLT-I2) |
| Audit | `npm audit --audit-level=high` | `found 0 vulnerabilities`, exit 0 |
| Upstream state | `npm view prisma dist-tags.latest`; `npm view prisma@8.0.0-rc.45 dependencies.mysql2` | `8.0.0-rc.45`; declares `mysql2` `3.26.1` |
| mysql2 changes 3.24.5 to 3.27.0 | upstream `Changelog.md` (sidorares/node-mysql2) | Reviewed; see QLT-I2 |
| Consumers | Grep `src`, `tests`, `scripts`, `prisma`; `node_modules/prisma/build/cli.js`; `node_modules/better-auth/dist` | No app import of `mysql2`. Prisma CLI: `await import("mysql2/promise")` → `createPool` in the Studio `mysql` executor only. better-auth: `dist/test-utils/test-instance.mjs` only; app uses `prismaAdapter` (`src/server/auth/auth.ts:47`). Schema provider is `postgresql` (`prisma/schema.prisma:14`) |
| CI on head `3517626` | PR #146 check runs (run 50942015051) | `quality` success (npm ci with postinstall `prisma generate`, prettier, lint, tsc, `db:drift`, `npm test`, build, build trace); `security` success (gitleaks, npm audit, semgrep); `e2e` 1/2 and 2/2 were in progress at review time and finished **success** at 01:20Z (re-checked before publishing) |
| Unit/integration tests | `npm test` | **Not run locally.** The brief forbids builds and installs, the shared build lock is held, and no source changed. Evidence: CI `quality` job on the same head ran `npm test` green |

## AC Conformance (bug expected fix + architect's 8-point list)
| AC | Implemented in | Tested / evidenced by | Result |
|----|----------------|-----------------------|--------|
| Fix: npm `overrides` pin to a patched mysql2, after architect ruling | `package.json:85-89` | Diff matches §11 entry verbatim | PASS |
| Fix: no audit exception | n/a | CI `security` step unchanged (`ci.yml:195-196`); no `.npmrc`/audit config in diff | PASS |
| Fix: minimal lockfile change | `package-lock.json` | Diff reviewed (Checks Run) | PASS |
| Fix: Prisma still works with PostgreSQL | n/a | Dev Record `prisma validate`/`generate`/`db:drift`; CI `quality` (postinstall generate, `db:drift`, PostgreSQL integration tests) | PASS |
| V1 `npm install`, then clean `npm ci` | lockfile | Dev Record: fresh-worktree `npm ci` exit 0; CI `quality` `npm ci` success | PASS |
| V2 `npm ls mysql2` shows only `3.27.0 overridden` under prisma | `package.json` | Dev Record + my run: single node 3.27.0; label `overridden` prints on the better-auth edge, `deduped` on prisma | PASS (wording, QLT-I1) |
| V3 `npm audit --audit-level=high` exits 0 | lockfile | Dev Record, security review, CI `security`, my run | PASS |
| V4 lockfile diff limited to mysql2 + `named-placeholders` removal | lockfile | Diff reviewed | PASS |
| V5 `prisma validate`, `prisma generate`, `db:drift` | n/a | Dev Record (all three); CI `quality` (generate via postinstall, `db:drift`) | PASS |
| V6 build, lint, tsc | n/a | Not run locally (lock held, recorded as such); CI `quality` success | PASS (via CI; QLT-01) |
| V7 `npm test` incl. PostgreSQL integration | n/a | CI `quality` success | PASS (via CI; QLT-01) |
| V8 CI green incl. audit | n/a | All 4 checks success on `3517626`: `quality`, `security`, `e2e 1/2`, `e2e 2/2` | PASS |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | PR #146 body, Dev Record "Quality loop evidence" (Lint, Type-check, Build, Tests rows) | V6-V8, DoD evidence | The rows say "see CI result below", but the Dev Record has no CI result section. Points 6-8 are evidenced only by the live check runs, not by the record | The record is the system of record for G5 (§7.1). A reader of the PR body cannot see that lint, tsc, tests and build passed. If CI is re-run or the logs expire, the evidence is gone | Add a "CI result" block: run 50942015051, job results for `quality`, `security`, `e2e 1/2`, `e2e 2/2` at `3517626`, with links. Do it once the e2e shards finish |
| QLT-02 | Minor | `package.json:87-89` | Arch §11 removal trigger; test adequacy | Nothing automated enforces the removal trigger. It relies on someone reading #13 at the next Prisma bump. Dependabot will propose `prisma` bumps (`dependabot.yml`, weekly) and the override will stay | Prisma 8 declares `mysql2` 3.26.1 exactly, so the override forces 3.27.0 there (harmless, but no longer needed). A later Prisma that declares mysql2 above 3.27.0 would be **silently downgraded** to 3.27.0. Studio's MySQL executor would then run on an older driver than Prisma tested. `npm audit` does not catch a downgrade that has no advisory. The same gap exists today for `overrides.effect` | Add a config test that fails once the trigger fires (snippet below). Deferring it to #13 is acceptable; it can cover both overrides. Test that catches it: `tests/config/dependency-overrides.test.ts` |
| QLT-I1 | Info | Arch §11 verification (2) | V2 | §11 says `npm ls` shows "one path only" and "`overridden` under `prisma`". In fact `npm ls` also lists better-auth's optional-peer edge to the same hoisted node, and prints `overridden` there and `deduped` under prisma. The tree is correct. This is only display order | None. Same as SEC-I2 | Architect: reword §11 (2) to "a single `mysql2@3.27.0` node, marked overridden" |
| QLT-I2 | Info | n/a | Compatibility | mysql2 3.25.0 to 3.27.0 changes behaviour. 3.25.0 rejects excess prepared-statement bind parameters, reads named placeholders through sql-escaper, and changes BIGINT, typeCast and escaping for `NO_BACKSLASH_ESCAPES`. 3.26.0 needs an opt-in to fetch the RSA key without TLS. 3.26.1 removes PoolCluster `query()`/`execute()`. 3.26.5 caps packet size. 3.27.0 changes `changeUser` and pool-end behaviour | None reachable here. The schema is `postgresql`, so Studio uses the `postgres` executor. The Studio MySQL executor uses `createPool`, not PoolCluster. better-auth uses `prismaAdapter` and loads mysql2 only in `dist/test-utils`. The app has no mysql2 import. Upstream Prisma 8.0.0-rc.45 already ships against 3.26.1, which includes the 3.25 and 3.26 changes | None |
| QLT-I3 | Info | PR #146 checks | V8 | `e2e (chromium 1/2)` and `2/2` were still running when the review started. Both finished green at 01:20Z. The e2e job also runs `npm ci` and the `vercel-build` chain on the new lockfile, so these also count as tooling evidence | Closed: V8 met | None |
| QLT-I4 | Info | `package-lock.json:16400` | Tooling | The `prisma` entry still lists `"mysql2": "3.24.4"`. This is expected: npm records the declared spec and resolves the override at install time. `npm ci` accepts it (fresh worktree and CI both pass). `prisma generate` (postinstall, build) never loads mysql2, so the generated client is unchanged (7.10.1). Developers with an existing `node_modules` need `npm ci` after pulling to get 3.27.0 locally | None. Good, minimal lockfile change | None |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-02
**Suggested** (`tests/config/dependency-overrides.test.ts`; no new dependency):
```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8")) as Record<string, any>;
const parts = (v: string) => v.replace(/^[^\d]*/, "").split(".").map(Number);
const atLeast = (v: string, min: string) => {
  const [a, b] = [parts(v), parts(min)];
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return true;
};

describe("temporary dependency overrides (architecture §11, #13)", () => {
  it("drops overrides.prisma.mysql2 once prisma itself declares a patched mysql2", () => {
    const pinned = readJson("package.json").overrides?.prisma?.mysql2 as string | undefined;
    const declared = readJson("node_modules/prisma/package.json").dependencies.mysql2 as string;
    expect(pinned === undefined || !atLeast(declared, "3.25.0"),
      `prisma declares mysql2 ${declared}: remove overrides.prisma (architecture §11)`).toBe(true);
  });
});
```
The same pattern covers `overrides.effect` against `node_modules/@prisma/config/package.json` (trigger: `effect` 3.22.1 or later).
</details>

## Issues for other roles
- solution-architect: reword §11 verification (2), as in QLT-I1 and SEC-I2.
- orchestrator: ask the developer to add the CI result block (QLT-01). Record QLT-02 as fix-now or a #13 follow-up.
