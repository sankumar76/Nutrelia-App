# Review Report — NUT-11 (STORY-01.01) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 (complete) |
| Base…branch | `master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | 74bd5f59ada08b998993bc726780bc5daccb0dc9 (`fdeece5` only adds WIP docs) |
| Date | 2026-12-03 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The story adds no database access, no client JavaScript beyond React and next-intl, and no loops over data, so there is no algorithmic or memory risk. The per-request cost of `src/proxy.ts` is now measured at about 45 µs. The performance consequences are structural: `await connection()` in the root layout makes every page dynamic (PRF-04), `NextIntlClientProvider` will ship every message to the client as the string set grows (PRF-07), and the CI pipeline does not yet deliver all the RISK-014 / issue #3 mitigations (PRF-01, PRF-02). No Blocker, Critical or Major finding. All four Minor findings are cheap to fix and none blocks the story gate.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff --stat origin/master...74bd5f5`; `git show 74bd5f5:<file>` for proxy, security-headers, layout, page, i18n request, messages, instrumentation, ci.yml, dependabot.yml, playwright.config.ts, package.json | 36 files, 11,326 additions; no DB code |
| CI timings, measured | `gh run view 47157209776 --json jobs` (head `74bd5f5`, PR run, warm npm cache) | security about 24 s, quality about 33 s, e2e about 94 s (Playwright install 50 s, `npm ci` 11 s, build 5 s, tests 7 s). Billed per job rounded up: about 1 + 1 + 2 = **4 minutes per PR run** |
| Proxy micro-benchmark, measured | Node v24.19.0; `src/lib/security-headers.ts` from `74bd5f5` copied to the session scratchpad; per request: `createNonce` + `buildSecurityHeaders` + request `Headers` copy with 2 sets + 5 response header sets; 50k warm-up, 200k timed iterations | **45 µs per request** on a developer laptop. Excludes the `NextResponse.next` wrapper and Vercel invocation overhead, so a lower bound; still about 3 orders of magnitude below the page render cost |
| Next 16 docs (context7, `/vercel/next.js` v16.4.5 docs; project is on 16.5.0) | query: proxy matcher, `missing` prefetch headers, CSP nonce | The `matcher` with `missing: next-router-prefetch` and `purpose: prefetch` matches the documented CSP pattern. The nonce recipe (`crypto.randomUUID` base64, set on request and response) matches. The docs also state that a nonce "requires dynamic rendering for every page view". The returned snippets do not state which runtime the proxy uses; the code uses only `crypto.randomUUID` and `btoa`, which exist in both Node and edge runtimes, so the answer does not change the review |
| next-intl behaviour | context7 `/amannn/next-intl` plus reading `node_modules/next-intl/dist/esm/production/react-server/NextIntlClientProviderServer.js` (v4.16.3) | Confirmed: with no `messages` prop the server provider passes `await getMessages()` (all messages) to the client provider. Docs call this "reasonable for many apps" and describe `pick(...)` for a subset. Current `src/messages/en.json` is 374 bytes |
| Branch protection | `gh api repos/sankumar76/Nutrelia-App/branches/master/protection`; `.../rulesets` | `master` is **not protected** (HTTP 404) and no rulesets exist. No required checks, so `paths-ignore` cannot block a docs PR today |
| Not measured | `next start` TTFB of `/`, a 404 and a static asset | **Not run, by decision.** QA is running `npm run build` and e2e in parallel and rewrites `.next` in the main checkout, so a copy would be inconsistent; the instruction was also not to build. A localhost TTFB would not show the CDN-versus-function difference that matters here (PRF-04). Replaced by the recommended assertion in PRF-04 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `.github/workflows/ci.yml` e2e job, step "Install Playwright browsers" | RISK-014, issue #3, AC-2 | Playwright browsers are downloaded and `apt` dependencies installed on every run. Issue #3 lists "Playwright browser caching" as a mitigation; `cache: npm` is the only cache in the file. | **Measured:** the install is 50 s of the 94 s e2e job, so caching would move the job from 2 billed minutes to about 1. The push to `master` installs Firefox and WebKit as well (estimate: about 2x the download and apt work). About 25% of the billed minutes of a PR run (1 of 4). | Cache `~/.cache/ms-playwright` with `actions/cache` keyed on the Playwright version from `package-lock.json`. On a hit run `npx playwright install-deps <browsers>` only; on a miss run `install --with-deps`. |
| PRF-02 | Minor | `.github/dependabot.yml:1-14` | RISK-014, issue #3 | Weekly updates with no `groups` for npm and weekly for GitHub Actions, up to 5 open PRs per ecosystem. Dependencies are exact-pinned, so every minor and patch release opens its own PR, and each PR runs the full pipeline. | *Estimate:* up to 10 PRs per week x 4 billed minutes = 40 min per week, about 170 min per month (about 8% of the 2,000-minute allowance), on top of story runs. | Add `groups` (minor and patch together) for npm, and a monthly interval for `github-actions`; keep security updates ungrouped. |
| PRF-03 | Info | `src/proxy.ts:28-37` (matcher) | NFR-01, NFR-12 | The matcher excludes only `_next/static`, `_next/image` and `favicon.ico`, which is the documented pattern. There is no `public/` folder today, so nothing is affected now. Later stories add files served from `public/` (icons, web manifest, `robots.txt`, a service worker for PWA-02), and each of those requests would run the proxy. Prefetch requests are correctly excluded by the `missing` rule. | None today. Each future `public/` request adds one proxy invocation (about 45 µs of CPU measured, plus Vercel invocation cost, counted by the NFR-12 "Active CPU above 3 h" trigger). | When the first `public/` file lands (STORY-01.04 or the PWA story), extend the exclusion to cover file extensions or the specific paths. The security reviewer should confirm that a directly opened SVG without CSP is acceptable. |
| PRF-04 | Minor | `src/app/layout.tsx:12-13` | NFR-01, NFR-12; architecture §7 NFR-01 tactic | `await connection()` in the **root layout** makes every route dynamic, including public pages that could be static (sign-in, privacy, attributions, 404). This is the documented cost of a per-request CSP nonce (the Next.js CSP guide says so), because a nonce cannot be applied to prerendered HTML. HTML is never cached at the CDN; every page view and every unknown URL is a function invocation, and TTFB includes function start-up. The Diary is user-specific and dynamic anyway, so its LCP budget is not newly affected. | *Estimate, not measured:* warm render of a small page 5 to 20 ms of CPU; a cold start adds a few hundred ms. The proxy itself is measured at 45 µs and is not the cost. At 50 DAU x 20 views = 1,000 views per day x 20 ms is about 10 min of CPU per month, far below the 3 h Vercel trigger. The real exposure is the verification gap: NFR-01 is measured with Lighthouse on a **local** build (architecture §9.2), which cannot show the CDN-versus-function difference. Architecture §7 does not mention this trade-off. | (1) Record the decision in architecture §7 / an ADR note (owner: solution-architect). (2) Add a TTFB assertion for Log in and a 404 to the `nfr.yml` run against the Vercel preview. (3) If a public page later misses its budget, move `connection()` into the route-group layouts that need it and use Next's SRI support for static pages instead of a nonce. |
| PRF-05 | Info | `src/proxy.ts:11-24` | NFR-01, NFR-13 | The proxy is I/O-free today, which is right. Later stories add the request ID (STORY-01.08) and the auth redirect (STORY-02.01) to the same file. A session lookup in the proxy would put a database call on every page request. | None now. A Neon query at about 3 to 10 ms per request (estimate), plus cold-database wake-ups, would be about 100 times the measured proxy cost and would affect every route. | Keep the proxy limited to header and cookie-presence checks; validate sessions in server guards. Re-review the proxy when those stories land. |
| PRF-06 | Info | `.github/workflows/ci.yml:10-18`, `:59-62` | RISK-014 | (a) `cancel-in-progress: true` also applies to pushes to `master`, so a second merge cancels the in-flight three-browser run of the previous commit; the cross-browser result for that commit is then never produced. (b) The `security` job calls `setup-node` with `cache: npm` but never runs `npm ci`, which restores a cache nobody uses. (c) `quality` runs `prettier --check .` and then `npm run lint`, which runs it again; `prisma generate` also runs in `build`. Each costs about a second or less (measured steps of 0 to 1 s). | (a) is a signal-coverage issue more than a cost. (b) and (c) are under 5 s per run. | (a) Use `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` (cross-reference reviewer-quality). (b) Drop `cache: npm` from `security`. (c) Optional. |
| PRF-07 | Minor | `src/app/layout.tsx:19` (`<NextIntlClientProvider>` with no `messages` prop); `src/i18n/request.ts:7-10` | NFR-01, NFR-10, coding standards §7 (LCP, JS per route) | With no `messages` prop, next-intl 4.16.3 serialises **all** of `en.json` into every HTML/RSC response (confirmed in the provider source). Today that is 374 bytes, so there is no impact. NFR-10 puts every user-facing string in that one file, and the HTML is uncacheable (PRF-04), so the cost is paid on every page view and grows with each story. Also, no Client Component uses `useTranslations` yet, so the provider currently serves nothing. | *Estimate, not measured:* at the full string set 30 to 80 KB raw, 8 to 20 KB gzipped, added to every response on a 4G-class mobile link (about 1.6 Mbit/s effective, so about 40 to 100 ms of transfer) and re-parsed during hydration. That would consume a visible part of the LCP p75 <= 2.0 s budget (NFR-01) for text most routes never use on the client. | Decide the pattern now, while it is free: either remove the provider from the root layout until a Client Component needs it, or pass `messages={pick(messages, [...])}` per route group (next-intl docs, "selective messages"). Add the rule to the coding standards or story 01.04 Dev Context so later stories follow it. Owner: developer; rule owner: solution-architect. |
| PRF-08 | Info | `.github/workflows/ci.yml:7-12` (`paths-ignore`) | RISK-014, AC-2 | (a) `master` has no branch protection and no rulesets, so `paths-ignore: docs/**` cannot leave a required check pending today. If protection with required checks is added later (playbook §6.3, which recommends it), a docs-only PR would never run the required jobs and would stay unmergeable. (b) `.claude/**` is ignored by both ESLint (`globalIgnores`) and Prettier (`.prettierignore`) and is not part of the build, so a PR touching only agent definitions still runs 4 billed minutes for nothing. `**.md` must **not** be added: `README.md` is checked by `prettier --check .`. | (b) Small: agent-definition-only PRs are rare after Sprint 1. Saves about 4 minutes per such run. | (a) When branch protection is enabled, either keep the docs filter and use a single always-running "required" gate job, or drop `paths-ignore` for the required jobs (owner: orchestrator). (b) Add `.claude/**` to both `paths-ignore` lists if wanted; do not add `**.md`. |

