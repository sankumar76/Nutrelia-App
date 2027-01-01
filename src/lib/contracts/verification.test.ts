import { describe, expect, it } from "vitest";
import { resendVerificationSchema, TOKEN_MAX_LENGTH, verifyEmailSchema } from "./verification";

// NUT-117 AC-3 and AC-6: the shape of a posted token and of a resend address.

const valid = (token: unknown): boolean => verifyEmailSchema.safeParse({ token }).success;

describe("verifyEmailSchema (AC-3)", () => {
  it("accepts three base64url parts", () => {
    expect(valid("eyJhbGci.eyJlbWFpbCI.a-b_C9")).toBe(true);
  });

  it.each(["", "abc", "a.b", "a.b.c.d", "a..c", ".b.c", "a.b.c=", "a.b+c.d", "a b.c.d", 7, null])(
    "refuses %j",
    (token) => {
      expect(valid(token)).toBe(false);
    },
  );

  it(`accepts ${String(TOKEN_MAX_LENGTH)} characters and refuses one more`, () => {
    const token = (length: number): string => `a.b.${"c".repeat(length - 4)}`;
    expect(TOKEN_MAX_LENGTH).toBe(2048);
    expect(valid(token(TOKEN_MAX_LENGTH))).toBe(true);
    expect(valid(token(TOKEN_MAX_LENGTH + 1))).toBe(false);
  });
});

describe("resendVerificationSchema (AC-6)", () => {
  it("trims the address, so the same person has one throttle key", () => {
    expect(resendVerificationSchema.parse({ email: "  Sana@Example.test " })).toEqual({
      email: "Sana@Example.test",
    });
  });

  it.each([{}, { email: "" }, { email: "nope" }, { email: 4 }, { email: ["a@example.test"] }])(
    "answers %j with the message key of the sign-up form",
    (input) => {
      const result = resendVerificationSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("emailInvalid");
    },
  );
});
