# ADR-001: Next.js modular monolith on Vercel, PostgreSQL on Neon via Prisma

| Field | Value |
|-------|-------|
| Status | Accepted |
| Date | 2026-12-03 |
| Deciders | solution-architect (stack set by the delivery lead in `CLAUDE.md` §1; hosting by D-002) |
| Related | NFR-01, NFR-08, NFR-11, NFR-12, NFR-19, NFR-20; D-002; RISK-003, RISK-008 |

## Context
Greenfield, one developer agent, 8 five-day sprints to 15 Jan 2027, every sprint a vertical slice on a
hosted preview (D-001, D-002). `CLAUDE.md` §1 fixes TypeScript, Node 24 LTS, Next.js App Router,
Tailwind + shadcn/ui, PostgreSQL on Neon via Prisma. Lowest-cost hosting is a constraint. The open
choices are the deployment shape, the Prisma connection mode, the region and the environment topology.

Free-tier facts checked on 2026-12-03 (sources in architecture.md §9.4): Neon Free gives 1 GB storage,
100 CU-hours and 5 GB egress per project per month, scale-to-zero after 5 min (cannot be disabled),
6 h restore window; exceeding compute or egress **suspends compute until the next month**. Vercel Hobby
gives 4 h Active CPU, 360 GB-h memory, 1 M invocations, 300 s max duration, daily-only cron, 1 h of runtime
logs, no log drains, and is for personal, non-commercial use.

## Decision Drivers
- Time to market: one codebase, one deployable, one language (NFR-19).
- NFR-01 / NFR-11 latency from India: app and database in the same region, one DB round trip per request.
- Cost $0 until usage needs more (NFR-12), with explicit upgrade triggers.
- Agents never deploy (D-002): deployment must come from Santhosh's Git integration, not from CI.

## Considered Options
### Option A — Next.js modular monolith on Vercel + Neon (chosen)
- Pros: matches the mandated stack; RSC pages, Server Actions and route handlers in one app; Vercel Git
  integration gives a preview URL per branch with no agent involvement; Neon branches give an isolated preview DB.
- Cons: free-tier ceilings (compute suspension, daily cron, short logs); scale-to-zero cold start (~0.5–1 s).
- Cost / effort: $0 now; Neon Launch (~$15/month) and Vercel Pro ($20/month) at the triggers in architecture.md §9.4.

