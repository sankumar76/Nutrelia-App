import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createConnection } from "node:net";
import { expect, test, type Page } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import { devPagesHeaders } from "./support/dev-pages-key";
import { recentUtc, shownUtc } from "./support/outbox-db";
import { bootUntilExit, type RunningServer, type ServerEnv } from "./support/next-server";
import { FAKE_KEY, FROM, createScratch, freePort, type Scratch } from "./support/qa-nut13";

// NUT-13 QA acceptance for the gate, the environment combinations and the boot refusals (design
// decision table D1..D7, AC4-11, AC4-13, AC4-14, AC5-01..AC5-08, AC7-08, AC9-03..AC9-10, AC2-08,
// AC7-10). Server processes, not pages: Chromium project only. Needs `npm run build`.

test.skip(({ browserName }) => browserName !== "chromium");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const SENTINEL_ROW = "SENTINEL_ROW_BODY_9a31";
const SENTINEL_ADDR = "sentinel.row@example.test";
const RESEND: ServerEnv = { EMAIL_TRANSPORT: "resend", RESEND_API_KEY: FAKE_KEY, EMAIL_FROM: FROM };

let scratch: Scratch;

test.beforeAll(async () => {
  test.setTimeout(180_000);
  for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    expect(
      existsSync(resolve(process.cwd(), name)),
      `AC9-09: ${name} must not exist for this spec`,
    ).toBe(false);
  }
  scratch = await createScratch();
  await scratch.seed([{ to: SENTINEL_ADDR, subject: "Hidden subject", text: SENTINEL_ROW }]);
});
test.afterAll(async ({ browserName }) => {
  test.setTimeout(120_000);
  // Non-Chromium projects skip the whole file, so beforeAll never created a scratch database.
  if (browserName === "chromium") await scratch.drop();
});

