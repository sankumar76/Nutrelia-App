# Consolidated review: NUT-264 (DEF-050), PR #184

- **Head reviewed:** `6e7a3458b08b0b095e6d37c80ef0f9523db6ee1c` (base `66d211c`)
- **Compiled by:** orchestrator, 2027-01-01

## Verdicts

| Reviewer | Verdict | B | C | M | Minor | Info | Report |
|----------|---------|---|---|---|-------|------|--------|
| security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 5 | `security.md` (cc1c90a) |
| quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 3 | 3 | `quality.md` (f7280a9) |
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 4 | `standards.md` (f53cc5e) |
| performance | APPROVE | 0 | 0 | 0 | 0 | 0 | `performance.md` (470513f) |

There are no open Blocker, Critical or Major findings.

## Fix list (one pass)

Findings are de-duplicated and sorted by severity. Every item is Minor or Info. They are taken now because each one is cheap and three of them touch the §13 "Hosted-only variables" rule.

| # | IDs | Severity | File:line | Fix |
|---|-----|----------|-----------|-----|
| F1 | SEC-01, QLT-03 | Minor | `src/server/config/env-schema.ts:100-101` | Correct the stale comment. The Production variable no longer builds the trusted origins, and the branch alias is not set on every deployment. Use the security report's suggested text. |
| F2 | QLT-01 | Minor | `tests/integration/preview-link-origin.test.ts:76` | Per §13, the hosts that were not chosen must appear nowhere. Add a `deploy-p1` absent check to I1 and I2, and a `branch-p1` absent check to I4. |
| F3 | QLT-02 | Minor | `src/server/auth/origins.test.ts:147`; `tests/acceptance/nut-17/ac2-ac3-ac4-rules.test.ts:375` | Add a row where `VERCEL_BRANCH_URL` is empty or whitespace and the result falls back to the deployment URL. Move the AC9-06 "empty" case onto a variable that is still read. |
| F4 | STD-01, QLT-05 | Minor (optional) | `tests/integration/preview-link-origin.test.ts:105-131` | I1–I3 share one account and depend on their order. Make each row independent if that is cheap. Otherwise leave it, and state the order dependence in a comment. |
| F5 | STD-02 | Info | `src/server/auth/origins.ts:50-51` | Complete the doc comment: a Preview with only the Production variable set also gets an empty list. |

No action in this PR:

- **STD-03:** the repeated `"prod-p1"` literal is acceptable in tests.
- **STD-04:** the ADR-002 amendment reaches `master` with the docs branch `docs/NUT-1-status-sprint-02`. The orchestrator owns that.
- **QLT-04:** deferred to the HS-4 story by §8.
- **SEC-02 to SEC-06, QLT-06, STD-05:** informational or good-practice notes.

## Re-review scope

No reviewer requested changes, so no reviewer re-review is required. The developer gives a short delta note per item in the PR. QA verifies on the new head, with a full regression.

## Hosted proof

The local tests cannot show which host Vercel sets on the real Preview. That proof remains P-13 under C131, which Santhosh runs after the single fork sync that follows the merge.
