import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as ThrottleModule from "@/server/services/throttle";
import { IDENTIFIER_MAX_LENGTH, LOGIN_PASSWORD_MAX_LENGTH } from "@/lib/contracts/login-fields";

// The throttle wiring of `loginUser` (NUT-97 AC-1 to AC-8, rule 4 of architecture section 8): what
// runs, in which order, and that a refused attempt makes no password check at all. The throttle and
// Better Auth are stand-ins here; the real table and Argon2id run in the integration tests.

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  signInEmail: vi.fn(),
  signInUsername: vi.fn(),
  hashPassword: vi.fn(),
  throttleLogin: vi.fn(),
  findAccountId: vi.fn(),
  settle: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/server/auth/auth", () => ({
  getAuth: () => ({
    api: { signInEmail: mocks.signInEmail, signInUsername: mocks.signInUsername },
  }),
}));
vi.mock("@/server/auth/argon2", () => ({ hashPassword: mocks.hashPassword }));
vi.mock("@/server/repositories/session-repository", () => ({ deleteSessionById: vi.fn() }));
vi.mock("@/server/repositories/user-repository", () => ({ findAccountId: mocks.findAccountId }));
vi.mock("@/server/services/throttle", async (importOriginal) => ({
  ...(await importOriginal<typeof ThrottleModule>()),
  throttleLogin: mocks.throttleLogin,
}));
const logs = vi.hoisted(() => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn() }));
vi.mock("@/server/log/log-event", () => ({
  logWarn: logs.warn,
  logInfo: logs.info,
  logError: logs.error,
}));

const { loginUser } = await import("./login-service");
const { ThrottleUnavailableError } = await import("@/server/services/throttle");

const CLIENT = { clientIp: "203.0.113.5" };
const ALLOWED = { allowed: true, settle: mocks.settle };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.order.length = 0;
  mocks.throttleLogin.mockResolvedValue(ALLOWED);
  mocks.signInEmail.mockResolvedValue({});
  mocks.signInUsername.mockResolvedValue({});
  mocks.settle.mockResolvedValue(undefined);
});

