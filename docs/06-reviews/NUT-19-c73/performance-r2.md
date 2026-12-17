# Review Report — NUT-19 (C73, issue #101) — Performance, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (delta `f99460c..e274c0a`; head `52de70b` adds a master merge and `98a79b4`, not reviewed beyond CI) |
| Base…branch | `origin/master...test/NUT-19-c73-tripwire-hardening` (PR [#110](https://github.com/sankumar76/Nutrelia-App/pull/110)) |
| Commit reviewed | code `e274c0a`, head `52de70b`; CI run 49701932174 green |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
PRF-01 is fixed: the six output folders are exact top-level exclusions, and the test table proves both sides (the root
folder is skipped, a nested one such as `docs/test-results` or `src/.lighthouseci` is still read). The round 2 delta adds
two costs, both small and both correct trade-offs: any file with a backslash is now parsed (47 of 213 scanned files,
203 KB; I reproduce the developer's count), and co-located `*.test.ts(x)` files are now scanned (58 of the 213). On this
machine, which was heavily loaded by other agents during the run, the repository check rose from 0.3 to 0.75 s at round 1
to 2.8 to 3.5 s. That is an estimate of the CI cost times three to five, not a CI figure: CI `quality` took 3m06s (21% of
the 15 min timeout, Green) and `npm test` 87 s, inside the 74 to 113 s that `master` shows without this change. No NFR
or CI band is at risk. No Blocker, Critical, Major or Minor finding; one new Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 (PRF-02 carried, PRF-03 new) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta read in full | `git diff f99460c e274c0a -- tests/support/` | `sentry-snapshot.ts`, `sentry-contract-core.ts` (`worthParsing`), `sentry-boot.ts` (new), `sentry-source.ts` (`strayModuleNames`), `sentry-contract.ts` (`importProblems` on every scanned file) |
| Scan volume at `52de70b` | scratch script in the session scratch folder (walk, read, pre-filter; not a repo file) | 716 files listed; **213 scanned (555 KB), of which 58 co-located tests; 47 parsed (203 KB)**; 47 contain a backslash, 0 mention Sentry |
| Parse and traversal cost | scratch script: `ts.createSourceFile(..., setParentNodes true)` on the 47 files, then 4 passes of the recursive `descendants` generator | parse 0.7 to 1.1 s (includes TypeScript warm-up); 4 passes over 27,900 nodes 0.4 to 0.6 s. Machine under load, estimates |
| Walk and read alone | the same script without parsing | 1.5 to 3.1 s (cold first run 3.1 s). Under load; round 1 measured 0.28 s for the whole check |
| Repository check inside vitest | `npx vitest run tests/config/age-gate-redaction --maxWorkers=1` twice | 3.5 s and 2.8 s for the test `any Sentry in the repository follows ... (T1 to T8)` |
| Tripwire config files, serial | `npx vitest run tests/config/sentry tests/config/age-gate-redaction tests/acceptance/nut-19 --maxWorkers=1` | 13 files, 991 tests passed (includes `ac3-age-rules.test.ts`, 74 s, unrelated to this PR) |
| CI | `gh run view 49701932174` | `quality` 3m06s; `npm run lint` 29 s; `npm test` 87 s |
| Not run (per brief) | full suite, build, e2e | CI run 49701932174 is the evidence |

Per-file time, serial, loaded machine (round 1 figures in brackets are an unloaded run, so the ratio overstates growth):

| File | Tests | Round 2 | (Round 1) |
|------|-------|---------|-----------|
| `config/sentry-contract-init.test.ts` | 102 | 5.9 s | (2.0 s, 72 tests) |
| `config/sentry-contract-options.test.ts` | 72 | 3.9 s | (2.8 s, 57) |
| `config/sentry-contract-names.test.ts` | 67 | 1.9 s | (1.1 s, 50) |
| `config/sentry-contract.test.ts` | 63 | 1.3 s | (1.9 s, 63) |
| `config/sentry-snapshot.test.ts` | 85 | 5.9 s | (0.7 s, 44) |
| `config/age-gate-redaction.test.ts` | 29 | 7.3 s | (0.9 s, 29) |
| `acceptance/nut-19/c73-*.test.ts` (5 files, QA) | 514 | 33 s | (new) |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| PRF-01 | Minor | **Fixed** | `tests/support/sentry-snapshot.ts:15-27`: `out`, `playwright-report`, `test-results`, `.lighthouseci`, `lhci-reports` and `.vercel` join `ROOT_EXCLUDED`, matched by exact path (`isEntered`, line 35), so only the top-level folder is skipped. `tests/config/sentry-snapshot.test.ts:24-28` lists the six as skipped; lines 47-54 list `docs/test-results`, `lib/playwright-report`, `src/.lighthouseci`, `a/b/lhci-reports`, `lib/.vercel` and the look-alike `.vercel-cache` as entered; line 119 puts a `.js` file in `playwright-report` to prove the walk never reads it. Architecture v1.0.20 carries the same list. |
| PRF-02 | Info | Still open, accepted | Six files import `typescript`; see the table above. Unchanged in kind. |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-03 | Info | `tests/support/sentry-contract-core.ts:55` (`worthParsing`), `tests/support/sentry-source.ts:147` (`strayModuleNames`), `tests/support/sentry-snapshot.ts:40` (`isScannedSource`) | CI time budget §9.2 (`quality`); NFR-04 | The pre-filter no longer skips files without a Sentry mention: a backslash always forces a parse. This is needed for correctness: `"@sentry/nextjs"`, `"\@sentry/x"` and a line continuation all spell a module name that the raw text hides, and a text test cannot tell a regex `\d` from a string escape. 22% of scanned files (47 of 213) have one, mostly regex literals. Co-located tests are now scanned too (58 files, 27% of the read volume). `importProblems` now runs on every parsed file, and `strayModuleNames` materialises `[...descendants]` per file. The real repository is walked in two workers per `npm test` (`age-gate-redaction.test.ts`, `c73-scope.test.ts:20`), and `activationReasons` plus `sentryContractProblems` each re-parse the same files. | Estimate for CI: 47 files, 203 KB, about 28k nodes, a few passes: roughly 0.2 to 0.5 s per walk on a Linux runner (the loaded Windows figure above is 3 to 5 times that), and three parse passes per suite run. Measured result in CI: `quality` 3m06s (21% of timeout), `npm test` 87 s. Growth is linear: at three times today's `src/` the parsed set is about 140 files and 600 KB, still about 1 s in CI. | No action. Keep the conservative rule: it is a correctness decision, not a cost one. If `quality` ever reaches Warn (above 9 min) and this check is the cause, replace `createSourceFile(..., setParentNodes true)` plus a full tree walk by one `ts.createScanner` token pass for the pre-filter (no tree, no parent links), and parse only files whose string tokens, once cooked, contain `@sentry`. |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| CI time budget (§9.2, RISK-014) | Negligible; `quality` Green at 21% of its timeout (Warn would be above 9 min) | PRF-02, PRF-03 |
| NFR-04 (tripwire is the control) | None from performance; the backslash rule and test-file scan close correctness gaps at a small cost | PRF-03 |
| NFR-01, NFR-11, NFR-09 | None: test-only, nothing under `src/` | none |

## CI band (§9.2)
This round adds no e2e test and changes no workflow, so there is no per-engine table.

| Job | Run | Figure | Band |
|-----|-----|--------|------|
| `quality` | PR round 1, 49675114772 | 2m55s (`npm test` 74 s) | Green, 19% |
| `quality` | PR round 2, 49701932174 | 3m06s (`npm test` 87 s) | Green, 21% |
| `quality` | `master` 49661120525, 49658500484 | 3m50s and 3m01s (`npm test` 113 s, 86 s) | Green |

The round 2 job also carries the merged `master` tests (NUT-149 and others), so the 13 s rise in `npm test` over round 1
is not attributable to this PR.

## Issues for other roles
- **QA / orchestrator:** `tests/acceptance/nut-19/c73-boot.test.ts` and `c73-keys.test.ts` were untracked in the
  `wt-s2-dev1` worktree while I ran; they are not part of `e274c0a` and I did not review them.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-19-c73/performance-r2.md`
- Jira / GitHub updates: summary comment on PR #110
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate round 2 with the other reviewers.
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 0, Info 2 (PRF-02 carried and accepted, PRF-03 new).
