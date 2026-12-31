# Review Report — NUT-262 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master` (`c0fabac`)…`fix/NUT-262-js-yaml-audit` (PR #181) |
| Commit reviewed | `3bd84ebe989e1085d1c52028805026d698ef6e7a` |
| Date | 2026-12-31 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary

The diff is one `package-lock.json` entry (`node_modules/js-yaml`, 4.3.2 to 4.3.3; 3 insertions, 3 deletions) and
meets the scope of D-089 ruling 2: no `package.json` change, no `overrides` entry, no other package moved. Branch name,
commit subject, PR title and Dev Record conform. The two Info notes concern merge-time and PR-description
housekeeping; neither needs a new commit.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run

| Check | Command | Result |
|-------|---------|--------|
| Scope | `git diff --stat c0fabac 3bd84eb` | 1 file, 3+ / 3-, all in `node_modules/js-yaml` |
| Commits | `git log c0fabac..3bd84eb` | 1 commit, `fix(deps): … [NUT-262]` |
| Integrity and licence | `npm view js-yaml@4.3.3 dist.integrity dist.tarball license dependencies` | Integrity and tarball URL match the lockfile; MIT; only `argparse ^2.0.1` |
| Dependency tree | `npm ls js-yaml --package-lock-only` | `eslint@9.39.5` > `@eslint/eslintrc@3.3.7` > `js-yaml@4.3.3` only |
| Audit | `npm audit --audit-level=high --package-lock-only` | exit 0; 7 moderate, 0 high, 0 critical |
| Lint, format-check | CI run 53039101847, `quality`, `npm run lint` (head `3bd84eb`) | success (not re-run locally) |
| Type-check | CI run 53039101847, `quality`, `npx tsc --noEmit` | success (not re-run locally) |
| Build | CI run 53039101847, `quality`, `npm run build` | success |
| Secrets, SAST, audit | CI run 53039101847, `security`: Gitleaks, `npm audit`, Semgrep | all success |

## Conventions

| Item | Rule | Result |
|------|------|--------|
| Branch `fix/NUT-262-js-yaml-audit` | Coding Standards §9; `CLAUDE.md` §7.3; D-089 (2) | Pass |
| Commit `fix(deps): bump js-yaml to >=4.3.3 for GHSA-2xrw-5p2q-h55j [NUT-262]` | Coding Standards §9 | Pass |
| PR title `NUT-262: Fix js-yaml audit high (DEF-048)` | `CLAUDE.md` §7.3 | Pass (squash title: STD-01) |
| Lockfile only, inside the existing `^4.3.2` range, `lockfileVersion` 3 kept, public registry | D-089 (2); `CLAUDE.md` global §7 | Pass |
| No new library; no override to add to #13 | Coding Standards §5; D-063 (3) | Pass |
| One logical change, no unrelated or generated files, no secrets | Coding Standards §9 | Pass |
| Dev Record: baseline, files, decisions, quality evidence, defect table, follow-ups, checklist | PR template | Pass (STD-02) |

## Findings

| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Info | PR #181 merge metadata (change at `package-lock.json:15568`) | D-089 (2); Coding Standards §9 | The PR title is not a Conventional Commit (correct for a PR title), so the squash subject must be set by hand at merge. The Dev Record proposes `… js-yaml to >=4.3.3 …`, while D-089 words it as `…js-yaml 4.3.3…`. | A default squash subject could put a non-conforming subject on `master`. | At merge use `fix(deps): bump js-yaml to 4.3.3 for GHSA-2xrw-5p2q-h55j [NUT-262] (#181)`. The proposed `>=4.3.3` wording also meets the intent. |
| STD-02 | Info | PR #181 body, "Quality loop evidence" | PR template, Dev Record | The "Build, tests" row says "CI: see the PR checks" without the run ID or result. | The record is less self-contained once checks are re-run or expire. It is recorded in Jira comments 16134 and 16135. | Optionally add "CI run 53039101847, 4/4 green" to the row before merge (a description edit, no commit). |
