# Consolidated review and QA findings: PR #95 (NUT-19, C54 (a) Sentry tripwire), round 1

Head reviewed: 8af7a04 (QA docs added at 0fb3fa2). G5 (orchestrator): lint 0, `tsc --noEmit` 0, unit 141 files / 3,167 passed; CI run 49563538892 green.

| Area | Verdict | B / C / Ma / Mi / Info | Report |
|------|---------|------------------------|--------|
| Standards | APPROVE WITH COMMENTS | 0 / 0 / 0 / 6 / 5 | [standards.md](standards.md) |
| Quality | **REQUEST CHANGES** | 0 / 0 / 2 / 4 / 3 | [quality.md](quality.md) |
| Performance | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 1 | [performance.md](performance.md) |
| Security | **REQUEST CHANGES** | 0 / 0 / 1 / 3 / 2 | [security.md](security.md) |
| QA | **REJECT** | DEF-027 Sev-2, DEF-028 Sev-4 | `docs/07-qa/NUT-19-c54a-test-report.md` on the PR branch |

Story gate: not met (3 Majors, 1 Sev-2). Lean rule: one fix pass for the whole list below.

## Fix list for the developer (one pass), by severity

| # | ID(s) | Severity | Where (`tests/config/age-gate-redaction.test.ts`) | Issue | Fix |
|---|-------|----------|-------------|-------|-----|
| 1 | SEC-01 | **Major** | 115-125, 140-144, 163-164 | Accepts the Sentry v10 model only. `@sentry/nextjs` v11 has no `sendDefaultPii`; `dataCollection` collects cookies, headers, bodies, user, DB query data and stack-frame variables by default; spans bypass `beforeSend`. The failure message points to the incomplete fix | Detect the installed Sentry major; on v11 require a restrictive `dataCollection` in every init (`userInfo`, `cookies`, `databaseQueryData`, `stackFrameVariables` false, `httpBodies: []`); require a span scrubber when tracing is on; update the failure message; add failing detector cases (snippet in security.md) |
| 2 | QLT-01 = SEC-02 = DEF-027 (part) | **Major** / Sev-2 | 127-146 | All Sentry files joined into one text, so one compliant init covers the rest (server scrubbed + bare edge or client init passes; QA P8) | Check every file that calls `init(` on its own; reject client-side init (architecture: server-side only); add both bypasses as failing detector tests |
| 3 | QLT-02 = DEF-027 (part) | **Major** / Sev-2 | 117, 121-123 | `delete event.request?.data` / `["data"]` treated as deleting the whole request; cookies and headers still sent (QA P9) | Lookahead `(?!\s*(\?\.\|\.\|\[))`; accept `?.` in the per-part check; add tests |
| 4 | SEC-03 = DEF-028 | Minor / Sev-4 | 91, 102-108, 210 | npm alias (`"x": "npm:@sentry/nextjs"`) keeps the tripwire dormant; lock file never read | Match `npm:@sentry/` in dependency values and scan `package-lock.json` |
| 5 | SEC-04 | Minor | 76-84, 158-166 | "(b) passing" half of C54 (c) not enforced | Once Sentry is present, require the STORY-01.08 runtime test file to exist |
| 6 | QLT-03 | Minor | 134-144 | Comments stripped after joining; strings not recognised | Strip per file, string-aware |
| 7 | QLT-04 | Minor | detector | A comment mentioning `@sentry/` activates the tripwire; `@sentry-internal/` not detected | Ignore comments for activation; detect `@sentry-internal/` |
| 8 | QLT-05 | Minor | detector | Span and log hooks not checked | Covered by #1 span scrubber; log hook check if logs enabled |
| 9 | QLT-06 | Minor | tests | `= undefined` branches, multi-file, `?.`, bracket cases untested | Add tests (overlaps #2, #3) |
| 10 | STD-02..06 | Minor | 170, 256, 177, 232, 255, helpers | Naming (`SENTRY_FILE`, `each`), multi-behaviour tests, repeated message strings, mutable array params, missing doc comments, 108-char title | Fix in the same pass where cheap |
| 11 | PRF-01 | Minor | 148-154 | Walks `src/generated` before filtering (2.7 s) | Prune in the walk |
| 12 | STD-01 | Minor | branch name | `test/` prefix outside §9 | Noted; no rename (no force push). Follow the convention on future branches |

Info items (no action required in this pass): STD-07..11, QLT-07..09, PRF-02, SEC-05..06.

## Issues for other roles (not in this PR)
- solution-architect: NFR-04 and §8 B3 rows describe the v10 control only; restate for v11 and decide pin v10 vs adopt v11; name span/log hooks (SEC-01, QLT-05).
- scrum-master: STORY-01.08 C54 (b) runtime test checks the whole payload for every runtime with an init: stack-frame variables, `contexts`, `extra`, `user`, breadcrumbs, spans, Prisma error messages (QLT-08, SEC).

## Re-review scope (round 2)
reviewer-quality and reviewer-security (raised Majors), plus QA re-verification of DEF-027/DEF-028 and regression. Standards and performance only if the fix pass changes their findings' areas substantially (orchestrator decides from the diff).

---

## Round 2 (head ffdad2c code; 40a131b adds QA docs only) — 2026-12-15

| Reviewer | Verdict | B/C/Ma/Mi/I | Report |
|----------|---------|-------------|--------|
| standards | APPROVE WITH COMMENTS | 0/0/0/4/5 | standards-r2.md (64d37c6) |
| quality | APPROVE WITH COMMENTS | 0/0/0/2/4 | quality-r2.md (d47a459) |
| performance | APPROVE | 0/0/0/0/2 | performance-r2.md (956b68a) |
| security | APPROVE WITH COMMENTS | 0/0/0/3/2 | security-r2.md (52e7776) |
| QA | ACCEPT | DEF-027 (NUT-150), DEF-028 (NUT-151) verified fixed | docs/07-qa (40a131b) |

All round 1 Major findings (SEC-01, QLT-01, QLT-02) fixed. No open Blocker/Critical/Major.

### Minor findings carried to a follow-up (must close before any `@sentry/*` dependency PR, i.e. before STORY-01.08 / NUT-116 activates Sentry)

| # | IDs | Severity | Finding | Owner |
|---|-----|----------|---------|-------|
| F1 | SEC-R2-01 = QLT-R2-01 | Minor | T4 recognises `init` only as a direct call; aliases, `.call/.apply`, parenthesised/comma callee, re-export wrappers, `export default init`, passing `init` as an argument escape the check | developer |
| F2 | SEC-R2-02 | Minor | Scan skips any `generated` dir at any depth and reads only `src/` + root files; narrow skip to `src/generated` + `node_modules`, widen T3 name check repo-wide | developer |
| F3 | QLT-R2-02 | Minor | T7 out-of-`src/` init-file check has no must-fail test | developer |
| F4 | SEC-R2-03 | Minor (contract gap) | `SENTRY_TRACES_SAMPLE_RATE` / `SENTRY_SPOTLIGHT` / `spotlight` env & option fallbacks bypass `beforeSend`; amend architecture §8 S5/T7 + startup env check | solution-architect |
| F5 | QLT-R2-03/04, STD-R2-07 | Info | `withSentryConfig` allowed by S2 but banned by T7; no rule on init location/count; tests tree lacks the two support files | solution-architect |
| F6 | STD-R2-01..04 | Minor | File length > 400 (support module), noun-named builders, duplicated runtime-proof path/literals, collection-time fixtures | developer (optional, same follow-up) |

Process note: reviewers saw a transient uncommitted mutation probe in `wt-s2-dev1`; tree verified clean at 40a131b before the gate. Mutation probes belong in a scratch copy, not a shared worktree.
