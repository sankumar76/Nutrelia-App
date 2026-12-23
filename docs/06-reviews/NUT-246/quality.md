# Review Report — NUT-246 — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-246-bound-playwright-install` (PR #158) |
| Commit reviewed | a86d596ea73d3926d3785c00c13a8f58b6916df8 |
| Date | 2026-12-23 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The two bounded steps follow the Dev Context rules 2 to 5 (architecture 9.2 "Setup-step bound", v1.0.33, as quoted in Jira NUT-246). The checks hold: one 260 s budget from `SECONDS=0`, attempt 1 at 130 s, attempt 2 at `260 - SECONDS` and not started under 30 s, one archive delete before attempt 1, leftover processes cleared and `dpkg --configure -a` run before attempt 2, `.complete` written last, a failed hit falling back to the network, and the `limit=` log line. The worst case is about 270 s plus the copy, inside the 300 s step limit. Nothing blocks the merge. The four Minor findings are: a broken cache entry that is never replaced, `dpkg -i` run without a non-interactive frontend, two Testing-Notes edge cases that only a string check covers, and a dpkg-state pipe without `pipefail`.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...HEAD` (2 files, +585 / -6) | read in full, with `ci.yml` lines 85–270 for context |
| Revert check | `git diff e783c89 a86d596` | empty: the temporary AC-5 commit 0e7809d is fully reverted |
| Shell default | `grep defaults\|shell: ci.yml` | no `shell:` set, so the runner uses `bash -e {0}` (no `pipefail`). The stub tests run `bash -e` too, which matches |
| Unit tests (local) | not run | the brief forbids tests and locked runs. Evidence comes from CI instead |
| Unit tests (CI) | `quality` job, run 51256051118 on a86d596 | success (includes the 28 new tests) |
| e2e (CI) | same run, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` | success, both on the hit path (Dev Record) |
| CI evidence | runs 51250671690 (attempts 1 and 2) and 51254716312 | log lines as listed in the Dev Record. I checked them against the ACs, and I did not re-read the raw logs |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `.github/workflows/ci.yml:196-207`, `:233-239` | Rule 4 (exact key, failed-hit fallback) | A hit whose `dpkg -i` fails falls back to the network correctly. But `actions/cache` never saves on a primary-key hit, so the broken entry stays. Every later job on that dpkg state then takes a failed hit plus a network install, until the runner image changes. The entry is read on every run, so the 7-day eviction never removes it. The copy at :236 after a failed hit also writes into the restored directory for nothing. | Every job on that state loses part of its setup budget, and the network path is taken in every such job. That share counts toward QA's fallback trigger (more than a third of a sprint's master push jobs), which could start an option (b) ADR review for a cache fault rather than a mirror fault. | Architect's choice (see "Issues for other roles"). Cheapest: add a manual generation token to the key (e.g. `playwright-debs-v1-…`) and name it in the 9.2 runbook as the way to drop a bad entry. Optionally emit `::warning::` on a failed hit so the case shows up in the run summary. |
| QLT-02 | Minor | `.github/workflows/ci.yml:199` | Rule 4 (hit path), AC-4/AC-6 | `sudo dpkg -i "$debs"/*.deb` runs without `DEBIAN_FRONTEND=noninteractive`, and `sudo` resets the environment anyway. `playwright install-deps` sets it for its own apt-get, so the miss and hit paths do not run with the same debconf settings. Shown green for Chromium only. WebKit and Firefox take the hit path first on the second master push (AC-6), after merge. | If a WebKit or Firefox package asks a debconf question, the hit path may stall to 130 s or fail. It then falls back to the network, so the job stays safe but slower, and AC-6's "hit path on every job" would not be met. | `first=(sudo DEBIAN_FRONTEND=noninteractive dpkg -i "$debs"/*.deb)`. Add a matching assertion in `ci-setup-bound.test.ts`. |
| QLT-03 | Minor | `tests/e2e-harness/ci-setup-bound.test.ts:157`, `:174-180`, `:249` | AC-2, Testing Notes edge cases | Two Testing-Notes edge cases get only a substring check. (a) "Less than 30 s left": only the text `[ "$limit" -lt 30 ]` is asserted. The branch never runs, so its `attempt=2 … seconds=0 result=fail` line, `exit 1` and missing `.complete` are not tested. (b) "A process left from attempt 1": the stub `sudo pkill` always exits 1 (:249), so the TERM, `sleep 5`, KILL branch at `ci.yml:212-215` never runs. Both branches also cannot be reached in CI without a deliberate stall. | A later edit could break either branch, for example a typo in the KILL line, the 30 s compare or the error exit, and every test would stay green. These are the two branches that run only on a bad day. | (a) In the test, run the script with `260 - SECONDS` replaced by `20 - SECONDS`, and assert one `attempt=2` line with `result=fail`, status 1, no second `npx` call and no `.complete`. (b) Make the stub's `pkill` exit code come from an env var (`PKILL_EXIT`, default 1), run one scenario with 0, and assert that `sudo pkill -TERM …`, then `sudo pkill -KILL …`, then `sudo dpkg --configure -a` are called in that order before the second `npx` call. |
| QLT-04 | Minor | `.github/workflows/ci.yml:155` | Rule 4 (key = dpkg state) | `dpkg-query … \| sha256sum \| cut -c1-16` runs without `pipefail` (the default shell is `bash -e`). If `dpkg-query` fails, the step still succeeds, and the key becomes the hash of empty input (`e3b0c44298fc1c14`), which is the same for every package state. | Unlikely, but it removes the exact-key guard: debs saved on one package state could be restored on another, which is the downgrade or conflict risk rule 4 exists to prevent. Nothing would report it. | Add `set -o pipefail` at the top of the "Resolve Playwright version" script, or check that the output of `dpkg-query` is not empty before hashing. |
| QLT-05 | Info | `.github/workflows/ci.yml:207-231` | Rule 3 | The budget arithmetic is right. Attempt 1 ends by 140 s (130 + kill-after 10). The `sleep 5` and the repair count against the budget, because `limit` is computed after them. Attempt 2 ends by `260 + 10` s, and the `-lt 30` check matches "less than 30 s". The `limit=` value logged is the bound actually passed to `timeout`. With the 300 s step limit as the outer bound, this matches rule 3 and the performance focus of 270 s or less per step. | — | None. |
| QLT-06 | Info | `.github/workflows/ci.yml:210-216` | Rule 3 (no leftover apt/dpkg) | `pkill -x 'apt-get\|dpkg'` matches whole process names (procps wraps the pattern as `^(…)$`), which is right. It does not reach apt's `http` method or `dpkg-deb` helpers, and those normally exit when their parent dies. There is no wait after the KILL, so the repair can rarely race the lock release. If it does, it only prints the warning, and attempt 2 then fails or succeeds by itself, within the budget. | Very small. Within the budget. | Optional: after the KILL, wait up to 5 s with `while pgrep -x 'apt-get\|dpkg' >/dev/null; do sleep 1; done` before `dpkg --configure -a`. |
| QLT-07 | Info | Dev Record deviations 1 and 3 | Rule 4, AC-6 | Deviation 3 (the archive delete runs before attempt 1 on every path) is correct. It is the only way to meet AC-2's "once, before the attempts" and still give a failed hit an empty archive. Deviation 1 (dpkg state differs between AWS and Azure hosts) does not break correctness, because a new key is a safe miss. It makes AC-6's second clause depend on both variants being saved first, and it is already routed to the solution-architect. | — | None for the developer. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-02
**Current**
```
first=(sudo dpkg -i "$debs"/*.deb)
```
**Suggested**
```
first=(sudo DEBIAN_FRONTEND=noninteractive dpkg -i "$debs"/*.deb)
```