<details><summary>Detailed notes</summary>

### Billing model used for CI estimates
GitHub bills each job separately, rounded up to the next minute. Measured PR run on `74bd5f5` (3 jobs): about 4 billed minutes. With about 250 PR-run pushes across about 80 stories (issue #3 assumes "3+ runs each") that is roughly 1,000 minutes, plus a heavier run per merge to `master`, `backup.yml` (about 124 min per month, architecture §9.7) and `nfr.yml` (about 15 min per dispatch). This is inside 2,000 but not by a wide margin once Dependabot (PRF-02) and growth of the test suite are included; the 1,500-minute checkpoint in issue #3 stays relevant. Timings come from a single warm run, so treat the totals as estimates. The jobs will lengthen once STORY-01.02 adds the Postgres service container and the migration drift check.

### Good practice observed
`pull_request` plus `push: [master]` only (no duplicate runs for a PR branch), `paths-ignore: docs/**`, per-ref concurrency, `timeout-minutes` on every job (caps a runaway job), Chromium-only e2e on PRs, `needs: quality` so e2e is skipped on a failed quality job, artifacts uploaded only on failure with 7-day retention, proxy skips prefetch requests, static assets keep their immutable caching, env validation runs once at boot, proxy is allocation-light and I/O-free (45 µs).
</details>

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP p75 <= 2.0 s; local search p95 <= 300 ms) | Low now. Public pages lose CDN caching and the local-build measurement cannot show it; the message payload would grow with the string set. | PRF-03, PRF-04, PRF-05, PRF-07 |
| NFR-10 (single locale, all strings in one file) | Low now (374 B); becomes a per-response cost if all messages go to the client | PRF-07 |
| NFR-11 (parse and match latency) | None (no code in this story) | - |
| NFR-12 (Vercel Active CPU > 3 h trigger, free tiers) | Low (estimate 10 min of CPU per month at 50 DAU; proxy 45 µs measured) | PRF-03, PRF-04 |
| NFR-13 (observability) | None; request ID and logging arrive in STORY-01.08 | PRF-05 (forward-looking) |
| RISK-014 / issue #3 (Actions minutes, 2,000 per month) | Medium-low. About 4 billed minutes per PR run today; mitigation list not fully delivered. | PRF-01, PRF-02, PRF-06, PRF-08 |
| Coding standards §7 (initial JS <= 200 KB gzipped per route, LCP <= 2.5 s) | None measured; bundle contains only React, Next and next-intl | PRF-07 (forward-looking) |

