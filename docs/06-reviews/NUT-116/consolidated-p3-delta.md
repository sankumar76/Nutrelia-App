# NUT-116 P3 delta consolidated review (C100 / D-065, PR #125, merge commit efe1a94)

This consolidates the D-065 P3 delta, i.e. the second merge of `master` (NUT-98, `66fddf9`) into NUT-116 (`61a5a30`). The merge was resolved per architecture §16 v1.0.29, T1–T12. CI run 51308203038 on `efe1a94` is green 4/4.

| Check | Verdict | B/C/M/m/i | Evidence |
|---|---|---|---|
| reviewer-security (delta) | APPROVE WITH COMMENTS | 0/0/0/1/8 | security-p3-delta.md (Jira 15795) |
| reviewer-quality (delta) | APPROVE WITH COMMENTS | 0/0/0/2/3 | quality-p3-delta.md (Jira 15796) |
| QA overlap run (locked, `--workers=1 --retries=0`) | ACCEPT | defects 0 | NUT-116-test-report.md §10 (4b6e16f, Jira 15802) |

There are no Blocker, Critical or Major findings and no defects.

**D-065 conditions:**
- **(1) C100.** The proxy order matches §8: nonce and CSP, then the request ID, then the `/dev/*` gate as the first decision. The 401 carries a fresh `x-request-id`, only the four §8 headers and an empty body, as both reviewers confirm. T1–T4 are green in CI and in the overlap run:
  - Chromium: 128 passed.
  - Firefox and WebKit: 35 passed each. The request-level specs skip there by design, so the proxy and 401 evidence is Chromium-only.
  - Build: exit 0.
  - Touched unit and integration files: 1,520 passed.
- **(2) C98 email-line part.** All 6 email-module log calls use `OPS_EVENTS`. No `console.*` or free-text `logError` call remains, no allow-list entry was added, and T5–T7 assert the new events with the privacy checks kept.
- **(3) The disclosed edits to NUT-98's specs and the four deviations** weaken nothing; several assertions got stricter.

## Minor findings and disposition

| ID | Where | Point | Disposition |
|---|---|---|---|
| SEC-P3-01 = QLT-02 | `src/proxy.test.ts:97-118`, `e2e/nut-98-qa-dev-gate.spec.ts:184-202` | No test pins the exact 401 header set | Follow-up #148 (comment posted) |
| QLT-01 | `e2e/nut-98-qa-dev-gate.spec.ts:200` | A missing `x-request-id` becomes the string "undefined", which matches the regex | Follow-up #148 |
| QLT-04 (Info) | `docs/07-qa/defects/DEF-043-*.md:9` | The status still says New, but D-069 closed DEF-043 | Fixed on the branch by QA before the merge |

Info:
- QLT-03 (the heading bound in auth-events) goes to #148.
- SEC-P3-I8 (optionally drop `Authorization` after the `/dev` gate passes) goes to the solution-architect for a §8 ruling.
- SEC-P3-I1 to I7 and QLT-05 need no action.

**Next:** master closes C100 and the C98 email-line part under D-065, then M1 to M5. `master` has moved to `1d4b355` (CI only), so the branch is updated with a merge before M1.
