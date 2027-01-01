# Nutrelia

Nutrition diary web app (Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL via Prisma).
Requirements, architecture and the backlog live in [`docs/`](docs/); the delivery rules are in [`CLAUDE.md`](CLAUDE.md).

## Getting started

Requires Node.js 24 LTS and Docker (for the local PostgreSQL 17).

```bash
npm ci                      # install exact locked versions; postinstall generates the Prisma client; installs the Husky hook
cp .env.example .env.local  # then fill in the values (see Database below); names only are tracked
npm run db:up               # local PostgreSQL 17 in Docker, waits until it is ready
npm run db:deploy           # apply the committed migrations
npm run db:seed             # synthetic seed data (safe to repeat)
npm run dev                 # http://localhost:3000, health check at /api/health
```

The server refuses to start when a required variable is missing or malformed. The error names the
variable, never its value (`src/server/config/env.ts`, checked at boot from `src/instrumentation.ts`).

## Database

The local database is the `db` service in `docker-compose.yml`: PostgreSQL 17 on `127.0.0.1:55432`, user, password
and database `nutrelia` / `nutrelia_local_only` / `nutrelia` (a local-only dummy). Put these in `.env.local`:

```bash
APP_ENV=local
EMAIL_TRANSPORT=outbox
DATABASE_URL=postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia
DATABASE_URL_UNPOOLED=postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia
SHADOW_DATABASE_URL=postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia_shadow
# Fill in at least 32 random characters, one per environment (openssl rand -hex 32). Left empty,
# blank, or made of one repeated character, the server refuses to start. Never commit a real value.
BETTER_AUTH_SECRET=
# Keys the sign-in and sign-up throttle (NUT-97): another random value of 32 or more characters,
# never equal to BETTER_AUTH_SECRET.
RATE_LIMIT_HMAC_SECRET=
```

| Command              | What it does                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------- |
| `npm run db:up`      | Starts the database and waits for it (also creates the disposable `nutrelia_shadow` database) |
| `npm run db:down`    | Stops it; the data stays. `docker compose down -v` also deletes the data                      |
| `npm run db:migrate` | `prisma migrate dev`: create and apply a migration after a schema change                      |
| `npm run db:deploy`  | `prisma migrate deploy`: apply the committed migrations (what the preview build does)         |
| `npm run db:seed`    | Runs `prisma/seed/index.ts`. Synthetic data only, idempotent. Needs `APP_ENV` (see below)     |
| `npm run db:drift`   | Fails when `schema.prisma` and the migrations disagree (exit 2). Needs `SHADOW_DATABASE_URL`  |

Rules (architecture section 5.3): schema changes go through Prisma Migrate only, never by hand. Migrations follow
expand then contract, and a merged migration is never edited. The runtime uses the pooled `DATABASE_URL` through
`@prisma/adapter-pg`; migrations and the seed use `DATABASE_URL_UNPOOLED`. Seeds, fixtures and factories are synthetic and
use `example.test` addresses; a test fails on any other email domain. If the shadow database is missing (an older volume),
create it once with `docker exec nutrelia-db createdb -U nutrelia nutrelia_shadow`.

## Email

`EMAIL_TRANSPORT` picks how the app sends email (`src/server/email`, architecture section 4 C14):

- `outbox` (the default for local, CI and the preview until Resend is set up): each message is stored in the
  `email_outbox` table and nothing leaves the app. Open `http://localhost:3000/dev/outbox` to read the messages and
  click their links. The page lists the newest 100.
- `resend`: sends through Resend and needs `RESEND_API_KEY` and `EMAIL_FROM` (`Nutrelia <onboarding@resend.dev>` until a
  domain is verified). The app refuses to start without them. `/dev/outbox` is closed (404) unless `APP_ENV=preview`,
  where every message is also copied to the outbox so testers can open links sent to made-up addresses.

