import { describe, expect, it } from "vitest";
import { zodFieldErrors } from "./field-errors";
import { isLoginErrorKey, loginFormSchema, loginSchema } from "./login";

// AC-4: empty fields. The schema holds only "something was typed"; the shape of the ID or email is
// the service's business (AC-3).

describe("loginSchema", () => {
  it("accepts an ID and a password and trims only the identifier", () => {
    const parsed = loginSchema.safeParse({ identifier: "  SanKumar ", password: " p w " });
    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual({ identifier: "SanKumar", password: " p w " });
  });

  it("drops a next value that is not a string instead of refusing the log-in (AC-5)", () => {
    for (const next of [42, ["/more"], { path: "/more" }, null]) {
      const parsed = loginSchema.safeParse({ identifier: "a", password: "b", next });
      expect(parsed.success).toBe(true);
      expect(parsed.data?.next).toBeUndefined();
    }
  });

  it("keeps an optional next value for the action to check", () => {
    const parsed = loginSchema.safeParse({ identifier: "a", password: "b", next: "/more" });
    expect(parsed.data).toEqual({ identifier: "a", password: "b", next: "/more" });
  });

  it("drops fields it does not know", () => {
    const parsed = loginSchema.safeParse({ identifier: "a", password: "b", role: "ADMIN" });
    expect(parsed.data).toEqual({ identifier: "a", password: "b" });
  });

  it("asks for both fields when both are empty, in tab order", () => {
    const result = loginSchema.safeParse({ identifier: "", password: "" });
    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = zodFieldErrors(result.error);
    expect(errors).toEqual({
      identifier: ["identifierRequired"],
      password: ["passwordRequired"],
    });
    expect(Object.keys(errors)).toEqual(["identifier", "password"]);
  });

  it("treats a spaces-only identifier as empty but a spaces-only password as typed", () => {
    const result = loginSchema.safeParse({ identifier: "   ", password: "   " });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(zodFieldErrors(result.error)).toEqual({ identifier: ["identifierRequired"] });
  });

  it.each([undefined, null, 42, ["a"], {}, true])("refuses %j as a value", (value) => {
    const result = loginSchema.safeParse({ identifier: value, password: value });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(zodFieldErrors(result.error)).toEqual({
      identifier: ["identifierRequired"],
      password: ["passwordRequired"],
    });
  });

  it("refuses an input that is not an object", () => {
    for (const value of [null, undefined, "x", 3, []]) {
      expect(loginSchema.safeParse(value).success).toBe(false);
    }
  });

  it("puts no limit on length: the action answers an over-long value, not the form", () => {
    expect(
      loginSchema.safeParse({ identifier: "a".repeat(10_000), password: "b".repeat(10_000) })
        .success,
    ).toBe(true);
  });
});

describe("loginFormSchema", () => {
  it("is the same schema without next", () => {
    expect(
      loginFormSchema.safeParse({ identifier: "a", password: "b", next: "/more" }).data,
    ).toEqual({ identifier: "a", password: "b" });
  });
});

describe("isLoginErrorKey", () => {
  it("knows its two keys and nothing else", () => {
    expect(isLoginErrorKey("identifierRequired")).toBe(true);
    expect(isLoginErrorKey("passwordRequired")).toBe(true);
    expect(isLoginErrorKey("passwordRules")).toBe(false);
    expect(isLoginErrorKey(undefined)).toBe(false);
  });
});
