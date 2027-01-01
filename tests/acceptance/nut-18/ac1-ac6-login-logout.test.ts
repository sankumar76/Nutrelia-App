import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonPrimitive from "@node-rs/argon2";
import type * as ActionsModule from "../../../src/actions/auth";
import type * as AuthModule from "../../../src/server/auth/auth";
import type * as AuthServiceModule from "../../../src/server/services/auth-service";
import { Prisma } from "../../../src/generated/prisma/client";
import { routeIdentifier } from "../../../src/lib/login-identifier";
import { ADULT_DATE_OF_BIRTH, ADULT_TODAY } from "../../support/adult-registration";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "../../integration/setup";
import messages from "../../../src/messages/en.json";

// QA acceptance, NUT-18 AC-1 (identifier routing, any case), AC-2 (case rules), AC-3 (one answer,
// exactly one Argon2id operation per credential path), AC-4 (server repeats validation), AC-5 (the
// action ignores a hostile next), AC-6 (log out: row, cookie, stale cookies). Cases AC1-01..07,
// AC2-01, AC3-01, AC3-02, AC4-03, AC4-04, AC5-04, AC6-01, AC6-02, SEC-05, SEC-06 of
// docs/07-qa/NUT-18-test-cases.md. The REAL actions run on a real PostgreSQL. Stood in for:
// `next/navigation` (records the redirect), `next/headers` (request headers + a cookie jar that
// records what the server sets and clears) and `next-intl/server` (reads the committed en.json).
// The Argon2 counter sits one level lower than the developer's: on `@node-rs/argon2` itself, so a
// path that used any other hasher shows up as zero operations.

const { jar, requestHeaders, redirected } = vi.hoisted(() => ({
  jar: new Map<string, { value: string; options: Record<string, unknown> }>(),
  requestHeaders: { current: new Headers() },
  redirected: { to: undefined as string | undefined },
}));