### QLT-03 (b): stub change
**Current** (`ci-setup-bound.test.ts:249`)
```
"  pkill) exit 1 ;;",
```
**Suggested**
```
'  pkill) exit "${PKILL_EXIT:-1}" ;;',
```
Add `pkillExit?: number` to `Scenario`, pass `PKILL_EXIT` in `runStep`, and assert the order of the calls in a scenario with `npxExits: [1, 0], pkillExit: 0`.

### QLT-04
**Suggested** (first line of the "Resolve Playwright version" script)
```
set -o pipefail
```
</details>

## Reviewer-specific tables

**AC conformance**

| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 diff | `ci.yml:147-270`: the e2e job frame is unchanged; both setup steps have `timeout-minutes: 5` (:180, :244); no `container:` and no `restore-keys`; the second `actions/cache` uses SHA `55cc8345…` (:170) | `ci-setup-bound.test.ts:54-112`, plus `ci-browsers.test.ts` for the matrix; `retries` and `workers` are in `playwright.config.ts`, which this PR does not touch | Pass |
| AC-2 shape tests | same | `ci-setup-bound.test.ts:114-228` checks the 130 s literal, the `260 - SECONDS` limit, one delete before attempt 1 with no `rm` after the retry branch starts, the key without a shard, the dpkg-state command, the step order and the log line text. CI `quality` job is green | Pass (edge-case depth: QLT-03) |
| AC-3 miss path | `ci.yml:202-205`, `:233-239` | stub tests `:359-385`; CI run 51250671690 attempt 1: `path=network … result=ok` (21 s and 8 s), cache saved for both keys | Pass |
| AC-4 hit path | `ci.yml:196-201` | stub tests `:387-409`; run 51250671690 attempt 2: `path=cache attempt=1 result=ok` (3 s and 15 s), no `apt-get update`, `Get:` or `Fetched` | Pass (WebKit and Firefox hit path not shown until AC-6: QLT-02) |
| AC-5 retry path | `ci.yml:208-232` | stub tests `:411-456`, `:458-477`; run 51254716312: `cache 1 fail`, then `network 2 limit=260 result=ok`; reverted in a86d596 (revert diff checked: empty) | Pass |
| AC-6 after merge | — | NUT-253 (T7) | Not yet due (does not block the merge) |

**Rule conformance (Dev Context)**

| Rule | Result |
|------|--------|
| 1 frame unchanged | Pass |
| 2 two steps, browser step only on a browser-cache miss, no `--with-deps` | Pass |
| 3 one 260 s budget, 130 s attempt 1, no attempt 2 under 30 s, process cleanup and repair, no Playwright `retries` | Pass (QLT-05, QLT-06) |
| 4 exact key with dpkg state, no shard, hit and network paths, one delete, Keep-Downloaded-Packages, copy then `.complete` last | Pass (QLT-01, QLT-02, QLT-04) |
| 5 log line with `limit=` | Pass |
| 7 comments point to 9.2 | Pass |

## Issues for other roles
- **solution-architect:** QLT-01 is a design gap in rule 4. An exact-key entry that fails `dpkg -i` cannot be replaced while that dpkg state lasts. Decide whether to add a key generation token and a runbook line, and whether failed hits should be counted apart from mirror faults in the fallback trigger. Developer deviation 1 (dpkg state differs by host) belongs to the same decision.
- **reviewer-security:** the hit path installs `.deb` files as root without a signature check. That is your area (Security paragraph in 9.2); this review does not assess it.
- **reviewer-performance:** setup seconds per job are in the Dev Record log lines; QLT-05 confirms the 270 s per-step ceiling.
