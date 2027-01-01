# Review Report — NUT-153 (STORY-01.08b) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-153-error-surfaces` (PR #185; `master` merged in at `66d211c`) |
| Commit reviewed | `1ee1baaa410b7f185ceb44e4f17bb9c905d6ebdd` |
| Date | 2027-01-01 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
No Blocker, Critical or Major finding. The error surfaces show nothing about the fault or the request. A closed developer page cannot be opened through an error path: the proxy fails closed, the C46 gate runs first, and every page keeps its own gate as a second layer. The new log line carries only the event name and a format-checked ID. I found one Minor issue. QLT-10 is confirmed: on a fault in the proxy itself, the `request.failed` line can carry an ID that the client chose. That goes against architecture §9.3 ("no request header is an input"). In Next.js 16.5.0 the route type for that case is `proxy`, not `middleware`. QLT-01 is not a security issue.

Good practice worth keeping:
- `global-error.tsx` takes no props, so it cannot show the error, its digest or the request ID.
- `logRequestError` reads one header and logs no fields, and `runWithRequestId` re-checks the format, so the line cannot be forged.
- The malformed-path check short-circuits before `isClosedDevPage` decodes the path, so the decode cannot throw.
- The closed-page match decodes the path, so `/dev/%66ail` is closed too, and it has unit tests.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 5 |

## Checks Run
Read-only review as the brief asked: no npm, test or build run on this machine. Scanner results come from CI at the reviewed head.

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff read | `git diff origin/master...origin/feat/NUT-153-error-surfaces` (53 files). Full reads of `src/proxy.ts`, `closed-pages.ts`, `dev-pages-gate.ts`, `request-path.ts`, `request-id.ts`, `request-context.ts`, `log-event.ts`, `log-request-error.ts`, `instrumentation*.ts`, `error.tsx`, `global-error.tsx`, `dev/fail/page.tsx`, `next.config.ts` headers | Done |
| Next.js proxy-fault path (QLT-10) | Read `node_modules/next/dist/build/templates/middleware.js:92-119` and `dist/server/instrumentation/types.d.ts:4` (16.5.0) | On a proxy throw, `onRequestError` gets the original client headers with `routeType: 'proxy'`, and the error is rethrown (500, no page). See SEC-01 |
| Secret scan | CI `security` job, gitleaks 8.24.3 `detect --redact` over `b365054^..1ee1baa` (first parent) | "no leaks found" |
| Secret grep (manual) | `git diff … -- src tests e2e scripts README.md ':!.env*'`, added lines grepped for key, token, password, DSN, bearer, private key and vendor prefixes | Only synthetic values: `TEST_DEV_PAGES_KEY = "test-only-dev-pages-key-not-a-real-key-…"`, `SYNTHETIC_DSN` on `example.test`, `"SECRET-PROBE-91"` / `"d1g3st9"` test strings, `session=synthetic` |
| SAST | CI `security` job, Semgrep | 74 rules on 415 files: 0 findings |
| Dependency audit | CI `security` job, `npm audit --audit-level=high`; `git diff --stat` on `package.json` / `package-lock.json` | Pass. **No dependency changed in this PR.** The `quality` job's `npm install` reports 7 moderate advisories; they are older than this PR and out of its scope |
| CI at head | GitHub Actions run 53116021114 on `1ee1baa` | 4/4 success |
| Local scanners | `which gitleaks trufflehog semgrep` | Not installed locally (tooling gap); I relied on the CI results above |

