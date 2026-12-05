import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import { ROOT, createDatabase, migrateDeploy, snapshotDatabase, type TestDatabase } from "./setup";

const MIGRATIONS = resolve(ROOT, "prisma", "migrations");

describe("AC-1: migration 0001 on an empty PostgreSQL database", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  it("AC-1 applies migration 0001 (finished, not rolled back) and enables pg_trgm", async () => {
    const result = migrateDeploy(database.url);
    expect(result.status, result.stderr).toBe(0);

    const applied = await database.db.$queryRaw<
      { migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }[]
    >(Prisma.sql`SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations`);
    const first = applied.find((row) => row.migration_name.endsWith("_enable_pg_trgm"));
    expect(first?.migration_name).toMatch(/^\d{14}_enable_pg_trgm$/);
    expect(first?.finished_at).not.toBeNull();
    expect(first?.rolled_back_at).toBeNull();

    const [probe] = await database.db.$queryRaw<{ similar: boolean }[]>(
      Prisma.sql`SELECT similarity('chapathi', 'chapati') > 0.3 AS similar`,
    );
    expect(probe?.similar).toBe(true);
  });

  it("AC-1 a second run changes nothing", async () => {
    const before = await snapshotDatabase(database.db);
    const result = migrateDeploy(database.url);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No pending migrations to apply");

    const after = await snapshotDatabase(database.db);
    expect(after).toEqual(before);
    expect(after.extensions).toContain("pg_trgm");
  });

  it("the snapshot can fail: a new table is reported as a change (guards against a vacuous AC-1 check)", async () => {
    const before = await snapshotDatabase(database.db);
    await database.db.$executeRaw(Prisma.sql`CREATE TABLE snapshot_probe (id int)`);
    const after = await snapshotDatabase(database.db);
    expect(after).not.toEqual(before);
    await database.db.$executeRaw(Prisma.sql`DROP TABLE snapshot_probe`);
  });

  it("AC-1 still succeeds when pg_trgm already exists (IF NOT EXISTS)", async () => {
    const other = await createDatabase();
    try {
      await other.db.$executeRaw(Prisma.sql`CREATE EXTENSION pg_trgm`);
      const result = migrateDeploy(other.url);
      expect(result.status, result.stderr).toBe(0);
    } finally {
      await other.drop();
    }
  });
});

describe("AC-1: the committed migration files", () => {
  const folders = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  // Later stories add migrations of their own, so this one is found by name, never by count.
  const first = folders.find((name) => name.endsWith("_enable_pg_trgm"));

  it("contains migration 0001, named <14-digit timestamp>_enable_pg_trgm, and it is the oldest", () => {
    expect(first).toMatch(/^\d{14}_enable_pg_trgm$/);
    expect(folders.toSorted()[0]).toBe(first);
  });

  it("migration 0001 is a single CREATE EXTENSION IF NOT EXISTS statement and nothing destructive", () => {
    const sql = readFileSync(resolve(MIGRATIONS, first ?? "", "migration.sql"), "utf8");
    const statements = sql
      .split("\n")
      .filter((line) => !line.trim().startsWith("--") && line.trim() !== "")
      .join(" ")
      .split(";")
      .map((statement) => statement.trim())
      .filter((statement) => statement !== "");
    expect(statements).toEqual(["CREATE EXTENSION IF NOT EXISTS pg_trgm"]);
  });

  it("pins the provider in migration_lock.toml", () => {
    expect(readFileSync(resolve(MIGRATIONS, "migration_lock.toml"), "utf8")).toContain(
      'provider = "postgresql"',
    );
  });
});
