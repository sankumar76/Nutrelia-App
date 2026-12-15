# Review Report — NUT-13 (STORY-01.03) — Security, post-merge ruling on `/dev/outbox`

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review type | Post-merge ruling on a push-time scan finding (MEDIUM: "`/dev/outbox` gated only by `isOpen()`, no authentication") |
| Code reviewed | `origin/master` at `c58c952` (NUT-13 squash merge) |
| Related | Round 1/2 report `docs/06-reviews/NUT-13/security.md` (SEC-03, SEC-04 on `master`); D-025; C40–C43; RISK-020; tech debt #61 |
| Date | 2026-12-12 |
| **Verdict** | **Finding confirmed: Major (from S2).** No exploitable exposure today. Fix through a gate condition before STORY-02.03 merges, not before the current deployments. |

## Summary
The scan is right: `/dev/outbox` has no app-level access check. Today nothing can be read through it. Production
cannot run (`APP_ENV` has no production value). The only hosted deployment, the S1 preview, is behind Vercel
Authentication. The table is also empty there, because no Sprint 1 code sends email. The risk starts with STORY-02.03,
the first story that sends verification and reset mail. From then on the page lists every preview recipient's address
and live reset link. Anyone who gets past Vercel's perimeter could take over any preview account. The perimeter can be
passed in three ways: the automation bypass secret, a Shareable Link, or protection turned off. Existing conditions C42
and RISK-020 cover only the bypass secret. Their proposed `proxy.ts` refusal is not a reliable control (see "Remedy"),
and nothing stops a real address from being stored. Recommended remedy: (b), store only synthetic recipients on the
preview, enforced at write time. Add (a), a shared-secret gate on `/dev/*`, before any bypass mechanism is created.
Reject (c).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 (SEC-PM-01, effective once STORY-02.03 code is on the preview) |
| Minor | 0 |
| Info | 1 (SEC-PM-02) |

## 1. When the page is reachable (evidence)

| Environment | `APP_ENV` / `EMAIL_TRANSPORT` | Page open? | Who can reach it | Evidence |
|---|---|---|---|---|
| Production | No production `APP_ENV` exists | **Cannot run.** Boot and build both refuse | Nobody | `env-schema.ts:7,40`: `APP_ENVS = local, ci, preview`, `z.enum`, and any other value throws at boot. `scripts/vercel-build.ts:24-66` refuses `VERCEL_ENV`/`VERCEL_TARGET_ENV=production`. Production Branch `release` is never created (arch §9.5, A-ARCH-07). `email-policy.ts:12-16,31-33`: the allow-list keeps the page closed for any other value (SEC-01, resolved) |
| Preview (Vercel, fork `master` and any fork branch) | `preview` / `outbox` in S1, `resend` from S2 (§9.5 actions 3, 4) | **Open**, whatever the transport (`email-policy.ts:33`) | Vercel-authenticated users of the project (Santhosh only, §9.5 row "Vercel Authentication on"). Also anyone who passes Deployment Protection: (i) the Protection Bypass for Automation secret (planned for the uptime monitor, H6b, 13 Jan; not created yet per §9.5), (ii) a Shareable Link created for a deployment, (iii) a Deployment Protection Exception, (iv) protection switched off | Arch §9.5 rows/action 5; Vercel docs (Context7, `/websites/vercel`): automation bypass "skip[s] … Vercel Authentication" for all deployments of the project; Shareable Links "enable external users to access specific branch deployments" by a query parameter |
| Local | `local` / `outbox` | Open | localhost only | `.env.example`, arch §9.1 |
| CI | `ci` / `outbox` | Open | The runner only; ephemeral DB | arch §9.2 |

**Is Sprint 1's preview behind Vercel Authentication?** By design, yes (§9.5 action 5, due Thu 10 Dec), and the owner
setup was recorded as done through Part 6 on 2026-12-03. Agents cannot verify this: they have no access to the Vercel
project (§15, D-002). **ASSUMPTION A-SEC-PM-1:** Vercel Authentication is on for all preview deployments, and no
Shareable Link, Protection Exception or automation bypass secret exists. Santhosh confirms this (OQ-SEC-PM-1).

## 2. What the page can show

