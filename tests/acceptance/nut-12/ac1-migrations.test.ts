import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import {
  ROOT,
  SENTINEL,
  adminUrl,
  connect,
  createDatabase,
  createScratchProject,
  migrateDeploy,
  migrationFolders,
  prismaCli,
  readRepoFile,
  runAsync,
  schemaFingerprint,
  snapshotDatabase,
  urlForDatabase,
  type TestDatabase,
} from "./helpers";

// AC-1 (QA design AC1-01..AC1-12). Everything is data-driven from the migrations folder and the
// Prisma schema, so it keeps holding when NUT-13 adds email_outbox and later stories add tables.

const FOLDERS = migrationFolders();
const PINNED_0001_SHA256 = "278bdf3a495a259ef0fb8a4a143dc13d9e4beb78996275789f413309e6706fda";

/** Table names the schema declares (`@@map` when present, else the model name). */
function declaredTables(): string[] {
  const schema = readRepoFile("prisma/schema.prisma");
  return [...schema.matchAll(/^model\s+(\w+)\s*\{([^}]*)\}/gm)].map(
    (match) => /@@map\("([^"]+)"\)/.exec(match[2] ?? "")?.[1] ?? match[1] ?? "",
  );
}

function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

describe("AC-1: every committed migration applies once to an empty database", () => {
  let database: TestDatabase;
  let first: ReturnType<typeof migrateDeploy>;

  beforeAll(async () => {
    database = await createDatabase();
    first = migrateDeploy(database.url);
  });
  afterAll(async () => {
    await database.drop();
  });

  it("AC1-01 exits 0 and records exactly one finished row per migration folder, in order", async () => {
    expect(first.status, first.stderr).toBe(0);
    for (const folder of FOLDERS) expect(first.stdout).toContain(folder);

    const rows = await database.db.$queryRaw<
      {
        migration_name: string;
        finished_at: Date | null;
        rolled_back_at: Date | null;
        applied_steps_count: number;
        checksum: string;
      }[]
    >(Prisma.sql`SELECT migration_name, finished_at, rolled_back_at, applied_steps_count, checksum
                 FROM _prisma_migrations ORDER BY migration_name`);
    expect(rows.map((row) => row.migration_name)).toEqual(FOLDERS);
    for (const row of rows) {
      expect(row.finished_at, row.migration_name).not.toBeNull();
      expect(row.rolled_back_at, row.migration_name).toBeNull();
      expect(row.applied_steps_count, row.migration_name).toBe(1);
      // Prisma's checksum is the SHA-256 of the file: the database and the repository agree.
      const file = resolve(ROOT, "prisma", "migrations", row.migration_name, "migration.sql");
      expect(row.checksum, row.migration_name).toBe(sha256(readFileSync(file)));
    }
  });

  it("AC1-02 pg_trgm exists in the public schema and its operators work", async () => {
    const [extension] = await database.db.$queryRaw<{ schema: string }[]>(
      Prisma.sql`SELECT extnamespace::regnamespace::text AS schema FROM pg_extension WHERE extname = 'pg_trgm'`,
    );
    expect(extension?.schema).toBe("public");
    const [probe] = await database.db.$queryRaw<{ similar: boolean; operator: boolean }[]>(
      Prisma.sql`SELECT similarity('chapathi', 'chapati') > 0 AS similar, ('abc' % 'abd') IS NOT NULL AS operator`,
    );
    expect(probe).toEqual({ similar: true, operator: true });
  });

  it("AC1-03 a second run exits 0, says nothing is pending and changes nothing (schema, rows, bookkeeping)", async () => {
    const fingerprint = await schemaFingerprint(database.db);
    const rows = await snapshotDatabase(database.db);
    const second = migrateDeploy(database.url);
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain("No pending migrations to apply");
    expect(await schemaFingerprint(database.db)).toBe(fingerprint);
    expect(await snapshotDatabase(database.db)).toEqual(rows);
  });

  it("AC1-04 the fingerprint can fail: a further migration changes it (the check is not vacuous)", async () => {
    const scratch = createScratchProject();
    try {
      scratch.addMigration("29991231000000_qa_extra", "CREATE TABLE qa_extra (id int);\n");
      const before = await schemaFingerprint(database.db);
      const run = scratch.prisma(["migrate", "deploy"], { DATABASE_URL_UNPOOLED: database.url });
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toContain("29991231000000_qa_extra");
      expect(await schemaFingerprint(database.db)).not.toBe(before);
    } finally {
      scratch.dispose();
    }
  });
});

