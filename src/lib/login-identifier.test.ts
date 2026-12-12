import { describe, expect, it } from "vitest";
import { routeIdentifier } from "./login-identifier";

// AC-1 (AUTH-11): an identifier that contains `@` is an email, every other one is a User ID. AC-3:
// a value that cannot be either is marked, so the service can spend the same hashing effort on it.

describe("routeIdentifier", () => {
  it.each([
    ["a@b.co", "email"],
    ["A@B.CO", "email"],
    ["a+tag@example.test", "email"],
    ["QA@EXAMPLE.TEST", "email"],
    ["@", "email"],
    ["a@", "email"],
    ["@b", "email"],
    ["user@name@x", "email"],
    ["abc", "username"],
    ["ABC_1", "username"],
    ["SanKumar", "username"],
    ["a b", "username"],
    ["a.b", "username"],
  ] as const)("sends %j to the %s sign-in", (typed, path) => {
    expect(routeIdentifier(typed).path).toBe(path);
  });

  it("trims the outer spaces and keeps the letter case as typed", () => {
    expect(routeIdentifier("  SanKumar  ")).toEqual({
      path: "username",
      value: "SanKumar",
      wellFormed: true,
    });
    expect(routeIdentifier(" QA@Example.Test ")).toEqual({
      path: "email",
      value: "QA@Example.Test",
      wellFormed: true,
    });
  });

  it.each(["abc", "ABC_1", "a_b", "x".repeat(20), "SanKumar", "a@b.co", "QA@EXAMPLE.TEST"])(
    "accepts the shape of %j",
    (typed) => {
      expect(routeIdentifier(typed).wellFormed).toBe(true);
    },
  );

  it.each([
    ["too short", "ab"],
    ["too long for a User ID", "x".repeat(21)],
    ["an inner space", "a b"],
    ["a dot", "a.b"],
    ["empty", ""],
    ["spaces only", "   "],
    ["a bare at sign", "@"],
    ["no domain", "a@"],
    ["no local part", "@b.co"],
    ["two at signs", "user@name@x.co"],
    ["the Kelvin sign, which lower-cases to k", "\u212Aumar_1"],
    ["a dotted capital I", "\u0130STANBUL_1"],
    ["a dotless i", "\u0131stanbul_1"],
    ["a long s", "\u017Fan_1"],
    ["fullwidth letters", "\uFF33\uFF41\uFF4E\uFF2B\uFF55"],
    ["a zero-width space inside", "san\u200Bkumar"],
    ["a Kelvin sign in an email", "\u212Aumar@example.test"],
    ["a decomposed accent in an email", "e\u0301@example.test"],
  ])("marks %s as not well formed", (_name, typed) => {
    expect(routeIdentifier(typed).wellFormed).toBe(false);
  });
});