describe("loginUser: the throttle (NUT-97)", () => {
  it("refuses a throttled attempt before any password check: no hash, no sign-in (AC-1, AC-5)", async () => {
    mocks.throttleLogin.mockResolvedValue({ allowed: false, keyType: "ACCOUNT" });
    const outcome = await loginUser({ identifier: "Qa_User", password: "right-password" }, CLIENT);
    expect(outcome).toEqual({ ok: false, failure: "rate_limited" });
    expect(mocks.signInUsername).not.toHaveBeenCalled();
    expect(mocks.signInEmail).not.toHaveBeenCalled();
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it("gives the same outcome whichever key tripped (AC-8)", async () => {
    const outcomes = [];
    for (const keyType of ["ACCOUNT", "IP"]) {
      mocks.throttleLogin.mockResolvedValue({ allowed: false, keyType });
      outcomes.push(await loginUser({ identifier: "qa_user", password: "x" }, CLIENT));
    }
    expect(outcomes[0]).toEqual(outcomes[1]);
  });

  it("logs one throttled event with the key type only, never the identifier or address (AC-8)", async () => {
    mocks.throttleLogin.mockResolvedValue({ allowed: false, keyType: "IP" });
    await loginUser({ identifier: "qa_user", password: "secret-pw" }, CLIENT);
    expect(logs.warn).toHaveBeenCalledExactlyOnceWith("auth.login.throttled", { key_type: "IP" });
    const text = JSON.stringify([...logs.warn.mock.calls, ...logs.info.mock.calls]);
    for (const value of ["qa_user", "secret-pw", CLIENT.clientIp])
      expect(text).not.toContain(value);
  });

  it("passes the trimmed identifier and the client address to the throttle (AC-3, AC-13)", async () => {
    await loginUser({ identifier: "  Qa_User  ", password: "pw" }, CLIENT);
    expect(mocks.throttleLogin).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ clientIp: CLIENT.clientIp, identifier: "Qa_User" }),
    );
  });

  it("reads the account by the lower-cased form of a well-formed identifier (AC-3)", async () => {
    mocks.throttleLogin.mockImplementation(
      async ({ findAccountId }: { findAccountId: () => Promise<unknown> }) => {
        await findAccountId();
        return ALLOWED;
      },
    );
    await loginUser({ identifier: "Qa_User", password: "pw" }, CLIENT);
    expect(mocks.findAccountId).toHaveBeenLastCalledWith("username", "qa_user");
    await loginUser({ identifier: "Qa.User@Example.TEST", password: "pw" }, CLIENT);
    expect(mocks.findAccountId).toHaveBeenLastCalledWith("email", "qa.user@example.test");
  });

  it("does not read the database for a malformed identifier, so a look-alike or a control character never reaches an account (AC-3)", async () => {
    mocks.throttleLogin.mockImplementation(
      async ({ findAccountId }: { findAccountId: () => Promise<unknown> }) => {
        expect(await findAccountId()).toBeUndefined();
        return ALLOWED;
      },
    );
    for (const identifier of ["\u212Aelvin", "san\u0000kumar", "san\nkumar"]) {
      await loginUser({ identifier, password: "pw" }, CLIENT);
    }
    expect(mocks.findAccountId).not.toHaveBeenCalled();
  });

  it("an allowed correct log-in settles the rows as a success and signs in once (AC-5)", async () => {
    await expect(loginUser({ identifier: "qa_user", password: "pw" }, CLIENT)).resolves.toEqual({
      ok: true,
    });
    expect(mocks.signInUsername).toHaveBeenCalledTimes(1);
    expect(mocks.settle).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("an allowed wrong password gives the ordinary refusal and settles nothing as a success (AC-5)", async () => {
    const { APIError } = await import("better-auth/api");
    mocks.signInUsername.mockRejectedValue(
      new APIError("UNAUTHORIZED", { message: "x", code: "INVALID_USERNAME_OR_PASSWORD" }),
    );
    await expect(loginUser({ identifier: "qa_user", password: "pw" }, CLIENT)).resolves.toEqual({
      ok: false,
      failure: "invalid_credentials",
    });
    expect(mocks.settle).not.toHaveBeenCalledWith(true);
  });

  it("an allowed malformed identifier still spends its one hash, after the throttle (AC-4)", async () => {
    await loginUser({ identifier: "qa user!", password: "pw" }, CLIENT);
    expect(mocks.throttleLogin).toHaveBeenCalledTimes(1);
    expect(mocks.hashPassword).toHaveBeenCalledTimes(1);
    expect(mocks.signInUsername).not.toHaveBeenCalled();
  });

  it("fails closed when the throttle is unavailable: generic internal, no hash, no sign-in (QA-OQ-4)", async () => {
    mocks.throttleLogin.mockRejectedValue(new ThrottleUnavailableError());
    await expect(loginUser({ identifier: "qa_user", password: "pw" }, CLIENT)).resolves.toEqual({
      ok: false,
      failure: "internal",
    });
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.signInUsername).not.toHaveBeenCalled();
  });

  it("refuses over-length input before the throttle: no row, no read, no hash (QA-OQ-7, #74)", async () => {
    const huge = "a".repeat(IDENTIFIER_MAX_LENGTH + 1);
    await loginUser({ identifier: huge, password: "pw" }, CLIENT);
    await loginUser(
      { identifier: "qa_user", password: "p".repeat(LOGIN_PASSWORD_MAX_LENGTH + 1) },
      CLIENT,
    );
    await loginUser({ identifier: "   ", password: "pw" }, CLIENT);
    expect(mocks.throttleLogin).not.toHaveBeenCalled();
    expect(mocks.hashPassword).not.toHaveBeenCalled();
  });

  it("refuses an identifier whose lower-case form is over the cap, before the throttle (QLT-01, DEF-030)", async () => {
    // U+0130 is one character that lower-cases to two, so 128 of them fold to 256 characters.
    const identifier = "\u0130".repeat(IDENTIFIER_MAX_LENGTH / 2 + 1);
    expect(identifier.length).toBeLessThanOrEqual(IDENTIFIER_MAX_LENGTH);
    expect(identifier.toLowerCase().length).toBeGreaterThan(IDENTIFIER_MAX_LENGTH);
    await expect(loginUser({ identifier, password: "pw" }, CLIENT)).resolves.toEqual({
      ok: false,
      failure: "invalid_credentials",
    });
    expect(mocks.throttleLogin).not.toHaveBeenCalled();
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.signInUsername).not.toHaveBeenCalled();
    expect(logs.error).not.toHaveBeenCalled();
  });

  it("still accepts an identifier that folds to exactly the cap (QLT-01)", async () => {
    const identifier = "\u0130".repeat(IDENTIFIER_MAX_LENGTH / 2);
    expect(identifier.toLowerCase()).toHaveLength(IDENTIFIER_MAX_LENGTH);
    await loginUser({ identifier, password: "pw" }, CLIENT);
    expect(mocks.throttleLogin).toHaveBeenCalledTimes(1);
  });

  it("works without an address: the throttle decides what a missing address means (AC-13)", async () => {
    await loginUser({ identifier: "qa_user", password: "pw" });
    expect(mocks.throttleLogin).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ clientIp: undefined }),
    );
  });
});