## Previous Findings (re-review only)
None (round 1).

## Issues for other roles
- solution-architect: record the all-dynamic rendering trade-off in architecture §7 (PRF-04); set the next-intl message-subset rule (PRF-07).
- reviewer-quality: PRF-06a (`cancel-in-progress` on `master` pushes).
- orchestrator: PRF-08a (branch protection and `paths-ignore` interplay).

## Hand-off
- Status: COMPLETE (Jira hand-off comment on NUT-11 posted; nothing posted to GitHub, summary style)
- Artefacts written/updated: `docs/06-reviews/NUT-11/performance.md` (final)
- Jira / GitHub updates: Jira comment on NUT-11 (hand-off, playbook §3.2); no GitHub post
- Open questions: none
- Risks raised: none new; PRF-01, PRF-02, PRF-06 and PRF-08 relate to existing RISK-014 / issue #3
- Recommended next agent: orchestrator — consolidate the four reviews. No performance finding needs to block the story gate; PRF-01, PRF-02 and PRF-07 are cheap to take into the developer's single fix pass, the rest can go to `tech-debt` issues.

**Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 4, Info 4.**

---

## Round 2 (e8a21ca)

| Field | Value |
|-------|-------|
| Review round | 2 (delta pass, B items in the performance area only) |
| Diff reviewed | `git diff 0a5117a..e8a21ca` (dependabot.yml, ci.yml, next.config.ts, src/proxy.ts, src/lib/security-headers.ts, src/app/layout.tsx, e2e/security-headers.spec.ts, package.json) |
| CI evidence | Run 47343314349 on `e8a21ca` (PR run, success), job logs and `gh api .../actions/caches` |
| Date | 2026-12-04 |
| **Verdict** | **APPROVE** (0 open Blocker, Critical, Major or Minor; 2 new Info) |

