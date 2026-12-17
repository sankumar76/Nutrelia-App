# NUT-149 (STORY-01.12) — consolidated review, round 1 · PR #102 head 99fd933 (+ QA 3b867be..6f147bc)

| Reviewer | Verdict | B/C/Ma/Mi/I | Report |
|----------|---------|-------------|--------|
| standards | APPROVE WITH COMMENTS | 0/0/0/3/4 | standards.md (6285ae2) |
| quality | **REQUEST CHANGES** | 0/0/1/3/4 | quality.md (f160114) |
| performance | APPROVE | 0/0/0/0/1 | performance.md (35d850c) |
| security | APPROVE WITH COMMENTS | 0/0/0/3/5 | security.md (abe8386) |
| QA | ACCEPT, every AC passed | Sev-4: DEF-029 (NUT-152, #104) | docs/07-qa/NUT-149-test-report.md on the PR branch |

G5 (orchestrator) at 99fd933: tsc 0; full unit run 148 files / 3,397 passed (it included QA's uncommitted tests); lint failed only on QA's files at the time and was fixed in 3b867be; QA lint 0 at 0645404; CI 49653704723 green on 0645404.

## Fix list (developer, one pass)

| # | IDs | Sev | Where | Fix |
|---|-----|-----|-------|-----|
| 1 | QLT-01 = STD-02 = SEC-01 = DEF-029 (part) | **Major** | `tests/config/session-zone-guard.test.ts:21-26` | Catch the long startup option `--timezone=` in any case, plus `-c TimeZone=` and URL `?/&/; timezone=`. quality.md suggests `/(?:-c\s*\|--)time_?zone\s*=\|[?&;]time_?zone=/iu`. Add must-flag fixtures (`options: "--timezone=UTC"`, `host=h timezone=UTC` if in scope) and keep every benign fixture passing |
| 2 | QLT-02 = SEC-02 = DEF-029 (rest) | Minor | `session-zone-guard.test.ts:14-17` | Quoted identifiers (`SET "TimeZone"`, `RESET "timezone"`, `ALTER DATABASE x SET "timezone"`), `SET /* c */ TIME ZONE`, and non-literal `set_config` names. Stop flagging JSX `options="…"` (DEF-029 false positive) |
| 3 | QLT-03 | Minor | `tests/integration/database-timezone.test.ts:146-161` | Write the boundary rows with server-side instants, or a fixed `timestamptz` literal, so a wrong session zone changes the outcome (QA confirmed the current test cancels out) |
| 4 | QLT-04 | Minor | `database-timezone.test.ts:72-80` | Assert `current_database()` through `getDb()` equals this file's database |
| 5 | STD-03 | Minor | `tests/acceptance/nut-19/source-scans.test.ts:174-176` | `/^\d{14}_profile$/u`, and fail fast with a clear message if none is found (keep every assertion) |
| 6 | STD-01 = QLT-07 | Minor | `database-timezone.test.ts:49-55` | Add the `// cast:` reason. The shared-helper extraction for the 5+ copies goes to a `tech-debt` issue (do not refactor other files here) |

## Not in this PR (routed)

| IDs | To | Item |
|-----|----|------|
| SEC-03, QLT-05 | solution-architect | Scan roots: `package.json` scripts, `docker-compose.yml`, workflows. Rule whether §5.3 widens the roots |
| PRF-01 | backlog note (S4 import story) | Size ceiling or keep large generated files out of the scanned roots |
| STD-06 | solution-architect | Carry the A-ARCH-14 fallback (P3009, `resolve --applied`; QA found `--rolled-back` not needed) in a durable runbook |
| QA OQ (AC-2 wording) | product-owner | AC-2 text `timezone=UTC` → PostgreSQL stores `TimeZone=UTC` |
| Info | — | STD-04/05/07, QLT-06/08, SEC-04..08 accepted as-is |

## Round 2 scope
quality (QLT-01..04), plus a delta confirmation by standards (STD-01/03) and security (SEC-01/02), plus QA re-verification of DEF-029 and regression.
