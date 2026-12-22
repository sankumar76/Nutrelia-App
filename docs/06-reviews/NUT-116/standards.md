# Review Report — NUT-116 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-116-observability-core` (PR #125) |
| Commit reviewed | e4a10a6 |
| Date | 2026-12-21 |
| **Verdict** | **REQUEST CHANGES** (one Major: the new `SENTRY_DSN` variable and the S6 refusal are not in the README) |

## Summary
The change follows the standards well: lint, Prettier and the exact pin are clean, the new modules sit in the right layers, `LogFields` stays closed, the request ID cannot be set by a caller, and the Dev Record discloses every edit to another story's tests. One thing blocks merge. The README documents every other environment variable, but not `SENTRY_DSN` or the new rule that every other `SENTRY_*` / `NEXT_PUBLIC_SENTRY_*` name stops the build and the boot (STD-01). The other findings are Minor or Info and are cheap to fix.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 4 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Prettier, changed files only (39 added or modified files, `.env*` and the lockfile excluded) | `npx prettier --check <changed files>` | pass: "All matched files use Prettier code style!" |
| ESLint, changed files only (project config, includes `no-eval`, `import/order`, `jsx-a11y`, strict type-checked) | `npx eslint --no-warn-ignored <changed files>` | exit 0, no errors, no warnings |
| Type-check, build, tests, e2e | not run (brief: no builds, no e2e, no full lint). Dev Record and CI run 50863449441 on e4a10a6 report them green | not re-verified here |
| Lockfile diff, `package-lock.json` at master vs e4a10a6 | node script over `packages` | 79 added, 0 removed, 0 changed versions: confirms the Dev Record |
| Dependency pin | `package.json:35` | `"@sentry/nextjs": "11.27.0"`, exact, the only direct `@sentry/*` (architecture §8 S1) |
| Secret scan by eye over the diff | n/a | only `example.test` data; no DSN, key or token |
| `.env.example` | read blocked by a deny rule in this session | not reviewed; the diff stat shows one added line (`SENTRY_DSN=`, per the Dev Record). I did not work around the denial |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Major | `README.md:19-20` (env paragraph), `README.md:25-38` (variable list), no change to README in the diff | Coding Standards §8; reviewer checklist 8 ("README/config docs updated when configuration changed"); AC-6; architecture §8 S6, §9.5 action 8b | `SENTRY_DSN` is new configuration, and the app now refuses to build or boot when any other `SENTRY_*` or `NEXT_PUBLIC_SENTRY_*` name is present, even an empty one. README has a section for each other variable group (Database, Email, Preview seed, `vercel-build`) and none for this. | A developer or operator who adds `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE`, or installs Vercel's Sentry integration (which adds `SENTRY_*` variables) gets a failed build with no README guidance. Nothing says that the DSN is optional, https-only, set by hand in Preview only, or that no DSN means no Sentry. | Add a short "Error tracking (Sentry)" section after "Email" (see detailed notes). |
| STD-02 | Minor | `tests/integration/sentry-envelope.test.ts:1-649` | Coding Standards §1 (files ≤ 400 lines; justify exceptions inline) | The new file is 649 lines and carries no inline justification for exceeding the limit. Other integration tests are over 400 lines too (`qa-nut-97-login-throttle.test.ts` 887), so this follows precedent, but the standard asks for a justification or a split. | Harder to review and to find a case; the file holds four concerns (AC-5 envelopes, release health, S6 boot with SEC-02, negative path). | Either add one sentence to the header comment (lines 13-27) saying why the proof stays in one file (T8 requires this exact path and the stub transport is shared), or move the S6 / SEC-02 block (lines 465-622) to `tests/integration/sentry-envelope-s6.test.ts` and keep T8's strings in the first file. |
| STD-03 | Minor | `src/server/log/sentry-scrub.ts:121-124,127,131,151,157` | Coding Standards §1 (DRY; the rule of three is passed) | `typeof x === "string" ? x : undefined` is written seven times, and the boolean form three times, next to existing one-line helpers (`finiteNumber`, `matching`, `strings`). `scrubFrame` is mostly this repetition. | Noise in the security-sensitive file; a later key is easy to get subtly wrong (for example forget the `typeof`). | Add `const text = (v: unknown) => (typeof v === "string" ? v : undefined);` and `const flag = (v: unknown) => (typeof v === "boolean" ? v : undefined);` beside `finiteNumber`, then `...optional("filename", text(frame["filename"]))`. Behaviour is unchanged; the 48 scrub tests cover it. |
| STD-04 | Minor | `docs/04-architecture/architecture.md:2369-2372` (§10 source tree on master) | Coding Standards §3 ("follow the source tree in the architecture"); §8 | The tree has no entry for `src/lib/request-id.ts`, `src/server/log/request-context.ts`, `with-request-context.ts`, `auth-events.ts` or `src/server/config/sentry-env.ts`, and its `log/` entry still says "log-event.ts: closed `code`/`reason`/`status` fields" although `LogFields` now has `key_type` and every line carries `requestId`. The tests tree also lacks the new `tests/config` files. | The tree is the layering reference for later stories and reviews. | For `solution-architect` (not the developer): list the five files with one-line purposes in §10 and update the `log/` entry. See "Issues for other roles". |
| STD-05 | Minor | `src/server/log/auth-events.ts:42` | Coding Standards §1 (no dead code; YAGNI); checklist 11 | `export type AuthEvent` has no consumer in `src/` or `tests/`. `logError`, `logInfo` and `logWarn` take `event: string` (`log-event.ts:38,46,51`), so the type does not constrain anything; the AC-3 scan test is what enforces the set. | A type that looks like a guard but guards nothing can mislead the next developer into thinking a wrong event name will not compile. | Remove the type, or keep it and say in its doc comment that the loggers deliberately accept any `string` and the source scan is the control. |
| STD-06 | Info | commits `c2ed692`, `c3bca3f`, `3836766` | Coding Standards §9 (Conventional Commits with story ID; one logical change per commit) | `c2ed692` is the default "Merge remote-tracking branch 'origin/master' into …" message (no type, no `[NUT-116]`). `c3bca3f` combines four changes (AUTH_EVENTS, log fields, request ID at the boundary, `no-eval`); `3836766` combines the dependency, the init and the envelope test. Branch name, PR title and the other seven commit subjects conform. | Low: the PR is squash-merged, so only the squash message survives. | Use a squash title such as `feat(observability): request ID, auth event catalogue and Sentry contract [NUT-116]`. For later merges use `chore: merge origin/master into NUT-116 [NUT-116]`, as `9dd72e7` did. |
| STD-07 | Info | `tests/integration/auth-login.test.ts:254`, `tests/integration/auth-session.test.ts:161` | Coding Standards §6 (conventions only) | `expect(logged).not.toContain("login.failed")` (line 254) matches as a substring of the retained event `auth.login.failed`. It passes only because refusals go through `console.warn` and `logged` reads `console.error` calls. The `"logout.failed"` check at `auth-session.test.ts:161` has no such overlap and is fine; it is listed for symmetry. | Would fail for the wrong reason (or pass for the wrong reason) if a refusal were ever logged at error level. | Match the quoted JSON key: `not.toContain('"event":"login.failed"')`. Test adequacy is `reviewer-quality`'s call; this is only the convention note. |
| STD-08 | Info | `tests/acceptance/nut-19/c73-scope.test.ts:18-24`, `tests/config/sentry-contract-guard.test.ts:63-70`, `tests/acceptance/nut-15/source-scans.test.ts:55-58`, `tests/acceptance/nut-12/helpers.ts:76`, `src/actions/auth.test.ts:20`, `tests/integration/qa-nut-19-register.test.ts:22`, `src/proxy-request-id.test.ts` | Coding Standards §9 (unrelated changes); CLAUDE.md "do not weaken tests" | Edits to tests owned by other stories. I checked each one against its diff: all are consequences of this story (Sentry now installed, `sentry-env.ts` now imported by `env-schema.ts`, `next/headers` now read by the action boundary), all are listed in the Dev Record, and the negative fixtures are unchanged. The `c73-scope` assertion changes from "dormant" to "active and no problem". The `NEXT_PUBLIC_` scan exemption is by file name with a comment saying why. No assertion was removed. | None found. | Optional: `qa-engineer` confirms the NUT-19 and NUT-12 acceptance edits at G7, since they own those files. |
| STD-09 | Info | whole diff | Coding Standards §2, §4, §5, §8, §10 | Good practice: `import "server-only"` on `log-event.ts`, `request-context.ts`, `with-request-context.ts`, `sentry-scrub.ts`; `sentry-env.ts` and `env-schema.ts` stay pure for `scripts/vercel-build.ts`; `request-id.ts` is pure and shared with the proxy; the request ID is added last in `line()` and is not a `LogFields` member, so a caller cannot set or forge it; the ID pattern rules out header and log injection; the env refusal prints names only and replaces an unprintable name; no `any`, no `!`, no `@ts-ignore`, no TODO, no debug output (the only `console.*` are the logger and the existing boot error); named exports only; doc comments explain why. The pin is exact and the lockfile change is additions only. | n/a | n/a |
| STD-10 | Info | `package-lock.json` (`glob`, `minipass`, `path-scurry`, `path-scurry/lru-cache`); `src/proxy.ts:40` | Coding Standards §5 (new dependency: licence check); §3 (shared modules) | (a) Four transitive packages are licensed BlueOak-1.0.0 (permissive, OSI-approved; no copyleft was found in the 79 added packages). The standard asks for a licence check, and the Dev Record does not mention one. (b) `proxy.ts` reads `process.env.VERCEL` directly, not through `getEnv()`. The proxy already reads `process.env.NODE_ENV` the same way, `env.ts` is `server-only`, and architecture §9.3 prescribes "read only when `VERCEL` is `1`", so I accept it. | Low | (a) Say in the PR that the licences were checked, or let `reviewer-security` record it with the dependency review. (b) none. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current:** `README.md` has the variable block at lines 25-38 (APP_ENV, DATABASE_URL…, BETTER_AUTH_SECRET, RATE_LIMIT_HMAC_SECRET) and a sentence at lines 19-20 ("The server refuses to start when a required variable is missing or malformed"). `SENTRY_DSN` and the S6 refusal appear nowhere.