| When | Data on the page | Impact if read by an outsider |
|---|---|---|
| **Now (S1, `c58c952`)** | Nothing on the preview. No code calls `getEmailSender()` (`git grep` on `origin/master` and every open feature branch, including `feat/NUT-17-register`). The seed writes no outbox rows, and the migration only creates the table. Local and CI rows are e2e fixtures (`example.test`) | None. An outsider only learns that the route exists, which the public repo already says (DEF-016) |
| **From STORY-02.03 (S2: verification and reset)** | The newest 100 messages (`services/outbox.ts:5`): recipient address, subject and full body with **live verification and reset links** (`outbox-table.tsx:55-65`). On the preview, `withOutboxCopy` stores the copy **even when Resend rejects the send** (`outbox-adapter.ts:26-37`), so links for addresses Resend never delivered to are stored too. Nothing limits recipients to synthetic addresses: NFR-20 and §9.5 action 4 ("never a real inbox") are policy only. Rows are kept indefinitely (SEC-03, no purge on the preview) and land in the daily backups (§9.7) | **Account takeover of every preview account** whose reset was requested in the last 100 messages (open the link, set a password). If a tester or reviewer registered with a real address, that address is exposed too (CWE-359), against NFR-04/NFR-20. Data in the accounts is synthetic by rule (D-005), which limits but does not remove the impact: testers may type real details |

## 3. Findings

| ID | Severity | OWASP / CWE | File:line | Issue | Attack scenario | Fix |
|----|----------|-------------|-----------|-------|-----------------|-----|
| SEC-PM-01 | **Major** (from STORY-02.03; no exposure before it) | A01 Broken Access Control / CWE-284; impact CWE-640, CWE-359 | `src/app/dev/outbox/page.tsx:16-20,35-37`; `src/server/email/email-policy.ts:31-33`; `src/server/email/outbox-adapter.ts:26-37`; `src/server/services/email.ts:7-14` | On the preview, one control protects a page that, from S2, lists every recipient's reset link: Vercel Deployment Protection. The app adds no access check of its own and does not limit what it stores. | Someone who holds the monitor's bypass secret, or a Shareable Link forwarded to them, opens `/dev/outbox`. The same applies to anyone if protection is switched off. They request a password reset for a preview account and read its link from the page. Then they set a new password. They also read every stored recipient address. Effort is low once the perimeter is passed. That needs a leaked bypass secret or link, or a misconfiguration, so this is Major, not Critical. | Remedy (b) at write time, required before STORY-02.03 merges. Remedy (a) is required before any bypass mechanism exists on the preview. See §4 |
| SEC-PM-02 | Info | A05 / — | `src/proxy.ts:17-41` (C42 option) | C42 lists "`/dev/*` refuses the Vercel bypass secret" as a fix for SEC-04. That control is weak. It does not cover Shareable Links (a different parameter) or protection being off. Vercel may also not forward the bypass header or parameter to the function, and after the first request the session can continue on a cookie, which the app cannot tell apart from a normal Vercel login. The app cannot learn reliably *how* a request passed the perimeter. | — | Drop the proxy-refusal option from C42 in favour of (a) and (b) below. Context7 did not confirm whether Vercel forwards these headers or parameters, so do not rely on it either way |

## 4. Remedy (ruling on options a, b, c)

**Recommended: (b) as the required fix, plus (a) before any bypass exists, plus the C42 purge that is already
planned. Reject (c).**

**(b) Preview stores, and the page shows, only synthetic recipients. Required, in STORY-02.03 (or a fix story merged
before it).** This removes the high-impact data class: no real person's address or link can ever enter the preview
outbox, the database or the backups. It also turns NFR-20 from a policy into a control. Testers lose nothing, because
§9.5 already tells them to use made-up addresses. The rule:
- It applies when `APP_ENV=preview`, for **both** transports. In S1 the preview runs `EMAIL_TRANSPORT=outbox`, so a
  filter inside `withOutboxCopy` alone is not enough.
- The allow-list is strict. Do not accept `example.*` literally, because `example.co.uk` and similar domains are
  registrable. Use the RFC 2606/6761 reserved names (`example.com`, `example.net`, `example.org`, and any domain under
  `.test`, `.example`, `.invalid` or `.localhost`), plus Resend's test sinks only
  (`delivered|bounced|complained|suppressed` with an optional `+label`, `@resend.dev`, per A-ARCH-08).
