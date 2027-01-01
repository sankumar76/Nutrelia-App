# Review Report — NUT-264 (DEF-050) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master (66d211c)...fix/NUT-264-preview-link-origin` (PR #184) |
| Commit reviewed | `6e7a3458b08b0b095e6d37c80ef0f9523db6ee1c` |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix does what the ADR-002 amendment of 2027-01-01 and architecture §8 "Auth base URL and link origin" rule, in
every v1.0 environment. `buildAuthOrigins` no longer reads `vercelProjectProductionUrl`. The host order is an
exhaustive `Readonly<Record<AppEnv, …>>` map, and `auth.ts` and the link builder are unchanged. Rows U1 to U6 and
I1 to I4 are all present, with one distinct placeholder per variable and a row for each chosen variable being
absent. All four deliberate test changes match §8 item 2, and none makes a test weaker. There are three Minor
findings and no Blocker, Critical or Major findings. The Minor findings are a partial absence assertion in the
integration rows, no test for an empty branch alias, and a stale `env-schema.ts` comment.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff origin/master...origin/fix/NUT-264-preview-link-origin` | 6 files, +251 / −11, as the PR lists |
| Head and CI | `gh pr view 184` | head `6e7a345`; quality, security, e2e chromium 1/2 and 2/2 all SUCCESS |
| Other readers of the variables | `grep VERCEL_URL\|VERCEL_BRANCH_URL\|VERCEL_PROJECT_PRODUCTION_URL` (code, excluding docs) | Only `auth.ts:37-39` (the one mapping) and `env-schema.ts:108-110`. No other reader, as §8 requires |
| Link sink | `auth.ts:114` → `buildVerificationMail({ baseUrl: origins.baseURL })` | The only origin source for the mail link (ADR amendment item 4) |
| Vitest isolation | `vitest.config.ts` | default `isolate: true`, so the first I-row `describe` gets a fresh `getAuth()` without an explicit `resetModules` |
| Unit / integration tests | not re-run by the reviewer | The brief allows no heavy runs. I relied on the G5 evidence in the PR Dev Record (`npm test` 6714 passed, 0 failed; red run 12 failed before the fix, showing `prod-p1` in the outbox link) and PR CI 4/4 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `tests/integration/preview-link-origin.test.ts:76` | Arch §13 "Hosted-only variables" ("…and that the others appear nowhere in it") | `linkedToken` checks only that `prod-p1` is absent. In I1 and I2 the mail is never checked for `deploy-p1`, and in I4 it is never checked for `branch-p1`. The anchored link-line regex proves the host of the link, but not that the other host appears nowhere in the subject or body. The rows meet the §8 row table, which asks only for "no `prod-p1`". The stricter §13 wording is met only in part. | A later change to the mail copy could add a second link or a line such as "sent from …" on the deployment host, and I1 and I2 would still pass. The real risk today is low, because the copy has a single `{link}`. | Pass the hosts that must be absent: `linkedToken(mail, host, absent: readonly string[])` and assert `not.toContain` for each. I1 and I2 get `["prod-p1", "deploy-p1"]`, and I4 gets `["prod-p1", "branch-p1"]`. |
| QLT-02 | Minor | `src/server/auth/origins.test.ts:147` (U4 block); `tests/acceptance/nut-17/ac2-ac3-ac4-rules.test.ts:375` | Edge cases (empty values); §8 "a host is used only if `toOrigin` accepts it" | No test sets `vercelBranchUrl` to `""` or whitespace next to a valid `vercelUrl`. A branch alias can plausibly be set but empty. The shared `toOrigin` handles it (covered for `vercelUrl` by the `it.each` at `:93-105`), but the fall-through from branch to deployment on an empty value is not asserted. Also, the fix quietly changes what AC9-06 "drops empty, missing, duplicate and malformed values" proves. Its empty value sits on `vercelProjectProductionUrl`, which nothing reads now, so the "empty" part no longer exercises a variable that is read. | If a later change stopped `toOrigin` from dropping an empty branch alias (for example a pre-normalisation step added only for branch values), no test would fail. The first-host rule would then rest on an input the tests never exercise. | Add `it.each(["", "   "])("U4b an empty branch alias %j falls back to the deployment URL", …)`, with `baseURL` `DEPLOY_ORIGIN` and `trustedOrigins` `[DEPLOY_ORIGIN]`. Optionally, in AC9-06, add a second call with `vercelBranchUrl: ""`. |
| QLT-03 | Minor | `src/server/config/env-schema.ts:100-101` | Maintainability (comments state intent); ADR-002 amendment item 1 | The comment "Set by Vercel on every deployment … They build the trusted origins and the cookie scheme" is now wrong twice over. `VERCEL_PROJECT_PRODUCTION_URL` builds nothing in v1.0, and `VERCEL_BRANCH_URL` is not set on every deployment (the ADR amendment, option B, says it is set only for a Git branch URL). The developer noted it and left it for the HS-4 story. | The next reader of the schema is told the Production alias takes part in trusted origins, which is exactly the assumption that caused DEF-050. It is cheap to fix now. | `// Set by Vercel (host names without a scheme; VERCEL_BRANCH_URL only for a Git branch). VERCEL_URL and` / `// VERCEL_BRANCH_URL build the origins (src/server/auth/origins.ts); VERCEL_PROJECT_PRODUCTION_URL is not` / `// read in v1.0 (ADR-002 amendment 2027-01-01). Absent on a developer machine and in CI.` Do it in this PR, or track it as a follow-up with the HS-4 story. Either is acceptable to me. |
| QLT-04 | Info | `src/server/auth/origins.ts:58`, `:64` | ADR amendment item 3; arch §9.5 HS-4 lift item 1 | The localhost line (`appEnv === "preview" ? [] : LOCAL_ORIGINS`) and the `secureCookies` line are not driven by the exhaustive map. A future `production` row would compile and still get both localhost origins and an https-derived `secureCookies`. | None in v1.0. §8 explicitly keeps these two lines as they are and gives the conversion to the HS-4 story (checklist items 1 and 5). | None now. The HS-4 story should turn both into `Record<AppEnv, …>` entries as well. |
| QLT-05 | Info | `tests/integration/preview-link-origin.test.ts:105-130` | Test determinism | I1, I2 and I3 share one account created in `beforeAll` and depend on declaration order. I1 asserts exactly one mail, so it must run before I2 adds the second. Vitest runs them in order (no `sequence.shuffle`), so this is deterministic today. | It would break only if shuffling were turned on, or if I1 were run after I2 under a `-t` filter. | Acceptable as it is. Optionally, I1 could assert `mails[0]` instead of the length. |
| QLT-06 | Info | `src/server/auth/origins.ts:34-38`, `:54-57` | Design | Good practice: the map is exhaustive by type (adding `production` to `APP_ENVS` fails to compile until its row exists), and `hosts[source]` is keyed by the same union, so a new source also fails until it is mapped. The unit rows assert every output field by exact equality, so no other host can leak in. The red run reproduced the defect before the change. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current**
```ts
function linkedToken(mail: { subject: string; bodyText: string } | undefined, host: string): string {
  expect(`${mail?.subject ?? ""}\n${mail?.bodyText ?? ""}`).not.toContain("prod-p1");
```
**Suggested**
```ts
function linkedToken(
  mail: { subject: string; bodyText: string } | undefined,
  host: string,
  absent: readonly string[],
): string {
  const text = `${mail?.subject ?? ""}\n${mail?.bodyText ?? ""}`;
  for (const other of absent) expect(text, `no ${other}`).not.toContain(other);
  ...
}
// I1/I2: linkedToken(m, VERCEL_ENVIRONMENT.VERCEL_BRANCH_URL, ["prod-p1", "deploy-p1"])
// I4:    linkedToken(m, VERCEL_ENVIRONMENT.VERCEL_URL, ["prod-p1", "branch-p1"])
```
This test would catch it: I1 with a body that carries a second line on `deploy-p1.example.test`.

