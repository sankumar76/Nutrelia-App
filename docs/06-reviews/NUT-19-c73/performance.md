# Review Report — NUT-19 (C73, issue #101) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 (new scope: the C73 hardening PR; the C54 (a) rounds are in `docs/06-reviews/NUT-19-c54a/`) |
| Base…branch | `origin/master...test/NUT-19-c73-tripwire-hardening` (PR [#110](https://github.com/sankumar76/Nutrelia-App/pull/110)) |
| Commit reviewed | `f99460c` (base `1e312b5`); CI run 49675114772 green |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change is test-only (15 files, no `src`, no dependency, no workflow). The repository check now walks the whole
repository instead of `src/` plus the root files, but it reads only the 155 non-test source files outside `tests/`,
`e2e/` and `src/generated` (351 KB), and it parses none of them while Sentry is absent, because the text pre-filter
`worthParsing` runs first. The measured cost of the repository check is 0.3 to 0.75 s on this machine (round 2 of C54 (a)
recorded 0.6 to 1.7 s). The `quality` job ran 2m55s on the PR run (19% of its 15 min timeout, Green), and its `npm test`
step took 74 s against 86 s and 113 s on the last two `master` pushes, so no increase is visible. One Minor finding: the
walk's exclusion list leaves out build and report folders that this repository's own `.gitignore` names. One Info item on
fixture-suite growth. No finding touches an NFR target.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff and scan logic read in full | `git diff origin/master...HEAD`; `tests/support/sentry-snapshot.ts`, `sentry-contract-core.ts`, `sentry-contract.ts`, `sentry-source.ts` | 15 files, +1901 / -819; walk, read and parse paths traced (see below) |
| Six tripwire files, serial | `npx vitest run tests/config/sentry tests/config/age-gate-redaction --maxWorkers=1` (local Windows, cold start) | 6 files, 315 tests passed; vitest duration 29.4 s (import 58%, tests 38%); second run, per-file test time below |
| Repository check on the real repo | the `any Sentry in the repository follows ... (T1 to T8)` test | 282 ms (first run), 754 ms (second run, includes the first lazy `typescript` load) |
| Volume of what is read | `git ls-files` filtered with the same predicate | 797 tracked files; 429 script files; **155 scanned, 351,036 bytes** |
| CI figures | `gh run view 49675114772`, `49661120525`, `49658500484` (job and step timestamps) | `quality` 2m55s; `npm test` 74 s (PR) against 113 s and 86 s (master pushes `1e312b5`, `67ebdf8`) |
| Writers inside the repository tree | grep for `writeFileSync`, `mkdtempSync`, `rmSync` in `tests/` and `src/` | every scratch directory is in `os.tmpdir()` or `.claude/tmp` (excluded); no test writes where the walk reads |
| Not run (per brief) | full suite, build, e2e | CI run 49675114772 is the evidence for those |

Per-file test time on this machine, serial (estimates for CI, which has more cores and Linux file access):

| File | Tests | Time |
|------|-------|------|
| `sentry-contract-options.test.ts` | 57 | 2.8 s |
| `sentry-contract-init.test.ts` | 72 | 2.0 s |
| `sentry-contract.test.ts` | 63 | 1.9 s |
| `sentry-contract-names.test.ts` | 50 | 1.1 s |
| `age-gate-redaction.test.ts` | 29 | 0.9 s |
| `sentry-snapshot.test.ts` | 44 | 0.7 s |
| **Total** | **315** | **about 9.3 s of worker time** |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `tests/support/sentry-snapshot.ts:13` (`ROOT_EXCLUDED`); architecture §8 T4 | CI time budget §9.2 (`quality`); NFR-04 tripwire reliability | The never-entered list is `.git`, `.next`, `coverage`, `.claude`, `claude-agent-team-kit` (exactly the architecture's list). It omits other output folders that `.gitignore`, `ci.yml` and `nfr.yml` name: `out`, `playwright-report`, `test-results`, `.lighthouseci`, `lhci-reports`, plus a local `.vercel`. The walk lists every file name there, and `readFileSync` reads every `.js`/`.ts` file in them. | **CI: none.** In the `quality` job `npm test` runs before `npm run build`, and the e2e and NFR reports are produced in other jobs (`ci.yml:76`, `ci.yml:168-172`, `nfr.yml`). **Local only:** after a local `vercel build` or an e2e run with `CI` set, the walk would read bundled JavaScript (estimate: tens of MB, hundreds of ms to seconds; not measured, the folders do not exist in this worktree). After NUT-116 adds Sentry, those bundles contain `@sentry/` text, so the pre-filter would parse them (multi-MB ASTs) and T3/T4 would report false problems in generated files. Likelihood is low. | Owner: solution-architect. Extend the T4 exclusion list in §8 with the output folders above, then add them to `ROOT_EXCLUDED` and to the `isEntered` table in `sentry-snapshot.test.ts`. Do not exclude by a name match at any depth (that reopens #101 F2). Not needed to merge; land it with NUT-116 or the next tripwire touch, before the first local `vercel build` is part of anyone's routine. |
| PRF-02 | Info | `tests/config/sentry-*.test.ts` (5 files) + `age-gate-redaction.test.ts` | CI time budget §9.2 (`quality`, 9 min Green ceiling) | Six test files now import `typescript` and the detector, against two at C54 (a) round 2. Vitest isolates modules per file, so each file pays the import (the import share was 58% of the 29 s local run). Fixture tests grew from 131 (round 2) to 315 including the repository checks. Estimated extra worker time about 8 to 12 s locally; spread over the pool in CI. | None measurable: `quality` 2m55s (Green, 19% of timeout), `npm test` 74 s on the PR against 86 to 113 s on `master`. Run-to-run noise on the runner is larger than the delta. | No action. If `quality` ever reaches Warn (above 9 min), the first cut is a shared fixture module per file group, not fewer cases. The standing Info about a timing guard (C54 (a) PRF-02) is unchanged and accepted. |

<details><summary>Detailed notes</summary>

### Walk and read cost (what the review confirmed)
- `walk` (`sentry-snapshot.ts:32-37`) is one synchronous recursive `readdirSync(..., { withFileTypes: true })`. It uses the `Dirent`
  type, so there is no `statSync` per entry, and symlinked directories are not followed (no loop risk). `node_modules` is
  pruned by base name at any depth before it is read, which is the cost that matters: this checkout has 543 top-level
  packages and an unbounded file count. `.git`, `.next`, `coverage`, `.claude` and `claude-agent-team-kit` are pruned at
  the root only, as the architecture rules.
- The walk enters `docs/` (197 files), `data/`, `prisma/`, `scripts/`, `docker/`, `.github/` and `.husky/`: about 240 more
  directory entries than before, each costing one `readdir`, no read. Only `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs` files
  that are not tests, not under `tests/`, `e2e/` or `src/generated`, are read (`isScannedSource`, line 24). Result: 155
  files, 351 KB, about 2.3 KB per file.
- Parse cost is gated by `worthParsing` (`sentry-contract-core.ts:46`, used at `sentry-contract.ts:256`): a file is parsed
  only if its text contains `@sentry`, `sentry.server.config` or a forbidden name. The repository holds none today, so the
  dormant check parses zero ASTs. Once Sentry is added (NUT-116) the parsed set is the handful of files that mention
  it. `descendants` collects children into an array per node (`sentry-source.ts:40-48`); it is linear in node count and
  fine for files of this size.
- Memory: the 155 source strings are held in `Repository.files` for the duration of one test (about 0.35 MB of text, plus
  the 797-path array). The AST of an init file is retained only while the rules run. The extra `typescript` import per
  worker (about 9 MB of source) is the dominant memory item, and it exists in every file that imports the detector. No
  unbounded structure, no cache, no leak. (Heap was not sampled; this is an estimate from the sizes above.)
- Only `age-gate-redaction.test.ts` walks the real repository. `sentry-snapshot.test.ts` walks a 16-file directory in
  `os.tmpdir()`, created in `beforeAll` and removed in `afterAll`. No other test writes inside the walked tree (the
  scratch projects of NUT-12 and NUT-13 live in `.claude/tmp`, which is excluded), so there is no read-while-write flake.
  The `coverage/` folder that `vitest run --coverage` fills during the same run is excluded, which matters here: its
  `.tmp` files appear and vanish while other workers run.
- Scaling: 155 files today, with `src/` at 209 files. Even at three times that by v1.0 the read volume is about 1 to
  1.5 MB and under a second. The walk is O(files in the repository) once per `npm test`, with no per-file network, process
  or database cost.

### CI budget (§9.2)
This PR adds no e2e test and changes no workflow, so the per-engine e2e table is not required. For `quality` (timeout 15
min; Green up to 9 min, Warn above, Act above 10.5 min):

| Job | Latest figure | Projection after this PR | Band |
|-----|---------------|--------------------------|------|
| `quality` (PR run 49675114772) | 2m55s (`npm test` 74 s, lint 28 s, build 12 s) | no change measurable; at most a few seconds | Green (19% of timeout) |
| `quality` (master push 49661120525) | 3m50s (`npm test` 113 s) | same | Green (26%) |

The two master figures differ by 27 s in `npm test` with no code change, which is the noise to compare against.
</details>

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| CI time budget (§9.2, RISK-014) | Negligible; `quality` Green at 19% of timeout | PRF-02 |
| NFR-04 (no PII or trackers; tripwire is the control) | A false positive from generated output in a local run, after NUT-116 | PRF-01 |
| NFR-01, NFR-11 (latency) | None: test-only, no runtime path | none |
| NFR-09 (coverage on `src/lib/**`) | None: changed code is under `tests/`, outside the coverage include | none |

## Issues for other roles
- **solution-architect:** PRF-01 needs a one-line extension of the §8 T4 exclusion list; the developer should not widen
  it on their own, because the list is a ruled contract.
- **reviewer-quality / reviewer-security:** the PRF-01 false-positive risk (a bundled output folder containing
  `@sentry/` text) is also a correctness point for T3/T4 once Sentry exists.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-19-c73/performance.md`
- Jira / GitHub updates: summary comment on PR #110 (see the orchestrator for the consolidated comment)
- Open questions: none
- Risks raised: none (PRF-01 is a Minor, no register entry needed)
- Recommended next agent: orchestrator, to consolidate the four reviews. If PRF-01 is accepted, solution-architect for the §8 T4 list.
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 1, Info 1.
