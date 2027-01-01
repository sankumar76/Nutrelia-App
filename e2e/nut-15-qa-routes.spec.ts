import { expect, test, type APIResponse } from "@playwright/test";
import { COOKIE_NAME, COPY, HOSTILE_PATHS } from "../tests/acceptance/nut-15/ux-shell";
import { cookieWithSession } from "./support/auth";

// NUT-15 QA: routes, redirects, not-found and hostile input (AC4-10..19, AC5-01..07, AC9-05, X-08),
// answered by the production build over HTTP. Request-level checks: one engine is enough, so they
// run once (the browser projects add nothing to a header or a status).

test.skip(({ browserName }) => browserName !== "chromium", "request-level, engine independent");

const IST_OFFSET_MS = 19_800_000;
const istToday = (): string => new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);

const SECURITY_HEADERS = [
  "strict-transport-security",
  "x-content-type-options",
  "x-frame-options",
  "referrer-policy",
  "permissions-policy",
] as const;

function expectSecurityHeaders(response: APIResponse, label: string): void {
  const headers = response.headers();
  for (const name of SECURITY_HEADERS) expect(headers[name], `${label}: ${name}`).toBeTruthy();
  expect(headers["content-security-policy"], `${label}: CSP`).toMatch(/'nonce-[^']+'/);
  expect(headers["x-powered-by"], `${label}: x-powered-by`).toBeUndefined();
  expect(headers["x-nonce"], `${label}: x-nonce leaked`).toBeUndefined();
}

function titleOf(html: string): string {
  return /<title[^>]*>([^<]*)<\/title>/.exec(html)?.[1] ?? "";
}
function h1Of(html: string): string {
  return /<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1] ?? "";
}
/** The text a reader gets from the server HTML: no scripts, styles or tags. */
function visibleText(html: string): string {
  return html
    .replaceAll(/<(script|style)[\s\S]*?<\/\1>/g, " ")
    .replaceAll(/<[^>]*>/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
}

test.describe("AC4-10 / AC4-11 / AC4-13 the redirect to today's Diary", () => {
  for (const path of ["/", "/diary"]) {
    test(`GET ${path} answers 307 to today's Diary with the full header set`, async ({
      request,
    }) => {
      const before = istToday();
      const response = await request.get(path, { maxRedirects: 0 });
      const after = istToday();
      expect(response.status()).toBe(307);
      const location = response.headers()["location"] ?? "";
      expect(location).toMatch(/^(?:https?:\/\/[^/]+)?\/diary\/\d{4}-\d{2}-\d{2}$/);
      const day = location.slice(-10);
      expect([before, after]).toContain(day);
      const cacheControl = response.headers()["cache-control"] ?? "";
      expect(cacheControl).not.toMatch(/public|s-maxage|immutable|max-age=[1-9]/);
      expectSecurityHeaders(response, `redirect ${path}`);
    });
  }

  test("the redirect target is reached in one hop and renders 200", async ({ request }) => {
    const first = await request.get("/", { maxRedirects: 0 });
    const target = first.headers()["location"] ?? "";
    const second = await request.get(target, { maxRedirects: 0 });
    expect(second.status()).toBe(200);
  });

  test("a query string, an open-redirect attempt or a reflected script never reaches Location", async ({
    request,
  }) => {
    for (const path of [
      "/?next=//evil.example",
      "/?redirect=https://evil.example",
      "/diary?x=%3Cscript%3E",
      "/diary?date=2020-01-01",
    ]) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(307);
      const location = response.headers()["location"] ?? "";
      expect(location, path).toMatch(/\/diary\/\d{4}-\d{2}-\d{2}$/);
      expect(location, path).not.toMatch(/evil|script|\?|2020-01-01/);
    }
  });
});