### Per-item status
| Item | Prior finding | Status | Evidence |
|------|---------------|--------|----------|
| B12 | PRF-02 | **Fixed** | `dependabot.yml`: npm gets `groups.minor-and-patch` (`update-types: [minor, patch]`), `github-actions` is `monthly`. Majors and security updates stay ungrouped, as intended. Estimate: npm minor and patch fall from up to 5 PRs per week to 1, and actions from weekly to monthly, so the Dependabot load drops from about 40 billed minutes per week (round-1 worst case) to about 4 to 8 per week plus majors. `cooldown: default-days: 5` (B11) delays PRs but does not add any. |
| B14 | PRF-01 | **Fixed, hit path not yet observed** | Cache step restores `~/.cache/ms-playwright`; key is `playwright-Linux-<version>-<all-browsers flag>`; version is read from `node_modules/@playwright/test/package.json`, so a bump invalidates it. Run 47343314349 was a **miss** by design (first run with the cache): `Cache not found for input keys: playwright-Linux-1.65.2-false`, took the `install --with-deps` branch, and saved 307 MB in the post step (4 s). The `CACHE_HIT=true` branch (`install-deps` only) has not run yet; **verify on the next push to PR #9** (expect `Cache restored from key: playwright-Linux-1.65.2-false` and an Install step of about 10 to 15 s). Savings are smaller than my round-1 figure: on this run the whole Install step took **21 s** (round 1 was 50 s), because `ubuntu-latest` is now Ubuntu 26.04 (`resolute`) with more packages preinstalled. Estimate: a hit saves the browser download, about 5 to 10 s, and the apt work stays. The e2e job took 61 s here (billed 2 min); a hit could bring it under 60 s (1 min), which would take a PR run from 4 to 3 billed minutes. That is an estimate, not a measurement. See PRF-09. |
| B15 (a) | PRF-06a | **Fixed** | `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`; the group is per `github.ref`, so PR refs still cancel superseded runs and in-flight `master` runs are protected. See PRF-10 for the remaining pending-run behaviour. |
| B15 (b) | PRF-06b | **Fixed** | `cache: npm` removed from `security`. The log of the `security` job shows no `npm cache is not found` line and no cache save; `setup-node` took 1 s and its post step 0 s. (`quality` and `e2e` keep the cache and `npm ci`, which is correct.) |
| B16 | PRF-07 | **Fixed** | `NextIntlClientProvider` and its import are removed; `src/` has no `"use client"`, `useTranslations`, `useLocale` or `useMessages`, so nothing consumed the provider. Server components use `getTranslations`, which needs no provider. The build still lists only `/` and `/_not-found` (both dynamic). Effect: no message payload in any response today, and the rule for adding it back with a picked subset is now recorded in architecture §10 (v1.0.2). The saving at today's 374 B is nil; the value is that the pattern is decided before the string set grows. |
| B10 (effect) | SEC-01 (perf side) | **No regression; small improvement** | Static headers now come from `next.config.ts` `headers()` on `/:path*`; the proxy only builds the nonce and CSP. Measured with the same micro-benchmark on both versions of `security-headers.ts` (Node v24.19.0, 50k warm-up, 300k timed, same process, other agents were running so absolute figures are noisy): round-1 version 91 to 103 µs, current version 56 to 68 µs per request, so about 35 to 45% less proxy work (round 1 measured 45 µs on an idle machine; compare only the ratio). Still about 3 orders of magnitude below the render cost. The matcher is unchanged, so `/_next/static` is still not invoked. The cost of the new headers is about 200 bytes per response (HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options), which HTTP/2 header compression reduces on repeat responses; they are applied by Next/Vercel route config, not by a function invocation. The new e2e test asserts the five headers on a built `/_next/static` script, and CI is green. |

