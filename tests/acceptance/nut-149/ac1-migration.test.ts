import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runVercelBuild, type BuildLog, type BuildStep } from "../../../scripts/vercel-build";
import {
  ROOT,
  createDatabase,
  createMigratedDatabase,
  connect,
  migrateDeploy,
  runPrisma,
  snapshotDatabase,
} from "../../integration/setup";
import {
  TEST_AUTH_SECRET,
  TEST_RATE_LIMIT_SECRET,
  TEST_DEV_PAGES_KEY,
} from "../../support/auth-secret";
import {
  assertEnforced,
  createDatabaseNamed,
  createRole,
  dropDatabaseNamed,
  dropRole,
  hex,
  q,
  showZone,
  storedEntries,
  urlWith,
  withAdmin,
  withClient,
} from "./harness";
import { EXPECTED_STATEMENT, MIGRATION_FOLDER, PREVIOUS_NEWEST_TIMESTAMP } from "./oracle";

// NUT-149 QA, AC-1 (test design AC1-01 .. AC1-09, NF-2 .. NF-4). Real PostgreSQL 17, throwaway databases and
// roles only (`qa_tz_*`); the shared `nutrelia` role and database are never altered.

// Every test here starts the Prisma CLI one or more times; on a busy machine that takes well over the default.
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const MIGRATIONS = join(ROOT, "prisma", "migrations");
const folders = readdirSync(MIGRATIONS)
  .filter((name) => /^\d{14}_/u.test(name))
  .sort();
const folder = folders.find((name) => MIGRATION_FOLDER.test(name)) ?? "";

/** Whole-line `--` comments dropped, whitespace collapsed (PO ruling 8.6 point 1). */
function normalised(sql: string): string {
  return sql
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join(" ")
    .replace(/\s+/gu, " ")
    .trim();
}

