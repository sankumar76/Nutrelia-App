# EPIC-13: Release readiness (v1.0 enablers)

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S3 backup job, moved from S6 by D-066 (6); S8 the rest); PWA-01 and PWA-02 are v1.1 |
| Priority | 9 (enabler; RICE 2.00) |
| Status | Draft (v1.2, 2026-12-22: STORY-13.03 is NUT-226 in Sprint 3 with AC-1 to AC-9; AC-5 verdict rule and EAC-1 ruled, consistency-report 8.20. v1.1, 2026-12-03: backup job in its own enabler per architecture v1.0.1 section 9.7, closes F-04) |

## Goal & User Value
Santhosh can trust v1.0: backups run every day and restore, the main journey passes end to end, and users can read who supplied the food data and how their data is handled. This epic has no FR; its three stories are explicit enablers because G8 evidence (NFR-08, NFR-09, NFR-14) cannot be produced by a user-facing story.

## Requirements Covered
- Functional: none in v1.0 (PWA-01/02 v1.1)
- Enablers (3, 2.5 stories): daily encrypted backup job and restore tooling (0.5, Sprint 3, NUT-226); restore drill record plus e2e / release package (S8); attribution and privacy pages (S8)
- Non-functional owned here: NFR-07 (browser matrix), NFR-08 (backup job, restore drill once, RPO <= 24 h, RTO <= 8 h, uptime monitor), NFR-09 (journey in CI), NFR-12 (capacity note), NFR-14 (attribution, privacy), NFR-17 (backup as data-safety evidence), plus a ZAP baseline and `nfr.yml` run (NFR-03); NFR-20 evidence

