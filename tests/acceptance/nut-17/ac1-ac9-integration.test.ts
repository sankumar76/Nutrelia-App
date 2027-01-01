import { verify } from "@node-rs/argon2";
import type * as ReactModule from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as AuthModule from "../../../src/server/auth/auth";
import type * as GuardsModule from "../../../src/server/auth/guards";
import type * as ServiceModule from "../../../src/server/services/auth-service";
import { CONSENT_VERSION } from "../../../src/config/consent";
import { Prisma } from "../../../src/generated/prisma/client";
import { createMigratedDatabase, type TestDatabase } from "../../integration/setup";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../../support/auth-secret";
import { ADULT_TODAY, asAdultRegistration } from "../../support/adult-registration";
import { count, counts, fingerprint, rowsContaining, userByEmail } from "./helpers";
import { ARGON2_PREFIX, MESSAGES, SESSION_SECONDS, made } from "./oracle";

// NUT-17 QA, acceptance level on a real PostgreSQL 17 (architecture section 13, no database mocks):
// AC-1 rows, hash and cascade, AC-2/3/5/6/7 results of `registerAction`, AC-8 guards with real
// sessions, AC-9 cookie flags, the privacy rules (no IP, no user agent) and concurrency. The Next.js
// request context is replaced by three small mocks; Better Auth, Argon2, Zod and the tables are real.

type Auth = ReturnType<typeof AuthModule.getAuth>;

const { cookieJar, headerStore, redirectCalls } = vi.hoisted(() => ({
  cookieJar: [] as { name: string; value: string; options: Record<string, unknown> }[],
  headerStore: new Map<string, string>(),
  redirectCalls: [] as string[],
}));

