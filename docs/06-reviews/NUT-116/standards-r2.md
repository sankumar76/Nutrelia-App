# Review Report — NUT-116 — Standards (re-review, round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 |
| Base…branch | `master...feat/NUT-116-observability-core` (PR #125); delta reviewed `e4a10a6..81d367a`, `.env*` excluded |
| Commit reviewed | 81d367a (CI run 50894794505 green per the PR body) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker, Critical or Major open) |

## Summary
All five round-1 standards findings that needed a developer change are closed: the README section is accurate and complete (STD-01), the scrubber helpers and the unused type are done (STD-03, STD-05), the architect closed the source-tree item (STD-04), and I accept the inline justification for the single envelope test file (STD-02). The delta (52 files, mostly QA specs and the fix pass) is clean under ESLint and Prettier, the new files follow naming and layering, and the `.gitleaksignore` entry copies the existing comment style. Two Minor points remain, neither blocking: the run-time log-field filter can silently drop a field added to `LogFields` later (STD-11), and the architecture tests tree does not yet list the files added after v1.0.27 (STD-12).

| Severity (new in round 2) | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Prettier, changed files only (51 added or modified `.ts`, `.tsx`, `.mjs`, `.md` files in `e4a10a6..81d367a`, `.env*` excluded) | `npx prettier --check <changed files>` | pass: "All matched files use Prettier code style!" |
| ESLint, same 50 code files (project config, type-aware) | `npx eslint --no-warn-ignored <changed files>` | exit 0, no errors, no warnings |
| Leftover references to removed API | `grep` for `resolveRequestId`, `VERCEL_ID_HEADER`, `AuthEvent` in `src`, `tests`, `e2e` | none in code; `x-vercel-id` remains only in tests that prove it is ignored |
| Free memory before and during the run | PowerShell `FreePhysicalMemory` | about 8.5 GB; one ESLint process, no tests, no build, no lock |
| Type-check, build, tests, e2e | not run (brief) | PR body reports CI run 50894794505 green (tsc, 218 test files, build, both e2e shards, Gitleaks); not re-verified here |
| `.env*` | not read | n/a |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-01 | Major | **Fixed** | `README.md` section "Error tracking (Sentry) and request IDs" (ae4bb79) covers `SENTRY_DSN` (optional, https, set by hand in Preview, no real DSN committed), the refusal of every other `SENTRY_*` / `NEXT_PUBLIC_SENTRY_*` name in any case even when empty with examples (`vercel-build` fails and the server does not boot, names only), the warning about Vercel's Sentry integration, that the request ID is **always generated** with `crypto.randomUUID()` and a client `x-request-id` or `x-vercel-id` is never trusted or echoed, never shown on a page, and the log fields with `AUTH_EVENTS` and `OPS_EVENTS`. All statements match `src/lib/request-id.ts:13-24`, `src/proxy.ts:36-39`, `src/server/log/log-event.ts` and `sentry-env.ts`. |
| STD-02 | Minor | **Rebuttal accepted** | `tests/integration/sentry-envelope.test.ts` is one file of 745 lines (649 before; the release-health cases were added) with a justification in the header, lines 31-36: tripwire T8 names this path, one hoisted `vi.mock` of `@sentry/nextjs` records options and envelopes, and a split would copy that harness or reload it with `vi.resetModules()`, which SEC-02 step 1 itself uses. That is a real reason, and another integration test is 887 lines (`qa-nut-97-login-throttle.test.ts`). The shared pieces that could move did move (`tests/support/nut-116-sentry-harness.ts`, `nut-116-placeholders.ts`). See STD-14. |
| STD-03 | Minor | **Fixed** | `text()` and `flag()` added beside `finiteNumber` (`sentry-scrub.ts:94-100`); `scrubFrame`, `scrubMechanism` and `scrubException` use them (`:121-153`). The repetition is gone. |
| STD-04 | Minor | **Fixed (source tree); see STD-12 for the tests tree** | Architecture v1.0.27 §10 lists `request-id.ts`, `request-context.ts`, `with-request-context.ts`, `auth-events.ts`, `ops-events.ts` and `sentry-env.ts` (architecture lines 2627-2660) and §9.3 has the "Email and health log events" table that matches `ops-events.ts` name for name. |
| STD-05 | Minor | **Fixed** | The `AuthEvent` type is removed from `src/server/log/auth-events.ts`; no remaining reference. |
| STD-06 | Info | Closed | The delta has no merge commit; every commit is Conventional with `[NUT-116]` (see STD-15). The squash title is the orchestrator's. |
| STD-07 | Info | **Fixed** | `auth-login.test.ts:254` and `auth-session.test.ts:161` now match the quoted JSON key (`'"event":"login.failed"'`, `'"event":"logout.failed"'`), with a comment saying `auth.login.failed` is a different, kept name. |
| STD-08 | Info | Closed | Replaced by the disclosure check below (STD-13). |
| STD-09, STD-10 | Info | Closed | STD-10 (b), the `process.env.VERCEL` read in `proxy.ts`, no longer exists (SEC-03 fix). STD-10 (a), the BlueOak licences, is a note for `reviewer-security`. |