- Enforce it at **write** time so the row never exists. Filter on read too, for rows stored before the fix. Log a fixed
  line with no address.

```ts
// src/server/email/email-policy.ts — sketch
const RESERVED_DOMAIN =
  /^(?:[a-z0-9-]+\.)*(?:example\.(?:com|net|org)|test|example|invalid|localhost)$/;
const RESEND_TEST_SINK = /^(?:delivered|bounced|complained|suppressed)(?:\+[^@]*)?@resend\.dev$/;

/** True for recipients that cannot belong to a real person (NFR-20). */
export function isSyntheticRecipient(address: string): boolean {
  const lower = address.toLowerCase();
  if (RESEND_TEST_SINK.test(lower)) return true;
  const at = lower.lastIndexOf("@");
  return at > 0 && RESERVED_DOMAIN.test(lower.slice(at + 1));
}

/** The preview keeps synthetic recipients only; local and CI keep everything (they are not reachable). */
export function mayStoreInOutbox(env: EmailSettings, to: string): boolean {
  return env.APP_ENV !== "preview" || isSyntheticRecipient(to);
}
```
Use it in the `OutboxStore` wrapper built in `create-email-sender.ts`, so it covers both the outbox transport and the
preview copy. On the preview, decide what happens to a non-synthetic recipient. With the outbox transport, nothing is
delivered, so the `send` call should fail with a typed Result, not answer `ok` and pretend a link went out. With
Resend, send but do not copy, or refuse to send at all on the preview. Product-manager and the architect choose.

QA test ideas: unit tests for `isSyntheticRecipient`. Real-looking cases must be false: `a@gmail.com`,
`a@example.co.uk`, `a@testing.com`, `a@resend.dev`, `x@notexample.com`, `a@example.com.evil.io`. Synthetic cases must be
true: `a@example.test`, `a@sub.example.org`, `delivered+t1@resend.dev`. An integration test with `APP_ENV=preview`
asserts that a send to `a@gmail.com` leaves `email_outbox` unchanged and that the page never lists that row.

**(a) Shared-secret gate on `/dev/*` on the preview. Required before any bypass mechanism is created** (automation
bypass secret for H6b, Shareable Link, Protection Exception), and recommended with STORY-02.03 anyway. After (b), what
remains is the takeover of synthetic accounts, so (a) is defence in depth. It is the only control that still holds when
the perimeter is passed. Shape: a preview-only `DEV_PAGES_KEY` (≥ 32 random bytes; required by the env schema when
`APP_ENV=preview`), checked in `proxy.ts` for `/dev/*` with HTTP Basic auth (`401` and `WWW-Authenticate`). Compare
SHA-256 digests with `timingSafeEqual`, and never log the value. Keep the per-request `APP_ENV` gate (C40). Santhosh
keeps the key in his password manager, next to `PREVIEW_DEMO_PASSWORD`.

**(c) Code checks that the deployment is protected. Rejected.** The app cannot observe Deployment Protection settings
without a Vercel API token in the runtime or the build. That adds a high-value secret and an external call. It also
cannot see Shareable Links or bypass use, and it can drift between checks. Replace it with an owner checklist line in
each review package: "Vercel Authentication on; no Shareable Links or Protection Exceptions; automation bypass only for
the monitor."

**Retention:** C42/SEC-03 (purge on the preview) stays required. With (b), the rows kept are synthetic, but live links
should still not outlive their 7-day rule or sit in backups.

## 5. Timing ruling

- **Not required before any currently reachable deployment.** No production can run. The S1 preview is
  Vercel-protected (A-SEC-PM-1), and its outbox has no writer, so it holds no data.
- **Gate condition with a fix story before S2 verification and reset:** (b) and the C42 purge must be on `master`
  before, or as ACs of, STORY-02.03, **blocking its story gate**. (a) must be on `master` before the first bypass
  mechanism is created on the preview (H6b at the latest, Wed 13 Jan). It is recommended inside STORY-02.03.
