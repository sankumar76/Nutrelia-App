# Review Report — C51 / PR #78 (GitHub #70, NUT-17) — Performance, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (fix-pass delta only) |
| Base…branch | `b73c4fa..0d7eb58` on `test/NUT-17-c51-signed-in-lighthouse` |
| Commit reviewed | 0d7eb58 (nfr.yml run 49302540226 was dispatched on d391c83; see Checks Run) |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
PRF-01, PRF-02 and PRF-03 (Major) are fixed as architecture v1.0.11 §7 "C51 measurement ruling" R1 to R6 specify, and the run evidence matches the code. Server response is now judged on unthrottled probes of all five URLs, including the signed-in Diary with a 200-only rule and the session-read cost (1.2 ms); Lighthouse's 563 ms is a labelled diagnostic and a method guard stops a silent preset change. The `/` estimate is information only and uses the hop's own time. Test and CI code only: no product code ships, so no NFR can be breached at runtime by this delta. Three Info notes, none blocking.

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
| Delta read in full | `git diff b73c4fa..0d7eb58` (21 files: `nfr.yml`, `lighthouserc.json`, `scripts/nfr/*.ts`, tests, test-plan §14, `.gitleaksignore`) | done |
| Was the dispatched code the reviewed code | `git diff d391c83..0d7eb58 --stat` | Run 49302540226 ran on d391c83. The two later commits touch only `tests/scripts/nfr/{commands,session}.test.ts`, `docs/07-qa/test-plan.md` and `.gitleaksignore`: no `scripts/` or `.github/` change, so the run evidence holds for 0d7eb58 |
| Run 49302540226 | `gh run view` (steps) | success; wall 4 m 01 s; probes 1 s; guest Lighthouse 1 m 40 s; signed-in 45 s; redact and summary under 1 s each |
| Raw reports of that run | `gh run download -n lighthouse-reports` to scratch, parsed all 9 LHRs and 5 probe records | 9 of 9: `throttlingMethod devtools`, `requestLatencyMs 562.5`, `server-response-time` 563, final URL = requested URL; LCP/CLS and probe figures equal the summary and the #70 comment; no `session_token` string in any file |
| PR CI run 49305159441 | `gh run view`, `--log` | success on 0d7eb58: security 49 s, quality 3 m 19 s (128 test files, 90.7 s), e2e 6 m 42 s; wall 10 m 25 s |
| QA comments | `gh api` on 7702057277 (#78) and 7702053762 (#70) | the F1 to F3 and F10 claims match the code and artifact; numbers re-derived below |
| Local build, Lighthouse, tests | not run (reviewer constraint) | n/a |

## Previous findings
| ID | Prior severity | Status | Evidence |
|----|----------------|--------|----------|
| PRF-01 | Major | **Fixed** (R1, R2) | `lighthouserc.json` keeps only LCP and CLS assertions at error level (2,000 ms, 0.1, median); `server-response-time` is gone, pinned by a G-09 test. `judge.ts:runFailures` fails any run whose `throttlingMethod` is not `devtools` or whose `requestLatencyMs` is missing (6 unit tests, plus the run: 9 of 9 reports show `devtools`, 562.5). The summary prints min / median / max LCP per URL, a "warn above" column at 1.2 × baseline, and the Lighthouse server response under a column title that says it is a diagnostic and includes the emulated request latency. Baselines are constants (`budgets.ts`) with run 49293152104, unchanged (1,353 / 1,379 / 1,340), so nothing was raised. Warn thresholds 1,624 / 1,655 / 1,608 ms match the 1.2 × arithmetic. |
| PRF-02 | Major | **Fixed** (R3) | `probe diary` sends the session from the 0600 header file, expects exactly 200 (a 307 fails; unit test and `runProbe` test), the header file is required for signed-in probes and refused for guest ones (no session leaks to a guest URL), and the value is never printed (test). Run: Diary 200, median 13 ms; session-read cost (Diary minus `/login`) 1.2 ms, in `summary.md`. The probe runs the real session read before response headers (a guest gets a 307 from the same path), so the figure includes it. |
| PRF-03 | Major | **Fixed** (R4) | `entry.ts:estimateEntryLcp` = Diary LCP median + Diary `requestLatencyMs` + `/` hop probe median; it no longer reads Lighthouse server response and has no pass or fail state, only the "estimate; cannot fail on its own; not evidence about `/`" label with the 2,600 ms figure as a label. Re-derived: 1,338 + 562.5 + 7.4 = 1,908 ms, as reported. The independent guard is the `entry` probe: 307 and `Location` matching `/diary/<date>` (a 307 to `/login` or a bare `/diary` fails), hop > 600 ms fails, > 200 ms warns, never relaxed. Follow-up #79 is open with the `follow-up` and `architecture` labels. |
| PRF-04 | Minor | **Fixed by ruling** | 10 s `AbortSignal.timeout` per request, a timeout fails the step (tested against a local server that does not answer). The 600 ms error stays and a 200 ms warn is added, as ruled. |
| PRF-05 | Minor | **Fixed in code; one item open elsewhere** | Min / median / max, runner baselines, 1.2 × warn: done. RISK-019's triggers in `docs/00-governance/risk-register.md` still read "1,900 ms" and "570 ms" (master's update from the consolidated list is not in the file yet). Not a PR #78 change; owner master. |
| PRF-06 | Minor | Open, recorded | scrum-master DoR item for the first S2 Diary-data story (consolidated "Not fixed in this PR"). |
| PRF-07 | Info | Acknowledged | Diary LCP median 1,338 ms against 2,000 ms: about 660 ms, still one serial request of 562.5 ms. |
| PRF-08 | Info | Open, recorded | Static favicon: developer follow-up (tech-debt issue #58 names PRF-08). |
| PRF-09 | Info | **Fixed** | `timeout-minutes: 10` against a 4-minute run (2.5 ×); the probe timeout also removes the hang. A G-09 test pins it. |

## Consolidated items checked
| Item | Verdict | Note |
|------|---------|------|
| F1 | Done | See PRF-01. |
| F2 | Done | See PRF-02 and PRF-04. All five probes (`register`, `login`, `not-found`, `diary`, `entry`) are in `PROBES`, in the workflow loop (guest three without the header file, signed-in two with it), and in the final gate. A failed probe cannot stop the Lighthouse passes (`continue-on-error`), so one dispatch gives all the evidence, and the final step still fails the job. |
| F3 | Done | See PRF-03. |
| F10 | Done | `nfr.yml` header says "applied (devtools) throttling", names the v1.0.11 ruling and test-plan §14; §14 records the baselines (run 49293152104), the new probe rows and the #79 follow-up; `timeout-minutes: 10`; re-dispatch done and the medians posted on #70. The #70 table equals the artifact (LCP 1,330 / 1,338 / 1,368; 1,367 / 1,378 / 1,628; 1,335 / 1,336 / 1,361; probes 11, 12, 7, 13, 7 ms). |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-10 | Info | `scripts/nfr/probes.ts` (`measure`, the loop that sets `last`) | PRF-04, R3 ("the status must be exactly the expected one") | Only the status of the last request is kept. A non-expected status on an earlier sample (a 500 that returns fast, a 307 that appears once) is counted in the median and not reported if the last request is 200. | Estimate: low. A persistent fault fails (the last sample, and the Lighthouse final-URL guard). An intermittent one is hidden, and a fast 5xx also pulls the median down. | Collect the set of statuses and fail on any that differs from the expected one (about 5 lines and one unit test with a stub server). Optional. |
| PRF-11 | Info | `scripts/nfr/budgets.ts` (`SERVER_RESPONSE_WARN_MS`) | v1.0.11 "Warn (new)" follow-up | The warn is 200 ms, as ruled, and the probes read 7 to 13 ms: about 15 × slack to the warn and 46 × to the error. Local, same-host Postgres, so these are regression guards (the ruling says so) and the 1.2 ms session read says nothing about Neon over the network. | A 10 × regression (to about 130 ms) still passes silently. This is the known state until the calibration the ruling already schedules. | No change in PR #78. Tracking: after two green dispatches on `master`, QA records each URL's median in the test plan and the architect lowers the warn to about 5 × the highest median, never above 200 ms (estimate from today's data: about 65 ms). Only the hosted check (warm TTFB ≤ 800 ms at the S2 review) covers the network. |
| PRF-12 | Info | LHR `network-requests` of run 49302540226 (outside the diff) | RISK-019 (first-load JS trigger 190 KiB), v1.0.8 form-route JS budget | On-wire script bytes in the reports: `/login` 236.1 KiB, `/register` 236.9 KiB (20 requests each), Diary 182.9 KiB (17). These are Lighthouse transfer totals, which include chunks of prefetched routes. The 190 / 200 KiB budgets are `next build` first-load figures (a different measure), so these numbers do not by themselves show a breach. | Risk of misreading: the Diary figure sits 7 KiB under 190, and a later reader may compare it with the trigger. I cannot reconcile them without a build (not run). | When the next story touches a form route or the Diary, QA or the developer states the `next build` first-load figure next to the Lighthouse one, so the RISK-019 trigger is read from the right source. No change in this PR. |

## Reviewer-specific tables
**NFR impact**

| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 Diary LCP p75 ≤ 2.0 s | Low: measured on the runner, median 1,338 ms (62 % of budget, 1.2 × warn at 1,624 ms). Median of 3 is a regression guard, not a p75. The `/` entry LCP stays an estimate until #79. | PRF-07 (ack), PRF-12 |
| PRF-04 server response ≤ 600 ms | Low: judged unthrottled on five URLs, session read included. Local guard only; hosted check at S2 review. | PRF-10, PRF-11 |
| NFR-12 function CPU | Low: unchanged. Favicon follow-up open. | PRF-08 (open, recorded) |
| RISK-019 (drift unnoticed) | Low in the job (1.2 × warn); the register's triggers are still the old values. | PRF-05 (master), PRF-12 |
| RISK-014 CI minutes | Low: `nfr.yml` 4 m 01 s per dispatch, `workflow_dispatch` only (4 / 2,000 = 0.2 %). PR CI 10 m 25 s against 9 m 15 s in round 1 and 10 m 21 s for the NUT-16 PR run; quality is unchanged at 3 m 19 s against 3 m 22 s, and e2e (6 m 42 s against 5 m 29 s) has no input in this delta, so I read it as runner variance. | none |

## Issues for other roles
- **master:** update RISK-019 triggers (runner Diary LCP median above 1,620 ms; any probe median above 200 ms; 190 KiB unchanged) as architecture v1.0.11 says. Not a PR #78 change.
- **qa-engineer:** PRF-11 calibration after two green `master` dispatches; PRF-10 and PRF-12 optional.
- **solution-architect:** PRF-11 lowers the warn at that point.
- Cross-reference: reviewer-security owns the `.gitleaksignore` file (two exact fingerprints, no pattern or path) and the token-part redaction; I read neither for security.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Open: Blocker 0, Critical 0, Major 0, Minor 0, Info 3 (PRF-10, PRF-11, PRF-12); PRF-01, PRF-02, PRF-03 closed.
