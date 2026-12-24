import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as ThrottleModule from "@/server/services/throttle";
import { resendVerification, verifyEmailToken } from "./verification-service";

// NUT-117 AC-3 to AC-6: what the service makes of each library and throttle answer. The library and
// the throttle are stand-ins; the real flow runs in tests/integration/email-verification.test.ts.

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  verifyEmail: vi.fn(),
  sendVerificationEmail: vi.fn(),
  throttleVerifyResend: vi.fn(),
  log: vi.fn(),
}));

vi.mock("@/server/auth/auth", () => ({
  getAuth: () => ({
    api: {
      verifyEmail: mocks.verifyEmail,
      sendVerificationEmail: mocks.sendVerificationEmail,
    },
  }),
}));
vi.mock("@/server/services/throttle", async (importOriginal) => ({
  ...(await importOriginal<typeof ThrottleModule>()),
  throttleVerifyResend: mocks.throttleVerifyResend,
}));
vi.mock("@/server/log/log-event", () => ({
  logError: mocks.log,
  logInfo: mocks.log,
  logWarn: mocks.log,
}));

const { ThrottleUnavailableError } = await import("@/server/services/throttle");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.calls.length = 0;
  mocks.verifyEmail.mockResolvedValue(null);
  mocks.throttleVerifyResend.mockImplementation(() => {
    mocks.calls.push("throttle");
    return Promise.resolve({ allowed: true });
  });
  mocks.sendVerificationEmail.mockImplementation(() => {
    mocks.calls.push("send");
    return Promise.resolve({ status: true });
  });
});

describe("verifyEmailToken", () => {
  it("passes the token alone, with no request headers (AC-3)", async () => {
    await expect(verifyEmailToken("a.b.c")).resolves.toBe("verified");
    expect(mocks.verifyEmail).toHaveBeenCalledExactlyOnceWith({ query: { token: "a.b.c" } });
  });

  it.each(["TOKEN_EXPIRED", "INVALID_TOKEN", "USER_NOT_FOUND"])(
    "answers the library's %s as one bad link and logs nothing (AC-4, AC-5)",
    async (code) => {
      mocks.verifyEmail.mockRejectedValue(new APIError("UNAUTHORIZED", { code, message: code }));
      await expect(verifyEmailToken("a.b.c")).resolves.toBe("bad_link");
      expect(mocks.log).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["a database error", new Error("insert failed for sana@example.test a.b.c")],
    ["a 500 from the library", new APIError("INTERNAL_SERVER_ERROR", { message: "boom" })],
  ])("throws a fixed error without the cause for %s", async (_name, cause) => {
    mocks.verifyEmail.mockRejectedValue(cause);
    const thrown: unknown = await verifyEmailToken("a.b.c").catch((error: unknown) => error);
    expect(thrown).toEqual(new Error("email verification failed"));
    expect((thrown as Error).cause).toBeUndefined();
  });
});

describe("resendVerification", () => {
  const CLIENT = { clientIp: "203.0.113.5" };

  it("throttles first, then asks the library without headers, lower-cased (AC-6)", async () => {
    await expect(resendVerification("Sana@Example.test", CLIENT)).resolves.toBe("accepted");
    expect(mocks.calls).toEqual(["throttle", "send"]);
    expect(mocks.throttleVerifyResend).toHaveBeenCalledExactlyOnceWith({
      clientIp: CLIENT.clientIp,
      email: "Sana@Example.test",
    });
    expect(mocks.sendVerificationEmail).toHaveBeenCalledExactlyOnceWith({
      body: { email: "sana@example.test" },
    });
  });

  it.each(["IP", "EMAIL"])("sends nothing when the %s key is refused", async (keyType) => {
    mocks.throttleVerifyResend.mockResolvedValue({ allowed: false, keyType });
    await expect(resendVerification("sana@example.test")).resolves.toBe("rate_limited");
    expect(mocks.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("fails closed when the throttle cannot work", async () => {
    mocks.throttleVerifyResend.mockRejectedValue(new ThrottleUnavailableError());
    await expect(resendVerification("sana@example.test")).resolves.toBe("internal");
    expect(mocks.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("throws a fixed error without the address when the library fails", async () => {
    mocks.sendVerificationEmail.mockRejectedValue(new Error("boom sana@example.test"));
    await expect(resendVerification("sana@example.test")).rejects.toEqual(
      new Error("verification resend failed"),
    );
  });
});
