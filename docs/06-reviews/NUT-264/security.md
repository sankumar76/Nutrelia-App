# Review Report — NUT-264 (DEF-050) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...origin/fix/NUT-264-preview-link-origin` (PR #184, merge base `66d211c`) |
| Commit reviewed | 6e7a3458b08b0b095e6d37c80ef0f9523db6ee1c |
| Date | 2027-01-01 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
The fix does what ADR-002 amendment 2027-01-01 requires. No v1.0 environment now reads `VERCEL_PROJECT_PRODUCTION_URL`, for either `baseURL` or `trustedOrigins`. Every origin still comes from deploy-time Vercel variables, never from the request host, so the reset-link poisoning class stays closed. Malformed hosts are still dropped, an empty preview list still fails closed, and the `secureCookies` line has not changed. The trust list is now smaller: the public Production alias, which sits outside Vercel Authentication, is no longer a trusted origin on a Preview. The four deliberate test changes keep every negative security assertion and add one. The only comment is a stale code comment in `env-schema.ts` (Minor).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...origin/fix/NUT-264-preview-link-origin`; merge base = `origin/master` = `66d211c` | 6 files, +251 / -11. Production code: `origins.ts` and one doc comment in `verification-mail.ts` |
| Conformance to ruling | Read ADR-002 amendment 2027-01-01 (Decision 1 to 5), architecture §8 "Auth base URL and link origin" (behaviour table, test rows U1 to U6 and I1 to I4), §13 "Hosted-only variables", D-093 | Matches rule by rule: `HOST_ORDER` is an exhaustive `Readonly<Record<AppEnv, …>>` (`origins.ts:34-38`); `auth.ts` is unchanged; `OriginInput.vercelProjectProductionUrl` is kept with the ruled comment |
| Request-host sources | `git grep` on `src` and `scripts` for `x-forwarded-host`, `get("host")`, `.host`, `request.url`, `nextUrl.origin` | No hits. `baseURL` is built only from `getEnv()` (`auth.ts:35-40`) |
| `VERCEL_*URL` readers | `git grep` for the three variables in `src`, `scripts`, `e2e`, `.github` | Only `env-schema.ts:108-110` (schema), `auth.ts:37-39` (one mapping) and `origins.ts`. ADR-002 Decision 4 holds |
| Outbox and mail format | `prisma/schema.prisma` `EmailOutbox`; `verification-mail.ts:26-36` | Text-only mail (`bodyText`); there is no HTML part for a link to escape the test. The integration test checks both subject and body for `prod-p1` |
| Test weakening | Read every removed and changed line in the four changed tests. Checked that the unchanged fail-closed, Secure, malformed-host and wildcard tests still exist (`origins.test.ts:62,67,103`; `ac2-ac3-ac4-rules.test.ts:370`) | No negative assertion was removed. Removed lines are only the old expected Production origin and `baseURL` values. One `not.toContain(<production host>)` assertion was added (`ac2-ac3-ac4-rules.test.ts:367`). See SEC-05 |
| Secret scan | gitleaks and trufflehog **not installed**. Instead, grepped the added lines for secret, password, token, API-key, bearer, `sk_`/`re_` key shapes, private-key headers, `postgres://` URLs and real `vercel.app` hosts | No secrets. Hits are placeholder hosts (`*.example.test`, fictional `nutrelia-git-*.vercel.app` values in existing tests), the imported test `PASSWORD` constant and `token` variable names. IPs are TEST-NET-3 (`203.0.113.x`); addresses are `@example.test` (C45) |
| Dependencies | Diff file list | No `package.json`, lockfile, `.github/`, `vercel.json` or `next.config` change, so no audit was needed |
| SAST | semgrep **not installed** | Manual review of the diff and its callers (`auth.ts`, `fragment-token.ts`, `env-schema.ts`, `dev-pages-config.ts`) |
| Tests / build | Not run (read-only review, no heavy runs). I rely on G5 evidence from the PR body (lint, tsc, `npm test` 6714 passed, build, e2e 102 passed) and PR CI 4/4 | Not independently verified by this reviewer |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `src/server/config/env-schema.ts:100-101` | A04 Insecure design (doc drift), CWE-1116; ADR-002 amendment Decision 1 and 4 | The comment says the `VERCEL_*` host variables "build the trusted origins and the cookie scheme". That is no longer true for `VERCEL_PROJECT_PRODUCTION_URL`, which no v1.0 environment reads. The developer noted this in the PR. | No runtime effect. The risk is a developer who trusts the comment and reaches for the Production variable to build a link, for example in NUT-118 (reset) or NUT-257 (notices). That would bring back DEF-050, and on a reset link it would send the token to a public host outside Vercel Authentication. Not a blocker: ADR-002 Decision 4 and the §13 rule also guard against it. | Change the comment in this PR (one line, no behaviour change) or in NUT-118 at the latest, because that story is the next link builder. Do not wait for the HS-4 story. See the snippet below. Cross-ref reviewer-standards (comment accuracy). |
| SEC-02 | Info | `src/server/auth/origins.ts:34-38,54-59` | A01 / A05, CWE-942 (overly permissive trusted origin); NFR-03 least privilege | On a Preview, `trustedOrigins` shrinks from three origins to two: the branch alias and the deployment URL. The Production alias is public and, per the ADR amendment, not covered by Vercel Authentication (D-031), so it is no longer trusted. | Less room for a cross-origin request from a host the team does not control once anything is deployed to Production. | None. Good change. |
| SEC-03 | Info | `src/server/auth/origins.ts:53-63`; `src/server/auth/auth.ts:35-46,114` | A04, CWE-640 / CWE-644 (reset-link or Host-header poisoning) | `baseURL`, and therefore the mailed link (`auth.ts:114` → `fragmentLink`), is built only from deploy-time environment variables. Nothing reads `Host` or `X-Forwarded-Host`, so ADR option C stays rejected. The branch alias can only be changed by someone who can push a branch and trigger a deployment, which already means code execution on a Preview. | An attacker cannot steer a mailed link to their own host by changing request headers. | None. NUT-118 must keep the same source (`origins.baseURL` only), as D-093 (1) and ADR-002 Decision 4 already require. |
| SEC-04 | Info | `src/server/auth/origins.ts:43-46,58,63-64` | A05, CWE-636 (not failing securely); SEC-02 (NUT-17) | Fail-closed behaviour is kept. `toOrigin` is unchanged, so a malformed host is dropped and never repaired (the `origins.test.ts:103` table, and new row U4 at `origins.test.ts:147`). A Preview with no usable host trusts nothing (`origins.test.ts:62`, and new U3 at `origins.test.ts:139`, which now also covers the Production-only case). `secureCookies` (`origins.ts:64`) is a context line in the diff, unchanged: always `true` on a Preview. | None. | None. Edge note: with no usable host, a Preview's `baseURL` falls back to `http://localhost:3000`. Better Auth's HTTP router is not mounted (`auth.ts:22-25`), and the token travels in the fragment, so this dead link has no reachable security effect (architecture §8, the "No new log line…" bullet). On Vercel, `VERCEL_URL` is always set. |
| SEC-05 | Info | `src/server/auth/origins.test.ts:33,49`; `tests/acceptance/nut-17/ac2-ac3-ac4-rules.test.ts:359`; `tests/acceptance/nut-17/ac1-ac9-integration.test.ts:787` | Test integrity (lean-delivery §1: tests never weakened) | The four deliberate changes are exactly those listed in architecture §8 item 2. (1) The `:33` test keeps its "no localhost" and `secureCookies === true` assertions; only the expected Production origin and `baseURL` change. (2) The `:49` test is a rename; its assertions are unchanged. (3) The AC9-06 test keeps its `secureCookies` assertion and adds a negative assertion that the Production host appears nowhere in the output. (4) The AC9-01 test keeps every cookie assertion (`__Secure-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age`, no `Domain`). The switch to `VERCEL_BRANCH_URL` still gives an https instance under `APP_ENV=ci`, because `HOST_ORDER.ci` starts with `"branch"`. It cannot pass by accident: if the https path were lost, the `__Secure-` assertion would fail. | No weakening. New rows U1 to U6 and I1 to I4 add ten negative `prod-p1` checks, and I3 proves the mailed token still verifies end to end. | None. |
| SEC-06 | Info | `src/server/auth/origins.ts:35-36`; `src/server/config/env-schema.ts:121-123` | A05 | Unchanged from before the fix: on `local` and `ci`, a branch or deployment host in the environment becomes the https `baseURL` and is trusted next to localhost (U5 asserts this). On a real Vercel deployment, `local` and `ci` are refused at boot (`isVercelDeployment` + `isHostedEnv`, NUT-98 SEC-02), so only a developer's own environment can reach this path. | No exposure to other people. | None for this PR. The HS-4 story converts these rows (architecture §9.5 item 1). |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`src/server/config/env-schema.ts:100-101`)
```ts
    // Set by Vercel on every deployment (host names without a scheme). They build the trusted origins
    // and the cookie scheme (src/server/auth/origins.ts); absent on a developer machine and in CI.
```
**Suggested**
```ts
    // Set by Vercel on every deployment (host names without a scheme); absent on a developer machine
    // and in CI. `VERCEL_BRANCH_URL`, then `VERCEL_URL`, build the trusted origins, the auth base URL
    // and the cookie scheme (src/server/auth/origins.ts). `VERCEL_PROJECT_PRODUCTION_URL` is read by
    // no v1.0 environment (ADR-002 amendment 2027-01-01, DEF-050): never build a link from it.
```

