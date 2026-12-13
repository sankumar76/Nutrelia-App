# Review Report — NUT-13 (STORY-01.03 Email transport config) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...origin/feat/NUT-13-email-transport` (PR #48) |
| Commit reviewed | `a1ae841` |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
No exploitable issue in this diff. The API key is never logged, rendered or committed. The env errors give variable
names only. Provider errors become fixed strings, so no provider text reaches users or logs. `/dev/outbox` is decided
per request, before any database access. When the gate is closed the page leaks no title and returns a real 404. The
link helper links only `http`/`https` and renders through React, never HTML. The four Minor findings are hardening
items. Two of them (SEC-03, SEC-04) are design gaps for the solution architect. They matter from S2, when outbox bodies
start to hold live verification and reset links.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Dependency audit (local) | `npm audit --audit-level=low` and `npm audit --omit=dev` in the worktree at `a1ae841` | found 0 vulnerabilities |
| Dependency audit (CI) | run 48941884111, job `security`, `npm audit --audit-level=high` | found 0 vulnerabilities |
| Secret scan (CI) | Gitleaks v3.0.0 in run 48941884111 | 3 commits scanned, "no leaks found" |
| Secret scan (local) | Gitleaks is not installed locally. Instead, grepped the added lines for key, token and password patterns and for strings of 32+ characters | Only `FAKE_KEY_NOT_REAL_0000`, lockfile integrity hashes and the existing local docker DB URL (`nutrelia_local_only`, already in the repo) |
| SAST (CI) | Semgrep 1.188.0 (`p/typescript`, `p/react`, `p/nextjs`) in run 48941884111 | 74 rules on 100 files, 0 findings |
| SAST (local) | Semgrep is not installed locally. Instead, reviewed the diff by hand against the OWASP checklist | see Findings |
| Dependency inspection | `node_modules/resend/package.json` and `dist/index.cjs` | resend 6.43.2 (MIT), exact-pinned. Direct dependencies: `postal-mime` 2.7.6 (MIT-0) and `standardwebhooks` 1.1.1 (MIT); transitive `@stablelib/base64` (MIT) and `fast-sha256` (Unlicense). No install scripts. The SDK logs to the console only when `RESEND_DEBUG=true`. It reads `RESEND_BASE_URL` from the environment (SEC-05) |
| EMAIL_FROM CR/LF probe | Ran `SENDER_PATTERN` from `env-schema.ts:15` in node against trimmed inputs | `"a@example.test\r\n"` and `"\r\nNutrelia <a@example.test>"` pass validation (SEC-02) |

