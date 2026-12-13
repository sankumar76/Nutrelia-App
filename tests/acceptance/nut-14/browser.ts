import type { Locator, Page } from "@playwright/test";
import { parseColour, sameColour, type Rgba } from "./colour";
import { DARK, LIGHT, type ThemeName } from "./ux-tokens";

// Shared helpers for the QA Playwright specs (e2e/nut-14-qa-*.spec.ts). Not a test file. Lives under
// tests/acceptance/nut-14 because QA writes only there and in e2e/nut-14-qa-*.spec.ts.

export const GALLERY = "/dev/components";
export const NOT_FOUND = "/qa-missing-nut-14";
export const THEMES: readonly ThemeName[] = ["light", "dark"];
export const PHONE = { width: 360, height: 800 } as const;
export const DESKTOP = { width: 1280, height: 900 } as const;

/** QA's expected token value for a theme as a colour. */
export function token(theme: ThemeName, name: string): Rgba {
  const value = (theme === "dark" ? DARK[name] : undefined) ?? LIGHT[name];
  if (value === undefined) throw new Error(`QA fixture has no token ${name}`);
  return parseColour(value);
}

/** "" when `actual` is the expected colour (1 per channel), otherwise a readable description. */
export function colourDiff(actual: string, expected: Rgba): string {
  const parsed = parseColour(actual);
  return sameColour(parsed, expected)
    ? ""
    : `got ${actual}, expected rgb(${expected.r.toFixed(0)}, ${expected.g.toFixed(0)}, ${expected.b.toFixed(0)}) alpha ${expected.a.toFixed(2)}`;
}

export interface Violation {
  readonly directive: string;
  readonly blocked: string;
  /** Tag name of the element the browser reported the violation on (e.g. INPUT). */
  readonly tag: string;
}

declare global {
  interface Window {
    __qaViolations?: Violation[];
    __qaThemeFirstFrame?: { dark: boolean; background: string };
    __qaThemeAtDomReady?: { dark: boolean; background: string };
  }
}

export interface Watch {
  /** Console errors and warnings, page errors (CSP violation events are in `violations`). */
  readonly logged: string[];
  violations: () => Promise<Violation[]>;
}

