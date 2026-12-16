import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import { connect, createMigratedDatabase, type TestDatabase } from "../../integration/setup";
import { hex, urlWith, withAdmin, withClient } from "./harness";
import { CUTOFFS, INSTANTS } from "./oracle";

// NUT-149 QA, AC-3 (test design AC3-01 .. AC3-05). Two column families (email_outbox.created_at,
// auth_session.expires_at), a boundary table and a test of the test (a shifted session must be caught).

vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

type Db = ReturnType<typeof connect>;

describe("AC-3 round trip and boundary under a UTC session", () => {
  let database: TestDatabase;
  let db: Db;
  beforeAll(async () => {
    database = await createMigratedDatabase();
    db = connect(database.url);
  });
  afterAll(async () => {
    await db.$disconnect();
    await database.drop();
  });
  beforeEach(async () => {
    await db.$executeRaw(Prisma.sql`TRUNCATE TABLE email_outbox RESTART IDENTITY`);
  });

  /** The stored instant as ISO text, read through a plain `pg` connection (no Prisma, no time zone conversion). */
  async function storedIso(
    table: "email_outbox" | "auth_session",
    id: number | string,
  ): Promise<string> {
    // The table and column names are this file's own constants, never input.
    const sql =
      table === "email_outbox"
        ? `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS iso FROM email_outbox WHERE id = $1`
        : `SELECT to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS iso FROM auth_session WHERE id = $1`;
    return withClient(
      database.url,
      async (c) => (await c.query<{ iso: string }>(sql, [id])).rows[0]?.iso ?? "",
    );
  }

  async function syntheticUser(): Promise<string> {
    const tag = hex();
    const user = await db.appUser.create({
      data: {
        id: `qa-tz-user-${tag}`,
        name: `qa-tz-${tag}`,
        username: `qa-tz-${tag}`,
        displayUsername: `qa-tz-${tag}`,
        email: `qa-tz-${tag}@example.test`,
      },
      select: { id: true },
    });
    return user.id;
  }

  it.each(INSTANTS.map((i) => [i.label, i.iso] as const))(
    "AC3-01 email_outbox.created_at round-trips %s",
    async (_label, iso) => {
      const date = new Date(iso);
      const row = await db.emailOutbox.create({
        data: {
          toAddress: "qa-tz@example.test",
          subject: `qa tz ${iso}`,
          bodyText: "synthetic",
          createdAt: date,
        },
        select: { id: true, createdAt: true },
      });
      expect(await storedIso("email_outbox", row.id)).toBe(iso);
      expect(row.createdAt.getTime()).toBe(date.getTime());
      const read = await db.emailOutbox.findUniqueOrThrow({
        where: { id: row.id },
        select: { createdAt: true },
      });
      expect(read.createdAt.getTime()).toBe(date.getTime());
    },
  );

  it("AC3-01 auth_session.expires_at (a second column family) round-trips every instant", async () => {
    const userId = await syntheticUser();
    for (const { iso } of INSTANTS) {
      const id = `qa-tz-session-${hex()}`;
      const date = new Date(iso);
      const session = await db.authSession.create({
        data: { id, token: `tok-${hex(12)}`, userId, expiresAt: date },
        select: { expiresAt: true },
      });
      expect(session.expiresAt.getTime()).toBe(date.getTime());
      expect(await storedIso("auth_session", id)).toBe(iso);
    }
  });

  it("AC3-01 @updatedAt (client clock) and @default(now()) (database clock) agree within 5 s", async () => {
    const userId = await syntheticUser();
    const session = await db.authSession.create({
      data: {
        id: `qa-tz-session-${hex()}`,
        token: `tok-${hex(12)}`,
        userId,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      },
      select: { createdAt: true, updatedAt: true },
    });
    expect(Math.abs(session.updatedAt.getTime() - session.createdAt.getTime())).toBeLessThan(5_000);
  });

  async function seedBoundary(cutoff: Date): Promise<void> {
    const rows: [string, number][] = [
      ["qa tz oldest", -86_400_000],
      ["qa tz minus 1 ms", -1],
      ["qa tz at", 0],
      ["qa tz plus 1 ms", 1],
    ];
    for (const [subject, delta] of rows) {
      await db.emailOutbox.create({
        data: {
          toAddress: "qa-tz@example.test",
          subject,
          bodyText: "synthetic",
          createdAt: new Date(cutoff.getTime() + delta),
        },
      });
    }
    expect(await db.emailOutbox.count()).toBe(4);
  }

  it.each(CUTOFFS)(
    "AC3-02 lt keeps the equal row and deletes 1 ms older (cutoff %s)",
    async (iso) => {
      const cutoff = new Date(iso);
      await seedBoundary(cutoff);
      const deleted = await db.emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } });
      expect(deleted.count).toBe(2);
      const kept = await db.emailOutbox.findMany({
        orderBy: { createdAt: "asc" },
        select: { subject: true },
      });
      expect(kept.map((r) => r.subject)).toEqual(["qa tz at", "qa tz plus 1 ms"]);
    },
  );

  it.each([
    ["lte", 3, ["qa tz plus 1 ms"]],
    ["gt", 1, ["qa tz oldest", "qa tz minus 1 ms", "qa tz at"]],
    ["gte", 2, ["qa tz oldest", "qa tz minus 1 ms"]],
  ] as const)("AC3-03 %s deletes %i rows", async (operator, count, remaining) => {
    const cutoff = new Date(CUTOFFS[0] ?? "");
    await seedBoundary(cutoff);
    const deleted = await db.emailOutbox.deleteMany({
      where: { createdAt: { [operator]: cutoff } },
    });
    expect(deleted.count).toBe(count);
    const kept = await db.emailOutbox.findMany({
      orderBy: { createdAt: "asc" },
      select: { subject: true },
    });
    expect(kept.map((r) => r.subject)).toEqual(remaining);
  });

  it("AC3-05 the rows live only in the throwaway database", async () => {
    await seedBoundary(new Date(CUTOFFS[0] ?? ""));
    const shared = await withAdmin(async (admin) => {
      const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'nutrelia'");
      return exists.rowCount === 0 ? undefined : urlWith({ database: "nutrelia" });
    });
    if (shared === undefined) return; // no shared database on this server: nothing could have leaked into it
    const outside = await withClient(shared, async (c) => {
      const table = await c.query<{ found: string | null }>(
        "SELECT to_regclass('public.email_outbox') AS found",
      );
      if (table.rows[0]?.found == null) return 0; // an unmigrated shared database holds no outbox rows at all
      return Number(
        (
          await c.query<{ n: string }>(
            "SELECT count(*) AS n FROM email_outbox WHERE subject LIKE 'qa tz%'",
          )
        ).rows[0]?.n,
      );
    });
    expect(outside).toBe(0);
  });
});

