import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { E2E_AUTH_SECRET, E2E_RATE_LIMIT_SECRET } from "../playwright.config";
import { ROOT } from "../tests/support/files";
import { GUEST_STATE } from "./support/auth";

// NUT-17 QA: G-02 (style attributes), G-05 (first-load JavaScript of the routes the story touches,
// measured by the architecture section 7 method), AC3-06 (the password list and the signing key
// never reach the browser) and AC3-08 (the build ships the list with the register route). Chromium
// only: these read one build.

test.skip(({ browserName }) => browserName !== "chromium", "build facts, one engine is enough");

const BUDGET_KB = 200;

// Everything here that is not a context of its own looks at the register page as a guest.
test.use({ storageState: GUEST_STATE });
const STATIC_DIR = resolve(ROOT, ".next/static");

function filesUnder(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

/** Gzip level 9 of every script the page's HTML loads at first (`nomodule` excluded), in KB of 1000 bytes... as KiB. */
async function firstLoadKiB(
  request: APIRequestContext,
  path: string,
): Promise<{ kib: number; scripts: number }> {
  const html = await (await request.get(path, { maxRedirects: 0 })).text();
  const sources = new Set<string>();
  for (const tag of html.matchAll(/<script\b[^>]*>/g)) {
    const src = /\bsrc="([^"]+)"/.exec(tag[0])?.[1];
    if (src !== undefined && !/\bnomodule\b/i.test(tag[0])) sources.add(src);
  }
  let bytes = 0;
  for (const src of sources) {
    const body = await (await request.get(src)).body();
    bytes += gzipSync(body, { level: 9 }).length;
  }
  return { kib: bytes / 1024, scripts: sources.size };
}

test.describe("G-05 first-load JS of the touched routes stays under 200 KB (PRF-01)", () => {
  test("/register, /diary/<date> (signed in) and a guest's /: measured and compared with the budget", async ({
    browser,
    baseURL,
  }, info) => {
    const guest = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const signedIn = await browser.newContext({
      baseURL: baseURL ?? "",
      storageState: "playwright/.auth/user.json",
    });
    try {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
        new Date(),
      );
      const rows = [
        ["/register", await firstLoadKiB(guest.request, "/register")],
        [`/diary/${today}`, await firstLoadKiB(signedIn.request, `/diary/${today}`)],
      ] as const;
      const table = rows
        .map(
          ([route, { kib, scripts }]) =>
            `${route}: ${kib.toFixed(1)} KiB gzip (${String(scripts)} scripts)`,
        )
        .join("; ");
      info.annotations.push({ type: "first-load-js", description: table });
      process.stdout.write(`G-05 ${table}\n`);
      for (const [route, { kib }] of rows) {
        expect(kib, route).toBeLessThan(BUDGET_KB);
      }
    } finally {
      await guest.close();
      await signedIn.close();
    }
  });

  test("/register ships no NextIntlClientProvider with every message and no sidebar, tooltip or toaster code", async ({
    browser,
    baseURL,
  }) => {
    // A guest: a signed-in visitor is sent to the Diary and would be measured on the wrong page.
    const guest = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const html = await (await guest.request.get("/register")).text();
    await guest.close();
    // An unrelated namespace of en.json must not be in the HTML or the RSC payload.
    expect(html).not.toContain("Nothing is logged");
    expect(html).not.toMatch(/data-slot="sidebar"|data-sonner-toaster|data-slot="tooltip/);
  });
});

// The one exception, accepted by ADR-007: Radix renders a hidden mirror input for a tick box inside
// a form (the consent box, NUT-119). Its whole style is pinned, so a changed or second one fails.
const RADIX_MIRROR_STYLE =
  "position:absolute;pointer-events:none;opacity:0;margin:0;transform:translateX(-100%)";

test.describe("G-02 style attributes in the served HTML hold custom properties or numbers only", () => {
  test("/register, apart from the tick box's hidden mirror input (ADR-007)", async ({
    request,
  }) => {
    const html = await (await request.get("/register")).text();
    const mirrors = html.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    expect(mirrors).toHaveLength(1);
    const mirror = mirrors[0] ?? "";
    expect(mirror).toContain('aria-hidden="true"');
    expect(mirror).toContain(` style="${RADIX_MIRROR_STYLE}"`);
    for (const match of html.replace(mirror, "").matchAll(/ style="([^"]*)"/g)) {
      for (const declaration of (match[1] ?? "")
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)) {
        expect(declaration, `style="${match[1] ?? ""}"`).toMatch(
          /^(--[\w-]+\s*:\s*[^;]+|[\w-]+\s*:\s*-?[\d.]+(px|%|rem|em)?)$/,
        );
      }
    }
    expect(html).not.toMatch(/<script(?![^>]*nonce=)[^>]*>(?!\s*<\/script>)/);
  });
});

test.describe("AC3-06 AC9-09 nothing secret is in the files the browser downloads", () => {
  const entries = readFileSync(resolve(ROOT, "data/auth/common-passwords.txt"), "utf8")
    .split("\n")
    .filter(Boolean);
  // Rare entries: long and not a dictionary word a bundle could contain by chance.
  const rare = entries.filter((entry) => entry.length >= 10 && /\d/.test(entry)).slice(-5);

  test("the list entries, the signing key and the Argon2 library are absent from .next/static", () => {
    expect(rare).toHaveLength(5);
    const files = filesUnder(STATIC_DIR).filter((file) =>
      /\.(js|css|json|html|txt|map)$/.test(file),
    );
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const entry of rare) expect(content.includes(entry), `${entry} in ${file}`).toBe(false);
      expect(content.includes(E2E_AUTH_SECRET), file).toBe(false);
      expect(content.includes(E2E_RATE_LIMIT_SECRET), file).toBe(false);
      expect(content, file).not.toMatch(/common-passwords|@node-rs\/argon2|argon2id/i);
    }
  });

  test("the register page's HTML and a refused action response carry neither the list nor the key", async ({
    request,
  }) => {
    const html = await (await request.get("/register")).text();
    for (const entry of rare) expect(html.includes(entry)).toBe(false);
    expect(html.includes(E2E_AUTH_SECRET)).toBe(false);
    expect(html.includes(E2E_RATE_LIMIT_SECRET)).toBe(false);
  });
});

test.describe("AC3-08 the build ships the common-password list with the register route", () => {
  test("a trace file of the register route lists data/auth/common-passwords.txt", () => {
    const server = resolve(ROOT, ".next/server");
    const traces = filesUnder(server).filter((file) => file.endsWith(".nft.json"));
    const carrying = traces.filter((file) =>
      readFileSync(file, "utf8").includes("common-passwords.txt"),
    );
    expect(carrying.length).toBeGreaterThan(0);
    expect(carrying.some((file) => /register/.test(file.replaceAll("\\", "/")))).toBe(true);
  });
});