async function visible(server: RunningServer, path: string, page: Page) {
  await page.goto(`${server.baseURL}${path}`);
  await waitForAppReady(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return {
    title: await page.title(),
    h1: await page.getByRole("heading", { level: 1 }).innerText(),
    text: await page.locator("body").innerText(),
  };
}

const CLOSED: readonly [string, ServerEnv][] = [
  ["D4 resend on local", { ...RESEND, APP_ENV: "local" }],
  ["D5 resend on ci", { ...RESEND, APP_ENV: "ci" }],
];

for (const [name, env] of CLOSED) {
  test.describe(`${name}: the gate is closed`, () => {
    let server: RunningServer;
    test.beforeAll(async () => {
      test.setTimeout(120_000);
      server = await scratch.server(env);
    });
    test.afterAll(async () => {
      await server.stop();
    });

    test("AC5-01 404 on the FIRST response, indistinguishable from an unknown URL, no redirect, no outbox header, no leak", async ({
      request,
      page,
    }) => {
      const mailbox = await request.get(`${server.baseURL}/dev/outbox`, { maxRedirects: 0 });
      const unknown = await request.get(`${server.baseURL}/qa-no-such-page`, { maxRedirects: 0 });
      expect(mailbox.status()).toBe(404);
      expect(unknown.status()).toBe(404);
      expect(mailbox.headers()["content-type"]).toBe(unknown.headers()["content-type"]);
      expect(mailbox.headers()["location"]).toBeUndefined();
      const names = Object.keys(mailbox.headers());
      expect(names.filter((n) => /outbox|x-nonce/i.test(n))).toEqual([]);
      // Headers other than the per-request ones are the same set for both responses. A closed page is
      // rewritten to the unknown path (NUT-153 AC-9), so its answer may carry `x-middleware-rewrite`:
      // an accepted Info residual, as for DEF-009 (architecture section 8 "Closed pages").
      const strip = (h: Record<string, string>) =>
        Object.keys(h)
          .filter(
            (k) =>
              ![
                "date",
                "etag",
                "content-length",
                "content-security-policy",
                "link",
                "x-nextjs-cache",
                "x-middleware-rewrite",
              ].includes(k),
          )
          .sort();
      expect(strip(mailbox.headers())).toEqual(strip(unknown.headers()));
      const body = await mailbox.text();
      for (const leak of [
        SENTINEL_ROW,
        SENTINEL_ADDR,
        "Test mailbox",
        "No messages yet",
        "Messages the app sent",
      ])
        expect(body).not.toContain(leak);
      expect(await visible(server, "/dev/outbox", page)).toEqual(
        await visible(server, "/qa-no-such-page", page),
      );
      // #49 evidence: what a visitor without JavaScript receives for each (recorded, not asserted).
      console.info(
        `#49 ${name}: raw 404 bodies, mailbox ${String(body.length)} bytes vs unknown ${String((await unknown.text()).length)} bytes; shell marker ${String(body.includes("__next_error__"))}`,
      );
    });

    test("AC5-02 / AC5-06 variants and request data cannot open it; each behaves like the same variant of an unknown URL", async ({
      request,
    }) => {
      const headers = {
        "x-app-env": "preview",
        "x-vercel-env": "preview",
        "x-forwarded-host": "preview.example.test",
        cookie: "APP_ENV=preview; EMAIL_TRANSPORT=outbox",
      };
      const variants = [
        "/dev/outbox/",
        "/dev/outbox/x",
        "/dev/outbox?x=1",
        "/dev/outbox?env=preview",
        "/dev/outbox.json",
        "/DEV/OUTBOX",
        "/dev//outbox",
        "/dev/outbox?_rsc=abc",
      ];
      for (const path of variants) {
        const first = await request.get(`${server.baseURL}${path}`, { maxRedirects: 0, headers });
        expect([308, 404], path).toContain(first.status());
        const settled = await request.get(`${server.baseURL}${path}`, { headers });
        expect(settled.status(), path).toBe(404);
        const text = await settled.text();
        expect(text, path).not.toContain(SENTINEL_ROW);
        expect(text, path).not.toContain("Test mailbox");
      }
      // The RSC (flight) form: the closed route must answer like the same request for an unknown URL.
      const rsc = await request.get(`${server.baseURL}/dev/outbox`, {
        headers: { RSC: "1", ...headers },
      });
      const rscUnknown = await request.get(`${server.baseURL}/qa-no-such-page`, {
        headers: { RSC: "1", ...headers },
      });
      const rscBody = await rsc.text();
      const rscUnknownBody = await rscUnknown.text();
      console.info(
        `AC5-02 RSC: outbox ${String(rsc.status())} (${String(rscBody.length)} bytes) vs unknown ${String(rscUnknown.status())} (${String(rscUnknownBody.length)} bytes); outbox head: ${rscBody.slice(0, 160).replaceAll("\n", " ")}`,
      );
      console.info(
        `AC5-02 RSC body (outbox, first 700 chars): ${rscBody.slice(0, 700).replaceAll("\n", " | ")}`,
      );
      console.info(
        `AC5-02 RSC body (unknown, first 400 chars): ${rscUnknownBody.slice(0, 400).replaceAll("\n", " | ")}`,
      );
      for (const leak of [SENTINEL_ROW, SENTINEL_ADDR, "Test mailbox", "No messages yet"]) {
        expect(rscBody, "RSC body").not.toContain(leak);
      }
      const head = await request.head(`${server.baseURL}/dev/outbox`, { maxRedirects: 0 });
      expect(head.status(), "HEAD").not.toBe(200);
      const options = await request.fetch(`${server.baseURL}/dev/outbox`, {
        method: "OPTIONS",
        maxRedirects: 0,
      });
      expect(options.status(), "OPTIONS").not.toBe(200);
      const post = await request.post(`${server.baseURL}/dev/outbox`, {
        headers: { "next-action": "00", "content-type": "text/plain" },
        data: "[]",
        maxRedirects: 0,
      });
      expect(post.status()).not.toBe(200);
      expect(await post.text()).not.toContain(SENTINEL_ROW);
    });

    // DEF-016 (fixed by NUT-153 AC-9): a flight (RSC) request for the closed route was answered 200
    // where an unknown URL gets 404. Every form of the request answers 404 now.
    for (const [form, headers] of [
      ["document", {}],
      ["RSC", { RSC: "1" }],
      ["prefetch", { RSC: "1", "Next-Router-Prefetch": "1" }],
    ] as const) {
      test(`AC5-02 the ${form} form answers with the same status as an unknown URL (DEF-016)`, async ({
        request,
      }) => {
        const closed = await request.get(`${server.baseURL}/dev/outbox`, { headers });
        const unknown = await request.get(`${server.baseURL}/qa-no-such-page`, { headers });
        expect(unknown.status()).toBe(404);
        expect(closed.status()).toBe(404);
        const body = await closed.text();
        for (const leak of [SENTINEL_ROW, SENTINEL_ADDR, "Test mailbox", "No messages yet"]) {
          expect(body).not.toContain(leak);
        }
      });
    }

    // The closed page's server HTML is the not-found page an unknown URL gets, not an empty shell.
    test("AC5-02 the closed document holds the not-found content in its server HTML (NUT-153)", async ({
      request,
    }) => {
      const html = await (await request.get(`${server.baseURL}/dev/outbox`)).text();
      expect(html.match(/<main\b/g)).toHaveLength(1);
      expect(/<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1]).toBe("We could not find that page");
      expect(html).toMatch(/<meta name="robots" content="noindex"/);
      expect(html).not.toContain("__next_error__");
    });

    test("AC5-04 existing rows stay hidden: no page, RSC payload or asset carries a sentinel", async ({
      request,
      page,
    }) => {
      const probes = ["/dev/outbox", "/", "/dev/components", "/qa-no-such-page", "/api/live"];
      for (const path of probes) {
        const r = await request.get(`${server.baseURL}${path}`);
        const text = await r.text();
        expect(text, path).not.toContain(SENTINEL_ROW);
        expect(text, path).not.toContain(SENTINEL_ADDR);
      }
      const assets = new Set<string>();
      page.on("response", (res) => {
        if (res.url().includes("/_next/")) assets.add(res.url());
      });
      await page.goto(`${server.baseURL}/dev/outbox`);
      await waitForAppReady(page);
      for (const asset of assets) {
        const text = await (await request.get(asset)).text();
        expect(text, asset).not.toContain(SENTINEL_ROW);
      }
    });

    test("AC5-07 two different gates: /dev/components is open here while /dev/outbox is closed", async ({
      request,
    }) => {
      expect((await request.get(`${server.baseURL}/dev/components`)).status()).toBe(200);
      expect((await request.get(`${server.baseURL}/dev/outbox`)).status()).toBe(404);
    });
  });
}

