import { expect, test, type APIResponse, type Page } from "@playwright/test";
import { settleAfterLoad } from "./support/app-ready";

/**
 * QA acceptance checks for AC-8 beyond the developer's `security-headers.spec.ts` (never edited by QA):
 * directive scan, nonce uniqueness under load, nonce use in the HTML, negative control, header
 * uniqueness, request shapes and same-origin network traffic. Test IDs refer to
 * docs/07-qa/NUT-11-test-cases.md.
 */

const MISSING_PATH = `/qa-missing-${Math.random().toString(36).slice(2, 10)}`;

function cspOf(response: APIResponse): string {
  return response.headers()["content-security-policy"] ?? "";
}

function directivesOf(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp.split(";").map((part) => {
      const [name = "", ...sources] = part.trim().split(/\s+/);
      return [name, sources];
    }),
  );
}

function nonceOf(response: APIResponse): string {
  const scriptSrc = directivesOf(cspOf(response))["script-src"] ?? [];
  const entry = scriptSrc.find((source) => source.startsWith("'nonce-"));
  expect(entry, "script-src carries a nonce").toBeDefined();
  return (entry ?? "").slice("'nonce-".length, -1);
}

test.describe("AC-8 extended: policy content", () => {
  test("AC8-01/02/03 the live CSP is strict, complete and free of third-party origins", async ({
    request,
  }) => {
    const directives = directivesOf(cspOf(await request.get("/")));

    expect(directives["script-src"]).toContain("'strict-dynamic'");
    expect(directives["script-src"]).not.toContain("'unsafe-inline'");
    expect(directives["script-src"]).not.toContain("'unsafe-eval'");
    expect(directives["default-src"]).toEqual(["'self'"]);
    expect(directives["object-src"]).toEqual(["'none'"]);
    expect(directives["base-uri"]).toEqual(["'self'"]);
    expect(directives["form-action"]).toEqual(["'self'"]);
    expect(directives["frame-ancestors"]).toEqual(["'none'"]);

    for (const [name, sources] of Object.entries(directives)) {
      for (const source of sources) {
        expect(source, `${name} source`).not.toMatch(/^(https?:|wss?:|\*)/);
        expect(source, `${name} source`).not.toContain("*");
      }
    }
  });

  test("AC8-04 HSTS lasts at least one year and covers subdomains; the referrer policy is strict", async ({
    request,
  }) => {
    for (const path of ["/", MISSING_PATH]) {
      const headers = (await request.get(path)).headers();
      const maxAge = Number(/max-age=(\d+)/.exec(headers["strict-transport-security"] ?? "")?.[1]);
      expect(maxAge).toBeGreaterThanOrEqual(31_536_000);
      expect(headers["strict-transport-security"]).toContain("includeSubDomains");
      expect([
        "no-referrer",
        "same-origin",
        "strict-origin",
        "strict-origin-when-cross-origin",
      ]).toContain(headers["referrer-policy"]);
    }
  });

  test("AC8-05 the 404 response leaks no stack trace or framework internals", async ({
    request,
  }) => {
    const response = await request.get(MISSING_PATH);
    expect(response.status()).toBe(404);
    const body = await response.text();
    expect(body).not.toMatch(
      /node_modules|webpack-internal|\.next\/server|at\s+\S+\s+\(.*:\d+:\d+\)/,
    );
    expect(body).not.toContain("Error:");
  });
});

test.describe("AC-8 extended: the nonce", () => {
  test("AC8-06 20 sequential and 20 parallel requests all get a distinct, long enough nonce", async ({
    request,
  }) => {
    const sequential: string[] = [];
    for (let index = 0; index < 20; index += 1) {
      sequential.push(nonceOf(await request.get("/")));
    }
    const parallel = await Promise.all(
      Array.from({ length: 20 }, async () => nonceOf(await request.get("/"))),
    );
    const all = [...sequential, ...parallel];
    expect(new Set(all).size).toBe(40);
    for (const nonce of all) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/=]+$/);
      expect(Buffer.from(nonce, "base64").length).toBeGreaterThanOrEqual(16);
    }
  });

  test("AC8-07 the nonce differs between / and a 404 and between two 404s", async ({ request }) => {
    const nonces = [
      nonceOf(await request.get("/")),
      nonceOf(await request.get(MISSING_PATH)),
      nonceOf(await request.get(MISSING_PATH)),
    ];
    expect(new Set(nonces).size).toBe(3);
  });

  test("AC8-08 every script tag in the HTML carries the nonce from the same response's header", async ({
    request,
  }) => {
    for (const path of ["/", MISSING_PATH]) {
      const response = await request.get(path);
      const nonce = nonceOf(response);
      const tags = (await response.text()).match(/<script\b[^>]*>/g) ?? [];
      expect(tags.length, `${path} has script tags`).toBeGreaterThan(0);
      for (const tag of tags) expect(tag, `${path}: ${tag}`).toContain(`nonce="${nonce}"`);
    }
  });

  test("AC8-11 the nonce is not echoed in a response header", async ({ request }) => {
    // A public page that renders: a guest's "/" now ends at /login, which is a 404 until NUT-18.
    const response = await request.get("/register");
    const nonce = nonceOf(response);
    for (const header of response.headersArray()) {
      if (header.name.toLowerCase() === "content-security-policy") continue;
      expect(header.value, `header ${header.name}`).not.toContain(nonce);
    }
    expect(response.headers()["x-nonce"]).toBeUndefined();
  });
});

