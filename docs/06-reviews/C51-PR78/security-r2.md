# Review Report — C51 (PR #78, NUT-17, GitHub #70) — Security, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 (re-review of the fix-pass delta only) |
| Delta reviewed | `b73c4fa..0d7eb58` (commits d391c83, 9c84a0e, 0d7eb58; 21 files) |
| Commit reviewed | 0d7eb58 (PR head) |
| Date | 2026-12-14 |
| Round 1 report | `security.md` (same folder) |
| **Verdict** | **APPROVE** |

## Summary
Both round-1 Minor findings are fixed, and tests pin each fix. The upload now runs only after a
successful redaction (SEC-01). The token part of the signed cookie is now masked and redacted in
every spelling (SEC-02). The new probes read the cookie from the 0600 file into a `fetch` header
only. They do not follow redirects, never print the value, and refuse a session on guest URLs.

The Gitleaks finding on d391c83 was a synthetic test fixture, not a secret. The value was never
used against a server and cannot authenticate on its own. The two `.gitleaksignore` lines are exact
fingerprints, with no path or pattern. Keeping them is the right fix when history is not rewritten.

No Blocker, Critical, Major or Minor finding is open. There are two Info notes.

| Severity | Open | Resolved this round |
|----------|------|---------------------|
| Blocker | 0 | — |
| Critical | 0 | — |
| Major | 0 | — |
| Minor | 0 | 2 (SEC-01, SEC-02) |
| Info | 2 new (SEC-07, SEC-08); SEC-03/04 unchanged | — |

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Delta review | `git diff b73c4fa..0d7eb58`; full read at 0d7eb58 of `nfr.yml`, `scripts/nfr-lighthouse.ts`, `scripts/nfr/{session,commands,probes,entry}.ts`, `PROBES` in `budgets.ts`, `.gitleaksignore` | See findings |
| Evidence matches head | `git diff --stat d391c83..0d7eb58` | Only `.gitleaksignore`, `docs/07-qa/test-plan.md` and the two unit-test fixtures changed. NFR run 49302540226 (at d391c83) therefore ran the head workflow and scripts |
| NFR run 49302540226 | `gh run view --json jobs` (step outcomes) | All 18 steps `success`, including "Redact the session from the reports" (15), then upload (17) and "Fail when any pass failed" (18). The redaction found no copy left, or the upload would not have run |
| CI run 49305159441 (`pull_request`, head 0d7eb58) | `gh run view --json jobs` | `security` job: Gitleaks, npm audit and Semgrep all `success`. The ignore entries match, and nothing else is reported |
| Earlier failures | CI runs 49302552872 (d391c83) and 49303665272 (9c84a0e) | `security` failed at the Gitleaks step in both. This matches the brief |
| Fixture is synthetic | Local Node script over `git show` that prints only length, character classes, entropy and a SHA-256 prefix (no value) | See SEC-07 |
| Fixture reach | `git log --all -S <value>` and `git grep` at 0d7eb58 | Only d391c83 adds the value and only 0d7eb58 removes it, across all refs. It appears 0 times at head |
| Gitleaks config | `ci.yml:169-172`; `git ls-tree 0d7eb58` | `gitleaks-action` pinned by SHA (v3.0.0) with default config. There is no `.gitleaks.toml` and no `GITLEAKS_CONFIG`, so no allowlist other than `.gitleaksignore` |
| Raw token as a credential | `src/server/auth/auth.ts:110-118` | Only the `username` and `nextCookies` plugins. There is no `bearer` plugin, so a token without its HMAC signature authenticates nothing |
| Playwright capture (SEC-03 recheck) | `e2e/nfr/playwright.config.ts:10-16` | `reporter: "line"`, with trace, screenshot and video `off` |
| Dependency audit | CI 49305159441 `npm audit --audit-level=high` (step `success`) | No `package.json` or lockfile change in the delta |

**Not done:** I did not download and re-scan the 49302540226 log and artifact. That command was
denied by the permission system, and I did not work around it. The successful redaction step and
the upload gate stand in for that scan. Round 1's scan of the same code path (run 49293152104) was
clean. Semgrep and Gitleaks are not installed locally, so the CI results were used.

## Verification of round-1 findings
| ID | Round 1 | Status | Evidence |
|----|---------|--------|----------|
| SEC-01 | Minor: the artifact was uploaded even when redaction failed | **Resolved** | `nfr.yml:155` `id: redact`; `nfr.yml:169` upload `if: ${{ !cancelled() && steps.redact.outcome == 'success' }}`. The final gate also requires `REDACT == success` (`nfr.yml:180,184`). Fails closed in every path: a malformed header file makes `readSessionCookie` throw, so redact fails and nothing is uploaded. A copy left behind makes redact exit 1, so nothing is uploaded. On a timeout or cancellation, `!cancelled()` skips both steps. Redact is `success` without running only when no header file exists, and then no session exists either. Pinned by `tests/acceptance/nut-15/nfr-and-csp.test.ts`, "uploads the reports only when the redaction succeeded (SEC-01)", which also checks the step order |
| SEC-02 | Minor: the token part of `token.signature` was not covered | **Resolved** | `scripts/nfr/session.ts:69-97`: `tokenPart` (first segment, at least 16 characters, `MIN_TOKEN_LENGTH`) is added for both the raw and the URL-decoded value. Each base is then emitted raw, JSON-escaped and URL-encoded, sorted longest first. `mask`, `redact` and `containsSecret` all use `secretForms`, so the token is masked in the log and removed from reports. Unit tests: `session.test.ts` "includes the token part before the signature", "replaces the token part when it appears alone", "sees a copy in the token form", "does not treat a short first segment as a token" |
| SEC-03 | Info: Playwright capture must stay off | Unchanged, still true | See Checks Run |
| SEC-04 | Info: transitive packages of `npx @lhci/cli` are unpinned | Unchanged | No change in the delta |

