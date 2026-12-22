# Review Report — NUT-223 (DEF-042) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master (4f0e9bd)...3517626` (PR #146, `fix/NUT-223-mysql2-audit-override`) |
| Commit reviewed | `3517626` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
Dependency-only change: one scoped override (`prisma > mysql2 = 3.27.0`) and a lockfile that moves one transitive
package and drops another. No source file changes, and mysql2 is in no import graph of the app, so the client
bundle, the server bundle and cold start cannot change. The first-load JS budget (204,800 B per route) and
RISK-024 (`/register` at 202,992 B, 1,808 B headroom) are untouched. Install work shrinks slightly. No findings
above Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Diff scope | `git diff 4f0e9bd..3517626 -- package.json package-lock.json` | `package.json`: `overrides` only. Lockfile: `node_modules/mysql2` 3.24.4 to 3.27.0 (deps `lru.min ^1.1.5`, `sql-escaper ^1.10.0`, `named-placeholders` dropped) and the `node_modules/named-placeholders` entry removed. Nothing else |
| Import graph | grep for `mysql2` in `*.ts, *.tsx, *.js, *.mjs, *.json` outside `node_modules` and `.next` | Matches only `package.json` and `package-lock.json`. No app, test, script or config file imports it. Agrees with quality review QLT-I2 (Prisma CLI Studio executor and better-auth `dist/test-utils` only) |
| Dependency class | lockfile entry | `"devOptional": true`. It is reached only through optional peers (`prisma`, better-auth). It is not a production dependency of the app |
| Tracing config | `next.config.ts` | `outputFileTracingIncludes` lists only the TRACED_FILES data files per route. No `serverExternalPackages` or include that names mysql2 |
| Bundle budget in CI, run 50942015051 (head `3517626`) | e2e 2/2 | `G-03 first-load JavaScript (gzip level 9, scripts of the served HTML), budget 204,800 B` for `/login`, `/register`, `/more`, `/diary/<today>`: pass. `G-05 first-load JS of the touched routes stays under 200 KB` for `/register`, `/diary/<date>`, `/`: pass. `/register` ships no NextIntlClientProvider, sidebar, tooltip or toaster code: pass |
| Build and trace in CI | `quality` job | `npm run build` compiled in 5.3 s, 9 of 9 static pages, route list unchanged (11 routes). `scripts/check-build-trace.ts`: "every traced file ships with its route". The one Turbopack warning (`src/instrumentation.ts:20`, `process.exit`) is pre-existing and unrelated |
| CI result | `gh run view 50942015051` | `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all success |
| Install in CI | `quality` job, `npm ci` | `added 1057 packages, and audited 1064 packages in 19s`, `found 0 vulnerabilities`. This includes `prisma generate` postinstall (89 ms) |
| Lockfile size | `git show <sha>:package-lock.json \| wc -c` and count of `"node_modules/` keys | 686,780 B to 686,286 B (-494 B, -0.07 %). 1,197 to 1,196 package entries (-1) |
| Not run | n/a | No local build, install or Lighthouse run (read-only brief). The exact first-load byte count of `/register` is not printed in the CI log; I rely on the budget tests passing |

## Analysis
- **Client bundle.** Browser JS is built from modules imported by `src/**`. mysql2 is a Node-only TCP/MySQL driver, not imported by any file, so it cannot enter a chunk. No new client dependency. `/register` stays at 202,992 B per RISK-024 (estimate: the figure is from the architecture register, not re-measured here). The 1,808 B headroom is neither used nor reduced.
- **Server bundle.** Same reasoning. The server build traces only imported files. `outputFileTracingIncludes` does not name mysql2. The build output and route list are identical in shape to the base. The CI trace check only proves the declared data files ship, so my "mysql2 is not traced" conclusion rests on the import graph, not on a trace listing (not available in the log).
- **Cold start.** Nothing in `src/**` loads mysql2, and the schema provider is `postgresql`. The Prisma CLI loads `mysql2/promise` only inside the Studio MySQL executor, a developer tool that is not part of the deployed function. Per-invocation module load time and function size are unchanged. Estimate: 0 ms.
- **Install and size.** mysql2 3.27.0 has one fewer dependency than 3.24.4 (`named-placeholders`, which pulled `lru.min`; `lru.min` stays because mysql2 uses it directly). Net: one fewer tarball to fetch and unpack, a 494 B smaller lockfile. mysql2 itself is about 1 MB on disk (measured, 3.24.4 in the review worktree). 3.27.0 should be of similar size (estimate, not measured). The change is within noise for the 19 s `npm ci`.
- **Runtime behaviour of the new driver.** 3.25.0 to 3.27.0 changes (bind-parameter checks, packet-size cap, pool-end and `changeUser` behaviour) matter only to code that opens a MySQL connection. None exists here (see quality review QLT-I2). No latency or throughput effect on any NFR path.
- **Database access, I/O, memory, caching, concurrency, observability:** no code changed, so nothing to assess.

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| First-load JS 204,800 B per route (Architecture §7); RISK-024 `/register` at 202,992 B | None. No client dependency or source change. Budget tests pass in CI | none |
| API and page latency, cold start (Architecture §7) | None. mysql2 is not loaded at runtime | PRF-I1 |
| Build and CI time | Negligible, equal or slightly lower (one fewer package) | PRF-I2 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-I1 | Info | `package.json:86-88` | Cold start, bundle budget | The "mysql2 is not in any import graph" conclusion depends on nobody importing it later. A future `import "mysql2"` in `src/**` (for example a MySQL adapter) would put a driver of about 1 MB into the server trace and function size | None today | None. If a MySQL path is ever added, re-run the budget and trace checks. The Info in quality QLT-02 (config test for the removal trigger) is the right place to also remember this |
| PRF-I2 | Info | `package-lock.json:16400` | Install | The `prisma` entry still declares `mysql2 3.24.4`; npm resolves the override at install. A local `node_modules` from before the change keeps 3.24.4 until `npm ci` is run. This has no performance effect (the package is unused) | None | None |

## Reviewer-specific tables
Not applicable beyond the NFR impact table above.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE. Blocker 0, Critical 0, Major 0, Minor 0, Info 2
- Artefacts written: `docs/06-reviews/NUT-223/performance.md`
- Risks raised: none
- Tooling gaps: no Vercel `.nft` trace or exact `/register` byte count available without a build (read-only brief)
- Recommended next agent: orchestrator, for the story gate with the standards, quality and security reports
