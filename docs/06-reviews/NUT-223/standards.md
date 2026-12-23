# Review Report — NUT-223 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...fix/NUT-223-mysql2-audit-override` (PR #146, one commit) |
| Commit reviewed | 3517626b3b1dbadbfb1324c343175085881f8057 |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change is the architect's scoped override `"prisma": { "mysql2": "3.27.0" }` in `package.json` (`:87-89`) plus a minimal lockfile edit (`node_modules/mysql2` 3.24.4 to 3.27.0, `named-placeholders` removed). It matches the ruling in Jira 15620 and architecture v1.0.28 §11 line for line. The pin is exact, the scope is narrow, and the `effect` override is the precedent for both the shape and the documentation route. Branch, commit and PR conventions are all met. The one Minor finding is a documentation ordering point: the §11 text that explains the override is not on `master` yet.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
Read-only review. No builds or installs, as instructed.

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff scope | `git show 3517626 --stat`: `package.json` (+4/-1) and `package-lock.json` (+5/-19) | Only the two expected files |
| Lockfile content | `git show 3517626 -- package-lock.json` | Only the `node_modules/mysql2` entry changes (version, `resolved`, `integrity`, dependency ranges). `node_modules/named-placeholders` is removed. `resolved` stays on registry.npmjs.org |
| Dependency ranges satisfied | `grep` of the lockfile: `lru.min` 1.1.5 (needs `^1.1.5`), `sql-escaper` 1.10.3 (needs `^1.10.0`) | Both already installed, so no other entry needs to move |
| Format, lint, type-check, tests, build (gates) | CI run 50942015051 on head 3517626 (`gh run view`) | `quality`, `security`, `e2e (chromium 1/2)` and `e2e (chromium 2/2)` all `success`. `quality` runs `npm run lint` and `prettier --check .`. Not re-run locally |
| Audit | CI `security` job (`npm audit --audit-level=high`, Gitleaks, Semgrep) | Pass. Security review reports 0 vulnerabilities |
| Secrets | Diff read | None. Lockfile hashes and public registry URLs only |
| Branch / commit / PR | `git branch --show-current`, `git show`, PR #146 | See "Conventions checked" |

### Conventions checked
| Rule | Evidence | Result |
|------|----------|--------|
| Branch name (§9, `CLAUDE.md` §7.3) | `fix/NUT-223-mysql2-audit-override` (`fix/<defect-key>-<slug>`) | Pass |
| Conventional Commit with key (§9) | `fix(deps): pin mysql2 3.27.0 under prisma for GHSA-f763-mv98-7rv9 [NUT-223]` | Pass |
| One logical change per commit (§9) | One commit, one concern | Pass |
| No generated or secret files (§9) | The lockfile is a tracked source-of-truth file, not generated output | Pass |
| Commit body states why | Names the pinned `prisma` dependency, the advisory range and the lockfile effect | Pass |
| PR title (`CLAUDE.md` §7.3) | `NUT-223: pin mysql2 under prisma (GHSA-f763-mv98-7rv9)` | Pass |
| PR template | Jira link, branch, What and why, AC coverage, Dev Record (files, decisions, quality loop evidence with CI results, findings table, follow-ups), DoD checklist and Gates all present. The quality-loop rows are filled with CI evidence | Pass |
| PR labels | `bug`, `ai-delivery` | Pass |
| Dev Record is honest about gaps | States that locked local lint, tsc, unit and build runs were skipped because the build lock was held, and points to CI | Pass |
| Dependency approval (§5) | Not a new library. The version moves under an existing dependency, with architect approval (Jira 15620, §11). `named-placeholders` is dropped, so the tree shrinks | Pass |
| Exact pins (architecture §11 table, "exact-pinned") | `"3.27.0"`, no `^` or `~` | Pass |
| Vulnerability check (§5, §11) | No audit waiver and the audit level is unchanged | Pass |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `package.json:87-89` (and commit 3517626 body) | Coding Standards §8 (document the *why* of hard-to-reverse decisions); architecture §11 "Approved temporary exception" policy | The override cites architecture v1.0.28 §11, but that text exists only on `docs/NUT-1-status-sprint-02` (commit 81801f4, PR #94). It is not on `master`. Merging #146 first leaves `master` with an override whose only in-repo explanation is the older §11 paragraph, which covers `effect` alone | `package.json` cannot hold comments, so the architecture text is the only record of why `mysql2` is pinned and when to remove it. For a while `master` would carry a pin that its own docs do not explain | Merge PR #94 (or at least the architecture v1.0.28 sync) before or together with #146, or add one line to the #146 PR body saying the §11 text lands with #94. No code change is needed |
| STD-02 | Info | GitHub issue #13 (title and body) | Coding Standards §8; architecture §11 removal trigger | The removal tracker is #13. The architect added the `mysql2` override as a comment (2026-12-21), which is enough to find it. The issue title ("remove the effect override") and the numbered body still list only `effect`, so someone working from the body checklist would miss the second override | The `prisma` key could stay in `package.json` past the Prisma bump that makes it unnecessary. By then it could also silently hold `mysql2` below the version Prisma wants | Cheap fix, owned by the architect or developer: add a numbered item to the #13 body: "Remove `overrides.prisma.mysql2` when the `prisma` in use declares `mysql2` >= 3.25.0 (`npm view prisma@<v> dependencies.mysql2`)" |
| STD-03 | Info | `package.json:85-90`; `README.md`; no `CONTRIBUTING.md` | Coding Standards §8; `CLAUDE.md` §3 | Open question from the brief: is a comment or other documentation needed beyond architecture §11 and #13? Answer: no. `package.json` is strict JSON, and a `"//"` key would be a new convention that the `effect` override does not use. `README.md` has no dependency-policy or overrides section (and does not mention `effect`), and the repo has no `CONTRIBUTING.md`. `npm ci` is already described there as installing the exact locked versions | None | Do not add a README or CONTRIBUTING entry for this change. The documentation set is the same as for `effect`: architecture §11 plus #13 (see STD-01 and STD-02 for the two gaps) |
| STD-04 | Info | `package.json:85-90`, `package-lock.json` | Coding Standards §5, §9 | Good practice: the override is the scoped object form, so it changes `mysql2` only below `prisma`. The pin is exact, the lockfile diff is limited to what the architect predicted, no audit exception was added, and the Dev Record lists the verification steps | None | None. Keep this shape for future transitive fixes |

Cross-references (not duplicated here): the removal trigger is not enforced by a test (quality QLT-02, in `docs/06-reviews/NUT-223/quality.md`). The supply-chain checks on `mysql2` 3.27.0 are in `docs/06-reviews/NUT-223/security.md`.

## Previous Findings (re-review only)
Not applicable. This is round 1.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (Blocker 0, Critical 0, Major 0, Minor 1, Info 3)
- Artefacts written: `docs/06-reviews/NUT-223/standards.md`
