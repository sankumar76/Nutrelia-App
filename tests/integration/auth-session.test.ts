import { randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_PASSWORD_VARIABLE } from "../../prisma/seed/demo-accounts";
import { Prisma } from "../../src/generated/prisma/client";
import type * as SessionRepositoryModule from "../../src/server/repositories/session-repository";
import { INVALID, PASSWORD, startAuthHarness, type AuthHarness } from "./auth-harness";
import { runSeed } from "./setup";

// NUT-18 AC-6 (log out), AC-2 (a User ID is taken whatever its case) and AC-8 (the demo accounts can
// log in) against a real PostgreSQL 17. Only two things are stood in for: `next/headers` as the
// service code sees it (it supplies the cookie the logout reads), and a call-through spy on the
// session repository so one test can make its delete fail. The real cookie in a real browser is
// covered by the end-to-end tests. Log in and the Argon2 count are in `auth-login.test.ts`.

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

vi.mock("../../src/server/repositories/session-repository", async (importOriginal) => {
  const actual = await importOriginal<typeof SessionRepositoryModule>();
  return { ...actual, deleteSessionById: vi.fn(actual.deleteSessionById) };
});

let harness: AuthHarness;
let database: AuthHarness["database"];
let register: AuthHarness["register"];
let login: AuthHarness["login"];
let logout: AuthHarness["logout"];
let sessionRepository: typeof SessionRepositoryModule;

beforeAll(async () => {
  harness = await startAuthHarness();
  ({ database, register, login, logout } = harness);
  sessionRepository = await import("../../src/server/repositories/session-repository");
});

afterAll(async () => {
  await harness.stop();
});

beforeEach(() => {
  for (const method of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation(() => undefined);
  }
  requestHeaders.current = new Headers();
});
afterEach(() => {
  vi.restoreAllMocks();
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

    const rows = await database.db.authSession.findMany({
      where: { token: { in: [mine.token, other.token] } },
      select: { token: true },
    });
    expect(rows.map((row) => row.token)).toEqual([other.token]);
    // The expiring Set-Cookie is not observable here: Better Auth is an external dependency that loads
    // the real `next/headers` itself, which is not mockable. The cookie in a real browser is asserted
    // by the end-to-end tests (e2e/nut-18-logout-more.spec.ts, AC-6).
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
    expect(await database.db.authSession.count({ where: { token: owner.token } })).toBe(1);
  });

  it("writes auth.logout with fixed words only", async () => {
    const mine = await signedInCookie("sankumar");
    requestHeaders.current = new Headers({ cookie: mine.cookie });
    vi.mocked(console.info).mockClear();
    await logout();
    expect(vi.mocked(console.info).mock.calls.map(([line]) => String(line))).toEqual([
      JSON.stringify({ level: "info", event: "auth.logout" }),
    ]);
  });

  // QLT-04, SEC-05: Better Auth's sign-out swallows a failed delete and still clears the cookie.
  describe("when the library's sign-out leaves the session row behind", () => {
    async function signOutThatDoesNothing() {
      const { getAuth } = await import("../../src/server/auth/auth");
      return vi
        .spyOn(getAuth().api, "signOut")
        .mockResolvedValue({ success: true, url: undefined, redirect: undefined });
    }

    it("deletes the row itself and says so in the log", async () => {
      const mine = await signedInCookie("sankumar");
      requestHeaders.current = new Headers({ cookie: mine.cookie });
      const signOut = await signOutThatDoesNothing();

      await expect(logout()).resolves.toBeUndefined();

      signOut.mockRestore();
      expect(await database.db.authSession.count({ where: { token: mine.token } })).toBe(0);
      expect(vi.mocked(console.warn).mock.calls.map(([line]) => String(line))).toContain(
        JSON.stringify({
          level: "warn",
          event: "auth.logout.repaired",
          reason: "session_left_by_sign_out",
        }),
      );
    });

    it("does not claim success when the delete fails too: it logs a code and throws", async () => {
      const mine = await signedInCookie("sankumar");
      requestHeaders.current = new Headers({ cookie: mine.cookie });
      const signOut = await signOutThatDoesNothing();
      vi.mocked(sessionRepository.deleteSessionById).mockRejectedValueOnce(
        new Error(`database down for ${mine.token}`),
      );

      await expect(logout()).rejects.toThrow("database down");

      signOut.mockRestore();
      const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
      expect(logged).toContain("auth.logout.error");
      expect(logged).not.toContain('"event":"logout.failed"');
      expect(logged).toContain("session_not_deleted");
      expect(logged).not.toContain(mine.token);
      // The row is still there: the person is told the truth by the error.
      expect(await database.db.authSession.count({ where: { token: mine.token } })).toBe(1);
    });
  });
});

describe("AC-2: a User ID is taken whatever its case", () => {
  const userRows = (username: string) => database.db.appUser.count({ where: { username } });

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
    const shown = await database.db.appUser.findUnique({
      where: { username: "mixedfirst" },
      select: { displayUsername: true },
    });
    expect(shown?.displayUsername).toBe("MixedFirst");
  });

  it("gives one account and clean refusals when case variants arrive together", async () => {
    // Five, not ten: the sign-up throttle (NUT-97) answers a sixth attempt on one User ID within the hour.
    const variants = Array.from({ length: 5 }, (_, index) =>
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
  const demoPassword = `Dm-${randomBytes(9).toString("hex")}`;

  beforeAll(() => {
    const run = runSeed({
      APP_ENV: "ci",
      DATABASE_URL_UNPOOLED: database.url,
      [DEMO_PASSWORD_VARIABLE]: demoPassword,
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
    const sessions = await database.db.authSession.findMany({
      where: { user: { username: { in: ["demo_one", "demo_two"] } } },
      distinct: ["userId"],
      select: { userId: true },
    });
    expect(sessions).toHaveLength(2);
  });
});