// Better Auth imports "next/headers.js", the product imports "next/headers": mock both ids.
const { nextHeaders } = vi.hoisted(() => ({
  nextHeaders: () => ({
    headers: () => Promise.resolve(new Headers([...headerStore])),
    cookies: () =>
      Promise.resolve({
        set: (name: string, value: string, options: Record<string, unknown> = {}) => {
          cookieJar.push({ name, value, options });
        },
        get: () => undefined,
        getAll: () => [],
        delete: () => undefined,
      }),
  }),
}));
vi.mock("next/headers", nextHeaders);
vi.mock("next/headers.js", nextHeaders);
vi.mock("next/navigation", () => ({
  redirect: (target: string): never => {
    redirectCalls.push(target);
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;${target}` });
  },
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("next-intl/server", async () => {
  const { default: en } = await import("../../../src/messages/en.json", { with: { type: "json" } });
  return {
    getTranslations: (namespace: string) => {
      const scope = namespace
        .split(".")
        .reduce<unknown>((node, part) => Reflect.get(Object(node), part), en);
      return Promise.resolve((key: string) => String(Reflect.get(Object(scope), key)));
    },
  };
});

type Action = (input: unknown) => Promise<{
  ok: boolean;
  error?: { code: string; message: string; fieldErrors?: Record<string, string[]> };
}>;

let database: TestDatabase;
let registerAction: Action;
let getAuth: () => Auth;
let guards: typeof GuardsModule;
let service: typeof ServiceModule;

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  registerAction = (await import("../../../src/actions/auth")).registerAction as Action;
  getAuth = (await import("../../../src/server/auth/auth")).getAuth;
  guards = await import("../../../src/server/auth/guards");
  service = await import("../../../src/server/services/auth-service");
});

afterAll(async () => {
  const holder = globalThis as typeof globalThis & {
    nutreliaDb?: { $disconnect(): Promise<void> };
  };
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
  vi.unstubAllEnvs();
  await database.drop();
});

beforeEach(() => {
  cookieJar.length = 0;
  headerStore.clear();
  redirectCalls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Runs the action. A successful sign-up is the uniform `ok` Result: since NUT-117 (AS-SM-02) it
 * redirects nowhere and creates no session.
 */
async function register(input: unknown) {
  const result = await registerAction(input);
  return { accepted: result.ok, result };
}

/** Signs in through the library and returns the signed session cookie and the raw Set-Cookie lines. */
async function signIn(
  auth: Auth,
  user: { email: string; password: string },
  headers?: Headers,
): Promise<string[]> {
  const response = await auth.api.signInEmail({
    body: { email: user.email, password: user.password },
    ...(headers === undefined ? {} : { headers }),
    returnHeaders: true,
  });
  return response.headers.getSetCookie();
}

/** A new account through the library, signed in: the session cookie as a `Cookie` header value. */
async function signedUp(over: Partial<ReturnType<typeof made>> = {}) {
  const user = { ...made(), ...over };
  await asAdultRegistration(() =>
    getAuth().api.signUpEmail({
      body: {
        name: user.username,
        username: user.username,
        email: user.email,
        password: user.password,
      },
    }),
  );
  const cookie = (await signIn(getAuth(), user))
    .map((line) => line.split(";")[0] ?? "")
    .find((pair) => pair.startsWith("better-auth.session_token="));
  if (cookie === undefined) throw new Error("no session cookie was set");
  return { user, cookie };
}

/** A consent instant a crafted request claims; far from any instant the server would record. */
const CLIENT_CONSENT_AT = "2020-01-01T00:00:00.000Z";

describe("AC-1 the account, the hash, the session and the cookie", () => {
  it("AC1-02/AC1-04 registers through the action: the uniform answer, the exact row, one account, no session, no cookie", async () => {
    const user = { ...made("Qa"), email: `  ${made("Qa").email.toUpperCase()}`.trim() };
    const outcome = await register(user);
    expect(outcome.result).toEqual({ ok: true, data: null });
    expect(redirectCalls).toEqual([]);
    expect(cookieJar).toEqual([]);

    const row = await userByEmail(database.db, user.email.toLowerCase());
    expect(row).toMatchObject({
      name: user.username,
      email: user.email.toLowerCase(),
      email_verified: false,
      username: user.username.toLowerCase(),
      display_username: user.username,
      role: "USER",
      status: "ACTIVE",
      deletion_requested_at: null,
      deletion_scheduled_for: null,
      // Recorded by the sign-up itself (NUT-119 AC-5).
      consent_version: CONSENT_VERSION,
      consent_at: expect.any(Date) as Date,
      disclaimer_at: null,
    });
    const rows = await counts(database.db);
    expect(rows.accounts).toBeGreaterThanOrEqual(1);
    const [own] = await database.db.$queryRaw<{ s: number; a: number }[]>(Prisma.sql`
      SELECT (SELECT count(*)::int FROM auth_session WHERE user_id = ${row?.id}) AS s,
             (SELECT count(*)::int FROM auth_account WHERE user_id = ${row?.id} AND provider_id = 'credential') AS a`);
    expect(own).toEqual({ s: 0, a: 1 });

    // Sign-up sets no cookie at all (NUT-117 AC-1); the attributes of the log-in cookie are asserted
    // below on the library's Set-Cookie line.
  });

  it("AC1-03 the password is an Argon2id hash with the ADR-002 parameters, salted, and stored nowhere else", async () => {
    const first = made();
    const second = { ...made(), password: first.password };
    await register(first);
    await register(second);
    const hashes: string[] = [];
    for (const user of [first, second]) {
      const [account] = await database.db.$queryRaw<{ password: string }[]>(Prisma.sql`
        SELECT a.password FROM auth_account a JOIN app_user u ON u.id = a.user_id WHERE u.email = ${user.email}`);
      hashes.push(account?.password ?? "");
    }
    for (const hash of hashes) {
      expect(hash.startsWith(ARGON2_PREFIX)).toBe(true);
      expect(hash).not.toMatch(/^\$2[aby]\$|^[0-9a-f]{16,}:[0-9a-f]{16,}$/);
    }
    expect(hashes[0]).not.toBe(hashes[1]);
    // An independent library call verifies the right password and refuses a changed one.
    expect(await verify(hashes[0] ?? "", first.password)).toBe(true);
    expect(await verify(hashes[0] ?? "", `${first.password}x`)).toBe(false);
    expect(await verify(hashes[0] ?? "", first.password.slice(0, -1))).toBe(false);
    // The password is in no row of any table, in either its typed or lower-cased form.
    expect(await rowsContaining(database.db, first.password)).toBe(0);
    expect(await rowsContaining(database.db, first.password.toLowerCase())).toBe(0);
  });

  it("AC1-04 the session row lasts 24 hours from its creation", async () => {
    const { user } = await signedUp();
    const [row] = await database.db.$queryRaw<{ seconds: number }[]>(Prisma.sql`
      SELECT extract(epoch FROM (s.expires_at - s.created_at))::int AS seconds
      FROM auth_session s JOIN app_user u ON u.id = s.user_id WHERE u.email = ${user.email}`);
    expect(Math.abs((row?.seconds ?? 0) - SESSION_SECONDS)).toBeLessThanOrEqual(120);
  });

  it("SEC-11 no IP address and no user agent are stored, even when the request carries both", async () => {
    const user = made();
    const headers = new Headers({ "x-forwarded-for": "203.0.113.9", "user-agent": "QA-Agent/1.0" });
    await asAdultRegistration(() =>
      getAuth().api.signUpEmail({
        body: {
          name: user.username,
          username: user.username,
          email: user.email,
          password: user.password,
        },
        headers,
      }),
    );
    await signIn(getAuth(), user, headers);
    const [row] = await database.db.$queryRaw<
      { ip_address: string | null; user_agent: string | null }[]
    >(Prisma.sql`
      SELECT s.ip_address, s.user_agent FROM auth_session s JOIN app_user u ON u.id = s.user_id WHERE u.email = ${user.email}`);
    expect(row).toEqual({ ip_address: null, user_agent: null });
    expect(await rowsContaining(database.db, "203.0.113.9")).toBe(0);
    expect(await rowsContaining(database.db, "QA-Agent")).toBe(0);
  });

  it("AC1-05 deleting the app_user row cascades to its sessions and accounts and leaves other users alone", async () => {
    const a = (await signedUp()).user;
    const b = (await signedUp()).user;
    const [victim] = await database.db.$queryRaw<{ id: string }[]>(
      Prisma.sql`SELECT id FROM app_user WHERE email = ${a.email}`,
    );
    await database.db.$executeRaw(Prisma.sql`DELETE FROM app_user WHERE id = ${victim?.id}`);
    const [left] = await database.db.$queryRaw<{ s: number; c: number }[]>(Prisma.sql`
      SELECT (SELECT count(*)::int FROM auth_session WHERE user_id = ${victim?.id}) AS s,
             (SELECT count(*)::int FROM auth_account WHERE user_id = ${victim?.id}) AS c`);
    expect(left).toEqual({ s: 0, c: 0 });
    expect(await userByEmail(database.db, b.email)).toBeDefined();
    const fks = await database.db.$queryRaw<{ conname: string; confdeltype: string }[]>(Prisma.sql`
      SELECT conname, confdeltype::text FROM pg_constraint
      WHERE contype = 'f' AND conrelid IN ('auth_session'::regclass, 'auth_account'::regclass)`);
    expect(fks).toHaveLength(2);
    expect(fks.every((fk) => fk.confdeltype === "c")).toBe(true);
  });

  it("AC1-05 note: auth_verification has no user column by design (PO 14741), and the tables of later stories are absent", async () => {
    const columns = await database.db.$queryRaw<{ column_name: string }[]>(Prisma.sql`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'auth_verification'`);
    expect(columns.map((column) => column.column_name)).not.toContain("user_id");
    const tables = await database.db.$queryRaw<{ tablename: string }[]>(Prisma.sql`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
    const names = tables.map((table) => table.tablename);
    // `profile` arrives with NUT-19 (STORY-03.01) and `auth_attempt` with NUT-97 (STORY-02.05);
    // later stories' tables are still absent.
    expect(names).toContain("auth_attempt");
    expect(names).not.toContain("weight_entry");
  });

  it("AC1-06 the database refuses an upper-case username or email and duplicates, with the named constraint", async () => {
    const base = made();
    await register(base);
    const insert = (username: string, email: string) =>
      database.db.$executeRaw(Prisma.sql`
        INSERT INTO app_user (id, name, email, username, display_username, updated_at)
        VALUES (${`qa-${username}`}, 'x', ${email}, ${username}, ${username}, now())`);
    await expect(insert("MixedCase", "ok1@example.test")).rejects.toThrow(
      /ck_app_user_username_lower|23514/,
    );
    await expect(insert("lowercase1", "Upper@Example.test")).rejects.toThrow(
      /ck_app_user_email_lower|23514/,
    );
    await expect(insert(base.username.toLowerCase(), "ok2@example.test")).rejects.toThrow(
      /uq_app_user_username|23505|Unique/i,
    );
    await expect(insert("lowercase2", base.email.toLowerCase())).rejects.toThrow(
      /uq_app_user_email|23505|Unique/i,
    );
  });

  // Five, not ten: the sign-up throttle (NUT-97) answers a sixth attempt on one User ID or email within the hour, and
  // concurrent attempts may all be counted before any decision, so five is the most that always reaches the unique index.
  it("AC1-09 five parallel sign-ups with one User ID: exactly one account, four clean refusals, no 500, no half user", async () => {
    const username = `Race_${made().username.slice(-8)}`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => register({ ...made(), username })),
    );
    expect(results.filter((entry) => entry.accepted)).toHaveLength(1);
    const refusals = results.filter((entry) => !entry.accepted);
    expect(refusals).toHaveLength(4);
    for (const { result } of refusals) {
      expect(result.error?.code, JSON.stringify(result)).not.toBe("INTERNAL");
      expect(["VALIDATION", "CONFLICT"]).toContain(result.error?.code);
    }
    const [row] = await database.db.$queryRaw<{ n: number }[]>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE username = ${username.toLowerCase()}`,
    );
    expect(row?.n).toBe(1);
    await expectNoHalfUsers();
  });

  it("AC1-09 five parallel sign-ups with one email: exactly one account and every answer is the same", async () => {
    const email = made().email;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => register({ ...made(), email })),
    );
    for (const { result } of results) {
      expect(result, JSON.stringify(result)).toEqual({ ok: true, data: null });
    }
    const [row] = await database.db.$queryRaw<{ n: number }[]>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE email = ${email}`,
    );
    expect(row?.n).toBe(1);
    await expectNoHalfUsers();
  });

  it("AC1-09 SanKumar and sankumar in parallel give one row", async () => {
    const results = await Promise.all([
      register({ ...made(), username: "SanKumar_p" }),
      register({ ...made(), username: "sankumar_p" }),
    ]);
    expect(results.filter((entry) => entry.accepted)).toHaveLength(1);
    const [row] = await database.db.$queryRaw<{ n: number }[]>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE username = 'sankumar_p'`,
    );
    expect(row?.n).toBe(1);
  });
});

async function sessionsOf(email: string): Promise<number> {
  const [row] = await database.db.$queryRaw<{ n: number }[]>(
    Prisma.sql`SELECT count(*)::int AS n FROM auth_session s JOIN app_user u ON u.id = s.user_id WHERE u.email = ${email}`,
  );
  return row?.n ?? 0;
}

async function expectNoHalfUsers(): Promise<void> {
  const [row] = await database.db.$queryRaw<{ orphans: number; bare: number }[]>(Prisma.sql`
    SELECT (SELECT count(*)::int FROM app_user u WHERE NOT EXISTS (SELECT 1 FROM auth_account a WHERE a.user_id = u.id)) AS orphans,
           (SELECT count(*)::int FROM app_user u WHERE NOT EXISTS (SELECT 1 FROM profile p WHERE p.user_id = u.id)) AS bare`);
  expect(row).toEqual({ orphans: 0, bare: 0 });
}

describe("AC-2, AC-3, AC-7 refusals create nothing", () => {
  const refusedInputs = (): [string, unknown][] => {
    const good = made();
    return [
      ["a short password", { ...good, password: "abc1234" }],
      ["a password with no number", { ...good, password: "abcdefghij" }],
      ["a password with no letter", { ...good, password: "1234567890" }],
      ["a common password", { ...good, password: "password1" }],
      ["a listed password in capitals", { ...good, password: "PASSWORD1" }],
      ["a short User ID", { ...good, username: "ab" }],
      ["a bad email", { ...good, email: "not-an-email" }],
      ["an empty object", {}],
      ["null", null],
      ["wrong types", { username: 1, email: 2, password: 3 }],
    ];
  };

  it("AC2-04 / AC1-11 / AC9-02: for each refusal the database fingerprint is unchanged", async () => {
    await register(made());
    const before = await fingerprint(database.db);
    for (const [name, input] of refusedInputs()) {
      const outcome = await register(input);
      expect(outcome.accepted, name).toBe(false);
      expect(await fingerprint(database.db), name).toBe(before);
    }
  });

  it("AC7-01 every refusal is a VALIDATION result keyed by field name, with our message and no echo", async () => {
    const good = made();
    const expectations: [unknown, string, string][] = [
      [{ ...good, password: "abc1234" }, "password", MESSAGES.passwordRules],
      [{ ...good, password: "abcdefgh" }, "password", MESSAGES.passwordRules],
      [{ ...good, password: "12345678" }, "password", MESSAGES.passwordRules],
      [{ ...good, password: `a1${"x".repeat(127)}` }, "password", MESSAGES.passwordTooLong],
      [{ ...good, username: "ab" }, "username", MESSAGES.usernameInvalid],
      [{ ...good, username: "ab-cd" }, "username", MESSAGES.usernameInvalid],
      [{ ...good, email: "a@b" }, "email", MESSAGES.emailInvalid],
      [{ ...good, password: "password1" }, "password", MESSAGES.passwordCommon],
    ];
    for (const [input, field, message] of expectations) {
      const { result } = await register(input);
      expect(result.error?.code).toBe("VALIDATION");
      expect(result.error?.fieldErrors?.[field]).toEqual([message]);
      const text = JSON.stringify(result);
      expect(text).not.toMatch(/Too small|Invalid input|expected string/i);
      expect(text).not.toContain((input as { password: string }).password);
    }
  });

  it("AC3-03 a rule failure wins over the list message (pass1 shows the rule message)", async () => {
    const { result } = await register({ ...made(), password: "pass1" });
    expect(result.error?.fieldErrors?.["password"]).toEqual([MESSAGES.passwordRules]);
  });

  it("AC3-03 an entry with a leading space is not the entry and is accepted (passwords are never trimmed)", async () => {
    const outcome = await register({ ...made(), password: " password1 " });
    expect(outcome.accepted).toBe(true);
  });

  it("AC3-04 / AC3-05 Better Auth is called once for a valid sign-up and never for a refusal; no network call is made", async () => {
    const spy = vi.spyOn(getAuth().api, "signUpEmail");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await register({ ...made(), password: "Password1" });
    await register({ ...made(), password: "abc" });
    await register({});
    expect(spy).toHaveBeenCalledTimes(0);
    await register(made());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("AC7-02 unknown keys never reach the row: role, emailVerified, status, id, consent are ignored", async () => {
    const user = made();
    const outcome = await register({
      ...user,
      role: "ADMIN",
      emailVerified: true,
      email_verified: true,
      status: "DEACTIVATED",
      id: "attacker-chosen-id",
      consentVersion: "v9",
      consent_at: CLIENT_CONSENT_AT,
      consentAt: CLIENT_CONSENT_AT,
      image: "https://evil.example/x.png",
    });
    expect(outcome.accepted).toBe(true);
    const row = await userByEmail(database.db, user.email);
    expect(row).toMatchObject({
      role: "USER",
      email_verified: false,
      status: "ACTIVE",
      // The server records its own version and instant, never the ones sent (NUT-119 AC-5).
      consent_version: CONSENT_VERSION,
      consent_at: expect.any(Date) as Date,
    });
    expect(row?.consent_at).not.toEqual(new Date(CLIENT_CONSENT_AT));
    expect(row?.id).not.toBe("attacker-chosen-id");
    const [image] = await database.db.$queryRaw<{ image: string | null }[]>(
      Prisma.sql`SELECT image FROM app_user WHERE email = ${user.email}`,
    );
    expect(image?.image).toBeNull();
    expect(Reflect.get(Object.prototype, "polluted")).toBeUndefined();
  });

  it("AC7-04 a forced service failure is INTERNAL with the generic text, no stack, SQL or library text, and nothing is created", async () => {
    const before = await fingerprint(database.db);
    vi.spyOn(getAuth().api, "signUpEmail").mockRejectedValue(
      new Error('connect ECONNREFUSED 10.0.0.9:5432 password=hunter2 select * from "app_user"'),
    );
    const user = made();
    const { result } = await register(user);
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: MESSAGES.internal },
    });
    expect(JSON.stringify(result)).not.toMatch(/ECONNREFUSED|hunter2|select|\bat\s/i);
    expect(await fingerprint(database.db)).toBe(before);
  });

  it("AC9-07 nothing sensitive is written to the console on any path", async () => {
    const errorSpy = vi.spyOn(console, "error");
    const logSpy = vi.spyOn(console, "log");
    const warnSpy = vi.spyOn(console, "warn");
    const infoSpy = vi.spyOn(console, "info");
    const user = made();
    await register(user);
    await register({ ...made(), email: user.email });
    await register({ ...made(), username: user.username });
    await register({ ...made(), password: "password1" });
    vi.spyOn(getAuth().api, "signUpEmail").mockRejectedValueOnce(
      new Error(`boom ${user.password} ${user.email}`),
    );
    await register(made());
    const written = [errorSpy, logSpy, warnSpy, infoSpy].flatMap((spy) =>
      spy.mock.calls.map((call) => call.map(String).join(" ")),
    );
    for (const line of written) {
      expect(line).not.toContain(user.password);
      expect(line).not.toContain(user.email);
      expect(line.toLowerCase()).not.toContain(user.email.split("@")[0]?.toLowerCase() ?? "?");
      expect(line).not.toContain(user.username);
    }
  });
});

describe("AC-5 a taken User ID", () => {
  it("AC5-01/02 names the User ID field in every case variant and leaves the first account untouched", async () => {
    const first = made("Taken");
    await register(first);
    const before = await userByEmail(database.db, first.email);
    const [hashBefore] = await database.db.$queryRaw<{ password: string }[]>(
      Prisma.sql`SELECT password FROM auth_account WHERE user_id = ${before?.id}`,
    );
    cookieJar.length = 0;
    for (const variant of [
      first.username,
      first.username.toLowerCase(),
      first.username.toUpperCase(),
    ]) {
      const { result } = await register({ ...made(), username: variant });
      expect(result.error?.code).toBe("VALIDATION");
      expect(result.error?.fieldErrors).toEqual({ username: [MESSAGES.usernameTaken] });
    }
    expect(await userByEmail(database.db, first.email)).toEqual(before);
    const [hashAfter] = await database.db.$queryRaw<{ password: string }[]>(
      Prisma.sql`SELECT password FROM auth_account WHERE user_id = ${before?.id}`,
    );
    expect(hashAfter).toEqual(hashBefore);
  });

  it("AC5-03 decision table: (taken x email exists)", async () => {
    const existing = made();
    await register(existing);
    const [none, idOnly, emailOnly, both] = [
      await register(made()),
      await register({ ...made(), username: existing.username }),
      await register({ ...made(), email: existing.email }),
      await register({ ...existing }),
    ];
    expect(none.result).toEqual({ ok: true, data: null });
    expect(idOnly.result.error?.fieldErrors).toEqual({ username: [MESSAGES.usernameTaken] });
    // An existing email answers exactly like a new one (NUT-117 AC-1).
    expect(emailOnly.result).toEqual(none.result);
    // Both taken: the User ID answer wins and says nothing about the email (observation, AC silent).
    expect(both.result.error?.fieldErrors).toEqual({ username: [MESSAGES.usernameTaken] });
  });
});

describe("AC-6 an email that already has an account", () => {
  it("AC6-01/02 the answer is the same as for a new email (AS-SM-02) and nothing changes", async () => {
    const existing = made();
    const { result: fresh } = await register(existing);
    const before = await fingerprint(database.db);
    cookieJar.length = 0;
    const { result: duplicate } = await register({ ...made(), email: existing.email });
    expect(duplicate).toEqual(fresh);
    expect(cookieJar).toEqual([]);
    expect(await fingerprint(database.db)).toBe(before);

    // A rejection from the library that belongs to no field stays the generic CONFLICT.
    const { APIError } = await import("better-auth/api");
    vi.spyOn(getAuth().api, "signUpEmail").mockRejectedValueOnce(
      new APIError("BAD_REQUEST", { message: "x", code: "INVALID_EMAIL" }),
    );
    const { result: other } = await register(made());
    expect(other).toEqual({ ok: false, error: { code: "CONFLICT", message: MESSAGES.conflict } });
    expect(await fingerprint(database.db)).toBe(before);
  });

  it("AC6-03 capital letters in the email match the account; a plus tag is another mailbox", async () => {
    const existing = made();
    await register(existing);
    const before = await counts(database.db);
    const upper = await register({ ...made(), email: existing.email.toUpperCase() });
    expect(upper.accepted).toBe(true);
    expect(await counts(database.db)).toEqual(before);
    const tagged = await register({ ...made(), email: existing.email.replace("@", "+tag@") });
    expect(tagged.accepted).toBe(true);
    expect((await counts(database.db)).accounts).toBe(before.accounts + 1);
  });

  it("AC6-04 no takeover: the old password still signs in, the new one does not, and the owner gets no new session", async () => {
    const owner = made();
    await register(owner);
    const sessionsBefore = await sessionsOf(owner.email);
    const attacker = { ...made(), email: owner.email };
    await register(attacker);
    await expect(
      getAuth().api.signInEmail({ body: { email: owner.email, password: attacker.password } }),
    ).rejects.toThrow();
    await expect(
      getAuth().api.signInEmail({ body: { email: owner.email, password: owner.password } }),
    ).resolves.toBeDefined();
    const sessionsAfter = await sessionsOf(owner.email);
    // One extra from the legitimate sign-in just above, none from the takeover attempt.
    expect(sessionsAfter).toBe(sessionsBefore + 1);
  });

  it("AC6-06 timing (report only): medians for new email, existing email and taken User ID", async () => {
    const existing = made();
    await register(existing);
    const time = async (make: () => unknown): Promise<number> => {
      const samples: number[] = [];
      for (let index = 0; index < 6; index += 1) {
        const started = performance.now();
        await register(make());
        samples.push(performance.now() - started);
      }
      return samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)] ?? 0;
    };
    const medians = {
      newEmail: await time(() => made()),
      existingEmail: await time(() => ({ ...made(), email: existing.email })),
      takenId: await time(() => ({ ...made(), username: existing.username })),
    };
    // Recorded in the test report; no assertion on the ratio (the answers are identical, AS-SM-02).
    process.stdout.write(`AC6-06 medians ms ${JSON.stringify(medians)}\n`);
    expect(medians.newEmail).toBeGreaterThan(0);
  });
});

describe("AC-8 guards with real sessions", () => {
  const guestRedirect = (path: string) => `/login?next=${path}`;

  function asVisitor(cookie: string | undefined, path = "/diary") {
    headerStore.clear();
    if (cookie !== undefined) headerStore.set("cookie", cookie);
    headerStore.set("x-pathname", path);
    redirectCalls.length = 0;
  }

  it("AC8-04/05 a valid session gives the user (no secrets); no cookie, garbage, a tampered signature and a bearer token give the login redirect", async () => {
    const { user, cookie } = await signedUp();
    asVisitor(cookie);
    const me = await guards.requireUser();
    expect(me).toMatchObject({
      displayUsername: user.username,
      username: user.username.toLowerCase(),
      emailVerified: false,
      role: "USER",
    });
    expect(JSON.stringify(me)).not.toMatch(/token|password|hash/i);

    for (const bad of [
      undefined,
      "better-auth.session_token=garbage",
      `${cookie.slice(0, -4)}AAAA`,
      "better-auth.session_token=a.b",
      "__Secure-better-auth.session_token=x.y",
    ]) {
      asVisitor(bad, "/diary/2026-11-18");
      await expect(guards.requireUser()).rejects.toThrow("NEXT_REDIRECT");
      expect(redirectCalls).toEqual([guestRedirect("/diary/2026-11-18")]);
    }
    asVisitor(undefined);
    headerStore.set("authorization", `Bearer ${cookie.split("=")[1] ?? ""}`);
    await expect(guards.requireUser()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("AC8-04 an expired session, a revoked session and a deleted user all count as no session", async () => {
    // Time is moved in the table, never slept. Better Auth deletes an expired session when it meets
    // it, so each side of the boundary gets its own user.
    const past = await signedUp();
    asVisitor(past.cookie);
    await expect(guards.requireUser()).resolves.toBeDefined();
    await database.db.$executeRaw(
      Prisma.sql`UPDATE auth_session SET expires_at = now() - interval '1 minute' WHERE user_id = (SELECT id FROM app_user WHERE email = ${past.user.email})`,
    );
    await expect(guards.requireUser()).rejects.toThrow("NEXT_REDIRECT");

    const future = await signedUp();
    asVisitor(future.cookie);
    await database.db.$executeRaw(
      Prisma.sql`UPDATE auth_session SET expires_at = now() + interval '1 minute' WHERE user_id = (SELECT id FROM app_user WHERE email = ${future.user.email})`,
    );
    await expect(guards.requireUser()).resolves.toBeDefined();

    const revoked = await signedUp();
    asVisitor(revoked.cookie);
    await database.db.$executeRaw(
      Prisma.sql`DELETE FROM auth_session WHERE user_id = (SELECT id FROM app_user WHERE email = ${revoked.user.email})`,
    );
    await expect(guards.requireUser()).rejects.toThrow("NEXT_REDIRECT");

    const second = await signedUp();
    asVisitor(second.cookie);
    await expect(guards.requireUser()).resolves.toBeDefined();
    await database.db.$executeRaw(
      Prisma.sql`DELETE FROM app_user WHERE email = ${second.user.email}`,
    );
    await expect(guards.requireUser()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("AC9-03 use does not extend the session beyond 24 hours from creation (no sliding refresh)", async () => {
    const { user, cookie } = await signedUp();
    const read = async () => {
      const [row] = await database.db.$queryRaw<{ e: Date }[]>(
        Prisma.sql`SELECT s.expires_at AS e FROM auth_session s JOIN app_user u ON u.id = s.user_id WHERE u.email = ${user.email}`,
      );
      return row?.e.getTime() ?? 0;
    };
    const before = await read();
    // Make the row look old enough that Better Auth's default refresh would fire.
    await database.db.$executeRaw(
      Prisma.sql`UPDATE auth_session SET updated_at = now() - interval '2 days' WHERE user_id = (SELECT id FROM app_user WHERE email = ${user.email})`,
    );
    asVisitor(cookie);
    await guards.requireUser();
    expect(await read()).toBe(before);
  });

  it("AC8-05 requireActionUser and requireVerifiedUser: UNAUTHENTICATED for a guest, EMAIL_UNVERIFIED until verified, then a pass", async () => {
    const { user, cookie } = await signedUp();
    asVisitor(undefined);
    await expect(guards.requireActionUser()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(guards.requireVerifiedUser()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    asVisitor(cookie);
    await expect(guards.requireVerifiedUser()).rejects.toMatchObject({ code: "EMAIL_UNVERIFIED" });
    await database.db.$executeRaw(
      Prisma.sql`UPDATE app_user SET email_verified = true WHERE email = ${user.email}`,
    );
    await expect(guards.requireVerifiedUser()).resolves.toMatchObject({ emailVerified: true });
  });

  it("AC8-05 a failure while reading the session is never a pass", async () => {
    const { cookie } = await signedUp();
    asVisitor(cookie);
    vi.spyOn(getAuth().api, "getSession").mockRejectedValueOnce(new Error("database down"));
    await expect(guards.requireUser()).rejects.toThrow();
    expect(redirectCalls).toEqual([]);
  });

  it("AC8-09 the next value is only a same-origin path: hostile paths never produce a login URL on another host", async () => {
    for (const hostile of [
      "//evil.example/x",
      "/\\evil.example",
      "https://evil.example/",
      "javascript:alert(1)",
    ]) {
      asVisitor(undefined, hostile);
      await expect(guards.requireUser()).rejects.toThrow("NEXT_REDIRECT");
      expect(redirectCalls[0]).toBe("/login");
    }
  });
});

describe("SEC-06 Argon2id properties and G-07 cost", () => {
  it("a 100-character password is not truncated at 72 bytes", async () => {
    const long = `a1${"Zq".repeat(49)}`;
    expect(long.length).toBe(100);
    const user = { ...made(), password: long };
    await register(user);
    const [row] = await database.db.$queryRaw<{ password: string }[]>(
      Prisma.sql`SELECT a.password FROM auth_account a JOIN app_user u ON u.id = a.user_id WHERE u.email = ${user.email}`,
    );
    expect(await verify(row?.password ?? "", long)).toBe(true);
    expect(await verify(row?.password ?? "", long.slice(0, 72))).toBe(false);
  });

  it("G-07 records hash and verify time (median of 10) for the report", async () => {
    const { hashPassword, verifyPassword } = await import("../../../src/server/auth/argon2");
    const hashTimes: number[] = [];
    const verifyTimes: number[] = [];
    let stored = "";
    for (let index = 0; index < 10; index += 1) {
      const started = performance.now();
      stored = await hashPassword(`pw-${String(index)}-Zq9`);
      hashTimes.push(performance.now() - started);
      const verifyStarted = performance.now();
      await verifyPassword(stored, `pw-${String(index)}-Zq9`);
      verifyTimes.push(performance.now() - verifyStarted);
    }
    const median = (values: number[]) => values.sort((a, b) => a - b)[5] ?? 0;
    process.stdout.write(
      `G-07 argon2 median ms hash=${median(hashTimes).toFixed(1)} verify=${median(verifyTimes).toFixed(1)}\n`,
    );
    expect(median(hashTimes)).toBeLessThan(500);
    expect(median(verifyTimes)).toBeLessThan(500);
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
  });
});

describe("AC-9 cookie attributes over HTTPS (a second Better Auth instance with an https base URL)", () => {
  it("AC9-01 Secure and the __Secure- prefix appear only on https", async () => {
    vi.resetModules();
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "qa-preview.example.test");
    const { getAuth: httpsAuth } = await import("../../../src/server/auth/auth");
    const user = made();
    await asAdultRegistration(() =>
      httpsAuth().api.signUpEmail({
        body: {
          name: user.username,
          username: user.username,
          email: user.email,
          password: user.password,
        },
      }),
    );
    const cookieLines = await signIn(httpsAuth(), user);
    const line = cookieLines.find((entry) => /session_token/.test(entry)) ?? "";
    expect(line).toMatch(/^__Secure-better-auth\.session_token=/);
    expect(line).toMatch(/;\s*Secure/i);
    expect(line).toMatch(/;\s*HttpOnly/i);
    expect(line).toMatch(/;\s*SameSite=Lax/i);
    expect(line).toMatch(/;\s*Path=\//i);
    expect(line).toMatch(/Max-Age=86400/i);
    expect(line).not.toMatch(/Domain=/i);
    vi.unstubAllEnvs();
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", database.url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  });

  it("AC9-01 over http the cookie has no Secure flag and no prefix, and sets exactly one session cookie", async () => {
    const user = made();
    // The earlier test left the https instance in the module registry: reset it and load the auth
    // module again under the http settings, so the registration context and the auth hooks belong
    // to the same module instance.
    vi.resetModules();
    const { getAuth: currentAuth } = await import("../../../src/server/auth/auth");
    await asAdultRegistration(() =>
      currentAuth().api.signUpEmail({
        body: {
          name: user.username,
          username: user.username,
          email: user.email,
          password: user.password,
        },
      }),
    );
    const cookies = await signIn(currentAuth(), user);
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatch(/^better-auth\.session_token=/);
    expect(cookies[0]).not.toMatch(/Secure/i);
    expect(cookies[0]).toMatch(/;\s*HttpOnly/i);
    expect(cookies[0]).toMatch(/;\s*SameSite=Lax/i);
    expect(cookies[0]).toMatch(/;\s*Path=\//i);
    expect(cookies[0]).toMatch(/Max-Age=86400/i);
    expect(cookies[0]).not.toMatch(/Domain=/i);
    const value = decodeURIComponent(
      (cookies[0] ?? "").split(";")[0]?.split("=").slice(1).join("=") ?? "",
    );
    expect(value).toMatch(/^[\w-]{16,}\.[A-Za-z0-9+/=]{20,}$/);
    for (const typed of [user.username, user.email, user.password])
      expect(value).not.toContain(typed);
  });
});

describe("the registration service in isolation", () => {
  it("AC1-11 a failed registration writes nothing in any table (service level)", async () => {
    const before = await counts(database.db);
    await service.registerUser({ ...made(), password: "password1" }, ADULT_TODAY);
    expect(await counts(database.db)).toEqual(before);
    expect(await count(database.db, "auth_verification")).toBe(before.verifications);
  });
});
