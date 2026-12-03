# EPIC-13: Release readiness (v1.0 enablers)

| Field | Value |
|-------|-------|
| Owner | product-owner |
| Release | v1.0 (S8); PWA-01 and PWA-02 are v1.1 |
| Priority | 9 (enabler; RICE 2.00) |
| Status | Draft |

## Goal & User Value
Santhosh can trust v1.0: backups restore, the main journey passes end to end, and users can read who supplied the food data and how their data is handled. This epic has no FR; both stories are explicit enablers because G8 evidence (NFR-08, NFR-09, NFR-14) cannot be produced by a user-facing story.

## Requirements Covered
- Functional: none in v1.0 (PWA-01/02 v1.1)
- Enablers (2): restore drill and e2e / release package; attribution and privacy pages
- Non-functional owned here: NFR-07 (browser matrix), NFR-08 (restore drill once, RPO ≤ 24 h, RTO ≤ 8 h, uptime monitor), NFR-09 (journey in CI), NFR-12 (capacity note), NFR-14 (attribution, privacy), plus a ZAP baseline and `nfr.yml` run (NFR-03); NFR-20 evidence

## Scope
**In:** restore drill record, release e2e journey, ZAP and `nfr.yml`, attribution page (INDB, IFCT 2017) and final privacy page text with processors list, footer links.
**Out:** legal review (before any public launch, G8 note), dietitian sign-off (H5, human action and G8 condition), Sentry and monitor accounts (H6). The consent notice and privacy draft are EPIC-02.

## UX & Architecture References
- Pages: `(legal)` routes, attribution (no SCR id). Components: C03, C07, `backup.yml` (architecture §9.2, §9.3)

## Stories (ordered, candidates)
| # | Candidate | Intent | Pattern | Depends on | Sprint |
|---|-----------|--------|---------|------------|--------|
| 1 | STORY-13.01 Attribution and privacy pages (enabler) | Source and licence text, processors, links in footer and sign-up | Enabler (compliance) | 05.01, 02.07 | S8 |
| 2 | STORY-13.02 Backup job, restore drill and e2e release package (enabler) | Daily backup workflow (`backup.yml`, first run needs H6), restore drill with record; register → onboarding → free-text log → edit or delete with Undo → export passes in CI; ZAP baseline | Enabler (G8 evidence); size to be confirmed by architect (consistency report F-04) | H6, all | S8 |

## Epic Acceptance Criteria
- [ ] EAC-1: Given the latest backup, when restored to a scratch database, then the drill record shows RPO ≤ 24 h and RTO ≤ 8 h and is stored for G8.
- [ ] EAC-2: Given a clean build, then the v1.0 journey passes in CI on Chromium, with WebKit and Firefox runs for NFR-07.
- [ ] EAC-3: Given the attribution page, then INDB and IFCT 2017 are named with their terms and every reference food shows its source (NFR-14).
- [ ] EAC-4: Given ZAP baseline and dependency scans, then ZAP reports 0 High and the dependency scan and SAST show 0 open High/Critical findings at G8 (NFR-03).
- [ ] EAC-5: Restore drill and ZAP stay in S8 so S9 is free for its four FRs (architecture §15).

## Dependencies & Risks
H6 by 13 Jan (RISK-008), H4 evidence for the attribution text, H5 dietitian sign-off before 19 Jan (RISK-012). S8 has 9 stories; this epic adds 2.
