# Review Report — NUT-262 (DEF-048) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `master (c0fabac)...fix/NUT-262-js-yaml-audit` (PR #181) |
| Commit reviewed | `3bd84ebe989e1085d1c52028805026d698ef6e7a` |
| Date | 2026-12-31 |
| **Verdict** | APPROVE |

## Summary
The PR changes `package-lock.json` only, and only the three lines of the `node_modules/js-yaml`
entry: `version`, `resolved` and `integrity` move from 4.3.2 to 4.3.3. The resolved URL is the official
npm registry tarball, and the integrity hash matches the registry's published `dist.integrity`
byte for byte. GHSA-2xrw-5p2q-h55j (high, CWE-400/CWE-407) lists 4.3.3 as the first patched 4.x
version. The head audits with 0 high or critical findings, and the 7 moderate findings are the same
as on `master`. The change stays inside D-089 (2) and D-063 (1): no `package.json` change, no
`overrides` entry, no other package moved, no app import, nothing in the browser bundle.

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
| Diff scope | `git diff c0fabac 3bd84eb --stat`; `gh pr view 181 --json files` | 1 file, `package-lock.json` +3 -3. `package.json` unchanged (empty diff). The PR head on GitHub is `3bd84eb`, the same commit reviewed. |
| Lockfile entry | `git show 3bd84eb:package-lock.json` (line 15567) | `version 4.3.3`, `resolved https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.3.tgz`, `dev: true`, dependencies `argparse ^2.0.1` (as in 4.3.2), license MIT |
| Registry provenance | `npm view js-yaml@4.3.3 dist.integrity dist.tarball` | Tarball URL identical. Integrity `sha512-Ba8qCsNX…ofT0rQ==` identical to the lockfile. Published 2026-12-06. Same single maintainer account as earlier releases. |
| Install-time code | `npm view js-yaml@4.3.3 scripts` | No `preinstall`, `install` or `postinstall`. `prepack` runs only when the package is published, not when it is installed. |
| Dependent range | lockfile line 1144 (`@eslint/eslintrc@3.3.7`) | Requires `js-yaml ^4.3.2`, so 4.3.3 is inside the range. No `--force` and no override needed. |
| Single copy | `grep -c 'node_modules/js-yaml"'` on the head lockfile | 1. No nested copy, and no 3.x copy, which the advisory also covers (`>=3.0.0 <3.15.3`). |
| Advisory | `gh api advisories/GHSA-2xrw-5p2q-h55j` | Severity high. Affects `>=4.0.0 <4.3.3`, patched in 4.3.3 (and `>=3.0.0 <3.15.3`, patched in 3.15.3). CWE-400, CWE-407. |
| Dependency audit, control | `npm audit --package-lock-only` on a scratch copy of `c0fabac` package files | 8 findings (7 moderate, 1 high: `js-yaml 4.0.0 - 4.3.2`, GHSA-2xrw-5p2q-h55j). `--audit-level=high` exits 1. |
| Dependency audit, head | `npm audit --package-lock-only` on a scratch copy of `3bd84eb` package files | 7 findings (7 moderate, 0 high, 0 critical). `--audit-level=high` exits 0. |
| Moderate findings unchanged | the per-package list from both audits | Same 7 on base and head: `@isaacs/nonrecursive-glob-match`, `@sentry/bundler-plugins`, `@sentry/cloudflare`, `@sentry/nextjs`, `@sentry/node`, `glob`, `minimatch`. They stay out of scope under D-089 (2). |
| App reachability | `git grep js-yaml` on `src`, `tests`, `e2e`, `scripts` at `3bd84eb` | No import of `js-yaml`. The test helpers import the separate `yaml` package, which this PR does not touch. `js-yaml` is reached only through ESLint (`eslint@9.39.5` > `@eslint/eslintrc@3.3.7`), which is dev-only. |
| Secret scan | Gitleaks in CI run 53039101847 (`security` job); local grep of the diff for key, token and password patterns | Gitleaks step: success. Local grep: no match. Gitleaks is not installed locally, so CI is the evidence. |
| SAST | Semgrep in CI run 53039101847 | Step: success (it ran, not skipped). Semgrep is not installed locally. |
| CI on exact head | `gh run view 53039101847 --json headSha,jobs` | headSha `3bd84eb`. `security`, `quality`, `e2e (chromium 1/2)` and `e2e (chromium 2/2)` all success. The `security` steps Gitleaks, `npm audit` and Semgrep all succeeded. |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info | `package-lock.json:15567-15570` | A06 Vulnerable Components, A08 Integrity (CWE-1395, CWE-494) | Positive: the bump is authentic. The registry URL and the SHA-512 integrity both match npm's published metadata for 4.3.3, the package has no install scripts, and its dependency set is the same as 4.3.2's. | None. `npm ci` checks the hash, so a tampered tarball would fail to install. | None. |
| SEC-02 | Info | `package-lock.json:1144` | A06 | `@eslint/eslintrc` still declares `js-yaml ^4.3.2`. That range would allow 4.3.2 only if someone hand-edited the lockfile or regenerated it against a registry mirror that lacks 4.3.3. A normal `npm install` resolves to 4.3.3 or later, and CI's `npm audit --audit-level=high` would catch a regression. | Low. Dev-only DoS (CWE-400) during lint, and only on YAML that ESLint parses. | None for this PR. The CI audit gate is the regression guard. No `overrides` entry is needed (D-089 (2)). |

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE**. Blocker 0 · Critical 0 · Major 0 · Minor 0 · Info 2
- Artefacts written/updated: `docs/06-reviews/NUT-262/security.md`
- Open questions: none
- Risks raised: none
- Tooling gaps: Gitleaks and Semgrep are not installed locally, so the CI run on the exact head is the evidence for both.
- Recommended next agent: orchestrator: consolidate with the other three reviews and QA for the NUT-262 story gate.
