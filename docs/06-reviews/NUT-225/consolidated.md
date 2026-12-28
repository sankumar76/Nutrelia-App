# NUT-225 / DEF-044 consolidated review (round 1, PR #152, head 61b6073; CI 51124160365 green)

The change is test-only. It touches `e2e/nut-98-qa-dev-gate.spec.ts` and `e2e/nut-98-qa-dev-render.spec.ts`, and adds `tests/config/e2e-outbox-isolation-guard.test.ts`.

| Reviewer | Verdict | B/C/M/m/i | Report |
|---|---|---|---|
| security | APPROVE WITH COMMENTS | 0/0/0/1/3 | security.md (cbbd7aa) |
| quality | APPROVE WITH COMMENTS | 0/0/0/3/3 | quality.md (5dac985) |
| standards | APPROVE WITH COMMENTS | 0/0/0/2/2 | standards.md (f2ffeb4) |
| performance | APPROVE WITH COMMENTS | 0/0/1/0/2 | performance.md (626d552, revised) |

Against this PR there are no Blocker, Critical or Major findings. The one Major (PRF-03) is on the CI workflow and was not introduced here.

All reviewers confirm the D-067 (2) terms:
- (a) Only `e2e/` and `tests/config/` are changed.
- (b) No `expect(` line is changed or removed, and there are no skip, fixme or fail markers.
- (c) The guard is red before the fix (3 of 10 failed on the master specs) and green after (10 of 10). Its allow-list holds only `nut-13-dev-outbox`.

The isolation is real: each worker gets its own migrated scratch database (`nutrelia_test_<hex>`), restricted to localhost and dropped `WITH (FORCE)`.

## Major, for master to rule on

| ID | Where | Finding | Proposed disposition |
|---|---|---|---|
| PRF-03 | `.github/workflows/ci.yml`, "Install Playwright browsers" step | Chromium 2/2 took 19m45s. Of that, 13m21s was `playwright install-deps` calling `apt-get` (about 29 kB/s from the mirror). The same step took 8 s on shard 1/2. The test step took 5m15s, and the scratch-database hooks took at most 5–7 s. The cause is not this PR. The step has no timeout of its own and runs on every e2e job, so the job came within 15 s of the 20-minute kill. | It does not block #152. Raise it as a separate chore: the solution-architect sets the rule (step `timeout-minutes: 5`, one retry, cache the packages or use the Playwright image, keep the job timeout), then the developer changes the workflow. The risk is that a recurrence turns M4 red; D-023 then allows one re-run. |

## Minor and Info, proposed as one follow-up issue (with the D-067 (2)(c) nut-13 issue)

| ID | Where | Disposition |
|---|---|---|
| QLT-01 | guard `:19-35` | The guard scans only `*.spec.ts` files for 3 helper names, so a wrapper or a direct `email_outbox` access would get past it. Follow-up. |
| QLT-02 | guard `:10-15` | The comment says nut-13 "cannot race", but DEF-044 and D-067 (2)(c) say it can. Correct it in the follow-up. The follow-up issue required by D-067 (2)(c) **does not exist yet**; the developer or QA must create it before merge. |
| QLT-03 | both specs `beforeAll` | The 120 s limit now also covers a migration. It was measured at at most 5–7 s on CI. Align with the 180 s used by the NUT-13 specs in the follow-up. |
| SEC-01 | `e2e/support/outbox-db.ts:17,27` | `withOutboxDb` and `clearOutbox` have no `assertLocalDatabase`. This is pre-existing and now used only by nut-13. Add to the follow-up. |
| STD-01 | render spec `:52`, gate spec `:48` | A cast has no `// cast:` reason. Follow-up. |
| STD-02 | gate spec `:46`, render spec `:50` | `test.setTimeout(120_000)` appears four times with no name. Follow-up. |

Info: STD-03 (document the scratch rule in the architecture's e2e paragraph at its next edit), STD-04, SEC-02 to SEC-04 (a scratch database is left behind only on a hard kill), PRF-01, PRF-02, QLT-04 to QLT-06 (`createScratch` lives in a module named after NUT-13).

## Process notes for master
- G5 rests on CI 51124160365 being green in all 4 jobs. Locally, 200 of 202 unit files passed. The two 60 s timeouts happened under load (`auth-login`, `ac3-ac4-vercel-build` AC3-04); both passed alone and on CI. They have not been checked on master 66fddf9.
- Developer repeat-each with `--workers=2` x10: 9 of 130 failed before the fix, and 130 of 130 passed twice after it (D-067 (2)(d)).
- QA: the full 3-engine run with `--retries=0` is in progress (D-067 (2)(e)).
- Permission denials: the standards and performance reviewers each had a compound `rm` under `.claude/tmp` denied. Neither worked around it.
