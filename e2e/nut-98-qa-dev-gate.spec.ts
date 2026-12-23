import { request as httpRequest } from "node:http";
import { expect, test } from "@playwright/test";
import { devPagesAuthorization, E2E_DEV_PAGES_KEY } from "./support/dev-pages-key";
import { recentUtc } from "./support/outbox-db";
import { createScratch, type Scratch } from "./support/qa-nut13";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";

// QA e2e, NUT-98 AC-6 / C46 security smoke on a hosted server (APP_ENV=preview, key set), request-only,
// so it runs once on Chromium (architecture 9.2 tactic 2). Cases: docs/07-qa/NUT-98-test-cases.md
// AC6-06, AC6-07, AC6-10, AC6-11, AC6-12, AC6-15, AC6-19, X-03 and the SEC-03 probe from the security
// review (the image optimizer must not serve a /dev page). The developer's own spec
// (e2e/nut-98-dev-gate.spec.ts) starts a `ci` server; this one is the hosted case.

test.skip(({ browserName }) => browserName !== "chromium", "request-only: run once");

const BASE_PORT = "3500";
const SUBJECT_MARKER = "QA98_MAILBOX_SUBJECT_MARKER";
const WRONG_KEY = `${E2E_DEV_PAGES_KEY}-wrong`;

let server: VariantServer;
let scratch: Scratch | undefined;
let port: number;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  port = Number(variantPort(BASE_PORT));
  // DEF-044: under fullyParallel each worker runs this hook, and the other NUT-98 QA spec writes the same
  // table. A scratch database per worker (migrated, so the outbox starts empty) keeps the rows apart.
  scratch = await createScratch();
  server = await startVariantServer(String(port), {
    APP_ENV: "preview",
    DEV_PAGES_KEY: E2E_DEV_PAGES_KEY,
    DATABASE_URL: scratch.url,
    DATABASE_URL_UNPOOLED: scratch.url,
  });
  await scratch.seed([
    {
      to: "qa98@example.test",
      subject: SUBJECT_MARKER,
      text: "QA98_BODY_MARKER https://example.test/verify?t=QA98_LINK_MARKER",
      createdAt: recentUtc(0, 1),
    },
  ]);
});
test.afterAll(async () => {
  test.setTimeout(120_000);
  // On an engine the file skips, beforeAll never ran, so there is nothing to stop or drop.
  (server as VariantServer | undefined)?.stop();
  await scratch?.drop();
});

interface Raw {
  readonly status: number;
  readonly body: string;
  readonly headers: Record<string, string | string[] | undefined>;
}

/** One request with the target exactly as written (no URL normalisation), over node:http. */
function raw(
  target: string,
  options: { method?: string; headers?: Record<string, string> } = {},
): Promise<Raw> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        host: "localhost",
        port,
        path: target,
        method: options.method ?? "GET",
        headers: options.headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
            headers: res.headers,
          });
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

const MARKERS = [SUBJECT_MARKER, "QA98_BODY_MARKER", "QA98_LINK_MARKER", "qa98@example.test"];
const leaks = (body: string): string[] => MARKERS.filter((marker) => body.includes(marker));

test("AC6-07 spellings of /dev/outbox without credentials never return a page and never leak a mailbox marker", async () => {
  const targets = [
    "/dev/outbox",
    "/dev/outbox/",
    "/dev/outbox?x=1",
    "/dev/outbox#frag",
    "/DEV/outbox",
    "/Dev/Outbox",
    "/%64ev/outbox",
    "/%44EV/outbox",
    "//dev/outbox",
    "///dev/outbox",
    "/./dev/outbox",
    "/x/../dev/outbox",
    "/dev/./outbox",
    "/dev/../dev/outbox",
    "/dev%2Foutbox",
    "/dev%2foutbox",
    "/%2e/dev/outbox",
    "/dev/outbox%00",
    "/dev/outbox;x=1",
    "/dev/outbox.rsc",
    "/dev/outbox/index",
    "/dev/%ZZ",
    "/dev",
    "/dev/",
    "/dev/components",
  ];
  const table: string[] = [];
  for (const target of targets) {
    const answer = await raw(target);
    table.push(`${target} -> ${String(answer.status)}`);
    expect(answer.status, target).not.toBe(200);
    expect(leaks(answer.body), target).toEqual([]);
    expect(answer.body, target).not.toContain(E2E_DEV_PAGES_KEY);
  }
  test.info().annotations.push({ type: "path-table", description: table.join("; ") });
});

test("AC6-10 every method without credentials is refused the same way", async () => {
  for (const method of ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
    const answer = await raw("/dev/outbox", { method });
    expect(answer.status, method).toBe(401);
    expect(answer.body, method).toBe("");
  }
});

