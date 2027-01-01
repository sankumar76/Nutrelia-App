# Review Report — NUT-153 (STORY-01.08b) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-153-error-surfaces` (PR #185; `master` at `66d211c` is merged in) |
| Commit reviewed | `1ee1baaa410b7f185ceb44e4f17bb9c905d6ebdd` |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change adds no query, no remote call and no loop over data, and its proxy and boot costs are negligible. The one
real constraint is the client budget: `/register` is at 204,699 B of 204,800 B. That is inside NFR-01 today, so it is
Minor, but it fixes the merge order and requires G-03 to be proven again before the next merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 1 |

## Checks Run
No npm, test or build run (brief). All measurements come from existing CI logs; the rest is reading the code.

| Check | Source | Result |
|-------|--------|--------|
| Diff read | `git diff origin/master...origin/feat/NUT-153-error-surfaces` (production source and e2e) | Done |
| G-03 first load, this head | CI run 53116021114, `e2e (chromium 2/2)` | Pass (table below) |
| G-03 first load, `master` `66d211c` | CI push run 53097868925 | Baseline |
| G-03 first load, NUT-119 `f1f0279` | CI run 53128870191 | Budget line printed; the run is red on other tests |
| Unit test timings | Per-file figures of runs 53116021114 and 53097868925 | See "Test runtime" |
| CI job wall times | `gh run view` job start and end | See the CI time table |
| Merge of NUT-153 with NUT-119 | `git merge-tree --write-tree` | No textual conflict |

### First-load JavaScript (gzip level 9, bytes, budget 204,800)
| Route | `master` `66d211c` | NUT-153 `1ee1baa` | Delta | NUT-119 `f1f0279` | Both merged (estimate) |
|-------|-------------------:|------------------:|------:|------------------:|-----------------------:|
| `/register` | 203,125 | **204,699** | +1,574 | 187,656 | ~189,230 |
| `/login` | 201,943 | 203,519 | +1,576 | 180,830 | ~182,400 |
| `/verify-email` | 201,904 | 203,480 | +1,576 | 181,171 | ~182,750 |
| `/more` | 180,216 | 181,791 | +1,575 | 159,311 | ~160,890 |
| `/diary/<today>` | 182,892 | 184,467 | +1,575 | 161,995 | ~163,570 |

Each route also loads one more script. The "both merged" column adds the NUT-153 delta to the NUT-119 figure. It is not
a measurement.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `src/app/global-error.tsx:49-55` (the byte-limited code); gate at `e2e/nut-18-qa-shell.spec.ts:389` | NFR-01; architecture §7 "JS budget measurement" and "Gate treatment" | `/register` is 204,699 B: **101 B** under the 204,800 B budget (100 B under the test's strict `<`). It was 203,125 B on `master`. | Any further client byte on this route turns `master` red. That includes the dependency group in PR #163 and a literal application of QLT-03 here (see below). NUT-119 with #47 removes the pressure (about 15.5 kB of headroom, estimate). | No code change in this PR. Follow "Merge order" below. Keep any QLT-03 fix byte-neutral: a unit test now, or the shared class constants after NUT-119. |
| PRF-02 | Info | `src/app/global-error.tsx:1-7` | NFR-01; AC-8 | The root error boundary is part of every route's first load: about +1,575 B and one more script request, for a page that is shown only when the root layout fails. | 0.8 % of the budget on every route. No user-visible LCP effect expected (estimate, not measured). | Accept. Next.js requires the file in this position. The native button is the right choice: with `Button` the chunk was 3,644 B against 1,617 B (developer's measurement, PR body). |

<details><summary>Detailed notes</summary>

### PRF-01: why the QLT-03 fix could break the budget
The quality review suggests moving the full `buttonVariants` base and default classes into a shared module. The native
button at `global-error.tsx:52` has about 200 characters less than that string (`group/button shrink-0 gap-2 border
border-transparent whitespace-nowrap select-none disabled:* [&_svg]*`, from `src/components/ui/button.tsx:12`). This
file is in every route's first load, so the extra text would ship on `/register`. The estimate is 100 to 150 B gzip,
which is at or above the 101 B left. QLT-03's second option (a test that every global-error class appears in
`buttonVariants`) costs no bytes.
</details>

## Focus items

### 1. Proxy work per request (`src/proxy.ts:63-79`, `src/server/security/closed-pages.ts`)
No finding.
- The request ID is not new in this PR. The added work is the closed-page match and the bad-day match.
- `isClosedDevPage`: one `decodeURIComponent` (a second decode of the string that `hasMalformedPercentEncoding` just
  decoded), one string compare and one `Set.has`. The environment is read only when the path is a listed developer page.