### New findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-09 | Info | `.github/workflows/ci.yml:79` (cache key), `:57` (`E2E_ALL_BROWSERS`) | RISK-014, issue #3 | GitHub only lets a PR read caches saved on its own ref or on the default branch. Pushes to `master` run with `E2E_ALL_BROWSERS=true`, so they save `playwright-Linux-<v>-true`; PRs look up `...-false`, which master never saves. Evidence from `gh api .../actions/caches`: the only Playwright cache is `playwright-Linux-1.65.2-false` on `refs/pull/9/merge`, and the other PRs' node and gitleaks caches are stored per PR ref in the same way. Result: **the first run of every PR misses** and writes a new 307 MB cache; only later pushes to the same PR hit. | Estimate: with the issue-#3 assumption of 3 or more runs per story, about 2 of 3 PR runs benefit, not all. Each PR ref also stores about 540 MB (node 230 MB plus Playwright 307 MB). Repo cache use is 488 MB of the 10 GB limit now; about 18 PR refs fill it, after which least-recently-used entries are evicted, which is harmless for closed PRs. No regression: a miss costs the old install plus a 4 s save. | Optional. Either (a) add `restore-keys: playwright-${{ runner.os }}-<version>-` so a PR can start from master's all-browsers cache (`install --with-deps` skips browsers that are already present; the larger restore may cost as much as it saves, so measure first), or (b) accept the first-run miss and note it in architecture §9.2. Do nothing if run counts stay low. |
| PRF-10 | Info | `.github/workflows/ci.yml:16` | RISK-014, G6 signal coverage | `cancel-in-progress: false` protects the run that is already in flight, but a concurrency group still holds only one pending run: if three merges land while the first run is going, the middle commit's run is cancelled while pending. Cross-browser coverage per merged commit is therefore not guaranteed during bursts. | Low: a master run takes about 3 to 6 minutes and story merges are far apart, so overlapping merges are rare. Cost of the alternative is small too. | None needed now. If it matters later, add the commit SHA to the group name for `push` events (`ci-${{ github.workflow }}-${{ github.event_name == 'push' && github.sha || github.ref }}`) so every master commit gets a run. Note this raises minutes in bursts. |