## Findings
| ID | Severity | OWASP / CWE | File:line | Issue | Impact | Suggested fix |
|----|----------|-------------|-----------|-------|--------|---------------|
| SEC-01 | Minor | A05 Security Misconfiguration / CWE-284 | `src/server/email/email-policy.ts:18-19` | The mailbox gate opens on `EMAIL_TRANSPORT=outbox` alone, whatever `APP_ENV` is. Today this is safe because `APP_ENVS` is `local \| ci \| preview` and any other value refuses boot (AC-9). `/dev/components` uses an `APP_ENV` allow-list (`GALLERY_ENVS`). The outbox gate has none. | When a later story adds `APP_ENV=production`, a production deployment left on `EMAIL_TRANSPORT=outbox` would serve `/dev/outbox` to the internet. From S2 that page lists every user's address and live verification and reset links, so anyone could take over any account. The architecture rule "never in production" holds only because the enum has no production value yet. | Also require an allow-listed `APP_ENV`, typed from `APP_ENVS` like the gallery. Add a unit case that a value outside the list stays closed. |
| SEC-02 | Minor | A03 Injection (header) / CWE-93 | `src/server/config/env-schema.ts:21-27`, `:48` | `senderAddress` validates `value.trim()` but returns the untrimmed value. Leading or trailing CR/LF passes (`"a@example.test\r\n"`), and the code comment says the check "keeps CR/LF out of the header". The tests (`env.test.ts:134-135`) cover only CR/LF in the middle. | Low. The value comes from trusted deployment config, and Resend takes JSON, not raw headers. But the claimed header-injection control has a gap, and stray whitespace reaches the provider. | Use `z.string().trim().max(...)` so validation and output use the same trimmed value, or reject any `\r`/`\n` anywhere. Add `"a@example.test\r\n"` to the invalid cases. |
| SEC-03 | Minor | A04 Insecure Design / CWE-359 (retention) | `src/server/repositories/email-outbox.ts:53` (not called); architecture §4 C16, §5.2 | The 7-day retention exists only as a function. Its caller is "the daily job (EPIC-02/13)". Architecture C16 says Vercel cron runs only on production deployments, so on the v1.0 preview (the only hosted environment) the purge never runs. | From S2 the preview outbox keeps every tester address and every live verification and reset link indefinitely. The rows also land in the daily `age`-encrypted backups (§9.7). This breaks the §5.2 retention rule "outbox 7 days". | Architect: choose a purge path that runs on the preview. Options: a scheduled GitHub Actions job, a purge on write (`deleteOutboxOlderThan(7)` called after each insert), or excluding `email_outbox` from backups. Decide before STORY-02.03 (S2) sends real links. |
| SEC-04 | Minor | A01 Broken Access Control / CWE-200 | `src/app/dev/outbox/page.tsx:34`; architecture §9.5 rows 5 and 8b | On the preview, `/dev/outbox` has no app-level access check; Vercel Authentication is its only guard. That matches the architecture. But the Protection Bypass for Automation secret (to be stored in the uptime monitor, action 8b) skips Deployment Protection for every path, not only `/api/live`. | From S2, anyone holding the bypass secret, for example through a leaked monitor configuration, can read every preview account's reset link and take over those accounts. The data is synthetic (NFR-20), so impact stays limited. | Architect: in `src/proxy.ts`, refuse `/dev/*` requests that carry `x-vercel-protection-bypass` (header or query), or put an app-level check on `/dev/outbox` on the preview. Record the decision before S2. |
| SEC-05 | Info | A05 / CWE-200 | `src/server/email/resend-adapter.ts:92-93` (SDK behaviour) | The Resend SDK reads `RESEND_DEBUG` (when `true`, it logs raw API error objects to the console) and `RESEND_BASE_URL` (it sends `Authorization: Bearer <key>` to that host). The env schema does not cover either variable. | Only someone with Vercel env access could set them, and that person already has the key. It is still a way for the key or recipient data to leak through misconfiguration. | Add one line under the Resend block in `.env.example` and the README: "never set `RESEND_DEBUG` or `RESEND_BASE_URL`". Optionally pass `baseUrl` explicitly once the SDK constructor option is confirmed (Context7 not consulted). |
| SEC-06 | Info | A06 Vulnerable Components | `package.json:45`, `package-lock.json` | `resend` 6.43.2 is exact-pinned, MIT, pre-approved (architecture §11), and lazy-loaded so the outbox transport never loads it. Its four transitive packages are permissively licensed and have no install scripts. Audit is clean. | None | None |
| SEC-07 | Info | — | several | Good practice observed: (a) `parseEnv` reports names only. Whitespace-only key and sender count as missing, and the key has no prefix check. (b) Adapters log fixed lines with the HTTP status only and return the fixed `en.json` messages, so no provider text, address, body or key reaches logs or users (AC-6, NFR-04). (c) The port rejects CR/LF and control characters in `to` and `subject`, and NUL in the body, before any transport. Validation errors give field names, not values. (d) Linkify allows only `http:`/`https:` and parses each URL with `URL.canParse`. The regex stops at quotes and angle brackets. Rendering is React text and elements, with no `dangerouslySetInnerHTML` and `rel="noopener noreferrer"`. (e) `/dev/outbox` calls `connection()` so the gate is decided per request, decides before any DB read, returns `{}` metadata when closed (no title leak), and sends `robots: noindex, nofollow` when open. (f) The list is capped at 100 rows by `take`. (g) The retention delete rejects a `days` value that is not an integer from 1 to 36500, so a bad argument cannot empty the table. (h) The migration only creates a table and an index (expand-only); it has no data, grants or destructive statements. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`src/server/email/email-policy.ts`)
```ts
export function isMailboxOpen(env: EmailSettings): boolean {
  return env.EMAIL_TRANSPORT === "outbox" || env.APP_ENV === "preview";
}
```
**Suggested**
```ts
/** Environments in which a test mailbox may exist at all; production must never be added here. */
const MAILBOX_ENVS: ReadonlySet<(typeof APP_ENVS)[number]> = new Set(["local", "ci", "preview"]);

export function isMailboxOpen(env: EmailSettings): boolean {
  if (!MAILBOX_ENVS.has(env.APP_ENV)) return false;
  return env.EMAIL_TRANSPORT === "outbox" || env.APP_ENV === "preview";
}
```
QA test idea: a unit case that widens the `APP_ENV` value with a cast (`"production" as never`) and `EMAIL_TRANSPORT: "outbox"`, and expects `false`.