- `isBadDiaryDay`: GET and HEAD only; one anchored regex, compiled once, then a length check and a second anchored regex.
- Both are O(L) in the path length, with no backtracking risk and L bounded by the server's URL limit. Estimate: a few
  microseconds at most, against a server response assertion of 600 ms. Not benchmarked.
- The proxy still loads no Zod: `dev-pages-config.ts` imports only a type from `env-schema`, and `lib/dates.ts` has no
  imports (NUT-98 PRF-03 holds).
- A bad Diary day does no extra database work. The page now returns early after the first `requireUser()`.

### 2. Boot cost (`src/instrumentation-node.ts`, `src/instrumentation.ts`)
No finding. One extra dynamic import of a small module per server start or cold start; `getEnv()` and the Sentry `init`
keep their order and run once. `onRequestError` adds work only on a failed request: a dynamic import (cached after the
first) and one `console.error` line. The Sentry call is unchanged and still runs first.

### 3. Client bundle
See the table, PRF-01 and PRF-02. The Diary route is at 180.1 KiB, under the 190 KiB planning control. The CSS effect of
the second `globals.css` import was not measured; CSS is outside this budget.

### 4. Error-page render cost
No finding. `global-error.tsx` passes module-level `subscribe` and snapshot functions to `useSyncExternalStore`, so it
does not resubscribe on each render, and the boolean snapshot cannot cause a render loop. It has no provider, no Sentry
SDK and no font download. `/dev/fail` does no database work and sits behind the key gate on the preview.

### 5. Test runtime and CI time budget (architecture §9.2)
- **Unit and integration:** 155.9 s against 130.0 s on `master`. The 226 untouched test files also ran 19 % slower
  (299.0 s to 354.5 s summed), so this is mostly the runner. The six new files total 0.9 s, of which
  `tests/integration/dev-fail-report.test.ts` is 0.83 s.
- **E2E:** 15 more executed tests on Chromium. The new request-only specs are Chromium-only, as tactic T2 requires.
  WebKit gains about 11 (AC-11 and the `/dev/fail` page check) and one more server start; Firefox gains one.
- **PR feedback target:** `quality` 4.70 min plus the slowest Chromium job 7.61 min is 12.3 min (target 15 min).

| Engine | Shards | Slowest job, latest `master` push (run 53097868925) | Projected after this story | Band |
|--------|-------:|----------------------------------------------------:|---------------------------:|------|
| Chromium | 2 | 6.61 min | about 6.7 min | Green |
| WebKit | 3 | 9.23 min | about 9.4 min | Green |
| Firefox | 4 | 7.51 min | about 7.5 min | Green |

Projection: slowest job plus (added executed tests × wall per executed test ÷ shards), with 0.37, 0.87 and 0.85 s per
test taken from the same run. WebKit runs only on `master`, so its figure is checked after the merge.

## Merge order and G-03
1. **Merge NUT-153 first.** Its head contains the current `master` (`66d211c`) and G-03 passed on it. NUT-119 is not
   ready: run 53128870191 at `f1f0279` has three failed tests (one in shard 1, two in shard 2).
2. **Then NUT-119 merges `master` and runs CI again.** Read the `G-03` line on that head before merging; expect
   `/register` near 189,230 B (184.8 KiB).
3. **Merge nothing else with client bytes between the two.** PR #163 (dependency group) waits until NUT-119 is in.
   NUT-264 (PR #184) changes server files only.
4. **Yes, G-03 must be proven again after each merge:** on each PR head that already holds the latest `master` (a green
   check from before `master` moved does not count), and on the `master` push run after the merge. The NUT-119 check
   matters most: #47 replaces the `cn` runtime that `global-error.tsx` reaches through `PageContainer`, so the size of
   the boundary chunk on the new base can differ from 1,575 B.
5. If NUT-119 ever merged first, the same rule applies to NUT-153, with about 15 kB of headroom.

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01, JS budget 204,800 B per route | Met at this head; 101 B headroom on `/register` | PRF-01, PRF-02 |
| NFR-01, Diary LCP | None expected: no new query or client fetch | — |
| NFR-13, error logging | None: one line per failed request | — |
| NFR-11, NFR-12 | Not affected | — |

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- **orchestrator:** the merge order above; hold PR #163 until NUT-119 is merged.
- **developer (NUT-119):** CI is red at `f1f0279` (`nut-115-qa-field-text` on Register, two `nut-17-qa-guard-cookies`
  SEC-03 tests). Outside this review.
- **reviewer-quality:** QLT-03's fix must not add bytes while `/register` has 101 B (PRF-01).