Messages are checked before any transport sees them: one plain recipient address, a one-line subject, and a body of
at most 20,000 characters. A caller may add an `idempotencyKey` (one value per logical message) so that Resend delivers a message it receives
twice only once. It must be an opaque, non-secret id such as `verify/<SHA-256 of token>`, never the token value, an email
address or other personal data.

Every message written to the outbox also purges rows older than 7 days (`deleteOutboxOlderThan(7)`, called from
`src/server/services/email.ts` after the insert; there is no scheduler), and `/dev/outbox` never lists a row older than
7 days. A failed purge is logged as one fixed line and never fails the send. The purge uses the query builder, which is
correct only because every database session is UTC (C41): never change a session's time zone.

**The preview holds test data only (C45).** On `APP_ENV=preview` a message to a real-looking address is dropped (no send,
no row, a typed `VALIDATION` failure) and the register form accepts only test addresses: `example.com`, `.net` and
`.org` (and subdomains), any domain under `.test`, `.example`, `.invalid` or `.localhost`, and Resend's test
sinks (`delivered`, `bounced`, `complained` or `suppressed`, with an optional `+label`, at `resend.dev`). With
`EMAIL_TRANSPORT=resend` only the Resend sinks are sent through Resend; a reserved domain goes to the outbox alone.
**Never set `RESEND_DEBUG` or `RESEND_BASE_URL` on the preview** (SEC-05): they redirect or log provider traffic.

### Developer pages key (`DEV_PAGES_KEY`, C46)

Every `/dev/*` route (`/dev/outbox`, `/dev/components`, and any future one) is guarded in `src/proxy.ts` by HTTP Basic:
the user name is ignored and the password is `DEV_PAGES_KEY`. The variable is **required on the preview** (at least 43
characters, `openssl rand -base64 32`; the build and the boot refuse a preview without it) and optional on `local` and
`ci`, where leaving it unset keeps the pages open as before. Without the key, or with a wrong one, the answer is an
empty `401` with a Basic challenge (it carries an `x-request-id` like every response). Never commit a real key or print it.

`/dev/fail` is the deliberate failure for the alert test (NFR-13): it throws `DEV_FAIL_PROBE`, answers `500` with the
error page, sends the event to Sentry (when `SENTRY_DSN` is set) and logs one `request.failed` line with the request ID.
Like `/dev/components` it exists on `local`, `ci` and `preview` only.

Two probe routes (architecture section 6), both public and uncached:

- `GET /api/live` answers `200 { "status": "ok" }` and never touches the database. Point uptime monitors and any
  other scheduled caller here.
- `GET /api/health` is the deep check: it runs `SELECT 1` and answers `200 { "status": "ok", "db": "ok" }` or
  `503 { "status": "error", "db": "down" }`, with no other data. It is for people, QA, CI and incident checks, and
  must **never be monitored, polled or scheduled**: Neon suspends compute after 5 minutes idle, so a poll every few
  minutes keeps the database awake around the clock and uses up the free compute allowance.

### Seed and the demo accounts

The seed refuses to start unless `APP_ENV` is exactly `local`, `ci` or `preview` and the `vercel-build` guard
(`VERCEL_ENV`, `VERCEL_TARGET_ENV`) allows the run; otherwise it exits 1 before it opens any database connection and
writes nothing. It then creates two demo accounts, `demo_one` and `demo_two` (emails `demo1@example.test` and
`demo2@example.test`, email marked verified), both with the password in `PREVIEW_DEMO_PASSWORD`. Set that variable in
the Vercel **Preview** environment, never in a committed file. Generate it in a password manager: 16 to 128 characters
with a letter and a number, used nowhere else (the seed refuses a weaker value, because the demo IDs are public and
there is no log-in throttle until AUTH-06). If it is missing: on `local` and `ci` the demo accounts are
skipped with one notice (so CI needs no secret); on `preview` the seed fails and names the variable. A second run changes
nothing; if the password changed, only the demo accounts' password hash is replaced. A real user who already holds one of
the two User IDs or emails is never touched (the seed prints `demo account skipped` and carries on). The password is never
printed.

