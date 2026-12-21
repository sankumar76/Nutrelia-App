import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import {
  EMAIL,
  INVALID,
  PASSWORD,
  USERNAME,
  startAuthHarness,
  type AuthHarness,
} from "./auth-harness";

// NUT-18 AC-1 and AC-3 against a real PostgreSQL 17 (architecture section 13: no database mocks).
// The service runs the real Better Auth, the real Argon2 and the real tables. The one thing stood in
// for is a call-through spy on `src/server/auth/argon2.ts`, which counts every Argon2 operation
// (AC-3). Log out, the case rule at sign-up and the demo accounts are in `auth-session.test.ts`.

vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return {
    ...actual,
    hashPassword: vi.fn(actual.hashPassword),
    verifyPassword: vi.fn(actual.verifyPassword),
  };
});

let harness: AuthHarness;
let database: AuthHarness["database"];
let login: AuthHarness["login"];
let register: AuthHarness["register"];
let argon: typeof ArgonModule;

const sessionCount = () => database.db.authSession.count();

/** Everything the service wrote to the console, as one string. */
function loggedText(): string {
  return JSON.stringify([
    ...vi.mocked(console.log).mock.calls,
    ...vi.mocked(console.info).mock.calls,
    ...vi.mocked(console.warn).mock.calls,
    ...vi.mocked(console.error).mock.calls,
  ]);
}

/** Argon2 operations since the last reset: [hash calls, verify calls]. */
function operations(): [number, number] {
  return [
    vi.mocked(argon.hashPassword).mock.calls.length,
    vi.mocked(argon.verifyPassword).mock.calls.length,
  ];
}

beforeAll(async () => {
  harness = await startAuthHarness();
  ({ database, login, register } = harness);
  argon = await import("../../src/server/auth/argon2");
});

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  // Each test starts with an empty throttle (NUT-97): these cases fail log-ins for the same few
  // accounts far past the limit of five in 15 minutes; the limit itself is tested in rate-limit.test.ts.
  await database.db.authAttempt.deleteMany();
  for (const method of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation(() => undefined);
  }
  vi.mocked(argon.hashPassword).mockClear();
  vi.mocked(argon.verifyPassword).mockClear();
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
    const user = await database.db.appUser.findUnique({
      where: { email: EMAIL },
      select: { username: true, displayUsername: true },
    });
    expect(user).toEqual({ username: "sankumar", displayUsername: "SanKumar" });
  });

  it("signs in an account whose email is not verified yet", async () => {
    const user = await database.db.appUser.findUnique({
      where: { email: EMAIL },
      select: { emailVerified: true },
    });
    expect(user?.emailVerified).toBe(false);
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
    const before = await database.db.authSession.findMany({ select: { token: true } });
    await login({ identifier: USERNAME, password: PASSWORD });
    await login({ identifier: USERNAME, password: PASSWORD });
    const after = await database.db.authSession.findMany({ select: { token: true } });
    expect(after.length).toBe(before.length + 2);
    expect(new Set(after.map((row) => row.token)).size).toBe(after.length);
  });

  it("creates a 24 hour session that stores no IP address or user agent", async () => {
    const started = Date.now();
    await login({ identifier: "other_user", password: PASSWORD });
    const session = await database.db.authSession.findFirst({
      where: { user: { username: "other_user" } },
      orderBy: { createdAt: "desc" },
      select: { expiresAt: true, ipAddress: true, userAgent: true },
    });
    const lifetime = (session?.expiresAt.getTime() ?? 0) - started;
    expect(lifetime).toBeGreaterThan(24 * 3600 * 1000 - 60_000);
    expect(lifetime).toBeLessThan(24 * 3600 * 1000 + 60_000);
    expect(session?.ipAddress).toBeNull();
    expect(session?.userAgent).toBeNull();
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
    expect(logged).toContain("auth.login.error");
    // The retired name as an event; `auth.login.failed` (a refusal) is a different, kept name.
    expect(logged).not.toContain('"event":"login.failed"');
    expect(logged).not.toContain(USERNAME);
    expect(logged).not.toContain(PASSWORD);
  });

  it("writes no log line with the identifier or the password on any path", async () => {
    await login({ identifier: USERNAME, password: PASSWORD });
    await login({ identifier: USERNAME, password: WRONG });
    await login({ identifier: "nobody@example.test", password: WRONG });
    const logged = loggedText();
    for (const secret of [USERNAME, EMAIL, "nobody@example.test", PASSWORD, WRONG]) {
      expect(logged).not.toContain(secret);
    }
  });
});

describe("security events (SEC-03, QLT-05): fixed words only, never the identifier or the password", () => {
  const WRONG = "Wr0ng-password 12";
  const events = () =>
    [...vi.mocked(console.info).mock.calls, ...vi.mocked(console.warn).mock.calls].map(
      ([line]) => JSON.parse(String(line)) as unknown,
    );

  it("writes auth.login.succeeded for a sign-in and nothing about who", async () => {
    await login({ identifier: USERNAME, password: PASSWORD });
    expect(events()).toEqual([{ level: "info", event: "auth.login.succeeded" }]);
  });

  it.each([
    ["an unknown ID", "nobody_here", WRONG, "invalid_credentials"],
    ["a wrong password", USERNAME, WRONG, "invalid_credentials"],
    ["a value that cannot be an ID or email", "a.b", WRONG, "malformed"],
    ["an over-length identifier", "x".repeat(255), WRONG, "malformed"],
    ["an empty password", USERNAME, "", "malformed"],
  ])(
    "writes auth.login.failed with a reason for %s",
    async (_name, identifier, password, reason) => {
      await login({ identifier, password });
      expect(events()).toEqual([{ level: "warn", event: "auth.login.failed", reason }]);
      const logged = loggedText();
      for (const secret of [identifier, password]) {
        if (secret !== "") expect(logged).not.toContain(secret);
      }
    },
  );
});