test.describe("AC5-01 / AC5-07 bad dates answer a real 404 with the fixed title", () => {
  const bad = [
    "not-a-date",
    "2026-13-45",
    "2026-02-29",
    "0000-01-01",
    "10000-01-01",
    "0001-02-29",
    "2026-04-31",
    "2026-1-5",
    "20261118",
    "%20",
    "2026-11-18x",
  ];
  for (const date of bad) {
    test(`/diary/${date} is 404 and says "${COPY.notFoundTitle}"`, async ({ request }) => {
      const response = await request.get(`/diary/${date}`);
      expect(response.status()).toBe(404);
      const html = await response.text();
      expect(titleOf(html)).toBe(COPY.notFoundDocumentTitle);
      expect(visibleText(html)).not.toContain(date === "%20" ? "/diary/ " : `/diary/${date}`);
      expectSecurityHeaders(response, `404 ${date}`);
    });
  }

  for (const date of ["2024-02-29", "0001-01-01", "9999-12-31", "2028-02-29", "1900-01-01"]) {
    test(`/diary/${date} is a real date and answers 200`, async ({ request }) => {
      const response = await request.get(`/diary/${date}`);
      expect(response.status()).toBe(200);
      expect(titleOf(await response.text())).toMatch(
        /^Diary: \d{1,2} [A-Z][a-z]{2} \d{1,4} \| Nutrelia$/,
      );
    });
  }

  test("the Diary title and H1 follow the date table (AC4-14, AC7-10)", async ({ request }) => {
    const table: readonly (readonly [string, string])[] = [
      ["2026-11-18", "18 Nov 2026"],
      ["2026-09-30", "30 Sep 2026"],
      ["2026-09-05", "5 Sep 2026"],
      ["2028-02-29", "29 Feb 2028"],
    ];
    for (const [date, text] of table) {
      const html = await (await request.get(`/diary/${date}`)).text();
      expect(h1Of(html)).toBe(text);
      expect(titleOf(html)).toBe(`Diary: ${text} | Nutrelia`);
    }
  });

  test("the not-found titles never contain the request or 'undefined'", async ({ request }) => {
    for (const path of ["/diary/not-a-date", "/diary/2026-13-45", "/qa-missing-nut15"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      const title = titleOf(await response.text());
      expect(title).toBe(COPY.notFoundDocumentTitle);
    }
  });
});

test.describe("AC5-04 every unknown target looks alike", () => {
  test("main text is identical for an unmatched route, a bad date and an extra segment", async ({
    page,
  }) => {
    const texts: string[] = [];
    for (const path of ["/qa-missing-nut15", "/diary/not-a-date", "/diary/2026-11-18/extra"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.locator("main"), `${path}: one main`).toHaveCount(1);
      await expect(page.locator("h1"), `${path}: one h1`).toHaveCount(1);
      texts.push((await page.locator("main").innerText()).replaceAll(/\s+/g, " ").trim());
    }
    expect(new Set(texts).size).toBe(1);
    expect(texts[0]).not.toMatch(/404|not-a-date|qa-missing|extra/i);
  });
});

// DEF-011 (fixed by NUT-153 AC-9): for a bad date the server HTML had no body at all (an empty
// shell; the page appeared only after the scripts ran). An unmatched route always had it.
test.describe("AC5-02 the not-found content is in the server HTML", () => {
  for (const path of [
    "/qa-missing-nut15",
    "/diary/2026-11-18/extra",
    "/diary/not-a-date",
    "/diary/2026-13-45",
    "/diary/2026-02-29",
  ]) {
    test(`${path}: one main and the H1 "${COPY.notFoundTitle}" without running scripts`, async ({
      request,
    }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
      const html = await response.text();
      expect(h1Of(html)).toBe(COPY.notFoundTitle);
      expect(html.match(/<main\b/g)).toHaveLength(1);
      expect(html).not.toContain("__next_error__");
    });
  }

  for (const [form, headers] of [
    ["RSC", { RSC: "1" }],
    ["prefetch", { RSC: "1", "Next-Router-Prefetch": "1" }],
  ] as const) {
    test(`a bad date answers 404 to a ${form} request, a real date 200`, async ({ request }) => {
      expect((await request.get("/diary/not-a-date", { headers })).status()).toBe(404);
      expect((await request.get("/diary/2026-11-18", { headers })).status()).toBe(200);
    });
  }
});

// Paths whose percent-encoding cannot be decoded, on /diary and on other routes; the route-agnostic
// proxy guard rewrites them to the normal 404.
const MALFORMED_ENCODING: ReadonlySet<string> = new Set([
  "lone percent",
  "bad utf-8",
  "root lone percent",
  "other route bad utf-8",
]);

test.describe("AC5-06 hostile paths (SEC-05)", () => {
  for (const { label, path } of HOSTILE_PATHS) {
    test(`${label}: never 5xx, never echoed, headers intact, fast`, async ({ request }) => {
      // DEF-009 (NUT-82, #50) is fixed (5a160ec): the proxy rewrites a malformed percent-encoding
      // under /diary to the normal 404, so "lone percent" and "bad utf-8" are plain tests.
      const started = Date.now();
      const response = await request
        .get(path, { maxRedirects: 0, failOnStatusCode: false })
        .catch((error: unknown) => {
          // Node refuses a request line past its 16 KiB header limit by closing the connection.
          if (label === "100 KB" && /ECONNRESET|socket hang up/.test(String(error))) return null;
          throw error;
        });
      if (response === null) return;
      const elapsed = Date.now() - started;
      const status = response.status();
      // A 404 is the target. Node or Next may refuse an oversized request line first (414, 431),
      // so those and 400 are acceptable for the other paths. A 5xx or a 200 is not. A malformed
      // percent-encoding is answered by the proxy (DEF-009 fix), so it must be exactly 404 (QLT-15).
      const accepted = MALFORMED_ENCODING.has(label) ? [404] : [400, 404, 414, 431];
      expect(accepted, `${label}: status ${String(status)}`).toContain(status);
      const body = await response.text();
      // Next.js repeats the path segment in its router state, inside a nonce-carrying script and
      // JSON-escaped; nothing may reach the page as markup or as visible text.
      expect(body).not.toMatch(/<script>alert|<img|onerror=/i);
      expect(visibleText(body)).not.toMatch(
        /alert\(1\)|passwd|Set-Cookie|SECRET|at \S+ \(|stack|ENOENT|x=1/i,
      );
      expect(response.headers()["set-cookie"], `${label}: set-cookie`).toBeUndefined();
      if (status === 404) expectSecurityHeaders(response, label);
      expect(elapsed, `${label}: ${String(elapsed)} ms`).toBeLessThan(1000);
    });
  }
});

// SEC-08, SEC-09: a prefetch request must not skip the guard for a malformed percent-encoding, and
// the guard covers every route, not only /diary. Next.js treats `Next-Router-Prefetch: 1` and
// `Purpose: prefetch` as prefetches, and a proxy matcher that excluded them would leave the DEF-009
// 500 reachable.
test.describe("AC5-06 malformed percent-encoding: prefetch headers, any route (SEC-08, SEC-09)", () => {
  const REQUEST_HEADERS: readonly {
    readonly label: string;
    readonly headers: Record<string, string>;
  }[] = [
    { label: "no extra header", headers: {} },
    { label: "Next-Router-Prefetch: 1", headers: { "Next-Router-Prefetch": "1" } },
    { label: "Purpose: prefetch", headers: { Purpose: "prefetch" } },
  ];
  const MALFORMED_PATHS = HOSTILE_PATHS.filter(({ label }) => MALFORMED_ENCODING.has(label));
  for (const { label: pathLabel, path } of MALFORMED_PATHS) {
    for (const { label, headers } of REQUEST_HEADERS) {
      test(`${pathLabel} with ${label}: exactly 404, headers intact, nothing echoed`, async ({
        request,
      }) => {
        const response = await request.get(path, {
          headers,
          maxRedirects: 0,
          failOnStatusCode: false,
        });
        expect(response.status(), `${pathLabel} / ${label}`).toBe(404);
        expectSecurityHeaders(response, `${pathLabel} / ${label}`);
        expect(response.headers()["set-cookie"]).toBeUndefined();
        expect(visibleText(await response.text())).not.toMatch(/at \S+ \(|stack|ENOENT/i);
      });
    }
  }
});

test.describe("AC4-19 URL variants", () => {
  test("trailing slash uses the canonical form, case-sensitive paths 404", async ({ request }) => {
    const slash = await request.get("/diary/2026-11-18/", { maxRedirects: 0 });
    expect([301, 308]).toContain(slash.status());
    expect(slash.headers()["location"] ?? "").toMatch(/\/diary\/2026-11-18$/);
    for (const path of ["/Diary", "/DIARY", "/diary/2026-11-18/extra"]) {
      expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    }
    const withQuery = await request.get("/diary/2026-11-18?foo=bar");
    expect(withQuery.status()).toBe(200);
    expect(h1Of(await withQuery.text())).toBe("18 Nov 2026");
  });
});

test.describe("X-08 headers on every response type", () => {
  test("the RSC payload request and the 404 carry the header set and a fresh nonce", async ({
    request,
  }) => {
    // Next.js answers a bare RSC request with a 307 to the same path plus "?_rsc", then 200.
    const rsc = await request.get("/diary/2026-11-18?_rsc", {
      headers: { RSC: "1" },
      maxRedirects: 0,
    });
    expect([200, 307]).toContain(rsc.status());
    expectSecurityHeaders(rsc, "rsc");
    const first = await request.get("/qa-missing-nut15");
    const second = await request.get("/qa-missing-nut15");
    const nonce = (response: APIResponse): string =>
      /'nonce-([^']+)'/.exec(response.headers()["content-security-policy"] ?? "")?.[1] ?? "";
    expect(nonce(first)).not.toBe("");
    expect(nonce(first)).not.toBe(nonce(second));
  });

  test("dynamic pages are never publicly cacheable", async ({ request }) => {
    for (const path of ["/diary/2026-11-18", "/qa-missing-nut15"]) {
      const cacheControl = (await request.get(path)).headers()["cache-control"] ?? "";
      expect(cacheControl, path).not.toMatch(/public|s-maxage/);
    }
  });
});

test.describe("AC9-05 hostile cookie values (negative)", () => {
  const values = [
    "",
    "banana",
    "1",
    "TRUE",
    "False",
    "true;false",
    "x".repeat(8_000),
    '"><script>qa</script>',
    "caf%C3%A9",
  ];
  for (const value of values) {
    test(`${COOKIE_NAME}=${value.slice(0, 20)} renders the default and is never echoed`, async ({
      request,
    }) => {
      const response = await request.get("/diary/2026-11-18", {
        headers: { Cookie: cookieWithSession(`${COOKIE_NAME}=${value}`) },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      // An 8 KB header may be refused by Node before the app sees it: never a 5xx, and never a
      // redirect to /login, which would mean the hostile value cost the session. Every other value
      // must reach the page and pass the content checks below (none may be skipped silently).
      expect(response.status()).toBeLessThan(500);
      if (value.length < 8_000) expect(response.status()).toBe(200);
      else expect(response.headers()["location"] ?? "").not.toContain("/login");
      if (response.status() === 200) {
        const html = await response.text();
        expect(html).not.toContain("<script>qa");
        if (value.length > 3) expect(html).not.toContain(value);
        expect(html).toContain('data-nav-desktop="expanded"');
      }
    });
  }

  test("only the exact string 'false' collapses the menu", async ({ request }) => {
    const html = await (
      await request.get("/diary/2026-11-18", {
        headers: { Cookie: cookieWithSession(`${COOKIE_NAME}=false`) },
      })
    ).text();
    expect(html).toContain('data-nav-desktop="collapsed"');
    const noCookie = await (await request.get("/diary/2026-11-18")).text();
    expect(noCookie).toContain('data-nav-desktop="expanded"');
  });

  test("loading the Diary sets no cookie at all (AC9-02, AC9-11)", async ({ request }) => {
    for (const path of ["/diary/2026-11-18", "/qa-missing-nut15", "/diary/not-a-date"]) {
      const response = await request.get(path);
      expect(response.headers()["set-cookie"], path).toBeUndefined();
    }
  });
});
