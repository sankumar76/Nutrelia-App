import { describe, expect, it } from "vitest";
import { loginPath, safeNextPath, signedInTarget } from "./safe-next";

describe("safeNextPath", () => {
  it.each(["/diary", "/diary/2026-11-18", "/diary/2026-11-18/add-food?meal=dinner&q=a%20b", "/"])(
    "accepts the same-site path %j",
    (value) => {
      expect(safeNextPath(value)).toBe(value);
    },
  );

  it.each([
    ["a protocol-relative URL", "//evil.example/x"],
    ["a backslash host", "/\\evil.example"],
    ["a backslash anywhere", "/diary\\..\\x"],
    ["an absolute URL", "https://evil.example/"],
    ["a javascript URL", "javascript:alert(1)"],
    ["a relative path", "diary"],
    ["an empty string", ""],
    ["a tab inside", "/di\tary"],
    ["a newline", "/diary\n"],
    ["a NUL", "/diary\u0000"],
    ["a too long value", `/${"a".repeat(2_048)}`],
  ])("refuses %s", (_name, value) => {
    expect(safeNextPath(value)).toBeUndefined();
  });

  it("refuses values that are not strings", () => {
    for (const value of [undefined, null, 42, ["/diary"], {}]) {
      expect(safeNextPath(value)).toBeUndefined();
    }
  });
});

describe("loginPath", () => {
  it("keeps the requested path readable, as the AC-8 redirect expects", () => {
    expect(loginPath("/diary")).toBe("/login?next=/diary");
    expect(loginPath("/diary/2026-11-18")).toBe("/login?next=/diary/2026-11-18");
  });

  it("encodes the query of the requested path", () => {
    expect(loginPath("/diary/2026-11-18/add-food?meal=dinner")).toBe(
      "/login?next=/diary/2026-11-18/add-food%3Fmeal%3Ddinner",
    );
  });

  it("drops an unsafe or missing path instead of passing it on", () => {
    expect(loginPath()).toBe("/login");
    expect(loginPath("//evil.example")).toBe("/login");
    expect(loginPath("https://evil.example")).toBe("/login");
  });
});

describe("signedInTarget", () => {
  it("follows a safe next path and falls back to the Diary", () => {
    expect(signedInTarget("/diary/2026-11-18")).toBe("/diary/2026-11-18");
    expect(signedInTarget(undefined)).toBe("/diary");
    expect(signedInTarget("//evil.example")).toBe("/diary");
  });

  // QLT-03: a next that is an auth page would redirect a signed-in visitor to the page they are on.
  it.each([
    "/register",
    "/register?next=/register",
    "/login",
    "/login?next=/diary",
    "/login/",
    "/register#x",
  ])("never sends a signed-in visitor to the auth page %s", (value) => {
    expect(signedInTarget(value)).toBe("/diary");
  });

  it("does not mistake a longer path for an auth page", () => {
    expect(signedInTarget("/registered")).toBe("/registered");
    expect(signedInTarget("/diary?from=/register")).toBe("/diary?from=/register");
  });
});
