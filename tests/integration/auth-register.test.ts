import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as AuthServiceModule from "../../src/server/services/auth-service";
import { CONSENT_VERSION } from "../../src/config/consent";
import { ADULT_DATE_OF_BIRTH, ADULT_TODAY } from "../support/adult-registration";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// NUT-17 against a real PostgreSQL 17 (architecture section 13: no database mocks). The service runs
// the real Better Auth, the real Argon2 and the real tables. `nextCookies()` cannot set a cookie
// outside a request, so the session cookie itself is covered by the end-to-end tests.

type AuthService = typeof AuthServiceModule;
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

let database: TestDatabase;
let service: AuthService;

/** The service with the fixed server date every test in this file uses. */
function register(data: Parameters<AuthService["registerUser"]>[0]) {
  return service.registerUser(data, ADULT_TODAY);
}

const PASSWORD = "Tr0ub4dor&3 horse";
let counter = 0;
/** Unique, valid input; the `example.test` domain never receives mail. */
function input(
  over: Partial<{ username: string; email: string; dateOfBirth: string; password: string }> = {},
) {
  counter += 1;
  const id = `u${String(counter)}${Math.random().toString(36).slice(2, 8)}`;
  return {
    username: `User_${id}`,
    email: `${id}@example.test`,
    dateOfBirth: ADULT_DATE_OF_BIRTH,
    password: PASSWORD,
    privacyConsent: true as const,
    ...over,
  };
}

/** The columns the assertions read, listed (no `SELECT *`). */
const USER_COLUMNS = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  username: true,
  displayUsername: true,
  role: true,
  status: true,
  consentVersion: true,
  consentAt: true,
  disclaimerAt: true,
  deletionRequestedAt: true,
  deletionScheduledFor: true,
} as const;

function userByEmail(email: string) {
  return database.db.appUser.findUnique({ where: { email }, select: USER_COLUMNS });
}

function userCount(): Promise<number> {
  return database.db.appUser.count();
}

/** The Argon2 hash of the account that belongs to this email. */
async function passwordHashOf(email: string): Promise<string | null | undefined> {
  const account = await database.db.authAccount.findFirst({
    where: { user: { email } },
    select: { password: true },
  });
  return account?.password;
}

/** Signs in through the library: sign-up creates no session (NUT-117). */
async function signIn(data: { email: string; password: string }): Promise<void> {
  const auth = (await import("../../src/server/auth/auth")).getAuth();
  await auth.api.signInEmail({ body: { email: data.email, password: data.password } });
}

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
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
    await expect(register(data)).resolves.toEqual({ ok: true });

    const row = await userByEmail("sana.test@example.test");
    expect(row).toMatchObject({
      name: "Sana_01",
      email: "sana.test@example.test",
      emailVerified: false,
      username: "sana_01",
      displayUsername: "Sana_01",
      role: "USER",
      status: "ACTIVE",
      // Recorded by the sign-up itself (NUT-119 AC-5).
      consentVersion: CONSENT_VERSION,
      consentAt: expect.any(Date) as Date,
      disclaimerAt: null,
      deletionRequestedAt: null,
      deletionScheduledFor: null,
    });
  });

  it("stores an Argon2id hash in auth_account.password and the password nowhere else", async () => {
    const data = input();
    await register(data);
    const row = await userByEmail(data.email.toLowerCase());
    const accounts = await database.db.authAccount.findMany({
      where: { userId: row?.id ?? "" },
      select: { providerId: true, password: true },
    });
    expect(accounts).toHaveLength(1);
    expect(accounts[0]?.providerId).toBe("credential");
    expect(accounts[0]?.password?.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);

    // The password string is in no column of any auth table: every row is read back through Prisma
    // (no raw SQL) and serialised.
    const rows = await Promise.all([
      database.db.appUser.findMany(),
      database.db.authAccount.findMany(),
      database.db.authSession.findMany(),
      database.db.authVerification.findMany(),
    ]);
    expect(JSON.stringify(rows)).not.toContain(data.password);
  });

  it("signs nobody in: sign-up creates no session (NUT-117 AC-1)", async () => {
    const data = input();
    await register(data);
    const row = await userByEmail(data.email.toLowerCase());
    expect(await database.db.authSession.count({ where: { userId: row?.id ?? "" } })).toBe(0);
  });

  it("a log-in gives one session that lasts 24 hours and stores no IP address or user agent", async () => {
    const data = input();
    await register(data);
    const before = Date.now();
    await signIn(data);
    const row = await userByEmail(data.email.toLowerCase());
    const sessions = await database.db.authSession.findMany({
      where: { userId: row?.id ?? "" },
      select: { expiresAt: true, ipAddress: true, userAgent: true, token: true },
    });
    expect(sessions).toHaveLength(1);
    const lifetime = (sessions[0]?.expiresAt.getTime() ?? 0) - before;
    expect(lifetime).toBeGreaterThan(24 * 3600 * 1000 - 60_000);
    expect(lifetime).toBeLessThan(24 * 3600 * 1000 + 60_000);
    expect(sessions[0]?.ipAddress).toBeNull();
    expect(sessions[0]?.userAgent).toBeNull();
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
    if (row !== null) {
      expect(row).toMatchObject({
        role: "USER",
        status: "ACTIVE",
        emailVerified: false,
        consentVersion: null,
        deletionRequestedAt: null,
      });
    }
  });

  it("deleting the user removes its sessions and accounts (ON DELETE CASCADE)", async () => {
    const data = input();
    await register(data);
    await signIn(data);
    const row = await userByEmail(data.email.toLowerCase());
    const userId = row?.id ?? "";
    expect(await database.db.authSession.count({ where: { userId } })).toBeGreaterThan(0);
    expect(await database.db.authAccount.count({ where: { userId } })).toBeGreaterThan(0);
    await database.db.appUser.delete({ where: { id: userId } });
    expect(await database.db.authSession.count({ where: { userId } })).toBe(0);
    expect(await database.db.authAccount.count({ where: { userId } })).toBe(0);
  });

  it("writes no log line with the email, User ID or password", async () => {
    const data = input();
    await register(data);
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
    await expect(register(input({ password: "Password" }))).resolves.toEqual({
      ok: false,
      failure: "password_common",
    });
    await expect(register(input({ password: "12345678" }))).resolves.toEqual({
      ok: false,
      failure: "password_common",
    });
    expect(await userCount()).toBe(before);
  });

  it("refuses a taken User ID, whatever its case, as a field error", async () => {
    const first = input({ username: "Taken_Name" });
    await register(first);
    const again = input({ username: "taken_NAME" });
    await expect(register(again)).resolves.toEqual({
      ok: false,
      failure: "username_taken",
    });
    expect(await userByEmail(again.email.toLowerCase())).toBeNull();
  });

  it("answers a taken User ID the same whether or not the email also has an account (no email oracle)", async () => {
    const first = input({ username: "Oracle_One" });
    await register(first);
    const sameEmailToo = await register({
      ...first,
      password: "Another pass 9 phrase",
    });
    const otherEmail = await register(input({ username: "oracle_one" }));
    expect(sameEmailToo).toEqual(otherEmail);
    expect(sameEmailToo).toEqual({ ok: false, failure: "username_taken" });
  });
});