describe("AC-1: the database holds only what the schema declares", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createDatabase();
    expect(migrateDeploy(database.url).status).toBe(0);
  });
  afterAll(async () => {
    await database.drop();
  });

  it("AC1-05 public tables are _prisma_migrations plus the models in schema.prisma (none at STORY-01.02)", async () => {
    const tables = await database.db.$queryRaw<{ tablename: string }[]>(
      Prisma.sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );
    expect(tables.map((row) => row.tablename)).toEqual(
      ["_prisma_migrations", ...declaredTables()].sort(),
    );
  });

  it("AC1-09 the database server is PostgreSQL 17", async () => {
    const [row] = await database.db.$queryRaw<{ version: string }[]>(
      Prisma.sql`SELECT current_setting('server_version_num') AS version`,
    );
    expect(row?.version.startsWith("17")).toBe(true);
  });
});

describe("AC-1: the committed migration files", () => {
  it("AC1-06 every folder is <14-digit timestamp>_<snake_case> with a migration.sql; timestamps are unique", () => {
    expect(FOLDERS.length).toBeGreaterThanOrEqual(1);
    for (const folder of FOLDERS) {
      expect(folder).toMatch(/^\d{14}_[a-z0-9_]+$/);
      expect(readRepoFile(`prisma/migrations/${folder}/migration.sql`).length).toBeGreaterThan(0);
    }
    expect(new Set(FOLDERS.map((folder) => folder.slice(0, 14))).size).toBe(FOLDERS.length);
    expect(readRepoFile("prisma/migrations/migration_lock.toml")).toContain(
      'provider = "postgresql"',
    );
  });

  it("AC1-06 migration 0001 is exactly one CREATE EXTENSION IF NOT EXISTS pg_trgm", () => {
    const first = FOLDERS[0] ?? "";
    expect(first).toMatch(/_enable_pg_trgm$/);
    const statements = readRepoFile(`prisma/migrations/${first}/migration.sql`)
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n")
      .split(";")
      .map((statement) => statement.trim())
      .filter((statement) => statement !== "");
    expect(statements).toEqual(["CREATE EXTENSION IF NOT EXISTS pg_trgm"]);
  });

  it("AC2-06 tripwire: a merged migration is never edited (0001 is pinned by its SHA-256)", () => {
    // A later migration is a new folder, never an edit of this one (architecture 5.3). Editing 0001
    // would make the persistent preview database disagree with a fresh build.
    const first = FOLDERS[0] ?? "";
    const bytes = readFileSync(resolve(ROOT, "prisma", "migrations", first, "migration.sql"));
    expect(sha256(bytes)).toBe(PINNED_0001_SHA256);
  });

  it("AC1-10 migration files use LF everywhere, so the stored checksum is the same on Windows and Linux", () => {
    for (const folder of FOLDERS) {
      const bytes = readFileSync(resolve(ROOT, "prisma", "migrations", folder, "migration.sql"));
      expect(bytes.includes(13), `${folder} contains a carriage return`).toBe(false);
    }
    // .gitattributes pins `eol=lf` for every text file, including *.sql and migration_lock.toml.
    const paths = [
      `prisma/migrations/${FOLDERS[0] ?? ""}/migration.sql`,
      "prisma/migrations/migration_lock.toml",
    ];
    const attrs = spawnSync("git", ["check-attr", "eol", "--", ...paths], {
      cwd: ROOT,
      encoding: "utf8",
    });
    const lines = attrs.stdout.split("\n").filter((line) => line !== "");
    expect(lines).toHaveLength(paths.length);
    for (const line of lines) expect(line).toMatch(/: eol: lf\s*$/);
  });
});

