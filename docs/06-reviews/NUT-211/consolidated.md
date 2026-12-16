# NUT-211 (C82), PR #120: consolidated review and QA, round 1

- **Reviewed head:** `dbb2166`, test-only. G5 PASS is in Jira comment 15385.
- **QA head:** `247cee5`, which adds QA tests and reports only. CI run 49755452959 is green on that head.

## Verdicts

| Reviewer | Verdict | Blocker | Critical | Major | Minor | Info | Report |
|---|---|---|---|---|---|---|---|
| Standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 3 | 4 | `standards.md` (7988f64) |
| Quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 3 | 4 | `quality.md` (f18d4a2) |
| Performance | APPROVE | 0 | 0 | 0 | 0 | 1 | `performance.md` (84a09dd) |
| Security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 2 | 3 | `security.md` (ac9e96e) |

The security reviewer states that the security part of C82 is met. The earlier findings QLT-R2-01, QLT-R2-02 (= SEC-R2-01) and SEC-R2-02 are all resolved.

**QA: ACCEPT.**
- All 10 ACs pass; 0 defects.
- 208 new black-box tests, plus 7 single-fault mutants of the real `src/instrumentation.ts`, all killed.
- Regression of `tests/config` and `tests/acceptance` with 1 worker: 2,949 passed.
- CI: 4,669 tests passed.
- The QA T-2 flips match QA's intent.

**Not run:** detector mutants in a scratch copy. The developer's scratch copy was denied, and nobody retried it. The evidence used instead:
- the developer's red-before-green runs (33 of 241, and 57 of 60);
- QA's 7 real-file mutants;
- the quality reviewer's stub probes, where 67 of 68 cases failed on their own rule.

## Minor findings (de-duplicated)

| # | Finding(s) | Where | What | Proposal |
|---|---|---|---|---|
| 1 | **SEC-01 = QLT-01** | `tests/support/sentry-boot-env.ts:173-195` | A `let` or `var` destructuring of `getEnv` can be reassigned to a stub and still pass. | Accept only `const`. Small change. |
| 2 | **SEC-02 = QLT-02** (+ QA observation) | `sentry-boot-guard.ts:24-32`, `sentry-boot-env.ts:81-92` | A local `process` defeats the runtime guard and the `process.exit` check. | Fail when the boot module declares `process`. The architect adds the rule to §8 T4. |
| 3 | QLT-03 | `tests/config/sentry-contract-env.test.ts:250-254` | The "R3e local arrow" case fails on the placement rule, not the binding rule. The shared assertion checks only "T4 + file", not the reason. | Fix the case so it fails on binding, and assert the reason. |
| 4 | STD-C82-01 | `sentry-boot-env.ts:52, 124, 173` | Three functions are over complexity 10 with no justification. | Add an inline justification, or split them. |
| 5 | STD-C82-02 | `sentry-contract-guard.test.ts:218-219` | The comment gives the wrong line number. | Correct the comment. |
| 6 | STD-C82-03 | guard, env, boot and c73-boot tests | The AC-10 line assertion and `IMPORT` are duplicated. | Use a shared helper in `sentry-assertions.ts`. |

Items 1 and 2 are deliberate-rewrite bypasses, outside the v1.0.21 must-fail list. Both reviewers say they can close **in this PR or before NUT-116 T6**. The C54 (b) runtime test would catch both at run time.

## Routed

- **solution-architect:**
  - Add the §8 T4 `process` binding rule (item 2).
  - Update the §10 tests tree (new support files, config tests, `tests/acceptance/nut-211/`).
  - Optionally confirm QLT-05: `getEnv()` must come after the then-branch guard.
- **scrum-master (NUT-116 Dev Context):**
  - SEC-04 = QLT-04: restore the "exactly one boot module" check and add `src/instrumentation-node.ts` to `BOOT_MODULES` in the PR that creates it.
  - Use `getEnv();` or `const env = getEnv();`.
- **Info, accepted:** STD-C82-04..07, QLT-05..07, PRF-01, SEC-03..05.

## Question for master

Decide whether items 1–6 are fixed in a short round 2 of this PR, or merged as they are with items 1–3 tracked as a condition before NUT-116 T6. Also decide whether C82 closes when this PR merges.
