import { expect, test, type APIResponse } from "@playwright/test";
import { settleAfterLoad } from "./support/app-ready";

const PAGES = [
  { name: "home page", path: "/", status: 200 },
  { name: "404 page", path: "/this-page-does-not-exist", status: 404 },
] as const;

function nonceOf(response: APIResponse): string {
  const csp = response.headers()["content-security-policy"] ?? "";
  const match = /script-src [^;]*'nonce-([^']+)'/.exec(csp);
  expect(match, "script-src carries a nonce").not.toBeNull();
  return match?.[1] ?? "";
}

test.describe("security headers (AC-8)", () => {
  for (const { name, path, status } of PAGES) {
    test(`AC-8: ${name} sends the enforced CSP and security headers`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(status);
      const headers = response.headers();

      const csp = headers["content-security-policy"] ?? "";
      expect(csp).toMatch(/script-src [^;]*'nonce-[^']+'/);
      expect(csp.match(/script-src [^;]*/)?.[0]).not.toContain("unsafe-inline");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toMatch(/https?:\/\//);
      expect(headers["content-security-policy-report-only"]).toBeUndefined();

      expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+/);
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
    });

    test(`AC-8: ${name} renders without CSP violations`, async ({ page }) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (/content security policy/i.test(message.text())) problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(error.message));

      await page.goto(path);
      const ready = await settleAfterLoad(page);
      expect(problems).toEqual([]);
      expect(ready, "the Next.js client booted and hydrated").toBe(true);
    });
  }

  // The static headers come from next.config.ts, so they are also on responses the proxy skips,
  // such as a built asset under /_next/static (SEC-01 / B10). Next.js issues the trailing-slash 308
  // before it applies `headers()`; that redirect has no body, so it is a documented gap (Dev Record).
  test("AC-8: a static asset carries the static security headers", async ({ request }) => {
    const html = await (await request.get("/")).text();
    const assetPath = /\/_next\/static\/[^"']+\.js/.exec(html)?.[0];
    expect(assetPath, "the home page links a built script").toBeDefined();

    const response = await request.get(assetPath ?? "");
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+/);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
  });

  test("AC-8: every request gets a different nonce, also on a 404", async ({ request }) => {
    const nonces = new Set<string>();
    for (const { path } of PAGES) {
      nonces.add(nonceOf(await request.get(path)));
      nonces.add(nonceOf(await request.get(path)));
    }
    expect(nonces.size).toBe(4);
  });

  test("AC-8: the nonce in the header is applied to the page's inline scripts", async ({
    request,
  }) => {
    const response = await request.get("/");
    const nonce = nonceOf(response);
    const html = await response.text();
    expect(html).toContain(`nonce="${nonce}"`);
  });
});
