# Review Report — NUT-111 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...fix/NUT-111-master-ci-webkit-gitleaks` (PR #85, `4ea7415...6dddf53`) |
| Commit reviewed | 6dddf53 |
| Date | 2026-12-14 |
| **Verdict** | APPROVE |

## Summary
Test-only change (two e2e/integration test files, `.gitleaksignore`, one defect record); no file under `src/`, so product latency, queries, memory and bundle size are unchanged. The new `typeDate` fallback costs 0 s on Chromium and Firefox and an estimated 0.8 s (WebKit Linux) to 1.6 s (WebKit Windows) per call, 2 calls per spec, against the 30 s default test timeout. No NFR is touched.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 1 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read in full | `git diff 4ea7415...6dddf53` | 5 files; none in `src/` |
| Usage of `typeDate` | grep `e2e/nut-19-qa-age-gate.spec.ts` | 2 callers (lines 413, 423), one call each |
| CI evidence | `gh run view 49356277678` | quality 2m 53s, security 35s, e2e 5m 59s, all success |
| Not run | builds, e2e, WebKit | read-only constraint; WebKit Linux is not exercised by PR CI (Chromium only), so the figures below are estimates from the code |

## Cost estimate (estimates, not measurements)
| Path | Extra work | Estimated extra time |
|------|-----------|----------------------|
| Chromium, Firefox (route 1 matches) | one reset `evaluate`, one poll that passes at once | ~0 s |
| WebKit Linux (route 1 fails, route 2 matches) | one failed poll bounded by `timeout: 750` ms, plus a retype | ~0.8 s per call, ~1.6 s per spec |
| WebKit Windows (routes 1 and 2 fail, route 3 matches) | two failed polls | ~1.6 s per call, ~3.2 s per spec |
| Total failure (all three routes) | three polls, then throw | ~2.3 s before the error; the retry (`retries: 1` on CI) doubles it |

Each key-typing step is a few milliseconds (8 to 10 characters, no `delay`). The cost is bounded and small next to the 30 s default test timeout and the 6 min e2e job. It is paid only after the master push run (`E2E_ALL_BROWSERS` true), where the WebKit proof happens.

DEF-023 (NUT-15 loop specs, 30 s timeout with two workers) is not touched by this diff: those specs (`nut-15-qa-no-sideways-scroll`, `nut-15-qa-banner-cookie`) are unchanged, and the register specs here do 2 page loads each, not 27. The added WebKit time is at most about 3 s on the NUT-19 spec, so this PR does not shrink or widen the DEF-023 margin. DEF-023 itself stays open under NUT-96.

Integration tests: awaiting `adultInFlight` moves the adult sign-up's finish (one hash plus two inserts, estimated well under 1 s) from overlapping the next test to the end of this one. Wall time is about the same, and it stays inside the test's 30 s timeout. `.gitleaksignore` gains one line: no measurable scan cost.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `e2e/nut-19-qa-age-gate.spec.ts:393` | CI time | The 750 ms per-route poll window is fixed. On a heavily loaded runner a correct route could miss it, fall through to the next route and finally throw. | Only a flake risk, covered by `retries: 1`; no budget impact. | No change needed. If the post-merge WebKit run shows route fall-through, raise the window to about 1.5 s; the worst case is then still under 5 s. |

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| All product NFRs (latency, throughput, bundle, memory) | None: no product code changed | none |
| CI time budget (coding-standards §7, test runtime) | Negligible: ≤ ~3 s per WebKit run | PRF-01 |

## Issues for other roles
- Quality: `await adultInFlight` in the `finally` block (`tests/integration/qa-nut-19-register.test.ts`) would throw if that promise ever rejected, and would hide the original assertion failure. This is outside the performance scope.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE (Blocker 0, Critical 0, Major 0, Minor 0, Info 1)
