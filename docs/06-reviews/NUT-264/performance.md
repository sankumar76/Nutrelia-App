# Review Report — NUT-264 (DEF-050) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master (66d211c)...fix/NUT-264-preview-link-origin` (PR #184) |
| Commit reviewed | `6e7a3458b08b0b095e6d37c80ef0f9523db6ee1c` |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE** |

## Summary
The change has no measurable runtime cost and no client-bundle effect. `buildAuthOrigins` runs once per server
instance, on the first `getAuth()` call, and now checks two host values instead of three. The new integration test
took 4.3 s in the PR's CI run, and the CI `quality` job stays well inside its time budget. No findings.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 0 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff origin/master...origin/fix/NUT-264-preview-link-origin` | 6 files; one production logic change (`origins.ts`), one doc comment (`verification-mail.ts`), 4 test files; no dependency change |
| Importers | `git grep` for `buildAuthOrigins`, `./origins`, `verification-mail`, `getAuth` | `origins.ts` is imported only by `auth.ts` and its unit test; `auth.ts` and `verification-mail.ts` start with `import "server-only"` |
| Client imports | `"use client"` files under `src/` searched for `@/server/(auth\|email\|services\|config)` | No match |
| CI job times | `gh run view 53113965929` (PR) and `53097868925` (`master` push) | `quality` 4m19s on the PR, 4m00s on `master`, limit 15 min |
| Test time | Log of the PR's `quality` job (164473904239) | `preview-link-origin.test.ts` 4 tests, 4,269 ms; `origins.test.ts` 27 tests, 8 ms; 245 files, total 145 s |
| Tests and build | Not re-run (the brief allows no heavy runs) | Relied on G5 and PR CI 4/4 |

## Findings
None.

## Detail

### When `buildAuthOrigins` runs, and what it costs
- The only production call is `auth.ts:35`, inside `createAuth()`. `getAuth()` memoises the result
  (`auth.ts:162`, `instance ??= createAuth()`). So it runs once per server instance, lazily on the first request that
  needs auth. It does not run at module load or on every request. Later `getAuth()` calls only read the cached object.
- At module load, `origins.ts` only creates constants: the local origins, the new three-row `HOST_ORDER` map
  (`origins.ts:34-38`) and the `HOST` pattern.
- Cost per instance: O(1). At most 2 hosts are trimmed, lower-cased and tested against an unchanged pattern, then at
  most 4 origins are de-duplicated. The old code checked 3 hosts. Estimate: microseconds, no I/O. The inputs are
  Vercel system variables, not user input.
- The change adds no query, network call, cache, timer or listener. Only the text of the link's host differs in the
  mail.

### Client bundle and the `/register` first-load budget
Server-only, confirmed. The runtime change is in `origins.ts`, whose one production importer is `server-only`.
`origins.ts` has no `server-only` marker of its own (kept pure for unit tests, unchanged by this PR). The other
production edit is a comment. The PR adds 0 B to `/register` or any other route by construction. The 204,800 B
first-load figure was not measured again, because no build was run.

### Test runtime
The new file creates two throwaway databases and runs `prisma migrate deploy` for each (`startQaApp` at
`preview-link-origin.test.ts:98` and `:138`). Both are dropped in `afterAll`. The second setup is needed because
`getAuth()` is memoised and row I4 needs a different environment. The 4.3 s is Vitest's figure for the file in one CI
run. Files run in parallel, so the added wall-clock time should be lower (estimate). The 19 s difference between the
two `quality` jobs is a single run on each side, so it is not attributed to this PR. No e2e test is added.

## NFR impact
| NFR / budget | Risk | Findings |
|--------------|------|----------|
| NFR-01 (latency; JS budget 204,800 B per route) | None. No per-request work added and no client code changed | none |
| NFR-16 (mail accepted by the provider, p95 ≤ 60 s) | None. The send path is unchanged; only the link host differs | none |
| NFR-12 (capacity) | None | none |
| CI time budget (architecture §9.2: Warn above 60% of the job limit) | None. `quality` at 4m19s of 15 min (29%) | none |