describe("AC-1 the migration file (static)", () => {
  it("AC1-01 exactly one folder named <14 digits>_database_timezone_utc, newer than _profile, unique timestamp", () => {
    const matches = folders.filter((name) => MIGRATION_FOLDER.test(name));
    expect(matches).toHaveLength(1);
    const stamp = (matches[0] ?? "").slice(0, 14);
    expect(stamp > PREVIOUS_NEWEST_TIMESTAMP).toBe(true);
    expect(folders.filter((name) => name.startsWith(stamp))).toHaveLength(1);
    expect(folders.indexOf(matches[0] ?? "")).toBeGreaterThan(
      folders.findIndex((n) => n.endsWith("_profile")),
    );
  });

  it("AC1-02 the SQL, minus comment lines and whitespace, is exactly the architecture statement", () => {
    const sql = readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8");
    expect(normalised(sql)).toBe(EXPECTED_STATEMENT);
  });

  it("AC1-02 LF only, final newline, alone in its folder (coding standards section 10 / AC1-10 of NUT-12)", () => {
    const raw = readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8");
    expect(raw).not.toContain("\r");
    expect(raw.endsWith("\n")).toBe(true);
    expect(readdirSync(join(MIGRATIONS, folder))).toEqual(["migration.sql"]);
  });

  it("NF-4 no privilege or role statement and no second ALTER in the migration", () => {
    const sql = normalised(readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8"));
    expect(sql).not.toMatch(
      /\b(GRANT|REVOKE|CREATE\s+ROLE|ALTER\s+ROLE|SUPERUSER|SET\s+LOCAL|DROP|CREATE)\b/iu,
    );
    expect(sql.match(/\bALTER\b/giu)).toHaveLength(1);
  });
});

describe("AC-1 the migration on a database", () => {
  const created: string[] = [];
  afterAll(async () => {
    for (const name of created) await dropDatabaseNamed(name);
  });

  it("AC1-03 each migrated database gets its own row; postgres and template1 get none", async () => {
    const sibling = async () =>
      withAdmin(
        async (admin) =>
          (
            await admin.query<{ datname: string; setconfig: string[] }>(
              `SELECT d.datname, s.setconfig FROM pg_db_role_setting s JOIN pg_database d ON d.oid = s.setdatabase
             WHERE s.setrole = 0 AND d.datname IN ('postgres', 'template1') ORDER BY d.datname`,
            )
          ).rows,
      );
    const before = await sibling();
    const a = await createMigratedDatabase();
    const b = await createMigratedDatabase();
    try {
      for (const database of [a, b]) {
        expect((await storedEntries(database.url)).map((e) => e.toLowerCase())).toEqual([
          "timezone=utc",
        ]);
      }
      const oids = await withAdmin(
        async (admin) =>
          (
            await admin.query<{ setdatabase: number }>(
              `SELECT s.setdatabase FROM pg_db_role_setting s JOIN pg_database d ON d.oid = s.setdatabase
             WHERE d.datname = ANY($1)`,
              [[a.name, b.name]],
            )
          ).rows,
      );
      expect(new Set(oids.map((row) => row.setdatabase)).size).toBe(2);
      expect(await sibling()).toEqual(before);
      expect(before.filter((row) => row.setconfig.some((e) => /^timezone=/iu.test(e)))).toEqual([]);
    } finally {
      await a.drop();
      await b.drop();
    }
  });

  it("AC1-03 the statement names the current database and quotes it: upper case, hyphen, space and a double quote", async () => {
    const name = `QA-Tz "Q" ${hex()}`;
    created.push(name);
    await createDatabaseNamed(name);
    const url = urlWith({ database: name });
    const result = migrateDeploy(url);
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    expect(await assertEnforced(url)).toMatchObject({ ok: true });
  });

  it("AC1-04 overrides an earlier value, leaves one entry, is idempotent (second deploy and a hand re-run)", async () => {
    const database = await createDatabase();
    try {
      await withClient(database.url, (c) =>
        c.query(`ALTER DATABASE ${q(database.name)} SET timezone TO 'Asia/Kolkata'`),
      );
      expect(await showZone(database.url)).toBe("Asia/Kolkata");

      const first = migrateDeploy(database.url);
      expect(first.status, first.stderr).toBe(0);
      expect(await assertEnforced(database.url)).toMatchObject({ ok: true });
      expect(await storedEntries(database.url)).toHaveLength(1);

      const second = migrateDeploy(database.url);
      expect(second.status, second.stderr).toBe(0);
      expect(`${second.stdout}${second.stderr}`).toContain("No pending migrations");

      const statement = readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8");
      const started = performance.now();
      await withClient(database.url, (c) => c.query(statement));
      expect(performance.now() - started).toBeLessThan(2_000);
      expect(await storedEntries(database.url)).toHaveLength(1);
    } finally {
      await database.drop();
    }
  });

  it("AC1-05 other database settings survive: statement_timeout stays next to the time zone", async () => {
    const database = await createDatabase();
    try {
      await withClient(database.url, (c) =>
        c.query(`ALTER DATABASE ${q(database.name)} SET statement_timeout TO '7s'`),
      );
      const result = migrateDeploy(database.url);
      expect(result.status, result.stderr).toBe(0);
      const entries = (await storedEntries(database.url)).map((e) => e.toLowerCase()).sort();
      expect(entries).toEqual(["statement_timeout=7s", "timezone=utc"]);
    } finally {
      await database.drop();
    }
  });

  it("NF-2 applying only the new folder to a populated database changes no data", async () => {
    const database = await createMigratedDatabase();
    try {
      await withClient(database.url, async (c) => {
        for (let i = 0; i < 25; i += 1) {
          await c.query(
            "INSERT INTO email_outbox (to_address, subject, body_text, created_at) VALUES ($1, $2, $3, $4)",
            [
              `qa-tz-${String(i)}@example.test`,
              `qa tz ${String(i)}`,
              "synthetic",
              new Date(Date.UTC(2026, 11, 1, 0, 0, i)),
            ],
          );
        }
      });
      const before = await snapshotDatabase(database.db);
      // Put the database back to the state before the new migration: no stored zone, no bookkeeping row.
      await withClient(database.url, async (c) => {
        await c.query(`ALTER DATABASE ${q(database.name)} RESET timezone`);
        await c.query("DELETE FROM _prisma_migrations WHERE migration_name = $1", [folder]);
      });
      const pending = migrateDeploy(database.url);
      expect(pending.status, pending.stderr).toBe(0);
      expect(`${pending.stdout}${pending.stderr}`).toContain(folder);
      // A fresh client: the first one held a session from before the statement ran.
      const fresh = connect(database.url);
      try {
        const after = await snapshotDatabase(fresh);
        expect(after.tables).toEqual(before.tables);
        expect(after.migrations.map((m) => m.name)).toEqual(before.migrations.map((m) => m.name));
        expect(after.migrations.find((m) => m.name === folder)?.checksum).toBe(
          before.migrations.find((m) => m.name === folder)?.checksum,
        );
      } finally {
        await fresh.$disconnect();
      }
      expect(await assertEnforced(database.url)).toMatchObject({ ok: true });
    } finally {
      await database.drop();
    }
  });
});

describe("AC-1 a role that does not own the database fails closed (A-ARCH-14), then the fallback works", () => {
  const suffix = hex();
  const owner = `qa_tz_owner_${suffix}`;
  const other = `qa_tz_other_${suffix}`;
  const databaseName = `nutrelia_test_qa149${suffix}`;
  const ownerPassword = `ow_${hex(12)}`;
  const otherPassword = `ot_${hex(12)}`;
  const ownerUrl = (): string =>
    urlWith({ database: databaseName, user: owner, password: ownerPassword });
  const otherUrl = (): string =>
    urlWith({ database: databaseName, user: other, password: otherPassword });

  beforeAll(async () => {
    await createRole(owner, ownerPassword);
    await createRole(other, otherPassword);
    await createDatabaseNamed(databaseName, owner);
    // Everything before the new migration, as the owner; then only database ownership is missing for `other`.
    const migrated = migrateDeploy(ownerUrl());
    expect(migrated.status, migrated.stderr).toBe(0);
    await withClient(ownerUrl(), async (c) => {
      await c.query(`ALTER DATABASE ${q(databaseName)} RESET timezone`);
      await c.query("DELETE FROM _prisma_migrations WHERE migration_name = $1", [folder]);
      await c.query(`GRANT ALL ON DATABASE ${q(databaseName)} TO ${q(other)}`);
      await c.query(`GRANT ALL ON SCHEMA public TO ${q(other)}`);
      await c.query(`GRANT ALL ON ALL TABLES IN SCHEMA public TO ${q(other)}`);
    });
  });
  afterAll(async () => {
    // Each step runs even when an earlier one fails, so a failed drop never leaves roles behind.
    const failures: unknown[] = [];
    for (const step of [
      () => dropDatabaseNamed(databaseName),
      () => dropRole(other),
      () => dropRole(owner),
    ]) {
      try {
        await step();
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) throw new AggregateError(failures, "cleanup of the QA roles failed");
  });

  it("AC1-07 the role setup is as designed: neither role is a superuser; only `owner` owns the database", async () => {
    const rows = await withAdmin(
      async (admin) =>
        (
          await admin.query<{ rolname: string; rolsuper: boolean }>(
            "SELECT rolname, rolsuper FROM pg_roles WHERE rolname = ANY($1)",
            [[owner, other]],
          )
        ).rows,
    );
    expect(rows.map((r) => r.rolsuper)).toEqual([false, false]);
    const [row] = (
      await withAdmin((admin) =>
        admin.query<{ owner: string }>(
          "SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1",
          [databaseName],
        ),
      )
    ).rows;
    expect(row?.owner).toBe(owner);
  });

  it("AC1-07 migrate deploy as the non-owner exits non-zero, names the cause, leaks no secret, leaves a failed row", async () => {
    const result = migrateDeploy(otherUrl());
    const output = `${result.stdout}\n${result.stderr}`;
    expect(result.status, output).not.toBe(0);
    expect(output).toMatch(/must be owner of database|permission denied/iu);
    console.info(
      `AC1-07 cause line: ${
        output
          .split("\n")
          .find((line) => /must be owner|permission denied/iu.test(line))
          ?.trim() ?? ""
      }`,
    );
    expect(output).toContain(folder);
    for (const secret of [otherPassword, ownerPassword, "postgresql://"]) {
      expect(output, "error output must not leak a credential").not.toContain(secret);
    }

    const rows = await withClient(
      ownerUrl(),
      async (c) =>
        (
          await c.query<{
            finished_at: Date | null;
            rolled_back_at: Date | null;
            logs: string | null;
          }>(
            "SELECT finished_at, rolled_back_at, logs FROM _prisma_migrations WHERE migration_name = $1",
            [folder],
          )
        ).rows,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.finished_at).toBeNull();
    expect(rows[0]?.rolled_back_at).toBeNull();
    expect(rows[0]?.logs ?? "").not.toContain(otherPassword);
    expect(await storedEntries(ownerUrl())).toEqual([]);
  });

  it("AC1-07 a second deploy stays failed (P3009), it is not silently skipped", () => {
    const again = migrateDeploy(otherUrl());
    const output = `${again.stdout}\n${again.stderr}`;
    expect(again.status, output).not.toBe(0);
    expect(output).toContain("P3009");
    expect(output).not.toContain(otherPassword);
  });

  it("AC1-08 the build chain ends at the failed migrate: seed and next build never start, exit 1", () => {
    const calls: string[] = [];
    const messages: string[] = [];
    const log: BuildLog = { info: (m) => messages.push(m), error: (m) => messages.push(m) };
    const env = {
      VERCEL_ENV: "preview",
      APP_ENV: "preview",
      EMAIL_TRANSPORT: "outbox",
      DATABASE_URL: "postgresql://user:password@host-pooler.example.test/app",
      DATABASE_URL_UNPOOLED: "postgresql://user:password@host.example.test/app",
      BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
      RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
      DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
    } as const;
    // Only the migrate step really runs (as the non-owner against the throwaway database); the later steps
    // are recorded, so a chain that did not stop would show them in `calls`.
    const execute = (step: BuildStep): number | null => {
      calls.push(step.label);
      return step.bin === "prisma" && step.args[0] === "migrate"
        ? migrateDeploy(otherUrl()).status
        : 0;
    };
    expect(runVercelBuild(env, execute, log)).toBe(1);
    expect(calls).toEqual(["prisma migrate deploy"]);
    expect(messages.join("\n")).toContain('"prisma migrate deploy" failed, stopping.');
  });

  it("AC1-09 fallback as written in the Dev Record: owner runs the statement once, resolve --applied, deploy is clean", async () => {
    const statement = readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8");
    // Step 1: Santhosh, as the owner.
    await withClient(ownerUrl(), (c) => c.query(statement));
    // Step 2: the developer, with DATABASE_URL_UNPOOLED on that database (the role the build uses).
    const resolved = runPrisma(["migrate", "resolve", "--applied", folder], {
      DATABASE_URL_UNPOOLED: otherUrl(),
    });
    const resolveOutput = `${resolved.stdout}\n${resolved.stderr}`;
    expect(resolved.status, resolveOutput).toBe(0);
    // Step 3.
    const deploy = migrateDeploy(otherUrl());
    expect(deploy.status, `${deploy.stdout}\n${deploy.stderr}`).toBe(0);
    expect(`${deploy.stdout}${deploy.stderr}`).toContain("No pending migrations");
    expect(await assertEnforced(otherUrl())).toMatchObject({ ok: true });
  });

  it("NF-3 the connection string never appears in the CLI output of a failed deploy against a closed port", () => {
    const secret = `pw_${hex(10)}`;
    const result = migrateDeploy(`postgresql://qa_tz_x:${secret}@127.0.0.1:1/qa_missing`);
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).not.toContain(secret);
  });
});

describe("AC-1 no migration drift (AC1-06)", () => {
  it("AC1-06 prisma migrate diff --exit-code is clean on the story head", async () => {
    const shadow = await createDatabase();
    try {
      const result = runPrisma(
        [
          "migrate",
          "diff",
          "--from-migrations",
          "prisma/migrations",
          "--to-schema",
          "prisma/schema.prisma",
          "--exit-code",
        ],
        { SHADOW_DATABASE_URL: shadow.url },
      );
      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    } finally {
      await shadow.drop();
    }
  });
});
