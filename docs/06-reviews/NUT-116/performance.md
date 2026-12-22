# Review Report — NUT-116 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-116-observability-core` (PR #125) |
| Commit reviewed | e4a10a6 (bundle figures from the developer's build of merge head c2ed692; e4a10a6 changes one test file only) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The client bundle is untouched. `@sentry/nextjs` is in no client chunk. Every route's first-load JS equals the
architecture figure to the byte: `/register` is 202,992 B (headroom 1,808 B, unchanged) and the shared floor is
174,431 B. Per-request cost is negligible: the app code adds about 1 to 4 µs, and the SDK adds about 0.2 to 0.4 ms
(measured, DSN set only). The one real cost is the server cold start: the SDK is a 1.7 MB bundled module that now
loads at every boot, and nobody has measured it on Vercel (PRF-01, Minor). Nothing on a hot path blocks, and the
Sentry transport is off the response path and bounded. There are no Blocker, Critical or Major findings.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 4 |

## Checks Run
No build, e2e or install was run. The bundle figures come from the developer's existing build output in the
`wt-s2-dev7` worktree (`.next`, written 11:42, after merge c2ed692 at 11:18). Micro-benchmarks ran from a scratch
folder outside the repo and read the worktree's `node_modules` only. Machine: Windows 11 laptop, Node 24.19.0.
Every figure below is a local measurement of that machine and is an estimate for Vercel (Linux).

| Check | Command / method | Result |
|-------|------------------|--------|
| First-load JS per route | gzip level 9 of `rootMainFiles` + `pagesChunkGroupBootstrapParams.otherChunks` + each page's `entryJSFiles` from `.next/server/app/**/page_client-reference-manifest.js` (architecture §7 method; `nomodule` excluded) | `/(auth)/register` 202,992 B (198.23 KiB); `/(auth)/login` 202,039 B (197.30 KiB); `/(app)/diary/*` and `/more` 183,989 B (179.68 KiB); `/dev/outbox` 178,209 B; `/` and `/_not-found` 174,431 B (170.34 KiB, the floor); `/_global-error` 137,339 B; `/dev/components` 264,795 B (out of budget, `/dev/*`). No chunk is missing |
| SDK in the client bundle | `grep -rli sentry .next/static` | no match (security review SEC reports the same on `.next/server`) |
| Server boot cost, SDK load | `require(".next/server/instrumentation.js")` in a fresh process, 5 runs, cwd = worktree | 587, 499, 408, 433, 430 ms (mean about 470 ms); RSS 73 MB against 57 MB for an empty Node process |
| SDK `init()` with the project options, stub transport | 5 fresh processes | 77 to 130 ms (one run 219 ms); RSS 85 MB |
| Parse only of the 1,700,829 B chunk | `new vm.Script` | 88 ms |
| Per-request SDK overhead | loopback HTTP server in the benchmark process, client in a child process, 10,000 timed requests after 2,000 warm-ups, 3 runs each | plain mean 0.24 to 0.41 ms; with `init` (no tracing) mean 0.53 to 0.77 ms. Delta about +0.2 to +0.4 ms mean, +0.5 ms at p99 |
| App-code per-request cost | `crypto.randomUUID()` 287 ns; ID regex 378 ns; `AsyncLocalStorage.run` 809 ns; `getStore` 40 ns; log line `JSON.stringify` 1.6 µs (2.7 µs with the ID); 2 header sets 2.0 µs | about 1 to 4 µs per request, about 3 µs per log line |
| Sentry traffic with a release set | init, one HTTP request, one `captureException`, `flush`, stub transport | `sessions` 302 B, `event` about 3 KB, `client_report` 142 B; without a release no `sessions` envelope |
| Transport and error path | read `@sentry/nextjs` `common/captureRequestError.js`, `@sentry/core` `record-request-session.js`, `@sentry/node` `processSession.js` and `contextlines.js` | `waitUntil(flush)` is not awaited; request sessions aggregate per 60 s per client; context lines skip any frame with column > 1,000 and keep at most 10 files |
| Server bundle and function trace | `.next/server/instrumentation.js(.nft.json)`, `middleware.js.nft.json`, page traces | SDK is bundled into one 1,704,758 B chunk; the instrumentation trace holds 11 files (5 Sentry); no `@sentry/*` file in any page trace; the 54 `@opentelemetry/api` files in the proxy trace are Next's own |
| CI cost of the new e2e file | read `e2e/nut-116-request-id.spec.ts`; `gh run view 50863449441` | 6 request-only tests, Chromium once (§9.2 tactic 2); slowest e2e job 6m39s of the 12 min Warn line; quality 3m18s |
| Log volume | `git diff` of `src/server/services/**` | event names replaced by constants; no log call added |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `src/instrumentation.ts:1`, `:7`, `:33`; `src/sentry.server.config.ts:11`, `:15` | Cold-start target ≤ 3 s (coding standards §7, architecture §15 risk table, §9.4); NFR-01/11 exclude it | The static `import * as Sentry` (line 1, required by `onRequestError = Sentry.captureRequestError`, S2) pulls a 1.7 MB bundled module into the boot of every function instance. `instrumentation.js` was 247 B before. `init()` adds more when a DSN is set. The cost is not stated in the PR and no check sees it: `nfr.yml` probes discard the first two requests and CI has no `SENTRY_DSN` | Estimate on a Vercel cold start: +0.15 to +0.5 s for the load (measured 0.41 to 0.59 s on a slower Windows laptop) and +0.05 to +0.2 s for `init`, plus about 28 MB RSS (limit 512 MB). The architecture already allows about 1 to 2 s for a cold start (Neon resume plus function), so the estimate is 1.3 to 2.7 s against the 3 s target. It fits, but it uses most of the headroom, and an invite-only preview with sparse traffic meets cold starts on most first requests | Not a code change: S2 prescribes the static import, and a lazy wrapper would save nothing where a DSN is set, because `register()` loads the SDK anyway. Record before and after cold-start time on the hosted preview once H6b sets the DSN (QA's per-sprint cold-start measurement, §15). If the total exceeds 3 s, the architect decides (for example a smaller init, or accepting a higher target). Developer: add the measured boot figures from this report to the PR Dev Record |
| PRF-02 | Info | `package.json:35`; PR #125 body | NFR-01 JS budget 204,800 B, RISK-024; architecture §7 "Enforcement" | The PR states no per-route first-load figure. This review measured it: no route moved. `/register` stays at 202,992 B, so 1,808 B (0.88 %) of headroom, which is the same as after NUT-107. `scripts/check-js-budget.ts` (#35) still does not exist, so nothing in CI would catch an SDK that later leaked into a client chunk. Today the only guard is the source-level tripwire T3 (no `@sentry/` import in `"use client"` files, `src/components/` or `global-error.tsx`) | No impact now. Any story that adds client code to `/register` or `/login` (the S2 consent checkbox) is over 204,800 B unless #47 (compiled `cn`, about −19 KiB) lands first. This is the existing RISK-024, not new here | Developer: add the figures above to the PR body. Scrum-master / architect: keep #35 and #47 ahead of the consent-checkbox story |
| PRF-03 | Info | `src/proxy.ts:38-42`, `:55`; `src/server/log/request-context.ts`; `src/server/log/log-event.ts:27` | NFR-01/11 server response ≤ 600 ms (error), 200 ms (warn) | Per-request cost is negligible. App code: one `randomUUID`, one regex, two header sets and one `AsyncLocalStorage.run` (about 1 to 4 µs). The SDK's default HTTP instrumentation adds about 0.2 to 0.4 ms per request when a DSN is set. Tracing is off (S5), so no span is built. Log lines still go through the synchronous `console.*` as before. Nothing blocks on the hot path | At most 0.2 % of the 200 ms warn line. The automated NFR probes run without a DSN, so they cannot see the SDK's share, but it is far below their noise | None. QA's manual Lighthouse run on the preview covers it |
| PRF-04 | Info | `src/instrumentation.ts:7`; `src/sentry.server.config.ts:15-37` | NFR-12 (Active CPU, 50 concurrent), NFR-04; #140 | Sentry transport is off the response path and bounded. Errors are sent at the default rate of 100 %, with no traces, logs or metrics. A captured error calls `waitUntil(flush)` (not awaited, up to 2 s, mostly waiting on I/O). The SDK's promise buffer holds 64 requests and the default dedupe integration drops consecutive identical errors. With a release known, the SDK also sends one `sessions` aggregate (about 300 B) per instance per 60 s window and per flush, and one `client_report` (142 B) per flush, so one error can be up to 3 POSTs. Scrubbing and the context-line read happen on the error path only, and are linear in the frame count | At 30 to 50 daily users the volume is a few KB per minute. An outage that fails every request costs one scrub and about 3 KB per error, bounded by the buffer; Sentry's own rate limit then applies. This review has no performance objection to either ruling on #140 (accept sessions, or let the architect amend T5). Removing `ProcessSession` would save about one tiny envelope per cold start | None for performance. Architect: decide #140 on the privacy grounds in the security report (SEC-02), not on cost |
| PRF-05 | Info | `src/server/log/log-event.ts:10-14` (deferred `route`, `durationMs`) | NFR-01/11 (p95), NFR-13; AC-2 (#141) | Neither the logger (no `durationMs`, no `route`) nor Sentry (tracing off by S5) produces a server latency figure. Production p95 can be evidenced only by the local-build `nfr.yml` and manual runs, as architecture §15 already states | No new risk. A latency regression on Vercel or Neon would be invisible until a person looks | Follow-up for the product-owner's ruling on #141: when `durationMs` and `route` are added, add them in the first request logger that writes them (the code comment already says so) |

<details><summary>Detailed notes</summary>

### Why the client bundle did not move
`@sentry/nextjs` is imported only by `src/instrumentation.ts` and `src/sentry.server.config.ts`, which Next compiles
for the server. `next.config.ts` is not wrapped (`withSentryConfig` is out of scope, S2), so nothing is injected into
client entries. The per-route sums match the architecture's own numbers exactly (`/register` 202,992 B after NUT-107,
floor 174,431 B), which would not happen if even one byte of SDK code had entered a shared chunk. Method note: I
rebuilt the §7 sum from the build manifests; I did not run `next build` and did not fetch HTML. Assumption: the
`.next` folder in `wt-s2-dev7` was built from c2ed692, which the timestamps (build 11:42, merge 11:18, e4a10a6
12:55) and the `src_sentry_server_config_ts` chunk support.

### Cold start, how the figures were made
Next bundles the SDK into `.next/server/chunks/[root-of-the-server]__0wylpvmj8_5x8._.js` (1,704,758 B, longest line
460,909 B) and evaluates it when `instrumentation.js` loads, before `register()` runs. Loading the built module
without calling `register()` isolates that cost. Plain `require("@sentry/nextjs")` from `node_modules` took
466 to 776 ms in the same harness, which agrees. A Vercel Linux instance has a faster disk and CPU than this laptop
and no real-time antivirus, so I used a factor of 1.5 to 3 for the Vercel estimate. That factor is a guess, which is
why the recommendation is a measurement and not a code change.

### Release-health sessions
Reproduced in the scratch harness: with `VERCEL_GIT_COMMIT_SHA` set, `flush` sends a `sessions` envelope
(302 B) beside the `event`; without it, none. This matches the developer's CI finding in decision 4.

### Not checked
- No measurement on Vercel or Neon (no hosting access). All timings are local.
- `scrubSentryEvent` was read, not benchmarked: it is linear in frame count with bounded regexes and runs on the
  error path only.
</details>

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 JS budget ≤ 204,800 B per route | None added. `/register` 202,992 B, headroom 1,808 B (unchanged); RISK-024 stays open | PRF-02 |
| NFR-01 LCP / server response (600 ms error, 200 ms warn) | Negligible: +0.2 to +0.4 ms per request with a DSN, about 3 µs without | PRF-03 |
| Cold start ≤ 3 s (tracked separately) | Low to medium: +0.2 to +0.7 s estimated on the first request after idle, unmeasured on Vercel | PRF-01 |
| NFR-11 (p95 reads and writes ≤ 300 ms) | None | PRF-03 |
| NFR-12 capacity, memory ≤ 512 MB, Active CPU | Low: +28 MB RSS, transport bounded and off the response path | PRF-01, PRF-04 |
| NFR-13 observability | Request ID met; no latency telemetry | PRF-05 |
| NFR-04 (no outbound data except events) | Cost neutral; the privacy side of the session envelopes is in the security report | PRF-04 |
| CI time budget (§9.2, NFR-07) | Green: 6 request-only tests, Chromium once; slowest shard 6m39s | none |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS
- Counts: Blocker 0, Critical 0, Major 0, Minor 1, Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-116/performance.md`
- Jira / GitHub updates: summary comment on NUT-116 and on PR #125 (see below)
- Open questions: none for me; #140 stays with the architect
- Risks raised: none new (RISK-024 headroom is unchanged)
- Recommended next agent: developer (add figures to the PR) and qa-engineer (cold-start measurement on the preview, PRF-01), after the orchestrator consolidates