test("AC6-11 spoofed routing and bypass headers do not open the gate", async () => {
  const headers: Array<Record<string, string>> = [
    { "x-middleware-subrequest": "middleware" },
    {
      "x-middleware-subrequest":
        "src/middleware:src/middleware:src/middleware:src/middleware:src/middleware",
    },
    { "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy" },
    { "x-middleware-subrequest": "src/proxy:src/proxy:src/proxy:src/proxy:src/proxy" },
    { "x-forwarded-host": "localhost" },
    { "x-original-url": "/login" },
    { "x-rewrite-url": "/login" },
    { "x-forwarded-for": "127.0.0.1", "x-real-ip": "127.0.0.1" },
    { host: "localhost" },
    { "next-router-prefetch": "1", purpose: "prefetch" },
    { rsc: "1" },
    { "next-url": "/login" },
    { "x-nextjs-data": "1" },
    { "x-http-method-override": "OPTIONS" },
    { cookie: "session=anything; dev_pages=1" },
    { authorization: "Bearer anything" },
    { authorization: devPagesAuthorization(WRONG_KEY) },
  ];
  for (const set of headers) {
    const answer = await raw("/dev/outbox", { headers: set });
    expect(answer.status, JSON.stringify(set)).toBe(401);
    expect(leaks(answer.body), JSON.stringify(set)).toEqual([]);
  }
});

test("AC6-12 a header over 1 KiB is refused unread, even with the right key in it", async () => {
  const padded = `Basic ${Buffer.from(`${"u".repeat(900)}:${E2E_DEV_PAGES_KEY}`).toString("base64")}`;
  expect(padded.length).toBeGreaterThan(1024);
  expect((await raw("/dev/outbox", { headers: { authorization: padded } })).status).toBe(401);
  expect(
    (await raw("/dev/outbox", { headers: { authorization: devPagesAuthorization() } })).status,
  ).toBe(200);
});

test("AC6-19 repeated wrong keys do not lock the right key out and leave no cookie or state", async () => {
  for (let n = 0; n < 40; n += 1) {
    const answer = await raw("/dev/outbox", {
      headers: { authorization: devPagesAuthorization(`${WRONG_KEY}${String(n)}`) },
    });
    expect(answer.status).toBe(401);
    expect(answer.headers["set-cookie"]).toBeUndefined();
  }
  expect(
    (await raw("/dev/outbox", { headers: { authorization: devPagesAuthorization() } })).status,
  ).toBe(200);
});

test("AC6-15 the 401 is the same for every failure (nothing tells a wrong key from none) and carries the fixed security headers", async () => {
  const none = await raw("/dev/outbox");
  const wrong = await raw("/dev/outbox", {
    headers: { authorization: devPagesAuthorization(WRONG_KEY) },
  });
  const garbage = await raw("/dev/outbox", { headers: { authorization: "Basic ???" } });
  for (const answer of [wrong, garbage]) {
    expect(answer.status).toBe(none.status);
    expect(answer.body).toBe(none.body);
    expect(answer.headers["www-authenticate"]).toBe(none.headers["www-authenticate"]);
    expect(answer.headers["cache-control"]).toBe("no-store");
  }
  // C100 (architecture section 8, "Proxy order with the request ID"): the identity above stays on
  // status, body, WWW-Authenticate and Cache-Control. The request ID is the one header that is unique
  // per response by design (a fresh random UUID, derived from nothing in the request), so each answer
  // carries a well-formed one and the three differ.
  const ids = [none, wrong, garbage].map((answer) => String(answer.headers["x-request-id"]));
  for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9:_-]{8,128}$/);
  expect(new Set(ids).size).toBe(3);
  expect(none.headers["x-content-type-options"]).toBe("nosniff");
  expect(none.headers["content-security-policy"]).toMatch(/nonce-/);
  expect(none.headers["x-powered-by"]).toBeUndefined();
});

test("AC6-06 paths that are not /dev/* are not gated on a hosted server", async () => {
  for (const target of ["/api/live", "/login", "/developer", "/dev-tools", "/robots.txt"]) {
    expect((await raw(target)).status, target).not.toBe(401);
  }
});

test("SEC-03 the image optimizer does not serve a /dev page or leak the mailbox without the key", async () => {
  const targets = [
    "/_next/image?url=%2Fdev%2Foutbox&w=64&q=75",
    "/_next/image?url=/dev/outbox&w=64&q=75",
    "/_next/image?url=%2Fdev%2Fcomponents&w=64&q=75",
    "/_next/image?url=%2F%2564ev%2Foutbox&w=64&q=75",
    "/_next/image?url=http%3A%2F%2Flocalhost%3A" + String(port) + "%2Fdev%2Foutbox&w=64&q=75",
  ];
  const seen: string[] = [];
  for (const target of targets) {
    const answer = await raw(target);
    seen.push(`${target.slice(0, 40)} -> ${String(answer.status)}`);
    expect(answer.status, target).not.toBe(200);
    expect(leaks(answer.body), target).toEqual([]);
    expect(String(answer.headers["content-type"] ?? ""), target).not.toMatch(/text\/html/);
  }
  test.info().annotations.push({ type: "image-probe", description: seen.join("; ") });
});

test("AC6-06 with the right key the mailbox page is served, and only synthetic recent rows are on it", async () => {
  const answer = await raw("/dev/outbox", { headers: { authorization: devPagesAuthorization() } });
  expect(answer.status).toBe(200);
  expect(answer.body).toContain(SUBJECT_MARKER);
  expect(answer.headers["www-authenticate"]).toBeUndefined();
});