describe("AC-6: an email that already has an account", () => {
  it("is answered like a new one, and the first account is untouched (NUT-117 AC-1)", async () => {
    const first = input();
    await register(first);
    const hashBefore = await passwordHashOf(first.email.toLowerCase());
    expect(hashBefore).toMatch(/^\$argon2id\$/);
    const second = input({ email: first.email.toUpperCase() });
    await expect(register(second)).resolves.toEqual({ ok: true });
    expect(
      await database.db.appUser.count({ where: { username: second.username.toLowerCase() } }),
    ).toBe(0);
    expect(await userByEmail(second.email.toLowerCase())).toMatchObject({
      email: first.email.toLowerCase(),
    });
    expect(await passwordHashOf(first.email.toLowerCase())).toBe(hashBefore);
  });
});

describe("AC-1, AC-6: simultaneous sign-ups", () => {
  it("with one User ID: exactly one account, and the other request gets a clean refusal", async () => {
    const username = `Race_${Math.random().toString(36).slice(2, 8)}`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => register(input({ username }))),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    // PO ruling 14729: a User ID race is AC-5 "User ID taken", whichever way the loser is stopped.
    expect(results.filter((result) => !result.ok)).toEqual(
      Array.from({ length: 4 }, () => ({ ok: false, failure: "username_taken" })),
    );
    expect(await database.db.appUser.count({ where: { username: username.toLowerCase() } })).toBe(
      1,
    );
  });

  it("with one email: exactly one account, one answer for all, and no user without its credential account", async () => {
    const email = `race${Math.random().toString(36).slice(2, 8)}@example.test`;
    const results = await Promise.all(Array.from({ length: 5 }, () => register(input({ email }))));
    // NUT-117 AC-1: an email race (the User IDs differ) is answered like every existing email.
    expect(results).toEqual(Array.from({ length: 5 }, () => ({ ok: true })));
    expect(await database.db.appUser.count({ where: { email } })).toBe(1);
    expect(await database.db.appUser.count({ where: { accounts: { none: {} } } })).toBe(0);
  });
});

describe("the database itself refuses what the application should never write", () => {
  // Written through Prisma, which does not lower-case anything: only the database can refuse.
  const insert = (over: { username?: string; email?: string }) => {
    const suffix = Math.random().toString(36).slice(2, 10);
    return database.db.appUser.create({
      data: {
        id: `id-${suffix}`,
        name: "n",
        email: over.email ?? `c${suffix}@example.test`,
        username: over.username ?? `c${suffix}`,
        displayUsername: "x",
      },
    });
  };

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