test.describe("AC5-05 / AC4-13 database unreachable", () => {
  const dead = (url: string): ServerEnv => ({
    DATABASE_URL: url.replace(/:\d+\//, ":1/"),
    DATABASE_URL_UNPOOLED: url.replace(/:\d+\//, ":1/"),
  });

  test("AC5-05 closed gate answers 404 at once without touching the database", async ({
    request,
  }) => {
    const server = await scratch.server({ ...RESEND, APP_ENV: "ci", ...dead(scratch.url) });
    const started = Date.now();
    const r = await request.get(`${server.baseURL}/dev/outbox`);
    expect(r.status()).toBe(404);
    expect(Date.now() - started).toBeLessThan(3_000);
    await server.stop();
  });

  test("AC4-13 open gate with the database down: a generic error, no connection detail, within 8 s", async ({
    request,
  }) => {
    const server = await scratch.server({
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "outbox",
      ...dead(scratch.url),
    });
    const started = Date.now();
    const r = await request.get(`${server.baseURL}/dev/outbox`);
    const elapsed = Date.now() - started;
    const body = await r.text();
    console.info(`AC4-13 db down: status ${String(r.status())} in ${String(elapsed)} ms`);
    expect(r.status()).toBeGreaterThanOrEqual(500);
    expect(elapsed).toBeLessThan(8_000);
    for (const leak of [
      "P1001",
      "ECONNREFUSED",
      "localhost:1",
      "nutrelia_local_only",
      "postgresql://",
      "at async",
      "node_modules",
    ])
      expect(body).not.toContain(leak);
    await server.stop();
  });
});

const OPEN: readonly [string, ServerEnv][] = [
  ["D1 outbox on local", { APP_ENV: "local", EMAIL_TRANSPORT: "outbox" }],
  ["D3 outbox on preview", { APP_ENV: "preview", EMAIL_TRANSPORT: "outbox" }],
  ["D6 resend on preview", { ...RESEND, APP_ENV: "preview" }],
];

for (const [name, env] of OPEN) {
  test(`AC4-11 / AC5-07 ${name}: the gate is open, the same page, /dev/components also open`, async ({
    page,
    request,
  }) => {
    const server = await scratch.server(env);
    // A preview server answers /dev/* only with the developer pages key (NUT-98 AC-6), which the
    // helper filled in; the assertions below are the original ones.
    const auth = env["APP_ENV"] === "preview" ? devPagesHeaders() : {};
    await page.context().setExtraHTTPHeaders(auth);
    try {
      const response = await page.goto(`${server.baseURL}/dev/outbox`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test mailbox");
      await expect(page.getByText(SENTINEL_ROW)).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      expect(
        (await request.get(`${server.baseURL}/dev/components`, { headers: auth })).status(),
      ).toBe(200);
      if (env["EMAIL_TRANSPORT"] === "resend") {
        // SEC: the key and the sender never reach the browser.
        const html = await (
          await request.get(`${server.baseURL}/dev/outbox`, { headers: auth })
        ).text();
        expect(html).not.toContain(FAKE_KEY);
        expect(html).not.toContain("noreply@example.test");
      }
    } finally {
      await server.stop();
    }
  });
}

test("AC4-14 the displayed time is the same instant text under TZ=UTC and TZ=Asia/Kolkata, no hydration warning", async ({
  page,
}) => {
  await scratch.clear();
  // Dated relative to now: the mailbox lists only the last 7 days (NUT-98 AC-3).
  const zoneAt = recentUtc(1, 23, 30);
  await scratch.seed([
    {
      to: "tz@example.test",
      subject: "Zone",
      text: "b",
      createdAt: zoneAt,
    },
  ]);
  const texts: string[] = [];
  const problems: string[] = [];
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !/favicon/i.test(m.text()))
      problems.push(m.text());
  });
  for (const TZ of ["UTC", "Asia/Kolkata", "America/Los_Angeles"]) {
    const server = await scratch.server({ APP_ENV: "ci", EMAIL_TRANSPORT: "outbox", TZ });
    try {
      await page.goto(`${server.baseURL}/dev/outbox`);
      await waitForAppReady(page);
      texts.push(await page.locator("tbody tr td:nth-child(3)").innerText());
    } finally {
      await server.stop();
    }
  }
  expect(new Set(texts).size).toBe(1);
  expect(texts[0]).toBe(shownUtc(zoneAt));
  expect(texts[0]).not.toContain("Invalid");
  expect(problems).toEqual([]);
});

