# DEF-048: `npm audit` fails on js-yaml 4.3.2 (high) and blocks every PR and `master`

| Field | Value |
|-------|-------|
| Story / AC | None (project-wide, found while verifying NUT-117) |
| Severity | Sev-2 Major (merge blocker, as DEF-042) |
| Priority | P1 |
| Type | Environment / dependency |
| Status | Closed |
| Found by / date | qa-engineer, 2026-12-31 |
| Build / commit | `94b6bd3` on PR #171; `package-lock.json` is unchanged by that PR |
| Environment | CI `security` job (run 53023485149, job 164182174216) |
| Jira | [NUT-262](https://sankumar76.atlassian.net/browse/NUT-262) |
| GitHub issue | [#179](https://github.com/sankumar76/Nutrelia-App/issues/179), created by the coordinator after QA's token was refused (403, see below) |

## Steps to Reproduce

1. Run CI on any head, or `npm audit --audit-level=high` on the current lockfile.
2. Read the `security` job.

## Expected Result

`npm audit` reports no high or critical vulnerability and Semgrep runs.

## Actual Result

The step exits 1 and Semgrep is skipped. 8 vulnerabilities (7 moderate, 1 high).

## Evidence

- `js-yaml 4.0.0 - 4.3.2`, severity high: Uncontrolled Resource Consumption,
  <https://github.com/advisories/GHSA-2xrw-5p2q-h55j>. "fix available via `npm audit fix`".
- Dependency path (`npm ls js-yaml`): `eslint@9.39.5` > `@eslint/eslintrc@3.3.7` > `js-yaml@4.3.2`.
  Development tool only; no application dependency pulls it in.
- `js-yaml@4.3.3` is published in the registry.
- Gitleaks passed in the same job.
- GitHub issue creation, verbatim: `failed to create issue: POST
  https://api.github.com/repos/sankumar76/Nutrelia-App/issues: 403 Resource not accessible by
  personal access token []`

## Suspected Area

`package-lock.json`. To be fixed as a dependency-only change (precedent D-063, NUT-223). QA changed no
package file. The 7 moderate findings are below the gate level and are not part of this defect.

## Fix & Verification

| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-31 | `fc49def` (#181): `js-yaml` 4.3.3, `package-lock.json` only |
| Regression test added | developer | n/a | None: the CI `npm audit --audit-level=high` step is the guard |
| Verified | qa-engineer | 2026-12-31 | `master` push run 53071528746 on `fc49def`: 11/11 jobs green, audit 0 high/critical (7 moderate), Semgrep 0 findings |
