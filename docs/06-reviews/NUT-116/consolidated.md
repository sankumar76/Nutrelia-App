# NUT-116 consolidated review (round 1, head e4a10a6)

| Reviewer | Verdict | B/C/M/m/i | Report |
|---|---|---|---|
| quality | REQUEST CHANGES | 0/3/2/3/4 | quality.md (fdbe2dd) |
| standards | REQUEST CHANGES | 0/0/1/4/5 | standards.md (339db43) |
| security | APPROVE WITH COMMENTS | 0/0/0/4/6 | security.md (03668cd) |
| performance | APPROVE WITH COMMENTS | 0/0/0/1/4 | performance.md (c88e29f) |

Rulings: product owner Jira 15605 (AC-1, AC-2, AC-6; NUT-220 created). Architect v1.0.27 (ff9fdc5), Jira 15606, #140 (R1–R5).

## Findings, sorted by severity, with disposition

| ID | Sev | Where | Disposition |
|---|---|---|---|
| QLT-01 | Critical | `api/health/route.ts:13-20`; email adapters | **Fix (AC-1 per PO).** Health route runs inside `withRequestContext`; 5 lines go to `OPS_EVENTS` (§9.3, R5). |
| QLT-02 | Critical | `log-event.ts:13-21` | **Closed by PO ruling (a).** The fields are deferred to NUT-220. |
| QLT-03 | Critical | AC-6 | **Closed by the reworded AC-6 (R2).** Add the characterisation test. |
| QLT-04 | Major | `log-event.ts:32` | **Fix.** Copy only the known keys; add a runtime forged-key test. |
| QLT-05 / SEC-02 | Major / Minor | `sentry.server.config.ts:15-38`; envelope test | **Fix (R1).** Turn release-health sessions off with the exact `integrations` shape; T5 and T7 updated; C54 (b) envelope cases with a release set. |
| STD-01 | Major | README | **Fix.** Document `SENTRY_DSN`, the refusal of other `SENTRY_*` names, and that the request ID is always generated (R4). |
| SEC-01 | Minor | `sentry-scrub.ts:113-117,219-220` | **Fix (R3).** Drop `transaction` and `fingerprint`. |
| SEC-03 | Minor | `request-id.ts:34`, `proxy.ts:38-41` | **Fix (R4).** Always use `crypto.randomUUID()`; remove the `x-vercel-id` input and the `VERCEL` read. |
| SEC-04 / QLT-06 | Minor | `nut-15/source-scans.test.ts:55-58` | **Fix.** Narrow the exemption to the one prefix string. |
| STD-02 | Minor | `sentry-envelope.test.ts` (649 lines) | Fix or add an inline justification. |
| STD-03 | Minor | `sentry-scrub.ts:121-157` | Fix: small helpers. |
| STD-05 | Minor | `auth-events.ts:42` | Fix: remove the unused export. |
| STD-04 | Minor | architecture §10 | **Closed by the architect (v1.0.27).** |
| PRF-01 | Minor | cold start | Follow-up: QA measures on the preview once a DSN is set (H6b). |
| other QLT / STD / SEC / PRF Info | Info | — | Optional. |

Re-review after the fix: quality, standards, security (all raised findings). Performance only if the fix touches the hot path or the bundle.