### QLT-02
**Suggested**
```ts
it.each(["", "   "])("U4b an empty branch alias %j falls back to the deployment URL", (branch) => {
  const origins = buildAuthOrigins({ appEnv: "preview", ...ALL_HOSTS, vercelBranchUrl: branch });
  expect(origins.baseURL).toBe(DEPLOY_ORIGIN);
  expect(origins.trustedOrigins).toEqual([DEPLOY_ORIGIN]);
  expect(JSON.stringify(origins)).not.toContain("prod-p1");
});
```
</details>

## Reviewer-specific tables

### AC conformance (DEF-050 local test condition, ADR-002 amendment 2027-01-01, architecture §8)
| AC / rule | Implemented in | Tested by | Result |
|-----------|----------------|-----------|--------|
| DEF-050 cond. 1: `baseURL` is the branch or deployment host, never Production | `origins.ts:34-38`, `:54-63` | U1, U2, U4, U5; AC9-06 (changed) | Pass |
| DEF-050 cond. 2: sign-up and resend links are on the Preview host, and the token verifies | `origins.ts` → `auth.ts:44`, `:114` (unchanged) → `verification-mail.ts:27` | I1, I2, I3, I4 | Pass (see QLT-01 on the absence assertions) |
| DEF-050 cond. 3: no branch and no deployment host still never names Production | `origins.ts:63` (localhost fallback) | U3, U6 | Pass |
| ADR item 1: no v1.0 env reads the Production variable; order is branch, then deployment; localhost fallback; localhost only outside `preview`; `secureCookies` unchanged | `origins.ts:54-64` | U1-U6; existing SEC-02 and fail-closed tests | Pass |
| ADR item 2: exhaustive `Readonly<Record<AppEnv, readonly ("branch" \| "deployment")[]>>`, every row `["branch","deployment"]` | `origins.ts:34-38` | Enforced by `tsc` (compile-time); U5 runs every `APP_ENVS` value | Pass |
| ADR item 4: every mail link takes its origin from `origins.baseURL` only; only `auth.ts` maps the variables | `auth.ts:36-40`, `:114` | grep (Checks Run); I1-I4 | Pass |
| ADR item 5: link path and token format unchanged | `VERIFY_EMAIL_PATH`, `fragmentLink` untouched | I-row link regex `/verify-email#token=<jwt>`; I3 verifies | Pass |
| §8: doc comments on `OriginInput.vercelProjectProductionUrl`, the line-49 comment and `verification-mail.ts` `baseUrl` | `origins.ts:10-13`, `:61-62`; `verification-mail.ts:12-15` | — | Pass (text matches the ruling) |
| §13 Hosted-only variables: a distinct placeholder per variable, a fixed fake for the others, and a row with the chosen variable absent | `origins.test.ts:14-21` (3 distinct hosts); integration `:36-45` (3 hosts plus `VERCEL=1`, `VERCEL_ENV=preview`) | Branch absent: U2, U4, I4. Deployment absent too: U3, U6 | Pass. No row is missing, so the Major rule does not apply. The "appear nowhere" assertion is partial (QLT-01) |

