# Review Report — NUT-19 C54 (a), PR #95 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...test/NUT-19-c54a-sentry-tripwire` (merge-base e3c4df7; master since moved to ae95a6a, docs only) |
| Commit reviewed | 8af7a04 |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The tripwire is test-only, fails closed in most cases, and is dormant today. **It cannot serve as the C54 (c) merge gate yet.** Its pass condition is the Sentry v10 control: `sendDefaultPii: false` plus `delete event.request`. `npm install @sentry/nextjs` now installs v11 (`latest` 11.27.0). v11 removes `sendDefaultPii` and replaces it with `dataCollection`, whose defaults collect cookies, headers, all HTTP bodies, user info, database query data and stack-frame local variables. So a v11 setup can pass this test and still send a `registerAction` date of birth, password or email to Sentry (SEC-01). The checks also run on all Sentry files joined together, not on each init, and an npm-alias install skips them (SEC-02, SEC-03). The "(b) passing" half of the hard stop depends on reviewers remembering it (SEC-04).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 3 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff origin/master...HEAD --stat` | 1 file, `tests/config/age-gate-redaction.test.ts` (+208/−4); no manifest, lockfile, source or config change |
| Master drift since merge-base | `git diff e3c4df7 origin/master --name-only` | docs only; the PR does not need a rebase for security reasons |
| Test file | `npx vitest run tests/config/age-gate-redaction.test.ts` | 39 passed; the repository check passes because Sentry is absent (no `@sentry/*` in `package.json`, `src/instrumentation.ts` has no Sentry import) |
| Detector probes (false negatives) | Pure detector functions copied into a scratch Node script (outside the repo), 8 cases | All 8 return `[]` (pass): P1 second init without `beforeSend`, P2 client init, P3 `delete` only in `beforeSendTransaction`, P4 conditional `delete`, P5 npm-alias install, P6 keywords only in a string literal, P7 `withServerActionInstrumentation({ formData })`, P8 `setUser({ email })` |
| Sentry SDK version and options | `npm view @sentry/nextjs dist-tags`; Context7 `/getsentry/sentry-javascript` MIGRATION.md; `@sentry/core@11.27.0` `build/types/types/options.d.ts` and `datacollection.d.ts` | `latest` = 11.27.0. `sendDefaultPii` is not in v11 `Options`. `DataCollection` defaults: `userInfo` true, `cookies` true, `httpHeaders` request+response, `httpBodies` all four targets, `databaseQueryData` true, `stackFrameVariables` true. `beforeSend` covers error/message events only; spans use `beforeSendSpan` |
| Secret scan | gitleaks/trufflehog not installed; grep of the diff for key/token/password/DSN patterns | No secrets. Fixtures use only package names and placeholder code. CI security job (Gitleaks) is green per brief |
| Dependency audit | not run | No dependency change in this PR; `npm audit --audit-level=high` runs in CI (`ci.yml:186`) |
| SAST | semgrep not installed | Manual review of the diff |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | **Major** | `tests/config/age-gate-redaction.test.ts:140-144`, `:163-164`, `:115-125` | A04 Insecure design / A09; CWE-359, CWE-693; NFR-04, AC-7, C54, D-033 (1) | The tripwire passes any config that has `sendDefaultPii: false` and `delete event.request`, which is the Sentry v10 model. The version npm installs today is v11 (11.27.0). v11 has no `sendDefaultPii` option. Its `dataCollection` defaults include `stackFrameVariables`, `databaseQueryData`, `userInfo`, `cookies` and all `httpBodies`. A developer adding v11 gets a `tsc` excess-property error on `sendDefaultPii`. Working around it with a cast, `@ts-expect-error` or a spread from a variable makes the tripwire pass, but the option does nothing. Deleting `event.request` leaves `exception.values[].stacktrace.frames[].vars` (the `registerAction` locals: date of birth, password, email), `contexts`/`extra`, `user`, breadcrumbs, and spans (which `beforeSend` never sees). The failure message at :163 tells the developer to use exactly this incomplete control. | The merge gate turns green on a setup that sends a `registerAction` date of birth, password or email to a third-party processor. This is the failure C54 exists to prevent. | Check by installed major. If `@sentry/*` is v11 or later (read the version from `package.json`/`package-lock.json`), require an explicit restrictive `dataCollection` in every init: `userInfo: false`, `cookies: false`, `httpBodies: []`, `databaseQueryData: false`, `stackFrameVariables: false`, and `httpHeaders` request deny or false. Report `sendDefaultPii` on v11 as a problem. For both majors, require `beforeSendSpan` (v11) or `beforeSendTransaction` (v10) whenever `tracesSampleRate`/`tracesSampler` appears. Change the failure message to match. Code below. |
| SEC-02 | Minor | `tests/config/age-gate-redaction.test.ts:127-146` (joined at :134) | A04; CWE-693; NFR-04 (server-side only) | All Sentry-mentioning files are joined into one string, so one compliant init covers every other init. Probes P1/P2: `sentry.edge.config.ts` or `instrumentation-client.ts` with a bare `Sentry.init({ dsn })` passes. P3: a `delete event.request` inside `beforeSendTransaction` satisfies the check while `beforeSend` is the identity. Architecture NFR-04 says Sentry is server-side only, but nothing enforces that. | A second runtime (edge, client) can report without scrubbing while CI stays green. | Run the checks per `Sentry.init(` call or per file that contains `init(`, not on the joined text. Fail outright when a client entry (`instrumentation-client.*`, `sentry.client.config.*`, or any `"use client"` file) imports `@sentry/`, per NFR-04. Look for the `delete` inside the `beforeSend` body (or the module it names), not anywhere in the file. |
| SEC-03 | Minor | `tests/config/age-gate-redaction.test.ts:91`, `:102-108`, `:210` | A06 / A08 supply chain; CWE-693 | Only dependency **keys** are matched. P5: `"err-tracker": "npm:@sentry/nextjs@^11"` plus `import … from "err-tracker"` keeps the tripwire dormant. The test title at :210 claims aliased installs are covered, but only an alias whose import still says `@sentry/` is. `package-lock.json` is not read, and neither are `overrides`/`bundleDependencies`. | A renamed or transitively pulled-in Sentry SDK goes unnoticed. The C54 (c) reviewer check on `package.json` diffs can miss it as well. | Also match values `/^npm:@sentry(-internal)?\//` in every section and in `overrides`. Treat any `node_modules/@sentry/` or `node_modules/@sentry-internal/` key in `package-lock.json` `packages` as "Sentry present". Fix the test title at :210. |
| SEC-04 | Minor | `tests/config/age-gate-redaction.test.ts:76-84`, `:158-166` | C54 (c), D-033 (1); A04 | C54 (c) needs (a) on master **and (b) passing**. Once Sentry is present, this test checks only (a). A PR that adds `@sentry/nextjs` with a config that satisfies the regex goes green in CI even if the STORY-01.08 runtime test does not exist. The "(b)" half depends only on reviewer-security remembering it. | The hard stop is procedural, not mechanical, for the one condition that proves behaviour. | When Sentry is present, also assert that the runtime test exists. For example, require a `tests/**/sentry-*.test.ts` or `src/**/*.sentry.test.ts` that references `registerAction` and a stub transport. The runtime proof is then CI-enforced and no longer depends on review alone. |
| SEC-05 | Info | `tests/config/age-gate-redaction.test.ts:111-125` | — | Limits of a source-level regex check. P4: a conditional `delete` passes. P6: keywords in a string literal pass. `stripComments` also removes code after `//` inside strings. All of these need a developer to write odd code. They are acceptable because the test says it is a tripwire only (:84) and the runtime test (b) is the real proof. | Low | No change needed. If SEC-02 moves to per-init parsing, the TypeScript compiler API (already a dev dependency through `typescript`) can replace the regexes. |
| SEC-06 | Info | whole diff | — | Good practice. It fails closed when Sentry is present with no init file, and when only an import exists without a dependency entry. It scans all four dependency sections, ignores comments, excludes `src/generated` and test files, and its detector self-tests include negative controls. It adds no dependency or secret, and the fixtures are placeholder code only. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01 — version-aware pass condition
**Current** (`:140-144`, `:163`)
```ts
if (!/\bsendDefaultPii\s*:\s*false\b/.test(code)) problems.push("sendDefaultPii is not false");
...
"Sentry is present without request-data scrubbing. Set sendDefaultPii: false and add a beforeSend that deletes event.request ..."
```
**Suggested** (sketch; `sentryMajor` reads the installed or declared version)
```ts
const V11_REQUIRED = [
  /\buserInfo\s*:\s*false\b/,
  /\bcookies\s*:\s*false\b/,
  /\bhttpBodies\s*:\s*\[\s*\]/,
  /\bdatabaseQueryData\s*:\s*false\b/,
  /\bstackFrameVariables\s*:\s*false\b/,
];
if (sentryMajor >= 11) {
  if (!/\bdataCollection\s*:/.test(code)) problems.push("dataCollection is not set (v11 defaults collect PII)");
  for (const rule of V11_REQUIRED) if (!rule.test(code)) problems.push(`dataCollection missing ${rule.source}`);
  if (/\bsendDefaultPii\b/.test(code)) problems.push("sendDefaultPii does nothing on v11");
} else if (!/\bsendDefaultPii\s*:\s*false\b/.test(code)) {
  problems.push("sendDefaultPii is not false");
}
if (/\btraces(SampleRate|Sampler)\b/.test(code) && !/\bbeforeSend(Span|Transaction)\b/.test(code)) {
  problems.push("tracing on without a span/transaction scrubber");
}
```
Add one detector self-test per new rule, including a v11 config that the current code wrongly passes:
`Sentry.init({ ...({ sendDefaultPii: false } as object), beforeSend(e) { delete e.request; return e; } })`.

