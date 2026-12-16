import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import {
  connect,
  createDatabase,
  createMigratedDatabase,
  migrateDeploy,
  type TestDatabase,
} from "./setup";

// STORY-01.12 (C41, architecture section 5.3 "Database time zone") against a real PostgreSQL 17.
// `@prisma/adapter-pg` binds a JS `Date` without an offset, so every `timestamptz` the query builder
// writes or compares is right only while the session time zone is UTC. The migration makes UTC the
// database default; these tests prove it through the runtime client and the catalogue.

type DbClient = ReturnType<typeof connect>;

interface ShownZone {
  readonly TimeZone: string;
}

/** Roles' and databases' stored settings for this database only (`setrole = 0` is "every role"). */
const DATABASE_SETTINGS = Prisma.sql`
  SELECT s.setconfig AS settings
  FROM pg_db_role_setting s
  JOIN pg_database d ON d.oid = s.setdatabase
  WHERE d.datname = current_database() AND s.setrole = 0`;

/** The text a session reports for `SHOW TIME ZONE`, or `undefined` when the query returned nothing. */
async function shownZone(db: DbClient): Promise<string | undefined> {
  const [row] = await db.$queryRaw<ShownZone[]>(Prisma.sql`SHOW TIME ZONE`);
  return row?.TimeZone;
}

/**
 * The `name=value` entries `ALTER DATABASE ... SET` stored for the connected database. PostgreSQL stores the
 * canonical parameter name (`TimeZone=UTC`, whatever case the statement used), so the name is lower-cased
 * and the value is kept exactly.
 */
async function storedSettings(db: DbClient): Promise<readonly string[]> {
  const rows = await db.$queryRaw<{ settings: string[] }[]>(DATABASE_SETTINGS);
  return rows
    .flatMap((row) => row.settings)
    .map((entry) => entry.replace(/^[^=]+/u, (name) => name.toLowerCase()));
}

// cast: globalThis has no typed slot for the singleton that src/server/db.ts keeps there.
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

async function dropRuntimeClient(): Promise<void> {
  // cast: GlobalWithDb only names the key that src/server/db.ts writes on globalThis; no data is read through it.
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
}

describe("STORY-01.12 database sessions are UTC (migrated database)", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  afterEach(async () => {
    await dropRuntimeClient();
    vi.unstubAllEnvs();
  });

  /** `getDb()` exactly as the app builds it, pointed at this file's own database. */
  async function runtimeClient(): Promise<DbClient> {
    // A singleton left by an earlier test would point at another database, and getDb() would return it.
    await dropRuntimeClient();
    vi.resetModules();
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", database.url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    const { getDb } = await import("../../src/server/db");
    return getDb();
  }

  describe("AC-2 the session zone is UTC, set by the migration", () => {
    it("AC-2 getDb() is connected to this file's own database, so the checks below measure it", async () => {
      const [row] = await (
        await runtimeClient()
      ).$queryRaw<{ name: string }[]>(Prisma.sql`SELECT current_database() AS name`);
      expect(row?.name).toBe(database.name);
    });

    it("AC-2 SHOW TIME ZONE through getDb() returns exactly UTC", async () => {
      expect(await shownZone(await runtimeClient())).toBe("UTC");
    });

    it("AC-2 a second, direct connection reports exactly UTC", async () => {
      const direct = connect(database.url);
      try {
        expect(await shownZone(direct)).toBe("UTC");
      } finally {
        await direct.$disconnect();
      }
    });

    it("AC-2 the database default is stored as timezone=UTC, so a server that is merely UTC does not pass", async () => {
      expect(await storedSettings(await runtimeClient())).toContain("timezone=UTC");
    });

    it("AC-2 the catalogue check can fail: an unmigrated database has no stored time zone", async () => {
      // A bare database on the same server may well report UTC through the server default (the local and CI
      // image does), but nothing was stored for it: only the migration writes that entry.
      const bare = await createDatabase();
      try {
        expect(await storedSettings(bare.db)).toEqual([]);
      } finally {
        await bare.drop();
      }
    });
  });

  describe("AC-3 a Date round-trips as the same instant and compares at the exact boundary", () => {
    const writtenAt = new Date("2026-06-15T12:34:56.789Z");

    afterEach(async () => {
      await database.db.$executeRaw(Prisma.sql`TRUNCATE TABLE email_outbox RESTART IDENTITY`);
    });

    /** One `email_outbox` row (a `timestamptz(3)` column, no other constraints) written by the query builder. */
    async function insertAt(db: DbClient, createdAt: Date, subject: string): Promise<number> {
      const row = await db.emailOutbox.create({
        data: { toAddress: "ana@example.test", subject, bodyText: "synthetic", createdAt },
        select: { id: true },
      });
      return row.id;
    }

    it("AC-3 a Date written through the query builder reads back as the same instant", async () => {
      const db = await runtimeClient();
      const id = await insertAt(db, writtenAt, "round trip");

      const [stored] = await db.$queryRaw<{ iso: string }[]>(
        Prisma.sql`SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS iso
                   FROM email_outbox WHERE id = ${id}`,
      );
      expect(stored?.iso).toBe(writtenAt.toISOString());

      const read = await db.emailOutbox.findUniqueOrThrow({
        where: { id },
        select: { createdAt: true },
      });
      expect(read.createdAt.toISOString()).toBe(writtenAt.toISOString());
    });

    /**
     * One row whose instant is written as ISO text with a `Z`, cast on the server. It does not pass through the
     * offset-less `Date` binding, so it stays the same instant in any session zone. That is what makes the
     * `lt` comparison below sensitive to the zone (DEF-015): only the cutoff is a bound `Date`.
     */
    async function insertServerSide(db: DbClient, createdAt: Date, subject: string): Promise<void> {
      await db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at)
                   VALUES ('ana@example.test', ${subject}, 'synthetic', ${createdAt.toISOString()}::timestamptz)`,
      );
    }

    it("AC-3 a query-builder lt filter keeps the boundary row (equal) and deletes the row 1 ms older", async () => {
      const db = await runtimeClient();
      const cutoff = writtenAt;
      await insertServerSide(db, new Date(cutoff.getTime() - 1), "1 ms older");
      await insertServerSide(db, cutoff, "equal");
      await insertServerSide(db, new Date(cutoff.getTime() + 1), "1 ms newer");

      const deleted = await db.emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } });
      expect(deleted.count).toBe(1);

      const kept = await db.emailOutbox.findMany({
        orderBy: { id: "asc" },
        select: { subject: true },
      });
      expect(kept.map((row) => row.subject)).toEqual(["equal", "1 ms newer"]);
    });
  });
});

describe("STORY-01.12 the migration overrides a database that was set to another zone", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  it("AC-1 a database stored with Asia/Kolkata reports UTC to new sessions once migrate deploy has run", async () => {
    // The failure the story guards against: a wrong server or restore zone. The statement names the
    // current database itself, as the migration does, so no identifier is built in the test.
    await database.db.$executeRaw(
      Prisma.sql`DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'Asia/Kolkata'); END $$`,
    );
    const before = connect(database.url);
    try {
      expect(await shownZone(before)).toBe("Asia/Kolkata");
    } finally {
      await before.$disconnect();
    }

    const result = migrateDeploy(database.url);
    expect(result.status, result.stderr).toBe(0);

    const after = connect(database.url);
    try {
      expect(await shownZone(after)).toBe("UTC");
      expect(await storedSettings(after)).toEqual(["timezone=UTC"]);
    } finally {
      await after.$disconnect();
    }
  });
});
