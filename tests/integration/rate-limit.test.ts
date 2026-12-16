import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import { LOGIN_LIMITS } from "../../src/config/rate-limits";
import { parseClientIp } from "../../src/server/rate-limit/client-ip";
import { startSqlRecorder, statements, stopSqlRecorder } from "../support/sql-recorder";
import { PASSWORD, USERNAME, startAuthHarness, type AuthHarness } from "./auth-harness";

// NUT-97 (AUTH-06) against a real PostgreSQL 17 (architecture section 13: no database mocks): the
// log-in throttle end to end through the real services, Better Auth, Argon2 and tables. The sign-up
// half is in rate-limit-signup.test.ts. The rules and the order of the steps are unit-tested
// (src/server/services/throttle-login.test.ts); this file proves the SQL: the window operator, the
// counting per key, parallel attempts and the fail-closed behaviour. A call-through spy counts every
// Argon2 operation.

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

  it("the capped count orders by the attempt time, so the key index serves it, never by id (PRF-02 round 2)", async () => {
    const { countAttempts } = await import("../../src/server/repositories/auth-attempt-repository");
    const key = { action: "LOGIN", keyType: "ACCOUNT", keyHash: "d".repeat(64) } as const;
    startSqlRecorder();
    try {
      await countAttempts(key, new Date(Date.now() - 15 * MINUTE), "failures", 6);
      const counts = statements().filter(
        (statement) => statement.kind === "SELECT" && statement.table === "auth_attempt",
      );
      expect(counts).toHaveLength(1);
      // Prisma writes "ORDER BY id" for a count with take and no orderBy; that order cannot use the
      // (action, key_type, key_hash, attempted_at DESC) index (162 ms against 0.3 ms in a sustained flood).
      const order = /ORDER BY (.+?) LIMIT/i.exec(counts[0]?.sql ?? "")?.[1];
      expect(order).toMatch(/"attempted_at" DESC$/);
      expect(order).not.toContain('"id"');
    } finally {
      stopSqlRecorder();
    }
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