- **Hard stops:** if Vercel Authentication is found off, or a Shareable Link or Protection Exception exists, before (a)
  and (b) land, then no S2 mail-sending story is deployed to the preview until the perimeter is restored. If STORY-02.03
  must merge before the fix, Santhosh keeps the preview fork un-synced past that commit.
- C40 (closed-route response) is unchanged. A production `APP_ENV` still needs the DEF-016 fix and a running-server 404
  test for every `/dev/*` route (arch §15 item 5).

## Checks Run
| Check | Command / source | Result |
|-------|------------------|--------|
| Code read | `git show origin/master:<file>` for the page, `email-policy.ts`, `outbox-adapter.ts`, `create-email-sender.ts`, `services/email.ts`, `services/outbox.ts`, `repositories/email-outbox.ts`, `env-schema.ts`, `env.ts`, `proxy.ts`, `next.config.ts`, `vercel.json`, `scripts/vercel-build.ts` | As cited above |
| Writers to the outbox | `git grep -E "getEmailSender\|insertOutboxMessage\|emailOutbox"` on `origin/master` and every `feat/`/`qa/` branch | No production caller. Only the repository, the service factory and tests. No seed writes |
| Architecture | `docs/04-architecture/architecture.md` §4 C14/C16, §5, §9.1, §9.5, §15, OQ-ARCH-12 | As cited |
| Governance coverage | `gate-log.md` (NUT-13 story gate, C40–C44), `risk-register.md` RISK-020, `decision-log.md` D-025 on `docs/NUT-1-status-sprint-01-c` | Covers the bypass secret (C42/SEC-04) and the purge (SEC-03). **Does not cover** Shareable Links, protection off, or real recipients in the preview outbox |
| Vercel behaviour | Context7 `/websites/vercel` (Deployment Protection, bypass methods) | The automation bypass skips Vercel Authentication project-wide. Shareable Links grant external access by a query parameter. Header forwarding to functions is not confirmed |
| Dependency audit / SAST / secret scan | Not re-run | No code change since round 2 (`npm audit`: 0; CI Gitleaks and Semgrep clean). This ruling adds no code. This report has no secrets or env values |

## Issues for other roles
- **master:** amend C42 and RISK-020 in line with §4–§5. Make (b) a required AC of STORY-02.03 (gate-blocking). Add (a)
  with the deadline "before any bypass mechanism, H6b at the latest". Drop the `proxy.ts` bypass-refusal option
  (SEC-PM-02). Add Shareable Links and protection-off to the RISK-020 cause.
- **solution-architect:** amend §4 C14 ("every message is also copied" becomes "copied when the recipient is synthetic")
  and §5.1 `email_outbox` accordingly. Decide the non-synthetic-recipient behaviour on the preview with product-manager.
  Specify `DEV_PAGES_KEY` (§9.5 action 3, `.env.example`). Close OQ-ARCH-12 with (a) in mind.
- **scrum-master:** STORY-02.03 ACs and Dev Context for (b) and the purge, and (a) if taken into the same story.
- **qa-engineer:** the test ideas in §4 (b).
- **orchestrator → Santhosh (OQ-SEC-PM-1):** confirm that Vercel Authentication is on for the `nutrelia` project's
  preview deployments, and that no Shareable Link, Protection Exception or automation bypass secret exists. Add the
  checklist line from §4 (c) to the review package.

## Hand-off
- Status: COMPLETE
- Verdict: finding confirmed. **Major** (A01/CWE-284), effective from STORY-02.03. No exposure today. Blocker 0 ·
  Critical 0 · Major 1 · Minor 0 · Info 1
- Artefacts written/updated: `docs/06-reviews/NUT-13/security-post-merge-outbox.md` (branch `docs/NUT-1-status-sprint-01-c`)
- Jira / GitHub updates: one Jira comment on NUT-13. Nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: OQ-SEC-PM-1 (Santhosh: confirm the Vercel Authentication state and that no bypass mechanisms exist)
- Risks raised: RISK-020 scope extension (master)
- Tooling gaps: no Vercel access for agents, so protection state is unverified. Gitleaks and Semgrep are not installed locally
- Recommended next agent: master. Amend C42 and RISK-020 and set the (a) deadline; then solution-architect for §4 C14 and §5.1
