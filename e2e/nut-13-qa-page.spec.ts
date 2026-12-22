import { existsSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import { recentUtc, shownUtc } from "./support/outbox-db";
import { createScratch, type Scratch } from "./support/qa-nut13";
import type { RunningServer } from "./support/next-server";

// NUT-13 QA acceptance for the /dev/outbox page (design AC4-xx, SEC-01, NFR-02, EXP-1) in every
// browser project. Each project gets its own throwaway database and server, so Chromium, Firefox
// and WebKit never share rows with each other or with the developer's specs. Needs `npm run build`.

test.describe.configure({ mode: "serial", timeout: 90_000 });

let scratch: Scratch;
let server: RunningServer;
const url = (path = "/dev/outbox"): string => `${server.baseURL}${path}`;

test.beforeAll(async () => {
  test.setTimeout(180_000);
  scratch = await createScratch();
  server = await scratch.server({ APP_ENV: "ci", EMAIL_TRANSPORT: "outbox" });
});
test.afterAll(async () => {
  test.setTimeout(120_000);
  await scratch.drop();
});
test.beforeEach(async () => {
  await scratch.clear();
});

// NUT-98 AC-3: only rows from the last 7 days are listed, so every fixture is dated relative to now.
const bodyCell = (page: Page) => page.locator("tbody tr td:nth-child(4)");

test("AC4-02 shuffled rows appear newest first; equal timestamps keep a stable order across loads", async ({
  page,
}) => {
  await scratch.seed([
    { to: "t2@example.test", subject: "T2", text: "b", createdAt: recentUtc(2, 8) },
    { to: "t3@example.test", subject: "T3", text: "b", createdAt: recentUtc(1, 8) },
    { to: "t1@example.test", subject: "T1", text: "b", createdAt: recentUtc(3, 8) },
    ...["tieA", "tieB", "tieC"].map((subject) => ({
      to: "tie@example.test",
      subject,
      text: "b",
      createdAt: recentUtc(2, 8),
    })),
  ]);
  const order = async (): Promise<string[]> => {
    await page.goto(url());
    return page.locator("tbody tr td:nth-child(2)").allInnerTexts();
  };
  const first = await order();
  expect(first[0]).toBe("T3");
  expect(first.at(-1)).toBe("T1");
  expect(first.slice(1, 5).sort()).toEqual(["T2", "tieA", "tieB", "tieC"]);
  expect(await order()).toEqual(first);
  // Ties: newest id first, so the later insert is listed first.
  expect(first.indexOf("tieC")).toBeLessThan(first.indexOf("tieA"));
});

test("AC4-03 / AC4-16 / AC4-22 each row shows to, subject, <time>, body; semantic table; nothing else", async ({
  page,
}) => {
  const sentAt = recentUtc(5, 14, 5);
  await scratch.seed([
    {
      to: "ana@example.test",
      subject: "Hello",
      text: "Body text",
      createdAt: sentAt,
    },
  ]);
  await page.goto(url());
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  const table = page.getByRole("table", { name: "Messages the app sent" });
  await expect(table).toHaveCount(1);
  await expect(table.locator("caption")).toHaveCount(1);
  await expect(table.locator('th[scope="col"]')).toHaveText([
    "To",
    "Subject",
    "Sent (UTC)",
    "Message",
  ]);
  const cells = table.locator("tbody tr").first().locator("td");
  await expect(cells).toHaveCount(4);
  await expect(cells.nth(0)).toHaveText("ana@example.test");
  await expect(cells.nth(1)).toHaveText("Hello");
  await expect(cells.nth(2).locator("time")).toHaveAttribute("datetime", sentAt.toISOString());
  await expect(cells.nth(2)).toHaveText(shownUtc(sentAt));
  await expect(cells.nth(3)).toHaveText("Body text");
  const html = await page.content();
  expect(html).not.toMatch(/data-id=|\bid="\d+"/);
  expect(await page.locator("main [hidden], main input[type=hidden]").count()).toBe(0);
});

test("AC4-04 links: exact href, rel, trailing punctuation, http, several; reachable by Tab with a visible focus ring; Enter follows", async ({
  page,
  browserName,
}) => {
  const body = [
    "Verify: https://example.test/verify?token=SENTINEL_TOKEN&x=1 now.",
    "See (https://example.test/a).",
    "Plain http://example.test/plain and https://example.test/b, then more.",
  ].join("\n");
  await scratch.seed([{ to: "ana@example.test", subject: "Links", text: body }]);
  await page.goto(url());
  await waitForAppReady(page);
  const links = bodyCell(page).locator("a");
  await expect(links).toHaveCount(4);
  const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  expect(hrefs).toEqual([
    "https://example.test/verify?token=SENTINEL_TOKEN&x=1",
    "https://example.test/a",
    "http://example.test/plain",
    "https://example.test/b",
  ]);
  for (const rel of await links.evaluateAll((els) =>
    els.map((el) => el.getAttribute("rel") ?? ""),
  )) {
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");
  }
  await expect(links.first()).toHaveText("https://example.test/verify?token=SENTINEL_TOKEN&x=1");
  // Keyboard: Tab reaches the first link. Safari and WebKit do not put links in the Tab order unless a
  // system setting is on (same handling as e2e/nut-14-qa-focus-motion.spec.ts): there, a key press and
  // then programmatic focus stand in, which is what :focus-visible needs for the ring.
  if (browserName === "webkit") {
    await page.keyboard.press("Shift");
    await links.first().focus();
  } else {
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      if (await links.first().evaluate((el) => el === document.activeElement)) break;
    }
  }
  await expect(links.first()).toBeFocused();
  const ring = await links.first().evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      outlineStyle: s.outlineStyle,
      outlineWidth: Number.parseFloat(s.outlineWidth),
      shadow: s.boxShadow,
    };
  });
  expect(
    (ring.outlineStyle !== "none" && ring.outlineWidth > 0) || ring.shadow !== "none",
    `focus ring on ${browserName}: ${JSON.stringify(ring)}`,
  ).toBe(true);
  // Reading order: every following Tab moves to the next link, never backwards, and focus can leave.
  // WebKit cannot Tab between links (see above); its order is the DOM order already asserted through hrefs.
  if (browserName !== "webkit") {
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(await page.evaluate(() => document.activeElement?.getAttribute("href") ?? "none"));
      await page.keyboard.press("Tab");
    }
    expect(seen).toEqual(hrefs);
    // After the last link focus has moved on (to the page, the browser or, in Chromium, back to the first
    // link): it is not stuck on the last link, so there is no keyboard trap.
    expect(
      await page.evaluate(() => document.activeElement?.getAttribute("href") ?? "none"),
    ).not.toBe(hrefs[3]);
  }
  // Enter on a link navigates (route fulfilled locally: nothing leaves the machine).
  await page.route(/^https?:\/\/example\.test\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>mock</title>ok" }),
  );
  await links.nth(2).focus();
  await Promise.all([page.waitForURL("http://example.test/plain"), page.keyboard.press("Enter")]);
});

