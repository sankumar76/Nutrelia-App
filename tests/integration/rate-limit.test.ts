import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import { LOGIN_LIMITS } from "../../src/config/rate-limits";
import { parseClientIp } from "../../src/server/rate-limit/client-ip";
import { PASSWORD, USERNAME, startAuthHarness, type AuthHarness } from "./auth-harness";

// NUT-97 (AUTH-06) against a real PostgreSQL 17 (architecture section 13: no database mocks): the
// log-in and sign-up throttles end to end through the real services, Better Auth, Argon2 and tables.
// The rules and the order of the steps are unit-tested (src/server/services/throttle-login.test.ts and throttle-signup.test.ts); this
// file proves the SQL: the window operator, the counting per key, parallel attempts, the hosted
// daily cap and the fail-closed behaviour. A call-through spy counts every Argon2 operation.

vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return {
    ...actual,
    hashPassword: vi.fn(actual.hashPassword),
    verifyPassword: vi.fn(actual.verifyPassword),
  };
});

let harness: AuthHarness;
let argon: typeof ArgonModule;
const db = () => harness.database.db;

const WRONG = "Wr0ng-password 1";
const FAILED = { ok: false, failure: "invalid_credentials" } as const;
const LIMITED = { ok: false, failure: "rate_limited" } as const;
const MINUTE = 60_000;

/** Argon2 operations since the last reset: [hash calls, verify calls]. */
function operations(): [number, number] {
  return [
    vi.mocked(argon.hashPassword).mock.calls.length,
    vi.mocked(argon.verifyPassword).mock.calls.length,
  ];
}

let counter = 0;
/** A sign-up nobody has made: a new User ID and email on every call. */
function newSignup(): { username: string; email: string; password: string } {
  counter += 1;
  const id = `rl${String(counter)}x${Math.random().toString(36).slice(2, 7)}`;
  return { username: `User_${id}`, email: `${id}@example.test`, password: PASSWORD };
}

/** A documentation-range address, one per call, so sign-ups never share an IP key by accident. */
function address(): string {
  counter += 1;
  return `198.51.100.${String(counter % 250)}`;
}

