import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedPreview } from "../../prisma/seed/preview";
import { Prisma } from "../../src/generated/prisma/client";
import { createMigratedDatabase, runSeed, snapshotDatabase, type TestDatabase } from "./setup";

const SENTINEL = "SENTINEL_SECRET_7f3a9c";

describe("AC-5: the seed is idempotent and synthetic", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  it("AC-5 running the seed twice leaves every table unchanged", async () => {
    const first = runSeed({ DATABASE_URL_UNPOOLED: database.url });
    expect(first.status, first.stderr).toBe(0);
    const afterFirst = await snapshotDatabase(database.db);

    const second = runSeed({ DATABASE_URL_UNPOOLED: database.url });
    expect(second.status, second.stderr).toBe(0);
    expect(await snapshotDatabase(database.db)).toEqual(afterFirst);
    expect(second.stdout).toContain("Seed finished");
  });

  it("AC-5 the preview seed called twice in one process changes nothing", async () => {
    const before = await snapshotDatabase(database.db);
    await seedPreview(database.db);
    await seedPreview(database.db);
    expect(await snapshotDatabase(database.db)).toEqual(before);
  });

  it("AC-5 the comparison can fail: a blind insert seed is detected (no vacuous pass)", async () => {
    await database.db.$executeRaw(Prisma.sql`CREATE TABLE seed_probe (name text)`);
    try {
      const before = await snapshotDatabase(database.db);
      await database.db.$executeRaw(Prisma.sql`INSERT INTO seed_probe (name) VALUES ('a')`);
      const afterFirst = await snapshotDatabase(database.db);
      await database.db.$executeRaw(Prisma.sql`INSERT INTO seed_probe (name) VALUES ('a')`);
      const afterSecond = await snapshotDatabase(database.db);
      expect(afterFirst).not.toEqual(before);
      expect(afterSecond).not.toEqual(afterFirst);
    } finally {
      await database.db.$executeRaw(Prisma.sql`DROP TABLE seed_probe`);
    }
  });

  it("AC-5 fails with a named variable when DATABASE_URL_UNPOOLED is missing", () => {
    const result = runSeed({ DATABASE_URL_UNPOOLED: "" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("DATABASE_URL_UNPOOLED");
  });

  it("AC-5 a failing connection exits non-zero and never prints the URL or password", () => {
    const result = runSeed({
      DATABASE_URL_UNPOOLED: `postgresql://user:${SENTINEL}@127.0.0.1:1/nutrelia_missing`,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Seed failed");
    expect(result.stdout + result.stderr).not.toContain(SENTINEL);
    expect(result.stdout + result.stderr).not.toContain("127.0.0.1");
  });
});