describe("AC-1: environments that differ from the developer's superuser", () => {
  it("AC1-08 a non-superuser database owner (Neon-like) can apply the migrations", async () => {
    const suffix = Math.random().toString(16).slice(2, 10);
    const role = Prisma.raw(`"qa_owner_${suffix}"`);
    const databaseName = Prisma.raw(`"nutrelia_test_qa${suffix}"`);
    const password = `qa_pw_${suffix}`;
    const base = adminUrl();
    const admin = connect(base);
    try {
      await admin.$executeRaw(
        Prisma.sql`CREATE ROLE ${role} LOGIN CREATEDB PASSWORD ${Prisma.raw(`'${password}'`)}`,
      );
      await admin.$executeRaw(Prisma.sql`CREATE DATABASE ${databaseName} OWNER ${role}`);
      const [attributes] = await admin.$queryRaw<{ rolsuper: boolean }[]>(
        Prisma.sql`SELECT rolsuper FROM pg_roles WHERE rolname = ${`qa_owner_${suffix}`}`,
      );
      expect(attributes?.rolsuper).toBe(false);

      const ownerUrl = new URL(urlForDatabase(base, `nutrelia_test_qa${suffix}`));
      ownerUrl.username = `qa_owner_${suffix}`;
      ownerUrl.password = password;
      const result = migrateDeploy(ownerUrl.toString());
      // pg_trgm is a trusted extension: a plain database owner may create it, as on Neon.
      expect(result.status, result.stderr).toBe(0);
    } finally {
      await admin.$executeRaw(Prisma.sql`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`);
      await admin.$executeRaw(Prisma.sql`DROP ROLE IF EXISTS ${role}`);
      await admin.$disconnect();
    }
  });

  it("AC1-11 two builds at the same moment end with one bookkeeping row per migration and one extension", async () => {
    const database = await createDatabase();
    try {
      const options = { cwd: ROOT, env: { DATABASE_URL_UNPOOLED: database.url } };
      const [a, b] = await Promise.all([
        runAsync(process.execPath, [prismaCli, "migrate", "deploy"], options),
        runAsync(process.execPath, [prismaCli, "migrate", "deploy"], options),
      ]);
      // Prisma serialises with an advisory lock: both succeed, or one reports the lock timeout.
      expect([a.status, b.status].some((status) => status === 0)).toBe(true);
      const rerun = migrateDeploy(database.url);
      expect(rerun.status, rerun.stderr).toBe(0);

      const rows = await database.db.$queryRaw<{ migration_name: string }[]>(
        Prisma.sql`SELECT migration_name FROM _prisma_migrations ORDER BY migration_name`,
      );
      expect(rows.map((row) => row.migration_name)).toEqual(FOLDERS);
      const [extension] = await database.db.$queryRaw<{ count: number }[]>(
        Prisma.sql`SELECT count(*)::int AS count FROM pg_extension WHERE extname = 'pg_trgm'`,
      );
      expect(extension?.count).toBe(1);
    } finally {
      await database.drop();
    }
  });

  it("AC1-12 an unreachable database fails fast with a non-zero exit and no password in the output", () => {
    const started = performance.now();
    const result = migrateDeploy(`postgresql://qa_user:${SENTINEL}@127.0.0.1:1/qa_missing`);
    expect(result.status).not.toBe(0);
    expect(performance.now() - started).toBeLessThan(30_000);
    expect(result.stdout + result.stderr).not.toContain(SENTINEL);
  });
});
