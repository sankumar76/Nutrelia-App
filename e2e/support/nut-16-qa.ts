import type { Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";
import { dateOfBirthYearsAgo, STRONG_PASSWORD, uniqueCredentials } from "./auth";
import { acceptConsent } from "./consent";

// QA's own measuring code for NUT-16 (docs/07-qa/NUT-16-test-cases.md section 1, "Independent
// oracle"). It does NOT import the developer's helpers (registry, overflow, axe, keyboard, motion,
// theme, viewports): its own screen list, its own overflow and clipping measure, its own states. Only the
// pre-existing NUT-17 helpers (`app-ready`, `auth`) are shared, for the page-ready signal and the
// synthetic credentials.

export interface QaScreen {
  readonly name: string;
  readonly path: string;
  readonly auth: boolean;
  readonly status: number;
}

/** What "every screen" means at the end of Sprint 1 (test cases section 2): QA's list, not the registry's. */
export const QA_SCREENS: readonly QaScreen[] = [
  { name: "Diary", path: "/diary/2026-11-18", auth: true, status: 200 },
  { name: "Diary not found", path: "/diary/not-a-date", auth: true, status: 404 },
  { name: "Not found", path: "/qa-missing", auth: false, status: 404 },
  { name: "Register", path: "/register", auth: false, status: 200 },
  { name: "Log in", path: "/login", auth: false, status: 200 },
  { name: "More", path: "/more", auth: true, status: 200 },
  // NUT-117: the link page without a token, which shows "Send a new link".
  { name: "Send a new link", path: "/verify-email", auth: false, status: 200 },
];

/** The widths of the AC plus QA's extensions: 320 (reflow), 640 (a 1280 window at 200 % zoom), 1920. */
/** The QA screen with this path. */
export function qaScreen(path: string): QaScreen {
  const found = QA_SCREENS.find((s) => s.path === path);
  if (found === undefined) throw new Error(`no QA screen ${path}`);
  return found;
}

/** The widths of the AC plus QA extensions. */
export const QA_WIDTHS = [320, 360, 640, 767, 768, 1023, 1024, 1440, 1920] as const;
export const QA_HEIGHT = 900;

export { GUEST_STATE as GUEST } from "./auth";

/** Light and dark `--bg` of UX section 7, as the browser reports the body background. */
export const THEME_BG = { light: "rgb(246, 248, 251)", dark: "rgb(11, 18, 32)" } as const;
export type QaScheme = keyof typeof THEME_BG;

export async function openScreen(page: Page, screen: QaScreen, width: number): Promise<void> {
  await page.setViewportSize({ width, height: QA_HEIGHT });
  const response = await page.goto(screen.path);
  if (response?.status() !== screen.status) {
    throw new Error(
      `${screen.path}: HTTP ${String(response?.status())}, wanted ${String(screen.status)}`,
    );
  }
  if (new URL(page.url()).pathname !== screen.path) {
    throw new Error(`${screen.path}: ended on ${new URL(page.url()).pathname}`);
  }
  await waitForAppReady(page);
  await page.evaluate(() => document.fonts.ready);
}

export interface Measure {
  readonly scrollWidth: number;
  readonly clientWidth: number;
  /** Elements whose right edge passes the viewport and that no scrolling box of their own contains. */
  readonly clipped: readonly string[];
  readonly hidesOverflow: boolean;
}

/** Overflow measured on `<html>`, plus the elements that stick out without a scroll container. */
export async function measure(page: Page): Promise<Measure> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const view = root.clientWidth;
    const scrolls = (el: Element): boolean => {
      const x = getComputedStyle(el).overflowX;
      return x === "auto" || x === "scroll" || x === "hidden" || x === "clip";
    };
    const clipped: string[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || rect.right <= view + 1) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none" || style.position === "fixed")
        continue;
      let inside = false;
      for (let up = el.parentElement; up !== null && up !== root; up = up.parentElement) {
        if (scrolls(up) && up.getBoundingClientRect().right <= view + 1) inside = true;
      }
      if (!inside) {
        const id = el.id === "" ? "" : `#${el.id}`;
        clipped.push(
          `${el.tagName.toLowerCase()}${id}.${(el.getAttribute("class") ?? "").slice(0, 40)} right=${String(Math.round(rect.right))}`,
        );
      }
    }
    const bodyX = getComputedStyle(document.body).overflowX;
    const rootX = getComputedStyle(root).overflowX;
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: view,
      clipped: clipped.slice(0, 10),
      hidesOverflow: ["hidden", "clip"].includes(bodyX) || ["hidden", "clip"].includes(rootX),
    };
  });
}

