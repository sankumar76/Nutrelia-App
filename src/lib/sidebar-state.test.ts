import { describe, expect, it } from "vitest";
import {
  SIDEBAR_COOKIE_MAX_AGE_SECONDS,
  SIDEBAR_COOKIE_NAME,
  buildSidebarCookie,
  parseSidebarState,
} from "./sidebar-state";

describe("parseSidebarState (NUT-15 AC-9)", () => {
  it("reads exactly `false` as collapsed and `true` as expanded", () => {
    expect(parseSidebarState("false")).toBe(false);
    expect(parseSidebarState("true")).toBe(true);
  });

  it.each([
    undefined,
    "",
    "banana",
    "1",
    "0",
    "TRUE",
    "False",
    "true;false",
    "x".repeat(8192),
    '"><script>',
    "\u00E9",
  ])("falls back to expanded for %j (exact allow-list, no reflection)", (value) => {
    expect(parseSidebarState(value)).toBe(true);
  });
});

describe("buildSidebarCookie (architecture section 8 cookie inventory)", () => {
  it("holds only the name, the boolean and the inventory attributes", () => {
    const cookie = buildSidebarCookie(false, false);
    expect(cookie).toBe(
      `${SIDEBAR_COOKIE_NAME}=false; Path=/; Max-Age=${String(SIDEBAR_COOKIE_MAX_AGE_SECONDS)}; SameSite=Lax`,
    );
    expect(SIDEBAR_COOKIE_NAME).toBe("sidebar_state");
    expect(SIDEBAR_COOKIE_MAX_AGE_SECONDS).toBe(31_536_000);
  });

  it("writes true for the expanded state", () => {
    expect(buildSidebarCookie(true, false)).toMatch(/^sidebar_state=true; /);
  });

  it("adds Secure on HTTPS and never HttpOnly", () => {
    expect(buildSidebarCookie(true, true)).toMatch(/; Secure$/);
    expect(buildSidebarCookie(true, false)).not.toMatch(/Secure/);
    expect(buildSidebarCookie(true, true)).not.toMatch(/HttpOnly/i);
  });
});