## Findings (new in round 2)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-11 | Minor | `src/server/log/log-event.ts:28-33` | Coding Standards §1 ("fail fast and loudly"; no silent behaviour); AC-2, QLT-04 | `LOG_FIELD_NAMES` is `as const satisfies readonly (keyof LogFields)[]`. That checks that each listed name is a key of `LogFields`, not the reverse. A key added to `LogFields` later but not to this array compiles, and `line()` silently drops it from every log line. NUT-220 is about to add `route`, `durationMs` and a user ID, which is exactly when this bites. | A field the developer passes, and the type accepts, vanishes from the output with no error; found only if a test happens to write that field. | Make the list exhaustive by construction, for example `const LOGGED: Record<keyof LogFields, true> = { code: true, reason: true, status: true, key_type: true };` and `const LOG_FIELD_NAMES = Object.keys(LOGGED) as (keyof LogFields)[];` (the one `as` is on a key list the compiler has just checked), or add a one-line unit test that fails when `keyof LogFields` and the list differ. |
| STD-12 | Minor | `docs/04-architecture/architecture.md:2694-2730` (§10 tests tree) | Coding Standards §3 (source tree is the reference); §8 | v1.0.27 updated the source tree and lists the first-round test files, but the files added by the fix pass and QA are not in the tests tree: `tests/config/sentry-contract-integrations.test.ts`, `tests/support/sentry-contract-integrations.ts`, `tests/support/nut-116-sentry-harness.ts`, `tests/support/nut-116-placeholders.ts`, `tests/acceptance/nut-116/` (11 files), `e2e/nut-116-qa-*.spec.ts` and `e2e/support/nut-116-qa-server.ts`. The "fourteen files" count for the tripwire support also changes. | The tree drifts again, as in round 1. | For `solution-architect` (not the developer): add them in the next architecture amendment. Routed under "Issues for other roles". |
| STD-13 | Info | PR #125 body; `tests/config/sentry-contract-options.test.ts:236-244`, `tests/support/sentry-contract-{init,names}.ts`, `tests/support/sentry-fixtures.ts` | Coding Standards §9; CLAUDE.md "do not weaken tests"; architecture §8 (edit the tripwire only for T5 and T7) | Edits to tests owned by other stories are disclosed for NUT-12, NUT-13, NUT-15 and NUT-19 `c73-*`. Three gaps in the disclosure: (1) the "Tests owned by other stories" paragraph does not name the tripwire files above, though the fix table says "T5 and T7 updated"; (2) in `sentry-contract-options.test.ts` two must-fail fixtures ("integrations", "a function for integrations") were replaced by "a second integrations key". I checked: the array form, a variable, a block body, a missing comparison and a pass-through are all must-fail in the new `tests/config/sentry-contract-integrations.test.ts:58-170`, so no coverage is lost; (3) the files table still lists "`AuthEvent` type" for `auth-events.ts`, which was removed. | None found in the code; the record is the gap. | Add one line to the Dev Record naming the tripwire files and the replaced fixtures, and drop "`AuthEvent` type" from the table. |
| STD-14 | Info | `tests/integration/sentry-envelope.test.ts` | Coding Standards §1 | STD-02 is accepted with its justification. The file grew 96 lines in this pass. If it needs another 100 or so, move the release-health block (case 4 in the header) into `tests/integration/sentry-envelope-release.test.ts`, which already needs its own process for the SDK's once-per-process setup (see the comment in `nut-116-sentry-harness.ts`). | None now | Revisit at the next change to this file. |
| STD-15 | Info | `.gitleaksignore:18-23`; commits `c2232dd`..`81d367a` | Coding Standards §9, §11 (Gitleaks) | The new entry follows the precedent in the same file (NUT-97 round 1, NUT-111): a comment naming the story, the commit and the finding, saying the value is synthetic and opens nothing, that it was fixed in the next commit (`84e236c`, the value is built at run time), and "Do not add a pattern or a path here"; the line is one exact `commit:path:rule:line` fingerprint. `reviewer-security` has confirmed the entry itself. Commit hygiene in the delta is good: ten commits, each Conventional with `[NUT-116]`, one logical change each (`fix(request-id)`, `fix(sentry)`, `feat(sentry)`, `docs(readme)`, `test(qa)`, `test(nut-12)`, `chore(gitleaks)`), no merge commit, no generated or secret file. | None | none |
| STD-16 | Info | whole delta | Coding Standards §2, §3, §4, §8, §10 | Good practice: `OPS_EVENTS` sits beside `AUTH_EVENTS` with the same shape (named `as const` object, doc comment per member giving level and fields, no string literals at call sites) and the email adapters and `/api/health` use it through `logError`/`logWarn`, so every log line goes through the allow-list and carries the request ID; `generateRequestId()` has no input, so there is nothing to trust; `/api/health` runs inside `withRequestContext` with a comment saying why; the `integrations` option is verbatim from architecture S3 with a comment, and the two quoted names (`"ProcessSession"`, `"Http"`) are the contract, held by the tripwire; the scrubber's header comment explains why `transaction` and `fingerprint` are dropped; the NUT-15 scan exemption is narrowed to the one literal `"NEXT_PUBLIC_SENTRY_"`; new test, support and e2e files follow the existing naming (`ac<n>-*.test.ts` under `tests/acceptance/<story>/`, `nut-<n>-qa-*.spec.ts`, story-named e2e support such as `nut-16-qa.ts`); the QA specs build credential-like values at run time, so no secret-shaped literal remains in HEAD. | n/a | n/a |

