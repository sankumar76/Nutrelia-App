# Review Report — NUT-98 (STORY-02.11) — Performance, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (delta only) |
| Base…branch | `92bc4ab..e453c9f` on `feat/NUT-98-preview-outbox-hardening` (PR #138) |
| Commit reviewed | `e453c9f` (source changes are in `708f761` and `48d8c00`; `9e43dc8` and `e453c9f` touch tests only) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 0 Minor, 2 Info) |

## Summary
PRF-01 (Major) is fixed: the gate now walks raw segments, decodes one at a time and stops at the first name, so a path of 4,000 broken escapes costs about 47 µs instead of about 115 ms (measured on a copy). PRF-03 is resolved by the Zod-free `dev-pages-config.ts`. The SEC-02 hosted-signal addition costs about 1 µs of arithmetic and two more `process.env` reads, and only where `APP_ENV` is not hosted (local and CI), so it is not paid on a Vercel deployment. Two Info items remain: PRF-02 (carried) and a small residual linear cost for paths made of valid encoded separators (PRF-05).

| Severity | Count (open) |
|----------|--------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 (PRF-02, PRF-05) |

## Checks Run
Read-only; no build, no e2e, no full test run. The bench file is in the session scratchpad, outside the repository.

| Check | Command / source | Result |
|-------|------------------|--------|
| Source delta read | `git diff 92bc4ab..e453c9f -- src` (non-test) | gate, `dev-pages-config.ts`, `env-schema.ts`, `proxy.ts` (one import), `auth-service.ts` (comment re-wrap only), `email.ts` (`logError` instead of `console.error`) |
| Targeted tests | `npx vitest run --maxWorkers=1 src/server/security/dev-pages-gate.test.ts src/proxy.test.ts` | 2 files, 119 tests passed |
| Micro-benchmark of the new gate | `node bench2.mjs` (Node v24.19.0, Windows dev machine, single run, **verbatim copy** of `firstName`, `isDevPagesPath`, `devPagesGateConfig`; indicative, not a CI number) | table below |
| Zod-free proxy graph | `dev-pages-config.ts:1` is `import type { AppEnv } from "./env-schema.ts"` (erased at compile time); `dev-pages-gate.ts:2` imports only `dev-pages-config` | no runtime path from `proxy.ts` to Zod |
| Proxy chunk size | PR #138 Dev Record: 309,178 B (11 Zod markers) to 203,155 B (0 markers); no master baseline build | **developer's figure, not independently verified** (no build, per brief) |
| CI at `e453c9f` | `gh pr checks 138` | `security` pass; `quality` **fail**, e2e skipped. Not a performance finding: QA's test-only fix is expected on top, and I did not open the log |
| Worktree state | `git status` in `wt-s2-dev8` | QA has two uncommitted test files; no `src` file modified. I ignored them |

Gate cost, new implementation (per call, copy of the code):

| Case | Round 1 (old) | Round 2 (new) |
|------|---------------|---------------|
| `/diary/2026-12-21`, `/api/foods/search` (normal) | 1.3 to 1.5 µs | 2.0 to 2.7 µs |
| `/dev/outbox` | n/m | 1.5 µs |
| 4,000 broken `/%` segments (8 KB) | **114.8 ms** | **47 µs** |
| `/%64ev` followed by 4,000 broken segments | n/m | 1.8 µs |
| 8,000 slashes then a name (8 KB) | n/m | 199 µs |
| one 8 KB segment | n/m | 196 µs |
| 4,000 valid `/%2F` segments (12 KB) | about 0.1 ms (one whole-path decode, estimate) | 2.96 ms |
| `devPagesGateConfig`, preview (`isHostedEnv` true, `isVercelDeployment` skipped) | n/m | 0.94 µs |
| `devPagesGateConfig`, local (both evaluated) | n/m | 1.07 µs |
| the same with the real `process.env` on this Windows machine (four reads) | n/m | 4.2 to 6.4 µs |

The normal-path figure moved by about 1 µs, which is within the noise of this machine and in any case below 0.001 % of the 200 ms response warn level.

