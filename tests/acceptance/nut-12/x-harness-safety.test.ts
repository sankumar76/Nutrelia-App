import { describe, expect, it } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import { assertLocalDatabase } from "../../integration/setup";
import { SENTINEL, adminUrl, connect, createMigratedDatabase, schemaFingerprint } from "./helpers";

// X-01 / X-02: the integration harness is the only thing between the test suite and a hosted
// database. It creates and drops databases, so it must refuse anything that is not this machine.

describe("X-01: assertLocalDatabase refuses every non-local host before any connection", () => {
  it.each([
    [
      "Neon pooled host",
      `postgresql://u:${SENTINEL}@ep-quiet-1234-pooler.ap-southeast-1.aws.neon.tech/db?sslmode=require`,
    ],
    ["look-alike prefix", `postgresql://u:${SENTINEL}@localhost.example.test/db`],
    ["look-alike suffix", `postgresql://u:${SENTINEL}@127.0.0.1.example.test/db`],
    [
      "userinfo trick: localhost as the user",
      `postgresql://localhost:${SENTINEL}@remote.example.test/db`,
    ],
    ["another loopback-looking address", `postgresql://u:${SENTINEL}@[::2]/db`],
    ["private network address", `postgresql://u:${SENTINEL}@10.0.0.5/db`],
  ])("%s", (_name, url) => {
    let message = "";
    try {
      assertLocalDatabase(url);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("Refusing");
    expect(message).not.toContain(SENTINEL);
    expect(message).not.toContain("neon");
  });

  it("refuses a value that is not a URL, without echoing it", () => {
    expect(() => {
      assertLocalDatabase(`not a url ${SENTINEL}`);
    }).toThrow(/Refusing/);
    try {
      assertLocalDatabase(`not a url ${SENTINEL}`);
    } catch (error) {
      expect(String(error)).not.toContain(SENTINEL);
    }
  });

  it.each([
    "postgresql://u:p@localhost:5432/db",
    "postgresql://u:p@127.0.0.1:55432/db",
    "postgresql://u:p@[::1]:5432/db",
  ])("accepts %s", (url) => {
    expect(() => {
      assertLocalDatabase(url);
    }).not.toThrow();
  });

  // DEF-003 (Sev-4, fixed): libpq and node-postgres let a `host` query parameter override the host
  // part, so this URL names a local host to a URL check and a hosted one to the driver. The check
  // now resolves the host the way the driver does (it was `it.fails` while the gap was open).
  it("DEF-003 refuses a URL whose host query parameter points elsewhere", () => {
    expect(() => {
      assertLocalDatabase("postgresql://u:p@localhost/db?host=ep-quiet-1234.example.test");
    }).toThrow(/Refusing/);
  });

  it.each([
    ["host parameter", "postgresql://u:p@localhost/db?host=ep-quiet-1234.example.test"],
    ["hostaddr parameter", "postgresql://u:p@localhost/db?hostaddr=203.0.113.7"],
    [
      "remote host in the URL, local host parameter",
      "postgresql://u:p@db.example.test/db?host=localhost",
    ],
    ["empty host with a remote host parameter", "postgresql://u:p@/db?host=db.example.test"],
  ])("DEF-003 refuses a URL with a remote target in the %s", (_name, url) => {
    expect(() => {
      assertLocalDatabase(url);
    }).toThrow(/Refusing/);
  });

  it("DEF-003 still accepts a local host named again in the host parameter", () => {
    expect(() => {
      assertLocalDatabase("postgresql://u:p@localhost:5432/db?host=127.0.0.1");
    }).not.toThrow();
  });
});

describe("X-02: a test database is its own database and is gone afterwards", () => {
  it("creates nutrelia_test_<random>, leaves the admin database untouched and removes its own on drop", async () => {
    const admin = connect(adminUrl());
    try {
      const [home] = await admin.$queryRaw<{ name: string }[]>(
        Prisma.sql`SELECT current_database() AS name`,
      );
      const before = await schemaFingerprintOrEmpty(admin);

      const database = await createMigratedDatabase();
      expect(database.name).toMatch(/^nutrelia_test_[0-9a-f]{12}$/);
      expect(database.name).not.toBe(home?.name);
      await database.drop();

      const [left] = await admin.$queryRaw<{ count: number }[]>(
        Prisma.sql`SELECT count(*)::int AS count FROM pg_database WHERE datname = ${database.name}`,
      );
      expect(left?.count).toBe(0);
      expect(await schemaFingerprintOrEmpty(admin)).toBe(before);
    } finally {
      await admin.$disconnect();
    }
  });
});

/** The admin database may or may not have been migrated by a developer; either way it must not change. */
async function schemaFingerprintOrEmpty(db: ReturnType<typeof connect>): Promise<string> {
  const [exists] = await db.$queryRaw<{ present: boolean }[]>(
    Prisma.sql`SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS present`,
  );
  return exists?.present === true ? schemaFingerprint(db) : "unmigrated";
}
