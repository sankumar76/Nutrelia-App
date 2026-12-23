# Review Report — NUT-246 (C109) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...a86d596` (PR #158, `feat/NUT-246-bound-playwright-install`) |
| Commit reviewed | `a86d596ea73d3926d3785c00c13a8f58b6916df8` |
| Date | 2026-12-23 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The PR changes the e2e job in `.github/workflows/ci.yml` and adds one shape test. It touches no app code and no
dependency. I checked all six points in the Jira NUT-246 Security paragraph (architecture §9.2 "Setup-step bound",
*Security*, v1.0.33) against the diff and the CI run on the head commit, and all six hold. No `${{ }}` expression is
interpolated into a `run:` block. Every `sudo` call has a fixed argument list. The file written under `/etc/apt` keeps
apt's signature checks. The cache key is exact, with no `restore-keys`. The only residual risk is the one the
architecture already accepts: the hit path runs `dpkg -i` on cached files without a signature check. There is nothing
to fix. The five Info notes record that residual, one patching side effect and one hardening idea for the test.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 5 |

## Security paragraph confirmation (story gate)
| # | Point (Jira NUT-246 / arch §9.2 *Security*) | Evidence | Result |
|---|---------------------------------------------|----------|--------|
| 1 | Cache write scope: only this repository's workflow runs write it. A PR cache is scoped to its ref, and `master` never restores a PR cache | Triggers are `pull_request` and `push: [master]` (`ci.yml:5-12`), unchanged. PR #158 has `isCrossRepository: false`. `nfr.yml` is `workflow_dispatch` only and uses no `playwright-debs` cache. Under GitHub cache scoping, a PR run restores from its own ref, then from the base branch; a `master` run restores only from `master`. The cache is saved only by the `actions/cache` post step of a job that succeeds | Confirmed (see SEC-01 for the residual within `master` scope) |
| 2 | The hit path installs `.deb` files as root without apt's signature check, with the same trust as the browser cache | `ci.yml:199` `sudo dpkg -i "$debs"/*.deb`, under the same key-scope rules as the browser cache at `ci.yml:158-163`, whose binaries the job already runs. On the network path, apt checks each file against the signed index before it moves the file out of `partial/`, and only top-level `*.deb` files are copied (`ci.yml:237`, `-maxdepth 1`) | Confirmed, accepted (SEC-01) |
| 3 | The e2e job holds no real secret | `ci.yml:134-141`: the `openssl rand` values are masked and live only in this job. The DB password is a placeholder for the service container. The e2e job has no `secrets.` reference. In the head-run log (job 158329081775), the only `*_SECRET=` lines are the script's literal `echo` text, not values. The new `log()` lines print only step, path, attempt, limit, seconds and result | Confirmed |
| 4 | `permissions: contents: read` and the triggers are unchanged; no `pull_request_target` | No diff hunk touches `on:`, `permissions:` or `concurrency:`. `ci.yml:19-20` is identical to `origin/master` | Confirmed |
| 5 | The only new `uses:` is `actions/cache` at `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` | `ci.yml:170` uses the same SHA as `ci.yml:160` and as `origin/master` line 155. The other `uses:` lines are unchanged | Confirmed |
| 6 | No `container:` | `grep container:` on the diff and on HEAD `ci.yml`: no hits | Confirmed |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...HEAD`; `gh pr view 158 --json headRefOid,isCrossRepository` | 2 files: `.github/workflows/ci.yml` (+107/-6) and `tests/e2e-harness/ci-setup-bound.test.ts` (+478). Head `a86d596` matches the brief. Not a fork PR |
| Temporary forced-failure commit | `git diff e783c89 a86d596 --stat` | Empty: `a86d596` fully reverts `0e7809d`, so no forced failure is left in the branch |
| Expression injection in `run:` | `git diff … \| grep '^+' \| grep '${{'` | 2 hits, neither in a `run:` block: `with.key` at `ci.yml:173` and `env.CACHE_HIT` at `ci.yml:182`. The scripts read `$CACHE_HIT` and `$E2E_BROWSER` from the environment. `${Package}` and `${Version}` at `ci.yml:155` are a `dpkg-query` format string in single quotes, not Actions expressions |
| `sudo` use | Read `ci.yml:186-239` | 5 calls: `rm -f /var/cache/apt/archives/*.deb`, `tee /etc/apt/apt.conf.d/99playwright-keep-debs`, `dpkg -i "$debs"/*.deb`, `pkill -x 'apt-get\|dpkg'`, `dpkg --configure -a`. All have literal arguments or paths under `$HOME` that begin with `/`, so no argument can be read as an option. Nothing comes from PR-controlled text |
| Files under `/etc/apt` | `ci.yml:193` | One file with a fixed literal, `APT::Keep-Downloaded-Packages "true";`. It sets no `AllowUnauthenticated`, `AllowInsecureRepositories`, `Trusted` or `--allow-*` option. The runner is ephemeral (SEC-02) |
| Cache-key poisoning | `ci.yml:150-156`, `:173`; no `restore-keys` | The key uses `runner.os`, `runner.arch`, the installed Playwright version, `matrix.browser` (a fixed matrix) and `dpkg-state`. `dpkg-state` is the 16-hex-character SHA-256 prefix of the runner's own package list, so a PR cannot choose it. An exact key with no prefix fallback means a PR cannot get a near-match key restored on `master` |
| Shape test safety | Read `tests/e2e-harness/ci-setup-bound.test.ts:240-320` | The test runs the step script under `bash -e` with `sudo`, `npx` and `find` stubbed by putting them first on PATH. It uses a temporary HOME and makes no network call. It is safe today (SEC-05) |
| Secret scan | gitleaks, trufflehog and semgrep are not installed locally. Ran `git diff … \| grep '^+' \| grep -niE "api[_-]?key\|secret\|token\|password\|BEGIN .*PRIVATE\|AKIA…\|ghp_\|github_pat_\|sk-…\|xox[bp]-\|eyJ…"`. CI `security` job (Gitleaks) on `a86d596` | Grep: 1 hit, the test title "keeps the least-privilege token…" (not a secret). CI `security`: pass (31 s) |
| Dependency audit | Not run locally: no `package.json` or lockfile change. CI `npm audit --audit-level=high` and Semgrep on `a86d596` | No change. CI `security`: pass |
| CI on head | `gh pr checks 158` | `quality` pass, `security` pass, `e2e (chromium 1/2)` pass, `e2e (chromium 2/2)` pass. The 2/2 log shows that the hit path ran: `Cache restored from key: playwright-debs-Linux-X64-1.65.2-chromium-a8f8c047a1302b58`, `playwright-setup step=packages path=cache attempt=1 limit=130 seconds=13 result=ok` |

## Findings
| ID | Severity | File:line | Rule (OWASP / CWE) | Issue | Impact | Suggested fix |
|----|----------|-----------|--------------------|-------|--------|---------------|
| SEC-01 | Info | `.github/workflows/ci.yml:199` (with `:130`, `:173`) | A08 Software and Data Integrity / CWE-494 | On the hit path, cached `.deb` files are installed as root with no signature check, which is the accepted residual. One nuance is not written in the threat model. Any code that runs inside a `master`-scoped e2e job could write a `playwright-debs-*` entry before a legitimate job saves that key, for example the install script of a compromised npm dependency in `npm ci` at line 130, which can reach the job's cache service. Later `master` jobs on the same key would then run that file as root | Limited to the integrity of CI results. The same capability already exists for the browser cache (binaries the job runs) and the npm cache. The job holds no real secret, its token is `contents: read`, and Vercel builds from Santhosh's fork, not from CI artefacts (threat model B4). A new runner image or Playwright version replaces the entry | No code change. solution-architect: add "cache poisoning from code running in a `master` run" to the threat-model B4 row and point it to §9.2 *Security* (one line). The existing mitigations (lockfile, Dependabot, npm audit) already cover the entry vector |
| SEC-02 | Info | `.github/workflows/ci.yml:192-193` | A05 Security Misconfiguration (praise) | The file written to `/etc/apt/apt.conf.d/` is a fixed literal that only keeps downloaded packages, and `sudo rm -f` targets one fixed glob. Neither weakens apt's verification of repository signatures or hashes | None. Ephemeral runner | None |
| SEC-03 | Info | `.github/workflows/ci.yml:154-156`, `:173`, `:182` | A03 Injection / CWE-78, CWE-94 (praise) | No `run:` block interpolates `${{ }}`, and the values reach the shell through `env`. The new `dpkg-state` output is hex only. The `version` output (line 154, existing before this PR) is not filtered for newlines, but it is used only inside a cache key, never in a shell | None | Optional and not needed for this story: write `version` only if it matches `^[0-9A-Za-z.+-]+$` |
| SEC-04 | Info | `.github/workflows/ci.yml:173`, `:199` | A06 Vulnerable and Outdated Components / CWE-1104 | The hit path pins the Playwright system libraries to the versions in the cache. The head-run log shows `libpango-1.0-0 (1.57.0-1ubuntu0.1) over (1.57.0-1)`. An Ubuntu security update published after a key was saved is not applied until the runner image or the Playwright version changes the key | Negligible. Only the browser-test sandbox on an ephemeral runner with no secret uses these libraries. The network path used to pick up the newest version on every job | None now. If the fallback review in §9.2 *After C109 lands* ever happens, note this trade-off in it |
| SEC-05 | Info | `tests/e2e-harness/ci-setup-bound.test.ts:242-306` | A08 / defence in depth | The shape test runs the real step scripts from `ci.yml`, with `sudo`, `npx` and `find` stubbed only through PATH. This is safe today because every privileged call is a bare `sudo …`, which also resolves through PATH under `timeout`. If a later edit used an absolute path (`/usr/bin/sudo`, `/usr/bin/dpkg`), `npm test` in the `quality` job (passwordless sudo) would run the real command | Low. On an ephemeral runner, the commands only delete the apt cache, stop apt or dpkg, and write one apt config file | Optional hardening for a later change: add a test that each step script has no absolute path to `sudo`, `dpkg`, `apt-get`, `rm` or `pkill`, e.g. `expect(script).not.toMatch(/\/(usr\/)?s?bin\/(sudo\|dpkg\|apt-get\|rm\|pkill)\b/)` |

## Issues for other roles
- **solution-architect:** SEC-01. Add one line to the threat-model B4 row ("CI / supply chain") for cache poisoning
  within the `master` cache scope, and cross-reference §9.2 *Security*. No ADR is needed.
- **reviewer-quality / QA:** none from security. The bounded-retry behaviour and the shape tests are for them to judge.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 0, Info 5
- Artefacts written: `docs/06-reviews/NUT-246/security.md` (not committed; the orchestrator commits it)
- Jira / GitHub updates: Jira NUT-246 hand-off comment; nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (SEC-01 belongs under the existing B4 row, RISK-018 unchanged)
- Tooling gaps: gitleaks, trufflehog, semgrep, actionlint and zizmor are not installed locally (the CI `security` job covers the first three)
- Recommended next agent: orchestrator, to consolidate with the other three reviews and QA for the lean story gate