### Hosted check still open (not a finding)
The local tests prove the host order with placeholder hosts. They cannot prove which host Vercel puts in `VERCEL_BRANCH_URL` on the fork's `master` Preview. That proof remains P-13, done by Santhosh after the single fork sync (C131, D-093 (2)): the mailed link's host must be the Preview's branch alias, and the link must sit behind Vercel Authentication.
</details>

## Issues for other roles
- **developer / NUT-118 (scrum-master, DoR):** the reset-link builder must take its origin from `origins.baseURL` only and carry rows I1 to I4 for the reset path (D-093 (1)). SEC-01's comment fix helps with this; doing it in NUT-118 at the latest is recommended.
- **reviewer-standards:** SEC-01 is also a comment-accuracy item. Report it once in the consolidated list.
- **solution-architect:** no design gap found. The amendment's option analysis (A chosen, C rejected for the poisoning class) is sound from a security view.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Blocker 0, Critical 0, Major 0, Minor 1 (SEC-01), Info 5 (SEC-02 to SEC-06)
- Artefacts written/updated: `docs/06-reviews/NUT-264/security.md`
- Jira / GitHub updates: NUT-264 summary comment; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (hosted proof stays P-13 / C131)
- Recommended next agent: orchestrator. Consolidate with the other three reviews and QA; SEC-01 is optional for the fix list.
- Tooling gaps: gitleaks, trufflehog and semgrep are not installed (grep and manual review used instead)