### Checks run (round 2)
| Check | Command / source | Result |
|-------|------------------|--------|
| Fix diff read | `git diff 0a5117a..e8a21ca -- <files above>` | As summarised in the table above |
| CI run, cache behaviour | `gh run view 47343314349 --json jobs`, `--log` (e2e Cache and Install steps; security `setup-node`), `gh api repos/sankumar76/Nutrelia-App/actions/caches` and `.../actions/cache/usage` | e2e 61 s (billed 2 min), quality 49 s, security 26 s: **4 billed minutes**, same as round 1. Playwright cache miss then save (307 MB). Cache usage 488 MB, 7 entries. Security job has no npm cache activity |
| Proxy micro-benchmark | Node v24.19.0, `security-headers.ts` from `74bd5f5` and `e8a21ca` copied to the session scratchpad, 3 runs | Round-1 version 91 to 103 µs, current 56 to 68 µs per request (noisy machine; ratio is the finding) |
| Provider removal | `grep` for `useTranslations`, `NextIntlClientProvider`, `use client`, `useLocale`, `useMessages` in `src/` | No consumer left |
| Not measured | Warm-hit run of the Playwright cache; `Cache-Control: immutable` on a static asset after the `headers()` change | **Hit path:** no second run of `e8a21ca` exists yet. **Cache-Control:** no test asserts it, and I did not build (QA owns `.next`); the config adds no `Cache-Control` entry and Next sets that header on `/_next/static` itself, so I expect it to be unchanged. Add `expect(headers["cache-control"]).toContain("immutable")` to the new asset test in `e2e/security-headers.spec.ts` if you want it pinned (optional) |

### NFR impact (round 2)
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (LCP, search) | Low. Messages no longer ride on every response; the rendering trade-off is recorded (architecture §7), warm-TTFB step planned for the S2 review package. | PRF-04 (accepted, C), PRF-07 (fixed) |
| NFR-03 / NFR-12 (CPU) | None. Proxy work down about 35 to 45%; static headers add no invocations. | - |
| RISK-014 / issue #3 (Actions minutes) | Low. Dependabot load cut; Playwright cache in place but first run per PR misses and the hit saving is smaller than first estimated. 4 billed minutes per PR run today, possibly 3 on cache hits. | PRF-09, PRF-10 |

### Previous findings
| ID | Status |
|----|--------|
| PRF-01 | Fixed (B14); hit path to be confirmed on the next PR #9 push |
| PRF-02 | Fixed (B12) |
| PRF-03 | Info, unchanged (no `public/` folder yet) |
| PRF-04 | Accepted, recorded in architecture §7 (C) |
| PRF-05 | Info, unchanged |
| PRF-06 | (a) and (b) fixed (B15); (c) optional, not taken |
| PRF-07 | Fixed (B16); rule in architecture §10 |
| PRF-08 | Info; deferred to branch-protection work (architecture §9.2) |

### Issues for other roles
- developer (optional): the `cache-control` assertion above; PRF-09 option (a) only if run counts rise.
- orchestrator: after the next push to PR #9, glance at the e2e Install step to confirm the cache hit (about 10 to 15 s).

### Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-11/performance.md` (Round 2 section appended; not committed)
- Jira / GitHub updates: Jira hand-off comment on NUT-11; nothing posted to GitHub (summary style)
- Open questions: none
- Risks raised: none new; PRF-09 and PRF-10 relate to existing RISK-014 / issue #3
- Recommended next agent: orchestrator, to consolidate the round-2 reviews

**Round 2 verdict: APPROVE. Open: Blocker 0, Critical 0, Major 0, Minor 0, Info 2 new (PRF-09, PRF-10), plus the unchanged Info PRF-03, PRF-05, PRF-08.**