<details><summary>Detailed notes & code suggestions</summary>

### STD-11
**Current** (`src/server/log/log-event.ts:28-33`)
```ts
const LOG_FIELD_NAMES = [
  "code",
  "reason",
  "status",
  "key_type",
] as const satisfies readonly (keyof LogFields)[];
```
**Suggested**
```ts
// A key missing here is a compile error, so a field added to `LogFields` cannot be dropped silently.
const LOGGED_FIELDS: Readonly<Record<keyof LogFields, true>> = {
  code: true,
  reason: true,
  status: true,
  key_type: true,
};
const LOG_FIELD_NAMES = Object.keys(LOGGED_FIELDS) as ReadonlyArray<keyof LogFields>;
```
Coding Standards §10 allows `as` on validated data; here the key list was just checked by the compiler. If the team prefers no cast, a unit test asserting the two lists are equal is enough.
</details>

## Issues for other roles
- **solution-architect:** STD-12, the tests tree and the tripwire support count in §10 (next amendment, no urgency).
- **developer (Dev Record only):** STD-13, three lines in the PR description.
- **reviewer-security (cross-reference):** the BlueOak-1.0.0 licences from round 1 STD-10 (a); the `.gitleaksignore` entry is already confirmed.
- **reviewer-quality (cross-reference, not duplicated here):** whether the C54 (b) fallback for the `sessions` control (the PR body's "Release-health control (b)") is acceptable.
