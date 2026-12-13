import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// AC-1, AC-3 to AC-7 at the action: validation, the mapping of every service outcome to one Result,
// and the redirect on success. The service is stubbed here; the real one runs in
// tests/integration/auth-register.test.ts.

const { redirect, registerUser } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  registerUser: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next-intl/server", async () =>
  (await import("../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/services/auth-service", () => ({ registerUser }));

const { registerAction } = await import("./auth");
const errors = messages.Auth.register.errors;

// Synthetic dates only. The server clock is faked: 06:00 UTC on 18 Dec 2026 is 11:30 IST the same day.
const NOW = "2026-12-18T06:00:00.000Z";
const TODAY = "2026-12-18";
const VALID = {
  username: "Sana_01",
  email: "sana@example.test",
  dateOfBirth: "1990-01-01",
  password: "Tr0ub4dor&3 horse",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  redirect.mockClear();
  registerUser.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("registerAction", () => {
  it("redirects to the Diary after a successful sign-up (AC-1)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await expect(registerAction(VALID)).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary");
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(VALID, TODAY);
  });

  it("hands the service only the four known fields and the server's date, whatever else was sent (AC-7)", async () => {
    registerUser.mockResolvedValue({ ok: true });
    await expect(
      registerAction({ ...VALID, role: "ADMIN", emailVerified: true, status: "DEACTIVATED" }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(VALID, TODAY);
  });

  it("answers invalid input with VALIDATION 400 and the text of each field's first message (AC-7)", async () => {
    const result = await registerAction({
      username: "ab",
      email: "nope",
      dateOfBirth: VALID.dateOfBirth,
      password: "short",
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
describe("registerAction: the 18+ gate (NUT-19)", () => {
  const block = errors.underAge;
  const blocked = {
    ok: false,
    error: { code: "VALIDATION", message: block, fieldErrors: { dateOfBirth: [block] } },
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
    await expect(registerAction({ ...VALID, dateOfBirth: "2008-12-18" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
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

  it("a future date is invalid, not a block, and comes with the other field errors (AC-4)", async () => {
    const result = await registerAction({
      username: "a",
      email: "sana@example.test",
      password: VALID.password,
      dateOfBirth: "2026-12-19",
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
    await expect(registerAction({ ...VALID, dateOfBirth: "2008-12-18" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(
      { ...VALID, dateOfBirth: "2008-12-18" },
      "2026-12-18",
    );
    vi.setSystemTime(new Date("2026-12-17T18:29:00.000Z"));
    registerUser.mockClear();
    await expect(registerAction({ ...VALID, dateOfBirth: "2008-12-18" })).resolves.toEqual(blocked);
    expect(registerUser).not.toHaveBeenCalled();
  });
});
