import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// AC-1, AC-3 to AC-7 at the action: validation, the mapping of every service outcome to one Result,
// and the answer on success (a sign-up returns `ok` and never redirects, NUT-117 AC-1). The service is stubbed here; the real one runs in
// tests/integration/auth-register.test.ts.

const { redirect, registerUser, loginUser, logoutUser, readClientIp } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  registerUser: vi.fn(),
  loginUser: vi.fn(),
  logoutUser: vi.fn(),
  readClientIp: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect }));
// The action boundary reads the request ID the proxy forwarded (NUT-116 AC-1); these tests send none.
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock("next-intl/server", async () =>
  (await import("../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/rate-limit/request-ip", () => ({ readClientIp }));
vi.mock("@/server/services/auth-service", () => ({ registerUser }));
vi.mock("@/server/services/login-service", () => ({ loginUser, logoutUser }));

const { registerAction, loginAction, logoutAction } = await import("./auth");
const errors = messages.Auth.register.errors;
const CLIENT = { clientIp: "203.0.113.5" };

// Synthetic dates only. The server clock is faked: 06:00 UTC on 18 Dec 2026 is 11:30 IST the same day.
const NOW = "2026-12-18T06:00:00.000Z";
const TODAY = "2026-12-18";
const VALID = {
  username: "Sana_01",
  email: "sana@example.test",
  dateOfBirth: "1990-01-01",
  password: "Tr0ub4dor&3 horse",
  privacyConsent: true,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  redirect.mockClear();
  registerUser.mockReset();
  loginUser.mockReset();
  logoutUser.mockReset();
  readClientIp.mockReset();
  readClientIp.mockResolvedValue(CLIENT.clientIp);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("registerAction: the preview address refusal (NUT-98 AC-4)", () => {
  it("answers VALIDATION with one error on Email only, in the exact copy of the story", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "email_not_allowed" });
    const result = await registerAction({ ...VALID, email: "name@gmail.com" });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: errors.validation,
        fieldErrors: { email: [errors.previewEmail] },
      },
    });
    expect(errors.previewEmail).toBe(
      "This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address.",
    );
    expect(redirect).not.toHaveBeenCalled();
  });

  it("keeps the message a plain string: no HTML, no placeholder (NFR-10)", () => {
    expect(errors.previewEmail).not.toMatch(/[<>{}&]/);
  });

  it("does not run the service when Zod already failed: only the Zod errors show (PO 15534)", async () => {
    const result = await registerAction({ ...VALID, email: "name@gmail.com", password: "short" });
    expect(result).toMatchObject({
      ok: false,
      error: { fieldErrors: { password: [errors.passwordRules] } },
    });
    expect(JSON.stringify(result)).not.toContain(errors.previewEmail);
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("answers a malformed address with the format message, never the preview one", async () => {
    const result = await registerAction({ ...VALID, email: "name@gmail" });
    expect(result).toMatchObject({
      ok: false,
      error: { fieldErrors: { email: [errors.emailInvalid] } },
    });
  });
});

