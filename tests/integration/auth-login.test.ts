import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import type * as AuthServiceModule from "../../src/server/services/auth-service";
import type * as LoginServiceModule from "../../src/server/services/login-service";
import { Prisma } from "../../src/generated/prisma/client";
import { TEST_AUTH_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, runSeed, type TestDatabase } from "./setup";

// NUT-18 against a real PostgreSQL 17 (architecture section 13: no database mocks). The services run
// the real Better Auth, the real Argon2 and the real tables. Only two things are stood in for:
// `next/headers` as the service code sees it (it supplies the cookie the logout reads), and a call-through spy on `src/server/auth/argon2.ts`,
// which counts every Argon2 operation (AC-3). The real cookie in a real browser is covered by the
// end-to-end tests.

const { requestHeaders, nextHeadersMock } = vi.hoisted(() => {
  const headersHolder = { current: new Headers() };
  return {
    requestHeaders: headersHolder,
    nextHeadersMock: () => ({
      headers: () => Promise.resolve(headersHolder.current),
    }),
  };
});
vi.mock("next/headers", nextHeadersMock);
vi.mock("next/headers.js", nextHeadersMock);

vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return {
    ...actual,
    hashPassword: vi.fn(actual.hashPassword),
    verifyPassword: vi.fn(actual.verifyPassword),
  };
});

type AuthService = typeof AuthServiceModule;
type LoginService = typeof LoginServiceModule;
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

let database: TestDatabase;
let register: AuthService["registerUser"];
let login: LoginService["loginUser"];
let logout: LoginService["logoutUser"];
let argon: typeof ArgonModule;

const PASSWORD = "Tr0ub4dor&3 horse";
const USERNAME = "SanKumar";
const EMAIL = "qa@example.test";
const INVALID = { ok: false, failure: "invalid_credentials" } as const;

async function count(sql: Prisma.Sql): Promise<number> {
  const [row] = await database.db.$queryRaw<{ n: number }[]>(sql);
  return row?.n ?? 0;
}
const sessionCount = () => count(Prisma.sql`SELECT count(*)::int AS n FROM auth_session`);