### Test rows U1-U6 and I1-I4 against the §8 table
| Row | Present | Matches the pass criteria |
|-----|---------|---------------------------|
| U1 | `origins.test.ts:120` | `baseURL`, exact `trustedOrigins`, `secureCookies` true, no `prod-p1`: yes |
| U2 | `:128` | yes |
| U3 | `:139` | `baseURL` localhost, `[]`, Secure true, no `prod-p1`: yes |
| U4 | `:147` | malformed `branch p1.example.test`, then as U2: yes |
| U5 | `:158` (`it.each(APP_ENVS)`) | branch `baseURL`; local and ci get branch, deploy and both localhost origins; preview gets branch and deploy; no `prod-p1`: yes |
| U6 | `:165` (local, ci) | localhost, both local origins, Secure false: yes (also no `prod-p1`) |
| I1 | `preview-link-origin.test.ts:105` | preview, all three set, fresh module registry, synthetic `@example.test` address, `after()` flushed, anchored link regex, no `prod-p1`: yes |
| I2 | `:110` | second row, same pattern, different token (time moved 2 s for the JWT `iat`), no `prod-p1`: yes |
| I3 | `:125` | `verifyEmailAction` OK, `emailVerified` true: yes |
| I4 | `:133-149` | `resetModules` and `VERCEL_BRANCH_URL` stubbed to `undefined`, link on `deploy-p1`: yes |

### The four deliberate test changes (§8 item 2)
| # | Test | Change | Weaker? |
|---|------|--------|---------|
| 1 | `origins.test.ts:33` "on a preview trusts the deployment's own https origins…" | Production origin dropped from the exact `trustedOrigins`; `baseURL` becomes the branch alias; inputs and the localhost and Secure assertions unchanged | No. Exact `toEqual` and `toBe` still pin the whole output, so the Production host is provably absent |
| 2 | `origins.test.ts:49` "falls back from the …" | Title only (the old title named a Production step its body never tested); assertions identical to base | No |
| 3 | `ac2-ac3-ac4-rules.test.ts:359` AC9-06 | Two origins, branch `baseURL`, plus a new `not.toContain(vercelProjectProductionUrl)` | No, it is stronger |
| 4 | `ac1-ac9-integration.test.ts:787` AC9-01 | Stub `VERCEL_BRANCH_URL` instead of the Production variable; same value; `APP_ENV=ci` → https `baseURL` → same `__Secure-` and Secure assertions | No. It keeps the https instance by the only route v1.0 still allows. A test that sets one variable for a cookie property does not need to meet §13, because U1-U6 and I1-I4 carry that rule for `origins.ts` and `auth.ts` |

### Edge cases checked
| Case | Handling | Evidence |
|------|----------|----------|
| Malformed host (space, scheme, path, comma, wildcard, `-bad`, `a..b`) | dropped by `toOrigin`, never repaired | U4 (branch); `origins.test.ts:93-110` (deployment) |
| Empty or whitespace value | dropped by `toOrigin` (`""` fails `HOST`) | deployment: `:101-102`. Branch: not asserted (QLT-02) |
| Duplicate origins (branch = deployment, case or whitespace variants) | lower-case and trim, then `Set` | `origins.test.ts:78-91` |
| Production only | fail closed: `[]` on preview, localhost on local and ci | U3, U6 |
| No host at all on a preview | localhost `baseURL`, Secure true, `[]` | `origins.test.ts:62-76` (unchanged) |

## Previous Findings (re-review only)
None. This is round 1.

## Issues for other roles
- developer: QLT-01 to QLT-03 are optional before merge (Minor). If QLT-03 is deferred, add it to the HS-4 story's notes.
- qa-engineer: list U1-U6 and I1-I4 in the DEF-050 test cases as §13 requires. The hosted proof stays P-13 for Santhosh after the one sync (C131).
