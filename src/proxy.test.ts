import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { NOT_FOUND_REWRITE_PATH, proxy } from "./proxy";

// NUT-15 DEF-009 (AC5-06, SEC-05): a malformed percent-encoding under /diary/ never reaches the
// router, where Next.js throws a decode error that answers 500.

const request = (path: string) => new NextRequest(`http://localhost:3000${path}`);
const rewrittenTo = (response: Response) => response.headers.get("x-middleware-rewrite");

describe("proxy: malformed Diary date segment (DEF-009)", () => {
  it.each(["/diary/%", "/diary/%zz", "/diary/%E0%A4%A", "/diary/%41%", "/diary/2026-11-18%"])(
    "rewrites %s to the unknown-path 404 and keeps the CSP",
    (path) => {
      const response = proxy(request(path));
      expect(rewrittenTo(response)).toBe(`http://localhost:3000${NOT_FOUND_REWRITE_PATH}`);
      expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
    },
  );

  it("hands the CSP nonce to the rewritten request, like every other page", () => {
    const response = proxy(request("/diary/%"));
    expect(response.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    expect(response.headers.get("x-middleware-request-content-security-policy")).toMatch(/nonce-/);
  });

  it("does not echo the hostile path in the rewrite target", () => {
    expect(rewrittenTo(proxy(request("/diary/%zz")))).not.toContain("zz");
  });

  it.each(["/diary/2026-11-18", "/diary/not-a-date", "/diary/%E0%A4%A4", "/", "/%"])(
    "passes %s through to the router",
    (path) => {
      const response = proxy(request(path));
      expect(rewrittenTo(response)).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
    },
  );
});
