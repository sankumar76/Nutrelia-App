# Review Report — NUT-223 (DEF-042) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...3517626` (PR #146, `fix/NUT-223-mysql2-audit-override`) |
| Commit reviewed | `3517626` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
The PR applies the architect's ruling (Jira NUT-223 comment 15620, architecture v1.0.28 §11 at `81801f4`) exactly.
It adds one scoped, exact override, `"prisma": { "mysql2": "3.27.0" }`, next to `effect`. The lockfile diff is
limited to the `node_modules/mysql2` entry and the removal of `node_modules/named-placeholders`.
GHSA-f763-mv98-7rv9 (CVE-2026-139877, CWE-89, high; affects `mysql2` <= 3.24.6, fixed in 3.25.0) is cleared, and
`npm audit` reports 0 vulnerabilities at every level. The PR adds no audit exception, waiver or lower audit level.
The new tarball comes from `registry.npmjs.org`, its integrity matches the registry, it has a verified registry
signature and SLSA v1 provenance, and it has no install scripts. Nothing that runs in the app loads `mysql2`, so
PostgreSQL runtime behaviour does not change. There are no findings to fix. Three Info notes follow.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...3517626`; `gh pr view 146 --json files` | 2 files: `package.json` (+4/-1, `overrides` only) and `package-lock.json` (+5/-19). No `src/`, config, workflow, `.npmrc` or audit-config change |
| Override form | `git diff … -- package.json` | `"overrides": { "effect": "3.22.1", "prisma": { "mysql2": "3.27.0" } }`. Scoped to the `prisma` subtree, exact version, no range, no `$` reference |
| Lockfile entries | `git diff … -- package-lock.json` | `node_modules/mysql2` 3.24.4 → 3.27.0. `resolved` = `https://registry.npmjs.org/mysql2/-/mysql2-3.27.0.tgz`, `integrity` = `sha512-KpQtTHxL…bliLw==`. Dependency ranges `lru.min ^1.1.5` and `sql-escaper ^1.10.0` are met by the existing 1.1.5 and 1.10.3 (both unchanged, both from `registry.npmjs.org`). `named-placeholders` 1.1.6 removed, and nothing else in the lockfile references it. `prisma`'s entry still lists the declared `"mysql2": "3.24.4"` (line 16400). npm records the declared spec there, and the override resolves it |
| Registry match | `npm view mysql2@3.27.0 dist.integrity dist.tarball` | Same integrity and tarball URL as the lockfile |
| Lockfile hosts | `grep '"resolved":' package-lock.json \| grep -v https://registry.npmjs.org/` | 0 of 1190 `resolved` URLs point outside `registry.npmjs.org` |
| Install scripts | `git diff … \| grep hasInstallScript`; installed `node_modules/mysql2/package.json` `scripts`; `binding.gyp` check | No `hasInstallScript` on the new entry. No `preinstall`/`install`/`postinstall`/`prepare` script. No `binding.gyp` (pure JS) |
| Provenance | `npm view mysql2@3.27.0 dist.attestations maintainers time` | SLSA v1 provenance attestation present. Single long-standing maintainer (`sidorares`). Published 2026-12-15 as the latest stable; later builds are `3.27.1-canary.*` only |
| Dependency audit | `npm audit --audit-level=high` | `found 0 vulnerabilities`, exit 0 |
| Dependency audit (all levels) | `npm audit` | `found 0 vulnerabilities` |
| Registry signatures | `npm audit signatures` | 1063 packages have verified registry signatures. 531 have verified attestations. Exit 0 |
| Tree | `npm ls mysql2 --all` | `better-auth@1.7.30 └── mysql2@3.27.0 overridden` and `prisma@7.10.1 └── mysql2@3.27.0 deduped`. A single node (`node_modules/mysql2`), the same single node as on master (lockfile line 15182) |
| Runtime reachability | `grep` of `src/`, `prisma/`; `node_modules/better-auth/dist`; `node_modules/prisma/build/cli.js` | No `mysql2` import in app code. `prisma/schema.prisma` uses `provider = "postgresql"`. `src/server/db.ts` uses `PrismaPg`. `src/server/auth/auth.ts` uses `prismaAdapter(…, { provider: "postgresql" })`. better-auth refers to `mysql2` only in `dist/test-utils/test-instance.mjs`, which the app and tests do not import. Prisma CLI loads it only through a lazy `await import("mysql2/promise")` in the Studio `mysql` executor. `prisma` is a devDependency |
| Waivers | Diff review; `.github/workflows/ci.yml:195-196` | CI still runs `npm audit --audit-level=high`. No `audit-ci`/`.nsprc`/`--omit` change, ignore list or exception added |
| CI on head | `gh pr view 146 --json statusCheckRollup` | `quality` SUCCESS, `security` SUCCESS. e2e shards were still in progress when I checked (QA and orchestrator to confirm) |
| Secret scan | gitleaks / trufflehog / semgrep are not installed. Ran `git diff … \| grep -niE "password\|secret\|token\|api[_-]?key\|BEGIN .*PRIVATE"` | No hits. The diff holds only versions, registry URLs and SRI hashes |
| Removal tracking | `gh issue view 13` | Open. A comment records the `mysql2` override removal with the `effect` one |

Per the brief, I ran no build, e2e or `npm install`. All commands ran in read-only mode against the existing
`wt-s2-fix223` install.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-I1 | Info | `package-lock.json:15182-15201` | A06 / A08, CWE-1104, CWE-494 | Supply-chain checks pass. The registry URL, the matching SRI hash, a verified signature, SLSA v1 provenance, no install scripts and pure JS together are the strongest evidence a transitive bump can have | None | None |
| SEC-I2 | Info | `package-lock.json:11086,11122` (better-auth peer); arch §11 "Trigger" and verification (2) | A04 (documentation accuracy) | `npm ls mysql2` shows two edges, not "one path only" or "only … under `prisma`" as comment 15620 and §11 say. better-auth declares `mysql2 ^3.0.0` as an **optional** peer, and the single hoisted node satisfies it. This is not new: on master the same node (3.24.4) satisfied it. better-auth loads `mysql2` only from its unused `test-utils`, and our auth uses the Prisma adapter on PostgreSQL. With `--omit=dev` the package is not installed at all (`devOptional`) | No runtime or security effect on the PostgreSQL setup | solution-architect: change the §11 wording to "one dependency path (`prisma`); better-auth's optional peer edge resolves to the same hoisted node and is never loaded" |
| SEC-I3 | Info | `package.json:88-90` | A06, CWE-1104 | The exact pin stops later `mysql2` patches from reaching the `prisma` subtree, and Dependabot will not move an overridden transitive package. Risk is low because the code path never runs, and the removal trigger is recorded in §11 and in a #13 comment | A future `mysql2` advisory needs a manual override bump | At each Prisma bump, run `npm view prisma@<v> dependencies.mysql2` as §11 says. Consider adding the `mysql2` item to #13's body checklist so it is not lost in comments |

## Issues for other roles
- **solution-architect:** SEC-I2, a wording fix in architecture §11 (no design change).
- **qa-engineer / orchestrator:** confirm that the e2e shards on `3517626` finish green before the story gate.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE — Blocker 0, Critical 0, Major 0, Minor 0, Info 3
- Artefacts written/updated: `docs/06-reviews/NUT-223/security.md`
- Recommended next agent: orchestrator — consolidate with the other three reviews and QA, then run the story gate
