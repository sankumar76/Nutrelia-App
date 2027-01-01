import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { clearLoginAttemptsOf } from "./support/db";
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  loginThroughForm,
  openLogin,
  registerThroughForm,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { bottomBar, sideMenu } from "./support/shell";
import { WIDTHS } from "./support/viewports";

// NUT-18 QA, shell and layout of the new surface: the two-tab bottom bar and the More page across
// widths (AC7-01, AC7-02, AC7-05 as corrected by the UX ruling of Jira comment 14921, AC7-08), the
// user-card Log out and the rail (AC7-04), the login page layout and no sideways scroll (AC9-07),
// axe in states and both themes (AC9-08), CSP quietness (G-01) and the first-load JS budget (G-03).
// Cases of docs/07-qa/NUT-18-test-cases.md.

let user: Credentials;
test.use({ storageState: GUEST_STATE });
test.beforeAll(async ({ browser, baseURL }) => {
  user = { ...uniqueCredentials("QaS"), password: STRONG_PASSWORD };
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  try {
    await registerThroughForm(await context.newPage(), user);
  } finally {
    await context.close();
  }
});

// Each test starts with a clean log-in throttle for this user (NUT-97): this file fails many log-ins
// on one account, far past the limit of five in 15 minutes.
test.beforeEach(async () => {
  await clearLoginAttemptsOf(user.username);
});

async function signIn(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await loginThroughForm(page, user.username, user.password);
}

async function overflowX(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe("AC7-01 the bottom bar with two tabs", () => {
  for (const width of [320, 360, 767]) {
    test(`at ${String(width)} px: Diary and More, equal cells of at most 120 x 64, centred as a group`, async ({
      page,
    }) => {
      await signIn(page, { width, height: 740 });
      const bar = bottomBar(page);
      await expect(bar.getByRole("link")).toHaveText(["Diary", "More"]);
      const cells = await bar.getByRole("link").evaluateAll((els) =>
        els.map(
          (el) =>
            el.getBoundingClientRect().toJSON() as {
              x: number;
              y: number;
              width: number;
              height: number;
            },
        ),
      );
      expect(cells).toHaveLength(2);
      const [a, b] = cells as [(typeof cells)[number], (typeof cells)[number]];
      expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
      expect(a.width).toBeLessThanOrEqual(120.5);
      expect(a.height).toBeLessThanOrEqual(64.5);
      const centre = (a.x + b.x + b.width) / 2;
      expect(Math.abs(centre - width / 2)).toBeLessThanOrEqual(1.5);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
    });
  }

  test("aria-current is in the server HTML: More on /more, Diary elsewhere, never both", async ({
    page,
    request,
    baseURL,
  }) => {
    await signIn(page, WIDTHS.phone360);
    const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const more = await (await request.get(`${baseURL ?? ""}/more`, { headers: { cookie } })).text();
    const bar = /<nav[^>]*data-bottom-bar[\s\S]*?<\/nav>/u.exec(more)?.[0] ?? "";
    expect(bar.match(/aria-current="page"/gu)).toHaveLength(1);
    expect(
      /href="\/more"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/more"/u.test(bar),
    ).toBe(true);
  });
});

test.describe("AC7-05 as ruled by the UX expert (Jira 14921): one Log out in main; at most one in nav", () => {
  const cases = [
    ["360 px phone", { width: 360, height: 740 }, 0],
    ["767 px phone", { width: 767, height: 900 }, 0],
    ["768 px rail", { width: 768, height: 900 }, 0],
    ["1023 px rail", { width: 1023, height: 800 }, 0],
    ["1024 px menu expanded", { width: 1024, height: 800 }, 1],
    ["1440 px menu expanded", { width: 1440, height: 900 }, 1],
  ] as const;
  for (const [name, size, inNav] of cases) {
    test(`/more at ${name}: 1 in main, ${String(inNav)} in the side menu, none in the bottom bar`, async ({
      page,
    }) => {
      await signIn(page, size);
      await page.goto("/more");
      await waitForAppReady(page);
      await expect(page.locator("main").getByRole("button", { name: "Log out" })).toHaveCount(1);
      // `getByRole` excludes display:none, which is the point: the rail's Log out is out of the tree.
      await expect(sideMenu(page).getByRole("button", { name: "Log out" })).toHaveCount(inNav);
      await expect(bottomBar(page).getByRole("button", { name: "Log out" })).toHaveCount(0);
    });
  }

  test("on the Diary: none at 360 px, exactly one (the card) at 1440 px", async ({ page }) => {
    await signIn(page, WIDTHS.phone360);
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
    await page.setViewportSize(WIDTHS.site1440);
    await page.goto("/diary");
    await waitForAppReady(page);
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(1);
  });
});

test.describe("AC7-04 the card's Log out in the rail is out of the tab order, then reachable when expanded", () => {
  test("768 px: Tab never lands on a hidden Log out; expanding shows it as the last menu stop", async ({
    page,
  }) => {
    await signIn(page, WIDTHS.tablet768);
    const stops: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press("Tab");
      stops.push(await page.evaluate(() => (document.activeElement?.textContent ?? "").trim()));
    }
    // The main region has a Log out only on /more; on the Diary none may ever be focused in the rail.
    expect(stops.filter((s) => s === "Log out")).toEqual([]);
    await page.getByRole("button", { name: "Expand menu" }).click();
    const logout = sideMenu(page).getByRole("button", { name: "Log out" });
    await expect(logout).toBeVisible();
    const box = await logout.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(24);
    await logout.focus();
    const ring = await logout.evaluate((el) => getComputedStyle(el).outlineWidth);
    expect(parseFloat(ring)).toBeGreaterThanOrEqual(2);
  });
});