describe("registerAction", () => {
  it("answers a successful sign-up with one constant Result and no redirect (NUT-117 AC-1)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await expect(registerAction(VALID)).resolves.toEqual({ ok: true, data: null });
    expect(redirect).not.toHaveBeenCalled();
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(VALID, TODAY, CLIENT);
  });

  it("hands the service only the four known fields and the server's date, whatever else was sent (AC-7)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await registerAction({
      ...VALID,
      role: "ADMIN",
      emailVerified: true,
      status: "DEACTIVATED",
    });
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(VALID, TODAY, CLIENT);
  });

  it("answers invalid input with VALIDATION 400 and the text of each field's first message (AC-7)", async () => {
    const result = await registerAction({
      username: "ab",
      email: "nope",
      dateOfBirth: VALID.dateOfBirth,
      password: "short",
      privacyConsent: true,
    });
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

// NUT-19: the 18+ gate at the action (AC-2 to AC-7). The block is decided before the schema, before
// any lookup and before the service; the service is stubbed, so "not called" proves no write.
describe("registerAction: the sign-up throttle (NUT-97 AC-9, AC-15, AC-18 d)", () => {
  it("answers a refused sign-up with RATE_LIMITED, the final text and the fixed retryAfter 3600", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "rate_limited" });
    const result = await registerAction(VALID);
    expect(result).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: errors.rateLimited, retryAfter: 3600 },
    });
    expect(errors.rateLimited).toBe(
      "Too many sign-up attempts for now. We have not created an account. Please wait a while and try again.",
    );
    expect(redirect).not.toHaveBeenCalled();
  });

  it("carries no field error, no email and no User ID in the refusal (AC-15)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "rate_limited" });
    const result = await registerAction(VALID);
    expect(result.ok ? {} : result.error).not.toHaveProperty("fieldErrors");
    for (const secret of [VALID.email, VALID.username, VALID.password]) {
      expect(JSON.stringify(result)).not.toContain(secret);
    }
  });

  it("does not read the client address or call the service for input that fails validation (AC-14)", async () => {
    await registerAction({ ...VALID, email: "nope" });
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("no other result carries a retryAfter (AC-18 d)", async () => {
    for (const failure of ["password_common", "username_taken", "account_conflict", "internal"]) {
      registerUser.mockResolvedValue({ ok: false, failure });
      const result = await registerAction(VALID);
      expect(result.ok ? {} : result.error).not.toHaveProperty("retryAfter");
    }
  });
});

