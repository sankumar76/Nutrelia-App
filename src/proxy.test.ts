import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TEST_DEV_PAGES_KEY } from "../tests/support/auth-secret";
import { isValidRequestId } from "./lib/request-id";
import { config, NOT_FOUND_REWRITE_PATH, proxy } from "./proxy";

// NUT-15 DEF-009 (AC5-06, SEC-05, SEC-08, SEC-09): a malformed percent-encoding never reaches the
// router, where Next.js throws a decode error that answers 500.

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, { headers });
const rewrittenTo = (response: Response) => response.headers.get("x-middleware-rewrite");
const basic = (password: string): Record<string, string> => ({
  authorization: `Basic ${Buffer.from(`any-user:${password}`).toString("base64")}`,
});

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

describe("proxy: closed developer pages answer like an unknown URL (NUT-153 AC-9)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const VARIANTS: [string, string, Record<string, string>][] = [
    ["a GET", "GET", {}],
    ["a HEAD", "HEAD", {}],
    ["a POST", "POST", {}],
    ["an RSC request", "GET", { rsc: "1" }],
    ["a prefetch", "GET", { "next-router-prefetch": "1", rsc: "1" }],
  ];

  // `production` is a hosted environment, so the request must pass the key gate first (C46).
  const gatePassed = (): Record<string, string> => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    return basic(TEST_DEV_PAGES_KEY);
  };

  describe.each(["/dev/components", "/dev/fail", "/dev/outbox"])("%s on production", (path) => {
    it.each(VARIANTS)("rewrites %s to the unknown path", (_name, method, headers) => {
      const authorization = gatePassed();
      const response = proxy(
        new NextRequest(`http://localhost:3000${path}?x=1`, {
          method,
          headers: { ...headers, ...authorization },
        }),
      );
      expect(rewrittenTo(response)).toBe(`http://localhost:3000${NOT_FOUND_REWRITE_PATH}`);
      expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
      expect(isValidRequestId(response.headers.get("x-request-id"))).toBe(true);
    });
  });

  it("rewrites an encoded spelling of a closed page", () => {
    const response = proxy(request("/dev/%6Futbox", gatePassed()));
    expect(rewrittenTo(response)).toBe(`http://localhost:3000${NOT_FOUND_REWRITE_PATH}`);
  });

  it("leaves an open developer page to the router", () => {
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("DEV_PAGES_KEY", "");
    const response = proxy(request("/dev/fail"));
    expect(rewrittenTo(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("answers 401 from the key gate before any rewrite", () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    const response = proxy(request("/dev/outbox"));
    expect(response.status).toBe(401);
    expect(rewrittenTo(response)).toBeNull();
  });
});

describe("proxy: a bad Diary day answers 404 (NUT-153 AC-9)", () => {
  it.each(["GET", "HEAD"])(
    "sets the status of a %s for a bad Diary date, without a rewrite",
    (method) => {
      const response = proxy(new NextRequest("http://localhost:3000/diary/not-a-date", { method }));
      expect(response.status).toBe(404);
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(rewrittenTo(response)).toBeNull();
      expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
      expect(response.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    },
  );

  it("leaves a real date alone", () => {
    expect(proxy(request("/diary/2026-11-18")).status).toBe(200);
  });

  it("leaves the status of a Server Action post from such a page alone", () => {
    const post = new NextRequest("http://localhost:3000/diary/not-a-date", { method: "POST" });
    expect(proxy(post).status).toBe(200);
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

// NUT-98 AC-6 (C46): the /dev/* gate sits first in proxy(). The decision table is in
// src/server/security/dev-pages-gate.test.ts; this proves the wiring, the 401 shape and that nothing else moves.
describe("proxy: the /dev key gate (NUT-98 AC-6)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function hostedWithKey(): void {
    vi.stubEnv("APP_ENV", "preview");
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
  }

  it.each(["/dev/outbox", "/DEV/outbox", "/%64ev/outbox", "/dev", "/dev/does-not-exist"])(
    "AC-6 answers %s without credentials with the empty 401 challenge",
    (path) => {
      hostedWithKey();
      const response = proxy(request(path));
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toBe(
        'Basic realm="Nutrelia dev pages", charset="UTF-8"',
      );
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
      expect(response.body).toBeNull();
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(response.headers.get("location")).toBeNull();
      expect(rewrittenTo(response)).toBeNull();
      // C100 (architecture section 8, "Proxy order with the request ID"): the 401 carries a fresh ID
      // and nothing is forwarded to a page.
      expect(isValidRequestId(response.headers.get("x-request-id"))).toBe(true);
      expect(response.headers.get("x-middleware-next")).toBeNull();
      expect(response.headers.get("x-middleware-request-x-request-id")).toBeNull();
    },
  );

  it("AC-6 answers a wrong key with the same 401", () => {
    hostedWithKey();
    const response = proxy(request("/dev/outbox", basic(`${TEST_DEV_PAGES_KEY}x`)));
    expect(response.status).toBe(401);
    expect(isValidRequestId(response.headers.get("x-request-id"))).toBe(true);
  });

  it("AC-6 gives two refused requests different IDs (C100)", () => {
    hostedWithKey();
    const ids = [proxy(request("/dev/outbox")), proxy(request("/dev/outbox"))].map((response) =>
      response.headers.get("x-request-id"),
    );
    expect(ids[0]).not.toBeNull();
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("AC-6 never echoes a client x-request-id or x-vercel-id on a refused request (C100)", () => {
    hostedWithKey();
    const sent = "AAAAAAAA-spoofed-id";
    for (const header of ["x-request-id", "x-vercel-id"]) {
      const response = proxy(request("/dev/outbox", { [header]: sent }));
      expect(response.status).toBe(401);
      const id = response.headers.get("x-request-id");
      expect(isValidRequestId(id)).toBe(true);
      expect(id).not.toBe(sent);
      expect(JSON.stringify([...response.headers.entries()])).not.toContain(sent);
    }
  });

  it("AC-6 lets the right key through to the page, whatever the user part", () => {
    hostedWithKey();
    const response = proxy(request("/dev/outbox", basic(TEST_DEV_PAGES_KEY)));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
  });

  it("AC-6 gates before the malformed-encoding rewrite: /%64ev/%zz is a 401, not a 404 rewrite", () => {
    hostedWithKey();
    const response = proxy(request("/%64ev/%zz"));
    expect(response.status).toBe(401);
    expect(rewrittenTo(response)).toBeNull();
  });

  it("AC-6 does not gate other paths and gives each response its own nonce", () => {
    hostedWithKey();
    for (const path of ["/", "/developer", "/dev-tools", "/api/live", "/login"]) {
      expect(proxy(request(path)).headers.get("x-middleware-next")).toBe("1");
    }
    const nonces = [proxy(request("/dev/outbox")), proxy(request("/dev/outbox"))].map((response) =>
      response.headers.get("content-security-policy"),
    );
    expect(nonces[0]).not.toBe(nonces[1]);
  });

  it("AC-6 fails closed on a hosted environment with no key set", () => {
    vi.stubEnv("APP_ENV", "preview");
    vi.stubEnv("DEV_PAGES_KEY", "");
    expect(proxy(request("/dev/outbox", basic(TEST_DEV_PAGES_KEY))).status).toBe(401);
  });

  it.each(["local", "ci"])("AC-6 leaves the gate off on %s when no key is set", (appEnv) => {
    vi.stubEnv("APP_ENV", appEnv);
    vi.stubEnv("DEV_PAGES_KEY", "");
    const response = proxy(request("/dev/outbox"));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["local", "ci"])("AC-6 enforces a key that is set on %s", (appEnv) => {
    vi.stubEnv("APP_ENV", appEnv);
    vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
    expect(proxy(request("/dev/outbox")).status).toBe(401);
    expect(proxy(request("/dev/outbox", basic(TEST_DEV_PAGES_KEY))).status).toBe(200);
  });

  it("AC-6 never echoes the key or the supplied password in a response", () => {
    hostedWithKey();
    const supplied = "SENTINEL_SUPPLIED_PASSWORD_91c";
    const response = proxy(request("/dev/outbox", basic(supplied)));
    const text = JSON.stringify([...response.headers.entries()]);
    expect(text).not.toContain(supplied);
    expect(text).not.toContain(TEST_DEV_PAGES_KEY);
    expect(text).not.toContain(Buffer.from(`any-user:${supplied}`).toString("base64"));
  });
});