/** Collects every request URL whose origin is not `origin`; data: and blob: URLs are not network traffic. */
function trackForeignRequests(page: Page, origin: string): string[] {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith("data:") && !url.startsWith("blob:") && new URL(url).origin !== origin) {
      foreign.push(url);
    }
  });
  return foreign;
}

/** Records every CSP violation event into `window.__qaViolations` before any page script runs. */
async function recordViolations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const store = window as unknown as { __qaViolations?: string[] };
    store.__qaViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      store.__qaViolations?.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
}

function violationsOf(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { __qaViolations?: string[] }).__qaViolations ?? [],
  );
}

test.describe("AC-8 extended: enforcement in a real browser", () => {
  test("AC8-09 no CSP violation is raised and the page scripts ran under the policy", async ({
    page,
  }) => {
    const consoleViolations: string[] = [];
    await recordViolations(page);
    page.on("console", (message) => {
      if (/refused to|content security policy/i.test(message.text()))
        consoleViolations.push(message.text());
    });

    await page.goto("/");
    const ready = await settleAfterLoad(page);

    expect(consoleViolations).toEqual([]);
    expect(await violationsOf(page)).toEqual([]);
    expect(ready, "the Next.js client booted and hydrated").toBe(true);
    // `window.next` is set by Next.js client code: proof the nonce-protected scripts executed.
    const clientBooted = await page.evaluate(
      () => (window as unknown as { next?: { version?: string } }).next?.version !== undefined,
    );
    expect(clientBooted).toBe(true);
  });

  test("AC8-10 negative control: an inline event handler is blocked and reported", async ({
    page,
  }) => {
    await recordViolations(page);
    await page.goto("/");

    const handlerRan = await page.evaluate(async () => {
      const image = document.createElement("img");
      image.setAttribute("onerror", "window.__qaHandlerRan = true");
      image.src = "about:blank#qa";
      document.body.append(image);
      await new Promise((resolve) => setTimeout(resolve, 300));
      return (window as unknown as { __qaHandlerRan?: boolean }).__qaHandlerRan === true;
    });

    expect(handlerRan).toBe(false);
    expect((await violationsOf(page)).some((entry) => entry.startsWith("script-src"))).toBe(true);
  });

  test("AC8-10 negative control: a parser-inserted inline script without the nonce is blocked", async ({
    page,
    baseURL,
  }) => {
    // Serve the real page and its real headers, with one extra inline script that has no nonce.
    await page.route("**/qa-injected", async (route) => {
      const response = await route.fetch({ url: `${baseURL ?? ""}/` });
      const body = (await response.text()).replace(
        "</body>",
        "<script>window.__qaParserRan = true;</script></body>",
      );
      await route.fulfill({ response, body });
    });
    await recordViolations(page);
    await page.goto("/qa-injected");
    const ready = await settleAfterLoad(page);

    const ran = await page.evaluate(
      () => (window as unknown as { __qaParserRan?: boolean }).__qaParserRan === true,
    );
    expect(ran).toBe(false);
    expect((await violationsOf(page)).some((entry) => entry.startsWith("script-src"))).toBe(true);
    expect(ready, "the Next.js client booted and hydrated").toBe(true);
  });

  test("AC8-10 observation: with strict-dynamic, a script created by trusted page code runs without a nonce", async ({
    page,
  }) => {
    // Documents the policy's design (nonce + strict-dynamic, as in the Next.js CSP guide): XSS that
    // can only inject markup is stopped, but code already running on the page can add scripts.
    await page.goto("/");
    const ran = await page.evaluate(async () => {
      const script = document.createElement("script");
      script.textContent = "window.__qaDynamicRan = true;";
      document.body.append(script);
      await new Promise((resolve) => setTimeout(resolve, 200));
      return (window as unknown as { __qaDynamicRan?: boolean }).__qaDynamicRan === true;
    });
    test.info().annotations.push({
      type: "observation",
      description: `script appended by page code ran without a nonce: ${String(ran)}`,
    });
  });

  test("AC8-13 every request made while loading / is same-origin (no third-party host)", async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL ?? "http://localhost").origin;
    const foreign = trackForeignRequests(page, origin);
    await page.goto("/");
    const ready = await settleAfterLoad(page);
    expect(foreign).toEqual([]);
    expect(ready, "the Next.js client booted and hydrated").toBe(true);
  });

  test("AC8-13b negative control: a third-party script added after the app booted is caught by the AC8-13 observation", async ({
    page,
    baseURL,
  }) => {
    // Proves the AC8-13 observation window reaches past hydration (C35 / D-023): trusted page code
    // adds a script about 300 ms after the Next.js client boots, which `strict-dynamic` lets load
    // from any host. The host is a reserved `.invalid` name and every foreign request is aborted
    // here, so nothing leaves the machine; the `request` event still fires for it.
    const origin = new URL(baseURL ?? "http://localhost").origin;
    const lateUrl = "https://qa-late-tracker.invalid/tag.js";
    await page.route(
      (url) => /^https?:$/.test(url.protocol) && url.origin !== origin,
      (route) => route.abort(),
    );
    await page.route("**/qa-late-script", async (route) => {
      // The real page and headers, plus one nonce'd script that waits for the boot and then adds the tag.
      const response = await route.fetch({ url: `${origin}/` });
      const injector = `<script nonce="${nonceOf(response)}">
        window.__qaLate = "pending";
        const timer = setInterval(() => {
          if (window.next && window.next.version !== undefined) {
            clearInterval(timer);
            setTimeout(() => {
              const tag = document.createElement("script");
              tag.src = ${JSON.stringify(lateUrl)};
              tag.onerror = () => { window.__qaLate = "failed"; };
              window.__qaLate = "added";
              document.body.append(tag);
            }, 300);
          }
        }, 5);
      </script>`;
      await route.fulfill({
        response,
        body: (await response.text()).replace("</body>", `${injector}</body>`),
      });
    });
    const foreign = trackForeignRequests(page, origin);
    await page.goto("/qa-late-script");
    const ready = await settleAfterLoad(page);

    expect(foreign).toContain(lateUrl);
    // Not vacuous: the page added the tag, and the aborted request failed, as designed.
    expect(
      await page.evaluate(() => (window as unknown as { __qaLate?: string }).__qaLate),
    ).toMatch(/^(added|failed)$/);
    expect(ready, "the Next.js client booted and hydrated").toBe(true);
  });
});