test("AC5-08 / AC4-12 one build, decided per request: no prerendered outbox page exists on disk", () => {
  const server = resolve(process.cwd(), ".next/server/app/dev");
  const files = existsSync(server) ? readdirSync(server) : [];
  expect(files.filter((f) => /^outbox\.(html|rsc)$/.test(f))).toEqual([]);
});

test("AC2-08 / AC7-10 the client bundle holds no Resend code, host or setting name", () => {
  const root = resolve(process.cwd(), ".next/static");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) =>
      statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)],
    );
  const files = walk(root).filter((f) => /\.(js|css|json|html|txt)$/.test(f));
  expect(files.length).toBeGreaterThan(5);
  const hits: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const needle of [
      "api.resend.com",
      "RESEND_API_KEY",
      "EMAIL_FROM",
      FAKE_KEY,
      "email_outbox",
      "toAddress",
    ])
      if (text.includes(needle)) hits.push(`${file}: ${needle}`);
  }
  expect(hits).toEqual([]);
});

// Boot refusals beyond the developer's seven cases: AC9-04, AC9-05, AC9-10, AC7-08.
test.describe("boot refusals", () => {
  const SENTINEL = "SENTINEL_BOOT_c4e2";
  const base = {
    DATABASE_URL: `postgresql://u:${SENTINEL}@localhost:1/db`,
    DATABASE_URL_UNPOOLED: `postgresql://u:${SENTINEL}@localhost:1/db`,
  };

  async function refused(env: ServerEnv) {
    const port = await freePort();
    const result = await bootUntilExit(port, { ...base, ...env });
    const open = await new Promise<boolean>((done) => {
      const socket = createConnection({ port, host: "127.0.0.1" });
      socket.once("connect", () => {
        socket.destroy();
        done(true);
      });
      socket.once("error", () => {
        done(false);
      });
    });
    return { ...result, open };
  }

  test("AC9-04 / AC9-10 APP_ENV unset: exit 1, the one-line message, nothing is listening afterwards", async () => {
    const r = await refused({ APP_ENV: undefined, EMAIL_TRANSPORT: "outbox" });
    expect(r.code).toBe(1);
    expect(r.open).toBe(false);
    expect(r.stderr).toContain(
      "Invalid environment configuration: APP_ENV (missing). See .env.example for the expected names.",
    );
    expect(r.stdout + r.stderr).not.toContain(SENTINEL);
    expect((r.stderr.match(/Invalid environment configuration/g) ?? []).length).toBe(1);
  });

  test("AC9-03 APP_ENV variants refuse under both transports with exit code exactly 1", async () => {
    for (const [APP_ENV, expected] of [
      ["PREVIEW", "invalid"],
      [" preview", "invalid"],
      ["staging", "invalid"],
      ["", "missing"],
    ] as const) {
      for (const transport of [{ EMAIL_TRANSPORT: "outbox" }, RESEND] as const) {
        const r = await refused({ APP_ENV, ...transport });
        expect(r.code, `${APP_ENV}/${String(transport.EMAIL_TRANSPORT)}`).toBe(1);
        expect(r.stderr).toContain(`APP_ENV (${expected})`);
        expect(r.open).toBe(false);
        expect(r.stdout + r.stderr).not.toMatch(
          new RegExp(`${SENTINEL}|${FAKE_KEY}|noreply@example`),
        );
      }
    }
  });

  test("AC9-05 / AC7-08 several faults: one message naming every offender, no value", async () => {
    const r = await refused({
      APP_ENV: "production",
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: undefined,
      EMAIL_FROM: undefined,
    });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("APP_ENV (invalid)");
    expect(r.stderr).toContain("RESEND_API_KEY (missing)");
    expect(r.stderr).toContain("EMAIL_FROM (missing)");
    expect(r.stdout + r.stderr).not.toContain(SENTINEL);
    const both = await refused({
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: "   ",
      EMAIL_FROM: "\t",
    });
    expect(both.code).toBe(1);
    expect(both.stderr).toContain("RESEND_API_KEY (missing), EMAIL_FROM (missing)");
  });

  test("AC9-06 / AC7-08 an invalid transport refuses naming EMAIL_TRANSPORT even with a valid APP_ENV", async () => {
    for (const EMAIL_TRANSPORT of ["smtp", "Outbox", "", undefined]) {
      const r = await refused({ APP_ENV: "ci", EMAIL_TRANSPORT });
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("EMAIL_TRANSPORT");
    }
  });
});
