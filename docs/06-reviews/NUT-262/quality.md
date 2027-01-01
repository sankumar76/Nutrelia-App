# Review Report — NUT-262 (DEF-048) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master (c0fabac)...fix/NUT-262-js-yaml-audit` (PR #181) |
| Commit reviewed | `3bd84ebe989e1085d1c52028805026d698ef6e7a` |
| Date | 2026-12-31 |
| **Verdict** | APPROVE |

## Summary
The change is correct and complete for DEF-048. The only `js-yaml` entry in the lockfile moves from
4.3.2 to 4.3.3, which is the first patched 4.x release of GHSA-2xrw-5p2q-h55j, and it stays inside the
`^4.3.2` range of its only dependent, `@eslint/eslintrc@3.3.7`. Upstream, 4.3.2 to 4.3.3 changes only
the mapping-key handling in `lib/loader.js`, with no change to the exported API. The lockfile is
consistent: `npm ci` passed in three CI jobs, and `npm ls --package-lock-only` resolves one copy. The CI
audit step is a working regression guard: it fails on the base lockfile and passes on the head. No new
test is needed for a lockfile-only change. The four Info findings are one evidence correction for QA and
the gate record, one positive, and two notes on gaps that existed before this PR.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat c0fabac 3bd84eb`; `gh pr view 181 --json files,headRefOid` | 1 file, `package-lock.json` +3 -3 (`version`, `resolved`, `integrity` of `node_modules/js-yaml`). `package.json` is unchanged, with no `overrides` entry. The PR head is `3bd84eb`. |
| Single copy and dependent range | `grep -n js-yaml package-lock.json` | One package entry (line 15567) and one dependent: `@eslint/eslintrc` `"js-yaml": "^4.3.2"` (line 1144). 4.3.3 satisfies the range. |
| Lockfile tree | `npm ls --package-lock-only js-yaml --all` at the head | exit 0: `eslint@9.39.5` > `@eslint/eslintrc@3.3.7` > `js-yaml@4.3.3`, the only copy. |
| Lockfile and manifest in sync | CI run 53039101847, step `npm ci` | success in `quality`, `e2e (chromium 1/2)` and `e2e (chromium 2/2)`. `npm ci` fails when `package.json` and the lockfile disagree. |
| Advisory range | `gh api graphql` securityAdvisory `GHSA-2xrw-5p2q-h55j` | HIGH. Vulnerable `>=4.0.0 <4.3.3`, first patched `4.3.3` (3.x line: `<3.15.3`, not present here). |
| Regression guard discriminates, control | `npm audit --package-lock-only --audit-level=high` on a scratch copy of the `c0fabac` package files | exit 1: 1 high (`js-yaml`, GHSA-2xrw-5p2q-h55j, CVSS 7.5), 7 moderate. |
| Regression guard discriminates, head | `npm audit --package-lock-only --audit-level=high` at the head | exit 0: 0 high, 0 critical, 7 moderate (the same 7 as the base, out of scope under D-089 (2)). |
| Upstream change 4.3.2 to 4.3.3 | `gh api repos/nodeca/js-yaml/compare/4.3.2...4.3.3` | 2 commits. Code: `lib/loader.js` +49 -20 only (new `normalizeKey` used by `storeMappingPair`), plus a pathological-input test and the version bump. No exported function added, removed or changed in signature. |
| Registry integrity | `npm view js-yaml@4.3.3 dist.integrity dependencies` | Integrity equals the lockfile value. Dependencies `argparse ^2.0.1`, as in 4.3.2. |
| How the project reaches `js-yaml` | `eslint.config.mjs`; `git ls-files` for `.eslintrc*`; `node_modules/@eslint/eslintrc/dist/eslintrc.cjs:2611-2666` | The project uses flat config and has no `.eslintrc*` file. `@eslint/eslintrc` requires `js-yaml` lazily, only inside `loadYAMLConfigFile` and `loadLegacyConfigFile`. No app, test, e2e or script file imports `js-yaml`. |
| CI on the exact head | `gh run view 53039101847 --json headSha,jobs` | headSha `3bd84eb`, success. `quality`: prettier, `npm run lint`, `tsc --noEmit`, migration drift, `npm test`, `npm run build` all success. `security`: Gitleaks, `npm audit`, Semgrep all success (Semgrep ran, not skipped). Both e2e shards success. |
| Unit tests locally | not run | The worktree has no `node_modules`, and this role does not install packages. D-063 (2) lets G5 rest on CI for a dependency-only change, and `npm test` passed in CI run 53039101847. |
| Coverage of changed code | n/a | No source file changed. |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Info | `eslint.config.mjs:1`; `node_modules/@eslint/eslintrc/dist/eslintrc.cjs:2611-2620, 2659-2666` | D-089 (2), QA evidence list | D-089 (2) lists "CI lint is green (ESLint loads `js-yaml` through `@eslint/eslintrc`)" as evidence. This is not accurate for this project. ESLint 9 runs on the flat config `eslint.config.mjs`, the repo has no `.eslintrc*` file, and `@eslint/eslintrc` requires `js-yaml` only inside the legacy YAML config loaders. So `npm run lint` never loads `js-yaml` 4.3.3. | No risk to the change. A green lint shows that ESLint did not regress, not that `js-yaml` 4.3.3 works. If QA's report and the story gate record repeat the wording, they will claim more than the run shows. | QA and the gate record: record lint green as "ESLint unaffected". Record compatibility as follows: no project command executes `js-yaml`, and the upstream diff changes no exported API (QLT-02). No code change. |
| QLT-02 | Info | `package-lock.json:15567-15570` | DEF-048; D-089 (2) | Positive: 4.3.3 is a true patch release and stays API-compatible for `@eslint/eslintrc`. The only behaviour change is in `storeMappingPair`. Sequence keys are cut to 20 items or 256 characters with `...` when turned into strings, and binary (`Uint8Array`) mapping keys now throw. Neither case can occur in this project's lint, because `js-yaml` is not loaded there (QLT-01). | None. | None. |
| QLT-03 | Info | `.github/workflows/ci.yml:296-297` | Regression guard for DEF-048 | Positive: the existing `npm audit --audit-level=high` step is enough as the regression test for this defect. It runs on every non-docs PR and on every `master` push. The control run shows it tells the two states apart (base exit 1, head exit 0). A downgrade below 4.3.3, or a new high advisory against 4.3.3, turns it red. A version-pinning unit test would only duplicate this and break on every legitimate patch bump. | None. | None. |
| QLT-04 | Info | `.github/workflows/ci.yml:5-12, 296-302` | Pre-existing; cross-ref reviewer-security | These gaps were in place before this PR, which neither causes nor widens them. (a) The audit runs only on PR and push events, and `docs/**` changes are ignored. A new advisory against an unchanged lockfile therefore first shows up as a red check on an unrelated PR, which is how DEF-048 blocked every PR. (b) Semgrep is the next step in the same job, so any audit failure skips SAST. (c) `master` has no branch protection (`gh api …/branches/master/protection` returns 404), so the required checks are enforced by the M1/M4 process, not by GitHub. | Later advisories will cause the same merge freeze and the same loss of Semgrep results until someone fixes them. | Follow-up, not for this PR. Let the orchestrator or master decide on a `tech-debt` issue: a scheduled (cron) `npm audit` workflow; `if: ${{ !cancelled() }}` on the Semgrep step so SAST still runs when the audit fails (the job still fails); branch protection per playbook §6 (needs Santhosh as repository admin). |

## Reviewer-specific tables
**AC conformance** (criteria from D-089 ruling 2, as listed in the PR #181 body)

| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| `js-yaml` only at >= 4.3.3 | `package-lock.json:15567-15570` | `npm ls --package-lock-only js-yaml --all` (one copy, 4.3.3) | Pass |
| 0 high and 0 critical audit findings | `package-lock.json` | head `npm audit --audit-level=high` exit 0; control on `c0fabac` exit 1; CI `npm audit` success | Pass |
| Lockfile only, inside the existing range, no `--force`, no `overrides`, no other package moves | diff `c0fabac..3bd84eb` | `git diff --stat` (1 file, +3 -3, all in the `js-yaml` entry); `package.json` diff empty; range `^4.3.2` (line 1144) | Pass |
| The 7 moderate findings stay out of scope | diff | base and head audits both report the same 7 moderate findings | Pass |
| Lint runs and passes | CI `quality` job | CI run 53039101847 `npm run lint` success (see QLT-01 on what it proves) | Pass |
| Semgrep runs and passes | CI `security` job | CI run 53039101847 Semgrep success, not skipped | Pass |
| M1: PR CI green in all four jobs on the exact head | CI | CI run 53039101847, headSha `3bd84eb`, 4/4 success | Pass |
| Squash title `fix(deps): …js-yaml 4.3.3… [NUT-262]` | merge metadata | not testable before the merge; see STD-01 | Open until merge (orchestrator) |
| M4: first `master` push run green in all 11 jobs | after the merge | not testable before the merge | Open until merge (orchestrator) |

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE**. Blocker 0 · Critical 0 · Major 0 · Minor 0 · Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-262/quality.md`
- Issues for other roles: QLT-01 (qa-engineer, master: word the lint evidence as "ESLint unaffected"); QLT-04 (orchestrator or master: decide whether to open a `tech-debt` issue for a scheduled audit and for keeping Semgrep running after an audit failure)
- Open questions: none
- Risks raised: none
- Tooling gaps: unit tests not run locally (no `node_modules` in the review worktree, and this role does not install packages); CI run 53039101847 is the evidence.
- Recommended next agent: orchestrator: consolidate with the other reviews and QA for the NUT-262 story gate.