/** Records console problems, page errors and CSP violation events (with the element tag) for a page. */
export async function watchPage(page: Page): Promise<Watch> {
  const logged: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning")
      logged.push(`[${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => logged.push(`[pageerror] ${error.message}`));
  await page.addInitScript(() => {
    window.__qaViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      const target = event.target;
      window.__qaViolations?.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI,
        tag: target instanceof Element ? target.tagName : "(document)",
      });
    });
    document.addEventListener("DOMContentLoaded", () => {
      window.__qaThemeAtDomReady = {
        dark: document.documentElement.classList.contains("dark"),
        background: getComputedStyle(document.body).backgroundColor,
      };
    });
    // First animation frame at which <body> exists (the frame the user could first see).
    const recordFirstFrame = (): void => {
      const body = document.querySelector("body");
      if (body === null) {
        requestAnimationFrame(recordFirstFrame);
        return;
      }
      window.__qaThemeFirstFrame = {
        dark: document.documentElement.classList.contains("dark"),
        background: getComputedStyle(body).backgroundColor,
      };
    };
    requestAnimationFrame(recordFirstFrame);
  });
  return {
    logged,
    violations: () => page.evaluate(() => window.__qaViolations ?? []),
  };
}

export interface Ring {
  readonly style: string;
  readonly width: string;
  readonly offset: string;
  readonly color: string;
  readonly boxShadow: string;
}

export function ringOf(locator: Locator): Promise<Ring> {
  return locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return {
      style: css.outlineStyle,
      width: css.outlineWidth,
      offset: css.outlineOffset,
      color: css.outlineColor,
      boxShadow: css.boxShadow,
    };
  });
}

/**
 * Describes how `ring` differs from the UX ring (3 px solid, 2 px offset, `colour`, no box-shadow
 * standing in for it). "" means it matches. `restingShadow` is for an element that keeps its own
 * elevation while focused (the toast, UX 0.7.2: only Sonner's focus shadow is removed): the box-shadow
 * must then be that one shadow and nothing else (no extra ring layer), not "none".
 */
export function ringDiff(ring: Ring, colour: Rgba, restingShadow?: string): string {
  const problems: string[] = [];
  if (ring.style !== "solid") problems.push(`style ${ring.style}`);
  if (ring.width !== "3px") problems.push(`width ${ring.width}`);
  if (ring.offset !== "2px") problems.push(`offset ${ring.offset}`);
  const colourProblem = colourDiff(ring.color, colour);
  if (colourProblem !== "") problems.push(`colour ${colourProblem}`);
  if (restingShadow === undefined) {
    if (ring.boxShadow !== "none") problems.push(`box-shadow ${ring.boxShadow}`);
  } else if (!ring.boxShadow.includes(restingShadow) || ring.boxShadow.split("rgb").length !== 2) {
    // The resting shadow only: one colour term, so no ring layer is added next to it.
    problems.push(`box-shadow ${ring.boxShadow}`);
  }
  return problems.join("; ");
}

/**
 * True when some ancestor with `overflow` other than visible would cut off a ring that extends
 * `reach` px around the element (3 px outline + 2 px offset = 5 px).
 */
export function ringIsClipped(locator: Locator, reach = 5): Promise<boolean> {
  return locator.evaluate((element, extent) => {
    const box = element.getBoundingClientRect();
    for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
      const css = getComputedStyle(parent);
      if (css.overflowX === "visible" && css.overflowY === "visible") continue;
      const outer = parent.getBoundingClientRect();
      if (
        box.left - extent < outer.left ||
        box.right + extent > outer.right ||
        box.top - extent < outer.top ||
        box.bottom + extent > outer.bottom
      )
        return true;
    }
    return false;
  }, reach);
}

/** Computed values of the given properties, in the order asked. */
export function computed(
  locator: Locator,
  properties: readonly string[],
): Promise<Record<string, string>> {
  return locator.evaluate(
    (element, names) => {
      const css = getComputedStyle(element);
      return Object.fromEntries(names.map((name) => [name, css.getPropertyValue(name)]));
    },
    [...properties],
  );
}

/** The element that currently has focus, described for failure messages. */
export function activeDescription(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null || element === document.body) return "(body)";
    const label = element.getAttribute("aria-label") ?? element.textContent.trim();
    return `${element.tagName.toLowerCase()}[${label.slice(0, 30)}]`;
  });
}

/**
 * Waits until React has attached to the page (it puts `__reactProps$...` on the DOM nodes it
 * hydrated). Events fired before that are lost and DOM added by a test may be replaced.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    [...document.querySelectorAll("button")].some((button) =>
      Object.keys(button).some((key) => key.startsWith("__reactProps$")),
    ),
  );
}

/**
 * Brings `trigger` into view, then focuses it. Radix closes a tooltip when the page scrolls, and
 * `focus()` on an element out of view would scroll.
 */
export async function focusWithoutScroll(trigger: Locator): Promise<void> {
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
}

export interface Probe {
  readonly tag: string;
  readonly id: string;
  readonly text: string;
  readonly attributes?: Readonly<Record<string, string>>;
  /** Set through the CSSOM (the nonce-only CSP blocks a style attribute or element). */
  readonly styles?: Readonly<Record<string, string>>;
}

/**
 * Appends a probe element to `<main>` and makes sure it stays. Next.js streams and React hydrates
 * after the load event, and either can replace the nodes of `<main>`, which would drop an element a
 * test added by hand (seen as a rare vanishing probe). The probe is added again until it has stayed
 * for 700 ms.
 */
export async function appendProbe(page: Page, probe: Probe): Promise<void> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await page.evaluate((spec) => {
      if (document.getElementById(spec.id) !== null) return;
      const element = document.createElement(spec.tag);
      element.id = spec.id;
      element.textContent = spec.text;
      for (const [name, value] of Object.entries(spec.attributes ?? {}))
        element.setAttribute(name, value);
      for (const [name, value] of Object.entries(spec.styles ?? {}))
        element.style.setProperty(name, value);
      document.querySelector("main")?.append(element);
    }, probe);
    await page.waitForTimeout(700);
    if ((await page.locator(`#${probe.id}`).count()) === 1) return;
  }
  throw new Error(`probe #${probe.id} did not stay in the page`);
}

/**
 * Opens the tooltip by keyboard focus and waits until its `role=tooltip` node exists. Radix closes a
 * tooltip when the page scrolls, and on slow Linux runners a scroll caused by the first `focus()`
 * arrived after the tooltip had opened, so a single `focus()` left it closed. Blur, scroll into view
 * and focus again, up to `attempts` times; a tooltip that never opens still fails the test.
 */
export async function openTooltipByFocus(
  trigger: Locator,
  tooltip: Locator,
  attempts = 8,
): Promise<void> {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    await trigger.blur();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.focus();
    const opened = await tooltip
      .first()
      .waitFor({ state: "attached", timeout: 1500 })
      .then(() => true)
      .catch(() => false);
    if (opened) return;
  }
  throw new Error(`the tooltip did not open after ${String(attempts)} focus attempts`);
}
