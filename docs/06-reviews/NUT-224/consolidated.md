# NUT-224 / DEF-043 consolidated review (round 1, PR #150, head b0cfd97)

The change is test-only: `e2e/nut-17-qa-journey.spec.ts` (AC2-07) and `e2e/nut-14-qa-components.spec.ts` (AC3-12).

| Reviewer | Verdict | B/C/M/m/i | Report |
|---|---|---|---|
| security | APPROVE | 0/0/0/0/3 | security.md (ddce34b) |
| performance | APPROVE | 0/0/0/0/3 | performance.md (cf3ce26) |
| quality | APPROVE WITH COMMENTS | 0/0/0/2/2 | quality.md (56b1bd1) |
| standards | APPROVE WITH COMMENTS | 0/0/0/3/4 | standards.md (5b1f6f4) |

There are no Blocker, Critical or Major findings. All four reviewers confirm the waits are state-based, with no sleeps and no skip, fixme or only markers. They also confirm that a real defect still fails both tests. AC2-07 is stricter than before.

## Minor findings and proposed disposition

| ID | Where | Disposition |
|---|---|---|
| QLT-01 / STD-01 (same point) | `e2e/nut-17-qa-journey.spec.ts:133-135,140` | `before` is always 2, so the re-read is redundant. Optional tidy, with no effect on behaviour. Proposed as a follow-up and not a blocker. |
| QLT-02 | `e2e/nut-17-qa-journey.spec.ts:138-140` | The "nothing changed" check passes on its first read. The gap existed before this PR. Proposed follow-up: toggle back to hidden and re-check. The same follow-up issue should cover SEC-I1, the hide-again check. |
| STD-02 | commit b0cfd97 message body | The text says `waitForAppReady` was added "to `waitForHydration`", but it was added at the call site. The orchestrator corrects this in the squash commit message. |
| STD-03 | `e2e/nut-14-qa-components.spec.ts:276` | A comment line is 101 characters against a 100 limit. Prettier still passes. Fold into the follow-up. |

Info: SEC-I1 to I3; PRF-01 and QLT-03 (the waitForHydration after waitForAppReady is redundant); PRF-02 (same point as QLT-02); PRF-03 (`workers` is not pinned in playwright.config.ts); STD-04 to STD-07 (STD-05: the 400-line limit was already exceeded on master; STD-06: the PR has no labels, which the orchestrator adds at M2); QLT-04.

**Process notes:**
- The standards reviewer's `npx prettier --stdin-filepath` check was denied by the permission system and was not worked around. CI `quality` is the lint and format evidence.
- The author's locked evidence ran with `--retries=0` and `--workers=1`: WebKit repeat-each=10 gave 520/520, Chromium 52/52 and Firefox 52/52.
- An independent QA verification of that evidence is in progress. No new locked run was made, because the lock is serving the NUT-225 master-red fix.