## Scope
**In:** `backup.yml` and `ops/backup/**` (Sprint 3) with the session-zone guard extension (GitHub #106), restore drill record, release e2e journey, ZAP and `nfr.yml`, attribution page (INDB, IFCT 2017) and final privacy page text with processors list, footer links.
**Out:** legal review (before any public launch, G8 note), dietitian sign-off (H5, human action and G8 condition), Sentry and monitor accounts (H6b). The consent notice and privacy draft are EPIC-02. App code is never touched by the backup story (its only code edit is the config test `tests/config/session-zone-guard.test.ts`).

## UX & Architecture References
- Pages: `(legal)` routes, attribution (no SCR id). Components: C03, C07, `backup.yml` and `ops/backup/**` (architecture sections 9.2, 9.3, **9.7**)

## Stories (ordered, candidates)
STORY-13.01 and 13.02 keep their IDs (referenced by architecture v1.0.1); the backup enabler is STORY-13.03 (Jira NUT-226) and runs first in time.

| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 3 | **STORY-13.03 Daily encrypted backup job and restore tooling (enabler, 0.5; 2 points, AC-9 re-point pending)** | `backup.yml` twice-daily `pg_dump` + `age`, artifacts kept 35 days; `ops/backup/{backup,restore,verify,restore-drill}.sh`; PR self-test on synthetic data; UTC restore (C41) and guard extension (#106); touches no app code | Enabler (G8 evidence) | S1 setup enabler (01.01 CI, 01.02 Prisma, Docker Compose, synthetic seed); **H6a switches it on, due Wed 6 Jan** | **S3 (sprint 72), first developer slot Fri 1 Jan, on `master` by Tue 5 Jan** (D-066 (6)); fallback H6a Wed 13 Jan, H6c Tue 19 or Wed 20 Jan (RISK-008) |
| 1 | STORY-13.01 Attribution and privacy pages (enabler) | Source and licence text, processors, links in footer and sign-up | Enabler (compliance) | 05.01, 02.07 | S8 |
| 2 | STORY-13.02 Restore drill record, e2e release package and ZAP (enabler) | Drill record from the H6c report (RPO and RTO evidence); register -> onboarding -> free-text log -> edit or delete with Undo -> export passes in CI; ZAP baseline. **The backup job is no longer here** | Enabler (G8 evidence) | 13.03, H6a (at least about 10 backups by 12 Jan), H6c, all | S8 |

### STORY-13.03 acceptance criteria (Jira NUT-226 is the source; summary kept here for the epic view)
AC-1 to AC-6 come from architecture section 9.7; AC-7 and AC-8 are the C41 additions (D-039 (4)); AC-9 is the guard extension (architecture 5.3 rule 2, GitHub #106). Full Given/When/Then wording is in Jira.

| ID | Summary |
|----|---------|
| AC-1 | PR touching `ops/backup/**` or `backup.yml`: `selftest` restores a synthetic dump (throwaway `age` key) into a second database; `verify.sh` passes; any row-count or latest-migration mismatch fails |
| AC-2 (negative) | `BACKUP_ENABLED` not `true`: scheduled `backup` job skipped, no failure mail, no minutes |
| AC-3 | Dispatch with secret and variables set: artifact `backup-<UTC timestamp>` holds only the encrypted dump and manifest, 35 days; no plaintext dump or connection string in artifact or logs |
| AC-4 (negative) | Empty or truncated dump, or unreachable database: the job fails (`pg_restore --list` must show `_prisma_migrations`) and the failure mail goes to the account that last changed the schedule |
| AC-5 | `restore-drill.sh --key <file>` in Git Bash with only Docker and `gh`: downloads the latest successful backup, restores in a scratch container, runs `verify.sh`, writes the report ("N of 14" runs, largest gap, durations, verdict), cleans up. **Verdict:** PASS only if restore and verify pass, at least 2 successful runs exist and the largest gap is at most 24 h 00 min; else FAIL with the reason. Fewer than 14 runs is not by itself a FAIL |
| AC-6 | Workflow: `permissions: contents: read`, actions pinned to SHAs, `BACKUP_DATABASE_URL` only in the `backup` job, never printed |
| AC-7 (C41) | `restore.sh` sets the target database zone to UTC before `pg_restore`; `selftest` covers it with the second database first set to a non-UTC zone (mechanism: architect, consistency-report 8.20 OQ-9) |
| AC-8 (C41, negative) | `verify.sh` fails unless a fresh connection reports `UTC` |
| AC-9 (guard, #106) | Session-zone guard scans `ops/backup/` (the `restore.sh` `ALTER` is the second allow-list entry) and the root config inputs; one flagged fixture per new input kind; a pattern in any new input fails and names the file |

Note on dependencies: AC-3 and AC-5 can only be proven against Neon after H6a; the story gate rests on the self-test and Docker Compose runs (architecture section 9.7). Agents hold no Neon credentials (D-002).

## Epic Acceptance Criteria
- [ ] EAC-1: Given the latest scheduled backup (source: the H6c restore-drill report), when restored to a scratch database, then the drill record ends in PASS under the STORY-13.03 AC-5 rule (restore and `verify.sh` pass; largest gap among the last 14 successful runs <= 24 h; "N of 14" recorded) and shows RTO <= 8 h, and is stored for G8. A drill on N < 14 runs is accepted evidence when N >= 8 (PO ruling, consistency-report 8.20; master may tighten at G8); with fewer, re-drill later or record an exception at G8.
- [ ] EAC-2: Given a clean build, then the v1.0 journey passes in CI on Chromium, with WebKit and Firefox runs for NFR-07.
- [ ] EAC-3: Given the attribution page, then INDB and IFCT 2017 are named with their terms and every reference food shows its source (NFR-14).
- [ ] EAC-4: Given ZAP baseline and dependency scans, then ZAP reports 0 High and the dependency scan and SAST show 0 open High/Critical findings at G8 (NFR-03).
- [ ] EAC-5: Restore drill and ZAP stay in S8 so S9 is free for its four FRs (architecture section 15).
- [ ] EAC-6: Given STORY-13.03 is merged, then the backup job is on `master` by Tue 5 Jan (Sprint 3) and switched on by H6a by Wed 6 Jan, so about 10 scheduled backups exist when S8 starts (Tue 12 Jan) and the drill (H6c, 12 or 13 Jan) has a retry until 15 Jan.

## Dependencies & Risks
Human actions (architecture v1.0.1 section 9.5 and 9.7; RISK-008): **H6a** backup role, secret, variables and key pair by **Wed 6 Jan** (ask with the S5 review on 1 Jan); **H6b** Sentry, monitor and alert test by Wed 13 Jan; **H6c** restore drill on Tue 12 or Wed 13 Jan (retry until Fri 15 Jan). H4 evidence for the attribution text, H5 dietitian sign-off before 19 Jan (RISK-012).
Load: STORY-13.03 sits in Sprint 3 (0.5 story, about 0.75 with AC-9; capacity in consistency-report 8.20). S8 keeps 9 stories (13.01 and 13.02 as before).
Risks: the Neon grants and the real key pair cannot be exercised before H6a, so a mistake shows up in S7 where there is time to fix it. Loss of the private key makes backups unreadable: two copies (Santhosh, H6a) and the drill proves it.
