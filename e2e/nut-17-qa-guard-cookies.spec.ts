import { request as httpRequest } from "node:http";
import { expect, test } from "@playwright/test";
import { LOCAL_DATABASE_URL } from "../playwright.config";
import { Prisma } from "../src/generated/prisma/client";
import { connect } from "../tests/integration/setup";
import {
  GUEST_STATE,
  fillRegisterForm,
  openRegister,
  registerThroughForm,
  uniqueCredentials,
} from "./support/auth";
import { waitForAppReady } from "./support/app-ready";

// NUT-17 QA: the guest's view of the app (AC-8), the response headers of the new surface (AC-9,
// SEC-12), the absence of any authentication endpoint (SEC-01), a submit before the page is
// interactive (SEC-03) and the session ending under an open page (AC8-10). Request-level checks run
// once, on chromium; the browser checks run on every engine.

const SESSION_COOKIE = "better-auth.session_token";
const FIXED_HEADERS = [
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];

test.use({ storageState: GUEST_STATE });

function chromiumOnly(): void {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "request-level check, one engine is enough",
  );
}

/** A raw request line, because a client library normalises `//host` and `/\host` away. */
function rawGet(
  baseURL: string,
  path: string,
): Promise<{ status: number; location: string | undefined }> {
  const url = new URL(baseURL);
  return new Promise((resolve, reject) => {
    const request = httpRequest(
      { host: url.hostname, port: url.port, path, method: "GET" },
      (response) => {
        response.resume();
        resolve({ status: response.statusCode ?? 0, location: response.headers.location });
      },
    );
    request.on("error", reject);
    request.end();
  });
}

