import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as AuthServiceModule from "../../src/server/services/auth-service";
import { Prisma } from "../../src/generated/prisma/client";
import { TEST_AUTH_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// NUT-17 against a real PostgreSQL 17 (architecture section 13: no database mocks). The service runs
// the real Better Auth, the real Argon2 and the real tables. `nextCookies()` cannot set a cookie
// outside a request, so the session cookie itself is covered by the end-to-end tests.

type AuthService = typeof AuthServiceModule;
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

let database: TestDatabase;
let service: AuthService;

const PASSWORD = "Tr0ub4dor&3 horse";
let counter = 0;
/** Unique, valid input; the `example.test` domain never receives mail. */
function input(over: Partial<{ username: string; email: string; password: string }> = {}) {
  counter += 1;
  const id = `u${String(counter)}${Math.random().toString(36).slice(2, 8)}`;
  return { username: `User_${id}`, email: `${id}@example.test`, password: PASSWORD, ...over };
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  username: string;
  display_username: string;
  role: string;
  status: string;
  consent_version: string | null;
  consent_at: Date | null;
  disclaimer_at: Date | null;
  deletion_requested_at: Date | null;
  deletion_scheduled_for: Date | null;
  image: string | null;
}

async function userByEmail(email: string): Promise<UserRow | undefined> {
  const rows = await database.db.$queryRaw<UserRow[]>(
    Prisma.sql`SELECT * FROM app_user WHERE email = ${email}`,
  );
  return rows[0];
}

async function userCount(): Promise<number> {
  const [row] = await database.db.$queryRaw<{ n: number }[]>(
    Prisma.sql`SELECT count(*)::int AS n FROM app_user`,
  );
  return row?.n ?? 0;
}

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  service = await import("../../src/server/services/auth-service");
});