## Findings
| ID | Severity | File:line | OWASP / CWE | Issue | Attack scenario / impact | Suggested fix |
|----|----------|-----------|-------------|-------|--------------------------|---------------|
| SEC-01 | Minor | `src/instrumentation.ts:21`; `src/server/log/log-request-error.ts:15-19` | A09 Logging; CWE-348 (less trusted source). CWE-117 is already mitigated by the format check | QLT-10 confirmed. When `proxy()` throws, Next.js 16.5.0 calls `onRequestError` with the **client's** headers (`Object.fromEntries(req.headers.entries())`, `routeType: 'proxy'`; `middleware.js:105-116`), because the proxy never reached `requestHeaders.set(REQUEST_ID_HEADER, …)`. A client-sent, format-valid `x-request-id` then becomes the `requestId` of the `request.failed` line. This breaks architecture §9.3 "Request ID" ("no request header is an input: neither `x-request-id` nor `x-vercel-id` is read, trusted or echoed") and §8 "`onRequestError`" ("the request ID taken only from the forwarded `x-request-id` header"). **Correction to QLT-10:** in 16.5.0 the route type is `'proxy'`, not `'middleware'` (`types.d.ts:4`). | **Who:** anyone who can send a request. **How:** they send `x-request-id` set to an ID a tester quoted, or to an ID from an earlier response, on a request that makes the proxy throw. **Gain:** during an incident the fault line points at the wrong request (STRIDE R, the threat §9.3 v1.0.27 removed). **Limits:** the format check blocks injection and forged lines. No attacker-controlled input is known to make the proxy throw today: the decode is guarded and the gate is bounded and does not throw. A proxy fault fails closed (the error is rethrown and answers 500, with no page render). So the flaw is latent. It is still a divergence from a binding rule, and a future proxy change could make it reachable. | Do not use the headers when the fault is in the proxy. See the snippet below. **Test idea (QA or developer):** call `onRequestError(err, { path: "/", method: "GET", headers: { "x-request-id": "abcdef0123456789" } }, { routerKind: "Pages Router", routePath: "/proxy", routeType: "proxy", revalidateReason: undefined })` and expect the line `{ level: "error", event: "request.failed" }` with no `requestId`. Keep the existing `routeType: "render"` case, which should still carry the ID. |
| SEC-02 | Info | `src/server/security/closed-pages.ts:33-35`; `src/proxy.ts:76-78` | A01 / A05, assessed | QLT-01 assessed: **not a security issue.** `isBadDiaryDay` decides only the **status** (404 instead of 200) of a `GET`/`HEAD`. It never decides access. `requireUser()` runs first in the page, data is read by the session's `userId`, and a guest still gets the login redirect. The mismatch shows the caller's **own** Diary day with a 404 status. Nobody else's data is involved, and the response reveals nothing new. The one security-relevant side is caching a private page under a 404. The page is a dynamic, session-reading render, which Next.js marks `private, no-cache, no-store`, so a CDN should not store it. | None found. A soft 404 on a hand-typed encoded URL is a correctness issue (QLT-01). | Accept. From a security view, QLT-01's normalisation (`encodeURIComponent(decodeURIComponent(raw))`) is safe, because the malformed-path check runs first, and I support it. **QA row:** signed in, `GET /diary/2026%2D11%2D18`: `Cache-Control` matches `private` and `no-store` (whatever the status), and the CSP has a nonce. |
| SEC-03 | Info | `src/proxy.ts:44-49`, `:62-70`; `src/server/security/closed-pages.ts:18-27`; `src/app/dev/fail/page.tsx:28` | A01 Access control; C40, C46 | **Can an error surface open a closed page? No.** (1) The C46 gate is the first decision, and in a hosted environment every `/dev/*` spelling gets 401 before any rewrite or render (`isDevPagesPath` decodes and case-folds). (2) If `proxy()` throws, Next.js rethrows after reporting (`middleware.js:118`), so the request answers 500 and no page renders: it fails closed. (3) `isClosedDevPage` cannot throw, because `hasMalformedPercentEncoding` short-circuits first. (4) Spellings the exact-match set does not list (`/dev/fail/`, `//dev/fail`, `/DEV/fail`) never reach an open page. As I understand Next.js, it redirects trailing and repeated slashes to the plain path and matches routes case-sensitively; I read this, I did not run it. Either way, every page keeps its own `APP_ENV` gate (`notFound()`, before any database read for the outbox). An unknown or unset `APP_ENV` is closed (`isDevPageEnv`). (5) The error pages render only fixed strings. | None found. Residual: the hosted behaviour of the rewrite can only be observed once `production` exists (QLT-08). | Endorse QLT-08. In the hosted check added with `production`, also request `/dev/fail/`, `/DEV/fail` and `/dev/%66ail` in the three request forms, and expect the unknown-URL answer. |
| SEC-04 | Info | `src/app/error.tsx`; `src/app/global-error.tsx:39-59`; `src/app/dev/fail/page.tsx:30`; `e2e/nut-153-error-surfaces.spec.ts:10-22` | A05 / A09; CWE-209 | **No information disclosure on the error pages.** `error.tsx` uses only `retry`, and `global-error.tsx` takes no props. In a production build, Next.js replaces the Server Component error message before it reaches the client. The e2e asserts that the **raw** 500 body has no `DEV_FAIL_PROBE`, `node_modules`, stack-frame text, `page.tsx` or the request ID. The flight payload still holds Next.js's error `digest`. It is an opaque hash for server-side correlation, not secret, and no page renders it. Sentry keeps `DEV_FAIL_PROBE` as a fixed code under the unchanged scrubber (S2). The `request.failed` line holds no message, path, method or other header. | None. | Keep the raw-body e2e check; it is the regression guard for CWE-209. |
| SEC-05 | Info | `src/proxy.ts:80-81`; `next.config.ts:24-30`; `src/app/global-error.tsx` | A05 Security misconfiguration | **Headers and CSP on the error responses are correct.** The closed-page rewrite (404), the bad-day `next({ status: 404 })` and the `/dev/fail` 500 all leave through the proxy response, so they carry the nonce CSP and the generated `x-request-id` (unit-tested for the rewrite and the bad day). The fixed headers from `next.config.ts` apply to `/:path*`. `global-error.tsx` has no inline script or `dangerouslySetInnerHTML`; its theme comes from `useSyncExternalStore`, so the strict nonce CSP holds. Two residuals: a proxy fault answers Next.js's bare 500 without the per-request CSP (a fixed text body with no script, acceptable), and `x-middleware-rewrite` on the rewrite was already accepted by the architect. | None. | None. |
| SEC-06 | Info | `src/app/dev/fail/page.tsx` | A04 Insecure design; CWE-770 (minor) | On the preview, anyone who holds `DEV_PAGES_KEY` and is past Vercel Authentication (HS-6) can raise Sentry events and `request.failed` lines at will (quota use and alert noise). | Limited to trusted key holders, by design (the NFR-13 H6b alert test). | Accept. If Sentry quota becomes tight, a per-project Sentry rate limit or spike protection covers it, with no code change. |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`src/instrumentation.ts:17-23`)
```ts
  } finally {
    // The logger is Node-only (server-only, AsyncLocalStorage).
    if (process.env["NEXT_RUNTIME"] === "nodejs") {
      const { logRequestError } = await import("./server/log/log-request-error");
      logRequestError(args[1].headers);
    }
  }
```
**Suggested**
```ts
  } finally {
    // The logger is Node-only (server-only, AsyncLocalStorage).
    if (process.env["NEXT_RUNTIME"] === "nodejs") {
      const { logRequestError } = await import("./server/log/log-request-error");
      // A fault in the proxy itself reaches here with the client's own headers, before the proxy
      // set the generated ID, so no header is trusted then (architecture section 9.3, SEC-03).
      logRequestError(args[2].routeType === "proxy" ? {} : args[1].headers);
    }
  }
```
Another option: pass `routeType` into `logRequestError` and decide there, so the rule is tested in one pure unit. Either way, one sentence in §8 "`onRequestError`" should record it. That is for the solution-architect to add; the code change does not depend on it.
</details>

