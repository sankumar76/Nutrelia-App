import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isValidRequestId } from "@/lib/request-id";
import { TEST_DEV_PAGES_KEY } from "../tests/support/auth-secret";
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
  it.each(["/", "/diary/2026-11-18", "/dev/fail", "/api/live", "/qa-missing"])(
    "gives %s a well-formed ID on the response and the forwarded request",
    (path) => {
      // `/dev/fail` is behind the `/dev/*` gate (C100, T4): pin the environment so that the gate is
      // off, whatever the process was started with. With no `APP_ENV` it fails closed.
      vi.stubEnv("APP_ENV", "ci");
      vi.stubEnv("DEV_PAGES_KEY", "");
      const response = proxy(request(path));
      expect(isValidRequestId(responseId(response))).toBe(true);
      expect(forwardedId(response)).toBe(responseId(response));
    },
  );

  it("gives the refused /dev/* 401 a well-formed ID and forwards nothing (C100)", () => {
    vi.stubEnv("APP_ENV", "preview");
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    const response = proxy(request("/dev/outbox"));
    expect(response.status).toBe(401);
    expect(isValidRequestId(responseId(response))).toBe(true);
    expect(forwardedId(response)).toBeNull();
  });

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

  // SEC-03 (architecture v1.0.27 R4): the ID is always generated. A client can send any value in
  // either header, on any host, so neither is an input, whatever VERCEL says.
  describe.each([
    ["unset", ""],
    ["1", "1"],
  ])("with VERCEL %s", (_label, vercel) => {
    it.each([
      ["a well-formed x-vercel-id", { "x-vercel-id": VERCEL_ID }],
      ["a well-formed x-request-id", { "x-request-id": CLIENT_ID }],
      ["both, well formed", { "x-vercel-id": VERCEL_ID, "x-request-id": CLIENT_ID }],
      ["a malformed x-vercel-id", { "x-vercel-id": "bad;chars;here", "x-request-id": "short" }],
      ["a forged log line", { "x-request-id": 'abcdefgh","level":"info' }],
    ])("is not taken from %s", (_what, headers) => {
      vi.stubEnv("VERCEL", vercel);
      const response = proxy(request("/", headers));
      for (const value of Object.values(headers)) {
        expect(responseId(response)).not.toBe(value);
        expect(forwardedId(response)).not.toBe(value);
      }
      expect(isValidRequestId(responseId(response))).toBe(true);
      expect(forwardedId(response)).toBe(responseId(response));
    });
  });

  it("does not read process.env.VERCEL or the x-vercel-id header (STD-10 (b))", () => {
    const source = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    expect(source).not.toMatch(/process\.env\.VERCEL\b/);
    expect(source).not.toMatch(/headers\.get\(\s*["']x-vercel-id["']/i);
  });

  it("keeps the nonce, CSP and path header it already set", () => {
    const response = proxy(request("/diary/2026-11-18?x=1"));
    expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
    expect(response.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    expect(response.headers.get("x-middleware-request-x-pathname")).toBe("/diary/2026-11-18?x=1");
  });
});
