# Test Report: NUT-223 (DEF-042) Pin mysql2 under prisma, GHSA-f763-mv98-7rv9

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #146, head `3517626` on `fix/NUT-223-mysql2-audit-override` (one commit, two files) |
| Environment | Windows 11, Node 24.19.0, npm 11.17.0, worktree `wt-s2-fix223` with the existing `node_modules` (no install, no build, no e2e run). CI run 50942015051: Linux runner, PostgreSQL 17.12 service container (`postgres:17@sha256:97fb5337...`) |
| Date | 2026-12-21 |
| Test design | None written: a dependency-only bug with no new code. The checks are the Jira "Expected fix" list and the architect's 8-point list (Jira comment 15620) |
| **Recommendation** | **ACCEPT** (all expected-fix items verified, 0 defects). Engine evidence: recommend master **waive** the local Firefox and WebKit runs (section 5) |

## 1. Summary
The change adds one scoped, exact override, `"prisma": { "mysql2": "3.27.0" }`, beside `effect`. The audit that failed on master's lockfile now reports 0 vulnerabilities, locally and in CI. The lockfile changes only the `mysql2` entry and drops `named-placeholders`. Prisma validates, and CI's PostgreSQL 17 integration tests, drift check and Chromium e2e pass. No audit waiver was added. QA added no automated tests: the change has no runtime code to test and a config assertion was already put to the orchestrator as QLT-02 (deferred to GitHub #13).

## 2. Expected-fix verification (Jira NUT-223)
| # | Expected fix | Result | Evidence |
|---|--------------|--------|----------|
| EF-1 | Pin mysql2 to a patched version with an npm `overrides` entry | Pass | `git diff origin/master...HEAD -- package.json`: `overrides` becomes `{ "effect": "3.22.1", "prisma": { "mysql2": "3.27.0" } }`. Exact version, scoped to `prisma`. 3.27.0 is above the advisory range (<= 3.24.6). Installed `node_modules/mysql2/package.json` reports 3.27.0 |
| EF-2 | `npm audit --audit-level=high` clean, locally | Pass | Local on `3517626`: `found 0 vulnerabilities`, exit 0. Full `npm audit` (all levels): `found 0 vulnerabilities`, exit 0 |
| EF-2c | Control: the same audit really fails without the fix | Pass | Audit of `origin/master`'s `package.json` + lockfile (scratch copy, `npm audit --package-lock-only --audit-level=high`): `mysql2 <=3.24.6 ... GHSA-f763-mv98-7rv9`, `2 high severity vulnerabilities`, exit 1. So the clean result comes from the change, not from a changed audit |
| EF-2d | `npm audit --audit-level=high` clean, in CI | Pass | Run 50942015051, `security` job, step "npm audit" (`ci.yml:195-196`, `npm audit --audit-level=high`): `found 0 vulnerabilities`. The `quality` job's `npm ci` also prints `found 0 vulnerabilities`. All 4 jobs success |
| EF-3 | Lockfile change minimal | Pass | `git diff origin/master...HEAD --numstat`: `package.json` 4/1, `package-lock.json` 5/19. Lockfile node keys touched: `node_modules/mysql2` (3.24.4 to 3.27.0, `resolved` and `integrity` for the registry tarball, deps `lru.min ^1.1.5` and `sql-escaper ^1.10.0`, `named-placeholders` dependency dropped) and removal of `node_modules/named-placeholders`. No other package added, removed or moved. Matches architect point 4 exactly. Security review confirmed the integrity matches the registry |
| EF-4 | Prisma still works with PostgreSQL: local | Pass | `npx prisma validate`: "The schema at prisma\schema.prisma is valid", exit 0. Schema provider is `postgresql` (`prisma/schema.prisma:14`). No `.env.local` exists in the worktree, so `prisma.config.ts` loaded no secrets (checked by file name only) |
| EF-4b | Prisma still works with PostgreSQL: CI integration | Pass | Run 50942015051, `quality` job with a `postgres:17` service container (PostgreSQL 17.12): `npm run db:drift` "No difference detected."; `npm test` Test Files 192 passed (192), Tests 5378 passed, 1 skipped, 1 todo (5380). This includes the migration, timezone and outbox suites that run against the database |
| EF-4c | Prisma still works with PostgreSQL: e2e | Pass | CI e2e (chromium 1/2) and (chromium 2/2): 710 passed each (4.0 min), against the PostgreSQL service |
| EF-5 | No audit waiver | Pass | The diff touches only the two package files. No `.npmrc`, audit-ci or allowlist file exists in the repo, and `ci.yml:196` is still `npm audit --audit-level=high` (not lowered, no `--omit`, no `continue-on-error`). The PR adds no override outside `prisma` and no `audit` setting |
| EF-6 | The usual 4 reviews | Pass | Security APPROVE, quality APPROVE WITH COMMENTS (2 Minor), standards APPROVE WITH COMMENTS (1 Minor), performance APPROVE (0 findings above Info). No Blocker, Critical or Major |

## 3. Tree and runtime-reach checks
| Check | Command | Result |
|-------|---------|--------|
| Resolved tree | `npm ls mysql2` | exit 0. One node: `better-auth@1.7.30 -> mysql2@3.27.0 overridden`, `prisma@7.10.1 -> mysql2@3.27.0 deduped` |
| Production tree | `npm ls --omit=dev mysql2` | exit 0. Reached through `@prisma/client -> prisma` and `better-auth`, both as optional peers; one hoisted 3.27.0. Lockfile marks the entry `devOptional` |
| App imports | `git grep -n -i mysql2 -- . ':!package-lock.json' ':!docs'` | Only `package.json:88`. No `src`, `tests`, `scripts`, `prisma` or config file imports it |
| Version consistent with the ruling | Jira comment 15620, architecture v1.0.28 §11 | Same override text, same lockfile prediction. The one wording point (the ruling says "one path only"; `npm ls` also shows better-auth's optional peer, same hoisted node) is security SEC-I2, an Info note for the architect, not a defect |

## 4. Regression and quality checks
| Suite | Command | Total | Passed | Failed | Notes |
|-------|---------|-------|--------|--------|-------|
| Full regression (CI, head `3517626`) | `npm test` in `quality` job | 5380 tests, 192 files | 5378 | 0 | 1 skipped and 1 todo, both pre-existing |
| Lint, format, type-check, build, trace (CI) | `quality` job | n/a | pass | 0 | Per standards and performance reviews of the same run: prettier, lint, `tsc`, `db:drift`, `npm run build` (11 routes), `check-build-trace` |
| Secrets and SAST (CI) | `security` job | n/a | pass | 0 | Gitleaks, npm audit, Semgrep |
| e2e Chromium (CI) | 2 shards | 1420 | 1420 | 0 | 710 per shard. First-load JS budget tests (G-03, G-05) pass |
| Local lint, type-check, unit, build, e2e | not run | | | | Brief: no builds, installs or e2e now (shared build lock held, memory WARN). Source is unchanged (`git diff --stat` shows no `src/`), so the CI run on the same head is the evidence |
| Local `prisma generate` | not run | | | | It writes into `node_modules`. CI ran it (`npm ci` postinstall) and the build job passed |

## 5. Engine evidence: D-022 (1) Firefox and WebKit
**Recommendation: master should waive the local locked full Firefox and WebKit runs for NUT-223.** Reasoning:
1. **Rule scope.** D-022 (1) requires the local all-browser run "on any story that changes UI or e2e specs". This diff changes neither: no `src/`, no `e2e/`, no `tests/`, no workflow file.
2. **No path from the change to a browser.** mysql2 is a Node TCP client with no import in the app, client or server (section 3; quality QLT-I2 and performance confirm the same grep). The browser bundle, the server bundle, route output and traced files cannot change. CI's build-trace and the first-load JS budget tests pass on the new head, which is direct evidence the shipped output is unchanged.
3. **The "no known-red merge" purpose is met.** The rule exists so a known failure in the master push matrix is not merged over. The latest master push run (50839382749, `4f0e9bd`) is green in all 11 jobs, including `e2e (firefox 1-4/4)` and `e2e (webkit 1-3/3)`. No known red exists to merge over. The change cannot add a browser failure.
4. **Backstop.** Master's push CI runs `E2E_ALL_BROWSERS=true` (`ci.yml:119`), so Firefox and WebKit run on the merge commit itself. If the merge somehow turned them red, that is visible at once and a revert of a two-file lockfile change is trivial.
5. **Cost.** The runs would need the build lock for about an hour or more and add memory pressure, to test code that did not change.

Condition worth recording with the waiver: the waiver covers this dependency-only change. It is not a precedent for dependency changes that touch a package with a runtime import (for example `next`, `react`, `better-auth`, `@prisma/client`, `pg`), where D-022 (1) should be read as applying.
If master does not waive, QA will queue Firefox and WebKit as one waiter on instruction.

## 6. Non-functional checks
| Check | Method | Result |
|-------|--------|--------|
| Security smoke | Advisory cleared (control audit fails on master, passes on head). Registry integrity, provenance and signatures per the security review (SLSA v1, 1063 packages signed, no install scripts). No secret in the diff | Pass |
| Performance | Performance review: bundle, cold start and first-load budget unchanged; lockfile -494 B. CI budget tests pass | Pass (by review and CI) |
| Accessibility | Not applicable, no UI change | n/a |

## 7. Exploratory notes (15 min, read-only)
Charter: look for any way the override is bypassed, silently dropped or widened.
- The override is scoped under `prisma`. better-auth's optional peer (`^3.0.0`) resolves to the same hoisted 3.27.0 (`overridden`), so there is one copy and no second vulnerable version in the tree.
- Prisma's own `package.json` entry still declares `mysql2 3.24.4`. npm records the declared spec and the override resolves it. This is expected, and it means removal of the override must be checked at each Prisma bump (`npm view prisma@<v> dependencies.mysql2`). It is tracked in GitHub #13.
- Failure mode to watch: a later `npm install` run with a different npm major could rewrite the lock differently. Today's `npm ci` on npm 11 (CI) and locally is clean, so the lock is stable.
- Reviewer minors, none blocking and none a defect against an AC: QLT-01 (record CI results in the Dev Record), QLT-02 (no automated check of the removal trigger, deferred to #13), STD-01 (architecture v1.0.28 §11 is on docs PR #94, not yet on master: merge #94 before or with #146).

## 8. Defects
None raised. No Jira Bug and no GitHub issue created.

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| none | | | | |

## 9. Residual risks / notes
- Local lint, `tsc`, unit and e2e were not re-run by QA (instructions and shared lock). CI on the same head covers them. Risk: low, as there is no source change.
- Firefox and WebKit not run locally, pending master's ruling (section 5).
- The pin freezes mysql2 under prisma at 3.27.0 until the removal trigger fires. Owner: GitHub #13.
- Jira status left at *In Review*. QA does not move it to Done until master's G7 decision.