Also consider an allow-list for the `beforeSend` body instead of the current deny-list. Build the outgoing event from the exception type, the stack function/file/line without `vars`, the level and the request-ID tag. Deleting known-bad fields misses new SDK fields. This is a design point for STORY-01.08; see Issues for other roles.

</details>

## Issues for other roles
- **solution-architect:** the architecture NFR-04 row (§7) and the §8 B3 threat row state the control as "`sendDefaultPii: false`, `beforeSend` strips request bodies/cookies/headers". That holds only for SDK v10. Please restate it for v11: an explicit restrictive `dataCollection`, `stackFrameVariables: false`, `beforeSendSpan` if tracing is on, and an allow-list `beforeSend`. Please also say whether to pin v10 or adopt v11.
- **scrum-master (C54 (b), STORY-01.08 AC):** the runtime test must check the **whole serialised envelope**, including spans/transactions if tracing is on. Checking only `event.request` is not enough. The test throws from `registerAction` with placeholder values (for example `dob = 2000-01-01`, `email = user@example.test`, `password = <placeholder>`), captures through a stub transport, and asserts that none of those strings appear anywhere in the payload. That includes stack-frame `vars`, `contexts`, `extra`, `user`, breadcrumbs and Prisma error messages. Prisma validation errors can echo the call's arguments.
- **master:** SEC-01 is a small change (about 20 lines and tests). If master would rather not hold the Sprint 2 merges behind it (D-039 (3)), the alternative is to accept #95 now with SEC-01 as a condition on C54 (c). In that case no `@sentry/*` PR may merge until the tripwire checks for v11. That is master's ruling; the reviewer recommends fixing before merge.
</content>
</invoke>
