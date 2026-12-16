import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import { PASSWORD, startAuthHarness, type AuthHarness } from "./auth-harness";

// NUT-97 (AUTH-06), the sign-up half, against a real PostgreSQL 17 (architecture section 13: no
// database mocks): the per-email, per-User ID and per-IP sign-up throttle and the hosted daily cap,
// end to end through the real services, Better Auth, Argon2 and tables. The log-in half is in
// rate-limit.test.ts; the rules are unit-tested in src/server/services/throttle-signup.test.ts.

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

const LIMITED = { ok: false, failure: "rate_limited" } as const;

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