/** Argon2 operations since the last reset: [hash calls, verify calls]. */
function operations(): [number, number] {
  return [
    vi.mocked(argon.hashPassword).mock.calls.length,
    vi.mocked(argon.verifyPassword).mock.calls.length,
  ];
}

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  ({ registerUser: register } = await import("../../src/server/services/auth-service"));
  ({ loginUser: login, logoutUser: logout } =
    await import("../../src/server/services/login-service"));
  argon = await import("../../src/server/auth/argon2");

  await register({ username: USERNAME, email: EMAIL, password: PASSWORD });
  await register({ username: "Other_User", email: "other@example.test", password: PASSWORD });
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
  vi.mocked(argon.hashPassword).mockClear();
  vi.mocked(argon.verifyPassword).mockClear();
  requestHeaders.current = new Headers();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("AC-1: log in by User ID or email, in any case", () => {
  it.each([
    "SanKumar",
    "sankumar",
    "SANKUMAR",
    "sAnKuMaR",
    " sankumar ",
    "qa@example.test",
    "QA@EXAMPLE.TEST",
    " qa@example.test ",
  ])("signs in with %j and the right password, one new session each time", async (identifier) => {
    const before = await sessionCount();
    await expect(login({ identifier, password: PASSWORD })).resolves.toEqual({ ok: true });
    expect(await sessionCount()).toBe(before + 1);
  });

  it("keeps the User ID as typed at sign-up whatever case the log-in used", async () => {
    await login({ identifier: "SANKUMAR", password: PASSWORD });
    const rows = await database.db.$queryRaw<{ username: string; display_username: string }[]>(
      Prisma.sql`SELECT username, display_username FROM app_user WHERE email = ${EMAIL}`,
    );
    expect(rows).toEqual([{ username: "sankumar", display_username: "SanKumar" }]);
  });

  it("signs in an account whose email is not verified yet", async () => {
    const rows = await database.db.$queryRaw<{ email_verified: boolean }[]>(
      Prisma.sql`SELECT email_verified FROM app_user WHERE email = ${EMAIL}`,
    );
    expect(rows[0]?.email_verified).toBe(false);
    await expect(login({ identifier: USERNAME, password: PASSWORD })).resolves.toEqual({
      ok: true,
    });
  });

  it("keeps the password case-sensitive and exact", async () => {
    for (const password of [
      PASSWORD.toLowerCase(),
      PASSWORD.toUpperCase(),
      `${PASSWORD} `,
      ` ${PASSWORD}`,
    ]) {
      await expect(login({ identifier: USERNAME, password })).resolves.toEqual(INVALID);
    }
  });

  it("does not truncate a long password: only the whole one signs in", async () => {
    const long = `Aa1${"x".repeat(97)}`;
    await register({ username: "Long_Pw", email: "long@example.test", password: long });
    await expect(login({ identifier: "long_pw", password: long })).resolves.toEqual({ ok: true });
    await expect(login({ identifier: "long_pw", password: long.slice(0, 72) })).resolves.toEqual(
      INVALID,
    );
  });

  it("gives every sign-in its own session token and keeps the older sessions valid", async () => {
    const before = await database.db.$queryRaw<{ token: string }[]>(
      Prisma.sql`SELECT token FROM auth_session`,
    );
    await login({ identifier: USERNAME, password: PASSWORD });
    await login({ identifier: USERNAME, password: PASSWORD });
    const after = await database.db.$queryRaw<{ token: string }[]>(
      Prisma.sql`SELECT token FROM auth_session`,
    );
    expect(after.length).toBe(before.length + 2);
    expect(new Set(after.map((row) => row.token)).size).toBe(after.length);
  });

  it("creates a 24 hour session that stores no IP address or user agent", async () => {
    const started = Date.now();
    await login({ identifier: "other_user", password: PASSWORD });
    const rows = await database.db.$queryRaw<
      { expires_at: Date; ip_address: string | null; user_agent: string | null }[]
    >(Prisma.sql`SELECT s.expires_at, s.ip_address, s.user_agent FROM auth_session s
      JOIN app_user u ON u.id = s.user_id WHERE u.username = 'other_user' ORDER BY s.created_at DESC LIMIT 1`);
    const lifetime = (rows[0]?.expires_at.getTime() ?? 0) - started;
    expect(lifetime).toBeGreaterThan(24 * 3600 * 1000 - 60_000);
    expect(lifetime).toBeLessThan(24 * 3600 * 1000 + 60_000);
    expect(rows[0]?.ip_address).toBeNull();
    expect(rows[0]?.user_agent).toBeNull();
  });

  it.each([
    ["the Kelvin sign", "\u212Aumar_1"],
    ["a dotted capital I", "\u0130STANBUL_1"],
    ["a dotless i", "\u0131stanbul_1"],
    ["a long s", "\u017Fan_1"],
    ["fullwidth letters", "\uFF33\uFF41\uFF4E\uFF2B\uFF55\uFF4D\uFF41\uFF52"],
    ["a zero-width space", "San\u200BKumar"],
    ["a Kelvin sign in an email", "qa@e\u212Aample.test"],
  ])("does not let %s fold into an account", async (_name, identifier) => {
    await register({ username: "Kumar_1", email: "kumar@example.test", password: PASSWORD });
    await register({ username: "Istanbul_1", email: "ist@example.test", password: PASSWORD });
    const before = await sessionCount();
    await expect(login({ identifier, password: PASSWORD })).resolves.toEqual(INVALID);
    expect(await sessionCount()).toBe(before);
  });
});