describe("AC3-04 test of the test: a shifted session zone is visible to the same checks", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  /** Writes the instant through the query builder on a client whose session starts in `zone`; true when it reads back unchanged. */
  async function roundTrips(zone: string, iso: string): Promise<{ ok: boolean; got: string }> {
    const client = connect(urlWith({ database: database.name, options: `-c TimeZone=${zone}` }));
    try {
      const date = new Date(iso);
      const row = await client.emailOutbox.create({
        data: {
          toAddress: "qa-tz@example.test",
          subject: `shift ${zone}`,
          bodyText: "synthetic",
          createdAt: date,
        },
        select: { id: true },
      });
      const got = await withClient(
        database.url,
        async (c) =>
          (
            await c.query<{ iso: string }>(
              `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS iso FROM email_outbox WHERE id = $1`,
              [row.id],
            )
          ).rows[0]?.iso ?? "",
      );
      return { ok: got === iso, got };
    } finally {
      await client.$disconnect();
    }
  }

  it.each(["America/Los_Angeles", "Asia/Kolkata"])(
    "AC3-04 under %s the round trip fails for at least one instant",
    async (zone) => {
      const results = [];
      for (const { label, iso } of INSTANTS)
        results.push({ label, iso, ...(await roundTrips(zone, iso)) });
      const broken = results.filter((r) => !r.ok);
      console.info(
        `AC3-04 ${zone}: ${String(broken.length)}/${String(results.length)} instants shifted, e.g. ${JSON.stringify(broken.slice(0, 2))}`,
      );
      expect(broken.length).toBeGreaterThan(0);
    },
  );

  /**
   * Writes the four boundary rows from one session zone and runs the `lt` delete from another; returns the count.
   * (QLT-03: write and compare in the SAME shifted zone cancel out, so a boundary check alone cannot see the zone.)
   */
  async function deletedAcrossZones(writeZone: string, deleteZone: string): Promise<number> {
    const cutoff = new Date(CUTOFFS[1] ?? "");
    const writer = connect(
      urlWith({ database: database.name, options: `-c TimeZone=${writeZone}` }),
    );
    const deleter = connect(
      urlWith({ database: database.name, options: `-c TimeZone=${deleteZone}` }),
    );
    try {
      await writer.emailOutbox.deleteMany({});
      for (const delta of [-86_400_000, -1, 0, 1]) {
        await writer.emailOutbox.create({
          data: {
            toAddress: "qa-tz@example.test",
            subject: `b ${String(delta)}`,
            bodyText: "synthetic",
            createdAt: new Date(cutoff.getTime() + delta),
          },
        });
      }
      return (await deleter.emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })).count;
    } finally {
      await writer.$disconnect();
      await deleter.$disconnect();
    }
  }

  it("AC3-04 the boundary alone does not see a zone shift when write and compare share it, but a cross-zone purge does", async () => {
    const sameUtc = await deletedAcrossZones("UTC", "UTC");
    const sameLa = await deletedAcrossZones("America/Los_Angeles", "America/Los_Angeles");
    const acrossLa = await deletedAcrossZones("UTC", "America/Los_Angeles");
    const acrossKolkata = await deletedAcrossZones("UTC", "Asia/Kolkata");
    console.info(
      `AC3-04 boundary counts at the LA gap instant: ${JSON.stringify({ sameUtc, sameLa, acrossLa, acrossKolkata })}`,
    );
    expect(sameUtc).toBe(2);
    // The shift cancels when one zone does both the write and the compare (QLT-03) ...
    expect(sameLa).toBe(2);
    // ... and shows when the writer and the purge disagree, the DEF-015 situation.
    expect(acrossLa).not.toBe(2);
    expect(acrossKolkata).not.toBe(2);
  });
});