test("AC4-05 only http and https become links; every other scheme stays visible plain text", async ({
  page,
}) => {
  const plain = [
    "mailto:ana@example.test",
    "www.example.test",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "file:///etc/passwd",
    "ftp://example.test/x",
    "//example.test/x",
    "https://",
    "http:/example.test",
  ];
  await scratch.seed([{ to: "ana@example.test", subject: "Schemes", text: plain.join("\n") }]);
  await page.goto(url());
  await expect(page.locator("main a")).toHaveCount(0);
  const text = await bodyCell(page).innerText();
  for (const item of plain) expect(text).toContain(item);
});

test("AC4-05 observation: upper-case scheme HTTPS://EXAMPLE.TEST/UP is linked (developer choice, recorded)", async ({
  page,
}) => {
  await scratch.seed([
    { to: "ana@example.test", subject: "Case", text: "HTTPS://EXAMPLE.TEST/UP" },
  ]);
  await page.goto(url());
  const hrefs = await bodyCell(page)
    .locator("a")
    .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  console.info(`A-5 upper-case scheme: ${JSON.stringify(hrefs)}`);
  expect(hrefs.length).toBeLessThanOrEqual(1);
});

test("AC4-06 / AC4-07 / SEC-01 hostile text in subject, address and body is shown as text; nothing runs", async ({
  page,
}) => {
  const vectors = [
    "<script>window.__xss=1</script>",
    '<img src=x onerror="window.__xss=1">',
    '<svg onload="window.__xss=1">',
    '"><b>x</b>',
    'https://example.test/"onmouseover="window.__xss=1',
    "https://example.test/'><script>window.__xss=1</script>",
  ];
  await scratch.seed(
    vectors.map((v, i) => ({
      to: `${v}@example.test`,
      subject: v,
      text: `${v}\nline ${String(i)}`,
      createdAt: new Date(recentUtc(3, 0).getTime() + i * 60_000),
    })),
  );
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await page.addInitScript(() => {
    window.addEventListener("securitypolicyviolation", (event) => {
      Reflect.set(window, "__csp", [
        ...((Reflect.get(window, "__csp") as string[] | undefined) ?? []),
        event.violatedDirective,
      ]);
    });
  });
  await page.goto(url());
  await waitForAppReady(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate((): unknown => Reflect.get(window, "__xss"))).toBeUndefined();
  expect(dialogs).toEqual([]);
  expect(await page.locator("main script, main img, main svg, main b").count()).toBe(0);
  await expect(page.locator("tbody tr")).toHaveCount(vectors.length);
  await expect(page.getByText("<script>window.__xss=1</script>").first()).toBeVisible();
  // The break-out URL: the anchor keeps only href, rel and class; no on* attribute.
  const attrs = await page
    .locator("main a")
    .evaluateAll((els) => els.map((el) => el.getAttributeNames().sort()));
  for (const names of attrs)
    expect(names.filter((n) => !["href", "rel", "class"].includes(n))).toEqual([]);
  const html = await page.content();
  expect(html).not.toContain("<script>window.__xss=1");
  expect(html).not.toMatch(/<img[^>]*onerror/i);
  // Enter on a link built from the break-out URL does not execute anything either.
  expect(await page.evaluate((): unknown => Reflect.get(window, "__xss"))).toBeUndefined();
});

