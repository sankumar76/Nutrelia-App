# Review Report — NUT-225 (DEF-044) — Security

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 1 |
| Base…branch | `origin/master...origin/fix/NUT-225-outbox-spec-isolation` (PR #152) |
| Commit reviewed | `61b607308ca238f911ab2e55c677898fadbf4f93` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The PR changes test code only, within the D-067 (2)(a) scope (`e2e/` and `tests/config/`). Both NUT-98 QA specs now create
their own migrated scratch database and point their preview server at it. A new Vitest guard limits the shared-database
outbox helpers to an allow-list. No assertion of the `/dev` gate (AC6-06, AC6-07, AC6-10, AC6-11, AC6-12, AC6-15, AC6-18,
AC6-19, SEC-03) or of the render checks (AC3-11, AC3-12) changed. The positive controls (200 with the key and the seeded
marker on the page) still run, so the "no leak" checks cannot pass on an empty or unread database. The scratch databases
come from the NUT-12 harness. That harness asserts a local host before any `CREATE`/`DROP`, uses random hex names and
quotes identifiers, so neither a hosted database nor an injected identifier is reachable. The change also takes an
unguarded `deleteMany` off two specs. One Minor gap remains, and it predates this PR: the shared helper still has no
local-host guard (SEC-01).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (pre-existing, not introduced) |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...origin/fix/NUT-225-outbox-spec-isolation`; `gh pr view 152 --json headRefOid,files` | 3 files: `e2e/nut-98-qa-dev-gate.spec.ts` (+17/-5), `e2e/nut-98-qa-dev-render.spec.ts` (+18/-5), `tests/config/e2e-outbox-isolation-guard.test.ts` (new, 70). Head `61b6073`, matching the brief. No `src/`, config, workflow or helper change |
| Assertions weakened (D-067 (2)(b)) | `git diff -U0 … -- e2e \| grep -E '^-[^-].*expect\('`; list of every `-` line | 0 `expect(` lines removed. The 10 removed lines are the `clearOutbox`/`seedOutbox` import and calls, one comment and `server.stop()`, which became `(server …)?.stop()`. Every gate and render test body is byte-identical |
| Skip / focus markers | `git diff -U0 … \| grep -E '^\+.*\b(test\|it)\.(skip\|fixme\|fail\|only)\b'` | No hits. The existing `test.skip` for non-Chromium in the gate spec is unchanged |
| Secret scan | gitleaks, trufflehog and semgrep are not installed. Ran `git diff … \| grep -nEi '(postgres(ql)?://\|password\|secret\|token\|api[_-]?key\|BEGIN .*PRIVATE\|re_…\|ghp_\|AKIA)'` and read all 95 added lines | No hits. The only literal values are the labelled e2e key constant (already on master, `e2e/support/dev-pages-key.ts`), the subject and body markers, and synthetic addresses (`example.test`, `Resend.DEV` sink, plus the existing "real-looking" `someone@gmail.com` negative fixture, unchanged) |
| New dependency | `git diff --name-only … \| grep package` | Empty. The new imports (`createScratch`, `Scratch`, `readText`, `ROOT`, `node:fs`, `node:path`) are existing repo helpers or Node built-ins |
| Dependency audit | Not run: no manifest or lockfile change | n/a. CI `security` job on `61b6073`: SUCCESS |
| Scratch DB isolation | Read `e2e/support/qa-nut13.ts` (`createScratch`) and `tests/integration/setup.ts` (`adminUrl`, `assertLocalDatabase`, `createDatabase`, `quoteIdentifier`) on the PR head | The admin URL goes through `assertLocalDatabase` (`setup.ts:67`), which accepts only localhost, 127.0.0.1 or ::1 and also checks `host`/`hostaddr` query overrides (DEF-003, X-01 tests). The name is `nutrelia_test_` plus 12 hex characters from `randomBytes(6)` (`setup.ts:98`). `CREATE`/`DROP DATABASE` use `quoteIdentifier` inside `Prisma.sql` (`setup.ts:101, 123`). Seed rows go through the Prisma client `create` (parameterised) |
| Server reads the scratch DB | `variant-server.ts:42` merge order; positive controls | The overrides spread last, so `DATABASE_URL`/`DATABASE_URL_UNPOOLED` point at the scratch DB. `gate.spec.ts:236` (`toContain(SUBJECT_MARKER)` with the key) and `render.spec.ts:94` (`SHOWN` visible) prove the server reads the scratch rows |
| CI on head | `gh pr view 152 --json statusCheckRollup` | `quality`, `security` and `e2e (chromium 1/2)` SUCCESS. `e2e (chromium 2/2)` was IN_PROGRESS when I checked; the orchestrator or QA should confirm it |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-01 | Minor (pre-existing; not introduced; non-blocking) | `e2e/support/outbox-db.ts:17`, `:27` | A04 Insecure design, CWE-693; coding-standards §5 least privilege | `withOutboxDb` connects to `process.env.DATABASE_URL` with no local-host check, and `clearOutbox` runs `deleteMany` on that database. The NUT-12 harness (`assertLocalDatabase`) guards every other destructive test path. This PR removes two of the three callers, and only the allow-listed `nut-13-dev-outbox.spec.ts` remains | Someone runs `npm run test:e2e` from a shell that has a hosted (preview/Neon) `DATABASE_URL` exported. That spec would empty `email_outbox` on the hosted database and seed synthetic rows into it. The runner gains nothing; the harm is accidental data loss. It needs a misconfigured shell, and CI uses localhost URLs | Call `assertLocalDatabase(url)` in `withOutboxDb` before connecting (snippet below). One line, inside D-067 scope (`e2e/`). It can ride with the D-067 (2)(c) follow-up issue for `nut-13-dev-outbox.spec.ts` rather than reopening this PR |
| SEC-02 | Info | `e2e/nut-98-qa-dev-gate.spec.ts:29-49`, `e2e/nut-98-qa-dev-render.spec.ts:25-53` | A03 / A04 | Praise: the change moves both specs from an unguarded shared database onto the guarded harness. No input from the spec or the environment reaches a SQL identifier, and every name is random, prefixed and quoted | Lowers both the race (DEF-044) and the chance of hitting a wrong database | None |
| SEC-03 | Info | `e2e/support/qa-nut13.ts:48-51`, `variant-server.ts:42-43` | A02 / A09 | The scratch URL carries the local admin credential (the docker-compose dummy, or the CI service-container value) into the child server's environment. The child runs with `stdio: "ignore"`, and `createDatabase` replaces driver errors with a message that leaves the URL out, so the credential is not logged | None. These are local-only, labelled non-secrets | None |
| SEC-04 | Info | `e2e/nut-98-qa-dev-gate.spec.ts:46-49`, `render.spec.ts:50-53` | A04 | `afterAll` kills the server without waiting for it, then `drop()` runs `DROP DATABASE … WITH (FORCE)`, which ends any connection still open. If the drop fails, a `nutrelia_test_*` database with synthetic rows only is left on the local server | No data exposure | None; housekeeping may sweep leftover `nutrelia_test_*` databases |

<details><summary>Detailed notes & code suggestions</summary>

### SEC-01
**Current** (`e2e/support/outbox-db.ts:16-18`)
```ts
export async function withOutboxDb<T>(work: (db: PrismaClient) => Promise<T>): Promise<T> {
  const url = process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });
```
**Suggested**
```ts
import { assertLocalDatabase } from "../../tests/integration/setup";
...
  const url = process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL;
  assertLocalDatabase(url); // same refusal as the integration harness; never echoes the URL
```
**Test idea for QA:** a Vitest case sets `DATABASE_URL` to a non-local host (for example
`postgresql://u:p@ep-x.example.test/db`) and expects `withOutboxDb` to throw "not local" before it connects. This
mirrors `tests/acceptance/nut-12/x-harness-safety.test.ts`.

### /dev gate assertions (D-067 (2)(b) confirmation)
Every `expect(` line in both specs is unchanged. The gate spec still checks 25 path spellings, 7 methods, 17 spoofed
header sets, the 1 KiB header limit, 40 wrong keys with no lock-out and no cookie, the uniform 401 with its security
headers, the "not /dev → not gated" paths and the image-optimizer probe (SEC-03 of NUT-98). The render spec still checks
the prompt and the wrong key on all three engines, and the real-looking and old rows stay hidden. The new guard test
also pins `createScratch()`, both URL overrides and `drop()` in both specs.
</details>

## Issues for other roles
- **qa-engineer:** consider adding SEC-01's one-line guard to the D-067 (2)(c) follow-up issue for
  `nut-13-dev-outbox.spec.ts`, which has the same owner and file area.
- **orchestrator:** confirm `e2e (chromium 2/2)` on `61b6073` is green before the story gate (D-067 (2)(g) M1).