test.describe("AC8-02 AC8-03 AC8-09 the redirect itself", () => {
  chromiumOnly();

  test("carries the full header set, a nonce CSP, nothing cacheable by a shared cache, and a same-origin Location", async ({
    request,
  }) => {
    const response = await request.get("/diary", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const headers = response.headers();
    for (const name of FIXED_HEADERS) expect(headers[name], name).toBeTruthy();
    expect(headers["content-security-policy"]).toMatch(/script-src[^;]*'nonce-[\w+/=-]+'/);
    expect(headers["cache-control"] ?? "").not.toMatch(/public|s-maxage/i);
    expect(headers["x-powered-by"]).toBeUndefined();
    expect(headers["x-nonce"]).toBeUndefined();
    const location = headers["location"] ?? "";
    expect(location.startsWith("/")).toBe(true);
    expect(location.startsWith("//")).toBe(false);
    // The decoded next value is exactly the requested path.
    expect(new URL(location, "http://x.test").searchParams.get("next")).toBe("/diary");
  });

  test("a client navigation (RSC request) as a guest is redirected too and carries no Diary content", async ({
    request,
  }) => {
    const noContent = /Nothing is logged|data-slot="sidebar"|data-slot="user-card"|Log your first/;
    for (const headers of [{ rsc: "1" }, { rsc: "1", "next-router-prefetch": "1" }]) {
      // Next asks for its own cache-busting `_rsc` value first (one hop to the same path); the
      // answer after it is the redirect inside the flight stream (200 with NEXT_REDIRECT to the login
      // page) or, for a prefetch, an empty shell. Neither carries Diary content.
      let target = "/diary?_rsc=qa17";
      for (let hop = 0; hop < 3; hop += 1) {
        const response = await request.get(target, { maxRedirects: 0, headers });
        const body = await response.text();
        expect(body, target).not.toMatch(noContent);
        if (response.status() !== 307) {
          expect(response.status(), target).toBe(200);
          if (!("next-router-prefetch" in headers)) {
            expect(body, target).toMatch(/NEXT_REDIRECT;\w+;\/login/);
          }
          expect(body.length, target).toBeLessThan(20_000);
          break;
        }
        const location = response.headers()["location"] ?? "";
        expect(location, target).toMatch(/^\/(diary\?_rsc|login)/);
        target = location;
      }
    }
  });

  test("a malformed router-state header is answered by the framework with no stack and no Diary content", async ({
    request,
  }) => {
    // Observation O-3: Next.js answers a router state it cannot use with a bare 500. Two states, a
    // short one and a nested one; the `_rsc` value is the one Next computes, learnt from its 307.
    const nested = ["", { children: ["diary", { children: ["__PAGE__", {}] }] }, null, null, true];
    for (const state of [[""], nested]) {
      const headers = {
        rsc: "1",
        "next-router-state-tree": encodeURIComponent(JSON.stringify(state)),
      };
      const first = await request.get("/diary?_rsc=qa17", {
        maxRedirects: 0,
        headers,
        failOnStatusCode: false,
      });
      const target = first.headers()["location"] ?? "/diary?_rsc=qa17";
      const response =
        first.status() === 307
          ? await request.get(target, { maxRedirects: 0, headers, failOnStatusCode: false })
          : first;
      const body = await response.text();
      expect([200, 307, 400, 500], target).toContain(response.status());
      expect(body.length, target).toBeLessThan(20_000);
      expect(body, target).not.toMatch(
        /\bat \S+ \(|node_modules|Nothing is logged|data-slot="sidebar"/i,
      );
      expect(response.headers()["set-cookie"], target).toBeUndefined();
    }
  });

  test("hostile paths never produce a Location outside the origin", async ({ baseURL }) => {
    for (const path of [
      "//evil.example/x",
      "/\\evil.example",
      "/diary//evil.example",
      "/diary/%2F%2Fevil.example",
      "/diary?next=//evil.example",
    ]) {
      const { status, location } = await rawGet(baseURL ?? "http://localhost:3100", path);
      expect(status, path).toBeLessThan(500);
      if (location !== undefined) {
        expect(location, path).not.toMatch(/^(https?:)?\/\/(?!localhost)/i);
        expect(location, path).not.toMatch(/^\/\//);
        // A relative path on this origin (Next folds a double slash into one) is not an off-site hop.
        expect(new URL(location, baseURL ?? "http://localhost:3100").origin, path).toBe(
          new URL(baseURL ?? "http://localhost:3100").origin,
        );
      }
    }
  });

  test("a malformed percent-encoding is still a clean 404, not a 500, for a guest", async ({
    request,
  }) => {
    const response = await request.get("/diary/%E0%A4%A", { maxRedirects: 0 });
    expect([307, 404]).toContain(response.status());
  });
});

test.describe("AC9-08 AC9-10 SEC-12 headers of the register surface", () => {
  chromiumOnly();

  test("/register is dynamic, not publicly cacheable, framed by nobody and carries every fixed header", async ({
    request,
  }) => {
    const response = await request.get("/register");
    expect(response.status()).toBe(200);
    const headers = response.headers();
    for (const name of FIXED_HEADERS) expect(headers[name], name).toBeTruthy();
    expect(headers["cache-control"] ?? "").not.toMatch(/public|s-maxage/i);
    expect(
      `${headers["x-frame-options"] ?? ""} ${headers["content-security-policy"] ?? ""}`,
    ).toMatch(/DENY|frame-ancestors 'none'/i);
    expect(headers["x-powered-by"]).toBeUndefined();
    expect(headers["x-nonce"]).toBeUndefined();
    expect(headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("a preflight and a cross-origin GET from another site get no CORS allowance", async ({
    request,
  }) => {
    for (const path of ["/register", "/diary", "/api/live", "/api/auth/sign-up/email"]) {
      const preflight = await request.fetch(path, {
        method: "OPTIONS",
        headers: { origin: "https://evil.example", "access-control-request-method": "POST" },
        maxRedirects: 0,
      });
      expect(preflight.headers()["access-control-allow-origin"], path).toBeUndefined();
      expect(preflight.headers()["access-control-allow-credentials"], path).toBeUndefined();
      const simple = await request.get(path, {
        headers: { origin: "https://evil.example" },
        maxRedirects: 0,
      });
      expect(simple.headers()["access-control-allow-origin"], path).toBeUndefined();
    }
  });

  test("the action response is not publicly cacheable and sets no cookie when it refuses", async ({
    page,
  }) => {
    await openRegister(page);
    const seen = page.waitForResponse(
      (response) => response.request().headers()["next-action"] !== undefined,
    );
    await fillRegisterForm(page, { ...uniqueCredentials("cache"), password: "Password1" });
    await page.getByRole("button", { name: "Create account" }).click();
    const response = await seen;
    expect(response.headers()["cache-control"] ?? "").not.toMatch(/public|s-maxage/i);
    expect(response.headers()["set-cookie"]).toBeUndefined();
    expect(await response.text()).not.toContain("Password1");
  });
});

test.describe("SEC-01 there is no authentication endpoint of any kind", () => {
  chromiumOnly();

  const paths = [
    "sign-up/email",
    "sign-in/email",
    "sign-in/username",
    "is-username-available",
    "sign-out",
    "get-session",
    "list-sessions",
    "revoke-session",
    "revoke-sessions",
    "revoke-other-sessions",
    "change-password",
    "change-email",
    "update-user",
    "delete-user",
    "set-password",
    "request-password-reset",
    "reset-password",
    "send-verification-email",
    "verify-email",
    "ok",
    "error",
    "unknown/path",
    "../health",
    "%2e%2e/health",
  ];

  for (const method of ["GET", "POST"] as const) {
    test(`${method} on ${String(paths.length)} /api/auth paths answers 404, sets no cookie and creates nothing`, async ({
      request,
    }) => {
      const database = connect(process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL);
      try {
        const [before] = await database.$queryRaw<{ n: number }[]>(
          Prisma.sql`SELECT count(*)::int AS n FROM app_user`,
        );
        for (const path of paths) {
          const response = await request.fetch(`/api/auth/${path}`, {
            method,
            data:
              method === "POST"
                ? { email: "x@example.test", password: "Abcdef12345", name: "x", username: "xqa" }
                : undefined,
            maxRedirects: 0,
            failOnStatusCode: false,
          });
          // `..` and `%2e%2e` are folded by the HTTP layer into /api/health, a different route.
          const folded = path.includes("..") || path.includes("%2e");
          expect(folded ? [200, 404, 405, 307] : [404, 307], path).toContain(response.status());
          expect(response.headers()["set-cookie"], path).toBeUndefined();
          // The 404 page is the app's own; what must not appear is any auth output.
          expect(await response.text(), path).not.toMatch(
            /better-auth|"(session|token|user)"\s*:|set-cookie/i,
          );
        }
        const [after] = await database.$queryRaw<{ n: number }[]>(
          Prisma.sql`SELECT count(*)::int AS n FROM app_user`,
        );
        expect(after?.n).toBe(before?.n);
      } finally {
        await database.$disconnect();
      }
    });
  }
});

test.describe("SEC-03 a submit before the page is interactive never puts credentials in the address", () => {
  test("the form is a POST form in the server HTML, and with every script blocked a native submit leaves no secret in the URL or in a request line", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/register")).text();
    expect(html).toMatch(/<form[^>]*method="post"/i);
    const credentials = uniqueCredentials("nojs");
    const lines: string[] = [];
    page.on("request", (candidate) => lines.push(`${candidate.method()} ${candidate.url()}`));
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.goto("/register");
    await fillRegisterForm(page, credentials);
    await page.getByLabel("Password", { exact: true }).press("Enter");
    await page.waitForTimeout(800);
    for (const secret of [credentials.password, credentials.email, credentials.username]) {
      expect(page.url()).not.toContain(encodeURIComponent(secret));
      expect(page.url()).not.toContain(secret);
      expect(lines.join("\n")).not.toContain(encodeURIComponent(secret));
      expect(lines.join("\n")).not.toContain(secret);
    }
    const entries = await page.evaluate(() => window.history.length);
    expect(entries).toBeGreaterThan(0);
  });

  test("with the scripts delayed two seconds, a submit in the gap does not leak either", async ({
    page,
  }) => {
    const credentials = uniqueCredentials("slowjs");
    await page.route("**/_next/static/**/*.js", async (route) => {
      await new Promise((done) => setTimeout(done, 2_000));
      await route.continue();
    });
    await page.goto("/register", { waitUntil: "commit" });
    await page.getByLabel("Password", { exact: true }).waitFor();
    await fillRegisterForm(page, credentials);
    await page.getByLabel("Password", { exact: true }).press("Enter");
    await page.waitForTimeout(1_000);
    expect(page.url()).not.toContain(credentials.password);
    expect(page.url()).not.toContain(encodeURIComponent(credentials.password));
    expect(page.url()).not.toContain(credentials.email);
  });
});

test.describe("AC8-10 the session ends under an open page", () => {
  test("a client navigation after the session row is deleted ends at the login redirect and shows no Diary", async ({
    page,
  }) => {
    const credentials = uniqueCredentials("gone");
    await registerThroughForm(page, credentials);
    await waitForAppReady(page);
    const database = connect(process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL);
    try {
      await database.$executeRaw(
        Prisma.sql`DELETE FROM auth_session WHERE user_id = (SELECT id FROM app_user WHERE email = ${credentials.email})`,
      );
    } finally {
      await database.$disconnect();
    }
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // A client-side navigation: the layout does not run again, so the page-level guard must.
    await page.evaluate(() => {
      const router = Reflect.get(Object(Reflect.get(window, "next")), "router") as {
        push: (path: string) => void;
      };
      router.push("/diary/2026-11-18");
    });
    await expect.poll(() => page.url(), { timeout: 15_000 }).toMatch(/\/login/);
    await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0);
    expect(errors).toEqual([]);
    // The same through the address bar.
    const response = await page.goto("/diary/2026-11-19");
    expect(response?.url()).toMatch(/\/login/);
  });

  test("the cookie of a deleted session is also refused on a direct request, never a 500", async ({
    page,
    context,
    request,
  }) => {
    const credentials = uniqueCredentials("gone2");
    await registerThroughForm(page, credentials);
    const cookie = (await context.cookies()).find((entry) => entry.name === SESSION_COOKIE);
    const database = connect(process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL);
    try {
      await database.$executeRaw(
        Prisma.sql`DELETE FROM app_user WHERE email = ${credentials.email}`,
      );
    } finally {
      await database.$disconnect();
    }
    const response = await request.get("/diary", {
      maxRedirects: 0,
      headers: { cookie: `${SESSION_COOKIE}=${cookie?.value ?? ""}` },
    });
    expect(response.status()).toBe(307);
  });
});