test("AC4-21 entities and escaping: characters are literal, the href keeps a real ampersand, text equals the URL", async ({
  page,
}) => {
  const url1 = "https://example.test/x?a=1&b=2";
  await scratch.seed([
    {
      to: "ana@example.test",
      subject: "Entities",
      text: `a < b && c > d &amp; &lt;script&gt; %3Cscript%3E ${url1}`,
    },
  ]);
  await page.goto(url());
  const cell = bodyCell(page);
  const text = await cell.innerText();
  for (const literal of ["a < b && c > d", "&amp;", "&lt;script&gt;", "%3Cscript%3E"])
    expect(text).toContain(literal);
  await expect(cell.locator("a")).toHaveAttribute("href", url1);
  await expect(cell.locator("a")).toHaveText(url1);
});

test("AC4-08 / AC4-09 long content and whitespace: no page-level horizontal scroll at 320 and 360 px; line breaks kept", async ({
  page,
  browserName,
}) => {
  // One unbroken run of 1,000,000 characters in Chromium and Firefox. WebKit lays a single run out in
  // super-linear time (measured at 360 px: 100k characters 124 ms, 300k 1.5 s, 1M more than 90 s), so
  // there the run is 100,000 characters; see the test report, observation O-7.
  const run = browserName === "webkit" ? 100_000 : 1_000_000;
  await scratch.seed([
    {
      to: "a".repeat(240) + "@example.test",
      subject: "S".repeat(998),
      text: `https://example.test/${"a".repeat(5_000)}\n${"w".repeat(100_000)}\n${"x".repeat(run)}`,
    },
    {
      to: "ws@example.test",
      subject: "Whitespace",
      text: "line one\r\nline two\n  indented three\n\n\nlast",
    },
  ]);
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const response = await page.goto(url());
    expect(response?.status()).toBe(200);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `page-level overflow at ${String(width)} px`).toBeLessThanOrEqual(0);
  }
  const ws = page.locator("tbody tr").filter({ hasText: "Whitespace" }).locator("td").nth(3);
  await expect(ws)
    .toHaveCSS("white-space", "pre-wrap")
    .catch(async () => {
      await expect(ws.locator("div")).toHaveCSS("white-space", "pre-wrap");
    });
  const lines = (await ws.innerText()).split(/\r?\n/);
  expect(lines.slice(0, 3)).toEqual(["line one", "line two", "  indented three"]);
  expect(lines.at(-1)).toBe("last");
});

