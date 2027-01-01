import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentRequestId } from "@/server/log/request-context";

// NUT-116 AC-1 at the action boundary: every log line a service writes while an action runs carries
// the request ID that `src/proxy.ts` forwarded, and only a result with code INTERNAL carries it back
// (set here, never by a service; architecture section 6). It is never part of the display message.

const { redirect, registerUser, loginUser, logoutUser, readClientIp, requestHeaders } = vi.hoisted(
  () => ({
    redirect: vi.fn((): never => {
      throw new Error("NEXT_REDIRECT");
    }),
    registerUser: vi.fn(),
    loginUser: vi.fn(),
    logoutUser: vi.fn(),
    readClientIp: vi.fn(),
    requestHeaders: { current: new Headers() },
  }),
);

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(requestHeaders.current) }));
vi.mock("next-intl/server", async () =>
  (await import("../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/rate-limit/request-ip", () => ({ readClientIp }));
vi.mock("@/server/services/auth-service", () => ({ registerUser }));
vi.mock("@/server/services/login-service", () => ({ loginUser, logoutUser }));

const { registerAction, loginAction, logoutAction } = await import("./auth");

const REQUEST_ID = "sin1::iad1::abc123-1766000000000-deadbeef";
const REGISTER = {
  username: "Sana_01",
  email: "sana@example.test",
  dateOfBirth: "1990-01-01",
  password: "Tr0ub4dor&3 horse",
  privacyConsent: true,
};
const LOGIN = { identifier: "SanKumar", password: "Tr0ub4dor&3 horse" };

function forward(requestId: string | undefined): void {
  requestHeaders.current = new Headers(
    requestId === undefined ? {} : { "x-request-id": requestId },
  );
}

beforeEach(() => {
  redirect.mockClear();
  registerUser.mockReset();
  loginUser.mockReset();
  logoutUser.mockReset();
  readClientIp.mockReset();
  readClientIp.mockResolvedValue("203.0.113.5");
  forward(REQUEST_ID);
});

describe("the request ID at the action boundary (AC-1)", () => {
  it("sets requestId on an INTERNAL register result, beside the unchanged message", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "internal" });
    const result = await registerAction(REGISTER);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL", requestId: REQUEST_ID } });
    if (!result.ok) expect(result.error.message).not.toContain(REQUEST_ID);
  });

  it("sets requestId on an INTERNAL login result", async () => {
    loginUser.mockResolvedValue({ ok: false, failure: "internal" });
    const result = await loginAction(LOGIN);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL", requestId: REQUEST_ID } });
  });

  it.each([
    ["a wrong password", "invalid_credentials"],
    ["a throttled attempt", "rate_limited"],
  ])("leaves %s without a requestId", async (_label, failure) => {
    loginUser.mockResolvedValue({ ok: false, failure });
    const result = await loginAction(LOGIN);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toHaveProperty("requestId");
  });

  it.each([
    ["a taken email", "account_conflict"],
    ["a taken User ID", "username_taken"],
    ["a common password", "password_common"],
    ["a throttled sign-up", "rate_limited"],
  ])("leaves %s without a requestId", async (_label, failure) => {
    registerUser.mockResolvedValue({ ok: false, failure });
    const result = await registerAction(REGISTER);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toHaveProperty("requestId");
  });

  it("leaves a validation failure without a requestId", async () => {
    const result = await registerAction({ ...REGISTER, email: "nope" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toHaveProperty("requestId");
  });

  it("makes the ID the carrier of every log line a service writes while the action runs", async () => {
    let seenByRegister: string | undefined;
    let seenByLogin: string | undefined;
    let seenByLogout: string | undefined;
    registerUser.mockImplementation(async () => {
      await Promise.resolve();
      seenByRegister = currentRequestId();
      return { ok: false, failure: "internal" };
    });
    loginUser.mockImplementation(() => {
      seenByLogin = currentRequestId();
      return Promise.resolve({ ok: false, failure: "invalid_credentials" });
    });
    logoutUser.mockImplementation(() => {
      seenByLogout = currentRequestId();
      return Promise.resolve();
    });

    await registerAction(REGISTER);
    await loginAction(LOGIN);
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT");

    expect([seenByRegister, seenByLogin, seenByLogout]).toEqual([
      REQUEST_ID,
      REQUEST_ID,
      REQUEST_ID,
    ]);
    expect(currentRequestId()).toBeUndefined();
  });

  it("keeps the redirect of a successful action working through the boundary", async () => {
    loginUser.mockResolvedValue({ ok: true });
    const next = "/diary/2026-11-18";
    await expect(loginAction({ ...LOGIN, next })).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith(next);
  });

  it.each([
    ["absent", undefined],
    ["too short", "abc"],
    ["with a space", "has a space in it"],
    ["non-ASCII", "abcdefgh\u00e9"],
    ["too long", "a".repeat(129)],
  ])("sets no requestId when the forwarded header is %s", async (_label, value) => {
    forward(value);
    let seen: string | undefined = "unset";
    registerUser.mockImplementation(() => {
      seen = currentRequestId();
      return Promise.resolve({ ok: false, failure: "internal" });
    });
    const result = await registerAction(REGISTER);
    expect(seen).toBeUndefined();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toHaveProperty("requestId");
  });
});
