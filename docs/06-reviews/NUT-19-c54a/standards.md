# Review Report — NUT-19 (C54 (a), PR #95) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...test/NUT-19-c54a-sentry-tripwire` (PR #95) |
| Commit reviewed | 8af7a04 |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
One test file changes (`tests/config/age-gate-redaction.test.ts`, +205 / -3). The `it.todo` becomes a working tripwire for the Sentry half of AC-7 (NFR-04) plus 11 tests of the detector. No production code, no dependency, no secret. No Blocker, Critical or Major finding. The findings are Minor consistency items in test code. Good practice: it reuses the shared `tests/support/files.ts` readers, uses no `any`, `as` or `!`, and its comments explain why and state the limit (source-level only, STORY-01.08 owns the runtime test).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 6 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format | `npx prettier --check tests/config/age-gate-redaction.test.ts` | pass |
| Lint | `npx eslint --no-cache tests/config/age-gate-redaction.test.ts` | pass (no output; the `exit 0` printed by the run is `tail`'s, but empty output means no errors or warnings) |
| Type-check | not re-run (tsconfig is `incremental`, so `tsc` writes `tsbuildinfo`; read-only constraint). G5 and CI report `tsc` exit 0 | relied on G5 / CI |
| CI on PR | `gh pr view 95` | quality, security, e2e (chromium) SUCCESS |
| Secrets / deps | diff read; no `package.json` or lockfile change; no credentials; test data is placeholders | pass |
| File size | 284 lines (limit 400, §1) | pass |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | Minor | branch `test/NUT-19-c54a-sentry-tripwire` | §9; CLAUDE.md §1 and §7.3 | Branch prefix `test/` is not in the convention (`feat/<key>-<slug>`, `fix/...`). Commit message is compliant (`test(security): ... [NUT-19]`). | Inconsistent branch names weaken tooling that parses them. | Do not rename (PR is open). Next time use `feat/NUT-19-c54a-sentry-tripwire`, or have master record `test/` as allowed for test-only PRs. |
| STD-02 | Minor | `tests/config/age-gate-redaction.test.ts:170` and `:256` | §2 | `SENTRY_FILE` is a function but named like a constant; `each` (line 256) says nothing about what it builds. | Misleading names; readers expect a value, not a call. | Rename to `sentryInitFile(source)` and `deletingParts(parts)` (or `fileDeleting`). |
| STD-03 | Minor | `:177-193`, `:232-243`, `:255-268` | §6 (one behaviour per test); §1 (≤ 40 lines) | Three tests assert several behaviours: line 177 has five `expect`s (four dependency sections plus look-alikes); 232 loops over three flag variants; 255 asserts accept and reject. The `describe("the detector itself")` callback is ~115 lines. | A failure names the whole test, not the case that broke. | Split 177 into "every section" and "look-alikes" tests; use `it.each` for 232 and for the 255 accept and reject cases. |
| STD-04 | Minor | `:127-146`; repeated in `:203-209`, `:216-222`, `:224-230`, `:232-243`, `:245-253`, `:255-268` | §1 (no magic strings) | The problem messages `"no beforeSend hook"`, `"sendDefaultPii is not false"` and `"beforeSend does not drop request data (delete event.request)"` are literals in the function and again in 7 tests; `sendDefaultPii is not false` is pushed from two branches and de-duplicated with `Set`. | Rewording one message silently desynchronises the tests. | `const PROBLEM = { noBeforeSend: "...", piiNotFalse: "...", requestKept: "..." } as const;` and use it in both places. |
| STD-05 | Minor | `:102`, `:127`, `:148`, `:256` | §10 TypeScript (prefer `readonly` / `ReadonlyArray`) | `SentryFile` is declared `readonly`, but parameters and returns use `string[]` / `SentryFile[]`. | Inconsistent with the rule and with `SentryFile` itself. | Use `ReadonlyArray<string>` and `ReadonlyArray<SentryFile>` for inputs. |
| STD-06 | Minor | `:102`, `:115`, `:148`, `:158` | §8 (comments explain why; public functions documented) | `stripComments` and `sentryScrubbingProblems` have a doc line; `sentryDependencyNames`, `dropsRequestData` (the key rule: what counts as "dropped") and `sentryCandidateFiles` (why only `src/` and root, why `.test.` and `src/generated/` are skipped) have none. The title at line 158 is 108 characters. | The scanning scope and the "dropped" rule are the decisions a future editor must not change by accident. | One-line doc comment on each of the three. Shorten the title, e.g. "a @sentry/* dependency or import needs sendDefaultPii false and a beforeSend that drops the request". |
| STD-07 | Info | `:76-155` | §1 (single responsibility); §3 | About 80 lines of detector logic now live inside a test file, next to unrelated AC-7 checks. 284 of 400 lines, so within limit. STORY-01.08 will probably want `sentryScrubbingProblems` for its own check. | The file nears the size limit if C54 (b) adds more. | Not now. When STORY-01.08 touches it, move the detector to `tests/support/sentry-scrubbing.ts` next to `files.ts`. |
| STD-08 | Info | `:111-113` | cross-ref to reviewer-quality | `stripComments` matches `//` inside string literals as well as comments (only `://` is protected). That can only remove text, so the failure direction is safe (false fail, not false pass). | None for standards. | Left to reviewer-quality. |
| STD-09 | Info | `docs/07-qa/test-plan.md:66` | docs consistency | The test plan says dormant checks are `it.todo` that "switch on by themselves" and are listed as pending. This PR uses a vacuous-pass tripwire, so the todo is no longer listed as pending and nothing shows the check is dormant. The PR description explains the choice. | Pending list shrinks by one while Sentry (C54 (b)/(c)) is still open. | QA to keep C54 (b) in the pending list (it is open in the ledger). No code change. |
| STD-10 | Info | worktree `wt-s2-dev1`: untracked `src/zz-probe.ts` | §9 (no unrelated or generated files); CLAUDE.md rule 8 | `git status` was clean when this review started; during it, an untracked `src/zz-probe.ts` appeared in the dev worktree. It is not in the PR diff (the diff is one file). It matches the throwaway probe named in the PR's negative-control table. If it holds `sendDefaultPii: true`, it fails the new tripwire and the full test run. Not touched here (read-only). | A stale probe would fail a G5 re-run, or be committed by accident. | Developer or orchestrator: confirm the probe is gone (`git status` clean) before the G5 re-run and before merge. |
| STD-11 | Info | whole file | §10, §6, §9 | Good practice: no `any`, `as` or `!` in new code (§10); Zod-free JSON is read through `readJson`/`asRecord`, so the manifest stays `unknown` until narrowed; reuses `filesUnder` and `readJson` rather than new readers (§3); test data is placeholder (`@sentry/nextjs ^11.0.0`) (§6); negative control and limit documented; Conventional Commit with story ID. | — | None. |

## Previous Findings (re-review only)
n/a (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS** (Blocker 0, Critical 0, Major 0, Minor 6, Info 5)
- Artefacts written/updated: `docs/06-reviews/NUT-19-c54a/standards.md`
- Jira / GitHub updates: Jira NUT-19 hand-off comment (see orchestrator note if it failed); nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator. Consolidate with the other reviews. STD-01 to STD-06 are optional, cheap fixes for the developer's next pass. Ask the developer to confirm `src/zz-probe.ts` is removed (STD-10) before the G5 re-run.
