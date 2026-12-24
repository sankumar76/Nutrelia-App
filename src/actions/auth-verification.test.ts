import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// NUT-117 AC-3 to AC-6 at the action boundary: `verifyEmailAction` and `resendVerificationAction`.
// The services and the session are stubbed here.

const mocks = vi.hoisted(() => ({
  verifyEmailToken: vi.fn(),
  resendVerification: vi.fn(),
  getSessionUser: vi.fn(),
  readClientIp: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock("next-intl/server", async () =>
  (await import("../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/auth/guards", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/server/rate-limit/request-ip", () => ({ readClientIp: mocks.readClientIp }));
vi.mock("@/server/services/auth-service", () => ({ registerUser: vi.fn() }));
vi.mock("@/server/services/login-service", () => ({ loginUser: vi.fn(), logoutUser: vi.fn() }));
vi.mock("@/server/services/verification-service", () => ({
  verifyEmailToken: mocks.verifyEmailToken,
  resendVerification: mocks.resendVerification,
}));

const { verifyEmailAction, resendVerificationAction } = await import("./auth");

const errors = messages.Auth.verification.errors;
const CLIENT_IP = "203.0.113.5";
const BAD_LINK = { ok: false, error: { code: "VALIDATION", message: errors.badLink } };
const OK = { ok: true, data: null };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readClientIp.mockResolvedValue(CLIENT_IP);
  mocks.getSessionUser.mockResolvedValue(null);
  mocks.verifyEmailToken.mockResolvedValue("verified");
  mocks.resendVerification.mockResolvedValue("accepted");
});

describe("verifyEmailAction", () => {
  it("confirms a well-formed token (AC-3)", async () => {
    await expect(verifyEmailAction({ token: "a.b.c" })).resolves.toEqual(OK);
    expect(mocks.verifyEmailToken).toHaveBeenCalledExactlyOnceWith("a.b.c");
  });

  it.each([null, {}, { token: "" }, { token: "abc" }, { token: `a.b.${"c".repeat(2048)}` }])(
    "answers %j like every bad link and asks nothing (AC-5)",
    async (input) => {
      await expect(verifyEmailAction(input)).resolves.toEqual(BAD_LINK);
      expect(mocks.verifyEmailToken).not.toHaveBeenCalled();
    },
  );

  it("answers a refused token with the same result as a malformed one (AC-4, AC-5)", async () => {
    mocks.verifyEmailToken.mockResolvedValue("bad_link");
    await expect(verifyEmailAction({ token: "a.b.c" })).resolves.toEqual(BAD_LINK);
  });
});

describe("resendVerificationAction", () => {
  it("sends to the posted address for a guest, trimmed, with the client address (AC-6)", async () => {
    await expect(resendVerificationAction({ email: " sana@example.test " })).resolves.toEqual(OK);
    expect(mocks.resendVerification).toHaveBeenCalledExactlyOnceWith("sana@example.test", {
      clientIp: CLIENT_IP,
    });
  });

  it("uses the session address of an unverified person and ignores the body (AC-6, AC-10)", async () => {
    mocks.getSessionUser.mockResolvedValue({ email: "me@example.test", emailVerified: false });
    await expect(resendVerificationAction({ email: "other@example.test" })).resolves.toEqual(OK);
    await expect(resendVerificationAction(undefined)).resolves.toEqual(OK);
    expect(mocks.resendVerification.mock.calls.map((call) => String(call[0]))).toEqual([
      "me@example.test",
      "me@example.test",
    ]);
  });

  it("takes the posted address from a verified signed-in person", async () => {
    mocks.getSessionUser.mockResolvedValue({ email: "me@example.test", emailVerified: true });
    await resendVerificationAction({ email: "other@example.test" });
    expect(mocks.resendVerification.mock.calls[0]?.[0]).toBe("other@example.test");
  });

  it("refuses a body that is not an object with the summary message only", async () => {
    await expect(resendVerificationAction(null)).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fieldErrors: {} },
    });
    expect(mocks.resendVerification).not.toHaveBeenCalled();
  });

  it.each([{}, { email: "nope" }])(
    "answers %j with a field error on email, before any throttle",
    async (input) => {
      const result = await resendVerificationAction(input);
      expect(result).toEqual({
        ok: false,
        error: {
          code: "VALIDATION",
          message: messages.Auth.register.errors.validation,
          fieldErrors: { email: [messages.Auth.register.errors.emailInvalid] },
        },
      });
      expect(mocks.resendVerification).not.toHaveBeenCalled();
    },
  );

  it("answers a throttled resend with RATE_LIMITED, the text of UX 4.8.2 and retryAfter 60", async () => {
    mocks.resendVerification.mockResolvedValue("rate_limited");
    await expect(resendVerificationAction({ email: "sana@example.test" })).resolves.toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: errors.rateLimited, retryAfter: 60 },
    });
    expect(errors.rateLimited).toBe(
      "Too many requests for a new link for now. We have not sent another one. Please wait a while and try again.",
    );
  });

  it("answers a failure with INTERNAL", async () => {
    mocks.resendVerification.mockResolvedValue("internal");
    await expect(resendVerificationAction({ email: "sana@example.test" })).resolves.toEqual({
      ok: false,
      error: { code: "INTERNAL", message: errors.internal },
    });
  });
});