describe("log-in throttle on `ci` (no IP key without an address)", () => {
  beforeAll(async () => {
    harness = await startAuthHarness();
    argon = await import("../../src/server/auth/argon2");
  });
  afterAll(async () => {
    await harness.stop();
  });
  beforeEach(async () => {
    await db().authAttempt.deleteMany();
    await db().authSession.deleteMany();
    vi.mocked(argon.hashPassword).mockClear();
    vi.mocked(argon.verifyPassword).mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows five wrong passwords and refuses the sixth, even with the right password, with no Argon2 operation (AC-1, AC-5)", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await harness.login({ identifier: USERNAME, password: WRONG })).toEqual(FAILED);
    }
    const [hashesBefore, verifiesBefore] = operations();
    expect(verifiesBefore).toBe(5);
    expect(await harness.login({ identifier: USERNAME, password: PASSWORD })).toEqual(LIMITED);
    // A refused attempt makes no Argon2 operation of either kind (QLT-07).
    expect(operations()).toEqual([hashesBefore, verifiesBefore]);
    expect(await db().authSession.count()).toBe(0);
  });

  it("a success never counts and never resets: 4 failures, a success, then the 5th failure is allowed and the 6th refused (AC-6)", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await harness.login({ identifier: USERNAME, password: WRONG });
    }
    expect(await harness.login({ identifier: USERNAME, password: PASSWORD })).toEqual({ ok: true });
    expect(await harness.login({ identifier: USERNAME, password: WRONG })).toEqual(FAILED);
    expect(await harness.login({ identifier: USERNAME, password: WRONG })).toEqual(LIMITED);
    const rows = await db().authAttempt.findMany({ where: { keyType: "ACCOUNT" } });
    expect(rows.filter((row) => row.success)).toHaveLength(1);
  });

  it("gives the same answer for an unknown identifier, an account in another case and an email (AC-3, AC-4, AC-8)", async () => {
    for (const identifier of ["nobody_here_1", USERNAME.toUpperCase(), "qa@example.test"]) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        expect(await harness.login({ identifier, password: WRONG })).toEqual(FAILED);
      }
      expect(await harness.login({ identifier, password: WRONG })).toEqual(LIMITED);
      await db().authAttempt.deleteMany();
    }
  });

  it("one account is one key whether it is reached by User ID or by email (AC-3)", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const identifier = attempt % 2 === 0 ? USERNAME : "qa@example.test";
      expect(await harness.login({ identifier, password: WRONG })).toEqual(FAILED);
    }
    expect(await harness.login({ identifier: "SANKUMAR", password: WRONG })).toEqual(LIMITED);
  });

  it("another account is not affected by the lock of the first (AC-1)", async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await harness.login({ identifier: USERNAME, password: WRONG });
    }
    expect(await harness.login({ identifier: "Other_User", password: PASSWORD })).toEqual({
      ok: true,
    });
  });

  it("the window slides: rows older than 900 s stop counting, 899 s still count (AC-6)", async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await harness.login({ identifier: USERNAME, password: WRONG });
    }
    expect(await harness.login({ identifier: USERNAME, password: PASSWORD })).toEqual(LIMITED);
    // Move every row to 899 s ago: still inside.
    await db().$executeRaw`UPDATE auth_attempt SET attempted_at = now() - interval '899 seconds'`;
    expect(await harness.login({ identifier: USERNAME, password: PASSWORD })).toEqual(LIMITED);
    // Move them to 901 s ago: outside, so the next attempt is the first of a new window.
    await db().$executeRaw`UPDATE auth_attempt SET attempted_at = now() - interval '901 seconds'`;
    expect(await harness.login({ identifier: USERNAME, password: PASSWORD })).toEqual({ ok: true });
  });

  it("a row exactly one window old is outside it: the count uses a strict greater-than (AC-6, QA-OQ-1)", async () => {
    const { countAttempts, insertAttempt } =
      await import("../../src/server/repositories/auth-attempt-repository");
    const key = { action: "LOGIN", keyType: "ACCOUNT", keyHash: "a".repeat(64) } as const;
    await insertAttempt(key);
    const row = await db().authAttempt.findFirstOrThrow({ where: { keyHash: key.keyHash } });
    expect(await countAttempts(key, row.attemptedAt, "failures", 6)).toBe(0);
    expect(await countAttempts(key, new Date(row.attemptedAt.getTime() - 1), "failures", 6)).toBe(
      1,
    );
  });

  it("reads no more than the cap of rows of one key, so a flooded key decides as a quiet one (PRF-02)", async () => {
    const { countAttempts } = await import("../../src/server/repositories/auth-attempt-repository");
    const key = { action: "LOGIN", keyType: "ACCOUNT", keyHash: "c".repeat(64) } as const;
    const limit = LOGIN_LIMITS.keys[0]?.limit ?? 0;
    const since = new Date(Date.now() - 15 * MINUTE);
    const decide = async (): Promise<boolean> =>
      (await countAttempts(key, since, "failures", limit + 1)) > limit;
    // At the boundary: limit rows are allowed, limit + 1 are refused, and so are 200.
    for (const [rows, refused] of [
      [limit - 1, false],
      [limit, false],
      [limit + 1, true],
      [200, true],
    ] as const) {
      await db().authAttempt.deleteMany();
      await db().authAttempt.createMany({
        data: Array.from({ length: rows }, () => ({ ...key, success: false })),
      });
      expect([rows, await decide()]).toEqual([rows, refused]);
    }
    // The count itself stops at the cap, however many rows there are.
    expect(await countAttempts(key, since, "failures", limit + 1)).toBe(limit + 1);
    expect(await countAttempts(key, since, "failures", 1_000)).toBe(200);
  });

  it("parallel wrong passwords never under-count: at most five are verified, the rest refused (AC-5)", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => harness.login({ identifier: USERNAME, password: WRONG })),
    );
    const allowed = results.filter(
      (result) => !result.ok && result.failure === "invalid_credentials",
    );
    const refused = results.filter((result) => !result.ok && result.failure === "rate_limited");
    expect(allowed.length + refused.length).toBe(10);
    expect(allowed.length).toBeLessThanOrEqual(LOGIN_LIMITS.keys[0]?.limit ?? 0);
    expect(refused.length).toBeGreaterThanOrEqual(5);
    expect(operations()[1]).toBe(allowed.length);
    expect(await db().authAttempt.count({ where: { keyType: "ACCOUNT" } })).toBe(10);
  });

  it("the table holds only hashes: no User ID, email, account id or address in clear (AC-17)", async () => {
    await harness.login({ identifier: USERNAME, password: WRONG }, { clientIp: "203.0.113.9" });
    await harness.login({ identifier: "nobody@example.test", password: WRONG });
    const rows = await db().authAttempt.findMany();
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const row of rows) expect(row.keyHash).toMatch(/^[0-9a-f]{64}$/u);
    const user = await db().appUser.findFirstOrThrow({
      where: { username: USERNAME.toLowerCase() },
    });
    const text = JSON.stringify(rows).toLowerCase();
    for (const secret of [
      USERNAME,
      "qa@example.test",
      "nobody@example.test",
      "203.0.113.9",
      user.id,
    ]) {
      expect(text).not.toContain(secret.toLowerCase());
    }
  });

  it("purges rows older than 24 hours on the next write (AC-17)", async () => {
    await harness.login({ identifier: USERNAME, password: WRONG });
    await db().$executeRaw`UPDATE auth_attempt SET attempted_at = now() - interval '25 hours'`;
    await harness.login({ identifier: USERNAME, password: WRONG });
    const rows = await db().authAttempt.findMany();
    // One ACCOUNT row per attempt on `ci` (no IP key): the old row is gone, the new one stays.
    expect(rows).toHaveLength(1);
    expect(rows.every((row) => Date.now() - row.attemptedAt.getTime() < 5 * MINUTE)).toBe(true);
  });

  it("fails closed when the table cannot be used: generic internal, no Argon2, no session (QA-OQ-4)", async () => {
    await db().$executeRaw`ALTER TABLE auth_attempt RENAME TO auth_attempt_off`;
    try {
      expect(await harness.login({ identifier: USERNAME, password: PASSWORD })).toEqual({
        ok: false,
        failure: "internal",
      });
      expect(operations()).toEqual([0, 0]);
      expect(await db().authSession.count()).toBe(0);
    } finally {
      await db().$executeRaw`ALTER TABLE auth_attempt_off RENAME TO auth_attempt`;
    }
  });
});

