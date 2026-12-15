# Consolidated review — PR #78 (C51 signed-in Diary Lighthouse pass, #70) · round 1

Head b73c4fa · base master 6d18ad7 · architecture ruling v1.0.11 §7 "C51 measurement ruling" (#70 comment 7700714573)

| Reviewer | Verdict | B / C / M / m / i |
|----------|---------|-------------------|
| standards | REQUEST CHANGES | 0 / 0 / 1 / 9 / 3 |
| quality | APPROVE WITH COMMENTS | 0 / 0 / 0 / 3 / 5 |
| performance | REQUEST CHANGES | 0 / 0 / 3 / 3 / 3 |
| security | APPROVE WITH COMMENTS | 0 / 0 / 0 / 2 / 4 |

## Fix list for qa-engineer (one pass)

| # | Sev | Source | Item |
|---|-----|--------|------|
| F1 | Major | PRF-01 → arch R1, R2 | Remove `server-response-time` assertion from `.github/lighthouserc.json`; Lighthouse SRT becomes a diagnostic; throttling-method guard (non-devtools or missing `requestLatencyMs` fails); min/max/median per URL; 1.2 × baseline LCP warn (baselines from run 49293152104 as constants) |
| F2 | Major | PRF-02, PRF-04, STD-05 → arch R3 | Probes for `/register` (200) and signed-in `/diary/2026-11-18` (200, cookie from 0600 file, never printed); judge the `entry` hop (error > 600 ms); 200 ms warn and 10 s timeout on every probe; results + session-read cost (Diary minus `/login`) in `summary.md` |
| F3 | Major | PRF-03 → arch R4 | `/` estimate = Diary LCP median + `requestLatencyMs` + hop median, labelled information only |
| F4 | Major | STD-01, STD-02 | Split `main()` into one function per command + a command table; bring `scripts/nfr-lighthouse.ts` under 400 lines (split into modules) and `judgePage` under the function limit, or justify inline |
| F5 | Minor | SEC-01 = QLT-01 | Upload step runs only if the redact step succeeded (`id` + `if: steps.<id>.outcome == 'success'`) |
| F6 | Minor | SEC-02 | Mask and redact the session token part (before `.signature`) as well as the whole cookie value |
| F7 | Minor | QLT-02, arch R5 | Unit tests: pin Diary and guest budgets exactly; G-09 checks wiring of summary, session-proof and final gate steps; arch R5 cases (wrong status incl. 307 on Diary, >600 fail, >200 warn, timeout fail, entry hop >600 fail, method guard, 1.2 × baseline warn, estimate formula); one behaviour per test (STD-09) |
| F8 | Minor | QLT-03 = STD-04 | One source for guest budgets/magic numbers, or a comment stating the deliberate duplication |
| F9 | Minor | STD-03, STD-06, STD-07, STD-08 | Remove `as PagePlan` casts and the double directory read; doc comments on exports; trim the incident narrative to one place; consistent naming ("server response" vs "TTFB") |
| F10 | Minor | arch R6, PRF-09 | `nfr.yml` header and test-plan §14 wording ("applied (devtools) throttling", v1.0.11, baselines, probe rows); `timeout-minutes: 10`; re-dispatch `nfr.yml`, post medians on #70 |

## Not fixed in this PR (recorded)

| Item | Disposition |
|------|-------------|
| STD-10 branch prefix `test/` | Accepted for this PR (renaming would need a new PR); future test-only branches use an allowed prefix |
| STD-11 hand-parsed JSON | Info, optional |
| PRF-05 RISK-019 triggers | master updates the risk register (1,620 ms LCP; 200 ms probe warn) |
| PRF-06 | scrum-master: DoR item for the first S2 Diary-data story |
| PRF-08 | developer follow-up: static favicon |
| QLT-08 / C38 | Settled by arch v1.0.11 (no rewrite of `/`; follow-up #79); DEF-013 closure for QA + master |

## Re-review after the fix pass
standards (F4, F7–F9), performance (F1–F3, F10); quality and security re-check F5–F7 on the delta.
