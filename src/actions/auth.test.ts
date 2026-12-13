import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// AC-1, AC-3 to AC-7 at the action: validation, the mapping of every service outcome to one Result,
// and the redirect on success. The service is stubbed here; the real one runs in
// tests/integration/auth-register.test.ts.

const { redirect, registerUser, loginUser, logoutUser } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  registerUser: vi.fn(),
  loginUser: vi.fn(),
  logoutUser: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next-intl/server", async () =>
  (await import("../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/services/auth-service", () => ({ registerUser }));
vi.mock("@/server/services/login-service", () => ({ loginUser, logoutUser }));

const { registerAction, loginAction, logoutAction } = await import("./auth");
const errors = messages.Auth.register.errors;

const VALID = { username: "Sana_01", email: "sana@example.test", password: "Tr0ub4dor&3 horse" };

beforeEach(() => {
  redirect.mockClear();
  registerUser.mockReset();
  loginUser.mockReset();
  logoutUser.mockReset();
});

describe("registerAction", () => {
  it("redirects to the Diary after a successful sign-up (AC-1)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await expect(registerAction(VALID)).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary");
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it("hands the service only the three known fields, whatever else was sent (AC-7)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await expect(
      registerAction({ ...VALID, role: "ADMIN", emailVerified: true, status: "DEACTIVATED" }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it("answers invalid input with VALIDATION 400 and the text of each field's first message (AC-7)", async () => {
    const result = await registerAction({ username: "ab", email: "nope", password: "short" });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: errors.validation,
        fieldErrors: {
          username: [errors.usernameInvalid],
          email: [errors.emailInvalid],
          password: [errors.passwordRules],
        },
      },
    });
    expect(registerUser).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([null, undefined, "text", 42, [], {}])(
    "rejects the non-form input %j without calling the service",
    async (input) => {
      const result = await registerAction(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("VALIDATION");
      expect(registerUser).not.toHaveBeenCalled();
    },
  );

  it("a too-long password gets the length text, not the rules text (AC-7)", async () => {
    const result = await registerAction({ ...VALID, password: `a1${"x".repeat(127)}` });
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.error.fieldErrors).toEqual({ password: [errors.passwordTooLong] });
  });

  it("a common password is a password field error (AC-3)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "password_common" });
    const result = await registerAction(VALID);
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: errors.validation,
        fieldErrors: { password: [errors.passwordCommon] },
      },
    });
  });

  it("a taken User ID is a username field error (AC-5)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "username_taken" });
    const result = await registerAction(VALID);
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: errors.validation,
        fieldErrors: { username: [errors.usernameTaken] },
      },
    });
  });

  it("an email that already has an account is the generic CONFLICT with no field (AC-6)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "account_conflict" });
    const result = await registerAction(VALID);
    expect(result).toEqual({ ok: false, error: { code: "CONFLICT", message: errors.conflict } });
    if (!result.ok) expect(result.error).not.toHaveProperty("fieldErrors");
  });

  it("a real failure is INTERNAL with its own text and reveals nothing (AC-6)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "internal" });
    const result = await registerAction(VALID);
    expect(result).toEqual({ ok: false, error: { code: "INTERNAL", message: errors.internal } });
    expect(JSON.stringify(result)).not.toContain(VALID.email);
    expect(JSON.stringify(result)).not.toContain(VALID.password);
  });

  it("the conflict answer for an existing email carries no text that names the email", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "account_conflict" });
    const result = await registerAction(VALID);
    expect(JSON.stringify(result)).not.toMatch(/already|exists|registered|taken/i);
  });
});

// NUT-18: log in and log out.
const loginErrors = messages.Auth.login.errors;
const LOGIN = { identifier: "SanKumar", password: "Tr0ub4dor&3 horse" };

describe("loginAction", () => {
  // Today's Diary is read from the clock: 12:00 UTC is 17:30 on the 18th in the app's zone.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-18T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("redirects straight to today's Diary after a successful log-in (AC-1)", async () => {
    loginUser.mockResolvedValue({ ok: true });
    await expect(loginAction(LOGIN)).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
    expect(loginUser).toHaveBeenCalledExactlyOnceWith(LOGIN);
  });

  it("trims the identifier and never the password (AC-1)", async () => {
    loginUser.mockResolvedValue({ ok: true });
    await expect(
      loginAction({ identifier: "  sankumar ", password: " Tr0ub4dor " }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(loginUser).toHaveBeenCalledExactlyOnceWith({
      identifier: "sankumar",
      password: " Tr0ub4dor ",
    });
  });

  it("follows a same-site next path (AC-1)", async () => {
    loginUser.mockResolvedValue({ ok: true });
    await expect(loginAction({ ...LOGIN, next: "/diary/2026-11-18" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/login",
    "/api/auth/sign-out",
    42,
    ["/more"],
  ])("ignores the foreign or unsafe next %j and goes to the Diary (AC-5)", async (next) => {
    loginUser.mockResolvedValue({ ok: true });
    await expect(loginAction({ ...LOGIN, next })).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it("answers empty fields with the two texts and calls no service (AC-4)", async () => {
    const result = await loginAction({ identifier: "", password: "" });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: loginErrors.validation,
        fieldErrors: {
          identifier: [loginErrors.identifierRequired],
          password: [loginErrors.passwordRequired],
        },
      },
    });
    expect(loginUser).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([null, undefined, "text", 42, [], {}])(
    "rejects the non-form input %j without calling the service (AC-4)",
    async (input) => {
      const result = await loginAction(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("VALIDATION");
      expect(loginUser).not.toHaveBeenCalled();
    },
  );

  it("answers a wrong ID or password with one UNAUTHENTICATED result and no field (AC-3)", async () => {
    loginUser.mockResolvedValue({ ok: false, failure: "invalid_credentials" });
    const result = await loginAction(LOGIN);
    expect(result).toEqual({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: loginErrors.invalidCredentials },
    });
    expect(loginErrors.invalidCredentials).toBe(
      "That ID or password is not right. Check both and try again.",
    );
    if (!result.ok) expect(result.error).not.toHaveProperty("fieldErrors");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("a real failure is INTERNAL with its own text and reveals nothing (AC-3)", async () => {
    loginUser.mockResolvedValue({ ok: false, failure: "internal" });
    const result = await loginAction(LOGIN);
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: loginErrors.internal },
    });
    expect(JSON.stringify(result)).not.toContain(LOGIN.identifier);
    expect(JSON.stringify(result)).not.toContain(LOGIN.password);
  });
});

describe("logoutAction", () => {
  it("ends the session and sends the person to the login page (AC-6)", async () => {
    logoutUser.mockResolvedValue(undefined);
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT");
    expect(logoutUser).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/login");
  });

  it("does not claim success when ending the session fails (AC-6)", async () => {
    logoutUser.mockRejectedValue(new Error("database down"));
    await expect(logoutAction()).rejects.toThrow("database down");
    expect(redirect).not.toHaveBeenCalled();
  });
});
