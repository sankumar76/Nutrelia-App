# Review Report — NUT-111 — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `master@4ea7415...fix/NUT-111-master-ci-webkit-gitleaks@6dddf53` (PR #85) |
| Commit reviewed | 6dddf53 |
| Date | 2026-12-14 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
The PR clears the Gitleaks failure on master push run 49335651201 correctly. The flagged value
is a synthetic phrase, not a credential. The test now uses the shared low-entropy `TEST_AUTH_SECRET`,
and `.gitleaksignore` gains one exact fingerprint (commit, path, rule, line). The PR adds no pattern,
no path allowlist, no `.gitleaks.toml` and no CI change. The rest of the diff is test-only (e2e
keyboard-date helper, one awaited promise) and has no attack surface. The two Minor findings are
outside this diff: a verbatim copy of the old literal in an unmerged review document (my own NUT-19
SEC-06), and a pre-existing coverage gap in how `gitleaks-action` scans long PRs.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat 4ea7415...6dddf53` | 5 files: `.gitleaksignore`, DEF-024 doc, `e2e/nut-19-qa-age-gate.spec.ts`, two `tests/integration/*`. No `src/`, `package*.json`, `.github/` or gitleaks config change |
| Fingerprint matches CI finding | `gh run view 49335651201 --log-failed` (secret redacted by `--redact`) | Logged fingerprint `4ea74151ade00e1d7239d776976ab6faab0daafe:tests/integration/age-gate-atomic.test.ts:generic-api-key:28`. It is character-for-character identical to the new ignore line. `git rev-parse 4ea7415` gives the same full SHA. Line 28 of the file at 4ea7415 is the `secret:` line |
| Value is synthetic | Shape analysis only (the value was never printed): length, character classes, marker words | 49 characters: six lowercase words joined by hyphens plus 10 digits, including a test-marker word. It is not random key material (Better Auth secrets are random). It has no reference in CI env or workflows. Synthetic, as recorded in NUT-19 SEC-06 |
| Old value gone from the PR tree | `git grep -F <value> 6dddf53` (count only) | 0 occurrences at the PR head |
| Replacement is a scanner-safe fixture | Earlier master push run 49154424967 (commit 8ff71a3 that added `tests/support/auth-secret.ts`) | Gitleaks 8.24.3 scanned it: "no leaks found" |
| PR secret scan | CI run 49356277678, job `security` | success. `--log-opts=--no-merges --first-parent a5b6eb4^..6dddf53`: 3 commits scanned (all 3 PR commits), "no leaks found" |
| Dependency audit | CI run 49356277678 `npm audit --audit-level=high` | success. The PR changes no dependencies |
| SAST | CI run 49356277678 Semgrep (`p/typescript`, `p/react`, `p/nextjs`) | success |
| Other copies of the old value | `git log --all -S` and `git grep -c` per ref (counts only) | Also present in pre-squash commit 57f4e0e (branches `feat/NUT-19-age-gate`, `qa/NUT-19-test-design`, `feat/NUT-16-four-width-a11y` = PR #71). It is also in `docs/06-reviews/NUT-19/security.md:57` on `docs/NUT-1-status-sprint-01-c` (PR #31). See SEC-01 and SEC-02 |
| Local gitleaks / trufflehog / semgrep | `which` | Not installed locally, so I used the CI evidence above. A local approximation of the `generic-api-key` regex plus the 3.5 entropy check found no candidate in the new `.gitleaksignore`, the DEF-024 doc or the docs line in SEC-01 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor | `docs/06-reviews/NUT-19/security.md:57` (branch `docs/NUT-1-status-sprint-01-c`, PR #31; not in this diff) | A02 / CWE-798 (hygiene) | My own NUT-19 SEC-06 row quotes the old fixture literal verbatim | It does not open anything (synthetic value). The docs line does not match the gitleaks rule and CI skips `docs/**`. Still, it copies a scanner-shaped literal into a third place on master and goes against the "never reproduce a secret" practice | Before PR #31 merges, replace the quoted literal with `an inline placeholder literal (value not reproduced)`. Owner: orchestrator (writes `docs/06-reviews/**`) |
| SEC-02 | Minor | `.github/workflows/ci.yml:169-172` (pre-existing; not in this diff) | A08 / CWE-1395 (incomplete supply-chain control) | On `pull_request`, `gitleaks-action` scans `first^..last` of the **first API page** (30 commits) of the PR commit list. PR #71 has 107 commits, and its scan covered `c4bc771^..428b55e` (14 commits). The PR head commits are not scanned before merge | A secret added late in a long PR is caught only by the master push scan, which runs after it is already on master. That scan diffs the squash commit, so detection still happens, but only after the merge | Follow-up `tech-debt` issue for solution-architect: add a PR step that scans the full range, e.g. `gitleaks git --log-opts="origin/${{ github.base_ref }}..HEAD" --redact`, with the binary pinned by checksum. The same issue makes PR #80's green scan say nothing about 57f4e0e |
| SEC-03 | Info | `tests/integration/age-gate-atomic.test.ts:29`, `.gitleaksignore:8-12` | A02 | Good practice. The fix removes the literal at its source instead of only allowlisting it. The ignore entry is a full-SHA fingerprint with a "Do not add a pattern or a path" comment, matching the existing d391c83 entries | — | — |
| SEC-04 | Info | branches holding 57f4e0e | A02 | Residual history copies. 57f4e0e (pre-squash NUT-19) adds the same literal at the same line. It is not in `.gitleaksignore` and does not need to be: master push scans cover only newly pushed commits (`--log-opts=-1` or `before..after`), and PR #71's scan range does not reach it. PR #71's head still holds the old line 28, but NUT-16 did not touch that line and has already merged 4ea7415, so its next merge of master takes the `TEST_AUTH_SECRET` line cleanly | Re-flag only if a full-history scan runs over those branches, or if a conflict resolution keeps the old side | Housekeeper: delete merged `feat/NUT-19-age-gate` and `qa/NUT-19-test-design`. Developer on NUT-16: keep master's line 28 when merging master. Do not widen `.gitleaksignore` for this |

## Will future push scans re-flag?
No:
1. Master push scans read only the pushed range. The original failure ran with `--log-opts=-1`, so 4ea7415 is not scanned again.
2. The PR #85 squash commit only *removes* the literal, and gitleaks scans added lines only. The PR scan of all 3 PR commits is already clean.
3. The exact fingerprint also suppresses 4ea7415 in any full-history scan of master.

Re-running the old failing run 49335651201 stays red, because that run checks out 4ea7415, where `.gitleaksignore` does not yet have the new entry. This is expected; do not "fix" it.

## Issues for other roles
- **orchestrator:** redact SEC-01 on `docs/NUT-1-status-sprint-01-c` before PR #31 merges.
- **solution-architect:** SEC-02, the gitleaks PR-range coverage gap (pre-existing; follow-up issue).
- **housekeeper / developer (NUT-16):** SEC-04 branch clean-up and merge-side choice.