## Previous Findings (round 1)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| PRF-01 | Major | **Fixed** | `dev-pages-gate.ts` `firstName` (new lines about 38-65) walks the raw path by character code, decodes one segment at a time, splits a decoded segment on `/` and `\`, and returns at the first non-empty name. A broken escape yields a name, so there is at most one throw per request. Behaviour is kept: `/%64ev`, `/DEV`, `//dev`, `/\dev`, `/dev%2Fx` and `/%2Fdev` still name `dev`; the PR adds a spy test (at most one `decodeURIComponent` for 4,000 broken segments, one for `/%64ev…` and one for 5,000 leading slashes), a loose wall-clock guard (200 calls on an 8 KB path under 1 s) and a 20,000-path differential against the old function. The wall-clock guard is generous enough not to flake; the spy test is the real guard. Measured 47 µs for the worst case from round 1. Tests pass |
| PRF-02 | Info | **Not fixed (accepted, optional)** | `src/proxy.ts:41-45` still builds the config for every request before the path check. The round-2 addition (SEC-02) adds two more `process.env` reads and a `trim().toLowerCase()` pair, but only when `APP_ENV` is not hosted, because `isHostedEnv(...) \|\| isVercelDeployment(...)` short-circuits. On a Vercel deployment (`APP_ENV=preview`) the cost is unchanged at about 1 µs; on a developer machine or CI it is about 1 µs of work plus two environment reads. No budget is at risk. `isHostedEnv` still allocates an `Object.entries` array per call (`dev-pages-config.ts:30-33`). Optional tidy-up only |
| PRF-03 | Info | **Fixed** | The proxy no longer reaches Zod at run time (see Checks Run). The developer's figure is a 106 KB (34 %) smaller proxy chunk. I could not rebuild it; no master baseline exists, so I cannot say how the chunk compares with before this story. This chunk is server code and is not part of the 204,800-byte client first-load budget |
| PRF-04 | Info | No change needed | The purge is untouched. The only edit is `logError("email_outbox_purge_failed")` in place of `console.error`, on the failure path only |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-05 | Info | `src/server/security/dev-pages-gate.ts` (`firstName`, the segment loop) | NFR-01, NFR-12 | The walk is bounded by the first name, but a path made only of valid, empty-after-decoding segments (`/%2F/%2F/…`, or thousands of slashes) has no name, so the loop visits every segment. Each costs a slice, a decode, a split and a find. | Linear, no exceptions: about 3 ms for a 12 KB `/%2F` path, 0.2 ms for 8,000 slashes (measured on a copy). That is about 40 times smaller than the round-1 worst case and about the cost of a small dynamic render, so it is not a defect; recorded so the bound is known. | Optional: stop after a fixed number of segments (for example 64) and return `true` (gated), which fails closed and costs nothing real, since no legitimate `/dev` or app URL starts with 64 empty segments. Not required for approval. |

## Reviewer-specific tables
**Performance: NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (server response ≤ 600 ms error / 200 ms warn; JS ≤ 204,800 B) | Low. Normal traffic +1 to 3 µs; worst malformed path 47 µs (was 115 ms). First-load JS: the round-2 source delta touches server files only (`proxy.ts`, `src/server/**`), so no client change | PRF-02, PRF-05 |
| NFR-12 (4 h Active CPU a month, 50 concurrent) | Low. The unauthenticated CPU amplification of round 1 is closed; the residual worst case is about 3 ms at 12 KB | PRF-01 (fixed), PRF-05 |
| NFR-01 cold start (≤ 3 s, standards §7) | Low. The proxy graph is Zod-free; the chunk is reported 34 % smaller | PRF-03 (fixed) |
| NFR-16 (email ≤ 60 s) | Unchanged | PRF-04 |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 0, Info 2 open (PRF-02 carried, PRF-05 new). PRF-01 and PRF-03 fixed.
- Artefacts written: `docs/06-reviews/NUT-98/performance-r2.md`
- Open questions: none
- Risks raised: none new. Note for the orchestrator: CI `quality` failed at `e453c9f` (not examined by me; QA's test fix is expected).
- Recommended next agent: orchestrator, to consolidate with the other round-2 reviews. The performance gate is clear.