### SEC-02
**Current** (`src/server/config/env-schema.ts`)
```ts
const senderAddress = z
  .string()
  .max(MAX_MAILBOX_LENGTH)
  .refine((value) => {
    const match = SENDER_PATTERN.exec(value.trim());
```
**Suggested**
```ts
const senderAddress = z
  .string()
  .trim()
  .max(MAX_MAILBOX_LENGTH)
  .refine((value) => {
    const match = SENDER_PATTERN.exec(value);
```
Then add `"noreply@example.test\r\n"` and `"\nNutrelia <noreply@example.test>"` either to the invalid cases or to a case that checks the returned value has no CR/LF.

### SEC-03 / SEC-04
These are design-level items for `solution-architect` (see below). No code change is needed in this PR unless the
architect chooses the purge-on-write option, which is a single call in `services/email.ts`.

</details>

## Issues for other roles
- **solution-architect:**
  - SEC-03: the outbox retention cannot run on the preview because cron is production-only. Pick a purge path and update §4 C16 and §5.2.
  - SEC-04: the Vercel automation bypass secret also opens `/dev/outbox`. Decide on a `/dev/*` bypass refusal or an app-level check before S2. Both decisions are needed before STORY-02.03.
- **developer (optional, this PR or a follow-up):** SEC-01, SEC-02 and the SEC-05 doc line.
- **qa-engineer:** add the SEC-01 unit case and the SEC-02 trailing-CR/LF cases to the NUT-13 test cases.
- **Cross-reference:** the background SDK call that keeps running after the 10 s timeout, which can cause a duplicate send on retry, is a correctness topic for reviewer-quality and is not repeated here.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS — Blocker 0 · Critical 0 · Major 0 · Minor 4 · Info 3
- Artefacts written/updated: `docs/06-reviews/NUT-13/security.md` (uncommitted, worktree `wt-nut13-dev`)
- Jira / GitHub updates: Jira NUT-13 hand-off comment; nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: SEC-03 and SEC-04 go to solution-architect (preview outbox retention and bypass-secret access, before S2)
- Tooling gaps: Gitleaks and Semgrep are not installed locally; the CI results of run 48941884111 were used instead
- Recommended next agent: orchestrator — consolidate with the other three reviews and QA. No security blocker to the story gate.

---

# Round 2 — delta re-review

| Field | Value |
|-------|-------|
| Review round | 2 |
| Diff reviewed | `git diff 9b41457..4acb885` (8 commits, 25 files) |
| Head reviewed | `4acb885` (also `origin/feat/NUT-13-email-transport` at review time; no QA commits on top) |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | New this round | Open in total (incl. round 1) |
|----------|----|----|
| Blocker | 0 | 0 |
| Critical | 0 | 0 |
| Major | 0 | 0 |
| Minor | 1 (SEC-08) | 3 (SEC-03, SEC-04 architect; SEC-08) |
| Info | 2 (SEC-09, SEC-10) | SEC-05 (docs), SEC-09, SEC-10 |

## Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| Unit tests (single file each) | `npx vitest run` on `email-policy.test.ts`, `env.test.ts`, `email-sender.test.ts`, `resend-adapter.test.ts`, `linkify.test.ts` | 8 / 49 / 37 / 48 / 33 passed, 0 failed |
| Dependency audit | `npm audit --audit-level=low` at `4acb885` | found 0 vulnerabilities. No `package.json` or lockfile change in the delta |
| Secret scan | Gitleaks/Semgrep not installed locally. Grepped the added lines for key, token, password and bearer patterns and for strings of 32+ characters | Only `idempotencyKey` identifiers, the test placeholder `verify-token-7f3a`, and the existing local-only docker DB URL (`nutrelia_local_only`), now in `e2e/support/local-database.ts:3-4` |
| SDK check | Read `node_modules/resend/dist/index.cjs` (6.43.2): `Emails.create` → `post()` → `fetchRequest()` | `idempotencyKey` becomes the `Idempotency-Key` header (l.1857). `signal` is spread into the `fetch` init (`post()` l.1858-1862, `fetch` l.1784). The SDK logs only when `RESEND_DEBUG=true` (l.1727, 1766). Both options take effect |
| Gate probe | Node, `MAILBOX_ENVS.has()` with `undefined`, `null`, `""`, `"production"`, `"PREVIEW"`, `" preview"`, `"preview\n"` and `"prod"`, all with `EMAIL_TRANSPORT=outbox` | All `false` (closed) |
| Header probe | Node, `new Headers({ Authorization: "Bearer abc\r\ndef" })` | Throws `TypeError`. The adapter's `catch` drops the error and logs a fixed line, so the key cannot reach the log |

## Round-1 findings
| ID | Round-1 severity | Status | Evidence |
|----|----|----|----|
| SEC-01 | Minor | **Resolved** | `email-policy.ts:12-16,32`: `isMailboxOpen` first requires `APP_ENV ∈ {local, ci, preview}` and returns `false` otherwise. It fails closed: an unset or unknown value is refused twice. First, `APP_ENV` is `z.enum(APP_ENVS)` (`env-schema.ts:40`), so the app does not boot without a valid value, and `getEnv()` throws before any DB read. Second, `Set.has` is false for anything outside the list, including case or whitespace variants (probe above). `copiesToOutbox` stays `preview`-only (`:23-25`). Regression test: `email-policy.test.ts`, "SEC-01 keeps the mailbox closed…", covers both transports and both functions. The page still decides before `listOutboxMessages()` (`page.tsx:34-36`). |
| SEC-02 | Minor | **Resolved** | `env-schema.ts:26-33`: `z.string().trim().max(320).refine(...)` checks the same trimmed text it returns. `SENDER_PATTERN` still rejects CR/LF inside the value. `RESEND_API_KEY` is now `z.string().trim().min(1)` (`:54`). Tests `env.test.ts`: whitespace `" "`, `\t`, `\n`, `\r\n` on both settings, and a trailing `\r\n` on the sender. All pass. |
| SEC-03 | Minor | **Open, architect item, not regressed** | The retention purge is still not wired (README l.65-66 unchanged in meaning). The new `$executeRaw` purge (B11) is parameterised (SEC-10) but still has no caller on the preview. Decision still due before STORY-02.03. |
| SEC-04 | Minor | **Open, architect item, not regressed** | No change to `src/proxy.ts`, `vercel.json`, `next.config.ts` or the architecture in this delta. The new `APP_ENV` gate leaves `preview` open, which is correct, so the bypass-secret exposure is unchanged. |
| SEC-05 | Info | **Open, docs, not regressed** | `RESEND_DEBUG` / `RESEND_BASE_URL` are still not mentioned in the README. The adapter still builds `new Resend(apiKey)` with no options (`resend-adapter.ts:93`). |
| SEC-06, SEC-07 | Info | Unchanged | No dependency change. Every SEC-07 practice still holds (see SEC-10 for the new paths). |

