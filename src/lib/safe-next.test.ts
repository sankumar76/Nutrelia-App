import { describe, expect, it } from "vitest";
import { loginPath, safeNextPath } from "./safe-next";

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
