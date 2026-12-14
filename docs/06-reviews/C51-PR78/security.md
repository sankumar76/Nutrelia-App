# Review Report — C51 (PR #78, NUT-17, GitHub #70) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `master (6d18ad7)...test/NUT-17-c51-signed-in-lighthouse` |
| Commit reviewed | b73c4fa |
| Date | 2026-12-14 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
This PR changes test and CI tooling only. No `src/` or dependency change ships. The job is safe by construction. It is `workflow_dispatch` only, with `contents: read`, `persist-credentials: false`, every action pinned to a SHA, the Postgres image pinned by digest, and no repository secret. The auth secret, database, server and session are all throwaway and die with the runner. So any leak of the session cookie would be worthless after the job ends. The run evidence is clean. Run 49293152104 has no session value in its log or in its public artifact. CI run 49294698638 has 0 Gitleaks findings and 0 npm audit vulnerabilities. One control fails open: if the redaction check fails, the artifact is still uploaded (SEC-01). Two hardening notes follow. There is nothing at Blocker, Critical or Major.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff review | `git diff 6d18ad7..b73c4fa` (9 files); full read of `nfr.yml`, `scripts/nfr-lighthouse.ts`, `e2e/nfr/*`, `e2e/support/auth.ts`, `scripts/vercel-build.ts`, `prisma/seed/{index,guard}.ts` | See findings |
| Evidence run matches head | `git diff --stat ad7c2ad..b73c4fa` | Only `docs/07-qa/test-plan.md` and `tests/acceptance/nut-15/nfr-and-csp.test.ts` changed. Run 49293152104 (at ad7c2ad) therefore ran the head workflow and script |
| Artifact leak scan, run 49293152104 (`lighthouse-reports`, 21 files, public repo) | `gh run download` to scratch, then a Node scanner that prints counts only (`session_token` and `Cookie` contexts, token.signature-shaped strings, markers) | **Clean.** The 3 signed-in JSON and 3 signed-in HTML reports each hold the Cookie header only as `[REDACTED]` (Lighthouse's own redaction). The `[redacted]` marker of `redact` appears 0 times, so no copy was left to strip. One token-shaped string per HTML is identical (same SHA-256) in the guest and signed-in reports and sits in a Lighthouse renderer CSS comment, so it is a false positive. No `example.test` address and no `nfr_` user ID in the reports |
| Log leak scan, run 49293152104 (NFR) | `gh run view --log`, same scanner, plus a grep of the session and redact steps | **Clean.** The runner consumed the session `::add-mask::` lines (they are not echoed). `BETTER_AUTH_SECRET` shows as `***` in every env listing. The curl proofs print status codes and paths only, and the redact step printed nothing (no file left) |
| Log and artifact scan, run 49294698638 (CI, `pull_request`) | Same scanner over the log and the `gitleaks-results.sarif` artifact | Clean. The NFR workflow does not run in this run. Its only add-mask is ci.yml's throwaway secret |
| Secret scan | Gitleaks in CI run 49294698638 | `4 commits scanned`, `no leaks found`. The SARIF has 0 results |
| Dependency audit | `npm audit --audit-level=high` in CI run 49294698638 | `found 0 vulnerabilities`. No `package.json` or lockfile change in the diff |
| Workflow posture | Read `nfr.yml` lines 30-34, 68-71 and every `uses:` | Trigger `workflow_dispatch` only (no `pull_request_target`). `permissions: contents: read`. `persist-credentials: false`. 3 actions SHA-pinned, Postgres pinned by digest |
| Seed guard and HS-4 / C48 | Read `vercel-build.ts` `decideBuild` and `prisma/seed/guard.ts` / `index.ts` | With `VERCEL` and `VERCEL_ENV` unset and `APP_ENV=ci`, the guard allows the build. `PREVIEW_DEMO_PASSWORD` is not set, so the seed skips the demo accounts. No Vercel or Neon credential, no deploy step |
| Repository visibility | `gh repo view` | **PUBLIC**: logs and the 7-day artifact can be read by any GitHub user. Weighed in SEC-01 |

Not used: SAST (Semgrep/CodeQL) and local gitleaks/trufflehog are not installed on this machine, so the CI Gitleaks result and the manual scan above stand in for them. Nothing was built or run locally.

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| SEC-01 | Minor | `.github/workflows/nfr.yml:167-185` | A09 / A05; CWE-532, CWE-636 (fails open) | The "Redact the session" step is meant to fail when any copy of the value is left. But `upload-artifact` runs on `!cancelled()`, so it still uploads `lhci-reports` after a redaction failure. The same happens when `readSessionCookie` throws, for example on a malformed header file. The job only goes red after the upload. | The repo is public. A future Lighthouse that stops redacting `extraHeaders` (or a new report format) would publish the cookie for 7 days, readable by anyone. Today the cookie is worthless after the run (localhost server, throwaway secret and database), so the impact is low. But this control claims to stop the upload and it does not. | Give the redact step an `id` and gate the upload on it (snippet below). Or delete every file still holding the value inside `redact` before exiting 1. |
| SEC-02 | Minor | `scripts/nfr-lighthouse.ts:62-73`, `:459` | A02; CWE-532 | `secretForms` covers the whole cookie value (raw, JSON-escaped, URL-encoded and decoded). It does not cover the Better Auth session token, which is the part before the `.signature` of the signed cookie. That token is the server-side session lookup key (stored in `session.token`). Neither `mask` nor `redact` would catch it if a server log or report printed it alone. | Low. No such output exists today: `server.log` is not uploaded, and it is printed only if start-up fails, before any session exists. This is hardening for when the same helper is reused against a longer-lived environment. | Add the token part as an extra form, when the value has the `token.signature` shape (snippet below). Add a unit case next to "redacts every spelling". |
| SEC-03 | Info | `.github/workflows/nfr.yml:98-104`, `e2e/nfr/session.ts:22` | A09 | The cookie file is written (mode 0600) before `mask` registers the value, so masking starts after Playwright exits. Nothing prints the value in that window: the `line` reporter is used, trace, screenshot and video are off, and the assertion message names no value. Logs confirm this. | None today. | Keep `trace`, `screenshot` and `video` off in `e2e/nfr/playwright.config.ts`. A future change that turns them on would capture the session in a Playwright artifact. |
| SEC-04 | Info | `.github/workflows/nfr.yml:153,162-163` | A06 / A08 (SEC-09, accepted earlier) | `npx --yes @lhci/cli@0.17.0` pins the top-level package. Its transitive packages are resolved at run time with no lockfile. In this job that code can now read the cookie file and `BETTER_AUTH_SECRET`. | Nil. Both are throwaway, and the token has `contents: read` only (not exposed to run steps). This adds no new risk beyond SEC-09. | None for this PR. If LHCI ever becomes a dev dependency, the lockfile closes the gap. |
| SEC-05 | Info (praise) | `prisma/seed/guard.ts`, `scripts/vercel-build.ts:52-66`, `nfr.yml:36-46` | HS-4, C48, architecture §9.2 rules 1 and 4 | The `vercel-build` chain runs here with `APP_ENV=ci` and no `VERCEL*` variables. The shared guard allows only local, CI and preview, and it refuses production in every spelling. `PREVIEW_DEMO_PASSWORD` is **not** set, so `resolveDemoPassword` skips the demo accounts and no known-password account exists. The plan in project-state mentioned a generated demo password, but the implementation needs none. That is better: C48's ≥16-character rule binds the preview only and does not apply here. The registration uses the committed test-only `STRONG_PASSWORD` for a throwaway `nfr_<hex>` user on a `example.test` address, in a database that dies with the runner. There is no deploy step, no Vercel or Neon credential, and nothing can reach Production. | — | — |
| SEC-06 | Info (praise) | `.github/workflows/nfr.yml:30-34, 68-81, 96-104, 157-176`; `scripts/nfr-lighthouse.ts` | A01 / A05 / A08 | Good controls: dispatch-only trigger; least-privilege token; no persisted credentials; SHA and digest pins. The auth secret comes from `openssl rand -hex 32` and is masked before it enters `GITHUB_ENV`. The cookie file and runtime config are 0600 in `RUNNER_TEMP`, outside the uploaded path. `.lighthouseci` is deleted before upload. Every error message names a file, never a value. The redaction re-reads the files after rewriting them. Tests use a fake value (`abc123.def%2Bghi%3D`). The final-URL guard stops a silent pass on `/login`. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`nfr.yml:167-185`)
```yaml
      - name: Redact the session from the reports
        if: ${{ !cancelled() }}
        ...
      - uses: actions/upload-artifact@cf43...  # v7.0.2
        if: ${{ !cancelled() }}
```
**Suggested**
```yaml
      - name: Redact the session from the reports
        id: redact
        if: ${{ !cancelled() }}
        ...
      - uses: actions/upload-artifact@cf43...  # v7.0.2
        # Never upload when redaction could not prove the reports are clean.
        if: ${{ !cancelled() && steps.redact.outcome == 'success' }}
```
`outcome` is `skipped` when the step did not run, for example when the job failed before any session existed. If the reports should still upload in that case, use `steps.redact.outcome != 'failure'`. Then add a test to `tests/acceptance/nut-15/nfr-and-csp.test.ts` that pins the gate (`raw` matches `/steps\.redact\.outcome/`). Test idea for QA: point `redact` at a fixture directory that still holds the value after rewriting (for example a read-only file). The step must fail and no artifact may be uploaded.

### SEC-02
**Suggested** (`scripts/nfr-lighthouse.ts`, in `secretForms`)
```ts
  // Better Auth signs the cookie as `<token>.<signature>`; the token alone is the server-side
  // session key, so mask and redact it too.
  const decoded = forms.has(decodeURIComponent(value)) ? decodeURIComponent(value) : value;
  const dot = decoded.lastIndexOf(".");
  if (dot >= 16) forms.add(decoded.slice(0, dot));
```
The `>= 16` floor keeps short or odd values from turning a common substring into a mask. Wrap the `decodeURIComponent` call in the existing try/catch.
</details>

## Issues for other roles
- **qa-engineer:** test-plan C51 evidence can cite this scan: run 49293152104's artifact and log hold no session value, and Lighthouse 13 itself writes `[REDACTED]`.
- **orchestrator:** the C51 plan line in `docs/project-state.md` says "generated … demo password". The implementation (correctly) generates none. Correct the line when the state is next updated, so C48 is not read as applying to this job.

## Tooling gaps
- Semgrep, CodeQL CLI, gitleaks and trufflehog are not installed locally. CI Gitleaks and a manual scan were used instead.
- Python is not on PATH (Microsoft Store alias only). The scanners were written in Node in the session scratchpad.
