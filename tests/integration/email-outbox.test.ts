import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import type * as RepositoryTypes from "../../src/server/repositories/email-outbox";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// NUT-13 against a real PostgreSQL 17 (architecture section 13: no database mocks). Every case
// loads the app modules fresh, pointed at this file's own throwaway database.

type Settings = Readonly<Record<string, string>>;
type RepositoryModule = typeof RepositoryTypes;

const message = {
  to: "ana@example.test",
  subject: "Verify your email",
  text: "Open https://example.test/verify?t=1",
};
// NUT-98 AC-2: on the preview Resend is called for the provider's test sinks only; a reserved
// domain such as example.test goes to the outbox alone. The rows that expect a provider call use this.
const sinkMessage = { ...message, to: "delivered+t1@resend.dev" };
const realMessage = { ...message, to: "name@gmail.com" };

// cast: globalThis has no typed slot for the singleton that src/server/db.ts keeps there.
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

async function dropClient(): Promise<void> {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
}

describe("NUT-13 email outbox on PostgreSQL", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  async function load(settings: Settings = {}) {
    vi.resetModules();
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", database.url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    // Required on the preview (NUT-98 AC-6); harmless elsewhere. A labelled test constant, never a real key.
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
    return {
      repository: await import("../../src/server/repositories/email-outbox"),
      email: await import("../../src/server/services/email"),
      outbox: await import("../../src/server/services/outbox"),
    };
  }

  beforeEach(async () => {
    await database.db.$executeRaw(Prisma.sql`TRUNCATE TABLE email_outbox RESTART IDENTITY`);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await dropClient();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.doUnmock("resend");
    vi.doUnmock("../../src/server/repositories/email-outbox");
  });

  async function insertAt(createdAt: Date, subject = "s"): Promise<void> {
    await database.db.emailOutbox.create({
      data: { toAddress: "a@example.test", subject, bodyText: "b", createdAt },
    });
  }

  async function count(): Promise<number> {
    return database.db.emailOutbox.count();
  }

  describe("AC-1 the outbox transport", () => {
    it("AC-1 writes one row with the message as given and a database timestamp", async () => {
      const { email } = await load();
      const text = "  line one\r\n'; DROP TABLE email_outbox; -- $1 %\\ \u{1F600}  ";
      const before = Date.now();
      const result = await email.getEmailSender().send({ ...message, text });
      expect(result).toEqual({ ok: true, data: null });

      const rows = await database.db.emailOutbox.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        toAddress: message.to,
        subject: message.subject,
        bodyText: text,
      });
      expect(Math.abs((rows[0]?.createdAt.getTime() ?? 0) - before)).toBeLessThan(5_000);
    });

    it("AC-1 stores the longest allowed body (20,000 characters) unchanged", async () => {
      const { email } = await load();
      const text = "x".repeat(20_000);
      expect((await email.getEmailSender().send({ ...message, text })).ok).toBe(true);
      expect((await database.db.emailOutbox.findFirstOrThrow()).bodyText).toHaveLength(20_000);
    });

    it("AC-1 refuses a body above 20,000 characters and writes no row (PRF-02)", async () => {
      const { email } = await load();
      const result = await email.getEmailSender().send({ ...message, text: "x".repeat(20_001) });
      expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
      expect(await count()).toBe(0);
    });

    it("AC-1 writes no row for a message that fails validation", async () => {
      const { email } = await load();
      const result = await email.getEmailSender().send({ ...message, to: "a@b" });
      expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
      expect(await count()).toBe(0);
    });

    it("AC-1 returns an error Result and does not throw when the database is unreachable", async () => {
      const { email } = await load({
        DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:1/none",
      });
      const result = await email.getEmailSender().send(message);
      expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
      expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("example.test");
    });

    it("AC-1 creates the table with a timestamptz column and an index for newest-first reads", async () => {
      const columns = await database.db.$queryRaw<{ column_name: string; data_type: string }[]>(
        Prisma.sql`SELECT column_name, data_type FROM information_schema.columns
                   WHERE table_name = 'email_outbox' ORDER BY ordinal_position`,
      );
      expect(columns.map((column) => column.column_name)).toEqual([
        "id",
        "to_address",
        "subject",
        "body_text",
        "created_at",
      ]);
      expect(columns.find((column) => column.column_name === "created_at")?.data_type).toBe(
        "timestamp with time zone",
      );
      const indexes = await database.db.$queryRaw<{ indexdef: string }[]>(
        Prisma.sql`SELECT indexdef FROM pg_indexes WHERE tablename = 'email_outbox'`,
      );
      expect(indexes.some((index) => /created_at DESC, id DESC/.test(index.indexdef))).toBe(true);
    });
  });

  describe("AC-3 the preview copy", () => {
    function stubResend(answer: () => Promise<unknown>) {
      const send = vi.fn(answer);
      vi.doMock("resend", () => ({
        Resend: class {
          readonly emails = { send };
        },
      }));
      return send;
    }
    const resend: Settings = {
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
      EMAIL_FROM: "Nutrelia <noreply@example.test>",
    };
    const accepted = () => Promise.resolve({ data: { id: "stub" }, error: null, headers: null });

    it("AC-3 writes exactly one row on preview with the outbox transport", async () => {
      const { email } = await load({ APP_ENV: "preview" });
      await email.getEmailSender().send(message);
      expect(await count()).toBe(1);
    });

    it("AC-3 sends through the provider and writes one copy on preview with resend", async () => {
      const send = stubResend(accepted);
      const { email } = await load({ ...resend, APP_ENV: "preview" });
      expect((await email.getEmailSender().send(sinkMessage)).ok).toBe(true);
      expect(send).toHaveBeenCalledTimes(1);
      expect(await count()).toBe(1);
    });

    it("AC-3 keeps the copy when the provider fails on preview, and AC-6 returns the error", async () => {
      stubResend(() => Promise.resolve({ data: null, error: { statusCode: 500, name: "x" } }));
      const { email } = await load({ ...resend, APP_ENV: "preview" });
      expect((await email.getEmailSender().send(sinkMessage)).ok).toBe(false);
      expect(await count()).toBe(1);
    });

    it.each(["local", "ci"])("AC-5 writes no row with resend on %s", async (appEnv) => {
      const send = stubResend(accepted);
      const { email } = await load({ ...resend, APP_ENV: appEnv });
      expect((await email.getEmailSender().send(message)).ok).toBe(true);
      expect(send).toHaveBeenCalledTimes(1);
      expect(await count()).toBe(0);
    });

    it("AC-3 answers ok when the provider accepted the mail and only the copy failed", async () => {
      stubResend(accepted);
      const { email } = await load({
        ...resend,
        APP_ENV: "preview",
        DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:1/none",
      });
      expect((await email.getEmailSender().send(sinkMessage)).ok).toBe(true);
    });
  });

  // NUT-98 AC-2 and AC-7 (C45): on the preview only made-up recipients are stored or sent, whatever
  // the transport. Real PostgreSQL, the provider SDK replaced by a counter.
  describe("NUT-98 AC-2 preview recipients (C45)", () => {
    function stubSdk() {
      const send = vi.fn(() =>
        Promise.resolve({ data: { id: "stub" }, error: null, headers: null }),
      );
      vi.doMock("resend", () => ({
        Resend: class {
          readonly emails = { send };
        },
      }));
      return send;
    }
    const resend: Settings = {
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
      EMAIL_FROM: "Nutrelia <noreply@example.test>",
    };

    it.each([
      ["outbox", {}],
      ["resend", resend],
    ])(
      "AC-2 %s: a send to a real-looking address returns VALIDATION, writes no row and calls no SDK",
      async (_transport, settings) => {
        const send = stubSdk();
        const { email } = await load({ ...settings, APP_ENV: "preview" });
        const result = await email.getEmailSender().send(realMessage);
        expect(result).toMatchObject({
          ok: false,
          error: { code: "VALIDATION", fieldErrors: { to: ["Email.recipientNotAllowed"] } },
        });
        expect(await count()).toBe(0);
        expect(send).not.toHaveBeenCalled();
        // C100: one fixed OPS_EVENTS line (architecture 9.3), level error, no other field.
        expect(console.error).toHaveBeenCalledExactlyOnceWith(
          JSON.stringify({ level: "error", event: "email.preview.recipient_refused" }),
        );
        expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("gmail");
      },
    );

    it("AC-2 resend: a reserved-domain recipient writes one row and calls no SDK", async () => {
      const send = stubSdk();
      const { email } = await load({ ...resend, APP_ENV: "preview" });
      expect((await email.getEmailSender().send(message)).ok).toBe(true);
      expect(send).not.toHaveBeenCalled();
      expect(await count()).toBe(1);
      expect((await database.db.emailOutbox.findFirstOrThrow()).toAddress).toBe(message.to);
    });

    it("AC-2 resend: a test sink is sent through the provider and copied to the outbox", async () => {
      const send = stubSdk();
      const { email } = await load({ ...resend, APP_ENV: "preview" });
      expect((await email.getEmailSender().send(sinkMessage)).ok).toBe(true);
      expect(send).toHaveBeenCalledTimes(1);
      expect(await count()).toBe(1);
    });

    it.each(["local", "ci"])(
      "AC-2 %s: behaviour is unchanged, a real-looking address is still stored",
      async (appEnv) => {
        const { email } = await load({ APP_ENV: appEnv });
        expect((await email.getEmailSender().send(realMessage)).ok).toBe(true);
        expect(await count()).toBe(1);
      },
    );

    it("AC-2 a refused send leaves every table as it was", async () => {
      stubSdk();
      const { email } = await load({ ...resend, APP_ENV: "preview" });
      const tables = async (): Promise<number[]> =>
        Promise.all([database.db.emailOutbox.count(), database.db.appUser.count()]);
      const before = await tables();
      await email.getEmailSender().send(realMessage);
      expect(await tables()).toEqual(before);
    });
  });

  // NUT-98 AC-3 (C45 read path): what the mailbox page may list, on a real database.
  describe("NUT-98 AC-3 the read filter", () => {
    const day = 86_400_000;

    async function insertTo(toAddress: string, createdAt: Date, subject = "s"): Promise<void> {
      await database.db.emailOutbox.create({
        data: { toAddress, subject, bodyText: "b", createdAt },
      });
    }

    it("AC-3 never lists a hand-seeded real-looking row on the preview, and lists the synthetic ones", async () => {
      const { outbox } = await load({ APP_ENV: "preview" });
      const t = new Date();
      await insertTo("name@gmail.com", t, "real");
      await insertTo("a@example.com.evil.io", t, "look-alike");
      await insertTo("ana@example.test", t, "reserved");
      await insertTo("Delivered+T1@Resend.DEV", t, "sink");
      expect((await outbox.listOutboxMessages()).map((row) => row.subject).toSorted()).toEqual([
        "reserved",
        "sink",
      ]);
    });

    it("AC-3 keeps real-looking rows visible off the preview: the address filter is preview only", async () => {
      const { outbox } = await load({ APP_ENV: "ci" });
      await insertTo("name@gmail.com", new Date(), "real");
      expect((await outbox.listOutboxMessages()).map((row) => row.subject)).toEqual(["real"]);
    });

    it.each(["local", "ci", "preview"])(
      "AC-3 hides rows older than 7 days on %s and lists a row exactly 7 days old",
      async (appEnv) => {
        const { outbox } = await load({ APP_ENV: appEnv });
        const now = new Date("2026-12-10T12:00:00.000Z");
        await insertTo("a@example.test", new Date(now.getTime() - 8 * day), "8 days");
        await insertTo("a@example.test", new Date(now.getTime() - 7 * day - 1), "1 ms older");
        await insertTo("a@example.test", new Date(now.getTime() - 7 * day), "exactly 7 days");
        await insertTo("a@example.test", new Date(now.getTime() - 7 * day + 1), "1 ms newer");
        await insertTo("a@example.test", new Date(now.getTime() - day), "1 day");
        expect((await outbox.listOutboxMessages(now)).map((row) => row.subject)).toEqual([
          "1 day",
          "1 ms newer",
          "exactly 7 days",
        ]);
      },
    );

    it("AC-3 filters after the newest-100 query: 100 newer real-looking rows hide the older test rows", async () => {
      const { outbox } = await load({ APP_ENV: "preview" });
      const now = new Date();
      for (let n = 0; n < 100; n += 1) {
        await insertTo("name@gmail.com", new Date(now.getTime() - n * 1000), `real ${String(n)}`);
      }
      await insertTo("a@example.test", new Date(now.getTime() - 3_600_000), "older synthetic");
      expect(await outbox.listOutboxMessages(now)).toEqual([]);
    });

    it("AC-3 lists a fresh synthetic row on the preview (raw SQL is guarded by the C44 source scan, not here)", async () => {
      const { outbox } = await load({ APP_ENV: "preview" });
      await insertTo("a@example.test", new Date(), "s");
      expect(await outbox.listOutboxMessages()).toHaveLength(1);
    });
  });

  describe("AC-4 the mailbox query", () => {
    it("AC-4 lists newest first and orders equal timestamps by id, newest first", async () => {
      const { repository } = await load();
      const t1 = new Date("2026-12-01T10:00:00Z");
      const t2 = new Date("2026-12-02T10:00:00Z");
      const t3 = new Date("2026-12-03T10:00:00Z");
      await insertAt(t2, "t2");
      await insertAt(t3, "first at t3");
      await insertAt(t1, "t1");
      await insertAt(t3, "second at t3");

      const listed = await repository.listNewestOutboxMessages(100);
      expect(listed.map((row) => row.subject)).toEqual(["second at t3", "first at t3", "t2", "t1"]);
    });

    it("AC-4 returns at most the newest 100 of 101 rows", async () => {
      const { outbox } = await load();
      await database.db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at)
                   SELECT 'a@example.test', 'row ' || n, 'b', now() - make_interval(mins => n)
                   FROM generate_series(1, 101) AS n`,
      );
      const listed = await outbox.listOutboxMessages();
      expect(outbox.OUTBOX_PAGE_SIZE).toBe(100);
      expect(listed).toHaveLength(100);
      expect(listed[0]?.subject).toBe("row 1");
      expect(listed.at(-1)?.subject).toBe("row 100");
    });

    it("AC-4 names the index idx_email_outbox_created_at_id (naming rule, STD-01)", async () => {
      const indexes = await database.db.$queryRaw<{ indexname: string }[]>(
        Prisma.sql`SELECT indexname FROM pg_indexes WHERE tablename = 'email_outbox' ORDER BY 1`,
      );
      expect(indexes.map((row) => row.indexname)).toEqual([
        "email_outbox_pkey",
        "idx_email_outbox_created_at_id",
      ]);
    });

    it("AC-4 uses the index: no sort step in the plan for newest first", async () => {
      await load();
      await database.db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at)
                   SELECT 'a@example.test', 's', 'b', now() - make_interval(secs => n)
                   FROM generate_series(1, 2000) AS n`,
      );
      await database.db.$executeRaw(Prisma.sql`ANALYZE email_outbox`);
      const plan = await database.db.$transaction(async (tx) => {
        await tx.$executeRaw(Prisma.sql`SET LOCAL enable_seqscan = off`);
        return tx.$queryRaw<{ "QUERY PLAN": string }[]>(
          Prisma.sql`EXPLAIN SELECT * FROM email_outbox ORDER BY created_at DESC, id DESC LIMIT 100`,
        );
      });
      const text = plan.map((line) => line["QUERY PLAN"]).join("\n");
      expect(text).toMatch(/Index/);
      expect(text).not.toMatch(/Sort/);
    });
  });

  // NUT-98 AC-5 (C42): purge on write. The row is inserted first, then rows older than 7 days go.
  describe("NUT-98 AC-5 purge on write", () => {
    const day = 86_400_000;

    async function seedAged(): Promise<void> {
      const now = Date.now();
      await insertAt(new Date(now - 8 * day), "8 days");
      await insertAt(new Date(now - 7 * day - 60_000), "7 days and a minute");
      await insertAt(new Date(now - 7 * day + 60_000), "7 days less a minute");
      await insertAt(new Date(now - 3_600_000), "1 hour");
    }

    it.each(["local", "ci", "preview"])(
      "AC-5 a send on %s inserts the row, then removes rows older than 7 days",
      async (appEnv) => {
        const { email } = await load({ APP_ENV: appEnv });
        await seedAged();
        expect((await email.getEmailSender().send(message)).ok).toBe(true);
        const kept = (await database.db.emailOutbox.findMany({ orderBy: { id: "asc" } })).map(
          (row) => row.subject,
        );
        expect(kept).toEqual(["7 days less a minute", "1 hour", message.subject]);
      },
    );

    // The purge is replaced by a stand-in for the service's own import (an ES module namespace
    // cannot be spied on), keeping the real repository for everything else.
    function stubPurge(purge: () => Promise<number>) {
      const stub = vi.fn(purge);
      vi.doMock("../../src/server/repositories/email-outbox", async (importOriginal) => ({
        ...(await importOriginal<RepositoryModule>()),
        deleteOutboxOlderThan: stub,
      }));
      return stub;
    }

    it("AC-5 never fails the send when the purge fails, and logs one fixed line", async () => {
      stubPurge(() => Promise.reject(new Error("QA98_ADDR_SENTINEL postgresql://u:p@h/db")));
      const { email } = await load({ APP_ENV: "preview" });
      expect((await email.getEmailSender().send(message)).ok).toBe(true);
      expect(await count()).toBe(1);
      expect(console.error).toHaveBeenCalledExactlyOnceWith(
        JSON.stringify({ level: "error", event: "email.outbox.purge_failed" }),
      );
    });

    it("AC-5 runs no purge when the insert fails", async () => {
      const purge = stubPurge(() => Promise.resolve(0));
      const { email } = await load({
        DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:1/none",
      });
      expect((await email.getEmailSender().send(message)).ok).toBe(false);
      expect(purge).not.toHaveBeenCalled();
    });

    it("AC-5 purges with the retention of 7 days, after the insert", async () => {
      const purge = stubPurge(async () => {
        // The new row is already stored when the purge runs.
        expect(await count()).toBe(1);
        return 0;
      });
      const { email } = await load({ APP_ENV: "preview" });
      await email.getEmailSender().send(message);
      expect(purge).toHaveBeenCalledExactlyOnceWith(7);
    });
  });

  describe("AC-8 deleteOutboxOlderThan", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const minute = 60_000;
    const day = 86_400_000;

    it("AC-8 removes only rows strictly older than the cutoff and returns the count", async () => {
      const { repository } = await load();
      await insertAt(new Date(now.getTime() - 8 * day), "8 days");
      await insertAt(new Date(now.getTime() - 7 * day - minute), "7 days and a minute");
      await insertAt(new Date(now.getTime() - 7 * day + minute), "7 days less a minute");
      await insertAt(new Date(now.getTime() - 6 * day), "6 days");
      await insertAt(now, "now");
      await insertAt(new Date(now.getTime() + 60 * minute), "future");

      expect(await repository.deleteOutboxOlderThan(7, now)).toBe(2);
      const kept = (await database.db.emailOutbox.findMany()).map((row) => row.subject).toSorted();
      expect(kept).toEqual(["6 days", "7 days less a minute", "future", "now"]);
    });

    it("AC-8 keeps a row exactly 7 days old and removes one a millisecond older", async () => {
      const { repository } = await load();
      await insertAt(new Date(now.getTime() - 7 * day), "exactly 7 days");
      await insertAt(new Date(now.getTime() - 7 * day - 1), "1 ms older");
      expect(await repository.deleteOutboxOlderThan(7, now)).toBe(1);
      expect((await database.db.emailOutbox.findFirstOrThrow()).subject).toBe("exactly 7 days");
    });

    it("AC-8 returns 0 on an empty table and on a second run", async () => {
      const { repository } = await load();
      expect(await repository.deleteOutboxOlderThan(7, now)).toBe(0);
      await insertAt(new Date(now.getTime() - 8 * day));
      expect(await repository.deleteOutboxOlderThan(7, now)).toBe(1);
      expect(await repository.deleteOutboxOlderThan(7, now)).toBe(0);
    });

    it("AC-8 deletes with the real clock when none is passed", async () => {
      const { repository } = await load();
      await insertAt(new Date(Date.now() - 8 * day), "old");
      await insertAt(new Date(), "fresh");
      expect(await repository.deleteOutboxOlderThan(7)).toBe(1);
      expect(await count()).toBe(1);
    });

    it.each([0, -1, 0.5, Number.NaN, Infinity, 1e9, Number.MAX_SAFE_INTEGER, 36_501])(
      "AC-8 rejects days=%s and deletes nothing",
      async (days) => {
        const { repository } = await load();
        await insertAt(new Date(now.getTime() - 400 * day), "ancient");
        await expect(repository.deleteOutboxOlderThan(days, now)).rejects.toMatchObject({
          code: "VALIDATION",
        });
        expect(await count()).toBe(1);
      },
    );

    it.each([null, undefined, "7", "7 days'; DROP TABLE email_outbox; --", {}])(
      "AC-8 rejects the non-number %j and leaves the table intact",
      async (days) => {
        const { repository } = await load();
        await insertAt(new Date(now.getTime() - 400 * day), "ancient");
        // cast: the point of the case is to bypass the type system.
        const call = repository.deleteOutboxOlderThan as (
          days: unknown,
          now: Date,
        ) => Promise<number>;
        await expect(call(days, now)).rejects.toMatchObject({ code: "VALIDATION" });
        expect(await count()).toBe(1);
      },
    );

    // QLT-02: an unusable clock is a typed error, never a Prisma error, and deletes nothing.
    it.each([
      ["an invalid Date", new Date(Number.NaN)],
      ["a string", "2026-12-10"],
      ["null", null],
      ["a Date whose ISO text has no four-digit year", new Date(8.64e15)],
    ])("AC-8 rejects %s as now with VALIDATION and deletes nothing", async (_label, bad) => {
      const { repository } = await load();
      await insertAt(new Date(now.getTime() - 400 * day), "ancient");
      // cast: the point of the case is to bypass the type system.
      const call = repository.deleteOutboxOlderThan as (
        days: number,
        now: unknown,
      ) => Promise<number>;
      await expect(call(7, bad)).rejects.toMatchObject({ code: "VALIDATION" });
      expect(await count()).toBe(1);
    });

    // DEF-015 contract change (NUT-98 AC-7, recorded in docs/07-qa/NUT-98-test-cases.md section 6):
    // the delete used to bind an explicit UTC string, so it was right in every session zone, and
    // this case ran it in three zones. It now binds a Date through the query builder, which
    // PostgreSQL reads in the session's zone, so it is right because every session is UTC (C41,
    // NUT-149; the invariant is guarded by tests/integration/database-timezone.test.ts). The same four
    // boundary rows are therefore checked under the enforced default, and the premise is asserted so
    // the case cannot pass in a non-UTC session by accident.
    it("AC-8 deletes exactly the rows older than the cutoff under the enforced UTC session", async () => {
      const { repository } = await load();
      const { getDb } = await import("../../src/server/db");
      const [shown] = await getDb().$queryRaw<{ TimeZone: string }[]>(Prisma.sql`SHOW TIME ZONE`);
      expect(shown?.TimeZone).toBe("UTC");

      const cutoff = new Date(now.getTime() - 7 * day);
      await insertAt(new Date(cutoff.getTime() - day), "oldest");
      await insertAt(new Date(cutoff.getTime() - 1), "minus 1 ms");
      await insertAt(cutoff, "at");
      await insertAt(new Date(cutoff.getTime() + 1), "plus 1 ms");

      expect(await repository.deleteOutboxOlderThan(7, now)).toBe(2);
      const kept = (await database.db.emailOutbox.findMany({ orderBy: { id: "asc" } })).map(
        (row) => row.subject,
      );
      expect(kept).toEqual(["at", "plus 1 ms"]);
    });

    it("AC-8 touches no other table", async () => {
      const { repository } = await load();
      await insertAt(new Date(now.getTime() - 8 * day));
      const before = await database.db.$queryRaw<{ name: string }[]>(
        Prisma.sql`SELECT migration_name AS name FROM _prisma_migrations ORDER BY 1`,
      );
      await repository.deleteOutboxOlderThan(7, now);
      const after = await database.db.$queryRaw<{ name: string }[]>(
        Prisma.sql`SELECT migration_name AS name FROM _prisma_migrations ORDER BY 1`,
      );
      expect(after).toEqual(before);
    });
  });
});
