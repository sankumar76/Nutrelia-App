# Review Report — NUT-153 (STORY-01.08b) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-153-error-surfaces` (PR #185; merge base `66d211c`) |
| Commit reviewed | `1ee1baaa410b7f185ceb44e4f17bb9c905d6ebdd` |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
No Blocker, Critical or Major finding. Layering, source-tree placement, logging and error handling follow the standards
and architecture §8 and §10 (v1.0.46), and the tooling gates pass in CI at the reviewed head. The eight Minor findings
are stale comments, naming and size points, one missing drift guard, gaps in the Dev Record, the scripted edits and
commit titles.

Good practice: intent comments explain why (`src/app/global-error.tsx:9-22`, `src/proxy.ts:72-75`); the new log line
uses the shared logger, a catalogue constant and no fields (`src/server/log/log-request-error.ts:15-20`); the dev-page
rules now have one source that both the proxy and the pages read (`src/server/config/dev-pages-config.ts`).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 8 |
| Info | 2 |

## Checks Run
Read-only review. No npm, test or build run on this machine (brief).

| Check | Command / source | Result |
|-------|------------------|--------|
| Lint and format | CI run 53116021114 on `1ee1baa`, `quality` job (`prettier --check .`, `npm run lint`) | Pass |
| Type-check | Same job (`npx tsc --noEmit`) | Pass |
| All CI checks at head | GitHub check runs | 4/4 success |
| Whitespace | `git diff --check` on the PR range | Clean |
| Secrets and dependencies | Security report (CI gitleaks, Semgrep, `npm audit`); `package.json` is not in the diff | No leak, no new dependency |
| Branch name | `feat/NUT-153-error-surfaces` | Conforms (§9) |
| Commits | `git log origin/master..origin/feat/NUT-153-error-surfaces` (7) | All name `[NUT-153]`; one subject is not Conventional (STD-08) |
| Unrelated or generated files | `git diff --stat` (53 files) | None found |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `src/server/config/env.ts:9`; `src/sentry.server.config.ts:6-7`; `README.md:20` | Coding Standards §8; DoD "README updated if behaviour changed" | AC-10 moved the boot check and the Sentry import to `src/instrumentation-node.ts`, but these three lines still say `src/instrumentation.ts` / `register()` does them. | A reader of the Sentry contract file header or of `getEnv` is sent to the wrong file. | Name `registerNode()` in `src/instrumentation-node.ts` (reached from `register()`). See notes. |
| STD-02 | Minor | `src/proxy.ts:77`; `src/app/global-error.tsx:40`; `e2e/nut-98-dev-gate.spec.ts:75` | Coding Standards §2 (booleans read as predicates; intent-revealing names) | `badDay` and `dark` are booleans without a predicate form. `open` reads as a boolean but holds an HTTP status (500 or 200). | `own ? open : 404` is easy to misread. | `isBadDay`, `isDark`, and `ownStatus` for the status. |
| STD-03 | Minor | `src/proxy.ts:36-83` | Coding Standards §1 (functions ≤ 40 lines; justify exceptions inline) | This PR takes `proxy()` from 38 to 48 lines with no inline justification (about 37 without comments and blank lines). | The function that fixes the gate order is getting harder to scan. | Move the rewrite-or-next choice (lines 60-79) into a helper. Keep the order: gate, headers, rewrite or `next`, response headers. See notes. |
| STD-04 | Minor | `src/server/security/closed-pages.ts:9-10` | Coding Standards §1 (DRY, no unguarded magic strings) | The closed-page paths are a second hand-kept list of `/dev/*` routes. `e2e/dev-routes.ts` is guarded against the file system, but nothing ties it to this list (`src/proxy.test.ts:85` repeats the three literals). | A fourth developer page would not be rewritten, and DEF-016 would return for it with every test green. The page gate still hides its content. | Add one test: every `DEV_ROUTES` entry satisfies `isClosedDevPage` on `production`. See notes. |
| STD-05 | Minor | `tests/support/sentry-boot.ts:68-77` | Coding Standards §1 (readability), §2 | A three-level nested ternary fills `where`, which holds a problem message and not a place. The `where ?? ""` fallback can never run: when `fn` is undefined, `where` is set. | Hard to read in a file that enforces a security contract. | Use early returns and name each message at its return. See notes. |
| STD-06 | Minor | PR #185 body, "Dev Record" | DoD "Dev Record completed (files changed, decisions, deviations, test evidence)" | (a) The gallery gate assertions AC-9 and B4 in `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts` were rewritten in `b365054` and appear in neither list. The "test unchanged" row covers only the import allow-list. (b) Only the root-layout scratch throw is marked not run. The AC-8 axe (light and dark), focus-ring and 44 px browser checks are not run either; only Jira comment 16164 says axe was not. (c) "8 named specs" are not named. | Reviewers and QA cannot see from the PR that an acceptance test changed or which checks are still open. | Add the three items to the PR body. I read (a) as the same strength as before: the allow-list moved and the test follows it. |
| STD-07 | Minor | The 12 files named in the PR's "Edit-method disclosure" | Team process rule: source edits with Edit/Write only, no node or heredoc scripts | **Process finding.** The 12 files were edited by script, including the Sentry contract tripwire and production source (`src/app/dev/components/page.tsx`). It was disclosed openly in the PR. | Scripted edits skip the per-change view and match check. Quality read all 12 diffs and found no unrelated change, so there is nothing to redo in this PR. | No code change. Record it in the sprint retrospective. The rule is not in the coding standards, `CLAUDE.md` or `.claude/agents` on `master`; write it down so it can be cited and checked. |
| STD-08 | Minor | Commit `6148353`; PR #185 title | Coding Standards §9; `CLAUDE.md` §1 (Conventional Commits) | `6148353` is titled "Merge origin/master into …" with no type (`e34f474` uses `chore:`). The PR title follows `<KEY>: <story title>` as required, but the repository default uses it as the squash title, and it is not Conventional. The default squash body also joins all seven messages. | A non-conventional subject on `master`. | Do not rewrite history. At squash merge set the subject, for example `feat(observability): error surfaces, closed pages and boot-check split (NFR-13) [NUT-153] (#185)`, and a short body. |
| STD-09 | Info | `src/app/global-error.test.tsx:84` | Coding Standards §10 TypeScript (no `as` casts) | `{} as never` builds a click event. | Test only. The next assertion would catch a handler that did not run. | Optional: let the helper type `onClick` as `() => void`. |
| STD-10 | Info | `tests/acceptance/nut-211/c82-guard.test.ts:199-202`; `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts:305-309` | Coding Standards §6 | Praise: `mutate()` fails when a mutant does not apply, and the link-scan exclusion lists three files by name with the reason. | Keeps the tripwires from passing vacuously. | Keep this pattern. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
```ts
// src/server/config/env.ts:9
/** Validated environment, evaluated once. Called at boot from `src/instrumentation-node.ts`. */
```
```ts
// src/sentry.server.config.ts:6-7
// ... is reached only by the dynamic import in `registerNode()` (src/instrumentation-node.ts), which
// `register()` calls behind the runtime guard, after `getEnv()` has refused any
```
`README.md:20`: "checked at boot from `src/instrumentation-node.ts`". The looser mentions of `instrumentation.ts` at
`src/proxy.ts:34` and `src/server/config/dev-pages-config.ts:79` are still true of the entry point.

