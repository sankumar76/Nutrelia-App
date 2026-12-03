# Nutrelia

Nutrition diary web app (Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL via Prisma).
Requirements, architecture and the backlog live in [`docs/`](docs/); the delivery rules are in [`CLAUDE.md`](CLAUDE.md).

## Getting started

Requires Node.js 24 LTS.

```bash
npm ci                      # install exact locked versions (also installs the Husky pre-commit hook)
cp .env.example .env.local  # then fill in the values; names only are tracked
npm run dev                 # http://localhost:3000
```

The server refuses to start when a required variable is missing or malformed. The error names the
variable, never its value (`src/server/config/env.ts`, checked at boot from `src/instrumentation.ts`).

## Commands (the quality loop)

| Command                  | What it does                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `npx prettier --check .` | Formatting check                                                                                                            |
| `npm run lint`           | ESLint, then Prettier check                                                                                                 |
| `npx tsc --noEmit`       | Type check (strict)                                                                                                         |
| `npm test`               | Vitest unit tests with the coverage gate (>= 80% lines per file in `src/lib/**`)                                            |
| `npm run build`          | `prisma generate && next build`                                                                                             |
| `npm run test:e2e`       | Playwright against `next start` (run `npm run build` first); Chromium only. `E2E_ALL_BROWSERS=true` adds Firefox and WebKit |
| `npm run format`         | Prettier write                                                                                                              |

A Husky pre-commit hook runs Prettier and ESLint on staged files (lint-staged).

## Layout

```
src/app            Next.js routes and pages (Server Components by default)
src/actions        Server Actions (thin: auth guard, Zod, service, Result)
src/components     ui/ (shadcn/ui, CLI-generated) and one folder per feature
src/lib            Pure domain code, no I/O, shared with the browser (coverage gate)
src/server         Server-only code: config/env.ts, services, repositories (import "server-only")
src/config         Constants and feature flags
src/messages       en.json: every user-visible string
src/proxy.ts       Per-request CSP nonce and security headers
prisma/            Schema (models and migrations arrive with STORY-01.02)
e2e/               Playwright specs
tests/             Integration tests, fixtures, test stubs
```

Layering is enforced by ESLint (`import/no-restricted-paths`): `lib` imports nothing from `server`,
`app`, `components` or `actions`; `components` never import `server/repositories`; only `server/services`
call `server/repositories`. User-visible strings in `src/app` and `src/components` must come from
`src/messages/en.json` (`i18next/no-literal-string`).

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests and on pushes to `master` (skipped for `docs/**`-only changes;
a newer push cancels the older run):

1. `quality`: `npm ci`, `prisma generate`, Prettier, ESLint, `tsc`, unit tests with coverage gate, build.
2. `e2e` (after `quality`): Playwright against `next start`.
3. `security`: Gitleaks, `npm audit --audit-level=high`, Semgrep.

CI never depends on the hosted preview, and no Vercel or Neon secret exists in this repository.

## Security headers

`src/proxy.ts` sets an enforced, nonce-based Content-Security-Policy and the other security headers on every
page response, including 404s. The root layout renders per request so the nonce reaches Next.js scripts.
No third-party origin appears in the policy (NFR-04). Later stories keep the Playwright header checks green.
