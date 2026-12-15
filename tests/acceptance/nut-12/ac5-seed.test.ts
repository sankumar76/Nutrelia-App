import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import {
  ROOT,
  SENTINEL,
  createDatabase,
  createMigratedDatabase,
  createScratchProject,
  runAsync,
  runPrisma,
  runSeed,
  schemaFingerprint,
  snapshotDatabase,
  type TestDatabase,
} from "./helpers";

// AC-5 (QA design AC5-01..AC5-09). The seed has no tables to write to in STORY-01.02, so a row-count
// comparison would pass for any seed. The mutation cases at the end run the real runner from a
// scratch copy with a seed that writes rows, and prove the same comparison can fail.

describe("AC-5: the seed through the command Prisma runs (prisma db seed)", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  it("AC5-05 `prisma db seed` finds the configured command and runs the runner (not 'No seed command found')", () => {
    const result = runPrisma(["db", "seed"], { DATABASE_URL_UNPOOLED: database.url });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout + result.stderr).not.toMatch(/no seed command/i);
    expect(result.stdout).toContain("Seed finished");
  });

  it("AC5-01 the second run leaves every table, row and bookkeeping entry unchanged", async () => {
    const afterFirst = {
      rows: await snapshotDatabase(database.db),
      shape: await schemaFingerprint(database.db),
    };
    const second = runPrisma(["db", "seed"], { DATABASE_URL_UNPOOLED: database.url });
    expect(second.status, second.stderr).toBe(0);
    expect(await snapshotDatabase(database.db)).toEqual(afterFirst.rows);
    expect(await schemaFingerprint(database.db)).toBe(afterFirst.shape);
  });

  it("AC5-08 two seeds at the same moment end in the same state as one, and neither crashes", async () => {
    const before = await snapshotDatabase(database.db);
    const options = { cwd: ROOT, env: { APP_ENV: "ci", DATABASE_URL_UNPOOLED: database.url } };
    const [a, b] = await Promise.all([
      runAsync(process.execPath, ["prisma/seed/index.ts"], options),
      runAsync(process.execPath, ["prisma/seed/index.ts"], options),
    ]);
    expect([a.status, b.status]).toEqual([0, 0]);
    expect(await snapshotDatabase(database.db)).toEqual(before);
  });
});

describe("AC-5: the seed never builds schema and does nothing useful on an unmigrated database", () => {
  it("AC5-03 / AC5-07 seeding an empty database exits 0, creates nothing, and leaves migrations to migrate deploy", async () => {
    const database = await createDatabase();
    try {
      const result = runSeed({ DATABASE_URL_UNPOOLED: database.url });
      expect(result.status, result.stderr).toBe(0);
      const [row] = await database.db.$queryRaw<
        { tables: number; extensions: number }[]
      >(Prisma.sql`
        SELECT (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public') AS tables,
               (SELECT count(*)::int FROM pg_extension WHERE extname <> 'plpgsql') AS extensions`);
      expect(row).toEqual({ tables: 0, extensions: 0 });
    } finally {
      await database.drop();
    }
  });
});

describe("AC-5: the runner is ready for the stories that add data", () => {
  it("AC5-04 index.ts runs preview.ts through a single exported runSeed, preview.ts exports a function", () => {
    const index = readFileSync(resolve(ROOT, "prisma", "seed", "index.ts"), "utf8");
    const preview = readFileSync(resolve(ROOT, "prisma", "seed", "preview.ts"), "utf8");
    expect(index).toMatch(/export async function runSeed/);
    expect(index).toMatch(/await seedPreview\(db(, options)?\)/);
    expect(preview).toMatch(/export async function seedPreview/);
  });

  it("AC5-09 seed code carries no real-looking personal data (phone, national id, long digit runs)", () => {
    const folder = resolve(ROOT, "prisma", "seed");
    for (const name of readdirSync(folder)) {
      const text = readFileSync(join(folder, name), "utf8");
      expect(text, name).not.toMatch(/\+91|\b[6-9]\d{9}\b|\b\d{4}\s\d{4}\s\d{4}\b|\b\d{12}\b/);
      expect(text, name).not.toMatch(/MyFitnessPal|INDB|IFCT|\.csv|\.xlsx/i);
    }
  });
});

const TABLE = "CREATE TABLE qa_seed_probe (name text PRIMARY KEY, note text);\n";
const MIGRATION = "29991231000000_qa_seed_probe";

/** A seed that writes to the probe table: `blind` inserts every time, otherwise it upserts. */
function previewSource(blind: boolean): string {
  const insert = blind
    ? "INSERT INTO qa_seed_probe (name, note) VALUES ('seeded-' || gen_random_uuid()::text, 'x')"
    : "INSERT INTO qa_seed_probe (name, note) VALUES ('demo.user', 'x') ON CONFLICT (name) DO NOTHING";
  return `import { Prisma, type PrismaClient } from "../../src/generated/prisma/client.ts";
export async function seedPreview(db: PrismaClient): Promise<void> {
  await db.$executeRaw(Prisma.sql\`${insert}\`);
}
`;
}

describe("AC-5: mutation checks, so the idempotency comparison is proven able to fail", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  function seedIn(scratch: ReturnType<typeof createScratchProject>) {
    return scratch.seed({ DATABASE_URL_UNPOOLED: database.url });
  }

  it("AC5-02 a blind-insert seed makes the second run differ; an upsert seed does not", async () => {
    const scratch = createScratchProject();
    try {
      scratch.addMigration(MIGRATION, TABLE);
      expect(
        scratch.prisma(["migrate", "deploy"], { DATABASE_URL_UNPOOLED: database.url }).status,
      ).toBe(0);

      scratch.prepareSeed(previewSource(true));
      expect(seedIn(scratch).status).toBe(0);
      const afterFirst = await snapshotDatabase(database.db);
      expect(afterFirst.tables["qa_seed_probe"]?.rows).toBe(1);
      expect(seedIn(scratch).status).toBe(0);
      const afterSecond = await snapshotDatabase(database.db);
      expect(afterSecond).not.toEqual(afterFirst); // the check works: it reports the duplicate

      await database.db.$executeRaw(Prisma.sql`TRUNCATE qa_seed_probe`);
      scratch.prepareSeed(previewSource(false));
      expect(seedIn(scratch).status).toBe(0);
      const upsertFirst = await snapshotDatabase(database.db);
      expect(upsertFirst.tables["qa_seed_probe"]?.rows).toBe(1);
      expect(seedIn(scratch).status).toBe(0);
      expect(await snapshotDatabase(database.db)).toEqual(upsertFirst); // idempotent: equal
    } finally {
      scratch.dispose();
    }
  });

  it("AC5-06 a failing seed exits non-zero, closes its connection and prints no secret from the error", () => {
    const scratch = createScratchProject();
    try {
      scratch.prepareSeed(
        `import type { PrismaClient } from "../../src/generated/prisma/client.ts";
export async function seedPreview(_db: PrismaClient): Promise<void> {
  throw new Error("boom " + process.env["DATABASE_URL_UNPOOLED"] + " ${SENTINEL}");
}
`,
      );
      const started = performance.now();
      const result = seedIn(scratch);
      expect(result.status).toBe(1);
      expect(performance.now() - started).toBeLessThan(15_000);
      expect(result.stderr).toContain("Seed failed");
      const log = result.stdout + result.stderr;
      expect(log).not.toContain(SENTINEL);
      expect(log).not.toContain("postgresql://");
      expect(log).not.toContain(database.name);
    } finally {
      scratch.dispose();
    }
  });
});
