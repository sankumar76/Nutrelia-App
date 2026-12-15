import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as ThrottleModule from "@/server/services/throttle";
import { ADULT_DATE_OF_BIRTH, ADULT_TODAY } from "../../../tests/support/adult-registration";

// The throttle wiring of `registerUser` (NUT-97 AC-9 to AC-16): the order of the steps, that a
// refused attempt does nothing else, and how the throttle row is settled. The throttle, the lookups
// and Better Auth are stand-ins; the real flow runs in tests/integration.

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  throttleSignup: vi.fn(),
  isCommonPassword: vi.fn(),
  usernameExists: vi.fn(),
  emailExists: vi.fn(),
  signUpEmail: vi.fn(),
  settle: vi.fn(),
}));

vi.mock("@/server/auth/auth", () => ({
  getAuth: () => ({ api: { signUpEmail: mocks.signUpEmail } }),
}));
vi.mock("@/server/auth/common-passwords", () => ({ isCommonPassword: mocks.isCommonPassword }));
vi.mock("@/server/repositories/user-repository", () => ({
  usernameExists: mocks.usernameExists,
  emailExists: mocks.emailExists,
}));
vi.mock("@/server/services/throttle", async (importOriginal) => ({
  ...(await importOriginal<typeof ThrottleModule>()),
  throttleSignup: mocks.throttleSignup,
}));
const logs = vi.hoisted(() => ({ warn: vi.fn(), error: vi.fn() }));
vi.mock("@/server/log/log-event", () => ({
  logWarn: logs.warn,
  logError: logs.error,
  logInfo: vi.fn(),
}));

const { registerUser } = await import("./auth-service");
const { ThrottleUnavailableError } = await import("@/server/services/throttle");

const INPUT = {
  username: "Qa_Alice",
  email: "qa.alice@example.test",
  dateOfBirth: ADULT_DATE_OF_BIRTH,
  password: "Tr0ub4dor&3 horse",
};
const CLIENT = { clientIp: "203.0.113.5" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.calls.length = 0;
  mocks.throttleSignup.mockImplementation(() => {
    mocks.calls.push("throttle");
    return Promise.resolve({ allowed: true, settle: mocks.settle });
  });
  mocks.isCommonPassword.mockImplementation(() => {
    mocks.calls.push("common-password");
    return Promise.resolve(false);
  });
  mocks.usernameExists.mockImplementation(() => {
    mocks.calls.push("username-lookup");
    return Promise.resolve(false);
  });
  mocks.signUpEmail.mockImplementation(() => {
    mocks.calls.push("better-auth");
    return Promise.resolve({});
  });
  mocks.settle.mockResolvedValue(undefined);
});

describe("registerUser: the throttle (NUT-97)", () => {
  it("runs the throttle before the common-password check, the lookup and the hash (AC-14)", async () => {
    await expect(registerUser(INPUT, ADULT_TODAY, CLIENT)).resolves.toEqual({ ok: true });
    expect(mocks.calls).toEqual(["throttle", "common-password", "username-lookup", "better-auth"]);
  });

  it("hands the throttle the client address, the email and the User ID as typed (AC-9 to AC-11)", async () => {
    await registerUser(INPUT, ADULT_TODAY, CLIENT);
    expect(mocks.throttleSignup).toHaveBeenCalledExactlyOnceWith({
      clientIp: CLIENT.clientIp,
      email: INPUT.email,
      username: INPUT.username,
    });
  });

  it.each(["IP", "EMAIL", "USERNAME", "GLOBAL"])(
    "a %s refusal does nothing else: no list read, no lookup, no hash, no mail (AC-9 to AC-12, AC-15)",
    async (keyType) => {
      mocks.throttleSignup.mockResolvedValue({ allowed: false, keyType });
      await expect(registerUser(INPUT, ADULT_TODAY, CLIENT)).resolves.toEqual({
        ok: false,
        failure: "rate_limited",
      });
      expect(mocks.calls).toEqual([]);
      expect(mocks.isCommonPassword).not.toHaveBeenCalled();
      expect(mocks.usernameExists).not.toHaveBeenCalled();
      expect(mocks.signUpEmail).not.toHaveBeenCalled();
      expect(logs.warn).toHaveBeenCalledExactlyOnceWith("auth.signup.throttled", {
        key_type: keyType,
      });
    },
  );

  it("logs no identifier, email or address on a refusal (AC-15)", async () => {
    mocks.throttleSignup.mockResolvedValue({ allowed: false, keyType: "EMAIL" });
    await registerUser(INPUT, ADULT_TODAY, CLIENT);
    const text = JSON.stringify(logs.warn.mock.calls);
    for (const value of [INPUT.email, INPUT.username, CLIENT.clientIp, INPUT.password]) {
      expect(text).not.toContain(value);
    }
  });

  it("settles the throttle row with true only for a created user (QA-OQ-2)", async () => {
    await registerUser(INPUT, ADULT_TODAY, CLIENT);
    expect(mocks.settle).toHaveBeenCalledExactlyOnceWith(true);
  });

  it.each([
    ["a common password", () => mocks.isCommonPassword.mockResolvedValue(true)],
    ["a taken User ID", () => mocks.usernameExists.mockResolvedValue(true)],
    ["a Better Auth error", () => mocks.signUpEmail.mockRejectedValue(new Error("db down"))],
  ])(
    "settles with false after %s, which releases a GLOBAL reservation (QA-OQ-2)",
    async (_name, arrange) => {
      arrange();
      await registerUser(INPUT, ADULT_TODAY, CLIENT);
      expect(mocks.settle).toHaveBeenCalledExactlyOnceWith(false);
    },
  );

  it("settles with false when something throws past the service's own handling (QA-OQ-2)", async () => {
    mocks.isCommonPassword.mockImplementation(() => {
      throw new Error("sync failure");
    });
    await registerUser(INPUT, ADULT_TODAY, CLIENT);
    expect(mocks.settle).toHaveBeenCalledWith(false);
  });

  it("fails closed when the throttle is unavailable: generic internal, nothing else runs (QA-OQ-4)", async () => {
    mocks.throttleSignup.mockRejectedValue(new ThrottleUnavailableError());
    await expect(registerUser(INPUT, ADULT_TODAY, CLIENT)).resolves.toEqual({
      ok: false,
      failure: "internal",
    });
    expect(mocks.isCommonPassword).not.toHaveBeenCalled();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("refuses a minor before the throttle, so nothing is counted (AC-14)", async () => {
    await expect(
      registerUser({ ...INPUT, dateOfBirth: ADULT_TODAY }, ADULT_TODAY, CLIENT),
    ).resolves.toEqual({ ok: false, failure: "underage" });
    expect(mocks.throttleSignup).not.toHaveBeenCalled();
  });

  it("works without an address: the throttle decides what a missing address means (AC-13)", async () => {
    await registerUser(INPUT, ADULT_TODAY);
    expect(mocks.throttleSignup).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ clientIp: undefined }),
    );
  });
});
