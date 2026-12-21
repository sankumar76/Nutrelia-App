# NUT-98 Consolidated review — round 1 (head 92bc4ab, PR #138)

| Reviewer | Verdict | B | C | M | Minor | Info | Report |
|---|---|---|---|---|---|---|---|
| performance | REQUEST CHANGES | 0 | 0 | 1 | 0 | 3 | performance.md (e6c465e) |
| security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 2 | 3 | security.md (99a4776) |
| quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 6 | 4 | quality.md (2e926a2) |
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 5 | 6 | standards.md (3e4afa5) |

## Findings by severity (de-duplicated)

| ID | Sev | Where | Summary | Action |
|---|---|---|---|---|
| PRF-01 | **Major** | `src/server/security/dev-pages-gate.ts:34-60`, `src/proxy.ts:41-45` | The `/dev` gate decodes the whole path, then falls back segment by segment, throwing one `URIError` per malformed segment. About 115 ms of CPU for an 8 KB unauthenticated URL. | **Fix:** decode raw segments one at a time, stop at the first non-empty one, at most one throw; add a spy-count test |
| SEC-01 | Minor | `dev-pages-gate.ts:90-95` | The gate accepts any non-blank key at runtime; the 43-character minimum is enforced only by the schema | **Fix:** treat a key shorter than 43 characters as unset (fail closed); unit test |
| QLT-01 | Minor | `env-schema.ts:134-138` | A missing `DEV_PAGES_KEY` is not reported when another required variable is also missing | **Fix:** always report it, like the Resend settings |
| QLT-02 | Minor | `tests/integration/nut-98-register-preview.test.ts:119-129` | The "GLOBAL released" check passes even if no GLOBAL row was ever written | **Fix:** assert the reservation existed and was then released |
| QLT-03 | Minor | same file `:88-96` | "Nothing saved" counts `app_user` only | **Fix:** also count session, consent, date-of-birth and outbox rows |
| QLT-04 | Minor | `e2e/nut-98-preview-register.spec.ts:64-65` | The test checks "at least once", not exactly once, and does not check `role=alert` or the link to the field | **Fix** |
| QLT-05 | Minor | `e2e/nut-13-dev-outbox.spec.ts:54,69` | Fails if the run crosses midnight UTC | **Fix:** compute the expected date once |
| QLT-06 | Minor | `tests/integration/email-outbox.test.ts:347` | The test name claims "no raw SQL" but nothing checks it | **Fix:** rename it or add the check |
| STD-01 | Minor | `create-email-sender.ts:24`, `services/email.ts:28` | Uses `console.error` instead of `logError` | **Fix** |
| STD-02 | Minor | `env-schema.ts:122-130` | The "Set by Vercel" comment sits above the `DEV_PAGES_KEY` field | **Fix** |
| STD-05 | Minor | `auth-service.ts:104` | Comment line is 133 characters | **Fix** |
| STD-04 | Minor | `email-outbox.test.ts` (605 lines), `env.test.ts` (402 lines) | Test files are over 400 lines | Follow-up issue (`tech-debt`); no split in this PR |
| SEC-02 | Minor | `env-schema.ts:25-27` | "Shared environment" is decided by `APP_ENV` alone; `APP_ENV=local` on Vercel would open `/dev` | **solution-architect ruling** (for example, treat `VERCEL=1` as shared); developer applies if ruled for this story |
| STD-03, STD-09 | Minor/Info | architecture | The source tree is missing `src/server/security/`; close D-025 (2); there is no coding-standards §10 (d) | solution-architect |
| PRF-02..04, SEC-03..05, QLT-07..10, STD-06..08, STD-10, STD-11 | Info | various | See the reports. SEC-03 probe and SEC-01 unit case are passed to QA. PRF-03: state the proxy bundle size before and after | Optional |

**Not reviewed:** `.env.example` (commit 3e107df by the user). The permission rule denies agents read access. The delivery lead has been asked to confirm it holds no real value.

## Re-review after the fix
- performance: PRF-01 (and PRF-03 figure)
- security: SEC-01, plus SEC-02 if applied
- quality: QLT-01..06
- standards: STD-01, STD-02, STD-05

Squash title (proposed): `feat(email): preview outbox hardening and /dev pages gate [NUT-98]`