### STD-03
```ts
/** Rewrites a malformed or closed address to the unknown path; anything else passes, a bad Diary day as 404. */
function forwardOrRewrite(request: NextRequest, requestHeaders: Headers): NextResponse {
  // body of the current lines 60-79, returning the response from each branch
}
```

### STD-04
```ts
// tests/config/dev-routes-guard.test.ts
it.each(DEV_ROUTES)("the proxy closes %s on production", (route) => {
  expect(isClosedDevPage(route, { APP_ENV: "production" })).toBe(true);
});
```

### STD-05
```ts
const fail = (message: string): Placed => ({ problem: withReason(REASON.placement, message) });
if (fn === undefined) return fail("the dynamic import() must be inside the boot function");
if (insideCatch(reference.node, fn)) return fail("the dynamic import() must not be in a catch clause");
if (functionName(fn) !== func) return fail(`the dynamic import() must be inside ${func}()`);
return { fn };
```
</details>

## Dev Record check
| Item | Result |
|------|--------|
| 31 failures on `6148353` | Present. The rows add up to 31, each with a cause and a fix. No baseline run, which the PR says. |
| 12 script-edited files | All named, all in the diff (STD-07). |
| AC-9 ruling | Recorded with its source (architecture v1.0.46 §8, Jira 16087), with the DEF-011/DEF-016 cause and #178. |
| AC-10 ruling | Recorded (boot module, `finally`). |
| AC-8 and AC-11 choices, first-load figures | Stated. |
| Gaps | STD-06. |

## Rule ruling asked by quality (QLT-03)
The native button in `global-error.tsx` is an **accepted exception** to §10 Frontend and the reusable-components rule:
§7 sets the budget, AC-8 asks for a native button, and the reason is written at `:15-17` (§1). I agree with QLT-03 at
Minor and do not count it again.

For the fix, prefer the unit test QLT-03 names as the minimum. ADR-005 and architecture §10 reserve
`src/components/ui/` for CLI-generated files, so a hand-written `button-classes.ts` should not go there, and editing
`button.tsx` for this is outside ADR-005's allowed local edits. The comment at `:17` should say the classes are a
**subset** of the default variant.

## Cross-references (agreed, not counted again)
- **QLT-01:** the doc comment at `closed-pages.ts:30-31` does not match what Next.js does (§8).
- **QLT-02, QLT-04:** agreed; fix in the same pass.
- **QLT-11:** agreed (two import paths for `isDevPageEnv`).
- **SEC-01:** agreed (`src/instrumentation.ts:21` against architecture §9.3).

## Issues for other roles
- **orchestrator:** set the squash title and body at merge (STD-08). The new code comments cite architecture §8 "Closed
  pages", which is not in `docs/04-architecture/architecture.md` on `master` yet; land the docs PR that carries v1.0.46.
- **scrum-master:** retrospective line for STD-07.
- **solution-architect:** one line in §8 "Error surfaces" for the plain-button exception.