**Suggested** (place after the "Email" section; adapt wording):
```md
## Error tracking (Sentry)

`SENTRY_DSN` is optional. Without it the app serves normally and sends nothing; with it, server errors go to Sentry
through `src/sentry.server.config.ts` after `beforeSend: scrubSentryEvent` has removed everything but fixed codes
(architecture section 8, "Sentry contract"). Use an `https` project address, set by hand in the Vercel **Preview**
environment only (never in a committed file, never `NEXT_PUBLIC_`).

No other variable that starts with `SENTRY_` or `NEXT_PUBLIC_SENTRY_` is accepted, in any letter case and even when
empty: the build (`vercel-build`) and the boot stop with an error that names the variable, never its value. The SDK
reads tracing and debug settings from those names and they would bypass the scrubber. Do not install Vercel's Sentry
integration, because it adds such variables.

Every response carries an `x-request-id` header, and server log lines and `INTERNAL` action results carry the same ID
(never shown on a page). `x-vercel-id` is used only on Vercel; a client-sent `x-request-id` is ignored.
```
Also add `SENTRY_DSN=` (commented, with "optional") to the README's variable list only if `.env.example` is meant to mirror it; `.env.example` already has the line per the Dev Record.

### STD-03
**Current** (`sentry-scrub.ts:119-135`)
```ts
...optional("filename", typeof frame["filename"] === "string" ? frame["filename"] : undefined),
...optional("abs_path", typeof frame["abs_path"] === "string" ? frame["abs_path"] : undefined),
```
**Suggested**
```ts
const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
...optional("filename", text(frame["filename"])),
...optional("abs_path", text(frame["abs_path"])),
```

### STD-07
**Suggested**
```ts
expect(logged).toContain('"event":"auth.login.error"');
expect(logged).not.toContain('"event":"login.failed"');
```
</details>

## Issues for other roles
- **solution-architect:** update architecture §10 (source tree and tests tree) for the files in STD-04, and the `log/` entry text. Optional: record the licence note of STD-10 (a) in the dependency list.
- **reviewer-quality (cross-reference, not duplicated here):** deviations 1 to 4 in the Dev Record (AC-2 fields not added, AC-6 wording versus S6, no `tags.request_id` on the report, release-health sessions and tripwire T5) are design and correctness questions for the PO and architect.
- **reviewer-security (cross-reference):** SEC-02 four steps, `no-eval`, the exact pin, the release-health `session` envelopes, and the licence note in STD-10.

## Previous Findings (re-review only)
First review; none.
