# Review Report — NUT-224 (DEF-043, C101) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...b0cfd97` (PR #150, `fix/NUT-224-webkit-race-specs`) |
| Commit reviewed | `b0cfd97d794521fe9ce5bb28215f4c55c170f44f` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE** |

## Summary
The PR changes two e2e specs only, to fix WebKit timing races. It changes no app code, config, workflow or dependency.
No security-relevant assertion is weaker. AC2-07 (password reveal) is stronger: the baseline is pinned to the settled
state (hint plus one error), and the test now checks that the field really switched to `type="text"` before it compares
the messages. AC3-12 (autocomplete and labels) keeps both `autocomplete` assertions unchanged. The "no unlabelled
input" check keeps the same predicate and the same expected `[]`. Only a one-shot read became a bounded retry, so an
input that stays unlabelled still fails the test. No secrets and no real personal data were added. There are no findings
to fix. Three Info notes follow.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...origin/fix/NUT-224-webkit-race-specs`; `gh pr view 150 --json files,headRefOid` | 2 files: `e2e/nut-14-qa-components.spec.ts` (+17/-7), `e2e/nut-17-qa-journey.spec.ts` (+13/-2). Head `b0cfd97`, matching the brief. No `src/`, `package*.json`, Playwright config, CI or helper change |
| New dependency | `git diff … -- package.json package-lock.json` | Empty. The only new import is `waitForAppReady` from `e2e/support/app-ready.ts`, which is already on master (`d6727c9`, C35). That helper reads React's root fiber state through `Reflect.get` inside `waitForFunction`. It has no `eval` and no network calls |
| AC2-07 assertions | Diff and full test at `e2e/nut-17-qa-journey.spec.ts:121-142` | Before: `count()` after `blur()`, then one `count()` after the reveal click. After: `aria-invalid="true"`, `toHaveCount(2)`, `before === 2`, reveal click, `type="text"`, `toHaveCount(before)`, `toHaveValue("abc")`. Every earlier check is still there. Two checks are new, so the test is stronger |
| AC3-12 assertions | Diff and full test at `e2e/nut-14-qa-components.spec.ts:263-288` | `autocomplete="nickname"` and `autocomplete="email"` are unchanged. The unlabelled-input predicate is identical and the expected value is still `[]`, now through `expect.poll`, which is bounded by the expect timeout. `waitForAppReady` is added before `waitForHydration` (more waiting, not less) |
| Skip / retry markers | `grep '^+'` of the diff for `test.skip`, `test.fixme`, `.only(`, `retries` | No hits. No test is disabled, focused or given extra retries |
| Secret scan | gitleaks / trufflehog / semgrep are not installed. Ran `git diff … \| grep '^+' \| grep -niE "secret\|token\|passw(or)?d *[:=]\|api[_-]?key\|bearer\|BEGIN .*PRIVATE\|AKIA\|ghp_\|xox[bp]-\|sk-…\|postgres(ql)?://\|@<domain>\|eval\(\|new Function"` | No hits. The only literal values are the password `"abc"`, which was already there and is a deliberately invalid input, and the message keys |
| Dependency audit | Not run: no manifest or lockfile change | n/a. CI `security` job on `b0cfd97`: SUCCESS |
| CI on head | `gh pr view 150 --json statusCheckRollup` | `security` SUCCESS. `quality` was still IN_PROGRESS when I checked (orchestrator/QA to confirm) |

Per the brief, I ran no build or e2e. Every command was read-only.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-I1 | Info | `e2e/nut-17-qa-journey.spec.ts:127-141` | A07 (password field handling), AC2-07 | The reveal test is stronger. It now proves the toggle took effect (`type="text"`) before it claims "no message changed", and it pins the baseline to the settled 2. It still does not check the hide path (`type` back to `password` after a second click). That gap is pre-existing, out of this PR's scope, and probably covered by NUT-17's own spec | None from this PR | QA, optional: confirm a spec asserts hide → `type="password"`. If none does, add it as a follow-up, not in this fix |
| SEC-I2 | Info | `e2e/nut-14-qa-components.spec.ts:271-286` | A04 / ASVS 14 (autocomplete), AC3-12 | `expect.poll` with the same predicate and `toEqual([])` keeps the check's meaning. It now tolerates a transient unlabelled input only before React commits hydration, which is the documented DEF-008/DEF-043 race. A permanently unlabelled input still fails at the poll timeout | None | None |
| SEC-I3 | Info | Both specs | Rule 7 (no real personal data), CWE-798 | No credentials, tokens or real personal data were added. The existing fixtures nearby use reserved values (`qa@example.com`, `"abc"`) | None | None |

## Issues for other roles
- **orchestrator / qa-engineer:** confirm the `quality` job and the WebKit e2e shards finish green on `b0cfd97` before the story gate.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE — Blocker 0, Critical 0, Major 0, Minor 0, Info 3
- Artefacts written/updated: `docs/06-reviews/NUT-224/security.md`
- Recommended next agent: orchestrator — consolidate with the other three reviews and QA, then run the story gate
