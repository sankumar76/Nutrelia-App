import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";
import { GUEST_STATE } from "./auth";
import { control, type Form } from "./field-text";

// QA oracle and measuring helpers for NUT-256 / DEF-046 (cases in docs/07-qa/NUT-256-test-cases.md).
// The numbers are typed in from UX 4.6 and 4.6.1 v0.9.15; nothing is read from the stylesheet.

export interface Box {
  readonly size: string;
  readonly line: string;
  readonly height: number;
  readonly pad: string;
}

const PHONE_WIDE: Box = { size: "16px", line: "24px", height: 40, pad: "4px" };
const SITE: Box = { size: "14px", line: "21px", height: 40, pad: "8px" };

/** UX 4.6.1: touch, at most 500 px high and at most 1023 px wide (W) gives 16 px. */
export function expectedBox(width: number, height: number, touch: boolean): Box {
  const shortTouch = touch && height <= 500 && width <= 1023;
  if (width < 768) {
    return { size: "16px", line: "24px", height: 44, pad: shortTouch ? "4px" : "8px" };
  }
  return shortTouch ? PHONE_WIDE : SITE;
}

export async function openContext(
  browser: Browser,
  baseURL: string | undefined,
  browserName: string,
  view: { readonly width: number; readonly height: number; readonly touch: boolean },
): Promise<BrowserContext> {
  return browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    storageState: GUEST_STATE,
    viewport: { width: view.width, height: view.height },
    ...(view.touch ? { hasTouch: true, isMobile: browserName !== "firefox" } : {}),
  });
}

/**
 * N-1: a touch cell is evidence only when the page sees a coarse pointer. Chromium must; another
 * engine that cannot is skipped with the reason, never passed.
 */
export async function requireCoarse(page: Page, browserName: string): Promise<void> {
  const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (browserName === "chromium") expect(coarse, "Chromium touch context is coarse").toBe(true);
  test.skip(!coarse, `engine-limit: ${browserName} reports a fine pointer, not evidence here`);
}

export async function openForm(page: Page, form: Form): Promise<void> {
  await page.goto(form.path);
  await waitForAppReady(page);
}

export interface Measured {
  readonly size: string;
  readonly line: string;
  readonly pad: string;
  readonly height: number;
  readonly top: number;
  readonly clipped: boolean;
}

export async function measure(page: Page, label: string): Promise<Measured> {
  return control(page, label).evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const top = style.paddingTop;
    return {
      size: style.fontSize,
      line: style.lineHeight,
      pad: top === style.paddingBottom ? top : `${top}/${style.paddingBottom}`,
      height: rect.height,
      top: rect.top + window.scrollY,
      clipped: element.scrollHeight > element.clientHeight,
    };
  });
}

/** One line per measurement, so a base run and a head run can be compared (N-2). */
export function fact(engine: string, cell: string, field: string, m: Measured): void {
  console.log(
    `FACT|${engine}|${cell}|${field}|${m.size}|${m.line}|${m.pad}|${String(m.height)}|${String(Math.round(m.top))}|${String(m.clipped)}`,
  );
}

/** Soft, so one red cell does not hide the measurements of the cells after it. */
export function expectBox(m: Measured, expected: Box, where: string): void {
  expect.soft(m.size, `font-size ${where}`).toBe(expected.size);
  expect.soft(m.line, `line-height ${where}`).toBe(expected.line);
  expect.soft(m.pad, `padding-block ${where}`).toBe(expected.pad);
  expect.soft(m.height, `box height ${where}`).toBe(expected.height);
  expect.soft(m.clipped, `clipped ${where}`).toBe(false);
}