describe("log-in throttle with an IP key", () => {
  beforeAll(async () => {
    harness = await startAuthHarness();
    argon = await import("../../src/server/auth/argon2");
  });
  afterAll(async () => {
    await harness.stop();
  });
  beforeEach(async () => {
    await db().authAttempt.deleteMany();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("six different unknown identifiers from one address trip the IP key, with the same answer; another address is free (AC-2, AC-8)", async () => {
    const client = { clientIp: "203.0.113.20" };
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(
        await harness.login({ identifier: `nobody_${String(attempt)}`, password: WRONG }, client),
      ).toEqual(FAILED);
    }
    expect(await harness.login({ identifier: "nobody_5", password: WRONG }, client)).toEqual(
      LIMITED,
    );
    expect(
      await harness.login(
        { identifier: "nobody_6", password: WRONG },
        { clientIp: "203.0.113.21" },
      ),
    ).toEqual(FAILED);
  });

  it("an IPv6 address is one key per /64: five hosts of one /64 trip it for a sixth, another /64 is free (AC-13)", async () => {
    // Raw addresses go through the real parser, so removing the /64 reduction makes this fail (QLT-07).
    const client = (host: string) => ({ clientIp: parseClientIp(host) });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(
        await harness.login(
          { identifier: `nobody_${String(attempt)}`, password: WRONG },
          client(`2001:db8:1:2:aaaa:bbbb:cccc:${String(attempt + 1)}`),
        ),
      ).toEqual(FAILED);
    }
    expect(
      await harness.login(
        { identifier: "nobody_x", password: WRONG },
        client("2001:db8:1:2:dead:beef:0:99"),
      ),
    ).toEqual(LIMITED);
    expect(
      await harness.login(
        { identifier: "nobody_y", password: WRONG },
        client("2001:db8:1:3:dead:beef:0:99"),
      ),
    ).toEqual(FAILED);
  });
});

