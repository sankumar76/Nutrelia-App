# Review Report — NUT-116 — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master...feat/NUT-116-observability-core` (PR #125) |
| Commit reviewed | e4a10a6 |
| Date | 2026-12-21 |
| **Verdict** | **REQUEST CHANGES** (3 Critical, 2 Major) |

## Summary
The core is well built. The request-ID carrier (`AsyncLocalStorage` plus the action boundary) is correct, the boot order matches architecture §8 T4, the scrubber is a real allow-list, and the SEC-02 boot test follows all four steps and has negative controls. Three ACs are not met as written. AC-2 is missing three fields and AC-6 has a clause that cannot hold (both disclosed, #141 and #140); both can close by an AC ruling with no code change. AC-1 is not met for route handlers, and that was not disclosed. Two Majors need code: the logger's allow-list is checked by the compiler only, and the envelope test now depends on the machine it runs on. I proved that by running it with `GIT_COMMIT` set: 5 of 16 tests fail. The test clears the release only to hide release-health sessions, so the AC-5 privacy cases no longer run in the configuration Vercel will have.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 3 |
| Major | 2 |
| Minor | 3 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Targeted unit and config tests (16 files: `src/server/log`, request-id, proxy, auth action boundary, auth-events, sentry-env, instrumentation boot, contract guard, no-eval, c73-scope, nut-15 scans, age-gate redaction) | `npx vitest run --maxWorkers=1 <files>` in wt-s2-dev7 at e4a10a6 | 16 files, 466 passed, 0 failed |
| Envelope test, plain | `locked3.sh` → `npx vitest run --maxWorkers=1 tests/integration/sentry-envelope.test.ts` | 16 passed |
| Envelope test, `GITHUB_SHA` set (the CI case the fix targets) | same, with `GITHUB_SHA=0123…4567` | 16 passed |
| Envelope test, `GIT_COMMIT` set (another of the 40 variables the SDK reads) | same, with `GIT_COMMIT=0123…4567` | **5 failed**, 11 passed: "expected [['session'],['session'],…] to have a length of 1 but got 3" (QLT-05) |
| Type probe: does a non-literal or spread field get past `LogFields`? | `npx tsc --ignoreConfig --noEmit --strict` on a scratch copy of the interface | exit 0: all three shapes compile (QLT-04) |
| SDK source read | `node_modules/@sentry/node/build/cjs/index.js:3361`, `@sentry/core/build/cjs/server.js:2063-2105` | the SDK reads `SENTRY_TRACES_SAMPLE_RATE` when the option is absent; release detection reads 40 commit variables |
| Build, lint, full suite, e2e | not run (brief) | Dev Record and CI run 50863449441 on e4a10a6 report green; not re-verified |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 Request ID | `src/lib/request-id.ts`, `src/proxy.ts:38-55`, `src/server/log/request-context.ts`, `with-request-context.ts`, `src/actions/auth.ts:32-33,97,156,181-184` | `request-id.test.ts`, `proxy-request-id.test.ts`, `request-context.test.ts`, `log-event-request-id.test.ts`, `auth-request-id.test.ts`, `e2e/nut-116-request-id.spec.ts` | **Partial.** Header, format, Vercel trust rule, client value not echoed, `INTERNAL` only and never displayed: met. "Every log line written while serving" a **route handler**: not met (QLT-01). e2e has no Server Action or `/dev/*` request (QLT-08) |
| AC-2 Redacting logger | `src/server/log/log-event.ts:13-53` | `log-event.test.ts`, `log-event-request-id.test.ts` | **Not met as written.** `route`, `durationMs` and opaque user ID are missing (QLT-02, disclosed, #141). "None can appear in any line" holds for object literals only (QLT-04). Single-line JSON: met |
| AC-3 Auth event catalogue | `src/server/log/auth-events.ts`, services, `throttle.ts` | `tests/config/auth-events.test.ts`, `auth-login.test.ts:253-254`, `auth-session.test.ts:160-161` | **Met.** 13 names equal to §9.3, both renames done, set-vs-catalogue and literal scan present. Gap: a new name that is not in the catalogue is not caught (QLT-07) |
| AC-4 Sentry contract | `src/sentry.server.config.ts`, `src/instrumentation.ts:7,33`, `src/server/log/sentry-scrub.ts`, `package.json:35` | tripwire suites, `sentry-scrub.test.ts`, envelope options test | **Met** |
| AC-5 No PII in an envelope | `onRequestError = Sentry.captureRequestError`, scrubber | `tests/integration/sentry-envelope.test.ts:292-409` | **Met only with no release set.** On Vercel a release is set, and that case is not covered by the three PII cases. The test also fails on any machine with one of the 38 other commit variables set (QLT-05) |
| AC-6 Env cannot widen | `src/server/config/sentry-env.ts`, `env-schema.ts:206-207`, `instrumentation.ts:16-33` | `sentry-env.test.ts`, `instrumentation-sentry-env.test.ts`, `vercel-build-sentry-env.test.ts`, envelope S6 cases | **Not met as written.** Build and boot refusal, the four cases, names-not-values, spotlight/debug under bypass and the no-DSN path: met. "With the check bypassed, `SENTRY_TRACES_SAMPLE_RATE=1` still shows no span": not tested, and it cannot hold under T5 (QLT-03, disclosed, #140) |
| SEC-02 | envelope test `:491-587` | the same | **Met**: stub before import, live identity, called with 1, no client, restored in `finally`, four negative controls |
| `no-eval` | `eslint.config.mjs:150-152` | `tests/lint/no-eval.test.ts` | **Met** |
| Boot order (§8 T4) | `instrumentation.ts:16` guard → `:18-29` `getEnv()` in `try`, exit on `EnvValidationError`, rethrow otherwise → `:33` dynamic import | contract guard, `instrumentation-sentry-env.test.ts`, SEC-02 case | **Met** |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Critical | `src/app/api/health/route.ts:13-20`; latent: `src/server/email/outbox-adapter.ts:14,33`, `src/server/email/resend-adapter.ts:166,169` | AC-1 ("route handler … every log line written while serving it carries the same `requestId`"); arch §9.3 ("every line is one JSON object written through `log-event.ts`"); NFR-13 | Only the three auth actions run inside `withRequestContext`. The one route handler that logs (`/api/health`, 503 path) is not wrapped and writes a plain-text `console.error`, with no `requestId` and not JSON. The four email adapter lines are the same. They have no request caller yet, but they will run inside `registerAction` once verification email is wired. The Dev Record lists AC-1 as covered and does not mention this. | A database-outage line from `/api/health` cannot be tied to the request QA or a person made, and log search by `requestId` misses it. When email is wired, a failed verification email during sign-up (a likely tester complaint) leaves no line with the request ID: this is the trace the story exists to give. | Wrap the handler: `export async function GET() { return withRequestContext(async () => { … logError("health.db_down", { reason: result.reason }); … }); }`. Move the four email lines to `logError` with fixed event names; they then pick up the ID from the carrier. Or the PO narrows AC-1 to actions and opens a follow-up for route handlers (NFR-13 `withErrorBoundary`). **Test:** a unit test of `GET` with `next/headers` returning a forwarded ID and `isDatabaseUp` down asserts one JSON line with that `requestId`. |
| QLT-02 | Critical | `src/server/log/log-event.ts:13-21` | AC-2 (allow-list includes `route`, `durationMs`, opaque user ID) | Deviation, disclosed (PR decision 1, #141). `LogFields` keeps `code`, `reason`, `status`, `key_type`. The reasons given hold: `tests/config/age-gate-redaction.test.ts` (NUT-19) pins the set, nothing produces the fields yet, and "User ID" is the username handle in this app, so it is not opaque. | The AC as written is not met. No runtime harm today, because nothing would write these fields. | **No code change expected.** The PO rules on #141 before the story gate: amend AC-2 to "joins with the first producer", or add the three fields as typed values and update the NUT-19 pin in the same PR. The comment at `log-event.ts:10-11` already records the intent. |
| QLT-03 | Critical | `tests/integration/sentry-envelope.test.ts:589-621` (bypass case sets only `SENTRY_SPOTLIGHT`, `SENTRY_DEBUG`) | AC-6, second sentence; arch §8 S6 / C54 (b) | Deviation, disclosed (PR decision 2, #140). The AC asks for "no span" with `SENTRY_TRACES_SAMPLE_RATE=1` and the env check bypassed. I confirmed that the SDK reads that variable whenever `tracesSampleRate` is absent (`@sentry/node/build/cjs/index.js:3361`), and T5 forbids setting it. So the clause cannot hold. The architecture says the env check is the only control, and that check is tested. | The AC as written is not met, and cannot be met under the architecture. | **No code change expected.** The PO and architect reword AC-6 (#140): "tracing is controlled only by the S6 refusal, proven at build and boot". If they want the residual risk on record, add a test asserting that a bypassed init with `SENTRY_TRACES_SAMPLE_RATE=1` **does** send a transaction. Then a later SDK or option change that removes it shows up. |
| QLT-04 | Major | `src/server/log/log-event.ts:27-35` (`...fields` at :32); test `src/server/log/log-event.test.ts:43-63` | AC-2 ("none can appear in any line"); NFR-04, NFR-13 | The allow-list is a type, not a filter. `line()` spreads whatever object it gets. TypeScript checks excess properties only on fresh literals, so these all compile (verified with `tsc --strict`): `const f = { code, email }; logError("x", f)`, `logError("x", { code, ...{ email } })` and `logError("x", { code: "P2002", ...prismaError.meta })`. Each writes the email at run time. A smuggled `event` or `level` key also overwrites the real one, because the spread comes after them. Outside a request, a smuggled `requestId` is written as well. The test only checks the compiler, and its comment says the lines "still write a line each". The spread predates this story, but AC-2 makes the guarantee this story's to keep. | A future `{ code, ...error.meta }` (the common Prisma idiom: `meta.target`, or driver details holding values) puts personal data in the logs. The type check gives false assurance. A wrong `event` breaks alert rules keyed on AC-3 names. | Build the line from the known keys only: `const { code, reason, status, key_type } = fields; JSON.stringify({ level, event, ...defined({ code, reason, status, key_type }), ...(requestId ? { requestId } : {}) })`. Or loop over a `LOG_FIELD_NAMES` tuple typed `satisfies readonly (keyof LogFields)[]`. **Test:** pass `{ code: "X", email: "user@example.test", event: "forged", level: "info" } as unknown as LogFields` and assert the parsed line equals `{ level: "error", event: "test.e", code: "X" }`. |
| QLT-05 | Major | `tests/integration/sentry-envelope.test.ts:181-187` (clears two variables), `:271-290` (`type` must be `event`), `:411-453` (release-health case) | AC-5 ("the project's real init options … whole serialised envelope"); test adequacy (deterministic, no hidden behaviour); C54 (b) | The e4a10a6 fix clears `GITHUB_SHA` and `VERCEL_GIT_COMMIT_SHA` only. `@sentry/core` reads 40 commit variables (`server.js:2063-2105`). With `GIT_COMMIT` set, 5 tests fail (run above), and `VERCEL_GITHUB_COMMIT_SHA`, `SOURCE_VERSION`, `CI_COMMIT_SHA` and others would do the same. Does the fix hide a real gap? **Not a PII leak that I can find.** Session payloads carry no error content (key set pinned), and the scrubber does not depend on the release. **It does hide the production configuration.** Vercel sets `VERCEL_GIT_COMMIT_SHA` at run time, so every deployed error is sent with a release plus `session` envelopes that bypass `beforeSend` and are outside S3/S4. The three PII cases run only without a release. The release-health case uses one PII-free error and does not check the event in that mode against `DROPPED_KEYS`. It also never covers the request-mode `sessions` aggregates (`trackIncomingRequestsAsSessions`), because no instrumented HTTP server is involved. | Flaky by machine: a developer or CI runner with a common commit variable gets a red suite for no code change. The AC-5 evidence is for a configuration that will not run on Preview or production. A later SDK change to session payloads, or to events sent with a release, is not caught on the three PII paths. | Stop depending on the ambient release. (1) Run each AC-5 case under both states with `describe.each([["no release", ""], ["release", SHA]])`. For "no release", stub every name the SDK reads: copy the list with a comment and add a precondition assert that `Sentry.getClient()?.getOptions().release` is `undefined`, so a newly read variable fails with a clear message, not a count. (2) In `expectCleanEnvelopes`, accept `session` and `sessions` items, check them against the `SESSION_KEYS` / `SESSION_ATTRS` allow-list, and keep the placeholder and dropped-key scan over every envelope. **Gate condition:** #140 is ruled before H6b puts `SENTRY_DSN` in Preview (due 13 Jan). Until then there is no init, so nothing is sent. **Test:** the matrix above, plus a CI step or local run with `GIT_COMMIT` set. |
| QLT-06 | Minor | `tests/acceptance/nut-15/source-scans.test.ts:55-58` | Other stories' guard tests must not be weakened | The NUT-15 `NEXT_PUBLIC_` scan now exempts the whole of `sentry-env.ts`. The reason is valid (the file names the prefix in order to refuse it). But a later `process.env.NEXT_PUBLIC_X` read in that file would pass. | Small loss of guard strength in a security-adjacent file. | Keep the scan on every file, and remove only the one allowed literal first: `code(file).replaceAll('"NEXT_PUBLIC_SENTRY_"', "")`, then `not.toMatch(/NEXT_PUBLIC_/)`. |
| QLT-07 | Minor | `src/server/log/log-event.ts:38,46,51`; `tests/config/auth-events.test.ts:79-87` | AC-3 ("no string literal for an auth event name remains in `src/`") | The loggers take `event: string`, and the scan matches only names already in the catalogue. A new `logWarn("auth.login.locked")` written without a catalogue entry passes both the type check and the scan. Same root as STD-05; this is the correctness angle. | AC-3's rule that a new event goes into §9.3 first is enforced by review only. | Either scan `src/` for any string literal matching `/^auth\./` outside `auth-events.ts`, or type the `event` parameter as `AuthEvent \| OtherEvent` (a union of catalogue types) so an unknown name does not compile. |
| QLT-08 | Minor | `e2e/nut-116-request-id.spec.ts:12` | AC-1 ("page, action, route handler, `/dev/*`, 404") | The e2e list covers pages, one route handler and a 404. It has no Server Action POST and no `/dev/*` path. Nothing checks end to end that the `requestId` on a log line equals the response's `x-request-id`: the chain is proven in separate unit tests (proxy sets it, the action boundary reads it). | A Next.js change to how middleware request headers reach Server Actions would break the log correlation silently. | Add one Chromium request test: POST the register action with an invalid body, and assert a well-formed `x-request-id` on the response. Add `/dev/fail` (or the gated 404 it gives) to `PAGES`. |
| QLT-09 | Info | `tests/integration/auth-login.test.ts:254` | Test adequacy | `not.toContain("login.failed")` is a substring of the kept name `auth.login.failed`. It passes only because refusals go to `console.warn`. Already raised as STD-07; I agree with the fix there (match `'"event":"login.failed"'`). | Fragile negative assertion. | See STD-07. |
| QLT-10 | Info | `tests/integration/sentry-envelope.test.ts` (whole file) | Test hygiene | Each run prints `MaxListenersExceededWarning: 11 beforeExit listeners`. Each `init` adds a `beforeExit` listener that `Sentry.close()` leaves in place. This happens only in the test, because the app calls `init` once. | Noise; the test could hide a real listener leak later. | Optional: `process.setMaxListeners` in the test, or remove the listeners added since `beforeAll` in `afterEach`. |
| QLT-11 | Info | outside the diff (Next.js runtime) | NFR-04, NFR-13 | Next.js writes an uncaught server error to stderr itself, with its message and stack. That output does not go through `log-event.ts` and carries no `requestId`, and a Prisma message there can echo an email. This is outside this story's scope. | Logs could hold PII from framework output. | For reviewer-security and the solution-architect (NUT-153 error surfaces): decide whether framework error output is accepted on Vercel logs or suppressed. |
| QLT-12 | Info | whole diff | — | Good work. The ALS carrier is set once at the boundary, so services stay request-agnostic. `attachRequestId` touches only `INTERNAL`, and is tested for every other failure. The ID pattern is checked twice: in the proxy, and again in the carrier and the scrubber. `sentry.server.config.ts` creates no client without a DSN. The S6 check runs first in `parseEnv` and prints names only. The scrubber builds a new event, so new SDK fields are dropped by default. Mutation checks are recorded in the Dev Record. The other stories' test edits (c73-scope, contract-guard, nut-12 helper, `next/headers` mocks, auth-login/auth-session) were each checked: none removes an assertion, and c73 changes from "dormant" to "active and no problem", which is stronger. The one narrowing is QLT-06. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-04
**Current** (`log-event.ts:27-35`)
```ts
return JSON.stringify({ level, event, ...fields, ...(requestId === undefined ? {} : { requestId }) });
```
**Suggested**
```ts
const LOG_FIELD_NAMES = ["code", "reason", "status", "key_type"] as const satisfies readonly (keyof LogFields)[];

function line(level: string, event: string, fields: LogFields): string {
  const kept: Record<string, unknown> = {};
  for (const name of LOG_FIELD_NAMES) if (fields[name] !== undefined) kept[name] = fields[name];
  const requestId = currentRequestId();
  return JSON.stringify({ level, event, ...kept, ...(requestId === undefined ? {} : { requestId }) });
}
```
The `age-gate-redaction` pin and `log-event.test.ts` keep the tuple and the interface equal.

### QLT-05
```ts
// One source of truth for "no release": every name @sentry/core reads (server.js COMMIT_ENV_VARS, 11.27.0).
const RELEASE_VARIABLES = ["GITHUB_SHA", /* …38 more… */ "BUILD_VCS_NUMBER"] as const;

describe.each([["without a release", undefined], ["with a release (as on Vercel)", RELEASE]])("AC-5 %s", (_l, release) => {
  beforeEach(async () => {
    for (const name of RELEASE_VARIABLES) vi.stubEnv(name, "");
    if (release) vi.stubEnv("VERCEL_GIT_COMMIT_SHA", release);
    await loadInitFile();
    expect(Sentry.getClient()?.getOptions().release, "ambient release").toBe(release);
  });
  // the three PII cases, unchanged, with expectCleanEnvelopes allowing session/sessions items
  // whose keys are in SESSION_KEYS / SESSION_ATTRS
});
```
</details>

## Issues for other roles
- **product-owner:** rule on #141 (AC-2 fields) and #140 item 2 (AC-6 wording) before the story gate (QLT-02, QLT-03). Rule on AC-1 scope for route handlers if the developer does not wrap them (QLT-01).
- **solution-architect:** #140 item 1 (release-health sessions bypass `beforeSend`, outside S3/S4) must be ruled before H6b (QLT-05). Framework error output (QLT-11).
- **reviewer-security:** QLT-04 (runtime field leak path) and QLT-11 fall in your area as well. Cross-check them.
- **qa-engineer:** QLT-08 e2e additions; run the envelope test with a non-`GITHUB_SHA` commit variable set as a regression check after the fix.

## Previous Findings (re-review only)
n/a (round 1)
