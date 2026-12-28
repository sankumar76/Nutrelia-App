import { createHmac, randomBytes } from "node:crypto";
import { expect, type Page, type Route } from "@playwright/test";
import { E2E_AUTH_SECRET } from "../../playwright.config";
import { waitForAppReady } from "./app-ready";
import { loginThroughForm, signUpThroughForm, uniqueCredentials, type Credentials } from "./auth";
import { verificationPath } from "./verification";

// QA helpers for the NUT-117 acceptance specs (docs/07-qa/NUT-117-test-cases.md).

const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");

/**
 * A verification token in the library's shape (HS256 over `email`, `iat`, `exp`), signed with the
 * secret the e2e server runs with. A negative lifetime gives a correctly signed expired token.
 */
export function mintToken(email: string, lifetimeSeconds: number): string {
  const secret = process.env["BETTER_AUTH_SECRET"] ?? E2E_AUTH_SECRET;
  const iat = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "HS256" });
  const body = b64({ email, iat, exp: iat + lifetimeSeconds });
  const signature = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${signature}`;
}

/** A 254-character synthetic address (64-character local part) under `example.test`. */
export function longestEmail(): string {
  const local = `q${randomBytes(40).toString("hex")}`.slice(0, 64);
  return `${local}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(48)}.example.test`;
}

/** Opens a path with a fragment in a fresh document, as a mail link does. */
export async function openFresh(page: Page, path: string): Promise<void> {
  await page.goto("about:blank");
  await page.goto(path);
  await waitForAppReady(page);
}

/** A person who signed up and logged in but has not confirmed the address; ends on the Diary. */
export async function signInUnverified(
  page: Page,
  prefix: string,
  patch: Partial<Credentials> = {},
): Promise<{ credentials: Credentials; path: string }> {
  const credentials = { ...uniqueCredentials(prefix), ...patch };
  await signUpThroughForm(page, credentials);
  const path = await verificationPath(credentials.email);
  await loginThroughForm(page, credentials.username, credentials.password);
  return { credentials, path };
}

/** Lets the POSTs (Server Actions) of the pages under `pattern` through `handle`, numbered from 1. */
export async function interceptPosts(
  page: Page,
  pattern: string,
  handle: (route: Route, call: number) => Promise<void>,
): Promise<{ readonly count: () => number; readonly bodies: string[] }> {
  let calls = 0;
  const bodies: string[] = [];
  await page.route(pattern, async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    calls += 1;
    bodies.push(route.request().postData() ?? "");
    await handle(route, calls);
  });
  return { count: () => calls, bodies };
}

/** A promise a route handler waits on until the test releases it. */
export function gate(): { readonly wait: Promise<void>; readonly open: () => void } {
  let open = (): void => undefined;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return {
    wait,
    open: () => {
      open();
    },
  };
}

/** Every visible control inside `main`, with its height, that is shorter than `minimum` px. */
export async function shortTargets(page: Page, minimum: number): Promise<string[]> {
  return page.evaluate((min) => {
    const found: string[] = [];
    for (const el of document.querySelectorAll("main a, main button, main input")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // A link inside a sentence is exempt (WCAG 2.5.8 inline).
      if (getComputedStyle(el).display === "inline") continue;
      if (rect.height < min - 0.5) {
        found.push(`${el.tagName} "${el.textContent.trim()}" ${String(rect.height)}`);
      }
    }
    return found;
  }, minimum);
}

/** Pixels the document scrolls sideways. */
export function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** Records every text the matching element (or a later one) shows, in order, from now on. */
export async function recordTexts(page: Page, selector: string): Promise<() => Promise<string[]>> {
  const key = `qa117_${randomBytes(4).toString("hex")}`;
  await page.evaluate(
    ([name, css]) => {
      const seen: string[] = [];
      Reflect.set(window, name ?? "", seen);
      const read = (): void => {
        const text = document.querySelector(css ?? "")?.textContent ?? "";
        if (seen.at(-1) !== text) seen.push(text);
      };
      read();
      new MutationObserver(read).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    },
    [key, selector],
  );
  return () => page.evaluate((name) => Reflect.get(window, name) as string[], key);
}

/** Asserts that nothing on the page is a control for adding food (AC10-08). */
export async function expectNoAddFoodControl(page: Page): Promise<void> {
  await expect(page.getByRole("button", { name: /add food/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /add food/i })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: /add food/i })).toHaveCount(0);
  await expect(page.getByText("Confirm your email first")).toHaveCount(0);
}
