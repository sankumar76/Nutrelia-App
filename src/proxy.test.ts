import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, NOT_FOUND_REWRITE_PATH, proxy } from "./proxy";

// NUT-15 DEF-009 (AC5-06, SEC-05, SEC-08, SEC-09): a malformed percent-encoding never reaches the
// router, where Next.js throws a decode error that answers 500.

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, { headers });
const rewrittenTo = (response: Response) => response.headers.get("x-middleware-rewrite");

const PREFETCH_HEADERS = [
  { "next-router-prefetch": "1" },
  { purpose: "prefetch" },
  { "next-router-prefetch": "1", purpose: "prefetch", rsc: "1" },
];

describe("proxy: malformed percent-encoding (DEF-009)", () => {
  it.each([
    "/diary/%",
    "/diary/%zz",
    "/diary/%E0%A4%A",
    "/diary/%41%",
    "/diary/2026-11-18%",
    "/%",
    "/qa-missing/%E0%A4%A",
    "/diary/2026-11-18/%",
  ])("rewrites %s to the unknown-path 404 and keeps the CSP", (path) => {
    const response = proxy(request(path));
    expect(rewrittenTo(response)).toBe(`http://localhost:3000${NOT_FOUND_REWRITE_PATH}`);
    expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
  });

  it("hands the CSP nonce to the rewritten request, like every other page", () => {
    const response = proxy(request("/diary/%"));
    expect(response.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    expect(response.headers.get("x-middleware-request-content-security-policy")).toMatch(/nonce-/);
  });

  it("does not echo the hostile path or its query in the rewrite target", () => {
    const target = rewrittenTo(proxy(request("/diary/%zz?x=1")));
    expect(target).not.toContain("zz");
    expect(target).not.toContain("x=1");
  });

  it.each([
    "/diary/2026-11-18",
    "/diary/not-a-date",
    "/diary/%E0%A4%A4",
    "/",
    "/qa-missing",
    "/caf%C3%A9",
  ])("passes %s through to the router", (path) => {
    const response = proxy(request(path));
    expect(rewrittenTo(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy: prefetch headers cannot skip the check (SEC-08)", () => {
  it.each(PREFETCH_HEADERS)("a malformed path is still rewritten with headers %j", (headers) => {
    const response = proxy(request("/diary/%", headers));
    expect(rewrittenTo(response)).toBe(`http://localhost:3000${NOT_FOUND_REWRITE_PATH}`);
  });

  it.each(PREFETCH_HEADERS)(
    "a valid path still gets a nonce and CSP with headers %j",
    (headers) => {
      const response = proxy(request("/diary/2026-11-18", headers));
      expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
      expect(response.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    },
  );

  it("the matcher has no has/missing condition, so no request header opts out", () => {
    expect(config.matcher).toEqual(["/((?!_next/static|_next/image|favicon.ico).*)"]);
  });
});
