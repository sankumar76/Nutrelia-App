# Review Report — NUT-11 (STORY-01.01) — Performance

> **DRAFT - paused, review incomplete.** The review was stopped on request of the orchestrating session before the checks listed under "Not yet reviewed" were run. Findings below are from reading the diff and one measured CI run; items marked *estimate* were not measured. Nothing was posted to Jira or GitHub.

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 (incomplete) |
| Base…branch | `master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | 74bd5f59ada08b998993bc726780bc5daccb0dc9 |
| Date | 2026-12-03 |
| **Verdict** | **APPROVE WITH COMMENTS (provisional, pending the unchecked items below)** |

## Summary
The story adds no database access, no client JavaScript beyond React and next-intl, and no loops over data, so there is no algorithmic or memory risk. The per-request cost of `src/proxy.ts` is small by inspection (a UUID, a base64 string, a few string joins, a header copy). The main performance consequences are structural: `await connection()` in the root layout makes every page dynamic, and the CI pipeline does not yet deliver all the RISK-014 / issue #3 mitigations (no Playwright browser cache). No Blocker, Critical or Major finding so far.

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
| Diff read | `git diff --stat origin/master...74bd5f5`; `git show 74bd5f5:<file>` for proxy, security-headers, layout, page, instrumentation, ci.yml, dependabot.yml, playwright.config.ts, package.json | 36 files, 11,326 additions; no DB code |
| CI timings, measured | `gh run view 47157209776 --json jobs` (head `74bd5f5`, PR run, warm npm cache) | security about 24 s, quality about 33 s, e2e about 94 s (Playwright install 50 s, `npm ci` 11 s, build 5 s, tests 7 s). Billed per job rounded up: about 1 + 1 + 2 = **4 minutes per PR run** |
| NFR and architecture read | PRD §5 NFR-01, NFR-11, NFR-12; architecture §7, §9.2, §9.4, §15; issue #3 | see NFR impact table |
| Micro-benchmark of the proxy, `next start` TTFB, Next 16 / next-intl documentation check | not run | see "Not yet reviewed" |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `.github/workflows/ci.yml` e2e job, step "Install Playwright browsers" | RISK-014, issue #3, AC-2 | Playwright browsers are downloaded and `apt` dependencies installed on every run. Issue #3 lists "Playwright browser caching" as a mitigation; `cache: npm` is the only cache in the file. | **Measured:** the install is 50 s of the 94 s e2e job, so it moves the job from 2 billed minutes to about 1. The push to `master` installs Firefox and WebKit as well, which is larger (estimate: about 2x the download and apt work). About 25% of the billed minutes of a PR run (1 of 4). | Cache `~/.cache/ms-playwright` with `actions/cache` keyed on the Playwright version from `package-lock.json`. On a hit run `npx playwright install-deps <browsers>` only; on a miss run `install --with-deps`. |
| PRF-02 | Minor | `.github/dependabot.yml:1-14` | RISK-014, issue #3 | Weekly updates with no `groups` for npm and weekly for GitHub Actions, up to 5 open PRs per ecosystem. Dependencies are exact-pinned, so every minor and patch release opens its own PR, and each PR runs the full pipeline. | *Estimate:* up to 10 PRs per week x 4 billed minutes = 40 min per week, about 170 min per month (about 8% of the 2,000-minute allowance), on top of story runs. | Add `groups` (minor and patch together) for npm, and a monthly interval for `github-actions`; keep security updates ungrouped. |
| PRF-03 | Info | `src/proxy.ts:28-37` (matcher) | NFR-01, NFR-12 | The matcher excludes only `_next/static`, `_next/image` and `favicon.ico`. There is no `public/` folder today, so nothing is affected now. Later stories add files served from `public/` (icons, web manifest, `robots.txt`, a service worker for PWA-02), and each of those requests would run the proxy. Prefetch requests are correctly excluded by the `missing` rule. | None today. Each future `public/` request adds one proxy invocation (Vercel function CPU, counted by the NFR-12 "Active CPU above 3 h" trigger). | When the first `public/` file lands (STORY-01.04 or the PWA story), extend the exclusion to cover file extensions or the specific paths. The security reviewer should confirm that a directly opened SVG without CSP is acceptable. |
| PRF-04 | Minor | `src/app/layout.tsx:12-13` | NFR-01, NFR-12; architecture §7 NFR-01 tactic | `await connection()` in the **root layout** makes every route dynamic, including public pages that could be static (sign-in, privacy, attributions, 404). This is the documented cost of a per-request CSP nonce, because a nonce cannot be applied to prerendered HTML. HTML is never cached at the CDN; every page view and every unknown URL is a function invocation, and TTFB includes function start-up. The Diary is user-specific and dynamic anyway, so its LCP budget is not newly affected. | *Estimate, not measured:* warm render of a small page 5 to 20 ms of CPU; a cold start adds a few hundred ms. At 50 DAU x 20 views = 1,000 views per day x 20 ms is about 10 min of CPU per month, far below the 3 h Vercel trigger. The real exposure is the verification gap: NFR-01 is measured with Lighthouse on a **local** build (architecture §9.2), which cannot show the CDN-versus-function difference. Architecture §7 does not mention this trade-off. | (1) Record the decision in architecture §7 / an ADR note (owner: solution-architect). (2) Add a TTFB assertion for Log in and a 404 to the `nfr.yml` run. (3) If a public page later misses its budget, move `connection()` into the route-group layouts that need it and use Next's SRI support for static pages instead of a nonce. |
| PRF-05 | Info | `src/proxy.ts:11-24` | NFR-01, NFR-13 | The proxy is I/O-free today, which is right. Later stories add the request ID (STORY-01.08) and the auth redirect (STORY-02.01) to the same file. A session lookup in the proxy would put a database call on every page request. | None now. A Neon query at about 3 to 10 ms per request, plus cold-database wake-ups, would affect every route. | Keep the proxy limited to header and cookie-presence checks; validate sessions in server guards. Re-review the proxy when those stories land. |
| PRF-06 | Info | `.github/workflows/ci.yml:10-18`, `:59-62` | RISK-014 | (a) `cancel-in-progress: true` also applies to pushes to `master`, so a second merge cancels the in-flight three-browser run of the previous commit; the cross-browser result for that commit is then never produced. (b) The `security` job calls `setup-node` with `cache: npm` but never runs `npm ci`, which restores a cache nobody uses. (c) `quality` runs `prettier --check .` and then `npm run lint`, which runs it again; `prisma generate` also runs in `build`. Each costs about a second or less (measured steps of 0 to 1 s). | (a) is a signal-coverage issue more than a cost. (b) and (c) are under 5 s per run. | (a) Use `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` (cross-reference reviewer-quality). (b) Drop `cache: npm` from `security`. (c) Optional. |

<details><summary>Detailed notes</summary>

### Billing model used for CI estimates
GitHub bills each job separately, rounded up to the next minute. Measured PR run on `74bd5f5` (3 jobs): about 4 billed minutes. With about 250 PR-run pushes across about 80 stories (issue #3 assumes "3+ runs each") that is roughly 1,000 minutes, plus a heavier run per merge to `master`, `backup.yml` (about 124 min per month, architecture §9.7) and `nfr.yml` (about 15 min per dispatch). This is inside 2,000 but not by a wide margin once Dependabot (PRF-02) and growth of the test suite are included; the 1,500-minute checkpoint in issue #3 stays relevant. Timings come from a single warm run, so treat the totals as estimates. The jobs will lengthen once STORY-01.02 adds the Postgres service container and the migration drift check.

### Good practice observed
`pull_request` plus `push: [master]` only (no duplicate runs for a PR branch), `paths-ignore: docs/**`, per-ref concurrency, `timeout-minutes` on every job (caps a runaway job), Chromium-only e2e on PRs, `needs: quality` so e2e is skipped on a failed quality job, artifacts uploaded only on failure with 7-day retention, proxy skips prefetch requests, static assets keep their immutable caching, env validation runs once at boot.
</details>

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP p75 <= 2.0 s; local search p95 <= 300 ms) | Low now. Public pages lose CDN caching; the local-build measurement cannot show it. | PRF-03, PRF-04, PRF-05 |
| NFR-11 (parse and match latency) | None (no code in this story) | - |
| NFR-12 (Vercel Active CPU > 3 h trigger, free tiers) | Low (estimate 10 min of CPU per month at 50 DAU) | PRF-03, PRF-04 |
| NFR-13 (observability) | None; request ID and logging arrive in STORY-01.08 | PRF-05 (forward-looking) |
| RISK-014 / issue #3 (Actions minutes, 2,000 per month) | Medium-low. About 4 billed minutes per PR run today; mitigation list not fully delivered. | PRF-01, PRF-02, PRF-06 |
| Coding standards §7 (initial JS <= 200 KB gzipped per route, LCP <= 2.5 s) | None measured; bundle contains only React, Next and next-intl | - |

## Not yet reviewed (review stopped early)
1. **Proxy cost measurement.** A micro-benchmark of `createNonce` plus `buildSecurityHeaders` (copy `src/lib/security-headers.ts` to the scratchpad and run it with Node 24), to replace the "negligible" estimate with a number.
2. **TTFB comparison** of `/`, a 404 and a static asset on a production build (a `.next` build and `node_modules` exist in the main checkout; run on a scratch copy so no repository file is touched).
3. **Next 16 documentation check** (context7): proxy runtime on Vercel (Node.js, not edge), and whether the `matcher` and prefetch `missing` rules in `proxy.ts` match the documented pattern.
4. **next-intl message payload.** Confirm whether `NextIntlClientProvider` in the root layout sends the whole `en.json` to the client by default in v4. If so, with the app's full string set (NFR-10, an estimated 30 to 80 KB raw, 8 to 20 KB gzipped) this would add to every uncacheable HTML response. Would be raised as a Minor, with a fix of passing a message subset per route.
5. **Branch protection** (`gh api repos/sankumar76/Nutrelia-App/branches/master/protection`): if `quality`, `e2e` and `security` are required checks, a docs-only PR skipped by `paths-ignore` can stay pending and block the docs-auto merge. This is a process point for the orchestrator, but it follows from AC-2.
6. **Broader `paths-ignore`** (`**.md`, `.claude/**`) so agent-definition or README-only PRs do not run CI; to be weighed against item 5.

## Previous Findings (re-review only)
None (round 1).

## Hand-off
- Status: PARTIAL (paused on request; draft written, items above not reviewed)
- Artefacts written/updated: `docs/06-reviews/NUT-11/performance.md` (draft)
- Jira / GitHub updates: none (instructed not to post)
- Open questions: none
- Risks raised: none new; PRF-01, PRF-02 and PRF-06 relate to existing RISK-014 / issue #3
- Recommended next agent: orchestrator — resume the performance review for the six unchecked items, or accept the provisional verdict, then consolidate. Issues for other roles: solution-architect (record the all-dynamic rendering trade-off, PRF-04); reviewer-quality (PRF-06a).
