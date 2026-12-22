# Review Report — NUT-19 C54 (a) (PR #95) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...test/NUT-19-c54a-sentry-tripwire` |
| Commit reviewed | 8af7a04 |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
A good test-only change. It reads `package.json` as JSON, strips comments, and tests its own detector, which already found one real regex bug. It is dormant on today's tree, as it should be. But the detector **passes two plausible non-compliant setups**, and failing on those is its only job. (1) It joins every Sentry-related file into one string, so one scrubbed init makes a second, bare init pass. That second init is the standard Next.js layout of server, edge and client configs. (2) It reads `delete event.request?.data` as "the whole request is deleted". That is the natural way to write the line under strict TS, and it keeps cookies and headers. Both fixes are small. Neither needs a production change.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Target file | `npx vitest run tests/config/age-gate-redaction.test.ts` (wt-s2-dev1, 8af7a04) | 1 file, **39 passed**, 10.5 s |
| Diff scope | `git diff origin/master...HEAD --stat` | 1 file, +208 / −4. Only the `it.todo` was removed; the 27 earlier tests are unchanged |
| Detector probe | The detector functions were copied verbatim into a scratch Node script (outside the repo) and fed 10 edge cases | Results are cited per finding below (P1–P10) |
| Full suite, lint, tsc, CI | not re-run (G5 evidence: lint 0, tsc 0, 3,167 pass, CI green) | — |

Probe results (`[]` = detector passes):
P1 wizard layout, server scrubbed, edge `Sentry.init({ dsn })` → `[]` · P2 `delete e.request?.data` only → `[]` ·
P3 `delete e.request["data"]` only → `[]` · P4 identity `beforeSend`, `delete ctx.request` in another Sentry file → `[]` ·
P5 a string `"@sentry/*"` in `next.config.ts` swallows `sendDefaultPii: true` in the next file → `[]` ·
P6 comment `(@sentry/nextjs)` only, no dependency → fails ·
P7 `tracesSampleRate: 1` with no span hook → `[]` · P8 `e.request = undefined` → `[]` (correct) ·
P9 destructuring `({ request, ...rest }) => rest` → fails (false failure) · P10 `@sentry-internal/...` import, no dependency → `[]`.