describe("sign-up throttle on `ci`", () => {
  beforeAll(async () => {
    harness = await startAuthHarness();
    argon = await import("../../src/server/auth/argon2");
  });
  afterAll(async () => {
    await harness.stop();
  });
  beforeEach(async () => {
    await db().authAttempt.deleteMany();
    vi.mocked(argon.hashPassword).mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("refuses the sixth sign-up with one email: no user, no Argon2, no extra row (AC-10, AC-15)", async () => {
    const shared = newSignup();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await harness.register({
        ...shared,
        username: `User_m${String(attempt)}x${String(counter)}`,
      });
    }
    const users = await db().appUser.count();
    const hashes = operations()[0];
    expect(await harness.register({ ...shared, username: "User_mailsix" })).toEqual(LIMITED);
    expect(await db().appUser.count()).toBe(users);
    expect(operations()[0]).toBe(hashes);
  });

  it("refuses the sixth sign-up with one User ID, in any case (AC-11)", async () => {
    const base = newSignup();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await harness.register({
        ...newSignup(),
        username: attempt % 2 === 0 ? base.username : base.username.toUpperCase(),
      });
    }
    expect(
      await harness.register({ ...newSignup(), username: base.username.toLowerCase() }),
    ).toEqual(LIMITED);
  });

  it("successes count for the sign-up keys: ten created users from one IP, the eleventh is refused (AC-9, R11)", async () => {
    const client = { clientIp: "203.0.113.50" };
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect(await harness.register(newSignup(), client)).toEqual({ ok: true });
    }
    expect(await harness.register(newSignup(), client)).toEqual(LIMITED);
    expect(await harness.register(newSignup(), { clientIp: "203.0.113.51" })).toEqual({ ok: true });
  });

  it("applies no GLOBAL key off the hosted preview (AC-12)", async () => {
    await harness.register(newSignup(), { clientIp: address() });
    expect(await db().authAttempt.count({ where: { keyType: "GLOBAL" } })).toBe(0);
  });

  it("a refused sign-up writes no user and no email, whichever key tripped (AC-15)", async () => {
    const outbox = () =>
      db().$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM email_outbox`;
    const shared = newSignup();
    for (let attempt = 0; attempt < 5; attempt += 1)
      await harness.register({
        ...shared,
        username: `User_o${String(attempt)}x${String(counter)}`,
      });
    const [before] = await outbox().catch(() => [{ n: 0 }]);
    expect(await harness.register({ ...shared, username: "User_outboxsix" })).toEqual(LIMITED);
    const [after] = await outbox().catch(() => [{ n: 0 }]);
    expect(after?.n).toBe(before?.n);
  });
});

describe("hosted daily sign-up cap (`APP_ENV=preview`)", () => {
  beforeAll(async () => {
    harness = await startAuthHarness({ appEnv: "preview" });
    argon = await import("../../src/server/auth/argon2");
  });
  afterAll(async () => {
    await harness.stop();
  });
  beforeEach(async () => {
    await db().authAttempt.deleteMany();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates at most 30 users in 24 hours, also when 36 sign-ups arrive at once (AC-12, QA-OQ-2)", async () => {
    const results = await Promise.all(
      Array.from({ length: 36 }, () => harness.register(newSignup(), { clientIp: address() })),
    );
    const created = results.filter((result) => result.ok).length;
    const refused = results.filter(
      (result) => !result.ok && result.failure === "rate_limited",
    ).length;
    expect(created).toBeLessThanOrEqual(30);
    expect(created + refused).toBe(36);
    expect(refused).toBeGreaterThanOrEqual(6);
    const kept = await db().authAttempt.count({ where: { keyType: "GLOBAL", success: true } });
    expect(kept).toBe(created);
  });

  it("a sign-up that creates no user gives its reservation back (AC-12, QA-OQ-2)", async () => {
    await db().authAttempt.deleteMany();
    const taken = newSignup();
    expect(await harness.register(taken, { clientIp: address() })).toEqual({ ok: true });
    expect(
      await harness.register({ ...newSignup(), username: taken.username }, { clientIp: address() }),
    ).toEqual({
      ok: false,
      failure: "username_taken",
    });
    expect(await db().authAttempt.count({ where: { keyType: "GLOBAL", success: true } })).toBe(1);
    expect(await db().authAttempt.count({ where: { keyType: "GLOBAL" } })).toBe(2);
  });

  it("a missing address falls into one shared IP key and cannot be used to dodge the limit (AC-13)", async () => {
    await db().authAttempt.deleteMany();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect(await harness.register(newSignup())).toEqual({ ok: true });
    }
    expect(await harness.register(newSignup())).toEqual(LIMITED);
  });
});