const { nextHeaders } = vi.hoisted(() => {
  const nextHeaders = () => {
    const cookies = () =>
      Promise.resolve({
        set: (name: string, value: string, options: Record<string, unknown> = {}) => {
          jar.set(name, { value, options });
        },
        get: (name: string) => {
          const entry = jar.get(name);
          return entry === undefined ? undefined : { name, value: entry.value };
        },
        delete: (name: string) => {
          jar.set(name, { value: "", options: { maxAge: 0 } });
        },
      });
    return { headers: () => Promise.resolve(requestHeaders.current), cookies };
  };
  // Better Auth reaches the framework through either specifier.
  return { nextHeaders };
});
vi.mock("next/headers", nextHeaders);
vi.mock("next/headers.js", nextHeaders);
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    redirected.to = to;
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;${to}` });
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: (namespace: string) => {
    const lookup = (key: string): string => {
      let node: unknown = messages;
      for (const part of `${namespace}.${key}`.split(".")) {
        node = (node as Record<string, unknown>)[part];
      }
      return String(node);
    };
    return Promise.resolve(lookup);
  },
}));
vi.mock("@node-rs/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonPrimitive>();
  return { ...actual, hash: vi.fn(actual.hash), verify: vi.fn(actual.verify) };
});

let actions: typeof ActionsModule;
let argon: typeof ArgonPrimitive;
let database: TestDatabase;
/** Registers an adult: the date of birth and the fixed server date are added here (NUT-19). */
let registerUser: (
  input: Omit<
    Parameters<typeof AuthServiceModule.registerUser>[0],
    "dateOfBirth" | "privacyConsent"
  >,
) => ReturnType<typeof AuthServiceModule.registerUser>;
let getAuth: typeof AuthModule.getAuth;

const PASSWORD = "Tr0ub4dor&3 horse";
const USERNAME = "SanKumar";
const EMAIL = "qa.login@example.test";
const WRONG_TEXT = "That ID or password is not right. Check both and try again."; // typed from UX section 6
const TODAY = /^\/diary\/\d{4}-\d{2}-\d{2}$/u;

const q = <T>(sql: Prisma.Sql) => database.db.$queryRaw<T[]>(sql);
const sessions = async () =>
  (await q<{ n: number }>(Prisma.sql`SELECT count(*)::int AS n FROM auth_session`))[0]?.n ?? 0;
const tokens = () =>
  q<{ token: string }>(Prisma.sql`SELECT token FROM auth_session ORDER BY created_at`);

/** Runs the action; a redirect is returned as `{ redirect }`, a Result as is. */
async function call(input: unknown): Promise<unknown> {
  redirected.to = undefined;
  try {
    return await actions.loginAction(input);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT")
      return { redirect: redirected.to };
    throw error;
  }
}
async function logout(): Promise<string | undefined> {
  redirected.to = undefined;
  try {
    await actions.logoutAction();
  } catch (error) {
    if (!(error instanceof Error && error.message !== "NEXT_REDIRECT")) return redirected.to;
    throw error;
  }
  return redirected.to;
}

/** Signs in through the library directly (the route every login takes) to get a real signed cookie. */
async function signInCookie(
  username: string,
  password: string,
): Promise<{ cookie: string; setCookie: string; token: string }> {
  const { headers } = await getAuth().api.signInUsername({
    body: { username, password },
    returnHeaders: true,
  });
  const setCookie = headers.getSetCookie().find((c) => /session_token/u.test(c)) ?? "";
  const pair = setCookie.split(";")[0] ?? "";
  const value = pair.slice(pair.indexOf("=") + 1);
  return { cookie: pair, setCookie, token: decodeURIComponent(value).split(".")[0] ?? "" };
}

/** [hash calls, verify calls] since the last reset. */
const ops = (): [number, number] => [
  vi.mocked(argon.hash).mock.calls.length,
  vi.mocked(argon.verify).mock.calls.length,
];
const total = () => ops()[0] + ops()[1];

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  actions = await import("../../../src/actions/auth");
  argon = await import("@node-rs/argon2");
  const service = await import("../../../src/server/services/auth-service");
  registerUser = (input) =>
    service.registerUser(
      { ...input, dateOfBirth: ADULT_DATE_OF_BIRTH, privacyConsent: true },
      ADULT_TODAY,
    );
  ({ getAuth } = await import("../../../src/server/auth/auth"));
  await registerUser({ username: USERNAME, email: EMAIL, password: PASSWORD });
  await registerUser({
    username: "Other_User",
    email: "other.qa@example.test",
    password: PASSWORD,
  });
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
beforeEach(async () => {
  // Each test starts with an empty throttle (NUT-97): the cases fail log-ins for the same few
  // accounts far past the limit of five in 15 minutes.
  await database.db.authAttempt.deleteMany();
  jar.clear();
  requestHeaders.current = new Headers();
  vi.mocked(argon.hash).mockClear();
  vi.mocked(argon.verify).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("AC1-02 identifier routing (pure)", () => {
  it.each([
    ["a@b.c", "email"],
    ["@", "email"],
    ["a@", "email"],
    ["@b", "email"],
    ["A@B.C", "email"],
    ["a+tag@example.test", "email"],
    ["user@name@x", "email"],
    ["abc", "username"],
    ["ABC_1", "username"],
    ["a b", "username"],
    ["a.b", "username"],
    ["  abc  ", "username"],
  ])("%j goes to the %s path", (typed, path) => {
    const routed = routeIdentifier(typed);
    expect(routed.path).toBe(path);
    // Never rewritten beyond the trim.
    expect(routed.value).toBe(typed.trim());
  });
});

describe("AC1-01 the matrix, right password", () => {
  it.each([
    "SanKumar",
    "sankumar",
    "SANKUMAR",
    "sAnKuMaR",
    " sankumar ",
    EMAIL,
    EMAIL.toUpperCase(),
    ` ${EMAIL} `,
  ])("%j logs in, lands on today's Diary with one new session", async (identifier) => {
    const before = await sessions();
    const result = await call({ identifier, password: PASSWORD });
    expect(result).toMatchObject({ redirect: expect.stringMatching(TODAY) as string });
    expect(await sessions()).toBe(before + 1);
    // The cookie's attributes are asserted in a real browser (e2e AC-1) and, for the library call this
    // action makes, in the AC1-07 test below: Better Auth sets the cookie through a module that a test
    // outside the framework cannot intercept.
    // AC-3 / AC1-01: exactly one Argon2 operation, a verify, per successful login.
    expect(ops()).toEqual([0, 1]);
  });

  it("keeps the User ID as typed at registration (AC-2 display) whatever the login case", async () => {
    await call({ identifier: "sankumar", password: PASSWORD });
    const [row] = await q<{ username: string; display_username: string }>(
      Prisma.sql`SELECT username, display_username FROM app_user WHERE email = ${EMAIL}`,
    );
    expect(row).toEqual({ username: "sankumar", display_username: "SanKumar" });
  });

  it("two logins give two different session tokens, the first stays valid, and the cookie has the NUT-17 flags (AC1-07)", async () => {
    const before = (await tokens()).length;
    const first = await signInCookie(USERNAME, PASSWORD);
    await call({ identifier: USERNAME, password: PASSWORD });
    const all = await tokens();
    expect(all.length).toBe(before + 2);
    expect(new Set(all.map((r) => r.token)).size).toBe(all.length);
    expect(
      await getAuth().api.getSession({ headers: new Headers({ cookie: first.cookie }) }),
    ).not.toBeNull();
    // The Set-Cookie of the library call every login makes.
    expect(first.setCookie).toMatch(/HttpOnly/iu);
    expect(first.setCookie).toMatch(/SameSite=Lax/iu);
    expect(first.setCookie).toMatch(/Path=\//iu);
    expect(Number(/Max-Age=(\d+)/iu.exec(first.setCookie)?.[1])).toBe(86_400);
  });
});

describe("AC1-03 passwords stay case-sensitive and exact", () => {
  it.each([
    ["lower-cased", PASSWORD.toLowerCase()],
    ["upper-cased", PASSWORD.toUpperCase()],
    ["trailing space", `${PASSWORD} `],
    ["leading space", ` ${PASSWORD}`],
    ["one character short", PASSWORD.slice(0, -1)],
  ])("a %s password fails with the one answer and sets no session", async (_n, password) => {
    const before = await sessions();
    const result = await call({ identifier: USERNAME, password });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: WRONG_TEXT },
    });
    expect(await sessions()).toBe(before);
    expect(jar.size).toBe(0);
  });

  it("no 72-byte truncation: a 100-character password and its first 72 characters differ", async () => {
    const long = `Aa1-${randomBytes(48).toString("hex")}`.slice(0, 100);
    await registerUser({ username: "Long_Pw", email: "long.qa@example.test", password: long });
    expect(await call({ identifier: "long_pw", password: long })).toMatchObject({
      redirect: expect.any(String) as string,
    });
    expect(await call({ identifier: "long_pw", password: long.slice(0, 72) })).toMatchObject({
      ok: false,
    });
  });
});

describe("AC1-05 case-folding traps never match another account", () => {
  it.each([
    ["Kelvin sign", "san\u212Aumar"], // U+212A lower-cases to a plain k
    ["dotted capital I", "İSTANBUL_1"],
    ["dotless i", "ıstanbul_1"],
    ["fullwidth", "ＳａｎＫｕｍａｒ"],
    ["long s", "ſankumar"],
    ["zero-width space inside", "san\u200Bkumar"],
    ["email with a decomposed accent", "qa.logın@example.test"],
  ])("%s ends in the one answer and no session", async (_n, identifier) => {
    const before = await sessions();
    expect(await call({ identifier, password: PASSWORD })).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: WRONG_TEXT },
    });
    expect(await sessions()).toBe(before);
  });
});

describe("AC3-01 / AC3-02 one answer, one Argon2id operation on every credential path", () => {
  const paths: [string, unknown, [number, number]][] = [
    ["unknown User ID", { identifier: "nobody_here", password: PASSWORD }, [1, 0]],
    ["unknown email", { identifier: "nobody@example.test", password: PASSWORD }, [1, 0]],
    ["known User ID, wrong password", { identifier: USERNAME, password: "Wrong-pass-1" }, [0, 1]],
    ["known email, wrong password", { identifier: EMAIL, password: "Wrong-pass-1" }, [0, 1]],
    [
      "known User ID, wrong-case password",
      { identifier: USERNAME, password: PASSWORD.toUpperCase() },
      [0, 1],
    ],
    [
      "unknown, 128-character password",
      { identifier: "nobody_here", password: "Aa1-".repeat(32) },
      [1, 0],
    ],
    ["malformed identifier with a dot", { identifier: "a.b", password: PASSWORD }, [1, 0]],
    ["malformed identifier with an inner space", { identifier: "a b", password: PASSWORD }, [1, 0]],
    ["malformed email", { identifier: "a@@b", password: PASSWORD }, [1, 0]],
  ];

  it.each(paths)(
    "%s: the one Result and exactly one Argon2 operation",
    async (_n, input, expected) => {
      const before = await sessions();
      const result = await call(input);
      expect(result).toEqual({
        ok: false,
        error: { code: "UNAUTHENTICATED", message: WRONG_TEXT },
      });
      expect(await sessions()).toBe(before);
      expect(jar.size).toBe(0);
      expect(total()).toBe(1);
      // The primitive per path is recorded by the expectation: hash for unknown, verify for known.
      expect(ops()).toEqual(expected);
    },
  );

  it("every Argon2 operation uses the production parameters (m=19456, t=2, p=1)", async () => {
    await call({ identifier: "nobody_here", password: PASSWORD });
    await call({ identifier: USERNAME, password: PASSWORD });
    const options = vi.mocked(argon.hash).mock.calls.map((c) => c[1]);
    expect(options.length).toBeGreaterThan(0);
    for (const option of options)
      expect(option).toMatchObject({ memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  });

  it("all failure Results are deep-equal, status-less and carry no field errors", async () => {
    const results = [];
    for (const [, input] of paths) results.push(await call(input));
    for (const r of results) expect(r).toEqual(results[0]);
  });

  it.each([
    ["empty identifier", { identifier: "", password: PASSWORD }],
    ["spaces-only identifier", { identifier: "   ", password: PASSWORD }],
    ["empty password", { identifier: USERNAME, password: "" }],
    ["both empty", { identifier: "", password: "" }],
    ["missing", {}],
    ["null", null],
    ["number", 5],
    ["array", []],
    ["numeric fields", { identifier: 1, password: 2 }],
    ["array fields", { identifier: ["a"], password: ["b"] }],
  ])(
    "validation (%s): VALIDATION, the same copy, no database session and zero Argon2 work (AC4-03)",
    async (_n, input) => {
      const before = await sessions();
      const result = (await call(input)) as {
        ok: false;
        error: { code: string; message: string; fieldErrors?: Record<string, string[]> };
      };
      expect(result.error.code).toBe("VALIDATION");
      expect(result.error.message).toBe(messages.Auth.login.errors.validation);
      expect(total()).toBe(0);
      expect(await sessions()).toBe(before);
    },
  );

  it("the two empty-field messages are exactly the UX copy (AC-4)", async () => {
    const result = (await call({ identifier: "", password: "" })) as {
      error: { fieldErrors: Record<string, string[]> };
    };
    expect(result.error.fieldErrors["identifier"]).toEqual(["Enter your User ID or email."]);
    expect(result.error.fieldErrors["password"]).toEqual(["Enter your password."]);
  });

  it("AC4-04 caps: 254 is processed (one operation), 255 and 129 get the same answer with no hashing", async () => {
    expect(await call({ identifier: "a".repeat(254), password: PASSWORD })).toMatchObject({
      error: { message: WRONG_TEXT },
    });
    expect(total()).toBe(1);
    vi.mocked(argon.hash).mockClear();
    vi.mocked(argon.verify).mockClear();
    const started = performance.now();
    for (const input of [
      { identifier: "a".repeat(255), password: PASSWORD },
      { identifier: USERNAME, password: "A1".repeat(65) },
      { identifier: "a".repeat(10_000), password: PASSWORD },
      { identifier: USERNAME, password: "b".repeat(1_000_000) },
    ]) {
      expect(await call(input)).toEqual({
        ok: false,
        error: { code: "UNAUTHENTICATED", message: WRONG_TEXT },
      });
    }
    expect(total()).toBe(0);
    expect(performance.now() - started).toBeLessThan(1_500);
  });

  it("control characters never give a 500 or a session (AC4-05)", async () => {
    const before = await sessions();
    for (const identifier of ["san\u0000kumar", "san\rkumar", "san\nkumar", "san\tkumar"]) {
      const r = await call({ identifier, password: PASSWORD });
      expect(r).toMatchObject({ ok: false, error: { message: WRONG_TEXT } });
    }
    expect(await call({ identifier: USERNAME, password: `${PASSWORD}\u0000` })).toMatchObject({
      ok: false,
    });
    expect(await sessions()).toBe(before);
  });
});

describe("AC5-04 the action re-validates next", () => {
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/api/auth/sign-out",
    "/login",
  ])("next=%j lands on today's Diary", async (next) => {
    expect(await call({ identifier: USERNAME, password: PASSWORD, next })).toMatchObject({
      redirect: expect.stringMatching(TODAY) as string,
    });
  });
  it("a same-site next is honoured", async () => {
    expect(await call({ identifier: USERNAME, password: PASSWORD, next: "/more" })).toEqual({
      redirect: "/more",
    });
  });
  it("a non-string next is dropped, not an error", async () => {
    expect(await call({ identifier: USERNAME, password: PASSWORD, next: ["/more"] })).toMatchObject(
      {
        redirect: expect.stringMatching(TODAY) as string,
      },
    );
  });
});

describe("AC2-01 case variants at registration (both orders)", () => {
  it.each(["SanKumar", "SANKUMAR", "sAnKuMaR", "sankumar"])(
    "registering %s is refused, one row stays, display name unchanged",
    async (variant) => {
      const result = await registerUser({
        username: variant,
        email: `v.${randomBytes(3).toString("hex")}@example.test`,
        password: PASSWORD,
      });
      expect(result).toEqual({ ok: false, failure: "username_taken" });
      const rows = await q<{ n: number }>(
        Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE username = 'sankumar'`,
      );
      expect(rows[0]?.n).toBe(1);
      expect(messages.Auth.register.errors.usernameTaken).toBe(
        "That User ID is taken. Try another.",
      );
    },
  );
  it("lower-case first, then a mixed-case variant", async () => {
    expect(
      await registerUser({
        username: "first_lower",
        email: "fl.qa@example.test",
        password: PASSWORD,
      }),
    ).toMatchObject({ ok: true });
    expect(
      await registerUser({
        username: "First_Lower",
        email: "fl2.qa@example.test",
        password: PASSWORD,
      }),
    ).toEqual({ ok: false, failure: "username_taken" });
    expect(
      await registerUser({
        username: "FIRST_LOWER",
        email: "fl3.qa@example.test",
        password: PASSWORD,
      }),
    ).toEqual({ ok: false, failure: "username_taken" });
  });
  // Five, not ten: the sign-up throttle (NUT-97) answers a sixth attempt on one User ID within the hour.
  it("5 parallel case variants of one User ID give one account and four refusals (AC2-03)", async () => {
    const variants = Array.from({ length: 5 }, (_, i) =>
      "race_user"
        .split("")
        .map((ch, j) => ((i >> (j % 4)) & 1 ? ch.toUpperCase() : ch))
        .join(""),
    );
    const results = await Promise.all(
      variants.map((username, i) =>
        registerUser({ username, email: `race${String(i)}.qa@example.test`, password: PASSWORD }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.failure === "username_taken")).toHaveLength(4);
    const rows = await q<{ n: number }>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE username = 'race_user'`,
    );
    expect(rows[0]?.n).toBe(1);
  });
  it("the database refuses a mixed-case username (CHECK) and a duplicate (unique)", async () => {
    await expect(
      database.db.$executeRaw(
        Prisma.sql`INSERT INTO app_user (id,name,email,username,display_username,created_at,updated_at) VALUES ('x1','n','chk@example.test','MixedCase','MixedCase',now(),now())`,
      ),
    ).rejects.toThrow(/23514|check/iu);
    await expect(
      database.db.$executeRaw(
        Prisma.sql`INSERT INTO app_user (id,name,email,username,display_username,created_at,updated_at) VALUES ('x2','n','dup@example.test','sankumar','sankumar',now(),now())`,
      ),
    ).rejects.toThrow(/23505|unique/iu);
  });
});

describe("AC6 log out", () => {
  const signedIn = () => signInCookie(USERNAME, PASSWORD);

  it("AC6-01 deletes the row and ends on /login with no next; other sessions survive; the library call clears the cookie", async () => {
    const mine = await signedIn();
    const other = await signInCookie("other_user", PASSWORD);
    const sameUserOther = await signedIn(); // a second session of the same user, kept
    requestHeaders.current = new Headers({ cookie: mine.cookie });
    const countBefore = await sessions();
    expect(await logout()).toBe("/login");
    expect(await sessions()).toBe(countBefore - 1);
    const left = (await tokens()).map((r) => r.token);
    expect(left).not.toContain(mine.token);
    expect(left).toContain(sameUserOther.token);
    expect(left).toContain(other.token);
    // The cookie clearing happens in the library call logoutUser makes (the browser half is e2e AC6-01).
    const second = await signedIn();
    const { headers } = await getAuth().api.signOut({
      headers: new Headers({ cookie: second.cookie }),
      returnHeaders: true,
    });
    const cleared = headers.getSetCookie().find((c) => /session_token/u.test(c)) ?? "";
    expect(cleared).toMatch(/Max-Age=0/iu);
    expect(cleared).toMatch(/Path=\//iu);
  });

  it("AC6-02 the old cookie is dead on the server afterwards", async () => {
    const mine = await signedIn();
    requestHeaders.current = new Headers({ cookie: mine.cookie });
    await logout();
    expect(
      await getAuth().api.getSession({ headers: new Headers({ cookie: mine.cookie }) }),
    ).toBeNull();
  });

  it.each([
    ["no cookie at all", () => ""],
    ["garbage", () => "better-auth.session_token=garbage"],
    ["a tampered signature", () => "better-auth.session_token=abc.def%3D"],
  ])("SEC-05 logging out with %s still ends on /login, no 500", async (_n, cookie) => {
    requestHeaders.current = new Headers(cookie() === "" ? {} : { cookie: cookie() });
    expect(await logout()).toBe("/login");
  });

  it("SEC-05 the cookie of a deleted user is a guest (no session, logout still lands on /login)", async () => {
    await registerUser({
      username: "Doomed_One",
      email: "doomed.qa@example.test",
      password: PASSWORD,
    });
    const { cookie } = await signInCookie("doomed_one", PASSWORD);
    await database.db.$executeRaw(Prisma.sql`DELETE FROM app_user WHERE username = 'doomed_one'`);
    expect(await getAuth().api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    requestHeaders.current = new Headers({ cookie });
    expect(await logout()).toBe("/login");
  });

  it("SEC-05 an expired session row is a guest", async () => {
    const mine = await signedIn();
    await database.db.$executeRaw(
      Prisma.sql`UPDATE auth_session SET expires_at = now() - interval '1 minute' WHERE token = ${mine.token}`,
    );
    expect(
      await getAuth().api.getSession({ headers: new Headers({ cookie: mine.cookie }) }),
    ).toBeNull();
  });

  it("SEC-06/AC8: nothing printed by the server code contains the password or a hash", async () => {
    await call({ identifier: USERNAME, password: PASSWORD });
    await call({ identifier: USERNAME, password: "Wrong-pass-1" });
    const printed = [...vi.mocked(console.log).mock.calls, ...vi.mocked(console.error).mock.calls]
      .flat()
      .map(String)
      .join("\n");
    expect(printed).not.toContain(PASSWORD);
    expect(printed).not.toContain("Wrong-pass-1");
    expect(printed).not.toMatch(/\$argon2/u);
    expect(printed).not.toContain(EMAIL);
  });
});
