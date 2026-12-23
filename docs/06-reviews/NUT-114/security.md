# Review Report — NUT-114 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-114-e2e-sharding` (PR #98) |
| Commit reviewed | `30c8403` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE** |

## Summary
This is a CI-only change. The e2e matrix becomes an `include` list of `{ browser, shard, shards }`, and a `--shard` argument and per-shard artifact names are added. No new trust boundary, secret, permission, trigger or dependency is introduced. Matrix values are constants written in the workflow, and they reach the shell only through the job `env` as a quoted variable (AC-4 note). The failure artifact is still uploaded on failure only, with a unique name per shard (AC-5, SEC-09). No finding is above Info.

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
| Diff read in full | `git diff origin/master...HEAD` (6 files: `ci.yml` and 5 CI-shape tests) and full `.github/workflows/ci.yml` at `30c8403` | Reviewed |
| Workflow injection (A03) | Every `${{ }}` in the e2e job checked: is it inside a `run:` script? | None in any `run:`. Expressions appear only in `name:` (l.84), `strategy.matrix.include` (l.99), job `env` (l.119-121), cache `key` (l.154), step `env` (l.157) and the artifact `with.name` (l.171). None of these is a shell context. The test step `npm run test:e2e -- --shard="$E2E_SHARD"` (l.165) quotes the variable |
| Matrix value source | l.99 | Two JSON literals selected by `github.event_name`. No PR title, branch, body or other user-controlled input |
| Triggers | `git diff` of `on:` | Unchanged: `pull_request` + `push` to `master` (l.5-12). No `pull_request_target` and no `workflow_run`, so fork PRs still run with a read-only token and no secrets |
| Permissions | l.19-20 | Unchanged: workflow-level `contents: read`, and no job-level override is added. `persist-credentials: false` is kept on checkout (l.125) |
| Secrets in the diff | `git diff ... \| grep -iE "secret\|token\|password\|api[_-]?key\|BEGIN .*PRIVATE"` | No match. `gitleaks` and `trufflehog` are not installed locally; the CI security job (Gitleaks) passed on run 49613298144 |
| Secrets in logs/artifacts | l.133-137, l.168-173, `playwright.config.ts:31-32` (read only, not changed) | The throwaway `BETTER_AUTH_SECRET` is still masked, made per job and lost with the runner. The artifact content (HTML report + `retain-on-failure` traces) is unchanged, see SEC-02 |
| Dependencies (A06) | `git diff --name-only -- package.json package-lock.json` | No dependency change. Action pins are unchanged (full SHAs). `npm audit --audit-level=high` passed in the CI security job (run 49613298144). Not run locally because there is no package change |
| SAST | Semgrep is not installed locally | CI Semgrep passed (run 49613298144). The diff contains no application code |
| CI evidence | `gh run view 49613298144` | `pull_request` on `30c8403`: quality, security, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` all succeeded. PR #98 is same-repo (`isCrossRepository: false`) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Info (good practice) | `.github/workflows/ci.yml:99,121,165` | A03 / CWE-78 (workflow expression injection); AC-4 | The new shard value is set in the job `env` (`E2E_SHARD: ${{ matrix.shard }}/${{ matrix.shards }}`) and read in the shell as `"$E2E_SHARD"`, not inlined into the `run:` script. The matrix entries are workflow constants. Tests pin this rule (`tests/acceptance/nut-16/ci-wiring.test.ts`, `tests/e2e-harness/ci-browsers.test.ts`) | None. This is the correct pattern, and the tests keep it in place if the matrix is later changed under the section 9.2 authority | Keep it. Any future matrix field that reaches a script should follow the same env-var route |
| SEC-02 | Info | `.github/workflows/ci.yml:168-173` | A01 / A02 / CWE-200; AC-5; SEC-09 (NUT-11) | The upload still runs on `if: failure()` only, with name `playwright-report-<browser>-<shard>`, which is unique per matrix leg (the test checks for no duplicate (browser, shard)). Each shard's report holds only its own slice of the tests. A failing `master` push can now produce up to 9 artifacts instead of 3. Each one can still be downloaded by anyone signed in to GitHub for 7 days (public repository) | No new exposure: the content type is unchanged, and the e2e job is still secret-free and synthetic (architecture section 13 rule that closed SEC-09) | None. The SEC-09 rule still applies to any story that adds e2e credentials |
| SEC-03 | Info | `.github/workflows/ci.yml:154` | A08 / CWE-345 (cache integrity) | The Playwright cache key is still per browser, so 2 to 4 shards of one engine share a key. They restore it in parallel, one saves it, and the others skip the save. Caches saved from a `pull_request` run are scoped to that PR's merge ref and cannot be restored by `master` runs. Existing behaviour, unchanged | None. The change adds no cache-poisoning path | None |

## Issues for other roles
- None. The change matches architecture section 9.2 "CI time budget" and does not alter the threat model.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE** — Blocker 0, Critical 0, Major 0, Minor 0, Info 3
- Artefacts written/updated: `docs/06-reviews/NUT-114/security.md`
- Jira / GitHub updates: Jira NUT-114 hand-off comment; nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed locally; their CI equivalents on run 49613298144 were used instead
- Recommended next agent: orchestrator — consolidate with the other three reviews and QA for the NUT-114 story gate