## New items in the delta
**Workflow changes (accepted, no finding)**
- `timeout-minutes: 25 → 10` (`nfr.yml:40`). Security-neutral and fails closed: a timeout cancels the
  job, so redact and upload are skipped and no artifact goes out. Whether 10 minutes is enough is a
  QA/performance question. Run 49302540226 passed within it.
- Probes (`nfr.yml:123-136`, `scripts/nfr/probes.ts`, `commands.ts:58-81`). Only the file *path* is
  in argv. The value goes from the 0600 file into a `Cookie` request header (`probes.ts:66`).
  - `runProbe` refuses a header file for a guest probe and requires one for a signed-in probe
    (`commands.ts:64-69`), so the session is never sent where it is not meant.
  - Targets are fixed paths in `PROBES` (`budgets.ts:80-86`) resolved against `BASE_URL`
    (localhost), so there is no SSRF surface. `redirect: "manual"` keeps the cookie from following a
    `Location`.
  - Output is the probe name, path, status, median and the `Location` *pathname* only. Errors keep
    `error.name` only, never a message or header (`probes.ts:75-84`).
  - Probe records sit under `lhci-reports/probes` and are covered by the redaction check.
- `server-response-time` was removed from `lighthouserc.json`, and the `entry` step was replaced by
  a probe. These are measurement changes with no security effect. See the quality and performance
  reports.

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| SEC-07 | Info (ruling) | `.gitleaksignore:5-6`; history `d391c83:tests/scripts/nfr/commands.test.ts:21`, `d391c83:tests/scripts/nfr/session.test.ts:16` | A02 / A05; CWE-798 (false positive) | Gitleaks `generic-api-key` flagged a 32-character mixed-case alphanumeric fixture (about 5.0 bits per character, one value used in both files). **Ruling: synthetic, not a secret, no rotation needed.** (1) It exists only as a unit-test constant written to temp files, with a fixed fake signature (`abc123%2Bdef%3D`), which is not an HMAC. (2) Its characters follow a regular hand-typed pattern of alternating groups, not random generator output. (3) Across all refs it appears only in d391c83 and the commit that removes it. (4) A Better Auth session needs the signed cookie, and this app has no `bearer` plugin, so a token alone opens nothing. The CI DBs that hold real sessions die with the runner. The head fixture `SYNTHETIC_ID` is 32 lowercase characters at about 1.6 bits per character, below the Gitleaks entropy threshold. **Ignore entries:** both are exact `commit:file:rule:line` fingerprints. They use the full 40-character SHA of d391c83, and the line numbers were checked (21 and 16). There is no wildcard, path or rule-level allowlist, and the comment forbids adding one. Any new finding, including the same value in another commit or file, would still be reported. CI 49305159441 Gitleaks is `success`. | None. This is the accepted way to clear a known false positive without rewriting history. | Keep as is. After the squash merge the entries are inert on `master`, but they still apply to scans of `refs/pull/78/head`, so leave them. Future fixtures should keep using low-entropy synthetic values, as the head now does. |
| SEC-08 | Info | `nfr.yml:164-167` (summary after redact), `commands.ts:84-115` | A09; CWE-532 | `summary` runs *after* the redaction check and writes `lhci-reports/summary.md` and `GITHUB_STEP_SUMMARY`, so the check does not cover that file. Its content today is medians, URLs, probe status and pathnames, and error names. No path carries the cookie. | None today. A future change that put report text or headers into the summary would bypass the redaction gate. | Optional: run `summary` before `redact`, or make the redact step also scan `summary.md` (move the step after `summary`). Keep the "messages name files, never values" rule in `commands.ts`. |

## Issues for other roles
- **qa-engineer / reviewer-performance:** confirm `timeout-minutes: 10` leaves room on a slow runner,
  using the duration of run 49302540226. A timeout fails closed, but it would show as a red NFR run.
- **orchestrator:** round 1's note about the C51 plan line in `docs/project-state.md`
  ("generated … demo password") still applies if it has not been corrected.

## Tooling gaps
- Semgrep, CodeQL CLI, gitleaks and trufflehog are not installed locally. The CI results were used.
- `gh run download` / `gh run view --log` was denied in this session, so the artifact and log
  re-scan was not repeated (see Checks Run).
