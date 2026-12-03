# EPIC-13: Release readiness (v1.0 enablers)

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S6 backup job, S8 the rest); PWA-01 and PWA-02 are v1.1 |
| Priority | 9 (enabler; RICE 2.00) |
| Status | Draft (v1.1 of this file, 2026-12-03: backup job moved to its own S6 enabler per architecture v1.0.1 section 9.7, closes F-04) |

## Goal & User Value
Santhosh can trust v1.0: backups run every day and restore, the main journey passes end to end, and users can read who supplied the food data and how their data is handled. This epic has no FR; its three stories are explicit enablers because G8 evidence (NFR-08, NFR-09, NFR-14) cannot be produced by a user-facing story.

## Requirements Covered
- Functional: none in v1.0 (PWA-01/02 v1.1)
- Enablers (3, 2.5 stories): daily encrypted backup job and restore tooling (0.5, S6); restore drill record plus e2e / release package (S8); attribution and privacy pages (S8)
- Non-functional owned here: NFR-07 (browser matrix), NFR-08 (backup job, restore drill once, RPO <= 24 h, RTO <= 8 h, uptime monitor), NFR-09 (journey in CI), NFR-12 (capacity note), NFR-14 (attribution, privacy), NFR-17 (backup as data-safety evidence), plus a ZAP baseline and `nfr.yml` run (NFR-03); NFR-20 evidence

## Scope
**In:** `backup.yml` and `ops/backup/**` (S6), restore drill record, release e2e journey, ZAP and `nfr.yml`, attribution page (INDB, IFCT 2017) and final privacy page text with processors list, footer links.
**Out:** legal review (before any public launch, G8 note), dietitian sign-off (H5, human action and G8 condition), Sentry and monitor accounts (H6b). The consent notice and privacy draft are EPIC-02. App code is never touched by the backup story.

## UX & Architecture References
- Pages: `(legal)` routes, attribution (no SCR id). Components: C03, C07, `backup.yml` and `ops/backup/**` (architecture sections 9.2, 9.3, **9.7**)

## Stories (ordered, candidates)
STORY-13.01 and 13.02 keep their IDs (referenced by architecture v1.0.1); the backup enabler is added as STORY-13.03 and runs first in time.

| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 3 | **STORY-13.03 Daily encrypted backup job and restore tooling (enabler, 0.5)** | `backup.yml` twice-daily `pg_dump` + `age`, artifacts kept 35 days; `ops/backup/{backup,restore,verify,restore-drill}.sh`; PR self-test on synthetic data; touches no app code | Enabler (G8 evidence), parallel lane next to the parser stories | S1 setup enabler (01.01 CI, 01.02 Prisma, Docker Compose, synthetic seed); **H6a switches it on, due Wed 6 Jan** | S6 (fallback: first slot of S7, H6a by Fri 8 Jan) |
| 1 | STORY-13.01 Attribution and privacy pages (enabler) | Source and licence text, processors, links in footer and sign-up | Enabler (compliance) | 05.01, 02.07 | S8 |
| 2 | STORY-13.02 Restore drill record, e2e release package and ZAP (enabler) | Drill record from the H6c report (RPO and RTO evidence); register -> onboarding -> free-text log -> edit or delete with Undo -> export passes in CI; ZAP baseline. **The backup job is no longer here** | Enabler (G8 evidence) | 13.03, H6a (at least about 10 backups by 12 Jan), H6c, all | S8 |

### STORY-13.03 acceptance criteria (from architecture section 9.7; scrum-master to copy into Jira, PO validates)
| ID | Given | When | Then |
|----|-------|------|------|
| AC-1 | a pull request that changes `ops/backup/**` or `.github/workflows/backup.yml` | the `selftest` job runs | it restores a synthetic dump made with a throwaway `age` key into a second database and `verify.sh` passes; the job fails on any row-count or latest-migration mismatch |
| AC-2 (negative) | `BACKUP_ENABLED` is not `true` | a scheduled run starts | the `backup` job is skipped: no failure mail and no minutes used |
| AC-3 | the secret and variables are set | the workflow is dispatched | an artifact `backup-<UTC timestamp>` holds only the encrypted dump and the manifest, retention 35 days; no plaintext dump or connection string appears in the artifact or the logs |
| AC-4 (negative) | an empty or truncated dump, or an unreachable database | `backup.sh` runs | the job fails (the `pg_restore --list` check must show `_prisma_migrations`) and GitHub's failure mail goes to the account that last changed the schedule |
| AC-5 | Windows Git Bash with only Docker and `gh` installed | `restore-drill.sh --key <file>` runs | it downloads the latest successful backup, restores it in a scratch container, runs `verify.sh`, writes the report (backup time and age, gaps between the last 14 runs, step durations, PASS or FAIL) and removes the container and decrypted data |
| AC-6 | the workflow file | read by reviewer-security | `permissions: contents: read`; actions pinned to commit SHAs; `BACKUP_DATABASE_URL` is referenced only in the `backup` job; no step prints it |

Note on dependencies: AC-3 and AC-5 can only be proven against Neon after H6a; the story gate rests on the self-test and Docker Compose runs (architecture section 9.7, "Testable before H6"). Agents hold no Neon credentials (D-002).

## Epic Acceptance Criteria
- [ ] EAC-1: Given the latest scheduled backup (source: the H6c restore-drill report), when restored to a scratch database, then the drill record shows RPO <= 24 h (largest gap between the last 14 successful runs <= 24 h) and RTO <= 8 h and is stored for G8.
- [ ] EAC-2: Given a clean build, then the v1.0 journey passes in CI on Chromium, with WebKit and Firefox runs for NFR-07.
- [ ] EAC-3: Given the attribution page, then INDB and IFCT 2017 are named with their terms and every reference food shows its source (NFR-14).
- [ ] EAC-4: Given ZAP baseline and dependency scans, then ZAP reports 0 High and the dependency scan and SAST show 0 open High/Critical findings at G8 (NFR-03).
- [ ] EAC-5: Restore drill and ZAP stay in S8 so S9 is free for its four FRs (architecture section 15).
- [ ] EAC-6: Given STORY-13.03 is merged, then the backup job is built in S6 and switched on by H6a by Wed 6 Jan, so about 10 scheduled backups exist when S8 starts (Tue 12 Jan) and the drill (H6c, 12 or 13 Jan) has a retry until 15 Jan.

## Dependencies & Risks
Human actions (architecture v1.0.1 section 9.5 and 9.7; RISK-008): **H6a** backup role, secret, variables and key pair by **Wed 6 Jan** (ask with the S5 review on 1 Jan); **H6b** Sentry, monitor and alert test by Wed 13 Jan; **H6c** restore drill on Tue 12 or Wed 13 Jan (retry until Fri 15 Jan). H4 evidence for the attribution text, H5 dietitian sign-off before 19 Jan (RISK-012).
Load: S6 goes from 9.5 to 10 stories (at the cap; fallback first slot of S7, which goes 9.5 to 10 and moves H6a to Fri 8 Jan). S8 keeps 9 stories (13.01 and 13.02 as before). Total about 81 stories, enabler stories 9.
Risks: the Neon grants and the real key pair cannot be exercised before H6a, so a mistake shows up in S7 where there is time to fix it. Loss of the private key makes backups unreadable: two copies (Santhosh, H6a) and the drill proves it.
