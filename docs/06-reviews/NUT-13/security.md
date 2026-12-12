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