test.describe("AC-8 extended: header hygiene and request shapes", () => {
  test("AC8-11 each security header appears exactly once; no X-Powered-By", async ({ request }) => {
    const response = await request.get("/");
    const names = response.headersArray().map((header) => header.name.toLowerCase());
    for (const name of [
      "content-security-policy",
      "strict-transport-security",
      "x-content-type-options",
      "referrer-policy",
    ]) {
      expect(
        names.filter((candidate) => candidate === name),
        name,
      ).toHaveLength(1);
    }
    expect(names).not.toContain("x-powered-by");
    expect(names).not.toContain("content-security-policy-report-only");
    expect(names.filter((name) => name.startsWith("x-middleware"))).toEqual([]);
  });

  const SHAPES = [
    { label: "query string", path: "/?qa=1&x=%3Cscript%3E" },
    { label: "unknown path with trailing slash", path: `${MISSING_PATH}/` },
    { label: "encoded dot-dot", path: "/%2e%2e/" },
    { label: "metadata route without a file (robots.txt)", path: "/robots.txt" },
    { label: "very long path", path: `/${"a".repeat(2000)}` },
  ] as const;

  for (const { label, path } of SHAPES) {
    test(`AC8-12 ${label} still carries the enforced CSP and security headers`, async ({
      request,
    }) => {
      const response = await request.get(path);
      const headers = response.headers();
      expect(response.status(), "no 5xx").toBeLessThan(500);
      expect(headers["content-security-policy"] ?? "").toMatch(/script-src [^;]*'nonce-/);
      expect(headers["strict-transport-security"]).toBeDefined();
      expect(headers["x-content-type-options"]).toBe("nosniff");
    });
  }

  test("AC8-12 observation: the trailing-slash redirect (308) is issued before the proxy runs", async ({
    request,
  }) => {
    const response = await request.get(`${MISSING_PATH}/`, { maxRedirects: 0 });
    test.info().annotations.push({
      type: "observation",
      description: `status ${String(response.status())}; CSP present: ${String(
        response.headers()["content-security-policy"] !== undefined,
      )}; HSTS present: ${String(response.headers()["strict-transport-security"] !== undefined)}`,
    });
    expect([200, 307, 308, 404]).toContain(response.status());
  });

  test("AC8-12 HEAD / carries the same security headers as GET /", async ({ request }) => {
    const response = await request.head("/");
    expect(response.status()).toBe(200);
    expect(cspOf(response)).toMatch(/script-src [^;]*'nonce-/);
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("AC8-12 other methods on a page route do not bypass the headers", async ({ request }) => {
    for (const method of ["post", "put", "delete"] as const) {
      const response = await request[method]("/");
      expect(response.status(), method).toBeLessThan(500);
      expect(response.headers()["x-content-type-options"], method).toBe("nosniff");
    }
  });

  test("AC8-12 observation: static assets are excluded by the proxy matcher (documented, not asserted)", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    const source = /src="(\/_next\/static\/[^"]+\.js)"/.exec(html)?.[1];
    expect(source, "a static chunk is referenced from the page").toBeDefined();
    const asset = await request.get(source ?? "/");
    expect(asset.status()).toBe(200);
    test.info().annotations.push({
      type: "observation",
      description: `static asset CSP header present: ${String(
        asset.headers()["content-security-policy"] !== undefined,
      )}; nosniff: ${String(asset.headers()["x-content-type-options"])}`,
    });
  });
});