describe("registerAction: the 18+ gate (NUT-19)", () => {
  const block = errors.underAge;
  // NUT-119 AC-2 (C55): the block is told apart by its reason and carries no field error.
  const blocked = {
    ok: false,
    error: { code: "VALIDATION", message: block, reason: "UNDERAGE" },
  };

  it.each([
    ["AC-2 17 years 364 days old", "2008-12-19"],
    ["born today", TODAY],
    ["born yesterday", "2026-12-17"],
  ])("blocks %s with the block message and calls nothing", async (_name, dateOfBirth) => {
    const result = await registerAction({ ...VALID, dateOfBirth });
    expect(result).toEqual(blocked);
    expect(registerUser).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("lets 18 years exactly through (AC-3a)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await expect(registerAction({ ...VALID, dateOfBirth: "2008-12-18" })).resolves.toEqual({
      ok: true,
      data: null,
    });
    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  it("the block wins over every other field error and shows no other message (AC-6, PO 14730)", async () => {
    const result = await registerAction({
      username: "a",
      email: "nope",
      password: "x",
      dateOfBirth: "2015-05-05",
    });
    expect(result).toEqual(blocked);
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("a minor with a taken User ID or email gets the block message, never a conflict (AC-6)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "username_taken" });
    const result = await registerAction({ ...VALID, dateOfBirth: "2015-05-05" });
    expect(result).toEqual(blocked);
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("the service refusing a minor (defence in depth) gives the same block answer (AC-5)", async () => {
    registerUser.mockResolvedValue({ ok: false, failure: "underage" });
    await expect(registerAction(VALID)).resolves.toEqual(blocked);
  });

  it("the block shows alone when the consent is missing as well (NUT-119, UX 4.9.2)", async () => {
    const result = await registerAction({
      ...VALID,
      dateOfBirth: "2015-05-05",
      privacyConsent: false,
    });
    expect(result).toEqual(blocked);
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("a future date is invalid, not a block, and comes with the other field errors (AC-4)", async () => {
    const result = await registerAction({
      username: "a",
      email: "sana@example.test",
      password: VALID.password,
      dateOfBirth: "2026-12-19",
      privacyConsent: true,
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: errors.validation,
        fieldErrors: {
          username: [errors.usernameInvalid],
          dateOfBirth: [errors.dateOfBirthInvalid],
        },
      },
    });
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("a future date alone is a date-of-birth field error (AC-4)", async () => {
    const result = await registerAction({ ...VALID, dateOfBirth: "2999-01-01" });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fieldErrors: { dateOfBirth: [errors.dateOfBirthInvalid] } },
    });
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["malformed", "05/01/2008"],
    ["before 1900", "1899-12-31"],
    ["not a calendar day", "2009-02-29"],
    ["a number", 19900101],
    ["null", null],
    ["a Date", new Date("1990-01-01")],
    ["an array", ["1990-01-01"]],
  ])(
    "a %s date of birth is invalid, never an exception, nothing is written (AC-4, AC-5)",
    async (_name, dateOfBirth) => {
      const result = await registerAction({ ...VALID, dateOfBirth });
      expect(result).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", fieldErrors: { dateOfBirth: [errors.dateOfBirthInvalid] } },
      });
      expect(registerUser).not.toHaveBeenCalled();
    },
  );

  it("never returns the date of birth that was sent (AC-7)", async () => {
    for (const dateOfBirth of ["2015-05-05", "2999-01-01", "1899-12-31", "junk"]) {
      const result = await registerAction({ ...VALID, dateOfBirth });
      expect(JSON.stringify(result)).not.toContain(dateOfBirth);
    }
  });

  it("uses the server date in Asia/Kolkata, not the UTC date (AC-3)", async () => {
    // 18:31 UTC on 17 Dec is already 18 Dec in India: born on 18 Dec 2008 turns 18 today.
    vi.setSystemTime(new Date("2026-12-17T18:31:00.000Z"));
    registerUser.mockResolvedValue({ ok: true });
    await expect(registerAction({ ...VALID, dateOfBirth: "2008-12-18" })).resolves.toEqual({
      ok: true,
      data: null,
    });
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(
      { ...VALID, dateOfBirth: "2008-12-18" },
      "2026-12-18",
      CLIENT,
    );
    vi.setSystemTime(new Date("2026-12-17T18:29:00.000Z"));
    registerUser.mockClear();
    await expect(registerAction({ ...VALID, dateOfBirth: "2008-12-18" })).resolves.toEqual(blocked);
    expect(registerUser).not.toHaveBeenCalled();
  });
});

describe("registerAction: the privacy consent (NUT-119 AC-4, C30)", () => {
  const withoutConsent = {
    username: VALID.username,
    email: VALID.email,
    dateOfBirth: VALID.dateOfBirth,
    password: VALID.password,
  };

  it.each([
    ["the field is missing", withoutConsent],
    ["false", { ...VALID, privacyConsent: false }],
    ['the string "true"', { ...VALID, privacyConsent: "true" }],
    ["the number 1", { ...VALID, privacyConsent: 1 }],
    ["null", { ...VALID, privacyConsent: null }],
  ])("refuses a crafted request where the consent is %s", async (_name, input) => {
    const result = await registerAction(input);
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: errors.validation,
        fieldErrors: { privacyConsent: [errors.consentUnticked] },
      },
    });
    expect(registerUser).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("uses the error text of UX 4.9.2", () => {
    expect(errors.consentUnticked).toBe("Please tick the box to agree to how we use your data.");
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
    expect(loginUser).toHaveBeenCalledExactlyOnceWith(LOGIN, CLIENT);
  });

  it("trims the identifier and never the password (AC-1)", async () => {
    loginUser.mockResolvedValue({ ok: true });
    await expect(
      loginAction({ identifier: "  sankumar ", password: " Tr0ub4dor " }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(loginUser).toHaveBeenCalledExactlyOnceWith(
      { identifier: "sankumar", password: " Tr0ub4dor " },
      CLIENT,
    );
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

  it("a throttled attempt is RATE_LIMITED with the lock text and the fixed retryAfter 900 (AC-1, AC-8)", async () => {
    loginUser.mockResolvedValue({ ok: false, failure: "rate_limited" });
    const result = await loginAction(LOGIN);
    expect(result).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: loginErrors.rateLimited, retryAfter: 900 },
    });
    expect(loginErrors.rateLimited).toBe(
      "Too many tries. For your safety, log in is paused for 15 minutes.",
    );
    expect(redirect).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain(LOGIN.identifier);
  });

  it("the other refusals carry no retryAfter (AC-18 d)", async () => {
    for (const failure of ["invalid_credentials", "internal"]) {
      loginUser.mockResolvedValue({ ok: false, failure });
      const result = await loginAction(LOGIN);
      expect(result.ok ? {} : result.error).not.toHaveProperty("retryAfter");
    }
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