## AC conformance (C54 (a), #82 part 1, D-033 (1), NFR-04 row)
| Requirement | Implemented in | Tested by | Result |
|-------------|----------------|-----------|--------|
| Replace the `it.todo` | `age-gate-redaction.test.ts:157-165` | repository check | Met |
| Dormant while no `@sentry/*` exists | `:131` | repository check + detector "is dormant…" | Met. It is over-eager on comments (QLT-04) |
| Fails when a dependency arrives without a `beforeSend` that drops request data (body, cookies, headers) | `:115-125`, `:136-139` | 5 detector tests | **Partial.** False pass with partial `?.`/`[]` deletes (QLT-02), and with the hook in one init only (QLT-01) |
| Fails when `sendDefaultPii` is not explicitly `false` | `:140-144` | detector "true, missing, expression" | **Partial.** A second init with no `sendDefaultPii` passes (QLT-01), and `true` can be hidden by comment stripping (QLT-03) |
| Fails when a Sentry init file or import arrives without a dependency (D-033 "or a Sentry init file") | `:128-131` | detector "hoisted or aliased install" | Met for `@sentry/`. Not met for `@sentry-internal/` imports (QLT-04) |
| Proves no DOB / password / email / cookies / headers reach an event | — | — | Out of scope by design (C54 (b), STORY-01.08). Stated in the header comment `:78-84` (QLT-08) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | **Major** | `tests/config/age-gate-redaction.test.ts:134-144` | C54 (a), NFR-04 row, AC-7 | All Sentry-related files are joined into one string. `beforeSend`, `sendDefaultPii: false` and `delete x.request` then only need to appear **somewhere** in that string, not in each `Sentry.init`. P1: the usual `@sentry/nextjs` layout (`sentry.server.config.ts` + `sentry.edge.config.ts` + `instrumentation-client.ts`, all `init` calls) passes when only one of them is scrubbed. P4: an identity `beforeSend` passes when any other Sentry file deletes some `*.request`. | The tripwire goes green on a setup that sends request headers and cookies from the second runtime. The architecture also forbids a client SDK, and the check is silent on one. C54 (b) runs only the `registerAction` (Node) path, so it would not catch an edge or client init either. | Check each file that contains an `init(` call on its own. Each such file must contain `sendDefaultPii: false` and `beforeSend`, and either drop the request itself or name an identifier whose module (any candidate file) drops it. Add P1 and P4 as negative detector tests. Optionally fail on `instrumentation-client.*` / `sentry.client.config.*` (architecture §C15: server-side only; cross-ref reviewer-security). |
| QLT-02 | **Major** | `:117`, `:121-123` | C54 (a) "drops request data" | The whole-request regex `delete\s+[\w.]+\.request\b(?!\s*\.)` only rules out a following `.`. So `delete event.request?.data` (P2) and `delete event.request["data"]` (P3) both count as "the whole request is deleted". Under strict TS, `?.` is the natural spelling, because `ErrorEvent.request` is optional. The per-part branch, for its part, does not accept `?.`. | A `beforeSend` that drops only the body passes, while cookies and headers still go to Sentry. This is exactly the partial case the detector test at `:255` says it rejects. | Change the lookahead to `(?!\s*(\?\.|\.|\[))`. In the per-part regex accept `\.request(\?)?\.${part}` (and `["${part}"]`). Add tests: `delete event.request?.data;` alone → fails; the same for all three parts → passes. |
| QLT-03 | Minor | `:111-112`, `:134` | — | Comments are stripped **after** the files are joined, and the stripper cannot tell strings from comments. A `/*` inside a string (for example a `"@sentry/*"` glob in `next.config.ts`) deletes everything up to the next `*/`, even one in another file (P5). Stripping can only remove matches, so the one check it can defeat is the negative `sendDefaultPii: true` check. | It is unlikely, but it is a silent false pass that runs across file boundaries. | Strip comments per file before joining. Better: use the TypeScript scanner (`typescript` is already a devDependency) to drop comment trivia, or the AST to read `init({...})` properties. That would also resolve QLT-01, QLT-02 and QLT-09 together. |
| QLT-04 | Minor | `:129-131` | — | The detector's two sides do not match. (a) The dormancy check tests raw source, so a comment such as `// Sentry (@sentry/nextjs) arrives in STORY-01.08` in `src/instrumentation.ts` turns the tripwire on with no dependency and fails the suite (P6). That file already carries a STORY-01.08 comment at `src/instrumentation.ts:15-16`. (b) `SENTRY_PACKAGE` covers `@sentry-internal/`, but the import check `/@sentry\//` does not, so P10 stays dormant. | (a) A false red on a harmless comment. (b) A small detection gap. | Run the import check on `stripComments(file.source)` and use `/@sentry(-internal)?\//` in both places. |
| QLT-05 | Minor | `:136-144` | NFR-04 row | The detector requires `beforeSend` only. Per the current Sentry docs (Next.js "Scrubbing Data"), `beforeSend` applies to error and message events only. Spans (span streaming is the v11 default) use `beforeSendSpan`, and logs use `beforeSendLog`. P7: `tracesSampleRate: 1` with no span hook passes. | If STORY-01.08 turns on tracing or `enableLogs`, request-derived data can leave by a path that `beforeSend` never sees. | Fail when `tracesSampleRate`, `tracesSampler` or `enableLogs` appears without `beforeSendSpan` / `beforeSendLog`, or fail when tracing appears at all until the architect allows it. Issue for the solution-architect: the NFR-04 row names only `beforeSend`. |
| QLT-06 | Minor | `:118`, `:122` | Test adequacy | The `= undefined` branches (whole request and per part) have no detector test. There is also no test with more than one init file, and no test for `?.` or bracket access. | A regression in these branches would go unnoticed, and the tripwire is dormant, so the repository check never exercises them. | Add tests: `event.request = undefined` → passes; P1, P2, P3, P4 → each fails. |
| QLT-07 | Info | `:115-125` | — | False failures on compliant shapes: destructuring `({ request, ...rest }) => rest` (P9), a quoted key `"sendDefaultPii": false`, and a scrubber module that does not import from `@sentry/`. | Safe direction. The failure message names the shape it expects. | Accept, or widen when STORY-01.08 picks a shape. |
| QLT-08 | Info | `:78-84` | AC-7, C54 (b) | **Would it fail if DOB, password, email, cookies or headers reached a Sentry event? No, not by observation.** It is a source-shape check. It does not prove that the hook is attached to the init, that it returns the scrubbed event, or that PII stays out of `event.user`, `extra`, `contexts`, breadcrumbs or exception messages. The header comment says this honestly. The existing test at `:33` (no `Sentry.` / `capture*` on the register path) complements it. | — | Issue for the scrum-master (STORY-01.08 / C54 (b)): the runtime test should assert on the **whole serialised event** (no DOB, password or email anywhere, and no `request.cookies`, `request.headers` or `request.data`), not only on `event.request`. |
| QLT-09 | Info | whole diff | — | Good practice: JSON-parsed manifest across four dependency sections, look-alike names rejected, comment stripping, the detector's own tests (which found the `\s*` backtracking bug at `:141-142`), the recorded negative controls in the PR, and helpers reused from `tests/support/files.ts`. | — | — |

<details><summary>Suggested code (QLT-01, QLT-02)</summary>

### QLT-02
**Current** (`:117`)
```ts
if (/delete\s+[\w.]+\.request\b(?!\s*\.)/.test(source)) return true;
```
**Suggested**
```ts
if (/delete\s+[\w.]+\.request\b(?!\s*(\?\.|\.|\[))/.test(source)) return true;
// per part:
`(delete\\s+[\\w.]+\\.request\\??\\.${part}\\b|[\\w.]+\\.request\\??\\.${part}\\s*=\\s*undefined\\b)`
```

### QLT-01 (shape)
```ts
const inits = mentioning.filter((f) => /\binit\s*\(/.test(stripComments(f.source)));
if (dependencies.length > 0 && inits.length === 0) problems.push("no Sentry.init found");
for (const init of inits) {
  const code = stripComments(init.source);
  // sendDefaultPii and beforeSend must be in this init's file; the request drop may live in a scrubber module
  ...per-file checks, prefixing each problem with init.path...
}
```
</details>

## Issues for other roles
- **scrum-master (STORY-01.08, C54 (b)):** see QLT-08. Assert on the whole serialised event, and cover every runtime that has an init (QLT-01).
- **solution-architect:** see QLT-05. The NFR-04 row should say which hooks are required if tracing or logs are enabled.
- **reviewer-security:** client-side init detection (QLT-01, optional part) and the `package.json` check at each gate (C54 (c)).