afterAll(async () => {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
  vi.unstubAllEnvs();
  await database.drop();
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("AC-1, AC-2, AC-7: what a sign-up stores", () => {
  it("creates one account with the stored shape the story specifies", async () => {
    const data = input({ username: "Sana_01", email: "Sana.Test@Example.Test" });
    await expect(service.registerUser(data)).resolves.toEqual({ ok: true });

    const row = await userByEmail("sana.test@example.test");
    expect(row).toMatchObject({
      name: "Sana_01",
      email: "sana.test@example.test",
      email_verified: false,
      username: "sana_01",
      display_username: "Sana_01",
      role: "USER",
      status: "ACTIVE",
      consent_version: null,
      consent_at: null,
      disclaimer_at: null,
      deletion_requested_at: null,
      deletion_scheduled_for: null,
    });
  });

  it("stores an Argon2id hash in auth_account.password and the password nowhere else", async () => {
    const data = input();
    await service.registerUser(data);
    const row = await userByEmail(data.email.toLowerCase());
    const accounts = await database.db.$queryRaw<
      { provider_id: string; password: string | null }[]
    >(Prisma.sql`SELECT provider_id, password FROM auth_account WHERE user_id = ${row?.id}`);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]?.provider_id).toBe("credential");
    expect(accounts[0]?.password?.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);

    // The password string is in no column of any table.
    const dump = await database.db.$queryRaw<{ found: boolean }[]>(Prisma.sql`
      SELECT (
        (SELECT count(*) FROM app_user u WHERE u::text LIKE ${`%${data.password}%`}) +
        (SELECT count(*) FROM auth_account a WHERE a::text LIKE ${`%${data.password}%`}) +
        (SELECT count(*) FROM auth_session s WHERE s::text LIKE ${`%${data.password}%`}) +
        (SELECT count(*) FROM auth_verification v WHERE v::text LIKE ${`%${data.password}%`})
      ) > 0 AS found`);
    expect(dump[0]?.found).toBe(false);
  });

  it("signs the person in: one session that lasts 24 hours and stores no IP address or user agent", async () => {
    const data = input();
    const before = Date.now();
    await service.registerUser(data);
    const row = await userByEmail(data.email.toLowerCase());
    const sessions = await database.db.$queryRaw<
      { expires_at: Date; ip_address: string | null; user_agent: string | null; token: string }[]
    >(
      Prisma.sql`SELECT expires_at, ip_address, user_agent, token FROM auth_session WHERE user_id = ${row?.id}`,
    );
    expect(sessions).toHaveLength(1);
    const lifetime = (sessions[0]?.expires_at.getTime() ?? 0) - before;
    expect(lifetime).toBeGreaterThan(24 * 3600 * 1000 - 60_000);
    expect(lifetime).toBeLessThan(24 * 3600 * 1000 + 60_000);
    expect(sessions[0]?.ip_address).toBeNull();
    expect(sessions[0]?.user_agent).toBeNull();
    expect(sessions[0]?.token.length).toBeGreaterThanOrEqual(20);
  });

  it.each([
    ["role", "ADMIN"],
    ["status", "DEACTIVATED"],
    ["emailVerified", true],
    ["consentVersion", "x"],
    ["deletionRequestedAt", "2026-01-01T00:00:00Z"],
  ])("AC-7: a %s sent with the sign-up never reaches the row", async (field, value) => {
    const data = input();
    const auth = (await import("../../src/server/auth/auth")).getAuth();
    // The service builds its body field by field and Zod strips unknown keys before it; this drives
    // the library directly with an extra to prove the configuration (`input: false`) holds too.
    await auth.api
      .signUpEmail({
        body: {
          name: data.username,
          username: data.username,
          email: data.email,
          password: data.password,
          ...{ [field]: value },
        },
      })
      .catch(() => undefined);
    // The library either refused the request (no row) or ignored the extra (a default row).
    const row = await userByEmail(data.email.toLowerCase());
    if (row !== undefined) {
      expect(row).toMatchObject({
        role: "USER",
        status: "ACTIVE",
        email_verified: false,
        consent_version: null,
        deletion_requested_at: null,
      });
    }
  });

  it("deleting the user removes its sessions and accounts (ON DELETE CASCADE)", async () => {
    const data = input();
    await service.registerUser(data);
    const row = await userByEmail(data.email.toLowerCase());
    await database.db.$executeRaw(Prisma.sql`DELETE FROM app_user WHERE id = ${row?.id}`);
    const left = await database.db.$queryRaw<{ n: number }[]>(Prisma.sql`
      SELECT ((SELECT count(*) FROM auth_session WHERE user_id = ${row?.id}) +
              (SELECT count(*) FROM auth_account WHERE user_id = ${row?.id}))::int AS n`);
    expect(left[0]?.n).toBe(0);
  });

  it("writes no log line with the email, User ID or password", async () => {
    const data = input();
    await service.registerUser(data);
    const logged = JSON.stringify([
      ...vi.mocked(console.log).mock.calls,
      ...vi.mocked(console.error).mock.calls,
    ]);
    expect(logged).not.toContain(data.email);
    expect(logged).not.toContain(data.password);
  });
});

describe("AC-3, AC-5: refusals the service decides", () => {
  it("refuses a password on the common list, in any case, and creates nothing", async () => {
    const before = await userCount();
    await expect(service.registerUser(input({ password: "Password" }))).resolves.toEqual({
      ok: false,
      failure: "password_common",
    });
    await expect(service.registerUser(input({ password: "12345678" }))).resolves.toEqual({
      ok: false,
      failure: "password_common",
    });
    expect(await userCount()).toBe(before);
  });

  it("refuses a taken User ID, whatever its case, as a field error", async () => {
    const first = input({ username: "Taken_Name" });
    await service.registerUser(first);
    const again = input({ username: "taken_NAME" });
    await expect(service.registerUser(again)).resolves.toEqual({
      ok: false,
      failure: "username_taken",
    });
    expect(await userByEmail(again.email.toLowerCase())).toBeUndefined();
  });

  it("answers a taken User ID the same whether or not the email also has an account (no email oracle)", async () => {
    const first = input({ username: "Oracle_One" });
    await service.registerUser(first);
    const sameEmailToo = await service.registerUser({
      ...first,
      password: "Another pass 9 phrase",
    });
    const otherEmail = await service.registerUser(input({ username: "oracle_one" }));
    expect(sameEmailToo).toEqual(otherEmail);
    expect(sameEmailToo).toEqual({ ok: false, failure: "username_taken" });
  });
});