## New findings
| ID | Severity | OWASP / CWE | File:line | Issue | Impact | Suggested fix |
|----|----------|-------------|-----------|-------|--------|---------------|
| SEC-08 | Minor | A02 Cryptographic Failures (data exposure) / CWE-201 | `src/server/email/email-sender.ts:11-16`; `README.md:62-63` | The idempotency key is entirely caller-supplied. Nothing calls it yet; S2 will. The guidance "for example the id of the token in the link" can be read as "the token". The key travels to Resend in the `Idempotency-Key` header and is kept there as request metadata, apart from the message. The validation (visible ASCII, at most 256 characters, `:62-66`) makes it header-safe but says nothing about its content. | If an S2 caller uses the raw verification or reset token, or the recipient's address, as the key, a secret or personal data lands in another field at the provider. Within the provider's dedup window, it may also suppress a legitimate second message to the same address (a reset requested twice). There is no exploit today: no caller exists. | Tighten the JSDoc and the README to say the key must be an opaque, non-secret, per-message id with a purpose prefix, such as `verify/<token row id>`, and never the token value, an email address or other personal data. Add a matching rule to the STORY-02.03 Dev Context. No code change needed. |
| SEC-09 | Info | A04 Insecure Design / — | `src/server/email/resend-adapter.ts:116-118` | The comment says the abort means "a message the caller was told failed is not delivered later". Aborting cancels only the client side: if the request already reached the provider, it may still be delivered. The idempotency key, not the abort, prevents a duplicate on retry. | No security impact, since a duplicate verification or reset mail is harmless when the token is single-use. It is a correctness and wording point for reviewer-quality. | Reword to "…stops waiting and cancels the request if it has not reached the provider; pass `idempotencyKey` so a retry cannot send twice." |
| SEC-10 | Info | — | several | Good practice in the new code. (a) **Body cap:** `text` is at most 20,000 characters (`email-sender.ts:43,59`), enforced in `validateMessage`, which `create-email-sender.ts:25` runs before both transports and the preview copy. Every outbox row therefore passes the cap. (b) **URL cap:** a candidate over 2,048 characters stays plain text (`linkify.ts:15,55`), and `trimTrailing` is one counting pass plus one trimming pass (`:24-37`). The whole split is linear in the body. The 50,000-character `)` test runs in under 250 ms (`linkify.test.ts:103-106`). (c) **No PII in the new error paths:** the rate-limit path logs `status <n>` only and returns the fixed `messages.Email.rateLimited` (`resend-adapter.ts:164-165`, `email-sender.ts` `rateLimited`). The abort or timeout path logs a fixed line and discards the error (`:167`). The SDK's own logging stays behind `RESEND_DEBUG`. The new `retryAfter` is a capped integer (1–3,600 s), never provider text. A rejected idempotency key is reported by field name only. (d) **DEF-015 fix:** `Prisma.sql\`… < ${cutoff}::timestamptz\`` (`email-outbox.ts:73-74`) is a tagged template, so the cutoff is a bound parameter, not SQL text. `isoInstant` rejects an invalid clock with `VALIDATION`, so a bad `now` cannot widen the delete. (e) **Explicit `select`** on every outbox read and the insert (STD-02) keeps future columns off the page. | — | — |

## DEF-016 (B12, not fixed): risk opinion for master
- **What leaks:** nothing except that the route exists. A closed gate answers `RSC: 1` with 200 and the not-found tree. QA's spec asserts that the RSC body holds no row, address or outbox text. The page code shows why: `notFound()` runs before `listOutboxMessages()` (`page.tsx:34-36`), and `generateMetadata` returns `{}` when closed (`:24`), so no data is ever fetched.
- **Attack value:** low. An attacker learns that `/dev/outbox` exists, and the public repository and README say so already. A 200 here does not change the outcome of any access decision; the decision itself is correct.
- **Where it could matter:** status-code-based monitoring or a WAF rule that treats 200 as success, and scanners that count it as an exposed dev route. Neither exists today.
- **Opinion:** deferring to STORY-01.08 together with #49 and NUT-15 DEF-011 (#52) is **acceptable from a security standpoint**, on two conditions. (1) Any fix that moves the gate into `proxy`/route config must keep the per-request decision and the `APP_ENV` allow-list. (2) The deferral must not outlast the first story that adds a production `APP_ENV`. From then on, the closed route should be indistinguishable from an unknown URL in every request form.

## Issues for other roles
- **developer (in this PR or STORY-02.03):** SEC-08 wording; SEC-09 comment (cross-reference reviewer-quality).
- **solution-architect:** SEC-03 and SEC-04 are still open and due before STORY-02.03. SEC-05 doc line.
- **master:** the DEF-016 deferral opinion above.

## Hand-off (round 2)
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. New this round: Blocker 0 · Critical 0 · Major 0 · Minor 1 · Info 2. SEC-01 and SEC-02 resolved.
- Head reviewed: `4acb885`
- Artefacts written/updated: `docs/06-reviews/NUT-13/security.md` (round 2 appended, uncommitted, worktree `wt-nut13-dev`)
- Jira / GitHub updates: one Jira NUT-13 comment. Nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: SEC-03 and SEC-04 (architect, before S2); DEF-016 deferral conditions (master)
- Tooling gaps: Gitleaks and Semgrep are not installed locally; a grep and a manual review were used instead
- Recommended next agent: orchestrator. No security item blocks the story gate.