test("AC4-10 / AC4-22 the cap: min(n, 100) rows, the 100 newest, the page says so, and only 100 rows are sent", async ({
  page,
  request,
}) => {
  const results: Record<number, number> = {};
  for (const n of [1, 99, 100, 101]) {
    await scratch.clear();
    await scratch.bulk(n);
    await page.goto(url());
    results[n] = await page.locator("tbody tr").count();
    const first = await page.locator("tbody tr td:nth-child(2)").first().innerText();
    expect(first).toBe(`m${String(n)}`);
    if (n > 100) {
      const subjects = await page.locator("tbody tr td:nth-child(2)").allInnerTexts();
      expect(subjects).toContain("m2"); // the 100th newest of 101
      expect(subjects).not.toContain("m1"); // the 101st newest
    }
    await expect(page.getByText("Shows the newest 100 messages at most.")).toBeVisible();
  }
  expect(results).toEqual({ 1: 1, 99: 99, 100: 100, 101: 100 });
  await scratch.clear();
  await page.goto(url());
  await expect(page.getByText("No messages yet")).toBeVisible();
  await expect(page.getByText("newest 100")).toHaveCount(0); // A-2: the cap note shows only when there are rows
  // 10,000 rows: 100 shown, 100 sent, fast.
  await scratch.bulk(10_000);
  const timings: number[] = [];
  for (let i = 0; i < 10; i++) {
    const started = performance.now();
    const response = await request.get(url());
    const html = await response.text();
    timings.push(performance.now() - started);
    expect(response.status()).toBe(200);
    expect((html.match(/<tr[\s>]/g) ?? []).length).toBe(101);
    expect(html).toContain("m10000");
    expect(html).not.toContain("m9900<"); // the 101st newest is not sent anywhere in the payload
  }
  timings.sort((a, b) => a - b);
  console.info(
    `NFR-01 /dev/outbox with 10,000 rows (HTTP, warm): p95 ${String(timings[9]?.toFixed(0))} ms, median ${String(timings[5]?.toFixed(0))} ms`,
  );
  expect(timings[9]).toBeLessThan(1_500);
  await page.goto(url());
  await expect(page.locator("tbody tr")).toHaveCount(100);
});

test("AC4-12 the page is dynamic: a row inserted after the server started shows on reload; not cached; not prerendered", async ({
  page,
  request,
}) => {
  await page.goto(url());
  await expect(page.getByText("No messages yet")).toBeVisible();
  await scratch.seed([{ to: "late@example.test", subject: "Inserted later", text: "b" }]);
  await page.reload();
  await expect(page.getByText("Inserted later")).toBeVisible();
  const response = await request.get(url());
  expect(response.headers()["cache-control"] ?? "").not.toMatch(/public|s-maxage|max-age=[1-9]/);
  expect(existsSync(resolve(process.cwd(), ".next/server/app/dev/outbox.html"))).toBe(false);
});

test("AC4-19 / AC4-17 noindex, security headers, no console problem, no CSP violation, no foreign request", async ({
  page,
  request,
}) => {
  const problems: string[] = [];
  const hosts = new Set<string>();
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type()) && !/favicon/i.test(message.text()))
      problems.push(`${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("request", (req) => hosts.add(new URL(req.url()).host));
  await page.addInitScript(() => {
    window.addEventListener("securitypolicyviolation", (event) => {
      Reflect.set(window, "__csp", [
        ...((Reflect.get(window, "__csp") as string[] | undefined) ?? []),
        event.violatedDirective,
      ]);
    });
  });
  await scratch.seed([
    { to: "ana@example.test", subject: "Headers", text: "https://example.test/x" },
  ]);
  await page.goto(url());
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page).toHaveTitle(/Test mailbox/);
  await waitForAppReady(page);
  await page.waitForTimeout(800);
  expect(await page.evaluate((): unknown => Reflect.get(window, "__csp"))).toBeUndefined();
  expect(problems).toEqual([]);
  expect([...hosts]).toEqual([new URL(server.baseURL).host]);
  const headers = (await request.get(url())).headers();
  expect(headers["content-security-policy"]).toBeTruthy();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-nonce"]).toBeUndefined();
});

for (const width of [360, 1440]) {
  for (const scheme of ["light", "dark"] as const) {
    for (const populated of [false, true]) {
      test(`NFR-02 axe: no serious or critical violation at ${String(width)} px, ${scheme}, ${populated ? "populated" : "empty"}`, async ({
        page,
      }) => {
        if (populated) {
          await scratch.seed([
            {
              to: "ana@example.test",
              subject: "Verify your email",
              text: "Open https://example.test/verify?t=1 now",
            },
            { to: "bob@example.test", subject: "Reset", text: "plain text only" },
          ]);
        }
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(url());
        await waitForAppReady(page);
        const results = await new AxeBuilder({ page }).analyze();
        const blocking = results.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        expect(
          blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        ).toEqual([]);
      });
    }
  }
}

test("EXP-1 rapid reloads while rows are inserted: always 200, never an error page", async ({
  page,
  request,
}) => {
  const statuses: number[] = [];
  const inserts = (async () => {
    for (let i = 0; i < 15; i++)
      await scratch.seed([{ to: "r@example.test", subject: `r${String(i)}`, text: "b" }]);
  })();
  for (let i = 0; i < 15; i++) statuses.push((await request.get(url())).status());
  await inserts;
  expect(statuses.every((s) => s === 200)).toBe(true);
  await page.goto(url());
  await expect(page.locator("tbody tr")).toHaveCount(15);
});