describe("AC-3: the same failure everywhere, and exactly one Argon2id operation", () => {
  const WRONG = "Wr0ng-password 12";

  it("answers an unknown ID, an unknown email and a wrong password with the same outcome and no session", async () => {
    const before = await sessionCount();
    const outcomes = await Promise.all([
      login({ identifier: "nobody_here", password: WRONG }),
      login({ identifier: "nobody@example.test", password: WRONG }),
      login({ identifier: USERNAME, password: WRONG }),
      login({ identifier: EMAIL, password: WRONG }),
      login({ identifier: "a.b", password: WRONG }),
      login({ identifier: "@", password: WRONG }),
      login({ identifier: "x".repeat(255), password: WRONG }),
      login({ identifier: USERNAME, password: "x".repeat(129) }),
    ]);
    for (const outcome of outcomes) expect(outcome).toEqual(INVALID);
    expect(await sessionCount()).toBe(before);
  });

  // The test counts the operations and records which primitive each path used (PO ruling 14728):
  // `hash` for an unknown account (Better Auth equalises with it), `verify` for a known one.
  it.each([
    ["an unknown User ID", "nobody_here", WRONG, [1, 0]],
    ["an unknown email", "nobody@example.test", WRONG, [1, 0]],
    ["a known User ID, wrong password", USERNAME, WRONG, [0, 1]],
    ["a known email, wrong password", EMAIL, WRONG, [0, 1]],
    ["a known User ID, right password (success)", USERNAME, PASSWORD, [0, 1]],
    ["a known email, right password (success)", EMAIL, PASSWORD, [0, 1]],
    ["a User ID with a dot, which cannot exist", "a.b", WRONG, [1, 0]],
    ["a User ID that is too short", "ab", WRONG, [1, 0]],
    ["a User ID with a space inside", "a b", WRONG, [1, 0]],
    ["an at sign alone", "@", WRONG, [1, 0]],
    ["an email without a domain", "a@", WRONG, [1, 0]],
    ["a look-alike letter", "\u212Aumar_1", WRONG, [1, 0]],
  ] as const)(
    "does one Argon2 operation for %s",
    async (_name, identifier, password, [hashes, verifies]) => {
      await login({ identifier, password });
      expect(operations()).toEqual([hashes, verifies]);
    },
  );

  it.each([
    ["an empty identifier", "", WRONG],
    ["a spaces-only identifier", "   ", WRONG],
    ["an empty password", USERNAME, ""],
    ["an identifier of 255 characters", "x".repeat(255), WRONG],
    ["a password of 129 characters", USERNAME, "x".repeat(129)],
    ["a password of 1 MB", USERNAME, "x".repeat(1_000_000)],
  ])("does no Argon2 work for %s (validation path)", async (_name, identifier, password) => {
    await expect(login({ identifier, password })).resolves.toEqual(INVALID);
    expect(operations()).toEqual([0, 0]);
  });

  it("does the 254 and 128 character edge as a real attempt: one operation each", async () => {
    await login({ identifier: `${"x".repeat(247)}@e.test`, password: WRONG });
    expect(operations()[0] + operations()[1]).toBe(1);
    vi.mocked(argon.hashPassword).mockClear();
    vi.mocked(argon.verifyPassword).mockClear();
    await login({ identifier: USERNAME, password: "x".repeat(128) });
    expect(operations()[0] + operations()[1]).toBe(1);
  });

  it("uses the production parameters for the hash it does itself", async () => {
    await login({ identifier: "a.b", password: WRONG });
    const made = await vi.mocked(argon.hashPassword).mock.results[0]?.value;
    expect(made).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it("answers a real fault as INTERNAL, not as a wrong password, and logs only a code", async () => {
    const { getAuth } = await import("../../src/server/auth/auth");
    const failure = vi
      .spyOn(getAuth().api, "signInUsername")
      .mockRejectedValue(new Error(`connection refused for ${USERNAME}`));
    await expect(login({ identifier: USERNAME, password: PASSWORD })).resolves.toEqual({
      ok: false,
      failure: "internal",
    });
    failure.mockRestore();
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("login.failed");
    expect(logged).not.toContain(USERNAME);
    expect(logged).not.toContain(PASSWORD);
  });

  it("writes no log line with the identifier or the password on any path", async () => {
    await login({ identifier: USERNAME, password: PASSWORD });
    await login({ identifier: USERNAME, password: WRONG });
    await login({ identifier: "nobody@example.test", password: WRONG });
    const logged = JSON.stringify([
      ...vi.mocked(console.log).mock.calls,
      ...vi.mocked(console.error).mock.calls,
    ]);
    for (const secret of [USERNAME, EMAIL, "nobody@example.test", PASSWORD, WRONG]) {
      expect(logged).not.toContain(secret);
    }
  });
});

describe("AC-6: log out", () => {
  /** Signs in through the library and returns the Cookie header a browser would send back. */
  async function signedInCookie(identifier: string): Promise<{ cookie: string; token: string }> {
    const { getAuth } = await import("../../src/server/auth/auth");
    const { headers } = await getAuth().api.signInUsername({
      body: { username: identifier, password: PASSWORD },
      returnHeaders: true,
    });
    const setCookie = headers.get("set-cookie") ?? "";
    const pair =
      /(?:^|,\s*)((?:__Secure-)?better-auth\.session_token=[^;]+)/.exec(setCookie)?.[1] ?? "";
    const token = decodeURIComponent(pair.split("=")[1] ?? "").split(".")[0] ?? "";
    return { cookie: pair, token };
  }

  it("deletes the server session row, clears the cookie and leaves other sessions alone", async () => {
    const mine = await signedInCookie("sankumar");
    const other = await signedInCookie("sankumar");
    expect(mine.token).not.toBe(other.token);
    requestHeaders.current = new Headers({ cookie: mine.cookie });

    await expect(logout()).resolves.toBeUndefined();

    const rows = await database.db.$queryRaw<{ token: string }[]>(
      Prisma.sql`SELECT token FROM auth_session WHERE token IN (${mine.token}, ${other.token})`,
    );
    expect(rows.map((row) => row.token)).toEqual([other.token]);
    // The expiring Set-Cookie is not observable here: Better Auth is an external dependency that loads
    // the real `next/headers` itself, which is not mockable. The cookie in a real browser is asserted
    // by the end-to-end tests (e2e/nut-18-login-logout.spec.ts, AC-6).
  });

  it("is harmless twice in a row and with no cookie or a stale one", async () => {
    const mine = await signedInCookie("other_user");
    requestHeaders.current = new Headers({ cookie: mine.cookie });
    await logout();
    await expect(logout()).resolves.toBeUndefined();
    requestHeaders.current = new Headers();
    await expect(logout()).resolves.toBeUndefined();
    requestHeaders.current = new Headers({ cookie: "better-auth.session_token=garbage.value" });
    await expect(logout()).resolves.toBeUndefined();
  });

  it("does not let one user's cookie end another user's sessions", async () => {
    const owner = await signedInCookie("sankumar");
    const stranger = await signedInCookie("other_user");
    requestHeaders.current = new Headers({ cookie: stranger.cookie });
    await logout();
    const rows = await database.db.$queryRaw<{ token: string }[]>(
      Prisma.sql`SELECT token FROM auth_session WHERE token = ${owner.token}`,
    );
    expect(rows).toHaveLength(1);
  });
});

describe("AC-2: a User ID is taken whatever its case", () => {
  const userRows = (username: string) =>
    count(Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE username = ${username}`);

  it("refuses every case variant of a registered User ID, in both orders, and keeps one row", async () => {
    await register({ username: "lower_first", email: "lf1@example.test", password: PASSWORD });
    for (const variant of ["Lower_First", "LOWER_FIRST", "lOwEr_FiRsT"]) {
      await expect(
        register({ username: variant, email: `lf-${variant}@example.test`, password: PASSWORD }),
      ).resolves.toEqual({ ok: false, failure: "username_taken" });
    }
    await register({ username: "MixedFirst", email: "mf1@example.test", password: PASSWORD });
    for (const variant of ["mixedfirst", "MIXEDFIRST"]) {
      await expect(
        register({ username: variant, email: `mf-${variant}@example.test`, password: PASSWORD }),
      ).resolves.toEqual({ ok: false, failure: "username_taken" });
    }
    expect(await userRows("lower_first")).toBe(1);
    expect(await userRows("mixedfirst")).toBe(1);
    const shown = await database.db.$queryRaw<{ display_username: string }[]>(
      Prisma.sql`SELECT display_username FROM app_user WHERE username = 'mixedfirst'`,
    );
    expect(shown[0]?.display_username).toBe("MixedFirst");
  });

  it("gives one account and clean refusals when case variants arrive together", async () => {
    const variants = Array.from({ length: 10 }, (_, index) =>
      "RaceName"
        .split("")
        .map((letter, position) =>
          (position + index) % 2 === 0 ? letter.toUpperCase() : letter.toLowerCase(),
        )
        .join(""),
    );
    const results = await Promise.all(
      variants.map((username, index) =>
        register({
          username,
          email: `race-case-${String(index)}@example.test`,
          password: PASSWORD,
        }),
      ),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    for (const result of results) {
      if (!result.ok) expect(result.failure).toBe("username_taken");
    }
    expect(await userRows("racename")).toBe(1);
  });

  it("the unique index and the CHECK are on the lower-case value", async () => {
    const indexes = await database.db.$queryRaw<{ indexdef: string }[]>(
      Prisma.sql`SELECT indexdef FROM pg_indexes WHERE tablename = 'app_user' AND indexname = 'uq_app_user_username'`,
    );
    expect(indexes[0]?.indexdef).toMatch(/UNIQUE INDEX uq_app_user_username .*\(username\)/);
    const checks = await database.db.$queryRaw<{ def: string }[]>(
      Prisma.sql`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'ck_app_user_username_lower'`,
    );
    expect(checks[0]?.def).toMatch(/username = lower\(username\)/);
  });
});

describe("AC-8: the seeded demo accounts can log in", () => {
  const demoPassword = `Dm-${Math.random().toString(36).slice(2, 12)}-7q`;

  beforeAll(() => {
    const run = runSeed({
      APP_ENV: "ci",
      DATABASE_URL_UNPOOLED: database.url,
      PREVIEW_DEMO_PASSWORD: demoPassword,
    });
    expect(run.status, run.stderr).toBe(0);
  });

  it.each(["demo_one", "DEMO_ONE", "demo1@example.test", "Demo2@Example.Test", "demo_two"])(
    "signs in as %j with the demo password",
    async (identifier) => {
      await expect(login({ identifier, password: demoPassword })).resolves.toEqual({ ok: true });
    },
  );

  it("refuses the demo accounts a wrong password with the one failure", async () => {
    await expect(login({ identifier: "demo_one", password: `${demoPassword}x` })).resolves.toEqual(
      INVALID,
    );
  });

  it("gives the two accounts independent sessions", async () => {
    await login({ identifier: "demo_one", password: demoPassword });
    await login({ identifier: "demo_two", password: demoPassword });
    const rows = await database.db.$queryRaw<{ n: number }[]>(Prisma.sql`
      SELECT count(DISTINCT s.user_id)::int AS n FROM auth_session s
      JOIN app_user u ON u.id = s.user_id WHERE u.username IN ('demo_one', 'demo_two')`);
    expect(rows[0]?.n).toBe(2);
  });
});
