import pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import {
  connect,
  createDatabase,
  createMigratedDatabase,
  type TestDatabase,
} from "../../integration/setup";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../../support/auth-secret";
import {
  assertEnforced,
  createRole,
  dropRole,
  hex,
  looseTimezoneEntries,
  q,
  showZone,
  storedEntries,
  urlWith,
  withClient,
} from "./harness";

// NUT-149 QA, AC-2 (test design AC2-01 .. AC2-07). The oracle (`assertEnforced`) is QA's own: it reads
// the effective zone AND the stored per-database default, scoped to this database and `setrole = 0`.

vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

async function dropRuntimeClient(): Promise<void> {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
}

describe("AC-2 effective zone on a migrated database", () => {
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

  async function runtimeClient() {
    vi.resetModules();
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", database.url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    const { getDb } = await import("../../../src/server/db");
    return getDb();
  }

  it("AC2-01 / AC2-07 getDb() points at the migrated database and reports exactly UTC (not Etc/UTC, GMT, utc)", async () => {
    const db = await runtimeClient();
    const [row] = await db.$queryRaw<{ zone: string; setting: string; name: string }[]>(
      Prisma.sql`SELECT current_setting('TimeZone') AS zone, current_setting('TimeZone') AS setting, current_database() AS name`,
    );
    expect(row?.name).toBe(database.name);
    expect(row?.zone).toBe("UTC");
    const [shown] = await db.$queryRaw<{ TimeZone: string }[]>(Prisma.sql`SHOW TIME ZONE`);
    expect(shown?.TimeZone).toBe("UTC");
  });

  it("AC2-02 a direct pg connection, a second PrismaClient and five concurrent connections all report UTC", async () => {
    expect(await showZone(database.url)).toBe("UTC");
    const second = connect(database.url);
    try {
      const [shown] = await second.$queryRaw<{ TimeZone: string }[]>(Prisma.sql`SHOW TIME ZONE`);
      expect(shown?.TimeZone).toBe("UTC");
    } finally {
      await second.$disconnect();
    }
    const clients = await Promise.all(
      Array.from({ length: 5 }, async () => {
        const client = new pg.Client({ connectionString: database.url });
        await client.connect();
        return client;
      }),
    );
    try {
      const zones = await Promise.all(
        clients.map(
          async (c) => (await c.query<{ TimeZone: string }>("SHOW TIME ZONE")).rows[0]?.TimeZone,
        ),
      );
      expect(zones).toEqual(["UTC", "UTC", "UTC", "UTC", "UTC"]);
    } finally {
      await Promise.all(clients.map((c) => c.end()));
    }
  });

  it("AC2-03 the scoped query returns exactly one database-level row with exactly one timezone entry, value UTC", async () => {
    const entries = await storedEntries(database.url);
    const timezone = entries.filter((e) => /^timezone=/iu.test(e));
    expect(timezone).toHaveLength(1);
    expect(timezone[0]?.split("=")[1]).toBe("UTC");
    // OQ-5: PostgreSQL stores the canonical key spelling.
    expect(timezone[0]).toBe("TimeZone=UTC");
    expect(await assertEnforced(database.url)).toMatchObject({ ok: true });
  });

  it("AC2-07 a stale singleton for another database is visible to the oracle (current_database differs)", async () => {
    const other = await createDatabase();
    try {
      (globalThis as GlobalWithDb).nutreliaDb = connect(other.url);
      const db = await runtimeClient();
      const [row] = await db.$queryRaw<{ name: string }[]>(
        Prisma.sql`SELECT current_database() AS name`,
      );
      // This is the trap the oracle guards against: the runtime path now reads `other`, not `database`.
      expect(row?.name).toBe(other.name);
      expect(row?.name).not.toBe(database.name);
    } finally {
      await dropRuntimeClient();
      await other.drop();
    }
  });
});