test.describe("AC7-02 / AC7-08 the More page", () => {
  test("lists Log out only, the title and one H1 come from the copy, Tab order is Log out then the bar", async ({
    page,
  }) => {
    await signIn(page, WIDTHS.phone360);
    await page.goto("/more");
    await waitForAppReady(page);
    await expect(page).toHaveTitle("More | Nutrelia");
    await expect(page.locator("main li")).toHaveText(["Log out"]);
    await expect(page.getByText(/Friends|Progress|Settings|Admin/u)).toHaveCount(0);
    await expect(page.locator("main ul button[disabled], main [aria-disabled='true']")).toHaveCount(
      0,
    );
    const button = await page
      .locator("main")
      .getByRole("button", { name: "Log out" })
      .boundingBox();
    expect(button?.height ?? 0).toBeGreaterThanOrEqual(44);
    // The content is not hidden behind the bar.
    const bar = await bottomBar(page).boundingBox();
    expect((button?.y ?? 0) + (button?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
    expect(await overflowX(page)).toBeLessThanOrEqual(0);
  });

  for (const scheme of ["light", "dark"] as const) {
    for (const width of [360, 1440]) {
      test(`axe finds nothing serious on /more at ${String(width)} px, ${scheme}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await signIn(page, { width, height: 800 });
        await page.goto("/more");
        await waitForAppReady(page);
        const serious = (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
          ["serious", "critical"].includes(v.impact ?? ""),
        );
        expect(serious).toEqual([]);
      });
    }
  }

  test("400 % zoom (320 x 256 CSS px) and landscape 740 x 360 keep Log out reachable", async ({
    page,
  }) => {
    await signIn(page, { width: 320, height: 256 });
    await page.goto("/more");
    await waitForAppReady(page);
    await page.locator("main").getByRole("button", { name: "Log out" }).scrollIntoViewIfNeeded();
    await expect(page.locator("main").getByRole("button", { name: "Log out" })).toBeInViewport();
    await page.setViewportSize({ width: 740, height: 360 });
    await expect(page.locator("main").getByRole("button", { name: "Log out" })).toBeInViewport();
  });
});

test.describe("AC9-07 / AC9-08 the login page layout, axe and contrast across widths and themes", () => {
  for (const width of [320, 360, 767, 768, 1023, 1024, 1440, 1920]) {
    test(`at ${String(width)} px: no sideways scroll, column at most 400 px, field heights`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openLogin(page);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      const input = await page.getByLabel("User ID or email").boundingBox();
      expect(input?.width ?? 0).toBeLessThanOrEqual(400.5);
      expect(Math.round(input?.height ?? 0)).toBe(width < 768 ? 44 : 40);
      if (width >= 768) {
        const centre = (input?.x ?? 0) + (input?.width ?? 0) / 2;
        expect(Math.abs(centre - width / 2)).toBeLessThanOrEqual(2);
      }
      const meta = await page.locator('meta[name="viewport"]').getAttribute("content");
      expect(meta ?? "").not.toMatch(/maximum-scale|user-scalable\s*=\s*(no|0)/u);
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    for (const width of [360, 1440]) {
      test(`axe, ${scheme}, ${String(width)} px: default, empty errors, wrong credentials, password shown`, async ({
        page,
      }) => {
        // Four states of /login, each followed by an axe run, in one page: 27 to 35 s on WebKit even
        // with one worker (DEF-045, NUT-255). The states build on each other, so the test is not split.
        test.slow();
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 800 });
        await openLogin(page);
        const run = async () =>
          (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
            ["serious", "critical", "moderate"].includes(v.impact ?? ""),
          );
        expect(await run()).toEqual([]);
        await page.getByRole("button", { name: "Log in" }).click();
        await expect(page.locator('[data-slot="alert"][role="alert"]')).toBeVisible();
        expect(await run()).toEqual([]);
        await page.getByLabel("User ID or email").fill(user.username);
        await page.getByLabel("Password", { exact: true }).fill("Wr0ng-password 1");
        await page.getByRole("button", { name: "Show password" }).click();
        await page.getByRole("button", { name: "Log in" }).click();
        await expect(page.locator('[data-slot="alert"][role="alert"]')).toContainText(
          "That ID or password is not right",
        );
        expect(await run()).toEqual([]);
      });
    }
  }

  test("at most one role=alert element is present at a time (AC9-04) and the wrong-password focus goes to Password", async ({
    page,
  }) => {
    await openLogin(page);
    await page.getByLabel("User ID or email").fill(user.username);
    await page.getByLabel("Password", { exact: true }).fill("Wr0ng-password 1");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator('[data-slot="alert"][role="alert"]')).toBeVisible();
    await expect(page.locator('[data-slot="alert"][role="alert"]')).toHaveCount(1);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("User ID or email")).toHaveValue(user.username);
  });

  test("every focus stop on /login shows a visible ring", async ({ page, browserName }) => {
    test.skip(
      browserName === "webkit",
      "WebKit Tab skips links by default; the form stops are covered in the other engines",
    );
    await openLogin(page);
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => {
        const el = document.activeElement;
        if (el === null || el === document.body) return null;
        const s = getComputedStyle(el);
        return { width: parseFloat(s.outlineWidth), style: s.outlineStyle, shadow: s.boxShadow };
      });
      if (ring === null) throw new Error(`stop ${String(i)} has no focused element`);
      expect(ring.style !== "none" || ring.shadow !== "none", `stop ${String(i)} has a ring`).toBe(
        true,
      );
    }
  });
});

test.describe("G-01 no Content-Security-Policy violation on the new pages", () => {
  test("/login, /more and the Diary with the card's Log out", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (/content security policy|refused to/iu.test(m.text())) problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        console.log(`Content Security Policy violation: ${e.violatedDirective}`);
      });
    });
    await page.setViewportSize(WIDTHS.site1440);
    await openLogin(page);
    await page.waitForTimeout(400);
    await loginThroughForm(page, user.username, user.password);
    await page.goto("/more");
    await waitForAppReady(page);
    await page.waitForTimeout(400);
    expect(problems).toEqual([]);
  });

  test("style attributes in the served HTML of /login and /more hold custom properties or numbers only", async ({
    page,
    request,
    baseURL,
  }) => {
    await signIn(page, WIDTHS.phone360);
    const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    for (const path of ["/login", "/more"]) {
      const html = await (
        await request.get(`${baseURL ?? ""}${path}`, {
          headers: path === "/more" ? { cookie } : {},
        })
      ).text();
      for (const match of html.matchAll(/ style="([^"]*)"/gu)) {
        for (const declaration of (match[1] ?? "")
          .split(";")
          .map((p) => p.trim())
          .filter(Boolean)) {
          expect(declaration, `${path}: style="${match[1] ?? ""}"`).toMatch(
            /^(--[\w-]+\s*:\s*[^;]+|[\w-]+\s*:\s*-?[\d.]+(px|%|rem|em)?)$/u,
          );
        }
      }
    }
  });
});

async function firstLoad(
  request: APIRequestContext,
  path: string,
  headers: Record<string, string> = {},
): Promise<{ bytes: number; scripts: number }> {
  const html = await (await request.get(path, { headers, maxRedirects: 0 })).text();
  const sources = new Set<string>();
  for (const tag of html.matchAll(/<script\b[^>]*>/gu)) {
    const src = /\bsrc="([^"]+)"/u.exec(tag[0])?.[1];
    if (src !== undefined && !/\bnomodule\b/iu.test(tag[0])) sources.add(src);
  }
  let bytes = 0;
  for (const src of sources)
    bytes += gzipSync(await (await request.get(src)).body(), { level: 9 }).length;
  return { bytes, scripts: sources.size };
}

test.describe("G-03 first-load JavaScript (gzip level 9, scripts of the served HTML), budget 204,800 B", () => {
  test("/login, /register, /verify-email, /more and /diary/<today>", async ({
    page,
    browser,
    baseURL,
  }, info) => {
    test.skip(info.project.name !== "chromium", "build facts, one engine is enough");
    await signIn(page, WIDTHS.phone360);
    const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const guest = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    const rows = [
      ["/login", await firstLoad(guest.request, "/login")],
      ["/register", await firstLoad(guest.request, "/register")],
      ["/verify-email", await firstLoad(guest.request, "/verify-email")],
      ["/more", await firstLoad(page.request, "/more", { cookie })],
      [`/diary/${today}`, await firstLoad(page.request, `/diary/${today}`, { cookie })],
    ] as const;
    await guest.close();
    const table = rows
      .map(
        ([route, r]) =>
          `${route}: ${String(r.bytes)} B (${(r.bytes / 1024).toFixed(1)} KiB, ${String(r.scripts)} scripts)`,
      )
      .join("; ");
    info.annotations.push({ type: "first-load-js", description: table });
    process.stdout.write(`G-03 ${table}\n`);
    for (const [route, r] of rows) expect(r.bytes, route).toBeLessThan(204_800);
  });
});
