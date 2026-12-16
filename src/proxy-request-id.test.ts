import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isValidRequestId } from "@/lib/request-id";
import { proxy } from "./proxy";

// NUT-116 AC-1 (architecture section 9.3 "Request ID"): every response carries `x-request-id`,
// the forwarded request carries the same value, and a client-sent value is never trusted.

const VERCEL_ID = "sin1::iad1::abcde-1734350000000-0123456789ab";
const CLIENT_ID = "client-chosen-id-0001";

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, { headers });
const responseId = (response: Response) => response.headers.get("x-request-id");
const forwardedId = (response: Response) =>
  response.headers.get("x-middleware-request-x-request-id");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy: request ID (AC-1)", () => {
  it.each(["/", "/diary/2026-11-18", "/dev/components", "/api/live", "/qa-missing"])(
    "gives %s a well-formed ID on the response and the forwarded request",
    (path) => {
      const response = proxy(request(path));
      expect(isValidRequestId(responseId(response))).toBe(true);
      expect(forwardedId(response)).toBe(responseId(response));
    },
  );

  it("also gives the malformed-path 404 rewrite an ID", () => {
    const response = proxy(request("/diary/%zz"));
    expect(response.headers.get("x-middleware-rewrite")).not.toBeNull();
    expect(isValidRequestId(responseId(response))).toBe(true);
    expect(forwardedId(response)).toBe(responseId(response));
  });

  it("gives each request its own ID", () => {
    expect(responseId(proxy(request("/")))).not.toBe(responseId(proxy(request("/"))));
  });

  it("never trusts or echoes a client-supplied x-request-id", () => {
    const response = proxy(request("/", { "x-request-id": CLIENT_ID }));
    expect(responseId(response)).not.toBe(CLIENT_ID);
    expect(forwardedId(response)).not.toBe(CLIENT_ID);
    expect(isValidRequestId(responseId(response))).toBe(true);
  });

  it("off Vercel (local, CI) ignores x-vercel-id, which is whatever the client sent", () => {
    vi.stubEnv("VERCEL", "");
    const response = proxy(request("/", { "x-vercel-id": VERCEL_ID }));
    expect(responseId(response)).not.toBe(VERCEL_ID);
    expect(isValidRequestId(responseId(response))).toBe(true);
  });

  it("on Vercel uses a well-formed x-vercel-id", () => {
    vi.stubEnv("VERCEL", "1");
    const response = proxy(request("/", { "x-vercel-id": VERCEL_ID }));
    expect(responseId(response)).toBe(VERCEL_ID);
    expect(forwardedId(response)).toBe(VERCEL_ID);
  });

  it.each(["short", "has space in it", "a".repeat(129), "bad;chars;here"])(
    "on Vercel generates an ID when x-vercel-id is malformed: %s",
    (bad) => {
      vi.stubEnv("VERCEL", "1");
      const response = proxy(request("/", { "x-vercel-id": bad, "x-request-id": CLIENT_ID }));
      expect(responseId(response)).not.toBe(bad);
      expect(responseId(response)).not.toBe(CLIENT_ID);
      expect(isValidRequestId(responseId(response))).toBe(true);
    },
  );

  it("keeps the nonce, CSP and path header it already set", () => {
    const response = proxy(request("/diary/2026-11-18?x=1"));
    expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
    expect(response.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    expect(response.headers.get("x-middleware-request-x-pathname")).toBe("/diary/2026-11-18?x=1");
  });
});