describe("AC-2 the check can fail (AC2-04, AC2-05, AC2-06)", () => {
  it("AC2-04a once the stored default is removed the oracle rejects, whatever the server default is", async () => {
    const database = await createMigratedDatabase();
    try {
      expect(await assertEnforced(database.url)).toMatchObject({ ok: true });
      await withClient(database.url, (c) =>
        c.query(`ALTER DATABASE ${q(database.name)} RESET timezone`),
      );
      const verdict = await assertEnforced(database.url);
      expect(verdict.ok).toBe(false);
      // On a server whose default is exactly `UTC` only the stored check can reject; on this image the
      // default is `Etc/UTC`, so the effective check rejects first. Both are failures of enforcement.
      expect(["effective", "stored"]).toContain(verdict.step);
      const stored = (await storedEntries(database.url)).filter((e) => /^timezone=/iu.test(e));
      expect(stored).toEqual([]);
      // Recorded for the report: what the unmigrated state looks like on this server.
      console.info(`AC2-04a after RESET: ${verdict.detail}`);
    } finally {
      await database.drop();
    }
  });

  it("AC2-04c a database set to another zone fails at the effective check", async () => {
    const database = await createMigratedDatabase();
    try {
      await withClient(database.url, (c) =>
        c.query(`ALTER DATABASE ${q(database.name)} SET timezone TO 'Asia/Kolkata'`),
      );
      expect(await assertEnforced(database.url)).toMatchObject({ ok: false, step: "effective" });
    } finally {
      await database.drop();
    }
  });

  it("AC2-05 a role-level UTC setting satisfies a loose query but not the scoped one", async () => {
    const database = await createMigratedDatabase();
    const role = `qa_tz_role_${hex()}`;
    const password = `pw_${hex(12)}`;
    await createRole(role, password);
    try {
      await withClient(database.url, async (c) => {
        await c.query(`GRANT CONNECT ON DATABASE ${q(database.name)} TO ${q(role)}`);
        await c.query(`ALTER ROLE ${q(role)} SET timezone TO 'UTC'`);
        await c.query(`ALTER DATABASE ${q(database.name)} RESET timezone`);
      });
      const asRole = urlWith({ database: database.name, user: role, password });
      expect(await showZone(asRole)).toBe("UTC");
      // The loose query sees the role's row ...
      expect(
        (await looseTimezoneEntries(asRole)).some((e) => e.toLowerCase() === "timezone=utc"),
      ).toBe(true);
      // ... the scoped one (this database, every role) sees nothing, so the oracle fails the database.
      expect(await storedEntries(asRole)).toEqual([]);
      expect(await assertEnforced(asRole)).toMatchObject({ ok: false, step: "stored" });
    } finally {
      await database.drop();
      await dropRole(role);
    }
  });

  it("AC2-06 a startup option still wins over the stored default (why the guard exists); a role-in-database setting wins too", async () => {
    const database = await createMigratedDatabase();
    const role = `qa_tz_pre_${hex()}`;
    const password = `pw_${hex(12)}`;
    await createRole(role, password);
    try {
      expect(
        await showZone(urlWith({ database: database.name, options: "-c TimeZone=Asia/Kolkata" })),
      ).toBe("Asia/Kolkata");
      await withClient(database.url, async (c) => {
        await c.query(`GRANT CONNECT ON DATABASE ${q(database.name)} TO ${q(role)}`);
        await c.query(
          `ALTER ROLE ${q(role)} IN DATABASE ${q(database.name)} SET timezone TO 'Asia/Kolkata'`,
        );
      });
      expect(await showZone(urlWith({ database: database.name, user: role, password }))).toBe(
        "Asia/Kolkata",
      );
      // The scoped query ignores role rows (setrole <> 0): the database default itself is still the migration's.
      expect(await assertEnforced(database.url)).toMatchObject({ ok: true });
    } finally {
      await database.drop();
      await dropRole(role);
    }
  });
});