## Focus items from the brief
1. **Information disclosure** (stack traces, digests, messages, request IDs): SEC-04. Nothing is shown. The digest stays in the flight data only, as Next.js sends it.
2. **Log injection and QLT-10:** injection is blocked by A-01 in `runWithRequestId`. The mislabelled-correlation path is real but latent: SEC-01 (Minor).
3. **Closed `/dev/*` pages and the C40 hard stop:** SEC-03. No error path opens a closed page, and the design fails closed at every layer.
4. **QLT-01:** SEC-02. Not a security issue.
5. **Headers and CSP on error responses:** SEC-05.
6. **Secrets and real data in tests:** none. All values are synthetic (Checks Run).
7. **npm audit:** no dependency changed; the CI high-level audit passes.

## Issues for other roles
- **developer:** SEC-01 fix and its unit test. It can go in the same pass as the quality Minors.
- **reviewer-quality:** QLT-10 named `routeType: "middleware"`; in Next.js 16.5.0 it is `"proxy"` (SEC-01).
- **solution-architect:** add one line to §8 "`onRequestError`" saying a `routeType: 'proxy'` fault logs no ID (SEC-01). Extend QLT-08's future hosted check with the spellings in SEC-03.
- **qa-engineer:** the `Cache-Control` row in SEC-02 and the test idea in SEC-01.
