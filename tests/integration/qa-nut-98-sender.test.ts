import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import type * as RepositoryTypes from "../../src/server/repositories/email-outbox";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// QA integration, NUT-98 (docs/07-qa/NUT-98-test-cases.md AC2-xx, AC3-xx, AC5-xx, X-04, X-05): the
// sender, the read path and the purge from the outside, on a real PostgreSQL. The developer's file
// tests/integration/email-outbox.test.ts covers the main paths; these cases add hostile recipient
// spellings on both transports, concurrency, the no-environment-branch rulings (QA-OQ-3), a privacy
// marker scan over a mixed run, and the proof that the retention delete depends on the UTC session.

type Settings = Readonly<Record<string, string>>;
type RepositoryModule = typeof RepositoryTypes;
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

const SENTINEL_LOCAL = "qa98_addr_sentinel";
const SENTINEL_SUBJECT = "QA98_SUBJ_SENTINEL";
const SENTINEL_LINK = "https://example.test/verify?t=QA98_LINK_SENTINEL";
const resendSettings: Settings = {
  EMAIL_TRANSPORT: "resend",
  RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
  EMAIL_FROM: "Nutrelia <noreply@example.test>",
};
const day = 86_400_000;

async function dropClient(): Promise<void> {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
}

describe("NUT-98 QA: sender, read path and purge on PostgreSQL", () => {
  let database: TestDatabase;
  let sdkSend: ReturnType<typeof vi.fn>;
  let written: string[];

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
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
    return {
      email: await import("../../src/server/services/email"),
      outbox: await import("../../src/server/services/outbox"),
      repository: await import("../../src/server/repositories/email-outbox"),
    };
  }

  beforeEach(async () => {
    await database.db.$executeRaw(Prisma.sql`TRUNCATE TABLE email_outbox RESTART IDENTITY`);
    written = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        written.push(
          args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" "),
        );
      });
    }
    sdkSend = vi.fn(() => Promise.resolve({ data: { id: "stub" }, error: null, headers: null }));
    vi.doMock("resend", () => ({
      Resend: class {
        readonly emails = { send: sdkSend };
      },
    }));
  });
  afterEach(async () => {
    await dropClient();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.doUnmock("resend");
  });

  const to = (address: string) => ({
    to: address,
    subject: SENTINEL_SUBJECT,
    text: `Open ${SENTINEL_LINK}`,
  });
  const rows = () => database.db.emailOutbox.count();
  const insert = (toAddress: string, createdAt: Date, subject = "s") =>
    database.db.emailOutbox.create({ data: { toAddress, subject, bodyText: "b", createdAt } });

  describe("AC2 hostile recipient spellings on both transports (preview)", () => {
    const HOSTILE = [
      `${SENTINEL_LOCAL}@gmail.com`,
      "a@example.com@gmail.com",
      "a@gmail.com@example.com",
      '"a@example.com"@gmail.com',
      "a@example.com,b@gmail.com",
      "a@example.com;b@gmail.com",
      "a@example.com b@gmail.com",
      "Name <a@gmail.com>",
      "a@example.test.",
      "a@example.co.uk",
      "a@notexample.com",
      "a@example.com.evil.io",
      "a@ex\u0430mple.com",
      "a@resend.dev",
      "delivered@sub.resend.dev",
      "delivered+@resend.dev",
      "\u212Aelivered@resend.dev",
    ];
    it.each([
      ["outbox", {}],
      ["resend", resendSettings],
    ])(
      "AC2-02 %s: every hostile spelling is refused, no row, no SDK call, one constant log line",
      async (_name, settings) => {
        const { email } = await load({ ...settings, APP_ENV: "preview" });
        for (const address of HOSTILE) {
          const result = await email.getEmailSender().send(to(address));
          expect(result.ok, address).toBe(false);
          if (!result.ok) {
            expect(result.error.code, address).toBe("VALIDATION");
          }
        }
        expect(await rows()).toBe(0);
        expect(sdkSend).not.toHaveBeenCalled();
        const refused = written.filter((line) => line.includes("email.preview.recipient_refused"));
        // spellings that are not even an address (two @, list, quotes) fail validateMessage first and log nothing;
        // the rest reach the preview check: every line that exists is the same constant text.
        expect(refused.length).toBeGreaterThan(0);
        expect(refused.length).toBeLessThanOrEqual(HOSTILE.length);
        expect(new Set(refused).size).toBe(1);
        // C100: the one line is the OPS_EVENTS event at level error, with no other field.
        expect(refused[0]).toBe(
          JSON.stringify({ level: "error", event: "email.preview.recipient_refused" }),
        );
      },
    );

    it("AC2-05 the failure carries the key only, no text built from the address", async () => {
      const { email } = await load({ APP_ENV: "preview" });
      const result = await email.getEmailSender().send(to(`${SENTINEL_LOCAL}@gmail.com`));
      expect(result.ok).toBe(false);
      const printed = JSON.stringify(result);
      expect(printed).toContain("Email.recipientNotAllowed");
      expect(printed).not.toContain(SENTINEL_LOCAL);
      expect(printed).not.toContain("gmail");
    });

    it("AC2-09 twenty concurrent sends of mixed recipients each get their own answer and the right rows", async () => {
      const { email } = await load({ ...resendSettings, APP_ENV: "preview" });
      const addresses = Array.from({ length: 20 }, (_, n) =>
        n % 2 === 0 ? `u${String(n)}@example.test` : `u${String(n)}@gmail.com`,
      );
      const results = await Promise.all(addresses.map((a) => email.getEmailSender().send(to(a))));
      for (const [n, result] of results.entries())
        expect(result.ok, addresses[n]).toBe(n % 2 === 0);
      const stored = (await database.db.emailOutbox.findMany()).map((r) => r.toAddress).toSorted();
      expect(stored).toEqual(addresses.filter((_, n) => n % 2 === 0).toSorted());
      expect(sdkSend).not.toHaveBeenCalled();
    });

    it("AC2-04 a mixed run of 60 sends leaves no address, domain, subject, link or key in any log line", async () => {
      const { email } = await load({ ...resendSettings, APP_ENV: "preview" });
      for (let n = 0; n < 60; n += 1) {
        const address =
          n % 3 === 0
            ? `${SENTINEL_LOCAL}${String(n)}@gmail.com`
            : n % 3 === 1
              ? `${SENTINEL_LOCAL}${String(n)}@example.test`
              : `delivered+${SENTINEL_LOCAL}${String(n)}@resend.dev`;
        await email.getEmailSender().send(to(address));
      }
      const log = written.join("\n");
      for (const marker of [
        SENTINEL_LOCAL,
        "gmail.com",
        SENTINEL_SUBJECT,
        "QA98_LINK_SENTINEL",
        "FAKE_KEY_NOT_REAL",
      ]) {
        expect(log, marker).not.toContain(marker);
      }
    });
  });

  describe("AC2 environments other than the preview are unchanged", () => {
    it.each(["local", "ci"])(
      "AC2-12 %s: a real-looking address is stored (outbox) and sent (resend)",
      async (appEnv) => {
        const outbox = await load({ APP_ENV: appEnv });
        expect((await outbox.email.getEmailSender().send(to("a@gmail.com"))).ok).toBe(true);
        expect(await rows()).toBe(1);
        const resend = await load({ ...resendSettings, APP_ENV: appEnv });
        expect((await resend.email.getEmailSender().send(to("a@gmail.com"))).ok).toBe(true);
        expect(sdkSend).toHaveBeenCalledTimes(1);
        expect(await rows()).toBe(1);
      },
    );
  });

  describe("AC3 read path (QA-OQ-3: the 7-day rule has no environment branch)", () => {
    it.each(["local", "ci", "preview"])(
      "AC3-05 %s: a row exactly 7 days old is listed, 1 ms older is not",
      async (appEnv) => {
        const { outbox } = await load({ APP_ENV: appEnv });
        const now = new Date("2026-12-10T12:00:00.000Z");
        await insert("a@example.test", new Date(now.getTime() - 7 * day), "edge");
        await insert("a@example.test", new Date(now.getTime() - 7 * day - 1), "older");
        expect((await outbox.listOutboxMessages(now)).map((r) => r.subject)).toEqual(["edge"]);
      },
    );

    it("AC3-03 on the preview a row with a real-looking address is never listed, whatever its age or subject", async () => {
      const { outbox } = await load({ APP_ENV: "preview" });
      const now = new Date();
      for (const address of [
        "x@gmail.com",
        "x@example.com.evil.io",
        "X@Gmail.COM",
        "a@example.co.uk",
      ]) {
        await insert(address, now, "hidden");
      }
      await insert("ok@example.org", now, "shown");
      expect((await outbox.listOutboxMessages(now)).map((r) => r.subject)).toEqual(["shown"]);
    });

    it("AC3-04 the page data never carries the address of a hidden row (privacy of the read model)", async () => {
      const { outbox } = await load({ APP_ENV: "preview" });
      await insert(`${SENTINEL_LOCAL}@gmail.com`, new Date(), "hidden subject");
      expect(JSON.stringify(await outbox.listOutboxMessages())).not.toContain(SENTINEL_LOCAL);
    });
  });

  describe("AC5 purge on write", () => {
    it.each(["local", "ci", "preview"])(
      "AC5-02 %s: a send removes rows older than 7 days, keeps the edge and the new row",
      async (appEnv) => {
        const { email } = await load({ APP_ENV: appEnv });
        const now = Date.now();
        await insert("a@example.test", new Date(now - 8 * day), "old");
        await insert("a@example.test", new Date(now - 7 * day + 60_000), "edge");
        await email.getEmailSender().send(to("fresh@example.test"));
        const subjects = (await database.db.emailOutbox.findMany())
          .map((r) => r.subject)
          .toSorted();
        expect(subjects).toEqual([SENTINEL_SUBJECT, "edge"].toSorted());
      },
    );

    it("AC5-06 a refused preview send purges nothing (no write, no purge)", async () => {
      const { email } = await load({ APP_ENV: "preview" });
      await insert("a@example.test", new Date(Date.now() - 30 * day), "old");
      await email.getEmailSender().send(to("a@gmail.com"));
      expect(await rows()).toBe(1);
    });

    it("AC5-07 the purge deletes only from email_outbox: other tables keep their rows", async () => {
      const { email } = await load({ APP_ENV: "preview" });
      const counts = async () =>
        Promise.all([
          database.db.appUser.count(),
          database.db.authAttempt.count(),
          database.db.authSession.count(),
        ]);
      const before = await counts();
      await insert("a@example.test", new Date(Date.now() - 30 * day));
      await email.getEmailSender().send(to("a@example.test"));
      expect(await counts()).toEqual(before);
    });

    it("AC5-09 a purge that throws neither fails nor delays the send, and the log line is constant", async () => {
      vi.doMock("../../src/server/repositories/email-outbox", async (importOriginal) => ({
        ...(await importOriginal<RepositoryModule>()),
        deleteOutboxOlderThan: () =>
          Promise.reject(new Error(`boom ${SENTINEL_LOCAL} postgresql://u:p@h/db`)),
      }));
      const { email } = await load({ APP_ENV: "preview" });
      expect((await email.getEmailSender().send(to("a@example.test"))).ok).toBe(true);
      expect(await rows()).toBe(1);
      const lines = written.filter((line) => line.includes("purge"));
      expect(lines).toHaveLength(1);
      expect(lines[0]).not.toMatch(/boom|postgresql|qa98/i);
      // C100: the OPS_EVENTS event at level error, with no other field.
      expect(lines[0]).toBe(JSON.stringify({ level: "error", event: "email.outbox.purge_failed" }));
      vi.doUnmock("../../src/server/repositories/email-outbox");
    });

    it("AC5-12 ten parallel sends with old rows present end with exactly the ten new rows and no old ones", async () => {
      const { email } = await load({ APP_ENV: "preview" });
      for (let n = 0; n < 25; n += 1)
        await insert("a@example.test", new Date(Date.now() - 9 * day), `old${String(n)}`);
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, n) =>
          email.getEmailSender().send(to(`p${String(n)}@example.test`)),
        ),
      );
      expect(results.every((r) => r.ok)).toBe(true);
      const left = await database.db.emailOutbox.findMany();
      expect(left).toHaveLength(10);
      expect(left.every((r) => r.subject === SENTINEL_SUBJECT)).toBe(true);
    });

    it("AC5-11 the purge of 10,000 old rows is one statement and finishes in a few seconds", async () => {
      const { repository } = await load({ APP_ENV: "preview" });
      await database.db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at)
                   SELECT 'a@example.test', 's' || g, 'b', now() - interval '9 days' FROM generate_series(1, 10000) g`,
      );
      const started = performance.now();
      expect(await repository.deleteOutboxOlderThan(7)).toBe(10_000);
      expect(performance.now() - started).toBeLessThan(5_000);
    });
  });

  describe("DEF-015 contract change: the delete is right because sessions are UTC (section 6 of the test design)", () => {
    it("SENSITIVITY in a session forced to Asia/Kolkata (UTC+5:30) the same four boundary rows are NOT deleted as in UTC: the C41 guard is what protects production", async () => {
      const zoned = new (await import("../../src/generated/prisma/client")).PrismaClient({
        adapter: new (await import("@prisma/adapter-pg")).PrismaPg({
          connectionString: `${database.url}?options=${encodeURIComponent("-c TimeZone=Asia/Kolkata")}`,
        }),
      });
      try {
        const [shown] = await zoned.$queryRaw<{ TimeZone: string }[]>(Prisma.sql`SHOW TIME ZONE`);
        expect(shown?.TimeZone).toBe("Asia/Kolkata");
        const now = new Date("2026-12-10T12:00:00.000Z");
        const cutoff = new Date(now.getTime() - 7 * day);
        await insert("a@example.test", new Date(cutoff.getTime() - day), "oldest");
        await insert("a@example.test", new Date(cutoff.getTime() - 1), "minus 1 ms");
        await insert("a@example.test", cutoff, "at");
        await insert("a@example.test", new Date(cutoff.getTime() + 1), "plus 1 ms");
        const deleted = await zoned.emailOutbox.deleteMany({
          where: { createdAt: { lt: cutoff } },
        });
        const kept = (await database.db.emailOutbox.findMany({ orderBy: { id: "asc" } })).map(
          (r) => r.subject,
        );
        // In UTC the answer is 2 deleted and ["at", "plus 1 ms"] kept (the developer's AC-8 case). In a UTC+5:30
        // session the same call must give another answer: that is the proof that the replacement test is
        // sensitive to the zone and that C41, not this query, protects production.
        expect({ deleted: deleted.count, kept: kept.join("|") }).not.toEqual({
          deleted: 2,
          kept: "at|plus 1 ms",
        });
      } finally {
        await zoned.$disconnect();
      }
    });
  });
});
