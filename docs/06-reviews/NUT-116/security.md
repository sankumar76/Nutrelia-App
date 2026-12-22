# Review Report — NUT-116 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-116-observability-core` (PR #125) |
| Commit reviewed | e4a10a6 |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The Sentry contract holds at e4a10a6. There is one Node.js `init`. All `dataCollection` is off, and `beforeSend` is a
real allow-list. `spotlight` and `debug` are `false`. The client bundle has no SDK and no DSN, and no auth token
exists anywhere. The S6 env allow-list runs before the init file is imported. The request ID cannot be forged into a
log line or a header: the client value is always overwritten, the format is checked twice, and every log line is
written with `JSON.stringify`. The new dependency has no known vulnerability, no install script and verified registry
signatures. The guard tests owned by other stories were not weakened. Four Minor findings remain. The largest is that
the scrubber keeps the raw URL path in `transaction`, although architecture S4 asks for the route pattern. The
release-health sessions (#140) carry no personal data today, but they do not pass through the scrubber.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 6 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit | `npm audit` (worktree at e4a10a6) | 0 vulnerabilities (all severities, prod and dev) |
| Registry signatures / provenance | `npm audit signatures` | 1101/1101 verified registry signatures, 0 invalid, 0 missing. 545 packages have provenance attestations, but **no `@sentry/*` package has one** (Info SEC-I3) |
| Lockfile delta | `package-lock.json` base vs head, compared by package key | 79 added, **0 changed, 0 removed**. All resolve from `registry.npmjs.org` with `sha512` integrity. **No added package has `hasInstallScript`**. Licences: 72 MIT, 4 BlueOak-1.0.0, 2 Apache-2.0, 1 FSL-1.1-Apache-2.0 (`sentry@0.50.0`, SEC-I3) |
| Version pin | `package.json`; `node_modules/@sentry/nextjs/package.json` | `"@sentry/nextjs": "11.27.0"` exact; the installed copy is 11.27.0 (latest is 11.29.0) |
| Secret scan | gitleaks/trufflehog/semgrep are not installed locally. I grepped the diff (excluding `.env*` and the lockfile) for key, token, password, DSN, bearer, private key, AWS, `ghp_` and `user@host` URL patterns, and checked the CI `security` job (gitleaks full history, `npm audit --audit-level=high`, semgrep `p/typescript p/react p/nextjs`) on e4a10a6 | No real secret. Hits are synthetic only: `TEST_DSN = https://publickey@o0.ingest.example.test/1`, labelled test passwords, `postgresql://user:password@localhost`. The CI `security` job passed on run 50863449441 |
| DSN / SDK not in client bundle | Grepped the existing `.next` build of c2ed692 (`.next/static` and `.next/server`). e4a10a6 changes only a test file | `.next/static`: **no** `sentry`, `ingest` or `SENTRY_DSN`. `.next/server`: the variable name only, plus the SDK's own doc examples (`https://examplePublicKey@o0.ingest.sentry.io`). `next.config.ts` is unchanged (no `withSentryConfig`, no tunnel route). No `instrumentation-client.ts`, `sentry.client.config` or `sentry.edge.config` |
| Targeted unit tests | `npx vitest run --maxWorkers=1` over `sentry-scrub`, `request-id`, `proxy-request-id`, `request-context`, `log-event`, `log-event-request-id`, `tests/config/sentry-env`, `tests/lint/no-eval`, `tests/config/auth-events`, `tests/config/sentry-contract-guard`, `tests/acceptance/nut-19/c73-scope` | 11 files, 335 passed, 0 failed |
| SDK source check | Read `@sentry/nextjs` `common/captureRequestError.js` and `@sentry/core` `server.js` (http server integration, request-session aggregates) | Basis for SEC-01 and SEC-02 |
| CI | `pull_request_read get_check_runs` | quality, security, e2e 1/2 and e2e 2/2 all passed on e4a10a6 |

Not run, per the brief: build, e2e, the full suite, and `tests/integration/sentry-envelope.test.ts` (it starts the QA
app). Its CI result on e4a10a6 is green.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `src/server/log/sentry-scrub.ts:113-117`, `:219-220` | A01/A09 info exposure, CWE-532; arch §8 S4 ("`transaction` (route pattern…)"); AC-4 | `routeOf` removes only the query and fragment. The raw path is kept. For `onRequestError` the SDK sets the route pattern (`POST /diary/[date]`). But the SDK's HTTP server integration names every incoming request `METHOD /raw/path` (`@sentry/core` `server.js`, `bestEffortTransactionName`). So an event from the default uncaught-exception or unhandled-rejection handlers during a request is sent as `GET /diary/2026-12-20`. `fingerprint` is copied as free text without any check. | Today the only dynamic segment is a diary date, and the event carries no identity. By design, reset and verify tokens travel in the URL fragment (arch v1.0.18/1.0.19). The risk comes later: the first route whose path segment holds a handle, token or other identifier would send it to Sentry. That would bypass the "free text is REDACTED" rule and contradict the S4 wording. | Keep `transaction` only when every path segment is a static word or a `[param]` placeholder. Otherwise send a fixed `REDACTED` route. Give `fingerprint` the same shape check, or keep only `{{ default }}`. Add unit cases for a raw dynamic path and a free-text fingerprint. See the snippet below |
| SEC-02 | Minor | `src/sentry.server.config.ts:15-38`; `tests/integration/sentry-envelope.test.ts:410-454` | A04 insecure design; arch §8 S3/S4/S5; NFR-04; follow-up #140 | When a release is known (`VERCEL_GIT_COMMIT_SHA` on the host), the SDK sends release-health envelopes that never pass through `beforeSend`. There are two kinds: the process `session` item and the request-mode `sessions` aggregates (`client.sendSession({ aggregates })` in the HTTP server integration). The new test pins the `session` keys (`did`, `ip_address` and `user_agent` are absent). It does not cover the `sessions` aggregate type, because the QA app is driven in-process, not through `node:http`. | No personal data is sent today. A session holds a random `sid`, timestamps, status and counts, and attrs `{ release, environment }`. `setUser` cannot be imported (T7), so `did` stays empty. The weakness is the contract: it claims nothing leaves without the allow-list, yet this channel is unscrubbed and production-only (CI and local have no release, so the AC-5 cases never see it). | The architect rules on #140 **before H6b sets a real DSN** (13 Jan). Either (a) accept sessions in S3/S4 and widen the test to the `sessions` aggregate item (allowed keys `aggregates[].{started,exited,errored,crashed}`, `attrs.{release,environment}`), or (b) amend T5 to allow dropping `ProcessSession` and setting `httpIntegration({ sessions: false })`. Either way, keep a test that fails if a session ever carries `did`, `ip_address` or `user_agent` |
| SEC-03 | Minor | `src/lib/request-id.ts:34`; `src/proxy.ts:38-41` | A04 / STRIDE R (repudiation), CWE-348; arch §9.3 "Request ID" | On Vercel the client-facing value of `x-vercel-id` is trusted, on the assumption that "on Vercel the platform sets it". The diff and the architecture do not show that Vercel overwrites a client-sent `x-vercel-id` on the way to the function. | The format check stops log and header injection, so a spoofed value can only be a well-formed ID. If Vercel passes the client value through, an attacker can choose the request ID of their own requests. They could reuse one ID across many requests, or copy an ID quoted to a tester, to muddy correlation during an incident. Low impact, no data exposure. | QA test idea for the first preview with this build: send `x-vercel-id: AAAAAAAA-spoof` and confirm that the response `x-request-id` is not `AAAAAAAA-spoof`. If it echoes, generate the ID on Vercel too and log `x-vercel-id` (validated) as a separate field. No code change is needed if the check passes; record the evidence in §9.3 |
| SEC-04 | Minor | `tests/acceptance/nut-15/source-scans.test.ts:55-58` | Guard-test integrity (NUT-15 AC8-03); A05 | The `NEXT_PUBLIC_` scan now skips `src/server/config/sentry-env.ts` as a whole file. The reason is valid: the file names the prefix only to refuse it. But a later edit could add a real `process.env.NEXT_PUBLIC_*` read to that file without failing this guard. | This is a small blind spot in a guard against client-exposed env variables. Today the file reads no `process.env`. | Scan the file with the one allowed literal removed instead of skipping it, for example `code(file).replaceAll('"NEXT_PUBLIC_SENTRY_"', "")` for `sentry-env.ts`, and keep the `not.toMatch(/NEXT_PUBLIC_/)` assertion |
| SEC-I1 | Info | `src/proxy.ts:36-42`, `:55`; `src/server/log/request-context.ts:21-23`; `src/server/log/log-event.ts:28-34` | AC-1; CWE-117 / CWE-113 | **Good.** The forwarded `x-request-id` is always overwritten, so a client value is never read or echoed. The rewrite branch passes the same `init`. `runWithRequestId` re-validates the ID before storing it. `requestId` is spread last, so no caller field can replace it. `JSON.stringify` makes CR/LF in any field harmless. The pattern rules out spaces, quotes, CR/LF and `;`. | | |
| SEC-I2 | Info | `src/sentry.server.config.ts:11-38`; `src/instrumentation.ts:7`, `:33`; `src/server/config/env-schema.ts:111`, `:204-207`; `src/server/config/sentry-env.ts` | AC-4, AC-6; arch S1-S6 | **Good.** `SENTRY_DSN` comes from the validated server-only env (https only) and is never a literal. The init file is reached only through the dynamic import after the guard and `getEnv()`. The S6 check runs first in `parseEnv` and prints names only; a hostile name becomes `(unprintable SENTRY_ name)`. `onRequestError = Sentry.captureRequestError` does nothing without a client. Nothing sets `user` or tags, and `sendDefaultPii`, `includeLocalVariables`, tracing and log APIs are absent. | | |
| SEC-I3 | Info | `package.json:35`; `package-lock.json` (`node_modules/sentry`) | A06 / A08 supply chain | `@sentry/bundler-plugins` pulls in **`sentry@0.50.0`**, an unscoped package. It is Sentry's own CLI (`getsentry/toolkit`; maintainers `zeeg`, `sentry-bot`). Its licence is **FSL-1.1-Apache-2.0**, which is source-available, not OSI. It is a build-time tool, not used at runtime because `withSentryConfig` is not used, and it has no install script. No `@sentry/*` package has npm provenance (signatures are verified). | Licence and provenance only, no vulnerability. | product-manager / architect: record the FSL licence of the transitive CLI in the licence record (NFR-14), or accept it. No action for the developer |
| SEC-I4 | Info | `tests/integration/sentry-envelope.test.ts:495-520`, `:530-560` | SEC-02 (C54 (b), arch v1.0.24) | **All four SEC-02 steps are verified.** (1) The stub is installed before `vi.resetModules()` and the fresh `import()`. (2) The real `register()` refuses. (3) The live `globalThis.process.exit` is compared with `toBe` against the stub, called with exactly `1`, and `Sentry.getClient()` is `undefined`. (4) Restore happens in `finally`, with a post-check. Negative controls prove the helper fails when `exit` is replaced. | | |
| SEC-I5 | Info | `eslint.config.mjs:150-152`; `tests/lint/no-eval.test.ts` | T1 `no-eval`; A08 | **Good.** `"no-eval": "error"` is on, and the test rejects direct `eval`, `(0, eval)` and `globalThis.eval`. `@typescript-eslint/no-implied-eval` (strictTypeChecked) still covers `new Function` and string timers. The CSP builder and the nonce are unchanged by this diff. | | |
| SEC-I6 | Info | `tests/acceptance/nut-19/c73-scope.test.ts:18-24`; `tests/config/sentry-contract-guard.test.ts:63-70`; `tests/acceptance/nut-12/helpers.ts:76`; `tests/integration/qa-nut-19-register.test.ts:22-23`; `src/actions/auth.test.ts:19-20`; `tests/integration/auth-login.test.ts:253-254`; `tests/integration/auth-session.test.ts:160-161` | Brief: edits to other stories' guards | **Not weakened.** c73-scope moves from "dormant" to "active **and** `sentryContractProblems == []`". The guard test now checks the real file on disk (stronger than the copy it built before), and the import must follow `process.exit(1)` and appear exactly once. The nut-12 seed copies one more file. The `next/headers` mocks return empty headers (no ID), which changes no assertion. The auth-login and auth-session assertions are stricter (new name present, old name absent). The only narrowing is SEC-04. | | |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`src/server/log/sentry-scrub.ts:113-117`, `:219-220`)
```ts
function routeOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const end = value.search(/[?#]/);
  return end === -1 ? value : value.slice(0, end);
}
...
    ...optional("fingerprint", strings(event["fingerprint"])),
    ...optional("transaction", routeOf(event["transaction"])),
```
**Suggested** (shape only; the developer picks the exact word set)
```ts
const METHOD = /^(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/;
/** A static word or a Next.js placeholder such as `[date]` or `[...all]`; never a value. */
const ROUTE_SEGMENT = /^(?:[a-z][a-z0-9-]{0,31}|\[(?:\.\.\.)?[a-zA-Z]{1,32}\]|\([a-z-]{1,32}\))$/;

function routeOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const [method, rawPath = ""] = value.split(" ", 2);
  const path = rawPath.split(/[?#]/, 1)[0] ?? "";
  const segments = path.split("/").filter((segment) => segment !== "");
  const ok = METHOD.test(method ?? "") && segments.every((segment) => ROUTE_SEGMENT.test(segment));
  return ok ? `${method} /${segments.join("/")}` : REDACTED;
}

const FINGERPRINT_PART = /^(?:\{\{ default \}\}|[A-Z][A-Z0-9_]{0,63})$/;
// ...optional("fingerprint", strings(event["fingerprint"])?.filter((part) => FINGERPRINT_PART.test(part))),
```
Test idea for QA: `scrubSentryEvent({ transaction: "GET /diary/2026-12-20" })` must not contain `2026-12-20`.
`transaction: "POST /diary/[date]"` is kept. A fingerprint `["user@example.test"]` is dropped.

### SEC-02
How the attack works: there is no attacker. This is an unreviewed data channel. When a later SDK minor adds a field to
the session payload, for example a user agent read from the request, it is sent with no scrubber in the way. The test
in `sentry-envelope.test.ts:427` would catch it only for the process `session` item, and only when a release is set.
Widen it to the `sessions` aggregate item. Either drive one request through a real `node:http` server with
`GITHUB_SHA` set, or unit-test `client.sendSession` with an aggregate. Do this whichever way the architect rules on #140.

### SEC-03
QA check on the preview, request fixture only, no payload: `GET /api/live` with header `x-vercel-id: AAAAAAAA-spoof`.
Expect the response `x-request-id` to be not equal to `AAAAAAAA-spoof` and to have the Vercel shape
`<region>::<id>-<ms>-<hex>`.

### SEC-04
**Current**
```ts
if (file !== "src/server/config/sentry-env.ts") {
  expect(code(file), file).not.toMatch(/NEXT_PUBLIC_/);
}
```
**Suggested**
```ts
const scanned =
  file === "src/server/config/sentry-env.ts"
    ? code(file).replaceAll('"NEXT_PUBLIC_SENTRY_"', "") // the prefix is named only to refuse it (S6)
    : code(file);
expect(scanned, file).not.toMatch(/NEXT_PUBLIC_/);
```
</details>

## Focus items from the brief
| Item | Result |
|------|--------|
| No PII to Sentry or logs (user id, email, IP, UA, DOB, health data) | Holds for events: `user`, `request`, `contexts`, `extra` and `breadcrumbs` are dropped, and free text becomes `REDACTED`. Logs: `LogFields` stays closed (`code, reason, status, key_type`) plus the carrier `requestId`. Sessions carry none today (SEC-02). Residual: raw path in `transaction` (SEC-01) |
| DSN and auth tokens not in client bundles; no secrets in code | Holds (Checks Run). `SENTRY_AUTH_TOKEN` and `NEXT_PUBLIC_SENTRY_DSN` are refused at build and boot (S6) |
| `@sentry/nextjs` 11.27.0 exact pin, audit, supply chain | Holds. 0 CVEs, no install scripts, signatures verified. Provenance and licence notes in SEC-I3 |
| Request ID cannot be spoofed into log injection | Holds (SEC-I1). Correlation spoofing on Vercel is unverified (SEC-03) |
| CSP and no-eval preserved | Holds (SEC-I5) |
| Other stories' guard tests not weakened | Holds, one narrowing (SEC-I6, SEC-04) |

## Issues for other roles
- **solution-architect:** rule on #140 (SEC-02) before H6b sets a real DSN. Align §8 S4's "route pattern" wording with
  the SDK behaviour, or keep the wording and have the scrubber enforce it (SEC-01). Add evidence for, or soften, §9.3's
  "on Vercel the platform sets it" (SEC-03).
- **product-manager:** the FSL-1.1 licence of the transitive `sentry@0.50.0` CLI, for the NFR-14 licence record (SEC-I3).
- **qa-engineer:** the test ideas for SEC-01 and SEC-03 above.
- Cross-reference: decision 3 in the PR (no `tags.request_id` set yet) is a traceability gap for reviewer-quality and
  the PO, not a security risk. The scrubber already validates the tag if it is ever set.

## Previous Findings (re-review only)
First round, none.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS · Blocker 0 · Critical 0 · Major 0 · Minor 4 · Info 6
- Artefacts written/updated: `docs/06-reviews/NUT-116/security.md` (branch `docs/NUT-1-status-sprint-02`)
- Jira / GitHub updates: NUT-116 hand-off comment; PR #125 summary comment
- Open questions: none
- Risks raised: SEC-02 (release-health sessions bypass `beforeSend`; ruling needed before a real DSN, #140)
- Recommended next agent: orchestrator — consolidate with the other three reviews. The Minors can go into the
  developer's fix pass or become follow-ups. SEC-02 goes to solution-architect via #140.