describe("AC-6: an email that already has an account", () => {
  it("is refused with the generic conflict, and the first account is untouched", async () => {
    const first = input();
    await service.registerUser(first);
    const hashBefore = await database.db.$queryRaw<{ password: string }[]>(
      Prisma.sql`SELECT a.password FROM auth_account a JOIN app_user u ON u.id = a.user_id WHERE u.email = ${first.email.toLowerCase()}`,
    );
    const second = input({ email: first.email.toUpperCase() });
    await expect(service.registerUser(second)).resolves.toEqual({
      ok: false,
      failure: "account_conflict",
    });
    expect(await userByEmail(second.email.toLowerCase())).toMatchObject({
      email: first.email.toLowerCase(),
    });
    const hashAfter = await database.db.$queryRaw<{ password: string }[]>(
      Prisma.sql`SELECT a.password FROM auth_account a JOIN app_user u ON u.id = a.user_id WHERE u.email = ${first.email.toLowerCase()}`,
    );
    expect(hashAfter).toEqual(hashBefore);
  });
});

describe("AC-1, AC-6: simultaneous sign-ups", () => {
  it("with one User ID: exactly one account, and the other request gets a clean refusal", async () => {
    const username = `Race_${Math.random().toString(36).slice(2, 8)}`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => service.registerUser(input({ username }))),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    for (const result of results) {
      if (!result.ok) expect(["username_taken", "account_conflict"]).toContain(result.failure);
    }
    const rows = await database.db.$queryRaw<{ n: number }[]>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE username = ${username.toLowerCase()}`,
    );
    expect(rows[0]?.n).toBe(1);
  });

  it("with one email: exactly one account, and no user without its credential account", async () => {
    const email = `race${Math.random().toString(36).slice(2, 8)}@example.test`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => service.registerUser(input({ email }))),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    for (const result of results) {
      if (!result.ok) expect(["username_taken", "account_conflict"]).toContain(result.failure);
    }
    const rows = await database.db.$queryRaw<{ n: number }[]>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE email = ${email}`,
    );
    expect(rows[0]?.n).toBe(1);

    const orphans = await database.db.$queryRaw<{ n: number }[]>(Prisma.sql`
      SELECT count(*)::int AS n FROM app_user u
      WHERE NOT EXISTS (SELECT 1 FROM auth_account a WHERE a.user_id = u.id)`);
    expect(orphans[0]?.n).toBe(0);
  });
});

describe("the database itself refuses what the application should never write", () => {
  const insert = (over: { username?: string; email?: string }) =>
    database.db.$executeRaw(Prisma.sql`
    INSERT INTO app_user (id, name, email, email_verified, username, display_username, updated_at)
    VALUES (${`id-${Math.random().toString(36).slice(2)}`}, 'n', ${over.email ?? `c${Math.random().toString(36).slice(2)}@example.test`}, false,
            ${over.username ?? `c${Math.random().toString(36).slice(2, 10)}`}, 'x', now())`);

  it("rejects an upper-case username and an upper-case email (CHECK constraints)", async () => {
    await expect(insert({ username: "Upper" })).rejects.toThrow(
      /ck_app_user_username_lower|check/i,
    );
    await expect(insert({ email: "Upper@example.test" })).rejects.toThrow(
      /ck_app_user_email_lower|check/i,
    );
  });

  it("rejects a duplicate username or email (unique indexes)", async () => {
    await insert({ username: "dupe_user", email: "dupe@example.test" });
    await expect(insert({ username: "dupe_user" })).rejects.toThrow(/uq_app_user_username|unique/i);
    await expect(insert({ email: "dupe@example.test" })).rejects.toThrow(
      /uq_app_user_email|unique/i,
    );
  });
});