### Option B — Separate API service (Node/Fastify) + Next.js front end
- Pros: clearer API boundary for future native apps.
- Cons: two deployables, CORS/auth across origins, double the CI and preview setup; no v1 requirement needs it (native apps are Won't).
- Cost / effort: +1–2 enabler stories, a second free host.

### Option C — Single VPS / container host (e.g. a small VM with Docker Compose)
- Pros: no cold starts, no platform limits.
- Cons: someone must patch and operate it; no per-branch previews; contradicts D-002.

## Decision
Build one Next.js (App Router) application, layered internally (architecture.md §10), deployed by
Santhosh's Vercel Git integration, with PostgreSQL on Neon accessed through Prisma ORM 7 using the
`@prisma/adapter-pg` driver adapter over Neon's **pooled** connection string (`DATABASE_URL`) at runtime and
the **direct** string (`DATABASE_URL_UNPOOLED`) for migrations. App functions and the database run in the same
region: Neon AWS Singapore `ap-southeast-1`, Vercel functions `sin1` (set in the repo's `vercel.json` `regions`).

Environment topology for v1.0 (revised 2026-12-03 to match Santhosh's setup guide; no public launch before G8
and the OQ-05 legal review):
- **Fork deployment.** The team works only in `sankumar76/Nutrelia-App`. Santhosh's fork
  `sanprojects76/Nutrelia-App` is the repo connected to the Vercel project `nutrelia` (Next.js preset, root `./`).
  Agents never push to or change the fork. Santhosh presses **Sync fork** when a sprint's review package is ready.
- **Production branch = `release`** (rev 5, D-079): `release` exists on the fork at `23556ab`, locked. It is never
  pushed to, synced, merged into, renamed, deleted or Promoted, and it is not built READY in Production until G8 GO
  and the delivery lead's approval. So every build of the fork's `master` is a **Preview** deployment and no
  production deployment happens in v1.0 (architecture.md A-ARCH-07).
- **Database:** `nutrelia-preview` (Singapore) created through Vercel's **native Neon integration**, connected
  to the **Preview environment only** (rev 4, D-083 SEC-07). Synthetic data only (NFR-20, D-005). The integration
  creates one Neon branch per **Git branch** (`preview/<git-branch>`) from the default branch and reuses it for
  later deployments of that branch, so the fork's `master` previews share one branch, `preview/master`, whose
  data carries over from sprint to sprint. The default branch stays empty or synthetic because it is the parent.
- **Migrations and seed run in the Vercel build** through the `vercel-build` script in `package.json`
  (Vercel runs it instead of `build`): `prisma migrate deploy` (using `DATABASE_URL_UNPOOLED`) → idempotent
  synthetic seed → `next build`. The script fails the build if `VERCEL_ENV=production` or any unknown value, and
  runs the chain for `preview`, `development` and unset (local, CI), as a guard against misconfiguration. It validates
  the runtime env schema before touching the database, so a bad Preview env fails the deploy (rev 3; exact rules in
  architecture.md §9.2 "`vercel-build` rules").
- CI never depends on the hosted preview: lint, tests, e2e, Lighthouse, k6 and ZAP run in GitHub Actions against a
  local production build with an ephemeral Postgres service container (architecture.md §9.2).
- A production database, domain and verified email domain are set up by Santhosh at launch (after G8).
  Nothing in code changes.

## Consequences
- Positive: one deployable, zero cost, previews with no agent access to hosting, migrations applied by the human-owned build.
- Negative / trade-offs accepted: cold starts after 5 min idle are excluded from NFR-01/NFR-11 and tracked
  separately (≤ 3 s, coding standards §7); **no keep-warm pinger** (it would burn ~180 CU-h/month, above the free
  100 CU-h); daily-only cron; 1 h logs (errors go to Sentry, architecture.md §9.3); Hobby is non-commercial.
- Negative (fork flow): only the fork's `master` reaches Vercel, so each sprint's increment must be merged to
  `sankumar76` `master` before the review. A preview synced later can also contain stories merged after the sprint
  ended; the review package names the `master` commit it describes. NFR measurements run against a local build,
  not the hosted preview (accepted; in-region DB latency is a few ms).
- Follow-up actions: Santhosh completes the setup actions (architecture.md §9.5) by 10 Dec (email provider by
  15 Dec). The OQ-04 answer decides Vercel Pro before any commercial launch (Santhosh). Santhosh checks the Neon
  usage page at each sprint review against the triggers.

## Verification
CI `nfr.yml` against a local production build: Lighthouse with simulated 4G throttling (Diary LCP ≤ 2.0 s, NFR-01)
and k6 search at 20,000 rows / 20 VUs (p95 ≤ 300 ms). Server-timing assertions for parse + match (NFR-11). At each
review, Santhosh confirms that the synced preview opens on phone and laptop (NFR-20). Review this ADR at the first
trigger or at launch planning, whichever comes first.

## Revision history
- 2026-12-03 rev 2: aligned with Santhosh's setup guide (fork `sanprojects76/Nutrelia-App`, production branch
  `release`, native Neon integration with `DATABASE_URL` / `DATABASE_URL_UNPOOLED`, Preview + Development only).
  Removed the `sprint/*` builds and the automation bypass secret.
- 2026-12-04 rev 3 (NUT-12 OQ-1, NUT-11 QLT-11): the `VERCEL_ENV` rule is an allow-list (`preview`, `development`,
  unset run; `production` and unknown values refuse), replacing "migrations only when `VERCEL_ENV=preview`", which
  disagreed with NUT-12 AC-3 for `development` and unset. `vercel-build` now validates the env schema before migrating.
  Decision unchanged otherwise.
- 2026-12-24 rev 4 (D-083 C117, SEC-07; architecture.md v1.0.42): **record correction.** The Neon connection was
  never "Preview + Development only" as rev 2 recorded: it was scoped **Production and Preview from setup** (the
  Vercel-managed Neon integration's default, kept at action 2) **until 2026-12-27**, the day Santhosh's untick of
  Production on the connection was reported (D-083 Part 1, C114; QA recorded the step 8 Pass that day). **Design scope narrowed to Preview only:** Development is removed, because agents and local development
  never use the Development variables (local development uses Docker Postgres). Production builds in that period are
  cancelled by the Ignored Build Step or refused by the `vercel-build` guard before the environment is parsed (D-076,
  D-077); D-083 Part 5 (C115) checks, value-free, that no build ever migrated the default branch. Decision unchanged
  otherwise.
- 2026-12-27 rev 5 (architecture.md v1.0.43): the rev 4 date is filled (2026-12-27). The Production branch line now
  follows D-079: `release` exists on the fork at `23556ab`, locked, replacing "a branch that is never created", which
  D-079 (1) found wrong in fact (Vercel refuses a Production branch that does not exist). Decision unchanged.