### Preview build (`vercel-build`)

Vercel installs (`npm install` runs `postinstall`, which generates the Prisma client; never install with
`--ignore-scripts`), then runs `npm run vercel-build` (`scripts/vercel-build.ts`). It refuses `VERCEL_ENV=production`,
`VERCEL_TARGET_ENV=production`, unknown values of either, and a Vercel build (`VERCEL=1`) with no `VERCEL_ENV`. It then
checks the environment with the same schema the app uses and runs `prisma migrate deploy`, `prisma db seed` and
`next build`. It reads only the process environment, as on Vercel: export the variables to run it locally.
`vercel.json` sets the function region to `sin1` (Singapore, next to the Neon database).

The Prisma CLI gives a new connection 5 seconds. If a build fails on a database that was suspended, add
`connect_timeout=15` to `DATABASE_URL_UNPOOLED` in the Vercel project (for example `...?sslmode=require&connect_timeout=15`)
and redeploy.

## Error tracking (Sentry) and request IDs

The server reports errors to Sentry (`@sentry/nextjs`, Node.js runtime only; architecture section 8 "Sentry contract").
The one `init` is `src/sentry.server.config.ts`; it sends no personal data, and `src/server/log/sentry-scrub.ts` rebuilds every
event from an allow-list (free text becomes `REDACTED`).

- `SENTRY_DSN` is the only Sentry setting. It is optional and must be an `https` URL. With no DSN there is no `init`, nothing is
  sent, and the app serves normally (local, CI and tests have none). Set it by hand in the Vercel Preview environment; never
  commit a real one.
- Every other variable that starts with `SENTRY_` or `NEXT_PUBLIC_SENTRY_` (any case, even an empty one, for example
  `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_SPOTLIGHT`) is **refused**: `npm run vercel-build` fails and the
  server does not boot, with an error that names the variable and never its value. Do not install Vercel's Sentry
  integration, because it adds such variables. The refusal is how the environment is kept from widening what is sent.
- Every response carries an `x-request-id` header, and every log line written while serving it carries the same `requestId`. The
  app **always generates** the ID (`crypto.randomUUID()`): a `x-request-id` or `x-vercel-id` sent by a client is never
  trusted or echoed. The ID is never shown on a page.
- Server log lines are one JSON object each (`src/server/log/log-event.ts`) with fixed fields only: `code`, `reason`, `status`,
  `key_type` and the request ID. Event names come from `AUTH_EVENTS` and `OPS_EVENTS` (`src/server/log/`), which match the
  catalogue in architecture section 9.3.

## Commands (the quality loop)

