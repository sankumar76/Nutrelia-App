# Review Report — NUT-98 (STORY-02.11) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-98-preview-outbox-hardening` (PR #138, 8 commits, 52 files) |
| Commit reviewed | `92bc4ab` |
| Date | 2026-12-21 |
| **Verdict** | **REQUEST CHANGES** (0 Blocker, 0 Critical, 1 Major, 0 Minor, 3 Info) |

## Summary
The steady-state cost of the change is small: the `/dev` gate adds about 1.3 to 1.5 µs per normal request, the key compare is constant-time on equal-length digests, the key digest is cached, the outbox delete is a single indexed statement, and the recipient predicate is linear in at most 254 characters. No client file changed, so first-load JS is unchanged. One path is not safe: `isDevPagesPath` falls back to a per-segment decode that throws once per malformed segment, and it runs first, on every request, in every environment. A URL of about 8 KB made of `/%` segments costs about 115 ms of synchronous CPU in the proxy (measured on a copy), against about 18 µs for the existing malformed-path check. That is an unauthenticated CPU and event-loop amplification on the hottest path (PRF-01, Major). The fix is small and keeps behaviour identical.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 0 |
| Info | 3 |

## Checks Run
Read-only; no build, no e2e, no full test run, no database touched. The bench file was written in the session scratchpad, outside the repository.

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff read in full | `git diff origin/master...92bc4ab` (source files in full; tests by stat) | 52 files; the only runtime files are server-side (`proxy.ts`, `src/server/**`, `src/actions/auth.ts`, `en.json`) |
| Micro-benchmark of the gate | `node bench.mjs` (Node v24.19.0, Windows dev machine, single run, **verbatim copies** of `lenientDecode`, `isDevPagesPath`, `isHostedEnv`, the Basic-header path; not the TypeScript module itself) | table below; **measured, indicative, not a CI number** |
| Index for the delete | `prisma/schema.prisma` model `EmailOutbox`, migration `20261211180000_create_email_outbox` | `idx_email_outbox_created_at_id (created_at DESC, id DESC)` exists; serves `created_at < $1` and the page's `ORDER BY` |
| First-load JS | diff file list; `src/app/layout.tsx:47` (no `NextIntlClientProvider`, messages are not serialised to the client); CI run 50853312026 | no `src/app`, `src/components` or `"use client"` file in the diff; `en.json` strings are read on the server only. **Not built by me** (per brief). The Dev Record gives no per-route figure, and CI does not yet run `scripts/check-js-budget.ts` (issue #35), so the "unchanged" verdict rests on the diff, not on a number |
| CI | `gh pr checks 138` | quality, security, e2e chromium 1/2 and 2/2: pass |

Micro-benchmark results (copy of the PR code, per call):

| Case | Cost |
|------|------|
| `isDevPagesPath` on `/diary/2026-12-21` or `/api/foods/search` | 1.34 to 1.51 µs |
| `isHostedEnv("preview")` (allocates the `Object.entries` array each call) | 0.32 µs |
| two `process.env` reads plus `isHostedEnv` (what `proxy()` does before the path check) | 1.34 µs |
| authorised `/dev` request: regex, base64, SHA-256 of the password, `timingSafeEqual` | 4.1 µs |
| malformed path, 10 bad segments (20 B), gate decode | 138 µs (existing `hasMalformedPercentEncoding`: 9 µs) |
| 100 bad segments (200 B) | 1.39 ms (existing: 10 µs) |
| 1,000 bad segments (2,000 B) | 14.1 ms (existing: 10 µs) |
| 4,000 bad segments (8,000 B) | **114.8 ms** (existing: 18 µs) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | **Major** | `src/server/security/dev-pages-gate.ts:34-48` (`lenientDecode`), `:56-60` (`isDevPagesPath`), `:89`; called from `src/proxy.ts:41-45` | NFR-01 (server response ≤ 600 ms error / 200 ms warn), NFR-12 (4 h Active CPU a month, 50 concurrent), standards §7 (p95 ≤ 300 ms); AC-6 | The gate runs before every other check, on every request and every `APP_ENV`, and decodes the whole path a second time. When the path has any malformed escape, `decodeURIComponent` throws and the fallback splits the path and decodes each segment in its own `try/catch`. Each bad segment throws one `URIError` (stack captured), so cost is linear in the number of bad segments, and an attacker controls that number. | A `/%/%/%…` URL of 2 KB costs about 14 ms and one of 8 KB about 115 ms of **synchronous** CPU in the proxy (measured on a copy; the master baseline for the same path is 10 to 18 µs, so about 6,000 times more). Node is single-threaded, so each such request blocks the event loop of its instance for that time, and concurrent legitimate requests queue behind it. At 115 ms it costs more than a normal dynamic request (about 40 ms CPU per architecture §9.4), so the cheapest possible 404 becomes the most expensive request the app serves. Unauthenticated, reachable on production, and the proxy matcher covers every path but static assets. A modest flood (10 req/s of 8 KB URLs ≈ 1.1 CPU-seconds per second) would saturate one instance and burn the Hobby Active CPU allowance (4 h) in hours. The platform's URL length cap and WAF limit the worst case; I did not verify the cap, so the 8 KB figure is the one I measured, not the platform maximum. | Decode only as much as is needed to find the first path name: walk the raw segments, decode one at a time, and stop at the first that yields a non-empty name. That costs O(first segment) and at most one throw. Behaviour is identical to today's (a broken segment is kept as written; `/%64ev`, `/DEV`, `//dev`, `/dev%2Fx`, `/%2Fdev/x` and `\dev` still match). Add a regression test that counts `decodeURIComponent` calls for a 4,000-segment `/%` path (spy, not a wall-clock assertion, so it is not flaky). See notes. |
| PRF-02 | Info | `src/proxy.ts:41-45`, `src/server/config/env-schema.ts:25-27` | NFR-01 | `devPagesGateConfig(process.env)` is spread into the argument object, so two `process.env` reads and an `Object.entries` allocation (three small arrays) happen on every request, before `decideDevPagesAccess` knows whether the path is a `/dev` path. The architecture sentence "env parsing is cached" does not apply: nothing is parsed here (the proxy deliberately skips the schema), and the raw reads are not cached. | About 1.3 µs per request (measured on a copy), so well under 0.01 % of a 200 ms response. No action needed for the budget; mentioned because the arguments are evaluated for 100 % of requests to serve under 1 %. | Optional, and free once PRF-01 is touched: build the config only when `isDevPagesPath` is true, and make `isHostedEnv` allocation-free (`appEnv === "local" \|\| appEnv === "ci"` through the `HOSTED` map lookup with `Object.hasOwn`, as it was). |
| PRF-03 | Info | `src/proxy.ts:6` | NFR-01 (cold start ≤ 3 s, standards §7) | `proxy.ts` now imports `env-schema.ts`, which imports Zod (`zod-config.ts` → `zod-surface.ts`). On master the proxy imported only zod-free `src/lib` files. The proxy bundle therefore gains the Zod subset and runs `config({ jitless: true })` at load. Not measured: an unbundled `import('zod')` took 240 to 255 ms on this machine, but that loads the whole package and says nothing about the tree-shaken bundle. | A cold-start cost on the proxy only, expected to be a few milliseconds once tree-shaken (estimate). It is excluded from the latency budgets but tracked against the 3 s cold-start target. | Developer to state the proxy bundle size before and after from the build output in the Dev Record. If it is material, move `devPagesGateConfig` and `isHostedEnv` into a zod-free module and re-export them from `env-schema.ts`. Product or architecture call; no change needed if the figure is small. |
| PRF-04 | Info | `src/server/services/email.ts:19-28`, `src/server/repositories/email-outbox.ts:75` | NFR-16, AC-5 | The purge is one awaited `deleteMany` on each outbox insert, after the insert. | Positive finding, no change requested. One extra round trip in the send path (estimate: 3 to 10 ms warm on a pooled Neon connection, in the same range as the insert). The statement is `DELETE … WHERE created_at < $1`, a range scan on `idx_email_outbox_created_at_id`; the table holds at most seven days of test mail (tens of rows on the preview), so it touches a handful of rows. Row locks cover only the old rows, so concurrent inserts and the page read are not blocked; two concurrent purges delete the same rows once and the second removes zero. A failure is caught and logged as a fixed line, so it can never fail the send. NFR-16 (email within 60 s) is untouched. The read side is `ORDER BY created_at DESC, id DESC LIMIT 100` on the same index, plus an in-code filter of at most 100 rows (about 0.2 ms). The purge frequency is "once per outbox write, on every `APP_ENV` that writes the outbox", which matches the architecture ("Mail is sent a few times a day at most"). I could not check that Prisma emits a single `DELETE` without a preceding `SELECT` for `deleteMany`, because no local database was supplied; if it does read first, the cost is still one indexed query. | none |

<details><summary>Detailed notes and code suggestions</summary>

### PRF-01
**Current** (`src/server/security/dev-pages-gate.ts:34-60`)
```ts
function lenientDecode(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname.split("/").map((segment) => {
      try { return decodeURIComponent(segment); } catch { return segment; }
    }).join("/");
  }
}

export function isDevPagesPath(pathname: string): boolean {
  const first = lenientDecode(pathname).split(/[/\\]/).find((segment) => segment !== "");
  return first?.toLowerCase() === DEV_SEGMENT;
}
```
One throw per malformed segment, plus a `map`, `join` and `split` over the whole path.

**Suggested** (same results, cost bounded by the first name, at most one throw)
```ts
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment; // a broken escape is kept as written, as before
  }
}

export function isDevPagesPath(pathname: string): boolean {
  for (const raw of pathname.split(/[/\\]/)) {
    if (raw === "") continue;
    // A decoded segment can itself hold a separator (`dev%2Fx`, `%2Fdev`): look inside it too.
    for (const part of decodeSegment(raw).split(/[/\\]/)) {
      if (part !== "") return part.toLowerCase() === DEV_SEGMENT;
    }
  }
  return false;
}
```
The loop returns at the first non-empty name, so a path of 4,000 bad segments decodes exactly one (the first is not `dev`, so it returns false). Only a long run of empty or all-separator segments continues, and those decode without throwing. Keep the existing unit cases (`/%64ev/x`, `/DEV/x`, `//dev/x`, `/dev%2Fx`, backslash, `/developer`, `/dev-tools`) and add `/%2Fdev/x` and `/%/dev/x` (both unchanged in behaviour) and the spy test:
```ts
it("decodes a bounded amount for a path of many broken escapes", () => {
  const spy = vi.spyOn(globalThis, "decodeURIComponent");
  isDevPagesPath("/%".repeat(4000));
  expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
});
```
An equivalent alternative is to run `hasMalformedPercentEncoding` once and pass its result in, and fail closed (401) on `/dev`-looking raw paths only; the segment walk above is simpler and changes no status code.

Re-verification after the fix: re-run `src/server/security/dev-pages-gate.test.ts`, `src/proxy.test.ts` and `tests/config/dev-routes-guard.test.ts` with `--maxWorkers=1`, and repeat my copy-benchmark against the new function (expected: under 5 µs for every row of the table).
</details>

## Reviewer-specific tables
**Performance: NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (Diary LCP, server response ≤ 600 ms error / 200 ms warn, JS ≤ 204,800 B per route) | Legitimate traffic: low (+1.3 to 1.5 µs per request; +4 µs on an authorised `/dev` request). Malformed-path traffic: **high** until PRF-01 is fixed. First-load JS: no change (no client file in the diff; messages are server-side). Cold start: not measured | PRF-01, PRF-02, PRF-03 |
| NFR-12 (1,000 users, 100 DAU, 50 concurrent, 4 h Active CPU a month) | Medium: unauthenticated requests can cost about 115 ms of blocking CPU each | PRF-01 |
| NFR-16 (email ≤ 60 s to provider acceptance) | Low: one extra indexed `DELETE` of a few ms, never fails the send | PRF-04 |
| NFR-03 / NFR-20 (gate strength, synthetic data) | Not a performance question; the compare is constant-time on two 32-byte digests, the key digest is computed once per process (`dev-pages-gate.ts:65-71`), the header is capped at 1 KiB before any work (`:75`). See the security report | n/a |
| Standards §7 (p95 ≤ 300 ms for reads and writes) | Register on the preview does less work, not more: the predicate (O(254), about 2 µs) runs before the common-password read, any lookup and the Argon2id hash, so a refused address costs no hash | n/a |

**Other checks, no finding**
- Predicate complexity (`email-policy.ts:74-123`): the length cap (254) runs before any regex; every step is linear in the address length. The sink pattern `^(?:…)(?:\+[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*)?$` cannot backtrack catastrophically, because the dot is outside the repeated class and each group is delimited by a literal dot. The local part is capped at 64 before the pattern runs. `createEmailSender` parses the address twice on the preview (`isSyntheticRecipient`, then `isResendTestSink`, `create-email-sender.ts:56-58`); that is about 2 µs on a path that then makes a network call, so I do not ask for a change.
- Read filter (`outbox.ts:24-31`): runs on at most 100 rows, no extra query, no raw SQL. `getEnv()` is memoised (`env.ts:7-12`). The follow-up the developer noted (the page can show fewer than 100 rows because the filter runs after `take(100)`) is a correctness and UX question; cross-reference reviewer-quality.
- No new dependency, no unbounded cache (the key-digest cache holds one entry), no listener or timer.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: REQUEST CHANGES. Blocker 0, Critical 0, Major 1 (PRF-01), Minor 0, Info 3 (PRF-02, PRF-03, PRF-04).
- Artefacts written: `docs/06-reviews/NUT-98/performance.md`
- Open questions: none
- Risks raised: PRF-01 (unauthenticated CPU amplification in the proxy, all environments)
- Recommended next agent: developer, to fix PRF-01 in the consolidated pass (it is a ten-line change plus one test); reviewer-performance re-reviews the new diff only.
