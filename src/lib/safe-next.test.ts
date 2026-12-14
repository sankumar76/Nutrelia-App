import { describe, expect, it } from "vitest";
import { loginPath, postLoginPath, safeNextPath, signedInTarget } from "./safe-next";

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
    // SEC-02 (CWE-601): the parser collapses these into the path `//evil.example`.
    ["a dot segment before a second slash", "/.//evil.example"],
    ["two dot segments before a second slash", "/..//evil.example"],
    ["an encoded dot segment", "/%2e//evil.example"],
    ["an upper-case encoded dot segment", "/%2E%2E//evil.example"],
    ["a mixed encoded dot segment", "/.%2e//evil.example"],
    ["a dot segment deeper in the path", "/diary/..//evil.example"],
  ])("refuses %s", (_name, value) => {
    expect(safeNextPath(value)).toBeUndefined();
  });

  it.each([
    ["/./diary", "/diary"],
    ["/diary/../more", "/more"],
    ["/diary/./2026-11-18", "/diary/2026-11-18"],
    ["/%2e/diary", "/diary"],
  ])("returns the normalised path the browser will use for %j", (value, expected) => {
    expect(safeNextPath(value)).toBe(expected);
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

// AC-5 (no open redirect): where a person lands after signing in.
// The default is today's Diary in the app's zone (Asia/Kolkata): at 12:00 UTC it is 17:30 on the 18th.
const NOW = new Date("2026-11-18T12:00:00Z");
const TODAY = "/diary/2026-11-18";

describe("postLoginPath", () => {
  it.each(["/diary/2026-11-18", "/diary/2025-01-01", "/more", "/diary?x=1", "/diary#a", "/"])(
    "follows the same-site target %j",
    (value) => {
      expect(postLoginPath(value, NOW)).toBe(value);
    },
  );

  it("goes straight to today's day instead of through /diary, which would only redirect (AC-1)", () => {
    expect(postLoginPath("/diary", NOW)).toBe(TODAY);
    expect(postLoginPath(undefined, NOW)).toBe(TODAY);
    // Today is the day in the app's zone, not in UTC: 20:00 UTC on the 18th is already the 19th there.
    expect(postLoginPath(undefined, new Date("2026-11-18T20:00:00Z"))).toBe("/diary/2026-11-19");
  });

  it.each([
    "https://evil.example",
    "http://evil.example",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "\\/evil.example",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "mailto:a@b.c",
    "http:evil.example",
    "http:/evil.example",
    " /diary",
    "\t/diary",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "\uFF0F\uFF0Fevil.example",
    "/.//evil.example",
    "/..//evil.example",
    "/%2e//evil.example",
    "//",
    "",
    "evil.example",
  ])("answers the Diary for the unsafe target %j", (value) => {
    expect(postLoginPath(value, NOW)).toBe(TODAY);
  });

  it.each([
    "/login",
    "/login?next=/diary",
    "/register",
    "/register/x",
    "/api/anything",
    "/api",
    // SEC-02: dot segments must not hide an auth page or the API.
    "/./login",
    "/diary/../api/auth/x",
    "/%2e/register",
  ])("does not send a person back to the sign-in pages or the API: %j", (value) => {
    expect(postLoginPath(value, NOW)).toBe(TODAY);
  });

  it("keeps a page whose name only starts like a refused one", () => {
    expect(postLoginPath("/loginx")).toBe("/loginx");
    expect(postLoginPath("/apiary")).toBe("/apiary");
  });

  it("answers the Diary for anything that is not a string", () => {
    for (const value of [undefined, null, 42, ["/diary"], ["a", "b"], {}]) {
      expect(postLoginPath(value, NOW)).toBe(TODAY);
    }
  });

  it("is total and fast on a huge value", () => {
    const started = performance.now();
    expect(postLoginPath(`/${"a".repeat(100_000)}`, NOW)).toBe(TODAY);
    expect(postLoginPath("/".repeat(100_000), NOW)).toBe(TODAY);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("never leaves the site, whatever it is given (property check over 20,000 random strings)", () => {
    const alphabet = ["/", "\\", "%", ".", ":", "@", "a", "0", "2", "e", "\t", "\n", " ", "?", "#"];
    let seed = 12345;
    const next = (): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    for (let round = 0; round < 20_000; round += 1) {
      const length = next() % 13;
      let value = "";
      for (let i = 0; i < length; i += 1) value += alphabet[next() % alphabet.length] ?? "";
      const target = postLoginPath(value);
      expect(new URL(target, "https://app.test").origin).toBe("https://app.test");
      expect(target.startsWith("/")).toBe(true);
      expect(target.startsWith("//")).toBe(false);
      expect(target.includes("\\")).toBe(false);
      for (const character of target) {
        const code = character.codePointAt(0) ?? 0;
        expect(code > 31 && code !== 127).toBe(true);
      }
    }
  });
});

describe("signedInTarget", () => {
  it("follows a safe next path and falls back to the Diary", () => {
    expect(signedInTarget("/diary/2026-11-18")).toBe("/diary/2026-11-18");
    expect(signedInTarget(undefined)).toBe("/diary");
    expect(signedInTarget("//evil.example")).toBe("/diary");
    expect(signedInTarget("/./login")).toBe("/diary");
    expect(signedInTarget("/.//evil.example")).toBe("/diary");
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
