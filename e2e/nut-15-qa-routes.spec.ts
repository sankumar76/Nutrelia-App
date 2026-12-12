import { expect, test, type APIResponse } from "@playwright/test";
import { COOKIE_NAME, COPY, HOSTILE_PATHS } from "../tests/acceptance/nut-15/ux-shell";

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
function mainText(html: string): string {
  const main = /<main[\s\S]*?<\/main>/.exec(html)?.[0] ?? "";
  return main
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
      expect(h1Of(html)).toBe(COPY.notFoundTitle);
      expect(titleOf(html)).toBe(COPY.notFoundDocumentTitle);
      expect(html).not.toContain(date === "%20" ? "/diary/ " : `/diary/${date}`);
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
    request,
  }) => {
    const texts: string[] = [];
    for (const path of ["/qa-missing-nut15", "/diary/not-a-date", "/diary/2026-11-18/extra"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      const html = await response.text();
      expect(html.match(/<main\b/g), `${path}: one main`).toHaveLength(1);
      expect(html.match(/<h1\b/g), `${path}: one h1`).toHaveLength(1);
      texts.push(mainText(html));
    }
    expect(new Set(texts).size).toBe(1);
    expect(texts[0]).not.toMatch(/404|not-a-date|qa-missing|extra/i);
  });
});

test.describe("AC5-06 hostile paths (SEC-05)", () => {
  for (const { label, path } of HOSTILE_PATHS) {
    test(`${label}: never 5xx, never echoed, headers intact, fast`, async ({ request }) => {
      const started = Date.now();
      const response = await request.get(path, { maxRedirects: 0, failOnStatusCode: false });
      const elapsed = Date.now() - started;
      const status = response.status();
      // A 404 is the target. Node or Next may refuse a malformed or oversized request line first
      // (400, 414, 431); any of those is acceptable. A 5xx or a 200 is not.
      expect([400, 404, 414, 431], `${label}: status ${String(status)}`).toContain(status);
      const body = await response.text();
      expect(body).not.toMatch(
        /alert\(1\)|<script>alert|passwd|Set-Cookie|SECRET|at \S+ \(|stack|ENOENT/i,
      );
      expect(body).not.toContain("x=1");
      expect(response.headers()["set-cookie"], `${label}: set-cookie`).toBeUndefined();
      if (status === 404) {
        expectSecurityHeaders(response, label);
        expect(h1Of(body)).toBe(COPY.notFoundTitle);
      }
      expect(elapsed, `${label}: ${String(elapsed)} ms`).toBeLessThan(1000);
    });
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
    const rsc = await request.get("/diary/2026-11-18?_rsc=qa", {
      headers: { RSC: "1" },
      maxRedirects: 0,
    });
    expect(rsc.status()).toBe(200);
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
        headers: { Cookie: `${COOKIE_NAME}=${value}` },
        failOnStatusCode: false,
      });
      // An 8 KB header may be refused by Node before the app sees it; never a 5xx.
      expect(response.status()).toBeLessThan(500);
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
      await request.get("/diary/2026-11-18", { headers: { Cookie: `${COOKIE_NAME}=false` } })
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
