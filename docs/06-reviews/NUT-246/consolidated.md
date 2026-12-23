# NUT-246 / C109 consolidated review (round 1, PR #158, head a86d596; QA report fae50a9)

The change is CI only: `.github/workflows/ci.yml` (two bounded setup steps, the apt package cache) and `tests/e2e-harness/ci-setup-bound.test.ts` (shape tests).

| Reviewer | Verdict | B/C/M/m/i | Report |
|---|---|---|---|
| standards | APPROVE WITH COMMENTS | 0/0/0/5/5 | standards.md (Jira 15787) |
| quality | APPROVE WITH COMMENTS | 0/0/0/4/3 | quality.md (Jira 15788) |
| security | APPROVE WITH COMMENTS | 0/0/0/0/5 | security.md (Jira 15789) |
| performance | APPROVE WITH COMMENTS | 0/0/0/3/4 | performance.md (Jira 15791) |
| QA | ACCEPT (AC-1 to AC-5 pass; AC-6 post-merge, NUT-253) | defects 0 | docs/07-qa/NUT-246-test-report.md (fae50a9, Jira 15790) |

There are no Blocker, Critical or Major findings and no defects. All reviewers confirm the following:
- The job frame is unchanged.
- The two attempts share the 260 s budget, and attempt 1 is limited to 130 s.
- The .deb delete runs once per step.
- The revert of the temporary AC-5 commit is complete.
- The six Security points hold.

## Minor findings and disposition

None blocks the merge. All go to one follow-up GitHub issue (labels `follow-up`, `tech-debt`), linked from NUT-246 and NUT-253.

| ID | Where | Point | Disposition / owner |
|---|---|---|---|
| QLT-02 | `ci.yml:199` | `sudo dpkg -i` without `DEBIAN_FRONTEND=noninteractive`; WebKit and Firefox first take the hit path on the second `master` push | Follow-up, developer. A failed hit already falls back to the network path in attempt 2, so the worst case is one slower job. Watch it in NUT-253 |
| QLT-04 | `ci.yml:155` | The dpkg-state hash runs without `pipefail` | Follow-up, developer |
| QLT-01 | `ci.yml:196-207,233-239` | A broken exact-key hit is never replaced until the key changes | Follow-up, solution-architect (design, for example a generation token) |
| QLT-03 | `ci-setup-bound.test.ts:157,174-180,249` | The "<30 s left" and pkill TERM/KILL branches are only text-checked | Follow-up, developer |
| PRF-01 | AC-6 wording | Two dpkg variants (AWS / Azure) make "hit on every job on the next push" pass by chance about 42 % of the time | product-owner rewords AC-6 before NUT-253 is judged; solution-architect confirms |
| PRF-02 | fallback trigger (9.2) | Misses caused by design (first `master` push, runner-image change) count toward the one-third trigger | solution-architect: exclude design-caused misses from the count |
| PRF-03 | browser step, attempt 2 | Playwright 1.65.2 cannot resume a browser download, so attempt 2 restarts it with about 115 to 125 s left (cold path only) | solution-architect: rule 3 wording |
| STD-01 / STD-02 | `ci.yml:183-239,246-269` | The duplicated attempt block and the unexplained positional `log` arguments | Follow-up, developer (fold in before issue #160 adds a third copy) |
| STD-03 | test file | 478 lines against the 400 limit | Follow-up, developer |
| STD-04 | `ci-setup-bound.test.ts:10-11` | The header names a `pkill` stub that is answered inside the `sudo` stub | Follow-up, developer |
| STD-05 | `ci.yml:148,166,174,241`; test line 31 | The cited architecture 9.2 "Setup-step bound" exists only on the docs PR #153 | Accepted: #153 is the Sprint 2 status PR and merges at its close. The orchestrator records this as a tracked item |

Info: SEC-01 is a one-line addition to threat-model row B4 about cache poisoning from inside a `master` job, for the solution-architect. Also SEC-02 to SEC-05, PRF-04 to PRF-07, QLT-05 to QLT-07 and the STD Info items.

QA residual risks (non-blocking):
- AC-6 may need more than two `master` pushes.
- The slow-mirror bounds were not exercised in CI.
- The browser step has never run live.

## Story gate

Lean auto-pass rule check:
- every verdict is APPROVE WITH COMMENTS;
- there are zero open Blocker, Critical or Major findings;
- QA recommends ACCEPT with AC-1 to AC-5 passed (AC-6 is post-merge by the story's own definition);
- regression is green (CI run 51256051118 on a86d596, plus the G5 local run);
- no rebuttal is pending.

The rule holds. Merge waits for CI green on the exact final head (M1).
