import { cpSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import {
  connect,
  createMigratedDatabase,
  createDatabase,
  snapshotDatabase,
  type TestDatabase,
} from "../../integration/setup";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";
import { createScratchProject } from "../nut-12/helpers";
import { ADDR, BODY, KEY, SUBJECT, captureLogs, type LogCapture } from "./capture";

// NUT-13 QA acceptance against a real PostgreSQL 17 (design AC1-03..AC1-10, AC3-02, AC4-10, AC4-22,
// AC8-01..AC8-11, NFR-01). One scratch database per file; the developer's own integration file is
// never edited. The app modules are loaded fresh, pointed at the scratch database.

const MESSAGE = {
  to: "ana@example.test",
  subject: "Verify your email",
  text: "Open https://example.test/verify?t=1",
};
const DAY = 86_400_000;
const NOW = new Date("2026-12-11T12:00:00.000Z");

describe("NUT-13 QA on PostgreSQL", () => {
  let database: TestDatabase;
  let logs: LogCapture | undefined;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  beforeEach(async () => {
    await database.db.$executeRaw(Prisma.sql`TRUNCATE TABLE email_outbox RESTART IDENTITY`);
  });
  afterEach(async () => {
    logs?.restore();
    logs = undefined;
    const holder = globalThis as typeof globalThis & {
      nutreliaDb?: { $disconnect(): Promise<void> };
    };
    await holder.nutreliaDb?.$disconnect();
    delete holder.nutreliaDb;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function load(settings: Record<string, string> = {}) {
    vi.resetModules();
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", database.url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    // Required on the preview (NUT-98 AC-6); a labelled test constant, never a real key.
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
    return {
      repository: await import("../../../src/server/repositories/email-outbox"),
      email: await import("../../../src/server/services/email"),
      outbox: await import("../../../src/server/services/outbox"),
    };
  }

  const rowCount = (): Promise<number> => database.db.emailOutbox.count();
  async function insertAt(createdAt: Date, subject = "s"): Promise<number> {
    return (
      await database.db.emailOutbox.create({
        data: { toAddress: "a@example.test", subject, bodyText: "b", createdAt },
      })
    ).id;
  }

  describe("AC1-03 / AC1-04 table and migration", () => {
    it("AC1-03 columns, types, primary key and a usable descending index", async () => {
      const columns = await database.db.$queryRaw<
        {
          column_name: string;
          data_type: string;
          is_nullable: string;
          column_default: string | null;
        }[]
      >(
        Prisma.sql`SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = 'email_outbox' ORDER BY ordinal_position`,
      );
      const byName = Object.fromEntries(columns.map((c) => [c.column_name, c]));
      for (const name of ["to_address", "subject", "body_text"]) {
        expect(byName[name]).toMatchObject({ data_type: "text", is_nullable: "NO" });
      }
      expect(byName["created_at"]).toMatchObject({
        data_type: "timestamp with time zone",
        is_nullable: "NO",
      });
      expect(byName["created_at"]?.column_default).toMatch(/CURRENT_TIMESTAMP|now\(\)/i);
      const pk = await database.db.$queryRaw<{ n: number }[]>(
        Prisma.sql`SELECT count(*)::int AS n FROM information_schema.table_constraints WHERE table_name = 'email_outbox' AND constraint_type = 'PRIMARY KEY'`,
      );
      expect(pk[0]?.n).toBe(1);
      const indexes = await database.db.$queryRaw<{ indexname: string; indexdef: string }[]>(
        Prisma.sql`SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'email_outbox' AND indexname <> 'email_outbox_pkey'`,
      );
      expect(indexes.map((i) => i.indexdef).join("\n")).toMatch(/created_at DESC/);
      // Round 2 (STD-01): the index follows the idx_ naming rule of the coding standards.
      expect(indexes.map((i) => i.indexname)).toEqual(["idx_email_outbox_created_at_id"]);
    });

    it("AC1-04 upgrade path: a database at the NUT-12 migration gets only the new one; a second run is a no-op", () => {
      const project = createScratchProject();
      let target: TestDatabase | undefined;
      return (async () => {
        try {
          target = await createDatabase();
          const folders = readdirSync(join(project.dir, "prisma", "migrations"), {
            withFileTypes: true,
          })
            .filter((d) => d.isDirectory())
            .map((d) => d.name)
            .sort();
          const added = folders.find((f) => f.endsWith("_create_email_outbox")) ?? "";
          expect(added).not.toBe("");
          const addedPath = join(project.dir, "prisma", "migrations", added);
          const backup = join(project.dir, "..", `qa-nut13-backup-${String(Date.now())}`);
          cpSync(addedPath, backup, { recursive: true });
          rmSync(addedPath, { recursive: true, force: true });
          const first = project.prisma(["migrate", "deploy"], {
            DATABASE_URL_UNPOOLED: target.url,
          });
          expect(first.status, first.stdout + first.stderr).toBe(0);
          const before = await target.db.$queryRaw<{ migration_name: string }[]>(
            Prisma.sql`SELECT migration_name FROM _prisma_migrations ORDER BY migration_name`,
          );
          expect(before).toHaveLength(folders.length - 1);
          cpSync(backup, addedPath, { recursive: true });
          rmSync(backup, { recursive: true, force: true });
          const second = project.prisma(["migrate", "deploy"], {
            DATABASE_URL_UNPOOLED: target.url,
          });
          expect(second.status, second.stdout + second.stderr).toBe(0);
          expect(second.stdout).toMatch(new RegExp(added));
          const after = await target.db.$queryRaw<{ migration_name: string }[]>(
            Prisma.sql`SELECT migration_name FROM _prisma_migrations ORDER BY migration_name`,
          );
          expect(after.map((r) => r.migration_name)).toEqual(folders);
          const third = project.prisma(["migrate", "deploy"], {
            DATABASE_URL_UNPOOLED: target.url,
          });
          expect(third.stdout).toMatch(/No pending migrations/);
          // The empty-database path is exercised by createMigratedDatabase() for this whole file.
        } finally {
          await target?.drop();
          project.dispose();
        }
      })();
    }, 180_000);

    it("AC1-03 migrate deploy on a fresh database leaves no drift: the schema fingerprint of a second database is identical", async () => {
      const other = await createMigratedDatabase();
      try {
        const a = await snapshotDatabase(database.db);
        const b = await snapshotDatabase(other.db);
        expect(Object.keys(a.tables)).toEqual(Object.keys(b.tables));
        expect(a.migrations).toEqual(b.migrations);
        expect(Object.keys(a.tables)).toContain("email_outbox");
      } finally {
        await other.drop();
      }
    });
  });

  describe("AC1 the outbox transport", () => {
    it("AC1-01 one row, byte-for-byte, created_at within 5 s of the database clock and timezone-aware", async () => {
      const { email } = await load();
      const result = await email.getEmailSender().send(MESSAGE);
      expect(result).toEqual({ ok: true, data: null });
      const [row] = await database.db.$queryRaw<
        { to_address: string; subject: string; body_text: string; skew: number; tz: string }[]
      >(
        Prisma.sql`SELECT to_address, subject, body_text, abs(extract(epoch FROM (now() - created_at)))::float AS skew, pg_typeof(created_at)::text AS tz FROM email_outbox`,
      );
      expect(await rowCount()).toBe(1);
      expect(row).toMatchObject({
        to_address: MESSAGE.to,
        subject: MESSAGE.subject,
        body_text: MESSAGE.text,
        tz: "timestamp with time zone",
      });
      expect(row?.skew).toBeLessThan(5);
    });

    it("AC1-05 values are stored as given: case, unicode, CRLF, edge spaces, 20,000 characters; 20,001 is refused", async () => {
      const { email } = await load();
      const cases = [
        {
          to: "Ana.K+1@Example.test",
          subject: "Grüße \u{1F600} \u0627\u0644\u0639\u0631\u0628\u064A\u0629",
          text: "  a\r\nb\r\n  ",
        },
        // Round 2 (A3): the body limit is 20,000 characters.
        { to: "ana@example.test", subject: "s", text: "x".repeat(20_000) },
      ];
      for (const message of cases)
        expect((await email.getEmailSender().send(message)).ok).toBe(true);
      const rows = await database.db.emailOutbox.findMany({ orderBy: { id: "asc" } });
      expect(rows.map((r) => [r.toAddress, r.subject, r.bodyText.length])).toEqual(
        cases.map((c) => [c.to, c.subject, c.text.length]),
      );
      expect(rows[0]?.bodyText).toBe(cases[0]?.text);
      // Observation recorded in the report: the address is stored exactly as given (not lower-cased or trimmed).
      expect(rows[0]?.toAddress).toBe("Ana.K+1@Example.test");
      // One character over the limit: refused at the port, no row, no database error.
      const before = await database.db.emailOutbox.count();
      const refused = await email
        .getEmailSender()
        .send({ to: "ana@example.test", subject: "s", text: "x".repeat(20_001) });
      expect(refused).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
      expect(await database.db.emailOutbox.count()).toBe(before);
    });

    it("AC1-06 hostile characters are data: the table survives and the text is stored literally", async () => {
      const { email } = await load();
      const hostile = "'; DROP TABLE email_outbox; -- $1 %s \\ \\x00 ${x}";
      expect(
        (await email.getEmailSender().send({ ...MESSAGE, subject: hostile, text: hostile })).ok,
      ).toBe(true);
      const row = await database.db.emailOutbox.findFirstOrThrow();
      expect([row.subject, row.bodyText]).toEqual([hostile, hostile]);
    });

    it("AC1-07 a NUL byte is rejected before the database, no row, nothing logged from the input", async () => {
      logs = captureLogs();
      const { email } = await load();
      for (const message of [
        { ...MESSAGE, subject: "a\u0000b" },
        { ...MESSAGE, text: `${BODY}\u0000` },
      ]) {
        const result = await email.getEmailSender().send(message);
        expect(result.ok).toBe(false);
      }
      expect(await rowCount()).toBe(0);
      expect(logs.text()).not.toContain("SENTINEL_BODY");
    });

    it("AC1-09 50 parallel sends give exactly 50 rows, and the pool stays within its maximum", async () => {
      const { email } = await load();
      const sender = email.getEmailSender();
      const sends = Promise.all(
        Array.from({ length: 50 }, (_x, i) =>
          sender.send({ ...MESSAGE, subject: `m${String(i)}` }),
        ),
      );
      const peak = database.db.$queryRaw<{ n: number }[]>(
        Prisma.sql`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = ${database.name}`,
      );
      const results = await sends;
      expect(results.every((r) => r.ok)).toBe(true);
      expect(await rowCount()).toBe(50);
      expect(new Set((await database.db.emailOutbox.findMany()).map((r) => r.subject)).size).toBe(
        50,
      );
      // App pool max is 5 (src/server/db.ts) plus this test's own client (max 2) and the one sampling query.
      expect((await peak)[0]?.n).toBeLessThanOrEqual(5 + 2 + 2);
    });

    it("AC1-10 with the database unreachable the send returns an error Result within 6 s, never throws, logs a code only", async () => {
      logs = captureLogs();
      const dead = database.url.replace(/:\d+\//, ":1/");
      const { email } = await load({ DATABASE_URL: dead, DATABASE_URL_UNPOOLED: dead });
      const started = Date.now();
      const result = await email
        .getEmailSender()
        .send({ ...MESSAGE, to: ADDR, subject: SUBJECT, text: BODY });
      expect(Date.now() - started).toBeLessThan(6_000);
      expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
      expect(logs.count()).toBeGreaterThan(0);
      for (const sentinel of [
        ADDR,
        SUBJECT,
        "SENTINEL_BODY_5d7e",
        KEY,
        "ECONNREFUSED",
        "localhost:1",
      ])
        expect(logs.text()).not.toContain(sentinel);
      expect(JSON.stringify(result)).not.toContain(ADDR);
    });
  });

  describe("AC3-02 D3 on the real database", () => {
    it("preview + outbox: 50 parallel messages give 50 rows (not 100)", async () => {
      const { email } = await load({ APP_ENV: "preview" });
      const sender = email.getEmailSender();
      await Promise.all(
        Array.from({ length: 50 }, (_x, i) =>
          sender.send({ ...MESSAGE, subject: `p${String(i)}` }),
        ),
      );
      expect(await rowCount()).toBe(50);
    });

    it("preview + resend with a failing provider still writes exactly one copy (resend module stubbed, no network)", async () => {
      vi.doMock("resend", () => ({
        Resend: class {
          emails = {
            send: () =>
              Promise.resolve({
                data: null,
                error: { statusCode: 500, name: "x", message: "m" },
                headers: {},
              }),
          };
        },
      }));
      const { email } = await load({
        APP_ENV: "preview",
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: KEY,
        EMAIL_FROM: "Nutrelia <noreply@example.test>",
      });
      // NUT-98 AC-2: on the preview Resend is called only for a provider test sink.
      const result = await email
        .getEmailSender()
        .send({ ...MESSAGE, to: "delivered+qa-failing@resend.dev" });
      vi.doUnmock("resend");
      expect(result.ok).toBe(false);
      expect(await rowCount()).toBe(1);
    });

    it("AC5-03 resend on ci: no row after success or failure", async () => {
      vi.doMock("resend", () => ({
        Resend: class {
          emails = { send: () => Promise.resolve({ data: { id: "1" }, error: null, headers: {} }) };
        },
      }));
      const { email } = await load({
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: KEY,
        EMAIL_FROM: "Nutrelia <noreply@example.test>",
      });
      expect((await email.getEmailSender().send(MESSAGE)).ok).toBe(true);
      vi.doUnmock("resend");
      expect(await rowCount()).toBe(0);
    });
  });

  // NUT-98 AC-3 contract change: the list shows only rows from the last 7 days on every environment, so
  // the bulk rows are dated from one day ago (they used to sit at 2026-01-01, which is now purged).
  describe("AC4-10 / AC4-22 the list query with 10,000 rows", () => {
    it.each([0, 1, 99, 100, 101])(
      "returns min(%i, 100) rows, newest first, the 100 newest",
      async (n) => {
        const { outbox } = await load();
        await database.db.$executeRaw(
          Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at) SELECT 'a@example.test', 'm' || g, 'b', now() - interval '1 day' + g * interval '1 minute' FROM generate_series(1, ${n}) g`,
        );
        const rows = await outbox.listOutboxMessages();
        expect(rows).toHaveLength(Math.min(n, 100));
        if (n > 0) expect(rows[0]?.subject).toBe(`m${String(n)}`);
        if (n > 100) {
          expect(rows.at(-1)?.subject).toBe(`m${String(n - 99)}`); // the 100th newest is present
          expect(rows.map((r) => r.subject)).not.toContain("m1"); // the 101st newest is absent
        }
      },
    );

    it("10,000 rows: 100 returned fast, index scan with a limit and no Sort node", async () => {
      const { outbox } = await load();
      await database.db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at) SELECT 'a@example.test', 'm' || g, repeat('x', 200), now() - interval '1 day' + g * interval '1 second' FROM generate_series(1, 10000) g`,
      );
      await database.db.$executeRaw(Prisma.sql`ANALYZE email_outbox`);
      const timings: number[] = [];
      for (let i = 0; i < 10; i++) {
        const started = performance.now();
        const rows = await outbox.listOutboxMessages();
        timings.push(performance.now() - started);
        expect(rows).toHaveLength(100);
      }
      timings.sort((a, b) => a - b);
      console.info(
        `NFR-01 listOutboxMessages over 10,000 rows: p95 ${String(timings[9]?.toFixed(1))} ms, min ${String(timings[0]?.toFixed(1))} ms`,
      );
      expect(timings[9]).toBeLessThan(1_500);
      const plan = await database.db.$transaction(async (tx) => {
        await tx.$executeRaw(Prisma.sql`SET LOCAL enable_seqscan = off`);
        return tx.$queryRaw<Record<string, string>[]>(
          Prisma.sql`EXPLAIN SELECT * FROM email_outbox ORDER BY created_at DESC, id DESC LIMIT 100`,
        );
      });
      const text = plan.map((r) => Object.values(r).join("")).join("\n");
      expect(text).toMatch(/Index Scan/);
      expect(text).toMatch(/Limit/);
      expect(text).not.toMatch(/\bSort\b/);
    });
  });

  describe("AC8 deleteOutboxOlderThan", () => {
    it("AC8-01 removes 8 d and 7 d + 1 min, keeps 7 d - 1 min, 6 d, now and +1 h; returns the count 2 as a number", async () => {
      const { repository } = await load();
      const now = Date.now();
      await insertAt(new Date(now - 8 * DAY), "old8");
      await insertAt(new Date(now - 7 * DAY - 60_000), "old7m");
      for (const [label, offset] of [
        ["keep7p", -7 * DAY + 60_000],
        ["keep6", -6 * DAY],
        ["keepNow", 0],
        ["keepFuture", 3_600_000],
      ] as const) {
        await insertAt(new Date(now + offset), label);
      }
      const deleted = await repository.deleteOutboxOlderThan(7);
      expect(typeof deleted).toBe("number");
      expect(deleted).toBe(2);
      expect(
        (await database.db.emailOutbox.findMany({ orderBy: { id: "asc" } })).map((r) => r.subject),
      ).toEqual(["keep7p", "keep6", "keepNow", "keepFuture"]);
    });

    it("AC8-02 exact boundary with a fixed clock: cutoff kept, cutoff - 1 ms deleted, cutoff + 1 ms kept", async () => {
      const { repository } = await load();
      const cutoff = new Date(NOW.getTime() - 7 * DAY);
      expect(cutoff.toISOString()).toBe("2026-12-04T12:00:00.000Z");
      await insertAt(cutoff, "at");
      expect(await repository.deleteOutboxOlderThan(7, NOW)).toBe(0);
      await insertAt(new Date(cutoff.getTime() + 1), "plus1");
      expect(await repository.deleteOutboxOlderThan(7, NOW)).toBe(0);
      await insertAt(new Date(cutoff.getTime() - 1), "minus1");
      expect(await repository.deleteOutboxOlderThan(7, NOW)).toBe(1);
      expect(
        (await database.db.emailOutbox.findMany({ orderBy: { id: "asc" } })).map((r) => r.subject),
      ).toEqual(["at", "plus1"]);
      // days = 1 and days = 365 with the same clock.
      await database.db.emailOutbox.deleteMany();
      await insertAt(new Date(NOW.getTime() - DAY), "d1-at");
      await insertAt(new Date(NOW.getTime() - DAY - 1), "d1-old");
      expect(await repository.deleteOutboxOlderThan(1, NOW)).toBe(1);
      await insertAt(new Date(NOW.getTime() - 365 * DAY - 1), "d365-old");
      expect(await repository.deleteOutboxOlderThan(365, NOW)).toBe(1);
      expect(await rowCount()).toBe(1);
    });

    it("AC8-03 only email_outbox changes: every other table keeps its row count and content hash", async () => {
      const { repository } = await load();
      await insertAt(new Date(Date.now() - 30 * DAY));
      const before = await snapshotDatabase(database.db);
      expect(await repository.deleteOutboxOlderThan(7)).toBe(1);
      const after = await snapshotDatabase(database.db);
      const others = (tables: typeof before.tables): Record<string, unknown> =>
        Object.fromEntries(Object.entries(tables).filter(([name]) => name !== "email_outbox"));
      expect(others(after.tables)).toEqual(others(before.tables));
      expect(after.migrations).toEqual(before.migrations);
    });

    it("AC8-04 empty table returns 0 and a second run returns 0", async () => {
      const { repository } = await load();
      expect(await repository.deleteOutboxOlderThan(7)).toBe(0);
      await insertAt(new Date(Date.now() - 30 * DAY));
      expect(await repository.deleteOutboxOlderThan(7)).toBe(1);
      expect(await repository.deleteOutboxOlderThan(7)).toBe(0);
    });

    const BAD_DAYS: readonly unknown[] = [
      0,
      -1,
      0.5,
      1.0000001,
      Number.NaN,
      Infinity,
      -Infinity,
      "7",
      null,
      undefined,
      true,
      [],
      {},
      1e9,
      2 ** 31,
      Number.MAX_SAFE_INTEGER,
      36_501,
      1n,
    ];
    it("AC8-05 every bad `days` is rejected and deletes nothing; no database error text reaches the caller", async () => {
      const { repository } = await load();
      for (let i = 0; i < 5; i++)
        await insertAt(new Date(Date.now() - (30 + i) * DAY), `old${String(i)}`);
      await insertAt(new Date(), "new");
      const report: string[] = [];
      for (const days of BAD_DAYS) {
        let outcome: string;
        try {
          const result = await repository.deleteOutboxOlderThan(days as number);
          outcome = `RETURNED ${String(result)}`;
        } catch (error) {
          outcome = `THROWS ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`;
        }
        report.push(
          `${typeof days === "bigint" ? `${String(days)}n` : days === undefined ? "undefined" : JSON.stringify(days)} -> ${outcome}`,
        );
        expect(await rowCount(), `days=${String(days)}`).toBe(6);
        expect(outcome, `days=${String(days)}`).toMatch(/^THROWS AppError: Retention must be/);
        expect(outcome).not.toMatch(/prisma|postgres|relation|invalid input|P\d{4}/i);
      }
      console.info(`AC8-05 results:\n${report.join("\n")}`);
      for (const days of [1, 7, 365])
        expect(typeof (await repository.deleteOutboxOlderThan(days))).toBe("number");
    });

    it("AC8-06 a SQL fragment forced through the type system deletes nothing and leaves the table intact", async () => {
      const { repository } = await load();
      await insertAt(new Date(Date.now() - 30 * DAY));
      await expect(
        repository.deleteOutboxOlderThan(
          "7 days'; DROP TABLE email_outbox; --" as unknown as number,
        ),
      ).rejects.toThrow();
      expect(await rowCount()).toBe(1);
    });

    it("AC8-07 10,000 rows with 9,000 old: one call within 2 s, exact count, the 1,000 recent rows remain", async () => {
      const { repository } = await load();
      await database.db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at) SELECT 'a@example.test', 'o' || g, 'b', now() - interval '30 days' - g * interval '1 second' FROM generate_series(1, 9000) g`,
      );
      await database.db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at) SELECT 'a@example.test', 'n' || g, 'b', now() - g * interval '1 second' FROM generate_series(1, 1000) g`,
      );
      const started = performance.now();
      const deleted = await repository.deleteOutboxOlderThan(7);
      const elapsed = performance.now() - started;
      console.info(`NFR-01 deleteOutboxOlderThan 9,000 of 10,000 rows: ${elapsed.toFixed(0)} ms`);
      expect(deleted).toBe(9000);
      expect(elapsed).toBeLessThan(2_000);
      expect(await rowCount()).toBe(1000);
    });

    it("AC8-07 a concurrent insert during the delete is neither lost nor deleted", async () => {
      const { repository } = await load();
      for (let i = 0; i < 200; i++) await insertAt(new Date(Date.now() - 30 * DAY - i));
      const [deleted] = await Promise.all([
        repository.deleteOutboxOlderThan(7),
        insertAt(new Date(), "fresh"),
      ]);
      expect(deleted).toBe(200);
      expect((await database.db.emailOutbox.findMany()).map((r) => r.subject)).toEqual(["fresh"]);
    });

    // DEF-015 contract change (NUT-98 AC-7, docs/07-qa/NUT-98-test-cases.md section 6). The delete used
    // to bind an explicit UTC string (round 2), so the deleted set was exact in every session zone and
    // this check ran in four zones. It now binds a Date through the query builder (C42, D-025 (2)
    // exception (d) lapsed), which PostgreSQL reads in the session zone: the set is exact because every
    // session is UTC (C41, NUT-149), which tests/integration/database-timezone.test.ts and
    // tests/config/session-zone-guard.test.ts guard. The three non-UTC cases are retired with this
    // record, not skipped; the same boundary rows run under the enforced default below.
    const zoneCheck = async (zone: string): Promise<void> => {
      // The session zone is set through the connection URL (startup option), for the test client and the app alike.
      const zonedUrl = `${database.url}?options=${encodeURIComponent(`-c TimeZone=${zone}`)}`;
      const fresh = connect(zonedUrl);
      try {
        const [shown] = await fresh.$queryRaw<{ TimeZone: string }[]>(Prisma.sql`SHOW TIME ZONE`);
        expect(shown?.TimeZone).toBe(zone);
        const { repository } = await load({
          DATABASE_URL: zonedUrl,
          DATABASE_URL_UNPOOLED: zonedUrl,
        });
        const cutoff = new Date(NOW.getTime() - 7 * DAY);
        // Rows go in through SQL with an explicit instant, so only the app's delete path is under test.
        for (const [offset, subject] of [
          [0, "at"],
          [-1, "minus1"],
          [1, "plus1"],
          [-DAY, "oldest"],
        ] as const) {
          const at = new Date(cutoff.getTime() + offset).toISOString();
          await fresh.$executeRaw(
            Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at) VALUES ('a@example.test', ${subject}, 'b', ${at}::timestamptz)`,
          );
        }
        const [stored] = await fresh.$queryRaw<{ iso: string }[]>(
          Prisma.sql`SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS') AS iso FROM email_outbox WHERE subject = 'at'`,
        );
        expect(stored?.iso).toBe("2026-12-04T12:00:00.000");
        expect(await repository.deleteOutboxOlderThan(7, NOW)).toBe(2);
        expect(
          (await fresh.emailOutbox.findMany({ orderBy: { id: "asc" } })).map((r) => r.subject),
        ).toEqual(["at", "plus1"]);
      } finally {
        await fresh.$disconnect();
      }
    };
    it("AC8-08 database time zone UTC: the deleted set is exact", () => zoneCheck("UTC"));

    it("AC8-11 an invalid `now` is rejected and deletes nothing; year 9999 deletes every older row with the exact count", async () => {
      const { repository } = await load();
      await insertAt(new Date(Date.now() - 30 * DAY));
      await insertAt(new Date());
      // Round 2 (B3): an unusable clock is a typed VALIDATION error with a fixed message, not a driver error.
      // Years outside 0000..9999 cannot be written as a four-digit ISO instant, so they are refused too.
      for (const [label, now] of [
        ["Invalid Date", new Date(Number.NaN)],
        ["string", "2026-12-11"],
        ["null", null],
        ["object", {}],
        ["number", 5],
        ["year 10000", new Date("+010000-01-20T00:00:00Z")],
        ["year before 0000", new Date("0000-01-05T00:00:00Z")],
      ] as const) {
        const error: unknown = await repository
          .deleteOutboxOlderThan(7, now as unknown as Date)
          .then(
            () => undefined,
            (caught: unknown) => caught,
          );
        // Matched by name: `load()` resets the module registry, so the class is not the one imported here.
        expect(error, label).toMatchObject({
          name: "AppError",
          code: "VALIDATION",
          message: "The clock must be a valid date.",
        });
        expect(await rowCount(), label).toBe(2);
      }
      expect(await repository.deleteOutboxOlderThan(7, new Date("9999-01-01T00:00:00Z"))).toBe(2);
    });
  });
});