export function problemOf(m: Measure): string | undefined {
  if (m.scrollWidth > m.clientWidth)
    return `scrollWidth ${String(m.scrollWidth)} > clientWidth ${String(m.clientWidth)}`;
  if (m.clipped.length > 0) return `clipped: ${m.clipped.join("; ")}`;
  return undefined;
}

// ---- states of the new screens (test cases section 8) ----------------------------------------------

export interface QaState {
  readonly name: string;
  readonly screen: string;
  /** Brings the page already open at `screen.path` into the state. */
  readonly drive: (page: Page) => Promise<void>;
}

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

export async function fillRegister(
  page: Page,
  dateOfBirth = dateOfBirthYearsAgo(30),
): Promise<void> {
  const c = uniqueCredentials("qa16");
  await field(page, "User ID").fill(c.username);
  await field(page, "Email").fill(c.email);
  await field(page, "Date of birth").fill(dateOfBirth);
  await field(page, "Password").fill(STRONG_PASSWORD);
  await acceptConsent(page);
}

export const STATES: readonly QaState[] = [
  {
    name: "Register, error summary (empty submit)",
    screen: "/register",
    drive: async (page) => {
      await button(page, "Create account").click();
      await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    },
  },
  {
    name: "Register, field errors (invalid values)",
    screen: "/register",
    drive: async (page) => {
      await field(page, "User ID").fill("a");
      await field(page, "Email").fill("not-an-email");
      await field(page, "Password").fill("short");
      await field(page, "User ID").focus();
      await page.getByRole("heading", { level: 1 }).click();
    },
  },
  {
    name: "Register, under 18 block",
    screen: "/register",
    drive: async (page) => {
      await fillRegister(page, dateOfBirthYearsAgo(17));
      await button(page, "Create account").click();
      await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    },
  },
  {
    name: "Register, strong password and shown",
    screen: "/register",
    drive: async (page) => {
      await field(page, "Password").fill(STRONG_PASSWORD);
      await button(page, "Show password").click();
    },
  },
  {
    name: "Register, long values",
    screen: "/register",
    drive: async (page) => {
      await field(page, "User ID").fill("u".repeat(20));
      await field(page, "Email").fill(`${"e".repeat(240)}@example.test`);
      await field(page, "Password").fill("Aa1".repeat(42));
      await page.getByRole("heading", { level: 1 }).click();
    },
  },
  {
    name: "Send a new link, invalid email",
    screen: "/verify-email",
    drive: async (page) => {
      await field(page, "Email").fill("not-an-email");
      await button(page, "Send me a new link").click();
      await page.getByText("Enter an email like name@example.com.").waitFor();
    },
  },
  {
    name: "Log in, error summary (empty submit)",
    screen: "/login",
    drive: async (page) => {
      await button(page, "Log in").click();
      await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    },
  },
  {
    name: "Log in, wrong credentials",
    screen: "/login",
    drive: async (page) => {
      await field(page, "User ID or email").fill("qa16_nobody_here");
      await field(page, "Password").fill(STRONG_PASSWORD);
      await button(page, "Log in").click();
      await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    },
  },
];

/**
 * Adds CSS to the open page through a constructable stylesheet. The app's CSP (nonce, no
 * 'unsafe-inline') refuses a <style> element or addStyleTag, so those would silently do nothing and a
 * "mutation" would never be applied.
 */
export async function injectCss(page: Page, css: string): Promise<void> {
  await page.evaluate((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, css);
}