| Command                  | What it does                                                                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx prettier --check .` | Formatting check                                                                                                                                      |
| `npm run lint`           | ESLint, then Prettier check                                                                                                                           |
| `npx tsc --noEmit`       | Type check (strict)                                                                                                                                   |
| `npm test`               | Vitest unit and integration tests (integration needs `npm run db:up`) with the coverage gate (>= 80% lines per file in `src/lib/**`)                  |
| `npm run build`          | `prisma generate && next build`                                                                                                                       |
| `npm run test:e2e`       | Playwright against `next start` (run `npm run build` first, database up and migrated); Chromium only. `E2E_ALL_BROWSERS=true` adds Firefox and WebKit |
| `npm run format`         | Prettier write                                                                                                                                        |

A Husky pre-commit hook runs Prettier and ESLint on staged files (lint-staged).

## Layout

```
src/app            Next.js routes and pages (Server Components by default)
src/actions        Server Actions (thin: auth guard, Zod, service, Result)
src/components     ui/ (shadcn/ui, CLI-generated) and one folder per feature
src/lib            Pure domain code, no I/O, shared with the browser (coverage gate)
src/server         Server-only code: config/env.ts, db.ts, services, repositories (import "server-only")
src/config         Constants and feature flags
src/messages       en.json: every user-visible string
src/proxy.ts       Per-request CSP nonce and security headers
prisma/            schema.prisma, migrations/, seed/ (models arrive with the stories that need them)
scripts/           vercel-build.ts (guard, migrate, seed, build for the preview)
e2e/               Playwright specs
tests/             integration/ (real PostgreSQL, no mocks), fixtures/, factories/, acceptance/, stubs/
```

Layering is enforced by ESLint (`import/no-restricted-paths`): `lib` imports nothing from `server`,
`app`, `components` or `actions`; `components` never import `server/repositories`; only `server/services`
call `server/repositories`. User-visible strings in `src/app` and `src/components` must come from
`src/messages/en.json` (`i18next/no-literal-string`).

## Adding a screen to the matrix

Every screen is checked at four widths and for accessibility by six Playwright specs that read one list,
`e2e/routes.ts`. **Adding a row to `ROUTES` is the only change a new screen needs.** The specs, run by the CI
`e2e` job (Chromium on pull requests, all three browsers on pushes to `master`), then cover it with:

| Spec                      | What it checks for the row                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `viewport-matrix.spec.ts` | no sideways scroll (`scrollWidth <= clientWidth` on `<html>`) at 360, 767, 768, 1023, 1024 and 1440 px                   |
| `a11y.spec.ts`            | axe finds no serious or critical violation at 360 and 1440 px, in light and dark                                         |
| `keyboard.spec.ts`        | Tab reaches every control in DOM order with a visible focus ring, the skip link is first, Enter and Esc behave as native |
| `reduced-motion.spec.ts`  | with `prefers-reduced-motion: reduce` no element computes an animation or a transition, and scrolling is not smooth      |
| `signed-out.spec.ts`      | every `auth: true` row answers a guest with 307 to `/login?next=<path>` (SEC-02)                                         |
| `required-fields.spec.ts` | rows with `requiredFields`: `aria-required` on each input and the all-required line (see "Rules for every form")         |

A row has this shape (all fields are documented in `e2e/routes.ts`):

```ts
{ name: "Register", path: "/register", auth: false, mainTabOrder: ["User ID", "Email", "Date of birth", "Password", "Show password", "Create account", "Log in"] }
{ name: "Diary", path: "/diary/2026-11-18", auth: true, mainTabOrder: [] }
{ name: "Not found", path: "/no-such-page", auth: true, status: 404, mainTabOrder: ["Back to Diary"] }
```

- `name` and `path` are unique (a Vitest test checks the list). Give a dynamic route a concrete value, such as a fixed date.
- `auth: true` opens the page in the project's default context, which carries the session that `e2e/global-setup.ts` saves to the git-ignored `playwright/.auth/` folder after registering a synthetic user through the form, marking its address verified in the database and logging in (no real account, no committed credential). `auth: false` opens it in a clean context with no cookies, which is also what a signed-in-only redirect needs. Every `auth: true` row is also opened as a guest by `e2e/signed-out.spec.ts`, which expects a 307 to `/login?next=<path>`: a signed-in screen that forgets its session guard fails there by name.
- Every spec first checks the HTTP status (`status`, default 200) and the path the browser ends on (`finalPath`, default `path`),
  so a typo, a 404 or a redirect to Log in fails with the row's name instead of being measured as if it were the page.
- `mainTabOrder` pins the order of the controls inside `<main>`, so the keyboard check compares the page with a list written by a person and not only with itself. Each entry is the control's `aria-label`, else the text of its `<label>`, else its visible text (the helper does not compute the full accessible name). Use `[]` for a page with no control of its own. A status of 3xx is rejected: the browser follows redirects, so describe one with `finalPath`.
- `requiredFields` (and `allFieldsRequired` for a form with no optional field) lists the form's required inputs by label; it feeds the form rule below.

### Rules for every form

These two rules come from UX spec section 4.5 (C58). A new form follows both.

1. **Required fields (R-1).** Each required input exposes `aria-required="true"` (not native `required`: the forms are `noValidate`), and a form whose fields are all required says so once, in a plain visible line "All fields are required." above its first field, inside the form, that is not a live region. `required-fields.spec.ts` checks every row that has `requiredFields` (one test for the inputs, one for the line) and proves with fixtures that it can fail. **A new form meets R-1 from the start.** Register and Log in meet R-1 since NUT-107 (the line) and NUT-108 (`aria-required`), condition C60. The spec has no expected-failure marker and no skip keyed on a path, and none may be added without a master ruling (D-035); `tests/e2e-harness/routes.test.ts` pins that. In the UI, `AuthTextField` and `PasswordField` take a `required` prop (default true) that sets `aria-required="true"` on the input, and `AllFieldsRequired` renders the line from `Auth.allFieldsRequired` in `src/messages/en.json`. A form that mixes required and optional fields shows no line and no asterisk: each optional label ends with "(optional)" and each required input still carries `aria-required="true"`. The line check rejects text that only a screen reader gets (a box of 1 px or less, or clipped), so an `sr-only` line fails it.
2. **Keeping focus on press (R-2).** Use `keepFocusOnPress` (`src/components/auth/keep-focus-on-press.ts`) only on a button or link that sits below a field whose message appears on blur, and only through that helper. Never on an input, select, checkbox, tab or menu item: they need focus to work. A new form first asks whether its messages can move a target; if not, it does not use the helper. The held-press tests are the standing check for any form that shows messages on blur: `nut-17-qa-pointer-shift-links.spec.ts` (DEF-021), `nut-18-login.spec.ts` (DEF-019) and `nut-19-age-gate.spec.ts` (DEF-019, DEF-021). Do not remove or weaken them.

To run the specs locally, build and start the database first, then run them for the row:

```bash
npm run build
npx playwright test viewport-matrix a11y keyboard reduced-motion -g "Register"
```

A failure names the row and width, for example `AC-1 matrix: Register ... Register at 360 px has no sideways scroll`.
The axe failures list every rule (`button-name (critical): ...`) with the selector and markup of each node; the full axe
result of each scan is attached to the test report. Helpers live in `e2e/support/` (`registry`, `overflow`, `axe`, `theme`,
`keyboard`, `motion`, `forms`, `guest`, `viewports`); do not copy their code into a spec, and never silence a violation with
`disableRules`, `exclude` or a test marker.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests and on pushes to `master` (skipped for `docs/**`-only changes;
a newer push cancels the older run):

1. `quality`: `npm ci` (its `postinstall` generates the Prisma client, so every run proves a clean checkout builds), Prettier, ESLint, `tsc`, migration drift check, unit and integration tests
   (PostgreSQL 17 service container) with coverage gate, build.
2. `e2e` (after `quality`): `npm run vercel-build` (the real preview chain: guard, migrate, seed, `next build`) against
   the service container, then Playwright against `next start`. The job is sharded per browser so each job stays inside the
   CI time budget as the tests grow (architecture section 9.2 "CI time budget"): a pull request runs 2 e2e jobs (Chromium
   shards 1/2 and 2/2); a push to `master` runs 9 in parallel (Chromium 1/2 to 2/2, WebKit 1/3 to 3/3, Firefox 1/4 to 4/4).
3. `security`: Gitleaks, `npm audit --audit-level=high`, Semgrep.

CI never depends on the hosted preview, and no Vercel or Neon secret exists in this repository.

## Security headers

`src/proxy.ts` sets an enforced, nonce-based Content-Security-Policy and the other security headers on every
page response, including 404s. The root layout renders per request so the nonce reaches Next.js scripts.
No third-party origin appears in the policy (NFR-04). Later stories keep the Playwright header checks green.
